/* About: the glass A comes apart into the five rows of the table, from its head to its feet. Every piece is engraved
   with the tools of its row. A room for scene.js that borrows the crystal's glass. The A is two units tall. */
(function () {
  'use strict';
  const { sin, cos, abs, min, max, PI, exp, tan } = Math, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* Where the letter is cut, and its outline at a height: outside edge, inside edge (the hole above, the gap between the feet below). */
  const CUT = [1.1, 0.66, 0.14, -0.26, -0.62, -1.1], out = y => -0.98 + (y + 1.1) * 0.2818, inn = y => y < -0.6 ? -0.42 + (y + 1.1) * 0.2708 : -0.24 + (y + 0.26) * 0.2449;
  const flip = l => l.map(([x, y]) => [-x, y]).reverse(), limb = (a, b) => { const l = [[out(a), a], [out(b), b], [inn(b), b], [inn(a), a]]; return [l, flip(l)]; }, bar = (a, b) => [[[out(a), a], [out(b), b], [-out(b), b], [-out(a), a]]];
  const PIECES = [bar(0.66, 1.1), limb(0.14, 0.66), limb(-0.26, 0.14), bar(-0.62, -0.26), limb(-1.1, -0.62)];

  async function make(kit, rest) {
    const { T, LIB, FULL, VIEW, u, lin, aim, full, nrm, R, st, agents, small, canvas, crystal, polish } = kit, back = kit.target({ depthBuffer: true }), // what the glass bends: half size is enough
      shop = $('.shop'), host = $('.bench'), rows = $$('.made > div'), N = rows.length;
    const S = new T.Scene(), inside = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, 0.1, 60), HOT = lin('#ff4a1c'), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    const U = { time: { value: 0 }, hot: { value: HOT }, aspect: u.aspect, res: u.res, sun: { value: new T.Vector3(0.7, 0.5, 0.3) }, apart: { value: 0 }, come: { value: 0 }, studio: { value: 0 } };
    const mat = (vs, fs, uni, o) => new T.ShaderMaterial(Object.assign({ forceSinglePass: true, uniforms: Object.assign({}, U, uni), vertexShader: vs, fragmentShader: LIB + fs }, o)), PLAIN = 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', put = (g, m, order, to) => { const o = new T.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; (to || S).add(o); return o; };

    /* ---- the workshop: a drawing on the wall, a low sun behind the letter, two strip lights, a turntable ---- */
    put(new T.PlaneGeometry(2, 2), mat(FULL, `varying vec2 vUv;uniform vec3 hot,sun;uniform float aspect,time,apart,come,studio;float line(float d,float w){return smoothstep(w,w*.35,abs(d));}
      void main(){vec2 p=(vUv-sun.xy)*vec2(aspect,1.);float r=length(p),R=sun.z*(1.+.05*apart),a=atan(p.y,p.x),px=1.4/900.;
        vec3 c=vec3(.0032,.0025,.003);float d=r-R,within=smoothstep(.0012,-.0012,d);vec2 way=p/max(r,.001);
        // an eclipse: a black disc, a burning edge, fire that reaches outwards
        float side=.5+.5*dot(way,normalize(vec2(-.5,.86))),fire=.5,e=max(d,0.);if(d>-.004&&e<.55)fire=mix(fbm(way*2.6+vec2(r*5.-time*.16,time*.07)),.5,smoothstep(.35,.55,e));
        c+=(hot*1.15+vec3(1.,.5,.26)*.75*exp(-abs(d)*150.))*(exp(-abs(d)*230.)*1.9+(1.-within)*(exp(-e*30.)*.62+exp(-e*9.)*.3*(.35+1.2*fire)))*(.16+1.05*side*side)*come;
        c+=hot*within*(exp(d*22.)*.42*side+.05*smoothstep(R*.9,-R,p.y)+.035)*come;c+=hot*.05*exp(-r*r*2.6)*(1.-within)*come;
        // the drawing: rings, ticks, squares, a cross through the middle
        vec2 g=abs(fract(p*9.+.5)-.5)/9.;float grid=max(line(g.x,px),line(g.y,px))*.045*exp(-r*1.3);float rg=(line(r-R*1.17,px*1.1)*.34+line(r-R*1.42,px)*.22*step(.25,fract(a*9.549+time*.02))+line(r-R*.62,px)*.16*step(.4,fract(a*5.73-time*.03)))*come;float t=fract((a/6.28318+.5)*72.+time*.05),tk=smoothstep(.06,.03,abs(t-.5))*step(R*1.17,r)*step(r,R*1.17+.014)*.4;float cr=(line(p.x,px)+line(p.y,px))*.1*smoothstep(R*1.7,R*.9,r);
        c+=(hot*.8+vec3(.2,.14,.12))*(grid+rg+tk*come+cr);
        // studio lights that only the glass can see: two tall strips, a softbox above, a cold one below
        if(studio>.5){float s1=exp(-pow(abs(p.x+R*.8)/.03,2.)),s2=exp(-pow(abs(p.x-R*.92)/.045,2.)),h=smoothstep(R*1.5,R*.8,abs(p.y));c+=(vec3(1.,.82,.7)*s1*1.5+(hot*.9+vec3(1.,.5,.3)*.35)*s2)*h*come;c+=vec3(1.,.86,.76)*.42*exp(-pow(abs(p.y-R*1.4)/.05,2.))*smoothstep(R*.9,R*.2,abs(p.x))*come;c+=vec3(.16,.2,.5)*.5*exp(-pow(abs(p.y+R*.75)/.09,2.))*smoothstep(R*1.2,R*.2,abs(p.x))*come;c+=hot*.12*within*come;}
        gl_FragColor=vec4(c,1.);}`, {}, { depthTest: false, depthWrite: false }), -20);
    const table = put(new T.PlaneGeometry(9, 9).rotateX(-PI / 2), mat(PLAIN, `varying vec2 vUv;uniform vec3 hot;uniform float time,come;float ln(float d,float w){float a=max(fwidth(d),1e-4);return (clamp(d+a*.5,-w,w)-clamp(d-a*.5,-w,w))/a;}
      void main(){vec2 p=(vUv-.5)*9.;float r=length(p),a=atan(p.y,p.x)/6.28318+.5;float t1=fract(a*60.+time*.12),t2=fract(a*12.+time*.024);vec3 c=hot*.34*exp(-r*r*1.1)+(hot*1.5+vec3(.5,.28,.18))*(ln(r-1.28,.012)+ln(r-1.72,.006)*.7+ln(r-2.4,.005)*.35);c+=(hot+vec3(.3,.2,.15))*(smoothstep(.09,.05,abs(t1-.5))*step(1.3,r)*step(r,1.42)*.8+smoothstep(.016,.01,abs(t2-.5))*step(1.3,r)*step(r,1.7));c+=hot*.5*smoothstep(.22,0.,abs(fract(a*2.-time*.05)-.5))*ln(r-1.5,.01);gl_FragColor=vec4(c*come*smoothstep(3.6,1.2,r),1.);}`, {}, Object.assign({ side: T.DoubleSide }, ADD)), 1);
    /* The line everything is threaded on while it is apart. */
    const axis = put(new T.PlaneGeometry(0.16, 1), mat(PLAIN, 'varying vec2 vUv;uniform vec3 hot;uniform float time,apart;void main(){float x=abs(vUv.x-.5)*2.,d=step(.35,fract(vUv.y*26.-time*.5));gl_FragColor=vec4((hot*1.2+vec3(1.,.6,.4)*.5)*(smoothstep(.16,.06,x)*(.35+.65*d)+.14*pow(max(1.-x,0.),3.))*apart*smoothstep(0.,.06,vUv.y)*smoothstep(1.,.94,vUv.y)*.8,1.);}', {}, ADD), 2);
    { const n = small ? 60 : 130, P = [], K = []; for (let i = 0; i < n; i++) { P.push((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5); K.push(Math.random()); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('k', new T.Float32BufferAttribute(K, 1)); const o = new T.Points(g, mat('attribute float k;uniform float time,px;varying float vK;void main(){vK=k;vec3 p=position+vec3(sin(time*.2+k*40.),sin(time*.16+k*90.)+0.,cos(time*.18+k*20.))*.35;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*(.5+k)/max(-v.z,.5);}', 'varying float vK;uniform float time,come;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.5,.28)*pow(max(1.-d,0.),2.)*(.1+.5*vK*vK)*(.6+.4*sin(time*2.+vK*50.))*come,1.);}', { px: { value: 22 } }, ADD)); o.frustumCulled = false; o.renderOrder = 6; S.add(o); }
    await rest();

    /* ---- the pieces ---- */
    const list = r => r.dataset.etch ? [r.dataset.etch] : $('dd', r).textContent.split(',').map(s => s.trim()), etch = document.createElement('canvas'), CW = small ? 256 : 384; etch.width = CW * 2; etch.height = CW / 2 * Math.ceil(rows.reduce((n, r) => n + max(2, list(r).length), 0) / 2); const g2 = etch.getContext('2d'), words = new T.CanvasTexture(etch); words.anisotropy = 4; let cell = 0;
    const write = lines => { const x = (cell % 2) * CW, y = (cell >> 1) * CW / 2, k = CW / 512; cell++; g2.save(); g2.beginPath(); g2.rect(x, y, CW, CW / 2); g2.clip(); g2.translate(x + CW / 2, y + CW / 4); g2.scale(k, k); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; let px = 100; const set = () => { g2.font = `700 ${px}px 'Hanken Grotesk', sans-serif`; }; set(); px = min(lines.length > 1 ? 104 : 190, 48000 / max(...lines.map(l => g2.measureText(l).width))); set(); lines.forEach((l, i) => g2.fillText(l, 0, (i - (lines.length - 1) / 2) * px * 1.1)); g2.restore(); return [x / etch.width, 1 - (y + CW / 2) / etch.height, 0.5, CW / 2 / etch.height]; };
    const glass = crystal.material.fragmentShader.replace('uniform float taps,upto;', 'uniform float taps,upto,lit,dim,apart;').replace('flat_=smoothstep(.75,.98,abs(vO.z));', 'flat_=smoothstep(.75,.98,abs(vO.z))*(1.-.72*apart);').replace('gl_FragColor=vec4(c*open,1.);', 'c=c*dim+tint*lit*(.1+.6*exp(-vein*7.)+.6*f)+vec3(1.,.7,.5)*lit*ridge*.25;gl_FragColor=vec4(min(c,vec3(2.2)),1.);');
    const slabs = [];
    for (let i = 0; i < N; i++) {
      const P = [], M = [], g = new T.Group(), lit = { value: 0 }, dim = { value: 1 }, mid = { value: new T.Vector2(0.5, 0.5) }, tools = list(rows[i]);
      for (const l of PIECES[i]) { const s = new T.Shape(l.map(p => new T.Vector2(...p))), e = polish(new T.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelSize: 0.034, bevelOffset: -0.038, bevelThickness: 0.045, bevelSegments: small ? 2 : 3 }).translate(0, 0, -0.21)); P.push(...e.attributes.position.array); M.push(...e.attributes.normal.array); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(M, 3));
      await rest(); const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { bg: { value: back.texture }, nrm: { value: nrm.texture }, res: u.res, aspect: u.aspect, time: U.time, tint: U.hot, cold: u.cold, open: { value: 1 }, apart: U.apart, chrome: { value: 0.24 }, taps: { value: small ? 6 : 9 }, upto: { value: 9 }, mid, lit, dim }, vertexShader: VIEW, fragmentShader: glass })), ghost = new T.Mesh(geo, new T.ShaderMaterial({ side: T.BackSide, vertexShader: VIEW, fragmentShader: 'varying vec3 vN;void main(){gl_FragColor=vec4(normalize(vN),1.);}' })); ghost.matrixAutoUpdate = false; inside.add(ghost); m.userData.i = i; m.renderOrder = 3; g.add(m); S.add(g);
      const rim = new T.LineSegments(new T.EdgesGeometry(geo, 32), mat('void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'uniform vec3 hot;uniform float lit,apart;void main(){gl_FragColor=vec4(mix(vec3(1.,.66,.5)*.17,hot*.9+vec3(1.,.6,.4)*.3,lit)*(.5+.5*apart),1.);}', { lit }, ADD)); rim.renderOrder = 4; g.add(rim);
      await rest(); const yc = (CUT[i] + CUT[i + 1]) / 2, two = PIECES[i].length > 1, label = (lines, x, w, y = yc) => { const [a, b, c, d] = write(lines), q = new T.PlaneGeometry(w, w / 2); for (let k = 0; k < 4; k++) q.attributes.uv.setXY(k, a + q.attributes.uv.getX(k) * c, b + q.attributes.uv.getY(k) * d); const o = put(q, mat(PLAIN, 'varying vec2 vUv;uniform sampler2D map;uniform float lit,apart;uniform vec3 hot;void main(){float a=texture2D(map,vUv).r,n=.62+.55*noise(vUv*620.);gl_FragColor=vec4((mix(vec3(1.,.9,.83)*.7,vec3(1.,.86,.74)*1.5+hot*.4,lit))*a*n*apart,1.);}', { map: { value: words }, lit }, Object.assign({ depthTest: false }, ADD)), 5, g); o.position.set(x, y, 0.02); };
      const h = tools.length / 2; if (two) { const x = (out(yc) + inn(yc)) / 2, w = abs(out(yc) - inn(yc)) * 0.94; label(tools.slice(0, Math.ceil(h)), x, w); label(tools.slice(Math.ceil(h)).flatMap(s => tools.length < 3 ? s.split(' ') : [s]), -x, w); } else if (tools.length > 1) tools.forEach((s, k) => label([s], (k - (tools.length - 1) / 2) * 0.5, 0.4)); else label(tools, 0, 0.62);
      slabs.push({ g, m, ghost, lit, dim, mid, yc, push: 0, x: 0, end: v3(two || i === 0 || i === 3 ? out(yc) : 0, yc, 0.1) }); await rest();
    }
    words.needsUpdate = true;

    /* ---- thin wires from the pieces to their rows ---- */
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'wires'); svg.setAttribute('aria-hidden', 'true'); const wires = rows.map(() => { const p = document.createElementNS(NS, 'path'), q = document.createElementNS(NS, 'path'), c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 3.5); q.setAttribute('class', 'run'); svg.append(p, q, c); return [p, q, c]; }); host.append(svg);

    let W = 1, H = 1, wide = true, pick = -1, idle = 0, x = 0, drag = null, spin = 0, vs = 0, over = -1, pose = {}, shown = -1, wired = []; const ray = new T.Raycaster(), tmp = v3(), who = new T.Vector2();
    function choose(i, by) { if (by) idle = -4; if (i === pick) return; pick = i; rows.forEach((r, k) => r.classList.toggle('on', k === i)); wires.forEach(w => w.forEach(e => e.classList.remove('on'))); if (i >= 0) wires[i].forEach(e => e.classList.add('on')); }
    rows.forEach((r, i) => { for (const t of ['pointerenter', 'click']) r.addEventListener(t, () => choose(i, true)); });
    function size(w, h) {
      W = w; H = h; const a = w / h; wide = w >= 900 && a >= 0.95; cam.aspect = a; const s = 2 * tan(17.5 * PI / 180); pose.near = max((wide ? 3.12 / 0.66 : 2.86 / 0.385) / s, wide ? 0 : 3.1 / (s * a)); pose.far = max((wide ? 4.55 / 0.88 : 4.1 / 0.42) / s, wide ? 0 : 2.9 / (s * a)); /* how far away: the whole letter, and the letter apart */ if (wide) cam.setViewOffset(w, h, -w * 0.225, 0, w, h); else cam.setViewOffset(w, h, 0, h * 0.2, w, h); cam.updateProjectionMatrix(); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
    function step(dt, time) {
      const on = agents.on, r = shop.getBoundingClientRect(), p = -r.top / H, ease = k => dt ? 1 - exp(-dt * k) : 1; U.time.value = time; U.come.value += ((r.top < innerHeight * 0.6 ? 1 : 0) - U.come.value) * ease(2.6); x = smooth(0.28, 0.98, p); U.apart.value = smooth(0.35, 0.95, x);
      const e = mix(0.07, 0.27, x), k = mix(wide ? 1.42 : 1.3, 1, x), gap = wide ? 0.36 : 0.27, d = mix(pose.near, pose.far, x); cam.position.set(0, sin(e + st.py * -0.05) * d, cos(e) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      if (dt && x > 0.9 && !drag) { idle += dt; if (idle > 2.9 || pick < 0) { idle = 0; choose((pick + 1) % N); } } if (x < 0.5 && pick >= 0) choose(-1); if (dt && !drag) { vs += (-14 * sin(spin) - vs * 2.4) * dt; spin += vs * dt; }
      const yaw = mix(0.5 + sin(time * 0.45) * 0.42, 0.34 + sin(time * 0.4) * 0.14, x) * (wide ? 1 : 0.8) + st.px * 0.22 + spin, low = -(1.1 + 2 * gap * x) * k - 0.2;
      slabs.forEach((s, i) => {
        const q = smooth(0.02 + i * 0.05, 0.78 + i * 0.05, x), up = (2 - i) * gap * q + sin(q * PI) * (2 - i) * 0.1, act = i === pick && x > 0.6 ? 1 : 0; s.push += (act - s.push) * ease(6); s.lit.value += (act - s.lit.value) * ease(6); s.dim.value += ((pick >= 0 && x > 0.6 ? act ? 1.12 : 0.7 : 1) - s.dim.value) * ease(5);
        s.g.scale.setScalar(k * (1 + s.push * 0.05)); s.g.rotation.y = yaw + sin(q * PI) * (i - 2) * 0.42 + s.push * -0.16; s.g.position.set(-s.push * 0.2, up * k + sin(time * 0.9 + i * 1.3) * 0.018 * x, s.push * 0.42); s.g.updateMatrixWorld(); s.ghost.matrix.copy(s.g.matrixWorld); s.ghost.matrixWorldNeedsUpdate = true;
        tmp.set(0, s.yc, 0).applyMatrix4(s.g.matrixWorld).project(cam); s.mid.value.set(tmp.x / 2 + 0.5, tmp.y / 2 + 0.5); tmp.copy(s.end).applyMatrix4(s.g.matrixWorld).project(cam); s.at = [(tmp.x / 2 + 0.5) * W, (0.5 - tmp.y / 2) * H];
      });
      table.position.y = low; table.rotation.y = yaw * 0.6; axis.scale.y = max(0.01, -low * 2 - 0.1); axis.position.set(0, 0, 0); tmp.set(0, 0.05, 0).project(cam); const y0 = tmp.y / 2 + 0.5; U.sun.value.set(tmp.x / 2 + 0.5, y0, (wide ? 0.31 : min(0.185, W / H * 0.42)) * (0.92 + 0.08 * U.come.value));
      // the wires: read every place first, then write, and only when an end has really moved
      const box = wide && x > 0.7 ? rows.map(row => row.getBoundingClientRect()) : null, show = box && box[N - 1].bottom > 0 ? smooth(0.7, 0.98, x) : 0;
      if (show !== shown) { svg.style.opacity = show; svg.style.display = show ? '' : 'none'; shown = show; }
      if (show) {
        const top = host.getBoundingClientRect(), ends = box.flatMap((b, i) => [b.right - top.left + 6, b.top - top.top + b.height / 2, ...slabs[i].at]);
        if (ends.some((v, k) => !(abs(v - wired[k]) < 0.4))) { wired = ends; wires.forEach(([line, run, dot], i) => { const [x0, y1, x1, y2] = ends.slice(i * 4), xe = mix(x0, x1, 0.42) + (i - 2) * 9, d = `M${x0.toFixed(1)} ${y1.toFixed(1)}H${xe.toFixed(1)}L${(x1 - 26).toFixed(1)} ${y2.toFixed(1)}H${x1.toFixed(1)}`; line.setAttribute('d', d); run.setAttribute('d', d); dot.setAttribute('cx', x1.toFixed(1)); dot.setAttribute('cy', y2.toFixed(1)); }); }
      }
      canvas.style.cursor = drag ? 'grabbing' : over >= 0 ? 'grab' : '';
    }
    function draw() { const bw = full.width >> 1, bh = full.height >> 1; if (back.width !== bw || back.height !== bh) back.setSize(bw, bh); aim(nrm); R.render(inside, cam); slabs.forEach(s => { s.g.visible = false; }); U.studio.value = 1; aim(back); R.render(S, cam); U.studio.value = 0; slabs.forEach(s => { s.g.visible = true; }); aim(full); R.render(S, cam); }

    const find = e => { if (e.target !== canvas) return -1; const r = canvas.getBoundingClientRect(); who.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(who, cam); const h = ray.intersectObjects(slabs.map(s => s.m), false)[0]; return h ? h.object.userData.i : -1; }, here = () => kit.page.mode === 'parts';
    canvas.addEventListener('pointerdown', e => { if (!here() || !agents.on || e.button) return; const i = find(e); if (i < 0) return; if (x > 0.6) choose(i, true); drag = { x: e.clientX, t: performance.now() }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ } });
    addEventListener('pointermove', e => { if (!here()) return; if (drag) { const n = performance.now(), dx = (e.clientX - drag.x) * 0.009; spin += dx; vs = clamp(mix(vs, dx / max(0.008, (n - drag.t) / 1000), 0.35), -16, 16); drag.x = e.clientX; drag.t = n; idle = -4; return; } if (e.pointerType === 'touch') return; over = find(e); if (over >= 0 && x > 0.75) choose(over, true); }, { passive: true });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { drag = null; });
    return { S, slabs, scenes: [S, inside], cam, size, step, draw, leave() { over = -1; drag = null; } };
  }
  (window.ROOMS = window.ROOMS || []).push({ name: 'parts', host: '.bench', make });
})();
