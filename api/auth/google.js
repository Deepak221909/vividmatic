import { googleUser, sameSite, startSession, readJSON, writeJSON, userPath, cleanProfile, json, wrap } from '../_lib.js';
export const POST = wrap(async req => {
  if (!sameSite(req)) return json({ error: 'Not allowed.' }, 403);
  const g = await googleUser((await req.json().catch(() => ({}))).credential); if (!g) return json({ error: 'Google sign-in could not be confirmed. Please try again.' }, 401);
  const path = userPath(g.id), old = await readJSON(path), u = { ...g, created: old?.created || new Date().toISOString(), seen: new Date().toISOString(), profile: old?.profile || cleanProfile({ creator: g.name }) };
  await writeJSON(path, u); return json({ user: { name: u.name, email: u.email, picture: u.picture }, profile: u.profile, isNew: !old }, 200, { 'set-cookie': await startSession(g.id) });
});
