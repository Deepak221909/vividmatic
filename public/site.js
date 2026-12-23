// Header links, before/after sliders, ads, affiliate links, and opening the studio.
{
  const C = window.RR || {}, $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const inClaude = !!window.claude, preview = inClaude || /^(localhost|127\.)/.test(location.hostname) || location.search.includes('preview');
  let page = document.baseURI.split('#')[0];

  // Amazon search links; the tag is added only when set
  const amazon = q => `https://www.amazon.in/s?k=${encodeURIComponent(q)}${C.amazonTag ? '&tag=' + encodeURIComponent(C.amazonTag) : ''}`;
  let adLib = false;
  function dress(root = document) {
    for (const a of $$('a[data-amz]', root)) { a.href = amazon(a.dataset.amz); a.target = '_blank'; a.rel = C.amazonTag ? 'sponsored nofollow noopener' : 'nofollow noopener'; }
    for (const e of $$('[data-aff]', root)) e.hidden = !(C.amazonTag || preview);
    for (const e of $$('[data-cfg]', root)) { const v = C[e.dataset.cfg]; e.textContent = v || (preview ? e.dataset.need : e.dataset.none || ''); }
    for (const ad of $$('.ad', root)) {
      const id = C.slots?.[ad.dataset.slot], box = ad.lastElementChild;
      if (C.adsense && id && !inClaude) {
        if (!adLib) { adLib = true; const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(C.adsense); document.head.append(s); }
        const i = document.createElement('ins'); i.className = 'adsbygoogle'; i.style.display = 'block'; Object.assign(i.dataset, { adClient: C.adsense, adSlot: id, adFormat: 'auto', fullWidthResponsive: 'true' }); box.replaceWith(i); (window.adsbygoogle = window.adsbygoogle || []).push({});
      } else if (preview) { box.className = 'ph'; box.textContent = 'Google ad goes here. Visitors do not see this box until your AdSense ID is added.'; }
      else ad.hidden = true;
    }
    $$('.cmp .h', root).forEach(h => h.setAttribute('aria-valuenow', 50));
  }

  // before/after
  const set = (h, p) => { p = Math.max(2, Math.min(98, p)); h.parentElement.style.setProperty('--x', p + '%'); h.setAttribute('aria-valuenow', Math.round(p)); };
  let drag = null;
  document.addEventListener('pointerdown', e => { const h = e.target.closest?.('.cmp .h'); if (h) { drag = h; h.setPointerCapture(e.pointerId); } });
  document.addEventListener('pointermove', e => { if (drag) { const r = drag.parentElement.getBoundingClientRect(); set(drag, (e.clientX - r.left) / r.width * 100); } });
  for (const x of ['pointerup', 'pointercancel']) document.addEventListener(x, () => drag = null);
  document.addEventListener('keydown', e => { const h = e.target.closest?.('.cmp .h'), d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (h && d) { e.preventDefault(); set(h, +h.getAttribute('aria-valuenow') + d); } });

  // studio
  const studio = document.getElementById('studio');
  function openStudio(file, look) { if (!studio) return; if (studio.hidden) { studio.classList.remove('in'); studio.hidden = false; void studio.offsetWidth; studio.classList.add('in'); } document.body.style.overflow = 'hidden'; const go = () => window.Vividmatic.open(file, look); window.Vividmatic ? go() : addEventListener('studio-ready', go, { once: true }); }
  function closeStudio() { if (!studio || studio.hidden) return; studio.hidden = true; document.body.style.overflow = ''; window.Vividmatic?.close(); }
  function route() { if (location.hash === '#studio') openStudio(); else closeStudio(); }
  addEventListener('hashchange', route);
  document.addEventListener('change', e => { if (e.target.id === 'heroFile' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; location.hash = 'studio'; openStudio(f); } });

  // inside Claude's preview, sub pages are swapped in place
  async function swap(url) {
    const [u, h] = url.split('#'); if (u !== page) { const r = await fetch(u); if (!r.ok) return; const d = new DOMParser().parseFromString(await r.text(), 'text/html'), m = d.querySelector('main'); for (const [s, k] of [['a[href]', 'href'], ['img', 'src']]) m.querySelectorAll(s).forEach(e => e.setAttribute(k, new URL(e.getAttribute(k), u).href)); document.querySelector('main').replaceWith(document.adoptNode(m)); page = u; dress(document.querySelector('main')); dispatchEvent(new Event('main-swapped')); }
    const t = h && h !== 'studio' && document.getElementById(h); t ? t.scrollIntoView() : scrollTo(0, 0);
  }
  document.addEventListener('click', e => {
    const chip = e.target.closest('.dock .chips button'); if (chip) { chip.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === chip)); const im = document.getElementById('heroAfter'); im.src = im.src.replace(/hero-[a-z-]+\.webp/, `hero-${chip.dataset.l}.webp`); return; }
    const a = e.target.closest('a[href]'); if (!a || a.target) return; const u = new URL(a.href);
    if (a.dataset.look && studio) { e.preventDefault(); location.hash = 'studio'; openStudio(null, a.dataset.look); return; }
    if (u.hash === '#studio' && studio) { e.preventDefault(); if (location.hash === '#studio') openStudio(); else location.hash = 'studio'; return; }
    if (a.hasAttribute('data-exit')) { e.preventDefault(); location.hash = ''; closeStudio(); if (a.dataset.exit) inClaude ? swap(u.href) : location.assign(u.href); return; }
    if (inClaude && /\.html$/.test(u.pathname)) { e.preventDefault(); closeStudio(); swap(u.href); }
  });
  $$('header.top a, .foot a').forEach(a => a.href = a.href); // absolute, so they still work after a swap
  dress(); route();
}
