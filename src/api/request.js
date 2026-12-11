import { HttpError } from '../shared/http-error.js';
import { readText } from '../shared/read-text.js';

const maxRequestBytes = 1024 * 1024;

export async function readBody(request, origin) {
  const source = request.headers.get('Origin');
  if ((source && source !== origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new HttpError(403, '不允许跨站请求');
  }
  const contentType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') throw new HttpError(415, '请使用 JSON 格式');

  const text = await readText(request.body, maxRequestBytes);
  let body;
  try { body = JSON.parse(text); } catch { throw new HttpError(400, 'JSON 格式不正确'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, '请求内容格式不正确');
  }
  return body;
}

export function readId(value) {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    throw new HttpError(400, 'ID 不正确');
  }
  return Number(value);
}
