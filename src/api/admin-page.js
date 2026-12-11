import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { respond } from './responses.js';

const adminDirectory = fileURLToPath(new URL('../admin/', import.meta.url));
const assets = { js: ['script.js', 'text/javascript; charset=utf-8'], css: ['styles.css', 'text/css; charset=utf-8'] };

export function adminPage(token) {
  const html = readFileSync(adminDirectory + 'index.html', 'utf8').replaceAll('__ASSET_BASE__', '/' + token + '/_assets');
  return respond(html, 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; font-src 'self' http://cdn.chilo.top; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'X-Frame-Options': 'DENY',
  });
}

export function adminAsset(name) {
  const asset = assets[name];
  if (!asset) return null;
  return respond(readFileSync(adminDirectory + asset[0]), 200, {
    'Content-Type': asset[1],
    'Cache-Control': 'no-store, private',
  });
}
