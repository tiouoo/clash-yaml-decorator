export const CONFIG = {
  databaseTimeoutMs: 12000,
  upstreamTimeoutMs: 15000,
  pathTokenBytes: 18,

  configFileName: 'clash.yaml',
  baseConfig: {
    'allow-lan': false,
    'log-level': 'warning',
    'mixed-port': 7890,
    mode: 'rule',
  },

  pageSize: 50,
  maxRequestBytes: 1024 * 1024,
  maxUpstreamBytes: 8 * 1024 * 1024,
  builtinTargets: ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE'],
  ruleTypes: [
    'DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'DOMAIN-WILDCARD', 'DOMAIN-REGEX',
    'IP-CIDR', 'IP-CIDR6', 'IP-ASN', 'GEOIP', 'GEOSITE', 'SRC-IP-CIDR',
    'SRC-PORT', 'DST-PORT', 'PROCESS-NAME', 'PROCESS-PATH', 'NETWORK', 'MATCH',
  ],
};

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

export function readSubscriptionConfig(env) {
  const value = required(env, 'UPSTREAM_URL');
  const url = URL.parse(value);
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('UPSTREAM_URL must be an HTTP(S) URL');
  }
  return {
    url: value,
    userAgent: env.UPSTREAM_USER_AGENT?.trim() || 'Clash',
    nodeNamePrefixes: env.NODE_NAME_PREFIXES?.split(',').map((prefix) => prefix.trim()).filter(Boolean) ?? [],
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
