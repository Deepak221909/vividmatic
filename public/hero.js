// Home page motion. The hero runs the studio's own engine on a real clip; the cube plots each look's colour table.
import { Engine } from './engine.js';
import { LOOKS, bake } from './looks.js';
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, $ = i => document.getElementById(i);
const studioOpen = () => !!$('studio') && !$('studio').hidden, ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const recipe = n => LOOKS.find(l => l.name === n).p;
const FIX = { exposure: 0, shadows: .58, highlights: .25, contrast: .08, blacks: .26, clarity: .28, dehaze: 0, warmth: -.08, tint: -.08, vibrance: .24, denoise: 0, sharpen: .3, vignette: 0, grain: 0 }; // what Auto fix chose for this clip
const seen = el => { const o = { on: true }; new IntersectionObserver(e => o.on = e.at(-1).isIntersecting, { threshold: .05 }).observe(el); return o; };
const mixLut = (a, b, t) => { const d = new Float32Array(a.d.length); for (let i = 0; i < d.length; i++) d[i] = a.d[i] + (b.d[i] - a.d[i]) * t; return { n: a.n, d }; };

function live() {
  const cv = $('heroLive'); if (!cv || cv.dataset.on) return; cv.dataset.on = 1;
  const box = cv.closest('.cmp'), chips = [...document.querySelectorAll('.chips button')], names = chips.map(c => c.textContent.trim()), vis = seen(box);
  const luts = names.map(n => bake(recipe(n), .85, null, 17)); let cur = 0, from = luts[0], t0 = 0, dwell = 0, mine = false, touched = false, last = 0, eng, shown = luts[0], frames = 0;
  const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src: new URL('samples/hero.mp4', document.baseURI).href }); v.setAttribute('playsinline', '');
  const pick = (i, by) => { from = shown; cur = i; t0 = performance.now(); dwell = 0; mine ||= by; chips.forEach((c, k) => { c.setAttribute('aria-pressed', k === i); c.style.setProperty('--p', 0); }); $('lookName').textContent = names[i]; };
  chips.forEach((c, i) => c.addEventListener('click', () => pick(i, true)));
  box.querySelector('.h').addEventListener('pointerdown', () => touched = true); box.querySelector('.h').addEventListener('keydown', () => touched = true);
  $('lookName').textContent = names[0]; if (still) return;
  const sc = $('heroScope'), sx = sc.getContext('2d');
  function scope() {
    const w = 72, h = 96, d = eng.read(w, h, FIX, 1), W = sc.width, H = sc.height; sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, W, H); sx.globalCompositeOperation = 'lighter';
    ['255,70,60', '70,220,110', '80,140,255'].forEach((c, k) => { sx.fillStyle = `rgba(${c},.2)`; for (let i = 0; i < w * h; i++) { const x = (k + (i % w) / w * .94) * W / 3; sx.fillRect(x, H - 3 - d[i * 4 + k] / 255 * (H - 6), 1.6, 1.6); } });
  }
  function frame(now) {
    if (!cv.isConnected) { v.pause(); eng.free(); return; } requestAnimationFrame(frame);
    if (!vis.on || document.hidden || studioOpen()) { if (!v.paused) v.pause(); last = now; return; }
    if (v.paused) v.play().catch(() => { }); if (v.readyState < 2) return; const dt = Math.min(100, now - last); if (dt < 30) return; last = now;
    const k = Math.min(1, (now - t0) / 900); if (k < 1 || shown !== luts[cur]) { shown = k < 1 ? mixLut(from, luts[cur], ease(k)) : luts[cur]; eng.setLut(shown); }
    if (!mine) { dwell += dt / 4200; chips[cur].style.setProperty('--p', Math.min(1, dwell)); if (dwell >= 1) pick((cur + 1) % names.length, false); }
    let x = parseFloat(box.style.getPropertyValue('--x')) || 50; if (!touched) { x = 50 + Math.sin(now / 2600) * 24; box.style.setProperty('--x', x + '%'); }
    eng.upload(v, v.videoWidth, v.videoHeight); eng.seed = ++frames % 97; if (frames % 5 === 0) scope(); eng.draw(FIX, 1, x / 100); if (!cv.classList.contains('on')) cv.classList.add('on');
  }
  try { eng = new Engine(cv); eng.noise = .002; eng.setLut(luts[0]); } catch { return; }
  const size = () => { const w = Math.min(900, Math.round(box.clientWidth * Math.min(devicePixelRatio || 1, 1.5))); cv.width = w; cv.height = Math.round(w * 16 / 9); }; size(); new ResizeObserver(size).observe(box);
  v.play().catch(() => { }); requestAnimationFrame(frame);
}

function cube() {
  const cv = $('cube3d'); if (!cv || cv.dataset.on) return; cv.dataset.on = 1; const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return;
  const N = 15, btn = [...document.querySelectorAll('#cubeLooks button')], vis = seen(cv);
  const mk = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;' + s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
  const R = 'uniform vec2 uR;uniform float uA,uS;vec4 pj(vec3 c){vec3 q=c-.5;float a=uR.x,b=uR.y;q=vec3(q.x*cos(a)+q.z*sin(a),q.y,q.z*cos(a)-q.x*sin(a));q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b));float w=2.5-q.z;return vec4(q.x*2.45/uA,q.y*2.45,-q.z*.3*w,w);}';
  const P = mk(`in vec3 a,b;uniform float uT;out vec3 c;${R}void main(){c=mix(a,b,uT);gl_Position=pj(c);gl_PointSize=uS*2.4/gl_Position.w;}`, 'in vec3 c;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);float k=smoothstep(.5,.42,r);if(k<.02)discard;o=vec4(c*(1.12-.5*r)+.03,1.)*k;}');
  const L = mk(`in vec3 a;${R}void main(){gl_Position=pj(a);}`, 'out vec4 o;void main(){o=vec4(.45,.36,.33,.5)*.6;}');
  const table = n => { const t = bake(recipe(n), 1, null, N), o = new Float32Array(N ** 3 * 3); for (let i = 0; i < N ** 3; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = t.d[i * 4 + k]; return o; };
  const buf = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()], edges = []; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) for (const j of [i, i | b]) edges.push(j & 1, j >> 1 & 1, j >> 2 & 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf[2]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edges), gl.STATIC_DRAW);
  let A = table('Original colour'), B = A, t0 = 0, cur = 0, auto = !still, next = performance.now() + 2600, rx = .7, ry = .42, drag = null, spun = 0;
  const up = () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[0]); gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, buf[1]); gl.bufferData(gl.ARRAY_BUFFER, B, gl.DYNAMIC_DRAW); }; up();
  const go = i => { const k = still ? 1 : ease(Math.min(1, (performance.now() - t0) / 1300)), M = A.map((v, j) => v + (B[j] - v) * k); A = M; B = table(btn[i].dataset.n); t0 = performance.now(); cur = i; up(); btn.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); if (still) draw(); };
  btn.forEach((b, i) => b.addEventListener('click', () => { auto = false; go(i); }));
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (!drag) return; rx += (e.clientX - drag[0]) * .008; ry = Math.max(-1, Math.min(1, ry + (e.clientY - drag[1]) * .006)); drag = [e.clientX, e.clientY]; if (still) draw(); }); for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, () => drag = null);
  const at = (p, n, b) => { const l = gl.getAttribLocation(p, n); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); };
  function draw() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.max(2, r.width * d | 0), h = Math.max(2, r.height * d | 0); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
    for (const p of [L, P]) { gl.useProgram(p); gl.uniform2f(gl.getUniformLocation(p, 'uR'), rx, ry); gl.uniform1f(gl.getUniformLocation(p, 'uA'), w / h); gl.uniform1f(gl.getUniformLocation(p, 'uS'), h * .019);
      if (p === L) { at(p, 'a', buf[2]); gl.drawArrays(gl.LINES, 0, 24); } else { at(p, 'a', buf[0]); at(p, 'b', buf[1]); gl.uniform1f(gl.getUniformLocation(p, 'uT'), still ? 1 : ease(Math.min(1, (performance.now() - t0) / 1300))); gl.drawArrays(gl.POINTS, 0, N ** 3); } }
  }
  function loop(now) { if (!cv.isConnected) return; requestAnimationFrame(loop); if (!vis.on || studioOpen() || document.hidden) { next = Math.max(next, now + 1200); spun = now; return; } if (!drag) rx += Math.min(50, now - spun) * .00028; spun = now; if (auto && now > next) { go((cur + 1) % btn.length); next = now + 3600; } draw(); }
  still ? draw() : requestAnimationFrame(loop);
}

function scan() { // sweeps the repair across the picture once it comes into view, counting up what was applied
  const box = $('scan'); if (!box || box.dataset.on || still) return; box.dataset.on = 1; const rows = [...document.querySelectorAll('.facts li')];
  const run = () => { const t0 = performance.now(); box.classList.add('scanning'); let stop = false; box.querySelector('.h').addEventListener('pointerdown', () => stop = true, { once: true });
    const f = now => { const t = Math.min(1, (now - t0) / 3200); if (!stop) box.style.setProperty('--x', (t < .8 ? 98 - 92 * ease(t / .8) : 6 + 44 * ease((t - .8) / .2)) + '%'); rows.forEach((r, i) => { const k = Math.max(0, Math.min(1, (t - i * .18) / .24)); r.classList.toggle('hit', k > 0 && k < 1); const n = r.querySelector('em'); n.textContent = Math.round(n.dataset.n * k); r.style.setProperty('--w', n.dataset.n * k + '%'); }); if (t < 1) requestAnimationFrame(f); else box.classList.remove('scanning'); }; requestAnimationFrame(f); };
  const io = new IntersectionObserver(e => { if (e.at(-1).isIntersecting) { io.disconnect(); run(); } }, { threshold: .45 }); io.observe(box);
}
const init = () => { live(); cube(); scan(); }; init(); addEventListener('main-swapped', init);
