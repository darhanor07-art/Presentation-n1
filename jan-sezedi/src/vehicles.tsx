// Vehicles of the street: the KZ police car (a Hyundai Sonata / Kia K5 sized white sedan with a dark-blue stripe, «ПОЛИЦИЯ» / POLICE and a roof
// light bar), the ambulance (a Gazelle NEXT-type high-roof van, white with a red band, «ЖЕДЕЛ ЖӘРДЕМ», 103, a blue bar, rear doors that open)
// and the parked Lada (a VAZ-2107). Bodies are lofts: stations along the length, a 11-point half cross-section per station with real wheel
// arches cut in (the wall steps inwards round each wheel), UVs projected from the side so lettering, windows, door lines and the stripe are painted
// in the side textures; wheels, lights, mirrors, plates and the light bar are separate parts. Poses are pure functions of t (vehiclePose).
// Convention: the nose points to +z at yaw 0; x is the car's left (+x) / right (-x); y up; the origin is on the ground under the middle.
import * as THREE from 'three';
import { POLICE_CAR, AMBULANCE, V3 } from './layout';
import timeline from './timeline.json';
import { ct, glowTex } from './tex2';
import { PalName } from './streetstate';
import { bx, cy, quad, put, merge, hash, assignObj } from './citygeo';
import * as X from './citytex';

const EV = timeline.events as { carsStop: number; siren: number[]; doors: number[] };
export const DRIVE_FROM = 16.4;   // S8 starts: the cars are visible and already rolling in
const END_STATE_UNTIL = 5.4;      // S1-S2 show the end state (parked, bars on): the flash-forward

// ============================================================================================ poses (pure functions of t)
export type Pose = { visible: boolean; p: V3; yaw: number; pitch: number; roll: number; wheelSpin: number; speed: number; brake: boolean; lightsOn: boolean; headlights: boolean; doorOpen: number };
const sm = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const WHEEL_R = { police: 0.34, ambulance: 0.37 };
// police: rolls in at 16 m/s and brakes to rest on the stop mark at events.carsStop; the ambulance a little faster, a lane over, veering in to the kerb,
// 0.3 s later. Before S8 both are absent, except in S1-S2 (the end state). At dawn (S20) only the ambulance exists, rear doors open.
export const vehiclePose = (kind: 'police' | 'ambulance', t: number, pal: PalName = 'night'): Pose => {
  const home = kind === 'police' ? POLICE_CAR : AMBULANCE, r = WHEEL_R[kind];
  const hidden: Pose = { visible: false, p: [0, -10, 0], yaw: 0, pitch: 0, roll: 0, wheelSpin: 0, speed: 0, brake: false, lightsOn: false, headlights: false, doorOpen: 0 };
  const parked = (door: number, lights: boolean, since: number): Pose => {
    const tau = Math.max(0, since), pitch = 0.03 * Math.exp(-tau * 5.5) * Math.cos(tau * 11);   // a nod that settles after the stop
    return { visible: true, p: [home.p[0], 0, home.p[2]], yaw: home.yaw, pitch, roll: 0, wheelSpin: 0, speed: 0, brake: tau < 0.6, lightsOn: lights, headlights: tau < 1.2, doorOpen: door };
  };
  const stopT = EV.carsStop + (kind === 'ambulance' ? 0.3 : 0), T0 = DRIVE_FROM;
  if (pal === 'dawn') return kind === 'ambulance' ? parked(1, false, 99) : hidden;
  if (t < END_STATE_UNTIL) return parked(0, true, 99);
  if (t < T0) return hidden;
  const rearOpen = kind === 'ambulance' && t > 55.8 ? sm((t - 55.8) / 0.8) : 0;   // the medics fetch the sheet from the back at S22
  if (t >= stopT) { const p = parked(rearOpen, true, t - stopT); return p; }
  // driving: v = v0 (1 - u), a quadratic ease to rest; the ambulance veers in from the next lane to the kerb
  const T = stopT - T0, u = (t - T0) / T, v0 = kind === 'police' ? 16 : 20, D = (v0 * T) / 2, back = D * (1 - u) * (1 - u);
  const x1 = Math.min(1, u * 1.15), lat = kind === 'ambulance' ? 3.7 * (1 - sm(x1)) : 0;
  const dlat = kind === 'ambulance' && x1 < 1 ? -3.7 * 6 * x1 * (1 - x1) * 1.15 : 0, dzdu = 2 * D * (1 - u);
  const yaw = home.yaw + (dzdu > 1e-3 ? Math.atan2(dlat, dzdu) : 0), speed = v0 * (1 - u);
  return { visible: true, p: [home.p[0] + lat, 0, home.p[2] - back], yaw, pitch: 0.035 * (1 - Math.exp(-(t - T0) / 0.12)), roll: 0, wheelSpin: -(back / r), speed, brake: u > 0.05, lightsOn: true, headlights: true, doorOpen: 0 };
};
// the roof bar of the police car: red on one side, blue on the other, alternating (0..1 each). `on` is whether the bar is lit at all at t.
export const policeLightsAt = (t: number, pal: PalName = 'night') => {
  const p = vehiclePose('police', t, pal), on = p.visible && p.lightsOn, k = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 2.1);
  const f = (u: number) => sm((u - 0.5) / 0.3);
  return { on, red: on ? f(k) : 0, blue: on ? f(1 - k) : 0 };
};
// the ambulance's blue bar: two blocks alternating at a different rate
export const ambulanceLightsAt = (t: number, pal: PalName = 'night') => {
  const p = vehiclePose('ambulance', t, pal), on = p.visible && p.lightsOn && pal !== 'dawn', k = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 2.7 + 1.0), f = (u: number) => sm((u - 0.5) / 0.3);
  return { on, a: on ? f(k) : 0, b: on ? f(1 - k) : 0 };
};
// world position of a point given in a vehicle's own frame (x left, y up, z forward)
export const vehiclePt = (pose: Pose, l: V3): V3 => {
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
  return [pose.p[0] + c * l[0] + s * l[2], pose.p[1] + l[1], pose.p[2] - s * l[0] + c * l[2]];
};

// ============================================================================================ loft bodies
type Fn = (s: number) => number;
// a smooth curve through (s, value) control points: monotone cubic (no overshoot)
export const curve = (pts: [number, number][]): Fn => {
  const n = pts.length, d: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0 || i === n - 1) { d.push(0); continue; }
    const a = (pts[i][1] - pts[i - 1][1]) / (pts[i][0] - pts[i - 1][0]), b = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
    d.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return (s: number) => {
    if (s <= pts[0][0]) return pts[0][1]; if (s >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (i < n - 2 && s > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], u = (s - pts[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * pts[i][1] + (u3 - 2 * u2 + u) * d[i] * h + (-2 * u3 + 3 * u2) * pts[i + 1][1] + (u3 - u2) * d[i + 1] * h;
  };
};
export type Arch = { s: number; y: number; R: number };
export type LoftSpec = { L: number; H: number; N: number; yLow: Fn; yBelt: Fn; yTop: Fn; hwLow: Fn; hwBelt: Fn; hwTop: Fn; rTop: Fn; arches: Arch[]; hwIn: number; round: [number, number]; capRear?: boolean };
const NP = 11;
const station = (sp: LoftSpec, s: number) => {
  const dF = sp.L / 2 - s, dR = s + sp.L / 2;
  const kf = dF < sp.round[0] ? Math.sqrt(Math.max(0, 1 - ((sp.round[0] - dF) / sp.round[0]) ** 2)) : 1;
  const kr = sp.capRear ? 1 : dR < sp.round[1] ? Math.sqrt(Math.max(0, 1 - ((sp.round[1] - dR) / sp.round[1]) ** 2)) : 1;
  const k = Math.min(kf, kr);
  const yl = sp.yLow(s), hb = sp.hwBelt(s) * k, hl = Math.min(sp.hwLow(s) * k, hb), ht = sp.hwTop(s) * k;
  let yA = yl + 0.05, inArch = false;
  for (const a of sp.arches) { const dx = s - a.s; if (Math.abs(dx) < a.R) { inArch = true; yA = Math.max(yA, a.y + Math.sqrt(a.R * a.R - dx * dx)); } }
  const yt = sp.yTop(s), rt = sp.rTop(s);
  let yb = sp.yBelt(s); yA = Math.min(yA, yb - 0.08);
  const hS = inArch ? Math.min(sp.hwIn, hb) : hb * 0.97;
  const y5 = Math.max(yA + 0.03, yl + (yb - yl) * 0.55); yb = Math.max(yb, y5 + 0.02);
  const y7 = yb + (yt - yb) * 0.42, y8 = Math.max(y7 + 0.01, yt - rt), y9 = Math.max(y8 + 0.005, yt - rt * 0.18), y10 = Math.max(y9 + 0.003, yt);
  return [[0, yl], [hl, yl], [hS, yl + 0.04], [hS, yA], [hb * 0.985, yA], [hb, y5], [hb, yb], [hb + (ht - hb) * 0.4, y7], [ht, y8], [ht * 0.62, y9], [0, y10]] as [number, number][];
};
// one half of the body (side = +1 for x > 0), with UVs projected from the side; u is flipped on the +x half so lettering reads left to right from outside
export const loftHalf = (sp: LoftSpec, side: 1 | -1) => {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= sp.N; i++) {
    const s = -sp.L / 2 + (sp.L * i) / sp.N, pts = station(sp, s);
    for (const [x, y] of pts) { pos.push(side * x, y, s); uv.push(side === 1 ? 0.5 - s / sp.L : s / sp.L + 0.5, y / sp.H); }
  }
  for (let i = 0; i < sp.N; i++) for (let j = 0; j < NP - 1; j++) { const a = i * NP + j, b = (i + 1) * NP + j; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const fin = (flip: boolean) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const id = flip ? idx.map((_, q) => idx[q - (q % 3) + (2 - (q % 3))]) : idx; g.setIndex(id); g.computeVertexNormals(); return g;
  };
  let g = fin(false);
  // orientation check on a shoulder vertex in the middle: the normal must point out of the body
  const n = g.attributes.normal as THREE.BufferAttribute, vi = Math.floor(sp.N / 2) * NP + 6;
  if (n.getX(vi) * side < 0) g = fin(true);
  const n2 = g.attributes.normal as THREE.BufferAttribute, p2 = g.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < n2.count; v++) if (Math.abs(p2.getX(v)) < 1e-5) { n2.setX(v, 0); const l = Math.hypot(n2.getY(v), n2.getZ(v)) || 1; n2.setY(v, n2.getY(v) / l); n2.setZ(v, n2.getZ(v) / l); }
  // the flat rear wall (vans): a fan over the half section at the rear station
  if (sp.capRear) {
    const pts = station(sp, -sp.L / 2), cp: number[] = [], cu: number[] = [], ci: number[] = [];
    pts.forEach(([x, y]) => { cp.push(side * x, y, -sp.L / 2); cu.push(side === 1 ? 0.5 + 0.5 : 0.0, y / sp.H); });
    for (let j = 1; j < pts.length - 1; j++) ci.push(0, side === 1 ? j + 1 : j, side === 1 ? j : j + 1);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); cg.setIndex(ci); cg.computeVertexNormals();
    return { body: g, cap: cg };
  }
  return { body: g, cap: null as THREE.BufferGeometry | null };
};

// ============================================================================================ painting helpers
const FONT = (w: number, px: number) => `${w} ${px}px Inter, "Open Sans", Arial, sans-serif`;
type PT = (s: number, y: number) => [number, number];
const fillPoly = (g: CanvasRenderingContext2D, P: PT, pts: [number, number][], fill: string | CanvasGradient) => { g.beginPath(); pts.forEach(([s, y], i) => { const [x, yy] = P(s, y); if (i) g.lineTo(x, yy); else g.moveTo(x, yy); }); g.closePath(); g.fillStyle = fill; g.fill(); };
const glassFill = (g: CanvasRenderingContext2D, y0: number, y1: number) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#26304C'); gr.addColorStop(0.55, '#0E1424'); gr.addColorStop(1, '#06080F'); return gr; };
const textAt = (g: CanvasRenderingContext2D, P: PT, s: number, y: number, txt: string, px: number, col: string, w = 900, maxW = 0) => {
  const [x, yy] = P(s, y); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = px; g.font = FONT(w, size);
  if (maxW) while (g.measureText(txt).width > maxW && size > 8) { size -= 2; g.font = FONT(w, size); }
  g.fillText(txt, x, yy);
};
// the glass band along a roof curve (windscreen / rear window seen from the side projection): a thick line along (s, yTop(s))
const bandAlong = (g: CanvasRenderingContext2D, P: PT, f: Fn, s0: number, s1: number, thick: number, fill: string | CanvasGradient) => {
  const up: [number, number][] = [], dn: [number, number][] = [];
  for (let k = 0; k <= 24; k++) { const s = s0 + ((s1 - s0) * k) / 24, y = f(s); up.push([s, y + thick]); dn.push([s, y - thick]); }
  fillPoly(g, P, [...up, ...dn.reverse()], fill);
};

type SideCtx = { g: CanvasRenderingContext2D; P: PT; W: number; Ht: number; sp: LoftSpec; r: () => number };
const bodyTex = (key: string, W: number, Ht: number, sp: LoftSpec, flip: boolean, paint: (c: SideCtx) => void) => ct(key + (flip ? 'R' : 'L'), W, Ht, (g, r) => {
  const P: PT = (s, y) => [(flip ? 0.5 - s / sp.L : s / sp.L + 0.5) * W, (1 - y / sp.H) * Ht];
  paint({ g, P, W, Ht, sp, r });
});

// ============================================================================================ wheels, lights, small parts
const tyreGeo = (R: number, w: number, Rr: number) => {
  const prof = [[Rr - 0.01, -w / 2 + 0.01], [Rr + 0.035, -w / 2], [R - 0.035, -w / 2 + 0.015], [R - 0.004, -w / 2 + 0.065], [R, -w / 4], [R, w / 4], [R - 0.004, w / 2 - 0.065], [R - 0.035, w / 2 - 0.015], [Rr + 0.035, w / 2], [Rr - 0.01, w / 2 - 0.01]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 32); return put(g, 0, 0, 0, 0, 0, Math.PI / 2);
};
const rimGeo = (Rr: number, w: number, spokes: number) => {
  const p: THREE.BufferGeometry[] = [put(new THREE.CylinderGeometry(Rr - 0.01, Rr - 0.01, w * 0.6, 28), 0, 0, 0, 0, 0, Math.PI / 2), put(new THREE.TorusGeometry(Rr - 0.012, 0.012, 6, 28), w * 0.3, 0, 0, 0, Math.PI / 2, 0), put(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 12), w * 0.31, 0, 0, 0, 0, Math.PI / 2)];
  for (let k = 0; k < spokes; k++) { const a = (k / spokes) * Math.PI * 2; p.push(put(new THREE.BoxGeometry(0.02, 0.06, Rr * 0.88), w * 0.28, Math.cos(a) * Rr * 0.5, Math.sin(a) * Rr * 0.5, a + Math.PI / 2 * 0, 0, 0)); }
  return merge(p);
};
const wheelAssembly = (R: number, w: number, Rr: number, spokes: number, rimMat: THREE.Material, tyreMat: THREE.Material, discMat: THREE.Material) => {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(tyreGeo(R, w, Rr), tyreMat); tyre.castShadow = true; g.add(tyre);
  g.add(new THREE.Mesh(rimGeo(Rr, w, spokes), rimMat));
  g.add(new THREE.Mesh(merge([put(new THREE.CylinderGeometry(Rr - 0.045, Rr - 0.045, 0.03, 24), -w * 0.18, 0, 0, 0, 0, Math.PI / 2), bx(0.07, 0.07, 0.09, -w * 0.18, Rr * 0.5, 0)]), discMat));
  return g;
};
const headLamp = (w: number, h: number, lens: THREE.Material, house: THREE.Material) => { const g = new THREE.Group(); g.add(new THREE.Mesh(bx(w, h, 0.07, 0, 0, 0), house), new THREE.Mesh(bx(w - 0.05, h - 0.035, 0.05, 0, 0, 0.025), lens)); return g; };
const glowMat = (c: string) => new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
const lamp = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const carMat = (tex: THREE.Texture, o: { rough?: number; metal?: number; bump?: number } = {}) => { const m = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: o.bump ?? 1.2, roughness: o.rough ?? 0.14, metalness: o.metal ?? 0.15 }); m.name = 'carpaint'; return m; };
let BLOB: THREE.Texture | null = null;
const blob = () => (BLOB ??= ct('c_blob', 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }));
const contact = (w: number, l: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: blob(), color: '#05040A', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 2; return m; };
const plateTex = (key: string) => ct('c_plate_' + key, 256, 64, (g) => {
  g.fillStyle = '#F2F2EE'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#18181C'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60); g.fillStyle = '#1B3F8A'; g.fillRect(4, 4, 40, 56); g.fillStyle = '#FFF'; g.font = FONT(900, 16); g.textAlign = 'center'; g.fillText('KZ', 24, 44); g.fillStyle = '#FFD23A'; g.beginPath(); g.arc(24, 20, 7, 0, 7); g.fill();
  g.fillStyle = '#18181C'; g.font = FONT(900, 40); g.fillText(key, 150, 46);
});

export type VehicleRig = { root: THREE.Group; wheels: THREE.Group[]; body: THREE.Group; set: (pose: Pose, t: number, pal: PalName) => void };

// shared: the two body halves + caps with materials, shadows
const bodyHalves = (key: string, sp: LoftSpec, W: number, Ht: number, paint: (c: SideCtx) => void, o: { rough?: number } = {}) => {
  const g = new THREE.Group();
  for (const side of [1, -1] as const) {
    const flip = side === 1, tex = bodyTex(key, W, Ht, sp, flip, paint), { body, cap } = loftHalf(sp, side);
    const m = carMat(tex, o), mesh = new THREE.Mesh(body, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    if (cap) { const cm = new THREE.Mesh(cap, carMat(tex, o)); cm.castShadow = true; cm.userData.cap = true; g.add(cm); }
  }
  return g;
};
const placeWheels = (rig: THREE.Group, wheels: THREE.Group[], R: number, w: number, Rr: number, spokes: number, axles: number[], track: number) => {
  const rimMat = X.M.metal('rim', '#B6BAC0', { rough: 0.3, metal: 0.9 }), tyreMat = new THREE.MeshStandardMaterial({ map: X.tyreTex(), bumpMap: X.tyreTex(), bumpScale: 2, roughness: 0.55 }), disc = X.M.metal('disc', '#3A3C40', { rough: 0.5, metal: 0.7 });
  for (const s of axles) for (const side of [1, -1]) {
    const wh = wheelAssembly(R, w, Rr, spokes, rimMat, tyreMat, disc), pivot = new THREE.Group(); pivot.position.set(side * track / 2, R, s); if (side === -1) wh.scale.x = -1; pivot.add(wh); rig.add(pivot); wheels.push(wh);
  }
};

// ============================================================================================ POLICE CAR
const PL = 4.9, PH = 1.6;
const policeSpec = (): LoftSpec => ({
  L: PL, H: PH, N: 76,
  yLow: curve([[-2.45, 0.4], [-2.2, 0.26], [-1.8, 0.2], [1.8, 0.2], [2.2, 0.28], [2.45, 0.38]]),
  yBelt: curve([[-2.45, 0.86], [-2.0, 0.9], [-1.0, 0.9], [1.0, 0.88], [2.0, 0.84], [2.45, 0.7]]),
  yTop: curve([[-2.45, 0.9], [-2.1, 0.96], [-1.5, 0.96], [-1.3, 1.0], [-0.7, 1.4], [-0.3, 1.455], [0.3, 1.455], [0.55, 1.4], [0.95, 0.99], [1.3, 0.95], [2.0, 0.9], [2.3, 0.86], [2.45, 0.72]]),
  hwLow: curve([[-2.45, 0.62], [-2, 0.8], [2, 0.8], [2.45, 0.6]]), hwBelt: curve([[-2.45, 0.8], [-2.1, 0.91], [-1.4, 0.93], [1.4, 0.93], [2.1, 0.9], [2.45, 0.8]]),
  hwTop: curve([[-2.45, 0.7], [-1.9, 0.82], [-1.3, 0.78], [-0.7, 0.7], [0.5, 0.7], [1.0, 0.8], [2.0, 0.88], [2.45, 0.8]]),
  rTop: curve([[-2.45, 0.12], [-1.5, 0.1], [-0.7, 0.2], [0.5, 0.2], [1.0, 0.08], [2.45, 0.08]]),
  arches: [{ s: 1.42, y: 0.34, R: 0.43 }, { s: -1.42, y: 0.34, R: 0.43 }], hwIn: 0.6, round: [0.38, 0.4],
});
const paintPolice = (c: SideCtx) => {
  const { g, P, W, Ht, sp } = c;
  const gr = g.createLinearGradient(0, 0, 0, Ht); gr.addColorStop(0, '#F8FAFC'); gr.addColorStop(0.6, '#E6EAEE'); gr.addColorStop(1, '#BFC5CC'); g.fillStyle = gr; g.fillRect(0, 0, W, Ht);
  // the dark-blue stripe along the doors and wings, a light-blue line above it
  fillPoly(g, P, [[-2.5, 0.3], [-2.5, 0.8], [-1.2, 0.74], [1.7, 0.72], [2.5, 0.6], [2.5, 0.3]], '#142A5E');
  fillPoly(g, P, [[-2.5, 0.8], [-1.2, 0.745], [1.7, 0.725], [2.5, 0.61], [2.5, 0.64], [1.7, 0.76], [-1.2, 0.78], [-2.5, 0.84]], '#3C8CE0');
  // black sills and bumper bands
  fillPoly(g, P, [[-2.5, 0.12], [-2.5, 0.3], [2.5, 0.3], [2.5, 0.12]], '#14151A');
  fillPoly(g, P, [[2.18, 0.3], [2.18, 0.5], [2.5, 0.5], [2.5, 0.3]], '#1A1B20'); fillPoly(g, P, [[-2.5, 0.3], [-2.5, 0.52], [-2.2, 0.52], [-2.2, 0.3]], '#1A1B20');
  // windows: the doors' glass, the quarter light, the windscreen and rear window along the roof curve
  const gl = glassFill(g, P(0, 1.4)[1], P(0, 0.9)[1]);
  fillPoly(g, P, [[0.64, 0.905], [0.0, 0.905], [-0.02, 1.375], [0.3, 1.375]], gl);
  fillPoly(g, P, [[-0.08, 0.905], [-0.96, 0.905], [-1.04, 1.16], [-0.66, 1.375], [-0.08, 1.375]], gl);
  fillPoly(g, P, [[-1.02, 0.905], [-1.3, 0.905], [-1.28, 1.0], [-1.1, 1.13]], gl);
  bandAlong(g, P, sp.yTop, 0.44, 0.97, 0.05, gl); bandAlong(g, P, sp.yTop, -1.4, -0.62, 0.05, gl);
  g.strokeStyle = 'rgba(190,196,204,0.9)'; g.lineWidth = 5; g.beginPath(); const [x0, y0] = P(-1.3, 0.905), [x1, y1] = P(0.66, 0.905); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();   // chrome waist strip
  g.fillStyle = 'rgba(160,180,255,0.1)'; for (const [a, b] of [[0.45, 0.55], [-0.5, -0.4]]) fillPoly(g, P, [[a, 0.905], [a + 0.12, 0.905], [b + 0.1, 1.375], [b - 0.02, 1.375]], 'rgba(150,170,240,0.12)');
  // door shut lines, handles, the fuel flap
  g.strokeStyle = 'rgba(8,8,12,0.9)'; g.lineWidth = 3; for (const s of [0.66, -0.04, -1.02]) { const [a, b] = P(s, 0.3), [cc, d] = P(s - 0.02, 0.9); g.beginPath(); g.moveTo(a, b); g.lineTo(cc, d); g.stroke(); }
  g.fillStyle = '#C8CCD2'; for (const s of [0.08, -0.84]) { const [x, y] = P(s, 0.83); g.fillRect(x - 22, y - 5, 44, 10); }
  g.strokeStyle = 'rgba(8,8,12,0.7)'; g.lineWidth = 2; { const [x, y] = P(-1.62, 0.78); g.strokeRect(x - 14, y - 16, 28, 32); }
  // lettering on the stripe: ПОЛИЦИЯ on the doors, POLICE on the rear wing, 102 on the front wing
  textAt(g, P, -0.18, 0.54, 'ПОЛИЦИЯ', 92, '#FFFFFF', 900, 520); textAt(g, P, -1.72, 0.54, 'POLICE', 62, '#FFFFFF', 900, 340); textAt(g, P, 1.55, 0.52, '102', 56, '#FFD23A', 900, 150);
  // the coat-of-arms roundel on the front door, above the stripe
  { const [x, y] = P(0.3, 0.8); g.fillStyle = '#1B3F8A'; g.beginPath(); g.arc(x, y - 4, 24, 0, 7); g.fill(); g.strokeStyle = '#FFD23A'; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 4, 24, 0, 7); g.stroke(); g.fillStyle = '#FFD23A'; g.beginPath(); g.arc(x, y - 4, 10, 0, 7); g.fill(); }
  // the arches: black, painted over everything (the inset wall projects into this circle)
  for (const a of sp.arches) { const [x, y] = P(a.s, a.y), rpx = (a.R / sp.L) * W; g.fillStyle = '#07070A'; g.beginPath(); g.arc(x, y, rpx * 0.99, 0, 7); g.fill(); }
  // road grime low on the doors and a fine speckle
  const dg = g.createLinearGradient(0, P(0, 0.5)[1], 0, P(0, 0.12)[1]); dg.addColorStop(0, 'rgba(30,26,24,0)'); dg.addColorStop(1, 'rgba(30,26,24,0.45)'); g.fillStyle = dg; g.fillRect(0, P(0, 0.5)[1], W, P(0, 0.12)[1] - P(0, 0.5)[1]);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(20,20,24,${0.04 + c.r() * 0.12})`; g.fillRect(c.r() * W, c.r() * Ht, 1 + c.r() * 2, 1 + c.r() * 2); }
};
export const buildPolice = (): VehicleRig => {
  const root = new THREE.Group(), body = new THREE.Group(), wheels: THREE.Group[] = [];
  const sp = policeSpec(); body.add(bodyHalves('car_police', sp, 2048, 640, paintPolice)); root.add(body);
  placeWheels(body, wheels, 0.34, 0.235, 0.235, 5, [1.42, -1.42], 1.6);
  root.add(contact(2.3, 5.3));
  const black = X.M.metal('trimblack', '#101114', { rough: 0.4, metal: 0.4 }), chrome = X.M.metal('chrome', '#C8CCD2', { rough: 0.15, metal: 1.0 });
  // front: headlights (LED strips) and a grille, a low air intake; rear: tail lights, a spoiler lip; plates; mirrors; wipers; antenna
  const head = lamp('#F4F8FF', 3.2), tail = lamp('#FF2A1A', 0.7);
  for (const s of [1, -1]) {
    const hl = headLamp(0.36, 0.08, head, black); hl.position.set(s * 0.62, 0.74, 2.33); hl.rotation.y = s * 0.4; body.add(hl);
    const tl = headLamp(0.34, 0.09, tail, black); tl.position.set(s * 0.66, 0.9, -2.38); tl.rotation.y = Math.PI - s * 0.3; body.add(tl);
    body.add(assignObj(new THREE.Mesh(merge([bx(0.1, 0.07, 0.18, 0, 0, 0), bx(0.025, 0.03, 0.18, s * 0.04, 0.0, 0.02)]), black), { position: new THREE.Vector3(s * 0.99, 1.04, 0.58) }));   // mirror
    body.add(assignObj(new THREE.Mesh(bx(0.04, 0.02, 0.3, 0, 0, 0), chrome), { position: new THREE.Vector3(s * 0.99, 1.0, 0.7) }));
  }
  body.add(new THREE.Mesh(merge([bx(0.9, 0.2, 0.05, 0, 0.58, 2.42), bx(0.66, 0.1, 0.05, 0, 0.78, 2.4), bx(0.9, 0.07, 0.06, 0, 0.45, 2.41)]), black));   // grille + intake
  body.add(new THREE.Mesh(bx(0.5, 0.13, 0.03, 0, 0.56, 2.45), new THREE.MeshStandardMaterial({ map: plateTex('102'), roughness: 0.5 })));
  body.add(assignObj(new THREE.Mesh(bx(0.5, 0.13, 0.03, 0, 0.66, -2.43), new THREE.MeshStandardMaterial({ map: plateTex('A 102 KZ'), roughness: 0.5 })), {}));
  body.add(new THREE.Mesh(merge([bx(0.95, 0.05, 0.12, 0, 0.99, -2.3), bx(0.7, 0.02, 0.5, 0.0, 1.0, 1.15)]), black));   // trunk lip, wiper area
  body.add(new THREE.Mesh(cy(0.006, 0.006, 0.5, 0.0, 1.7, -1.1, 4), black));
  // roof light bar: a black base, a red block (left, x > 0) and a blue block (right), clear domes that glow
  const bar = new THREE.Group(); bar.position.set(0, 1.46, 0.0); body.add(bar);
  const redM = lamp('#FF2020', 0.2), blueM = lamp('#2A5CFF', 0.2);
  bar.add(new THREE.Mesh(merge([bx(1.32, 0.05, 0.3, 0, 0.025, 0), bx(0.1, 0.05, 0.22, -0.7, 0.0, 0), bx(0.1, 0.05, 0.22, 0.7, 0.0, 0)]), black));
  const dome = (w: number) => put(new THREE.CylinderGeometry(0.1, 0.1, w, 12, 1, false, 0, Math.PI), 0, 0, 0, 0, 0, Math.PI / 2);
  const redBlock = new THREE.Mesh(merge([bx(0.6, 0.1, 0.24, 0, 0.05, 0), put(new THREE.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.0, 0.08, 0, 0, 0, 0, 2.2, 0.45, 1.0)]), redM); redBlock.position.set(0.33, 0.05, 0); bar.add(redBlock);
  const blueBlock = redBlock.clone(); blueBlock.material = blueM; blueBlock.position.set(-0.33, 0.05, 0); bar.add(blueBlock);
  const gRed = new THREE.Sprite(glowMat('#FF3A2A')), gBlue = new THREE.Sprite(glowMat('#3A70FF')); gRed.position.set(0.33, 0.2, 0); gBlue.position.set(-0.33, 0.2, 0); gRed.scale.setScalar(2.6); gBlue.scale.setScalar(2.6); bar.add(gRed, gBlue);
  const gHead = [1, -1].map((s) => { const sp2 = new THREE.Sprite(glowMat('#F0F4FF')); sp2.position.set(s * 0.6, 0.73, 2.5); sp2.scale.setScalar(0.85); body.add(sp2); return sp2; });
  const gTail = [1, -1].map((s) => { const sp2 = new THREE.Sprite(glowMat('#FF3020')); sp2.position.set(s * 0.66, 0.9, -2.5); sp2.scale.setScalar(0.9); body.add(sp2); return sp2; });
  const set = (pose: Pose, t: number, pal: PalName) => {
    root.visible = pose.visible; if (!pose.visible) return;
    root.position.set(...pose.p); root.rotation.set(0, pose.yaw, 0); body.rotation.set(pose.pitch, 0, pose.roll); body.position.y = 0;
    wheels.forEach((w) => (w.parent!.rotation.x = pose.wheelSpin));
    const L = policeLightsAt(t, pal); const kr = 0.2 + 5.5 * L.red, kb = 0.2 + 6 * L.blue;
    redM.color.set('#FF2020').multiplyScalar(kr); blueM.color.set('#2A5CFF').multiplyScalar(kb);
    (gRed.material as THREE.SpriteMaterial).opacity = L.red; (gBlue.material as THREE.SpriteMaterial).opacity = L.blue; gRed.visible = L.red > 0.02; gBlue.visible = L.blue > 0.02;
    const hl = pose.headlights ? 1 : 0.0; head.color.set('#F4F8FF').multiplyScalar(0.25 + 3 * hl); gHead.forEach((g) => { (g.material as THREE.SpriteMaterial).opacity = hl; g.visible = hl > 0; });
    tail.color.set('#FF2A1A').multiplyScalar(pose.brake ? 3.2 : 0.7); gTail.forEach((g) => { (g.material as THREE.SpriteMaterial).opacity = pose.brake ? 0.9 : 0.25; });
  };
  return { root, wheels, body, set };
};

// ============================================================================================ AMBULANCE
const AL = 5.6, AH = 2.72;
const ambSpec = (): LoftSpec => ({
  L: AL, H: AH, N: 90,
  yLow: curve([[-2.8, 0.38], [-2.5, 0.34], [-1.0, 0.3], [1.0, 0.3], [2.4, 0.34], [2.8, 0.52]]),
  yBelt: curve([[-2.8, 1.12], [-0.5, 1.1], [0.3, 1.04], [1.8, 1.0], [2.8, 0.9]]),
  yTop: curve([[-2.8, 2.58], [-2.6, 2.62], [0.2, 2.62], [0.4, 2.3], [0.55, 2.12], [0.95, 2.1], [1.15, 1.9], [1.5, 1.4], [1.9, 1.18], [2.4, 1.1], [2.8, 0.98]]),
  hwLow: curve([[-2.8, 0.95], [2.0, 0.95], [2.8, 0.8]]), hwBelt: curve([[-2.8, 1.045], [0.2, 1.05], [0.5, 1.0], [2.2, 0.97], [2.8, 0.88]]),
  hwTop: curve([[-2.8, 1.0], [0.2, 1.0], [0.5, 0.88], [1.0, 0.86], [1.5, 0.9], [2.8, 0.86]]),
  rTop: curve([[-2.8, 0.1], [0.2, 0.1], [0.5, 0.2], [2.8, 0.1]]),
  arches: [{ s: 1.75, y: 0.37, R: 0.47 }, { s: -1.75, y: 0.37, R: 0.47 }], hwIn: 0.7, round: [0.5, 0.05], capRear: true,
});
const paintAmb = (c: SideCtx) => {
  const { g, P, W, Ht, sp } = c;
  const gr = g.createLinearGradient(0, 0, 0, Ht); gr.addColorStop(0, '#FAFBFC'); gr.addColorStop(0.6, '#E8ECEF'); gr.addColorStop(1, '#C0C6CC'); g.fillStyle = gr; g.fillRect(0, 0, W, Ht);
  // the red band, a thin blue line, black lower trim
  fillPoly(g, P, [[-2.9, 0.78], [-2.9, 1.2], [1.2, 1.2], [2.05, 1.12], [2.05, 0.78]], '#D42A2A');
  fillPoly(g, P, [[-2.9, 1.2], [1.2, 1.2], [2.05, 1.12], [2.05, 1.17], [1.2, 1.26], [-2.9, 1.26]], '#1B3F8A');
  fillPoly(g, P, [[-2.9, 0.1], [-2.9, 0.4], [2.9, 0.4], [2.9, 0.1]], '#15161A');
  // the cab: door glass, windscreen along the roof curve; two frosted box windows
  const gl = glassFill(g, P(0, 2.1)[1], P(0, 1.1)[1]);
  fillPoly(g, P, [[1.9, 1.2], [1.0, 1.2], [1.0, 2.04], [1.42, 2.04], [1.62, 1.66]], gl);
  bandAlong(g, P, sp.yTop, 1.2, 1.7, 0.06, gl);
  fillPoly(g, P, [[0.9, 1.2], [0.5, 1.2], [0.5, 2.04], [0.9, 2.04]], '#2A3550');
  for (const [a, b] of [[-0.5, 0.1], [-1.7, -1.1]]) fillPoly(g, P, [[a, 1.5], [b === -1.1 ? -1.1 : 0.1, 1.5], [b === -1.1 ? -1.1 : 0.1, 1.98], [a, 1.98]], '#7E94AE');
  // door lines, handles
  g.strokeStyle = 'rgba(8,8,12,0.9)'; g.lineWidth = 3; for (const s of [1.95, 0.95, 0.48]) { const [a, b] = P(s, 0.4), [cc, d] = P(s, 2.06); g.beginPath(); g.moveTo(a, b); g.lineTo(cc, d); g.stroke(); }
  g.fillStyle = '#B8BCC2'; { const [x, y] = P(1.05, 1.5); g.fillRect(x - 20, y - 5, 40, 10); const [x2, y2] = P(0.55, 1.5); g.fillRect(x2 - 20, y2 - 5, 40, 10); }
  // lettering: ЖЕДЕЛ ЖӘРДЕМ, big 103, the star of life, a red cross
  textAt(g, P, -0.95, 2.3, 'ЖЕДЕЛ ЖӘРДЕМ', 138, '#1B3F8A', 900, 860); textAt(g, P, -1.1, 0.99, 'СКОРАЯ ПОМОЩЬ', 74, '#FFFFFF', 900, 780);
  textAt(g, P, -2.25, 1.75, '103', 120, '#D42A2A', 900, 340);
  { const [x, y] = P(-0.8, 1.74), R = 56; g.fillStyle = '#1B6AC8'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.closePath(); g.fill(); g.strokeStyle = '#FFF'; g.lineWidth = 9; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.78, y + Math.sin(a) * R * 0.78); g.lineTo(x - Math.cos(a) * R * 0.78, y - Math.sin(a) * R * 0.78); g.stroke(); } }
  { const [x, y] = P(-0.85, 0.99); g.fillStyle = '#FFF'; g.fillRect(x - 5, y - 20, 10, 40); g.fillRect(x - 20, y - 5, 40, 10); }
  for (const a of sp.arches) { const [x, y] = P(a.s, a.y), rpx = (a.R / sp.L) * W; g.fillStyle = '#07070A'; g.beginPath(); g.arc(x, y, rpx * 0.99, 0, 7); g.fill(); }
  const dg = g.createLinearGradient(0, P(0, 0.7)[1], 0, P(0, 0.2)[1]); dg.addColorStop(0, 'rgba(30,26,24,0)'); dg.addColorStop(1, 'rgba(30,26,24,0.5)'); g.fillStyle = dg; g.fillRect(0, P(0, 0.7)[1], W, P(0, 0.2)[1] - P(0, 0.7)[1]);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,20,24,${0.03 + c.r() * 0.1})`; g.fillRect(c.r() * W, c.r() * Ht, 1 + c.r() * 2, 1 + c.r() * 2); }
};
export type AmbRig = VehicleRig & { doors: THREE.Group[]; interior: THREE.Group };
export const buildAmbulance = (): AmbRig => {
  const root = new THREE.Group(), body = new THREE.Group(), wheels: THREE.Group[] = [];
  const sp = ambSpec(); body.add(bodyHalves('car_amb', sp, 2048, 1024, paintAmb)); root.add(body);
  placeWheels(body, wheels, 0.37, 0.215, 0.25, 6, [1.75, -1.75], 1.7);
  root.add(contact(2.5, 6.0));
  const black = X.M.metal('trimblack', '#101114', { rough: 0.4, metal: 0.4 }), chrome = X.M.metal('chrome', '#C8CCD2', { rough: 0.15, metal: 1.0 }), alu = X.M.metal('alu', '#8A8E92', { rough: 0.35, metal: 0.8 });
  const head = lamp('#F4F8FF', 3.2), tail = lamp('#FF2A1A', 0.7), amber = lamp('#FFA020', 0.6);
  for (const s of [1, -1]) {
    const hl = headLamp(0.42, 0.14, head, black); hl.position.set(s * 0.68, 0.84, 2.74); hl.rotation.y = s * 0.15; body.add(hl);
    const tl = new THREE.Mesh(bx(0.14, 0.5, 0.06, 0, 0, 0), tail); tl.position.set(s * 1.0, 1.2, -2.82); body.add(tl);
    body.add(assignObj(new THREE.Mesh(merge([bx(0.12, 0.24, 0.1, 0, 0, 0), bx(0.04, 0.04, 0.2, 0, -0.1, 0.1)]), black), { position: new THREE.Vector3(s * 1.16, 1.45, 1.6) }));   // big van mirror
  }
  body.add(new THREE.Mesh(merge([bx(1.2, 0.3, 0.05, 0, 0.7, 2.8), bx(0.8, 0.08, 0.05, 0, 1.0, 2.76), bx(1.8, 0.16, 0.22, 0, 0.4, 2.7), bx(1.7, 0.05, 0.06, 0, 0.55, 2.8)]), black));
  body.add(new THREE.Mesh(bx(0.5, 0.13, 0.03, 0, 0.48, 2.84), new THREE.MeshStandardMaterial({ map: plateTex('103'), roughness: 0.5 })));
  body.add(new THREE.Mesh(merge([bx(2.0, 0.22, 0.2, 0, 0.5, -2.82), bx(0.5, 0.05, 0.1, 0, 0.2, -2.9)]), black));   // rear bumper + step
  // the front amber flashers and the blue bar on the cab roof; a siren horn
  const blueA = lamp('#2A5CFF', 0.2), blueB = lamp('#2A5CFF', 0.2);
  const bar = new THREE.Group(); bar.position.set(0, 2.14, 0.95); body.add(bar);
  bar.add(new THREE.Mesh(merge([bx(1.26, 0.05, 0.28, 0, 0.025, 0), bx(0.06, 0.1, 0.06, -0.6, 0, 0), bx(0.06, 0.1, 0.06, 0.6, 0, 0)]), black));
  const blk = new THREE.Mesh(merge([bx(0.6, 0.1, 0.22, 0, 0.05, 0), put(new THREE.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.08, 0, 0, 0, 0, 2.2, 0.45, 1.0)]), blueA); blk.position.set(0.33, 0.05, 0); bar.add(blk);
  const blk2 = blk.clone(); blk2.material = blueB; blk2.position.set(-0.33, 0.05, 0); bar.add(blk2);
  const gA = new THREE.Sprite(glowMat('#3A70FF')), gB = new THREE.Sprite(glowMat('#3A70FF')); gA.position.set(0.33, 0.2, 0); gB.position.set(-0.33, 0.2, 0); gA.scale.setScalar(2.6); gB.scale.setScalar(2.6); bar.add(gA, gB);
  // side/rear blue strobes (small, in the grille and the rear corners)
  const gHead = [1, -1].map((s) => { const sp2 = new THREE.Sprite(glowMat('#F0F4FF')); sp2.position.set(s * 0.7, 0.84, 2.9); sp2.scale.setScalar(0.9); body.add(sp2); return sp2; });
  const gTail = [1, -1].map((s) => { const sp2 = new THREE.Sprite(glowMat('#FF3020')); sp2.position.set(s * 1.0, 1.2, -2.9); sp2.scale.setScalar(1.0); body.add(sp2); return sp2; });
  // rear: two doors on hinges at the outer edges, a roof-high flat rear; inside, a lit medical bay (shown only when the doors are open)
  const doors: THREE.Group[] = [];
  const doorTex = ct('c_ambdoor', 512, 1024, (g, r) => {
    g.fillStyle = '#F2F4F6'; g.fillRect(0, 0, 512, 1024); g.strokeStyle = 'rgba(10,10,14,0.85)'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 1012);
    fillPoly(g, (s, y) => [s, y], [[0, 640], [0, 800], [512, 800], [512, 640]], '#D42A2A'); fillPoly(g, (s, y) => [s, y], [[0, 628], [512, 628], [512, 640], [0, 640]], '#1B3F8A');
    const gl = glassFill(g, 120, 520); g.fillStyle = gl; g.fillRect(70, 110, 372, 400); g.strokeStyle = '#2A2C30'; g.lineWidth = 12; g.strokeRect(70, 110, 372, 400);
    g.fillStyle = 'rgba(160,180,255,0.15)'; g.beginPath(); g.moveTo(90, 500); g.lineTo(250, 120); g.lineTo(330, 120); g.lineTo(170, 500); g.fill();
    g.fillStyle = '#FFFFFF'; g.font = FONT(900, 70); g.textAlign = 'center'; g.fillText('103', 256, 740);
    g.fillStyle = '#B8BCC2'; g.fillRect(430, 540, 40, 14); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(20,20,24,${0.03 + r() * 0.1})`; g.fillRect(r() * 512, r() * 1024, 1 + r() * 2, 1 + r() * 3); }
  });
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, bumpMap: doorTex, bumpScale: 1.2, roughness: 0.2, metalness: 0.1 });
  const inner = new THREE.MeshStandardMaterial({ color: '#C8CCD0', roughness: 0.6 });
  for (const s of [1, -1]) {
    const hinge = new THREE.Group(); hinge.position.set(s * 1.04, 0, -2.8); body.add(hinge);
    const leaf = new THREE.Mesh(quad(1.0, 1.98, -s * 0.5, 1.4, -0.03, Math.PI), doorMat); leaf.castShadow = true; hinge.add(leaf);
    const back = new THREE.Mesh(quad(1.0, 1.98, -s * 0.5, 1.4, 0.0, 0), inner); hinge.add(back);
    doors.push(hinge);
  }
  const interior = new THREE.Group(); interior.visible = false; body.add(interior);
  const wall = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9AA4B0').multiplyScalar(0.55), side: THREE.FrontSide }), dark = new THREE.MeshBasicMaterial({ color: '#2A2E34' });
  const iw: THREE.BufferGeometry[] = [put(new THREE.PlaneGeometry(2.0, 2.0), 0, 1.4, 0.4, 0, 0, 0), put(new THREE.PlaneGeometry(2.8, 2.0), -1.0, 1.4, -1.4, 0, Math.PI / 2, 0), put(new THREE.PlaneGeometry(2.8, 2.0), 1.0, 1.4, -1.4, 0, -Math.PI / 2, 0), put(new THREE.PlaneGeometry(2.0, 2.8), 0, 2.4, -1.4, Math.PI / 2, 0, 0)];
  interior.add(new THREE.Mesh(merge(iw), wall)); interior.add(new THREE.Mesh(put(new THREE.PlaneGeometry(2.0, 2.8), 0, 0.46, -1.4, -Math.PI / 2, 0, 0), dark));
  const grey = new THREE.MeshBasicMaterial({ color: '#5C6670' }), light = new THREE.MeshBasicMaterial({ color: '#8E98A4' }), whiteM = new THREE.MeshBasicMaterial({ color: '#B8BEC4' });
  // the stretcher on its rails (frame, mattress, belts), a bench seat and cabinets down the right wall, an oxygen bottle, a red kit bag, an IV bag on the ceiling rail
  interior.add(new THREE.Mesh(merge([bx(0.06, 0.06, 2.0, -0.28, 0.82, -1.3), bx(0.06, 0.06, 2.0, 0.48, 0.82, -1.3), bx(0.8, 0.05, 0.05, 0.1, 0.82, -0.35), bx(0.8, 0.05, 0.05, 0.1, 0.82, -2.25), bx(0.05, 0.36, 0.05, -0.26, 0.62, -0.4), bx(0.05, 0.36, 0.05, 0.46, 0.62, -0.4), bx(0.05, 0.36, 0.05, -0.26, 0.62, -2.2), bx(0.05, 0.36, 0.05, 0.46, 0.62, -2.2)]), light));
  interior.add(new THREE.Mesh(bx(0.7, 0.09, 1.9, 0.1, 0.9, -1.3), whiteM));
  interior.add(new THREE.Mesh(merge([bx(0.72, 0.02, 0.06, 0.1, 0.96, -1.1), bx(0.72, 0.02, 0.06, 0.1, 0.96, -1.6)]), grey));
  interior.add(new THREE.Mesh(merge([bx(0.4, 0.5, 2.6, 0.82, 0.7, -1.5), bx(0.34, 0.06, 2.6, 0.84, 0.98, -1.5), bx(0.2, 0.9, 2.5, 0.92, 1.7, -1.5), bx(0.16, 0.5, 0.5, -0.9, 0.7, -0.5)]), light));
  interior.add(new THREE.Mesh(merge([cy(0.08, 0.08, 0.5, 0.8, 1.35, -2.5, 12), cy(0.04, 0.04, 0.1, 0.8, 1.65, -2.5, 8)]), new THREE.MeshBasicMaterial({ color: '#2E7A4A' })));
  interior.add(new THREE.Mesh(bx(0.4, 0.25, 0.2, 0.2, 1.1, -0.3), new THREE.MeshBasicMaterial({ color: '#B03030' })));
  interior.add(new THREE.Mesh(merge([bx(0.04, 0.04, 2.4, -0.5, 2.5, -1.5), put(new THREE.SphereGeometry(0.1, 8, 6), -0.5, 2.3, -1.5, 0, 0, 0, 0.7, 1.2, 0.5)]), new THREE.MeshBasicMaterial({ color: '#C8E0F0' })));
  interior.add(new THREE.Mesh(merge([bx(0.04, 0.04, 1.8, 0.0, 2.55, -1.4), bx(0.04, 0.04, 1.8, 0.5, 2.55, -1.4)]), new THREE.MeshBasicMaterial({ color: new THREE.Color('#EAF6FF').multiplyScalar(3.5) })));   // LED strips
  const ig = new THREE.Sprite(glowMat('#CFE8FF')); ig.position.set(0.25, 2.3, -1.4); ig.scale.set(3.5, 1.8, 1); interior.add(ig);
  const caps: THREE.Object3D[] = []; body.traverse((o) => { if (o.userData.cap) caps.push(o); });
  const set = (pose: Pose, t: number, pal: PalName) => {
    root.visible = pose.visible; if (!pose.visible) return;
    root.position.set(...pose.p); root.rotation.set(0, pose.yaw, 0); body.rotation.set(pose.pitch, 0, pose.roll);
    wheels.forEach((w) => (w.parent!.rotation.x = pose.wheelSpin));
    caps.forEach((c) => (c.visible = pose.doorOpen < 0.02));
    const open = pose.doorOpen * 1.95; doors[0].rotation.y = -open; doors[1].rotation.y = open;
    interior.visible = pose.doorOpen > 0.02;
    const L = ambulanceLightsAt(t, pal);
    blueA.color.set('#2A5CFF').multiplyScalar(0.2 + 6 * L.a); blueB.color.set('#2A5CFF').multiplyScalar(0.2 + 6 * L.b);
    (gA.material as THREE.SpriteMaterial).opacity = L.a; (gB.material as THREE.SpriteMaterial).opacity = L.b; gA.visible = L.a > 0.02; gB.visible = L.b > 0.02;
    const hl = pose.headlights ? 1 : 0; head.color.set('#F4F8FF').multiplyScalar(0.25 + 3 * hl); gHead.forEach((g) => { (g.material as THREE.SpriteMaterial).opacity = hl; g.visible = hl > 0; });
    tail.color.set('#FF2A1A').multiplyScalar(pose.brake ? 3.2 : 0.7); gTail.forEach((g) => { (g.material as THREE.SpriteMaterial).opacity = pose.brake ? 0.9 : 0.25; });
    void amber; void chrome; void alu;
  };
  return { root, wheels, body, set, doors, interior };
};

// ============================================================================================ the parked Lada (VAZ-2107)
const LL = 4.145, LH = 1.45;
const ladaSpec = (): LoftSpec => ({
  L: LL, H: LH, N: 64,
  yLow: curve([[-2.07, 0.34], [-1.8, 0.24], [1.8, 0.24], [2.07, 0.34]]),
  yBelt: curve([[-2.07, 0.86], [-1.2, 0.9], [1.2, 0.88], [2.07, 0.78]]),
  yTop: curve([[-2.07, 0.78], [-1.9, 0.92], [-1.3, 0.95], [-1.15, 0.97], [-0.7, 1.42], [-0.55, 1.44], [0.2, 1.44], [0.35, 1.4], [0.72, 1.0], [0.95, 0.97], [1.8, 0.92], [2.07, 0.82]]),
  hwLow: curve([[-2.07, 0.66], [-1.8, 0.7], [1.8, 0.7], [2.07, 0.66]]), hwBelt: curve([[-2.07, 0.72], [-1.8, 0.81], [1.8, 0.81], [2.07, 0.74]]),
  hwTop: curve([[-2.07, 0.62], [-1.2, 0.7], [-0.7, 0.62], [0.3, 0.62], [0.8, 0.74], [2.07, 0.74]]),
  rTop: curve([[-2.07, 0.06], [2.07, 0.06]]), arches: [{ s: 1.21, y: 0.29, R: 0.35 }, { s: -1.21, y: 0.29, R: 0.35 }], hwIn: 0.52, round: [0.18, 0.18],
});
const paintLada = (base: string) => (c: SideCtx) => {
  const { g, P, W, Ht, sp } = c;
  g.fillStyle = base; g.fillRect(0, 0, W, Ht);
  const sh = g.createLinearGradient(0, 0, 0, Ht); sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = sh; g.fillRect(0, 0, W, Ht);
  const gl = glassFill(g, P(0, 1.4)[1], P(0, 0.9)[1]);
  fillPoly(g, P, [[0.62, 0.93], [0.0, 0.93], [-0.0, 1.38], [0.3, 1.38]], gl); fillPoly(g, P, [[-0.05, 0.93], [-0.78, 0.93], [-0.66, 1.38], [-0.05, 1.38]], gl);
  fillPoly(g, P, [[-0.82, 0.93], [-1.12, 0.93], [-0.92, 1.2], [-0.74, 1.38]], gl);
  bandAlong(g, P, sp.yTop, 0.38, 0.9, 0.05, gl); bandAlong(g, P, sp.yTop, -1.1, -0.62, 0.05, gl);
  g.strokeStyle = 'rgba(200,204,210,0.85)'; g.lineWidth = 4; { const [a, b] = P(-1.15, 0.93), [cc, d] = P(0.64, 0.93); g.beginPath(); g.moveTo(a, b); g.lineTo(cc, d); g.stroke(); }
  fillPoly(g, P, [[-2.2, 0.12], [-2.2, 0.3], [2.2, 0.3], [2.2, 0.12]], '#1A1A1E');
  fillPoly(g, P, [[-2.2, 0.28], [-2.2, 0.32], [2.2, 0.32], [2.2, 0.28]], 'rgba(200,204,210,0.7)');   // chrome rubbing strip
  g.strokeStyle = 'rgba(8,8,12,0.85)'; g.lineWidth = 3; for (const s of [0.64, -0.03, -0.86]) { const [a, b] = P(s, 0.32), [cc, d] = P(s, 0.93); g.beginPath(); g.moveTo(a, b); g.lineTo(cc, d); g.stroke(); }
  g.fillStyle = '#C8CCD2'; for (const s of [0.1, -0.78]) { const [x, y] = P(s, 0.8); g.fillRect(x - 18, y - 4, 36, 8); }
  for (const a of sp.arches) { const [x, y] = P(a.s, a.y), rpx = (a.R / sp.L) * W; g.fillStyle = '#07070A'; g.beginPath(); g.arc(x, y, rpx * 0.99, 0, 7); g.fill(); }
  for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(20,16,16,${0.05 + c.r() * 0.18})`; g.fillRect(c.r() * W, c.r() * Ht, 1 + c.r() * 3, 1 + c.r() * 3); }   // faded, dirty paint
  const dg = g.createLinearGradient(0, P(0, 0.5)[1], 0, P(0, 0.12)[1]); dg.addColorStop(0, 'rgba(60,40,24,0)'); dg.addColorStop(1, 'rgba(60,40,24,0.5)'); g.fillStyle = dg; g.fillRect(0, P(0, 0.5)[1], W, P(0, 0.12)[1] - P(0, 0.5)[1]);
};
export const buildLada = (base = '#7A2A34'): THREE.Group => {
  const root = new THREE.Group(), wheels: THREE.Group[] = [], sp = ladaSpec(), body = new THREE.Group();
  body.add(bodyHalves('car_lada', sp, 1536, 640, paintLada(base), { rough: 0.22 })); root.add(body);
  placeWheels(body, wheels, 0.285, 0.175, 0.17, 4, [1.21, -1.21], 1.38);
  root.add(contact(1.9, 4.5));
  const black = X.M.metal('trimblack', '#101114', { rough: 0.4, metal: 0.4 }), chrome = X.M.metal('chrome', '#C8CCD2', { rough: 0.15, metal: 1.0 });
  const head = lamp('#E8E4D0', 0.35), tail = lamp('#C02010', 0.5);
  for (const s of [1, -1]) {
    body.add(assignObj(new THREE.Mesh(merge([bx(0.26, 0.12, 0.05, 0, 0, 0)]), head), { position: new THREE.Vector3(s * 0.55, 0.72, 2.06) }));
    body.add(new THREE.Mesh(bx(0.2, 0.1, 0.04, s * 0.62, 0.84, -2.07), tail));
    body.add(assignObj(new THREE.Mesh(merge([bx(0.1, 0.07, 0.16, 0, 0, 0)]), black), { position: new THREE.Vector3(s * 0.91, 1.03, 0.62) }));
  }
  body.add(new THREE.Mesh(merge([bx(0.62, 0.17, 0.04, 0, 0.74, 2.07), bx(1.62, 0.09, 0.14, 0, 0.42, 2.04), bx(1.62, 0.09, 0.14, 0, 0.42, -2.03)]), chrome));   // grille slab + bumpers
  body.add(new THREE.Mesh(bx(0.5, 0.12, 0.03, 0, 0.58, -2.08), new THREE.MeshStandardMaterial({ map: plateTex('777 ABC'), roughness: 0.5 })));
  void black;
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = true; } });
  return root;
};
void hash;
