/* Scrolling with weight: the wheel sets where to go and the page eases after it.
   Links to a section glide there. Touch, keyboard and the scrollbar stay exactly as the browser does them,
   and it all steps aside for reduced motion or when the visitor presses Stop. */
(function () {
  'use strict';
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const limit = () => Math.max(0, root.scrollHeight - innerHeight), keep = y => Math.max(0, Math.min(limit(), y)), jump = y => scrollTo({ top: y, behavior: 'instant' });
  const off = () => calm || root.classList.contains('still');
  let to = 0, at = 0, raf = 0, last = 0, trip = null;

  function step(now) {
    raf = 0; const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    // Someone else moved the page (keyboard, scrollbar, find in page): let go.
    if (Math.abs(scrollY - at) > 3 && Math.abs(scrollY - Math.round(at)) > 3) { trip = null; return; }
    if (trip) {
      const t = Math.min(1, (now - trip.t0) / trip.ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; if (trip.el) trip.b = keep(spot(trip.el));
      at = trip.a + (trip.b - trip.a) * e; jump(at); if (t >= 1) { const done = trip.done; trip = null; if (done) done(); return; }
    } else { to = keep(to); at += (to - at) * (1 - Math.exp(-dt * 8.5)); if (Math.abs(to - at) < 0.4) { at = to; jump(at); return; } jump(at); }
    raf = requestAnimationFrame(step);
  }
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

  /* Anything under the cursor that scrolls by itself keeps the wheel. */
  function inner(el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) { if (el.tagName === 'DIALOG') return true; if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true; } return false;
  }
  if (!calm) addEventListener('wheel', e => {
    if (!root.classList.contains('booted') && !window.PLAIN) { e.preventDefault(); return; } // the loader is on: the wheel only makes it hurry (js/foot.js)
    if (off() || e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.querySelector('dialog[open]') || inner(e.target, e.deltaY)) return;
    e.preventDefault(); if (!raf || trip) { trip = null; at = to = scrollY; }
    to = keep(to + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1)); start();
  }, { passive: false });
  for (const t of ['touchstart', 'pointerdown', 'keydown']) addEventListener(t, () => { trip = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } }, { passive: true, capture: true });

  const spot = el => { const s = getComputedStyle(el); return el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) - (parseFloat(s.scrollMarginTop) || 0); };
  function go(target, done) {
    const el = typeof target === 'number' ? null : target, b = keep(el ? spot(el) : target); if (off()) { jump(b); if (done) done(); return; }
    at = to = scrollY; trip = { a: at, b, el, t0: performance.now(), ms: Math.min(1900, 700 + Math.sqrt(Math.abs(b - at)) * 11), done }; start();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || a.classList.contains('skip') || off()) return;
    const el = a.hash.length > 1 && document.getElementById(a.hash.slice(1)); if (!el) return; e.preventDefault(); history.pushState(null, '', a.hash);
    go(a.hash === '#top' ? 0 : el, () => { if (!el.hasAttribute('tabindex') && !el.matches('a,button,input,textarea')) { el.tabIndex = -1; el.style.outline = 'none'; } el.focus({ preventScroll: true }); });
  });

  /* Where the page opens. A reload or the back button returns to the same spot, a link with #section goes there. The browser cannot do
     it alone: the 3D parts give the page its height after it has loaded. Until the loader is done the page stays at the top, where its film plays. */
  function note(at) { try { if (at) sessionStorage.place = JSON.stringify(at); return JSON.parse(sessionStorage.place || 'null'); } catch (err) { return null; } } // private window: it opens at the top
  const how = (performance.getEntriesByType('navigation')[0] || {}).type, was = how !== 'navigate' && note(), part = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  const spotTo = was ? was[0] > innerHeight && (() => was[0] / was[1] * limit()) : part && part.id !== 'top' && (() => spot(part));
  addEventListener('pagehide', () => { if (root.classList.contains('booted')) note([scrollY, Math.max(1, limit())]); });
  window.GLIDE = { go, due: !!spotTo, hold() { if (scrollY) jump(0); }, land() { history.scrollRestoration = 'auto'; if (spotTo) jump(keep(spotTo())); } };
})();
