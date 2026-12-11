const pathTokenBytes = 18;

export async function storedPaths(client) {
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

export function newPath(paths) {
  let path;
  do {
    path = Array.from(crypto.getRandomValues(new Uint8Array(pathTokenBytes)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
  } while (path === paths.admin || path === paths.proxy);
  return path;
}

export async function rotatePath(db, paths, type) {
  const path = newPath(paths);
  await db.execute({
    sql: "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?",
    args: [path, type + '_path'],
  });
  return { path, type };
}
