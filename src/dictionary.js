export const field = 'mailboxDisplayNamesV1';
export const languages = 'ar ca cs da de el en es et fa fr he hu it ja ko lv mn nb nl nn pl pt ro ru sk sl sv th tr uk vi zh zh-TW'.split(' ');
export const valid = value => typeof value === 'string' && value.length > 0 &&
  value.length <= 128 && value.trim() === value && !/[/\\\p{Cc}\p{Cf}]/u.test(value);

function object(x) {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

// Keep externally added language tags, even if not yet in Bulwark's picker.
export function readTable(raw) {
  if (typeof raw !== 'string' || raw.length > 16384) throw Error('size');
  const data = JSON.parse(raw);
  if (!object(data)) throw Error('invalid');
  let pairs = 0;
  const seen = new Set();
  for (const [tag, entries] of Object.entries(data)) {
    if (!/^[a-z]{2,3}(-[a-z0-9]{2,8}){0,3}$/i.test(tag) || !object(entries) ||
        seen.has(tag.toLowerCase())) throw Error('invalid');
    seen.add(tag.toLowerCase());
    for (const [name, label] of Object.entries(entries)) {
      if (!valid(name) || !valid(label)) throw Error('invalid');
      if (++pairs > 256) throw Error('size');
    }
  }
  return data;
}

export function serialize(data) {
  const clean = Object.entries(data).map(([tag, labels]) => [
    tag, Object.fromEntries(Object.entries(labels).filter(([, label]) => label !== ''))
  ]).filter(([, labels]) => Object.keys(labels).length);
  const raw = JSON.stringify(Object.fromEntries(clean));
  readTable(raw);
  return raw;
}
