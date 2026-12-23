import { endSession, sameSite, json, wrap } from '../_lib.js';
export const POST = wrap(async req => sameSite(req) ? json({ ok: true }, 200, { 'set-cookie': endSession() }) : json({ error: 'Not allowed.' }, 403));
