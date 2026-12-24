// The 3D stage: builds sets and items once, shows what a FrameSpec names, lights it, draws the hero's card and hands the picture to post.
import * as THREE from 'three';
import { CARD, type Actor, type Cam, type FrameSpec, type HeroSpec, type ItemBuilder, type ItemHandle, type Pal, type Proj, type SetBuilder, type SetHandle, type SetLight, type V2, type V3 } from '../types';
import { canvasTex, mat } from '../lib/tex';
import { Card, HERO_SIZE, makeTexture, type LampAt } from './card';
import { CrowdLayer, type CrowdMod } from './crowd';
import { FxLayer } from './fx';
import { Mirror } from './mirror';
import { Post } from './post';

export interface HeroMod { draw: (s: Partial<HeroSpec>) => HTMLCanvasElement; key: (s: any) => string; poses?: Record<string, any> }
export interface StageOpts {
  scale?: number; samples?: number; post?: boolean; dof?: boolean; shadowSize?: number;
  sets: Record<string, SetBuilder>; items: Record<string, ItemBuilder>; hero?: HeroMod | null; crowd?: CrowdMod | null;
}

interface SetState {
  h: SetHandle; scene: THREE.Scene; hemi: THREE.HemisphereLight; lights: THREE.Light[]; extra: THREE.PointLight[]; floors: THREE.Mesh[]; shadow: number;
}
interface PropState { holder: THREE.Group; inner: THREE.Group; item: ItemHandle; bbox: THREE.Box3; pool: THREE.Mesh }

const poolTex = (round: boolean) => canvasTex(round ? 'pool:round' : 'pool:rect', 128, 128, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);      // three reads an alpha map from green
  if (round) {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 8; i++) { const u = i / 8, v = Math.round(255 * Math.pow(1 - u * u, 1.6)); r.addColorStop(u, `rgb(${v},${v},${v})`); }
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  } else {
    g.shadowColor = '#fff'; g.shadowBlur = 16; g.shadowOffsetX = 200; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(20 - 200, 20, 88, 88, 24); g.fill();
  }
}, { srgb: false });
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function makePool(round: boolean, opacity: number) {
  const m = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ color: '#1A0E38', alphaMap: poolTex(round), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = -1;
  return m;
}

/** a plain silhouette of his size, for when src/hero is not there yet */
export function standinCanvas(res = 3) {
  const cv = document.createElement('canvas'); cv.width = CARD.W * res; cv.height = CARD.H * res;
  const g = cv.getContext('2d')!;
  g.scale(res, res); g.translate(CARD.OX, CARD.H - CARD.OY); g.scale(1, -1);
  g.lineJoin = g.lineCap = 'round';
  const limb = (a: V2, b: V2, col: string) => { for (const [w, c] of [[34, '#160C0E'], [24, col]] as [number, string][]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } };
  limb([-28, 96], [-34, 14], '#3d4a7a'); limb([28, 96], [34, 14], '#3d4a7a'); limb([-48, 168], [-76, 92], '#e8a33c'); limb([48, 168], [76, 92], '#e8a33c');
  const blob = (x: number, y: number, rx: number, ry: number, c: string) => { g.fillStyle = c; g.strokeStyle = '#160C0E'; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.stroke(); };
  blob(0, 135, 58, 62, '#e8a33c'); blob(0, 300, 92, 76, '#241820'); blob(0, 258, 72, 70, '#FDEFE2');
  g.fillStyle = '#160C0E'; for (const x of [-26, 26]) { g.beginPath(); g.ellipse(x, 256, 7, 9, 0, 0, 7); g.fill(); }
  return cv;
}

export class Stage {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 300);
  proj: Proj;
  timing: ((n: string) => void) | null = null;
  private sw: number; private sh: number;
  private rt: THREE.WebGLRenderTarget; private post: Post; private mirror: Mirror;
  private sets = new Map<string, SetState>();
  private props = new Map<string, PropState>();
  private cards = new Map<string, Card>();
  private tex = new Map<string, { t: THREE.Texture; bounds: [number, number, number, number]; used: number }>();
  private pools = new Map<string, THREE.Mesh>();
  private layer = new THREE.Group();
  private fx = new FxLayer();
  private crowd: CrowdLayer;
  renders = 0;                          // how many 3D pictures were really drawn
  private frameNo = 0;
  private lastSig = '';
  private boxes = new Map<string, THREE.Vector3[]>();
  private centres = new Map<string, THREE.Vector3>();
  private standin: HTMLCanvasElement | null = null;
  private warned = new Set<string>();

  constructor(canvas: HTMLCanvasElement, private w: number, private h: number, private o: StageOpts) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(w, h, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NoToneMapping;
    const s = o.scale ?? 1;
    this.sw = Math.max(2, Math.round(w * s / 2) * 2); this.sh = Math.max(2, Math.round(h * s / 2) * 2);
    this.rt = new THREE.WebGLRenderTarget(this.sw, this.sh, { type: THREE.HalfFloatType, samples: o.samples ?? 4, depthTexture: new THREE.DepthTexture(this.sw, this.sh), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.post = new Post(r, w, h, this.sw, this.sh);
    this.mirror = new Mirror(this.sw >> 1, this.sh >> 1);
    this.crowd = new CrowdLayer(o.crowd ?? null, o.hero?.draw ?? null, makePool(true, 0.5).material as THREE.Material);
    this.layer.add(this.fx.group, this.crowd.group);
    this.camera.aspect = w / h;
    this.proj = { point: at => this.point(at), box: id => this.boxOf(id) };
  }

  private warn(msg: string) { if (!this.warned.has(msg)) { this.warned.add(msg); console.warn(msg); } }

  private getSet(name: string): SetState {
    let s = this.sets.get(name);
    if (s) return s;
    const build = this.o.sets[name];
    if (!build) throw new Error(`set "${name}" is not available (src/sets/${name}.ts missing or broken)`);
    const h = build();
    const scene = new THREE.Scene();
    scene.add(h.root);
    const hemi = new THREE.HemisphereLight(h.pal.hemiTop, h.pal.hemiBot, h.pal.hemi);
    scene.add(hemi);
    const defs = h.lights.slice(0, 3);
    if (h.lights.length > 3) this.warn(`set ${name}: only the first 3 lights are real lights`);
    let shadow = defs.findIndex(l => l.shadow);
    if (shadow < 0) shadow = defs.findIndex(l => l.target);
    if (shadow < 0 && defs.length) shadow = 0;
    const lights = defs.map((d, i) => {
      const l = d.target ? new THREE.SpotLight('#fff', 1, 0, d.angle ?? 0.9, d.pen ?? 0.6, 2) : new THREE.PointLight('#fff', 1, 0, 2);
      scene.add(l);
      if (l instanceof THREE.SpotLight) scene.add(l.target);
      if (i === shadow) {
        l.castShadow = true;
        const sz = d.sh?.size ?? (this.o.shadowSize ?? 1024) / (d.target ? 1 : 2);
        l.shadow!.mapSize.set(sz, sz);
        l.shadow!.bias = -0.0003; l.shadow!.normalBias = d.sh?.nb ?? 0.007;
        if (d.sh?.focus && l instanceof THREE.SpotLight) l.shadow.focus = d.sh.focus;
        const cam = l.shadow!.camera as THREE.PerspectiveCamera;
        cam.near = d.sh?.near ?? 0.15; cam.far = d.sh?.far ?? 60;
      }
      return l;
    });
    const floors: THREE.Mesh[] = [];
    if (h.mirror) h.root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const list = Array.isArray(m.material) ? m.material : [m.material];
      if (list.some(x => h.mirror!.names.includes(x.name))) { floors.push(m); list.forEach(x => { if (h.mirror!.names.includes(x.name)) this.mirror.patch(x); }); }
    });
    s = { h, scene, hemi, lights, extra: [], floors, shadow };
    this.sets.set(name, s);
    return s;
  }

  private getProp(id: string, item: string): PropState {
    const key = `${item}:${id}`;
    let p = this.props.get(key);
    if (p) return p;
    const build = this.o.items[item];
    let h: ItemHandle;
    if (build) h = build();
    else {
      this.warn(`item "${item}" is not available: drawn as a pink block`);
      const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.1).translate(0, 0.025, 0), mat('missing', { color: '#ff3fa4' })));
      h = { root };
    }
    const holder = new THREE.Group(), inner = new THREE.Group();
    inner.add(h.root); holder.add(inner);
    p = { holder, inner, item: h, bbox: new THREE.Box3(), pool: makePool(false, 0.75) };
    this.props.set(key, p);
    this.layer.add(holder, p.pool);
    return p;
  }

  private heroTex(spec: HeroSpec, dist: number, s: number) {
    let spec2: any = spec, key: string;
    if (this.o.hero) {
      if (!spec.res) {
        const px = HERO_SIZE.H * s / (2 * dist * Math.tan(this.camera.fov * Math.PI / 360)) * this.h;
        spec2 = { ...spec, res: Math.min(5, Math.max(2, Math.ceil(px / CARD.H))) };
      }
      key = this.o.hero.key(spec2) + '|' + spec2.res;
    } else key = 'standin';
    let e = this.tex.get(key);
    if (!e) {
      const cv = this.o.hero ? this.o.hero.draw(spec2) : (this.standin ??= standinCanvas());
      // where the paint is, for proj.box
      const sm = document.createElement('canvas'); sm.width = 105; sm.height = 115;
      const g = sm.getContext('2d', { willReadFrequently: true })!; g.drawImage(cv, 0, 0, 105, 115);
      const d = g.getImageData(0, 0, 105, 115).data;
      let x0 = 105, x1 = 0, y0 = 115, y1 = 0;
      for (let y = 0; y < 115; y++) for (let x = 0; x < 105; x++) if (d[(y * 105 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      // our own copy: the painter may reuse its canvas
      const own = document.createElement('canvas'); own.width = cv.width; own.height = cv.height; own.getContext('2d')!.drawImage(cv, 0, 0);
      e = { t: makeTexture(own), bounds: [x0 / 105, y0 / 115, x1 / 105, y1 / 115], used: 0 };
      this.tex.set(key, e);
    }
    e.used = this.frameNo;
    if (this.tex.size > 26) for (const [k, v] of this.tex) if (this.tex.size > 20 && v.used < this.frameNo) { v.t.dispose(); this.tex.delete(k); }
    return e;
  }

  private setCamera(cam: THREE.PerspectiveCamera, c: Cam) {
    cam.fov = c.f; cam.near = c.near ?? 0.1; cam.far = c.far ?? 300;
    cam.position.set(...c.p); cam.up.set(0, 1, 0);
    cam.lookAt(...c.l);
    if (c.roll) cam.rotateZ(c.roll);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }

  /** draws frame f of the spec; returns false when nothing changed since the last call (the canvas keeps its picture).
   *  prevCam = the camera of frame f - 0.5, for motion blur */
  render(spec: FrameSpec, f: number, prevCam?: Cam | null): boolean {
    this.frameNo++;
    const set = this.getSet(spec.set), h = set.h, cam = this.camera;
    const t = spec.state?.t ?? f / 30;     // a segment may run time itself (it lets it stop on the last frames)
    h.update?.({ ...(spec.state ?? {}), t });
    const pal: Pal = { ...h.pal, ...(spec.pal ?? {}) };
    this.setCamera(cam, spec.cam);
    const scene = set.scene;
    if (this.layer.parent !== scene) scene.add(this.layer);
    scene.background = (scene.background as THREE.Color) || new THREE.Color();
    (scene.background as THREE.Color).set(pal.bg);
    if (pal.fog) { scene.fog ??= new THREE.Fog('#000', 1, 10); const fg = scene.fog as THREE.Fog; fg.color.set(pal.fog); fg.near = pal.fogNear ?? 10; fg.far = pal.fogFar ?? 60; } else scene.fog = null;
    set.hemi.color.set(pal.hemiTop); set.hemi.groundColor.set(pal.hemiBot); set.hemi.intensity = pal.hemi;

    // lamps
    const lamps: LampAt[] = [];
    const lamp = (d: SetLight, shadow: boolean) => {
      const dir = d.target ? new THREE.Vector3(...d.target).sub(new THREE.Vector3(...d.pos)).normalize() : null;
      const ang = d.angle ?? 0.9;
      lamps.push({ pos: new THREE.Vector3(...d.pos), col: new THREE.Color(d.col), i: d.i, dir, cosA: Math.cos(ang), cosB: Math.cos(ang * (1 - (d.pen ?? 0.6))), rim: d.rim ?? 1, shadow });
    };
    h.lights.forEach((base, i) => {
      const d = { ...base, ...(spec.lights?.[base.id] ?? {}) };
      const l = set.lights[i] as THREE.SpotLight | THREE.PointLight | undefined;
      if (l) {
        l.color.set(d.col); l.intensity = d.i; l.position.set(...d.pos);
        if ((l as THREE.SpotLight).isSpotLight) { const sp = l as THREE.SpotLight; if (d.target) sp.target.position.set(...d.target); sp.angle = d.angle ?? 0.9; sp.penumbra = d.pen ?? 0.6; }
      }
      lamp(d, i === set.shadow);
    });
    const extra = (spec.extra ?? []).slice(0, 2);
    for (let i = 0; i < Math.max(extra.length, set.extra.length); i++) {
      let l = set.extra[i];
      if (!l) { l = new THREE.PointLight('#fff', 1, 0, 2); scene.add(l); set.extra[i] = l; }
      const d = extra[i];
      l.visible = !!d;
      if (d) { l.color.set(d.col); l.intensity = d.i; l.position.set(...d.pos); lamp(d, false); }
    }

    // props
    this.boxes.clear(); this.centres.clear();
    for (const p of this.props.values()) { p.holder.visible = false; p.pool.visible = false; }
    for (const pr of spec.props ?? []) {
      const p = this.getProp(pr.id, pr.item);
      p.item.set?.({ ...(pr.state ?? {}), t: pr.state?.t ?? t });
      p.holder.visible = true;
      p.holder.position.set(0, 0, 0); p.holder.rotation.set(...(pr.rot ?? [0, 0, 0])); p.holder.scale.setScalar(pr.s ?? 1);
      p.holder.updateMatrixWorld(true);
      p.bbox.setFromObject(p.inner);
      const b = p.bbox.clone();
      p.holder.position.set(...pr.pos); p.holder.updateMatrixWorld(true);
      const P = new THREE.Vector3(...pr.pos);
      this.boxes.set(pr.id, [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).add(P)));
      this.centres.set(pr.id, b.getCenter(new THREE.Vector3()).add(P));
      if (pr.contact !== false && !b.isEmpty()) {
        p.pool.visible = true;
        p.pool.position.set(P.x + (b.min.x + b.max.x) / 2, P.y + Math.min(0, b.min.y) + 0.0025, P.z + (b.min.z + b.max.z) / 2);
        p.pool.scale.set((b.max.x - b.min.x) * 1.3 + 0.022, 1, (b.max.z - b.min.z) * 1.3 + 0.022);
      }
    }

    for (const k in spec.pts ?? {}) this.centres.set(k, new THREE.Vector3(...spec.pts![k]));

    // people
    for (const c of this.cards.values()) { c.group.visible = false; c.twin.visible = false; }
    for (const p of this.pools.values()) p.visible = false;
    const actors = (spec.actors ?? []).map(a => ({ a, d: cam.position.distanceTo(new THREE.Vector3(a.pos[0], a.pos[1] + 1.1 * (a.s ?? 1), a.pos[2])) })).sort((x, y) => y.d - x.d);
    let texSig = '';
    actors.forEach(({ a, d }: { a: Actor; d: number }, order) => {
      let c = this.cards.get(a.id);
      if (!c) { c = new Card(); this.cards.set(a.id, c); this.layer.add(c.group, c.twin); }
      const e = this.heroTex(a.spec as HeroSpec, d, a.s ?? 1);
      c.group.visible = true;
      c.update(a, e.t, cam, lamps, pal, 100 + order * 2, d);
      texSig += e.t.id + ',' + JSON.stringify([a.id, a.pos, a.s, a.roll, a.tilt, a.yaw, a.dim, a.opacity, a.shadow, a.contact, a.tint, a.gray]) + ';';
      const m = c.group.matrixWorld, [x0, y0, x1, y1] = e.bounds;
      const corner = (u: number, v: number) => new THREE.Vector3((u - 0.5) * HERO_SIZE.W, HERO_SIZE.CY + (0.5 - v) * HERO_SIZE.H, 0).applyMatrix4(m);
      this.boxes.set(a.id, [corner(x0, y0), corner(x1, y0), corner(x0, y1), corner(x1, y1)]);
      this.centres.set(a.id, corner((x0 + x1) / 2, (y0 + y1) / 2));
      if (a.contact !== false) {
        let p = this.pools.get(a.id);
        if (!p) { p = makePool(true, 0.6); this.pools.set(a.id, p); this.layer.add(p); }
        const s = a.s ?? 1;
        p.visible = true; (p.material as THREE.MeshBasicMaterial).opacity = 0.62 * (a.opacity ?? 1);
        p.position.set(a.pos[0], a.pos[1] + 0.004, a.pos[2]); p.rotation.y = c.group.rotation.y; p.scale.set(0.78 * s, 1, 0.4 * s);
      }
    });
    this.fx.update(spec.fx ?? []);
    this.crowd.update(spec.crowd ?? [], cam, lamps, pal);

    // motion of the lens
    let motion: { invVP: THREE.Matrix4; prevVP: THREE.Matrix4 } | null = null;
    if (prevCam && this.o.post !== false) {
      const pc = cam.clone(); this.setCamera(pc, prevCam);
      const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const prevVP = new THREE.Matrix4().multiplyMatrices(pc.projectionMatrix, pc.matrixWorldInverse);
      const fd = spec.cam.fd ?? Math.hypot(...spec.cam.l.map((v, i) => v - spec.cam.p[i]));
      let mx = 0;
      for (const [x, y] of [[0, 0], [-0.8, -0.7], [0.8, -0.7], [-0.8, 0.7], [0.8, 0.7]]) for (const k of [0.6, 1, 3]) {
        const tn = Math.tan(cam.fov * Math.PI / 360), q = new THREE.Vector3(x * tn * cam.aspect * fd * k, y * tn * fd * k, -fd * k).applyMatrix4(cam.matrixWorld);
        const a = q.clone().applyMatrix4(vp), b = q.clone().applyMatrix4(prevVP);
        mx = Math.max(mx, Math.hypot((a.x - b.x) * 960, (a.y - b.y) * 540));
      }
      if (mx > 3 && mx < 500) motion = { invVP: vp.clone().invert(), prevVP };
    }

    scene.updateMatrixWorld();
    const sig = this.signature(scene) + texSig + JSON.stringify([spec.set, t, spec.state, spec.cam, pal, spec.fx, spec.extra]) + (motion ? JSON.stringify(prevCam) : '');
    if (sig === this.lastSig) return false;
    this.lastSig = sig; this.renders++;

    const r = this.renderer;
    r.shadowMap.needsUpdate = true;
    this.timing?.('update');
    const post = this.o.post !== false;
    if (h.mirror && set.floors.length && post) { this.mirror.render(r, scene, cam, h.mirror.y, h.mirror.k ?? 1, set.floors); this.timing?.('mirror+shadow'); }
    else this.mirror.uniforms.uReflK.value = 0;
    r.setRenderTarget(this.rt); r.render(scene, cam);
    this.timing?.('scene');
    const fd = spec.cam.fd ?? Math.hypot(...spec.cam.l.map((v, i) => v - spec.cam.p[i]));
    this.post.timing = this.timing;
    this.post.render(this.rt, { near: cam.near, far: cam.far, fd, ap: spec.cam.ap ?? 9, expo: pal.expo || 1, bloom: pal.bloom ?? 0.5, dof: this.o.dof !== false, post, motion });
    return true;
  }

  /** a number for everything that can change the picture (sets animate through update()) */
  private signature(scene: THREE.Scene) {
    let a = 0, b = 0, i = 0;
    const add = (v: number) => { i++; a += v * ((i % 97) + 1.37); b += v * v * ((i % 89) + 0.71) + v * Math.sin(i); };
    scene.traverseVisible(o => {
      const e = o.matrixWorld.elements; add(e[0]); add(e[1]); add(e[5]); add(e[6]); add(e[10]); add(e[12]); add(e[13]); add(e[14]);
      const l = o as THREE.PointLight;
      if (l.isLight) { add(l.intensity); add(l.color.r); add(l.color.g * 3); add(l.color.b * 7); }
      const m = o as any;
      if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        add(x.opacity ?? 1); if (x.emissiveIntensity !== undefined) { add(x.emissiveIntensity); add(x.emissive.r + x.emissive.g * 2); } if (x.color) add(x.color.r + x.color.g * 3 + x.color.b * 7);
        if (x.map) add(x.map.offset.x * 13 + x.map.offset.y * 29 + x.map.version);
        if (x.uniforms) for (const k in x.uniforms) { const v = x.uniforms[k].value; if (typeof v === 'number') add(v); }
      }
      if (m.geometry) { const at = m.geometry.attributes; if (at.position) add(at.position.version); if (at.color) add(at.color.version); add(Math.min(1e9, m.geometry.drawRange.count)); }
      if (m.isInstancedMesh) { add(m.instanceMatrix.version); add(m.count); }
      if (m.morphTargetInfluences) for (const v of m.morphTargetInfluences) add(v);
    });
    return `${i}:${a}:${b};`;
  }

  private screen(p: THREE.Vector3): V2 | null {
    const v = p.clone().applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z > -this.camera.near) return null;
    v.applyMatrix4(this.camera.projectionMatrix);
    return [(v.x + 1) * 960, (1 - v.y) * 540];
  }
  private point(at: string | V3): V2 | null {
    if (typeof at !== 'string') return this.screen(new THREE.Vector3(...at));
    const c = this.centres.get(at);
    return c ? this.screen(c) : null;
  }
  private boxOf(id: string) {
    const list = this.boxes.get(id);
    if (!list) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of list) { const s = this.screen(p); if (!s) return null; x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}
