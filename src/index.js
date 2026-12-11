import { Hono } from 'hono';
import { handleEntry } from './api/entry.js';
import { json, respond } from './api/responses.js';
import { connect } from './database/client.js';
import { HttpError } from './shared/http-error.js';

export function createApp({ env = process.env, database = connect, fetchUpstream = fetch } = {}) {
  const app = new Hono({ strict: false });
  app.notFound(() => respond('Not Found', 404));
  app.onError((error) => error instanceof HttpError
    ? json({ error: error.message }, error.status)
    : json({ error: '操作失败，请稍后重试' }, 500));

  const entry = (c) => handleEntry(c, { env, database, fetchUpstream });
  app.all('/:token', entry);
  app.all('/:token/api/*', entry);
  app.all('/:token/_assets/*', entry);
  return app;
}

export default createApp();
