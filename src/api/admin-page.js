import { respond } from './responses.js';
import { adminHtml } from '../admin/html.js';

export function adminPage() {
  const nonce = crypto.randomUUID();
  return respond(adminHtml(nonce), 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': [
      "default-src 'none'",
      "script-src 'nonce-" + nonce + "'",
      "style-src 'nonce-" + nonce + "'",
      "connect-src 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join('; '),
    'X-Frame-Options': 'DENY',
  });
}
