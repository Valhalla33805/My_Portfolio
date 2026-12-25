/* The hall: behind the hero and the flat sections stands the same wall of tiles as in the opening.
   A small canvas behind it holds the light, so the light only shows through the seams:
   it follows the cursor, runs along the joints like the search does, and puffs out when an agent puts something up. */
(function () {
  'use strict';
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function zone(agents, box) {
    const hall = box.parentNode, cv = box.firstElementChild, lamp = hall.classList.contains('hero'), g = cv.getContext('2d', { alpha: false }), Q = 3;
    let W = 0, H = 0, T = 104, x0 = 0, top = 0, raf = 0, last = 0, near = false, time = 0, seen = -9; const you = { x: 0, y: 0, tx: 0, ty: 0 }, runs = [], rings = [], puffs = [];

    // A run is a path from one crossing to another, the way the search walks: along the seams, never through a tile.
    function route() {
      const c = Math.ceil(W / T) + 1, r0 = Math.floor(-top / T), r1 = r0 + Math.ceil(H / T), side = Math.random() < 0.5; let i = side ? -1 : c, j = Math.round(rnd(r0 + 1, r1)); const gi = Math.round(rnd(c * 0.2, c * 0.8)), gj = Math.round(rnd(r0 + 1, r1)), p = [[i, j]];
      while ((i !== gi || j !== gj) && p.length < 60) { const dx = Math.sign(gi - i), dy = Math.sign(gj - j), step = Math.round(rnd(1, 3)); if (dx && (!dy || Math.random() < 0.6)) for (let k = 0; k < step && i !== gi; k++) p.push([i += dx, j]); else for (let k = 0; k < step && j !== gj; k++) p.push([i, j += dy]); }
      return { p, t: 0, v: rnd(7, 12), wait: rnd(0, 2.4) };
    }
    function size() { W = hall.clientWidth; H = innerHeight; T = innerWidth < 760 ? 72 : 104; x0 = (W - T * 5) / 2; x0 = ((x0 % T) + T) % T - T; cv.width = Math.ceil(W / Q); cv.height = Math.ceil(H / Q); g.lineCap = g.lineJoin = 'round'; if (!you.tx) { you.x = you.tx = W * 0.72; you.y = you.ty = H * 0.3; } draw(); }
    const at = ([i, j]) => [x0 + i * T, top + j * T];
    function glow(x, y, rx, ry, a) { g.save(); g.translate(x, y); g.scale(rx, ry); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(255,150,96,${a})`); f.addColorStop(0.3, `rgba(255,84,34,${a * 0.62})`); f.addColorStop(0.7, `rgba(150,44,40,${a * 0.18})`); f.addColorStop(1, 'rgba(60,20,60,0)'); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore(); }

    function draw() {
      g.setTransform(1 / Q, 0, 0, 1 / Q, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#1d1315'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      const r = W < 760 ? 240 : 400; glow(you.x, you.y, r, r, 0.95);
      // In the hero the light burns behind the portrait and breathes slowly.
      if (lamp) { const b = 0.82 + 0.1 * Math.sin(time * 0.9); glow(W * 0.5, top + (W < 760 ? W * 0.72 : hall.clientHeight * 0.56), W < 760 ? W * 0.75 : Math.min(W * 0.42, 720), W < 760 ? W * 0.75 : hall.clientHeight * 0.56, b); }
      for (const p of puffs) glow(p.x, top + p.y, p.w * (0.7 + p.t * 0.5), p.h * (0.8 + p.t * 0.9), 0.85 * Math.pow(1 - p.t, 1.6));
      for (const p of rings) { g.strokeStyle = `rgba(255,120,70,${0.9 * Math.pow(1 - p.t, 1.5)})`; g.lineWidth = 60 + p.t * 60; g.beginPath(); g.arc(p.x, top + p.y, p.t * 760, 0, 7); g.stroke(); }
      for (const n of runs) {
        if (n.wait > 0) continue; const head = n.t, end = n.p.length - 1, fade = clamp(1 - (head - end) / 5, 0, 1), long = 7;
        for (let k = Math.max(0, Math.floor(head - long)); k < Math.min(end, head); k++) { const a = at(n.p[k]), b = at(n.p[k + 1]), u = Math.min(1, head - k), s = Math.max(0, 1 - (head - k) / long); g.strokeStyle = `rgba(255,${Math.round(90 + 130 * s * s)},${Math.round(40 + 130 * s * s)},${s * fade})`; g.lineWidth = 10 + 10 * s; g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u); g.stroke(); }
        if (head > end) { const e = at(n.p[end]), z = clamp((head - end) / 5, 0, 1); glow(e[0], e[1], 60 + z * 130, 60 + z * 130, 0.9 * (1 - z)); }
      }
    }
    function tick(now) {
      raf = 0; if (!near || !agents.on) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; time += dt; top = hall.getBoundingClientRect().top;
      // Nobody at the mouse: the light wanders by itself.
      if (time - seen > 5) { you.tx = W * (0.5 + 0.4 * Math.sin(time * 0.31)); you.ty = H * (0.5 + 0.36 * Math.sin(time * 0.47 + 1)); }
      const k = 1 - Math.exp(-dt * (time - seen > 5 ? 1.2 : 9)); you.x += (you.tx - you.x) * k; you.y += (you.ty - you.y) * k;
      for (const l of [puffs, rings]) for (let i = l.length; i--;) if ((l[i].t += dt / l[i].d) >= 1) l.splice(i, 1);
      const many = W < 760 ? 2 : 4; while (runs.length < many) runs.push(route()); for (let i = runs.length; i--;) { const n = runs[i]; if (n.wait > 0) n.wait -= dt; else n.t += dt * n.v; const y = at(n.p[Math.min(n.p.length - 1, Math.floor(n.t))])[1]; if (n.t > n.p.length + 4 || y < -T * 4 || y > H + T * 4) runs.splice(i, 1); }
      draw(); raf = requestAnimationFrame(tick);
    }
    const wake = () => { if (!raf && near && agents.on) { last = performance.now(); raf = requestAnimationFrame(tick); } else if (!agents.on) { top = hall.getBoundingClientRect().top; runs.length = rings.length = puffs.length = 0; draw(); } };
    addEventListener('resize', size); document.addEventListener('agents', wake); addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; you.tx = e.clientX; you.ty = e.clientY; seen = time; }, { passive: true });
    addEventListener('pointerdown', e => { if (!near || !agents.on || !hall.contains(e.target) || e.target.closest('.record')) return; you.tx = e.clientX; you.ty = e.clientY; seen = time; rings.push({ x: e.clientX, y: e.clientY - top, t: 0, d: 1.1 }); }, { passive: true });
    document.addEventListener('placed', e => { if (!near || !agents.on || !hall.contains(e.target)) return; const r = e.target.getBoundingClientRect(); if (r.width) puffs.push({ x: r.left + r.width / 2, y: r.top - top + r.height / 2, w: r.width * 0.62 + 90, h: r.height * 0.62 + 90, t: 0, d: 1.3 }); if (puffs.length > 14) puffs.shift(); });
    new IntersectionObserver(l => { near = l[0].isIntersecting; wake(); }).observe(hall); size();
  }
  window.HALL = { init(agents) { document.querySelectorAll('.leak').forEach(b => zone(agents, b)); } };
})();
