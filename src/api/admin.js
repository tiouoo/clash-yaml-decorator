import { snapshot } from '../clash/catalog.js';
import { builtinTargets, ruleTypes } from '../clash/constants.js';
import { createGroup, deleteGroup, getGroup, updateGroup } from '../clash/groups.js';
import { createRule, deleteRule, getRule, importRules, moveRule, updateRule } from '../clash/rules.js';
import { transaction } from '../database/client.js';
import { readPaths, rotatePath } from '../database/entries.js';
import { HttpError } from '../shared/http-error.js';
import { buildSubscription, readSubscriptionInfo } from '../subscription/build.js';
import { readSubscriptionSettings, writeSubscriptionSettings } from '../subscription/settings.js';
import { readBody, readId } from './request.js';
import { json, respond } from './responses.js';

async function readAdminApi(client, paths, route, origin, fetchUpstream) {
  switch (route) {
    case 'state': {
      const { pageSize } = await readSubscriptionSettings(client);
      return json({
        ...await snapshot(client),
        links: { adminUrl: origin + '/' + paths.admin, proxyUrl: origin + '/' + paths.proxy },
        meta: { pageSize, ruleTypes, builtinTargets },
      });
    }
    case 'subscription-settings':
      return json(await readSubscriptionSettings(client));
    case 'preview':
      return respond((await buildSubscription(client, fetchUpstream)).yaml);
    case 'subscription-info':
      return json(await readSubscriptionInfo(client, fetchUpstream));
    default:
      throw new HttpError(405, '不支持的请求方式');
  }
}

async function writeAdminApi(db, paths, route, method, body) {
  if (method === 'POST') {
    switch (route) {
      case 'reset/admin': return rotatePath(db, paths, 'admin');
      case 'reset/proxy': return rotatePath(db, paths, 'proxy');
      case 'rules': return createRule(db, body);
      case 'rules/import': return importRules(db, body);
      case 'rules/move': return moveRule(db, readId(body.id), body.direction);
      case 'groups': return createGroup(db, body);
    }
  }

  if (route === 'subscription-settings' && method === 'PATCH') {
    await writeSubscriptionSettings(db, body);
    return { saved: true };
  }

  const ruleRoute = route.match(/^rules\/(\d+)$/);
  if (ruleRoute) {
    const rule = await getRule(db, readId(ruleRoute[1]));
    if (method === 'DELETE') return deleteRule(db, rule.id);
    if (method === 'PUT' || method === 'PATCH') return updateRule(db, rule, body);
    throw new HttpError(405, '不支持的请求方式');
  }

  const groupRoute = route.match(/^groups\/(\d+)$/);
  if (groupRoute) {
    const group = await getGroup(db, readId(groupRoute[1]));
    if (method === 'DELETE') return deleteGroup(db, group);
    if (method === 'PUT' || method === 'PATCH') return updateGroup(db, group, body);
    throw new HttpError(405, '不支持的请求方式');
  }

  throw new HttpError(404, '接口不存在');
}

export async function handleAdminApi(client, paths, route, request, origin, fetchUpstream) {
  const { method } = request;
  if (method === 'GET') return readAdminApi(client, paths, route, origin, fetchUpstream);
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    throw new HttpError(405, '不支持的请求方式');
  }

  const body = await readBody(request, origin);
  const result = await transaction(client, 'write', async (db) => {
    const current = await readPaths(db);
    if (current.admin !== paths.admin) throw new HttpError(404, '入口链接已失效');
    return writeAdminApi(db, current, route, method, body);
  });

  if (result.path) result.url = origin + '/' + result.path;
  const created = method === 'POST' && (route === 'rules' || route === 'groups');
  return json(result, created ? 201 : 200);
}
