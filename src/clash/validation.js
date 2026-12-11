import { HttpError } from '../shared/http-error.js';

export function field(value, label, max = 300, empty = false) {
  if (typeof value !== 'string') throw new HttpError(400, label + '格式不正确');
  const text = value.trim();
  if ((!empty && !text) || text.length > max || /[\x00-\x1f\x7f,]/.test(text)) {
    throw new HttpError(400, label + '不能为空、过长或包含换行、逗号');
  }
  return text;
}
