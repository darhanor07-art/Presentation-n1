// s03 «АТ»: Aqmola, a steppe town in the winter of 1941, late afternoon. The soldier's home yard, its gate, and the square where the ranks stand.
// x right, y up, z toward the viewer. Sun CH.winter (from the right).
// STATE  t = world seconds (chimney smoke, lantern, linen, wires)
//        out 0..1 = evening falls: sky and snow turn deep blue, windows and lanterns stay (the scene also mixes CH.winterOut)
//        lit 0..1 = glow of windows and lamps (default 1)
//        sky, sky2, skyK = sky plates by index in SKIES (only 'winter' and 'dusk' are loaded here; default winter, none)
// MARKS  door (-1.6,0,-1.2) mother and son; shafts (2.4,0,-4.2) the horse stands in the sledge shafts, facing -x (yaw -PI/2);
//        sign (1.2,0,-9.5) letters 4.2 m high; gate (6.2,0,1.5), posts at z -0.2 and 3.2; postNear (6.2,0,3.2); ready (10.5,0,-1.5) saddled horse;
//        square (34,0,-12) middle of the open snow (x 9..75, z -45..25, level within 5 cm); elevator (60,0,-64); lantern, chimney
// LIGHTS sun, lamp (porch lantern), window (warm patch under the windows): the set drives lamp and window itself from lit and out
import * as THREE from 'three';
import type { SetBuilder, Solid, State, V3 } from '../types';
import { loadTex } from '../engine/assets';
import { CH, SKIES, skyTurn, sunAt } from '../film/looks';
import { at, box, clamp, cyl, hash, lathe, rbox, rng, smooth, tube } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import { Bin, M4, chimneySmoke, col, dome, halo, heightGrid, inst, lam, limb, lines, lump, noise, tree } from '../lib/town/kit';
import { cushion, homeHouse, houseMats, icicles, placer, snowRoof, townHouse } from '../lib/town/house';
import { elevator, fireTower, lorry, school, sledge, telegraph } from '../lib/town/town';
import winterUrl from '../../assets/sky/winter.jpg';
import duskUrl from '../../assets/sky/dusk.jpg';

// ---------------------------------------------------------------- the lie of the snow
const seg = (x: number, z: number, a: number[], b: number[]) => { const dx = b[0] - a[0], dz = b[1] - a[1], u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); };
const poly = (x: number, z: number, p: number[][]) => { let d = 1e9; for (let i = 0; i + 1 < p.length; i++) d = Math.min(d, seg(x, z, p[i], p[i + 1])); return d; };
const PATHS: { w: number; p: number[][] }[] = [
  { w: 0.75, p: [[-2.4, -2.3], [-1.5, -1.2], [1.0, 0.2], [3.5, 1.2], [6.2, 1.5], [9, 0], [11, -1.5]] },      // porch - gate - square
  { w: 0.42, p: [[-2.4, -2.3], [-4.6, -2.0], [-7.2, -1.4], [-8.6, -1.2]] },                               // to the well
  { w: 0.36, p: [[-4.6, -2.0], [-6.4, -3.2], [-7.6, -4.6]] },                                             // to the woodpile
  { w: 1.5, p: [[-0.6, -1.2], [1.8, -3.4], [3.2, -4.2]] },                                                // round the sledge
];
const RUT: number[][] = [[14, 3.4], [8.5, 1.9], [6.4, 1.2], [6.0, -1.0], [5.9, -3.0], [5.6, -4.1]];
const LANES: number[][][] = [[[10, -3], [24, -14], [42, -22], [70, -24], [96, -20]], [[12, 5], [30, 12], [56, 14], [90, 10]]];
const DRIFTS = [[-11.8, -6, 1.3, 4.5, 0.5], [-9.5, -12, 3.5, 1.1, 0.55], [2.5, -12.4, 4.5, 0.8, 0.4], [6.9, -7, 0.6, 3.4, 0.34], [6.8, 7, 0.6, 2.4, 0.35], [-6.8, -7.6, 1.1, 2.0, 0.4],
  [-12, 6.5, 1.4, 2.6, 0.45], [-3, 8.8, 3.5, 0.9, 0.4], [4.4, 8.6, 2.0, 0.9, 0.35], [-6.6, -1.0, 0.7, 0.6, 0.14], [-12.5, -1, 1.0, 2.4, 0.3]];
const inSquare = (x: number, z: number) => smooth((x - 7.4) / 2) * smooth((76.5 - x) / 2) * smooth((z + 46) / 1.5) * smooth((26 - z) / 1.5);
function height(x: number, z: number): number {
  const sq = inSquare(x, z), path = Math.min(...PATHS.map(p => poly(x, z, p.p) / p.w)), trod = 1 - smooth((path - 0.55) / 0.7);
  let y = (noise(x * 0.9, z * 0.9, 1) - 0.5) * 0.09 + (noise(x * 2.6, z * 2.6, 2) - 0.5) * 0.03;
  for (const [cx, cz, rx, rz, h] of DRIFTS) { const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2; if (d < 4) y += h * Math.exp(-d * 1.6) * (0.85 + 0.3 * noise(x * 1.7, z * 1.7, 3)); }
  y = y * (1 - trod * 0.85) - trod * 0.012;
  const rut = poly(x, z, RUT); for (const s of [-0.52, 0.52]) y -= 0.028 * Math.exp(-(((rut - Math.abs(s)) / 0.07) ** 2));
  y = y * (1 - sq) + (noise(x * 0.45, z * 0.45, 5) - 0.5) * 0.06 * sq;
  const far = smooth((Math.hypot(x - 25, z + 20) - 105) / 60);
  return y + far * ((noise(x * 0.025, z * 0.025, 7) - 0.35) * 4.5);
}
function paint(x: number, z: number, c: THREE.Color): number {
  const path = Math.min(...PATHS.map(p => poly(x, z, p.p) / p.w)), trod = 1 - smooth((path - 0.6) / 0.8), sq = inSquare(x, z);
  const v = noise(x * 0.35, z * 0.35, 9) - 0.5;
  c.setRGB(1 + v * 0.05, 1 + v * 0.05, 1.01 + v * 0.02);
  if (trod > 0) c.multiply(new THREE.Color().setRGB(1 - 0.17 * trod, 1 - 0.18 * trod, 1 - 0.1 * trod));
  const rut = poly(x, z, RUT), lane = Math.min(...LANES.map(l => poly(x, z, l)));
  for (const d of [rut, lane]) { const k = Math.exp(-(((d - 0.52) / 0.11) ** 2)); c.r *= 1 - 0.22 * k; c.g *= 1 - 0.2 * k; c.b *= 1 - 0.09 * k; }
  if (sq > 0) { const w = smooth((noise(x * 0.12, z * 0.12, 13) - 0.3) * 2.5) * sq; c.r *= 1 - 0.09 * w; c.g *= 1 - 0.09 * w; c.b *= 1 - 0.05 * w; }
  return trod > 0.35 || sq > 0.5 ? 1 : 0;
}

const snowTex = (trod: boolean) => {
  const t = canvasTex(trod ? 'aq:trod' : 'aq:snow', 512, 512, (g, r) => {
    g.fillStyle = '#eef1fb'; g.fillRect(0, 0, 512, 512);
    const blob = (x: number, y: number, rx: number, ry: number, a: number, c: string) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); } };
    for (let i = 0; i < 170; i++) { const x = r() * 512, y = r() * 512, s = 12 + r() * 55; blob(x, y, s, s * 0.6, r() * 3, r() < 0.55 ? 'rgba(255,253,248,0.5)' : 'rgba(178,188,236,0.34)'); }
    if (trod) for (let i = 0; i < 520; i++) {
      const x = r() * 512, y = r() * 512, a = r() * 6.3, s = 0.7 + r() * 0.6;
      g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
      g.fillStyle = 'rgba(255,255,252,0.9)'; g.beginPath(); g.ellipse(1.5, 2.5, 6.5, 11.5, 0, 0, 7); g.fill();
      g.fillStyle = `rgba(130,142,208,${0.3 + r() * 0.35})`; g.beginPath(); g.ellipse(0, 0, 5.5, 10, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(100,108,180,0.35)'; g.beginPath(); g.ellipse(-0.8, -2.5, 3.6, 4.5, 0, 0, 7); g.fill(); g.restore();
    }
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.6 ? '#ffffff' : 'rgba(150,160,215,0.7)'; g.fillRect(r() * 510, r() * 510, 1.5, 1.5); }
  });
  t.repeat.set(1 / (trod ? 4.6 : 3.4), 1 / (trod ? 4.6 : 3.4)); return t;
};

/** a low band of honey and rose cloud lit from beneath, laid over the plate so that the sky over the town is not slate */
const glowTex = () => canvasTex('aq:glow', 2048, 256, (g, r) => {
  const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,214,176,0.95)'); gr.addColorStop(0.16, 'rgba(255,200,170,0.85)'); gr.addColorStop(0.4, 'rgba(232,180,200,0.45)'); gr.addColorStop(0.75, 'rgba(170,185,235,0.25)'); gr.addColorStop(1, 'rgba(150,170,230,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 256);
  for (let i = 0; i < 90; i++) {
    const x = r() * 2048, y = 40 + r() * 170, w = 60 + r() * 230, h = 4 + r() * 11;
    for (const dx of [-2048, 0, 2048]) for (const [dy, c] of [[0, 'rgba(136,140,200,0.3)'], [h * 0.55, 'rgba(255,226,176,0.5)']] as const) for (let k = 0; k < 5; k++) {
      g.fillStyle = c; g.beginPath(); g.ellipse(x + dx + (k - 2) * w * 0.18, y + dy + ((k * 7) % 3 - 1) * h * 0.4, w * (0.3 - Math.abs(k - 2) * 0.05), h * (dy ? 0.35 : 0.9 - Math.abs(k - 2) * 0.18), 0, 0, 7); g.fill();
    }
  }
});

const aqmola: SetBuilder = () => {
  const root = new THREE.Group(), c = CH.winter, bin = new Bin(), m = houseMats(), solids: Solid[] = [];
  const solid = (name: string, min: V3, max: V3) => solids.push({ name, min, max });
  const w = placer(bin, 0, 0);
  const domeA = dome([loadTex(winterUrl), loadTex(duskUrl)], [skyTurn('winter', c.sun), skyTurn('dusk', c.sun)]); root.add(domeA.group);

  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex(), side: THREE.BackSide, transparent: true, depthWrite: false, fog: false });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(232, 232, 92, 64, 1, true).translate(0, 40, 0), glowMat); band.renderOrder = -8; band.frustumCulled = false; root.add(band);
  // windows shine through the haze further than walls do
  m.win.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.5 * smoothstep(fogNear, fogFar, vFogDepth));'); };
  // ---------------------------------------------------------------- ground
  const xs = lines([[-190, 14], [-44, 3.5], [-15, 0.21], [13, 0.8], [78, 4], [116, 15]], 200);
  const zs = lines([[-200, 15], [-92, 4], [-50, 1.3], [-14, 0.21], [10, 0.8], [30, 4], [62, 14]], 130);
  const G = heightGrid(xs, zs, height, paint, 2), ground = G.ground;
  const snowA = lam('aq:snowA', { map: snowTex(false), emissive: col('#26305e'), emissiveIntensity: 0.28 });
  const snowB = lam('aq:snowB', { map: snowTex(true), emissive: col('#26305e'), emissiveIntensity: 0.28 });
  const gm = new THREE.Mesh(G.geo, [snowA, snowB]); gm.receiveShadow = true; root.add(gm);

  // ---------------------------------------------------------------- the home
  const home = homeHouse(placer(bin, -4.2, -6), m);
  solid('house', [-6.95, 0, -7.95], [-1.65, 4.9, -4.25]);
  solid('porch', [-3.55, 0, -4.3], [-2.0, 0.55, -3.35]);
  const chimney: V3 = [-4.2 + home.chimney[0], home.chimney[1], -6 + home.chimney[2]];
  const lampAt: V3 = [-4.2 + home.lantern[0], home.lantern[1], -6 + home.lantern[2]];
  // the lantern swings on its own hook
  const lantern = new THREE.Group(); lantern.position.set(lampAt[0], lampAt[1] + 0.34, lampAt[2]); root.add(lantern);
  const glass = new THREE.MeshBasicMaterial({ color: '#ffcf78' });
  {
    const lb = new Bin();
    lb.add(m.plain, tube([[0, 0, 0], [0, -0.16, 0]], 0.006, 4), '#2a2026');
    lb.add(m.plain, at(new THREE.ConeGeometry(0.11, 0.09, 8), 0, -0.2, 0), '#33262a'); lb.add(m.plain, at(cyl(0.085, 0.085, 0.03, 8), 0, -0.45, 0), '#33262a');
    for (let i = 0; i < 4; i++) lb.add(m.plain, box(0.012, 0.2, 0.012, Math.cos(i * 1.571) * 0.07, -0.33, Math.sin(i * 1.571) * 0.07), '#33262a');
    lb.flush(lantern); lantern.children.forEach(o => (o.matrixAutoUpdate = true));
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 8), glass); g.position.y = -0.33; lantern.add(g);
  }
  const lampHalo = halo(root, [lampAt[0], lampAt[1], lampAt[2] + 0.05], 1.1, '#ffa848', 0.4);
  const winHalos = [-5.82, -4.32].map(x => halo(root, [x, 1.5, -4.18], 1.9, '#ff9c40', 0.2));

  // bench, churns, shovel and broom by the wall
  w(m.wood, box(1.3, 0.06, 0.3, -5.1, 0.44, -3.98), '#94705a'); for (const x of [-5.65, -4.55]) w(m.wood, box(0.08, 0.42, 0.26, x, 0.21, -3.98), '#6e4c40');
  w(m.snow, cushion(0.4, 0.06, 0.15, 3).translate(-5.4, 0.47, -3.98), '#eef2ff', false);
  for (const [x, s] of [[-4.75, 1], [-4.45, 0.8]]) { w(m.plain, lathe([[0, 0], [0.11, 0], [0.12, 0.22], [0.06, 0.3], [0.06, 0.34], [0.075, 0.36], [0, 0.37]], 12).scale(s, s, s).translate(x, 0.47, -3.98), '#9aa4b8'); }
  w(m.wood, tube([[-6.6, 0.05, -3.9], [-6.55, 1.35, -4.22]], 0.02, 5), '#a27c58'); w(m.wood, at(box(0.3, 0.34, 0.03), -6.61, 0.2, -3.92, -0.25), '#8a6450');

  // ---------------------------------------------------------------- the sledge in which the horse stands
  sledge(placer(bin, 4.95, -4.2), m, { arch: true });
  solid('sledge', [3.85, 0, -4.85], [6.2, 0.95, -3.55]);

  // ---------------------------------------------------------------- the gate
  for (const z of [-0.2, 3.2]) {
    w(m.wood, box(0.28, 3.3, 0.28, 6.2, 1.6, z), '#8a6450');
    for (let i = 0; i < 4; i++) { const side = i * Math.PI / 2; for (let k = 0; k < 4; k++) w(m.wood, tube([[6.2 + Math.cos(side) * 0.141 - Math.sin(side) * (-0.1 + k * 0.067), 0.1, z + Math.sin(side) * 0.141 + Math.cos(side) * (-0.1 + k * 0.067)], [6.2 + Math.cos(side) * 0.141 - Math.sin(side) * (-0.09 + k * 0.067), 3.1, z + Math.sin(side) * 0.141 + Math.cos(side) * (-0.09 + k * 0.067)]], 0.004, 3), '#4c3234', false); }
    for (const y of [0.55, 2.55]) w(m.plain, box(0.3, 0.05, 0.3, 6.2, y, z), '#3a2a30');
    w(m.wood, at(new THREE.ConeGeometry(0.27, 0.24, 4), 6.2, 3.6, z, 0, Math.PI / 4), '#3f7f9c');
    w(m.snow, cushion(0.2, 0.16, 0.2, z).translate(6.2, 3.68, z), '#f2f4ff');
    w(m.snow, cushion(0.36, 0.14, 0.36, z + 4).translate(6.2, 0.02, z), '#e8edfc');
    solid('post', [6.06, 0, z - 0.14], [6.34, 3.6, z + 0.14]);
  }
  w(m.wood, box(0.22, 0.24, 3.95, 6.2, 3.32, 1.5), '#80583f');
  w(m.wood, box(0.1, 0.1, 3.4, 6.2, 2.92, 1.5), '#3f7f9c');
  for (let z = 0.1; z < 3.0; z += 0.2) w(m.wood, at(new THREE.CircleGeometry(0.09, 8, Math.PI, Math.PI), 6.33, 3.2, z, 0, Math.PI / 2), '#efe9e2', false);
  w(m.snow, snowRoof(4.0, 0.24, 3.44, 3.66, 0.14, 23, 40, 4).rotateY(Math.PI / 2).translate(6.2, 0, 1.5), '#f2f4ff');
  icicles((mm, g, cc, cast) => bin.add(mm, g.rotateY(Math.PI / 2).translate(6.33, 0, 1.5), cc ?? '#fff', cast), m.ice, -1.85, 1.85, 3.2, 0, 26, 17, 0.26);
  // the open leaf of the gate, swung out toward the square
  for (let i = 0; i < 9; i++) w(m.wood, box(0.15, 1.75 + (i % 2) * 0.08, 0.05, 6.5 + i * 0.17, 1.0 + (i % 2) * 0.04, -0.34), i % 3 ? '#86604a' : '#76503f');
  for (const y of [0.45, 1.55]) w(m.wood, box(1.55, 0.11, 0.06, 7.18, y, -0.29), '#5c3e38');
  w(m.wood, at(box(1.75, 0.09, 0.04), 7.18, 1.0, -0.27, 0, 0, 0.62), '#5c3e38');
  w(m.snow, box(1.5, 0.05, 0.08, 7.18, 1.94, -0.34), '#f0f3ff', false);
  solid('leaf', [6.35, 0, -0.42], [7.95, 1.95, -0.22]);

  // ---------------------------------------------------------------- fences
  const r = rng(31);
  const wattle = (x0: number, z0: number, x1: number, z1: number, H = 1.15) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.55), dx = (x1 - x0) / L, dz = (z1 - z0) / L;
    for (let i = 0; i <= n; i++) { const u = i / n * L, x = x0 + dx * u, z = z0 + dz * u; w(m.wood, limb([[x, -0.1, z], [x + (r() - 0.5) * 0.08, H * (1.05 + r() * 0.18), z + (r() - 0.5) * 0.08]], 0.045, 0.03, 6, 2), '#6e4c40'); w(m.snow, cushion(0.045, 0.05, 0.045, i, 7).translate(x, H * 1.14, z), '#f0f3ff', false); }
    for (let row = 0; row < 11; row++) {
      const y = 0.12 + row * (H - 0.2) / 10, pts: V3[] = [];
      for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2) * L, s = Math.sin(i / 2 * Math.PI + row * Math.PI) * 0.055; pts.push([x0 + dx * u - dz * s, y + (r() - 0.5) * 0.03, z0 + dz * u + dx * s]); }
      w(m.wood, tube(pts, 0.022, 4), ['#94705a', '#7c5a48', '#a68264', '#6a4a40'][row % 4]);
    }
    w(m.snow, tube(Array.from({ length: n + 1 }, (_, i): V3 => [x0 + dx * i / n * L, H - 0.03 + (hash(i, 5) - 0.5) * 0.06, z0 + dz * i / n * L]), 0.05, 5), '#f0f3ff', false);
  };
  const rails = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 1.9);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; w(m.wood, limb([[x, -0.1, z], [x, 1.3 + r() * 0.15, z]], 0.075, 0.06, 7, 2), '#6e4c40'); w(m.snow, cushion(0.08, 0.08, 0.08, i, 8).translate(x, 1.4, z), '#f0f3ff', false);
      if (i < n) { const xb = x0 + (x1 - x0) * (i + 1) / n, zb = z0 + (z1 - z0) * (i + 1) / n; for (const y of [0.55, 0.98]) { w(m.wood, limb([[x, y + r() * 0.1, z], [xb, y + r() * 0.1, zb]], 0.045, 0.04, 6, 3), '#94705a'); w(m.snow, tube([[x, y + 0.1, z], [(x + xb) / 2, y + 0.09, (z + zb) / 2], [xb, y + 0.1, zb]], 0.028, 4), '#f0f3ff', false); } } }
  };
  wattle(6.3, -0.45, 6.3, -12.4); wattle(6.3, 3.45, 6.3, 9.6); wattle(-13.2, 9.6, -13.2, -3); rails(-13.2, -3, -13.2, -12.6); rails(-13.2, -12.6, 6.3, -12.4); rails(-13.2, 9.6, -2, 9.6); rails(1.5, 9.6, 6.3, 9.6);

  // ---------------------------------------------------------------- the well with its sweep
  {
    const wx = -9.2, wz = -1.2;
    for (let i = 0; i < 6; i++) for (let s = -1; s <= 1; s += 2) { w(m.wood, at(cyl(0.08, 0.08, 1.2, 8), wx + 0.6, 0.08 + i * 0.15, wz + s * 0.48, 0, 0, Math.PI / 2), i % 2 ? '#8a6248' : '#74503f'); w(m.wood, at(cyl(0.08, 0.08, 1.2, 8), wx + s * 0.48, 0.155 + i * 0.15, wz - 0.6, Math.PI / 2), i % 2 ? '#74503f' : '#8a6248'); }
    for (const [x, z, a, b] of [[0, 0.48, 0.7, 0.14], [0, -0.48, 0.7, 0.14], [0.48, 0, 0.14, 0.6], [-0.48, 0, 0.14, 0.6]]) w(m.snow, cushion(a, 0.1, b, x + z * 3).translate(wx + x, 0.95, wz + z), '#f0f3ff');
    icicles((mm, g, cc, cast) => bin.add(mm, g.translate(wx, 0, wz), cc ?? '#fff', cast), m.ice, -0.55, 0.55, 0.9, 0.56, 14, 61, 0.3);
    w(m.plain, box(0.82, 0.05, 0.82, wx, 0.55, wz), '#1c1a34');
    w(m.wood, limb([[-11.2, -0.1, -1.2], [-11.15, 1.4, -1.22], [-11.2, 2.75, -1.2]], 0.17, 0.12, 8, 8, 0.3), '#6e4c40');
    for (const s of [-1, 1]) w(m.wood, limb([[-11.2, 2.6, -1.2], [-11.2, 3.15, -1.2 + s * 0.14]], 0.07, 0.05, 6, 2), '#6e4c40');
    w(m.wood, limb([[-12.9, 1.45, -1.2], [-11.2, 2.95, -1.2], [-9.2, 4.6, -1.2]], 0.1, 0.05, 8, 24), '#94705a');
    w(m.snow, tube([[-12.9, 1.55, -1.2], [-11.2, 3.06, -1.2], [-9.2, 4.67, -1.2]], 0.03, 5), '#f0f3ff', false);
    w(m.wood, at(rbox(0.5, 0.36, 0.3, 0.1, 2), -12.85, 1.38, -1.2, 0, 0, 0.7), '#5c3e38');
    w(m.wood, tube([[-9.2, 4.58, -1.2], [-9.18, 2.9, -1.2], [-9.2, 1.45, -1.18]], 0.022, 5), '#a27c58');
    const bucket = (x: number, y: number, z: number) => {
      w(m.wood, lathe([[0, 0], [0.13, 0], [0.165, 0.3], [0.15, 0.3], [0.12, 0.04]], 14).translate(x, y, z), '#80583f');
      for (const h of [0.06, 0.24]) w(m.plain, at(new THREE.TorusGeometry(0.135 + h * 0.11, 0.009, 5, 18), x, y + h, z, Math.PI / 2), '#3a3440');
      w(m.ice, at(cyl(0.14, 0.14, 0.04, 14), x, y + 0.27, z), '#a8c8f0'); icicles((mm, g, cc, cast) => bin.add(mm, g.translate(x, 0, z), cc ?? '#fff', cast), m.ice, -0.13, 0.13, y + 0.3, 0.15, 5, 71, 0.14);
      w(m.plain, tube([[x - 0.15, y + 0.29, z], [x, y + 0.5, z], [x + 0.15, y + 0.29, z]], 0.008, 4), '#3a3440');
    };
    bucket(-9.2, 0.96, -1.18); bucket(-8.35, 0, -0.45);
    solid('well', [-9.85, 0, -1.85], [-8.55, 1.0, -0.55]); solid('sweep', [-11.4, 0, -1.4], [-11.0, 3.2, -1.0]);
  }
  // ---------------------------------------------------------------- birch logs, the block and the axe
  {
    const r2 = rng(8), zc = -5.6;
    for (let row = 0; row < 8; row++) for (let i = 0; i < 19 - (row > 5 ? (row - 5) * 3 : 0); i++) {
      const rad = 0.072 + r2() * 0.022, z = zc - 1.45 + i * 0.165 + (row % 2) * 0.08 + (row > 5 ? (row - 5) * 0.24 : 0), y = 0.09 + row * 0.148, x = -8.25 + (r2() - 0.5) * 0.09;
      w(m.wood, at(new THREE.CylinderGeometry(rad, rad, 0.62, 9, 1, true), x, y, z, 0, 0, Math.PI / 2), r2() < 0.75 ? '#f4f0ea' : '#b09a90');
      for (const s of [-1, 1]) { w(m.plain, at(new THREE.CircleGeometry(rad, 9), x + s * 0.311, y, z, 0, s * Math.PI / 2), '#e2b078'); w(m.plain, at(new THREE.CircleGeometry(rad * 0.3, 7), x + s * 0.313, y, z, 0, s * Math.PI / 2), '#a8704a'); }
      if (r2() < 0.6) w(m.plain, at(new THREE.CylinderGeometry(rad + 0.002, rad + 0.002, 0.03 + r2() * 0.04, 9, 1, true), x + (r2() - 0.5) * 0.4, y, z, 0, 0, Math.PI / 2), '#4a3a3c', false);
    }
    w(m.snow, cushion(0.45, 0.2, 1.35, 12, 20).translate(-8.25, 1.2, zc - 0.1), '#f2f4ff');
    for (const z of [zc - 1.6, zc + 1.65]) w(m.wood, box(0.1, 1.5, 0.1, -8.25, 0.72, z), '#6e4c40');
    solid('woodpile', [-8.6, 0, -7.25], [-7.9, 1.35, -3.9]);
    // block, axe, split billets
    w(m.wood, cyl(0.28, 0.24, 0.46, 14).translate(-6.5, 0, -2.75), '#76503f'); w(m.plain, at(new THREE.CircleGeometry(0.24, 14), -6.5, 0.462, -2.75, -Math.PI / 2), '#dcaa74');
    w(m.plain, at(box(0.16, 0.1, 0.035), -6.5, 0.53, -2.75, 0, 0.4, 0.5), '#8e96a8');
    w(m.wood, tube([[-6.45, 0.56, -2.77], [-6.0, 0.86, -2.95]], 0.022, 6), '#c08c5c');
    for (let i = 0; i < 9; i++) w(m.wood, at(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 5), -6.6 + (r2() - 0.5) * 1.3, 0.05, -2.3 + (r2() - 0.5) * 0.8, 0, r2() * 6.3, Math.PI / 2), r2() < 0.5 ? '#e0b888' : '#f4f0ea');
    solid('block', [-6.8, 0, -3.05], [-6.2, 0.6, -2.45]);
  }
  // ---------------------------------------------------------------- kennel
  {
    const k = placer(bin, -7.7, 1.0, 0.5);
    k(m.wood, box(0.9, 0.62, 1.0, 0, 0.33, 0), '#9a7258');
    for (let i = 0; i < 6; i++) k(m.wood, box(0.015, 0.62, 0.02, -0.375 + i * 0.15, 0.33, 0.51), '#5c3e38', false);
    k(m.plain, at(new THREE.CircleGeometry(0.19, 14, 0, Math.PI), 0, 0.32, 0.522), '#160e1a'); k(m.plain, box(0.38, 0.3, 0.01, 0, 0.17, 0.516), '#160e1a');
    for (const s of [-1, 1]) { k(m.wood, at(box(0.66, 0.05, 1.14), s * 0.26, 0.82, 0, 0, 0, -s * 0.68), '#4e6a80'); k(m.snow, at(rbox(0.62, 0.1, 1.1, 0.05, 2), s * 0.25, 0.9, 0, 0, 0, -s * 0.68), '#f2f4ff'); }
    k(m.plain, at(cyl(0.13, 0.11, 0.07, 12), 0.62, 0.0, 0.72), '#8a93a8');
    k(m.plain, tube([[0.3, 0.05, 0.55], [0.5, 0.02, 0.9], [0.1, 0.02, 1.2]], 0.012, 4), '#3a3440');
    solid('kennel', [-8.4, 0, 0.2], [-7.0, 1.1, 1.8]);
  }
  // ---------------------------------------------------------------- frozen washing
  const linen: { g: THREE.Group; k: number }[] = [];
  {
    const a: V3 = [-11.4, 2.05, 2.6], b: V3 = [-7.3, 2.0, 4.6], yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (const p of [a, b]) { w(m.wood, limb([[p[0], -0.1, p[2]], [p[0], p[1] + 0.1, p[2]]], 0.06, 0.05, 7, 2), '#6e4c40'); w(m.snow, cushion(0.06, 0.07, 0.06, p[0], 8).translate(p[0], p[1] + 0.14, p[2]), '#f0f3ff', false); }
    const on = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.5 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
    w(m.plain, tube([a, on(0.25), on(0.5), on(0.75), b], 0.008, 4), '#d8ccc0');
    const cloth = lam('aq:linen', { side: THREE.DoubleSide, emissive: col('#303a78'), emissiveIntensity: 0.35 });
    [[0.14, 0.62, 0.85, '#f2f0f4'], [0.34, 0.5, 0.55, '#c8504a'], [0.52, 0.9, 1.05, '#e8ecf8'], [0.74, 0.42, 0.75, '#5a86a8'], [0.87, 0.36, 0.5, '#f4eee4']].forEach(([u, ww, hh, cc], k) => {
      const geo = new THREE.PlaneGeometry(ww as number, hh as number, 12, 10), p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = 0.5 - y / (hh as number); p.setXYZ(i, x * (1 - 0.1 * d * d), y + 0.04 * d * Math.sin(x * 9 + k), 0.06 * d * Math.sin(x * 13 + k * 2) + 0.05 * d * d); }
      geo.computeVertexNormals();
      const lb = new Bin(), g = new THREE.Group(); lb.add(cloth, geo.translate(0, -(hh as number) / 2, 0), cc as string);
      for (const s of [-0.4, 0.4]) lb.add(m.wood, box(0.035, 0.08, 0.04, s * (ww as number), 0, 0), '#b08860');
      lb.flush(g); g.position.set(...on(u as number)); g.rotation.y = yaw; root.add(g); linen.push({ g, k });
    });
  }
  // ---------------------------------------------------------------- haystack
  {
    const hay = lathe([[1.35, 0], [1.6, 0.5], [1.55, 1.1], [1.25, 1.8], [0.75, 2.35], [0.25, 2.7], [0.02, 2.8]], 28);
    const p = hay.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const k = 0.9 + 0.2 * noise(p.getX(i) * 4, p.getY(i) * 6 + p.getZ(i) * 4, 4); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    hay.computeVertexNormals(); w(m.plain, hay.translate(-10.6, 0, -9.4), '#b8904a');
    const straw = new THREE.CylinderGeometry(0.007, 0.004, 0.55, 3, 1, true), r2 = rng(19), list: THREE.Matrix4[] = [];
    for (let i = 0; i < 900; i++) { const y = r2() * 2.3, a = r2() * 6.3, R = 1.62 * Math.sqrt(Math.max(0.03, 1 - (y / 2.85) ** 2)); list.push(M4([-10.6 + Math.cos(a) * R, y + 0.1, -9.4 + Math.sin(a) * R], [Math.sin(a) * 0.5 + (r2() - 0.5) * 0.6, 0, -Math.cos(a) * 0.5 + (r2() - 0.5) * 0.6])); }
    inst(root, straw, lam('aq:straw', { vertexColors: false }), list, [col('#e0b860'), col('#c89a48'), col('#f0d488')], false);
    w(m.snow, lathe([[1.28, 1.72], [1.3, 1.86], [0.92, 2.36], [0.48, 2.82], [0.03, 3.0]], 28).translate(-10.6, 0.02, -9.4), '#f2f4ff');
    w(m.wood, limb([[-10.6, 2.6, -9.4], [-10.55, 3.5, -9.4]], 0.05, 0.03, 6, 2), '#6e4c40');
    solid('haystack', [-12.2, 0, -11], [-9, 3, -7.8]);
  }

  // ---------------------------------------------------------------- frosted trees
  const bark = lam('aq:bark'), frost = lam('aq:frost', { vertexColors: false, emissive: col('#7c8cc8'), emissiveIntensity: 0.45 });
  const frostGeo = new THREE.OctahedronGeometry(1, 0).scale(1, 0.4, 0.4);
  const makeTree = (seed: number, o: Parameters<typeof tree>[1], birch: boolean, tufts: number) => {
    const t = tree(seed, o), wood = new Bin(), g = new THREE.Group(), r2 = rng(seed + 5);
    t.wood.forEach((q, i) => {
      const thick = i === 0;
      wood.add(bark, q, birch ? (thick || i < 6 ? '#ece6e2' : q.attributes.position.count > 20 ? '#8a6a68' : '#b8a8b8') : (thick || i < 6 ? '#7c6460' : '#a8969c'));
    });
    if (birch) for (let i = 0; i < 46; i++) { const y = o.base[1] + r2() * o.trunk, a = r2() * 6.3, R = o.r * (1.14 - 0.3 * y / o.trunk); wood.add(bark, at(box(0.04 + r2() * 0.12, 0.012 + r2() * 0.025, 0.02), 0, 0, R, 0, 0, 0).rotateY(a).translate(o.base[0], y, o.base[2]), '#2c2028'); }
    wood.flush(g);
    const list: THREE.Matrix4[] = [];
    for (const tip of t.tips) for (let k = 0; k < tufts; k++) {
      const s = 0.02 + r2() * 0.04, p: V3 = [tip.p.x + (r2() - 0.5) * 0.3 - tip.d.x * r2() * 0.2, tip.p.y + (r2() - 0.5) * 0.3, tip.p.z + (r2() - 0.5) * 0.3 - tip.d.z * r2() * 0.2];
      list.push(M4(p, [r2() * 6, r2() * 6, r2() * 6], [s * 2.2, s, s]));
    }
    inst(g, frostGeo, frost, list, [col('#f4f7ff'), col('#dbe6ff'), col('#ffffff'), col('#fff2e6')], false, false);
    return g;
  };
  root.add(makeTree(3, { base: [-9.4, 0, -10.6], trunk: 3.2, r: 0.19, spread: 0.6, levels: 3, kids: 3, len: 2.2, up: 0.75 }, true, 5));
  root.add(makeTree(12, { base: [7.6, 0, -11.2], trunk: 3.0, r: 0.16, spread: 0.45, levels: 3, kids: 3, len: 2.0, up: 1.0 }, true, 4));
  root.add(makeTree(27, { base: [-12.0, 0, 6.8], trunk: 2.6, r: 0.17, spread: 0.55, levels: 3, kids: 3, len: 2.1, up: 0.85 }, true, 4));
  solid('birch', [-9.6, 0, -10.8], [-9.2, 4, -10.4]); solid('birch2', [7.4, 0, -11.4], [7.8, 4, -11]); solid('birch3', [-12.2, 0, 6.6], [-11.8, 4, 7]);
  // poplars of the town: one built tree, stood many times
  const poplar = (seed: number, spots: [number, number, number][]) => {
    const proto = makeTree(seed, { base: [0, 0, 0], trunk: 2.6, r: 0.22, spread: 0.3, levels: 3, kids: 3, len: 2.6, up: 1.5 }, false, 3);
    for (const o of proto.children as THREE.Mesh[]) {
      const list: THREE.Matrix4[] = [], cols: THREE.Color[] = [];
      spots.forEach(([x, z, s], i) => {
        const M = M4([x, 0, z], [0, hash(i, seed) * 6.3, 0], s);
        if ((o as any).isInstancedMesh) { const src = o as unknown as THREE.InstancedMesh, q = new THREE.Matrix4(); for (let k = 0; k < src.count; k += 2) { src.getMatrixAt(k, q); list.push(M.clone().multiply(q)); } } else list.push(M);
      });
      const isFrost = (o as any).isInstancedMesh;
      inst(root, o.geometry, o.material as THREE.Material, list, isFrost ? [col('#f4f7ff'), col('#d5e0fc'), col('#fff4ea')] : cols.length ? cols : undefined, !isFrost, false);
    }
  };
  poplar(41, [[10, -49, 1.15], [13.5, -50, 0.95], [52, -50, 1.1], [55, -51, 0.9], [78.5, -34, 1.2], [79, -12, 1.0], [78, 4, 1.15], [79.5, 22, 1.0], [30, 30, 1.1], [52, 31, 1.0], [-17, -20, 1.2], [88, -52, 1.4]]);
  poplar(57, [[6, -47, 1.0], [17, -60, 1.3], [47, -58, 1.2], [78, -46, 1.0], [80, 14, 1.2], [14, 29, 0.9], [68, 29, 1.2], [-22, 6, 1.1], [-18, -36, 1.3], [40, -76, 1.4], [92, -20, 1.3], [-4, -26, 1.1]]);

  // ---------------------------------------------------------------- the town
  const smokes: { p: V3; s?: number }[] = [{ p: chimney, s: 0.8 }];
  const house = (x: number, z: number, ry: number, seed: number, smoke = false) => {
    const rr = rng(seed * 7), ww = 5 + rr() * 3.5, d = 4 + rr() * 1.2, ch = townHouse(placer(bin, x, z, ry), m, seed, ww, d, 2.5 + rr() * 0.7, rr() < 0.3);
    if (smoke) smokes.push({ p: [x + Math.cos(ry) * ch[0], ch[1], z - Math.sin(ry) * ch[0]], s: 1.1 });
    const hx = Math.abs(Math.cos(ry)) * ww / 2 + Math.abs(Math.sin(ry)) * d / 2, hz = Math.abs(Math.sin(ry)) * ww / 2 + Math.abs(Math.cos(ry)) * d / 2;
    solid('town', [x - hx, 0, z - hz], [x + hx, 4, z + hz]);
  };
  [[81, -40], [82, -28], [81.5, -17], [83, -5], [81, 8], [82, 19]].forEach(([x, z], i) => house(x, z, -Math.PI / 2 + (hash(i, 2) - 0.5) * 0.15, 10 + i, i % 2 === 0));
  [[14, 36], [24, 35], [36, 37], [47, 35], [59, 36], [71, 35]].forEach(([x, z], i) => house(x, z, Math.PI + (hash(i, 3) - 0.5) * 0.15, 30 + i, i === 1));
  [[-3, -52], [7, -55], [15, -68], [57, -51], [79, -55], [30, -70], [44, -68], [76, -70], [90, -36], [94, -10], [92, 14]].forEach(([x, z], i) => house(x, z, (hash(i, 4) - 0.5) * 0.4 + (x > 88 ? -Math.PI / 2 : 0), 50 + i, i % 2 === 0));
  [[-22, -18], [-24, -4], [-21, 12], [-20, -32], [-8, -30], [4, -34], [-34, -44], [-12, -46], [-40, -12], [-36, 18]].forEach(([x, z], i) => house(x, z, (hash(i, 5) - 0.5) * 0.5 + (i < 4 ? Math.PI / 2 : 0), 70 + i, i % 3 === 0));
  { const rr = rng(99); for (let i = 0; i < 44; i++) { const x = -60 + rr() * 210, z = -92 - rr() * 48; if (x > 40 && x < 84 && z > -96) continue; house(x, z, (rr() - 0.5) * 0.6, 100 + i); } }
  { const sp: [number, number, number][] = [], rr = rng(123); for (let i = 0; i < 40; i++) sp.push([-50 + rr() * 190, -82 - rr() * 55, 0.8 + rr() * 0.6]); poplar(63, sp); }
  for (const p of school(placer(bin, 34, -52), m)) smokes.push({ p: [34 + p[0], p[1], -52 + p[2]], s: 1.4 });
  solid('school', [19, 0, -56], [49, 6.5, -46]);
  fireTower(placer(bin, 70, -53), m); solid('fire tower', [68, 0, -55], [72, 18, -51]);
  elevator(placer(bin, 60, -66), m); solid('elevator', [47, 0, -71], [73, 27, -60]);
  lorry(placer(bin, 55, -47.2), m); solid('lorry', [52, 0, -48.4], [58, 2.6, -46]);
  sledge(placer(bin, 14, -46.6, 0.15), m, { seed: 9 }); sledge(placer(bin, 78.2, -23, Math.PI / 2 + 0.2), m, { seed: 11, shafts: false }); sledge(placer(bin, 40, 28.5, -0.3), m, { seed: 13, hay: false });
  telegraph(w, m, [[-6, -44], [8, -45.6], [21, -45.6], [34, -45.6], [47, -45.6], [63, -45.6], [76.8, -44], [96, -42]], 6.6);
  telegraph(w, m, [[76.6, -34], [76.6, -20], [76.6, -6], [76.6, 8], [76.6, 22], [76.6, 40]], 6.2);
  // lamp posts of the square
  const lampGlass = new THREE.MeshBasicMaterial({ color: '#ffd088' }), lampHalos: THREE.SpriteMaterial[] = [];
  for (const [x, z] of [[10, -44.6], [25, -44.6], [43, -44.6], [68, -44.6], [75.8, -12], [75.8, 16], [18, 26.5], [56, 26.5]]) {
    w(m.wood, limb([[x, 0, z], [x, 3.6, z]], 0.11, 0.08, 8, 2), '#5c3e38'); w(m.wood, box(0.5, 0.07, 0.07, x + 0.2, 3.55, z), '#5c3e38');
    w(m.plain, at(new THREE.ConeGeometry(0.24, 0.17, 8), x + 0.4, 3.5, z), '#33262a'); w(m.snow, cushion(0.18, 0.08, 0.18, x, 8).translate(x + 0.4, 3.57, z), '#f0f3ff', false);
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.26, 8), lampGlass); g.position.set(x + 0.4, 3.28, z); root.add(g);
    lampHalos.push(halo(root, [x + 0.4, 3.28, z + 0.1], 2.4, '#ffa848', 0.3));
    solid('lamp post', [x - 0.12, 0, z - 0.12], [x + 0.12, 3.6, z + 0.12]);
  }
  // fences and sheds round the edges of the square
  for (const [x0, z0, x1, z1] of [[7, -47.5, 18, -47.5], [50.5, -50, 76, -50], [79, -46, 79, -33], [78.5, -24, 78.5, -2], [8, 30, 34, 30.5], [44, 31, 74, 30.5], [6.3, -13, 6.3, -30], [6.3, 10, 6.3, 28]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.28), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, h = 1.35 + (hash(i, 6) - 0.5) * 0.18; w(m.wood, box(0.14, h, 0.04, x, h / 2, z, ry), hash(i, 7) < 0.5 ? '#8a6450' : '#76503f'); if (i % 8 === 0) w(m.wood, box(0.14, 1.6, 0.14, x, 0.8, z, ry), '#5c3e38'); }
    for (const y of [0.4, 1.05]) w(m.wood, box(L, 0.09, 0.07, (x0 + x1) / 2, y, (z0 + z1) / 2, ry), '#5c3e38');
    w(m.snow, box(L, 0.07, 0.14, (x0 + x1) / 2, 1.43, (z0 + z1) / 2, ry), '#eef2ff', false);
  }
  // snow banks thrown up round the square
  for (let i = 0; i < 70; i++) {
    const u = hash(i, 8), side = i % 4;
    const x = side === 0 ? 8 + u * 68 : side === 1 ? 76.8 + hash(i, 9) : side === 2 ? 8 + u * 68 : 7.4, z = side === 0 ? -45.9 - hash(i, 9) * 0.8 : side === 2 ? 26.6 + hash(i, 9) : -44 + u * 68;
    if (side === 3 && z > -13 && z < 10) continue;
    w(m.snow, cushion(0.8 + hash(i, 10) * 1.4, 0.3 + hash(i, 11) * 0.3, 0.45 + hash(i, 12) * 0.4, i).rotateY(side % 2 ? Math.PI / 2 : 0).translate(x, -0.03, z), '#e6ebfb', false);
  }
  // straw, dung and clods scattered on the yard and the square: the snow is lived on
  {
    const rr = rng(44), straw: THREE.Matrix4[] = [], clods: THREE.Matrix4[] = [];
    for (let i = 0; i < 900; i++) { const near = i < 520, x = near ? 3.4 + (rr() - 0.5) * 6 * rr() : 9 + rr() * 45, z = near ? -3.6 + (rr() - 0.5) * 6 * rr() : -40 + rr() * 58; straw.push(M4([x, ground(x, z) + 0.006, z], [0, rr() * 6.3, Math.PI / 2 + (rr() - 0.5) * 0.2], 0.5 + rr())); }
    inst(root, new THREE.CylinderGeometry(0.004, 0.003, 0.22, 3, 1, true), lam('aq:straw', { vertexColors: false }), straw, [col('#e0b860'), col('#c89a48')], false);
    for (let i = 0; i < 1100; i++) { const p = PATHS[i % 2], k = Math.floor(rr() * (p.p.length - 1)), u = rr(), x = p.p[k][0] + (p.p[k + 1][0] - p.p[k][0]) * u + (rr() - 0.5) * p.w * 2.6, z = p.p[k][1] + (p.p[k + 1][1] - p.p[k][1]) * u + (rr() - 0.5) * p.w * 2.6; clods.push(M4([x, ground(x, z), z], [rr() * 6, rr() * 6, rr() * 6], 0.4 + rr() * rr() * 1.6)); }
    inst(root, lump(0.035, 2, 0), lam('aq:clod', { vertexColors: false, emissive: col('#26305e'), emissiveIntensity: 0.3 }), clods, [col('#e8edfc'), col('#c8d0f0'), col('#f8f8ff')]);
  }
  // dry weeds poking through the snow by the fences
  {
    const rr = rng(45), list: THREE.Matrix4[] = [];
    for (let i = 0; i < 260; i++) {
      const side = i % 4, x0 = side === 0 ? -13 + rr() * 0.8 : side === 1 ? -13 + rr() * 19 : side === 2 ? 6.6 + rr() * 0.5 : -13 + rr() * 19, z0 = side === 0 ? -12 + rr() * 21 : side === 1 ? -12.1 + rr() * 0.6 : side === 2 ? (rr() < 0.5 ? -12 + rr() * 11 : 4 + rr() * 5) : 9.2 - rr() * 0.6;
      for (let k = 0; k < 5; k++) { const x = x0 + (rr() - 0.5) * 0.25, z = z0 + (rr() - 0.5) * 0.25, h = 0.2 + rr() * 0.4; list.push(M4([x, ground(x, z) + h * 0.45, z], [(rr() - 0.5) * 0.7, 0, (rr() - 0.5) * 0.7], [1, h, 1])); }
    }
    inst(root, new THREE.CylinderGeometry(0.003, 0.007, 1, 3, 1, true), lam('aq:straw', { vertexColors: false }), list, [col('#b88c50'), col('#96704a'), col('#d8b070')], false);
  }

  // ---------------------------------------------------------------- the far steppe: shelter belts and a low ridge in the haze
  {
    const rr = rng(71), list: THREE.Matrix4[] = [];
    for (let b = 0; b < 34; b++) {
      const a = rr() * 6.3, R = 150 + rr() * 40, x0 = 25 + Math.cos(a) * R, z0 = -20 + Math.sin(a) * R, n = 6 + Math.floor(rr() * 14);
      for (let i = 0; i < n; i++) { const x = x0 - Math.sin(a) * i * 2.2 + rr() * 2, z = z0 + Math.cos(a) * i * 2.2 + rr() * 2, s = 0.6 + rr() * 0.8; list.push(M4([x, ground(clamp(x, -189, 199), clamp(z, -199, 129)), z], [0, rr() * 6, 0], [s, s * (0.8 + rr() * 0.7), s])); }
    }
    const far = new THREE.IcosahedronGeometry(1.6, 1); far.translate(0, 1.2, 0);
    const p = far.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const k = 0.6 + 0.8 * hash(Math.round(p.getX(i) * 9) * 31 + Math.round(p.getY(i) * 9) + Math.round(p.getZ(i) * 9) * 7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    far.computeVertexNormals();
    inst(root, far, lam('aq:farwood', { vertexColors: false, flatShading: true }), list, [col('#6a5c80'), col('#7c6c8c'), col('#5c5478')], false, false);
    for (const [x, z, sx, h] of [[-120, -190, 90, 7], [40, -215, 120, 10], [180, -130, 80, 8], [210, 30, 70, 6], [-200, -40, 70, 7], [90, 170, 90, 6], [-90, 160, 90, 7]]) w(m.snow, new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(sx, h, sx * 0.35).rotateY(Math.atan2(x, z)).translate(x, -0.5, z), '#dfe4fa', false);
  }
  bin.flush(root);
  const smoke = chimneySmoke(root, smokes, 11, '#cfc4d2');

  // ---------------------------------------------------------------- light
  const sun = sunAt(c, [0.5, 0, -3], 15);
  const lamp = { id: 'lamp', pos: [lampAt[0] + 0.05, lampAt[1], lampAt[2] + 0.22] as V3, col: '#ffa850', i: 2.4, rim: 0.8 };
  const winLight = { id: 'window', pos: [-4.9, 1.45, -3.55] as V3, col: '#ff9c48', i: 3.2, rim: 0.6 };
  const tint = new THREE.Color(), smokeTint = new THREE.Color();
  const snows = [snowA, snowB, m.snow as THREE.MeshLambertMaterial];
  const update = (s: State, cam: THREE.PerspectiveCamera) => {
    const t = s.t ?? 0, out = clamp(s.out ?? 0), lit = clamp(s.lit ?? 1);
    domeA.group.position.set(cam.position.x, 0, cam.position.z); band.position.set(cam.position.x, 0, cam.position.z);
    glowMat.opacity = 0.9 * (1 - out); band.visible = out < 0.99;
    tint.setRGB(1.16 - 1 * out, 1.14 - 0.94 * out, 1.2 - 0.76 * out);
    const idx = (n: number | undefined, d: number) => (n === undefined ? d : SKIES[n] === 'dusk' ? 1 : SKIES[n] === 'winter' ? 0 : d);
    domeA.set(idx(s.sky, 0), idx(s.sky2, -1), s.skyK ?? 0, tint);
    for (const q of snows) { q.emissive.set('#26305e').lerp(col('#1c2a80'), out); q.emissiveIntensity = 0.28 - 0.12 * out; }
    m.win.color.setScalar(0.22 + lit * (1.15 + 0.55 * out));
    const flick = 1 + 0.05 * Math.sin(t * 17) + 0.04 * Math.sin(t * 29 + 1);
    glass.color.set('#ffcf78').multiplyScalar(0.3 + lit * 1.6 * flick); lampGlass.color.set('#ffd088').multiplyScalar(0.3 + lit * 1.7);
    lampHalo.opacity = lit * (0.22 + 0.45 * out) * flick;
    winHalos.forEach(h => (h.opacity = lit * (0.05 + 0.3 * out)));
    lampHalos.forEach(h => (h.opacity = lit * (0.12 + 0.6 * out)));
    lamp.i = lit * (2.2 + 4 * out) * flick; winLight.i = lit * (2.6 + 4 * out);
    lantern.rotation.z = 0.07 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 3.7); lantern.rotation.x = 0.04 * Math.sin(t * 1.6 + 1);
    for (const l of linen) l.g.rotation.x = 0.05 * Math.sin(t * 1.9 + l.k * 1.7) + 0.025 * Math.sin(t * 3.3 + l.k);
    smoke(t, smokeTint.setRGB(1 - 0.75 * out, 1 - 0.72 * out, 1 - 0.55 * out));
  };

  return {
    root, ground, solids, update,
    lights: [sun, lamp, winLight],
    pal: c.pal,
    marks: {
      door: [-1.6, 0, -1.2], shafts: [2.4, 0, -4.2], sign: [1.2, 0, -9.5], gate: [6.2, 0, 1.5], postNear: [6.2, 0, 3.2], ready: [10.5, 0, -1.5],
      square: [34, 0, -12], elevator: [60, 0, -66], lantern: lampAt, chimney,
    },
  };
};
export default aqmola;

