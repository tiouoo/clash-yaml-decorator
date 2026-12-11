export const PRIVATE_HEADERS = {
  'Cache-Control': 'no-store, private',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

export function respond(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { ...PRIVATE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', ...headers },
  });
}

export function json(data, status = 200) {
  return respond(JSON.stringify(data), status, { 'Content-Type': 'application/json; charset=utf-8' });
}
