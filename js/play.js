/* The parts of the page you can play with: your own name tag, things to drag, the ballot,
   the castle gate, the homepage builder and the badminton rally. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  let agents = null;

  /* ---------- Drag something, let go, and an agent carries it back ---------- */
  function grab(el, label, s, paint) {
    let sx = 0, sy = 0, ox = 0, oy = 0, vx = 0, moved = 0;
    el.addEventListener('pointerdown', e => {
      if (e.button || !agents.on || s.busy) return;
      s.held = true; sx = e.clientX; sy = e.clientY; ox = s.x; oy = s.y; moved = 0; el.setPointerCapture(e.pointerId); el.classList.add('held');
    });
    el.addEventListener('pointermove', e => {
      if (!s.held) return; vx = vx * 0.7 + e.movementX * 0.3; s.x = ox + e.clientX - sx; s.y = oy + e.clientY - sy; s.r = clamp(vx * 0.9, -16, 16); moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); paint();
    });
    const drop = () => {
      if (!s.held) return; s.held = false; el.classList.remove('held');
      const back = () => { s.x = s.y = s.r = 0; s.busy = false; paint(); };
      if (moved < 6) return back();
      s.busy = true; const x = s.x, y = s.y, r = s.r;
      setTimeout(() => agents.carry(el, label, t => { s.x = x * (1 - t); s.y = y * (1 - t); s.r = r * (1 - t); paint(); }, back), 350);
    };
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
  }

  /* ---------- You are the thirteenth cursor ---------- */
  function you(layer) {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const tag = document.createElement('div'); tag.className = 'you'; tag.textContent = 'You'; layer.append(tag);
    const says = [['.held', 'You, dragging'], ['.deck .shot:not([data-k="0"])', 'Bring forward'], ['.lt,.note', 'Drag me'], ['.gate', 'Attack'], ['.open .scene,.finale .scene', 'Find a way'], ['.arena:not(.low) .scene', 'Smash it'], ['.scene', 'Spin me'], ['.sort', 'Sort it'], ['.jump button,.turn button', 'Go'], ['.blocks', 'Roll me'], ['.sticker', 'Throw me'], ['.finale a,.nav a,.top', 'Go'], ['.court canvas', 'Smash it'], ['[data-zoom]', 'Enlarge'], ['.live,.items a,.ways a', 'Open']];
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const step = () => { raf = 0; x += (tx - x) * 0.32; y += (ty - y) * 0.32; tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (Math.abs(tx - x) + Math.abs(ty - y) > 0.3) raf = requestAnimationFrame(step); };
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return; tx = e.clientX + 15; ty = e.clientY + 20; agents.near(e.clientX, e.clientY);
      const t = e.target.closest ? e.target : document.body, hit = says.find(s => t.closest(s[0])); tag.textContent = hit ? hit[1] : 'You';
      tag.classList.toggle('on', agents.on && !t.closest('input,textarea,dialog')); if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    addEventListener('scroll', () => { const t = document.elementFromPoint(tx - 15, ty - 20), hit = t && says.find(s => t.closest(s[0])); tag.textContent = hit ? hit[1] : 'You'; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { tag.classList.remove('on'); agents.near(-999, -999); });
  }

  /* ---------- PMPC: three windows in a stack ---------- */
  function deck() {
    const el = $('.deck'), shots = $$('.shot', el), tabs = $$('[role=tab]');
    function order(front, move) {
      const was = shots.findIndex(s => s.dataset.k === '0');
      shots.forEach((s, i) => { const k = (i - front + 3) % 3; s.dataset.k = k; s.style.setProperty('--k', k); s.tabIndex = k ? -1 : 0; });
      if (move && agents.on && was >= 0 && was !== front) shots[was].animate([{ translate: '0 0', rotate: '0deg' }, { translate: '-13% 9%', rotate: '-4deg', offset: 0.45 }, { translate: '0 0', rotate: '0deg' }], { duration: 720, easing: 'cubic-bezier(.3,.7,.2,1)' });
    }
    // A window at the back comes forward instead of zooming.
    shots.forEach((s, i) => s.addEventListener('click', e => { if (s.dataset.k !== '0') { e.stopPropagation(); tabs[i].click(); } }));
    el.addEventListener('pointermove', e => { if (!agents.on || e.pointerType === 'touch') return; const r = el.getBoundingClientRect(); el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 9 + 'deg'); el.style.setProperty('--rx', ((e.clientY - r.top) / r.height - 0.5) * -6 + 'deg'); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
    order(0); return order;
  }

  /* ---------- PMPC: a ballot with a receipt you can try to cheat ---------- */
  async function print(text) {
    if (window.crypto && crypto.subtle) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of text) { a = Math.imul(a ^ ch.charCodeAt(0), 2654435761); b = Math.imul(b ^ ch.charCodeAt(0), 1597334677); }
    return ((a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0')).toUpperCase();
  }
  const groups = s => s.match(/.{4}/g).join(' ');
  function ballot() {
    const f = $('#ballot'), paper = $('.receipt', f), names = $$('input', f).map(i => i.value); let salt = '', vote = '', stored = '', code = '';
    async function show(first) {
      const now = await print(salt + stored), ok = now === code;
      paper.innerHTML = '<b>Ballot receipt</b><dl><div><dt>Stored vote</dt><dd></dd></div><div><dt>Your code</dt><dd></dd></div><div><dt>Code now</dt><dd></dd></div></dl><p class="stamp"></p><button type="button"></button>';
      const dd = $$('dd', paper); dd[0].textContent = stored; dd[1].textContent = groups(code); dd[2].textContent = groups(now); dd[2].className = ok ? '' : 'bad';
      paper.classList.toggle('bad', !ok); $('.stamp', paper).textContent = ok ? 'Counted' : 'Tampered';
      const b = $('button', paper); b.textContent = ok ? 'Now try to cheat' : 'Put the vote back';
      b.addEventListener('click', async () => { stored = ok ? names[(names.indexOf(vote) + 1) % names.length] : vote; await show(); $('button', paper).focus(); });
      if (agents.on) {
        if (first) paper.animate([{ clipPath: 'inset(0 0 100% 0)', translate: '0 -14px' }, { clipPath: 'inset(0 0 0 0)', translate: '0 0' }], { duration: 620, easing: 'steps(9)' });
        $('.stamp', paper).animate([{ scale: 2.4, opacity: 0 }, { scale: 0.92, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { duration: 300, delay: first ? 560 : 0, fill: 'backwards', easing: 'cubic-bezier(.5,0,.9,.4)' });
      }
    }
    f.addEventListener('submit', async e => { e.preventDefault(); const c = $('input:checked', f); if (!c) return; vote = stored = c.value; salt = String(Math.random()); code = await print(salt + vote); show(true); });
  }

  /* ---------- Thronefall: rally the army and break the Royal Gate ---------- */
  function door(side) {
    const c = document.createElement('canvas'), W = c.width = 480, H = c.height = 540, g = c.getContext('2d');
    for (let i = 0; i < 5; i++) {
      const x = i * W / 5, l = rnd(0.8, 1.15), gr = g.createLinearGradient(x, 0, x + W / 5, 0); gr.addColorStop(0, `rgb(${74 * l},${42 * l},${23 * l})`); gr.addColorStop(0.3, `rgb(${108 * l},${63 * l},${34 * l})`); gr.addColorStop(1, `rgb(${62 * l},${34 * l},${18 * l})`); g.fillStyle = gr; g.fillRect(x, 0, W / 5, H);
      for (let k = 0; k < 26; k++) { const gx = x + rnd(4, W / 5 - 4); g.strokeStyle = `rgba(${Math.random() < 0.6 ? '20,9,3' : '190,120,70'},${rnd(0.08, 0.28)})`; g.lineWidth = rnd(0.6, 1.8); g.beginPath(); g.moveTo(gx, -5); g.bezierCurveTo(gx + rnd(-9, 9), H * 0.3, gx + rnd(-9, 9), H * 0.7, gx + rnd(-4, 4), H + 5); g.stroke(); }
      g.fillStyle = 'rgba(8,3,1,.85)'; g.fillRect(x - 2, 0, 4, H);
    }
    for (const y of [60, 250, 440]) {
      const gr = g.createLinearGradient(0, y, 0, y + 46); gr.addColorStop(0, '#6d6a72'); gr.addColorStop(0.18, '#3c3a42'); gr.addColorStop(0.85, '#1d1c22'); gr.addColorStop(1, '#0b0a0d'); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y + 6, W, 46); g.fillStyle = gr; g.fillRect(0, y, W, 46);
      for (let x = 34; x < W; x += 68) { g.fillStyle = '#0c0b0e'; g.beginPath(); g.arc(x + 1.5, y + 25, 10, 0, 7); g.fill(); const r = g.createRadialGradient(x - 3, y + 19, 1, x, y + 23, 10); r.addColorStop(0, '#c9c5d2'); r.addColorStop(0.5, '#6b6873'); r.addColorStop(1, '#2b2930'); g.fillStyle = r; g.beginPath(); g.arc(x, y + 23, 8.5, 0, 7); g.fill(); }
    }
    // Half of a gold crown on each door.
    g.save(); g.translate(side ? 0 : W, 273); g.fillStyle = '#1a0d06'; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#d99a2b'; g.stroke();
    const go = g.createLinearGradient(0, -60, 0, 60); go.addColorStop(0, '#ffe08a'); go.addColorStop(0.5, '#e8a52c'); go.addColorStop(1, '#a5660f'); g.fillStyle = go; g.beginPath(); g.moveTo(-70, 44); g.lineTo(-78, -30); g.lineTo(-38, 4); g.lineTo(0, -58); g.lineTo(38, 4); g.lineTo(78, -30); g.lineTo(70, 44); g.closePath(); g.fill(); g.fillRect(-70, 52, 140, 13); g.restore();
    const e = g.createLinearGradient(side ? 0 : W, 0, side ? 60 : W - 60, 0); e.addColorStop(0, 'rgba(0,0,0,.6)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, W, H);
    return c;
  }
  function gate() {
    const box = $('.siege'), shot = $('.shot', box), el = document.createElement('button'); el.type = 'button'; el.className = 'gate'; el.setAttribute('aria-label', 'Break the Royal Gate to see Thronefall');
    const L = door(0), R = door(1), fx = document.createElement('canvas'), bar = document.createElement('span'); fx.className = 'fx'; bar.className = 'hp'; bar.innerHTML = '<b>Royal Gate</b><i><s></s></i><em>Click to attack</em>';
    el.append(L, R, bar); box.append(el, fx); shot.tabIndex = -1;
    const g = fx.getContext('2d'), bits = []; let hp = 100, started = false, raf = 0, last = 0, timer = 0, open = false;
    function size() { const r = box.getBoundingClientRect(); fx.width = r.width; fx.height = r.height; }
    function frame(now) {
      raf = 0; const dt = Math.min(0.04, (now - last) / 1000); last = now; g.clearRect(0, 0, fx.width, fx.height);
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; } b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; g.save(); g.globalAlpha = Math.min(1, (b.life - b.t) * 4); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
      if (bits.length) raf = requestAnimationFrame(frame); else g.clearRect(0, 0, fx.width, fx.height);
    }
    function burst(x, y, n, f) {
      for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0.3), v = rnd(60, 360) * f, spark = Math.random() < 0.4; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: spark ? 300 : 900, a: rnd(0, 6), va: rnd(-14, 14), w: spark ? rnd(2, 4) : rnd(8, 26) * f, h: spark ? 2 : rnd(3, 6), c: spark ? '#ffd27a' : ['#8a5129', '#5d351a', '#a9683a'][i % 3], t: 0, life: rnd(0.4, 1) }); }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function crack(x, y, r) {      // cut into the wood where the blow landed
      const right = x > r.width / 2, c = right ? R : L, k = c.width / (r.width / 2), cx = (right ? x - r.width / 2 : x) * k, cy = y * c.height / r.height, d = c.getContext('2d');
      for (let i = 0; i < 6; i++) { let a = rnd(0, 6.28), px = cx, py = cy; const pts = [[px, py]]; for (let j = 0; j < 6; j++) { a += rnd(-0.6, 0.6); px += Math.cos(a) * rnd(9, 30); py += Math.sin(a) * rnd(12, 40); pts.push([px, py]); }
        for (const [o, w, col] of [[1.5, 2, 'rgba(236,170,110,.55)'], [0, 4, '#0a0402']]) { d.strokeStyle = col; d.lineWidth = w; d.beginPath(); pts.forEach((p, n) => n ? d.lineTo(p[0] + o, p[1] + o) : d.moveTo(p[0] + o, p[1] + o)); d.stroke(); } }
      d.fillStyle = '#0a0402'; d.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, q = rnd(7, 20); d.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } d.fill();
    }
    function hit(x, y, dmg) {
      if (open) return; const r = box.getBoundingClientRect(); hp = Math.max(0, hp - dmg); $('s', bar).style.width = hp + '%'; crack(x, y, r); burst(x, y, 14, 1);
      const p = dmg / 5; [L, R].forEach(c => c.animate([{ translate: '0 0' }, { translate: `${rnd(-p, p)}px ${rnd(-p, p)}px` }, { translate: `${rnd(-p, p)}px ${rnd(-p, p) / 2}px` }, { translate: '0 0' }], { duration: 190 }));
      if (!hp) fall();
    }
    function fall(now) {
      if (open) return; open = true; clearInterval(timer); agents.gather(null); shot.tabIndex = 0; const end = () => { const f = document.activeElement === el; el.remove(); if (f) shot.focus(); };
      if (now || !agents.on) return end();
      const r = box.getBoundingClientRect(); for (let i = 0; i < 5; i++) burst(r.width * rnd(0.35, 0.65), r.height * rnd(0.15, 0.9), 16, 1.5);
      bar.remove(); el.style.pointerEvents = 'none'; const o = { duration: 1100, easing: 'cubic-bezier(.3,.05,.2,1)', fill: 'forwards' };
      L.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-112deg)' }], o); R.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(112deg)' }], o).onfinish = end;
      shot.animate([{ scale: 1.25, filter: 'brightness(2.4)' }, { scale: 1, filter: 'brightness(1)' }], { duration: 1400, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    function rally() {
      if (started || open) return; started = true; $('em', bar).textContent = 'The army is here';
      agents.gather((i, now) => { const r = box.getBoundingClientRect(), a = i * 2.4, lunge = Math.max(0, Math.sin(now / 130 + i * 1.7)) * 26; return [r.left + r.width / 2 + Math.cos(a) * (r.width * 0.3 - lunge), r.top + r.height * 0.34 + Math.sin(a) * (r.height * 0.3 - lunge)]; });
      timer = setInterval(() => { const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; hit(r.width * rnd(0.22, 0.78), r.height * rnd(0.15, 0.75), 7); }, 330);
    }
    el.addEventListener('click', e => { const r = box.getBoundingClientRect(); rally(); hit(e.clientX ? e.clientX - r.left : r.width / 2, e.clientY ? e.clientY - r.top : r.height / 2, 13); });
    // Nobody attacks? The agents start without you, so the picture always shows in the end.
    let wait = 0; new IntersectionObserver(l => { clearTimeout(wait); if (l[0].isIntersecting && !started) wait = setTimeout(rally, 5000); }, { threshold: 0.6 }).observe(box);
    document.addEventListener('agents', () => { if (!agents.on) fall(true); }); addEventListener('resize', size); new ResizeObserver(size).observe(box);
  }

  /* ---------- Maasin WebWorks: type a name, watch the homepage get built ---------- */
  const KINDS = [
    [/caf|coffee|kape|tea|bake|bread|pan(a|e)d/i, 'Good mornings start at', 'Fresh coffee, warm bread and a seat by the window.', 'See the menu', '<path d="M50 78h70v34a30 30 0 0 1-30 30H80a30 30 0 0 1-30-30z" fill="var(--b)"/><path d="M120 86h12a14 14 0 0 1 0 30h-12" fill="none" stroke="var(--b)" stroke-width="8"/><path d="M68 62c-8-12 8-16 0-30M85 62c-8-12 8-16 0-30M102 62c-8-12 8-16 0-30" fill="none" stroke="var(--c)" stroke-width="6" stroke-linecap="round"/><path d="M36 152h100" stroke="var(--c)" stroke-width="8" stroke-linecap="round"/>', '#f4e6d2', '#3a1d10', '#d9592b'],
    [/gym|fit|sport|badminton|club|muscle/i, 'Get stronger at', 'Morning and evening sessions, for beginners and regulars.', 'Book a session', '<path d="M52 90h70" stroke="var(--c)" stroke-width="10"/><rect x="30" y="58" width="16" height="64" rx="5" fill="var(--b)"/><rect x="50" y="68" width="10" height="44" rx="4" fill="var(--b)"/><rect x="126" y="58" width="16" height="64" rx="5" fill="var(--b)"/><rect x="112" y="68" width="10" height="44" rx="4" fill="var(--b)"/>', '#101418', '#f2f5f0', '#c6ff3d'],
    [/clinic|dent|health|care|pharm|vet/i, 'Feel better at', 'Same-day visits with people who listen first.', 'Book a visit', '<circle cx="86" cy="90" r="58" fill="var(--c)"/><path d="M72 52h28v24h24v28h-24v24H72v-24H48V76h24z" fill="var(--a)"/>', '#e6f6f2', '#0c3b3a', '#12a08d'],
    [/store|shop|sari|mart|boutique|market/i, 'Everything you need, at', 'Order before noon and pick it up on your way home.', 'Start shopping', '<path d="M36 70h100l10 82H26z" fill="var(--c)"/><path d="M62 82V58a24 24 0 0 1 48 0v24" fill="none" stroke="var(--b)" stroke-width="8" stroke-linecap="round"/>', '#fff3c9', '#26203f', '#ff5d73'],
    [/./, 'Now open online:', 'Find us, message us and see what is new, all in one place.', 'Say hello', '<circle cx="112" cy="62" r="30" fill="var(--c)"/><path d="M0 128l44-52 34 36 26-24 68 70v22H0z" fill="var(--b)"/><path d="M0 152q22-12 44 0t44 0 44 0 44 0v30H0z" fill="var(--c)"/>', '#dff0ff', '#0d2745', '#ff7a33']
  ];
  function builder() {
    const f = $('#builder'), box = $('.studio'), again = $('.back', f); let mini = null;
    f.addEventListener('submit', e => {
      e.preventDefault(); const name = f.elements.biz.value.trim(); if (!name) return; const k = KINDS.find(q => q[0].test(name)); if (mini) mini.remove();
      mini = document.createElement('div'); mini.className = 'mini'; mini.style.cssText = `--a:${k[5]};--b:${k[6]};--c:${k[7]}`;
      mini.innerHTML = `<p class="m-nav" data-build="Nav"><b></b><span>Home</span><span>About</span><span>Contact</span></p><p class="m-h" data-build="Heading" data-type></p><p class="m-p" data-build="Copy" data-type>${k[2]}</p><p class="m-b" data-build="Button">${k[3]}</p><svg class="m-art" data-build="Picture" viewBox="0 0 176 180" aria-hidden="true">${k[4]}</svg>`;
      $('b', mini).textContent = name; $('.m-h', mini).textContent = k[1] + ' ' + name; box.append(mini); again.hidden = false;
      if (agents.on) mini.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const r = box.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight) box.scrollIntoView({ block: 'center' });
      setTimeout(() => $$('[data-build]', mini).forEach(agents.add), agents.on ? 380 : 0);
    });
    again.addEventListener('click', () => { if (mini) mini.remove(); mini = null; again.hidden = true; f.elements.biz.focus(); });
  }

  /* ---------- Badminton: two agents keep a rally going ---------- */
  function court() {
    if (document.documentElement.classList.contains('three')) return;   // js/arena.js plays it in 3D
    const box = $('.court'), cv = $('canvas', box), g = cv.getContext('2d'), A = agents.crew[Math.min(5, agents.crew.length - 1)], B = agents.crew[3], sheet = () => document.createElement('canvas'), floor = sheet(), net = sheet(), LAMPS = [0.13, 0.37, 0.63, 0.87];
    const score = $('.you-score', box); let W = 0, H = 0, D = 1, raf = 0, last = 0, near = false, rally = 0, mine = 0, flash = 0, pause = 0, mx = -99, my = -99, time = 0, shake = 0, pop = 0, lock = 0; const P = [{ a: A, swing: 9 }, { a: B, swing: 9 }].map(p => (p.c = p.a.el.style.getPropertyValue('--c') || '#fff', p)), trail = [], dust = [], waves = [], snaps = [];
    let f = null;                                              // the shuttle's current flight
    const spot = s => ({ x: W * (s ? rnd(0.7, 0.88) : rnd(0.12, 0.3)), y: H * rnd(0.5, 0.64) });
    function size() { const r = box.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 1.5); W = r.width; H = r.height; for (const c of [cv, floor, net]) { c.width = W * D; c.height = H * D; } arena(); f = null; still(); }
    const fly = (from, side, T, h, smash) => { const to = smash ? { x: W * (side ? rnd(0.72, 0.9) : rnd(0.1, 0.28)), y: H * 0.86 } : spot(side); f = { from, to, side, T, h, t: 0, smash, x: from.x, y: from.y, a: 0 }; };
    const serve = () => fly(spot(0), 1, 1.35, H * 0.42);
    // Where a player's cursor should stand so its racket meets the shuttle.
    const hand = s => (() => { const r = box.getBoundingClientRect(), go = f && !f.smash && f.side === s ? f.to : { x: W * (s ? 0.8 : 0.2), y: H * 0.62 }; return [r.left + go.x + (s ? 22 : -22), r.top + go.y + 44]; });
    const q = (x, z) => { const s = 0.68 + z * 0.32; return [W * (0.5 + (x - 0.5) * s), H * (0.63 + z * 0.3)]; };
    /* What does not move is painted once: the stands, the shining floor with its lines of light, and the net. */
    function arena() {
      let b = floor.getContext('2d'); b.setTransform(D, 0, 0, D, 0, 0); b.clearRect(0, 0, W, H); b.globalCompositeOperation = 'lighter'; const m = clamp(W / 1100, 0.5, 1.1);
      for (let r = 0; r < 10; r++) { const n = Math.round(W / (10 + r * 1.3)); for (let i = 0; i < n; i++) { const x = (i + (r % 2) / 2) / n * W + rnd(-2, 2), u = x / W - 0.5, y = H * (0.1 + r * 0.04) + u * u * H * 0.2 + rnd(-1.5, 1.5), hot = Math.random() < 0.13, a = rnd(0.04, 0.2) * (0.35 + r * 0.07); b.fillStyle = hot ? `rgba(255,196,160,${a * 1.7})` : `rgba(255,82,38,${a})`; b.beginPath(); b.arc(x, y, rnd(1.2, 2.7) * (0.7 + r * 0.05) * m, 0, 7); b.fill(); } }
      let l;
      b.save(); b.translate(W / 2, H * 0.8); b.scale(W * 0.62, H * 0.24); l = b.createRadialGradient(0, 0, 0, 0, 0, 1); l.addColorStop(0, 'rgba(255,92,36,.5)'); l.addColorStop(0.45, 'rgba(214,48,14,.27)'); l.addColorStop(1, 'rgba(90,14,6,0)'); b.fillStyle = l; b.fillRect(-1, -1, 2, 2); b.restore();
      for (const x of LAMPS) { b.save(); b.translate(W * (0.5 + (x - 0.5) * 0.9), H * 0.8); b.scale(W * 0.035, H * 0.17); l = b.createRadialGradient(0, 0, 0, 0, 0, 1); l.addColorStop(0, 'rgba(255,210,180,.3)'); l.addColorStop(1, 'rgba(255,120,70,0)'); b.fillStyle = l; b.fillRect(-1, -1, 2, 2); b.restore(); }
      const path = (...p) => { for (const [w, c] of [[13, 'rgba(255,74,28,.13)'], [6, 'rgba(255,92,44,.32)'], [2, 'rgba(255,214,192,.95)']]) { b.lineWidth = w * m; b.strokeStyle = c; b.lineJoin = b.lineCap = 'round'; b.beginPath(); p.forEach((v, i) => i ? b.lineTo(...q(...v)) : b.moveTo(...q(...v))); b.stroke(); } };
      path([0.03, 0], [0.97, 0], [0.97, 1], [0.03, 1], [0.03, 0]); path([0.03, 0.09], [0.97, 0.09]); path([0.03, 0.91], [0.97, 0.91]); path([0.36, 0], [0.36, 1]); path([0.64, 0], [0.64, 1]); path([0.03, 0.5], [0.36, 0.5]); path([0.64, 0.5], [0.97, 0.5]); path([0.09, 0], [0.09, 1]); path([0.91, 0], [0.91, 1]);
      for (const x of LAMPS) for (let i = -2; i < 3; i++) { b.shadowColor = '#ff9a6a'; b.shadowBlur = 22 * D; b.fillStyle = '#ffe9dc'; b.beginPath(); b.roundRect(W * x + i * 15 * m - 5 * m, H * 0.028, 10 * m, 6 * m, 2); b.fill(); } b.shadowBlur = 0;
      b = net.getContext('2d'); b.setTransform(D, 0, 0, D, 0, 0); b.clearRect(0, 0, W, H); const c = q(0.49, 0), d = q(0.51, 1), n = H * 0.27;
      l = b.createLinearGradient(0, c[1] - n, 0, d[1]); l.addColorStop(0, 'rgba(255,240,232,.16)'); l.addColorStop(1, 'rgba(255,74,28,.05)'); b.fillStyle = l; b.beginPath(); b.moveTo(...c); b.lineTo(...d); b.lineTo(d[0], d[1] - n * 1.2); b.lineTo(c[0], c[1] - n); b.fill();
      b.strokeStyle = 'rgba(255,236,226,.55)'; b.lineWidth = 1; for (let i = 0; i <= 12; i++) { const t = i / 12, x = c[0] + (d[0] - c[0]) * t, y = c[1] + (d[1] - c[1]) * t, h = n * (1 + t * 0.2); b.beginPath(); b.moveTo(x, y - h * 0.45); b.lineTo(x, y - h); b.stroke(); } for (let j = 0; j < 7; j++) { const t = 0.45 + j * 0.09; b.beginPath(); b.moveTo(c[0], c[1] - n * t); b.lineTo(d[0], d[1] - n * 1.2 * t); b.stroke(); }
      b.lineCap = 'round'; b.strokeStyle = '#d9c8bf'; b.lineWidth = 4 * m; for (const [p, h] of [[c, n], [d, n * 1.2]]) { b.beginPath(); b.moveTo(...p); b.lineTo(p[0], p[1] - h); b.stroke(); } b.shadowColor = '#ff6a35'; b.shadowBlur = 20 * D; b.strokeStyle = '#fff'; b.lineWidth = 5 * m; b.beginPath(); b.moveTo(c[0], c[1] - n); b.lineTo(d[0], d[1] - n * 1.2); b.stroke(); b.shadowBlur = 0;
    }
    function racket(x, y, s, k, c) {
      const hit = k < 0.32 ? Math.sin(k / 0.32 * Math.PI) : 0; g.save(); g.translate(x, y); g.rotate((s ? -1 : 1) * (0.05 + hit * 1.5)); g.lineCap = 'round'; g.shadowColor = c; g.shadowBlur = (12 + hit * 22) * D; g.strokeStyle = '#1b1416'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -17); g.stroke(); g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -17); g.lineTo(0, -36); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(0, -55, 14.5, 19, 0, 0, 7); g.fill(); g.stroke(); g.shadowBlur = 0; g.clip(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.8; for (let i = -15; i < 16; i += 5) { g.beginPath(); g.moveTo(i, -76); g.lineTo(i, -34); g.moveTo(-16, -55 + i); g.lineTo(16, -55 + i); g.stroke(); } g.restore();
    }
    function shuttle(x, y, a) {
      const z = clamp(W / 900, 0.8, 1.25), h = g.createRadialGradient(x, y, 0, x, y, 62 * z); h.addColorStop(0, 'rgba(255,170,120,.5)'); h.addColorStop(1, 'rgba(255,74,28,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = h; g.fillRect(x - 70, y - 70, 140, 140); g.globalCompositeOperation = 'source-over';
      g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); const w = g.createLinearGradient(0, -14, 0, 14); w.addColorStop(0, '#fff'); w.addColorStop(1, '#ffc3a6'); g.fillStyle = w; g.strokeStyle = 'rgba(120,34,12,.75)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(4, -5); g.lineTo(-24, -14); g.quadraticCurveTo(-28, 0, -24, 14); g.lineTo(4, 5); g.closePath(); g.fill(); for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(4, i * 1.8); g.lineTo(-25, i * 5.5); g.stroke(); } g.beginPath(); g.moveTo(-9, -8.5); g.quadraticCurveTo(-11, 0, -9, 8.5); g.stroke();
      g.fillStyle = '#ff4a1c'; g.beginPath(); g.arc(6, 0, 7, -Math.PI / 2, Math.PI / 2); g.lineTo(3, 6); g.lineTo(3, -6); g.fill(); g.restore();
    }
    /* The score hangs in the air behind the net and shines on the floor. */
    function number() {
      const hit = flash > 0, s = hit ? 'SMASH' : String(rally), z = 1 + (hit ? Math.pow(clamp(flash / 0.75, 0, 1), 6) * 0.35 : pop * 0.16), h = H * 0.6; g.font = `${h}px Anton, Impact, sans-serif`; g.textAlign = 'center'; const wide = W * 0.9;
      for (const mirror of [true, false]) { g.save(); g.translate(W / 2, H * (mirror ? 0.655 : 0.61)); g.scale(z, mirror ? -0.42 * z : z); const l = g.createLinearGradient(0, -h * 0.86, 0, 0), a = mirror ? 0.26 : 1; if (hit) { l.addColorStop(0, `rgba(255,255,255,${a})`); l.addColorStop(1, `rgba(255,150,100,${a * 0.75})`); } else { l.addColorStop(0, `rgba(255,96,48,${a * 0.92})`); l.addColorStop(0.55, `rgba(214,48,14,${a * 0.62})`); l.addColorStop(1, 'rgba(120,20,6,0)'); if (mirror) { l.addColorStop(0.999, 'rgba(255,90,40,.16)'); } } g.fillStyle = l; if (hit && !mirror) { g.shadowColor = '#ff4a1c'; g.shadowBlur = 60 * D; } g.fillText(s, 0, 0, wide); g.restore(); }
    }
    function paint() {
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.save(); if (shake > 0) g.translate(rnd(-1, 1) * shake * 12, rnd(-1, 1) * shake * 9); g.drawImage(floor, 0, 0, W, H); g.globalCompositeOperation = 'lighter';
      LAMPS.forEach((x, i) => { const to = W * (0.5 + (x - 0.5) * 0.62 + Math.sin(time * 0.55 + i * 1.9) * 0.05), w = W * 0.1, l = g.createLinearGradient(W * x, 0, to, H * 0.88), a = 0.2 + Math.max(0, flash) * 0.3; l.addColorStop(0, `rgba(255,206,176,${a})`); l.addColorStop(0.5, `rgba(255,110,60,${a * 0.26})`); l.addColorStop(1, 'rgba(255,74,28,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(W * x - 12, H * 0.035); g.lineTo(W * x + 12, H * 0.035); g.lineTo(to + w, H * 0.9); g.lineTo(to - w, H * 0.9); g.fill(); });
      snaps.forEach(s => { const a = 1 - s.t / 0.16, l = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 26); l.addColorStop(0, `rgba(255,255,255,${a})`); l.addColorStop(1, 'rgba(255,190,160,0)'); g.fillStyle = l; g.fillRect(s.x - 26, s.y - 26, 52, 52); });
      g.globalCompositeOperation = 'source-over'; number(); g.drawImage(net, 0, 0, W, H); g.globalCompositeOperation = 'lighter';
      if (f && !f.idle) { const u = clamp(f.t / f.T, 0, 1), y = H * (f.smash ? 0.86 : 0.8), r = 14 + (1 - u) * 46; g.strokeStyle = `rgba(255,190,150,${0.15 + u * 0.55})`; g.lineWidth = 2; g.beginPath(); g.ellipse(f.to.x, y, r, r * 0.28, 0, 0, 7); g.stroke(); }
      waves.forEach(w => { g.strokeStyle = `rgba(255,170,120,${0.9 * (1 - w.t)})`; g.lineWidth = 1 + 7 * (1 - w.t); g.beginPath(); g.ellipse(w.x, w.y, 10 + w.t * W * 0.22, 3 + w.t * W * 0.055, 0, 0, 7); g.stroke(); });
      g.lineCap = 'round'; for (let i = 1; i < trail.length; i++) { const k = i / trail.length; g.strokeStyle = `rgba(255,${Math.round(80 + 130 * k)},${Math.round(34 + 130 * k)},${k * k * 0.85})`; g.lineWidth = 1 + k * k * 11; g.beginPath(); g.moveTo(...trail[i - 1]); g.lineTo(...trail[i]); g.stroke(); } g.globalCompositeOperation = 'source-over';
      const r = box.getBoundingClientRect(); P.forEach((p, s) => { const free = agents.on && !p.a.job, x = free ? p.a.x - r.left : W * (s ? 0.8 : 0.2), y = free ? p.a.y - r.top : H * 0.75; if (x > 0 && x < W && y > 0 && y < H + 60) racket(x, y, s, p.swing, p.c); });
      if (f) { shuttle(f.x, f.y, f.a); if (lock > 0.02) { g.save(); g.translate(f.x, f.y); g.rotate(time * 1.6); g.strokeStyle = `rgba(255,255,255,${lock})`; g.lineWidth = 2.5; const R = 34 + (1 - lock) * 40; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, R, i * 1.571 + 0.25, i * 1.571 + 1.32); g.stroke(); } g.restore(); } }
      g.globalCompositeOperation = 'lighter'; dust.forEach(d => { const a = 1 - d.t / d.d, x = d.x + d.vx * d.t, y = Math.min(H * 0.97, d.y + d.vy * d.t + 420 * d.t * d.t); g.strokeStyle = `rgba(255,${Math.round(110 + 120 * a)},${Math.round(50 + 120 * a)},${a})`; g.lineWidth = 2.6 * a + 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - d.vx * 0.03, y - (d.vy + 840 * d.t) * 0.03); g.stroke(); }); g.globalCompositeOperation = 'source-over'; g.restore();
    }
    function still() { if (W) { if (!f) f = { x: W * 0.5, y: H * 0.17, a: 0.5, t: 0, T: 1, from: { x: W * 0.5, y: H * 0.17 }, to: { x: W * 0.8, y: H * 0.6 }, side: 1, h: 0, idle: true }; shake = lock = 0; paint(); } }
    function tick(now) {
      raf = 0; if (!near || !agents.on) return; const dt = Math.min(0.033, (now - last) / 1000); last = now; time += dt; flash -= dt; pop = Math.max(0, pop - dt * 3.4); shake = Math.max(0, shake - dt * 2.6); P.forEach(p => { p.swing += dt; }); for (const [l, d] of [[dust, 1], [waves, 1 / 0.7], [snaps, 1]]) for (let i = l.length; i--;) { l[i].t += dt * d; if (l[i].t > (l[i].d || 1)) l.splice(i, 1); }
      if (Math.random() < dt * (flash > -0.6 && mine ? 26 : 1.8)) { const x = rnd(0.03, 0.97), u = x - 0.5; snaps.push({ x: W * x, y: H * rnd(0.1, 0.44) + u * u * H * 0.2, t: 0, d: 0.16 }); }
      if (pause > 0) { pause -= dt; if (pause <= 0) { rally = 0; serve(); } }
      else if (!f || f.idle) serve();
      else {
        f.t += dt; const u = Math.min(1, f.t / f.T), px = f.x, py = f.y, e = f.smash ? u : 1 - Math.pow(1 - u, 1.5); f.x = f.from.x + (f.to.x - f.from.x) * e; f.y = f.from.y + (f.to.y - f.from.y) * u - f.h * 4 * u * (1 - u); if (Math.hypot(f.x - px, f.y - py) > 0.2) f.a = Math.atan2(f.y - py, f.x - px); trail.push([f.x, f.y]); if (trail.length > 20) trail.shift();
        if (!f.smash && u > 0.86) { const p = P[f.side]; if (p.swing > 0.6) p.swing = 0; }
        if (u >= 1) {
          if (f.smash) { mine++; score.textContent = mine; for (let i = 0; i < 46; i++) dust.push({ x: f.x, y: f.y, vx: rnd(-420, 420), vy: rnd(-460, -40), t: 0, d: rnd(0.4, 0.95) }); waves.push({ x: f.x, y: H * 0.86, t: 0 }, { x: f.x, y: H * 0.86, t: -0.18 }); shake = 1; pause = 1.2; trail.length = 0; }
          else { rally++; pop = 1; for (let i = 0; i < 8; i++) dust.push({ x: f.x, y: f.y, vx: rnd(-140, 140), vy: rnd(-160, 40), t: 0, d: rnd(0.2, 0.4) }); const deep = Math.random(); fly({ x: f.x, y: f.y }, 1 - f.side, 1 + deep * 0.6, H * (0.24 + deep * 0.2)); }
        }
      }
      const aim = f && !f.smash && !f.idle && pause <= 0 && Math.hypot(f.x - mx, f.y - my) < 100; lock += ((aim ? 1 : 0) - lock) * (1 - Math.exp(-dt * 14)); paint(); wake();
    }
    function wake() { if (!raf && near && agents.on) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    function post() { const on = near && agents.on; P.forEach((p, s) => agents.post(p.a, on ? hand(s) : null)); if (on) wake(); else still(); }
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, { passive: true }); cv.addEventListener('pointerleave', () => { mx = my = -999; });
    cv.addEventListener('pointerdown', e => {
      if (!agents.on || !f || f.smash || pause > 0) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (Math.hypot(f.x - x, f.y - y) > (e.pointerType === 'touch' ? 130 : 100)) return;
      trail.length = 0; flash = 0.75; shake = 0.35; fly({ x: f.x, y: f.y }, f.x < W / 2 ? 1 : 0, 0.24, 0, true); if (navigator.vibrate) navigator.vibrate(20);
    });
    new IntersectionObserver(l => { near = l[0].isIntersecting; post(); }, { threshold: 0.12 }).observe(box); document.addEventListener('agents', post); new ResizeObserver(size).observe(box); if (document.fonts) document.fonts.ready.then(still);
  }

  /* ---------- The photos hang in the dark: one court lamp follows you, or wanders by itself, and shows them in colour ---------- */
  function lamp() {
    const wall = $('.photos'), list = $$('button', wall), beam = document.createElement('i'), bulb = document.createElement('i'); beam.className = 'beam'; bulb.className = 'bulb'; for (const e of [beam, bulb]) e.setAttribute('aria-hidden', 'true'); wall.append(beam, bulb);
    let x = 0, y = 0, tx = 0, ty = 0, seen = -1e9, near = false, raf = 0, last = 0, time = 0, at = [], W = 1, H = 1;
    const size = () => { W = wall.clientWidth; H = wall.clientHeight; at = list.map(b => [b.offsetLeft, b.offsetTop]); if (!x) { x = W * 0.2; y = H * 0.45; } };
    const show = () => { list.forEach((b, i) => { b.style.setProperty('--x', (x - at[i][0]).toFixed(1) + 'px'); b.style.setProperty('--y', (y - at[i][1]).toFixed(1) + 'px'); }); const a = Math.atan2(x - W / 2, y + 170); beam.style.transform = `rotate(${-a}rad) scaleY(${(Math.hypot(x - W / 2, y + 170) / 560).toFixed(3)})`; bulb.style.transform = `rotate(${-a}rad)`; };
    const step = now => {
      raf = 0; if (!near || !agents.on) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; time += dt;
      if (now - seen > 1500) { tx = W * (0.5 + 0.45 * Math.sin(time * 0.45 - 1)); ty = H * (0.45 + 0.24 * Math.sin(time * 0.95)); } const k = 1 - Math.exp(-dt * (now - seen > 1500 ? 2.2 : 9)); x += (tx - x) * k; y += (ty - y) * k; show(); raf = requestAnimationFrame(step);
    };
    const go = () => { wall.classList.toggle('lit', near && agents.on); if (near && agents.on && !raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    addEventListener('pointermove', e => { if (!near || e.pointerType === 'touch') return; const r = wall.getBoundingClientRect(); if (e.clientY < r.top - 60 || e.clientY > r.bottom + 60) return; tx = e.clientX - r.left; ty = e.clientY - r.top; seen = performance.now(); }, { passive: true });
    new ResizeObserver(size).observe(wall); size(); show(); document.addEventListener('agents', go);
    new IntersectionObserver(l => { near = l[0].isIntersecting; if (near) list.forEach(b => b.style.setProperty('--src', `url("${$('img', b).src}")`)); go(); }, { rootMargin: '200px' }).observe(wall);
  }

  /* ---------- A larger picture follows the pointer over the project list ---------- */
  function peek() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const im = document.createElement('img'); im.className = 'peek'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); document.body.append(im); let x = 0, y = 0, tx = 0, ty = 0, on = false, raf = 0;
    const step = () => { raf = 0; const dx = tx - x; x += dx * 0.16; y += (ty - y) * 0.16; im.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${clamp(dx * 0.06, -9, 9).toFixed(2)}deg)`; if (on || Math.abs(dx) > 0.5) raf = requestAnimationFrame(step); };
    const list = $('.rows'); list.addEventListener('pointermove', e => { const li = e.target.closest('li'); if (!li || !agents.on || document.documentElement.classList.contains('three')) return; const src = $('img', li).src; if (im.src !== src) im.src = src; tx = Math.min(e.clientX + 34, innerWidth - 380); ty = clamp(e.clientY - 235, 80, innerHeight - 300); if (!on) { x = tx; y = ty + 30; } on = true; im.classList.add('on'); if (!raf) raf = requestAnimationFrame(step); });
    list.addEventListener('pointerleave', () => { on = false; im.classList.remove('on'); });
  }

  /* ---------- The belt speeds up with the scroll, the orange sheet opens as it arrives ---------- */
  function scrolling() {
    const lists = $$('.belt ul'), sheet = $('.record'); let last = scrollY, v = 0, raf = 0, anims = null;
    const step = () => {
      raf = 0; const d = scrollY - last; last = scrollY; v = v * 0.88 + Math.abs(d) * 0.12; if (!anims) anims = lists.flatMap(l => l.getAnimations());
      anims.forEach(a => { a.playbackRate = 1 + Math.min(7, v * 0.35); });
      const t = sheet.getBoundingClientRect().top; sheet.style.setProperty('--in', clamp((t - innerHeight * 0.25) / (innerHeight * 0.7), 0, 1).toFixed(3)); if (v > 0.05) raf = requestAnimationFrame(step);
    };
    const go = () => { if (agents.on) { if (!raf) raf = requestAnimationFrame(step); } else sheet.style.setProperty('--in', 0); }; addEventListener('scroll', go, { passive: true }); document.addEventListener('agents', go); go();
  }

  window.PLAY = {
    grab, front: null,
    init(a, layer) {
      agents = a; you(layer); this.front = deck(); ballot(); gate(); builder(); court(); lamp(); peek(); scrolling();
    // The little drawings and the gift only move while they can be seen.
    const eye = new IntersectionObserver(l => l.forEach(e => e.target.classList.toggle('seen', e.isIntersecting)), { rootMargin: '60px' }); for (const e of [$('.ways4'), $('.note')]) eye.observe(e);
      const note = $('.note'), s = { x: 0, y: 0, r: 0 }; grab(note, 'Note', s, () => { note.style.translate = `${s.x}px ${s.y}px`; note.style.rotate = s.r - 1.5 + 'deg'; });
    }
  };
})();
