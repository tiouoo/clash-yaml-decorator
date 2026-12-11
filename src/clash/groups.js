import { first } from '../database/query.js';
import { HttpError } from '../shared/http-error.js';
import { builtinTargets } from './constants.js';
import { field } from './validation.js';

function groupName(value) {
  const name = field(value, '分组名称', 64);
  if (builtinTargets.includes(name)) throw new HttpError(400, '不能使用内置策略名称');
  return name;
}

export async function readGroups(db) {
  const { rows } = await db.execute(`SELECT g.id, g.name, g.sort_order,
    (SELECT COUNT(*) FROM rules r WHERE r.target = g.name) AS rule_count
    FROM proxy_groups g ORDER BY g.sort_order, g.id`);
  return rows;
}

export async function getGroup(db, id) {
  const row = await first(db, 'SELECT * FROM proxy_groups WHERE id = ?', [id]);
  if (!row) throw new HttpError(404, '分组不存在');
  return row;
}

export async function createGroup(db, body) {
  const name = groupName(body.name);
  if (await first(db, 'SELECT 1 FROM proxy_groups WHERE name = ?', [name])) throw new HttpError(409, '分组已存在');
  const result = await db.execute({
    sql: 'INSERT INTO proxy_groups(name, sort_order) SELECT ?, COALESCE(MAX(sort_order), 0) + 10 FROM proxy_groups',
    args: [name],
  });
  return { id: Number(result.lastInsertRowid), name };
}

export async function updateGroup(db, current, changes) {
  const { id } = current;
  const name = groupName(changes.name);
  if (await first(db, 'SELECT 1 FROM proxy_groups WHERE name = ? AND id <> ?', [name, id])) throw new HttpError(409, '分组已存在');
  await db.execute({ sql: 'UPDATE proxy_groups SET name = ? WHERE id = ?', args: [name, id] });
  await db.execute({ sql: "UPDATE rules SET target = ?, updated_at = datetime('now') WHERE target = ?", args: [name, current.name] });
  return { id };
}

export async function deleteGroup(db, current) {
  const { id } = current;
  if (await first(db, 'SELECT 1 FROM rules WHERE target = ?', [current.name])) throw new HttpError(409, '请先移走或删除该分组的规则');
  await db.execute({ sql: 'DELETE FROM proxy_groups WHERE id = ?', args: [id] });
  return { id };
}
