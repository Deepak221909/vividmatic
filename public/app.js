import { Engine, ZERO, LOGS, diagnose, hazeOf, autoFix } from './engine.js';
import { LOOKS, BANDS, newColour, bake, parseCube } from './looks.js';
const $ = i => document.getElementById(i), wait = ms => new Promise(r => setTimeout(r, ms));
const SAMPLES = [['Pink palace', 'facade'], ['Through glass', 'window']];
const CTL = [['exposure', 'Brightness', -1], ['shadows', 'Shadows', -1], ['highlights', 'Highlights', 0], ['contrast', 'Contrast', -1], ['blacks', 'Blacks', 0], ['clarity', 'Clarity', -1], ['dehaze', 'Remove haze', 0], ['warmth', 'Warmth', -1], ['tint', 'Tint', -1], ['vibrance', 'Colour', -1], ['denoise', 'Reduce noise', 0], ['sharpen', 'Sharpen', 0], ['vignette', 'Vignette', -1], ['grain', 'Film grain', 0]];
const st = { clip: null, blob: null, name: '', v: { ...ZERO }, auto: null, on: true, look: 1, mix: .8, split: .5, log: 0, noise: .004, group: 'Picks', cube: null, cmp: 'split', full: false, raw: false, col: newColour(), band: 1, mine: [] };
const okLook = m => m && LOOKS.some(l => l.name === m.base) && m.col?.w?.length === 3 && m.col?.h?.length === 8;
const pull = () => { if (window.VM) st.mine = VM.profile.looks.filter(okLook); }; pull();
const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.loop = true; vid.preload = 'auto'; vid.setAttribute('playsinline', '');
let eng, MB, ready = false, token = 0, result = null, job = null;
const say = t => { $('msg').hidden = !t; if (t) $('msg').firstElementChild.textContent = t; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, BAR = 72;
const cur = () => st.on ? st.v : ZERO;
const lookOf = i => i < 0 ? st.cube : LOOKS[i].p;
const lut = () => bake(lookOf(st.look), st.mix, st.col);
let rl, shownLut, mf; function put(l) { shownLut = l; eng.setLut(l); }
function relut() { cancelAnimationFrame(mf); if (!rl) rl = requestAnimationFrame(() => { rl = 0; put(lut()); paint(); }); }
function morph() { // glide from the look on screen to the new one
  const to = lut(), a = shownLut; cancelAnimationFrame(mf); if (calm || !ready || !a || a.d.length !== to.d.length) { put(to); paint(); return; }
  const t0 = performance.now(), f = now => { const t = Math.min(1, (now - t0) / 320), k = 1 - (1 - t) ** 3; if (t < 1) { const d = new Float32Array(to.d.length); for (let i = 0; i < d.length; i++) d[i] = a.d[i] + (to.d[i] - a.d[i]) * k; put({ n: to.n, d }); mf = requestAnimationFrame(f); } else put(to); paint(); }; mf = requestAnimationFrame(f);
}

let two = 0; // 0 one picture, 1 side by side, 2 stacked
function fit() {
  if (!vid.videoWidth) return;
  const s = $('stage').getBoundingClientRect(), r = vid.videoWidth / vid.videoHeight, top = st.full ? 112 : 0, H = s.height - BAR - top, W = s.width, side = Math.min(W / (2 * r), H), stack = Math.min(W / r, H / 2); two = st.full && st.cmp === 'side' ? (stack > side ? 2 : 1) : 0;
  const one = two === 1 ? side : two === 2 ? stack : Math.min(W / r, H), w = one * r * (two === 1 ? 2 : 1), k = one * (two === 2 ? 2 : 1), dpr = Math.min(devicePixelRatio || 1, 2);
  const c = $('view'); c.style.width = w + 'px'; c.style.height = k + 'px'; c.style.left = (W - w) / 2 + 'px'; c.style.top = top + (H - k) / 2 + 'px';
  c.width = Math.max(2, Math.round(w * dpr)); c.height = Math.max(2, Math.round(k * dpr)); cut(); paint();
}
function cut() {
  const c = $('view'), l = parseFloat(c.style.left) || 0, w = parseFloat(c.style.width) || 0, tp = parseFloat(c.style.top) || 0, h = parseFloat(c.style.height) || 0, W = $('stage').clientWidth, B = $('tb'), A = $('ta');
  $('cut').hidden = st.full && st.cmp !== 'split'; $('cut').style.left = l + w * st.split + 'px'; $('cut').setAttribute('aria-valuenow', Math.round(st.split * 100)); B.style.top = A.style.top = ''; A.style.left = '';
  if (st.full) { B.style.left = l + 10 + 'px'; B.style.top = A.style.top = tp + 10 + 'px'; A.style.right = W - l - w + 10 + 'px'; if (two === 1) { A.style.right = 'auto'; A.style.left = l + w / 2 + 10 + 'px'; } if (two === 2) { A.style.right = 'auto'; A.style.left = l + 10 + 'px'; A.style.top = tp + h / 2 + 10 + 'px'; } B.hidden = st.cmp === 'flip' ? !st.raw : st.cmp === 'split' && st.split < .15; A.hidden = st.cmp === 'flip' ? st.raw : st.cmp === 'split' && st.split > .85; return; }
  const out = l > 70 ? -64 : 8; B.style.left = l + out + 'px'; A.style.right = W - l - w + (l > 70 ? -52 : 8) + 'px'; B.hidden = l <= 70 && st.split < .2; A.hidden = l <= 70 && st.split > .8;
}
const playing = on => { $('play').classList.toggle('on', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); };
let sTimer; function paint() { if (!ready) return; eng.draw(cur(), 1, orig ? 1 : two ? -two : st.full && st.cmp === 'flip' ? +st.raw : st.split); if (scopeOn && !sTimer) sTimer = setTimeout(() => { sTimer = 0; scope(); }, vid.paused ? 40 : 130); }
let orig = false, scopeOn = false, scopeKind = 'parade';
function scope() {
  if (!ready || !scopeOn) return; const c = $('scope'), x = c.getContext('2d'), W = c.width, H = c.height, w = 96, h = 128, d = eng.read(w, h, orig ? ZERO : cur(), orig ? 0 : 1);
  x.globalCompositeOperation = 'source-over'; x.fillStyle = '#0d0d0c'; x.fillRect(0, 0, W, H); x.strokeStyle = '#ffffff1f'; x.lineWidth = 1;
  const RGB = ['255,80,66', '84,226,120', '90,150,255'];
  if (scopeKind === 'vector') {
    const cx = W / 2, cy = H / 2, r = H * .46; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.moveTo(cx - r, cy); x.lineTo(cx + r, cy); x.moveTo(cx, cy - r); x.lineTo(cx, cy + r); x.stroke();
    x.strokeStyle = '#ffd9b8aa'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - r * Math.sin(.576), cy - r * Math.cos(.576)); x.stroke(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < d.length; i += 4) { const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255, y = R * .2126 + G * .7152 + B * .0722; x.fillStyle = `rgba(${d[i]},${d[i + 1]},${d[i + 2]},.4)`; x.fillRect(cx + (B - y) / 1.8556 * r * 3.4, cy - (R - y) / 1.5748 * r * 3.4, 2, 2); }
  } else {
    for (const g of [.25, .5, .75]) { x.beginPath(); x.moveTo(0, H * g); x.lineTo(W, H * g); x.stroke(); } x.globalCompositeOperation = 'lighter';
    if (scopeKind === 'parade') RGB.forEach((c, k) => { x.fillStyle = `rgba(${c},.17)`; for (let i = 0; i < w * h; i++) x.fillRect((k + .02 + (i % w) / w * .95) * W / 3, H - 3 - d[i * 4 + k] / 255 * (H - 6), 1.5, 1.5); });
    else RGB.forEach((c, k) => { const b = new Float32Array(64); for (let i = k; i < d.length; i += 4) b[d[i] >> 2]++; const m = [...b].sort((p, q) => q - p)[2] || 1; x.fillStyle = `rgba(${c},.62)`; x.beginPath(); x.moveTo(0, H); b.forEach((v, i) => x.lineTo(i / 63 * W, H - Math.min(1, Math.sqrt(v / m)) * (H - 6))); x.lineTo(W, H); x.fill(); });
  }
}
function grab() { if (vid.readyState >= 2) { eng.upload(vid, vid.videoWidth, vid.videoHeight); return true; } }
const seek = t => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; vid.removeEventListener('seeked', f); r(); } }; vid.addEventListener('seeked', f); vid.currentTime = t; setTimeout(f, 2500); });
function tick() {
  if (vid.paused) return; if (ready && grab()) { eng.seed = (eng.seed + 1) % 97; paint(); }
  const p = vid.currentTime / vid.duration * 1000; $('seek').value = p; $('time').textContent = vid.currentTime.toFixed(1) + ' s';
  vid.requestVideoFrameCallback ? vid.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
}
function fill(e) { e.style.setProperty('--f', (e.value - e.min) / (e.max - e.min) * 100 + '%'); }

async function fetchBlob(url, my) {
  const r = await fetch(url); if (!r.ok) throw Error('The sample could not be loaded.');
  if (!r.body) return r.blob(); const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (my === token) say(`Loading sample, ${(n / 1e6).toFixed(1)} MB`); }
  return new Blob(parts, { type: 'video/mp4' });
}
async function open(blob, name, key) {
  const my = ++token; ready = false; $('stage').classList.remove('measuring'); job?.cancel(); showFoot('idle'); $('go').disabled = true; vid.pause(); playing(false); st.clip = key; st.name = name; drawClips(); say('Opening ' + name);
  try {
    if (typeof blob === 'string') blob = await fetchBlob(blob, my); if (my !== token) return;
    st.blob = blob; st.log = 0; $('log').value = 0;
    if (vid.src) URL.revokeObjectURL(vid.src);
    const ok = new Promise((r, j) => { vid.onloadeddata = r; vid.onerror = () => j(Error('nodecode')); setTimeout(() => j(Error('nodecode')), 20000); });
    vid.src = URL.createObjectURL(blob); vid.load(); vid.play().then(() => my === token && vid.pause()).catch(() => { });
    await ok; if (my !== token) return; vid.pause();
    say(''); st.view = null; eng.view = null; $('zoom').setAttribute('aria-pressed', false); fit(); $('stage').classList.add('measuring'); await analyse(my); if (my !== token) return; $('stage').classList.remove('measuring');
    ready = true; thumbs(1); hist.length = 0; hi = -1; keepStep(); strip(my); reveal(); $('seek').value = 500; $('time').textContent = vid.currentTime.toFixed(1) + ' s'; estimate();
  } catch (e) {
    if (my !== token) return;
    say(e.message === 'nodecode' ? 'This browser cannot read that format. MP4 and MOV in H.264 or HEVC work here. ProRes and camera RAW need the server version.' : e.message);
  }
}
async function analyse(my) {
  const w = 96, h = Math.round(w * vid.videoHeight / vid.videoWidth), fr = [], hz = [], ns = []; eng.log = st.log;
  for (const p of [.12, .5, .85]) {
    await seek(vid.duration * p); if (my !== token) return; if (!grab()) continue; eng.draw(ZERO, 0, 1);
    const d = eng.read(w, h, ZERO); fr.push(d); hz.push(hazeOf(d, w, h)); ns.push(eng.sampleNoise());
  }
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  st.noise = eng.noise = med(ns); const dx = diagnose(fr, st.noise), haze = med(hz);
  st.auto = autoFix(dx, haze); st.v = { ...st.auto.v }; st.dx = { ...dx, haze };
  $('lognote').textContent = dx.logish && !st.log ? 'This clip looks flat, like log footage. If it is, pick your camera here.' : 'Shot in log? Pick your camera so the flat picture is converted first. Log support is a beta.';
  await seek(vid.duration * .5); grab(); drawFinds(); drawCtl(); thumbs(1);
}

function drawClips() {
  const l = SAMPLES.map(([n, k]) => [n, k]); if (st.own) l.unshift([st.own.name, 'own']);
  $('clips').replaceChildren(...l.map(([n, k]) => { const b = document.createElement('button'); b.textContent = n.length > 22 ? n.slice(0, 20) + '…' : n; b.setAttribute('aria-pressed', st.clip === k); b.onclick = () => k === 'own' ? open(st.own, st.own.name, 'own') : open(`samples/${k}.mp4`, n, k); return b; }));
}
function drawFinds() {
  $('auto').setAttribute('aria-checked', st.on); $('fixt').textContent = st.on ? 'Fixed automatically' : 'Auto fix is off';
  $('finds').style.opacity = st.on ? 1 : .45;
  $('finds').innerHTML = st.auto.f.map(([a, b, n]) => `<li style="--n:${n}%"><strong>${b}</strong><span>${a}</span><em>${n}</em></li>`).join('');
}
function drawCtl() {
  $('ctls').innerHTML = CTL.map(([k, l, m]) => `<div class="ctl"><label for="c-${k}">${l}</label><input id="c-${k}" data-k="${k}" type="range" min="${m * 100}" max="100" value="${Math.round(st.v[k] * 100)}"><output>${Math.round(st.v[k] * 100)}</output></div>`).join('');
  $('ctls').querySelectorAll('input').forEach(fill);
}
const PICKS = LOOKS.filter(l => l.pick).length, cats = [...new Set(LOOKS.map(l => l.group))];
const groups = () => ['Picks', 'Favourites', 'Mine', 'All', ...cats], favs = () => new Set(window.VM?.profile.favs || []);
const mineList = () => st.mine.map((m, i) => ({ m, i, name: m.name || `My look ${i + 1}` }));
function drawLooks() { // only the names are built here; pictures are drawn as they scroll into view
  const q = $('find').value.trim().toLowerCase(), g = st.group, f = favs(), hit = (n, c = '') => !q || (n + ' ' + c).toLowerCase().includes(q);
  const L = LOOKS.map((l, i) => [l, i]).filter(([l]) => hit(l.name, l.group) && (q || g === 'All' || (g === 'Picks' ? l.pick : g === 'Favourites' ? f.has(l.name) : l.group === g))), M = ['Mine', 'Picks', 'All'].includes(g) || q ? mineList().filter(x => hit(x.name)) : [];
  $('groups').innerHTML = groups().map(x => `<button aria-pressed="${!q && x === g}">${x}</button>`).join('');
  const card = (attr, name, on, fav) => { const d = document.createElement('div'); d.className = 'lk'; d.innerHTML = `<button class="t" ${attr} aria-pressed="${on}"><span class="pic"></span><span class="nm"></span></button>` + (fav == null ? '' : `<button class="fav" aria-pressed="${fav}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4.2 4.2 0 0 1 8-2 4.2 4.2 0 0 1 8 2c0 6-8 11-8 11z"/></svg></button>`); d.querySelector('.nm').textContent = name; d.querySelector('.fav')?.setAttribute('aria-label', 'Favourite ' + name); return d; };
  const out = [...(st.cube && !q && (g === 'Picks' || g === 'Mine') ? [card('data-i="-1"', 'Your LUT', st.look < 0)] : []), ...(L.length && !q && g !== 'Mine' && g !== 'Favourites' ? [] : []), ...M.map(x => card(`data-m="${x.i}"`, x.name, false)), ...L.map(([l, i]) => card(`data-i="${i}"`, l.name, i === st.look, f.has(l.name)))];
  $('count').textContent = `${out.length.toLocaleString('en-IN')} ${out.length === 1 ? 'look' : 'looks'}`;
  watch.disconnect(); seen.clear(); $('looks').replaceChildren(...(out.length ? out : [Object.assign(document.createElement('p'), { className: 'note', textContent: q ? 'No look matches that. Try a place, mood or category.' : g === 'Mine' ? 'Save one from the Colour tab and it appears here.' : 'Tap the heart on any look to keep it here.' })])); out.forEach(d => watch.observe(d));
}
const seen = new Set(), watch = new IntersectionObserver(es => { for (const e of es) { if (e.isIntersecting) seen.add(e.target); else { seen.delete(e.target); e.target.querySelector('canvas')?.remove(); } } thumbs(); }, { rootMargin: '160px 0px' });
const mark = f => $('looks').querySelectorAll('.t').forEach(b => b.setAttribute('aria-pressed', f(b)));
function setLook(i) { st.look = i; $('lname').textContent = i < 0 ? 'Your LUT' : LOOKS[i].name; morph(); mark(b => b.dataset.i === String(i)); paint(); }
// undo and redo
const hist = []; let hi = -1; const snap = () => JSON.stringify([st.v, st.on, st.look, st.mix, st.col]);
function keepStep() { const s = snap(); if (hist[hi] === s) return; hist.length = hi + 1; hist.push(s); if (hist.length > 60) hist.shift(); hi = hist.length - 1; undoUi(); }
function undoUi() { $('undo').disabled = hi < 1; $('redo').disabled = hi >= hist.length - 1; }
function step(d) { if (!ready || !hist[hi + d]) return; hi += d; [st.v, st.on, st.look, st.mix, st.col] = JSON.parse(hist[hi]); if (st.look < 0 && !st.cube) st.look = 0; $('mix').value = st.mix * 100; $('mixo').textContent = Math.round(st.mix * 100); fill($('mix')); drawCtl(); drawCol(); drawFinds(); mark(b => b.dataset.i === String(st.look)); morph(); undoUi(); }
// the finished fix wipes across the raw picture
function reveal() { const t = .5; if (calm) { st.split = t; fit(); return; } const t0 = performance.now(), my = token, f = now => { if (my !== token) return; const k = Math.min(1, (now - t0) / 1100); st.split = 1 - (1 - t) * (1 - (1 - k) ** 3); cut(); paint(); if (k < 1) requestAnimationFrame(f); }; st.split = 1; fit(); requestAnimationFrame(f); }
// frame strip behind the playhead, read with a second player so the picture never jumps
async function strip(my) {
  const c = $('strip'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = vid.src;
  try { await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; setTimeout(j, 8000); v.load(); }); const n = 9, w = c.width / n;
    for (let i = 0; i < n && my === token; i++) { await new Promise(r => { v.onseeked = r; v.currentTime = v.duration * (i + .5) / n; setTimeout(r, 1500); }); const k = Math.max(w / v.videoWidth, c.height / v.videoHeight), sw = w / k, sh = c.height / k; if (my === token) x.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, i * w, 0, w - 2, c.height); }
  } catch { } v.removeAttribute('src'); v.load();
}
function useMine(i) { const m = st.mine[i]; st.look = LOOKS.findIndex(l => l.name === m.base); st.mix = m.mix; st.col = structuredClone(m.col); $('mix').value = m.mix * 100; $('mixo').textContent = Math.round(m.mix * 100); fill($('mix')); drawCol(); morph(); mark(b => b.dataset.m === String(i)); paint(); }
const thumbCache = new Map();
function thumbLut(b) {
  if (b.dataset.m) { const m = st.mine[b.dataset.m]; return bake(LOOKS.find(l => l.name === m.base).p, m.mix, m.col, 17); }
  const i = +b.dataset.i, k = i + '|' + st.mix; if (i < 0) return bake(st.cube, st.mix, null, 17);
  if (!thumbCache.has(k)) { if (thumbCache.size > 200) thumbCache.clear(); thumbCache.set(k, bake(LOOKS[i].p, st.mix, null, 17)); } return thumbCache.get(k);
}
let tt, stale = 0, tj = 0; function thumbs(all) {
  if (all) stale++; clearTimeout(tt); tt = setTimeout(() => {
    if (!ready || !vid.videoWidth || $('p-look').hidden) return; const my = ++tj, r = vid.videoWidth / vid.videoHeight, want = .8, win = r < want ? [0, (1 - r / want) * .6, 1, r / want] : [(1 - want / r) / 2, 0, want / r, 1], W = 144, H = 180;
    const go = () => { if (my !== tj || !ready) return; const t0 = performance.now(); let did = 0;
      for (const d of seen) { let c = d.querySelector('canvas'); if (c && +c.dataset.v === stale) continue; if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; d.querySelector('.pic').append(c); } c.dataset.v = stale; eng.setLut(thumbLut(d.firstChild)); c.getContext('2d').putImageData(new ImageData(eng.read(W, H, cur(), 1, win), W, H), 0, 0); if (++did && performance.now() - t0 > 14) { put(shownLut); requestAnimationFrame(go); return; } }
      if (did) { put(shownLut); paint(); } }; go();
  }, 60);
}
const ZONES = ['Shadows', 'Midtones', 'Highlights'];
function drawCol() {
  if (!$('wheels').children.length) {
    $('wheels').innerHTML = ZONES.map((z, i) => `<div><div class="wheel" data-z="${i}" tabindex="0" role="group" aria-label="${z} tint, arrow keys to move"><i></i></div>${z}</div>`).join('');
    $('bands').innerHTML = BANDS.map(([n, h], i) => `<button style="--c:hsl(${h} 70% 52%)" aria-label="${n}" data-b="${i}"></button>`).join('');
  }
  $('wheels').querySelectorAll('.wheel').forEach((w, i) => { w.firstChild.style.left = 50 + st.col.w[i][0] * 50 + '%'; w.firstChild.style.top = 50 + st.col.w[i][1] * 50 + '%'; });
  $('bands').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === st.band));
  $('bandname').textContent = BANDS[st.band][0] + ' only';
  const row = (id, l, v, m = -100) => `<div class="ctl"><label for="k-${id}">${l}</label><input id="k-${id}" data-c="${id}" type="range" min="${m}" max="100" value="${Math.round(v * 100)}"><output>${Math.round(v * 100)}</output></div>`, h = st.col.h[st.band];
  $('cctl').innerHTML = row('0', 'Hue', h[0]) + row('1', 'Saturation', h[1]) + row('2', 'Brightness', h[2]) + '<p style="font-weight:600;margin:14px 0 0">Whole picture</p>' + row('sat', 'Saturation', st.col.sat) + row('fade', 'Faded blacks', st.col.fade, 0);
  $('cctl').querySelectorAll('input').forEach(fill);
}
function tab(t) { for (const b of $('tabs').children) { const on = b.dataset.t === t; b.setAttribute('aria-selected', on); if (on) { $('tabs').style.setProperty('--l', b.offsetLeft + 'px'); $('tabs').style.setProperty('--w', b.offsetWidth + 'px'); } $('p-' + b.dataset.t).hidden = !on; } if (t === 'look' && ready) thumbs(); }
function showFoot(x) { for (const k of ['idle', 'busy', 'done']) $(k).hidden = k !== x; }

/* ---------- export ---------- */
// r shape, short side in pixels, top frame rate, video data rate for a 1080 x 1920 picture at 30 frames
const EXPORTS = {
  original: { name: 'Original size, best quality' },
  reels: { name: 'Instagram Reels', r: 9 / 16, short: 1080, fps: 30, rate: 25e6 }, shorts: { name: 'YouTube Shorts', r: 9 / 16, short: 2160, fps: 60, rate: 12e6, max: 180 }, tiktok: { name: 'TikTok', r: 9 / 16, short: 1080, fps: 60, rate: 20e6 },
  feed: { name: 'Instagram feed, 4:5', r: 4 / 5, short: 1080, fps: 30, rate: 25e6 }, square: { name: 'Square, 1:1', r: 1, short: 1080, fps: 30, rate: 25e6 }, facebook: { name: 'Facebook Reels', r: 9 / 16, short: 1080, fps: 30, rate: 22e6 },
  youtube: { name: 'YouTube video, 16:9', r: 16 / 9, short: 2160, fps: 60, rate: 12e6 }, status: { name: 'WhatsApp Status, small file', r: 9 / 16, short: 720, fps: 30, rate: 9e6 },
};
const setSize = () => { const k = window.VM?.profile.size, was = $('size').value; $('size').value = EXPORTS[k] ? k : k === '1080' ? 'reels' : 'original'; if (ready && was !== $('size').value) estimate(); };
const lib = () => MB ||= import('./mediabunny.js');
async function plan() {
  const M = await lib(), input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(st.blob) }), vt = await input.getPrimaryVideoTrack();
  if (!vt) throw Error('No video track found in this file.');
  const at = await input.getPrimaryAudioTrack(), s = await vt.computePacketStats(240), W = await vt.getDisplayWidth(), H = await vt.getDisplayHeight(), dur = await input.computeDuration();
  const E = EXPORTS[$('size').value] || EXPORTS.original, src = Math.min(240, s.averagePacketRate || 30), skip = E.fps ? Math.max(1, Math.ceil(src / E.fps - .02)) : 1, fps = src / skip;
  let win = null, cw = W, ch = H; const odd = E.r && Math.abs(W / H / E.r - 1) > .02;
  if (odd && $('fit').value === 'fill') { if (W / H > E.r) cw = H * E.r; else ch = W / E.r; win = [(1 - cw / W) / 2, (1 - ch / H) / 2, cw / W, ch / H]; }
  const k = E.short ? Math.min(1, E.short / Math.min(cw, ch)) : 1, m8 = n => Math.round(n * k / 8) * 8, w = m8(cw), h = m8(ch), vh = E.r === 4 / 5 && h === 1352 ? 1350 : h, px = w * h / (1080 * 1920), quick = fps > 40 ? 1.5 : 1;
  const own = s.averageBitrate * k ** 1.2, base = E.rate ? E.rate * Math.max(.35, px) * quick : Math.max(own * 1.35, w * h * Math.min(fps, 60) * .14), rate = r => Math.round(Math.min(160e6, r));
  return { M, input, vt, at, W, H, w, h, vh, fps, skip, win, odd, dur, E, codecs: E.rate ? ['avc', 'hevc'] : ['hevc', 'avc'], rate: { avc: rate(base), hevc: rate(E.rate ? base * .75 : Math.max(own * 1.05, w * h * Math.min(fps, 60) * .1)) } };
}
async function estimate() {
  const my = token;
  try {
    if (!('VideoEncoder' in window)) { $('est').textContent = 'This browser can preview but not export. Use a current Chrome, Edge or Safari.'; return; }
    const p = await plan(); if (my !== token) return; if (!await p.vt.canDecode()) { $('est').textContent = 'This browser can play the clip but not export it. Try Safari or Chrome on another device.'; return; }
    $('fit').hidden = !p.odd; const mb = Math.max(1, Math.round(p.rate[p.codecs[0]] * p.dur / 8e6));
    $('est').textContent = p.E.max && p.dur > p.E.max ? `This clip is longer than 3 minutes, so YouTube will not treat it as a Short.` : `${p.w} × ${p.vh}, ${Math.round(p.fps)} frames a second, ${Math.round(p.rate[p.codecs[0]] / 1e6)} Mbps, about ${mb} MB`; $('go').disabled = false;
  } catch (e) { if (my === token) $('est').textContent = e.message; }
}
async function exportVideo() {
  let dead = false, out, ex, lock; job = { cancel() { dead = true; } }; const mine = job;
  vid.pause(); playing(false); showFoot('busy'); $('pt').textContent = 'Preparing'; const bar = $('prog').firstElementChild; bar.style.width = 0;
  try {
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const p = await plan(), { M } = p; let codec = null;
    for (const c of p.codecs) if (await M.canEncodeVideo(c, { width: p.w, height: p.vh, bitrate: p.rate[c], frameRate: p.fps })) { codec = c; break; }
    if (!codec) throw Error($('size').value === 'original' ? 'This device cannot encode the original size. Choose Instagram Reels and try again.' : 'This device cannot encode this video.');
    const cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;
    ex = new Engine(cv); ex.log = st.log; ex.noise = st.noise; ex.setLut(lut()); ex.view = p.win;
    if (Math.max(p.W, p.H) > ex.gl.getParameter(ex.gl.MAX_TEXTURE_SIZE)) throw Error('This clip is too large for this device.');
    const v = { ...cur() }, target = new M.BufferTarget();
    out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const vs = new M.VideoSampleSource({ codec, bitrate: p.rate[codec], keyFrameInterval: 1 }); out.addVideoTrack(vs);
    let as = null, ac = p.at && await p.at.getCodec(); const okA = ac && new M.Mp4OutputFormat().getSupportedCodecs().includes(ac);
    if (okA) { as = new M.EncodedAudioPacketSource(ac); out.addAudioTrack(as); }
    await out.start();
    const audio = async () => { if (!as) return; const cfg = await p.at.getDecoderConfig(); let first = true; for await (const k of new M.EncodedPacketSink(p.at).packets()) { if (dead) return; if (k.timestamp < 0) continue; await as.add(k, first ? { decoderConfig: cfg } : undefined); first = false; } as.close(); };
    const t0 = performance.now(), rot = await p.vt.getRotation(); let n = 0, seenF = 0; const total = Math.max(1, Math.round(p.dur * p.fps)), space = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
    const video = async () => {
      for await (const s of new M.VideoSampleSink(p.vt).samples()) {
        if (dead) { s.close(); return; }
        if (seenF++ % p.skip) { s.close(); continue; }
        const ts = Math.max(0, s.timestamp), du = s.duration * p.skip, f = s.toVideoFrame(); s.close();
        ex.upload(f, p.W, p.H, rot); f.close(); ex.seed = n % 97; const vf = new VideoFrame(ex.yuv(v, p.w, p.h), { format: 'I420', codedWidth: p.w, codedHeight: p.h, visibleRect: { x: 0, y: 0, width: p.w, height: p.vh }, displayWidth: p.w, displayHeight: p.vh, timestamp: Math.round(ts * 1e6), duration: Math.round(du * 1e6), colorSpace: space }), out1 = new M.VideoSample(vf);
        await vs.add(out1); out1.close(); n++;
        if (n % 10 === 1) { ex.draw(v, 1, 0); const c = $('mini'), x = c.getContext('2d'), k = Math.max(c.width / p.w, c.height / p.h); x.drawImage(cv, (c.width - p.w * k) / 2, (c.height - p.h * k) / 2, p.w * k, p.h * k); $('fr').textContent = `Frame ${n} of ${Math.max(n, total)}`; }
        if (n % 6 === 0) { const f = Math.min(.99, n / total), left = (performance.now() - t0) / f * (1 - f) / 1000; bar.style.width = f * 100 + '%'; $('pt').textContent = n > 20 ? `${Math.round(f * 100)}%, about ${left > 90 ? Math.round(left / 60) + ' min' : Math.ceil(left) + ' s'} left` : 'Rendering'; await wait(0); }
      }
      vs.close();
    };
    await Promise.all([video(), audio()]);
    if (dead) throw Error('cancel');
    $('pt').textContent = 'Finishing'; await out.finalize(); const buf = target.buffer;
    result = { blob: new Blob([buf], { type: 'video/mp4' }), name: st.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '_') + `_vividmatic_${$('size').value}.mp4`, n, codec, w: p.w, h: p.vh, secs: (performance.now() - t0) / 1000 };
    $('dt').textContent = `Ready for ${p.E.rate ? p.E.name.split(',')[0] : 'anywhere'}. ${p.w} × ${p.vh}, ${codec === 'hevc' ? 'HEVC' : 'H.264'}, ${(result.blob.size / 1e6).toFixed(0)} MB.`; if (job === mine) showFoot('done');
  } catch (e) {
    if (e.message !== 'cancel') console.error(e);
    try { if (out && out.state !== 'finalized') await out.cancel(); } catch { }
    if (job === mine) { showFoot('idle'); if (!dead) $('est').textContent = 'Export stopped: ' + e.message; }
  } finally { ex?.free(); lock?.release?.(); if (job === mine) job = null; }
}
async function save() {
  const d = await window.claude?.use?.('downloads'), b = $('save');
  if (!d) { if (!window.claude) { const f = new File([result.blob], result.name, { type: 'video/mp4' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(result.blob); a.download = result.name; a.click(); return; } $('dt').textContent = 'Saving is not available in this view. Open the page in a browser, signed in to Claude.'; return; }
  b.disabled = true;
  try { await d.save({ filename: result.name, data: result.blob }); $('dt').textContent = 'Handed to your device to save.'; }
  catch (e) { $('dt').textContent = e.code === 'declined' ? 'Not saved. Tap Save video when you are ready.' : e.code === 'too_large' ? 'Too large to save here. Go back and choose Instagram Reels.' : e.code === 'host_unavailable' ? 'This app cannot save files. Open the page in a browser.' : 'Could not save just now. Please try again.'; }
  b.disabled = false;
}

/* ---------- events ---------- */
$('log').innerHTML = LOGS.map((l, i) => `<option value="${i}">${l}</option>`).join('');
$('log').onchange = async e => { if (!ready) return; st.log = +e.target.value; vid.pause(); playing(false); say('Converting'); await analyse(token); say(''); paint(); };
$('file').onchange = e => { const f = e.target.files[0]; if (f) { st.own = f; open(f, f.name, 'own'); } e.target.value = ''; };
$('cube').onchange = async e => { const f = e.target.files[0], m = $('cubemsg'); e.target.value = ''; if (!f) return; m.hidden = false; try { st.cube = parseCube(await f.text()); m.textContent = f.name + ' added as Your LUT.'; st.group = 'Picks'; $('find').value = ''; st.look = -1; drawLooks(); setLook(-1); thumbs(); } catch (x) { m.textContent = x.message; } };
$('play').onclick = () => { if (!ready) return; if (vid.paused) { vid.play().then(() => { playing(true); tick(); }).catch(() => { }); } else { vid.pause(); playing(false); thumbs(1); } };
let sk = false; $('seek').oninput = async e => { if (!ready) return; vid.pause(); playing(false); if (sk) return; sk = true; let t; do { t = $('seek').value; await seek(t / 1000 * vid.duration * .999); if (grab()) paint(); $('time').textContent = vid.currentTime.toFixed(1) + ' s'; } while (t !== $('seek').value); sk = false; };
const mv = e => { const r = $('view').getBoundingClientRect(); st.split = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); cut(); if (vid.paused) paint(); };
$('stage').addEventListener('pointerdown', e => { if (e.target.closest('#bar,#msg,#hist,#tools,#scopebox,#cmpbar')) return; $('stage').setPointerCapture(e.pointerId);
  if (eng?.view && !e.target.closest('#cut')) { let p = [e.clientX, e.clientY]; $('stage').onpointermove = m => { const r = $('view').getBoundingClientRect(), w = eng.view; w[0] = Math.max(0, Math.min(1 - w[2], w[0] - (m.clientX - p[0]) / r.width * w[2])); w[1] = Math.max(0, Math.min(1 - w[3], w[1] - (m.clientY - p[1]) / r.height * w[3])); p = [m.clientX, m.clientY]; if (vid.paused) paint(); }; return; }
  if (st.full && st.cmp === 'flip') { st.raw = !st.raw; cut(); paint(); return; } if (two) return;
  mv(e); $('stage').onpointermove = mv; });
$('undo').onclick = () => step(-1); $('redo').onclick = () => step(1);
$('zoom').onclick = () => { if (!ready) return; eng.view = eng.view ? null : [.3, .3, .4, .4]; $('zoom').setAttribute('aria-pressed', !!eng.view); paint(); };
const full = on => { st.full = on; $('stage').classList.toggle('full', on); $('cmpbar').hidden = !on; if (on) scopes(false); fit(); };
$('full').onclick = () => { full(true); $('studio').requestFullscreen?.().catch(() => { }); }; $('unfull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); full(false); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && st.full) full(false); });
$('modes').onclick = e => { const m = e.target.dataset.c; if (!m) return; st.cmp = m; st.raw = false; for (const b of $('modes').children) b.setAttribute('aria-pressed', b === e.target); fit(); };
const hop = d => { if (!ready) return; const l = [...$('looks').querySelectorAll('.t[data-i]')].map(b => +b.dataset.i); if (!l.length) return; setLook(l[(l.indexOf(st.look) + d + l.length) % l.length]); keepStep(); }; $('prev').onclick = () => hop(-1); $('next').onclick = () => hop(1);
const hold = on => { orig = on && ready; $('orig').setAttribute('aria-pressed', orig); paint(); };
$('orig').onpointerdown = e => { $('orig').setPointerCapture(e.pointerId); hold(true); }; for (const x of ['pointerup', 'pointercancel', 'blur']) $('orig').addEventListener(x, () => hold(false));
$('orig').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }; $('orig').onkeyup = () => hold(false); $('orig').oncontextmenu = e => e.preventDefault();
const scopes = on => { scopeOn = on; $('scopebox').hidden = !on; $('scopeb').setAttribute('aria-pressed', on); paint(); }; $('scopeb').onclick = () => scopes(!scopeOn);
$('scopekind').onclick = e => { const k = e.target.dataset.s; if (!k) return; scopeKind = k; for (const b of $('scopekind').children) b.setAttribute('aria-pressed', b === e.target); scope(); };
$('side').addEventListener('change', () => ready && keepStep()); $('side').addEventListener('click', e => { if (ready && e.target.closest('button')) setTimeout(keepStep, 0); }); addEventListener('pointerup', () => ready && setTimeout(keepStep, 0));
addEventListener('keydown', e => { if ($('studio').hidden || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.key === 'Escape' && st.full && !document.fullscreenElement) $('unfull').click(); if (st.full && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); hop(e.key === 'ArrowUp' ? -1 : 1); } if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('play').click(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); step(e.shiftKey ? 1 : -1); } });
for (const x of ['pointerup', 'pointercancel']) $('stage').addEventListener(x, () => $('stage').onpointermove = null);
$('cut').onkeydown = e => { const d = { ArrowLeft: -.05, ArrowRight: .05 }[e.key]; if (d) { st.split = Math.min(1, Math.max(0, st.split + d)); cut(); paint(); e.preventDefault(); } };
$('tabs').onclick = e => e.target.dataset.t && tab(e.target.dataset.t);
$('auto').onclick = () => { if (!st.auto) return; st.on = !st.on; drawFinds(); paint(); thumbs(1); };
$('groups').onclick = e => { if (e.target.tagName !== 'BUTTON') return; st.group = e.target.textContent; $('find').value = ''; drawLooks(); $('p-look').scrollTop = 0; };
let ft; $('find').oninput = () => { clearTimeout(ft); ft = setTimeout(drawLooks, 160); };
$('looks').onclick = e => { const h = e.target.closest('.fav'); if (h) { const n = LOOKS[+h.previousSibling.dataset.i].name, f = favs(); f.has(n) ? f.delete(n) : f.add(n); h.setAttribute('aria-pressed', f.has(n)); window.VM?.save({ favs: [...f] }); return; } const b = e.target.closest('.t'); if (b && ready) b.dataset.m ? useMine(+b.dataset.m) : setLook(+b.dataset.i); };
$('mix').oninput = e => { st.mix = e.target.value / 100; $('mixo').textContent = e.target.value; fill(e.target); relut(); };
$('mix').onchange = () => ready && thumbs(1);
$('ctls').oninput = e => { const k = e.target.dataset.k; if (!st.on) { st.on = true; st.v = { ...ZERO }; const val = e.target.value; drawCtl(); e.target.value = val; drawFinds(); const n = $('c-' + k); n.value = val; } st.v[k] = e.target.value / 100; const n = $('c-' + k); n.nextElementSibling.textContent = e.target.value; fill(n); paint(); };
$('reset').onclick = () => { if (!st.auto) return; st.on = true; st.v = { ...st.auto.v }; drawCtl(); drawFinds(); paint(); };
const wheel = (el, x, y) => { const r = Math.hypot(x, y); if (r > 1) { x /= r; y /= r; } if (r < .06) x = y = 0; st.col.w[+el.dataset.z] = [x, y]; el.firstChild.style.left = 50 + x * 50 + '%'; el.firstChild.style.top = 50 + y * 50 + '%'; relut(); };
let wh = null; const wmove = e => { const r = wh.getBoundingClientRect(); wheel(wh, (e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); };
let lastTap = 0; $('wheels').addEventListener('pointerdown', e => { const w = e.target.closest('.wheel'); if (!w || !eng) return; if (e.timeStamp - lastTap < 320) { lastTap = 0; wheel(w, 0, 0); return; } lastTap = e.timeStamp; wh = w; w.setPointerCapture(e.pointerId); wmove(e); });
$('wheels').addEventListener('pointermove', e => wh && wmove(e)); for (const x of ['pointerup', 'pointercancel']) $('wheels').addEventListener(x, () => wh = null);
$('wheels').addEventListener('keydown', e => { const w = e.target.closest('.wheel'), d = { ArrowLeft: [-.08, 0], ArrowRight: [.08, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (w && d) { e.preventDefault(); const c = st.col.w[+w.dataset.z]; wheel(w, c[0] + d[0], c[1] + d[1]); } });
$('bands').onclick = e => { if (e.target.dataset.b) { st.band = +e.target.dataset.b; drawCol(); } };
$('cctl').oninput = e => { const k = e.target.dataset.c, v = e.target.value / 100; if (k === 'sat' || k === 'fade') st.col[k] = v; else st.col.h[st.band][+k] = v; e.target.nextElementSibling.textContent = e.target.value; fill(e.target); relut(); };
$('creset').onclick = () => { st.col = newColour(); drawCol(); relut(); };
$('keep').onclick = () => { const m = $('keepmsg'); if (st.look < 0) { m.textContent = 'A look based on your own LUT cannot be saved yet. Pick a built-in look first.'; return; } const list = [...st.mine, { name: `My look ${st.mine.length + 1}`, base: LOOKS[st.look].name, mix: st.mix, col: structuredClone(st.col) }]; st.mine = list; window.VM?.save({ looks: list }); m.textContent = window.VM?.user ? 'Saved to your account, under Looks, Mine.' : 'Saved on this device, under Looks, Mine. Sign in to keep it everywhere.'; drawLooks(); mark(b => b.dataset.m === String(st.mine.length - 1)); };
$('size').innerHTML = Object.entries(EXPORTS).map(([k, e]) => `<option value="${k}">${e.name}</option>`).join('');
$('size').onchange = () => { estimate(); window.VM?.save({ size: $('size').value }); }; $('fit').onchange = estimate; $('go').onclick = exportVideo; $('stop').onclick = () => job?.cancel(); $('save').onclick = save; $('again').onclick = () => { result = null; showFoot('idle'); };
new ResizeObserver(() => fit()).observe($('stage'));
document.addEventListener('visibilitychange', () => { if (document.hidden && !vid.paused) { vid.pause(); playing(false); } });

function start(s, file) {
  try { eng = new Engine($('view')); } catch (e) { say(e.message); return; }
  if (s) { st.look = Math.max(0, s.look ?? 1); st.mix = s.mix ?? .8; $('mix').value = st.mix * 100; $('mixo').textContent = $('mix').value; }
  if (s?.col?.w?.length === 3 && s.col.h?.length === 8) st.col = s.col;
  drawLooks(); drawCol(); setLook(st.look); fill($('mix')); tab('fix'); scopes(matchMedia('(min-width:860px)').matches);
  const k = SAMPLES.find(x => x[1] === s?.clip) || SAMPLES[0]; if (file) { st.own = file; open(file, file.name, 'own'); } else open(`samples/${k[1]}.mp4`, k[0], k[1]);
}
window.claude?.hot?.snapshot?.(() => ({ clip: st.clip, look: st.look, mix: st.mix, col: st.col }));
let started = false;
window.Vividmatic = {
  open(file, look) {
    const i = LOOKS.findIndex(l => l.name === look);
    if (!started) { started = true; if (window.VM) setSize(); const h = window.claude?.hot?.data; start(i >= 0 ? { ...h, look: i } : h, file); if (i >= 0) tab('look'); return; }
    if (i >= 0) { setLook(i); tab('look'); }
    if (file) { st.own = file; open(file, file.name, 'own'); }
  },
  close() { if (st.full) $('unfull').click(); job?.cancel(); vid.pause(); playing(false); },
};
const sync = () => { pull(); if (started) { if (window.VM) setSize(); drawLooks(); } }; addEventListener('profile', sync);
dispatchEvent(new Event('studio-ready'));
