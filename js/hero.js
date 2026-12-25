/* The hero: PORTFOLIO is pushed out of the tile wall in real 3D and the portrait stands before it in the haze.
   One light does the rest, and the visitor holds it: beams break round his shoulders, his shadow falls on the letters,
   and every edge shines. Take a letter off the wall and an agent brings it back.
   Without WebGL the plain picture and the flat letters stay, and nothing else changes. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* The outlines of the seven letters we need, from Anton (Open Font License). 2048 units per em, capitals 1760 high. */
  const CAP = 1760, GLYPHS = {
    P: [967, 'M424 0L78 0L78 1760L543 1760Q689 1760 774.5 1695Q860 1630 897 1510Q934 1390 934 1224L934 1224Q934 1064 903 945.5Q872 827 792.5 762Q713 697 567 697L567 697L424 697L424 0ZM424 1439L424 1013L444 1013Q542 1013 564 1068Q586 1123 586 1230L586 1230Q586 1330 564.5 1384.5Q543 1439 463 1439L463 1439L424 1439Z'],
    O: [996, 'M498 -16L498 -16Q287 -16 175.5 111.5Q64 239 64 480L64 480L64 1316Q64 1542 174.5 1659Q285 1776 498 1776L498 1776Q711 1776 821.5 1659Q932 1542 932 1316L932 1316L932 480Q932 239 820.5 111.5Q709 -16 498 -16ZM501 308L501 308Q581 308 581 463L581 463L581 1322Q581 1452 503 1452L503 1452Q415 1452 415 1319L415 1319L415 461Q415 379 435 343.5Q455 308 501 308Z'],
    R: [976, 'M434 0L78 0L78 1760L618 1760Q753 1760 822 1698.5Q891 1637 914.5 1526.5Q938 1416 938 1267L938 1267Q938 1123 901.5 1037Q865 951 764 918L764 918Q847 901 880.5 835.5Q914 770 914 666L914 666L914 0L567 0L567 689Q567 766 535.5 784.5Q504 803 434 803L434 803L434 0ZM436 1434L436 1108L521 1108Q594 1108 594 1267L594 1267Q594 1370 578 1402Q562 1434 518 1434L518 1434L436 1434Z'],
    T: [810, 'M581 0L229 0L229 1422L20 1422L20 1760L790 1760L790 1422L581 1422L581 0Z'],
    F: [817, 'M432 0L78 0L78 1760L782 1760L782 1417L432 1417L432 1137L764 1137L764 798L432 798L432 0Z'],
    L: [814, 'M792 0L78 0L78 1760L430 1760L430 300L792 300L792 0Z'],
    I: [464, 'M402 0L62 0L62 1760L402 1760L402 0Z']
  };

  const NOISE = `
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+17.;a*=.5;}return v;}`;
  /* His outline, softly: where he stands between a lamp and something else. Page pixels in, 0 to 1 out. */
  const BODY = 'uniform sampler2D soft;uniform vec4 box;float body(vec2 p){vec2 q=(p-box.xy)/box.zw;return texture2D(soft,clamp(q,.004,.996)).r*step(-.02,q.y);}';

  /* ---------- PORTFOLIO: letters lean out towards the cursor, can be taken off the wall, and drift apart on scroll ---------- */
  function headline(hero, word, agents) {
    const outer = word.firstElementChild, chars = [...outer.textContent]; outer.textContent = '';
    const L = chars.map((c, i) => { const el = document.createElement('span'); el.className = 'lt'; el.textContent = c; el.dataset.grab = 'Letter'; outer.append(el); return { el, c, i, s: 1, vs: 0, x: 0, y: 0, r: 0, cx: 0, cy: 0, box: [0, 0, 1, 1], out: 0, vo: 0, wait: 0, tx: 0, ty: 0, held: false, last: '' }; });
    const me = { L, mx: -999, my: -999, p: 0, deep: false, measure, step }; let was = false;
    function measure() { const h = hero.getBoundingClientRect(); L.forEach(l => { const t = l.el.style.transform; l.el.style.transform = 'none'; const r = l.el.getBoundingClientRect(); l.cx = r.left - h.left + r.width / 2; l.cy = r.top - h.top + r.height / 2; l.box = [r.left - h.left, r.top - h.top, r.width, r.height]; l.el.style.transform = t; }); }
    /* One step of the springs. Returns true while something still moves. */
    function step(dt, top) {
      let busy = false; const p = me.p = clamp(-top / innerHeight, 0, 1), built = word.classList.contains('built'), live = agents.on, deep = me.deep;
      if (built && !was) L.forEach(l => { if (live) { l.s = deep ? 1 : 0.1; l.vs = 0; l.out = 0; l.vo = 0; l.wait = 0.05 + l.i * 0.075; } else l.out = 1; }); was = built;
      for (const l of L) {
        const dx = me.mx - l.cx, dy = me.my - l.cy, far = Math.exp(-(dx * dx) / 26000 - Math.max(0, Math.abs(dy) - 90) ** 2 / 9000), pull = live && !l.held ? far * (deep ? 0.07 : 0.3) : 0;
        if (l.wait > 0) { l.wait -= dt; busy = true; }
        else {
          l.vs += ((1 + pull - l.s) * 190 - l.vs * 15) * dt; l.s += l.vs * dt;
          // How far it stands out of the wall: 0 is flush, 1 is home, more is towards you.
          const want = !built ? 0 : live ? 1 + (l.held || l.busy ? 0.55 : far * 0.3) : 1; if (live) { l.vo += ((want - l.out) * 150 - l.vo * (built ? 13 : 26)) * dt; l.out += l.vo * dt; } else { l.out = want; l.vo = 0; }
          const a = live && built && !l.held ? clamp(dx / 420, -1, 1) * far * 0.2 : 0, b = live && built && !l.held ? clamp(dy / 300, -1, 1) * far * 0.16 : 0, k = 1 - Math.exp(-dt * 9); l.tx += (a - l.tx) * k; l.ty += (b - l.ty) * k;
          if (Math.abs(l.vs) + Math.abs(l.vo) > 0.004 || Math.abs(1 + pull - l.s) > 0.002 || Math.abs(want - l.out) > 0.002) busy = true;
        }
        const spread = live ? p * (l.i - 4) * 46 : 0, drop = live ? p * p * 60 * ((l.i * 5 % 4) + 1) : 0; l.px = l.x + spread; l.py = l.y + drop; l.pr = l.r + spread * 0.03;
        const t = `translate(${l.px.toFixed(1)}px,${l.py.toFixed(1)}px) rotate(${l.pr.toFixed(2)}deg) scale(1,${Math.max(0.1, l.s).toFixed(3)})`; if (t !== l.last) { l.last = l.el.style.transform = t; busy = true; }
      }
      return busy;
    }
    return me;
  }

  /* ---------- The stage: one unit is one pixel of the page, and what lies on z = 0 sits exactly on the page ---------- */
  function build(hero, me, text) {
    const T = window.THREE, S3 = window.SCENE; if (!T || !S3 || document.documentElement.classList.contains('no3d')) return null;
    const cv = document.createElement('canvas'); cv.className = 'glow'; cv.setAttribute('aria-hidden', 'true');
    let R; try { R = new T.WebGLRenderer({ canvas: cv, alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!R.capabilities.isWebGL2) throw 0; } catch (e) { return null; }
    R.autoClear = false; R.setClearColor(0, 0); const V3 = (x, y, z) => new T.Vector3(x, y, z), ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
    const S = new T.Scene(), far = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 10, 4000), D = { value: 280 };
    const u = { size: { value: new T.Vector2(1, 1) }, box: { value: new T.Vector4(0, 0, 1, 1) }, calm: { value: new T.Vector4(0, 0, 1, 1) }, lamp: { value: V3(0, 0, 0) }, eye: { value: V3(0, 0, 1400) }, time: { value: 8 }, soft: { value: null }, grey: { value: null }, edge: { value: null }, reveal: { value: 0 }, power: { value: 1 }, halo: { value: null }, air: { value: null }, depth: D };

    /* The letters themselves: enamelled on the front, layered like the tiles along the sides, lit from the gap they came out of. */
    const outlines = d => { const out = []; let c = null; for (const m of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) { const v = m[2].trim().split(/\s+/).map(n => n / CAP); if (m[1] === 'M') { out.push(c = new T.Path()); c.moveTo(v[0], v[1]); } else if (m[1] === 'L') c.lineTo(v[0], v[1]); else if (m[1] === 'Q') c.quadraticCurveTo(...v); } return out.map(p => p.getPoints(8)).sort((a, b) => Math.abs(T.ShapeUtils.area(b)) - Math.abs(T.ShapeUtils.area(a))); };
    const shapes = {}, cut = ch => shapes[ch] || (shapes[ch] = (() => { const [first, ...holes] = outlines(GLYPHS[ch][1]), s = new T.Shape(first); holes.forEach(h => s.holes.push(new T.Path(h))); const bt = 0.02, g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelSize: 0.0125, bevelOffset: -0.0125, bevelThickness: bt, bevelSegments: 3 }); g.translate(0, 0, -1 - bt); return S3.polish(g); })());
    const paint = new T.ShaderMaterial({ ...ADD, depthWrite: true, uniforms: u,
      vertexShader: 'varying vec3 vW,vN;varying vec3 vQ;void main(){vQ=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec3 s=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));vN=mat3(modelMatrix)*(normal/(s*s));gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: NOISE + BODY + `varying vec3 vW,vN,vQ;uniform vec3 lamp,eye;uniform float time,depth;
        void main(){vec3 N=normalize(vN),V=normalize(eye-vW),L=vec3(lamp.x,-lamp.y,360.)-vW;float far=length(L);L/=far;float t=clamp(-vQ.z,0.,1.),face=smoothstep(.9,.995,N.z),y=clamp(vQ.y,0.,1.);
          vec2 q=vW.xy-vec2(lamp.x,-lamp.y);float glow=exp(-dot(q,q)/88000.);vec3 r=reflect(-V,N);
          // Front: the orange he knows, deeper towards the floor, with a soft window reflected in it.
          vec3 f=mix(vec3(.42,.075,.022),vec3(.93,.215,.055),smoothstep(.16,.56,y));f=mix(f,vec3(1.,.345,.145),smoothstep(.55,1.,y));f*=.84+.34*glow;f+=vec3(1.,.5,.26)*glow*.26;
          float slide=(r.x*.95-r.y*.4)*2.1+(vW.x-lamp.x)*.00042;f+=vec3(1.,.72,.52)*(smoothstep(.16,.0,abs(slide-.2))*.13+smoothstep(.05,.0,abs(slide-.46))*.11)*smoothstep(.1,.7,y);
          // Edge: a hairline of light on the side that looks at the lamp.
          float h=max(dot(N,normalize(L+V)),0.);vec3 e=mix(vec3(.6,.12,.035),vec3(1.,.5,.28),smoothstep(-.3,.8,N.y))+vec3(1.,.86,.72)*(pow(h,22.)*1.1+.34*smoothstep(.1,.9,dot(N.xy,normalize(vec2(-.35,1.)))));
          // Sides: slabs with fire in their joints, dark in the middle, lit again where the letter left the wall.
          float k=t*6.,j=abs(fract(k)-.5),w=fwidth(k)*.9+.012,joint=smoothstep(w+.03,w*.2,abs(j-.5));vec3 s=mix(vec3(.60,.125,.035),vec3(.045,.013,.012),pow(t,.5))*(.4+.95*max(dot(N,L),0.));s+=vec3(1.,.33,.1)*joint*(.5*(1.-t)+.1)*(.5+glow);s+=vec3(1.,.26,.06)*pow(t,2.6)*.75;
          float rim=smoothstep(.055,.03,t);vec3 c=mix(s,mix(e,f,face),max(rim,face));
          // His shadow: follow the light back to the plane he stands on.
          vec3 P=vec3(lamp.x,-lamp.y,900.),A=vW+(P-vW)*((90.-vW.z)/(P.z-vW.z));float sh=body(vec2(A.x,-A.y));c*=1.-.66*sh;
          float a=smoothstep(.02,.36,y+(noise(vec2(vW.x*.011,y*3.+time*.12))-.5)*.16);gl_FragColor=vec4(c*a,a);}` });
    const halo = new T.ShaderMaterial({ ...ADD, depthTest: false, uniforms: u, vertexShader: 'varying vec2 vUv,vC;varying float vG;void main(){vUv=uv;vC=position.xy+.5;vG=modelMatrix[2][2];gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D halo;varying vec2 vUv,vC;varying float vG;void main(){float gap=texture2D(halo,vUv).g;vec2 c=max(abs(vC-vec2(.5,.5))-vec2(.1,.2),0.);float w=max(0.,1.-length(c)/.3);w*=w*(3.-2.*w);float d=smoothstep(.1,.6,vC.y);gl_FragColor=vec4((vec3(1.,.2,.045)*w*w*.5+vec3(1.,.42,.16)*gap*gap*.55)*vG*d,0.);}' });
    // Each letter shape, blurred: the light that leaks round it.
    const sheet = document.createElement('canvas'), CELL = 256, kinds = [...new Set(text.L.map(l => l.c))]; sheet.width = CELL * 4; sheet.height = CELL * 2; const tex = new T.CanvasTexture(sheet); tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; tex.flipY = false; u.halo.value = tex;
    { const g = sheet.getContext('2d'), one = document.createElement('canvas'); one.width = one.height = CELL; const o = one.getContext('2d'), fill = (c, ch) => { c.beginPath(); for (const pts of outlines(GLYPHS[ch][1])) { pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](CELL * 0.5 + (p.x - GLYPHS[ch][0] / CAP / 2) * CELL * 0.55, CELL * 0.775 - p.y * CELL * 0.55)); c.closePath(); } c.fill('evenodd'); };
      g.globalCompositeOperation = 'lighter'; g.fillStyle = '#000'; kinds.forEach((ch, i) => { const x = i % 4 * CELL, y = (i >> 2) * CELL; for (const [col, blur, n] of [['#f00', 46, 2], ['#0f0', 10, 1]]) for (let k = 0; k < n; k++) { o.clearRect(0, 0, CELL, CELL); o.save(); o.shadowColor = col; o.shadowBlur = blur; o.shadowOffsetX = 2000; o.translate(-2000, 0); o.fillStyle = '#fff'; fill(o, ch); o.restore(); g.drawImage(one, x, y); } }); }
    text.L.forEach(l => {
      const m = l.mesh = new T.Mesh(cut(l.c), paint), i = kinds.indexOf(l.c), g = new T.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (i % 4 + uv.getX(k)) / 4, ((i >> 2) + 1 - uv.getY(k)) / 2);
      m.frustumCulled = false; m.renderOrder = 2; l.hole = new T.Mesh(g, halo); l.hole.frustumCulled = false; l.hole.renderOrder = 1; S.add(l.hole, m);
    });

    /* The haze between the wall and him, at a third of the size: for every spot, how much of the lamp can it see past him? */
    const FULL = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', air = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), flat = new T.Mesh(new T.PlaneGeometry(2, 2)), back = new T.Mesh(new T.PlaneGeometry(2, 2)); u.air.value = air.texture; flat.frustumCulled = back.frustumCulled = false;
    flat.material = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: u, vertexShader: FULL, fragmentShader: NOISE + BODY + `varying vec2 vUv;uniform vec2 size;uniform vec3 lamp;uniform vec4 calm;uniform float time,power;
      void main(){vec2 p=vec2(vUv.x,1.-vUv.y)*size,q=p/size,o=lamp.xy-p;float R=min(max(size.x,700.),1500.)*.5,r=length(o)/R,j=hash(gl_FragCoord.xy*.71+3.),see=0.,w=1.,n=0.;vec2 st=o/20.,a=p+st*j;
        for(int i=0;i<20;i++){see+=w*(1.-body(a));n+=w;a+=st;w*=.95;}see=pow(see/n,1.9);
        vec2 s=p/330.;float warp=fbm(s+vec2(time*.03,time*.05)),sm=fbm(s*1.3+warp*1.9+vec2(-time*.035,time*.075)),low=smoothstep(.3,1.,q.y),side=1.-smoothstep(.18,.62,abs(p.x-box.x-box.z*.5)/size.x);
        float an=atan(o.y,o.x),ray=.62+.38*noise(vec2(an*7.,time*.22))+.3*noise(vec2(an*19.+4.,time*.3))-.15,beam=exp(-r*r*2.2)*see*ray*(.5+.8*sm);
        float smoke=smoothstep(.36,.86,sm)*low*(.3+.7*side)*.5;vec3 c=mix(vec3(.42,.05,.02),vec3(1.,.3,.1),clamp(sm*sm*1.1+beam*.5,0.,1.))*smoke;
        c+=vec3(1.,.29,.09)*beam*.43+vec3(1.,.55,.3)*exp(-r*r*34.)*see*.34+vec3(1.,.86,.7)*exp(-r*r*900.)*see*.55;
        // Quiet behind the words, so they stay easy to read.
        vec2 k=max(max(calm.xy-p,p-calm.xy-calm.zw),0.);c*=mix(.42,1.,smoothstep(0.,150.,length(k)));gl_FragColor=vec4(c*power,smoke*.72);}` });
    far.add(flat); back.material = new T.ShaderMaterial({ ...ADD, depthTest: false, uniforms: u, vertexShader: FULL, fragmentShader: NOISE + 'varying vec2 vUv;uniform sampler2D air;void main(){vec4 a=texture2D(air,vUv);gl_FragColor=vec4(a.rgb+(hash(gl_FragCoord.xy)-.5)*.012*step(.004,a.r),a.a);}' }); back.renderOrder = 3; S.add(back);

    /* The portrait: the photo in grey, its edges lit from the lamp, arriving as printed dots. */
    const him = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...ADD, depthTest: false, uniforms: u, vertexShader: 'varying vec2 vUv,vP;void main(){vUv=vec2(uv.x,1.-uv.y);vec4 w=modelMatrix*vec4(position,1.);vP=vec2(w.x,-w.y);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec2 vUv,vP;uniform sampler2D grey,edge;uniform vec4 box;uniform vec3 lamp;uniform float reveal,power;
        void main(){vec2 uv=vUv,p=vP;float grid=mix(20.,5.,smoothstep(0.,.75,reveal))*max(box.w/760.,.55);vec2 cell=(floor(p/grid)+.5)*grid,cuv=(cell-p)/box.zw+uv;
          float dotR=sqrt(texture2D(grey,cuv).r)*.74,dots=smoothstep(dotR+.09,dotR-.09,distance(p,cell)/grid)*step(.5,texture2D(edge,cuv).b),photo=smoothstep(.5,1.,reveal);
          float g=texture2D(grey,uv).r;vec3 e=texture2D(edge,uv).rgb;vec2 n=e.xy*2.-1.;float ed=clamp(length(n),0.,1.);
          vec2 L=(lamp.xy-p)/box.w;float far=1./(1.+dot(L,L)*1.3);vec3 dir=normalize(vec3(L,.34));float key=max(dot(vec3(n,sqrt(max(0.,1.-ed*ed))),dir),0.);
          float rim=pow(ed,1.7)*max(dot(normalize(n+1e-4),normalize(L+1e-4)),0.)*far*2.5+pow(ed,3.)*.5;
          vec3 col=vec3(g,g*.985,g*.97)*(.8+.13*key*far)+vec3(1.,.27,.08)*rim*power*(.35+g*.5)*1.6+vec3(1.,.72,.5)*pow(ed,5.)*max(dot(normalize(n+1e-4),normalize(L+1e-4)),0.)*far*.55+vec3(1.,.42,.2)*g*(1.-g)*key*far*.3;
          float low=1.-smoothstep(.8,1.,uv.y),a=e.b*low;vec4 full=vec4(min(col,1.),1.)*a,half_=vec4(mix(vec3(1.,.29,.11),vec3(1.,.93,.86),smoothstep(.35,.7,reveal)),1.)*dots*low;gl_FragColor=mix(half_,full,photo)*smoothstep(uv.y-.08,uv.y,reveal*2.);}` }));
    him.frustumCulled = false; him.renderOrder = 4; S.add(him);

    /* Sparks: some far behind him, some right in front of your eyes and out of focus. */
    const n = innerWidth < 760 ? 60 : 120, seed = new Float32Array(n * 4).map(Math.random), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); pg.setAttribute('seed', new T.BufferAttribute(seed, 4));
    const sparks = new T.Points(pg, new T.ShaderMaterial({ ...ADD, depthTest: false, uniforms: Object.assign({ px: { value: 1 } }, u), vertexShader: `attribute vec4 seed;uniform vec2 size;uniform float time,px;uniform vec3 lamp;varying float vA,vB;
      void main(){float z=seed.z*seed.z,H=size.y*1.15,y=mod(seed.y*H+time*(16.+60.*seed.w)*(.6+z),H);vec3 p=vec3((seed.x*1.3-.15)*size.x+sin(y*.012+seed.w*40.)*22.,-(size.y-y),mix(-200.,620.,z));vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=c;
        float b=smoothstep(.55,1.,z);vB=b;gl_PointSize=px*mix(2.2+2.6*seed.w,9.+20.*seed.w*seed.w,b)*1400./c.w;float k=length(p.xy*vec2(1.,-1.)-lamp.xy);vA=(.45+.55*sin(time*(1.+3.*seed.w)+seed.x*40.))*smoothstep(0.,.25,y/H)*smoothstep(1.,.55,y/H)*mix(1.,.2,b)*(.55+1.1*exp(-k*k/90000.));}`,
      fragmentShader: 'varying float vA,vB;void main(){float d=length(gl_PointCoord-.5)*2.;float a=mix(exp(-d*d*4.)*(1.-smoothstep(.8,1.,d)),(1.-smoothstep(.82,1.,d))*(.55+.45*d),vB);gl_FragColor=vec4(vec3(1.,.42,.15)*a*vA,0.);}' })); sparks.frustumCulled = false; sparks.renderOrder = 5; S.add(sparks);

    return { T, R, S, far, cam, u, D, air, him, sparks, cv, halo };
  }

  function stage(hero, me, word, agents) {
    const text = headline(hero, word, agents), G = build(hero, me, text); let W = 0, H = 0, scale = 1, raf = 0, last = 0, time = 8, reveal = 0, near = true, ready = false, slow = 0, cap = 1.5, fx = 0, fy = 0, cx = 0, cy = 0;
    const light = { x: 0, y: 0, tx: null, ty: 0, until: 0 }, words = $('.intro');
    function size() {
      const r = hero.getBoundingClientRect(), m = me.getBoundingClientRect(); W = r.width; H = r.height; text.measure(); if (!G) return wake(); const b = [m.left - r.left, m.top - r.top, m.width, m.height];
      scale = Math.min(devicePixelRatio || 1, W * H > 1.7e6 ? 1 : 1.5, cap); G.R.setPixelRatio(scale); G.R.setSize(W, H, false); G.u.size.value.set(W, H); G.u.box.value.set(...b); { const t = words.getBoundingClientRect(); G.u.calm.value.set(t.left - r.left, t.top - r.top, t.width, t.height); } G.air.setSize(Math.ceil(W / 3), Math.ceil(H / 3)); G.sparks.material.uniforms.px.value = scale;
      G.him.scale.set(b[2], b[3], 1); G.him.position.set(b[0] + b[2] / 2, -b[1] - b[3] / 2, 0); G.D.value = clamp(text.L[0].box[3] * 0.62, 120, 330); cx = b[0] + b[2] * 0.5; cy = b[1] + b[3] * 0.24;
      if (!light.x) { light.x = W * 0.8; light.y = H * 0.3; } wake();
    }
    /* Everything is seen through the page as through a window: the eye moves, the front of the letters stays where the text is. */
    function look(ex, ey) { const c = G.cam, d = 1400, k = 10 / d; c.position.set(ex, -ey, d); c.projectionMatrix.makePerspective(-ex * k, (W - ex) * k, ey * k, (ey - H) * k, 10, 4000); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(); G.u.eye.value.copy(c.position); }
    function draw(now) {
      raf = 0; const dt = Math.min(0.05, (now - last) / 1000), live = agents.on, top = hero.getBoundingClientRect().top; last = now; const busy = text.step(Math.min(dt, 0.033), top);
      if (!ready) { if (busy && near) wake(); return; }
      if (live) { time += dt; reveal = me.classList.contains('built') ? Math.min(1, reveal + dt / 1.5) : 0; } else reveal = 1;
      // With no cursor around, the lamp circles behind him by itself.
      const box = G.u.box.value; let x = light.tx, y = light.ty, own = x === null || now > light.until; if (own) { x = box.x + box.z * (0.5 + Math.cos(time * 0.42) * 0.62); y = box.y + box.w * (0.27 + Math.sin(time * 0.84) * 0.12); }
      const k = live ? 1 - Math.exp(-dt * (own ? 1.6 : 7)) : 1; light.x += (x - light.x) * k; light.y += (y - light.y) * k; const q = live ? 1 - Math.exp(-dt * 4) : 1; fx += ((live ? clamp((light.x - W / 2) / W, -0.5, 0.5) : 0) - fx) * q; fy += ((live ? clamp((light.y - cy) / H, -0.5, 0.5) : 0) - fy) * q;
      G.u.lamp.value.set(light.x, light.y, 0); G.u.time.value = time; G.u.reveal.value = reveal; look(cx - fx * W * 0.34, cy - fy * H * 0.3 + text.p * H * 0.25);
      const D = G.D.value; for (const l of text.L) {
        const [bx, by, bw, bh] = l.box, fs = bh / 1.12, capH = fs * CAP / 2048, sx = bw / (GLYPHS[l.c][0] / CAP), base = by + fs * 0.9837, m = l.mesh, o = l.out, c = Math.cos(-l.pr * Math.PI / 180), s = Math.sin(-l.pr * Math.PI / 180), spin = live ? text.p * (l.i - 4) * 0.13 : 0;
        // Turn it about its top middle, exactly like the text it stands for.
        m.visible = o > 0.004; m.rotation.set(l.ty, l.tx + spin, -l.pr * Math.PI / 180); m.scale.set(sx, capH * Math.max(0.1, l.s), D * Math.max(0.02, Math.min(1, o))); const px = -bw / 2, py = -(base - by) * Math.max(0.1, l.s); m.position.set(l.cx + l.px + px * c - py * s, -(by + l.py) + px * s + py * c, (o - 1) * D * (o > 1 ? 1.15 : 1) + text.p * 90 * ((l.i * 3) % 4));
        const g = l.hole, glow = clamp(o * 1.2, 0, 1) * (0.75 + 0.25 * Math.sin(time * 0.7 + l.i)) + clamp(l.vo * 0.12, 0, 1.4) + (l.held || l.busy ? 0.7 : 0); g.visible = glow > 0.01; const cell = capH / 0.55; g.position.set(l.cx + (live ? text.p * (l.i - 4) * 46 : 0), -(base - capH * 0.5), -D); g.scale.set(cell * sx / capH, cell, Math.max(0.001, glow));
      }
      const R = G.R; R.setRenderTarget(G.air); R.render(G.far, G.cam); R.setRenderTarget(null); R.clear(); R.render(G.S, G.cam);
      // Late frames: draw fewer pixels.
      if (live && dt > 0.021) { if (++slow > 50 && cap > 0.75) { cap = Math.max(0.75, scale * 0.86); slow = 0; size(); } } else slow = Math.max(0, slow - 0.5);
      if (live && near) wake();
    }
    function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } }
    if (G) {
      const { T, u } = G, load = src => new Promise((ok, no) => { const im = new Image(); im.onerror = no; im.onload = () => { const t = new T.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true; ok(t); }; im.src = src; });
      window.SCENE.more('portrait').then(() => Promise.all([load(window.PORTRAIT.grey), load(window.PORTRAIT.edges)])).then(async ([a, b]) => {
        u.grey.value = a; u.edge.value = b;
        // His outline alone, small and soft, for shadows and beams.
        const c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = c.height = d.width = d.height = 160; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b.image, 0, 0, 160, 160); const px = g.getImageData(0, 0, 160, 160); for (let i = 0; i < px.data.length; i += 4) { const on = px.data[i + 2] > 128 ? 255 : 0; px.data[i] = px.data[i + 1] = px.data[i + 2] = 255; px.data[i + 3] = on; } g.putImageData(px, 0, 0);
        const h = d.getContext('2d'); h.fillStyle = '#000'; h.fillRect(0, 0, 160, 160); h.shadowColor = '#fff'; h.shadowBlur = 7; h.shadowOffsetX = 400; h.drawImage(c, -400, 0); h.drawImage(c, -400, 0); const s = new T.CanvasTexture(d); s.flipY = false; s.generateMipmaps = false; s.minFilter = T.LinearFilter; u.soft.value = s;
        await window.SCENE.brew(G.R, [G.S, G.far], G.cam); ready = true; window.HERO.G = G; text.deep = true; me.after(G.cv); hero.classList.add('lit', 'deep3'); size();
      }).catch(e => { console.warn(e); });
      new MutationObserver(wake).observe(me, { attributes: true, attributeFilter: ['class'] });
      G.cv.addEventListener('webglcontextlost', () => { ready = false; text.deep = false; hero.classList.remove('lit', 'deep3'); G.cv.remove(); wake(); });
    }
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); text.mx = light.tx = e.clientX - r.left; text.my = light.ty = e.clientY - r.top; light.until = performance.now() + 4000; wake(); });
    hero.addEventListener('pointerleave', () => { text.mx = -999; wake(); });
    addEventListener('scroll', () => { if (near) wake(); }, { passive: true }); addEventListener('resize', () => setTimeout(size, 60)); me.addEventListener('load', size); if (document.fonts) document.fonts.ready.then(() => setTimeout(size, 60)); document.addEventListener('agents', wake);
    new MutationObserver(wake).observe(word, { attributes: true, attributeFilter: ['class'] });
    new IntersectionObserver(l => { near = l[0].isIntersecting; if (near) wake(); }).observe(hero); size();
    text.L.forEach(l => window.PLAY.grab(l.el, 'Letter', l, wake));
  }

  /* The numbers roll up to their value when an agent puts them in place. */
  document.addEventListener('placed', e => {
    const b = e.target.matches('.stats li') && e.target.querySelector('b'); if (!b || document.documentElement.classList.contains('still')) return;
    const end = b.dataset.n || (b.dataset.n = b.textContent), t0 = performance.now(), step = now => { const k = Math.min(1, (now - t0) / 900), v = Math.round(end * (1 - Math.pow(1 - k, 3))); b.textContent = k < 1 ? String(v).padStart(end.length, '0') : end; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  });

  window.HERO = { G: null, init(agents) { stage($('.hero'), $('.me'), $('.word'), agents); } };
})();
