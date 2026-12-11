import { transaction } from '../database/client.js';
import { readGroups } from './groups.js';
import { readRules } from './rules.js';

export async function snapshot(client) {
  return transaction(client, 'read', async (db) => ({
    groups: await readGroups(db),
    rules: await readRules(db),
  }));
}
