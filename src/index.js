import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { adminHtml } from './admin-ui.js';
import { CONFIG } from './config.js';
import { connect, readPaths } from './db.js';
import { HttpError, json, readText, respond } from './http.js';
import { readSubscriptionSettings } from './settings.js';
import { mutate, snapshot } from './store.js';
import { buildSubscription, readSubscriptionInfo } from './subscription.js';

const entryPath = /^\/([A-Za-z0-9_-]+)(?:\/api\/([a-z0-9/-]+))?\/?$/;

function sameToken(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function readBody(request, origin) {
  const source = request.headers.get('Origin');
  if ((source && source !== origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new HttpError(403, '不允许跨站请求');
  }
  const contentType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') throw new HttpError(415, '请使用 JSON 格式');

  const text = await readText(request.body, CONFIG.maxRequestBytes);
  let body;
  try { body = JSON.parse(text); } catch { throw new HttpError(400, 'JSON 格式不正确'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, '请求内容格式不正确');
  }
  return body;
}

function adminPage() {
  const nonce = crypto.randomUUID();
  return respond(adminHtml(nonce), 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': [
      "default-src 'none'",
      "script-src 'nonce-" + nonce + "'",
      "style-src 'nonce-" + nonce + "'",
      "connect-src 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join('; '),
    'X-Frame-Options': 'DENY',
  });
}

export function createApp({ env = process.env, database = connect, fetchUpstream = fetch } = {}) {
  const app = new Hono({ strict: false });
  app.notFound(() => respond('Not Found', 404));
  app.onError((error) => error instanceof HttpError
    ? json({ error: error.message }, error.status)
    : json({ error: '操作失败，请稍后重试' }, 500));

  async function adminApi(client, paths, route, request, origin) {
    if (request.method === 'GET') {
      if (route === 'state') {
        const { pageSize } = await readSubscriptionSettings(client);
        return json({
          ...await snapshot(client),
          links: { adminUrl: origin + '/' + paths.admin, proxyUrl: origin + '/' + paths.proxy },
          meta: { pageSize, ruleTypes: CONFIG.ruleTypes, builtinTargets: CONFIG.builtinTargets },
        });
      }
      if (route === 'subscription-settings') return json(await readSubscriptionSettings(client));
      if (route === 'preview') return respond((await buildSubscription(client, fetchUpstream)).yaml);
      if (route === 'subscription-info') return json(await readSubscriptionInfo(client, fetchUpstream));
    }
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      throw new HttpError(405, '不支持的请求方式');
    }

    const body = await readBody(request, origin);
    const result = await mutate(client, paths.admin, route, request.method, body);
    if (result.path) result.url = origin + '/' + result.path;
    const created = request.method === 'POST' && (route === 'rules' || route === 'groups');
    return json(result, created ? 201 : 200);
  }

  async function entry(c) {
    const request = c.req.raw;
    const url = new URL(request.url);
    const match = entryPath.exec(url.pathname);
    if (!match) return c.notFound();

    const [, token, route] = match;
    let client;
    try {
      let paths;
      try {
        client = database(env);
        paths = await readPaths(client);
      } catch {
        throw new HttpError(503, '数据库暂不可用，请检查连接和初始化状态');
      }
      const admin = sameToken(token, paths.admin);
      if (route) {
        if (!admin) throw new HttpError(404, 'Not Found');
        return await adminApi(client, paths, route, request, url.origin);
      }
      if (!admin && !sameToken(token, paths.proxy)) throw new HttpError(404, 'Not Found');
      if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, '不支持的请求方式');
      if (admin) return adminPage();

      const { yaml, headers, fileName } = await buildSubscription(client, fetchUpstream);
      return respond(yaml, 200, { ...headers,
        'Content-Type': 'application/octet-stream; charset=utf-8',
        'Content-Disposition': 'attachment; filename="' + fileName + '"',
      });
    } finally {
      client?.close();
    }
  }

  app.all('/:token', entry);
  app.all('/:token/api/*', entry);
  return app;
}

export default createApp();
