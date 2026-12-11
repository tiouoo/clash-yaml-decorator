import { first } from '../database/query.js';
import { HttpError } from '../shared/http-error.js';
import { builtinTargets, ruleTypes } from './constants.js';
import { field } from './validation.js';

const insertSql = 'INSERT INTO rules(rule_type, value, target, extra, note, enabled, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)';

async function normalizeRule(db, body, current = {}) {
  const source = { rule_type: 'DOMAIN-SUFFIX', value: '', target: 'DIRECT', extra: '', note: '', enabled: 1, ...current, ...body };
  const rule_type = field(source.rule_type, '规则类型', 32).toUpperCase();
  if (!ruleTypes.includes(rule_type)) throw new HttpError(400, '不支持的规则类型');
  const value = rule_type === 'MATCH' ? '' : field(source.value, '规则值', 500);
  const target = field(source.target, '目标分组', 64);
  if (!builtinTargets.includes(target) &&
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

export async function readRules(db) {
  const { rows } = await db.execute("SELECT * FROM rules ORDER BY (rule_type = 'MATCH'), sort_order, id");
  return rows;
}

export async function getRule(db, id) {
  const row = await first(db, 'SELECT * FROM rules WHERE id = ?', [id]);
  if (!row) throw new HttpError(404, '规则不存在');
  return row;
}

export async function createRule(db, body) {
  const rule = await normalizeRule(db, body);
  const { order } = await first(db, 'SELECT COALESCE(MAX(sort_order), 0) + 10 AS "order" FROM rules');
  const result = await db.execute({
    sql: insertSql,
    args: [...Object.values(rule), order],
  });
  return { id: Number(result.lastInsertRowid) };
}

export async function importRules(db, body) {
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
    sql: insertSql,
    args: [...Object.values(rule), order + (i + 1) * 10],
  })));
  return { added: rules.length, skipped: values.length - rules.length };
}

export async function moveRule(db, id, direction) {
  if (![-1, 1].includes(direction)) throw new HttpError(400, '移动方向不正确');
  const { rows } = await db.execute("SELECT id FROM rules WHERE rule_type <> 'MATCH' ORDER BY sort_order, id");
  const index = rows.findIndex((r) => r.id === id);
  if (index < 0) throw new HttpError(404, '规则不存在或不可移动');
  const next = index + direction;
  if (next < 0 || next >= rows.length) return { moved: false };
  [rows[index], rows[next]] = [rows[next], rows[index]];
  await db.batch(rows.map((r, i) => ({ sql: 'UPDATE rules SET sort_order = ? WHERE id = ?', args: [i * 10, r.id] })));
  return { moved: true };
}

export async function updateRule(db, current, changes) {
  const { id } = current;
  const rule = await normalizeRule(db, changes, current);
  await db.execute({
    sql: "UPDATE rules SET rule_type = ?, value = ?, target = ?, extra = ?, note = ?, enabled = ?, updated_at = datetime('now') WHERE id = ?",
    args: [...Object.values(rule), id],
  });
  return { id };
}

export async function deleteRule(db, id) {
  await db.execute({ sql: 'DELETE FROM rules WHERE id = ?', args: [id] });
  return { id };
}
