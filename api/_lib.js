import crypto from 'node:crypto';
import { get, put, del } from '@vercel/blob';
// Private storage: one small JSON file per person.
export async function readJSON(path) { const r = await get(path, { access: 'private', useCache: false }); return !r || r.statusCode !== 200 ? null : JSON.parse(await new Response(r.stream).text()); }
export const writeJSON = (path, v, o = {}) => put(path, JSON.stringify(v), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, ...o });
export const remove = path => del(path);
export const userPath = id => `users/${String(id).replace(/[^\w-]/g, '')}.json`;

let key; // signs session cookies: SESSION_SECRET if set, otherwise one random key made once and kept in private storage
async function secret() {
  if (key) return key; if (process.env.SESSION_SECRET) return key = process.env.SESSION_SECRET;
  const p = 'system/session-key.json'; let k = await readJSON(p);
  if (!k) { try { await writeJSON(p, { k: crypto.randomBytes(48).toString('base64url') }, { allowOverwrite: false }); } catch { } k = await readJSON(p); }
  if (!k) throw Error('no session key'); return key = k.k;
}
const sign = async s => crypto.createHmac('sha256', await secret()).update(s).digest('base64url');
const DAYS = 30, cookie = (v, age) => `vm_session=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
export async function startSession(id) { const b = Buffer.from(JSON.stringify({ id, exp: Date.now() + DAYS * 864e5 })).toString('base64url'); return cookie(`${b}.${await sign(b)}`, DAYS * 86400); }
export const endSession = () => cookie('', 0);
export async function whoami(req) {
  const m = /(?:^|;\s*)vm_session=([\w-]+)\.([\w-]+)/.exec(req.headers.get('cookie') || ''); if (!m) return null;
  const want = Buffer.from(await sign(m[1])), got = Buffer.from(m[2]); if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  const s = JSON.parse(Buffer.from(m[1], 'base64url')); return s.exp > Date.now() ? s.id : null;
}
// state-changing calls must come from this site's own pages
export function sameSite(req) { const o = req.headers.get('origin'), h = req.headers.get('x-forwarded-host') || req.headers.get('host'); try { return !!o && new URL(o).host === h; } catch { return false; } }

let certs, certsAt = 0;
export async function googleUser(token) {
  const [h, p, s] = String(token || '').split('.'); if (!s) return null;
  const head = JSON.parse(Buffer.from(h, 'base64url')), c = JSON.parse(Buffer.from(p, 'base64url'));
  if (!certs || Date.now() - certsAt > 36e5) { certs = (await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json()).keys; certsAt = Date.now(); }
  const jwk = certs.find(k => k.kid === head.kid); if (!jwk || head.alg !== 'RS256') return null;
  if (!crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url'))) return null;
  if (!process.env.GOOGLE_CLIENT_ID || c.aud !== process.env.GOOGLE_CLIENT_ID || !['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.exp * 1000 < Date.now() || !c.email_verified) return null;
  return { id: String(c.sub), email: c.email, name: c.name || c.email, picture: c.picture || '' };
}

const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '', num = (v, a, b) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : 0;
export function cleanProfile(p = {}) {
  const col = c => c && Array.isArray(c.w) && Array.isArray(c.h) ? { w: [0, 1, 2].map(i => [0, 1].map(j => num(c.w[i]?.[j], -1, 1))), h: Array.from({ length: 8 }, (_, i) => [0, 1, 2].map(j => num(c.h[i]?.[j], -1, 1))), sat: num(c.sat, -1, 1), fade: num(c.fade, 0, 1) } : null;
  return {
    creator: str(p.creator, 60), handle: str(p.handle, 40).replace(/[^\w.@]/g, ''), niche: str(p.niche, 40), size: ['reels', 'shorts', 'tiktok', 'feed', 'square', 'facebook', 'youtube', 'status'].includes(p.size) ? p.size : 'original',
    favs: [...new Set((Array.isArray(p.favs) ? p.favs : []).map(f => str(f, 60)).filter(Boolean))].slice(0, 1200),
    looks: (Array.isArray(p.looks) ? p.looks : []).slice(0, 100).map(l => ({ name: str(l?.name, 40) || 'My look', base: str(l?.base, 60), mix: num(l?.mix, 0, 1), col: col(l?.col) })).filter(l => l.base && l.col),
  };
}
export const json = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
export const wrap = f => async req => { try { return await f(req); } catch (e) { console.error(e); return json({ error: 'Something went wrong. Please try again.' }, 500); } };
