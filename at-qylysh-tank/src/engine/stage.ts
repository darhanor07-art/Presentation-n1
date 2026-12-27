// The 3D stage: builds sets, items and horses once, shows what a FrameSpec names, lights it, paints the cards of people and riders and hands the
// picture to post. prev = the spec of F - 0.5, for the motion blur of the lens and of moving bodies.
import * as THREE from 'three';
import { CARD, type Actor, type Beast, type Cam, type FrameSpec, type ItemBuilder, type ItemHandle, type Pal, type PersonSpec, type Proj, type SetBuilder, type SetHandle, type SetLight, type V2, type V3, type View } from '../types';
import { canvasTex, mat } from '../lib/tex';
import { Card, HERO_SIZE, type LampAt } from './card';
import { CrowdLayer, type CrowdMod } from './crowd';
import { makeHorse, type AnchorName, type HorseLike } from './beasts';
import { makeLayers, makeSoft, type Layer, type LayerCtx, type SoftPass } from './layers';
import { Mirror } from './mirror';
import { Post, type Mover, type PostArgs } from './post';
import { CardCache, paintBounds, type CardTex } from './textures';

export interface HeroMod { draw: (s: Partial<PersonSpec>) => HTMLCanvasElement; key: (s: any) => string; poses?: Record<string, any> }
export interface StageOpts {
  scale?: number; samples?: number; post?: boolean; dof?: boolean; shadowSize?: number;
  sets: Record<string, SetBuilder>; items: Record<string, ItemBuilder>; hero?: HeroMod | null; crowd?: CrowdMod | null;
}
/** a card as it stands in this frame: an actor, or one layer of a rider */
interface Placed { key: string; a: Actor; e: CardTex; dist: number }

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

const H = 1920, UP = new THREE.Vector3(0, 1, 0);
const corners = (b: THREE.Box3, M: THREE.Matrix4) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(M));

export class Stage {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 300);
  proj: Proj;
  timing: ((n: string) => void) | null = null;
  renders = 0;
  private sw: number; private sh: number;
  private rt: THREE.WebGLRenderTarget; private post: Post; private mirror: Mirror;
  private sets = new Map<string, SetState>();
  private props = new Map<string, PropState>();
  private cards = new Map<string, Card>();
  private tex = new CardCache();
  private horses = new Map<string, HorseLike>();
  private pools = new Map<string, THREE.Mesh>();
  private layer = new THREE.Group();
  private layers: Layer[]; private soft: SoftPass | null;
  private crowd: CrowdLayer;
  private frameNo = 0;
  private boxes = new Map<string, () => THREE.Vector3[]>();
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
    this.layers = makeLayers(); this.soft = makeSoft(this.sw, this.sh);
    this.layer.add(this.crowd.group, ...this.layers.map(l => l.group));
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
    const lights = defs.map((d, i) => this.makeLight(scene, d, i === shadow));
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

  private makeLight(scene: THREE.Scene, d: SetLight, shadow: boolean): THREE.Light {
    const sun = !!d.sun && !!d.target;
    const l = sun ? new THREE.DirectionalLight('#fff', 1) : d.target ? new THREE.SpotLight('#fff', 1, 0, d.angle ?? 0.9, d.pen ?? 0.6, 2) : new THREE.PointLight('#fff', 1, 0, 2);
    scene.add(l);
    if (l instanceof THREE.SpotLight || l instanceof THREE.DirectionalLight) scene.add(l.target);
    if (shadow) {
      l.castShadow = true;
      const sz = d.sh?.size ?? (sun ? 2048 : (this.o.shadowSize ?? 1024) / (d.target ? 1 : 2));
      l.shadow!.mapSize.set(sz, sz);
      l.shadow!.bias = -0.0003; l.shadow!.normalBias = d.sh?.nb ?? (sun ? 0.03 : 0.007);
      if (d.sh?.focus && l instanceof THREE.SpotLight) l.shadow.focus = d.sh.focus;
      if (!sun) { const cam = l.shadow!.camera as THREE.PerspectiveCamera; cam.near = d.sh?.near ?? 0.15; cam.far = d.sh?.far ?? 60; }
    }
    return l;
  }
  /** parallel light: the shadow box of half size sh.r round the target, moved only by whole texels so that shadow edges do not swim */
  private aimSun(l: THREE.DirectionalLight, d: SetLight) {
    const T = new THREE.Vector3(...d.target!), dir = new THREE.Vector3(...d.pos).sub(T).normalize(), r = d.sh?.r ?? 14;
    const right = new THREE.Vector3().crossVectors(Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : UP, dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right);
    const texel = 2 * r / l.shadow.mapSize.x, snap = (v: THREE.Vector3) => Math.round(T.dot(v) / texel) * texel - T.dot(v);
    T.addScaledVector(right, snap(right)).addScaledVector(up, snap(up));
    l.target.position.copy(T); l.position.copy(T).addScaledVector(dir, 60);
    const c = l.shadow.camera;
    if (c.right !== r || c.far !== 120) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 0; c.far = 120; c.updateProjectionMatrix(); }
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
    holder.matrixAutoUpdate = false;
    p = { holder, inner, item: h, bbox: new THREE.Box3(), pool: makePool(false, 0.75) };
    this.props.set(key, p);
    this.layer.add(holder, p.pool);
    return p;
  }

  private setCamera(cam: THREE.PerspectiveCamera, c: Cam) {
    cam.fov = c.f; cam.near = c.near ?? 0.1; cam.far = c.far ?? 300;
    cam.position.set(...c.p); cam.up.set(0, 1, 0);
    cam.lookAt(...c.l);
    if (c.roll) cam.rotateZ(c.roll);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }

  /** build what the specs name, so that the harness can await the pictures before the first render */
  prepare(spec: FrameSpec) {
    for (const s of [spec, ...(spec.under ? [spec.under.spec] : [])]) {
      this.getSet(s.set);
      for (const p of s.props ?? []) this.getProp(p.id, p.item);
      for (const b of s.beasts ?? []) this.getHorse(b);
    }
  }

  private getHorse(b: Beast): HorseLike {
    const lod = b.lod ?? 0, key = `${b.id}:${lod}`;
    let h = this.horses.get(key);
    if (!h) { h = makeHorse(lod); this.horses.set(key, h); this.layer.add(h.group); }
    return h;
  }
  /** res = canvas pixels per unit for a card `tall` px of a 1080 wide picture */
  private resFor(tall: number, max: number) {
    const want = tall * this.w / 1080 / CARD.H;
    return [1, 1.5, 2, 3, 4, 5].find(v => v >= want && v <= max) ?? max;
  }
  private cardTex(spec: Partial<PersonSpec>): CardTex {
    const key = this.o.hero ? this.o.hero.key(spec) + '|' + spec.res : 'standin';
    return this.tex.get(key, this.frameNo, () => (this.o.hero ? this.o.hero.draw(spec) : (this.standin ??= standinCanvas())));
  }
  /** px (of 1080 wide) that one metre takes at distance d */
  private pxm(d: number) { return H / (2 * Math.max(0.05, d) * Math.tan(this.camera.fov * Math.PI / 360)); }
  private yawTo(p: THREE.Vector3) { return Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z); }

  /** where an actor's card stands: its origin (ground point between the feet), and the turn */
  private placeActor(a: Actor, horses: Map<string, HorseLike>): { a: Actor; at: THREE.Vector3; ground: boolean } | null {
    const cam = this.camera, hand = a.spec.who === 'hand', s = a.s ?? 1;
    const P = new THREE.Vector3(...a.pos);
    if (a.on === 'lens') P.applyMatrix4(cam.matrixWorld);
    else if (a.on) {
      const h = horses.get(a.on.beast);
      if (!h) { this.warn(`actor ${a.id}: no beast "${a.on.beast}"`); return null; }
      P.applyMatrix4(h.anchor(a.on.at));
    }
    if (!hand && !a.on) return { a, at: P, ground: true };
    // parallel to the picture for what is held or fixed to the lens; `roll` turns about the pivot
    const e = new THREE.Euler(a.tilt ?? 0, a.yaw ?? this.yawTo(P), a.roll ?? 0, 'YXZ');
    if (hand || a.on === 'lens') e.setFromQuaternion(cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a.roll ?? 0)), 'YXZ');
    const origin = hand ? P.clone().sub(new THREE.Vector3(0, s, 0).applyEuler(e)) : P;
    return { a: { ...a, pos: origin.toArray() as V3, tilt: e.x, yaw: e.y, roll: e.z, shadow: a.shadow ?? (a.on !== 'lens' && !hand) }, at: P, ground: false };
  }

  /** the two cards of a rider: everything but the near leg at the seat, the near leg drawn in front of the flank */
  private placeRider(b: Beast, h: HorseLike): { a: Actor; spec: Partial<PersonSpec>; at: THREE.Vector3 }[] {
    const R = b.rider!, s = (R.s ?? 1.1) * (b.s ?? 1), cam = this.camera;
    const seat = new THREE.Vector3().setFromMatrixPosition(h.anchor('seat')); seat.y += R.up ?? 0;
    const q = h.group.getWorldQuaternion(new THREE.Quaternion()), U = new THREE.Vector3(0, 1, 0).applyQuaternion(q), Fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const yaw = this.yawTo(seat), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), toLens = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const f = new THREE.Vector3(Fw.x, 0, Fw.z).normalize(), ang = Math.acos(Math.max(-1, Math.min(1, f.dot(toLens)))) * 180 / Math.PI;
    const view: View = R.view && R.view !== 'auto' ? R.view : ang < 25 ? 'front' : ang < 65 ? 'q' : ang < 115 ? 'side' : ang < 155 ? 'qb' : 'back';
    const roll = Math.atan2(-U.dot(right), U.y) + (R.roll ?? 0);
    const pos = seat.clone().sub(new THREE.Vector3(0, 92 / CARD.UPM * s, 0).applyEuler(new THREE.Euler(0, yaw, roll, 'YXZ')));
    const spec: Partial<PersonSpec> = { ...R.spec, view, flip: R.spec.flip ?? f.dot(right) < 0, seat: { ...R.spec.seat, ph: R.spec.seat?.ph ?? b.ph - Math.floor(b.ph) } };
    const base = { s, pos: pos.toArray() as V3, yaw, roll, dim: b.dim, tint: b.tint, gray: b.gray, contact: false };
    const sinA = Math.sin(ang * Math.PI / 180);
    return [
      { a: { ...base, id: b.id + ':body', spec: {}, shadow: b.shadow }, spec: { ...spec, layer: 'body' }, at: seat },
      { a: { ...base, id: b.id + ':leg', spec: {}, shadow: false, front: s * (0.14 + 0.3 * sinA) }, spec: { ...spec, layer: 'leg' }, at: seat },
    ];
  }

  private pool(key: string, round: boolean, opacity: number) {
    let p = this.pools.get(key);
    if (!p) { p = makePool(round, opacity); this.pools.set(key, p); this.layer.add(p); }
    p.visible = true; (p.material as THREE.MeshBasicMaterial).opacity = opacity;
    return p;
  }

  /** draws the spec. F = film frame (grain, and world time where the spec has none) */
  render(spec: FrameSpec, F: number, prev?: FrameSpec | null): boolean {
    this.frameNo++; this.renders++;
    const set = this.getSet(spec.set), h = set.h, cam = this.camera;
    const t = spec.state?.t ?? F / 30;
    const pal: Pal = { ...h.pal, ...(spec.pal ?? {}) };
    this.setCamera(cam, spec.cam);
    h.update?.({ ...(spec.state ?? {}), t }, cam);
    const scene = set.scene;
    if (this.layer.parent !== scene) scene.add(this.layer);
    scene.background = (scene.background as THREE.Color) || new THREE.Color();
    (scene.background as THREE.Color).set(pal.bg);
    if (pal.fog) { scene.fog ??= new THREE.Fog('#000', 1, 10); const fg = scene.fog as THREE.Fog; fg.color.set(pal.fog); fg.near = pal.fogNear ?? 10; fg.far = pal.fogFar ?? 60; } else scene.fog = null;
    set.hemi.color.set(pal.hemiTop); set.hemi.groundColor.set(pal.hemiBot); set.hemi.intensity = pal.hemi;

    // lamps
    const lamps: LampAt[] = [];
    const lamp = (d: SetLight, shadow: boolean) => {
      const col = new THREE.Color(d.col), rim = d.rim ?? 1;
      if (d.sun && d.target) {      // for the cards a lamp so far away that it lights them all alike
        const T = new THREE.Vector3(...d.target), pos = new THREE.Vector3(...d.pos).sub(T).multiplyScalar(10);
        lamps.push({ pos: pos.clone().add(T), col, i: d.i * pos.lengthSq(), dir: null, cosA: -1, cosB: -1, rim, shadow });
        return;
      }
      const dir = d.target ? new THREE.Vector3(...d.target).sub(new THREE.Vector3(...d.pos)).normalize() : null;
      const ang = d.angle ?? 0.9;
      lamps.push({ pos: new THREE.Vector3(...d.pos), col, i: d.i, dir, cosA: Math.cos(ang), cosB: Math.cos(ang * (1 - (d.pen ?? 0.6))), rim, shadow });
    };
    h.lights.slice(0, 3).forEach((base, i) => {
      const d = { ...base, ...(spec.lights?.[base.id] ?? {}) };
      const l = set.lights[i] as THREE.SpotLight | THREE.PointLight | THREE.DirectionalLight;
      l.color.set(d.col); l.intensity = d.i; l.position.set(...d.pos);
      if (l instanceof THREE.DirectionalLight) this.aimSun(l, d);
      else if (l instanceof THREE.SpotLight) { if (d.target) l.target.position.set(...d.target); l.angle = d.angle ?? 0.9; l.penumbra = d.pen ?? 0.6; }
      lamp(d, i === set.shadow);
    });
    const extra = (spec.extra ?? []).slice(0, 2);
    for (let i = 0; i < Math.max(extra.length, set.extra.length); i++) {      // three keeps one shader per number of lamps
      let l = set.extra[i];
      if (!l) { l = new THREE.PointLight('#fff', 1, 0, 2); scene.add(l); set.extra[i] = l; }
      const d = extra[i];
      l.visible = !!d;
      if (d) { l.color.set(d.col); l.intensity = d.i; l.position.set(...d.pos); lamp(d, false); }
    }
    this.boxes.clear(); this.centres.clear();
    for (const p of this.pools.values()) p.visible = false;
    let nearR = 0;                                   // how far the things fixed to the lens reach

    // horses
    for (const q of this.horses.values()) q.group.visible = false;
    const horses = new Map<string, HorseLike>(), slots: { d: number; draw: (order: number) => void }[] = [];
    const ground = (x: number, z: number) => h.ground(x, z);
    for (const b of spec.beasts ?? []) {
      const q = this.getHorse(b), s = b.s ?? 1;
      q.group.visible = true; q.mirror = b.mirror ?? 0; q.tremble = b.tremble ?? 0;
      q.update(b); q.group.updateMatrixWorld(true);
      q.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.userData.cast ??= m.castShadow; m.castShadow = m.userData.cast && b.shadow !== false; } });
      horses.set(b.id, q);
      const mid = new THREE.Vector3(b.pos[0], b.pos[1] + 1.1 * s, b.pos[2]), d = cam.position.distanceTo(mid);
      this.centres.set(b.id, mid);
      this.boxes.set(b.id, () => corners(new THREE.Box3(new THREE.Vector3(-0.45, -1.1, -1.25), new THREE.Vector3(0.45, 1.1, 1.3)), new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromAxisAngle(UP, b.yaw), new THREE.Vector3(s, s, s))));
      if (b.contact !== false) {
        for (let i = 0; i < 4; i++) {
          const p = new THREE.Vector3().setFromMatrixPosition(q.anchor(('hoof' + i) as AnchorName)), y = ground(p.x, p.z), k = Math.max(0, 1 - Math.max(0, p.y - y) / (0.45 * s));
          if (k > 0.02) { const m = this.pool(`${b.id}:hoof${i}`, true, 0.6 * k); m.position.set(p.x, y + 0.006, p.z); m.scale.set((0.5 - 0.14 * k) * s, 1, (0.5 - 0.14 * k) * s); }
        }
        const m = this.pool(`${b.id}:belly`, true, 0.45); m.position.set(b.pos[0], ground(b.pos[0], b.pos[2]) + 0.004, b.pos[2]); m.rotation.y = b.yaw; m.scale.set(1.1 * s, 1, 2.5 * s);
      }
    }

    // props
    for (const p of this.props.values()) { p.holder.visible = false; p.pool.visible = false; }
    const propAt = new Map<string, { c: THREE.Vector3; r: number; at: THREE.Vector3; floor: number; size: number }>();
    for (const pr of spec.props ?? []) {
      const p = this.getProp(pr.id, pr.item);
      p.item.set?.({ ...(pr.state ?? {}), t: pr.state?.t ?? t });
      const M = new THREE.Matrix4().compose(new THREE.Vector3(...pr.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(pr.rot ?? [0, 0, 0]))), new THREE.Vector3().setScalar(pr.s ?? 1));
      if (pr.on === 'lens') M.premultiply(cam.matrixWorld);
      else if (pr.on) { const q = horses.get(pr.on.beast); if (!q) { this.warn(`prop ${pr.id}: no beast "${pr.on.beast}"`); continue; } M.premultiply(q.anchor(pr.on.at)); }
      p.holder.visible = true;
      p.holder.matrix.identity(); p.holder.matrixWorldNeedsUpdate = true; p.holder.updateMatrixWorld(true);
      const local = p.bbox.setFromObject(p.inner).clone();
      p.holder.matrix.copy(M); p.holder.matrixWorldNeedsUpdate = true; p.holder.updateMatrixWorld(true);
      if (local.isEmpty()) continue;
      const list = corners(local, M), world = new THREE.Box3().setFromPoints(list), c = world.getCenter(new THREE.Vector3()), size = world.getSize(new THREE.Vector3()).length() / 2;
      this.boxes.set(pr.id, () => list); this.centres.set(pr.id, c);
      if (pr.on === 'lens') nearR = Math.max(nearR, ...list.map(v => v.distanceTo(cam.position)));
      if (!pr.on) propAt.set(pr.id, { c, r: size, at: new THREE.Vector3(...pr.pos), floor: world.min.y + 0.05, size });
      if (!pr.on && pr.contact !== false) {
        p.pool.visible = true;
        p.pool.position.set(c.x, pr.pos[1] + Math.min(0, local.min.y) + 0.0025, c.z);
        p.pool.scale.set((world.max.x - world.min.x) * 1.3 + 0.022, 1, (world.max.z - world.min.z) * 1.3 + 0.022);
      }
    }
    for (const k in spec.pts ?? {}) this.centres.set(k, new THREE.Vector3(...spec.pts![k]));

    // people and riders, in one far-to-near order with the horses
    for (const c of this.cards.values()) { c.group.visible = false; c.twin.visible = false; }
    const card = (p: Placed, order: number) => {
      let c = this.cards.get(p.key);
      if (!c) { c = new Card(); this.cards.set(p.key, c); this.layer.add(c.group, c.twin); }
      c.group.visible = true;
      c.update(p.a, p.e.t, cam, lamps, pal, order, p.dist);
      const M = c.group.matrixWorld.clone();
      const list = () => { const [x0, y0, x1, y1] = paintBounds(p.e); return [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([u, v]) => new THREE.Vector3((u - 0.5) * HERO_SIZE.W, HERO_SIZE.CY + (0.5 - v) * HERO_SIZE.H, 0).applyMatrix4(M)); };
      if (!p.key.endsWith(':leg')) this.boxes.set(p.key.replace(/:body$/, ':rider'), list);
    };
    for (const a0 of spec.actors ?? []) {
      const pl = this.placeActor(a0, horses);
      if (!pl) continue;
      const { a, at } = pl, s = a.s ?? 1, hand = a.spec.who === 'hand';
      const d = cam.position.distanceTo(new THREE.Vector3(at.x, at.y + (hand || a.on === 'lens' ? 0 : 1.1 * s), at.z));
      const res = a.spec.res ?? Math.max(1.5, this.resFor(HERO_SIZE.H * s * this.pxm(d), hand ? 4 : 5));
      const e = this.cardTex({ ...a.spec, res }), origin = new THREE.Vector3(...a.pos);
      this.centres.set(a.id, hand || a.on ? at : new THREE.Vector3(at.x, at.y + 0.9 * s, at.z));
      if (a.on === 'lens') nearR = Math.max(nearR, at.distanceTo(cam.position) + 0.3);
      slots.push({ d, draw: order => card({ key: a.id, a, e, dist: d }, order) });
      if (a.contact !== false && !hand && pl.ground) {
        const m = this.pool(a.id, true, 0.62 * (a.opacity ?? 1));
        m.position.set(origin.x, origin.y + 0.004, origin.z); m.rotation.y = a.yaw ?? this.yawTo(origin); m.scale.set(0.78 * s, 1, 0.4 * s);
      }
    }
    for (const b of spec.beasts ?? []) {
      const q = horses.get(b.id)!, mid = this.centres.get(b.id)!, d = cam.position.distanceTo(mid);
      const parts = b.rider ? this.placeRider(b, q) : [];
      const made: Placed[] = parts.map(p => {
        const dist = cam.position.distanceTo(p.at), s = p.a.s!, tall = HERO_SIZE.H * s * this.pxm(dist);
        const spec2 = { ...p.spec, res: p.spec.res ?? this.resFor(tall, 4) };
        if (tall < 520) spec2.seat = { ...spec2.seat, ph: (Math.round((spec2.seat!.ph ?? 0) * 6) % 6) / 6 };     // far: six drawings per stride, so that the cache hits
        return { key: p.a.id, a: p.a, e: this.cardTex(spec2), dist };
      });
      if (parts.length) this.centres.set(b.id + ':rider', parts[0].at.clone().add(new THREE.Vector3(0, 0.55 * parts[0].a.s!, 0)));
      slots.push({ d, draw: order => { q.light(cam, lamps, pal, order); made.forEach((p, i) => card(p, order + 3 + i * 3)); } });
    }
    slots.sort((x, y) => y.d - x.d);
    const step = Math.min(10, 780 / Math.max(1, slots.length));          // under the fx at 900
    slots.forEach((q, i) => q.draw(100 + i * step));

    this.crowd.update(spec.crowd ?? [], cam, lamps, pal);
    const ctx: LayerCtx = { camera: cam, lamps, pal, set: h, t, F, width: this.sw, height: this.sh };
    for (const l of this.layers) l.update(spec, ctx);

    const post = this.o.post !== false;
    const motion = post && prev && prev.set === spec.set ? this.motion(spec, prev, propAt, nearR) : null;
    scene.updateMatrixWorld();

    const r = this.renderer;
    r.shadowMap.needsUpdate = true;
    this.timing?.('update');
    if (h.mirror && set.floors.length && post) { this.mirror.render(r, scene, cam, h.mirror.y, h.mirror.k ?? 1, set.floors); this.timing?.('mirror+shadow'); }
    else this.mirror.uniforms.uReflK.value = 0;
    r.setRenderTarget(this.rt); r.render(scene, cam);
    this.timing?.('scene');
    let color: THREE.Texture = this.rt.texture;
    if (this.soft) { color = this.soft.render(r, color, this.rt.depthTexture!, spec, ctx); this.timing?.('soft'); }
    const fd = spec.cam.fd ?? Math.hypot(...spec.cam.l.map((v, i) => v - spec.cam.p[i]));
    const L = spec.look ?? {}, sunAt = L.sun ? new THREE.Vector3(...L.sun) : lamps[0]?.pos.clone();
    const sun = new THREE.Vector3();
    if (sunAt) { const z = sunAt.clone().applyMatrix4(cam.matrixWorldInverse).z; sunAt.project(cam); sun.set(sunAt.x * 0.5 + 0.5, sunAt.y * 0.5 + 0.5, z < 0 ? 1 : 0); }
    this.post.setLook(L, F, sun);
    this.post.timing = this.timing;
    this.post.render(this.rt, color, { near: cam.near, far: cam.far, fd, ap: spec.cam.ap ?? 9, expo: pal.expo || 1, bloom: pal.bloom ?? 0.5, dof: this.o.dof !== false, post, motion });
    this.tex.trim(this.frameNo);
    return true;
  }

  /** the movement since prev: of the lens, and of at most ten bodies (biggest on screen first). null = nothing moves enough to smear */
  private motion(spec: FrameSpec, prev: FrameSpec, props: Map<string, { c: THREE.Vector3; r: number; at: THREE.Vector3; floor: number }>, nearR: number): PostArgs['motion'] {
    const cam = this.camera, pc = cam.clone(); this.setCamera(pc, prev.cam);
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const prevVP = new THREE.Matrix4().multiplyMatrices(pc.projectionMatrix, pc.matrixWorldInverse);
    const movers: Mover[] = [];
    let mx = 0;
    const add = (c: THREE.Vector3, r: number, now: V3 | THREE.Vector3, was: V3 | THREE.Vector3 | undefined, floor: number) => {
      if (!was) return;
      const d = (Array.isArray(now) ? new THREE.Vector3(...now) : now.clone()).sub(Array.isArray(was) ? new THREE.Vector3(...was) : was);
      if (d.lengthSq() < 1e-6 || d.length() > 3) return;      // still, or a jump
      const a = c.clone().applyMatrix4(vp), b = c.clone().sub(d).applyMatrix4(vp);
      if (c.clone().applyMatrix4(cam.matrixWorldInverse).z < r) mx = Math.max(mx, Math.min(99, Math.hypot((a.x - b.x) * 540, (a.y - b.y) * 960)));
      movers.push({ c, r, d, floor });
    };
    for (const b of spec.beasts ?? []) { const s = b.s ?? 1; add(new THREE.Vector3(b.pos[0], b.pos[1] + 1.25 * s, b.pos[2]), 1.75 * s, b.pos, prev.beasts?.find(q => q.id === b.id)?.pos, b.pos[1] + 0.07); }
    for (const a of spec.actors ?? []) { if (a.on) continue; const s = a.s ?? 1, was = prev.actors?.find(q => q.id === a.id && !q.on); if (a.spec.who !== 'hand') add(new THREE.Vector3(a.pos[0], a.pos[1] + 1.1 * s, a.pos[2]), 1.15 * s, a.pos, was?.pos, a.pos[1] + 0.05); }
    for (const pr of spec.props ?? []) { const q = props.get(pr.id); if (q) add(q.c, q.r, q.at, prev.props?.find(o => o.id === pr.id && !o.on)?.pos, q.floor); }
    const size = (m: Mover) => m.r / Math.max(0.3, m.c.distanceTo(cam.position));
    movers.sort((a, b) => size(b) - size(a));
    const fd = spec.cam.fd ?? Math.hypot(...spec.cam.l.map((v, i) => v - spec.cam.p[i]));
    const tn = Math.tan(cam.fov * Math.PI / 360);
    for (const [x, y] of [[0, 0], [-0.8, -0.7], [0.8, -0.7], [-0.8, 0.7], [0.8, 0.7]]) for (const k of [0.3, 1, 3]) {
      const q = new THREE.Vector3(x * tn * cam.aspect * fd * k, y * tn * fd * k, -fd * k).applyMatrix4(cam.matrixWorld);
      const a = q.clone().applyMatrix4(vp), b = q.clone().applyMatrix4(prevVP);
      mx = Math.max(mx, Math.hypot((a.x - b.x) * 540, (a.y - b.y) * 960));
    }
    return mx > 2 ? { invVP: vp.clone().invert(), prevVP, eye: cam.position.clone(), nearR: nearR ? nearR + 0.03 : 0, movers: movers.slice(0, 10) } : null;
  }

  private screen(p: THREE.Vector3): V2 | null {
    const v = p.clone().applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z > -this.camera.near) return null;
    v.applyMatrix4(this.camera.projectionMatrix);
    return [(v.x + 1) * 540, (1 - v.y) * 960];
  }
  private point(at: string | V3): V2 | null {
    if (typeof at !== 'string') return this.screen(new THREE.Vector3(...at));
    const c = this.centres.get(at);
    return c ? this.screen(c) : null;
  }
  private boxOf(id: string) {
    const list = this.boxes.get(id)?.();
    if (!list) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of list) { const s = this.screen(p); if (!s) return null; x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}
