// Phone notifications for Map Notes (Web Push), on Cloudflare's free plan.
//   GET  /key    the public key a phone needs to turn notifications on
//   POST /sub    {sub, lang, off, mute}  turn them on for this phone, or change what it wants
//   POST /unsub  {endpoint}              turn them off
//   POST /notify {map, id}               "I just added this": tells the other people of the map
// No secrets to set up: the key pair is made on first use and kept in KV. Who is asking is decided by Firebase: every
// call carries the person's own sign-in token, and what they may see is read with it, under the app's security rules. So
// nobody can send anything to a map they aren't in, and what is sent is what is stored there, not what the caller says.
const PUSH_HOST = /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const ID = /^(?!\.+$)[\w.-]{1,128}$/, KINDS = ['c', 'r', 'p', 'n'], MAX_SUBS = 6, MAX_SEND = 30;
const enc = new TextEncoder();
const b64 = u => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

/* ---- words ---- */
const W = {
  'zh-TW': {photo: '（照片）', c: (w, x) => `${w}：${x}`, rp: (w, e) => `${w} 對你的照片按了 ${e}`, rc: (w, e) => `${w} 對你的留言按了 ${e}`, p: (w, n, x) => `${w} 加了 ${n} 張照片到 ${x}`, n: (w, x) => `${w} 加了新地點 ${x}`, map: '地圖筆記'},
  'zh-CN': {photo: '（照片）', c: (w, x) => `${w}：${x}`, rp: (w, e) => `${w} 对你的照片按了 ${e}`, rc: (w, e) => `${w} 对你的留言按了 ${e}`, p: (w, n, x) => `${w} 加了 ${n} 张照片到 ${x}`, n: (w, x) => `${w} 加了新地点 ${x}`, map: '地图笔记'},
  en: {photo: ' (photo)', c: (w, x) => `${w}: ${x}`, rp: (w, e) => `${w} reacted ${e} to your photo`, rc: (w, e) => `${w} reacted ${e} to your comment`, p: (w, n, x) => `${w} added ${n} photo${n > 1 ? 's' : ''} to ${x}`, n: (w, x) => `${w} added a new place, ${x}`, map: 'Map Notes'}};
const cut = (s, n) => { const a = [...String(s ?? '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
export function message(lang, {d, who, place, map}) {
  const w = W[lang] || W.en, x = cut(place, 60) || '?', by = cut(who, 30) || '?', m = cut(map, 40) || w.map;
  if (d.k === 'c') return {title: x, body: w.c(by + (d.ph ? w.photo : ''), cut(d.t, 160))};
  if (d.k === 'r') return {title: m, body: (d.ph ? w.rp : w.rc)(by, cut(d.e, 8))};
  if (d.k === 'p') return {title: m, body: w.p(by, Math.max(1, Math.min(99, Math.round(+d.n) || 1)), x)};
  return {title: m, body: w.n(by, x)};
}

/* ---- Web Push: RFC 8291 (contents) and RFC 8292 (who sends) ---- */
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']), data));
const hkdf = async (salt, ikm, info, len) => (await hmac(await hmac(salt, ikm), join(info, new Uint8Array([1])))).slice(0, len);
export async function encrypt(text, p256dh, auth) {
  const theirs = unb64(p256dh), pair = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), key = await crypto.subtle.importKey('raw', theirs, {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: key}, pair.privateKey, 256)), salt = crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(unb64(auth), shared, join(enc.encode('WebPush: info\0'), theirs, ours), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, body);
}
async function keys(env) {
  let k = await env.KV.get('vapid', 'json');
  if (!k) { const p = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
    k = {pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey)};
    await env.KV.put('vapid', JSON.stringify(k)); }
  return k;
}
async function vapid(endpoint, k, env) {
  const head = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')), sub = String(env.ORIGINS).split(',')[0].trim();
  const data = head + '.' + b64(enc.encode(JSON.stringify({aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub})));
  const key = await crypto.subtle.importKey('jwk', k.jwk, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  return `vapid t=${data}.${b64(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key, enc.encode(data)))}, k=${k.pub}`;
}

/* ---- what Firebase says ---- */
const base = env => env.FIRESTORE || `https://firestore.googleapis.com/v1/projects/${env.PROJECT}/databases/(default)/documents`;
const plain = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue
  : v.arrayValue ? (v.arrayValue.values || []).map(plain) : v.mapValue ? fields(v.mapValue.fields) : null;
const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, plain(v)]));
async function read(env, token, path, mask = []) {
  const r = await fetch(`${base(env)}/${path}${mask.length ? '?' + mask.map(f => 'mask.fieldPaths=' + f).join('&') : ''}`, {headers: {authorization: 'Bearer ' + token}});
  return {status: r.status, data: r.ok ? fields((await r.json()).fields) : null};
}
// the id written in the token. It only counts once Firebase has accepted that same token for something only they may read.
const uidOf = token => { try { const p = JSON.parse(new TextDecoder().decode(unb64(token.split('.')[1]))), u = p.user_id || p.sub; return ID.test(u) ? u : ''; } catch (e) { return ''; } };
async function isThem(env, token, uid) { const s = (await read(env, token, 'users/' + uid, ['updated'])).status; return s === 200 || s === 404; }

/* ---- the phones ---- */
const list = (a, ok, n) => Array.isArray(a) ? [...new Set(a.filter(ok))].slice(0, n) : [];
export function cleanSub(b) {
  const s = b?.sub, k = s?.keys; let u; try { u = new URL(s.endpoint); } catch (e) { return null; }
  if (u.protocol !== 'https:' || !PUSH_HOST.test(u.hostname) || s.endpoint.length > 1000 || !/^[\w-]{80,100}=*$/.test(k?.p256dh) || !/^[\w-]{16,32}=*$/.test(k?.auth)) return null;
  return {e: s.endpoint, p: k.p256dh, a: k.auth, l: W[b.lang] ? b.lang : 'en', off: list(b.off, x => KINDS.includes(x), 4), mute: list(b.mute, x => typeof x === 'string' && ID.test(x), 50)};
}
const subsOf = async (env, uid) => (await env.KV.get('u:' + uid, 'json')) || [];
const keep = (env, uid, l) => l.length ? env.KV.put('u:' + uid, JSON.stringify(l)) : env.KV.delete('u:' + uid);

async function notify(env, token, uid, {map, id}) {
  if (!ID.test(map) || !ID.test(id)) return 400;
  const [m, t] = await Promise.all([read(env, token, 'maps/' + map, ['name', 'members', 'memberInfo']), read(env, token, `maps/${map}/talk/${id}`)]);
  if (!m.data || !t.data) return 403;
  const d = t.data; if (d.by !== uid || !m.data.members?.includes(uid) || !KINDS.includes(d.k) || !ID.test(d.pid)) return 403;
  if (!(Date.now() - d.at < 10 * 60e3)) return 200;   // old news
  let to = m.data.members.filter(u => u !== uid && ID.test(u));
  if (d.k === 'r') {   // only whoever it was for
    const at = ID.test(d.ph) ? 'photos/' + d.ph : ID.test(d.c) ? 'talk/' + d.c : ''; if (!at) return 400;
    const by = (await read(env, token, `maps/${map}/${at}`, ['by'])).data?.by; to = to.filter(u => u === by);
  }
  if (!to.length) return 200;
  const pl = (await read(env, token, `maps/${map}/places/${d.pid}`, ['name', 'deleted'])).data; if (!pl || pl.deleted) return 200;
  const what = {d, who: m.data.memberInfo?.[uid]?.name || d.byName, place: pl.name, map: m.data.name}, k = await keys(env);
  let left = MAX_SEND;
  await Promise.all(to.map(async u => {
    const all = await subsOf(env, u), want = all.filter(s => !s.off?.includes(d.k) && !s.mute?.includes(map)).slice(0, Math.max(0, left)); left -= want.length;
    const gone = new Set();
    await Promise.all(want.map(async s => {
      try {
        const body = await encrypt(JSON.stringify({...message(s.l, what), tag: id, go: [map, d.pid, ID.test(d.ph) ? d.ph : ''].join('~')}), s.p, s.a);
        const r = await (env.SEND || fetch)(s.e, {method: 'POST', redirect: 'manual', body, headers: {authorization: await vapid(s.e, k, env), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high'}});
        if (r.status === 404 || r.status === 410) gone.add(s.e); else if (r.status >= 300) console.log('push refused', r.status);
      } catch (e) { console.log('push failed', e?.name); }
    }));
    if (gone.size) await keep(env, u, all.filter(s => !gone.has(s.e)));   // turned off, or the app was removed
  }));
  return 200;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), from = req.headers.get('origin'), ok = String(env.ORIGINS).split(',').map(s => s.trim());
    const h = {'access-control-allow-origin': ok.includes(from) ? from : ok[0], 'access-control-allow-headers': 'content-type,authorization', 'access-control-allow-methods': 'GET,POST', 'access-control-max-age': '86400', vary: 'origin', 'content-type': 'application/json'};
    const say = (status, o = {ok: status < 300}) => new Response(JSON.stringify(o), {status, headers: h});
    try {
      if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: h});
      if (req.method === 'GET' && url.pathname === '/key') return say(200, {key: (await keys(env)).pub});
      if (req.method === 'GET' && url.pathname === '/') return say(200);
      if (req.method !== 'POST') return say(404);
      const token = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), uid = uidOf(token); if (!uid) return say(401);
      const text = await req.text(); if (text.length > 8000) return say(413);
      const b = JSON.parse(text);
      if (url.pathname === '/notify') return say(await notify(env, token, uid, b));
      if (!await isThem(env, token, uid)) return say(401);
      if (url.pathname === '/sub') { const s = cleanSub(b); if (!s) return say(400);
        await keep(env, uid, [s, ...(await subsOf(env, uid)).filter(x => x.e !== s.e)].slice(0, MAX_SUBS)); return say(200); }
      if (url.pathname === '/unsub') { const l = await subsOf(env, uid), n = l.filter(x => x.e !== b.endpoint); if (n.length !== l.length) await keep(env, uid, n); return say(200); }
      return say(404);
    } catch (e) { console.log('error', e?.name); return say(400); }
  }
};
