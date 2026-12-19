// Staging-only Web Crypto component. Not imported by the site.
// The backend must enforce expiry and revocation; encryption does not enforce them.
const utf8 = new TextEncoder();
const text = new TextDecoder('utf-8', { fatal: true });
const visible = new Set(['title', 'login', 'url', 'secret', 'note']);
const kind = new Set(['login', 'key', 'note']);
function encode(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(str).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function decode(input, expected) {
  if (typeof input !== 'string' || input.length > 34000 || !/^[A-Za-z0-9_-]+$/.test(input)) throw Error('invalid share');
  const bytes = Uint8Array.from(atob(input.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
  if ((expected !== undefined && bytes.length !== expected) || encode(bytes) !== input) throw Error('invalid share');
  return bytes;
}
function select(item, keys) {
  if (!item || !kind.has(item.type) || !Array.isArray(keys) || keys.length < 1 || keys.some(k => !visible.has(k))) throw Error('invalid share');
  const copy = { type: item.type };
  for (const k of new Set(keys)) {
    if (typeof item[k] !== 'string' || item[k].length > 12000) throw Error('invalid share');
    copy[k] = item[k];
  }
  return copy;
}
const aad = id => utf8.encode('agunotes:share:item:v1:' + id);
export async function sealShare(item, selectedFields) {
  const input = utf8.encode(JSON.stringify(select(item, selectedFields)));
  const id = encode(crypto.getRandomValues(new Uint8Array(24)));
  const secret = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  try {
    if (input.length > 24000) throw Error('share too large');
    const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt']);
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(id) }, key, input));
    return { envelope: { v:1, id, iv: encode(iv), ciphertext: encode(ciphertext) }, fragment: '#' + id + '.' + encode(secret) };
  } finally {
    input.fill(0);
    secret.fill(0);
  }
}
export async function openShare(envelope, fragment) {
  const [id, fragmentSecret, ...extra] = String(fragment).replace(/^#/, '').split('.');
  decode(id, 24);
  if (extra.length || envelope?.v !== 1 || envelope?.id !== id) throw Error('invalid share');
  const iv = decode(envelope.iv, 12);
  const ciphertext = decode(envelope.ciphertext);
  if (ciphertext.length < 16 || ciphertext.length > 24016) throw Error('invalid share');
  const secret = decode(fragmentSecret, 32);
  try {
    const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['decrypt']);
    const plaintext = new Uint8Array(await crypto.subtle.decrypt({ name:'AES-GCM', iv, additionalData:aad(id) }, key, ciphertext));
    try {
      const item = JSON.parse(text.decode(plaintext));
      return select(item, Object.keys(item).filter(k => k !== 'type'));
    } finally { plaintext.fill(0); }
  } finally { secret.fill(0); }
}
