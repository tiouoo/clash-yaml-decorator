import { HttpError } from '../shared/http-error.js';

const key = 'subscription_config';
const defaults = {
  url: '',
  userAgent: 'Clash',
  nodeNamePrefixes: [],
  timeoutMs: 15000,
  pageSize: 50,
  fileName: 'clash.yaml',
  baseConfig: {
    'allow-lan': false,
    'log-level': 'warning',
    'mixed-port': 7890,
    mode: 'rule',
  },
};

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function integer(data, name, label, min, max) {
  const value = data[name];
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, label + '必须是 ' + min + ' 到 ' + max + ' 之间的整数');
  }
  return value;
}

function normalize(input) {
  const url = typeof input.url === 'string' ? input.url.trim() : null;
  const address = url && URL.parse(url);
  if (url !== '' && (!address || url.length > 4096 || !['http:', 'https:'].includes(address.protocol) ||
      address.username || address.password)) {
    throw new HttpError(400, '上游订阅地址必须是有效的 HTTP(S) URL');
  }
  if (typeof input.userAgent !== 'string' || !/^[\x20-\x7e]{0,256}$/.test(input.userAgent)) {
    throw new HttpError(400, 'User-Agent 最多 256 个可打印 ASCII 字符');
  }
  if (!Array.isArray(input.nodeNamePrefixes) || input.nodeNamePrefixes.length > 50 ||
      input.nodeNamePrefixes.some((value) => typeof value !== 'string' || value.length > 128 || /[\x00-\x1f\x7f,|｜]/.test(value))) {
    throw new HttpError(400, '节点名前缀格式不正确');
  }
  if (typeof input.fileName !== 'string' || !/^[\w.-]{1,80}\.ya?ml$/i.test(input.fileName)) {
    throw new HttpError(400, '下载文件名必须是 .yaml 或 .yml 文件名');
  }
  if (!object(input.baseConfig) || JSON.stringify(input.baseConfig).length > 32768 ||
      ['proxies', 'proxy-groups', 'rules'].some((name) => Object.hasOwn(input.baseConfig, name))) {
    throw new HttpError(400, 'Clash 基础配置必须是 JSON 对象，节点、分组和规则由系统生成');
  }
  return {
    url,
    userAgent: input.userAgent.trim() || defaults.userAgent,
    nodeNamePrefixes: [...new Set(input.nodeNamePrefixes.map((value) => value.trim()).filter(Boolean))],
    timeoutMs: integer(input, 'timeoutMs', '请求超时', 1000, 60000),
    pageSize: integer(input, 'pageSize', '每页规则数', 1, 200),
    fileName: input.fileName,
    baseConfig: input.baseConfig,
  };
}

export async function readSubscriptionSettings(client) {
  const { rows: [row] } = await client.execute({
    sql: 'SELECT value FROM settings WHERE key = ?',
    args: [key],
  });
  return normalize({ ...defaults, ...(row ? JSON.parse(row.value) : {}) });
}

export async function initializeSubscriptionSettings(client) {
  await client.execute({
    sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
    args: [key, JSON.stringify(defaults)],
  });
}

export async function writeSubscriptionSettings(client, input) {
  const settings = normalize({ ...await readSubscriptionSettings(client), ...input });
  await client.execute({
    sql: `INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    args: [key, JSON.stringify(settings)],
  });
  return settings;
}
