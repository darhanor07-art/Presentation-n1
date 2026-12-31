/* 3D әлем: қарлы кеш, медресе ауласы, логотип, пьедестал. three.js r149 */
const World = (() => {
const T = THREE, PI = Math.PI, TAU = PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const outBack = x => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
const outExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();

let R, scene, cam, quality = 1, W = 1, H = 1, ok = false, last = 0, vt = null, paused = false;
const clock = () => vt === null ? performance.now() / 1000 : vt;
const S = { uT: { value: 0 }, uDim: { value: 1 }, uFlash: { value: C('#000') }, uSweep: { value: -99 }, uGrow: { value: 0 }, uPortal: { value: 1 }, uSpot: { value: 0 }, uNight: { value: 1 }, uFogD: { value: .011 }, uPow: { value: 1 }, uBeat: { value: 0 }, uSpP: { value: V(0, 0, 0) }, uSpA: { value: 0 } };
const ORIGIN = V(0, 100, 0);           // логотип кеңістігі
const updaters = [];                   // әр кадр сайын
let tweens = [];
const tween = (dur, f, ease = io, delay = 0) => new Promise(r => tweens.push({ t0: clock() + delay, dur, f, ease, r }));

/* ───── ортақ GLSL ───── */
const COMMON = `
uniform float uT,uDim,uSweep,uFogD,uPortal,uSpot,uNight,uPow,uSpA; uniform vec3 uFlash,uSpP;
float spl(vec3 w){vec2 d=w.xz-uSpP.xz;return uSpA*exp(-dot(d,d)*.20);}
const vec3 L=vec3(-.46,.62,.63);
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
vec3 skyCol(vec3 d){float h=d.y;float g=.5+.5*d.x;
 vec3 a=vec3(.030,.100,.205),b=vec3(.055,.275,.375),c=mix(vec3(.70,.40,.42),vec3(.86,.55,.42),g),e=vec3(.95,.70,.52);
 vec3 s=mix(c,b,smoothstep(.0,.24,h));s=mix(s,a,smoothstep(.18,.8,h));s=mix(e,s,smoothstep(-.05,.07,h));return mix(s,s*vec3(.62,.60,.78)+vec3(.0,.015,.035),uNight*smoothstep(.5,.0,h));}
vec3 env(vec3 r){vec3 c=skyCol(r)*1.1;c=mix(vec3(.30,.42,.50),c,smoothstep(-.18,.02,r.y));
 c+=vec3(1.,.95,.84)*2.0*smoothstep(.90,.975,dot(r,normalize(vec3(.42,.62,.66))));
 c+=vec3(.55,.95,1.)*.8*smoothstep(.80,.96,dot(r,normalize(vec3(-.78,.32,.54))));
 c+=vec3(1.,.66,.36)*.8*smoothstep(.86,.98,dot(r,normalize(vec3(.12,-.38,.92))));return c;}
vec3 fogIt(vec3 c,vec3 w){vec3 d=w-cameraPosition;float l=length(d);float f=1.-exp(-pow(l*uFogD,1.6));
 vec3 q=normalize(d);q.y=max(q.y,.015);return mix(c,skyCol(q),clamp(f,0.,1.));}`;

const VS = `varying vec3 vN,vW,vC;varying vec2 vUv;
#ifdef GROW
uniform float uGrow;
#endif
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vC=vec3(1.);
#ifdef GROW
p.xyz*=uGrow;
#endif
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
vC=instanceColor;
#endif
vec4 w=modelMatrix*p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = `${COMMON}
uniform vec3 uC,uE;uniform float uMetal,uGloss,uSnow,uSn0,uAl,uEk;varying vec3 vN,vW,vC;varying vec2 vUv;
#ifdef MAP
uniform sampler2D uMap;uniform vec2 uRep;
#endif
#ifdef EMAP
uniform sampler2D uEm;
#endif
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);if(!gl_FrontFacing)n=-n;
 vec3 base=uC*vC;
#ifdef MAP
 base*=texture2D(uMap,vUv*uRep).rgb;
#endif
 float ndl=max(dot(n,L),0.),nv=max(dot(n,v),0.),fr=pow(1.-nv,3.);
 vec3 amb=mix(vec3(.30,.40,.50),vec3(.42,.58,.72),.5+.5*n.y);
 vec3 dif=base*(amb+vec3(.95,.90,.80)*ndl*.85);
 vec3 sp=env(reflect(-v,n));
 vec3 c=mix(dif+sp*(.04+.55*fr)*uGloss,base*sp*1.18+sp*fr*.45+base*.10,uMetal);
 float nn=n2(vW.xz*3.1+vW.y*2.3)*.6+n2(vW.xz*9.)*.4;
 float s=smoothstep(uSn0,uSn0+.16,n.y+(nn-.5)*.42)*uSnow;
 c=mix(c,vec3(.60,.76,.86)+vec3(.36,.24,.14)*ndl,s);
 vec3 em=uE*uEk;
#ifdef EMAP
 em+=texture2D(uEm,vUv).rgb*uEk;
#endif
 float sw=exp(-pow((vW.x+(vW.y-100.)*.55-uSweep)*1.5,2.));c+=vec3(1.,.93,.75)*sw*1.25*(1.-s);
 c+=base*uFlash*.7;c*=uDim+spl(vW)*1.15;c+=em*mix(uDim,1.,.45)*uPow;
 gl_FragColor=vec4(fogIt(c,vW),uAl);}`;
function mat(o = {}) {
  const d = {}; if (o.map) d.MAP = 1; if (o.emap) d.EMAP = 1; if (o.grow) d.GROW = 1;
  return new T.ShaderMaterial({ defines: d, vertexShader: VS, fragmentShader: FS, side: o.side ?? T.FrontSide, transparent: !!o.tr, depthWrite: !o.tr,
    uniforms: { ...S, uC: { value: C(o.c || '#fff') }, uE: { value: C(o.e || '#000') }, uEk: { value: o.ek ?? 1 }, uMetal: { value: o.metal || 0 }, uGloss: { value: o.gloss ?? .5 }, uSnow: { value: o.snow || 0 }, uSn0: { value: o.sn0 ?? .55 }, uAl: { value: o.al ?? 1 }, uMap: { value: o.map || null }, uRep: { value: new T.Vector2(...(o.rep || [1, 1])) }, uEm: { value: o.emap || null } } });
}

/* ───── геометрия көмекшілері ───── */
function merge(list) {
  const P = [], N = [], UV = [];
  for (let g of list) { g = g.index ? g.toNonIndexed() : g; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); UV.push(...(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2))); }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); return b;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s)); return g; };
const box = (w, h, d, x, y, z) => at(new T.BoxGeometry(w, h, d), x, y, z);
const cyl = (a, b, h, n, x, y, z) => at(new T.CylinderGeometry(a, b, h, n), x, y, z);
/* қырлы күмбез: r(t) профилі × қырлар */
function dome(r, h, ribs = 32, bulge = .1, amp = .045, rows = 34) {
  const cols = ribs * 6, P = [], I = [], UV = [];
  for (let i = 0; i <= rows; i++) { const t = i / rows, y = h * Math.pow(t, 1.02);
    const pr = r * Math.pow(Math.max(0, 1 - Math.pow(t, 2.15)), .62) * (1 + bulge * Math.sin(Math.min(1, t * 2.6) * PI));
    for (let j = 0; j <= cols; j++) { const a = j / cols * TAU, k = pr * (1 + amp * (Math.abs(Math.sin(a * ribs / 2)) - .4)); P.push(Math.cos(a) * k, y, Math.sin(a) * k); UV.push(j / cols, t); } }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function arch(w, h, ah, K = T.Shape, y0 = 0) { const s = new K(); s.moveTo(-w / 2, y0); s.lineTo(-w / 2, h - ah); s.bezierCurveTo(-w / 2, h - ah * .34, -w * .24, h - ah * .16, 0, h); s.bezierCurveTo(w * .24, h - ah * .16, w / 2, h - ah * .34, w / 2, h - ah); s.lineTo(w / 2, y0); s.closePath(); return s; }
function crescentShape(r) { const s = new T.Shape(); s.absarc(0, 0, r, PI * .18, PI * 1.82, false); const k = .82 * r, x = .40 * r; const a = Math.atan2(Math.sin(PI * 1.82) * r, Math.cos(PI * 1.82) * r - x); s.absarc(x, 0, Math.hypot(Math.cos(PI * 1.82) * r - x, Math.sin(PI * 1.82) * r), a, -a, true); return s; }
const crescent = (r, d = .12) => at(new T.ExtrudeGeometry(crescentShape(r), { depth: d * r, bevelEnabled: true, bevelSize: .05 * r, bevelThickness: .05 * r, bevelSegments: 2, curveSegments: 22 }), 0, 0, -d * r / 2);
function starShape(r, k = .72, n = 8) { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i * PI / n + PI / 2, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; }
const finial = (s = 1) => merge([cyl(.05, .07, 1.2, 8, 0, .5, 0), at(new T.SphereGeometry(.2, 14, 10), 0, .25, 0), at(new T.SphereGeometry(.13, 12, 8), 0, .62, 0), at(crescent(.46), 0, 1.48, 0, 0, 0, PI / 2)].map(g => (g.scale(s, s, s), g)));

/* ───── канвас өрнектері ───── */
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, rep) => { const t = new T.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
function star8(g, x, y, r, k = .72) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * PI / 8, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
const girih = (bg, a, b, c) => cv(256, 256, (g, w) => { g.fillStyle = bg; g.fillRect(0, 0, w, w); g.lineJoin = 'round';
  for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) { star8(g, x, y, 84, .765); g.fillStyle = a; g.fill(); g.lineWidth = 7; g.strokeStyle = b; g.stroke(); star8(g, x, y, 42, .62); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.stroke(); }
  g.lineWidth = 6; g.strokeStyle = b; for (const [x, y] of [[128, 0], [0, 128], [128, 256], [256, 128]]) { g.save(); g.translate(x, y); g.rotate(PI / 4); g.strokeRect(-24, -24, 48, 48); g.restore(); } });

/* ───── бөлшектер ───── */
let snowPts;
function makeSnow(n) {
  const p = new Float32Array(n * 3), r = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 3] = rnd() * 44; p[i * 3 + 1] = rnd() * 24; p[i * 3 + 2] = rnd() * 44; r[i * 2] = rnd(); r[i * 2 + 1] = rnd(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aR', new T.BufferAttribute(r, 2)); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1e5);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...S, uPx: { value: 1 }, uWind: { value: 0 } },
    vertexShader: `uniform float uT,uPx,uWind;attribute vec2 aR;varying float vA;void main(){vec3 b=vec3(44.,24.,44.);vec3 p=position;p.y-=uT*(.7+aR.x*.9);p.x+=uT*(.35+uWind)+sin(uT*.7+aR.y*40.)*.5;p.z+=cos(uT*.5+aR.x*50.)*.5;
     p=mod(p-cameraPosition+b*.5,b)-b*.5+cameraPosition;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float d=-v.z;gl_PointSize=min(uPx*(.030+.045*aR.y*aR.y)/max(d,.2),uPx*.032);vA=smoothstep(22.,8.,d)*smoothstep(.5,1.8,d)*(.45+.55*aR.x);}`,
    fragmentShader: `uniform float uDim;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.93,.97,1.)*mix(uDim,1.,.5),smoothstep(.5,.08,d)*vA);}` });
  snowPts = new T.Points(g, m); snowPts.frustumCulled = false; snowPts.renderOrder = 9; scene.add(snowPts);
}
const bursts = [];
function burst({ pos, n = 200, shape = 'sphere', col = '#fff', spd = 4, life = 2, size = .12, grav = 1.2, add = true, drag = 2.4 }) {
  if (!ok) return; const d = new Float32Array(n * 3), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { let x, y, z; r[i] = Math.random(); const u = Math.random() * TAU, w = Math.random();
    if (shape === 'star') { const k = i / n * 16, a0 = Math.floor(k) * PI / 8, a1 = a0 + PI / 8, f = k % 1, q0 = Math.floor(k) % 2 ? .66 : 1, q1 = Math.floor(k) % 2 ? 1 : .66; x = lerp(Math.cos(a0) * q0, Math.cos(a1) * q1, f); y = lerp(Math.sin(a0) * q0, Math.sin(a1) * q1, f); z = (w - .5) * .12; if (i % 5 === 0) { x *= .5; y *= .5; } }
    else if (shape === 'moon') { const f = i / n; if (f < .58) { const a = lerp(PI * .22, PI * 1.78, f / .58); x = Math.cos(a); y = Math.sin(a); } else { const a = lerp(PI * .3, PI * 1.7, (f - .58) / .42); x = .34 + Math.cos(a) * .78; y = Math.sin(a) * .80; } z = (w - .5) * .1; }
    else if (shape === 'disc') { x = Math.cos(u) * (.5 + w); z = Math.sin(u) * (.5 + w); y = Math.random() * .75; }
    else { const c = w * 2 - 1, q = Math.sqrt(1 - c * c); x = Math.cos(u) * q; y = c; z = Math.sin(u) * q; const k = .75 + .25 * Math.random(); x *= k; y *= k; z *= k; }
    d[i * 3] = x; d[i * 3 + 1] = y; d[i * 3 + 2] = z; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d, 3)); g.setAttribute('aR', new T.BufferAttribute(r, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { uA: { value: 0 }, uO: { value: pos.clone() }, uK: { value: V(spd, drag, grav) }, uL: { value: life }, uZ: { value: size }, uPx: { value: H * .9 }, uCol: { value: C(col) } },
    vertexShader: `uniform float uA,uL,uZ,uPx;uniform vec3 uO,uK;attribute float aR;varying float vA;varying float vR;void main(){float a=uA;vec3 p=uO+position*uK.x*(1.-exp(-uK.y*a))/uK.y;p.y-=.5*uK.z*a*a;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float l=clamp(1.-a/(uL*(.65+.35*aR)),0.,1.);vR=aR;vA=l*(.65+.35*sin(a*22.+aR*90.)*step(.45,a/uL));gl_PointSize=uPx*uZ*(.5+.8*aR)*(.35+.65*l)/max(-v.z,.3);}`,
    fragmentShader: `uniform vec3 uCol;varying float vA,vR;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,.0,d);gl_FragColor=vec4(mix(uCol,vec3(1.),k*k*.6*vR)*(1.+k),k*vA);}` });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; scene.add(o); bursts.push({ o, m, t0: clock(), life });
}

/* ───── сахна: аула ───── */
const M = {}, GL = []; let powWas = 1, lanternF, lanternG, lanternPos = [], moon, crescentMoon, glowTex;
function sprite(col, s, pos, k = 1) { const m = new T.SpriteMaterial({ map: glowTex, color: C(col).multiplyScalar(k), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); const o = new T.Sprite(m); o.scale.setScalar(s); o.position.copy(pos); scene.add(o); if (pos.y < 60) GL.push({ m, c: m.color.clone() }); return o; }

function buildSky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: S, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `${COMMON}varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float y=d.y,x=atan(d.x,-d.z);if(y<.02){vec2 q=d.xz/max(.02-y,.012)*.9;q.x+=uT*.12;float m=n2(q*.5)*.5+n2(q*1.3+4.)*.3+n2(q*3.1)*.2;float k=smoothstep(.0,-.55,y);vec3 lo=mix(vec3(.36,.22,.34),vec3(.022,.085,.15),smoothstep(.0,-.34,y));lo+=mix(vec3(.62,.36,.30),vec3(.05,.17,.24),smoothstep(.0,-.30,y))*smoothstep(.42,.78,m)*(1.-k*.5);c=mix(c,lo,smoothstep(.02,-.03,y));}
     float w=.10*sin(x*3.+uT*.06)+.05*sin(x*7.-uT*.09);float rays=.5+.5*sin(x*46.+sin(x*11.+uT*.25)*3.);rays=.35+.65*rays*n2(vec2(x*9.,uT*.12));
     c+=vec3(.05,.62,.52)*exp(-pow((y-.46-w)/(.08+.05*sin(x*2.)),2.))*rays*.55+vec3(.42,.16,.40)*exp(-pow((y-.60-w)/.09,2.))*rays*.30;
     vec2 g=vec2(x*60.,asin(clamp(y,-1.,1.))*70.);vec2 id=floor(g);float h=h21(id);vec2 o=fract(g)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.7;
     float st=step(.93,h)*smoothstep(.10,.0,length(o))*(.55+.45*sin(uT*1.6+h*300.));c+=vec3(.95,.97,1.)*st*smoothstep(.08,.35,y)*1.1;
     c+=uFlash*.16;gl_FragColor=vec4(c*mix(1.,uDim,.75)*mix(.45,1.,min(uPow,1.)),1.);}` });
  const o = new T.Mesh(new T.SphereGeometry(10, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o);
}
function buildGround() {
  const g = new T.PlaneGeometry(190, 150, 150, 110); g.rotateX(-PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x * .8, z + 2), k = ss(10, 30, d); p.setY(i, k * (Math.sin(x * .16 + 1) * 1.0 + Math.cos(z * .19 + x * .07) * .9 + .6) + Math.sin(x * .9) * Math.cos(z * .8) * .035 - (z < -30 ? 0 : 0)); }
  g.computeVertexNormals();
  scene.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: S, vertexShader: VS, fragmentShader: `${COMMON}varying vec3 vN,vW,vC;varying vec2 vUv;void main(){vec3 n=normalize(vN);n.xz+=(vec2(n2(vW.xz*1.6),n2(vW.xz*1.6+9.))-.5)*.22;n=normalize(n);float ndl=max(dot(n,L),0.);
     vec3 c=mix(vec3(.17,.33,.45),vec3(.60,.74,.82),ndl*.95);float d=length((vW.xz-vec2(0.,-11.))*vec2(1.25,.62));c+=vec3(1.,.52,.20)*uPortal*uPow*(exp(-d*.20)*.95);
     float r=length(vW.xz-vec2(0.,1.));c+=vec3(1.,.86,.62)*uSpot*exp(-r*r*.045)*.7;c+=uFlash*(.35+.65*ndl);
     vec2 q=floor(vW.xz*26.);float s=step(.978,h21(q))*pow(max(0.,sin(h21(q+5.)*600.+uT*1.7+cameraPosition.x*2.+cameraPosition.z*2.)),10.);c+=s*.75*smoothstep(26.,6.,length(vW-cameraPosition));
     gl_FragColor=vec4(fogIt(c*(uDim+spl(vW)*.8),vW),1.);}` })));
}
function buildMadrasa() {
  const g = new T.Group(); g.position.set(0, 0, -17); scene.add(g); const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const tile = tex(girih('#0f3a5a', '#12707e', '#efe3c4', '#d9a640'), 1), tile2 = tex(girih('#0b2c48', '#0f5570', '#7fd0c8', '#efe3c4'), 1);
  M.brick = mat({ c: '#c9a583', snow: 1, sn0: .6, gloss: .1 }); M.ivory = mat({ c: '#efe2c6', snow: 1, sn0: .55, gloss: .2 }); M.turq = mat({ c: '#18a6a4', snow: 1, sn0: .60, gloss: 1.1 }); M.gold = mat({ c: '#f2b75a', metal: 1 }); M.snow = mat({ c: '#e8f3f8', snow: 1, sn0: -.9, gloss: .1 });
  M.tile = mat({ map: tile, rep: [.32, .32], snow: 1, sn0: .6, gloss: .5 }); M.tile2 = mat({ map: tile2, rep: [8, 1], snow: 1, sn0: .6, gloss: .5 });
  /* портал */
  const s = new T.Shape(); s.moveTo(-5.4, 0); s.lineTo(-5.4, 11.6); s.lineTo(5.4, 11.6); s.lineTo(5.4, 0); s.closePath(); s.holes.push(arch(6.4, 9, 3.6, T.Path, .001));
  add(new T.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false, curveSegments: 18 }), M.tile, 0, 0, 0);
  const rim = new T.Shape(arch(7.1, 9.5, 3.8).getPoints(20)); rim.holes.push(arch(6.4, 9, 3.6, T.Path, .001)); add(new T.ExtrudeGeometry(rim, { depth: .14, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), M.gold, 0, 0, 2.4);
  add(merge([box(.5, 11.9, 2.7, -5.6, 5.95, 1.2), box(.5, 11.9, 2.7, 5.6, 5.95, 1.2), box(11.7, .55, 2.8, 0, 11.7, 1.2)]), M.ivory);
  const glow = tex(cv(256, 360, (c, w, h) => { const q = c.createRadialGradient(w / 2, h * .62, 10, w / 2, h * .6, h * .62); q.addColorStop(0, '#fff0c4'); q.addColorStop(.3, '#ffb54e'); q.addColorStop(.7, '#c4551d'); q.addColorStop(1, '#4a1a12'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(70,22,8,.62)'; c.lineWidth = 3; for (let y = 0; y < h; y += 40) for (let x = 0; x < w + 40; x += 40) { star8(c, x + (y / 40 % 2) * 20, y, 23, .7); c.stroke(); }
    c.fillStyle = '#5a1d10'; c.beginPath(); c.moveTo(78, h); c.lineTo(78, 205); c.quadraticCurveTo(82, 165, 128, 142); c.quadraticCurveTo(174, 165, 178, 205); c.lineTo(178, h); c.fill();
    const k = c.createLinearGradient(0, 150, 0, h); k.addColorStop(0, '#ffe3a0'); k.addColorStop(1, '#ff9c3a'); c.fillStyle = k; c.beginPath(); c.moveTo(88, h); c.lineTo(88, 210); c.quadraticCurveTo(92, 174, 128, 154); c.quadraticCurveTo(164, 174, 168, 210); c.lineTo(168, h); c.fill(); }));
  const back = add(new T.PlaneGeometry(6.6, 9.2), mat({ c: '#2a120c', emap: glow, ek: 1.15 }), 0, 4.6, .1); M.portal = back.material;
  /* қанаттар */
  const wall = (lit) => cv(1024, 512, (c, w, h) => { c.fillStyle = lit ? '#000' : '#cdaa86'; c.fillRect(0, 0, w, h); if (!lit) { for (let y = 0; y < h; y += 16) { c.fillStyle = `rgba(${y % 32 ? '90,50,30' : '255,230,200'},.10)`; c.fillRect(0, y, w, 7); } c.fillStyle = '#12606f'; c.fillRect(0, 0, w, 44); c.fillRect(0, 246, w, 26); c.strokeStyle = '#efe3c4'; c.lineWidth = 3; for (let x = 0; x < w; x += 44) { star8(c, x + 22, 22, 17, .6); c.stroke(); } }
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const x = 85 + i * 171, y = r ? 500 : 236, a = r ? 190 : 165; const p = () => { c.beginPath(); c.moveTo(x - 46, y); c.lineTo(x - 46, y - a * .55); c.quadraticCurveTo(x - 44, y - a * .82, x, y - a); c.quadraticCurveTo(x + 44, y - a * .82, x + 46, y - a * .55); c.lineTo(x + 46, y); c.closePath(); };
      if (lit) { const on = (i * 7 + r * 3) % 5 !== 0; const q = c.createRadialGradient(x, y - a * .35, 4, x, y - a * .4, a * .7); q.addColorStop(0, on ? '#ffd890' : '#2a1c16'); q.addColorStop(.5, on ? '#f08a34' : '#160e0c'); q.addColorStop(1, on ? '#7a2c12' : '#000'); p(); c.fillStyle = q; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - a); c.moveTo(x - 46, y - a * .5); c.lineTo(x + 46, y - a * .5); c.stroke(); } else { p(); c.lineWidth = 16; c.strokeStyle = '#1a93a0'; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#efe3c4'; c.stroke(); c.fillStyle = '#1d1512'; c.fill(); } } });
  const wm = mat({ map: tex(wall(0)), emap: tex(wall(1)), ek: .95, snow: 1, sn0: .6, gloss: .1 });
  for (const k of [-1, 1]) { add(new T.BoxGeometry(12, 6.4, 3), wm, k * 11.6, 3.2, 0); add(box(12.3, .34, 3.3, 0, 0, 0), M.ivory, k * 11.6, 6.5, 0); add(at(new T.CapsuleGeometry(.36, 11.4, 4, 10), 0, 0, 0, 0, 0, PI / 2, V(1, .6, 3.6)), M.snow, k * 11.6, 6.72, 0); }
  add(at(new T.CapsuleGeometry(.4, 10.9, 4, 10), 0, 0, 0, 0, 0, PI / 2, V(1, .75, 3)), M.snow, 0, 12.05, 1.2);
  /* күмбез */
  add(cyl(4.0, 4.3, 3.4, 48, 0, 11, -4.8), M.tile2); add(cyl(4.35, 4.35, .3, 48, 0, 12.7, -4.8), M.gold); add(dome(4.25, 6.6, 34, .1), M.turq, 0, 12.7, -4.8); add(finial(1.35), M.gold, 0, 19.1, -4.8);
  for (const k of [-1, 1]) { add(cyl(1.6, 1.7, 1.6, 24, 0, 0, 0), M.tile2, k * 11.6, 7.4, -.4); add(dome(1.75, 2.7, 20, .1), M.turq, k * 11.6, 8.2, -.4); add(finial(.6), M.gold, k * 11.6, 10.85, -.4);
    /* мұнаралар */ const x = k * 19.6; add(cyl(.86, 1.25, 15, 24, 0, 7.5, 0), M.tile2, x, 0, 1); add(cyl(1.35, .95, .8, 24, 0, 15.2, 0), M.ivory, x, 0, 1); add(cyl(.62, .62, 1.7, 12, 0, 16.4, 0), mat({ c: '#40190c', e: '#ffb454', ek: 1.1 }), x, 0, 1); add(cyl(.98, .98, .16, 24, 0, 17.3, 0), M.gold, x, 0, 1); add(dome(.98, 1.7, 16, .12), M.turq, x, 17.35, 1); add(finial(.55), M.gold, x, 19.0, 1); sprite('#ffb765', 5, V(x, 16.4, -15.6), .55); }
  sprite('#ff9a48', 17, V(0, 4.6, -13.6), .55);
}
function firGeo() { const L = []; for (let i = 0; i < 7; i++) { const t = i / 7, r = lerp(1.9, .5, t), h = lerp(1.9, 1.35, t), y = .8 + i * .86, c = new T.ConeGeometry(r, h, 18, 1, true), p = c.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) { const a = j % 19, k = a % 2 ? 1 : .74; p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); p.setY(j, p.getY(j) - (a % 2 ? .16 : 0)); } c.computeVertexNormals(); L.push(at(c, 0, y + h / 2, 0, 0, i * .7, 0)); } L.push(cyl(.16, .24, 1, 8, 0, .4, 0)); return merge(L); }
function buildTrees() {
  const m = mat({ c: '#1f6355', snow: 1, sn0: .47, gloss: .15, side: T.DoubleSide }), spots = [[-9.5, -9, 1.0], [9.8, -9.5, 1.06], [-12.5, -5, 1.25], [13, -5.5, 1.2], [-15.5, 0, 1.5], [16.5, -.5, 1.45]]; for (let i = 0; i < 34; i++) { const k = i % 2 ? 1 : -1; spots.push([k * rr(20, 52), rr(-34, 4), rr(.9, 2)]); }
  const g = firGeo(), I = new T.InstancedMesh(g, m, spots.length), o = new T.Object3D(); spots.forEach(([x, z, s], i) => { o.position.set(x, -.15, z); o.scale.set(s, s * rr(.95, 1.15), s); o.rotation.y = rnd() * 6; o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); scene.add(I); I.frustumCulled = false;
  const P = [], K = [], R2 = [], cols = ['#ffd27a', '#ff5a5a', '#4ff0dc', '#ffe9bd', '#7fc4ff'].map(C); spots.slice(0, 6).forEach(([x, z, s]) => { for (let i = 0; i < 64; i++) { const t = i / 64, a = t * TAU * 5.5, y = .9 + t * 6.2, r = lerp(1.75, .16, t); P.push(x + Math.cos(a) * r * s, y * s - .15, z + Math.sin(a) * r * s); const c = cols[i % 5]; K.push(c.r, c.g, c.b); R2.push(rnd()); } sprite('#ffe2a0', 2.6 * s, V(x, 7.55 * s, z), 1); });
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('aC', new T.Float32BufferAttribute(K, 3)); b.setAttribute('aR', new T.Float32BufferAttribute(R2, 1));
  const pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...S, uPx: { value: 1 } }, vertexShader: `uniform float uT,uPx,uPow;attribute vec3 aC;attribute float aR;varying vec3 vC;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float k=.55+.45*sin(uT*2.2+aR*40.);vC=aC*k*1.3*uPow;gl_PointSize=uPx*.30/max(-v.z,.5);}`, fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float k=smoothstep(.5,0.,d);gl_FragColor=vec4(vC*(k*k*1.6),1.);}` });
  const pts = new T.Points(b, pm); scene.add(pts); M.garland = pm;
  const sg = new T.ExtrudeGeometry(starShape(.42, .5), { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), sm = mat({ c: '#ffd27a', metal: 1, e: '#ffb84a', ek: .7 }); spots.slice(0, 6).forEach(([x, z, s]) => { const q = new T.Mesh(sg, sm); q.position.set(x, 7.55 * s, z); q.scale.setScalar(s); scene.add(q); });
}
function buildLanterns() {
  const fr = merge([dome(.34, .42, 12, .05).translate(0, .42, 0), cyl(.40, .40, .06, 12, 0, .42, 0), cyl(.36, .30, .07, 12, 0, -.42, 0), at(new T.SphereGeometry(.07, 10, 8), 0, -.56, 0), at(new T.TorusGeometry(.09, .018, 6, 14), 0, .95, 0), cyl(.012, .012, 14, 5, 0, 8, 0), at(new T.ConeGeometry(.24, .16, 12), 0, -.50, 0, PI), ...[0, 1, 2, 3, 4, 5].map(i => box(.035, .84, .035, Math.cos(i * PI / 3) * .345, 0, Math.sin(i * PI / 3) * .345))]);
  const gl = new T.CylinderGeometry(.33, .29, .8, 6, 1, true), lat = tex(cv(256, 128, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#d8691e'); q.addColorStop(.55, '#ffd98c'); q.addColorStop(1, '#f08a30'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,25,8,.7)'; c.lineWidth = 3; for (let y = 0; y <= h; y += 32) for (let x = 0; x <= w; x += 32) { star8(c, x, y, 17, .66); c.stroke(); } }));
  for (const [x, y, z, s] of [[-5.6, 6.2, 3, 1.1], [5.9, 6.7, 2.4, 1.15], [-8.6, 7.6, -2, 1.3], [8.4, 7.2, -3, 1.3], [-3.6, 8.6, -5, 1.2], [3.8, 8.9, -4.6, 1.2], [-11.5, 6.4, 5, 1.2], [11.8, 6.6, 5.4, 1.2], [-7.4, 5.4, 9, .9], [7.7, 5.7, 9.4, .9]]) lanternPos.push([x, y, z, s]);
  for (const [x, y, z, s] of [[-8.6, 2.6, -3.5, 1.5], [8.9, 1.9, -3, 1.5], [-10.6, -.4, -6, 1.6], [11, -1.2, -7, 1.6], [-5.4, 4.3, -7, 1.3], [5.8, 4.4, -8, 1.3]]) lanternPos.push([x, 100 + y, z, s]);
  lanternF = new T.InstancedMesh(fr, M.gold, lanternPos.length); lanternG = new T.InstancedMesh(gl, mat({ c: '#5a2410', emap: lat, ek: 1.05, side: T.DoubleSide }), lanternPos.length); lanternF.frustumCulled = lanternG.frustumCulled = false; scene.add(lanternF, lanternG);
  const glows = lanternPos.map(([x, y, z, s]) => sprite('#ff9d47', 3.4 * s, V(x, y, z), .55)), o = new T.Object3D();
  updaters.push(t => lanternPos.forEach(([x, y, z, s], i) => { const a = Math.sin(t * .8 + i * 1.7) * .05; o.position.set(x + Math.sin(a) * 2, y, z); o.rotation.set(Math.cos(t * .6 + i) * .03, i, a); o.scale.setScalar(s); o.updateMatrix(); lanternF.setMatrixAt(i, o.matrix); lanternG.setMatrixAt(i, o.matrix); glows[i].position.x = o.position.x; glows[i].material.opacity = .8 + .2 * Math.sin(t * 5 + i * 3) * Math.sin(t * 3.1 + i); if (i === lanternPos.length - 1) lanternF.instanceMatrix.needsUpdate = lanternG.instanceMatrix.needsUpdate = true; }));
}
function buildMoon() { const m = new T.MeshBasicMaterial({ color: C('#fff3d6').multiplyScalar(1.25), fog: false }); const g = new T.ShapeGeometry(crescentShape(1), 40); moon = new T.Mesh(g, m); moon.scale.setScalar(5.2); moon.position.set(21, 34, -74); moon.rotation.z = -.55; scene.add(moon); GL.push({ m, c: m.color.clone(), f: .28 }); sprite('#ffe7b8', 32, V(21, 34, -75), .42); crescentMoon = new T.Mesh(g, m); crescentMoon.scale.setScalar(4.6); crescentMoon.position.set(15, 114, -60); crescentMoon.rotation.z = -.5; scene.add(crescentMoon); sprite('#ffe7b8', 30, V(15, 114, -61), .45); }

/* ───── логотип ───── */
const logo = { letters: [], tops: [] }; let crystal, morph, globe, snowCaps, logoG;
const WORD = 'JEOPARDY';
function glyphShapes(ch) { const p = new T.ShapePath(), k = 2 / GLYPHS.cap; for (const c of GLYPHS.g[ch].d) { const a = c.slice(1).map(v => v * k); if (c[0] === 'M') p.moveTo(...a); else if (c[0] === 'L') p.lineTo(...a); else if (c[0] === 'Q') p.quadraticCurveTo(...a); else if (c[0] === 'C') p.bezierCurveTo(...a); else p.currentPath.closePath(); } return p.toShapes(); }
function sampleShape(shapes, n, out, ox, oy) { const g = new T.ShapeGeometry(shapes, 6), p = g.attributes.position, ix = g.index.array, A = []; let s = 0; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]]; s += Math.abs((p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getX(c) - p.getX(a)) * (p.getY(b) - p.getY(a))); A.push(s); } for (let k = 0; k < n; k++) { const r = rnd() * s; let i = A.findIndex(v => v >= r) * 3; if (i < 0) i = 0; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]]; out.push(ox + p.getX(a) + u * (p.getX(b) - p.getX(a)) + v * (p.getX(c) - p.getX(a)), oy + p.getY(a) + u * (p.getY(b) - p.getY(a)) + v * (p.getY(c) - p.getY(a)), .2); } }
function buildLogo() {
  logoG = new T.Group(); logoG.position.copy(ORIGIN); scene.add(logoG);
  const k = 2 / GLYPHS.cap, gap = .10, wOf = c => c === 'O' ? 2.36 : GLYPHS.g[c].w * k; let total = 0; for (const c of WORD) total += wOf(c) + gap; let x = -total / 2;
  const front = mat({ c: '#ffe0a0', metal: .86, gloss: 1.2 }), side = mat({ c: '#b8412f', metal: .85 }), pts = [], caps = [];
  for (const ch of WORD) { const w = wOf(ch), g = new T.Group(); g.position.set(x + (ch === 'O' ? w / 2 : 0), -1, 0); logoG.add(g);
    if (ch !== 'O') { const sh = glyphShapes(ch), m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .34, bevelEnabled: true, bevelThickness: .07, bevelSize: .035, bevelSegments: 4, curveSegments: 10 }), [front, side]); m.position.z = -.17; g.add(m); sampleShape(sh, 520, pts, x, -1);
      const N = 150, c2 = cv(N * 2, N * 2, c => { c.translate(20, N * 1.5); c.scale(100, -100); c.beginPath(); for (const q of GLYPHS.g[ch].d) { const a = q.slice(1).map(v => v * k); if (q[0] === 'M') c.moveTo(...a); else if (q[0] === 'L') c.lineTo(...a); else if (q[0] === 'Q') c.quadraticCurveTo(...a); else if (q[0] === 'C') c.bezierCurveTo(...a); else c.closePath(); } c.fill('nonzero'); }), d = c2.getContext('2d').getImageData(0, 0, N * 2, N * 2).data; let pv = null;
      for (let i = 0; i < N * 2; i += 5) { let y = 0; while (y < N * 2 && d[(y * N * 2 + i) * 4 + 3] < 128) y++; if (y >= N * 2) { pv = null; continue; } const Y = (N * 1.5 - y) / 100, X = (i - 20) / 100; if (Y > 1.05 && (pv === null || Math.abs(Y - pv) < .055)) caps.push([x + X, Y - 1, clamp(1 - Math.abs(Y - (pv ?? Y)) * 14, .35, 1)]); pv = Y; } }
    logo.letters.push({ g, ch, x: g.position.x }); x += w + gap; }
  /* О әрпі: ішінде мешіті бар қарлы шар */
  globe = logo.letters[2].g; globe.position.y = 0; const R0 = 1.0;
  globe.add(new T.Mesh(new T.TorusGeometry(R0, .185, 20, 72), front)); globe.add(new T.Mesh(merge([cyl(.2, .26, .2, 18, 0, 1.24, 0), at(new T.TorusGeometry(.1, .025, 8, 18), 0, 1.42, 0), cyl(.012, .012, 9, 5, 0, 6, 0)]), side));
  const bk = new T.ShaderMaterial({ uniforms: S, vertexShader: `varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `${COMMON}varying vec2 vP;void main(){vec3 c=mix(vec3(.95,.62,.42),vec3(.06,.30,.42),smoothstep(-.35,.45,vP.y));c=mix(c,vec3(.03,.10,.22),smoothstep(.2,.95,vP.y));vec2 g=vP*9.;float h=h21(floor(g));c+=step(.8,h)*smoothstep(.12,0.,length(fract(g)-.5))*smoothstep(0.,.4,vP.y);gl_FragColor=vec4(c*uDim,1.);}` }); const disc = new T.Mesh(new T.CircleGeometry(R0 - .03, 60), bk); disc.position.z = -.5; globe.add(disc);
  const mini = new T.Group(); mini.position.set(0, -.52, -.12); mini.scale.setScalar(.052); globe.add(mini); const ad = (g, m) => mini.add(new T.Mesh(g, m));
  ad(merge([cyl(4.0, 4.3, 3.4, 30, 0, 7, -2)]), M.tile2); ad(dome(4.25, 6.6, 26, .1).translate(0, 8.7, -2), M.turq); ad(finial(1.7).translate(0, 15.0, -2), M.gold); ad(box(9, 8.4, 3, 0, 4.2, 0), M.tile); ad(new T.ShapeGeometry(arch(5, 6.6, 2.6), 10).translate(0, 0, 1.6), mat({ c: '#7a2c10', e: '#ffae4a', ek: 1.1 })); for (const q of [-1, 1]) { ad(cyl(.8, 1.1, 13, 14, q * 8.4, 6.5, 0), M.ivory); ad(dome(1.2, 2.1, 12, .1).translate(q * 8.4, 13, 0), M.turq); ad(at(firGeo(), q * 12.2, 0, 2, 0, 0, 0, .95), mat({ c: '#1d5a50', snow: 1, sn0: .34, side: T.DoubleSide })); }
  const hill = new T.Mesh(new T.SphereGeometry(.93, 40, 20), M.snow); hill.scale.set(1, .42, .55); hill.position.set(0, -.72, -.05); globe.add(hill);
  globe.add(new T.Mesh(new T.SphereGeometry(R0 - .05, 48, 32), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: S, vertexShader: VS, fragmentShader: `${COMMON}varying vec3 vN,vW,vC;varying vec2 vUv;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float f=pow(1.-max(dot(n,v),0.),2.6);vec3 e=env(reflect(-v,n));float s=smoothstep(1.2,2.4,e.r+e.g*.5);gl_FragColor=vec4(e*(f*.9+s*.55)+vec3(.4,.8,.9)*f*.3,clamp(f*.85+s*.5,0.,1.)*mix(uDim,1.,.5));}` })));
  { const n = 160, p = []; for (let i = 0; i < n; i++) p.push(rr(-.7, .7), rr(-.55, .8), rr(-.3, .6)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); M.globeSnow = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...S, uPx: { value: 1 } }, vertexShader: `uniform float uT,uPx;varying float vA;void main(){vec3 p=position;p.y=mod(p.y-uT*.16+.55,1.35)-.55;p.x+=sin(uT+position.z*20.)*.05;vA=step(length(p.xy),.86);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*.03/max(-v.z,.1);}`, fragmentShader: `varying float vA;void main(){gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.1,length(gl_PointCoord-.5))*vA*.9);}` }); globe.add(new T.Points(g, M.globeSnow)); }
  /* әріп үстіндегі қар */
  snowCaps = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), mat({ c: '#eef6fa', snow: 1, sn0: -.9, gloss: .1, grow: 1 }), caps.length * 2 + 26); const o = new T.Object3D(); let q = 0; caps.forEach(([X, Y, s]) => { for (const z of [-.09, .11]) { const r = rr(.085, .125) * s; o.position.set(X, Y + .035, z); o.scale.set(r * 1.25, r * .82, r * 1.45); o.rotation.set(0, rnd() * 6, 0); o.updateMatrix(); snowCaps.setMatrixAt(q++, o.matrix); } }); for (let i = 0; i < 26; i++) { const a = PI / 2 + (i / 25 - .5) * 1.7, r = .15 * (1 - Math.pow(Math.abs(i / 25 - .5) * 1.9, 3)); o.position.set(globe.position.x + Math.cos(a) * 1.17, Math.sin(a) * 1.17, i % 2 ? .04 : -.05); o.scale.set(r * 1.2, r * .75, r * 1.5); o.updateMatrix(); snowCaps.setMatrixAt(q++, o.matrix); } snowCaps.count = q; snowCaps.frustumCulled = false; logoG.add(snowCaps);
  /* қиыршық: 8 сәулелі қар ұшқыны = рубь әл-хизб жұлдызы */
  const seg = []; const add = (ax, ay, bx, by, t0, t1, w) => { for (let i = 0; i < 8; i++) { const c = Math.cos(i * PI / 4), s = Math.sin(i * PI / 4); seg.push([ax * c - ay * s, ax * s + ay * c, bx * c - by * s, bx * s + by * c, t0, t1, w]); } }; const d8 = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  add(0, 0, 0, 2.15, 0, .55, .030); for (const [r, l, t] of [[.62, .34, .2], [.98, .50, .3], [1.34, .42, .4], [1.70, .26, .5]]) for (const s of [-1, 1]) add(0, r, s * l * .7071, r + l * .7071, t, t + .16, .020);
  for (const [r, j, t, w] of [[.62, 3, .16, .024], [1.52, 3, .46, .026], [1.52, 2, .58, .018], [2.15, 2, .72, .014]]) { const [a, b] = d8(r, PI / 2), [c, d] = d8(r, PI / 2 + j * PI / 4); add(a, b, c, d, t, t + .26, w); }
  for (const s of [-1, 1]) { add(0, 2.15, s * .12, 2.30, .6, .7, .02); add(s * .12, 2.30, 0, 2.48, .7, .8, .02); }
  const P = [], A = []; for (const [ax, ay, bx, by, t0, t1, w] of seg) { const L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L * w, ny = (bx - ax) / L * w; for (const [u, v] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { P.push(lerp(ax, bx, u) + nx * v, lerp(ay, by, u) + ny * v, 0); A.push(lerp(t0, t1, u), v); } }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); cg.setAttribute('aT', new T.Float32BufferAttribute(A, 2));
  crystal = new T.Mesh(cg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...S, uP: { value: 0 }, uA: { value: 1 } }, vertexShader: `attribute vec2 aT;varying vec2 vT;varying vec3 vP;void main(){vT=aT;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float uP,uA,uT;varying vec2 vT;varying vec3 vP;void main(){if(vT.x>uP)discard;float tip=exp(-(uP-vT.x)*26.);float e=1.-abs(vT.y);vec3 c=mix(vec3(.62,.93,1.),vec3(1.,.84,.52),smoothstep(.4,2.2,length(vP)));gl_FragColor=vec4(c*(.65+.35*sin(uT*2.+length(vP)*5.)+tip*3.)*(.45+e),uA);}` })); logoG.add(crystal);
  /* қиыршықтан әріптерге ауысу */
  const n = pts.length / 3, F = [], RND = []; for (let i = 0; i < n; i++) { const s = seg[Math.floor(rnd() * seg.length)], u = rnd(); F.push(lerp(s[0], s[2], u), lerp(s[1], s[3], u), 0); RND.push(rnd()); }
  const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(F, 3)); mg.setAttribute('aTo', new T.Float32BufferAttribute(pts, 3)); mg.setAttribute('aR', new T.Float32BufferAttribute(RND, 1));
  morph = new T.Points(mg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...S, uP: { value: 0 }, uA: { value: 0 }, uPx: { value: 1 } }, vertexShader: `uniform float uP,uPx,uT;attribute vec3 aTo;attribute float aR;varying float vK;void main(){float k=clamp(uP*1.5-aR*.5,0.,1.);float e=k*k*(3.-2.*k);vec3 p=mix(position,aTo,e);float s=sin(3.14159*k);float a=aR*40.+uP*7.;p+=vec3(cos(a)*(1.6+aR*3.),sin(a)*(1.+aR*2.),sin(a*.7+aR*9.)*2.6+1.2)*s;vK=.6+.4*sin(aR*80.+uT*9.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*(.035+.05*aR*aR+.03*s)/max(-v.z,.3);}`, fragmentShader: `uniform float uA;varying float vK;void main(){float k=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(mix(vec3(1.,.78,.42),vec3(.85,.97,1.),vK)*k*1.5,k*uA*vK);}` })); morph.frustumCulled = false; logoG.add(morph);
}

/* ───── кіріспе уақыт сызбасы ───── */
const HIT = { J: 4.35, E: 4.67, P: 4.99, A: 5.31, R: 5.63, D: 5.95, Y: 6.27, O: 7.15 }, INTRO_END = 11;
let introT0 = null, introLast = 0, introCb = null, shake = 0;
const cr = { pos: V(0, 104, 14), look: V(0, 100, 0), fov: 34, roll: 0, sway: 1 };
function introAt(t, live) {
  const cp = crystal.material.uniforms; cp.uP.value = clamp((t - .35) / 2.5) * 1.02; cp.uA.value = 1 - ss(3.0, 3.35, t); crystal.visible = t < 3.4; crystal.rotation.z = t * .12; const ks = 1 + .06 * Math.sin(t * 2) + ss(2.95, 3.35, t) * .5; crystal.scale.setScalar(ks);
  const mp = morph.material.uniforms; mp.uP.value = clamp((t - 3.05) / 1.75); mp.uA.value = ss(3.0, 3.2, t) * (1 - ss(6.2, 7.2, t)); morph.visible = t > 3 && t < 7.3;
  for (const L of logo.letters) { const h = HIT[L.ch]; if (L.ch === 'O') { const k = clamp((t - (h - .55)) / .55); L.g.visible = t > h - .6; L.g.position.y = lerp(9, 0, k * k); const q = Math.max(0, t - h); L.g.rotation.z = Math.sin(q * 5.2) * .22 * Math.exp(-q * 1.5); L.g.rotation.y = Math.sin(q * 3.1) * .35 * Math.exp(-q * 1.1); L.g.position.y += Math.abs(Math.sin(q * 7)) * .28 * Math.exp(-q * 4) * (t > h ? 1 : 0); }
    else { const k = clamp((t - (h - .34)) / .34), e = k * k * k; L.g.visible = t > h - .36; L.g.position.z = lerp(10, 0, e); L.g.rotation.x = lerp(-.9, 0, e); L.g.rotation.y = lerp(L.x > 0 ? -.8 : .8, 0, e); const q = Math.max(0, t - h); L.g.position.z += Math.sin(q * 18) * .12 * Math.exp(-q * 7); } }
  S.uGrow.value = outExpo(clamp((t - 7.6) / 3.2)); snowCaps.visible = t > 7.6;
  S.uSweep.value = lerp(-9, 11, ss(7.5, 9.0, t)); const fl = Math.exp(-Math.max(0, t - HIT.O) * 3.2) * (t > HIT.O ? 1 : 0) * 1.1 + Math.exp(-Math.max(0, t - 3.05) * 5) * (t > 3.05 ? 1 : 0) * .7; S.uFlash.value.setRGB(fl, fl * .86, fl * .62);
  S.uDim.value = lerp(.30, 1, ss(3.0, 7.2, t));
  const a = lerp(.55, 0, ss(0, 4.2, t)); if (t < 3.0) { const z = lerp(3.4, 6.6, ss(0, 3, t)); cr.pos.set(Math.sin(a) * z, 100 + lerp(-.6, .1, ss(0, 3, t)), Math.cos(a) * z); cr.look.set(0, 100, 0); cr.roll = lerp(.5, 0, ss(0, 3, t)); }
  else { const k = ss(3.0, 4.3, t), z = lerp(6.6, 20.5, k) - ss(6.4, 7.15, t) * 2.2 + ss(7.15, 11, t) * 1.0, b = Math.sin((t - 4.2) * .28) * .16 * ss(4, 6, t); cr.pos.set(Math.sin(b) * z + Math.sin(a) * z * (1 - k), 100 + lerp(.1, -1.1, k) + ss(7, 11, t) * 1.4, Math.cos(b) * z); cr.look.set(0, 100 + ss(3, 5, t) * .1 + ss(7.4, 10, t) * -.30, 0); cr.roll = 0; }
  cr.fov = fitFov(34);
  if (live) { for (const L of logo.letters) { const h = HIT[L.ch]; if (introLast < h && t >= h) { const p = V(L.x + (L.ch === 'O' ? 0 : .6), 99.05, .3); burst({ pos: p, n: L.ch === 'O' ? 420 : 110, shape: 'disc', col: '#dff1fa', spd: L.ch === 'O' ? 9 : 4.6, life: L.ch === 'O' ? 1.9 : 1.2, size: .15, grav: 1.6, add: false }); shake = L.ch === 'O' ? .42 : .13; if (L.ch === 'O') burst({ pos: V(L.x, 100, .2), n: 420, shape: 'star', col: '#ffd488', spd: 13, life: 1.6, size: .26, grav: 0 }); } }
    for (const [h, x, y, z, sh, c, sp] of [[3.05, 0, 0, 0, 'star', '#bff1ff', 7], [7.9, -9, 4.6, -14, 'moon', '#ffd98a', 9], [8.6, 8, 5.4, -16, 'star', '#4ff0dc', 10], [9.4, -2, 6.4, -18, 'sphere', '#ff7a86', 10], [10.2, 11, 3.6, -15, 'moon', '#ffe9c0', 8]]) if (introLast < h && t >= h) burst({ pos: V(x, 100 + y, z), n: 420, shape: sh, col: c, spd: sp, life: 2.6, size: .42, grav: .5 }); }
  introLast = t;
}
const fitFov = (f, b = 1.6) => { const a = W / H; return a >= b ? f : 2 * Math.atan(Math.tan(f * PI / 360) * b / a) * 180 / PI; };

/* ───── камера станциялары ───── */
const ST = {
  title: { p: [0, 100.3, 19.3], l: [0, 99.8, 0], f: 34, dim: 1 },
  setup: { p: [2.5, 3.4, 20], l: [-9.5, 7.6, -14], f: 46, dim: .82, wide: 1 },
  round: { p: [0, 2.6, 17], l: [0, 8.2, -14], f: 46, dim: .75 },
  board: { p: [0, 4.6, 9], l: [0, 6.4, -14], f: 46, dim: .42 },
  question: { p: [0, 4.3, -7.2], l: [0, 4.9, -17], f: 52, dim: .34 },
  podium: { p: [0, 3.0, 15.2], l: [0, 3.5, 0], f: 40, dim: .40, b: .78 },
  podiumEnd: { p: [0, 3.2, 14.2], l: [0, 3.7, 0], f: 42, dim: .58, b: .78 },
  show0: { p: [-4.6, 2.5, 17.6], l: [-1.5, 4.6, -8], f: 44, dim: .16, b: .78 }, show1: { p: [3.4, 2.9, 16.6], l: [.8, 4.4, -8], f: 42, dim: .16, b: .78 }, showP: null, show2: { p: [0, 2.9, 13.2], l: [0, 4.2, -12], f: 36, dim: .05, b: .78 },
  /* әнмен монтаждалатын кадрлар: p → p2 баяу жылжиды, ауысуы тек соққыда */
  bLow: { p: [-4.7, .72, 6.7], p2: [-4.1, .8, 6.1], l: [1.4, 6.0, -14], f: 56, dim: .07, b: .78 }, bCrowd: { p: [2.6, 3.9, 20.6], p2: [1.0, 3.7, 19.0], l: [0, 6.2, -14], py: 6, f: 48, dim: .10, b: .78 }, bStar: { p: [0, 2.35, 7.6], p2: [0, 1.75, 5.3], l: [0, 2.5, -3], l2: [0, 2.2, -3], f: 48, dim: .06, b: .78 },
  hero: { p: [-2.7, .75, 7.0], p2: [2.5, 1.0, 6.8], l: [.25, 4.5, -1], l2: [-.25, 4.5, -1], f: 50, dim: .70, b: .78 }, crowd: { p: [4.2, 3.5, 19.6], p2: [-3.6, 3.9, 18.4], l: [0, 4.7, -6], py: 4.5, f: 42, dim: .56, b: .78 }, side: { p: [-8.6, 2.4, 10.2], p2: [-3.4, 4.6, 11.6], l: [.6, 3.7, -1.5], l2: [0, 3.6, -.5], f: 44, dim: .58, b: .78 } };
let station = 'title', camTween = 0;
function go(name, dur = 1.8, ease = io) {
  station = name; if (!ok) return Promise.resolve(); const s = ST[name] || ST.podium, p0 = cr.pos.clone(), l0 = cr.look.clone(), f0 = cr.fov, d0 = S.uDim.value, id = ++camTween, p1 = V(...s.p), l1 = V(...s.l); if (s.wide && W / H < 1.1) l1.x = 0;
  S.uNight.value = p1.y > 60 ? 1 : 0; if (p0.y > 60 && p1.y < 60) { p0.set(0, 5.4, 30); l0.set(0, 9, -14); cr.pos.copy(p0); cr.look.copy(l0); }
  return tween(dur, k => { if (id !== camTween) return; cr.pos.lerpVectors(p0, p1, k); cr.look.lerpVectors(l0, l1, k); cr.fov = lerp(f0, fitFov(s.f, s.b), k); cr.roll *= 1 - k; S.uDim.value = lerp(d0, s.dim, k); }, ease);
}
/* соққыдағы қатқыл монтаж: кадр бірден ауысады да, баяу жылжи береді */
function cut(name, dur = 5) { station = name; if (!ok) return; const s = ST[name], id = ++camTween, a = V(...s.p), b = V(...(s.p2 || s.p)), c = V(...s.l), d = V(...(s.l2 || s.l)); if (W / H < .8) { c.y += s.py || 0; d.y += s.py || 0; } orbit = 0; cr.pos.copy(a); cr.look.copy(c); cr.fov = fitFov(s.f, s.b); cr.roll = 0; S.uDim.value = s.dim; tween(dur, k => { if (id !== camTween) return; cr.pos.lerpVectors(a, b, k); cr.look.lerpVectors(c, d, k); }, x => x); }
/* шардың ішіне сүңгу */
function dive() { if (!ok) return Promise.resolve(); introT0 = null; const id = ++camTween, p0 = cr.pos.clone(), l0 = cr.look.clone(), f0 = cr.fov, o = V(globe.position.x, 100, 0); S.uSweep.value = -99; return tween(1.7, k => { if (id !== camTween) return; const e = k * k * k; cr.pos.lerpVectors(p0, V(o.x, 99.9, .55), e); cr.look.lerpVectors(l0, V(o.x, 99.88, -1), ss(0, .6, k)); cr.fov = f0; cr.roll = Math.sin(k * PI) * .12; }, x => x); }

/* ───── пьедестал ───── */
let pod = null;
function medal(svg, col) { const c = cv(512, 512, () => 0), t = tex(c), g = c.getContext('2d'); const draw = im => { g.clearRect(0, 0, 512, 512); g.fillStyle = col; g.fillRect(0, 0, 512, 512); star8(g, 256, 256, 235, .8); g.strokeStyle = 'rgba(255,240,205,.55)'; g.lineWidth = 8; g.stroke(); star8(g, 256, 256, 205, .8); g.fillStyle = 'rgba(0,0,0,.18)'; g.fill(); if (im) g.drawImage(im, 126, 126, 260, 260); t.needsUpdate = true; }; draw(); const im = new Image(); im.onload = () => draw(im); im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg); return t; }
function numTex(n, bg) { return tex(cv(512, 512, (g, w) => { const p = new Path2D(), G = GLYPHS.g[n], k = 300 / GLYPHS.cap; g.fillStyle = bg; g.fillRect(0, 0, w, w); star8(g, 256, 250, 216, .79); g.fillStyle = 'rgba(255,255,255,.10)'; g.fill(); g.strokeStyle = '#f7dca0'; g.lineWidth = 7; g.stroke(); const X = v => 256 + (v - G.w / 2) * k, Y = v => 400 - v * k; for (const c of G.d) { if (c[0] === 'M') p.moveTo(X(c[1]), Y(c[2])); else if (c[0] === 'L') p.lineTo(X(c[1]), Y(c[2])); else if (c[0] === 'Q') p.quadraticCurveTo(X(c[1]), Y(c[2]), X(c[3]), Y(c[4])); else if (c[0] === 'C') p.bezierCurveTo(X(c[1]), Y(c[2]), X(c[3]), Y(c[4]), X(c[5]), Y(c[6])); else p.closePath(); } g.fillStyle = '#fff3d4'; g.fill(p); })); }
function buildPodium(list) { // list: [{place, svg, color}], көру реті: [1-ші, 2-ші, 3-ші]
  clearPodium(); if (!ok) return; pod = { g: new T.Group(), s: [] }; scene.add(pod.g); const many = list.length > 3, sp = W / H < 1 ? (many ? 1.5 : 2.35) : many ? 2.85 : 3.5, X = [0, -1, 1, -2, 2].map(v => v * sp), HGT = { 1: 3.1, 2: 2.15, 3: 1.45 }, BG = { 1: '#a01d36', 2: '#0f6f78', 3: '#14466a' }, rad = W / H < 1 ? (many ? .72 : 1.12) : many ? 1.24 : 1.5;
  list.forEach((d, i) => { const h = HGT[Math.min(3, d.place)], g = new T.Group(); g.position.set(X[i], -h - 2.6, i ? .2 : -.4); const y8 = PI / 8, cy = (a, b, hh, y) => { const q = new T.CylinderGeometry(a, b, hh, 8); q.rotateY(y8); q.translate(0, y, 0); return q; };
    g.add(new T.Mesh(cy(rad, rad * 1.04, h, h / 2), mat({ c: BG[Math.min(3, d.place)], gloss: .9 }))); g.add(new T.Mesh(merge([cy(rad * 1.1, rad * 1.1, .14, h - .07), cy(rad * 1.12, rad * 1.18, .22, .11)]), M.gold)); const sn = new T.Mesh(new T.SphereGeometry(1, 28, 12), M.snow); sn.scale.set(rad * 1.04, .16, rad * 1.04); sn.position.y = h; g.add(sn);
    const pn = new T.Mesh(new T.PlaneGeometry(rad * .8 * 1.35, rad * .8 * 1.35), mat({ map: numTex(String(Math.min(3, d.place)), BG[Math.min(3, d.place)]), gloss: .4, ek: 0 })); pn.position.set(0, h * .5, rad * .965); pn.scale.setScalar(Math.min(1, h / 1.7)); g.add(pn);
    const m = new T.Group(), face = mat({ map: medal(d.svg, d.color), gloss: 1.1 }), k = (d.place === 1 ? 1.12 : .86) * Math.min(1, rad / 1.2); const disc = new T.CircleGeometry(.93, 48), uv = disc.attributes.uv; for (let j = 0; j < 2; j++) { const q = new T.Mesh(disc, face); q.position.z = j ? -.085 : .085; q.rotation.y = j * PI; m.add(q); } m.add(new T.Mesh(new T.TorusGeometry(.98, .125, 14, 56), M.gold)); m.add(new T.Mesh(at(crescent(.27), 0, 1.36, 0, 0, 0, PI / 2), M.gold)); m.visible = false; m.scale.setScalar(k); m.position.y = h + 1.2 * k + .12; g.add(m); pod.g.add(g);
    const beam = new T.Mesh(new T.CylinderGeometry(.35, rad * 1.7, 15, 28, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-v.xyz;gl_Position=projectionMatrix*v;}`, fragmentShader: `uniform float uA;varying vec2 vUv;varying vec3 vN,vV;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6);gl_FragColor=vec4(vec3(1.,.84,.58),f*uA*.15*smoothstep(1.,.4,vUv.y)*smoothstep(0.,.12,vUv.y));}` })); beam.position.set(X[i], 7.4, 0); pod.g.add(beam); pod.s.push({ g, m, h, k, beam, place: d.place, x: X[i], up: false }); }); }
function clearPodium() { if (pod) { scene.remove(pod.g); pod.g.traverse(o => { o.geometry?.dispose(); }); pod = null; } }
function risePodium(i, dur) { if (!ok || !pod) return Promise.resolve(); const s = pod.s[i], y0 = s.g.position.y; s.up = true; tween(.6, k => s.beam.material.uniforms.uA.value = k); const my = s.m.position.y; s.m.visible = false; let q = 0;
  return tween(dur, k => { s.g.position.y = lerp(y0, 0, k); if (k > q + .12 && k < .98) { q = k; burst({ pos: V(s.x, .1, 1.2), n: 60, shape: 'disc', col: '#e6f4fb', spd: 5, life: 1, size: .16, grav: 3, add: false }); shake = Math.max(shake, .06); } }, k => 1 - Math.pow(1 - k, 2.4)).then(() => { s.m.visible = true; s.spin = clock(); shake = s.place === 1 ? .35 : .14; burst({ pos: V(s.x, s.h + .3, .4), n: 180, shape: 'disc', col: '#ffe6b0', spd: 6, life: 1.4, size: .15, grav: 2 }); tween(.9, k => { s.m.position.y = lerp(my + 7, my, Math.min(1, k)) + 0; s.m.rotation.y = (1 - k) * 14; }, outBack); }); }
/* DOM жазуларына арналған проекция */
function podiumAnchors() { if (!pod) return []; return pod.s.map(s => { const p = V(s.x, s.g.position.y + s.h + (2.95 * s.k), 0).project(cam); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2, up: s.up }; }); }
/* ───── телешоу сахнасы: шам сөнеді → іздеуші прожекторлар → 3, 2 → қараңғылық → соққы ───── */
let Z = null, orbit = 0; const HZ = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float sm(vec2 p){vec2 a=abs(p),b=abs(vec2(p.x+p.y,p.x-p.y))*.70711;return min(max(a.x,a.y),max(b.x,b.y));}`;
function glyph(g, n, cx, base, size) { const p = new Path2D(), G = GLYPHS.g[n], k = size / GLYPHS.cap, X = v => cx + (v - G.w / 2) * k, Y = v => base - v * k; for (const c of G.d) { if (c[0] === 'M') p.moveTo(X(c[1]), Y(c[2])); else if (c[0] === 'L') p.lineTo(X(c[1]), Y(c[2])); else if (c[0] === 'Q') p.quadraticCurveTo(X(c[1]), Y(c[2]), X(c[3]), Y(c[4])); else if (c[0] === 'C') p.bezierCurveTo(X(c[1]), Y(c[2]), X(c[3]), Y(c[4]), X(c[5]), Y(c[6])); else p.closePath(); } g.fill(p); }
/* сұлба: пішіндердің бірігуі, тек үстіңгі жиегінде артқы жарық */
function sil(w, h, draw, rim, body, dy = 5) { const a = cv(w, h, g => { g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; draw(g); }), tint = cs => cv(w, h, g => { g.drawImage(a, 0, 0); g.globalCompositeOperation = 'source-in'; const q = g.createLinearGradient(0, 0, 0, h); cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); }); return cv(w, h, g => { g.drawImage(tint(rim), 0, 0); g.globalCompositeOperation = 'source-atop'; g.drawImage(tint(body), 0, dy); }); }
const limb = (g, p, w0, w1) => { for (let k = 0; k < 26; k++) { const u = k / 25, n = p.length - 1, q = Math.min(n - 1, Math.floor(u * n)), f = u * n - q; g.beginPath(); g.arc(lerp(p[q][0], p[q + 1][0], f), lerp(p[q][1], p[q + 1][1], f), lerp(w0, w1, u) / 2, 0, TAU); g.fill(); } for (let q = 0; q < p.length - 1; q++) { const a = lerp(w0, w1, q / (p.length - 1)) / 2, b = lerp(w0, w1, (q + 1) / (p.length - 1)) / 2, t = Math.atan2(p[q + 1][1] - p[q][1], p[q + 1][0] - p[q][0]) + PI / 2, c = Math.cos(t), z = Math.sin(t); g.beginPath(); g.moveTo(p[q][0] + c * a, p[q][1] + z * a); g.lineTo(p[q + 1][0] + c * b, p[q + 1][1] + z * b); g.lineTo(p[q + 1][0] - c * b, p[q + 1][1] - z * b); g.lineTo(p[q][0] - c * a, p[q][1] - z * a); g.fill(); } };
const hand = (g, x, y, a, k = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.ellipse(0, -6, 9, 11, 0, 0, TAU); g.fill(); g.lineWidth = 5; for (const f of [-.36, -.12, .12, .36]) { g.beginPath(); g.moveTo(f * 16, -10); g.lineTo(f * 34, -29 + Math.abs(f) * 9); g.stroke(); } g.beginPath(); g.moveTo(7, -2); g.lineTo(17, -11); g.stroke(); g.restore(); };
/* көрермен: 4 бейне × 2 қалып (тыныш, қол көтерген) */
function crowdTex() { return tex(cv(1024, 768, c => { for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { c.drawImage(sil(256, 384, g => { g.beginPath(); g.moveTo(30, 390); g.bezierCurveTo(32, 286, 58, 262, 104, 252); g.lineTo(152, 252); g.bezierCurveTo(198, 262, 224, 286, 226, 390); g.fill();
  if (i === 1) { g.beginPath(); g.moveTo(66, 286); g.bezierCurveTo(80, 246, 84, 232, 86, 206); g.bezierCurveTo(84, 146, 172, 146, 170, 206); g.bezierCurveTo(172, 232, 176, 246, 190, 286); g.bezierCurveTo(150, 306, 106, 306, 66, 286); g.fill(); }
  else { g.beginPath(); g.ellipse(128, 206, 33, 42, 0, 0, TAU); g.fill(); g.fillRect(112, 236, 32, 30); if (i === 0) { g.beginPath(); g.moveTo(94, 192); g.bezierCurveTo(94, 154, 162, 154, 162, 192); g.fill(); } if (i === 2) { g.beginPath(); g.moveTo(90, 200); g.bezierCurveTo(88, 142, 168, 142, 166, 200); g.fill(); g.beginPath(); g.arc(128, 146, 12, 0, TAU); g.fill(); } if (i === 3) { g.beginPath(); g.moveTo(93, 214); g.bezierCurveTo(84, 150, 172, 150, 163, 214); g.bezierCurveTo(168, 250, 156, 250, 152, 230); g.lineTo(104, 230); g.bezierCurveTo(100, 250, 88, 250, 93, 214); g.fill(); } }
  if (r) { if (i !== 1) { limb(g, [[60, 292], [36, 232], [50, 152]], 30, 15); hand(g, 51, 148, .12); } if (i === 0 || i === 3) { limb(g, [[196, 292], [222, 230], [206, 146]], 30, 15); hand(g, 205, 142, -.1); } if (i === 1) { limb(g, [[196, 292], [226, 236], [200, 160]], 30, 15); hand(g, 199, 156, -.3); } if (i === 2) limb(g, [[196, 292], [224, 236], [208, 168]], 30, 16); } }, ['#ffe6b8', '#e9b878', '#2f7480', '#0a2834'], ['#03101a', '#03101a'], 4), i * 256, r * 384); if (r && i === 2) { c.fillStyle = '#d9f6ff'; c.fillRect(i * 256 + 193, r * 384 + 116, 28, 46); } } })); }
/* жүргізуші сұлбасы: микрофон, 3 қалып */
function hostTex() { return tex(cv(1152, 640, c => { for (let p = 0; p < 3; p++) { c.drawImage(sil(384, 640, g => { for (const x of [158, 228]) { g.beginPath(); g.ellipse(x + (x < 190 ? -8 : 8), 624, 27, 9, 0, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(154, 360); g.lineTo(232, 360); g.lineTo(244, 622); g.lineTo(212, 622); g.lineTo(193, 420); g.lineTo(174, 622); g.lineTo(142, 622); g.fill();
  g.beginPath(); g.moveTo(170, 168); g.bezierCurveTo(140, 174, 124, 184, 122, 214); g.bezierCurveTo(130, 270, 146, 296, 146, 320); g.bezierCurveTo(140, 360, 134, 392, 132, 418); g.lineTo(188, 408); g.lineTo(193, 380); g.lineTo(198, 408); g.lineTo(254, 418); g.bezierCurveTo(252, 392, 246, 360, 240, 320); g.bezierCurveTo(240, 296, 256, 270, 264, 214); g.bezierCurveTo(262, 184, 246, 174, 216, 168); g.fill();
  g.fillRect(178, 140, 30, 40); g.beginPath(); g.ellipse(193, 112, 30, 40, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(162, 112); g.bezierCurveTo(150, 58, 196, 40, 226, 62); g.bezierCurveTo(238, 78, 228, 98, 222, 104); g.bezierCurveTo(206, 82, 178, 84, 162, 112); g.fill();
  limb(g, [[248, 204], [282, 270], [240, 206], [224, 172]], 38, 19); g.save(); g.translate(222, 160); g.rotate(-.5); g.fillRect(-5, -8, 10, 44); g.beginPath(); g.arc(0, -14, 11, 0, TAU); g.fill(); g.restore();
  if (p === 0) { limb(g, [[138, 204], [104, 280], [116, 352]], 38, 20); hand(g, 118, 362, PI - .1, 1.05); } else if (p === 1) { limb(g, [[138, 206], [86, 226], [34, 190]], 38, 19); hand(g, 28, 184, -.95, 1.15); } else { limb(g, [[138, 204], [92, 146], [84, 66]], 38, 19); hand(g, 84, 60, -.05, 1.2); } }, ['#fff2cf', '#ffd694', '#46b3b0', '#1b6472'], ['#0c2434', '#071a27', '#04121b'], 5), p * 384, 0);
  c.fillStyle = '#ffcf63'; const o = p * 384; c.beginPath(); c.moveTo(o + 193, 178); c.lineTo(o + 174, 168); c.lineTo(o + 174, 190); c.closePath(); c.fill(); c.beginPath(); c.moveTo(o + 193, 178); c.lineTo(o + 212, 168); c.lineTo(o + 212, 190); c.closePath(); c.fill(); } })); }
function makeBeam(o, len, wide, col) { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: S.uT, uC: { value: C(col) }, uA: { value: 0 } }, vertexShader: `varying vec2 vUv;varying vec3 vN,vV,vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vN=normalMatrix*normal;vV=-v.xyz;gl_Position=projectionMatrix*v;}`, fragmentShader: `${HZ}uniform float uA,uT;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vV,vW;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.7);gl_FragColor=vec4(uC,f*uA*pow(1.-vUv.y,1.25)*(.55+.8*nn(vW.xy*.4+vec2(uT*.25,-uT*.1))));}` });
  const g = new T.CylinderGeometry(1, .05, 1, 26, 1, true); g.translate(0, .5, 0); const q = new T.Mesh(g, m); q.scale.set(wide, len, wide); q.position.copy(o); q.frustumCulled = false; q.renderOrder = 7; const lens = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: C(col), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); lens.position.copy(o); Z.g.add(q, lens); return { q, m, lens, o, a: 0, ta: 0, dir: V(0, 1, 0), tgt: V(0, 1, 0), wide }; }
function buildShow() {
  Z = { g: new T.Group(), mode: 'off', beams: [], cheer: 0, hot: 0, on: { value: 0 }, num: { value: null }, numA: { value: 0 }, uHot: { value: 0 }, uCheer: { value: 0 }, uUp: { value: 0 }, uJ0: { value: 1e6 }, uJ1: { value: 1e6 }, uC0: { value: 1e6 }, focus: V(0, 0, 0) }; scene.add(Z.g);
  /* прожекторлар: 8 шатырда, 4 аспанға */
  const K = ['#ffd58a', '#58f0e2', '#ff7d92', '#fff1d0']; [[-14, 7], [-9, 7], [-4.7, 12.4], [-1.6, 12.4], [1.6, 12.4], [4.7, 12.4], [9, 7], [14, 7]].forEach(([x, y], i) => Z.beams.push(Object.assign(makeBeam(V(x, y, -14.3), 25, 1.55, K[[0, 1, 2, 3, 3, 2, 1, 0][i]]), { roof: true, i }))); [-25, -17.6, 17.6, 25].forEach((x, i) => Z.beams.push(Object.assign(makeBeam(V(x, 1, -25), 62, 3.6, K[[1, 0, 0, 1][i]]), { sky: true, i })));
  /* порталдағы LED экран */
  Z.nums = {}; for (const n of '123') Z.nums[n] = tex(cv(512, 512, g => { g.fillStyle = '#fff'; glyph(g, n, 256, 436, 360); }));
  Z.led = new T.Mesh(new T.PlaneGeometry(6.6, 9.2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: S.uT, uBeat: S.uBeat, uOn: Z.on, uNumA: Z.numA, uNum: Z.num, uHot: Z.uHot }, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `${HZ}uniform float uT,uBeat,uOn,uNumA,uHot;uniform sampler2D uNum;varying vec2 vUv;void main(){vec2 p=(vUv-vec2(.5,.50))*vec2(6.6,9.2);float s=.35*sin(uT*.27);mat2 r=mat2(cos(s),-sin(s),sin(s),cos(s));float m=sm(r*p)+.03;float z=log(m)*1.9-uT*(.5+.9*uHot);float b=fract(z),w=mod(floor(z),4.);
    vec3 T1=vec3(.05,.60,.58),D=vec3(.015,.07,.13),G=vec3(1.,.70,.28),R=vec3(.78,.09,.21);vec3 c=w<1.?T1:(w<2.?D:(w<3.?G:R));c*=smoothstep(0.,.07,b)*smoothstep(1.,.88,b)*(.30+.75*b)*(.55+.55*uHot+1.0*uBeat);vec2 d=fract(vUv*vec2(66.,92.))-.5;c*=.66+.62*smoothstep(.6,.15,length(d));c+=G*exp(-m*1.5)*(.25+.9*uBeat+.6*uHot);
    vec2 q=p/6.4+.5;float n=texture2D(uNum,q).a*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);c=mix(c*(1.-.82*uNumA),vec3(1.,.95,.80)*(1.15+.6*uBeat),n*uNumA);gl_FragColor=vec4(c,uOn);}` })); Z.led.position.set(0, 4.6, -16.82); Z.g.add(Z.led);
  /* жарық еден: сегіз қырлы жұлдыз алаң */
  const fl = new T.ShapeGeometry(starShape(8.2, .80)); fl.rotateX(-PI / 2); Z.floor = new T.Mesh(fl, new T.ShaderMaterial({ transparent: true, uniforms: { uT: S.uT, uBeat: S.uBeat, uOn: { value: 0 }, uHot: Z.uHot }, vertexShader: `varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `${HZ}uniform float uT,uBeat,uOn,uHot;varying vec2 vP;void main(){float m=sm(vP);vec3 c=vec3(.012,.045,.085);float k=fract(m*.62-uT*(.35+.5*uHot));float ln=smoothstep(.10,.0,abs(k-.5));vec3 a=mod(floor(m*.62-uT*(.35+.5*uHot)),2.)<1.?vec3(1.,.70,.28):vec3(.10,.85,.80);c+=a*ln*(.30+.9*uHot+1.1*uBeat);c+=vec3(1.,.76,.36)*smoothstep(.16,.0,abs(m-6.35))*(1.1+.8*uBeat);vec2 g=abs(fract(vP*1.1)-.5);c+=vec3(.05,.25,.30)*smoothstep(.485,.5,max(g.x,g.y))*.6;gl_FragColor=vec4(c,uOn*smoothstep(6.62,6.52,m));}` })); Z.floor.position.set(0, .07, .2); Z.floor.scale.setScalar(.92); Z.g.add(Z.floor);
  /* көрермен */
  const cg = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1.12, 1.68, 1, 2), pp = pl.attributes.position, pu = pl.attributes.uv; for (let i = 0; i < 6; i++) if (pp.getY(i) < .1) { const low = pp.getY(i) < -.1; pp.setY(i, low ? -3.4 : -.84); pu.setY(i, low ? .004 : .01); }
  cg.index = pl.index; cg.setAttribute('position', pp); cg.setAttribute('uv', pu); const P = [], Q = []; for (const [z, y, n, sp] of [[8.0, .52, 21, .86], [9.2, .70, 19, .84], [10.4, .92, 17, .82]]) for (let i = 0; i < n; i++) { P.push((i - (n - 1) / 2) * sp + rr(-.16, .16), y + rr(-.10, .08), z + rr(-.2, .2)); Q.push(rnd(), Math.floor(rnd() * 4), .2 + rnd() * 1.5, rnd() < .5 ? -1 : 1); }
  cg.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(P), 3)); cg.setAttribute('aQ', new T.InstancedBufferAttribute(new Float32Array(Q), 4)); cg.instanceCount = P.length / 3;
  Z.crowd = new T.Mesh(cg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: S.uT, uBeat: S.uBeat, uCheer: Z.uCheer, uUp: Z.uUp, uHot: Z.uHot, uM: { value: crowdTex() } }, vertexShader: `attribute vec3 aP;attribute vec4 aQ;uniform float uT,uBeat,uCheer,uUp;varying vec2 vUv;void main(){float c=step(aQ.z,uCheer);float x=aQ.w>0.?uv.x:1.-uv.x;vUv=vec2((aQ.y+.004+x*.992)*.25,(uv.y*.996+.002+1.-c)*.5);float b=c*abs(sin(uT*6.7+aQ.x*1.4))*.09+(1.-c)*sin(uT*1.4+aQ.x*40.)*.015+uBeat*.04;vec3 p=aP+position;p.x+=sin(uT*(.7+c*2.6)+aQ.x*30.)*(.02+.05*c)*(position.y+.84);p.y+=.84+b-(1.-uUp)*2.2;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `uniform sampler2D uM;uniform float uBeat,uHot;varying vec2 vUv;void main(){vec4 t=texture2D(uM,vUv);if(t.a<.3)discard;float ph=smoothstep(.93,.99,t.b)*step(t.r,.9);gl_FragColor=vec4(t.rgb*mix(.34+.42*uHot+.35*uBeat,1.2,ph),t.a);}` })); Z.crowd.frustumCulled = false; Z.crowd.renderOrder = 12; Z.g.add(Z.crowd);
  /* жүргізуші */
  { const g = new T.PlaneGeometry(1.62, 2.7); g.translate(0, 1.32, 0); Z.host = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { uM: { value: hostTex() }, uP: { value: 0 }, uK: { value: 0 }, uBeat: S.uBeat }, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform sampler2D uM;uniform float uP,uK,uBeat;varying vec2 vUv;void main(){vec4 t=texture2D(uM,vec2((vUv.x*.996+.002+uP)/3.,vUv.y));if(t.a<.35)discard;gl_FragColor=vec4(t.rgb*(.12+uK*(1.05+.35*uBeat)),t.a);}` })); Z.host.visible = false; Z.g.add(Z.host); Z.h = { x: 0, y: -3, z: 3.1, ty: -3, dir: 1, k: 0, tk: 0 }; }
  /* от фонтандары */
  { const O = [], A = [], X = [[-7.4, 1.6], [-5.9, -2.6], [5.9, -2.6], [7.4, 1.6], [-8.6, 5], [8.6, 5]]; for (let i = 0; i < 2100; i++) { const [x, z] = X[i % 6], a = rnd() * TAU, r = Math.pow(rnd(), .6) * 1.25, v = rr(8.5, 13.2); O.push(x, .1, z); A.push(Math.cos(a) * r, v, Math.sin(a) * r, rnd()); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(O, 3)); g.setAttribute('aV', new T.Float32BufferAttribute(A, 4));
    Z.jet = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: S.uT, uJ0: Z.uJ0, uJ1: Z.uJ1, uPx: { value: 900 } }, vertexShader: `attribute vec4 aV;uniform float uT,uJ0,uJ1,uPx;varying float vA;void main(){float L=1.25+.35*fract(aV.w*7.),k=fract(uT/L+aV.w),t=k*L,b=uT-t;vA=step(uJ0,b)*step(b,uJ1)*(1.-k*k);vec3 p=position+aV.xyz*(1.-exp(-1.1*t))/1.1;p.y-=4.4*t*t;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*.155*(1.15-.6*k)*step(.01,vA)/max(-v.z,.5);}`, fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5),k=smoothstep(.5,0.,d);gl_FragColor=vec4(mix(vec3(1.,.50,.14),vec3(1.,.90,.62),vA)*(1.+k),k*vA);}` })); Z.jet.frustumCulled = false; Z.jet.renderOrder = 8; Z.g.add(Z.jet); }
  /* конфетти */
  { const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); const O = [], A = [], B = [], D = [], KC = ['#ffcf63', '#22c3bb', '#d92b4b', '#fff3d8', '#f7a93b'].map(C); for (let i = 0; i < 900; i++) { const rain = i % 5 < 2, s = i % 2 ? 1 : -1, a = rr(.25, 1.2); if (rain) { O.push(rr(-11, 11), rr(9, 15), rr(-6, 8)); A.push(0, 0, 0); } else { O.push(s * 8.4, .4, rr(3, 5)); const v = rr(9, 24); A.push(-s * Math.cos(a) * v * .62, Math.sin(a) * v, rr(-7, 3)); } B.push(rain ? rr(.5, 26) : rr(0, .22) + (i % 7 === 0 ? 2.1 : 0), rr(3, 9), rnd() * 6.3, rain ? 1 : 0); const c = KC[i % 5]; D.push(c.r, c.g, c.b); }
    const ia = (n, a, k) => g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(a), k)); ia('aO', O, 3); ia('aV', A, 3); ia('aB', B, 4); ia('aC', D, 3); g.instanceCount = 900;
    Z.conf = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uT: S.uT, uC0: Z.uC0 }, vertexShader: `attribute vec3 aO,aV,aC;attribute vec4 aB;uniform float uT,uC0;varying vec3 vC;void main(){float t=uT-uC0-aB.x;if(t<0.||t>40.){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 p=aO+aV*(1.-exp(-1.7*t))/1.7;p.y-=1.45*(t-(1.-exp(-1.3*t))/1.3);p.x+=sin(t*1.9+aB.z)*.4;p.z+=cos(t*1.4+aB.z*2.)*.3;float g=step(p.y,.12);p.y=max(p.y,.12);float a=mix(t*aB.y+aB.z,1.5708,g),b=t*aB.y*.6*(1.-g)+aB.z;vec3 q=vec3(position.xy*vec2(.13,.22),0.),n=vec3(0.,0.,1.);float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);q=vec3(q.x,q.y*ca,q.y*sa);n=vec3(0.,-sa,ca);q=vec3(q.x*cb+q.z*sb,q.y,-q.x*sb+q.z*cb);n=vec3(n.z*sb,n.y,n.z*cb);vC=aC*(.42+.75*abs(dot(n,normalize(vec3(.3,.5,.8)))))+pow(abs(n.z),14.)*.35;q*=1.-smoothstep(36.,40.,t);gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`, fragmentShader: `varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}` })); Z.conf.frustumCulled = false; Z.g.add(Z.conf); }
  updaters.push(showStep);
}
function showStep(t, dt) {
  if (!Z || Z.mode === 'off') return; S.uBeat.value *= Math.exp(-dt * 7); const m = Z.mode, P2 = V(), k = Math.min(1, dt * (m === 'party' ? (Z.grid ? 9 : 5) : m === 'build' ? 6 : 3.2)), pt = Z.pat >> 1 & 3, sd = Z.pat & 1 ? 1 : -1;
  for (const b of Z.beams) { const i = b.i; let a = 0;
    if (m === 'build' && b.lv) b.lv += (.72 - b.lv) * Math.min(1, dt * 3.0);
    if (b.sky) { a = m === 'dark' ? (Z.blk ? 0 : .05) : m === 'party' ? .34 : m === 'build' ? b.lv * .42 : .20; const w = m === 'party' ? 1.15 : .42; b.tgt.set(Math.sin(t * w + i * 1.7) * .55 * (m === 'party' ? 1 : .8), 1, .10 + .12 * Math.cos(t * w * .7 + i)); }
    else { if (m === 'search') { P2.set(Math.sin(t * .72 + i * 2.1) * 9.5, .2 + 2.4 * Math.max(0, Math.sin(t * .53 + i * 1.3)), 3 + Math.cos(t * .61 + i * 1.9) * 6); a = i % 2 ? .52 : .30; } else if (m === 'focus') { P2.copy(Z.focus); P2.x += Math.sin(t * 2.2 + i) * .22; a = .38; } else if (m === 'dark') { P2.set((i - 3.5) * 2.4, 0, 7); a = 0; } else if (m === 'build') { const c = Z.conv; P2.set((i - 3.5) * lerp(2.5, .08, c), 0, lerp(3.2, .4, c)); a = b.lv * .66; }
      else if (Z.grid) { const x = i - 3.5; if (pt === 0) P2.set(x * 3.3 + sd * 1.2, 8.4, 6); else if (pt === 1) P2.set(-x * 2.5 + sd * 1.4, 4.6, 7); else if (pt === 2) P2.set(x * 1.5 + sd * 4.4, 1.0, 9); else P2.set(x * .18, 3.4 + sd * .3, 0); a = .23; } else { const h = .5 + .5 * Math.sin(t * 1.55 + i * .62); P2.set((i - 3.5) * lerp(1.1, 4.6, .5 + .5 * Math.sin(t * .9)), lerp(-1, 8.2, h), 7); a = .20; } b.tgt.copy(P2).sub(b.o); }
    b.dir.lerp(b.tgt.normalize(), k).normalize(); b.q.quaternion.setFromUnitVectors(V(0, 1, 0), b.dir); b.a += (a - b.a) * Math.min(1, dt * (m === 'dark' || m === 'party' || m === 'build' ? 18 : 4)); const v = b.a * (1 + S.uBeat.value * (m === 'party' ? .9 : .2)); b.m.uniforms.uA.value = v; b.lens.material.opacity = Math.min(1, v * 2); b.lens.scale.setScalar((b.sky ? 5 : 2.1) * (.6 + v)); }
  Z.uCheer.value += (Z.cheer - Z.uCheer.value) * Math.min(1, dt * 3.5); Z.uHot.value += (Z.hot - Z.uHot.value) * Math.min(1, dt * 6); Z.floor.material.uniforms.uOn.value += ((m === 'dark' ? (Z.blk ? 0 : .25) : m === 'build' ? .30 + .5 * Z.conv : .96) - Z.floor.material.uniforms.uOn.value) * Math.min(1, dt * 5);
  { const h = Z.h, u = Z.host.material.uniforms, H0 = Z.host; h.y += (h.ty - h.y) * Math.min(1, dt * 5.5); h.k += (h.tk - h.k) * Math.min(1, dt * 7); H0.visible = h.y > -2.6 && W / H > .8; H0.position.set(h.x, h.y + (m === 'party' ? Math.abs(Math.sin(t * 6.7)) * .13 : Math.sin(t * 1.6) * .012), h.z); const f = h.flip ? Math.min(1, (t - h.flip) / .28) : 1; H0.scale.set(h.dir * (f < 1 ? Math.max(.06, Math.abs(1 - 2 * f)) : 1), 1 + S.uBeat.value * .02, 1); if (f >= .5 && h.np !== undefined) { u.uP.value = h.np; h.dir = h.nd; h.np = undefined; } if (f >= 1) h.flip = 0; u.uK.value = h.k; }
  S.uSpA.value += (Z.sp - S.uSpA.value) * Math.min(1, dt * 6); S.uSpP.value.lerp(Z.focus, Math.min(1, dt * 7));
  if (orbit && t > orbit) { const u = t - orbit, e = ss(0, 5, u); cr.pos.x = Math.sin(u * .21) * 3.4 * e; cr.pos.y = 3.2 + (1 - Math.cos(u * .17)) * .45 * e; cr.pos.z = 14.2 + (1 - Math.cos(u * .21)) * .35; }
}
const pose = (p, d, flip = true) => { const h = Z.h; if (flip) { h.np = p; h.nd = d; h.flip = clock(); } else { Z.host.material.uniforms.uP.value = p; h.dir = d; h.flip = 0; h.np = undefined; } };
const showApi = {
  /* шам сөніп, көрермен отырады */
  begin() { if (!ok) return; if (!Z) buildShow(); orbit = 0; Object.assign(Z, { mode: 'search', cheer: 0, hot: 0, sp: 0, grid: false, pat: 0, conv: 0, blk: false }); Object.assign(Z.h, { x: 0, y: -3, ty: -3, z: 3.1, k: 0, tk: 0 }); pose(0, 1, false); Z.focus.set(0, 0, 3); Z.g.visible = true; Z.uJ0.value = Z.uJ1.value = 1e6; Z.uC0.value = 1e6; Z.on.value = Z.numA.value = 0; Z.num.value = Z.nums['3']; Z.jet.material.uniforms.uPx.value = rt.height * 1.5; Z.uUp.value = 0; const p0 = S.uPow.value; tween(.75, k => { S.uPow.value = k < .12 ? p0 * .35 : k < .24 ? p0 * .9 : k < .34 ? .2 : k < .46 ? .6 : k < .55 ? .1 : 0; }, x => x); tween(1.6, k => { Z.uUp.value = k; }); go('show0', 1.5).then(() => { if (Z.mode === 'search') go('show1', 4.5, x => x); }); },
  /* жүргізуші сахна астынан көтеріледі, артында LED экран жанады */
  host() { if (!ok) return; Z.h.ty = 0; Z.h.tk = 1; Z.sp = .5; Z.cheer = .7; tween(.7, k => { if (Z.mode === 'search') Z.on.value = k * .85; }); setTimeout(() => Z.mode === 'search' && pose(2, 1), 900); },
  /* 3- және 2-орын: экрандағы сан, барлық прожектор бір нүктеге */
  place(n, i) { if (!ok) return; const s = pod.s[i]; Z.mode = 'focus'; Z.focus.set(s.x, 1.2, .3); Z.sp = .95; Z.h.x = -Math.sign(s.x || 1) * .55; Z.h.ty = 0; Z.h.tk = .9; pose(1, s.x > 0 ? -1 : 1); Z.num.value = Z.nums[Math.min(3, n)]; tween(.5, k => { Z.on.value = Math.max(Z.on.value, k * .95); Z.numA.value = k; }); ST.showP = { p: [s.x * .45, 2.7, 15.4], l: [s.x * .52, 3.2, -1], f: 33, dim: .22, b: .78 }; go('showP', 1.6); Z.cheer = .1; },
  clap() { if (ok) Z.cheer = .55; },
  /* толық қараңғылық: тек «1» дүрсілдеп тұрады */
  dark() { if (!ok) return; Z.mode = 'dark'; Z.blk = false; Z.cheer = 0; Z.sp = 0; Z.h.ty = -3; Z.h.tk = 0; Z.num.value = Z.nums['1']; const a0 = Z.on.value; tween(.35, k => { Z.on.value = lerp(a0, .55, k); Z.numA.value = 1; }); pod.s.forEach(s => { const u = s.beam.material.uniforms.uA, v = u.value; if (v) tween(.3, k => { u.value = v * (1 - k); }); }); go('show2', 3.4, x => x * x); },
  pulse(v = 1) { S.uBeat.value = Math.max(S.uBeat.value, v); }, off() { if (ok) { Z.on.value = 0; } },
  /* ән кіріспесі: үрмелі аспаптың әр соққысында тағы бір шам жанады, жүргізуші шығады, сосын бар жарық ортаға жиналады */
  build() { if (!ok) return; Z.mode = 'build'; Z.lit = 0; Z.conv = 0; Z.beams.forEach(b => { b.lv = 0; }); },
  accent(v = 1) { if (!ok) return; const n = Z.lit++, R8 = [0, 7, 1, 6, 2, 5, 3, 4]; if (n < 8) Z.beams[R8[n]].lv = 1.7; else if (n < 12) Z.beams[[8, 11, 9, 10][n - 8]].lv = 1.6; if (v > .85) Z.beams.forEach(b => { if (b.lv) b.lv = 1.5; }); S.uBeat.value = Math.max(S.uBeat.value, v); Z.on.value = Math.min(.95, .55 + n * .025); S.uPow.value = Math.min(.42, n * .022); },
  enter() { if (!ok) return; Object.assign(Z.h, { x: -2.35, y: -3, ty: 0, z: 2.9, k: .2, tk: 1 }); pose(0, 1, false); Z.focus.set(-2.35, .6, 2.9); Z.sp = .7; }, point(p, d = 1) { if (ok) pose(p, d); },
  gather(sec) { if (!ok) return; Z.cheer = .5; Z.hot = .35; Z.focus.set(0, .2, .3); Z.sp = 1; tween(sec, k => { Z.conv = k; }); },
  strobe(n) { if (!ok) return; Z.beams.forEach(b => { b.lv = b.sky ? 1.3 : (b.i < 4) === !(n & 1) ? 2.5 : .12; }); S.uBeat.value = 1.15; shake = Math.max(shake, .07 + n * .03); Z.cheer = .75; },
  black() { if (!ok) return; Z.mode = 'dark'; Z.blk = true; Z.beams.forEach(b => { b.lv = b.a = 0; }); Z.floor.material.uniforms.uOn.value = Z.uHot.value = 0; Z.on.value = S.uPow.value = S.uBeat.value = 0; Z.sp = S.uSpA.value = 0; Z.cheer = 0; Z.h.ty = Z.h.y = -3; Z.h.k = Z.h.tk = 0; S.uDim.value = .015; },
  beat(n, v) { if (!ok) return; Z.pat = n; S.uBeat.value = Math.max(S.uBeat.value, v); }, cut, confetti() { if (ok && S.uT.value - Z.uC0.value > 9) Z.uC0.value = clock(); },
  home() { if (!ok) return; cut('podiumEnd', .1); orbit = clock() + .15; },
  /* ән соққан сәт */
  hit(grid = false, sec = 2.3) { if (!ok) return; Z.mode = 'party'; Z.grid = grid; Z.blk = false; Z.pat = 0; Z.cheer = 1; Z.hot = 1; Z.sp = .35; Z.focus.set(0, 1, .5); Object.assign(Z.h, { x: pod.s.length > 3 ? -7.7 : -6.5, y: 0, ty: 0, z: 2.4, k: 1, tk: 1 }); pose(2, -1, false); Z.on.value = .96; Z.numA.value = 0; flash = [1.5, 1.35, 1.05]; shake = .5; S.uBeat.value = 1.4; S.uPow.value = 1.7; S.uDim.value = 1; tween(1.6, k => { S.uPow.value = lerp(1.7, 1, k); }); const n = clock(); Z.uJ0.value = n; Z.uJ1.value = n + 5; Z.uC0.value = n + .12; pod.s.forEach(s => { if (s.up) s.beam.material.uniforms.uA.value = 1; });
    /* камера атылып шыққан пьедесталдың дәл алдынан кері лақтырылады */
    const id = ++camTween, a = V(0, 2.45, 7.3), b = V(...ST.podiumEnd.p), c = V(0, 1.9, -1), d = V(...ST.podiumEnd.l), f0 = fitFov(66, .78), f1 = fitFov(ST.podiumEnd.f, ST.podiumEnd.b), dm = ST.podiumEnd.dim; station = 'podiumEnd'; cr.pos.copy(a); cr.look.copy(c); cr.fov = f0; cr.roll = 0; orbit = 0;
    tween(sec, k => { if (id !== camTween) return; cr.pos.lerpVectors(a, b, k); cr.pos.y += Math.sin(k * PI) * .45; cr.look.lerpVectors(c, d, k); cr.fov = lerp(f0, f1, k); S.uDim.value = lerp(1, dm, k); }, outExpo).then(() => { if (id === camTween) orbit = clock() + .1; }); },
  jets(sec) { if (ok) { const n = clock(); Z.uJ0.value = n; Z.uJ1.value = n + sec; } },
  end() { orbit = 0; if (!ok || !Z) return; Z.mode = 'off'; Z.g.visible = false; S.uPow.value = 1; S.uSpA.value = 0; S.uBeat.value = 0; } };
const FCOL = ['#ffd27a', '#4ff0dc', '#ff6f82', '#cfeaff', '#ffb0c0', '#9df5c8'];
let fw = 0; function fireworks(sec) { fw = clock() + sec; }
function fire(k = 1) { if (!ok) return; const sh = ['star', 'moon', 'sphere', 'star'][Math.floor(Math.random() * 4)], c = FCOL[Math.floor(Math.random() * 6)], x = (Math.random() - .5) * 30, y = 9 + Math.random() * 8; burst({ pos: V(x, y, -12 - Math.random() * 8), n: 460, shape: sh, col: c, spd: 11 + Math.random() * 6, life: 2.6, size: .42, grav: 1 }); const q = C(c); flash = [q.r * .5, q.g * .5, q.b * .5]; World.onFire && World.onFire(k); }
let fwNext = 0; updaters.push(t => { if (t < fw && t > fwNext) { fwNext = t + .28 + Math.random() * .45; fire(); } });
let flash = [0, 0, 0];

/* ───── соңғы өңдеу (bloom, түс, виньетка) ───── */
let rt, bl = [], qs, qc, qm = {};
function makePost() {
  qs = new T.Scene(); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; qs.add(q); const v = `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`; const mk = (f, uf) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: uf, vertexShader: v, fragmentShader: f });
  qm.br = mk(`uniform sampler2D a;varying vec2 u;void main(){vec3 c=min(texture2D(a,u).rgb,vec3(4.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.78,1.35,l),1.);}`, { a: { value: null } });
  qm.bl = mk(`uniform sampler2D a;uniform vec2 d;varying vec2 u;void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+d*1.385).rgb+texture2D(a,u-d*1.385).rgb)*.316;c+=(texture2D(a,u+d*3.231).rgb+texture2D(a,u-d*3.231).rgb)*.0702;gl_FragColor=vec4(c,1.);}`, { a: { value: null }, d: { value: new T.Vector2() } });
  qm.co = mk(`uniform sampler2D a,b,c;uniform float t,as;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}void main(){vec3 x=texture2D(a,u).rgb;x+=texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.75;x=mix(x,1.-exp(-x*1.05),smoothstep(.55,1.5,max(x.r,max(x.g,x.b))));vec2 p=(u-.5)*vec2(min(as,1.8),1.);x*=1.-.42*smoothstep(.45,1.12,length(p));x=mix(x,x*x*(3.-2.*x),.38);x=mix(vec3(dot(x,vec3(.3,.59,.11))),x,1.12);x+=(h(u+fract(t))-.5)*.022;gl_FragColor=vec4(x,1.);}`, { a: { value: null }, b: { value: null }, c: { value: null }, t: { value: 0 }, as: { value: 1 } });
  qm.q = q;
}
function pass(m, to, set) { for (const k in set) m.uniforms[k].value = set[k]; qm.q.material = m; R.setRenderTarget(to); R.render(qs, qc); }
function resize() {
  W = innerWidth; H = innerHeight; if (!ok) return; const pr = Math.min(devicePixelRatio || 1, 1.75) * quality; R.setPixelRatio(1); const w = Math.max(2, Math.round(W * pr)), h = Math.max(2, Math.round(H * pr)); R.setSize(w, h, false); [rt, ...bl].forEach(x => x && x.dispose()); const hf = { type: T.HalfFloatType, depthBuffer: false };
  rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: quality > .8 ? 4 : 0 }); bl = [4, 4, 12, 12].map(k => new T.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), hf));
  cam.aspect = W / H; const px = h * 1.0; snowPts.material.uniforms.uPx.value = px * 1.35; M.garland.uniforms.uPx.value = px * 1.2; M.globeSnow.uniforms.uPx.value = px * 1.6; morph.material.uniforms.uPx.value = px * 1.6; if (Z) Z.jet.material.uniforms.uPx.value = h * 1.5; if (introT0 === null && ST[station]) { cr.fov = fitFov(ST[station].f, ST[station].b); }
}
let mx = 0, my = 0, sx = 0, sy = 0, slow = 0, frames = 0;
function step(now) {
  const dt = Math.min(.1, Math.max(0, now - last)); last = now; S.uT.value = now;
  if (introT0 !== null) { const t = now - introT0; introAt(Math.min(t, INTRO_END), true); if (t >= INTRO_END) { introT0 = null; introCb && introCb(); } }
  const done = []; tweens = tweens.filter(w => { const k = (now - w.t0) / w.dur; if (k < 0) return true; w.f(k >= 1 ? w.ease(1) : w.ease(k), k); if (k >= 1) { done.push(w); return false; } return true; }); done.forEach(w => w.r());
  updaters.forEach(f => f(now, dt)); if (powWas !== S.uPow.value) { powWas = S.uPow.value; GL.forEach(g => g.m.color.copy(g.c).multiplyScalar(Math.max(g.f || 0, Math.min(1.25, powWas)))); } for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i], a = now - b.t0; b.m.uniforms.uA.value = a; if (a > b.life) { scene.remove(b.o); b.o.geometry.dispose(); b.m.dispose(); bursts.splice(i, 1); } }
  if (introT0 === null) { flash = flash.map(v => v * Math.exp(-dt * 4)); S.uFlash.value.setRGB(...flash); }
  if (pod) pod.s.forEach((s, i) => { if (s.spin && now - s.spin > 1) s.m.rotation.y = Math.sin((now - s.spin - 1) * .9 + i) * .42; });
  M.portal.uniforms.uEk.value = 1.1 + .06 * Math.sin(now * 3.1) + .04 * Math.sin(now * 7.7); shake *= Math.exp(-dt * 6.5); sx += (mx - sx) * Math.min(1, dt * 2.5); sy += (my - sy) * Math.min(1, dt * 2.5);
  const far = cr.pos.distanceTo(cr.look) * .022; cam.position.copy(cr.pos); cam.position.x += sx * far + Math.sin(now * .23) * far * .5 + (Math.random() - .5) * shake; cam.position.y += -sy * far * .6 + Math.sin(now * .31) * far * .22 + (Math.random() - .5) * shake; cam.fov = cr.fov; cam.up.set(Math.sin(cr.roll), Math.cos(cr.roll), 0); cam.lookAt(cr.look); cam.updateProjectionMatrix();
}
function render() { R.setRenderTarget(rt); R.render(scene, cam); const s = (k, o) => new T.Vector2(o[0] / bl[k].width, o[1] / bl[k].height); pass(qm.br, bl[0], { a: rt.texture }); pass(qm.bl, bl[1], { a: bl[0].texture, d: s(0, [1, 0]) }); pass(qm.bl, bl[0], { a: bl[1].texture, d: s(0, [0, 1]) }); pass(qm.bl, bl[3], { a: bl[0].texture, d: s(2, [1.4, 0]) }); pass(qm.bl, bl[2], { a: bl[3].texture, d: s(2, [0, 1.4]) }); pass(qm.bl, bl[3], { a: bl[2].texture, d: s(2, [2.2, 0]) }); pass(qm.bl, bl[2], { a: bl[3].texture, d: s(2, [0, 2.2]) }); pass(qm.co, null, { a: rt.texture, b: bl[0].texture, c: bl[2].texture, t: S.uT.value % 7, as: W / H }); }
function loop() { requestAnimationFrame(loop); if (paused || vt !== null) return; const now = clock(), d = now - last; if (document.hidden) { last = now; return; } step(now); render(); if (++frames > 4 && d < 2) { slow = frames < 7 ? d : slow * .92 + d * .08; if (quality > .4 && ((frames > 12 && slow > .1) || (frames > 70 && slow > 1 / 27))) { quality *= slow > .1 ? .62 : .78; frames = 0; resize(); } } World.onFrame && World.onFrame(); }

function init(canvas) {
  try {
    R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); if (!R.capabilities.isWebGL2) throw 0; scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, .1, 260);
    glowTex = tex(cv(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.38)'); q.addColorStop(.6, 'rgba(255,255,255,.08)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
    buildSky(); buildGround(); buildMadrasa(); buildTrees(); buildLanterns(); buildMoon(); buildLogo(); makeSnow(1700); makePost(); ok = true; resize(); introAt(0, false); addEventListener('resize', resize); addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }); last = clock(); loop();
  } catch (e) { console.warn('WebGL жоқ, жеңіл фонмен жұмыс істейді', e); ok = false; document.documentElement.classList.add('no-gl'); setInterval(() => { const n = clock(); const d = []; tweens = tweens.filter(w => { const k = (n - w.t0) / w.dur; if (k >= 1) { d.push(w); return false; } return true; }); d.forEach(w => w.r()); World.onFrame && World.onFrame(); }, 50); }
  return ok;
}
return { init, show: showApi, go, dive, burst, fireworks, fire, buildPodium, clearPodium, risePodium, podiumAnchors, HIT, INTRO_END, V, tween, S,
  get ok() { return ok; }, get introTime() { return introT0 === null ? null : clock() - introT0; },
  intro(cb) { introCb = cb; introLast = 0; S.uNight.value = 1; station = 'title'; if (!ok) { setTimeout(cb, 300); return; } introT0 = clock(); }, skipIntro() { if (introT0 !== null) introT0 = clock() - INTRO_END; }, shake(v) { shake = Math.max(shake, v); },
  debug: { set vt(v) { vt = v; }, get vt() { return vt; }, step(dt) { vt += dt; step(vt); }, render, get cr() { return cr; }, quality(q) { quality = q; resize(); } } };
})();
