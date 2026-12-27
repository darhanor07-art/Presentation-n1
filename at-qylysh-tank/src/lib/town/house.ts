// The wooden houses of Aqmola: the soldier's home close up (logs, fallen whitewash, carved shutters, porch) and cheap ones for the town.
// Everything is built in the house's own frame (front toward +z) and placed by position and turn.
import * as THREE from 'three';
import { at, box, cyl, hash, merge, rng } from '../geo';
import { canvasTex, plaster } from '../tex';
import { Bin, lam, noise, type G } from './kit';

export interface Mats { wood: THREE.Material; plain: THREE.Material; plaster: THREE.Material; snow: THREE.Material; win: THREE.MeshBasicMaterial; ice: THREE.Material; brick: THREE.Material; logs: THREE.Material }

const woodGrain = () => canvasTex('town:grain', 256, 256, (g, r) => {
  g.fillStyle = '#d8d0c8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { const y = r() * 256, x = r() * 256, l = 20 + r() * 140; g.strokeStyle = r() < 0.6 ? `rgba(60,30,40,${0.12 + r() * 0.3})` : `rgba(255,245,225,${0.15 + r() * 0.3})`; g.lineWidth = 0.6 + r() * 2.4; for (const dx of [-256, 0]) { g.beginPath(); g.moveTo(x + dx, y); g.bezierCurveTo(x + dx + l * 0.3, y + 2, x + dx + l * 0.6, y - 2, x + dx + l, y + r() * 3 - 1.5); g.stroke(); } }
  for (let i = 0; i < 9; i++) { const x = r() * 250, y = r() * 250; g.fillStyle = 'rgba(50,22,30,0.55)'; g.beginPath(); g.ellipse(x, y, 3 + r() * 4, 1.5 + r() * 2, 0, 0, 7); g.fill(); }
});
/** a log wall as a picture, for the far houses: 1.6 x 1.6 m, six logs */
const logWall = () => canvasTex('town:logwall', 256, 256, (g, r) => {
  const h = 256 / 6;
  for (let i = 0; i < 6; i++) {
    const gr = g.createLinearGradient(0, i * h, 0, (i + 1) * h); gr.addColorStop(0, '#4a3038'); gr.addColorStop(0.25, '#e8d6c4'); gr.addColorStop(0.6, '#b59a88'); gr.addColorStop(1, '#3a2230');
    g.fillStyle = gr; g.fillRect(0, i * h, 256, h);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(60,30,40,${0.15 + r() * 0.2})`; g.fillRect(r() * 256, i * h + 6 + r() * (h - 12), 10 + r() * 50, 1 + r() * 1.6); }
  }
});
/** what one sees in a window at night: lamp light, curtains, a geranium, the cross of the frame */
const windowTex = () => canvasTex('town:window', 128, 160, (g, r) => {
  const gr = g.createRadialGradient(72, 70, 6, 64, 90, 110); gr.addColorStop(0, '#fff2c0'); gr.addColorStop(0.35, '#ffc45e'); gr.addColorStop(1, '#b4561f'); g.fillStyle = gr; g.fillRect(0, 0, 128, 160);
  g.fillStyle = 'rgba(190,70,40,0.7)';
  for (const s of [0, 1]) { g.beginPath(); const x = (v: number) => (s ? 128 - v : v); g.moveTo(x(0), 0); g.lineTo(x(46), 0); g.quadraticCurveTo(x(34), 70, x(8), 104); g.lineTo(x(18), 160); g.lineTo(x(0), 160); g.fill(); }
  g.fillStyle = 'rgba(255,240,215,0.85)'; g.fillRect(0, 0, 128, 14); for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(i * 8.5 + 3, 14, 4, 0, Math.PI); g.fill(); }
  g.fillStyle = '#6a2c22'; g.fillRect(48, 134, 24, 20);
  for (let i = 0; i < 14; i++) { g.fillStyle = r() < 0.3 ? '#d9402c' : '#4c5a26'; g.beginPath(); g.arc(60 + (r() - 0.5) * 34, 124 + (r() - 0.5) * 22, 4 + r() * 4, 0, 7); g.fill(); }
});
const brickTex = () => canvasTex('town:brick', 256, 256, (g, r) => {
  g.fillStyle = '#c9b8ae'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 12; j++) for (let i = -1; i < 5; i++) { g.fillStyle = `hsl(${9 + r() * 12},${48 + r() * 18}%,${30 + r() * 16}%)`; g.fillRect(i * 58 + (j % 2) * 29 + 2, j * 21.33 + 2, 54, 17.5); }
});

export function houseMats(): Mats {
  const win = new THREE.MeshBasicMaterial({ map: windowTex(), vertexColors: true });
  const tx = (t: THREE.Texture, sx: number, sy: number) => { const c = t.clone(); c.repeat.set(sx, sy); c.needsUpdate = true; return c; };
  return {
    wood: lam('town:wood', { map: woodGrain() }), plain: lam('town:plain'), brick: lam('town:brick', { map: tx(brickTex(), 1.25, 1.25) }),
    logs: lam('town:logs', { map: tx(logWall(), 0.625, 0.625) }),
    plaster: lam('town:plaster', { map: plaster('town:plmap', '#f2ece4').map }),
    snow: lam('town:snow', { emissive: new THREE.Color('#26305e'), emissiveIntensity: 0.3 }), win,
    ice: lam('town:ice', { emissive: new THREE.Color('#6478b8'), emissiveIntensity: 0.45 }),
  };
}

/** adds parts in a local frame: placed at (x, 0, z), turned by ry */
export function placer(bin: Bin, x: number, z: number, ry = 0, y = 0) {
  const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  return (m: THREE.Material, g: G, c: string | null = '#ffffff', cast = true) => bin.add(m, g.applyMatrix4(M), c, cast);
}
export type Add = ReturnType<typeof placer>;

/** a thick soft snow cap on a gable roof: ridge along x, eaves at (z = +-hz, y = y0), ridge at y1 */
export function snowRoof(w: number, hz: number, y0: number, y1: number, th: number, seed: number, nx = 40, nz = 10): G {
  const pos: number[] = [], ix: number[] = [], n = nz * 2 + 1;
  const prof: [number, number, boolean][] = [];                                                          // closed loop: top side, lip, underside
  for (let k = 0; k < n; k++) { const s = (k / (n - 1)) * 2 - 1, z = s * hz, y = y0 + (y1 - y0) * (1 - Math.abs(s)); prof.push([z, y + th * (1 - 0.25 * Math.pow(Math.abs(s), 6)) + (Math.abs(s) < 0.15 ? 0.03 : 0), true]); }
  prof.push([hz + th * 0.45, y0 + th * 0.55, true], [hz + th * 0.3, y0 - th * 0.12, false], [hz, y0, false], [0, y1 - 0.02, false], [-hz, y0, false], [-hz - th * 0.3, y0 - th * 0.12, false], [-hz - th * 0.45, y0 + th * 0.55, true]);
  const m = prof.length;
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, edge = Math.min(1, Math.min(u, 1 - u) * w / 0.3), k = Math.sqrt(1 - (1 - edge) * (1 - edge));
    prof.forEach(([z, y, top], j) => {
      const s = Math.abs(z) / hz, roof = y0 + (y1 - y0) * (1 - Math.min(1, s));
      const bump = top ? (noise(u * w * 2.2 + seed, z * 2.5, seed) - 0.5) * th * 0.7 : 0;
      const lip = Math.abs(z) > hz * 0.93 && j >= n ? (noise(u * w * 5, j, seed + 3) - 0.5) * th * 0.7 : 0;
      pos.push((u - 0.5) * w, top ? roof + (y - roof + bump) * (0.25 + 0.75 * k) + lip * 0.5 : y + lip, z + lip * Math.sign(z));
    });
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; ix.push(a, c, b, b, c, d); }
  for (const [i, flip] of [[0, false], [nx, true]] as const) for (let j = 1; j < m - 1; j++) ix.push(...(flip ? [i * m, i * m + j + 1, i * m + j] : [i * m, i * m + j, i * m + j + 1]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  // make sure the faces look outward
  const nr = g.attributes.normal, p = g.attributes.position, top = Math.floor(nx / 2) * m + Math.floor(n / 4);
  if (nr.getY(top) < 0 && p.getY(top) > y0) { const id = g.index!.array as Uint16Array; for (let t = 0; t < id.length; t += 3) { const q = id[t + 1]; id[t + 1] = id[t + 2]; id[t + 2] = q; } g.computeVertexNormals(); }
  return g;
}
/** a heap of snow lying on something flat: a squashed, lumpy dome of radius rx, rz */
export function cushion(rx: number, h: number, rz: number, seed: number, seg = 14): G {
  const g = new THREE.SphereGeometry(1, seg, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sq = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.7), k = 1 + 0.25 * (noise(x * 2.4 + seed, z * 2.4, seed) - 0.5); p.setXYZ(i, sq(x) * rx * k, (y + 0.15) * h * k, sq(z) * rz * k); }
  g.computeVertexNormals(); return g;
}
export function icicles(add: Add, ice: THREE.Material, x0: number, x1: number, y: number, z: number, n: number, seed: number, max = 0.34) {
  for (let i = 0; i < n; i++) {
    const h = hash(i, seed), l = 0.05 + max * h * h * h + 0.04 * hash(i, seed + 1), x = x0 + (x1 - x0) * ((i + hash(i, seed + 2)) / n);
    add(ice, at(new THREE.ConeGeometry(0.012 + l * 0.05, l, 5, 1, true), x, y - l / 2, z + (hash(i, seed + 3) - 0.5) * 0.04, Math.PI, 0, 0), '#cfe2ff', false);
  }
}

/** a window with carved casing and open shutters, on a wall facing +z at (x, y = sill, z) */
export function windowUnit(add: Add, m: Mats, x: number, y: number, z: number, w = 0.82, h = 1.02) {
  const trim = '#efe9e2', blue = '#3f7f9c', deep = '#2a5578';
  const pane = new THREE.PlaneGeometry(w, h);
  add(m.win, pane.translate(x, y + h / 2, z + 0.03), '#ffffff', false);
  for (const [bw, bh, bx, by] of [[w + 0.14, 0.07, 0, -0.03], [w + 0.14, 0.07, 0, h + 0.03], [0.07, h, -w / 2 - 0.035, h / 2], [0.07, h, w / 2 + 0.035, h / 2], [0.035, h, 0, h / 2], [w, 0.035, 0, h * 0.66]]) add(m.wood, box(bw, bh, 0.05, x + bx, y + by, z + 0.055), trim);
  add(m.wood, box(w + 0.36, 0.06, 0.16, x, y - 0.1, z + 0.09), trim);
  add(m.snow, cushion((w + 0.3) / 2, 0.07, 0.09, x * 3).translate(x, y - 0.08, z + 0.1), '#eef2ff', false);
  // the carved apron under the sill and the crown over the window
  const apron = new THREE.Shape(); apron.moveTo(-w / 2 - 0.05, 0); apron.lineTo(w / 2 + 0.05, 0);
  for (let i = 0; i <= 8; i++) { const u = 1 - i / 8, px = (u - 0.5) * (w + 0.1), d = -0.07 - 0.1 * Math.sin(u * Math.PI); apron.lineTo(px, d); if (i < 8) apron.quadraticCurveTo(px - (w + 0.1) / 16, d - 0.09, px - (w + 0.1) / 8, -0.07 - 0.1 * Math.sin((u - 0.125) * Math.PI)); }
  add(m.wood, new THREE.ExtrudeGeometry(apron, { depth: 0.04, bevelEnabled: false }).translate(x, y - 0.13, z + 0.02), blue);
  const crown = new THREE.Shape(), W = w / 2 + 0.19; crown.moveTo(-W, 0); crown.lineTo(W, 0); crown.lineTo(W, 0.12); crown.quadraticCurveTo(W * 0.55, 0.13, W * 0.3, 0.24); crown.quadraticCurveTo(0.1, 0.27, 0, 0.4); crown.quadraticCurveTo(-0.1, 0.27, -W * 0.3, 0.24); crown.quadraticCurveTo(-W * 0.55, 0.13, -W, 0.12);
  add(m.wood, new THREE.ExtrudeGeometry(crown, { depth: 0.07, bevelEnabled: false }).translate(x, y + h + 0.07, z + 0.02), blue);
  add(m.wood, box(W * 2 + 0.08, 0.035, 0.11, x, y + h + 0.2, z + 0.07), trim);
  add(m.wood, at(cyl(0.055, 0.055, 0.03, 10), x, y + h + 0.3, z + 0.08, Math.PI / 2), trim);
  add(m.snow, cushion(W * 0.8, 0.06, 0.07, x * 7).translate(x, y + h + 0.22, z + 0.08), '#eef2ff', false);
  for (const s of [-1, 1]) {                                                                              // shutters, thrown open against the wall
    const sw = w / 2 - 0.01, cx = x + s * (w / 2 + 0.11 + sw / 2), sh = new THREE.Shape();
    sh.moveTo(-sw / 2, 0); sh.lineTo(sw / 2, 0); sh.lineTo(sw / 2, h); sh.quadraticCurveTo(0, h + 0.09, -sw / 2, h);
    add(m.wood, new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }).translate(cx, y, z + 0.04), deep);
    for (const by of [0.07, 0.55]) add(m.wood, box(sw - 0.09, h * 0.36, 0.015, cx, y + by * h + h * 0.18, z + 0.088), blue);
    for (const by of [0.25, 0.73]) {
      add(m.wood, box(0.1, 0.1, 0.012, 0, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 4).setPosition(cx, y + by * h, z + 0.1)), trim);
      for (let k = 0; k < 4; k++) add(m.plain, at(cyl(0.022, 0.022, 0.012, 8), cx + Math.cos(k * Math.PI / 2) * 0.1, y + by * h + Math.sin(k * Math.PI / 2) * 0.1, z + 0.095, Math.PI / 2), '#e8a33c');
    }
    for (const by of [0.15, 0.85]) add(m.plain, box(0.13, 0.025, 0.012, cx - s * (sw / 2 - 0.05), y + by * h, z + 0.1), '#2a2026');
  }
}

/** ragged patch where the clay has fallen off */
function patch(cx: number, cy: number, rx: number, ry: number, seed: number): THREE.Path {
  const r = rng(seed), p = new THREE.Path(), n = 13;
  for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2, k = 0.65 + 0.5 * (i === n ? r.call(null) * 0 + hash(0, seed) : hash(i, seed)); const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; if (i) p.lineTo(x, y); else p.moveTo(x, y); }
  return p;
}
const rect = (x0: number, y0: number, x1: number, y1: number) => { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.closePath(); return p; };
const clayWall = (w: number, h: number, holes: THREE.Path[]) => {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0.06); s.lineTo(w / 2, 0.06); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); s.holes.push(...holes);
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
};

/** the soldier's home: 5 x 3.4 m, eaves 2.75, ridge 4.35. Front toward +z; porch before the door near the right end. Returns the chimney mouth */
export function homeHouse(add: Add, m: Mats) {
  const w = 5.0, d = 3.4, R = 0.14, nLog = 10, H = nLog * R * 1.95, ridge = H + 1.55;
  const logC = ['#8a6248', '#7a5542', '#96705a', '#6f4c40'];
  for (let i = 0; i < nLog; i++) {
    const y = R + i * R * 1.93, c = logC[i % 4];
    for (const s of [-1, 1]) {
      add(m.wood, at(cyl(R, R, w + 0.46, 10), (w + 0.46) / 2, y, s * (d / 2 - R), 0, 0, Math.PI / 2), c);
      add(m.wood, at(cyl(R, R, d + 0.46, 10), s * (w / 2 - R), y + R, -(d + 0.46) / 2, Math.PI / 2), logC[(i + 1) % 4]);
      for (const e of [-1, 1]) {
        add(m.plain, at(new THREE.CircleGeometry(R * 0.9, 10), e * (w / 2 + 0.232), y, s * (d / 2 - R), 0, e * Math.PI / 2), '#c99a6c');
        add(m.plain, at(new THREE.CircleGeometry(R * 0.35, 8), e * (w / 2 + 0.234), y, s * (d / 2 - R), 0, e * Math.PI / 2), '#8a5a40');
      }
      add(m.plain, at(new THREE.CircleGeometry(R * 0.9, 10), s * (w / 2 - R), y + R, d / 2 + 0.232), '#c99a6c');
    }
    add(m.snow, cushion(0.13, 0.06, 0.12, i).translate(-w / 2 - 0.12, y + R - 0.02, d / 2 - R), '#eef2ff', false);
  }
  add(m.plain, box(w - 0.3, H, d - 0.3, 0, H / 2, 0), '#4a3038');
  // whitewashed clay, fallen off in places
  const wins = [-1.62, -0.12], sill = 0.98, ww = 0.82, wh = 1.02, door = [1.25, 2.1] as const;
  const front = [...wins.map(x => rect(x - ww / 2, sill, x + ww / 2, sill + wh)), rect(door[0], 0.1, door[1], 2.45),
    patch(-2.12, 0.52, 0.27, 0.3, 3), patch(-0.85, 0.34, 0.42, 0.2, 9), patch(-0.9, 2.45, 0.24, 0.14, 4), patch(0.82, 1.35, 0.2, 0.36, 12), patch(2.3, 0.6, 0.13, 0.34, 5)];
  add(m.plaster, clayWall(w - 0.06, H - 0.06, front).translate(0, 0, d / 2 - 0.03), '#f6efe6');
  const side = [patch(-0.7, 0.5, 0.4, 0.3, 21), patch(0.8, 1.9, 0.3, 0.3, 23), patch(0.4, 0.3, 0.3, 0.16, 25)];
  for (const s of [1, -1]) add(m.plaster, clayWall(d - 0.06, H - 0.06, s > 0 ? side : []).rotateY(s * Math.PI / 2).translate(s * (w / 2 - 0.03), 0, 0), '#efe8e2');
  // the plinth bank of earth against the cold, with snow on it
  for (const [x, z, rx, rz] of [[-1.3, d / 2 + 0.02, 1.25, 0.26], [0.5, d / 2 + 0.02, 0.75, 0.2], [w / 2, -0.2, 0.3, 1.5], [-w / 2, 0, 0.3, 1.6]] as const) add(m.snow, cushion(rx, 0.2, rz, x * 5 + z).translate(x, 0, z), '#e8edfc');
  for (const x of wins) windowUnit(add, m, x, sill, d / 2 - 0.01, ww, wh);
  // gables and roof
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, ridge - H - 0.04); tri.closePath();
  for (const s of [1, -1]) {
    add(m.wood, new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).rotateY(s * Math.PI / 2).translate(s * (w / 2 - 0.1), H, 0), '#7d5646');
    for (let z = -d / 2 + 0.18; z < d / 2; z += 0.2) add(m.wood, box(0.04, (ridge - H) * (1 - Math.abs(z) / (d / 2)) - 0.04, 0.17, s * (w / 2 - 0.02), H + (ridge - H) * (1 - Math.abs(z) / (d / 2)) / 2, z), hash(Math.round(z * 50), 3) < 0.5 ? '#8d6450' : '#76503f');
    add(m.wood, box(0.06, 0.42, 0.42, s * (w / 2), H + 0.6, 0), '#efe9e2');
    add(m.win, new THREE.PlaneGeometry(0.28, 0.28).rotateY(s * Math.PI / 2).translate(s * (w / 2 + 0.036), H + 0.6, 0), '#8a8aa0', false);
  }
  const hz = d / 2 + 0.34, len = Math.hypot(hz, ridge - H), pitch = Math.atan2(ridge - H, hz);
  for (const s of [1, -1]) {
    add(m.wood, at(box(w + 0.62, 0.09, len), 0, (H + ridge) / 2 - 0.04, s * hz / 2, s * pitch), '#5c3c38');
    for (const e of [-1, 1]) add(m.wood, at(box(0.06, 0.17, len + 0.06), e * (w / 2 + 0.33), (H + ridge) / 2 - 0.08, s * hz / 2, s * pitch), '#3f7f9c');
    // the carved valance along the eave
    for (let x = -w / 2 - 0.2; x <= w / 2 + 0.2; x += 0.13) add(m.wood, at(new THREE.CircleGeometry(0.065, 8, Math.PI, Math.PI), x, H - 0.1, s * (hz - 0.05)), '#efe9e2', false);
    add(m.wood, box(w + 0.62, 0.1, 0.05, 0, H - 0.05, s * (hz - 0.06)), '#efe9e2');
  }
  add(m.snow, snowRoof(w + 0.72, hz + 0.02, H + 0.02, ridge, 0.27, 5, 56, 12), '#f2f4ff');
  icicles(add, m.ice, -w / 2 - 0.25, w / 2 + 0.25, H + 0.0, hz + 0.06, 54, 7, 0.36);
  icicles(add, m.ice, -w / 2 - 0.25, w / 2 + 0.25, H + 0.0, -hz - 0.06, 20, 9, 0.25);
  // chimney
  const cx = -1.25, cz = -0.35, top = ridge + 0.95;
  add(m.brick, box(0.52, top - H, 0.52, cx, (top + H) / 2, cz), '#ffffff');
  add(m.brick, box(0.64, 0.12, 0.64, cx, top, cz), '#e8d0c8');
  add(m.brick, box(0.42, 0.16, 0.42, cx, top + 0.13, cz), '#c8a098');
  add(m.snow, cushion(0.33, 0.14, 0.33, 4).translate(cx, top + 0.2, cz), '#f2f4ff');
  add(m.snow, cushion(0.45, 0.2, 0.3, 8).translate(cx, ridge + 0.13, cz + 0.33), '#f2f4ff');
  // porch: floor, three steps, posts, rail, a little roof under snow, the plank door
  const px = (door[0] + door[1]) / 2, fl = 0.54;
  add(m.wood, box(1.5, 0.1, 0.95, px, fl - 0.05, d / 2 + 0.47), '#8a6450');
  for (let i = 0; i < 9; i++) add(m.wood, box(0.155, 0.02, 0.95, px - 0.66 + i * 0.165, fl + 0.01, d / 2 + 0.47), i % 2 ? '#9a7258' : '#86604c');
  for (let i = 0; i < 3; i++) {
    const y = fl - 0.18 * (i + 1) + 0.09, z = d / 2 + 0.95 + 0.14 + i * 0.27;
    add(m.wood, box(1.2, 0.07, 0.3, px, y + 0.05, z), '#94705a');
    add(m.wood, box(1.14, y, 0.06, px, y / 2, z - 0.12), '#5c3e38');
    for (const s of [-1, 1]) add(m.snow, cushion(0.12, 0.05, 0.14, i * 3 + s).translate(px + s * 0.49, y + 0.08, z), '#eef2ff', false);
  }
  for (const s of [-1, 1]) {
    const x = px + s * 0.69, z = d / 2 + 0.89;
    add(m.wood, box(0.1, 2.0, 0.1, x, fl + 1.0, z), '#efe9e2');
    for (const y of [0.5, 0.56, 1.75]) add(m.wood, box(0.15, 0.04, 0.15, x, fl + y, z), '#3f7f9c');
    add(m.wood, box(0.06, 0.07, 0.86, x, fl + 0.82, d / 2 + 0.45), '#efe9e2');
    for (let i = 0; i < 5; i++) add(m.wood, box(0.035, 0.8, 0.09, x, fl + 0.4, d / 2 + 0.12 + i * 0.16), '#3f7f9c');
    add(m.wood, box(0.08, fl, 0.08, x, fl / 2, z), '#5c3e38');
    add(m.snow, cushion(0.07, 0.07, 0.42, s * 9).translate(x, fl + 0.84, d / 2 + 0.45), '#eef2ff', false);
  }
  add(m.wood, box(1.72, 0.08, 1.25, px, fl + 2.06, d / 2 + 0.5), '#5c3c38');
  add(m.snow, snowRoof(1.8, 0.74, 0, 0.34, 0.17, 11, 18, 6).rotateY(Math.PI / 2).rotateY(-Math.PI / 2).translate(px, fl + 2.1, d / 2 + 0.45), '#f2f4ff');
  icicles(add, m.ice, px - 0.82, px + 0.82, fl + 2.06, d / 2 + 1.2, 17, 31, 0.24);
  for (let i = 0; i < 6; i++) add(m.wood, box(0.138, 1.8, 0.05, px - 0.35 + i * 0.14, fl + 0.9, d / 2 + 0.03), i % 2 ? '#4f7560' : '#46695a');
  for (const y of [0.25, 1.5]) add(m.wood, box(0.82, 0.09, 0.03, px, fl + y, d / 2 + 0.07), '#38564a');
  add(m.plain, at(new THREE.TorusGeometry(0.05, 0.011, 6, 12), px + 0.27, fl + 0.95, d / 2 + 0.1), '#2a2026');
  for (const s of [-1, 1]) add(m.wood, box(0.09, 1.92, 0.08, px + s * 0.47, fl + 0.96, d / 2 + 0.05), '#efe9e2');
  add(m.wood, box(1.06, 0.12, 0.1, px, fl + 1.9, d / 2 + 0.06), '#efe9e2');
  return { chimney: [cx, top + 0.3, cz] as const, lantern: [px - 0.62, fl + 1.72, d / 2 + 1.02] as const };
}

/** a plain house of the town: log or whitewashed, lit windows, snow on the roof. Returns the chimney mouth */
export function townHouse(add: Add, m: Mats, seed: number, w = 6, d = 4.4, H = 2.7, white = false) {
  const r = rng(seed), ridge = H + 1.2 + r() * 0.6, hz = d / 2 + 0.3;
  if (white) add(m.plaster, box(w, H, d, 0, H / 2, 0), r() < 0.5 ? '#efe6dc' : '#dcd8e4'); else add(m.logs, box(w, H, d, 0, H / 2, 0), ['#c9a083', '#b08a7a', '#a87a62'][Math.floor(r() * 3)]);
  const trim = ['#4a86a8', '#5d8a64', '#efe9e2', '#a8584a'][Math.floor(r() * 4)];
  const n = Math.max(2, Math.floor(w / 1.7));
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * w / n;
    add(m.wood, box(0.82, 1.02, 0.06, x, 1.52, s * (d / 2 + 0.02)), trim);
    add(m.win, new THREE.PlaneGeometry(0.64, 0.84).rotateY(s > 0 ? 0 : Math.PI).translate(x, 1.52, s * (d / 2 + 0.056)), r() < 0.8 ? '#ffffff' : '#70709a', false);
    add(m.wood, box(0.035, 0.84, 0.02, x, 1.52, s * (d / 2 + 0.07)), '#efe9e2'); add(m.wood, box(0.64, 0.035, 0.02, x, 1.66, s * (d / 2 + 0.07)), '#efe9e2');
    add(m.wood, box(1.0, 0.14, 0.08, x, 2.1, s * (d / 2 + 0.03)), trim);
  }
  for (const s of [1, -1]) add(m.win, new THREE.PlaneGeometry(0.6, 0.8).rotateY(s * Math.PI / 2).translate(s * (w / 2 + 0.012), 1.5, 0), '#ffffff', false);
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, ridge - H); tri.closePath();
  for (const s of [1, -1]) add(m.wood, new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).rotateY(s * Math.PI / 2).translate(s * (w / 2 - 0.08), H, 0), '#86604e');
  const len = Math.hypot(hz, ridge - H), pitch = Math.atan2(ridge - H, hz);
  for (const s of [1, -1]) add(m.wood, at(box(w + 0.5, 0.1, len), 0, (H + ridge) / 2 - 0.05, s * hz / 2, s * pitch), '#4e3438');
  add(m.snow, snowRoof(w + 0.6, hz, H, ridge, 0.24, seed, 22, 5), '#f0f3ff');
  const cx = (r() - 0.5) * w * 0.5;
  add(m.brick, box(0.45, 1.0, 0.45, cx, ridge + 0.2, 0), '#ffffff');
  add(m.snow, cushion(0.3, 0.12, 0.3, seed).translate(cx, ridge + 0.72, 0), '#f0f3ff');
  add(m.snow, cushion(w * 0.56, 0.3, 0.5, seed + 1).translate(0, 0, d / 2 + 0.1), '#e8edfc', false);
  return [cx, ridge + 0.8, 0] as [number, number, number];
}
export { merge };
