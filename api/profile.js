import { whoami, sameSite, readJSON, writeJSON, remove, userPath, cleanProfile, endSession, json, wrap } from './_lib.js';
async function me(req) { if (!sameSite(req)) return [json({ error: 'Not allowed.' }, 403)]; const id = await whoami(req), u = id && await readJSON(userPath(id)); return u ? [null, id, u] : [json({ error: 'Please sign in again.' }, 401)]; }
export const PUT = wrap(async req => {
  const [no, id, u] = await me(req); if (no) return no; const t = await req.text(); if (t.length > 200000) return json({ error: 'Too much data.' }, 413);
  let p; try { p = JSON.parse(t); } catch { return json({ error: 'Bad data.' }, 400); } u.profile = cleanProfile(p); await writeJSON(userPath(id), u); return json({ profile: u.profile });
});
export const DELETE = wrap(async req => { const [no, id] = await me(req); if (no) return no; await remove(userPath(id)); return json({ ok: true }, 200, { 'set-cookie': endSession() }); });
