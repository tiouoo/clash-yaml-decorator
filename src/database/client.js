import { createClient } from '@libsql/client';
import { readDatabaseConfig } from '../config.js';

const databaseTimeoutMs = 12000;

export function connect(env) {
  return createClient({
    ...readDatabaseConfig(env),
    fetch: (request, options) => fetch(request, { ...options, signal: AbortSignal.timeout(databaseTimeoutMs) }),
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
