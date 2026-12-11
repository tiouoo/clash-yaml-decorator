import { createClient } from '@libsql/client';
import { CONFIG, readDatabaseConfig } from './config.js';
import { initializeSubscriptionSettings } from './settings.js';

export function connect(env) {
  return createClient({
    ...readDatabaseConfig(env),
    fetch: (request, options) => fetch(request, { ...options, signal: AbortSignal.timeout(CONFIG.databaseTimeoutMs) }),
  });
}

export async function transaction(client, mode, action) {
  const tx = await client.transaction(mode);
  try {
    const result = await action(tx);
    await tx.commit();
    return result;
  } finally {
    tx.close();
  }
}

async function storedPaths(client) {
  const { rows } = await client.execute(
    "SELECT key, value FROM settings WHERE key IN ('admin_path', 'proxy_path')",
  );
  return Object.fromEntries(rows.map(({ key, value }) => [key.slice(0, -5), value]));
}

export async function readPaths(client) {
  const paths = await storedPaths(client);
  if (!paths.admin || !paths.proxy || paths.admin === paths.proxy) {
    throw new Error('Invalid entry paths');
  }
  return paths;
}

export function randomPath() {
  return Array.from(crypto.getRandomValues(new Uint8Array(CONFIG.pathTokenBytes)),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
}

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
      let path;
      do { path = randomPath(); } while (path === paths.admin || path === paths.proxy);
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
