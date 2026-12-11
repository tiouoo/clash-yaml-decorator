function required(env, name) {
  const value = env[name]?.trim();
  if (!value) throw new Error('Missing environment variable: ' + name);
  return value;
}

export function readDatabaseConfig(env) {
  const url = required(env, 'DATABASE_URL');
  return {
    url,
    authToken: url.startsWith('file:') ? undefined : required(env, 'DATABASE_AUTH_TOKEN'),
  };
}

export function readPublicOrigin(env) {
  const url = URL.parse(env.PUBLIC_ORIGIN?.trim() || 'http://localhost:3000');
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error('PUBLIC_ORIGIN must be an HTTP(S) origin');
  }
  return url.origin;
}
