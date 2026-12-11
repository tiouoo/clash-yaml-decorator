import { parse, stringify } from 'yaml';
import { snapshot } from '../clash/catalog.js';
import { builtinTargets } from '../clash/constants.js';
import { HttpError } from '../shared/http-error.js';
import { readText } from '../shared/read-text.js';
import { normalizeNodeName } from './node-names.js';
import { readSubscriptionSettings } from './settings.js';

const maxUpstreamBytes = 8 * 1024 * 1024;

async function requestUpstream({ url, userAgent, timeoutMs }, fetchUpstream) {
  const response = await fetchUpstream(url, {
    headers: { 'User-Agent': userAgent },
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('HTTP ' + response.status);
  }
  return response;
}

async function configuredUpstream(client) {
  const settings = await readSubscriptionSettings(client);
  if (!settings.url) throw new HttpError(503, '请先在管理页设置上游订阅地址');
  return settings;
}

export async function readSubscriptionInfo(client, fetchUpstream = fetch) {
  const settings = await configuredUpstream(client);
  let response;
  try {
    response = await requestUpstream(settings, fetchUpstream);
    await response.body?.cancel();
  } catch {
    throw new HttpError(502, '订阅信息暂不可用');
  }

  const fields = new URLSearchParams(
    (response.headers.get('subscription-userinfo') || '').replaceAll(';', '&').replace(/\s/g, ''),
  );
  const number = (value) => {
    const parsed = Number(value);
    return value && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
  };
  const upload = number(fields.get('upload'));
  const download = number(fields.get('download'));
  const total = number(fields.get('total'));
  const expire = number(fields.get('expire'));
  const used = upload === null || download === null ? null : upload + download;
  const remaining = total === null || used === null ? null : Math.max(0, total - used);
  const updateInterval = number(response.headers.get('profile-update-interval'));
  return { upload, download, used, remaining, total, expire, updateInterval };
}

export async function buildSubscription(client, fetchUpstream = fetch) {
  const settings = await configuredUpstream(client);
  let upstream;
  let response;
  try {
    response = await requestUpstream(settings, fetchUpstream);
    upstream = parse(await readText(response.body, maxUpstreamBytes, 502));
  } catch {
    throw new HttpError(502, '上游订阅获取失败或格式错误');
  }
  if (!Array.isArray(upstream?.proxies) || !upstream.proxies.length) {
    throw new HttpError(502, '上游订阅没有可用节点');
  }

  const { groups, rules: stored } = await snapshot(client);
  const names = new Set([...builtinTargets, ...groups.map((g) => g.name)]);
  const renamed = new Map();
  const proxies = upstream.proxies.map((node) => {
    if (!node || typeof node.name !== 'string' || !node.name.trim() || !node.type || !node.server) {
      throw new HttpError(502, '上游节点格式错误');
    }
    const base = normalizeNodeName(node.name, settings.nodeNamePrefixes);
    let name = base;
    for (let suffix = 2; names.has(name); suffix++) name = base + ' (' + suffix + ')';
    names.add(name);
    renamed.set(node.name, name);
    return { ...node, name };
  });
  for (const node of proxies) {
    if (renamed.has(node['dialer-proxy'])) node['dialer-proxy'] = renamed.get(node['dialer-proxy']);
  }
  const seen = new Set();
  const rules = [];
  let hasMatch = false;
  for (const rule of stored) {
    if (!rule.enabled || (rule.rule_type === 'MATCH' && hasMatch)) continue;
    if (!names.has(rule.target)) throw new HttpError(502, '规则目标分组不存在：' + rule.target);
    if (rule.rule_type === 'MATCH') hasMatch = true;
    const line = [rule.rule_type, ...(rule.rule_type === 'MATCH' ? [] : [rule.value]), rule.target,
      ...(rule.extra ? [rule.extra] : [])].join(',');
    if (!seen.has(line)) rules.push(line);
    seen.add(line);
  }
  if (!hasMatch) rules.push('MATCH,DIRECT');
  const nodeNames = proxies.map((node) => node.name);
  const config = {
    ...settings.baseConfig,
    proxies,
    'proxy-groups': groups.map(({ name }) => ({ name, type: 'select', proxies: nodeNames })),
    rules,
  };
  const headers = {};
  for (const name of ['subscription-userinfo', 'profile-update-interval']) {
    const value = response.headers.get(name);
    if (value) headers[name] = value;
  }
  return { yaml: stringify(config, { lineWidth: 0 }), headers, fileName: settings.fileName };
}
