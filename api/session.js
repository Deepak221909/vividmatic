import { whoami, readJSON, userPath, json, wrap } from './_lib.js';
export const GET = wrap(async req => {
  const clientId = process.env.GOOGLE_CLIENT_ID || ''; if (!clientId) return json({ clientId: '', user: null });
  const id = await whoami(req), u = id && await readJSON(userPath(id));
  return json({ clientId, user: u ? { name: u.name, email: u.email, picture: u.picture } : null, profile: u?.profile || null });
});
