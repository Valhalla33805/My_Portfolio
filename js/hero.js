/* The hero: a portrait lit by the visitor's cursor, smoke and embers, and a headline you can pull apart.
   Without WebGL the plain picture stays, and nothing else changes. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);

  const FRAG = `precision highp float;
uniform vec2 uSize, uLight; uniform vec4 uBox; uniform float uTime, uReveal, uScale, uPower; uniform sampler2D uGrey, uEdge;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a*noise(p); p = p*2.03 + 17.; a *= .5; } return v; }
float embers(vec2 p, float cell, float speed){
  p.y += uTime * speed; p.x += sin(p.y * .012 + uTime * .4) * 14.; vec2 id = floor(p / cell), f = fract(p / cell); float h = hash(id);
  if (h < .8) return 0.; vec2 c = vec2(.2 + .6*hash(id + 3.1), .2 + .6*hash(id + 7.7));
  float r = (.8 + 1.7*hash(id + 1.3)) / cell; return smoothstep(r, r*.15, distance(f, c)) * (.45 + .55*sin(uTime*(1. + 3.*h) + h*40.)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale, q = p / uSize;
  vec2 lit = p - uLight; float glow = exp(-dot(lit, lit) / 70000.);
  // Smoke that thickens toward the floor and catches the light.
  vec2 s = p / 330.; float w = fbm(s + vec2(uTime*.03, uTime*.05)), sm = fbm(s*1.3 + w*1.9 + vec2(-uTime*.035, uTime*.075));
  float low = smoothstep(.3, 1., q.y); float side = 1. - smoothstep(.18, .62, abs(p.x - uBox.x - uBox.z*.5) / uSize.x);
  float d = smoothstep(.36, .86, sm) * low * (.3 + .7*side);
  vec3 smoke = mix(vec3(.42,.05,.02), vec3(1.,.3,.1), clamp(sm*sm*1.1 + glow*.6, 0., 1.));
  vec4 o = vec4(smoke, 1.) * d * .5;
  o.rgb += vec3(1.,.36,.12) * embers(p, 74., 26.) * low * .9;
  // Portrait.
  vec2 uv = (p - uBox.xy) / uBox.zw;
  if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
    float grid = mix(20., 5., smoothstep(0., .75, uReveal)) * max(uBox.w / 760., .55);
    vec2 cell = (floor(p / grid) + .5) * grid, cuv = (cell - uBox.xy) / uBox.zw;
    float dotR = sqrt(texture2D(uGrey, cuv).r) * .74, dots = smoothstep(dotR + .09, dotR - .09, distance(p, cell) / grid) * step(.5, texture2D(uEdge, cuv).b);
    float photo = smoothstep(.5, 1., uReveal);
    float g = texture2D(uGrey, uv).r; vec3 e = texture2D(uEdge, uv).rgb; vec2 n = e.xy * 2. - 1.; float edge = clamp(length(n), 0., 1.);
    vec2 L = (uLight - p) / uBox.w; float far = 1. / (1. + dot(L, L) * 1.3); vec3 dir = normalize(vec3(L, .34));
    float key = max(dot(vec3(n, sqrt(max(0., 1. - edge*edge))), dir), 0.);
    float rim = pow(edge, 1.7) * max(dot(normalize(n + 1e-4), normalize(L + 1e-4)), 0.) * far * 2.3 + pow(edge, 3.) * .5;
    vec3 col = vec3(g, g*.985, g*.97) * (.8 + .13 * key * far) + vec3(1.,.27,.08) * rim * uPower * (.35 + g*.5) * 1.5 + vec3(1.,.42,.2) * g * (1. - g) * key * far * .3;
    float a = e.b * (1. - smoothstep(.8, 1., uv.y));
    vec4 full = vec4(min(col, 1.), 1.) * a, half_ = vec4(mix(vec3(1.,.29,.11), vec3(1.,.93,.86), smoothstep(.35, .7, uReveal)), 1.) * dots * (1. - smoothstep(.8, 1., uv.y));
    float seen = smoothstep(uv.y - .08, uv.y, uReveal * 2.);
    vec4 me = mix(half_, full, photo) * seen; o = me + o * (1. - me.a);
  }
  // A little smoke and a few sparks pass in front.
  float f = smoothstep(.5, .9, fbm(s*1.8 + vec2(uTime*.06, uTime*.11) + 9.)) * smoothstep(.72, 1.05, q.y) * .42; o = vec4(.5,.08,.03,1.) * f + o * (1. - f);
  o.rgb += vec3(1.,.5,.2) * embers(p + 400., 150., 48.) * smoothstep(.15, .8, q.y);
  gl_FragColor = o;
}`;

  function portrait(hero, me, agents) {
    if (!window.PORTRAIT) return;
    const cv = document.createElement('canvas'); cv.className = 'glow'; cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error('link'); } catch (e) { console.warn(e); return; }
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    const u = {}; ['Size', 'Light', 'Box', 'Time', 'Reveal', 'Scale', 'Power', 'Grey', 'Edge'].forEach(n => { u[n] = gl.getUniformLocation(pr, 'u' + n); });
    const load = (src, unit) => new Promise((ok, no) => { const im = new Image(); im.onerror = no; im.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); ok(); }; im.src = src; });

    let W = 0, H = 0, scale = 1, box = [0, 0, 1, 1], raf = 0, last = 0, time = 8, reveal = 0, near = true, ready = false;
    const light = { x: 0, y: 0, tx: null, ty: 0, until: 0 };
    function size() {
      const r = hero.getBoundingClientRect(), m = me.getBoundingClientRect(); W = r.width; H = r.height; scale = Math.min(devicePixelRatio || 1, W * H > 1.7e6 ? 1 : 1.5);
      cv.width = Math.round(W * scale); cv.height = Math.round(H * scale); box = [m.left - r.left, m.top - r.top, m.width, m.height];
      if (!light.x) { light.x = W * 0.8; light.y = H * 0.3; } wake();
    }
    function draw(now) {
      raf = 0; if (!ready) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (agents.on) { time += dt; reveal = me.classList.contains('built') ? Math.min(1, reveal + dt / 1.5) : 0; } else reveal = 1;
      // With no cursor around, the light circles slowly by itself.
      let x = light.tx, y = light.ty; if (x === null || now > light.until) { x = box[0] + box[2] * (0.5 + Math.cos(time * 0.55) * 0.85); y = box[1] + box[3] * (0.38 + Math.sin(time * 0.55) * 0.3); }
      const k = agents.on ? 1 - Math.exp(-dt * 7) : 1; light.x += (x - light.x) * k; light.y += (y - light.y) * k;
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u.Size, W, H); gl.uniform2f(u.Light, light.x, light.y); gl.uniform4f(u.Box, box[0], box[1], box[2], box[3]);
      gl.uniform1f(u.Time, time); gl.uniform1f(u.Reveal, reveal); gl.uniform1f(u.Scale, scale); gl.uniform1f(u.Power, 1); gl.uniform1i(u.Grey, 0); gl.uniform1i(u.Edge, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3); if (agents.on && near) wake();
    }
    function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } }
    Promise.all([load(window.PORTRAIT.grey, 0), load(window.PORTRAIT.edges, 1)]).then(() => { ready = true; me.after(cv); hero.classList.add('lit'); size(); }).catch(() => {});
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); light.tx = e.clientX - r.left; light.ty = e.clientY - r.top; light.until = performance.now() + 4000; });
    addEventListener('resize', size); me.addEventListener('load', size); if (document.fonts) document.fonts.ready.then(size);
    new IntersectionObserver(l => { near = l[0].isIntersecting; if (near) wake(); }).observe(hero);
    document.addEventListener('agents', wake);
    cv.addEventListener('webglcontextlost', () => { ready = false; hero.classList.remove('lit'); cv.remove(); });
  }

  /* ---------- PORTFOLIO: letters stretch near the cursor, can be dragged, and drift apart on scroll ---------- */
  function headline(hero, word, agents) {
    const outer = word.firstElementChild, chars = [...outer.textContent]; outer.textContent = '';
    const L = chars.map((c, i) => { const el = document.createElement('span'); el.className = 'lt'; el.textContent = c; el.dataset.grab = 'Letter'; outer.append(el); return { el, i, s: 1, vs: 0, x: 0, y: 0, r: 0, cx: 0, cy: 0, held: false, last: '' }; });
    let raf = 0, last = 0, near = true, mx = -999, my = -999, wasBuilt = false;
    function measure() { const h = hero.getBoundingClientRect(); L.forEach(l => { const t = l.el.style.transform; l.el.style.transform = 'none'; const r = l.el.getBoundingClientRect(); l.cx = r.left - h.left + r.width / 2; l.cy = r.top - h.top + r.height / 2; l.el.style.transform = t; }); }
    function tick(now) {
      raf = 0; const dt = Math.min(0.033, (now - last) / 1000); last = now; let busy = false; const top = hero.getBoundingClientRect().top, p = Math.max(0, Math.min(1, -top / innerHeight)), built = word.classList.contains('built');
      if (built && !wasBuilt && agents.on) L.forEach(l => { l.s = 0.1; l.vs = -l.i * 0.6; });
      wasBuilt = built;
      for (const l of L) {
        const dx = mx - l.cx, dy = my - l.cy, pull = agents.on && !l.held ? 0.3 * Math.exp(-(dx * dx) / 26000 - Math.max(0, Math.abs(dy) - 90) ** 2 / 9000) : 0;
        const wait = l.vs < -0.01 && l.s <= 0.1; if (wait) { l.vs += dt * 12; busy = true; }
        else { l.vs += ((1 + pull - l.s) * 190 - l.vs * 15) * dt; l.s += l.vs * dt; if (Math.abs(l.vs) > 0.002 || Math.abs(1 + pull - l.s) > 0.002) busy = true; }
        const spread = agents.on ? p * (l.i - 4) * 46 : 0, drop = agents.on ? p * p * 60 * ((l.i * 5 % 4) + 1) : 0;
        const t = `translate(${(l.x + spread).toFixed(1)}px,${(l.y + drop).toFixed(1)}px) rotate(${(l.r + spread * 0.03).toFixed(2)}deg) scale(1,${Math.max(0.1, l.s).toFixed(3)})`;
        if (t !== l.last) { l.last = l.el.style.transform = t; busy = true; }
      }
      if (busy && near) wake();
    }
    function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    hero.addEventListener('pointermove', e => { const h = hero.getBoundingClientRect(); mx = e.clientX - h.left; my = e.clientY - h.top; wake(); });
    hero.addEventListener('pointerleave', () => { mx = -999; wake(); });
    addEventListener('scroll', () => { if (near) wake(); }, { passive: true }); addEventListener('resize', () => setTimeout(measure, 60)); document.addEventListener('agents', wake);
    new MutationObserver(wake).observe(word, { attributes: true, attributeFilter: ['class'] });
    new IntersectionObserver(l => { near = l[0].isIntersecting; if (near) wake(); }).observe(hero);
    if (document.fonts) document.fonts.ready.then(() => setTimeout(measure, 60)); measure();
    L.forEach(l => window.PLAY.grab(l.el, 'Letter', l, wake));
  }

  /* The numbers roll up to their value when an agent puts them in place. */
  document.addEventListener('placed', e => {
    const b = e.target.matches('.stats li') && e.target.querySelector('b'); if (!b || document.documentElement.classList.contains('still')) return;
    const end = b.dataset.n || (b.dataset.n = b.textContent), t0 = performance.now(), step = now => { const k = Math.min(1, (now - t0) / 900), v = Math.round(end * (1 - Math.pow(1 - k, 3))); b.textContent = k < 1 ? String(v).padStart(end.length, '0') : end; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  });

  window.HERO = { init(agents) { const hero = $('.hero'); headline(hero, $('.word'), agents); portrait(hero, $('.me'), agents); } };
})();
