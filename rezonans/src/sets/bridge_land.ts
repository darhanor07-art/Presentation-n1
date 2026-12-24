// Everything on and beyond the banks. REAL SIZES (m): piers 4 x 2.2 at z +-4.45, top 4.5; plinths 1.5 sq to 6.7; cast-iron obelisks to 12.4 (finial 13.6), tied
// at 11.5; road embankments at y 5.2 to x +-75; quay top 2.6, walls into the water, coping, iron rings, steps, boats 5 x 1.6; lanterns 3 m on posts; houses
// 6-9 high with slate roofs, windows 0.8 x 1.25, chimneys; poplars 10-14, willows 6; castle towers r 5.5, h 17, banded slate and white stone, at z -135.
import * as THREE from 'three';
import { at, box, clamp, cyl, hash, lathe, merge, mesh, rng, tube } from '../lib/geo';
import { canvasTex, glow, mat, wood } from '../lib/tex';
import { clock, cyc } from '../lib/loop';
import { windy } from '../lib/wind';
import { edgeL, edgeR, swellAt } from './bridge_sky';
import type { State, V3 } from '../types';

type G = THREE.BufferGeometry;
type Part = [G, string];
const sm = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

/** coursed blocks: w x h metres, courses, grout */
function ashlar(key: string, rows: number, per: number, mw: number, mh: number, base: number, jit: number, round = 2) {
  const t = canvasTex(key, 512, 256, (g, rnd) => {
    g.fillStyle = `rgb(${base * 0.6},${base * 0.6},${base * 0.66})`; g.fillRect(0, 0, 512, 256);
    const h = 256 / rows, w = 512 / per;
    for (let r = 0; r < rows; r++) for (let i = -1; i <= per; i++) {
      const x = i * w + (r % 2) * w * 0.5 + (rnd() - 0.5) * w * 0.15, v = base + (rnd() - 0.5) * jit;
      for (const dx of [-512, 0, 512]) {
        g.fillStyle = `rgb(${v},${v - 3},${v - 8 + rnd() * 6})`; g.beginPath(); g.roundRect(x + dx + 2, r * h + 2, w - 3.5, h - 3.5, round); g.fill();
        g.fillStyle = 'rgba(255,250,235,0.35)'; g.fillRect(x + dx + 4, r * h + 3, w - 9, 2.5);
        g.fillStyle = 'rgba(30,20,50,0.28)'; g.fillRect(x + dx + 4, r * h + h - 6, w - 9, 3);
      }
    }
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(40,30,60,0.16)' : 'rgba(255,250,240,0.16)'; const x = rnd() * 512, y = rnd() * 256, s = 1 + rnd() * rnd() * 6; g.fillRect(x, y, s, s * 0.7); }
    // rain stains
    for (let i = 0; i < 60; i++) { const x = rnd() * 512, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(30,25,45,0.16)'); gr.addColorStop(1, 'rgba(30,25,45,0)'); g.fillStyle = gr; g.fillRect(x, rnd() * 100, 2 + rnd() * 9, 60 + rnd() * 150); }
  });
  t.repeat.set(1 / mw, 1 / mh);
  return t;
}

class Bins {
  private m = new Map<THREE.Material, Part[]>(); private noCast = new Set<THREE.Material>();
  add(m: THREE.Material, g: G, col = '#ffffff', cast = true) { let l = this.m.get(m); if (!l) this.m.set(m, (l = [])); l.push([g, col]); if (!cast) this.noCast.add(m); }
  flush(root: THREE.Object3D) {
    for (const [m, parts] of this.m) { const me = mesh(merge(parts), m, { cast: !this.noCast.has(m), name: m.name }); me.matrixAutoUpdate = false; root.add(me); }
    this.m.clear();
  }
}

/** a gable prism: ridge along x (axis 0) or z (axis 1); base centre at origin */
function gable(len: number, span: number, rise: number, axis: 0 | 1) {
  const s = new THREE.Shape(); s.moveTo(-span / 2, 0); s.lineTo(span / 2, 0); s.lineTo(0, rise); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); g.clearGroups();
  if (axis === 0) g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function land(root: THREE.Group) {
  const B = new Bins();
  const stone = mat('br_stone', { map: ashlar('br_ashlar', 4, 4, 3.2, 1.7, 232, 34), vc: true, rough: 0.85 });
  const slate = mat('br_slate', { map: ashlar('br_slates', 8, 16, 3.2, 1.6, 190, 60, 4), vc: true, rough: 0.55, metal: 0.1 });
  const plasterM = mat('br_house', { map: ashlar('br_housestone', 8, 7, 5, 3, 238, 16), vc: true, rough: 0.9 });
  const ironM = mat('br_ci', { vc: true, rough: 0.42, metal: 0.45 });
  const woodM = wood('br_dockwood', '#a98a6e', { vc: true, rough: 0.7 });
  const cobble = mat('br_cobble', { map: ashlar('br_cobbles', 8, 14, 2.6, 1.3, 205, 56, 11), vc: true, rough: 0.45, metal: 0.05 });
  const lit = glow('br_lit', '#ffb24a', 1.5), dim = mat('br_pane', { color: '#1c2540', rough: 0.15, metal: 0.4 });
  const lamps: V3[] = [], chimneys: V3[] = [];

  // ------------------------------------------------------------ piers, obelisks
  for (const sx of [-36, 36]) {
    const side = Math.sign(sx);
    for (const z of [-4.45, 4.45]) {
      B.add(stone, box(4, 6, 2.2, sx, 1.5, z), '#d9cbb2');
      B.add(stone, box(4.45, 0.5, 2.65, sx, -0.0, z), '#93897a');
      B.add(stone, box(4.3, 0.3, 2.5, sx, 4.62, z), '#efe3cb');
      const nose = gable(5.6, 2.2, 1.5, 0); nose.rotateZ(Math.PI / 2);   // cutwater: a prism standing upright
      const s = new THREE.Shape(); s.moveTo(-2, 0); s.lineTo(2, 0); s.lineTo(0, 1.7); s.closePath();
      const cw = new THREE.ExtrudeGeometry(s, { depth: 4.3, bevelEnabled: false }); cw.clearGroups(); cw.rotateX(-Math.PI / 2); // tip toward -z
      if (z > 0) cw.rotateY(Math.PI);
      cw.computeVertexNormals(); at(cw, sx, -1.5, z + Math.sign(z) * 1.1);
      B.add(stone, cw, '#c2b59d');
      // plinth and obelisk
      B.add(stone, box(1.75, 0.3, 1.75, sx, 4.9, z), '#d6c8ae');
      B.add(stone, box(1.45, 1.55, 1.45, sx, 5.8, z), '#eadcc0');
      B.add(stone, box(1.7, 0.22, 1.7, sx, 6.66, z), '#f4e8ce');
      const shaft = new THREE.CylinderGeometry(0.52, 0.72, 5.4, 4, 1).toNonIndexed(); shaft.rotateY(Math.PI / 4); shaft.computeVertexNormals(); at(shaft, sx, 9.45, z);
      B.add(ironM, shaft, '#4b6b66');
      B.add(ironM, box(1.2, 0.2, 1.2, sx, 6.86, z), '#3b524f'); B.add(ironM, box(1.08, 0.1, 1.08, sx, 7.15, z), '#8d7b4c');
      for (const [y, w] of [[8.9, 0.94], [10.9, 0.83]]) B.add(ironM, box(w, 0.11, w, sx, y, z), '#8d7b4c');
      B.add(ironM, box(1.05, 0.16, 1.05, sx, 12.18, z), '#3b524f'); B.add(ironM, box(0.82, 0.3, 0.82, sx, 12.4, z), '#4b6b66'); B.add(ironM, box(1.12, 0.14, 1.12, sx, 12.62, z), '#3b524f');
      const tip = new THREE.ConeGeometry(0.66, 0.75, 4).toNonIndexed(); tip.rotateY(Math.PI / 4); tip.computeVertexNormals(); at(tip, sx, 13.06, z);
      B.add(ironM, tip, '#4b6b66');
      B.add(ironM, at(new THREE.SphereGeometry(0.17, 8, 5), sx, 13.55, z), '#b99a58');
      // saddle where the cable rides
      B.add(ironM, box(0.5, 0.22, 0.75, sx, 12.34, z - Math.sign(z) * 0.5), '#2b2b36');
      B.add(ironM, at(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 10).rotateX(Math.PI / 2), sx, 12.3, Math.sign(z) * 3.9), '#2b2b36');
    }
    // the wall that joins the piers under the road, and the tie above it
    B.add(stone, box(1.7, 6, 6.8, sx + side * 0.9, 1.45, 0), '#c6b89e');
    for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; B.add(stone, at(new THREE.BoxGeometry(0.25, 0.42, 0.62), sx - side * 0.0, 0.7 + Math.sin(a) * 2.5, Math.cos(a) * 2.5, a - Math.PI / 2, 0, 0), '#efe3cb'); }
    B.add(ironM, box(0.22, 0.14, 8.0, sx, 11.75, 0), '#4b6b66'); B.add(ironM, box(0.2, 0.12, 8.0, sx, 11.1, 0), '#3b524f');
    for (let i = 0; i < 8; i++) { const zz = -3.5 + i; B.add(ironM, at(new THREE.BoxGeometry(0.1, 0.09, 1.15), sx, 11.42, zz, i % 2 ? 0.62 : -0.62), '#4b6b66'); }
    B.add(ironM, at(new THREE.TorusGeometry(0.34, 0.06, 6, 16).rotateY(Math.PI / 2), sx, 12.1, 0), '#b99a58');

    // ------------------------------------------------------------ road embankment, parapet, back-stays
    const mid = side * 57.2;
    B.add(stone, box(38.4, 4.7, 8.6, side * 56.6, 2.75, 0), '#b8ab95');
    B.add(cobble, box(39, 0.12, 7.6, side * 56.5 - side * 0.3, 5.14, 0), '#8d8a96');
    B.add(stone, box(1.4, 0.6, 7.2, side * 36.9, 4.85, 0), '#b8ab95');
    for (const z of [-4.15, 4.15]) {
      B.add(stone, box(36, 0.55, 0.42, mid + side * 0.3, 5.45, z), '#c9bda6');
      B.add(stone, box(36.2, 0.14, 0.56, mid + side * 0.3, 5.78, z), '#ece0c8');
    }
    for (const z of [-3.9, 3.9]) {
      const sg = Math.sign(z);
      B.add(ironM, tube([[sx, 12.4, z], [side * 44, 8.7, z * 1.1], [side * 51.6, 5.6, sg * 5.0]], 0.09, 7), '#3a3a48');
      B.add(stone, box(2.6, 2.6, 1.6, side * 52, 4.3, sg * 5.3), '#c5b9a2');
      B.add(stone, box(2.9, 0.25, 1.9, side * 52, 5.7, sg * 5.3), '#e6dac2');
    }
    // ------------------------------------------------------------ lanterns
    const lantern = (x: number, y: number, z: number, out: number) => {
      B.add(ironM, at(cyl(0.11, 0.06, 2.7, 8), x, y, z), '#2a2b38'); B.add(ironM, at(cyl(0.2, 0.14, 0.25, 8), x, y, z), '#2a2b38');
      B.add(ironM, box(0.06, 0.06, 0.55, x, y + 2.68, z + out * 0.24), '#2a2b38');
      const hz = z + out * 0.45;
      B.add(lit, box(0.26, 0.38, 0.26, x, y + 2.95, hz), '#ffffff', false);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add(ironM, box(0.035, 0.42, 0.035, x + dx * 0.135, y + 2.95, hz + dz * 0.135), '#23242f', false);
      B.add(ironM, at(new THREE.ConeGeometry(0.27, 0.2, 4).rotateY(Math.PI / 4), x, y + 3.25, hz), '#23242f', false);
      B.add(ironM, box(0.3, 0.05, 0.3, x, y + 2.73, hz), '#23242f', false);
      lamps.push([x, y + 2.95, hz]);
    };
    for (const x of [40.5, 49, 58, 68]) for (const z of [-3.95, 3.95]) lantern(side * x, 5.2, z, -Math.sign(z));
    for (const z of [11, 24, -14, -30]) lantern(side * 40.4, 2.6, z, 0.3);

    // ------------------------------------------------------------ quay furniture
    for (let z = -90; z < (side < 0 ? 34 : 66); z += 2.4) {
      if (Math.abs(z) < 5.5) continue;
      const e = side < 0 ? edgeL(z) : edgeR(z), e2 = side < 0 ? edgeL(z + 2.4) : edgeR(z + 2.4);
      B.add(stone, box(0.7, 0.28, 2.42, (e + e2) / 2 + side * 0.22, 2.66, z + 1.2, Math.atan2(e2 - e, 2.4)), '#e3d7c0');
      if (Math.floor(z / 2.4) % 3 === 0) B.add(ironM, at(new THREE.TorusGeometry(0.19, 0.035, 6, 14).rotateY(Math.PI / 2), e - side * 0.06, 1.15, z + 1), '#33303a');
      if (Math.floor(z / 2.4) % 4 === 1) B.add(ironM, at(cyl(0.16, 0.11, 0.55, 8), e + side * 0.5, 2.6, z + 1), '#2d2c38');
    }
    for (const z0 of [13, -20]) for (let i = 0; i < 9; i++) { const e = side < 0 ? edgeL(z0) : edgeR(z0); B.add(stone, box(1.2, 0.3, 0.46, e - side * 0.55, 2.45 - i * 0.29, z0 + i * 0.44), '#cfc3ac'); }
  }

  // ------------------------------------------------------------ the land itself
  const landM = mat('br_land', { map: canvasTex('br_grain', 256, 256, (g, rnd) => { g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 150 + rnd() * 105; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); } }, { repeat: [1 / 5, 1 / 5] }), vc: true, rough: 0.92 });
  for (const side of [-1, 1]) {
    const zs: number[] = []; for (let z = -215; z <= 215; z += z > -20 && z < 110 ? 3 : 7) zs.push(z);
    const ds = [-1, 0, 0.05, 1.2, 3, 7, 13, 22, 36, 60, 100, 170];
    const pos: number[] = [], col: number[] = [], uv: number[] = [], ix: number[] = [], c = new THREE.Color();
    zs.forEach((z, j) => ds.forEach((d, i) => {
      const e = side < 0 ? edgeL(z) : edgeR(z), low = side < 0 ? sm(31, 46, z) : sm(62, 80, z);
      const n = hash(i * 131 + j, 5);
      let x = e + side * Math.max(d, 0), y: number;
      const quayY = d < 0.01 ? -2 : 2.6 + Math.max(0, d - 24) * 0.05 + (d > 30 ? n * 1.6 : 0);
      const lowY = d < 0.01 ? -0.7 : d < 0.1 ? -0.45 : -0.45 + Math.min(d, 8) * 0.14 + Math.max(0, d - 8) * 0.045 + n * 0.25;
      y = quayY + (lowY - quayY) * low;
      if (d < 0) { x = e - side * 0.02; y = -2.5; }
      if (d === 0) y = quayY * (1 - low) + -0.6 * low;
      if (d === 0) { y = -2; x = e; }
      if (d === 0.05) y = 2.6 * (1 - low) - 0.35 * low;
      pos.push(x, y, z);
      if (d <= 0.05) c.set(low > 0.5 ? '#3d3b38' : '#8d8578');
      else if (low > 0.5) c.set(d < 3 ? '#77695a' : d < 8 ? '#5d6647' : '#43573c');
      else c.set(d < 8 ? '#77757c' : d < 24 ? '#5a6150' : '#394c3a');
      c.multiplyScalar(0.85 + 0.3 * n);
      col.push(c.r, c.g, c.b); uv.push(x, d <= 0.05 ? y + z : z);
    }));
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < ds.length - 1; i++) { const a = j * ds.length + i, b = a + 1, cc = a + ds.length, dd = cc + 1; if (side > 0) ix.push(a, cc, b, b, cc, dd); else ix.push(a, b, cc, b, dd, cc); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const flat = g.toNonIndexed(); flat.computeVertexNormals();
    const m = new THREE.Mesh(flat, landM); m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m);
  }

  // ------------------------------------------------------------ houses
  const R = rng(77);
  const house = (x: number, z: number, w: number, d: number, h: number, ridge: 0 | 1, base = 2.6, detail = true) => {
    const tint = ['#e8dcc6', '#dcd2c4', '#f0e4ca', '#cfc7bc', '#e3d0bc'][(R() * 5) | 0];
    B.add(plasterM, box(w, h, d, x, base + h / 2, z), tint);
    const rise = (ridge === 0 ? d : w) * 0.42;
    const roofCol = ['#56607c', '#4a536e', '#646b84'][(R() * 3) | 0];
    B.add(slate, at(gable((ridge === 0 ? w : d) + 0.5, (ridge === 0 ? d : w) + 0.6, rise, ridge), x, base + h, z), roofCol);
    for (const k of [-0.3, 0.32]) {
      const cx = x + (ridge === 0 ? k * w : 0.2), cz = z + (ridge === 0 ? 0.2 : k * d), top = base + h + rise + 0.45;
      B.add(plasterM, box(0.55, rise + 0.3, 0.75, cx, top - (rise + 0.3) / 2, cz), '#c9b8a6'); B.add(ironM, box(0.7, 0.14, 0.9, cx, top, cz), '#3b3540');
      for (const dz of [-0.18, 0.18]) B.add(ironM, at(cyl(0.11, 0.09, 0.32, 6), cx, top, cz + dz), '#8d5848');
      chimneys.push([cx, top + 0.35, cz]);
    }
    if (!detail) return;
    B.add(stone, box(w + 0.16, 0.2, d + 0.16, x, base + h - 0.05, z), '#f3e8d0'); B.add(stone, box(w + 0.1, 0.5, d + 0.1, x, base + 0.2, z), '#a29787');
    const face = (nx: number, nz: number) => {
      const len = nz !== 0 ? w : d, n = Math.max(2, Math.floor(len / 1.9)), floors = Math.max(2, Math.floor((h - 0.6) / 2.4));
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * len - len / 2, y = base + 1.6 + f * 2.45;
        const px = x + (nz !== 0 ? u : nx * (w / 2 + 0.02)), pz = z + (nz !== 0 ? nz * (d / 2 + 0.02) : u), ry = nz !== 0 ? 0 : Math.PI / 2;
        const on = R() < 0.26;
        B.add(on ? lit : dim, box(0.74, 1.18, 0.05, px, y, pz, ry), '#ffffff', false);
        B.add(woodM, box(0.05, 1.18, 0.09, px, y, pz, ry), on ? '#6c4c3c' : '#d9d0c4', false); B.add(woodM, box(0.74, 0.05, 0.09, px, y + 0.14, pz, ry), '#d9d0c4', false);
        B.add(stone, box(1.02, 0.11, 0.2, px, y - 0.67, pz, ry), '#f3e8d0', false); B.add(stone, box(0.94, 0.14, 0.12, px, y + 0.67, pz, ry), '#e9dcc2', false);
        const sc = ['#4f7482', '#7b4a48', '#5d6f5a'][(Math.abs(Math.round(x + z)) % 3)];
        for (const s of [-1, 1]) B.add(woodM, box(0.36, 1.22, 0.07, px + (nz !== 0 ? s * 0.57 : 0), y, pz + (nz !== 0 ? 0 : s * 0.57), ry), sc, false);
      }
    };
    face(-Math.sign(x), 0); face(0, -Math.sign(z) || 1); face(0, 1);
  };
  for (const s of [-1, 1]) {
    house(s * 46.5, -10.5, 6.5, 7, 7.2, 1); house(s * 55, -11, 8, 7.5, 8.6, 0); house(s * 64.5, -9.5, 7, 6, 6.6, 0); house(s * 73, -12, 6, 8, 8, 1);
    house(s * 47.5, 12.5, 6, 6.5, 6.2, 0); house(s * 57, 11, 7.5, 6, 7.8, 1); house(s * 68, 13, 9, 7, 6.8, 0);
    house(s * 50, -25, 7, 9, 7.4, 1); house(s * 49, -41, 8, 10, 8.4, 1); house(s * 52, -58, 9, 9, 6.6, 0, 2.6, s > 0);
    house(s * 82, -3 * s, 6, 8, 9, 1); house(s * 66, -30, 10, 8, 9, 0, 3, false); house(s * 63, 27, 8, 7, 6, 0, 3, false);
  }
  // the town across the far water
  for (let i = 0; i < 46; i++) {
    const x = -12 + hash(i, 61) * 125, z = -168 - hash(i, 62) * 26, w = 4 + hash(i, 63) * 6;
    house(x, z, w, 6, 3 + hash(i, 64) * 6, hash(i, 65) < 0.6 ? 0 : 1, 1.6, false);
  }
  B.add(plasterM, box(5, 17, 5, 34, 10, -184), '#d8cfc0'); B.add(slate, at(new THREE.ConeGeometry(3.6, 14, 8), 34, 25.5, -184), '#505a76');
  B.add(stone, box(150, 3.5, 5, 30, 0, -164), '#7c756c');

  // ------------------------------------------------------------ the castle: fat round towers of dark slate banded with white stone
  const castle = mat('br_castle', { map: ashlar('br_castlestone', 10, 14, 6, 3, 225, 60), vc: true, rough: 0.85 });
  const banded = (x: number, z: number, r: number, h: number, seg: number) => {
    let y = 1.5, i = 0;
    while (y < h) {
      const white = i % 2 === 1, dh = Math.min(white ? 0.6 : 2.2, h - y), rr = (yy: number) => r * (1.14 - 0.14 * Math.min(1, yy / 7));
      B.add(castle, at(cyl(rr(y), rr(y + dh), dh, seg), x, y, z), white ? '#e8e4da' : '#5b6178', false);
      y += dh; i++;
    }
    B.add(castle, at(cyl(r * 1.08, r * 1.08, 0.8, seg), x, h, z), '#cfcbc4', false);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; B.add(castle, box(0.9, 0.9, 0.7, x + Math.cos(a) * r, h + 1.2, z + Math.sin(a) * r, -a + Math.PI / 2), '#6a7088', false); }
    for (let k = 0; k < 5; k++) { const a = 0.5 + k * 0.5, rr = r * 1.02; B.add(dim, box(0.5, 1.1, 0.3, x + Math.cos(a) * rr, h * (0.45 + 0.13 * (k % 3)), z + Math.sin(a) * rr, -a + Math.PI / 2), '#ffffff', false); }
  };
  const towers: [number, number, number][] = [[-25, -137, 20], [-37, -131, 24], [-51, -130, 19], [-65, -135, 22], [-78, -145, 18]];
  towers.forEach(([x, z, h], i) => {
    banded(x, z, 5.4, h, 20);
    if (i === 1) B.add(slate, at(new THREE.ConeGeometry(5.6, 8, 20), x, h + 5, z), '#39415c', false);
    if (i) { const [px, pz] = towers[i - 1], len = Math.hypot(x - px, z - pz), ry = Math.atan2(-(z - pz), x - px);
      for (let k = 0; k < 4; k++) { B.add(castle, box(len, 2.3, 2.6, (x + px) / 2, 3.6 + k * 2.9, (z + pz) / 2, ry), '#5b6178', false); B.add(castle, box(len, 0.6, 2.7, (x + px) / 2, 5.05 + k * 2.9, (z + pz) / 2, ry), '#e0dcd2', false); } }
  });
  B.add(castle, box(62, 3, 22, -52, 1.2, -142), '#6b6a70', false);
  B.add(plasterM, box(14, 8, 8, -55, 17, -146), '#cfc8bc'); B.add(slate, at(gable(14.5, 9, 6, 0), -55, 21, -146), '#414a66');
  B.flush(root);

  // ------------------------------------------------------------ light pools and glows of the lanterns
  const dot = canvasTex('br_dot', 128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) { const u = i / 8; r.addColorStop(u, `rgba(255,255,255,${Math.pow(1 - u, 2.2)})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const addMat = (key: string, col: string, op: number) => new THREE.MeshBasicMaterial({ name: key, color: col, map: dot, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), addMat('br_pool', '#ff9a30', 0.32), lamps.length);
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), addMat('br_halo', '#ffa53c', 0.55), lamps.length);
  const M = new THREE.Matrix4();
  lamps.forEach((p, i) => { M.makeScale(5, 1, 5).setPosition(p[0], p[1] - 2.93, p[2]); pools.setMatrixAt(i, M); });
  pools.frustumCulled = halos.frustumCulled = false; halos.renderOrder = 5; pools.renderOrder = 1;
  // halos face the lens: billboard them in the vertex shader
  (halos.material as THREE.MeshBasicMaterial).onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
      mvPosition.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y); mvPosition.z += 0.3; gl_Position = projectionMatrix * mvPosition;`);
  };
  root.add(pools, halos);

  // ------------------------------------------------------------ boats
  const hull = (() => {
    const nu = 14, nv = 8, p: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, a = (j / nv - 0.5) * Math.PI, wd = 0.82 * Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03)), 0.65), sheer = 0.5 + 0.28 * Math.pow(2 * u - 1, 2);
      p.push(Math.sin(a) * wd, sheer - Math.cos(a) * 0.62 * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)), (u - 0.5) * 5); uv.push(u * 5, j / nv * 2.4);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const parts: Part[] = [[g, '#8c6b55']];
    for (const s of [-1, 1]) parts.push([tube(Array.from({ length: 9 }, (_, i) => { const u = i / 8; return [s * 0.82 * Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03)), 0.65), 0.5 + 0.28 * (2 * u - 1) ** 2, (u - 0.5) * 5] as V3; }), 0.065, 5), '#d9c3a0']);
    for (const z of [-1.1, 0.2, 1.4]) parts.push([box(1.4, 0.07, 0.28, 0, 0.36, z), '#cdb08c']);
    parts.push([box(0.09, 0.05, 2.6, 0.2, 0.43, -0.2, 0.1), '#e2cfae']);
    return merge(parts);
  })();
  const boatPos: [number, number, number][] = [[-37.7, 10, 0.05], [-37.3, 17.5, -0.12], [-37.8, -12, 0.08], [37.7, 9, -0.06], [37.4, 20, 0.1], [37.6, -15, 0.02]];
  const boats = new THREE.InstancedMesh(hull, mat('br_boat', { vc: true, rough: 0.6, side: THREE.DoubleSide }), boatPos.length);
  boats.frustumCulled = false; boats.castShadow = true; root.add(boats);

  // ------------------------------------------------------------ flags
  const flagTops: V3[] = [[-36, 13.6, -4.45], [-36, 13.6, 4.45], [36, 13.6, -4.45], [36, 13.6, 4.45]];
  for (const p of flagTops) { const pole = mesh(at(cyl(0.035, 0.025, 2.1, 6), ...p), ironM, { cast: false }); const g = pole.geometry; const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.12), 3)); root.add(pole); }
  const FN = 12, FM = 4, fpos = new Float32Array(4 * (FN + 1) * (FM + 1) * 3), fcol = new Float32Array(fpos.length), fix: number[] = [];
  const tri = ['#2b4ea8', '#f1ead8', '#c43a35'].map(c => new THREE.Color(c));
  for (let k = 0; k < 4; k++) for (let i = 0; i <= FN; i++) for (let j = 0; j <= FM; j++) {
    const v = k * (FN + 1) * (FM + 1) + i * (FM + 1) + j, c = tri[Math.min(2, Math.floor(i / (FN + 1) * 3))];
    fcol.set([c.r, c.g, c.b], v * 3);
    if (i < FN && j < FM) { const a = v, b = v + FM + 1; fix.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fcol, 3)); fg.setIndex(fix);
  const flags = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ name: 'br_flag', vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x101020 }));
  flags.frustumCulled = false; root.add(flags);

  const trees = plants(root);

  const update = (s: State) => {
    const c = clock(s), W = s.wind ?? 1.3;
    lamps.forEach((p, i) => { const f = 1 + 0.07 * cyc(c, 1.3, hash(i, 3)) + 0.05 * cyc(c, 0.5, hash(i, 4)); M.makeScale(1.7 * f, 1.7 * f, 1).setPosition(...p); halos.setMatrixAt(i, M); });
    halos.instanceMatrix.needsUpdate = true;
    const q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    boatPos.forEach(([x, z, ry], i) => {
      e.set(0.035 * cyc(c, 2, i * 0.37), ry + 0.03 * cyc(c, 4, i * 0.21), 0.11 * cyc(c, 2, i * 0.29 + 0.3));
      M.compose(v.set(x, swellAt(x, z, s) * 0.9 - 0.14, z), q.setFromEuler(e), one); boats.setMatrixAt(i, M);
    });
    boats.instanceMatrix.needsUpdate = true;
    flagTops.forEach((p, k) => {
      for (let i = 0; i <= FN; i++) for (let j = 0; j <= FM; j++) {
        const u = i / FN, w = j / FM, a = Math.PI * 2 * (c.ph * Math.round(c.T * 1.8)) - u * 7.5 + k * 1.7, o = (k * (FN + 1) * (FM + 1) + i * (FM + 1) + j) * 3;
        fpos[o] = p[0] + u * 2.1 * (0.92 + 0.05 * Math.min(1.5, W));
        fpos[o + 1] = p[1] + 2.05 - w * 1.2 - u * u * Math.max(0.08, 0.9 - 0.45 * W) + Math.sin(a + 1) * 0.13 * u;
        fpos[o + 2] = p[2] + Math.sin(a + w) * 0.3 * u;
      }
    });
    fg.attributes.position.needsUpdate = true; fg.computeVertexNormals();
    trees(s);
  };
  return { update, lamps, chimneys };
}

// ---------------------------------------------------------------- poplars, willows, reeds: all whipping in the wind
function plants(root: THREE.Group) {
  const leafTex = canvasTex('br_leaves', 256, 256, (g, rnd) => {
    for (let i = 0; i < 230; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 108, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      const v = 150 + rnd() * 105;
      g.fillStyle = `rgb(${v * 0.92},${v},${v * 0.9})`; g.beginPath(); g.ellipse(x, y, 14 + rnd() * 6, 6 + rnd() * 3, rnd() * 1.2 - 0.3, 0, 7); g.fill();
    }
  });
  const R = rng(5);
  const card = (parts: Part[], x: number, y: number, z: number, s: number, col: string, nx: number, ny: number, nz: number) => {
    const g = new THREE.PlaneGeometry(s, s * 1.15);
    g.rotateZ((R() - 0.5) * 1.2); g.rotateX((R() - 0.5) * 0.9); g.rotateY(R() * Math.PI); g.translate(x, y, z);
    const n = g.attributes.normal, l = Math.hypot(nx, ny, nz) || 1;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, nx / l, ny / l, nz / l);
    parts.push([g, col]);
  };
  const cols = ['#3f6b52', '#57805a', '#2f5548', '#6c8f5c', '#47705c'];
  const poplar = (() => {
    const p: Part[] = [];
    p.push([cyl(0.22, 0.05, 8, 6), '#4a3b36']);
    for (let i = 0; i < 130; i++) {
      const u = i / 130, y = 1.6 + u * 9.8, w = 1.35 * Math.pow(Math.sin(Math.PI * clamp(u * 0.9 + 0.07)), 0.7) * (1 - u * 0.25), a = i * 2.4, r = w * (0.45 + 0.55 * R());
      card(p, Math.cos(a) * r, y + (R() - 0.5) * 0.5, Math.sin(a) * r, 1.25 - u * 0.4, cols[(R() * 5) | 0], Math.cos(a), 0.7, Math.sin(a));
    }
    return merge(p);
  })();
  const leafM = new THREE.MeshStandardMaterial({ name: 'br_leaf', map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 });
  windy(leafM, { k: 0.42, h0: 0.5, h1: 11, flutter: 0.05 });
  const spots: [number, number, number, number][] = [];   // x, y, z, scale
  for (const s of [-1, 1]) {
    for (const [z, x] of [[-19, 43], [-33, 43.5], [-47, 42.5], [-65, 44], [-72, 46], [-82, 43], [-93, 47], [21, 46], [29, 45], [36, 49], [-5.8 * s, 79], [19, 77], [-18, 62], [20, 56], [-20, 58], [7.5, 63]]) spots.push([s * x, 2.6, z, 0.75 + 0.4 * hash(z + 200, s + 3)]);
  }
  for (let i = 0; i < 46; i++) { const z = 42 + hash(i, 91) * 105, x = -(edgeAbs(z) + 7 + hash(i, 92) * 26); spots.push([x, 0.5, z, 0.55 + 0.6 * hash(i, 93)]); }
  for (let i = 0; i < 24; i++) { const z = -20 + hash(i, 94) * 170, x = 44 + hash(i, 95) * 24 + (z > 20 ? 6 : 36); spots.push([x, 2.4, z, 0.6 + 0.5 * hash(i, 96)]); }
  for (let i = 0; i < 70; i++) { const x = -110 + hash(i, 97) * 230, z = x < -18 && x > -92 ? -165 - hash(i, 98) * 20 : -162 - hash(i, 98) * 34; spots.push([x, 1.6, z, 0.6 + 0.6 * hash(i, 99)]); }
  const pm = new THREE.InstancedMesh(poplar, leafM, spots.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  spots.forEach(([x, y, z, s], i) => { M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, hash(i, 2) * 6.28, 0)), new THREE.Vector3(s, s * (0.9 + 0.25 * hash(i, 4)), s)); pm.setMatrixAt(i, M); });
  pm.frustumCulled = false; pm.castShadow = false; root.add(pm);

  // willows: a bent trunk, a round head and curtains of long strands
  const strandTex = canvasTex('br_strand', 64, 512, (g, rnd) => {
    g.strokeStyle = '#a8b890'; g.lineWidth = 2;
    for (let k = 0; k < 3; k++) { g.beginPath(); for (let y = 0; y <= 512; y += 16) g.lineTo(14 + k * 18 + Math.sin(y / 70 + k * 2) * 7, y); g.stroke(); }
    for (let i = 0; i < 260; i++) { const k = (rnd() * 3) | 0, y = rnd() * 512, x = 14 + k * 18 + Math.sin(y / 70 + k * 2) * 7, v = 170 + rnd() * 85; g.fillStyle = `rgb(${v * 0.94},${v},${v * 0.82})`; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 10, y, 3, 11, (rnd() - 0.5) * 1.2, 0, 7); g.fill(); }
  });
  const willowGeo = (() => {
    const list: G[] = [], sway: number[] = [], col: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < 115; i++) {
      const a = i * 2.39996, rr = Math.sqrt((i + 0.5) / 115), r = 3.0 * rr, top = 5.6 - rr * rr * 2.0 + (R() - 0.5) * 0.5, len = 1.4 + 2.2 * rr * (0.6 + 0.6 * R());
      const g = new THREE.PlaneGeometry(0.66, len, 1, 4).toNonIndexed(), p = g.attributes.position;
      for (let v = 0; v < p.count; v++) { const d = 0.5 - p.getY(v) / len; p.setXYZ(v, p.getX(v), top - d * len, Math.sin(d * 1.9) * 0.55); sway.push(d * len / 3.6); }
      g.rotateY(Math.PI / 2 - a); g.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
      const n = g.attributes.normal; for (let v = 0; v < n.count; v++) n.setXYZ(v, Math.cos(a) * 0.55, 0.83, Math.sin(a) * 0.55);
      c.set(['#8aa264', '#6f9268', '#9cae70', '#5d8263'][(R() * 4) | 0]);
      for (let v = 0; v < p.count; v++) col.push(c.r, c.g, c.b);
      list.push(g);
    }
    const g = merge(list);
    const ni = g.index!; const full = g.toNonIndexed(); void ni;
    full.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1)); full.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return full;
  })();
  const willowM = new THREE.MeshStandardMaterial({ name: 'br_willow', map: strandTex, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.7 });
  windy(willowM, { k: 0.75, attr: true, flutter: 0.04 });
  const wspots: [number, number, number, number][] = [[-42.5, 2.4, 29, 1.1], [-42, 2.6, -25, 0.9], [42.5, 2.6, 27, 1.15], [42.8, 2.6, -24, 0.95], [-36, 0.0, 49, 0.85], [-37, 0.2, 97, 1.1], [43, 1.0, 76, 1.2], [-44, 2.6, -54, 1], [43, 2.6, -53, 1]];
  const wm = new THREE.InstancedMesh(willowGeo, willowM, wspots.length);
  const trunk = merge([[tube([[0, -0.3, 0], [0.25, 1.4, 0.1], [0.1, 2.9, 0], [-0.1, 4.6, 0]], 0.3, 7), '#5a4a40'], [tube([[0.1, 2.6, 0], [1.3, 4, 0.4], [2, 4.6, 0.6]], 0.13, 6), '#5a4a40'], [tube([[0.1, 3, 0], [-1.2, 4.3, -0.5], [-1.9, 4.7, -0.9]], 0.13, 6), '#5a4a40']]);
  const tm = new THREE.InstancedMesh(trunk, mat('br_trunk', { vc: true, rough: 0.9 }), wspots.length);
  wspots.forEach(([x, y, z, s], i) => { M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, hash(i, 12) * 6.28, 0)), new THREE.Vector3(s, s, s)); wm.setMatrixAt(i, M); tm.setMatrixAt(i, M); });
  wm.frustumCulled = tm.frustumCulled = false; wm.castShadow = false; root.add(wm, tm);

  // reeds along the low banks
  const reed = (() => {
    const p: Part[] = [];
    for (let i = 0; i < 12; i++) {
      const h = 0.7 + 0.9 * hash(i, 31), x = (hash(i, 32) - 0.5) * 0.7, z = (hash(i, 33) - 0.5) * 0.7, lx = (hash(i, 34) - 0.5) * 0.5;
      const g = new THREE.PlaneGeometry(0.065, h, 1, 2), pp = g.attributes.position;
      for (let v = 0; v < pp.count; v++) { const u = pp.getY(v) / h + 0.5; pp.setXYZ(v, pp.getX(v) * (1 - u * 0.85) + x + lx * u * u, u * h, z); }
      g.rotateY(0); g.computeVertexNormals();
      p.push([g, ['#8f9a5c', '#a99a62', '#6d844f'][i % 3]]);
      if (i % 5 === 0) p.push([at(cyl(0.035, 0.035, 0.2, 5), x + lx * 0.8, h * 0.93, z), '#6b4430']);
    }
    return merge(p);
  })();
  const reedM = new THREE.MeshStandardMaterial({ name: 'br_reed', vertexColors: true, side: THREE.DoubleSide, roughness: 0.65 });
  windy(reedM, { k: 0.3, h0: 0, h1: 1.4, flutter: 0.015 });
  const NR = 260, rm = new THREE.InstancedMesh(reed, reedM, NR);
  for (let i = 0; i < NR; i++) {
    const z = 40 + Math.pow(hash(i, 41), 1.2) * 75, off = -0.5 + hash(i, 42) * hash(i, 43) * 5, x = edgeL(z) - off, s = 0.6 + 0.6 * hash(i, 44);
    M.compose(new THREE.Vector3(x, -0.12 + Math.max(0, off) * 0.12, z), q.setFromEuler(e.set(0, hash(i, 45) * 6.28, 0)), new THREE.Vector3(s, s, s)); rm.setMatrixAt(i, M);
  }
  rm.frustumCulled = false; rm.castShadow = false; root.add(rm);
  return (_s: State) => {};
}
const edgeAbs = (z: number) => -edgeL(z);
