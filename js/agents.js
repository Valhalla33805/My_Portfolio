/* The agents: twelve named cursors that build the page in front of the visitor.

   Mark anything with data-build="Label" and it stays hidden until it scrolls into view.
   Then a free agent flies over, drags out a selection frame and puts the content in.
   Add data-type to have the words typed instead of wiped in. No libraries. */
(function () {
  'use strict';

  // Name and colour of each agent. Change them freely.
  const CREW = [
    ['HTML', '#ff8a3d'], ['CSS', '#4c9bff'], ['Script', '#ffd23f'], ['PHP', '#a78bfa'], ['MySQL', '#38d6d0'], ['Luau', '#f4f4f5'],
    ['Three.js', '#7ee35b'], ['Blender', '#ffb020'], ['MapLibre', '#33d69f'], ['Firebase', '#ff6a5c'], ['GSAP', '#8cf06a'], ['Git', '#ff7ab8']
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - Math.pow(1 - t, 3);

  /* ---------- Typing: every word (or letter, for short text) sits in place, hidden, then switches on ---------- */
  function splitText(el) {
    const html = el.innerHTML, short = el.textContent.trim().length < 34, bits = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const f = document.createDocumentFragment();
      for (const part of n.data.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { f.append(part); continue; }
        // Letters stay grouped per word, so lines break exactly where they will in the end.
        const word = document.createElement('span'); word.className = 'tw';
        if (short) for (const ch of part) { const s = document.createElement('span'); s.className = 'tc'; s.textContent = ch; word.append(s); bits.push(s); }
        else { word.className = 'tw tc'; word.textContent = part; bits.push(word); }
        f.append(word);
      }
      n.replaceWith(f);
    }
    return { bits, restore() { el.innerHTML = html; } };
  }

  class Agent {
    constructor(layer, name, colour, i) {
      this.i = i; this.sy = 0; this.x = innerWidth / 2; this.y = innerHeight / 2; this.vx = this.vy = 0; this.tx = this.x; this.ty = this.y; this.next = 0; this.job = null;
      this.el = document.createElement('div'); this.el.className = i < 3 ? 'agent' : 'agent extra'; this.el.style.setProperty('--c', colour);
      this.el.innerHTML = '<svg viewBox="0 0 16 18" width="15" height="17"><path d="M1 1l13 6.200-5.600 1.900L5.700 15z" fill="var(--c)" stroke="#060507" stroke-width="1"/></svg><span><svg viewBox="0 0 14 12" width="13" height="11"><rect x="1" y="2" width="12" height="9" rx="2.500" fill="#060507"/><circle cx="4.700" cy="6.500" r="1.200" fill="var(--c)"/><circle cx="9.300" cy="6.500" r="1.200" fill="var(--c)"/></svg></span>';
      this.el.lastChild.append(name);
      this.box = document.createElement('div'); this.box.className = 'frame'; this.box.innerHTML = '<b></b><i></i><i></i><i></i><i></i>'; this.tag = this.box.firstChild;
      layer.append(this.box, this.el);
    }
  }

  function create({ layer, count, onCount }) {
    const crew = CREW.slice(0, count).map((c, i) => new Agent(layer, c[0], c[1], i));
    const queue = []; let on = true, raf = 0, last = 0, pile = null, swarm = null, watching = null; const you = { x: -999, y: -999 };

    /* ---- what happens to an element ---- */
    const done = el => { el.classList.add('built', 'lit'); el.classList.remove('building'); el.style.clipPath = ''; el.dispatchEvent(new CustomEvent('placed', { bubbles: true })); };
    function finish(a) {
      const j = a.job; if (!j) return;
      if (j.text) j.text.restore();
      if (!j.watch && !j.carry) done(j.el);
      const end = j.carry && j.carry.end; a.job = null; a.next = 0; a.box.className = 'frame fade'; a.el.classList.remove('busy'); if (end) end();
    }
    function add(el) {
      if (el.classList.contains('built') || el.classList.contains('building') || queue.some(q => q.el === el)) return;
      if (!on) return done(el);
      queue.push({ el, at: performance.now() }); wake();
    }
    const visible = r => r.bottom > -60 && r.top < innerHeight + 60 && r.width > 0;

    function assign(now) {
      // Never keep anyone waiting: what scrolled past, or waited too long, simply appears.
      for (let i = queue.length - 1; i >= 0; i--) {
        const q = queue[i], r = q.el.getBoundingClientRect();
        if (r.bottom < 0 || now - q.at > 1500 || !r.width) { done(q.el); queue.splice(i, 1); }
      }
      while (queue.length) {
        const free = crew.filter(a => !a.post && (!a.job || a.job.watch)); if (!free.length) return;
        const q = queue.shift(), r = q.el.getBoundingClientRect();
        let a = free[0], best = 1e9; for (const f of free) { const d = Math.hypot(f.x - r.left, f.y - r.top); if (d < best) { best = d; a = f; } }
        if (a.job) { watching = null; finish(a); }
        q.el.classList.add('building'); start(a, q.el, q.el.dataset.build);
      }
    }
    function start(a, el, label, watch, carry) {
      a.job = { el, label, watch, carry, stage: 0, t: 0, w: 0, h: 0 }; a.box.className = 'frame'; a.box.style.opacity = 0; a.el.classList.add('busy');
    }

    function work(a, dt) {
      const j = a.job, r = j.el.getBoundingClientRect(); j.t += dt;
      if (!visible(r) || !j.el.isConnected) return finish(a);
      if (j.carry) return haul(a, j, r);
      const L = r.left - 5, T = r.top - 4, W = r.width + 10, H = r.height + 8;
      if (j.stage === 0) {                                   // fly to the top-left corner
        a.tx = L; a.ty = T;
        if (Math.hypot(a.x - L, a.y - T) < 18 || j.t > 0.5) { j.stage = 1; j.t = 0; }
      } else if (j.stage === 1) {                            // drag the frame open
        const e = ease(clamp(j.t / 0.24, 0, 1)); j.w = W * e; j.h = H * e; a.x = L + j.w; a.y = T + j.h; a.vx = a.vy = 0; a.tx = a.x; a.ty = a.y;
        if (j.t > 0.24) {
          j.stage = 2; j.t = 0;
          if (!j.watch) {
            if (j.el.hasAttribute('data-type')) { j.text = splitText(j.el); j.n = 0; j.dur = clamp(j.text.bits.length / 42, 0.2, 0.65); }
            else j.dur = 0.34;
            j.el.classList.add('built');
          }
        }
      } else if (j.stage === 2 && !j.watch) {                // put the content in
        const t = clamp(j.t / j.dur, 0, 1); j.w = W; j.h = H;
        if (j.text) {
          const n = Math.ceil(t * j.text.bits.length); for (; j.n < n; j.n++) j.text.bits[j.n].classList.add('on');
          const b = j.text.bits[Math.max(0, n - 1)]; if (b) { const c = b.getBoundingClientRect(); a.tx = c.right; a.ty = c.bottom - 4; }
        } else { const e = ease(t); j.el.style.clipPath = t < 1 ? `inset(0 0 ${(100 - e * 100).toFixed(1)}% 0)` : ''; a.tx = L + W * (0.5 + Math.sin(t * 9) * 0.32); a.ty = T + H * e; }
        if (t >= 1 && j.t > j.dur + 0.1) return finish(a);
      } else { j.w = W; j.h = H; a.tx = L + W; a.ty = T + H * 0.5; }
      if (j.stage) {
        a.box.style.opacity = 1; a.box.style.transform = `translate(${L.toFixed(1)}px,${T.toFixed(1)}px)`; a.box.style.width = j.w.toFixed(1) + 'px'; a.box.style.height = j.h.toFixed(1) + 'px';
        const what = j.watch ? `${Math.round(W)} × ${Math.round(H)}` : j.stage === 1 ? `${Math.round(j.w)} × ${Math.round(j.h)}` : j.text ? 'typing' : 'placing';
        a.tag.textContent = `${j.label}  ${what}`; a.box.classList.toggle('low', T < 20);
      }
    }

    // Pick up something the visitor moved and put it back.
    function haul(a, j, r) {
      const cx = r.left + r.width * 0.6, cy = r.top + r.height * 0.55;
      if (j.stage === 0) { a.tx = cx; a.ty = cy; if (Math.hypot(a.x - cx, a.y - cy) < 22 || j.t > 0.7) { j.stage = 1; j.t = 0; } return; }
      const t = clamp(j.t / 0.55, 0, 1), e = t * t * (3 - 2 * t); j.carry.move(e); const q = j.el.getBoundingClientRect(); a.x = a.tx = q.left + q.width * 0.6; a.y = a.ty = q.top + q.height * 0.55; a.vx = a.vy = 0;
      a.box.style.opacity = 1; a.box.style.transform = `translate(${(q.left - 5).toFixed(1)}px,${(q.top - 4).toFixed(1)}px)`; a.box.style.width = q.width + 10 + 'px'; a.box.style.height = q.height + 8 + 'px'; a.tag.textContent = `${j.label}  putting back`;
      if (t >= 1) finish(a);
    }

    /* ---- nothing to do: drift around, but prefer empty space over text ---- */
    let looked = 0, page = scrollY;
    function drift(a, now) {
      a.el.classList.toggle('post', !!a.post); if (a.post) { [a.tx, a.ty] = a.post(); return; }
      if (swarm && now < swarm.until) { [a.tx, a.ty] = swarm.at(a.i, now); a.next = 0; return; }
      // The page moved under us: once it rests, look for a new empty spot.
      if (!(Math.abs(page - a.sy) <= 50)) { a.sy = page; a.look = null; a.next = now + 120 + Math.random() * 380; }
      // One agent looks around per frame, a few spots at a time, so the search never holds up a frame.
      if (now < a.next || looked === now) return; looked = now;
      const p = pile && pile.getBoundingClientRect();
      if (p && p.top < innerHeight * 0.75 && p.bottom > 0) { a.next = now + 1500 + Math.random() * 2600; a.tx = clamp(p.right + 12 + Math.random() * 190, 20, innerWidth - 110); a.ty = clamp(p.top - 4 + Math.random() * 100, 80, innerHeight - 100); return; }
      const face = document.querySelector('.me').getBoundingClientRect(), s = a.look || (a.look = { k: 0, best: 1e9 });
      for (let n = 0; n < 3 && s.k < 22 && s.best > 1; n++, s.k++) {
        const x = 16 + Math.random() * (innerWidth - 130), y = 80 + Math.random() * (innerHeight - 190); let cost = Math.random();
        for (const [dx, dy] of [[4, 4], [24, 24], [84, 24]]) { const e = document.elementFromPoint(x + dx, y + dy); if (e && e.closest('p,h1,h2,h3,h4,li,dl,a,button,form,.me')) cost += 2; }
        if (y < face.top + face.height * 0.5 && y > face.top - 30 && x > face.left + face.width * 0.12 && x < face.right - face.width * 0.3) cost += 7;
        for (const o of crew) if (o !== a && Math.abs(o.tx - x) < 100 && Math.abs(o.ty - y) < 40) cost += 1.5;
        if (cost < s.best) { s.best = cost; s.x = x; s.y = y; }
      }
      if (s.k < 22 && s.best > 1) return;
      a.tx = s.x; a.ty = s.y; a.look = null; a.next = now + 1500 + Math.random() * 2600;
    }

    function tick(now) {
      raf = 0; const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now; page = scrollY;
      if (on) assign(now);
      layer.classList.toggle('rally', !!swarm && now < swarm.until);
      // First everyone looks, then everyone moves: looking between two moves would make the browser measure the page again each time.
      for (const a of crew) if (a.job) { try { work(a, dt); } catch (e) { console.error(e); finish(a); } } else if (on) drift(a, now);
      for (const a of crew) {
        const sw = swarm && now < swarm.until, k = a.job ? 210 : a.post ? 120 : sw ? 60 : 9, c = a.job ? 25 : a.post ? 19 : sw ? 13 : 5.2;
        // Idle agents make room for the visitor.
        if (!a.job && !a.post && !sw) { const dx = a.x + 30 - you.x, dy = a.y + 16 - you.y, d = Math.hypot(dx, dy) || 1; if (d < 120) { const f = (120 - d) * 26 / d * dt; a.vx += dx * f; a.vy += dy * f; } }
        a.vx += ((a.tx - a.x) * k - a.vx * c) * dt; a.vy += ((a.ty - a.y) * k - a.vy * c) * dt; a.x += a.vx * dt; a.y += a.vy * dt;
        // Stretch a little with speed.
        const v = Math.hypot(a.vx, a.vy), s = clamp(v / 5200, 0, 0.28), g = Math.atan2(a.vy, a.vx);
        a.el.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${g.toFixed(3)}rad) scale(${(1 + s).toFixed(3)},${(1 - s * 0.6).toFixed(3)}) rotate(${(-g).toFixed(3)}rad)`;
      }
      if (on || crew.some(a => Math.hypot(a.vx, a.vy) > 4)) raf = requestAnimationFrame(tick);
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    return {
      add, crew, wake, done,
      get on() { return on; },
      pile(el) { pile = el; },
      enter() { layer.classList.add('in'); wake(); },
      near(x, y) { you.x = x; you.y = y; },
      swarm(x, y) { this.gather((i, now) => { const g = i / crew.length * 6.283 + now / 420; return [x + Math.cos(g) * 76, y + Math.sin(g) * 58]; }, 1100); },
      // Everyone takes the place that at(i, now) gives them, until the time is up or gather(null).
      gather(at, ms) { swarm = at && on ? { at, until: performance.now() + (ms || 1e9) } : null; wake(); },
      post(a, at) { a.post = at; a.next = 0; a.el.classList.toggle('post', !!at); wake(); },
      carry(el, label, move, end) {
        const r = el.getBoundingClientRect(), a = crew.filter(c => !c.job && !c.post).sort((p, q) => Math.hypot(p.x - r.left, p.y - r.top) - Math.hypot(q.x - r.left, q.y - r.top))[0];
        if (!a || !on || !visible(r)) return end(); start(a, el, label, false, { move, end }); wake();
      },
      // Hovering a project: one agent comes over and frames it.
      watch(el, label) {
        if (watching) { const a = crew.find(c => c.job && c.job.watch); if (a) finish(a); watching = null; }
        if (!el || !on || queue.length) return;
        const r = el.getBoundingClientRect(), a = crew.filter(c => !c.job).sort((p, q) => Math.hypot(p.x - r.left, p.y - r.top) - Math.hypot(q.x - r.left, q.y - r.top))[0];
        if (a) { watching = el; start(a, el, label, true); }
      },
      stop(dock) {
        on = false; queue.splice(0).forEach(q => done(q.el)); crew.forEach(a => a.job && finish(a)); watching = swarm = null;
        document.querySelectorAll('[data-build]').forEach(done); layer.classList.add('off');
        const r = dock.getBoundingClientRect(); crew.forEach(a => { a.tx = r.left + r.width / 2; a.ty = r.top; }); onCount(0); wake();
      },
      go() { on = true; layer.classList.remove('off'); crew.forEach(a => { a.next = 0; }); onCount(crew.length); wake(); }
    };
  }

  window.AGENTS = { create, CREW };
})();
