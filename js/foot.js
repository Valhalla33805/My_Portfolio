/* The footer: seven 3D letter blocks that roll through four words, the tile wall
   behind them, stickers you can throw, and small touches shared with the rest of the page. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Every word needs exactly seven letters. The second part is the line shown above the blocks.
  const WORDS = [
    ['ALJOMAR', 'That is me. Nice to meet you.'],
    ['SYSTEMS', 'Three linked sites for one cooperative.'],
    ['GAMEDEV', 'Thronefall is live on Roblox.'],
    ['SALAMAT', 'Thank you, in Filipino. For scrolling this far.']
  ];

  /* ---------- Text that turns like a block on hover ---------- */
  function rolls() {
    $$('.nav nav a, .finale a, .finale .top').forEach(a => {
      const t = a.textContent.trim(), box = document.createElement('span'); box.className = 'roll'; box.innerHTML = '<i></i><i aria-hidden="true"></i>';
      box.children[0].textContent = box.children[1].textContent = t; a.textContent = ''; a.append(box);
    });
  }

  /* ---------- Buttons lean toward the cursor ---------- */
  function magnets(agents) {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    $$('.btn, .mono-a, .dock button, .finale .top').forEach(b => {
      b.classList.add('magnet');
      b.addEventListener('pointermove', e => { if (!agents.on) return; const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1)}px`; });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  }

  function clock() {
    const t = $('.now b'), s = $('.now span'), f = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }), h = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', hourCycle: 'h23' });
    const show = () => { const d = new Date(), n = +h.format(d); t.textContent = f.format(d); s.textContent = n < 6 ? 'Probably asleep' : 'Probably building something'; }; show(); setInterval(show, 10000);
  }

  function init(agents) {
    const foot = $('.finale'), main = $('main'), cam = $('.blocks'), say = $('.say'), cv = $('.dots'), g = cv.getContext('2d'), stickers = $$('.sticker').map((el, i) => ({ el, i, z: +el.dataset.z, x: 0, y: 0, r: 0 }));
    rolls(); magnets(agents); clock();

    /* ---- build the blocks ---- */
    const B = [...WORDS[0][0]].map((_, i) => {
      const el = document.createElement('span'); el.className = 'block'; el.innerHTML = '<span class="cube">' + WORDS.map((w, k) => `<i class="f${k}">${w[0][i]}</i>`).join('') + '<i class="side l"></i><i class="side r"></i></span>';
      cam.append(el); return { el, i, cube: el.firstChild, faces: $$('i', el).slice(0, 4), a: 0, v: 0, to: 0, y: 0, vy: 0, drop: 0, z: 0, squash: 0, vs: 0, cx: 0, away: 0 };
    });
    let word = 0, turn = 0, W = 0, H = 0, bh = 0, p = 0, raf = 0, last = 0, time = 0, seen = false, nextRoll = 0, mx = 0, my = 0, tx = 0, ty = 0, px = -999, py = -999, hot = 0, top0 = 0; const waves = [];

    function speak() { const t = WORDS[word][1]; say.innerHTML = ''; t.split(' ').forEach((w, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.className = 'w'; n.textContent = w; n.style.animationDelay = i * 45 + 'ms'; o.append(n); say.append(o, ' '); }); }
    function roll(from) {
      turn++; word = turn % 4; speak(); nextRoll = time + 6.5;
      B.forEach(b => { clearTimeout(b.t); const wait = Math.abs(b.i - from) * 70; if (agents.on) b.t = setTimeout(() => { b.to = turn * 90; b.v += 60; b.vy -= 260; }, wait); else { b.to = b.a = turn * 90; b.v = 0; } }); wake(); if (!agents.on) frame(performance.now(), true);
    }

    function size() {
      const r = foot.getBoundingClientRect(); W = r.width; H = r.height; const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); bh = B[0].el.offsetHeight; let left = 0; top0 = 0; for (let o = cam; o && o !== foot; o = o.offsetParent) { left += o.offsetLeft; top0 += o.offsetTop; }
      B.forEach(b => { b.cx = left + b.el.offsetLeft + b.el.offsetWidth / 2; b.cube.style.setProperty('--r', bh / 2 + 'px'); }); frame(performance.now(), true);
    }

    /* ---- a flat drawing of the tile wall: what shows before the 3D one arrives, or where there is no 3D ---- */
    function tiles() {
      const s = W < 760 ? 34 : 46, R = 210, x0 = (W % s) / 2 - s, y0 = top0 % s - s, glow = g.createRadialGradient(W / 2, top0, 0, W / 2, top0, Math.max(W, H) * 0.62); glow.addColorStop(0, '#a32c0c'); glow.addColorStop(0.45, '#4a1408'); glow.addColorStop(1, '#0a0607'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
      const P = [0, 1, 2, 3, 4].map(() => new Path2D());
      for (let y = y0, j = 0; y < H; y += s, j++) for (let x = x0, i = 0; x < W; x += s, i++) {
        const n = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1, cx = x + s / 2, cy = y + s / 2, d = Math.hypot(cx - px, cy - py); let v = d < R ? hot * (1 - d / R) : 0;
        for (const w of waves) { const q = Math.hypot(cx - w.x, cy - w.y) - w.t * 620; if (Math.abs(q) < 80) v += Math.cos(q / 80 * 1.57) * (1 - w.t / 1.1) * w.k; }
        P[v > 0.62 ? 4 : v > 0.26 ? 3 : n > 0.72 ? 2 : n > 0.36 ? 1 : 0].rect(x + 1.2, y + 1.2, s - 2.4, s - 2.4);
      }
      ['#0a080b', '#0e0c10', '#131116', '#2b120d', '#5c1d0e'].forEach((c, k) => { g.fillStyle = c; g.fill(P[k]); });
    }

    const covered = () => main.getBoundingClientRect().bottom >= innerHeight - 1;
    function frame(now, still) {
      const dt = still ? 0 : Math.min(0.033, (now - last) / 1000); last = now; time += dt; const vis = innerHeight - main.getBoundingClientRect().bottom; p = clamp(vis / Math.min(H, innerHeight), 0, 1); const on = agents.on && !still;
      if (p > 0.3 && !seen) enter(); if (p < 0.04 && seen && agents.on) { seen = false; foot.classList.remove('seen'); }
      if (seen && on && time > nextRoll && !B.some(b => b.away)) roll(Math.floor(Math.random() * 7));
      mx += (tx - mx) * (on ? 0.07 : 1); my += (ty - my) * (on ? 0.07 : 1); hot += ((px > -900 ? 1 : 0) - hot) * 0.09;
      const e = agents.on ? 1 - p : 0; cam.style.transform = `translateY(${(-e * H * 0.16).toFixed(1)}px) rotateX(${(-my * 9 - e * 34).toFixed(2)}deg) rotateY(${(mx * 13).toFixed(2)}deg)`;
      for (const b of B) {
        if (agents.on && b.drop > 0) { b.drop -= dt; b.el.style.visibility = 'hidden'; if (b.drop <= 0) { b.el.style.visibility = ''; b.y = -H * 0.9; b.vy = 300; } continue; }
        if (!agents.on) { clearTimeout(b.t); b.to = b.a = turn * 90; b.v = b.vy = b.vs = b.y = b.z = b.squash = b.away = b.drop = 0; b.el.style.visibility = ''; }
        b.v += ((b.to - b.a) * 95 - b.v * 13.5) * dt; b.a += b.v * dt;
        // Real weight: blocks fall, land, squash a little and light up the tiles behind them.
        b.vy += 3400 * dt; b.y += b.vy * dt; if (b.y > 0) { if (b.vy > 420 && on) { waves.push({ x: b.cx, y: top0 + bh, t: 0, k: clamp(b.vy / 1500, 0.25, 1) }); b.vs = -b.vy * 0.0021; if (window.SCENE.live) { const f = foot.getBoundingClientRect(); window.SCENE.live.thud(f.left + b.cx, f.top + top0 + bh * 0.3, clamp(b.vy / 330, 1.6, 5)); } } b.y = 0; b.vy = b.vy > 420 ? -b.vy * 0.24 : 0; }
        b.vs += (-b.squash * 420 - b.vs * 17) * dt; b.squash += b.vs * dt;
        const dx = px - b.cx, dy = py - top0 - bh / 2, pull = on ? Math.exp(-(dx * dx + dy * dy) / 26000) : 0; b.z += (pull * bh * 0.28 - b.z) * 0.14;
        b.el.style.transform = `translate3d(0,${b.y.toFixed(1)}px,${b.z.toFixed(1)}px) scale(${(1 - b.squash * 0.35).toFixed(3)},${(1 + b.squash).toFixed(3)})`; b.cube.style.transform = `rotateX(${b.a.toFixed(2)}deg)`;
        b.faces.forEach((f, k) => { const n = (b.a - k * 90) * Math.PI / 180; f.style.setProperty('--d', clamp(0.5 - 0.5 * Math.cos(n) - 0.22 * Math.sin(n), 0, 0.62).toFixed(3)); });
      }
      for (let i = waves.length - 1; i >= 0; i--) { waves[i].t += dt; if (waves[i].t > 1.1) waves.splice(i, 1); }
      for (const s of stickers) s.el.firstElementChild.style.transform = agents.on ? `translate(${(-mx * 46 * s.z).toFixed(1)}px,${(-my * 34 * s.z + (1 - p) * -260 * s.z + Math.sin(time * 0.9 + s.i * 1.9) * 7).toFixed(1)}px) rotateX(${(my * 26).toFixed(1)}deg) rotateY(${(mx * 34 + Math.sin(time * 0.7 + s.i) * 12).toFixed(1)}deg) rotate(${(Math.sin(time * 0.6 + s.i * 2.3) * 7).toFixed(1)}deg)` : '';
      if (still || !window.SCENE.live) tiles();
    }
    const loop = now => { raf = 0; frame(now); if (agents.on && !covered()) wake(); };
    function wake() { if (!raf && agents.on && !covered()) { last = performance.now(); raf = requestAnimationFrame(loop); } }

    function enter() {
      seen = true; foot.classList.add('seen'); nextRoll = time + 5; speak(); if (!agents.on) return;
      B.forEach(b => { b.drop = 0.02 + b.i * 0.085; b.a = b.to - 270 - b.i * 25; b.v = 0; });
      // The agents wait on top of the row and jump as the blocks land.
      agents.gather((i, now) => { const r = B[i % 7].el.getBoundingClientRect(), c = cam.getBoundingClientRect(); return [c.left + c.width * ((i % 7) + 0.4) / 7, Math.min(c.top - 26 - (i > 6 ? 44 : 0) - Math.abs(Math.sin(now / 170 + i)) * 18, innerHeight - 90)]; }, 2600);
    }

    addEventListener('scroll', () => { if (agents.on) wake(); else if (!covered()) frame(performance.now(), true); }, { passive: true });
    new ResizeObserver(size).observe(foot); if (document.fonts) document.fonts.ready.then(size);
    foot.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = foot.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; tx = px / W * 2 - 1; ty = py / H * 2 - 1; });
    foot.addEventListener('pointerleave', () => { px = py = -999; tx = ty = 0; });
    foot.addEventListener('pointerdown', e => { if (!agents.on) return; const r = foot.getBoundingClientRect(); waves.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: 0, k: 1 }); });
    // Brush over a block and it rolls to its next face, then finds its way back.
    B.forEach(b => b.el.addEventListener('pointerenter', e => { if (!agents.on || e.pointerType === 'touch' || b.drop > 0) return; clearTimeout(b.t); b.away = 1; b.to = turn * 90 + 90; b.v += 90; b.vy -= 330; b.t = setTimeout(() => { b.to = turn * 90; b.away = 0; }, 1100); }));
    cam.addEventListener('click', e => { const b = e.target.closest('.block'); B.forEach(q => { q.away = 0; }); roll(b ? B.findIndex(q => q.el === b) : 3); });
    stickers.forEach(s => window.PLAY.grab(s.el, 'Sticker', s, () => { s.el.style.translate = `${s.x}px ${s.y}px`; s.el.style.rotate = s.r + 'deg'; }));
    $('.top', foot).addEventListener('click', () => window.GLIDE.go(0));
    // The footer lies under the page, so keyboard focus has to lift the page first.
    foot.addEventListener('focusin', () => { if (main.getBoundingClientRect().bottom > 60) scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); });
    document.addEventListener('agents', () => { if (agents.on) wake(); else { if (!seen) enter(); frame(performance.now(), true); } });
    speak();
  }

  /* ---------- Loader: a blueprint draws the letter A, line by line, exactly where the crystal one will stand ---------- */
  function boot(crew, go, end) {
    const el = $('.boot'), svg = $('.plan'), lines = $('.plan-lines'), letter = $('.plan-a'), num = $('.boot-num'), NS = 'http://www.w3.org/2000/svg', A = window.SCENE.OUTER, O = window.SCENE.HOLE;
    // One unit here is one unit of the crystal on screen, at any window size.
    const unit = innerHeight * 0.673 * window.SCENE.fit(innerWidth, innerHeight) / 2.2, VW = innerWidth / unit, VH = innerHeight / unit; svg.setAttribute('viewBox', `${-VW / 2} ${-VH / 2} ${VW} ${VH}`); svg.style.setProperty('--px', 1.2 / unit);
    const L = [], add = (to, d, cls, from, span) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); p.setAttribute('pathLength', 1); to.append(p); L.push([p, from, span]); }, far = 5;
    const edge = (a, b, from) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), x = dx / n, y = dy / n; for (const o of [-0.035, 0, 0.035]) add(lines, `M${a[0] - x * far - y * o} ${-(a[1] - y * far + x * o)}L${b[0] + x * far - y * o} ${-(b[1] + y * far + x * o)}`, o ? 'faint' : '', from + Math.abs(o) * 2, 0.4); };
    [[0, 1], [2, 3], [1, 2], [3, 4], [5, 6], [4, 5], [6, 7]].forEach(([a, b], i) => edge(A[a], A[b], i * 0.045)); edge(O[0], O[1], 0.3);
    for (const x of [A[0][0], 0, A[3][0]]) add(lines, `M${x} ${-far}V${far}`, x ? 'faint' : 'dots', 0.12, 0.4);
    for (const r of [0.42, 1.1, 1.475]) add(lines, `M0 ${-r}A${r} ${r} 0 1 1 -.001 ${-r}`, 'dots', 0.2 + r * 0.1, 0.45);
    for (const p of [A, O]) add(letter, 'M' + p.map(q => q[0] + ' ' + -q[1]).join('L') + 'Z', '', 0.45, 0.5);
    // With 3D, the A itself arrives in 32 slices that a sorting network puts in order. The second visit in a session gets a shorter show, and any click or key skips it.
    const live = window.SCENE.live, pass = $('.boot-pass b'), chart = $('.boot-sort'), g = chart.getContext('2d'); let again = false; try { again = !!sessionStorage.seen; sessionStorage.seen = 1; } catch (err) { /* private window */ }
    // The number rolls like a counter: each column is a strip of digits that slides.
    const reels = []; if (live) { num.textContent = ''; for (let i = 0; i < 3; i++) { const d = document.createElement('span'), s = document.createElement('i'); s.innerHTML = '0123456789'.split('').concat('0').map(n => `<b>${n}</b>`).join(''); d.append(s); num.append(d); reels.push(s); } }
    const count = x => { const o = x % 10, t = Math.floor(x / 10) + Math.max(0, o - 9), h = Math.floor(x / 100) + Math.max(0, t % 10 - 9); [h % 10, t % 10, o].forEach((n, i) => { reels[i].style.transform = `translateY(${(-n).toFixed(3)}em)`; }); reels[0].parentNode.classList.toggle('dim', x < 99); reels[1].parentNode.classList.toggle('dim', x < 9); };
    // The same 32 slices as bars, tallest last, standing in the same water: when they form a slope, the A is in order.
    const fade = g.createLinearGradient(0, chart.height * 0.64, 0, chart.height * 0.98); fade.addColorStop(0, 'rgb(0 0 0 / .1)'); fade.addColorStop(1, '#000');
    const bars = s => { const w = chart.width, h = chart.height * 0.64, u = w / 32, low = chart.height - h; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, chart.height); for (let i = 0; i < 32; i++) { const k = s.heat[i], t = h * (0.12 + 0.88 * (i + 1) / 32); g.fillStyle = k > 0.12 ? `rgb(255 ${Math.round(74 + 120 * k)} ${Math.round(28 + 110 * k)})` : v > 0.9 ? '#ff4a1c' : 'rgb(247 242 236 / .5)'; const x = s.order[i] * u + u * 0.16; g.fillRect(x, h - t, u * 0.68, t); g.globalAlpha = 0.45; g.fillRect(x, h + 5, u * 0.68, t * 0.56); g.globalAlpha = 1; } g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, h + 1, w, low); pass.textContent = s.pass; };
    let done = 0; const least = live ? again ? 600 : 1200 : 1100, jobs = [document.fonts ? document.fonts.ready : 0, $('.me').decode ? $('.me').decode().catch(() => {}) : 0, new Promise(r => setTimeout(r, least))]; jobs.forEach(j => Promise.resolve(j).then(() => { done++; })); setTimeout(() => { done = jobs.length; }, least + 1500);
    let rush = live ? again ? 1.7 : 1.25 : 1; const skip = () => { done = jobs.length; rush = 4; }; for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, skip, { once: true, passive: true });
    if (!live) el.classList.add('flat');
    let v = 0, last = performance.now();
    const show = () => { if (live) count(Math.min(100, v * 100)); else num.textContent = Math.round(v * 100); el.style.setProperty('--v', v.toFixed(4)); if (live) bars(live.load(v)); L.forEach(([p, from, span]) => { p.style.strokeDashoffset = 1 - clamp((v - from) / span, 0, 1); }); };
    function load(now) {
      window.GLIDE.hold(); const dt = clamp((now - last) / 1000, 0, 0.05), goal = 0.3 + done / jobs.length * 0.7; last = now; v += Math.min(goal - v, ((goal - v) * 0.3 + 0.15 * Math.min(1, (goal - v) * 12 + 0.05)) * dt * rush); show();
      if (v < 0.995) return requestAnimationFrame(load); v = 1; show(); const open = () => { el.classList.add('open'); if (live) live.birth(); setTimeout(go, live ? 800 : 500); setTimeout(end, live ? 1250 : 1000); };
      // Someone who comes back, or follows a link to a section: the film ends in the dark and the light comes on again there.
      if (window.GLIDE.due) { el.classList.add('cut'); return setTimeout(() => { window.GLIDE.land(); open(); }, 460); } window.GLIDE.land();
      // Everything is in place: the sun stands behind the A for a moment before the light breaks through.
      if (!live) return open(); live.charge(); el.classList.add('charge'); setTimeout(open, rush > 2 ? 320 : 980);
    }
    show(); requestAnimationFrame(t => { el.classList.add('on'); last = t; load(t); });
  }

  window.FOOT = { init, boot };
})();
