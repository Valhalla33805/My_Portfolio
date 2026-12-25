(function main(late) {
  'use strict';
  if (window.PLAIN) return; // this came too late: the page has opened without its scripts (see index.html)
  window.READY = true; document.documentElement.classList.remove('wait'); document.querySelector('.me').loading = 'eager';
  // Let the first frame show before the heavy work starts, so the loader is already moving, and give the fonts a moment.
  if (!late && !document.hidden) { requestAnimationFrame(() => setTimeout(() => Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 400))]).then(() => main(true)))); return; }
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; window.GLIDE.hold();

  /* ---------- Stack belt: copy the list once so it loops, and start both together so no gap can open ---------- */
  const belt = $('.belt ul'), copy = belt.cloneNode(true); copy.setAttribute('aria-hidden', 'true'); belt.after(copy);
  const back = $('.belt').cloneNode(true); back.classList.add('back'); back.setAttribute('aria-hidden', 'true'); $('.belt').after(back);
  requestAnimationFrame(() => $$('.belt ul').forEach(u => u.getAnimations().forEach(a => { a.startTime = document.timeline.currentTime; })));

  /* ---------- PORTFOLIO fills the width ---------- */
  const word = $('.word'), text = $('.word span');
  function fit() {
    word.style.fontSize = '100px'; const w = text.getBoundingClientRect().width;
    if (w) word.style.fontSize = (word.clientWidth / w * 100).toFixed(1) + 'px';
  }
  fit(); addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit);

  /* ---------- Agents ---------- */
  const small = innerWidth < 760, count = small ? 7 : 12, dock = $('.dock'), live = $('.dock b'), stop = $('.stop'), again = $('.again');
  const agents = window.AGENTS.create({ layer: $('.agents'), count, onCount: n => { live.textContent = n; } });
  live.textContent = count;
  // The 3D reel and sea. With reduced motion, or without WebGL, the same projects show as a plain list.
  const flat = err => { console.error(err); root.classList.remove('three', 'deep'); root.classList.add('no3d'); $('.reel').style.height = ''; };
  // First, so its shaders build in the background while the rest of the page sets itself up.
  let scene; if (!calm && window.SCENE) try { scene = window.SCENE.init(agents); } catch (err) { flat(err); } if (!scene) root.classList.add('no3d');
  window.PLAY.init(agents, $('.agents')); window.HERO.init(agents); window.FOOT.init(agents); window.HALL.init(agents);
  $$('.items [data-tab]').forEach(a => a.addEventListener('click', () => { const t = $$('[role=tab]')[a.dataset.tab]; if (t.getAttribute('aria-selected') !== 'true') t.click(); }));
  // Light follows the cursor across the glass cards.
  $$('.card').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--gx', (e.clientX - r.left).toFixed(0) + 'px'); c.style.setProperty('--gy', (e.clientY - r.top).toFixed(0) + 'px'); }, { passive: true }));
  // The pair of project cards leans towards the cursor.
  if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) $$('.pair .card').forEach(c => { c.addEventListener('pointermove', e => { if (!agents.on) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; c.style.rotate = `${(-y).toFixed(3)} ${x.toFixed(3)} 0 ${(Math.hypot(x, y) * 5).toFixed(2)}deg`; }, { passive: true }); c.addEventListener('pointerleave', () => { c.style.rotate = ''; }); });
  const parts = $$('[data-build]'), tell = () => { root.classList.toggle('still', !agents.on); document.dispatchEvent(new Event('agents')); };
  agents.pile($('#form .btn'));

  const seen = new IntersectionObserver(list => {
    for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); agents.add(e.target); }
  }, { rootMargin: '0px 0px -7% 0px' });

  function halt() {
    agents.stop(dock); parts.forEach(p => seen.unobserve(p));
    stop.textContent = 'Start'; stop.setAttribute('aria-pressed', 'true'); dock.classList.add('off'); again.disabled = true; tell();
  }
  if (calm) { root.classList.add('booted'); halt(); dock.hidden = true; window.GLIDE.land(); }
  else {
    Promise.resolve(scene).catch(flat).then(() => window.FOOT.boot(window.AGENTS.CREW, () => { agents.enter(); parts.forEach(p => seen.observe(p)); }, () => root.classList.add('booted')));
  }

  stop.addEventListener('click', () => {
    if (agents.on) return halt();
    agents.go(); stop.textContent = 'Stop'; stop.setAttribute('aria-pressed', 'false'); dock.classList.remove('off'); again.disabled = false; tell(); rebuild();
  });
  function rebuild(scope) {
    const list = (scope ? $$('[data-build]', scope) : parts).filter(p => { const r = p.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
    list.forEach(p => { if (!p.classList.contains('building')) { p.classList.remove('built', 'lit'); agents.add(p); } });
  }
  again.addEventListener('click', () => rebuild());
  // Keyboard focus never lands on something still hidden.
  document.addEventListener('focusin', e => { const p = e.target.closest('[data-build]:not(.built)'); if (p) agents.done(p); });

  if (!calm) {
    // Click an empty spot to call everyone over. Hover a project and an agent frames it.
    document.addEventListener('click', e => { if (e.clientX && !e.target.closest('a,button,input,textarea,label,dialog,canvas,[data-grab],.note,.finale,.reel,.open')) agents.swarm(e.clientX, e.clientY); });
    if (matchMedia('(hover: hover)').matches) $$('.rows li, .shot, .photos button').forEach(el => {
      const label = el.matches('li') ? $('b', el).textContent : 'Image';
      el.addEventListener('mouseenter', () => { if (el.classList.contains('built')) agents.watch(el, label); });
      el.addEventListener('mouseleave', () => agents.watch(null));
    });
  }

  /* ---------- PMPC folders ---------- */
  const tabs = $$('[role=tab]');
  function pick(tab, focus) {
    tabs.forEach(t => { const me = t === tab; t.setAttribute('aria-selected', me); t.tabIndex = me ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !me; });
    const panel = $('#' + tab.getAttribute('aria-controls')); if (focus) tab.focus(); window.PLAY.front(tabs.indexOf(tab), true);
    $$('[data-build]', panel).forEach(p => { seen.unobserve(p); if (!p.classList.contains('building')) { p.classList.remove('built', 'lit'); agents.add(p); } });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { if (t.getAttribute('aria-selected') !== 'true') pick(t); });
    t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); } });
  });

  /* ---------- Progress line and current section ---------- */
  // Away from the portrait, agents with nothing to do put their name tags away so the page stays easy to read.
  const portrait = $('.hero'), layer = $('.agents');
  const line = $('.progress'), links = $$('.nav nav a'), sections = links.map(a => $(a.hash)); let queued = false;
  function follow() {
    queued = false; line.style.transform = `scaleY(${scrollY / Math.max(1, root.scrollHeight - innerHeight)})`;
    layer.classList.toggle('tidy', portrait.getBoundingClientRect().bottom < innerHeight * 0.45);
    let at = 0; sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.45) at = i; });
    if (scrollY + innerHeight > root.scrollHeight - 40) at = sections.length - 1;
    links.forEach((a, i) => i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const bar = links[at].parentNode; bar.style.setProperty('--x', links[at].offsetLeft + 'px'); bar.style.setProperty('--w', links[at].offsetWidth + 'px');
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); follow();

  /* ---------- Picture viewer ---------- */
  const zoom = $('#zoom'), big = $('img', zoom), cap = $('p', zoom);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-zoom]');
    if (b) { const im = $('img', b); big.src = im.currentSrc || im.src; big.alt = im.alt; cap.textContent = im.alt; agents.watch(null); zoom.showModal(); }
    else if (e.target === zoom) zoom.close();
  });
  $$('[data-zoom]').forEach(b => b.setAttribute('aria-label', 'Enlarge: ' + $('img', b).alt));

  // The message leaves as a paper plane, with the agents flying behind it.
  function plane() {
    if (!agents.on) return;
    const r = send.getBoundingClientRect(), x0 = r.left + 60, y0 = r.top, t0 = performance.now(), el = document.createElement('div'); el.className = 'plane';
    el.innerHTML = '<svg viewBox="0 0 120 80" width="132" height="88"><path d="M118 4 2 34l34 13z" fill="#fff"/><path d="M118 4 36 47l8 29z" fill="#b9b0ae"/><path d="M118 4 44 76l16-20z" fill="#7d7472"/><path d="M118 4 50 51l34 24z" fill="#f3ead9"/></svg>'; $('.agents').append(el);
    const path = t => { const e = Math.max(0, t) * 0.6; return [x0 + e * e * innerWidth * 0.42 + e * 90, y0 - e * 70 - e * e * e * innerHeight * 0.32 + Math.sin(e * 5) * 16]; };
    const step = () => { const t = (performance.now() - t0) / 1000, p = path(t), q = path(t + 0.03); el.style.transform = `translate(${p[0]}px,${p[1]}px) rotate(${Math.atan2(q[1] - p[1], q[0] - p[0]) + 0.25}rad) scale(${Math.min(1, t * 5)})`; if (t < 3.6) requestAnimationFrame(step); else el.remove(); }; step();
    agents.gather((i, now) => { const t = (now - t0) / 1000 - 0.1 - Math.floor(i / 2) * 0.09, p = path(t), w = (i % 2 ? 1 : -1) * (22 + Math.floor(i / 2) * 15); return [p[0] - 60, p[1] + 40 + w]; }, 3500);
  }

  /* ---------- Contact form (Formspree) ---------- */
  const form = $('#form'), status = $('.status', form), send = $('.btn', form);
  form.addEventListener('submit', async e => {
    e.preventDefault(); send.disabled = true; status.textContent = 'Sending…';
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status);
      form.reset(); status.textContent = 'Got it. I will reply to your email.'; plane();
    } catch (err) { status.textContent = 'That did not send. Try again, or message me on Messenger.'; }
    send.disabled = false;
  });
})();
