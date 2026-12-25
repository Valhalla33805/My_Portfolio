/* Record, in one take: a night match on a court of lit glass, then down through the floor to the medals
   that hang under it. A room for scene.js, drawn on its canvas. Metres; y is up; the net stands on x = 0.
   Without WebGL, play.js draws a simpler court and the titles are a plain list. */
(function () {
  'use strict';
  const { sin, cos, abs, min, max, PI, floor, exp, hypot } = Math, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (a, b) => a + Math.random() * (b - a);
  const FACE = "Anton, 'Arial Narrow', Impact, sans-serif";

  /* The glass floor: court lines, a grid of small lights, and the ring that every hit sends through it. */
  const GLASS = `uniform vec4 hits[4];uniform vec3 hot,air,ball;uniform float all,time;uniform float on[4];uniform vec3 lamp[4];
    float ln(float d,float w){float a=max(fwidth(d),1e-4);return (clamp(d+a*.5,-w,w)-clamp(d-a*.5,-w,w))/a;}
    float lines(vec2 p,float w){vec2 q=abs(p);float x=step(q.x,6.7+w),z=step(q.y,3.05+w);return min(1.,max(max(max(ln(q.y-3.05,w),ln(q.y-2.59,w))*x,max(max(ln(q.x-6.7,w),ln(q.x-5.94,w)),ln(q.x-1.98,w))*z),ln(p.y,w)*step(1.98,q.x)*x));}
    float wave(vec2 p){float s=0.;for(int i=0;i<4;i++){vec4 h=hits[i];float d=length(p-h.xy)-h.z*7.5;s+=h.w*exp(-d*d*1.3)*exp(-h.z*1.6);}return s;}
    float dots(vec2 p){vec2 g=p/.19,c=fract(g)-.5;float a=max(fwidth(g.x),fwidth(g.y));return mix(smoothstep(.34+a,.34-a,length(c)),.33,smoothstep(.4,1.2,a));}
    vec3 ink(sampler2D t,vec2 q,float b){vec3 c=texture2D(t,q,b).rgb;return c*c;}
    vec3 fog(vec3 c,vec3 w){return mix(air,c,exp(-distance(cameraPosition,w)*.024));}`;
  const PLAIN = 'varying vec3 vW;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';

  async function make(kit, rest) {
    const { T, LIB, u, lin, aim, full, R, final, st, agents, small, canvas } = kit, rec = $('.record'), show = $('.show', rec), score = $('.you-score', rec), rows = $$('.years li', rec);
    const S = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, 0.1, 120), up = new T.Group(), down = new T.Group(), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z); S.add(up, down);
    const sheet = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (paint) paint(g, w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return { g, t, w, h }; };

    /* ---- things the shaders share ---- */
    const LAMPS = [-7, -2.45, 2.45, 7].map(x => v3(x, 7.1 - abs(x) * 0.05, -5.4)), U = {
      hits: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 9, 0)) }, hot: { value: lin('#ff4a1c') }, air: { value: new T.Color(0, 0, 0) }, ball: { value: v3(0, 9, 0) }, all: { value: 0 }, time: { value: 0 }, on: { value: [0, 0, 0, 0] }, lamp: { value: LAMPS }, flash: { value: 0 }, cheer: { value: 0 }, roll: { value: 0 }, res: u.res, aspect: u.aspect, lift: { value: 0 }
    };
    const mat = (vs, fs, uni, o) => new T.ShaderMaterial(Object.assign({ forceSinglePass: true, uniforms: Object.assign({}, U, uni), vertexShader: vs, fragmentShader: LIB + GLASS + fs }, o)), ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }, OVER = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
    const put = (g, m, order, to) => { const o = new T.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; (to || up).add(o); return o; };
    // Several shapes in one, each with its own colour and shine.
    const tones = parts => { const P = [], N = [], C = []; for (const [g0, c, shine = 0.4, m] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; if (m) g.applyMatrix4(m); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); const k = lin(c); for (let i = 0; i < g.attributes.position.count; i++) C.push(k.r, k.g, k.b, shine); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('tone', new T.Float32BufferAttribute(C, 4)); return g; };
    const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);

    const first = new T.Group(); first.renderOrder = -99; S.add(first); const back = put(new T.PlaneGeometry(2, 2), mat('varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.9999,1.);}', `varying vec2 vUv;uniform float lift,aspect;uniform vec2 mid;void main(){
      vec3 a=air*(.35+1.1*exp(-pow((vUv.y-.56)*3.4,2.)));vec2 q=(vUv-mid)*vec2(aspect,1.);float r=length(q);vec3 b=vec3(.0036,.0026,.0031);if(lift>0.)b+=hot*(.075*exp(-r*r*9.)+.02*exp(-r*r*1.8)+.03*exp(-max(1.-vUv.y,0.)*4.)*(.4+.9*noise(vec2(vUv.x*5.,vUv.y*2.+time*.12))));gl_FragColor=vec4(mix(a,b,lift),1.);}`, { mid: { value: new T.Vector2(0.5, 0.5) } }, { depthTest: false, depthWrite: false }), -20, first);

    /* ---------- Above the glass ---------- */
    /* LED boards round the court carry the titles; the big screen shows the rally. */
    const TAPE = 44, tape = sheet(small ? 2048 : 4096, small ? 48 : 96, (g, w, h) => {
      const l = [['PRISAA CLUSTER MEET', 'CHAMPION'], ['TOMAS OPPUS 1ST OPEN', 'CHAMPION'], ['CIT-U WILDCATS', 'CESAFI'], ['HINUNANGAN TOURNAMENT', 'CHAMPION'], ['SOGOD OPEN', 'CHAMPION'], ['COLLEGE OF MAASIN', 'GRIFFINS']]; let px = h * 0.7, wide; do { g.font = `${px}px ${FACE}`; wide = l.reduce((s, r) => s + g.measureText(r[0]).width + g.measureText(r[1]).width, 0); px *= 0.97; } while (wide > w * 0.72);
      const gap = (w - wide) / (l.length * 4); g.fillStyle = '#120403'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; let x = 0; for (const [a, b] of l) { const wa = g.measureText(a).width, wb = g.measureText(b).width; g.fillStyle = '#ff5a2a'; g.fillText(a, x + gap, h * 0.54); x += wa + gap * 2; g.fillStyle = '#ff4a1c'; g.fillRect(x, 0, wb + gap * 2, h); g.fillStyle = '#1a0402'; g.fillText(b, x + gap, h * 0.54); x += wb + gap * 2; }
    }); tape.t.wrapS = T.RepeatWrapping; await rest();
    const wall = sheet(small ? 768 : 1024, small ? 324 : 432), WALL = { w: 13.4, h: 4.7, y: 2.85 }, jum = { value: new T.Vector4(0, -13, 1, 0) }; U.tape = { value: tape.t }; U.board = { value: wall.t }; U.wall = jum;
    const FLOOR = `varying vec3 vW;uniform sampler2D tape,board;uniform float roll,flash;uniform vec4 wall,goal;void main(){
      vec2 p=vW.xz;vec3 V=normalize(cameraPosition-vW),c;float far=distance(cameraPosition,vW),L=lines(p,.036),W=wave(p),D=dots(p),a=1.,inn=step(abs(p.x),6.7)*step(abs(p.y),3.05),near=exp(-dot(p-ball.xz,p-ball.xz)*1.5/(1.+ball.y*.7))/(1.+ball.y*.5);
      float g=length(p-goal.xy),G=ln(g-.2-goal.z*1.1,.022)*goal.w;
      if(cameraPosition.y<0.){                                   // seen from below it is a ceiling of light
        c=hot*L*(1.9+W*3.)+vec3(1.,.5,.3)*L*1.1+hot*D*(.035+W*1.3+near*.7)+hot*G;for(int i=0;i<4;i++){vec2 q=p-vec2(lamp[i].x*.7,-.4);c+=vec3(1.,.3,.12)*on[i]*.05*exp(-dot(q,q)*.35);}
        c*=exp(-far*.055);a=smoothstep(40.,14.,far);c*=a;
      }else{
        float F=.045+.955*pow(1.-max(V.y,0.),5.);vec2 n=vec2(noise(p*2.3),noise(p*2.3+17.))-.5;vec3 r=reflect(-V,normalize(vec3(n.x*.016,1.,n.y*.016))),m=vec3(0.),h;float t;
        if(r.z<0.){t=(-4.9-vW.z)/r.z;h=vW+r*t;if(t>0.&&abs(h.x)<9.)m+=ink(tape,vec2((18.9+h.x)/${TAPE}.+roll,h.y),1.2+t*.2)*smoothstep(1.03,.9,h.y)*2.2;}
        t=((r.x>0.?9.:-9.)-vW.x)/r.x;h=vW+r*t;if(t>0.&&h.z>-4.9)m+=ink(tape,vec2((r.x>0.?32.8+h.z:5.-h.z)/${TAPE}.+roll,h.y),1.2+t*.2)*smoothstep(1.03,.9,h.y)*2.2;
        vec3 j=vec3(wall.x,0.,wall.y),jn=vec3(wall.w,0.,wall.z),jr=vec3(wall.z,0.,-wall.w);t=dot(j-vW,jn)/dot(r,jn);h=vW+r*t-j;vec2 q=vec2(dot(h,jr)/${WALL.w.toFixed(1)}+.5,(h.y-${WALL.y.toFixed(1)})/${WALL.h.toFixed(1)});
        if(t>0.&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)m+=ink(board,q,2.6)*1.7*(1.+flash);
        for(int i=0;i<4;i++){float k=max(dot(r,normalize(lamp[i]-vW)),0.);m+=on[i]*(vec3(1.,.38,.17)*pow(k,1100.)*7.+vec3(1.,.14,.035)*pow(k,60.)*.3);}
        float pool=all*(.22+exp(-dot(p*vec2(.12,.25),p*vec2(.12,.25))));c=mix(vec3(.0068,.0052,.006),vec3(.036,.0056,.0024),inn)*pool*1.5;
        c+=hot*L*all*(.95+W*2.8)+vec3(1.,.42,.22)*L*all*.3+hot*D*(W*.95+near*.6+.014*all)*(.35+.65*inn)+(hot+vec3(.1,.2,.16))*G*1.5+hot*flash*.02*inn;c+=m*min(F*1.4,1.);a=1.-F*.9;c=fog(c,vW);
      }gl_FragColor=vec4(c,a);}`;
    const glass = put(new T.PlaneGeometry(90, 60).rotateX(-PI / 2), mat(PLAIN, FLOOR, { goal: { value: new T.Vector4(0, 0, 0, 0) } }, Object.assign({}, OVER, { side: T.DoubleSide, depthWrite: true })), -4, S);

    const boards = (() => { const P = [], Q = [], q = (a, b, s0, s1) => { for (const [k, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = k ? b : a; P.push(p[0], 0.04 + y * 0.98, p[1]); Q.push(k ? s1 : s0, y); } }; q([-9, 5], [-9, -4.9], 0, 9.9); q([-9, -4.9], [9, -4.9], 9.9, 27.9); q([9, -4.9], [9, 5], 27.9, 37.8); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Q, 2)); return g; })();
    put(boards, mat(PLAIN, `varying vec3 vW;varying vec2 vUv;uniform sampler2D tape;uniform float roll,flash;void main(){float e=smoothstep(0.,.05,vUv.y)*smoothstep(1.,.95,vUv.y);vec3 c=ink(tape,vec2(vUv.x/${TAPE}.+roll,vUv.y),-.6)*(1.9+flash*2.)*e*(.25+.75*all)+vec3(.01,.007,.007)*(1.-e);gl_FragColor=vec4(fog(c,vW),1.);}`, {}, { side: T.DoubleSide }), 0);

    /* The big screen hangs behind the crowd, square to the camera. */
    const jumbo = new T.Group(); up.add(jumbo); put(new T.PlaneGeometry(WALL.w, WALL.h).translate(0, WALL.y + WALL.h / 2, 0), mat(PLAIN, `varying vec3 vW;varying vec2 vUv;uniform sampler2D board;uniform float flash;void main(){
      vec2 q=vUv;float k=max(flash-.35,0.);q.x+=(hash(vec2(floor(q.y*26.),floor(time*24.)))-.5)*k*.09;vec2 g=q*vec2(${WALL.w * 14 | 0}.,${WALL.h * 14 | 0}.),f=fract(g)-.5;float a=max(fwidth(g.x),fwidth(g.y)),d=mix(smoothstep(.52,.26,length(f))*1.75,1.,smoothstep(.3,.75,a));
      vec3 c=ink(board,q,-.4);vec2 e=smoothstep(vec2(0.),vec2(.012,.028),vUv)*smoothstep(vec2(1.),vec2(.988,.972),vUv);c=(c*1.75*(1.+flash*1.4)+hot*.006)*d*(.2+.8*all);c=mix(vec3(.012,.009,.01),c,e.x*e.y);gl_FragColor=vec4(fog(c,vW),1.);}`), -2, jumbo);
    put(tones([[new T.BoxGeometry(WALL.w + 0.5, 0.16, 0.3), '#241c1e', 0.5, at(0, WALL.y - 0.1, -0.2)], [new T.BoxGeometry(0.1, 6, 0.1), '#241c1e', 0.4, at(-WALL.w / 2 + 1, WALL.y + WALL.h + 3, -0.2)], [new T.BoxGeometry(0.1, 6, 0.1), '#241c1e', 0.4, at(WALL.w / 2 - 1, WALL.y + WALL.h + 3, -0.2)]]), null, -3, jumbo);
    const players = [[agents.crew[min(5, agents.crew.length - 1)], -1], [agents.crew[3], 1]].map(([a, s]) => ({ a, s, name: a.el.textContent.trim(), c: a.el.style.getPropertyValue('--c').trim() || '#ffffff', hand: v3(s * 4.6, 1.1, 0.5), to: null, due: 1e9, was: -9 }));
    function screen(text, hit) {
      const { g, w, h } = wall; g.setTransform(w / 1024, 0, 0, h / 432, 0, 0); g.fillStyle = '#0b0302'; g.fillRect(0, 0, 1024, 432); let l = g.createRadialGradient(512, 380, 10, 512, 380, 620); l.addColorStop(0, hit ? '#ff5a26' : '#5c1505'); l.addColorStop(1, 'rgba(11,3,2,0)'); g.fillStyle = l; g.fillRect(0, 0, 1024, 432); g.textBaseline = 'alphabetic';
      if (!hit) players.forEach((p, i) => { g.textAlign = i ? 'right' : 'left'; const x = i ? 992 : 32; g.fillStyle = p.c; g.fillRect(i ? 896 : 32, 346, 96, 10); g.font = `64px ${FACE}`; g.fillText(p.name, x, 416); }); else { g.fillStyle = '#ffb08a'; for (let i = 0; i < 9; i++) { g.save(); g.translate(512, 216); g.rotate(i * 0.698); g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -26); g.lineTo(900, 26); g.fill(); g.restore(); } }
      g.textAlign = 'center'; g.font = `${hit ? 400 : 430}px ${FACE}`; l = g.createLinearGradient(0, 30, 0, 400); if (hit) { l.addColorStop(0, '#ffffff'); l.addColorStop(1, '#ffe0cc'); g.shadowColor = '#7a1400'; g.shadowBlur = 40; } else { l.addColorStop(0, '#ffb894'); l.addColorStop(0.5, '#ff4a1c'); l.addColorStop(1, '#a92506'); } g.fillStyle = l; g.fillText(text, 512, hit ? 366 : 392, 960); g.shadowBlur = 0; wall.t.needsUpdate = true;
    }
    await rest(); screen('0'); await rest();

    /* Solid things: racket, posts, shuttle. */
    const LIT = `varying vec3 vN,vW;varying vec4 vT;uniform float own;void main(){vec3 N=normalize(gl_FrontFacing?vN:-vN),V=normalize(cameraPosition-vW),a=vT.rgb,c=a*(own+.16+.5*max(dot(N,normalize(vec3(.25,.55,1.))),0.))*all;for(int i=0;i<4;i++){vec3 l=normalize(lamp[i]-vW);c+=on[i]*(a*max(dot(N,l),0.)*.42+vec3(1.,.8,.66)*pow(max(dot(N,normalize(l+V)),0.),mix(10.,90.,vT.a))*vT.a*.8);}c+=vec3(1.,.42,.2)*pow(1.-max(dot(N,V),0.),3.)*.4*all;gl_FragColor=vec4(fog(c,vW),1.);}`, LITV = 'attribute vec4 tone;varying vec3 vN,vW;varying vec4 vT;void main(){vT=tone;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
    const solid = mat(LITV, LIT, { own: { value: 0 } }, { side: T.DoubleSide }), glow = mat(LITV, LIT, { own: { value: 0.75 } }, { side: T.DoubleSide }); jumbo.children[1].material = solid;
    // Everything that stands on the glass has a twin under it, seen through the shine.
    const under = new T.Group(), twins = []; under.scale.y = -1; up.add(under); const twin = o => { const t = o.clone(); under.add(t); twins.push([o, t]); t.traverse(m => { m.renderOrder = -6; m.frustumCulled = false; }); return o; };

    const NET = mat(`uniform float time,gust;varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);float k=1.-abs(uv.x*2.-1.);w.x+=(sin(w.z*1.4+time*1.2)*.014+gust*sin(time*17.-uv.x*5.)*.05)*min(k*3.,1.);w.y-=.028*(1.-pow(uv.x*2.-1.,2.));vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      `varying vec2 vUv;varying vec3 vW;float cov(float x){float a=max(fwidth(x),1e-4),d=abs(fract(x)-.5);return mix(clamp((d-.41)/a+.5,0.,1.),.18,smoothstep(.45,1.1,a));}void main(){vec2 m=vUv*vec2(6.1,.79),g=m/.058;float n=max(cov(g.x),cov(g.y)),t=max(step(.715,m.y),max(step(m.y,.02),max(step(m.x,.04),step(6.06,m.x))));vec3 c=mix(vec3(.42,.2,.13)*.55,vec3(1.,.93,.88)*1.05,t)*all;float a=max(n*.8,t)*all;gl_FragColor=vec4(fog(c,vW)*a,a);}`, { gust: { value: 0 } }, Object.assign({}, OVER, { side: T.DoubleSide }));
    twin(put(new T.PlaneGeometry(6.1, 0.79, 44, 6).translate(0, 1.155, 0).rotateY(PI / 2), NET, 3)); twin(put(tones([1, -1].flatMap(z => [[new T.CylinderGeometry(0.034, 0.034, 1.57, 14), '#e9e2dc', 0.8, at(0, 0.785, z * 3.09)], [new T.CylinderGeometry(0.2, 0.24, 0.1, 24), '#ff4a1c', 0.6, at(0, 0.05, z * 3.09)]])), solid, 1)); await rest();

    /* A racket: oval head, strings, shaft, wrapped grip. The hand is at 0, the middle of the strings at LONG. */
    const LONG = 1.12, oval = (rx, ry) => { const l = []; for (let i = 0; i < 40; i++) l.push(v3(sin(i / 40 * PI * 2) * rx, cos(i / 40 * PI * 2) * ry)); return new T.CatmullRomCurve3(l, true); };
    const strings = mat(PLAIN, 'varying vec2 vUv;varying vec3 vW;uniform float ping;float cov(float x){float a=max(fwidth(x),1e-4),d=abs(fract(x)-.5);return mix(clamp((d-.42)/a+.5,0.,1.),.16,smoothstep(.45,1.1,a));}void main(){vec2 q=(vUv-.5)*2.;float r=length(q),n=max(cov(vUv.x*15.),cov(vUv.y*18.));float a=n*smoothstep(1.,.97,r);vec3 c=vec3(1.,.9,.82)*(.55+ping*3.)*all*a+vec3(1.,.5,.25)*ping*smoothstep(1.,.2,r)*.8;gl_FragColor=vec4(c,a*.8);}', { ping: { value: 0 } }, Object.assign({}, OVER, { side: T.DoubleSide }));
    for (const p of players) {
      const g = new T.Group(); p.g = g; up.add(g); const wraps = []; for (let i = 0; i < 9; i++) wraps.push([new T.TorusGeometry(0.041, 0.008, 6, 18), '#ffffff', 0.2, at(0, -0.12 + i * 0.042, 0, PI / 2 + 0.22)]);
      put(tones([[new T.TubeGeometry(oval(0.255, 0.31), 72, 0.017, 8, true), p.c, 1, at(0, LONG, 0)], [new T.TubeGeometry(oval(0.262, 0.317), 72, 0.009, 6, true), '#141014', 0.8, at(0, LONG, 0.016)], [new T.CylinderGeometry(0.014, 0.017, 0.6, 12), '#cfc6c0', 1, at(0, 0.52, 0)], [new T.CylinderGeometry(0.03, 0.02, 0.09, 12), p.c, 0.9, at(0, 0.8, 0)], [new T.CylinderGeometry(0.037, 0.043, 0.4, 16), '#f2ece6', 0.2, at(0, 0.05, 0)], [new T.CylinderGeometry(0.05, 0.05, 0.035, 16), p.c, 0.6, at(0, -0.165, 0)], ...wraps]), glow, 4, g);
      p.net = put(new T.PlaneGeometry(0.5, 0.61).translate(0, LONG, 0), strings.clone(), 5, g); Object.assign(p.net.material.uniforms, U); twin(g); twins[twins.length - 1][1].children[1].visible = false; await rest();
    }

    /* The shuttle: cork, band and sixteen feathers. One unit long, cork first along +y. */
    const shuttle = new T.Group(); up.add(shuttle);
    { const parts = [[new T.LatheGeometry([[0, 0.5], [0.07, 0.49], [0.125, 0.455], [0.155, 0.4], [0.16, 0.33], [0.158, 0.25]].map(p => new T.Vector2(...p)), 24), '#fff6ee', 0.5], [new T.CylinderGeometry(0.166, 0.166, 0.05, 24), '#ff4a1c', 0.6, at(0, 0.24, 0)], [new T.TorusGeometry(0.262, 0.007, 5, 32), '#ff7a4a', 0.2, at(0, 0.02, 0, PI / 2)], [new T.TorusGeometry(0.312, 0.007, 5, 32), '#ff7a4a', 0.2, at(0, -0.13, 0, PI / 2)]];
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, P = [], q = (s, y) => { const r = 0.15 + (0.24 - y) * 0.42, t = a + s / r; return [sin(t) * r, y, cos(t) * r]; }, tri = (...l) => l.forEach(p => P.push(...q(...p))); tri([-0.008, 0.24], [0.008, 0.24], [0.007, -0.1]); tri([-0.008, 0.24], [0.007, -0.1], [-0.007, -0.1]); const V = [[0, 0], [0.055, -0.08], [0.082, -0.2], [0.088, -0.38], [0.066, -0.47], [0.02, -0.5], [-0.05, -0.48], [-0.075, -0.38], [-0.07, -0.2], [-0.045, -0.08]]; for (let k = 1; k < V.length - 1; k++) tri(V[0], V[k], V[k + 1]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); parts.push([g, '#fff4ea', 0.15]); }
      put(tones(parts), glow, 6, shuttle); shuttle.scale.setScalar(0.42); twin(shuttle); }
    await rest();

    /* The crowd: rows of people, cut out by the light behind them. They stand up for a smash. */
    { const g = new T.InstancedBufferGeometry(), P = [], W = []; g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new T.Float32BufferAttribute([-0.62, 0, 0, 0.62, 0, 0, 0.62, 1.55, 0, -0.62, 1.55, 0], 3)); const step = small ? 0.62 : 0.5;
      for (let r = 3; r >= 0; r--) { const d = r * 1.05, y = 0.34 + r * 0.5; for (let x = -13; x < 13; x += step) { P.push(x + rnd(-0.12, 0.12), y + rnd(-0.07, 0.07), -6.3 - d); W.push(Math.random(), Math.random(), Math.random(), r); } for (const s of [-1, 1]) for (let z = -5.8; z < 5; z += step) { P.push(s * (10.4 + d), y + rnd(-0.07, 0.07), z + rnd(-0.12, 0.12)); W.push(Math.random(), Math.random(), Math.random(), r); } }
      g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute('who', new T.InstancedBufferAttribute(new Float32Array(W), 4)); g.instanceCount = P.length / 3;
      put(g, mat(`attribute vec3 spot;attribute vec4 who;uniform float time,cheer;varying vec2 vP;varying vec4 vR;varying vec3 vW;varying float vA;void main(){vR=who;float c=clamp(cheer*1.5-who.x*.5,0.,1.);vA=c;vP=position.xy*vec2(1.,1.);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 w=spot+r*position.x+vec3(0.,position.y+abs(sin(time*(1.4+who.y)+who.x*6.))*.03+c*abs(sin(time*8.+who.x*9.))*.2,0.);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
        `varying vec2 vP;varying vec4 vR;varying vec3 vW;varying float vA;float cap(vec2 p,vec2 a,vec2 b,float r){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.))-r;}void main(){vec2 p=vP;p.x+=sin(time*.7+vR.y*20.)*.02*p.y;vec2 hp=vec2(.03*(vR.z-.5),.9);float hd=length((p-hp)*vec2(1.14,.9))-.142-.02*vR.z,sh=min(cap(p,vec2(-.11,.5),vec2(.11,.5),.135),max(abs(p.x)-.235,p.y-.5)),nk=cap(p,vec2(0.,.55),hp,.06);vec2 h1=mix(vec2(-.25,.1),vec2(-.3-.08*vR.y,1.16+.15*vR.z),vA),h2=mix(vec2(.25,.1),vec2(.3+.08*vR.z,1.16+.15*vR.y),vA);float ar=min(cap(p,vec2(-.19,.52),h1,.05),cap(p,vec2(.19,.52),h2,.05)),e=min(hd,min(sh,ar)),d=min(e,nk),w=fwidth(d);float a=smoothstep(w,-w,d);
        bool face=hd<min(sh,ar);float top=face?(p.y-hp.y+.03)/.13:(p.y-.5)/.15,rim=smoothstep(face?-.07:-.05,-.005,e)*clamp(top,0.,1.)*(face?1.25:.75)*step(e,nk+.02);vec3 cl=vR.y<.22?vec3(.026,.004,.002):vR.y<.6?vec3(.011,.007,.007):vec3(.006,.005,.006);vec3 c=cl*all*(.28+.5*clamp(top,0.,1.))+vec3(1.,.2,.06)*rim*(.34+.5*vA)*all;c=fog(c,vW);
        float ph=step(.88,vR.x),q=length(p-vec2(.2,.66+.4*vA));vec3 g=vec3(1.,.6,.36)*ph*(smoothstep(.05,.02,q)*2.2+.10*exp(-q*q*40.))*all;float s=step(.985-.12*vA,hash(vec2(floor(time*5.+vR.z*9.),vR.x*91.))),f=length((p-vec2(0.,1.05))*vec2(1.,1.6));g+=vec3(1.,.93,.86)*s*all*(exp(-f*f*60.)*5.+exp(-abs(p.y-1.05)*60.)*exp(-abs(p.x)*7.)*2.);gl_FragColor=vec4(c*a+g*(1.-smoothstep(.45,.62,abs(p.x))),a);}`, {}, OVER), -1); }

    /* Four banks of lamps, their beams, and the dust in them. */
    const banks = []; LAMPS.forEach((l, i) => { const o = put(new T.PlaneGeometry(3.1, 1.25), mat(PLAIN, `varying vec2 vUv;varying vec3 vW;uniform float n;void main(){vec2 g=vUv*vec2(5.,2.),c=(fract(g)-.5)*vec2(1.,1.);float d=length(c),k=on[int(n)];vec2 e=abs(vUv-.5)*vec2(3.1,1.25)-vec2(1.47,.545);float b=length(max(e,0.))-.08;if(b>0.)discard;vec3 k2=vec3(.013,.01,.011)+vec3(1.,.72,.5)*k*(smoothstep(.43,.35,d)*1.1+4.2*exp(-d*d*17.));k2+=vec3(.05,.03,.025)*smoothstep(.05,.0,abs(d-.44));gl_FragColor=vec4(k2,1.);}`, { n: { value: i } }), 1); o.position.copy(l); o.rotation.x = 0.3; banks.push([o, l]); const h = put(new T.PlaneGeometry(11, 7.5), mat(PLAIN, 'varying vec2 vUv;uniform float n;void main(){vec2 q=(vUv-.5)*2.;float r=length(q);gl_FragColor=vec4(vec3(1.,.24,.08)*on[int(n)]*(.26*pow(max(1.-r,0.),3.)+.34*exp(-abs(q.y)*34.)*pow(max(1.-abs(q.x),0.),2.)),1.);}', { n: { value: i } }, ADD), 7); h.position.copy(l).add(v3(0, 0, 0.3)); banks.push([h, l]); });
    { const P = [], A = [], B = []; LAMPS.forEach((l, i) => { for (const [e, s] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) { P.push(l.x, l.y, l.z); A.push(l.x * 0.5, -0.2, 0.7); B.push(e, s, i); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('to', new T.Float32BufferAttribute(A, 3)); g.setAttribute('k', new T.Float32BufferAttribute(B, 3));
      put(g, mat('attribute vec3 to,k;varying vec3 vK;varying float vI;varying vec3 vW;uniform float time;void main(){vec3 b=to+vec3(sin(time*.35+k.z*1.9)*.9,0.,cos(time*.28+k.z)*.4),ax=b-position,p=mix(position,b,k.x);float w=mix(1.1,2.9,k.x);p+=normalize(cross(ax,cameraPosition-p))*k.y*w;vK=vec3(k.y*w,w,k.x);vI=k.z;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', 'varying vec3 vK,vW;varying float vI;uniform float flash;void main(){float x=vK.x/vK.y,e=max(1.-x*x,0.),y=clamp(vK.z,0.,1.);float n=.55+.9*noise(vW.xy*vec2(.7,.5)+vec2(time*.07,-time*.05));gl_FragColor=vec4(mix(vec3(1.,.13,.03),vec3(1.,.4,.2),pow(1.-y,5.))*on[int(vI+.5)]*e*e*pow(1.-y,1.5)*smoothstep(0.,.05,y)*n*(.12+flash*.12),1.);}', {}, ADD), 2); }
    const dust = (n, box, to, order) => { const P = [], K = []; for (let i = 0; i < n; i++) { P.push(rnd(-box[0], box[0]), rnd(box[1], box[2]), rnd(box[3], box[4])); K.push(Math.random(), rnd(0.5, 1.6)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('k', new T.Float32BufferAttribute(K, 2)); const m = mat('attribute vec2 k;uniform float time,px;varying float vA;void main(){vec3 p=position+vec3(sin(time*.21+k.x*40.),sin(time*.17+k.x*70.),cos(time*.19+k.x*20.))*.45;vec4 v=viewMatrix*vec4(p,1.);vA=k.x;gl_Position=projectionMatrix*v;gl_PointSize=px*k.y/max(-v.z,.4);}', 'varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.55,.32)*all*pow(max(1.-d,0.),2.)*(.12+.5*vA*vA)*(.6+.4*sin(time*2.+vA*50.)),1.);}', { px: { value: 30 } }, ADD), o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = order; to.add(o); return o; };
    const motes = [dust(small ? 90 : 220, [9, 0.2, 7, -5, 8], up, 8), dust(small ? 60 : 130, [5, -5, -0.3, -3, 7], down, 12)]; await rest();

    /* What the shuttle leaves behind: a ribbon of light, sparks, and the marker that shows you can hit it. */
    const LEN = 30, tg = new T.BufferGeometry(), tp = new Float32Array(LEN * 6), tk = new Float32Array(LEN * 4), trail = []; { const l = []; for (let i = 0; i < LEN - 1; i++) l.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(l); for (let i = 0; i < LEN; i++) { tk.set([i / (LEN - 1), -1, i / (LEN - 1), 1], i * 4); } tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('uv', new T.BufferAttribute(tk, 2)); }
    const tail = put(tg, mat(PLAIN, 'varying vec2 vUv;uniform float heat;void main(){float e=max(1.-abs(vUv.y),0.),k=clamp(vUv.x,0.,1.);gl_FragColor=vec4((hot*1.2+vec3(1.,.55,.32)*k*k*(.5+heat*2.))*pow(e,1.6)*k*k*(.75+heat*1.6)*all,1.);}', { heat: { value: 0 } }, Object.assign({ side: T.DoubleSide }, ADD)), 6);
    const MANY = small ? 90 : 170, sp = { a: new Float32Array(MANY * 4), v: new Float32Array(MANY * 4), i: 0 }, spg = new T.InstancedBufferGeometry(); spg.setIndex([0, 1, 2, 0, 2, 3]); spg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sp.a.fill(-99); for (const n of ['a', 'v']) spg.setAttribute(n === 'a' ? 'from' : 'vel', new T.InstancedBufferAttribute(sp[n], 4)); spg.instanceCount = MANY; const clockU = { value: 0 };
    put(spg, mat('attribute vec4 from,vel;uniform float now,aspect;varying vec2 vP;varying float vA;vec3 at(float t){float d=(1.-exp(-t*2.2))/2.2;vec3 p=from.xyz+vel.xyz*d-vec3(0.,4.6*t*t,0.);p.y=abs(p.y)*(p.y<0.?.35:1.);return p;}void main(){float t=now-from.w,k=clamp(1.-t/vel.w,0.,1.);vP=position.xy;vA=t<0.?0.:k;vec4 a=projectionMatrix*viewMatrix*vec4(at(max(t,0.)),1.),b=projectionMatrix*viewMatrix*vec4(at(max(t-.028,0.)),1.);vec2 d=(a.xy/a.w-b.xy/b.w)*vec2(aspect,1.);float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);vec2 n=vec2(-d.y,d.x)*.0032*(.5+k);vec4 c=position.x>0.?a:b;c.xy+=(n*position.y+d*position.x*.002)/vec2(aspect,1.)*c.w;gl_Position=vA>0.?c:vec4(2.,2.,2.,1.);}', 'varying vec2 vP;varying float vA;void main(){gl_FragColor=vec4((hot+vec3(1.,.62,.36)*vA)*(1.-vP.y*vP.y)*vA*2.6*(.4+.6*vP.x),1.);}', { now: clockU }, ADD), 9);
    const burst = (p, n, speed, lift, life) => { for (let i = 0; i < n; i++) { const a = rnd(0, PI * 2), s = speed * (0.25 + Math.random()), k = sp.i++ % MANY; sp.a.set([p.x, p.y, p.z, clock], k * 4); sp.v.set([cos(a) * s, rnd(-0.2, 1) * lift, sin(a) * s, rnd(0.4, 1) * life], k * 4); } spg.attributes.from.needsUpdate = spg.attributes.vel.needsUpdate = true; };
    const lock = put(new T.PlaneGeometry(2, 2), mat('uniform float wide;varying vec2 vP;void main(){vP=position.xy;vec4 v=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy*wide;gl_Position=projectionMatrix*v;}', 'uniform float k,wide;varying vec2 vP;void main(){float r=length(vP),a=atan(vP.y,vP.x)+time*1.4,w=fwidth(r),b=smoothstep(.62,.72,abs(sin(a*2.)));float ring=smoothstep(.035+w,.035,abs(r-.82+.0))*b,t=smoothstep(.02+w,.02,min(abs(vP.x),abs(vP.y)))*step(.86,r)*step(r,1.);gl_FragColor=vec4(vec3(1.,.86,.78)*(ring+t)*k*1.3,1.);}', { k: { value: 0 }, wide: { value: 0.6 } }, Object.assign({ depthTest: false }, ADD)), 10);

    /* ---------- The match ---------- */
    let W = 1, H = 1, clock = 0, f = null, rally = 0, mine = 0, pause = 0, slow = 0, shake = 0, near = 0, seen = -1, posted = false, slowT = 1, pointer = null, az = -0.3; const tmp = v3(), tmp2 = v3(), way = v3(0, 1, 0), base = v3(), look = v3(), Y = v3(0, 1, 0), Qs = new T.Quaternion();
    const hit = (x, z, k) => { const l = U.hits.value; l.unshift(l.pop()); l[0].set(x, z, 0, k); };
    const spot = s => v3(s * rnd(3.4, 5.5), rnd(1.75, 2.55), rnd(-1.5, 1.7));
    function fly(from, side, time, high, smash) { const to = smash ? v3(side * rnd(2.8, 5.6), 0.12, rnd(-1.6, 1.9)) : spot(side); f = { from: from.clone(), to, side, T: time, h: high, t: 0, smash }; players.forEach(p => { p.due = !smash && p.s === side ? clock + time : p.due > clock ? 1e9 : p.due; p.to = !smash && p.s === side ? to : null; }); }
    const serve = () => { rally = 0; screen('0'); fly(v3(-3.6, 1.2, 0.8), 1, 1.35, 2.9); };
    /* Angle of a racket, by the time since it met the shuttle: wind up, hit, follow through, ready again. */
    const swing = t => t < -0.34 ? 0.35 : t < -0.12 ? mix(0.35, 1.75, smooth(-0.34, -0.12, t)) : t < 0 ? mix(1.75, -0.12, Math.pow((t + 0.12) / 0.12, 1.6)) : t < 0.17 ? mix(-0.12, -1.55, 1 - Math.pow(1 - t / 0.17, 2)) : mix(-1.55, 0.35, smooth(0.17, 0.7, t));
    function match(dt, d0) {
      if (pause > 0) { pause -= dt; if (pause <= 0) serve(); } else if (!f) serve();
      if (f && pause <= 0) {
        f.t += dt; const q = min(1, f.t / f.T), e = f.smash ? q : 1 - Math.pow(1 - q, 1.45), b = U.ball.value; tmp.copy(b); b.set(mix(f.from.x, f.to.x, e), mix(f.from.y, f.to.y, q) + f.h * 4 * q * (1 - q), mix(f.from.z, f.to.z, e)); tmp2.subVectors(b, tmp); if (tmp2.length() > 1e-4 && tmp2.length() < 3) way.lerp(tmp2.normalize(), 1 - exp(-d0 * (f.smash ? 60 : 16))).normalize();
        if (q >= 1) {
          if (f.smash) { mine++; score.textContent = mine; hit(b.x, b.z, 3.4); burst(b, small ? 60 : 110, 5.2, 7.5, 1); shake = 1; pause = 1.5; U.cheer.value = 1; NET.uniforms.gust.value = 0.7; }
          else { rally++; screen(String(rally)); hit(b.x, b.z, 0.8); burst(b, 9, 1.6, 2, 0.4); const p = players[f.side > 0 ? 1 : 0]; p.was = clock; const deep = Math.random(); fly(b, -f.side, 1.05 + deep * 0.55, 1.4 + deep * 1.9); }
        }
        if (abs(b.x) < 0.5 && !f.smash) NET.uniforms.gust.value = max(NET.uniforms.gust.value, 0.12);
      }
      const g = glass.material.uniforms.goal.value; if (f && pause <= 0) g.set(f.to.x, f.to.z, 1 - clamp(f.t / f.T, 0, 1), f.smash ? 1.6 : clamp(f.t * 3, 0, 0.8)); else g.w = 0;
    }
    function rackets(dt) {
      for (const p of players) {
        const t = p.due < 1e8 && clock - p.due > -0.5 && clock <= p.due ? clock - p.due : clock - p.was, b = swing(t), th = -p.s * b, side = p.s; // the head must be where the shuttle arrives
        if (p.to && clock <= p.due) tmp.set(p.to.x + sin(-side * -0.12) * LONG, p.to.y - cos(0.12) * LONG, p.to.z + 0.1); else tmp.set(side * 4.5 + sin(clock * 1.1 + side) * 0.25, 1.02 + sin(clock * 2.1 + side) * 0.06, 0.6 + cos(clock * 0.8 + side) * 0.3);
        p.hand.lerp(tmp, dt ? 1 - exp(-dt * (p.to ? 5.5 : 3)) : 0); p.g.position.copy(p.hand); p.g.rotation.set(0, side * -0.62, th, 'ZYX'); p.net.material.uniforms.ping.value = clamp(1 - (clock - p.was) / 0.22, 0, 1);
      }
      const n = [LEN, trail.length]; if (dt && f && pause <= 0) { trail.push(U.ball.value.clone()); if (trail.length > LEN) trail.shift(); } else if (dt && trail.length) trail.shift();
      for (let i = 0; i < LEN; i++) { const k = i - (LEN - trail.length), a = trail[max(0, k)] || U.ball.value, b2 = trail[min(trail.length - 1, max(0, k) + 1)] || a, c = trail[max(0, k - 1)] || a; tmp.subVectors(b2, c).cross(tmp2.subVectors(cam.position, a)).normalize().multiplyScalar(k < 0 ? 0 : 0.02 + 0.085 * i / LEN); tp.set([a.x - tmp.x, a.y - tmp.y, a.z - tmp.z, a.x + tmp.x, a.y + tmp.y, a.z + tmp.z], i * 6); } tg.attributes.position.needsUpdate = true; tail.material.uniforms.heat.value = f && f.smash ? 1 : 0;
      shuttle.position.copy(U.ball.value); shuttle.quaternion.setFromUnitVectors(Y, way).multiply(Qs.setFromAxisAngle(Y, clock * 7)); shuttle.visible = !(pause > 0 && pause < 0.9);
      for (const [o, t] of twins) { t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.visible = o.visible; }
    }
    const onPage = (v, out) => { tmp.copy(v).project(cam); const r = canvas.getBoundingClientRect(); return [r.left + (tmp.x * 0.5 + 0.5) * r.width, r.top + (0.5 - tmp.y * 0.5) * r.height, tmp.z]; };
    const holds = p => () => { const [x, y] = onPage(p.hand); return [clamp(x, 10, innerWidth - 90), y + 4]; };
    function players_(on) { if (on === posted) return; posted = on; players.forEach(p => agents.post(p.a, on ? holds(p) : null)); }

    /* ---------- Camera: the match, then down through the floor ---------- */
    const pose = [{ p: v3(), t: v3() }, { p: v3(), t: v3() }];
    function size(w, h) {
      W = w; H = h; const a = w / h, k = smooth(0.55, 1.45, a); cam.aspect = a; cam.updateProjectionMatrix(); az = mix(-0.98, -0.27, k); const el = mix(0.33, 0.15, k), P = pose[0], pts = [[-6.1, 0, 2.6], [6.1, 0, 2.6], [-6.7, 0, -3], [6.7, 0, -3], [5.2, 2.6, 1.7], [-5.2, 2.6, 1.7]]; P.t.set(mix(0.5, 0.25, k), mix(1.5, 1.95, k), 0); let lo = 5, hi = 46;
      for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; cam.position.set(P.t.x + sin(az) * cos(el) * d, P.t.y + sin(el) * d, cos(az) * cos(el) * d); cam.lookAt(P.t); cam.updateMatrixWorld(); if (pts.every(p => { tmp.set(...p).project(cam); return abs(tmp.x) < mix(1.06, 1, k); })) hi = d; else lo = d; } P.p.copy(cam.position);
      LAMPS.forEach(l => { l.y = mix(8.2, 7.1, k) - abs(l.x) * 0.05; }); banks.forEach(([o, l]) => { o.position.y = l.y; }); const f0 = cam.position.clone().setY(0).normalize(); jum.value.set(-f0.x * 13.2, -f0.z * 13.2, cos(az * 0.9), sin(az * 0.9)); jumbo.position.set(jum.value.x, 0, jum.value.y); jumbo.rotation.y = az * 0.9;
      vault.size(w, h, a, pose[1]); motes.forEach(m => { m.material.uniforms.px.value = h / 32; });
    }
    let drop = 0; function shoot(dt) {
      const r = show.getBoundingClientRect(), p = -r.top / H, A = pose[0], B = pose[1]; drop = smooth(0.3, 1.02, p); const c = drop, ease = c * c * (3 - 2 * c), b = U.ball.value;
      base.lerpVectors(A.p, B.p, c); base.y = mix(A.p.y, B.p.y, ease); look.lerpVectors(A.t, B.t, c); const calm = 1 - c; near += ((slow > 0 ? 1 : 0) - near) * (dt ? 1 - exp(-dt * 9) : 0);
      look.x += (clamp(b.x, -5, 5) * 0.07 + (b.x - look.x) * near * 0.35) * calm; look.y += (clamp(b.y - 2, -1, 3) * 0.05 + (b.y - look.y) * near * 0.3) * calm; base.lerp(tmp.copy(b).setY(b.y + 0.4), near * 0.24 * calm);
      const s = shake * shake * 0.16; cam.position.set(base.x + st.px * mix(1.5, 0.5, c) + rnd(-s, s), base.y - st.py * mix(0.5, 0.25, c) + rnd(-s, s), base.z); cam.lookAt(look.x + st.px * 0.2, look.y, look.z); cam.updateMatrixWorld();
      const above = cam.position.y > 0.02; up.visible = above; down.visible = c > 0.04; U.lift.value = smooth(0.4, -0.4, cam.position.y); return c;
    }

    const vault = window.ARENA_VAULT(Object.assign({}, kit, { mat, put, sheet, tones, at, v3, U, PLAIN, ADD, down, cam, rows, solid, FACE, back, onPage })); await vault.ready(rest);

    function step(dt, time) {
      const on = agents.on, r = canvas.getBoundingClientRect(); if (seen < 0 && r.top < innerHeight * 0.55) seen = 0; if (seen >= 0) seen += dt; if (!on) seen = max(seen, 9);
      if (slow > 0) slow -= dt; slowT += ((slow > 0 ? 0.07 : 1) - slowT) * (dt ? 1 - exp(-dt * (slow > 0 ? 40 : 14)) : 0); const d = dt * slowT; clock += d; clockU.value = clock; U.time.value = time;
      let sum = 0; for (let i = 0; i < 4; i++) { const t = seen - 0.25 - [0, 2, 1, 3][i] * 0.26, v = t < 0 ? 0 : t < 0.42 ? (sin(t * 70) > -0.2 ? 1 : 0.15) * smooth(0, 0.05, t) * 1.25 : 1; U.on.value[i] = v; sum += min(v, 1) / 4; } U.all.value += (max(0.04, sum) - U.all.value) * (dt ? 1 - exp(-dt * 9) : 1); const a = U.all.value; U.air.value.setRGB(0.0185 * a, 0.0027 * a, 0.0013 * a);
      U.flash.value = max(0, U.flash.value - dt * 1.1); U.cheer.value = max(0, U.cheer.value - dt * 0.45); NET.uniforms.gust.value *= exp(-dt * 2.2); shake = max(0, shake - dt * 2.4); U.roll.value = time * 0.012; U.hits.value.forEach(h => { h.z += d; });
      if (dt && drop < 0.98) match(d, dt); else if (!f) { f = { from: v3(-3, 2, 0), to: v3(4, 2, 0), t: 0.4, T: 1, h: 2.2, side: 1 }; U.ball.value.set(-0.9, 3.7, 0.3); way.set(0.8, 0.5, 0).normalize(); }
      const c = shoot(dt); if (up.visible) rackets(dt ? d : 0); const [x, y] = onPage(U.ball.value), can = on && pointer && f && !f.smash && pause <= 0 && c < 0.3 && hypot(x - pointer.x, y - pointer.y) < 120; lock.material.uniforms.k.value += ((can ? 1 : 0) - lock.material.uniforms.k.value) * (dt ? 1 - exp(-dt * 14) : 1); lock.position.copy(U.ball.value); lock.material.uniforms.wide.value = 0.5 + 0.5 * (1 - lock.material.uniforms.k.value); canvas.style.cursor = c < 0.5 ? can ? 'pointer' : '' : vault.cursor();
      vault.step(dt, time, c); players_(on && c < 0.35 && r.top < innerHeight * 0.6); canvas.parentNode.classList.toggle('low', c > 0.5);
    }
    function draw() { const F = final.uniforms, k = U.flash.value; if (k > 0.01 && up.visible) { tmp.copy(U.ball.value).project(cam); F.ray.value = 1e-4; F.pop.value = k * k * 0.3; F.flare.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5, k * k * 1.3); } else F.pop.value = 0; aim(full); R.render(S, cam); }

    function smash(e) {
      if (!agents.on || !f || f.smash || pause > 0 || drop > 0.3) return; const [x, y] = onPage(U.ball.value); if (hypot(x - e.clientX, y - e.clientY) > (e.pointerType === 'touch' ? 150 : 120)) return;
      const b = U.ball.value.clone(); trail.length = 0; slow = 0.42; U.flash.value = 1; shake = 0.25; hit(b.x, b.z, 1.2); burst(b, 26, 2.6, 2.6, 0.5); screen('SMASH', true); fly(b, b.x < 0 ? 1 : -1, 0.2, 0, true); if (navigator.vibrate) navigator.vibrate(20);
    }
    canvas.addEventListener('pointerdown', e => { if (kit.page.mode === 'court' && !e.button) { smash(e); vault.press(e); } }); addEventListener('pointermove', e => { pointer = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; vault.move(e); }, { passive: true }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => vault.free());
    return { S, up, down, ball: () => onPage(U.ball.value), scenes: [S], cam, size, step, draw, enter() { canvas.style.cursor = ''; }, leave() { players_(false); final.uniforms.pop.value = 0; } };
  }
  (window.ROOMS = window.ROOMS || []).push({ name: 'court', host: '.arena', make });
})();
