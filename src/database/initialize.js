import { initializeSubscriptionSettings } from '../subscription/settings.js';
import { transaction } from './client.js';
import { newPath, readPaths, storedPaths } from './entries.js';

export async function initialize(client) {
  return transaction(client, 'write', async (tx) => {
    await tx.batch([
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY, value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS proxy_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT, rule_type TEXT NOT NULL DEFAULT 'DOMAIN-SUFFIX',
        value TEXT NOT NULL DEFAULT '', target TEXT NOT NULL DEFAULT 'DIRECT',
        extra TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        enabled INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      'CREATE INDEX IF NOT EXISTS idx_rules_order ON rules(sort_order, id)',
      'CREATE INDEX IF NOT EXISTS idx_rules_target ON rules(target)',
    ]);

    const paths = await storedPaths(tx);
    for (const key of ['admin', 'proxy']) {
      if (paths[key] !== undefined) continue;
      const path = newPath(paths);
      await tx.execute({
        sql: 'INSERT INTO settings(key, value) VALUES (?, ?)',
        args: [key + '_path', path],
      });
      paths[key] = path;
    }

    await initializeSubscriptionSettings(tx);
    return readPaths(tx);
  });
}
