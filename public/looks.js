// Colour looks. Each look is a small recipe turned into a 3D LUT.
// con contrast, sat saturation, vib-like satLow, fade lifted blacks, sh/hi split-tone tints (added RGB), gain per channel,
// hue: [centre°, width°, shift°, satMul, lumMul], mono: channel weights
import { LIBRARY } from './styles.js';
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const HAND = [
  ['Original colour', 'Everyday', {}],
  ['Clean pop', 'Everyday', { con: .22, sat: 1.14 }],
  ['Soft daylight', 'Everyday', { con: .08, sat: 1.04, fade: .025, gain: [1.02, 1.005, .975] }],
  ['Crisp cool', 'Everyday', { con: .2, sat: 1.02, gain: [.975, 1, 1.03] }],
  ['Skin glow', 'Everyday', { con: .1, sat: 1.02, gain: [1.03, 1.005, .97], hue: [[25, 35, 2, 1.05, 1.06]] }],
  ['Fresh white', 'Everyday', { con: .16, sat: .96, gain: [1.03, 1.03, 1.035], hue: [[50, 40, 0, .75, 1.04]] }],
  ['Deep natural', 'Everyday', { con: .3, sat: 1.06, gain: [.97, .97, .97] }],
  ['Fair light', 'People', { con: .06, sat: .95, gain: [1.04, 1.02, 1.01], hue: [[25, 35, 3, .92, 1.07]] }],
  ['Bronze skin', 'People', { con: .2, sat: 1.03, gain: [1.035, 1, .94], hue: [[22, 30, 3, 1.12, .98]] }],
  ['Wedding gold', 'People', { con: .14, sat: 1.05, gain: [1.045, 1.01, .92], hi: [.02, .012, -.018], hue: [[5, 28, -3, 1.18, .98], [45, 25, -4, 1.15, 1.03]] }],
  ['Rose blush', 'People', { con: .08, sat: .97, gain: [1.04, .985, 1.01], hi: [.014, 0, .008], fade: .02 }],
  ['Studio neutral', 'People', { con: .2, sat: .92, hue: [[25, 35, 0, 1.08, 1.03]] }],
  ['Talking head', 'People', { con: .18, sat: .98, sh: [-.014, .004, .018], hue: [[25, 35, 2, 1.12, 1.04]] }],
  ['Pink city', 'Travel', { con: .2, sat: 1.05, hue: [[12, 34, -4, 1.28, 1.04], [210, 45, -6, 1.12, .95]], hi: [.018, .004, -.004] }],
  ['Golden hour', 'Travel', { con: .16, sat: 1.1, gain: [1.07, 1.01, .88], sh: [.012, 0, -.006], hi: [.03, .012, -.03] }],
  ['Desert sun', 'Travel', { con: .2, sat: .94, gain: [1.06, 1.0, .87], hue: [[205, 50, -14, .72, 1]] }],
  ['Ocean blue', 'Travel', { con: .18, sat: 1.08, hue: [[205, 50, -9, 1.3, .96]], sh: [-.012, .006, .02] }],
  ['Green hills', 'Travel', { con: .15, sat: 1.03, hue: [[100, 55, 10, 1.18, .94]], hi: [.012, .008, -.012] }],
  ['Festival', 'Travel', { con: .24, sat: 1.26, gain: [1.025, 1, .985], hue: [[35, 30, -2, 1.12, 1.03]] }],
  ['Monsoon', 'Travel', { con: .16, sat: .92, gain: [.96, 1.005, 1.01], hue: [[105, 50, 12, 1.25, .9]] }],
  ['Himalaya', 'Travel', { con: .26, sat: .94, gain: [.97, 1, 1.045], hue: [[210, 45, 4, 1.15, .9]] }],
  ['Heritage', 'Travel', { con: .2, sat: .9, gain: [1.045, 1, .92], sh: [.01, .002, -.008], fade: .02 }],
  ['Blue hour', 'Travel', { con: .18, sat: 1, gain: [.93, .98, 1.08], hue: [[30, 32, 0, 1.25, 1.06]] }],
  ['Teal and orange', 'Cinema', { con: .26, sat: 1.04, sh: [-.035, .012, .035], hi: [.035, .01, -.035], hue: [[210, 60, -18, 1.02, .94]] }],
  ['Quiet drama', 'Cinema', { con: .34, sat: .82, sh: [-.012, 0, .014], gain: [.97, .97, .97] }],
  ['Blockbuster', 'Cinema', { con: .38, sat: .96, sh: [-.022, .004, .026], hi: [.026, .012, -.012] }],
  ['Silver skip', 'Cinema', { con: .42, sat: .5 }],
  ['Cold morning', 'Cinema', { con: .18, sat: .8, gain: [.93, .99, 1.06], fade: .02 }],
  ['Rust and steel', 'Cinema', { con: .32, sat: .8, sh: [-.02, .002, .02], hue: [[20, 32, -2, 1.35, .97]] }],
  ['Green thriller', 'Cinema', { con: .3, sat: .82, sh: [-.022, .018, .002], gain: [.96, 1.01, .95] }],
  ['Amber room', 'Cinema', { con: .3, sat: .9, gain: [1.06, .98, .84], sh: [.01, -.002, -.012] }],
  ['Epic dust', 'Cinema', { con: .3, sat: .68, gain: [1.05, 1, .9], hi: [.018, .008, -.018] }],
  ['Soft romance', 'Cinema', { con: .04, sat: .94, fade: .04, gain: [1.035, .99, .985], hi: [.018, .004, .004] }],
  ['Warm negative', 'Film', { con: .16, sat: .98, fade: .035, sh: [.006, .008, -.006], hi: [.03, .012, -.028], hue: [[110, 50, -10, .8, .96]] }],
  ['Green negative', 'Film', { con: .18, sat: .92, fade: .03, sh: [-.012, .014, .004], hi: [.018, .016, -.018] }],
  ['Faded print', 'Film', { con: -.06, sat: .8, fade: .085, hi: [.012, .004, -.02] }],
  ['Seventies', 'Film', { con: .04, sat: .86, fade: .06, gain: [1.06, .99, .84], sh: [.022, .004, 0] }],
  ['Pastel', 'Film', { con: -.12, sat: .78, fade: .05, gain: [1.05, 1.035, 1.045] }],
  ['Slide film', 'Film', { con: .36, sat: 1.18, hue: [[210, 45, 3, 1.12, .9], [110, 45, 5, 1.1, .94]] }],
  ['Expired roll', 'Film', { con: .02, sat: .84, fade: .07, sh: [.018, -.008, .022], hi: [.02, .02, -.03] }],
  ['Instant photo', 'Film', { con: .1, sat: .86, fade: .06, gain: [1.02, 1.01, .93], sh: [-.008, .008, .014] }],
  ['Nineties tape', 'Film', { con: .08, sat: 1.08, fade: .055, gain: [1.0, .985, 1.03], sh: [.012, -.004, .016] }],
  ['Night city', 'Night', { con: .22, sat: 1.1, sh: [-.022, -.004, .02], hi: [.024, .008, -.02] }],
  ['Neon', 'Night', { con: .28, sat: 1.22, sh: [.008, -.018, .03], hue: [[220, 55, 12, 1.2, 1]] }],
  ['True blacks', 'Night', { con: .32, sat: 1.0, crush: .045 }],
  ['Sodium street', 'Night', { con: .26, sat: .95, gain: [1.05, .99, .85], sh: [-.012, 0, .012] }],
  ['Moonlight', 'Night', { con: .24, sat: .72, gain: [.92, .98, 1.08], sh: [-.012, 0, .018] }],
  ['Diwali lights', 'Night', { con: .24, sat: 1.12, crush: .03, hue: [[38, 32, -4, 1.22, 1.05]], hi: [.024, .01, -.016] }],
  ['Classic mono', 'Mono', { con: .22, mono: [.3, .59, .11] }],
  ['Red filter mono', 'Mono', { con: .3, mono: [.75, .3, -.05] }],
  ['Hard mono', 'Mono', { con: .55, crush: .03, mono: [.35, .55, .1] }],
  ['Silver blue', 'Mono', { con: .2, mono: [.3, .59, .11], gain: [.95, .995, 1.06], fade: .02 }],
  ['Sepia', 'Mono', { con: .12, mono: [.35, .55, .1], fade: .03, gain: [1.07, .985, .85] }],
].map(([name, group, p]) => ({ name, group, p, pick: true }));
export const LOOKS = [...HAND, ...LIBRARY];

function hsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  if (d < 1e-5) return [0, 0, l];
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1) + 1e-6), l];
}
export function rgb(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
export function grade(p, r, g, b) {
  if (p.mono) { const m = p.mono; r = g = b = clamp(r * m[0] + g * m[1] + b * m[2]); }
  if (p.hue) for (const [c, w, dh, sm, lm] of p.hue) {
    let [h, s, l] = hsl(r, g, b);
    let d = Math.abs(((h - c + 540) % 360) - 180);
    let k = d >= w ? 0 : .5 + .5 * Math.cos(Math.PI * d / w);
    k *= clamp(s * 4);
    if (k > 0) [r, g, b] = rgb((h + dh * k + 360) % 360, clamp(s * (1 + (sm - 1) * k)), clamp(l * (1 + (lm - 1) * k)));
  }
  let c = [r, g, b];
  if (p.gain) c = c.map((v, i) => v * p.gain[i]);
  if (p.crush) c = c.map(v => (v - p.crush) / (1 - p.crush));
  if (p.con) c = c.map(v => { v = clamp(v); return v + p.con * 2.2 * v * (1 - v) * (v - .42); });
  const y = c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
  if (p.sat != null) c = c.map(v => y + (v - y) * p.sat);
  const sw = (1 - clamp(y)) ** 2 * clamp(y * 8), hw = clamp(y) ** 1.5 * clamp((1 - y) * 6);
  if (p.sh) c = c.map((v, i) => v + p.sh[i] * sw * 1.6);
  if (p.hi) c = c.map((v, i) => v + p.hi[i] * hw * 1.3);
  if (p.fade) c = c.map(v => p.fade + v * (1 - p.fade * 1.4));
  return c.map(v => clamp(v));
}
// The person's own colour work: wheels (shadows, midtones, highlights), eight colour ranges, saturation, fade.
export const BANDS = [['Red', 0, 32], ['Orange', 30, 28], ['Yellow', 58, 32], ['Green', 115, 52], ['Aqua', 178, 38], ['Blue', 220, 42], ['Purple', 272, 38], ['Pink', 322, 40]];
export const newColour = () => ({ w: [[0, 0], [0, 0], [0, 0]], h: BANDS.map(() => [0, 0, 0]), sat: 0, fade: 0 });
export const isPlain = c => !c.sat && !c.fade && c.w.every(w => !w[0] && !w[1]) && c.h.every(h => h.every(v => !v));
function prepColour(c) {
  const tint = c.w.map(([x, y]) => { const r = Math.min(1, Math.hypot(x, y)); if (r < .01) return null; const t = rgb((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360, 1, .5), l = t[0] * .2126 + t[1] * .7152 + t[2] * .0722; return t.map(v => (v - l) * r * .2); });
  return { tint, hue: BANDS.map(([, h, w], i) => [h, w, c.h[i][0] * 30, 1 + c.h[i][1], 1 + c.h[i][2] * .4]).filter((_, i) => c.h[i].some(v => v)), sat: 1 + c.sat, fade: c.fade * .14 };
}
function colour(q, c) {
  if (q.hue.length) c = grade({ hue: q.hue }, ...c);
  const y = clamp(c[0] * .2126 + c[1] * .7152 + c[2] * .0722), k = [(1 - y) ** 2 * clamp(.25 + y * 6), 4 * y * (1 - y) * .8, y * y * clamp(.2 + (1 - y) * 6)];
  c = c.map(v => y + (v - y) * q.sat);
  q.tint.forEach((t, z) => { if (t) c = c.map((v, i) => v + t[i] * k[z]); });
  if (q.fade) c = c.map(v => q.fade + v * (1 - q.fade * 1.4));
  return c.map(v => clamp(v));
}
function sample({ n, d }, c) {
  const f = c.map(v => v * (n - 1)), i = f.map(v => Math.min(n - 2, v | 0)), t = f.map((v, k) => v - i[k]), o = [0, 0, 0];
  for (let z = 0; z < 2; z++) for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const w = (x ? t[0] : 1 - t[0]) * (y ? t[1] : 1 - t[1]) * (z ? t[2] : 1 - t[2]), a = (((i[2] + z) * n + i[1] + y) * n + i[0] + x) * 4; for (let k = 0; k < 3; k++) o[k] += w * d[a + k]; }
  return o;
}
// look recipe or LUT, its strength, then the person's colour work, baked into one table
export function bake(look, mix, col, n = 33) {
  const d = new Float32Array(n ** 3 * 4), q = col && !isPlain(col) ? prepColour(col) : null; let i = 0;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const s = [r / (n - 1), g / (n - 1), b / (n - 1)], l = look.d ? sample(look, s) : grade(look, ...s);
    let c = s.map((v, k) => v + (l[k] - v) * mix); if (q) c = colour(q, c);
    d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = 1;
  }
  return { n, d };
}
export function buildLut(p, n = 33) {
  const d = new Float32Array(n * n * n * 4); let i = 0;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const c = grade(p, r / (n - 1), g / (n - 1), b / (n - 1));
    d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = 1;
  }
  return { n, d };
}
export function parseCube(txt) {
  let n = 0; const v = [];
  for (const line of txt.split(/\r?\n/)) {
    const t = line.trim(); if (!t || t[0] === '#') continue;
    if (/^LUT_1D/i.test(t)) throw Error('This is a 1D LUT. Please use a 3D .cube file.');
    const m = /^LUT_3D_SIZE\s+(\d+)/i.exec(t); if (m) { n = +m[1]; continue; }
    if (/^[-+.\d]/.test(t)) { const a = t.split(/\s+/).map(Number); if (a.length >= 3) v.push(clamp(a[0]), clamp(a[1]), clamp(a[2]), 1); }
  }
  if (n < 2 || n > 65 || v.length !== n ** 3 * 4 || v.some(Number.isNaN)) throw Error('That .cube file could not be read.');
  return { n, d: new Float32Array(v) };
}
