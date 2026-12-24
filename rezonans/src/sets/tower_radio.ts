// THE RADIO, the hero object. Modelled at 0.52 x 0.34 x 0.2 and shown at SCALE 1.3, so REAL SIZES (m): case 0.68 x 0.44 x 0.26. Model: case 0.52 x 0.34 x 0.2 with rounded corners, on four feet 0.018; glass dial 0.45 x 0.112;
// tuning knob 0.075 across, 0.032 deep; two small knobs 0.03; woven grille 0.315 x 0.15; telescopic antenna about 0.6; a wire to the roof.
// PARTS: walnut case, brass edge beading, dial (painted scale, red needle, glass, brass bezel), big ribbed knob with a brass cap, two small
// knobs, grille cloth over two glowing tubes, brass grille bars, screws, wear and scratches, feet, carry strap, antenna, wire, sound arcs.
import * as THREE from 'three';
import { at, box, cyl, hash, mesh, merge, rbox, tube } from '../lib/geo';
import { canvasTex, chrome, leather, mat, soft, wood } from '../lib/tex';
import { clock, cyc, saw, type Clock } from '../lib/loop';
import { Bin } from './tower_kit';
import type { State, V3 } from '../types';

const ry = -0.25, BASE: V3 = [0.95, 0.78, -0.45], SCALE = 1.3;
const CY = 0.188;                                  // centre of the case above the table
const DW = 0.448, DH = 0.112, DY = CY + 0.083;     // the dial
const KX = -0.17, KY = CY - 0.048, KR = 0.0375;    // the big knob
const FZ = 0.1;                                    // front face
const world = (x: number, y: number, z: number): V3 => [BASE[0] + SCALE * (x * Math.cos(ry) + z * Math.sin(ry)), BASE[1] + SCALE * y, BASE[2] + SCALE * (-x * Math.sin(ry) + z * Math.cos(ry))];
export const radioMarks: Record<string, V3> = {
  knob: world(KX, KY, FZ + 0.036),
  dial: world(0, DY, FZ + 0.012),
  dialNormal: world(0, DY, FZ + 0.012 + 1 / SCALE),
  radio: world(0, CY, 0),
  radioTop: world(0, CY + 0.17, 0),
};
/** where tune 88..108 sits on the painted scale, 0..1 */
const scaleU = (tune: number) => (84 + (Math.max(87.5, Math.min(108.5, tune)) - 88) / 20 * 856) / 1024;

function dialTex() {
  return canvasTex('tw_dial', 1024, 256, (g, rnd) => {
    const gr = g.createRadialGradient(512, 130, 40, 512, 130, 620);
    gr.addColorStop(0, '#ffe9b4'); gr.addColorStop(0.55, '#ffcc78'); gr.addColorStop(1, '#c97c38');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,70,30,${rnd() * 0.08})`; g.beginPath(); g.arc(rnd() * 1024, rnd() * 256, 1 + rnd() * 5, 0, 7); g.fill(); }
    g.strokeStyle = '#6a2e18'; g.lineWidth = 5; g.strokeRect(20, 16, 984, 224); g.lineWidth = 2; g.strokeRect(32, 28, 960, 200);
    g.fillStyle = '#160503';
    g.fillRect(72, 148, 880, 5);
    for (let i = 0; i <= 100; i++) {
      const x = 84 + i / 100 * 856, big = i % 20 === 0, mid = i % 10 === 0, h = big ? 42 : mid ? 32 : i % 5 === 0 ? 24 : 15;
      g.fillRect(x - (big ? 3 : 1.4), 148 - h, big ? 6 : 2.8, h);
    }
    g.font = '900 62px Arial, "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [88, 92, 96, 100, 104, 108].forEach(n => g.fillText(String(n), 84 + (n - 88) / 20 * 856, 70));
    g.font = '800 44px Arial, "DejaVu Sans", sans-serif';
    g.fillText('МГц', 512, 196);
    g.strokeStyle = '#8a3a1c'; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(512 + s * 80, 196); g.lineTo(512 + s * 400, 196); g.stroke(); g.beginPath(); g.arc(512 + s * 416, 196, 6, 0, 7); g.stroke(); }
  });
}
function clothTex(glow: boolean) {
  return canvasTex(glow ? 'tw_clothGlow' : 'tw_cloth', 512, 256, (g, rnd) => {
    g.fillStyle = glow ? '#000' : '#4a2e1c'; g.fillRect(0, 0, 512, 256);
    if (glow) {
      for (const x of [150, 362]) {
        const gr = g.createRadialGradient(x, 150, 4, x, 150, 130);
        gr.addColorStop(0, '#ffd590'); gr.addColorStop(0.25, '#ff8a30'); gr.addColorStop(1, 'rgba(120,30,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
        g.fillStyle = 'rgba(255,230,180,0.75)'; g.beginPath(); g.roundRect(x - 13, 112, 26, 84, 13); g.fill();
      }
      g.globalCompositeOperation = 'multiply';
      for (let y = 0; y < 256; y += 8) { g.fillStyle = 'rgba(60,30,10,0.55)'; g.fillRect(0, y, 512, 3); }
      for (let x = 0; x < 512; x += 8) { g.fillStyle = 'rgba(60,30,10,0.45)'; g.fillRect(x, 0, 3, 256); }
      g.globalCompositeOperation = 'source-over';
      return;
    }
    for (let y = 0; y < 256; y += 8) for (let x = 0; x < 512; x += 8) {
      const over = ((x + y) / 8) % 2 === 0;
      // a diamond pattern woven in gold thread
      const d = (Math.abs(((x + 32) % 64) - 32) + Math.abs(((y + 32) % 64) - 32));
      const gold = Math.abs(d - 28) < 6 || d < 7;
      const base = gold ? [214, 168, 92] : [96, 62, 40], v = (over ? 16 : -18) + (rnd() - 0.5) * 22;
      g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
      g.beginPath(); if (over) g.roundRect(x + 0.5, y + 1.5, 9, 6, 3); else g.roundRect(x + 1.5, y + 0.5, 6, 9, 3); g.fill();
    }
    for (let i = 0; i < 26; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 60); gr.addColorStop(0, 'rgba(40,15,20,0.16)'); gr.addColorStop(1, 'rgba(40,15,20,0)'); g.save(); g.translate(rnd() * 512, rnd() * 256); g.fillStyle = gr; g.fillRect(-60, -60, 120, 120); g.restore(); }
  });
}
/** wear: pale rubbed corners and hair scratches on the walnut front */
const wearTex = () => canvasTex('tw_wear', 512, 340, (g, rnd) => {
  for (const [x, y] of [[26, 24], [486, 24], [26, 316], [486, 316], [260, 330]]) for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,208,150,${0.04 + rnd() * 0.12})`; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 30, 2 + rnd() * 9, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 46; i++) { const x = rnd() * 512, y = rnd() * 340, a = rnd() * 0.7 - 0.35, l = 8 + rnd() * 40; g.strokeStyle = `rgba(255,220,170,${0.12 + rnd() * 0.22})`; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});

/** a rounded rectangle as a brass bead in the plane z */
function bead(w: number, h: number, r: number, x: number, y: number, z: number, thick: number) {
  const pts: V3[] = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 5; i++) { const a = a0 + i / 5 * Math.PI / 2; pts.push([x + cx + Math.cos(a) * r, y + cy + Math.sin(a) * r, z]); } };
  const side = (ax: number, ay: number, bx: number, by: number) => { for (let i = 1; i < 4; i++) pts.push([x + ax + (bx - ax) * i / 4, y + ay + (by - ay) * i / 4, z]); };
  const W = w / 2 - r, H = h / 2 - r;
  corner(W, H, 0); side(W, h / 2, -W, h / 2); corner(-W, H, Math.PI / 2); side(-w / 2, H, -w / 2, -H); corner(-W, -H, Math.PI); side(-W, -h / 2, W, -h / 2); corner(W, -H, Math.PI * 1.5); side(w / 2, -H, w / 2, H);
  return tube(pts, thick, 5, true);
}
/** a fluted knob facing +z, its back at z = 0 */
function knobGeo(r: number, d: number, flutes: number) {
  const g = new THREE.CylinderGeometry(r * 0.93, r, d, flutes * 4, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z);
    if (rr < r * 0.5) continue;
    const k = 1 + 0.055 * Math.sign(Math.cos(Math.atan2(z, x) * flutes) + 0.2);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  g.rotateX(Math.PI / 2); g.translate(0, 0, d / 2);
  return g;
}

export interface Radio { root: THREE.Group; update: (s: State) => number }

/** the connection breaks off: 1 in two short holes of every 4 seconds (6 and 4 frames), never on the first frame of the loop */
export function dropout(c: Clock): number {
  const u = saw(c, 4, 0);
  return (u >= 0.3 && u < 0.35) || (u >= 0.73 && u < 0.766) ? 1 : 0;
}
/** how much of the backlight is left: several irregular dips in a loop and the two holes, closed */
export function flicker(c: Clock, noise: number): number {
  const a = cyc(c, 1.33, 0.11) + cyc(c, 0.58, 0.43) + cyc(c, 0.37, 0.77);
  const dip = Math.min(1, Math.max(0, (a - 0.9) / 0.7));
  const buzz = Math.max(0, cyc(c, 0.21, 0.3) * cyc(c, 0.8, 0.6));
  return (1 - noise * (0.55 * dip + 0.32 * buzz)) * (1 - 0.95 * Math.min(1, noise * 1.3) * dropout(c));
}

/** SOUND THAT IS ONLY NOISE: torn zigzag strokes and little sparks, rebuilt every frame from the place in the loop (one mesh) */
function ragged() {
  const MAX = 3600, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(0, CY + 0.01, FZ + 0.025); m.renderOrder = 3; m.frustumCulled = false;
  const ink = new THREE.Color('#2a1a48'), pale = new THREE.Color('#e6efff'), blue = new THREE.Color('#9fc0ff');
  let n = 0;
  const tri = (pts: [number, number][], c: THREE.Color, a: number) => {
    if (n + 3 > MAX) return;
    for (const [x, y] of pts) { pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = 0; col[n * 4] = c.r; col[n * 4 + 1] = c.g; col[n * 4 + 2] = c.b; col[n * 4 + 3] = a; n++; }
  };
  /** a broken line with thick middle and sharp ends */
  const stroke = (p: [number, number][], w: number, c: THREE.Color, a: number) => {
    const edge = p.map(([x, y], i) => {
      const q = p[Math.min(p.length - 1, i + 1)], o = p[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1;
      const k = w / 2 * (i === 0 || i === p.length - 1 ? 0.25 : 1);
      return [[x - dy / l * k, y + dx / l * k], [x + dy / l * k, y - dx / l * k]] as [number, number][];
    });
    for (let i = 0; i < p.length - 1; i++) { tri([edge[i][0], edge[i][1], edge[i + 1][1]], c, a); tri([edge[i][0], edge[i + 1][1], edge[i + 1][0]], c, a); }
  };
  return {
    mesh: m,
    update(c: Clock, k: number) {
      n = 0;
      m.visible = k > 0.02;
      if (m.visible) {
        const steps = Math.max(1, Math.round(c.T * 9)), step = Math.floor(c.ph * steps + 1e-6) % steps, lost = dropout(c);
        const h = (i: number, j: number) => hash(step * 97 + i * 13 + j, 71);
        for (let w = 0; w < 3; w++) {
          const u = saw(c, 1.33, w / 3), r0 = 0.3 + 0.29 * u, fade = Math.min(1, u * 5) * (1 - u * u * 0.55);
          // right, left, upper right, upper left
          [[-8, 62], [188, 62], [55, 30], [125, 30]].forEach(([mid, span], side) => {
            const id = w * 7 + side;
            if (lost || h(id, 0) < 0.22) return;                 // this one drops out
            const len = span * (0.35 + 0.8 * h(id, 1)), from = mid - len / 2 + (h(id, 2) - 0.5) * 26, r = r0 + (h(id, 3) - 0.5) * 0.055;
            const seg = 3 + Math.floor(h(id, 4) * 5), pts: [number, number][] = [];
            for (let i = 0; i <= seg; i++) {
              const a = (from + len * i / seg) * Math.PI / 180, z = r + (i % 2 ? 1 : -1) * (0.012 + 0.022 * h(id, 5 + i));
              pts.push([Math.cos(a) * z, Math.sin(a) * z * 0.86]);
            }
            const al = k * fade * (0.7 + 0.3 * h(id, 12));
            stroke(pts, 0.033, ink, al * 0.55);
            stroke(pts, 0.019, h(id, 13) < 0.3 ? blue : pale, al);
          });
        }
        // sparks between the strokes
        for (let i = 0; i < (lost ? 3 : 11); i++) {
          if (h(i, 40) < 0.3) continue;
          const side = h(i, 41) < 0.5 ? 0 : Math.PI, a = side + (h(i, 42) - 0.5) * 2.2, r = 0.31 + 0.27 * h(i, 43), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.86, s = 0.016 + 0.024 * h(i, 44), t = h(i, 45) * 1.5;
          for (const [w, len, cc, al] of [[0.017, 1.25, ink, 0.5], [0.009, 1, pale, 1]] as [number, number, THREE.Color, number][]) for (const d of [t, t + Math.PI / 2]) stroke([[x - Math.cos(d) * s * len, y - Math.sin(d) * s * len], [x, y], [x + Math.cos(d) * s * len, y + Math.sin(d) * s * len]], w, cc, k * al);
        }
      }
      g.setDrawRange(0, n);
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    },
  };
}

export function radio(): Radio {
  const root = new THREE.Group();
  root.position.set(...BASE); root.rotation.y = ry; root.scale.setScalar(SCALE);
  // static parts: one mesh per material
  const bin = new Bin(), noCast = new Set<THREE.Material>();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = true) => { bin.add(m, g); if (!cast) noCast.add(m); };
  const walnut = wood('tw_walnut', '#4e2416', { rough: 0.3, scale: 0.5 });
  const brass = chrome('tw_brass', { color: '#e2b060', rough: 0.3 });
  const brassDull = mat('tw_brassd', { color: '#a97c3c', rough: 0.42, metal: 0.65 });
  const bake = mat('tw_bakelite', { color: '#3a1a14', rough: 0.28 });
  const cream = mat('tw_cream', { color: '#f3e3c0', rough: 0.4 });
  const dark = mat('tw_dark', { color: '#1c0e10', rough: 0.7 });

  // case, plinth, lid strip, feet
  add(rbox(0.52, 0.34, 0.2, 0.05, 4).translate(0, CY, 0), walnut);
  add(rbox(0.49, 0.022, 0.19, 0.008).translate(0, 0.022, 0), bake);
  for (const x of [-0.2, 0.2]) for (const z of [-0.065, 0.065]) add(cyl(0.022, 0.016, 0.018, 12).translate(x, 0, z), dark);
  const wear = mesh(new THREE.PlaneGeometry(0.47, 0.3), mat('tw_wearm', { map: wearTex(), transparent: true, opacity: 0.6, rough: 0.4 }), { cast: false });
  wear.position.set(0, CY, FZ + 0.0008); root.add(wear);
  add(merge([bead(0.492, 0.312, 0.038, 0, CY, FZ, 0.0045), bead(0.522, 0.342, 0.052, 0, CY, 0.035, 0.003)]), brass);
  // screws
  for (const [x, y] of [[-0.228, CY + 0.135], [0.228, CY + 0.135], [-0.228, CY - 0.135], [0.228, CY - 0.135]]) {
    add(cyl(0.006, 0.0045, 0.004, 10).rotateX(Math.PI / 2).translate(x, y, FZ), brassDull, false);
    add(box(0.008, 0.0014, 0.001, x, y, FZ + 0.0045), dark, false);
  }
  // leather carry strap on the lid
  const strap = leather('tw_strap', '#6a3524');
  add(tube([[-0.13, CY + 0.17, 0], [-0.09, CY + 0.208, 0], [0, CY + 0.218, 0], [0.09, CY + 0.208, 0], [0.13, CY + 0.17, 0]], 0.011, 8), strap);
  for (const x of [-0.13, 0.13]) add(cyl(0.017, 0.013, 0.012, 12).translate(x, CY + 0.166, 0), brass);

  // the dial: a lit painted scale in a brass bezel
  const tex = dialTex();
  const dialM = new THREE.MeshStandardMaterial({ map: tex, color: '#4c4240', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0, roughness: 0.55 });
  dialM.name = 'tw_dialm';
  const dial = mesh(new THREE.PlaneGeometry(DW, DH), dialM, { cast: false }); dial.position.set(0, DY, FZ + 0.002); root.add(dial);
  add(merge([bead(DW + 0.008, DH + 0.008, 0.014, 0, DY, FZ + 0.009, 0.0058), bead(DW + 0.02, DH + 0.02, 0.02, 0, DY, FZ + 0.002, 0.0028)]), brass);
  const needleM = new THREE.MeshStandardMaterial({ color: '#b01c14', emissive: '#e0281a', emissiveIntensity: 0.3, roughness: 0.4 });
  const needle = new THREE.Group(); needle.position.set(0, DY, FZ + 0.0062);
  needle.add(mesh(box(0.0042, DH - 0.014, 0.0016), needleM, { cast: false }), mesh(new THREE.ConeGeometry(0.0065, 0.012, 3).rotateX(Math.PI).translate(0, DH / 2 - 0.008, 0), needleM, { cast: false }));
  root.add(needle);
  const glassT = canvasTex('tw_glass', 512, 128, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128);
    g.save(); g.transform(1, 0, -0.9, 1, 120, 0);
    for (const [x, w, a] of [[70, 36, 0.55], [118, 10, 0.35], [380, 22, 0.25]]) { const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(220,235,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, 128); }
    g.restore();
    const top = g.createLinearGradient(0, 0, 0, 40); top.addColorStop(0, 'rgba(190,220,255,0.35)'); top.addColorStop(1, 'rgba(190,220,255,0)'); g.fillStyle = top; g.fillRect(0, 0, 512, 40);
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshBasicMaterial({ map: glassT, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
  glass.position.set(0, DY, FZ + 0.0095); root.add(glass);

  // the big tuning knob, its brass cap and white mark turn with it
  add(cyl(KR * 1.3, KR * 1.22, 0.006, 40).rotateX(Math.PI / 2).translate(KX, KY, FZ - 0.001), brassDull);
  for (let i = 0; i < 11; i++) { const a = (-0.25 + i / 10 * 1.5) * Math.PI; add(at(box(0.0022, 0.007, 0.001), KX + Math.cos(a) * KR * 1.42, KY + Math.sin(a) * KR * 1.42, FZ + 0.001, 0, 0, a - Math.PI / 2), cream, false); }
  const knob = new THREE.Group(); knob.position.set(KX, KY, FZ + 0.004);
  knob.add(mesh(knobGeo(KR, 0.028, 26), bake), mesh(cyl(KR * 0.66, KR * 0.6, 0.004, 36).rotateX(Math.PI / 2).translate(0, 0, 0.028), brass), mesh(box(0.0048, 0.017, 0.0016, 0, KR * 0.36, 0.0326), dark, { cast: false }), mesh(new THREE.CircleGeometry(0.0036, 12).translate(0, KR * 0.8, 0.0285), cream, { cast: false }));
  root.add(knob);
  for (const [x, turn] of [[-0.205, 0.6], [-0.135, -0.9]]) {
    const y = CY - 0.122;
    add(cyl(0.021, 0.02, 0.004, 24).rotateX(Math.PI / 2).translate(x, y, FZ - 0.001), brassDull);
    add(at(knobGeo(0.015, 0.02, 14), x, y, FZ + 0.002), bake);
    add(at(merge([cyl(0.009, 0.008, 0.003, 20).rotateX(Math.PI / 2).translate(0, 0, 0.02), box(0.003, 0.011, 0.001, 0, 0.004, 0.0235)]), x, y, FZ + 0.002, 0, 0, turn), cream);
  }

  // the grille: woven cloth over two tubes, two brass bars
  const GX = 0.072, GY = CY - 0.062, GW = 0.316, GH = 0.15;
  const clothG = new THREE.PlaneGeometry(GW, GH, 24, 12);
  { const p = clothG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (1 - (2 * p.getX(i) / GW) ** 2) * (1 - (2 * p.getY(i) / GH) ** 2)); clothG.computeVertexNormals(); }
  const clothM = new THREE.MeshStandardMaterial({ map: clothTex(false), emissive: '#ffffff', emissiveMap: clothTex(true), emissiveIntensity: 0, roughness: 0.92 });
  clothM.name = 'tw_clothm';
  const cloth = mesh(clothG, clothM, { cast: false }); cloth.position.set(GX, GY, FZ + 0.0015); cloth.scale.z = 0.004; root.add(cloth);
  add(merge([bead(GW + 0.006, GH + 0.006, 0.022, GX, GY, FZ + 0.005, 0.0052)]), brass);
  for (const dy of [-0.033, 0.033]) add(rbox(GW + 0.004, 0.0055, 0.006, 0.0022).translate(GX, GY + dy, FZ + 0.0105), brass);

  // telescopic antenna from the back of the lid, a wire up to the roof
  const a0: V3 = [0.19, CY + 0.17, -0.06], a1: V3 = [0.29, CY + 0.47, -0.1];
  add(cyl(0.02, 0.016, 0.016, 12).translate(a0[0], a0[1] - 0.006, a0[2]), brass);
  const dir = new THREE.Vector3(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]), len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const rod = chrome('tw_rod', { rough: 0.22 });
  [[0, 0.42, 0.006], [0.38, 0.74, 0.0045], [0.7, 1, 0.0032]].forEach(([u0, u1, r]) => {
    const g = cyl(r, r, len * (u1 - u0), 8).translate(0, len * u0, 0); g.applyQuaternion(q); g.translate(...a0); add(g, rod);
  });
  add(new THREE.SphereGeometry(0.008, 10, 8).translate(...a1), rod);
  add(tube([a1, [0.33, CY + 0.6, -0.17], [0.3, CY + 0.88, -0.36], [0.31, CY + 1.2, -0.46]], 0.0025, 5), mat('tw_wire', { color: '#201418', rough: 0.6 }), false);

  noCast.forEach(m => bin.shadow(m, false));
  bin.flush(root);

  // warm glow round the lit dial
  const glowS = new THREE.Sprite(soft('tw_dialglow', '#ffb050', 0.3, true)); glowS.position.set(0, DY, FZ + 0.05); glowS.scale.set(0.74, 0.34, 1); root.add(glowS);
  // tube glow spilling over the table
  const spill = new THREE.Sprite(soft('tw_grilleglow', '#ff7a28', 0.3, true)); spill.position.set(GX, GY, FZ + 0.06); spill.scale.set(0.42, 0.26, 1); root.add(spill);

  // the warmth the woken set throws round itself, seen across the room
  const halo = new THREE.Sprite(soft('tw_radiohalo', '#ff9a30', 0, true)); halo.position.set(0, CY + 0.04, -0.16); halo.scale.set(1.25, 0.95, 1); root.add(halo);

  // little painted signs of sound. Music: smooth round golden arcs; noise: torn ones (ragged above)
  const ring = (w: number) => merge([[-48, 96], [132, 96], [62, 56]].map(([a, l]) => new THREE.RingGeometry(1 - w, 1, 40, 1, a * Math.PI / 180, l * Math.PI / 180)));
  const core = ring(0.042), halo2 = ring(0.11);
  const arcs = [0, 1, 2].map(() => {
    const make = (g: THREE.BufferGeometry, col: string, add2: boolean, order: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: add2 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.position.set(0, CY + 0.01, FZ + 0.02); m.renderOrder = order; root.add(m); return m;
    };
    return [make(halo2, '#ff9a20', true, 3), make(core, '#ffd455', false, 4)];
  });
  const torn = ragged();
  root.add(torn.mesh);

  return {
    root,
    update(s: State) {
      const c = clock(s);
      const on = s.on ?? 0, noise = s.noise ?? 0, music = s.music ?? 0, fl = flicker(c, noise);
      const beat = Math.exp(-saw(c, 0.5, 0) * 4.2) * music;
      const k = on * fl * (1 - 0.07 * music * (1 - beat));
      dialM.emissiveIntensity = 0.55 * k;
      dialM.color.set('#4c4240').multiplyScalar(1 - 0.72 * k);
      clothM.emissiveIntensity = on * fl * (0.3 + 0.42 * music + 0.26 * beat);
      cloth.scale.z = 0.004 + 0.0055 * beat + 0.0012 * noise * on * cyc(c, 0.23, 0.2);
      needleM.emissiveIntensity = 0.25 + 0.4 * k;
      const tremble = noise * 0.55 * (0.65 * cyc(c, 0.19, 0.2) + 0.35 * cyc(c, 0.31, 0.55));
      const tune = (s.tune ?? 88) + tremble;
      needle.position.x = (scaleU(tune) - 0.5) * DW;
      knob.rotation.z = -((s.tune ?? 88) - 98) / 20 * 4.4;
      glowS.material.opacity = 0.07 * k;
      halo.material.opacity = on * fl * (0.2 + 0.05 * music + 0.08 * beat);
      spill.material.opacity = on * fl * (0.05 + 0.07 * music + 0.1 * beat);
      arcs.forEach((pair, i) => {
        const u = saw(c, 1.33, i / 3), env = Math.min(1, u * 4) * (1 - u), r = 0.29 + 0.31 * u;
        pair.forEach((m, j) => {
          m.scale.set(r * (j ? 1 : 1.033), r * 0.86 * (j ? 1 : 1.033), 1);
          (m.material as THREE.MeshBasicMaterial).opacity = on * music * Math.min(1, env * (j ? 1.7 : 0.55));
          m.visible = (m.material as THREE.MeshBasicMaterial).opacity > 0.004;
        });
      });
      torn.update(c, on * Math.min(1, noise * 1.2) * (1 - music));
      // the set shivers a millimetre or two while it hears only noise
      const shake = on * noise * (1 - music) * (1 - dropout(c));
      root.position.set(BASE[0] + 0.0018 * shake * cyc(c, 0.13, 0.1), BASE[1], BASE[2] + 0.0008 * shake * cyc(c, 0.11, 0.4));
      root.rotation.z = 0.0035 * shake * cyc(c, 0.17, 0.7);
      return k;
    },
  };
}
