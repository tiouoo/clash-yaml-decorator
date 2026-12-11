import test from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { createClient } from '@libsql/client';
import { parse, stringify } from 'yaml';
import { CONFIG } from '../src/config.js';
import { initialize, readPaths, transaction } from '../src/db.js';
import { createApp } from '../src/index.js';
import { normalizeNodeName } from '../src/node-names.js';
import { mutate, snapshot } from '../src/store.js';

async function fixture(t, upstream) {
  const client = createClient({ url: 'file::memory:' });
  t.after(() => client.close());
  const paths = await initialize(client);
  await client.batch([
    "INSERT INTO proxy_groups(name, sort_order) VALUES ('Fixed', 10), ('Proxy', 20)",
    "INSERT INTO rules(rule_type, value, target, sort_order) VALUES ('DOMAIN-SUFFIX', 'example.com', 'Fixed', 10), ('MATCH', '', 'DIRECT', 20)",
  ], 'write');
  const app = createApp({
    env: {
      UPSTREAM_URL: 'https://upstream.example.test/config.yaml',
      UPSTREAM_USER_AGENT: 'ExampleClient/1.0',
      NODE_NAME_PREFIXES: ' Premium,Standard ',
    },
    database: () => ({
      execute: client.execute.bind(client), transaction: client.transaction.bind(client), close() {},
    }),
    fetchUpstream: upstream || (async () => new Response(stringify({ proxies: [
      { name: '🇨🇦 Premium | Toronto', type: 'ss', server: 'node.example.com', port: 443, cipher: 'aes-128-gcm', password: 'test' },
    ] }), { headers: { 'subscription-userinfo': 'upload=0; download=0; total=1000' } })),
  });
  const request = (path, method = 'GET', body, headers = {}) => app.fetch(new Request('https://proxy.test/' + path, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...headers } }),
  }));
  const api = (route, method = 'GET', body, headers) => request(paths.admin + '/api/' + route, method, body, headers);
  return { client, paths, request, api };
}

test('初始化可重复执行，保留规则和已经重置的入口', async (t) => {
  const { client, paths } = await fixture(t);
  assert.match(paths.admin, /^[a-f0-9]{36}$/);
  assert.match(paths.proxy, /^[a-f0-9]{36}$/);
  assert.notEqual(paths.admin, paths.proxy);
  await mutate(client, paths.admin, 'reset/admin', 'POST', {});
  const before = await readPaths(client);
  await initialize(client);
  assert.deepEqual(await readPaths(client), before);
  assert.equal((await snapshot(client)).rules.length, 2);
  await client.execute('DELETE FROM rules');
  await initialize(client);
  assert.equal((await snapshot(client)).rules.length, 0);
});

test('网页、HEAD、安全响应头及页面脚本有效', async (t) => {
  const { request, paths } = await fixture(t);
  const page = await request(paths.admin);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal(page.headers.get('Referrer-Policy'), 'no-referrer');
  assert.match(page.headers.get('Cache-Control'), /no-store/);
  const html = await page.text();
  const script = html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Script(script));
  assert.doesNotMatch(html, /Turso|无需重新部署|authToken/);
  assert.equal(await (await request(paths.admin, 'HEAD')).text(), '');
  assert.equal((await request(paths.admin + '/api/state', 'HEAD')).status, 405);
  assert.equal((await request(paths.admin + '/')).status, 200);
});

test('隐藏路径和代理入口不能访问管理接口', async (t) => {
  const { request, paths } = await fixture(t);
  for (const path of ['', 'unknown', paths.proxy + '/api/state', paths.admin + 'x/api/state']) {
    assert.equal((await request(path)).status, 404);
  }
  assert.equal((await request(paths.admin, 'POST', {})).status, 405);
});

test('规则添加、局部修改、停用、删除和 MATCH 转换', async (t) => {
  const { api } = await fixture(t);
  const added = await api('rules', 'POST', { value: 'new.example.com', target: 'Proxy' });
  assert.equal(added.status, 201);
  const { id } = await added.json();
  assert.equal((await api('rules/' + id, 'PATCH', { enabled: false })).status, 200);
  assert.equal((await api('rules/' + id, 'PATCH', { value: '' })).status, 400);
  assert.equal((await api('rules/' + id, 'PATCH', { rule_type: 'MATCH' })).status, 200);
  assert.equal((await api('rules/' + id, 'PATCH', { enabled: true })).status, 409);
  assert.equal((await api('rules/' + id, 'PATCH', { rule_type: 'DOMAIN', value: 'ok.example.com' })).status, 200);
  assert.equal((await api('rules/' + id, 'DELETE', {})).status, 200);
  assert.equal((await api('rules/' + id, 'DELETE', {})).status, 404);
});

test('拒绝不存在的分组、非法参数和静默截断', async (t) => {
  const { api } = await fixture(t);
  for (const body of [
    { value: 'example.com', target: 'missing' },
    { value: 'bad,domain' }, { value: 'a\nb' }, { value: 'a'.repeat(501) },
    { value: 'example.com', enabled: 'false' },
    { value: 'example.com', extra: 'no-resolve' },
    { rule_type: 'unknown', value: 'example.com' },
  ]) assert.equal((await api('rules', 'POST', body)).status, 400);
});

test('批量导入去重，单条非法时全部回滚', async (t) => {
  const { api, client } = await fixture(t);
  const first = await api('rules/import', 'POST', { target: 'Fixed', text: 'example.com\nnew.example.com\nnew.example.com\n# comment' });
  assert.deepEqual(await first.json(), { added: 1, skipped: 2 });
  const before = (await snapshot(client)).rules.length;
  const bad = await api('rules/import', 'POST', { target: 'Fixed', text: 'valid.example.com\ninvalid,value' });
  assert.equal(bad.status, 400);
  assert.equal((await snapshot(client)).rules.length, before);
});

test('分组改名同步规则，引用中的分组不能删除', async (t) => {
  const { api, client } = await fixture(t);
  const group = (await snapshot(client)).groups[0];
  assert.equal((await api('groups/' + group.id, 'DELETE', {})).status, 409);
  assert.equal((await api('groups/' + group.id, 'PATCH', { name: 'DIRECT' })).status, 400);
  assert.equal((await api('groups/' + group.id, 'PATCH', { name: '新分组 🚀' })).status, 200);
  assert.equal((await snapshot(client)).rules[0].target, '新分组 🚀');
  const created = await api('groups', 'POST', { name: '临时分组' });
  const { id } = await created.json();
  assert.equal((await api('groups', 'POST', { name: '临时分组' })).status, 409);
  assert.equal((await api('groups/' + id, 'DELETE', {})).status, 200);
});

test('分组改名中途失败，规则与分组都回滚', async (t) => {
  const { api, client } = await fixture(t);
  const group = (await snapshot(client)).groups[0];
  await client.execute("CREATE TRIGGER reject_rename BEFORE UPDATE ON rules WHEN NEW.target = 'fail' BEGIN SELECT RAISE(ABORT, 'test'); END");
  assert.equal((await api('groups/' + group.id, 'PATCH', { name: 'fail' })).status, 500);
  const state = await snapshot(client);
  assert.equal(state.groups[0].name, 'Fixed');
  assert.equal(state.rules[0].target, 'Fixed');
});

test('规则移动按数据库完整顺序执行，MATCH 始终最后', async (t) => {
  const { api, client } = await fixture(t);
  const { id } = await (await api('rules', 'POST', { value: 'second.example.com' })).json();
  assert.equal((await api('rules/move', 'POST', { id, direction: -1 })).status, 200);
  const { rules } = await snapshot(client);
  assert.equal(rules[0].id, id);
  assert.equal(rules.at(-1).rule_type, 'MATCH');
  assert.equal((await api('rules/move', 'POST', { id, direction: 0 })).status, 400);
});

test('重置网页入口后，旧网页和旧 API 失效，新入口可用', async (t) => {
  const { api, client, paths, request } = await fixture(t);
  const reset = await api('reset/admin', 'POST', {});
  assert.equal(reset.status, 200);
  const result = await reset.json();
  assert.notEqual(result.path, paths.admin);
  assert.equal((await api('state')).status, 404);
  assert.equal((await request(paths.admin)).status, 404);
  assert.equal((await request(result.path)).status, 200);
  assert.equal((await request(result.path + '/api/state')).status, 200);
  assert.equal((await request(paths.proxy)).status, 200);
  await assert.rejects(() => mutate(client, paths.admin, 'rules', 'POST', { value: 'stale.example.com' }), { status: 404 });
});

test('重置代理链接后旧订阅失效，网页入口保持可用', async (t) => {
  const { api, request, paths } = await fixture(t);
  const { path } = await (await api('reset/proxy', 'POST', {})).json();
  assert.equal((await request(paths.proxy)).status, 404);
  assert.equal((await request(path)).status, 200);
  assert.equal((await api('state')).status, 200);
});

test('订阅使用数据库规则，保留流量信息，禁用 MATCH 后补充兜底', async (t) => {
  const { request, paths, client } = await fixture(t);
  await client.execute("UPDATE rules SET enabled = 0 WHERE rule_type = 'MATCH'");
  const response = await request(paths.proxy);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('subscription-userinfo'), /total=1000/);
  const yaml = parse(await response.text());
  assert.equal(yaml.proxies[0].name, 'Toronto');
  assert.deepEqual(yaml.rules, ['DOMAIN-SUFFIX,example.com,Fixed', 'MATCH,DIRECT']);
});

test('清理节点名后避免节点之间及节点与分组重名', async (t) => {
  const { request, paths } = await fixture(t, async () => new Response(stringify({ proxies: [
    { name: '🇨🇦 Toronto', type: 'ss', server: 'node1.example.test' },
    { name: 'Premium ｜ Toronto', type: 'ss', server: 'node2.example.test' },
    { name: 'Fixed', type: 'ss', server: 'node3.example.test', 'dialer-proxy': 'Premium ｜ Toronto' },
  ] })));
  const yaml = parse(await (await request(paths.proxy)).text());
  assert.equal(new Set(yaml.proxies.map((p) => p.name)).size, 3);
  assert.equal(yaml.proxies[2].name, 'Fixed (2)');
  assert.equal(yaml.proxies[2]['dialer-proxy'], 'Toronto (2)');
});

test('节点名称仅移除配置中的供应商前缀', () => {
  assert.equal(normalizeNodeName(' 🇩🇪 Premium | Berlin '), 'Premium | Berlin');
  assert.equal(normalizeNodeName(' 🇩🇪 Standard ｜ Berlin ', ['Standard']), 'Berlin');
  assert.equal(normalizeNodeName('Other | Berlin', ['Standard']), 'Other | Berlin');
  assert.equal(normalizeNodeName('🇩🇪'), '🇩🇪');
});

test('流量信息接口使用配置的上游地址和 User-Agent', async (t) => {
  const { api } = await fixture(t, async (url, { headers }) => {
    assert.equal(url, 'https://upstream.example.test/config.yaml');
    assert.equal(headers['User-Agent'], 'ExampleClient/1.0');
    return new Response('', { headers: {
      'subscription-userinfo': 'upload=100; download=200; total=1000; expire=12345',
      'profile-update-interval': '12',
    } });
  });
  const response = await api('subscription-info');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    upload: 100, download: 200, used: 300, remaining: 700, total: 1000, expire: 12345, updateInterval: 12,
  });
});

test('数据库环境配置缺失时返回通用错误', async () => {
  const app = createApp({ env: {} });
  const response = await app.request('/some-token');
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /DATABASE_URL/);
});

test('上游故障和空节点列表返回 502', async (t) => {
  for (const response of [new Response('error', { status: 500 }), new Response('proxies: []'), new Response('bad: [')]) {
    const { request, paths } = await fixture(t, async () => response);
    const result = await request(paths.proxy);
    assert.equal(result.status, 502);
    assert.doesNotMatch(await result.text(), /authToken|eyJ/);
  }
});

test('拒绝跨站写入和超出限制的请求', async (t) => {
  const { api } = await fixture(t);
  assert.equal((await api('reset/admin', 'POST', {}, { Origin: 'https://other.test' })).status, 403);
  assert.equal((await api('rules', 'POST', { value: 'a'.repeat(CONFIG.maxRequestBytes) })).status, 413);
});

test('事务执行失败不留下部分写入', async (t) => {
  const { client } = await fixture(t);
  await assert.rejects(() => transaction(client, 'write', async (tx) => {
    await tx.execute("INSERT INTO proxy_groups(name) VALUES ('rollback')");
    throw new Error('failed');
  }));
  assert.equal((await client.execute("SELECT 1 FROM proxy_groups WHERE name = 'rollback'")).rows.length, 0);
});
