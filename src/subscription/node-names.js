const leadingEmoji = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\uFE0F|\u200D|\s)+/u;
const labelledName = /^([^|｜]+)[|｜](.*)$/su;

export function normalizeNodeName(name, prefixes = []) {
  const original = name.trim();
  const cleaned = original.replace(leadingEmoji, '');
  const match = labelledName.exec(cleaned);
  const value = match && prefixes.includes(match[1].trim()) ? match[2].trim() : cleaned;
  return value || original;
}
