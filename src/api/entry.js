import { timingSafeEqual } from 'node:crypto';
import { readPaths } from '../database/entries.js';
import { HttpError } from '../shared/http-error.js';
import { buildSubscription } from '../subscription/build.js';
import { adminAsset, adminPage } from './admin-page.js';
import { handleAdminApi } from './admin.js';
import { respond } from './responses.js';

const entryPath = /^\/([A-Za-z0-9_-]+)(?:\/api\/([a-z0-9/.-]+)|\/_assets\/(admin\.js|admin\.css))?\/?$/;

function sameToken(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function handleEntry(c, { env, database, fetchUpstream }) {
  const request = c.req.raw;
  const url = new URL(request.url);
  const match = entryPath.exec(url.pathname);
  if (!match) return c.notFound();

    const [, token, pathRoute, pathAsset] = match;
  const route = pathRoute || url.searchParams.get('api');
  const asset = pathAsset || url.searchParams.get('asset');
  if (route !== null && !/^[a-z0-9/.-]+$/.test(route)) return c.notFound();
  if (asset !== null && !['admin.js', 'admin.css'].includes(asset)) return c.notFound();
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
    if (admin && asset) return adminAsset(asset === 'admin.js' ? 'js' : 'css');
    if (route) {
      if (!admin) throw new HttpError(404, 'Not Found');
      return await handleAdminApi(client, paths, route, request, url.origin, fetchUpstream);
    }
    if (!admin && !sameToken(token, paths.proxy)) throw new HttpError(404, 'Not Found');
    if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, '不支持的请求方式');
    if (admin) return adminPage(token);

    const { yaml, headers, fileName } = await buildSubscription(client, fetchUpstream);
    return respond(yaml, 200, { ...headers,
      'Content-Type': 'application/octet-stream; charset=utf-8',
      'Content-Disposition': 'attachment; filename="' + fileName + '"',
    });
  } finally {
    client?.close();
  }
}
