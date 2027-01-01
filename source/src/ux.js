/* ================= Interaction layer (all apps) =================
   1 Pulse to confirm · 2 Expand the same element · 3 Crossfade icons with blur · 4 Rubber-band past the edge
   5 Reveal with masks · 6 Stage the focus · 7 Frequency of use · 8 Fitts's law · 9 Hick's law · 10 Doherty threshold
   Motion is skipped when the device asks for reduced motion. Nothing here changes what a button does. */
const UX = {
  rm: () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches),
  /* 1. Pulse to confirm: a short scale + ring on the thing that just changed (cart count, a saved toast, a stepper value) */
  pulse(el, strong) {
    if (!el || UX.rm()) return; el.classList.remove('ux-pulse', 'ux-pulse2'); void el.offsetWidth; el.classList.add(strong ? 'ux-pulse2' : 'ux-pulse');
    setTimeout(() => el.classList.remove('ux-pulse', 'ux-pulse2'), 650);
  },
  /* 3. Crossfade with blur: swap an icon or a value so the change reads as one element changing state */
  swap(el, html) {
    if (!el) return; if (UX.rm() || !el.animate) { el.innerHTML = html; return; }
    const out = el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 110, easing: 'ease-in' });
    out.onfinish = () => { el.innerHTML = html; el.animate([{ opacity: 0, filter: 'blur(4px)', transform: 'scale(.92)' }, { opacity: 1, filter: 'blur(0)', transform: 'scale(1)' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
  },
  /* 2. Expand the same element: the card that was tapped grows into the window that opens */
  lastTap: null,
  expandFrom(sh) {
    const t = UX.lastTap; UX.lastTap = null;
    if (!t || Date.now() - t.at > 700 || UX.rm() || !sh.animate) return false;
    const a = t.rect, b = sh.getBoundingClientRect(); if (!b.width || !b.height || a.width < 40) return false;
    const sx = a.width / b.width, sy = a.height / b.height;
    sh.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${sx}, ${sy})`, borderRadius: '18px', opacity: .6 },
      { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,.85,.25,1)' });
    return true;
  },
  /* 6. Stage the focus: the page steps back, the window's content comes in top-down, its main button last */
  stage(sh) {
    document.body.classList.add('ux-staged');
    if (UX.rm()) return;
    const body = sh.querySelector('.sbody'); if (!body) return;
    [...body.children].slice(0, 7).forEach((c, i) => { if (c.animate) c.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 40 + i * 35, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); });
    const cta = sh.querySelector('.sfoot .btn:not(.ghost), .rbfoot .btn:not(.ghost)'); if (cta) setTimeout(() => UX.pulse(cta), 380);
  },
  /* 7. Frequency of use: the categories a customer opens most come first */
  FREQ_KEY: 'tr_freq',
  freq() { try { return JSON.parse(localStorage.getItem(UX.FREQ_KEY) || '{}') || {}; } catch (e) { return {}; } },
  count(k) { const f = UX.freq(); f[k] = (f[k] || 0) + 1; try { localStorage.setItem(UX.FREQ_KEY, JSON.stringify(f)); } catch (e) { } },
  orderByUse(row) {   /* idempotent: re-checked whenever the page changes, so a redraw never undoes it; no change when already in order */
    if (!row) return; const f = UX.freq(), btns = [...row.querySelectorAll(':scope > button[data-go]')];
    if (btns.length < 2 || !btns.some(b => f[b.dataset.go])) return;
    if (!row.dataset.uxBase) row.dataset.uxBase = btns.map(b => b.dataset.go).join(',');   /* the row's own order, for ties */
    const base = row.dataset.uxBase.split(','), want = btns.slice().sort((x, y) => ((f[y.dataset.go] || 0) - (f[x.dataset.go] || 0)) || (base.indexOf(x.dataset.go) - base.indexOf(y.dataset.go)));
    if (want.every((b, i) => b === btns[i])) return; row.dataset.uxOrdered = '1'; want.forEach(b => row.appendChild(b));
  },
  /* 9. Hick's law: long filter rows show the first few choices and a "More" chip for the rest */
  HICK: 5,
  trim(row) {
    if (!row || row.dataset.uxOpen) return; const chips = [...row.querySelectorAll(':scope > .chip')]; if (chips.length <= UX.HICK + 1) return;
    const keep = chips.filter((c, i) => i < UX.HICK || c.classList.contains('on')), more = chips.filter(c => !keep.includes(c));
    more.forEach(c => c.hidden = true);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip uxmore'; b.textContent = 'More (' + more.length + ')'; b.setAttribute('aria-expanded', 'false');
    b.onclick = () => { row.dataset.uxOpen = '1'; more.forEach(c => c.hidden = false); b.remove(); const f = more[0]; if (f) f.focus(); };
    row.appendChild(b);
  },
  /* 10. Doherty threshold: the tapped button answers at once; the full-screen "Loading" only shows if the wait passes 400 ms */
  DOHERTY: 400, busyBtn: null, lastBtn: null, loadT: 0
};

/* ---- 1, 6, 2: hook the shared window (sheet), toast and loading ---- */
(function () {
  const _open = openSheet, _close = closeSheet, _toast = toast, _loading = loading;
  openSheet = function (html, opt) {
    const ov = $('#ov'), was = !!(ov && ov.classList.contains('show'));
    const r = _open(html, opt); const sh = $('#sheet');
    if (sh && !was) { UX.expandFrom(sh); UX.stage(sh); } else if (sh) UX.stage(sh);
    if (sh) { sh.querySelectorAll('.sbody.confirm .ok').forEach(o => UX.pulse(o, true)); UX.bands(sh); sh.querySelectorAll('.fchips').forEach(UX.trim); }
    return r;
  };
  closeSheet = function (fromBack) { const r = _close(fromBack); document.body.classList.remove('ux-staged'); return r; };
  toast = function (m) { _toast(m); if (/saved|added|sent|done|booked|paid|approved|copied|updated|thank/i.test(String(m))) UX.pulse($('#toast')); };
  loading = function (on, txt) {
    clearTimeout(UX.loadT);
    if (on) {
      const b = UX.lastBtn && Date.now() - UX.lastBtn.at < 1500 ? UX.lastBtn.el : null;
      if (b && document.contains(b)) { UX.busyBtn = b; b.classList.add('ux-busy'); b.setAttribute('aria-busy', 'true'); }
      $('#loadingText').textContent = txt || 'Loading…';
      UX.loadT = setTimeout(() => _loading(true, txt), UX.busyBtn ? UX.DOHERTY : 0);
    } else {
      _loading(false); if (UX.busyBtn) { UX.busyBtn.classList.remove('ux-busy'); UX.busyBtn.removeAttribute('aria-busy'); UX.busyBtn = null; }
    }
  };
})();

/* the last button / card pressed (2 Expand, 10 Doherty) */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('button, .btn, a.btn'); if (b) UX.lastBtn = { el: b, at: Date.now() };
  const c = e.target.closest && e.target.closest('.card, .lcard, .kcard, .vanrow, .scard, .rcard2');
  if (c) UX.lastTap = { rect: c.getBoundingClientRect(), at: Date.now() };
  const g = e.target.closest && e.target.closest('[data-go]'); if (g && /^(food|rentals|stays|tours)$/.test(g.dataset.go)) UX.count(g.dataset.go);
}, { capture: true, passive: true });

/* ---- 4. Rubber-band past the edge: horizontal rows and the window stretch a little, then spring back ---- */
UX.BAND_SEL = '.kpills, .fchips, .hscroll, .kscroll, .mcats, .atabs, .ptabs, .seg, .ssecs, .galstrip, .vtrips, .vpicks, .tripinfo';
UX.band = function (el, axis) {
  if (!el || el.dataset.uxBand) return; el.dataset.uxBand = '1';
  let x0 = 0, y0 = 0, d = 0, on = false;
  const atStart = () => axis === 'x' ? el.scrollLeft <= 0 : el.scrollTop <= 0, atEnd = () => axis === 'x' ? el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 : el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
  el.addEventListener('touchstart', e => { if (UX.rm() || e.touches.length > 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; d = 0; on = true; }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!on) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0, m = axis === 'x' ? dx : dy, o = axis === 'x' ? dy : dx;
    if (Math.abs(o) > Math.abs(m) && !d) { on = false; return; }
    if ((m > 0 && atStart()) || (m < 0 && atEnd())) {
      if (axis === 'y' && e.target.closest && e.target.closest('.map, .obplace, gmp-place-autocomplete, .leaflet-container, input, textarea, select')) return;
      d = Math.sign(m) * Math.min(80, Math.pow(Math.abs(m), .8));   /* resistance: the further you pull, the less it moves */
      el.style.transform = axis === 'x' ? `translateX(${d}px)` : `translateY(${d}px)`;
    }
  }, { passive: true });
  const end = () => { if (!on) return; on = false; if (!d) return; const from = el.style.transform; el.style.transform = '';
    if (el.animate) el.animate([{ transform: from }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' }); d = 0; };
  el.addEventListener('touchend', end, { passive: true }); el.addEventListener('touchcancel', end, { passive: true });
};
UX.bands = function (root) { (root || document).querySelectorAll(UX.BAND_SEL).forEach(r => UX.band(r, 'x')); };

/* ---- 5. Reveal with masks: photos and section titles wipe in as they scroll into view ---- */
UX.REVEAL_SEL = '.card .thumb, .card .vthumb, .kscroll > * img, .grid .card img, section .shead h2';
UX.io = ('IntersectionObserver' in window) ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); UX.io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
UX.reveal = function (root) {
  if (!UX.io || UX.rm()) return;
  (root || document).querySelectorAll(UX.REVEAL_SEL).forEach(el => { if (el.dataset.uxRv || el.offsetParent === null) return; el.dataset.uxRv = '1'; const r = el.getBoundingClientRect();   /* only what is showing (hidden views are picked up when they open) */
    if (r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0) return;   /* already on screen: show it as is (below the fold, or off to the side in a swipe row, it wipes in) */
    el.classList.add('ux-reveal'); UX.io.observe(el); });
};

/* ---- 1. the cart count pulses when it goes up ---- */
UX.watchCount = function (id) {
  const el = document.getElementById(id); if (!el || !window.MutationObserver) return; let n = +el.dataset.n || 0;
  new MutationObserver(() => { const m = +el.dataset.n || +el.textContent || 0; if (m > n) UX.pulse(el.closest('button') || el, true); n = m; }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-n'] });
};

/* keep everything applied as views render (a single light observer on the page, batched per frame) */
UX.scan = function () {
  UX.bands(document); UX.reveal(document);
  document.querySelectorAll('.kpills:not(.ssecs)').forEach(UX.orderByUse);
  document.querySelectorAll('main .fchips').forEach(UX.trim);
};
(function () {
  let q = 0; const run = () => { q = 0; try { UX.scan(); } catch (e) { } };
  const kick = () => { if (!q) q = requestAnimationFrame(run); };
  const start = () => { ['cartBadge', 'cartBadge2'].forEach(UX.watchCount); run();   /* apply at once on load; later changes are batched per frame */ if (window.MutationObserver) new MutationObserver(kick).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---- 3. steppers and counters crossfade their value; swapping From / To blurs through ---- */
document.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('.stepper button, .obstepper button, .qty button'); if (!s) return;
  const box = s.closest('.stepper, .obstepper, .qty'); const v = box && box.querySelector('b, output, span:not(.sr)');
  if (v && !UX.rm()) setTimeout(() => UX.pulse(v), 0);
}, true);

/* ---- 3. bottom bar: the tab that becomes active crossfades its icon (outline → filled) with a blur; From / To swap blurs through ---- */
(function () {
  const watch = () => document.querySelectorAll('.bnav button, #pbnav button').forEach(b => { if (b.dataset.uxNav || !window.MutationObserver) return; b.dataset.uxNav = '1'; let was = b.classList.contains('on');
    new MutationObserver(() => { const on = b.classList.contains('on'); if (on && !was) { const s = b.querySelector('svg'); if (s && s.animate && !UX.rm()) s.animate([{ opacity: .2, filter: 'blur(5px)', transform: 'scale(.8)' }, { opacity: 1, filter: 'blur(0)', transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); } was = on; }).observe(b, { attributes: true, attributeFilter: ['class'] }); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  setTimeout(watch, 1500); setTimeout(watch, 4000);
})();
document.addEventListener('click', e => {
  if (!(e.target.closest && e.target.closest('.vswap, #vnSw'))) return;
  setTimeout(() => document.querySelectorAll('#sheet .vanft .vaddr').forEach(v => { if (v.animate && !UX.rm()) v.animate([{ opacity: 0, filter: 'blur(6px)', transform: 'translateY(6px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); }), 0);
}, true);
