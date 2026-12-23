// Tech and study things of the packing list. Real size, on y = 0, centred on x/z, seen from +y, top edge toward -z (phoneStand stands upright).
// The modelling kit comes from ./hygiene.ts.
import * as THREE from 'three';
import type { ItemBuilder, ItemHandle, State } from '../types';
import { canvasTex, mat } from '../lib/tex';
import { Bin, FONT, P3, at, ball, cord, hsh, loft, rod, rrect, se, sheet, slab, solid, sweep, table } from './hygiene';

const PI = Math.PI;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const handle = (...kids: THREE.Object3D[]): ItemHandle => { const root = new THREE.Group(); if (kids.length) root.add(...kids); return { root }; };

// ---------------------------------------------------------------- screens
/** a display that is repainted only when its key changes: a pure function of the state */
function screen(name: string, W: number, H: number, paint: (g: CanvasRenderingContext2D, s: State) => void) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ color: '#0a0c14', roughness: 0.16, metalness: 0.1, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.85 });
  m.name = name;
  let last = '';
  return { m, draw(s: State, key: string) { if (key === last) return; last = key; g.save(); g.clearRect(0, 0, W, H); paint(g, s); g.restore(); tex.needsUpdate = true; } };
}
/** the calm picture: a dusk sky, snowy mountains, spruces, one lit window */
function landscape(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2c5fd0'); sky.addColorStop(0.55, '#8f7fe0'); sky.addColorStop(1, '#ffb98a');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(w * 0.73, h * 0.3, h * 0.1, 0, 7); g.fill();
  const mount = (px: number, py: number, half: number, c: string) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(px - half, h); g.lineTo(px, py); g.lineTo(px + half, h); g.fill();
    const k = 0.28, sy = py + (h - py) * k;
    g.fillStyle = '#f4f6ff'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + half * k, sy); g.lineTo(px + half * k * 0.4, sy - h * 0.025); g.lineTo(px, sy + h * 0.03); g.lineTo(px - half * k * 0.45, sy - h * 0.02); g.lineTo(px - half * k, sy); g.fill();
  };
  mount(w * 0.3, h * 0.28, w * 0.36, '#3d4aa8'); mount(w * 0.68, h * 0.42, w * 0.34, '#4b58bd'); mount(w * 0.95, h * 0.55, w * 0.25, '#3d4aa8');
  g.fillStyle = '#e9ecfb'; g.beginPath(); g.moveTo(0, h * 0.8); g.quadraticCurveTo(w * 0.3, h * 0.7, w * 0.62, h * 0.82); g.quadraticCurveTo(w * 0.82, h * 0.9, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#17606a';
  for (const [px, s] of [[0.07, 0.3], [0.14, 0.22], [0.83, 0.2], [0.9, 0.32]]) for (let i = 0; i < 3; i++) { const cy = h * (0.88 - s * 0.9 + i * s * 0.28), r = h * s * (0.2 + i * 0.09); g.beginPath(); g.moveTo(w * px, cy - h * s * 0.18); g.lineTo(w * px + r, cy + h * s * 0.2); g.lineTo(w * px - r, cy + h * s * 0.2); g.fill(); }
  g.fillStyle = '#7a4a34'; g.fillRect(w * 0.42, h * 0.72, w * 0.11, h * 0.12);
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(w * 0.405, h * 0.73); g.lineTo(w * 0.475, h * 0.65); g.lineTo(w * 0.545, h * 0.73); g.fill();
  g.fillStyle = '#ffc24d'; g.fillRect(w * 0.445, h * 0.755, w * 0.022, h * 0.04); g.fillRect(w * 0.485, h * 0.755, w * 0.022, h * 0.04);
  g.restore();
}

// ---------------------------------------------------------------- laptop
// 320 x 220 x 14 mm closed: graphite base 9 mm (keyboard tray, 5 rows of keys, trackpad, side ports), lid 5 mm on a hinge at the back with a small
// amber mountain sticker outside and the calm picture inside. open 0..1 lifts the lid to about 108 degrees.
const laptop: ItemBuilder = () => {
  const b = new Bin(), lidB = new Bin();
  const body = '#4a5270', edge = '#8b95b5';
  b.add(slab(0.32, 0.22, 0.0088, 0.012, 0.0022), body, 'metal');
  b.add(at(slab(0.287, 0.112, 0.0004, 0.005, 0.0001), 0, 0.0088, -0.03), '#171b2b');
  const rows = [14, 14, 13, 12, 0];
  rows.forEach((n, r) => {
    const z = -0.075 + r * 0.0205 + 0.0012;
    if (n) { const w = 0.279 / n; for (let i = 0; i < n; i++) b.add(at(slab(w - 0.0032, 0.0165, 0.0014, 0.0022, 0.0005, 1), -0.1395 + w * (i + 0.5), 0.009, z), '#2b3146'); }
    else {
      let x = -0.1395;
      for (const w of [0.022, 0.022, 0.025, 0.115, 0.025, 0.022, 0.024, 0.024]) { b.add(at(slab(w - 0.0032, 0.0165, 0.0014, 0.0022, 0.0005, 1), x + w / 2, 0.009, z), '#2b3146'); x += w; }
    }
  });
  b.add(at(slab(0.112, 0.064, 0.0004, 0.006, 0.0001), 0, 0.0088, 0.068), '#596281', 'gloss');
  b.add(at(slab(0.05, 0.004, 0.0004, 0.0019, 0.0001), 0, 0.0088, 0.108), '#2b3146');
  for (const x of [-0.11, 0.11]) b.add(rod([x - 0.022, 0.0095, -0.105], [x + 0.022, 0.0095, -0.105], 0.0038, 12), '#262c42', 'gloss');
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(at(slab(0.0012, i ? 0.009 : 0.014, 0.0032, 0.0004, 0.0002), s * 0.1597, 0.0028, -0.065 + i * 0.022), '#0c0e18');
  const hz = -0.107, hy = 0.0095;
  const pivot = new THREE.Group(); pivot.position.set(0, hy, hz);
  // lid, in pivot space (closed: from the hinge toward +z)
  lidB.add(at(slab(0.32, 0.217, 0.005, 0.012, 0.0018), 0, 0, 0.1085), body, 'metal');
  lidB.add(at(slab(0.3, 0.003, 0.0004, 0.0012, 0.0001), 0, 0.005, 0.212), edge, 'metal');
  lidB.add(at(slab(0.311, 0.208, 0.0005, 0.008, 0.0001), 0, -0.0004, 0.1085), '#10131f', 'gloss');
  lidB.into(pivot);
  const sticker = canvasTex('lbl-sticker', 256, 256, g => {
    g.clearRect(0, 0, 256, 256);
    const tri = (pts: number[][], c: string) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    g.lineJoin = 'round';
    g.strokeStyle = '#fff4e0'; g.lineWidth = 22; g.beginPath(); g.moveTo(14, 214); g.lineTo(102, 52); g.lineTo(140, 118); g.lineTo(168, 88); g.lineTo(242, 214); g.closePath(); g.stroke();
    tri([[14, 214], [102, 52], [140, 118], [168, 88], [242, 214]], '#ffb52e');
    tri([[102, 52], [190, 214], [134, 214]], '#e8901c'); tri([[168, 88], [242, 214], [206, 214]], '#e8901c');
    tri([[102, 52], [133, 109], [116, 100], [103, 118], [90, 101], [73, 105]], '#fff8ec'); tri([[168, 88], [190, 126], [175, 119], [164, 130], [150, 108]], '#fff8ec');
  });
  const st = solid(sheet(0.062, 0.062, 0.085, 0.155, () => 0.0056), mat('lbl-sticker', { map: sticker, rough: 0.4, alphaTest: 0.5 }), false);
  pivot.add(st);
  const scr = screen('laptop-screen', 1024, 660, g => {
    landscape(g, 0, 0, 1024, 660);
    g.fillStyle = 'rgba(255,255,255,.8)'; rrect(g, 342, 612, 340, 34, 17); g.fill();
    ['#ffb52e', '#1fb57a', '#1f8fe6', '#ff5d4d', '#8f7fe0'].forEach((c, i) => { g.fillStyle = c; rrect(g, 372 + i * 60, 617, 24, 24, 7); g.fill(); });
  });
  scr.draw({}, 'on');
  const pg = new THREE.PlaneGeometry(0.296, 0.19); pg.rotateX(PI / 2); pg.translate(0, -0.0006, 0.11);
  pivot.add(solid(pg, scr.m, false));
  const root = new THREE.Group(); b.into(root); root.add(pivot);
  const set = (s: State) => {
    const o = clamp(s.open ?? 0);
    pivot.rotation.x = -o * (108 * PI / 180);
    scr.m.emissiveIntensity = 0.85 * clamp(o * 3 - 0.6);
  };
  set({});
  return { root, set };
};

// ---------------------------------------------------------------- tablet
// 250 x 180 x 8 mm: rounded graphite-blue slab with an aluminium rim, camera dot, side buttons; the screen shows an open book (two pages, drop cap,
// bars for text, a picture). page 0..1 turns the right-hand leaf over to the left with a shaded curl.
function bars(g: CanvasRenderingContext2D, x: number, y: number, w: number, n: number, seed: number, step = 31, indent = 0, rows = 0) {
  g.fillStyle = '#7b7590';
  for (let i = 0; i < n; i++) {
    let cx = x + (i < rows ? indent : 0); const end = x + w * (i % 6 === 5 ? 0.55 : 1);
    for (let k = 0; cx < end - 12; k++) { const len = Math.min(end - cx, 26 + hsh(i * 17 + k, seed) * 62); rrect(g, cx, y + i * step, len, 11, 5.5); g.fill(); cx += len + 11; }
  }
}
/** one page of the book, 460 x 640, drawn at the origin */
function bookPage(g: CanvasRenderingContext2D, k: number) {
  g.fillStyle = '#fff6e2'; g.fillRect(0, 0, 460, 640);
  if (k % 2 === 0) {
    g.fillStyle = '#ffb52e'; rrect(g, 44, 46, 210, 24, 12); g.fill();
    g.fillStyle = '#1e8c8a'; g.font = `800 132px Georgia, ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(k ? 'Б' : 'Қ', 40, 212);
    bars(g, 44, 108, 372, 4, 3 + k, 31, 116, 4);
    bars(g, 44, 244, 372, 12, 9 + k);
  } else {
    bars(g, 44, 52, 372, 6, 21 + k);
    g.save(); rrect(g, 44, 252, 372, 220, 18); g.clip(); landscape(g, 44, 252, 372, 220); g.restore();
    bars(g, 44, 500, 372, 4, 33 + k);
  }
  g.fillStyle = '#b5aa94'; rrect(g, 215, 608, 30, 9, 4); g.fill();
}
const tablet: ItemBuilder = () => {
  const b = new Bin();
  b.add(slab(0.25, 0.18, 0.0078, 0.014, 0.0022), '#c5cfe0', 'metal');
  b.add(at(slab(0.2462, 0.1762, 0.0004, 0.0125, 0.0001), 0, 0.0078, 0), '#161a2a', 'gloss');
  b.add(at(slab(0.004, 0.004, 0.0003, 0.002, 0.0001), -0.1185, 0.0082, 0), '#3d4a6c', 'gloss');
  for (const [x, w] of [[0.072, 0.022], [0.098, 0.014]]) b.add(at(slab(w, 0.0022, 0.0028, 0.001, 0.0006), x, 0.0025, -0.0906), '#dfe6f2', 'metal');
  b.add(at(slab(0.0022, 0.02, 0.0028, 0.001, 0.0006), 0.1256, 0.0025, -0.055), '#dfe6f2', 'metal');
  const scr = screen('tablet-screen', 1024, 704, (g, s) => {
    const on = s.on, u = s.page;
    if (on <= 0) return;
    g.fillStyle = '#1e8c8a'; g.fillRect(0, 0, 1024, 704);
    g.fillStyle = '#e9ddc2'; rrect(g, 40, 24, 944, 656, 16); g.fill();
    const put = (k: number, x: number) => { g.save(); g.translate(x, 32); bookPage(g, k); g.restore(); };
    put(0, 52); put(u > 0 ? 3 : 1, 512);
    if (u > 0 && u < 1) {
      // the leaf: its free edge travels from the right margin to the left one, its back shows the next left page
      const ang = u * PI, c = Math.cos(ang), lift = Math.sin(ang), x = 512 + 460 * c, top = 32 - lift * 22;
      g.save(); g.globalAlpha = 0.28 * lift; g.fillStyle = '#3a1a4a'; rrect(g, Math.min(512, x) - 26, 40, Math.abs(x - 512) + 52, 640, 30); g.fill(); g.restore();
      g.save();
      g.beginPath(); g.moveTo(512, 32); g.quadraticCurveTo((512 + x) / 2, top - lift * 14, x, top); g.lineTo(x, top + 640); g.quadraticCurveTo((512 + x) / 2, top + 640 - lift * 14, 512, 672); g.closePath(); g.clip();
      g.translate(c >= 0 ? 512 : x, top); g.scale(Math.max(0.02, Math.abs(c)), 1); bookPage(g, c >= 0 ? 1 : 2);
      const sh = g.createLinearGradient(0, 0, 460, 0);
      sh.addColorStop(0, `rgba(70,30,80,${0.3 * lift})`); sh.addColorStop(0.6, 'rgba(255,255,255,0)'); sh.addColorStop(0.85, `rgba(255,255,255,${0.6 * lift})`); sh.addColorStop(1, `rgba(70,30,80,${0.45 * lift})`);
      g.fillStyle = sh; g.fillRect(0, 0, 460, 640); g.restore();
    } else if (u >= 1) put(2, 52);
    const spine = g.createLinearGradient(470, 0, 554, 0);
    spine.addColorStop(0, 'rgba(90,50,90,0)'); spine.addColorStop(0.5, 'rgba(90,50,90,.32)'); spine.addColorStop(1, 'rgba(90,50,90,0)');
    g.fillStyle = spine; g.fillRect(470, 32, 84, 640);
    g.fillStyle = '#ff5d4d'; g.beginPath(); g.moveTo(880, 24); g.lineTo(912, 24); g.lineTo(912, 108); g.lineTo(896, 90); g.lineTo(880, 108); g.fill();
  });
  const pg = sheet(0.233, 0.162, 0, 0, () => 0.0085);
  const root = new THREE.Group(); b.into(root); root.add(solid(pg, scr.m, false));
  const set = (s: State) => {
    const on = clamp(s.on ?? 1), page = clamp(s.page ?? 0);
    scr.draw({ on, page }, `${on > 0 ? 1 : 0}:${page.toFixed(3)}`);
    scr.m.emissiveIntensity = 0.78 * on;
  };
  set({});
  return { root, set };
};

// ---------------------------------------------------------------- phone
// 75 x 150 x 9 mm: rounded blue body, black glass, island camera notch, side buttons, bottom port and speaker holes; big battery on the screen.
const phone: ItemBuilder = () => {
  const b = new Bin();
  b.add(slab(0.075, 0.15, 0.0086, 0.012, 0.0028), '#3f7fd8', 'metal');
  b.add(at(slab(0.0712, 0.1462, 0.0005, 0.0105, 0.0001), 0, 0.0085, 0), '#10131e', 'gloss');
  b.add(at(slab(0.0022, 0.022, 0.003, 0.001, 0.0006), 0.038, 0.0028, -0.03), '#9fc2f5', 'metal');
  for (const z of [-0.042, -0.022]) b.add(at(slab(0.0022, 0.015, 0.003, 0.001, 0.0006), -0.038, 0.0028, z), '#9fc2f5', 'metal');
  b.add(at(slab(0.01, 0.001, 0.0032, 0.0004, 0.0002), 0, 0.0027, 0.0747), '#05070d');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(at(slab(0.0016, 0.001, 0.0016, 0.0004, 0.0002), s * (0.011 + i * 0.003), 0.0035, 0.0747), '#05070d');
  const scr = screen('phone-screen', 360, 752, (g, s) => {
    const { on, pct, charge } = s;
    if (on <= 0) return;
    const charging = charge > 0, low = !charging && pct < 10;
    const col = charging ? '#3fe07a' : low ? '#ff4d4d' : '#ffffff';
    const bg = g.createLinearGradient(0, 0, 0, 752);
    bg.addColorStop(0, charging ? '#0d4a4a' : low ? '#3a1020' : '#2450b8'); bg.addColorStop(1, charging ? '#08222c' : low ? '#14081a' : '#152058');
    g.fillStyle = bg; rrect(g, 0, 0, 360, 752, 48); g.fill();
    g.fillStyle = '#05060c'; rrect(g, 122, 18, 116, 30, 15); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; rrect(g, 30, 28, 54, 12, 6); g.fill(); rrect(g, 290, 28, 40, 12, 6); g.fill();
    g.lineWidth = 16; g.strokeStyle = col; rrect(g, 90, 178, 180, 292, 30); g.stroke();
    g.fillStyle = col; rrect(g, 142, 142, 76, 34, 10); g.fill();
    const level = clamp(pct / 100), fh = Math.max(14, 258 * level);
    g.save(); rrect(g, 107, 195, 146, 258, 16); g.clip(); g.fillStyle = charging ? '#2fc766' : low ? '#ff4d4d' : '#3fe07a'; g.fillRect(107, 453 - fh, 146, fh); g.restore();
    if (charging) {
      g.fillStyle = '#ffffff'; g.strokeStyle = '#0d4a4a'; g.lineWidth = 9; g.lineJoin = 'round';
      g.beginPath(); for (const [i, [x, y]] of [[198, 222], [130, 338], [176, 338], [156, 430], [232, 304], [184, 304]].entries()) i ? g.lineTo(x, y) : g.moveTo(x, y); g.closePath(); g.stroke(); g.fill();
    }
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 108px ${FONT}`; g.fillText(`${Math.round(pct)}%`, 180, 576);
    g.fillStyle = 'rgba(255,255,255,.55)'; rrect(g, 116, 718, 128, 9, 4); g.fill();
  });
  // rounded like the glass, so no square corners stick out
  const s2 = new THREE.Shape(), hw = 0.0338, hd = 0.0706, r = 0.0095;
  s2.moveTo(-hw + r, -hd); s2.lineTo(hw - r, -hd); s2.quadraticCurveTo(hw, -hd, hw, -hd + r); s2.lineTo(hw, hd - r); s2.quadraticCurveTo(hw, hd, hw - r, hd);
  s2.lineTo(-hw + r, hd); s2.quadraticCurveTo(-hw, hd, -hw, hd - r); s2.lineTo(-hw, -hd + r); s2.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const pg = new THREE.ShapeGeometry(s2, 6);
  const sp = pg.attributes.position, su = pg.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) su.setXY(i, sp.getX(i) / (2 * hw) + 0.5, sp.getY(i) / (2 * hd) + 0.5);
  pg.rotateX(-PI / 2); pg.translate(0, 0.0092, 0);
  const scrMesh = solid(pg, scr.m, false);
  const root = new THREE.Group(); b.into(root); root.add(scrMesh);
  const set = (s: State) => {
    const on = clamp(s.on ?? 1), pct = Math.min(100, Math.max(0, s.pct ?? 100)), charge = clamp(s.charge ?? 0);
    scr.draw({ on, pct, charge }, `${on > 0 ? 1 : 0}:${Math.round(pct)}:${charge > 0 ? 1 : 0}`);
    scrMesh.visible = on > 0.001;
    scr.m.emissiveIntensity = 0.85 * on;
  };
  set({});
  return { root, set };
};

// ---------------------------------------------------------------- phoneStand
// 90 x 85 x 95 mm of honey wood: a thick foot with rounded corners, a front lip with a cable notch, a back rest leaning 20 degrees, brass pins.
// The phone sits with its bottom edge at (0, 0.012, 0.016) and leans back 20 degrees: prop rot [70 deg, 0, 0], centre (0, 0.0825, -0.0097) from the stand.
const woodTex = () => canvasTex('stand-wood', 256, 256, (g, rnd) => {
  g.fillStyle = '#d5904a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { const y = rnd() * 256, ph = rnd() * 6; g.strokeStyle = `rgba(${rnd() < 0.7 ? '120,55,20' : '255,220,160'},${0.2 + rnd() * 0.4})`; g.lineWidth = 0.8 + rnd() * 3; g.beginPath(); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x / 70 + ph) * 3); g.stroke(); }
});
const phoneStand: ItemBuilder = () => {
  const m = mat('stand-wood', { map: woodTex(), rough: 0.5 });
  const part = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 7 + 0.5, (p.getZ(i) + p.getY(i)) * 7 + 0.5);
    return solid(g, m);
  };
  const lean = 20 * PI / 180;
  const h = handle(part(slab(0.09, 0.085, 0.012, 0.012, 0.002)));
  for (const s of [-1, 1]) h.root.add(part(at(slab(0.03, 0.01, 0.014, 0.004, 0.0025), s * 0.027, 0.011, 0.0275)));
  // back rest: its front face is the plane the phone's back lies on
  const rest = slab(0.064, 0.01, 0.095, 0.004, 0.0025);
  rest.translate(0, 0, -0.005); rest.rotateX(-lean); rest.translate(0, 0.01, 0.0072 - 0.0046);
  h.root.add(part(rest));
  const b = new Bin();
  for (const x of [-0.03, 0.03]) b.add(rod([x, 0.012, -0.03], [x, 0.0132, -0.03], 0.003, 12), '#ffd27a', 'metal');
  b.into(h.root);
  return h;
};

// ---------------------------------------------------------------- charger and plug
/** a USB-C plug pointing toward -z: metal tongue tip at z0, moulded grip, strain relief rings. Returns where the cable starts */
function usbPlug(b: Bin, x: number, y: number, z0: number, ang: number): P3 {
  const dir = (d: number): P3 => [x + Math.sin(ang) * d, y, z0 + Math.cos(ang) * d];
  b.add(sweep([dir(0), dir(0.004), dir(0.0085)], () => [0.0043, 0.0016, 3.5], 2, 16), '#eef3f8', 'metal');
  b.add(sweep([dir(0.0008), dir(-0.0001)], () => [0.0032, 0.0008, 3.5], 1, 16), '#1b2036');
  b.add(sweep([dir(0.008), dir(0.018), dir(0.028)], t => [...table([[0, 0.0064, 0.0036], [0.1, 0.0072, 0.0044], [0.9, 0.0068, 0.0044], [1, 0.0052, 0.004]], t), 3.4], 16, 18), '#fff0d2', 'gloss');
  b.add(sweep([dir(0.0145), dir(0.0165)], () => [0.0074, 0.0046, 3.4], 1, 18), '#ffb52e', 'gloss');
  for (let i = 0; i < 3; i++) b.add(sweep([dir(0.029 + i * 0.0036), dir(0.031 + i * 0.0036)], () => [0.0042 - i * 0.0004, 0.0038 - i * 0.0003, 2], 1, 12), '#f3e3c4');
  b.add(sweep([dir(0.027), dir(0.04)], () => [0.0029, 0.0029, 2], 1, 10), '#fff0d2');
  return dir(0.039);
}
// 170 x 100 mm on the table: white-cream brick 52 x 52 x 30 with two brass-bright pins, a USB port, rounded seams and an amber light; the 6 mm cable
// wound three times into an oval with an amber tie, ending in the USB-C plug.
const charger: ItemBuilder = () => {
  const b = new Bin(), bx = -0.055;
  b.add(at(slab(0.052, 0.05, 0.029, 0.01, 0.005), bx, 0, -0.012), '#fff0d2', 'gloss');
  b.add(at(slab(0.0525, 0.0505, 0.001, 0.0102, 0.0003), bx, 0.014, -0.012), '#e2cda4', 'gloss');
  b.add(at(slab(0.03, 0.028, 0.0008, 0.006, 0.0003), bx, 0.029, -0.012), '#fff9ea', 'gloss');
  b.add(at(slab(0.008, 0.0035, 0.0006, 0.0017, 0.0002), bx, 0.0297, -0.012), '#ffb52e', 'gloss');
  for (const s of [-1, 1]) {
    b.add(rod([bx + s * 0.0095, 0.015, -0.036], [bx + s * 0.0095, 0.015, -0.04], 0.0048, 14), '#e2cda4', 'gloss');
    b.add(rod([bx + s * 0.0095, 0.015, -0.038], [bx + s * 0.0095, 0.015, -0.055], 0.0026, 12), '#f1f5fa', 'metal');
    b.add(ball(0.0026, bx + s * 0.0095, 0.015, -0.055), '#f1f5fa', 'metal');
  }
  b.add(at(slab(0.011, 0.01, 0.0075, 0.002, 0.001), bx, 0.0105, 0.016), '#fff9ea', 'gloss');
  const cx = 0.033, cz = 0.0, R = 0.003;
  const pts: P3[] = [[bx, 0.014, 0.02], [bx + 0.003, 0.008, 0.033], [bx + 0.022, R, 0.041]];
  for (let i = 0; i <= 39; i++) {
    const a = PI * 0.62 - i / 12 * PI * 2, k = 1 - i * 0.0036, w = i % 12;
    pts.push([cx + Math.cos(a) * 0.047 * k + (w % 2) * 0.0006, R + i * 0.00034, cz + Math.sin(a) * 0.038 * k]);
  }
  pts.push([0.077, 0.012, -0.004], [0.089, 0.006, -0.005], [0.096, 0.0046, 0.008]);
  const end = usbPlug(b, 0.08, 0.0046, 0.059, PI - 0.34);
  pts.push(end);
  b.add(cord(pts, R, 330, 7), '#fff0d2', 'gloss');
  b.add(at(slab(0.02, 0.013, 0.0205, 0.004, 0.002), cx - 0.0455, 0, cz), '#ffb52e');
  b.add(at(slab(0.016, 0.0136, 0.001, 0.0004, 0.0002), cx - 0.045, 0.0205, cz), '#e8901c');
  const h = handle(); b.into(h.root);
  h.root.children.forEach(c => c.position.set(-0.014, 0, 0.002));
  return h;
};
// The cable end alone: the plug's tip at (0, 0.0046, -0.04) pointing -z, the cable running back and rising to about 0.11.
const plug: ItemBuilder = () => {
  const b = new Bin();
  const end = usbPlug(b, 0, 0.0046, -0.04, 0);
  b.add(cord([end, [0, 0.0046, 0.012], [0.003, 0.012, 0.028], [0.008, 0.038, 0.038], [0.006, 0.075, 0.04], [0, 0.11, 0.042], [-0.004, 0.16, 0.044]], 0.003, 56, 8), '#fff0d2', 'gloss');
  b.add(ball(0.003, -0.004, 0.16, 0.044), '#fff0d2', 'gloss');
  const h = handle(); b.into(h.root); return h;
};

// ---------------------------------------------------------------- notebook
// 150 x 210 x 20 mm: teal hard cover with rounded corners, spine groove, cream page block whose ruled edges show on three sides, mustard elastic,
// a debossed cream label frame with a mountain mark, coral ribbon out of the bottom, pen loop on the right.
const coverTex = () => canvasTex('lbl-notebook', 512, 720, (g, rnd) => {
  g.fillStyle = '#17928e'; g.fillRect(0, 0, 512, 720);
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(20,10,60,.12)'; g.fillRect(rnd() * 512, rnd() * 720, 2 + rnd() * 3, 2 + rnd() * 3); }
  g.strokeStyle = 'rgba(10,40,60,.45)'; g.lineWidth = 7; g.beginPath(); g.moveTo(52, 0); g.lineTo(52, 720); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.beginPath(); g.moveTo(60, 0); g.lineTo(60, 720); g.stroke();
  g.setLineDash([14, 10]); g.strokeStyle = 'rgba(255,244,224,.5)'; g.lineWidth = 3; rrect(g, 78, 22, 414, 676, 26); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#fff4e0'; rrect(g, 130, 150, 268, 150, 22); g.fill();
  g.strokeStyle = '#ffb52e'; g.lineWidth = 7; rrect(g, 142, 162, 244, 126, 14); g.stroke();
  g.fillStyle = '#17928e'; g.beginPath(); g.moveTo(190, 258); g.lineTo(246, 188); g.lineTo(272, 222); g.lineTo(292, 202); g.lineTo(338, 258); g.fill();
});
const notebook: ItemBuilder = () => {
  const b = new Bin(), teal = '#127c7a';
  b.add(slab(0.15, 0.21, 0.0032, 0.009, 0.001), teal);
  b.add(at(slab(0.14, 0.2025, 0.0128, 0.004, 0.0006), 0.001, 0.0031, 0), '#fff1cf');
  for (let i = 1; i < 6; i++) {
    const y = 0.0031 + i * 0.0021;
    b.add(at(slab(0.0004, 0.194, 0.0005, 0.0001, 0.0001), 0.0711, y, 0), '#c7ad7c');
    for (const z of [-0.1014, 0.1014]) b.add(at(slab(0.132, 0.0004, 0.0005, 0.0001, 0.0001), 0, y, z), '#c7ad7c');
  }
  b.add(at(slab(0.15, 0.21, 0.0034, 0.009, 0.0012), 0, 0.0158, 0), teal);
  b.add(rod([-0.0728, 0.0096, -0.104], [-0.0728, 0.0096, 0.104], 0.0092, 14), teal);
  const top = sheet(0.147, 0.207, 0, 0, () => 0.0193);
  const cover = solid(top, mat('lbl-notebook', { map: coverTex(), rough: 0.62 }), false);
  // elastic band over the cover, wrapping round both short edges
  b.add(at(slab(0.0085, 0.212, 0.0016, 0.001, 0.0005), 0.047, 0.0196, 0), '#ffb52e');
  for (const z of [-0.1057, 0.1057]) b.add(at(slab(0.0085, 0.0014, 0.0205, 0.0005, 0.0004), 0.047, 0.0006, z), '#ffb52e');
  b.add(sweep([[-0.012, 0.0125, 0.1], [-0.013, 0.008, 0.11], [-0.019, 0.0012, 0.115], [-0.023, 0.0012, 0.123]], () => [0.0046, 0.0007, 4], 20, 10, false), '#ff5d4d');
  for (const s of [-1, 1]) b.add(sweep([[-0.023 + s * 0.0023, 0.0012, 0.1225], [-0.023 + s * 0.0028, 0.0012, 0.13]], t => [0.0023 * (1 - t) + 0.0003, 0.0007, 4], 2, 8), '#ff5d4d');
  // pen loop: a short elastic sleeve on the right edge
  const loop = (z: number, k: number) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * PI * 2; return [0.0775 + Math.cos(a) * 0.0062 * k, 0.0105 + Math.sin(a) * 0.0072 * k, z] as P3; });
  b.add(loft([loop(-0.031, 0.8), loop(-0.03, 1), loop(-0.01, 1), loop(-0.009, 0.8)]), '#ffb52e');
  const h = handle(cover); b.into(h.root);
  h.root.children.forEach(c => c.position.set(-0.007, 0, -0.01));
  return h;
};

// ---------------------------------------------------------------- pen
// 142 mm ballpoint, 12 mm thick: chrome cone and ball, amber ribbed grip, chrome ring, navy barrel, amber top, click button, sprung chrome clip.
const pen: ItemBuilder = () => {
  const b = new Bin(), R = 0.0062;
  const turn = (rows: number[][], col: string, f: 'gloss' | 'metal' = 'gloss') =>
    b.add(loft(rows.map(([z, r]) => Array.from({ length: 20 }, (_, i) => { const [u, v] = se(i, 20, r, r, 2); return [u, R + v, z] as P3; }))), col, f);
  turn([[0.071, 0.0005], [0.0685, 0.0011], [0.068, 0.0018], [0.056, 0.0052]], '#e8eef5', 'metal');
  b.add(ball(0.0008, 0, R, 0.0713), '#8d9bb0', 'metal');
  turn([[0.056, 0.0054], [0.054, 0.0061], [0.022, 0.0061], [0.02, 0.0058]], '#ffab1f');
  for (let i = 0; i < 7; i++) b.add(at(new THREE.TorusGeometry(0.0061, 0.00055, 5, 20), 0, R, 0.026 + i * 0.0044), '#d9850c', 'gloss');
  turn([[0.02, 0.0062], [0.0165, 0.0062]], '#e8eef5', 'metal');
  turn([[0.0165, 0.0058], [-0.047, 0.006]], '#1f3a8a');
  turn([[-0.047, 0.0062], [-0.05, 0.0062]], '#e8eef5', 'metal');
  turn([[-0.05, 0.006], [-0.06, 0.0058], [-0.0625, 0.0042]], '#ffab1f');
  turn([[-0.0625, 0.0032], [-0.0705, 0.0032], [-0.0715, 0.0022]], '#e8eef5', 'metal');
  b.add(sweep([[0.0005, R + 0.0055, -0.058], [0.001, R + 0.0095, -0.052], [0.001, R + 0.0086, -0.02], [0.001, R + 0.0074, -0.004]], t => [t > 0.9 ? 0.0021 : 0.0019, 0.0011, 3], 20, 10), '#f4f7fb', 'metal');
  b.add(ball(0.0018, 0.001, R + 0.0068, -0.004), '#f4f7fb', 'metal');
  const h = handle(); b.into(h.root); return h;
};

export const items: Record<string, ItemBuilder> = { laptop, tablet, phone, phoneStand, charger, plug, notebook, pen };
