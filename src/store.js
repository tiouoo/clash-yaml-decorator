import { CONFIG } from './config.js';
import { randomPath, readPaths, transaction } from './db.js';
import { HttpError } from './http.js';
import { writeSubscriptionSettings } from './settings.js';

const RULE_ORDER = "ORDER BY (rule_type = 'MATCH'), sort_order, id";

function field(value, label, max = 300, empty = false) {
  if (typeof value !== 'string') throw new HttpError(400, label + '格式不正确');
  const text = value.trim();
  if ((!empty && !text) || text.length > max || /[\x00-\x1f\x7f,]/.test(text)) {
    throw new HttpError(400, label + '不能为空、过长或包含换行、逗号');
  }
  return text;
}

function groupName(value) {
  const name = field(value, '分组名称', 64);
  if (CONFIG.builtinTargets.includes(name)) throw new HttpError(400, '不能使用内置策略名称');
  return name;
}

function idOf(value) {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    throw new HttpError(400, 'ID 不正确');
  }
  return Number(value);
}

async function first(db, sql, args = []) {
  return (await db.execute({ sql, args })).rows[0];
}

async function required(db, table, id) {
  const row = await first(db, `SELECT * FROM ${table} WHERE id = ?`, [id]);
  if (!row) throw new HttpError(404, table === 'rules' ? '规则不存在' : '分组不存在');
  return row;
}

async function normalizeRule(db, body, current = {}) {
  const source = { rule_type: 'DOMAIN-SUFFIX', value: '', target: 'DIRECT', extra: '', note: '', enabled: 1, ...current, ...body };
  const rule_type = field(source.rule_type, '规则类型', 32).toUpperCase();
  if (!CONFIG.ruleTypes.includes(rule_type)) throw new HttpError(400, '不支持的规则类型');
  const value = rule_type === 'MATCH' ? '' : field(source.value, '规则值', 500);
  const target = field(source.target, '目标分组', 64);
  if (!CONFIG.builtinTargets.includes(target) &&
      !await first(db, 'SELECT 1 FROM proxy_groups WHERE name = ?', [target])) {
    throw new HttpError(400, '目标分组不存在');
  }
  const extra = field(source.extra, '附加参数', 32, true);
  if (extra && (extra !== 'no-resolve' || !['IP-CIDR', 'IP-CIDR6', 'IP-ASN', 'GEOIP'].includes(rule_type))) {
    throw new HttpError(400, '该规则不支持此附加参数');
  }
  if (![true, false, 0, 1].includes(source.enabled)) throw new HttpError(400, '启用状态不正确');
  const enabled = Number(Boolean(source.enabled));
  if (rule_type === 'MATCH' && enabled && await first(db,
    "SELECT 1 FROM rules WHERE rule_type = 'MATCH' AND enabled = 1 AND id <> ?", [current.id ?? 0])) {
    throw new HttpError(409, '只能启用一条 MATCH 规则');
  }
  const note = field(source.note, '备注', 120, true);
  return { rule_type, value, target, extra, note, enabled };
}

async function insertRule(db, rule) {
  const { order } = await first(db, 'SELECT COALESCE(MAX(sort_order), 0) + 10 AS "order" FROM rules');
  const result = await db.execute({
    sql: 'INSERT INTO rules(rule_type, value, target, extra, note, enabled, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    args: [...Object.values(rule), order],
  });
  return { id: Number(result.lastInsertRowid) };
}

export async function snapshot(client) {
  return transaction(client, 'read', async (tx) => {
    const groups = (await tx.execute(`SELECT g.id, g.name, g.sort_order,
      (SELECT COUNT(*) FROM rules r WHERE r.target = g.name) AS rule_count
      FROM proxy_groups g ORDER BY g.sort_order, g.id`)).rows;
    const rules = (await tx.execute('SELECT * FROM rules ' + RULE_ORDER)).rows;
    return { groups, rules };
  });
}

export async function mutate(client, admin, route, method, body) {
  return transaction(client, 'write', async (db) => {
    const paths = await readPaths(db);
    if (paths.admin !== admin) throw new HttpError(404, '入口链接已失效');

    if (route === 'subscription-settings' && method === 'PATCH') {
      await writeSubscriptionSettings(db, body);
      return { saved: true };
    }

    if (/^reset\/(admin|proxy)$/.test(route) && method === 'POST') {
      const type = route.slice(6);
      let path;
      do { path = randomPath(); } while (path === paths.admin || path === paths.proxy);
      await db.execute({
        sql: "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?",
        args: [path, type + '_path'],
      });
      return { path, type };
    }

    if (route === 'rules' && method === 'POST') {
      return insertRule(db, await normalizeRule(db, body));
    }

    if (route === 'rules/import' && method === 'POST') {
      if (typeof body.text !== 'string') throw new HttpError(400, '请输入规则');
      const values = body.text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
      if (!values.length || values.length > 2000) throw new HttpError(400, '每次可导入 1–2000 条规则');
      const template = await normalizeRule(db, { rule_type: 'DOMAIN-SUFFIX', ...body, value: 'placeholder' });
      if (template.rule_type === 'MATCH') throw new HttpError(400, 'MATCH 请单独添加');
      const rules = [];
      const existing = (await db.execute('SELECT rule_type, value, target, extra FROM rules')).rows;
      const key = (r) => JSON.stringify([r.rule_type, r.value, r.target, r.extra]);
      const seen = new Set(existing.map(key));
      for (const value of values) {
        const rule = { ...template, value: field(value, '规则值', 500) };
        if (seen.has(key(rule))) continue;
        seen.add(key(rule));
        rules.push(rule);
      }
      const { order } = await first(db, 'SELECT COALESCE(MAX(sort_order), 0) AS "order" FROM rules');
      if (rules.length) await db.batch(rules.map((rule, i) => ({
        sql: 'INSERT INTO rules(rule_type, value, target, extra, note, enabled, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: [...Object.values(rule), order + (i + 1) * 10],
      })));
      return { added: rules.length, skipped: values.length - rules.length };
    }

    if (route === 'rules/move' && method === 'POST') {
      const id = idOf(body.id);
      if (![-1, 1].includes(body.direction)) throw new HttpError(400, '移动方向不正确');
      const { rows } = await db.execute("SELECT id FROM rules WHERE rule_type <> 'MATCH' ORDER BY sort_order, id");
      const index = rows.findIndex((r) => r.id === id);
      if (index < 0) throw new HttpError(404, '规则不存在或不可移动');
      const next = index + body.direction;
      if (next < 0 || next >= rows.length) return { moved: false };
      [rows[index], rows[next]] = [rows[next], rows[index]];
      await db.batch(rows.map((r, i) => ({ sql: 'UPDATE rules SET sort_order = ? WHERE id = ?', args: [i * 10, r.id] })));
      return { moved: true };
    }

    const ruleRoute = route.match(/^rules\/(\d+)$/);
    if (ruleRoute) {
      const id = idOf(ruleRoute[1]);
      const current = await required(db, 'rules', id);
      if (method === 'DELETE') {
        await db.execute({ sql: 'DELETE FROM rules WHERE id = ?', args: [id] });
      } else if (method === 'PUT' || method === 'PATCH') {
        const rule = await normalizeRule(db, body, current);
        await db.execute({
          sql: "UPDATE rules SET rule_type = ?, value = ?, target = ?, extra = ?, note = ?, enabled = ?, updated_at = datetime('now') WHERE id = ?",
          args: [...Object.values(rule), id],
        });
      } else throw new HttpError(405, '不支持的请求方式');
      return { id };
    }

    if (route === 'groups' && method === 'POST') {
      const name = groupName(body.name);
      if (await first(db, 'SELECT 1 FROM proxy_groups WHERE name = ?', [name])) throw new HttpError(409, '分组已存在');
      const result = await db.execute({
        sql: 'INSERT INTO proxy_groups(name, sort_order) SELECT ?, COALESCE(MAX(sort_order), 0) + 10 FROM proxy_groups',
        args: [name],
      });
      return { id: Number(result.lastInsertRowid), name };
    }

    const groupRoute = route.match(/^groups\/(\d+)$/);
    if (groupRoute) {
      const id = idOf(groupRoute[1]);
      const current = await required(db, 'proxy_groups', id);
      if (method === 'DELETE') {
        if (await first(db, 'SELECT 1 FROM rules WHERE target = ?', [current.name])) throw new HttpError(409, '请先移走或删除该分组的规则');
        await db.execute({ sql: 'DELETE FROM proxy_groups WHERE id = ?', args: [id] });
      } else if (method === 'PUT' || method === 'PATCH') {
        const name = groupName(body.name);
        if (await first(db, 'SELECT 1 FROM proxy_groups WHERE name = ? AND id <> ?', [name, id])) throw new HttpError(409, '分组已存在');
        await db.execute({ sql: 'UPDATE proxy_groups SET name = ? WHERE id = ?', args: [name, id] });
        await db.execute({ sql: "UPDATE rules SET target = ?, updated_at = datetime('now') WHERE target = ?", args: [name, current.name] });
      } else throw new HttpError(405, '不支持的请求方式');
      return { id };
    }
    throw new HttpError(404, '接口不存在');
  });
}
