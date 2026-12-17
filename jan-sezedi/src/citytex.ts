// Surfaces for the city sets: wet asphalt, kerb stone, pavement slabs, large-panel concrete, glazed balconies and ornament panels,
// window glass (dark, warm, TV-blue), shop fronts and signs, hospital tiles and linoleum, painted metal, rubber, chrome.
// Every surface is drawn once (ct, cached) and gets the same canvas as its bump map (tm): geometry UVs are in metres, so a
// material's repeat is 1 / (tile size in metres). Material NAMES matter: 'asphalt', 'puddle' and 'lino' are the polished floors
// the light kit mirrors (sceneMirrorFloors in world.tsx).
import * as THREE from 'three';
import { ct, plankTex } from './tex2';
import { tm } from './tex3';

type G = CanvasRenderingContext2D; type R = () => number;
const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const rgba = (c: string, a: number) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
const mixc = (a: string, b: string, u: number) => { const A = hex(a), B = hex(b); return '#' + [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * u).toString(16).padStart(2, '0')).join(''); };
const speck = (g: G, r: R, w: number, h: number, n: number, cols: string[], s0 = 1, s1 = 3, a0 = 0.2, a1 = 0.6) => {
  for (let i = 0; i < n; i++) { g.globalAlpha = a0 + r() * (a1 - a0); g.fillStyle = cols[i % cols.length]; const s = s0 + r() * (s1 - s0); g.fillRect(r() * w, r() * h, s, s * (0.6 + r() * 0.8)); }
  g.globalAlpha = 1;
};
const blot = (g: G, r: R, w: number, h: number, n: number, cols: string[], rad: [number, number], a = 0.25, wrap = true) => {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rr = rad[0] + r() * (rad[1] - rad[0]), c = cols[i % cols.length];
    for (const dx of wrap ? [-w, 0, w] : [0]) for (const dy of wrap ? [-h, 0, h] : [0]) {
      if (x + dx + rr < 0 || x + dx - rr > w || y + dy + rr < 0 || y + dy - rr > h) continue;
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
    }
  }
  g.globalAlpha = 1;
};
const FONT = (w: number, px: number) => `${w} ${px}px Inter, "Open Sans", Arial, sans-serif`;
const fit = (g: G, txt: string, x: number, y: number, maxW: number, size: number, weight = 900) => {
  let s = size; do { g.font = FONT(weight, s); s -= 2; } while (g.measureText(txt).width > maxW && s > 8); g.fillText(txt, x, y);
};
const T = (key: string, w: number, h: number, draw: (g: G, r: R) => void, o: { srgb?: boolean; repeat?: [number, number] } = {}) => ct(key, w, h, draw, o);

// ============================================================================================ the street surfaces
// wet asphalt, 6 m tile: aggregate, tar seams, patched repairs, oil sheen. Dark, a little blue: it is night and it just rained.
export const asphaltTex = () => T('c_asphalt', 2048, 2048, (g, r) => {
  const W = 2048;
  g.fillStyle = '#3E4254'; g.fillRect(0, 0, W, W);
  blot(g, r, W, W, 70, ['rgba(20,22,32,1)', 'rgba(80,86,108,1)', 'rgba(84,74,116,1)'], [90, 340], 0.3);
  // a few repaired patches: sharp edges, a different tone
  for (let i = 0; i < 4; i++) { const x = r() * W, y = r() * W, w = 260 + r() * 420, h = 160 + r() * 380; g.fillStyle = i % 2 ? 'rgba(12,13,18,0.55)' : 'rgba(44,46,58,0.4)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(6,6,9,0.8)'; g.lineWidth = 5; g.strokeRect(x, y, w, h); }
  speck(g, r, W, W, 70000, ['#474C5E', '#555B70', '#5E584C', '#2E323E', '#767E94', '#181A22'], 1, 4, 0.3, 0.9);
  speck(g, r, W, W, 3200, ['#565C6C', '#6C707A', '#403B34', '#7A7488'], 3, 8, 0.4, 0.9);
  // tar seams: dark winding cracks with a pale lip
  for (let i = 0; i < 22; i++) {
    let x = r() * W, y = r() * W, a = r() * Math.PI * 2; const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 40; k++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 26; y += Math.sin(a) * 26; pts.push([x, y]); }
    for (const [dx, dy] of [[-W, -W], [0, -W], [W, -W], [-W, 0], [0, 0], [W, 0], [-W, W], [0, W], [W, W]]) {
      g.save(); g.translate(dx, dy); g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(88,92,108,0.35)'; g.lineWidth = 7; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p[0] + 2, p[1] + 2) : g.moveTo(p[0] + 2, p[1] + 2))); g.stroke();
      g.strokeStyle = '#06070A'; g.lineWidth = 3 + r() * 2; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.restore();
    }
  }
  // oil sheen and tyre-polished bands
  blot(g, r, W, W, 24, ['rgba(70,56,120,1)', 'rgba(40,80,110,1)'], [40, 160], 0.16);
  for (let i = 0; i < 5; i++) { const x = r() * W, wd = 60 + r() * 90; const gr = g.createLinearGradient(x, 0, x + wd, 0); gr.addColorStop(0, 'rgba(60,64,80,0)'); gr.addColorStop(0.5, 'rgba(60,64,80,0.16)'); gr.addColorStop(1, 'rgba(60,64,80,0)'); g.fillStyle = gr; g.fillRect(x, 0, wd, W); }
});
// worn white road paint: opaque where intact, chipped through to the asphalt (alpha holes)
export const paintTex = () => T('c_paint', 512, 512, (g, r) => {
  g.fillStyle = '#D9D9D4'; g.fillRect(0, 0, 512, 512);
  speck(g, r, 512, 512, 900, ['#B4B4B0', '#F0F0EA', '#9C9C98'], 1, 5, 0.3, 0.7);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 380; i++) { g.fillStyle = `rgba(0,0,0,${0.5 + r() * 0.5})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 3); }
  for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 6 + r() * 26, 2 + r() * 9, r() * 3, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
});
// puddle blobs, 2x2 atlas: near-black glossy water with a faint lighter rim; alpha-feathered edges
export const puddleTex = () => T('c_puddle', 512, 512, (g, r) => {
  g.clearRect(0, 0, 512, 512);
  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * 256, oy = Math.floor(q / 2) * 256, cx = ox + 128, cy = oy + 128;
    const pts: [number, number][] = []; const ph = [r() * 6, r() * 6, r() * 6];
    for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2, rad = 96 * (1 + 0.18 * Math.sin(a * 2 + ph[0]) + 0.12 * Math.sin(a * 3 + ph[1]) + 0.07 * Math.sin(a * 5 + ph[2])); pts.push([cx + Math.cos(a) * rad * (1 + q * 0.06), cy + Math.sin(a) * rad * 0.8]); }
    const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
    g.save(); g.filter = 'blur(5px)'; g.fillStyle = 'rgba(40,42,60,0.9)'; path(); g.fill(); g.restore();
    g.save(); g.filter = 'blur(2px)'; g.fillStyle = '#05070D'; g.translate(cx, cy); g.scale(0.94, 0.94); g.translate(-cx, -cy); path(); g.fill(); g.restore();
  }
});
export const kerbTex = () => T('c_kerb', 1024, 256, (g, r) => {   // 2.0 m x 0.5 m: two 1 m stones
  g.fillStyle = '#4A4C58'; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#51535F' : '#464854'; g.fillRect(i * 512 + 4, 0, 504, 256); }
  blot(g, r, 1024, 256, 26, ['rgba(20,20,28,1)', 'rgba(110,110,126,1)'], [30, 120], 0.3, false);
  speck(g, r, 1024, 256, 9000, ['#2A2B34', '#6E707E', '#8A8C98', '#34353F'], 1, 3, 0.2, 0.6);
  for (const x of [0, 512]) { g.fillStyle = '#0D0D12'; g.fillRect(x - 3, 0, 7, 256); g.fillStyle = 'rgba(160,160,176,0.35)'; g.fillRect(x + 4, 0, 2, 256); }
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(180,180,200,0.12)'); gr.addColorStop(0.35, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,8,14,0.45)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);   // dirt at the foot
});
// pavement: 0.5 m concrete slabs (4 x 4 per 2 m tile), wet, darker in the joints, with stains, cracks, gum and a few leaves
export const paveTex = () => T('c_pave', 1024, 1024, (g, r) => {
  g.fillStyle = '#0E0F14'; g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const base = mixc('#515466', '#686A7C', r()); g.fillStyle = base; g.fillRect(i * 256 + 5, j * 256 + 5, 246, 246);
    const gr = g.createLinearGradient(i * 256, j * 256, i * 256 + 256, j * 256 + 256); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)'); g.fillStyle = gr; g.fillRect(i * 256 + 5, j * 256 + 5, 246, 246);
    // a worn edge and a crack on some slabs
    if (r() < 0.45) { g.strokeStyle = 'rgba(10,10,14,0.85)'; g.lineWidth = 2; g.beginPath(); let x = i * 256 + 30 + r() * 190, y = j * 256 + 8; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 36; y += 30 + r() * 12; g.lineTo(x, y); } g.stroke(); }
  }
  blot(g, r, 1024, 1024, 34, ['rgba(14,15,22,1)', 'rgba(96,98,114,1)', 'rgba(60,52,80,1)'], [50, 170], 0.3);
  speck(g, r, 1024, 1024, 14000, ['#2A2B35', '#767888', '#8C8E9C', '#363843', '#6B5E4C'], 1, 3, 0.2, 0.55);
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(190,190,200,0.55)'; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 3 + r() * 3, 3 + r() * 3, 0, 0, 7); g.fill(); }   // chewing gum
  for (let i = 0; i < 16; i++) { g.save(); g.translate(r() * 1024, r() * 1024); g.rotate(r() * 6); g.fillStyle = r() < 0.6 ? 'rgba(150,120,40,0.55)' : 'rgba(90,60,30,0.55)'; g.beginPath(); g.ellipse(0, 0, 14 + r() * 8, 6 + r() * 4, 0, 0, 7); g.fill(); g.restore(); }   // leaf stains
  for (let j = 0; j <= 4; j++) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, j * 256 - 3, 1024, 6); g.fillRect(j * 256 - 3, 0, 6, 1024); }
});
// plain cast concrete (slabs, porch, balcony soffits, plinth): 1.5 m tile
export const concreteTex = () => T('c_concrete', 512, 512, (g, r) => {
  g.fillStyle = '#8D8A86'; g.fillRect(0, 0, 512, 512);
  blot(g, r, 512, 512, 26, ['rgba(50,48,46,1)', 'rgba(190,186,178,1)'], [30, 120], 0.3);
  speck(g, r, 512, 512, 7000, ['#4A4845', '#B4B0A8', '#6C6864', '#2E2C2A'], 1, 3, 0.2, 0.55);
  for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(30,28,26,0.65)'; g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2, 0, 0, 7); g.fill(); }   // air holes
});

// large-panel facade: ceramsite concrete, 2 modules x 2 floors per tile (6.4 m x 5.6 m). Recessed joints, pores, rain streaks,
// panel-to-panel tone changes, grime at the panel feet. `tone` colours the panels; windows and balconies are separate instances.
export const panelTex = (key: string, tone: string, tone2: string, w = 2048, h = 1792) => T('c_panel_' + key, w, h, (g, r) => {
  const mw = w / 2, mh = h / 2;
  g.fillStyle = tone; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    g.fillStyle = mixc(tone, tone2, r() * 0.9); g.fillRect(i * mw, j * mh, mw, mh);
    const gr = g.createLinearGradient(0, j * mh, 0, (j + 1) * mh); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,14,10,0.3)'); g.fillStyle = gr; g.fillRect(i * mw, j * mh, mw, mh);   // grime at the panel foot
  }
  blot(g, r, w, h, 60, ['rgba(40,30,24,1)', 'rgba(255,248,230,1)', 'rgba(70,64,56,1)'], [60, 260], 0.18);
  speck(g, r, w, h, 52000, ['#5A5246', '#E2D8C0', '#7A7062', '#3C362E'], 1, 4, 0.12, 0.45);
  for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(34,26,20,0.6)'; g.beginPath(); g.ellipse(r() * w, r() * h, 1 + r() * 2.6, 1 + r() * 2, 0, 0, 7); g.fill(); }   // ceramsite pores
  // rain streaks running down from the panel head and the joints
  g.lineCap = 'round';
  for (let i = 0; i < 200; i++) { const x = r() * w, y = r() * h, L = 60 + r() * 360; const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(30,22,16,0.0)'); gr.addColorStop(0.2, `rgba(30,22,16,${0.08 + r() * 0.14})`); gr.addColorStop(1, 'rgba(30,22,16,0)'); g.strokeStyle = gr; g.lineWidth = 2 + r() * 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + L); g.stroke(); }
  // recessed joints: dark core, lighter sealant lip on the lit side
  for (let i = 0; i <= 2; i++) { const x = i * mw; g.fillStyle = 'rgba(8,6,6,0.85)'; g.fillRect(x - 5, 0, 10, h); g.fillRect(x - 5 + w, 0, 10, h); g.fillStyle = 'rgba(210,200,180,0.28)'; g.fillRect(x + 6, 0, 3, h); }
  for (let j = 0; j <= 2; j++) { const y = j * mh; g.fillStyle = 'rgba(8,6,6,0.85)'; g.fillRect(0, y - 6, w, 12); g.fillRect(0, y - 6 + h, w, 12); g.fillStyle = 'rgba(210,200,180,0.28)'; g.fillRect(0, y + 7, w, 3); }
  // lifting bolts / weld plates at the panel corners
  g.fillStyle = 'rgba(60,40,28,0.7)'; for (const [x, y] of [[mw * 0.15, mh * 0.08], [mw * 0.85, mh * 0.08], [mw * 1.15, mh * 0.08], [mw * 1.85, mh * 0.08]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + mh, 7, 0, 7); g.fill(); }
});
// stairwell / end-wall variants reuse panelTex with other tones. A far-block facade tile (cheap LOD): 2 modules x 1 floor with the
// windows baked in (dark glass, white frames, a glazed balcony every other bay). 6.4 m x 2.8 m.
export const farFacadeTex = (key: string, tone: string) => T('c_far_' + key, 1024, 448, (g, r) => {
  g.fillStyle = tone; g.fillRect(0, 0, 1024, 448);
  blot(g, r, 1024, 448, 22, ['rgba(40,30,24,1)', 'rgba(230,220,200,1)'], [30, 120], 0.2);
  speck(g, r, 1024, 448, 9000, ['#5A5246', '#E2D8C0', '#3C362E'], 1, 3, 0.1, 0.4);
  g.fillStyle = 'rgba(8,6,6,0.8)'; g.fillRect(0, 0, 1024, 6); g.fillRect(0, 0, 6, 448); g.fillRect(509, 0, 6, 448);
  // window bay (module 0): 1.5 x 1.5 m window, 0.9 m up
  const win = (x: number, y: number, w: number, h: number) => { g.fillStyle = '#E8E4DA'; g.fillRect(x - 6, y - 6, w + 12, h + 12); const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#202A44'); gr.addColorStop(1, '#0A0E1C'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = '#E8E4DA'; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillStyle = 'rgba(150,170,230,0.18)'; g.beginPath(); g.moveTo(x + 10, y + h); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.7, y); g.lineTo(x + 30, y + h); g.fill(); };
  win(72, 120, 240, 240);
  // loggia bay (module 1): glazed balcony 2.9 x 1.4 m over a ribbed parapet
  g.fillStyle = '#9C8A74'; g.fillRect(560, 280, 440, 168); for (let x = 566; x < 996; x += 16) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 280, 5, 168); }
  g.fillStyle = r() < 0.5 ? '#8A5A3C' : '#C8C0B0'; g.fillRect(556, 70, 450, 14);
  const gr2 = g.createLinearGradient(0, 84, 0, 280); gr2.addColorStop(0, '#1E2848'); gr2.addColorStop(1, '#0A0E1C'); g.fillStyle = gr2; g.fillRect(564, 84, 434, 196);
  g.fillStyle = '#D8D2C4'; for (const x of [564, 564 + 145, 564 + 290, 994]) g.fillRect(x - 3, 84, 6, 196);
  g.fillStyle = '#B8B0A0'; g.fillRect(552, 276, 458, 12);
}, { repeat: [1, 1] });
// walls of the ground floor of block B between the shops: dark red-brown glazed tile
export const shopWallTex = () => T('c_shopwall', 512, 512, (g, r) => {
  g.fillStyle = '#2A1612'; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = mixc('#6A2E24', '#8A3E2C', r()); g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); const gr = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64); gr.addColorStop(0, 'rgba(255,200,170,0.22)'); gr.addColorStop(0.4, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = gr; g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); }
  blot(g, r, 512, 512, 16, ['rgba(10,8,8,1)', 'rgba(190,150,130,1)'], [30, 100], 0.22); speck(g, r, 512, 512, 3000, ['#1A100E', '#B89080'], 1, 2, 0.15, 0.4);
});

// ============================================================================================ balconies
// a ribbed precast parapet (3.0 x 1.0 m). Light neutral: the instance colour paints it (terracotta, ochre, blue-grey, white).
export const ribTex = () => T('c_rib', 1024, 352, (g, r) => {
  g.fillStyle = '#C9C2B4'; g.fillRect(0, 0, 1024, 352);
  for (let x = 28; x < 996; x += 22) { const gr = g.createLinearGradient(x, 0, x + 22, 0); gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.4)'); g.fillStyle = gr; g.fillRect(x, 26, 22, 300); }
  g.strokeStyle = 'rgba(10,8,6,0.75)'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 342); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 3; g.strokeRect(16, 16, 992, 320);
  speck(g, r, 1024, 352, 5000, ['#5A5246', '#EFE8D8', '#7A7062'], 1, 3, 0.1, 0.4);
  blot(g, r, 1024, 352, 10, ['rgba(40,30,24,1)'], [30, 100], 0.2, false);
  const gr = g.createLinearGradient(0, 200, 0, 352); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,14,10,0.38)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 352);
});
// the Kazakh ram's-horn (қошқар мүйіз) ornament in raised relief on a parapet: three motifs in a border. Lighter = higher (bump).
export const ornamentTex = () => T('c_orn', 1024, 352, (g, r) => {
  g.fillStyle = '#B2AA9A'; g.fillRect(0, 0, 1024, 352);
  speck(g, r, 1024, 352, 6000, ['#5A5246', '#E8E0CE', '#7A7062'], 1, 3, 0.1, 0.4);
  g.strokeStyle = 'rgba(10,8,6,0.75)'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 342);
  // zigzag border bands
  for (const y0 of [26, 306]) for (let x = 24; x < 1000; x += 28) { g.fillStyle = '#E4DCC8'; g.beginPath(); g.moveTo(x, y0 + 10); g.lineTo(x + 14, y0 - 8); g.lineTo(x + 28, y0 + 10); g.lineTo(x + 14, y0 + 2); g.closePath(); g.fill(); g.strokeStyle = 'rgba(30,24,18,0.55)'; g.lineWidth = 2; g.stroke(); }
  // one motif: two horns curling outward from the axis, with a lozenge between them
  const horn = (cx: number, cy: number, R: number, dir: number) => {
    const N = 90; let prev: [number, number] | null = null;
    for (let k = 0; k <= N; k++) {
      const t = k / N, a = Math.PI * 0.5 + dir * t * Math.PI * 2.7, rad = R * (1 - 0.82 * t);
      const p: [number, number] = [cx + dir * (R * 0.95) + Math.cos(a) * rad * -dir, cy + Math.sin(a) * rad * 0.98];
      if (prev) for (const [col, w, off] of [['rgba(20,16,12,0.6)', 24 * (1 - 0.7 * t) + 4, 3], ['#E8E0CC', 22 * (1 - 0.7 * t) + 2, 0], ['rgba(255,255,255,0.35)', 8 * (1 - 0.7 * t), -2]] as [string, number, number][]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(prev[0] + off, prev[1] + off); g.lineTo(p[0] + off, p[1] + off); g.stroke(); }
      prev = p;
    }
  };
  for (const cx of [190, 512, 834]) {
    horn(cx, 176, 64, 1); horn(cx, 176, 64, -1);
    for (const [col, off] of [['rgba(20,16,12,0.6)', 3], ['#E8E0CC', 0]] as [string, number][]) { g.fillStyle = col; g.beginPath(); g.moveTo(cx + off, 118 + off); g.lineTo(cx + 18 + off, 176 + off); g.lineTo(cx + off, 234 + off); g.lineTo(cx - 18 + off, 176 + off); g.closePath(); g.fill(); }
    g.fillStyle = '#7A7062'; g.beginPath(); g.arc(cx, 176, 6, 0, 7); g.fill();
  }
  for (const x of [350, 672]) for (const y of [120, 176, 232]) { g.fillStyle = '#E8E0CC'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
});
export const frameTex = () => T('c_frame', 128, 128, (g, r) => {
  g.fillStyle = '#D6D2CA'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(90,80,60,${0.05 + r() * 0.1})`; g.fillRect(0, r() * 128, 128, 1 + r() * 2); }
  speck(g, r, 128, 128, 200, ['#8A8478', '#F4F0E8'], 1, 2, 0.1, 0.3);
});

// ============================================================================================ window glass
// dark reflecting glass: a sky gradient, diagonal streaks from the street lamps, curtain edges on some
export const glassTex = (variant: number) => T('c_glass' + variant, 256, 256, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#222C4C'); gr.addColorStop(0.6, '#10172C'); gr.addColorStop(1, '#080C18'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3; i++) { const x = 20 + r() * 200; g.fillStyle = `rgba(150,170,230,${0.1 + r() * 0.12})`; g.beginPath(); g.moveTo(x, 256); g.lineTo(x + 70 + r() * 40, 0); g.lineTo(x + 100 + r() * 50, 0); g.lineTo(x + 40, 256); g.fill(); }
  g.fillStyle = 'rgba(255,170,90,0.12)'; g.beginPath(); g.moveTo(190, 256); g.lineTo(256, 90); g.lineTo(256, 256); g.fill();   // a warm lamp reflection
  if (variant % 2) { for (const x of [0, 226]) { const c = g.createLinearGradient(x, 0, x + 30, 0); c.addColorStop(0, 'rgba(70,50,60,0.7)'); c.addColorStop(1, 'rgba(70,50,60,0)'); g.fillStyle = c; g.fillRect(x, 0, 30, 256); } }
  speck(g, r, 256, 256, 400, ['#3A4468', '#0A0E1A'], 1, 2, 0.1, 0.3);
});
// lit windows (drawn additive): 0 warm curtains, 1 warm bare room (wardrobe, lamp), 2 TV blue, 3 cold kitchen
export const litTex = (variant: number) => T('c_lit' + variant, 256, 256, (g, r) => {
  const warm = ['#FFC26E', '#FFD48A', '#7FA8FF', '#EAF6FF'][variant];
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  const gr = g.createRadialGradient(128, 30, 6, 128, 90, 220); gr.addColorStop(0, mixc(warm, '#FFFFFF', 0.4)); gr.addColorStop(0.35, warm); gr.addColorStop(1, mixc(warm, '#000000', 0.62)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  if (variant === 0) {   // curtains: vertical folds in a warm red-brown, a pelmet, a pale tulle in the middle
    for (const [x0, x1] of [[0, 74], [182, 256]] as [number, number][]) for (let x = x0; x < x1; x += 7) { g.fillStyle = `rgba(150,60,40,${0.4 + r() * 0.35})`; g.fillRect(x, 0, 5, 256); g.fillStyle = 'rgba(255,200,150,0.25)'; g.fillRect(x + 4, 0, 2, 256); }
    g.fillStyle = 'rgba(120,50,30,0.85)'; g.fillRect(0, 0, 256, 20);
    g.fillStyle = 'rgba(255,235,200,0.35)'; for (let x = 80; x < 176; x += 9) g.fillRect(x, 24, 3, 232);
  } else if (variant === 1) {   // a bare room: wardrobe edge, picture, lampshade, a warm wall
    g.fillStyle = 'rgba(90,50,24,0.85)'; g.fillRect(0, 40, 66, 216); g.fillStyle = 'rgba(40,20,10,0.6)'; g.fillRect(34, 60, 4, 190);
    g.fillStyle = 'rgba(120,70,40,0.8)'; g.fillRect(150, 60, 60, 44); g.fillStyle = 'rgba(230,200,130,0.9)'; g.fillRect(156, 66, 48, 32);
    g.fillStyle = 'rgba(255,250,220,1)'; g.beginPath(); g.moveTo(104, 0); g.lineTo(152, 0); g.lineTo(138, 34); g.lineTo(118, 34); g.closePath(); g.fill();
    g.fillStyle = 'rgba(70,40,24,0.8)'; g.fillRect(100, 200, 120, 56);
  } else if (variant === 2) {   // a TV glow in a dark room, a sofa back
    g.fillStyle = 'rgba(4,8,26,0.9)'; g.fillRect(0, 0, 256, 256);
    const t = g.createLinearGradient(60, 70, 200, 190); t.addColorStop(0, '#CFE4FF'); t.addColorStop(0.5, '#7FA8FF'); t.addColorStop(1, '#3A5ED0'); g.fillStyle = t; g.fillRect(70, 80, 120, 80);
    g.fillStyle = 'rgba(10,16,40,0.55)'; for (let y = 84; y < 160; y += 6) g.fillRect(70, y, 120, 2);
    g.fillStyle = '#04060E'; g.fillRect(0, 196, 256, 60); g.beginPath(); g.ellipse(70, 196, 60, 22, 0, 0, 7); g.fill();
  } else {   // a kitchen: cold tube light, wall cupboards, a hob
    g.fillStyle = 'rgba(190,200,210,0.95)'; g.fillRect(0, 0, 256, 80); g.fillStyle = 'rgba(80,90,100,0.9)'; for (const x of [0, 64, 128, 192]) g.fillRect(x + 2, 4, 60, 72);
    g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(30, 100, 200, 8); g.fillStyle = 'rgba(60,70,90,0.85)'; g.fillRect(0, 170, 256, 86);
  }
  speck(g, r, 256, 256, 300, ['#00000044'], 1, 2, 0.1, 0.3);
});
// the lit interior of a glazed balcony (2.9 x 1.35 m): curtains, shelves and clutter, a bulb
export const balcLitTex = (variant: number) => T('c_blit' + variant, 512, 256, (g, r) => {
  const warm = ['#FFC26E', '#FFD890', '#EAF6FF'][variant];
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.3, warm); gr.addColorStop(1, mixc(warm, '#000000', 0.7)); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  if (variant === 0) { for (let x = 0; x < 512; x += 6) { g.fillStyle = `rgba(140,56,36,${0.35 + r() * 0.4})`; g.fillRect(x, 0, 4, 256); } g.fillStyle = 'rgba(255,230,190,0.5)'; g.fillRect(190, 0, 130, 256); }
  else if (variant === 1) { g.fillStyle = 'rgba(70,40,24,0.9)'; g.fillRect(0, 120, 512, 10); for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${60 + r() * 120},${40 + r() * 60},${30 + r() * 40},0.85)`; g.fillRect(10 + i * 27 + r() * 6, 128 - 30 - r() * 40, 16 + r() * 10, 30 + r() * 40); } g.fillStyle = 'rgba(30,20,12,0.8)'; g.beginPath(); g.arc(440, 190, 34, 0, 7); g.arc(360, 190, 34, 0, 7); g.stroke(); }
  else { g.fillStyle = 'rgba(210,220,230,0.8)'; g.fillRect(0, 0, 512, 40); g.fillStyle = 'rgba(80,90,100,0.9)'; g.fillRect(0, 150, 512, 106); }
});

// ============================================================================================ doors, shops, signs
// the entrance door of block A: dark-green steel leaf, a code lock with a lit keypad, a closer, a notice, a peephole-height strip window
export const entranceDoorTex = () => T('c_door', 512, 1024, (g, r) => {
  g.fillStyle = '#1C3A34'; g.fillRect(0, 0, 512, 1024);
  speck(g, r, 512, 1024, 5000, ['#0C1A16', '#4A6E66', '#2A4A42'], 1, 3, 0.1, 0.4); blot(g, r, 512, 1024, 14, ['rgba(10,20,16,1)', 'rgba(110,150,140,1)'], [30, 120], 0.25, false);
  g.strokeStyle = 'rgba(6,10,9,0.85)'; g.lineWidth = 8; g.strokeRect(24, 24, 464, 976); g.strokeRect(60, 70, 392, 380); g.strokeRect(60, 490, 392, 450);
  g.strokeStyle = 'rgba(150,190,180,0.25)'; g.lineWidth = 2; g.strokeRect(30, 30, 452, 964);
  // the intercom / code lock panel (right of centre, chest height): brushed steel plate, a green display, 12 keys that glow
  g.fillStyle = '#6A7478'; g.fillRect(332, 470, 120, 190); g.strokeStyle = '#10181A'; g.lineWidth = 4; g.strokeRect(332, 470, 120, 190);
  g.fillStyle = '#0A2A1A'; g.fillRect(344, 482, 96, 26); g.fillStyle = '#58FF9A'; g.font = FONT(900, 20); g.textAlign = 'center'; g.fillText('* 1 0 3 *', 392, 502);
  for (let i = 0; i < 12; i++) { const x = 346 + (i % 3) * 32, y = 520 + Math.floor(i / 3) * 34; g.fillStyle = '#E8F2D8'; g.fillRect(x, y, 26, 26); g.fillStyle = '#10181A'; g.font = FONT(900, 16); g.fillText(i < 9 ? String(i + 1) : ['*', '0', '#'][i - 9], x + 13, y + 19); }
  // a handwritten notice taped at eye height: "keep the door closed"
  g.save(); g.translate(150, 190); g.rotate(-0.03); g.fillStyle = '#F2EEDC'; g.fillRect(-70, -50, 140, 100); g.fillStyle = '#1A1A1A'; g.textAlign = 'center'; g.font = FONT(700, 18); g.fillText('Есікті', 0, -14); g.fillText('жабыңыз!', 0, 10); g.fillRect(-52, 22, 104, 2); g.font = FONT(700, 11); g.fillText('(тұрғындарға)', 0, 40); g.restore();
  g.fillStyle = '#B8BCB8'; g.fillRect(26, 560, 16, 130); g.fillRect(22, 560, 24, 8); g.fillRect(22, 682, 24, 8);   // pull handle
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(24, 1004, 464, 20);
});
// shop interiors seen through the glass (drawn lit, additive-ish): shelves with product blobs, a counter, a ceiling tube
export const shopInteriorTex = (kind: 'pharmacy' | 'grocery' | 'cafe') => T('c_shopin_' + kind, 512, 256, (g, r) => {
  const bg = { pharmacy: '#DDF0E8', grocery: '#FFE0A8', cafe: '#FFB070' }[kind], dk = { pharmacy: '#3C8A6A', grocery: '#8A5A2C', cafe: '#6A2E18' }[kind];
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.18, bg); gr.addColorStop(1, mixc(bg, dk, 0.6)); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  const cols = kind === 'pharmacy' ? ['#FFFFFF', '#3CC88A', '#7AD8B0', '#E8F0F8', '#2A9A6A'] : kind === 'grocery' ? ['#E23B3B', '#F2C230', '#3A8A3A', '#F4F0E0', '#8A4A22', '#2A6AC8'] : ['#F4E4C0', '#C85A2A', '#6A3A1A', '#F0C070'];
  // wall shelves, three rows of products
  for (let row = 0; row < 3; row++) { const y = 40 + row * 46; g.fillStyle = mixc(dk, '#000000', 0.2); g.fillRect(0, y + 38, 512, 6); for (let x = 6; x < 506; x += 14 + r() * 6) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const hh = 18 + r() * 20; g.fillRect(x, y + 38 - hh, 10 + r() * 8, hh); } }
  g.fillStyle = mixc(dk, '#000000', 0.35); g.fillRect(0, 190, 512, 66); g.fillStyle = mixc(bg, '#FFFFFF', 0.3); g.fillRect(0, 186, 512, 6);   // the counter
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(60, 6, 160, 8); g.fillRect(300, 6, 160, 8);   // tubes
  if (kind === 'cafe') { for (const x of [90, 240, 390]) { g.fillStyle = '#2A1408'; g.beginPath(); g.arc(x, 160, 22, 0, 7); g.fill(); g.fillRect(x - 3, 160, 6, 40); } }
  speck(g, r, 512, 256, 400, ['#00000033'], 1, 3, 0.1, 0.4);
});
// a lit sign box. kind: 'band' (letters on a coloured band), 'cross' (green cross), 'plate' (small hanging plate)
export const signBoxTex = (key: string, text: string, bg: string, ink: string, o: { w?: number; h?: number; sub?: string; border?: string; weight?: number; glowBorder?: boolean } = {}) => {
  const w = o.w ?? 1024, h = o.h ?? 256;
  return T('c_sign_' + key, w, h, (g, r) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = o.border ?? mixc(bg, '#000000', 0.45); g.lineWidth = h * 0.055; g.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.sub) { fit(g, text, w / 2, h * 0.43, w * 0.9, h * 0.52, o.weight ?? 900); g.globalAlpha = 0.95; fit(g, o.sub, w / 2, h * 0.8, w * 0.8, h * 0.2, 700); g.globalAlpha = 1; }
    else fit(g, text, w / 2, h * 0.52, w * 0.9, h * 0.62, o.weight ?? 900);
    speck(g, r, w, h, 200, ['#00000033'], 1, 3, 0.1, 0.3);
  });
};
// the green cross of the pharmacy: a rounded cross with a bright core and a dark rim; alpha-cut by its own shape
export const crossTex = () => T('c_cross', 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256);
  const arm = (c: string, grow: number) => { g.fillStyle = c; g.beginPath(); g.roundRect(88 - grow, 18 - grow, 80 + grow * 2, 220 + grow * 2, 10); g.fill(); g.beginPath(); g.roundRect(18 - grow, 88 - grow, 220 + grow * 2, 80 + grow * 2, 10); g.fill(); };
  arm('#0A4A24', 6); arm('#21E070', 0); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(100, 26, 56, 8); g.fillRect(26, 100, 8, 56);
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 120); gr.addColorStop(0, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
});
// a bus-stop advertising poster (back-lit): a big photo-like gradient, one Kazakh headline, small print
export const adTex = () => T('c_ad', 512, 768, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, '#3AA0F0'); gr.addColorStop(0.55, '#B8E0FF'); gr.addColorStop(1, '#FFE8B0'); g.fillStyle = gr; g.fillRect(0, 0, 512, 768);
  g.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(80 + i * 80, 200 + (i % 2) * 40, 70, 24, 0, 0, 7); g.fill(); }
  g.fillStyle = '#FFD23A'; g.beginPath(); g.arc(380, 110, 54, 0, 7); g.fill();   // a summer sun on a winter-ready street: the joke
  g.fillStyle = '#1A2A5A'; g.textAlign = 'center'; fit(g, 'КЕТІҢІЗ!', 256, 480, 460, 110, 900);
  g.fillStyle = '#E23B3B'; g.fillRect(40, 540, 432, 90); g.fillStyle = '#FFF'; fit(g, 'ЖАЗҒЫ ТУРЛАР -30%', 256, 586, 400, 52, 900);
  g.fillStyle = '#1A2A5A'; fit(g, 'Саяхат бюросы · 7 777 000', 256, 700, 420, 30, 700);
  speck(g, r, 512, 768, 600, ['#00000022'], 1, 3, 0.1, 0.3);
});
export const manholeTex = () => T('c_manhole', 256, 256, (g, r) => {
  g.fillStyle = '#26272E'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#101116'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.stroke();
  g.fillStyle = '#34353E'; for (let y = 24; y < 232; y += 22) for (let x = 24; x < 232; x += 22) if (Math.hypot(x - 128, y - 128) < 108) { g.fillRect(x, y, 14, 14); }
  g.fillStyle = '#1A1B20'; g.font = FONT(900, 34); g.textAlign = 'center'; g.fillText('КҚ', 128, 142);
  speck(g, r, 256, 256, 700, ['#101116', '#5A5C68'], 1, 2, 0.2, 0.5);
});

// ============================================================================================ metal, rubber, plants, scraps
export const metalTex = (key: string, base: string, rust = 0.25) => T('c_metal_' + key, 256, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; g.fillRect(0, r() * 256, 256, 1 + r() * 2); }
  blot(g, r, 256, 256, 14, ['rgba(20,16,14,1)', 'rgba(200,196,190,1)'], [10, 50], 0.25);
  for (let i = 0; i < 26 * rust * 4; i++) { g.fillStyle = `rgba(120,60,24,${0.25 + r() * 0.35})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 8, 1 + r() * 14, 0, 0, 7); g.fill(); }
  speck(g, r, 256, 256, 500, ['#1A1614', '#C8C4BC'], 1, 2, 0.15, 0.4);
});
export const rubberTex = () => T('c_rubber', 128, 128, (g, r) => { g.fillStyle = '#141416'; g.fillRect(0, 0, 128, 128); speck(g, r, 128, 128, 500, ['#2A2A2E', '#08080A'], 1, 2, 0.2, 0.5); });
export const tyreTex = () => T('c_tyre', 256, 128, (g, r) => {   // a tread band: u round the tyre, v across it
  g.fillStyle = '#17171A'; g.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 16) { g.fillStyle = '#0A0A0C'; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 10, 40); g.lineTo(x + 10, 56); g.lineTo(x, 24); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x + 8, 120); g.lineTo(x + 18, 88); g.lineTo(x + 18, 72); g.lineTo(x + 8, 104); g.closePath(); g.fill(); }
  g.fillStyle = '#0A0A0C'; g.fillRect(0, 60, 256, 8); speck(g, r, 256, 128, 700, ['#2C2C32'], 1, 2, 0.2, 0.5);
});
export const leafTex = (variant: number) => T('c_leaf' + variant, 128, 128, (g, r) => {
  g.clearRect(0, 0, 128, 128);
  const cols = [['#E8B828', '#C88A1C'], ['#C8861E', '#8A4E14'], ['#8A5A22', '#5A3414'], ['#D8A030', '#A86A1C']][variant % 4];
  g.save(); g.translate(64, 108); g.rotate((r() - 0.5) * 0.2);
  const gr = g.createLinearGradient(0, 0, 0, -100); gr.addColorStop(0, cols[1]); gr.addColorStop(1, cols[0]); g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-52, -20, -40, -80, 0, -104); g.bezierCurveTo(40, -80, 52, -20, 0, 0); g.fill();
  g.strokeStyle = 'rgba(70,40,10,0.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -90); g.stroke();
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, -i * 15); g.lineTo(-24 + i * 2, -i * 15 - 14); g.moveTo(0, -i * 15); g.lineTo(24 - i * 2, -i * 15 - 14); g.stroke(); }
  g.restore();
});
export const paperTex = () => T('c_paper', 64, 64, (g, r) => {
  g.clearRect(0, 0, 64, 64); g.fillStyle = '#E4E0D4'; g.beginPath(); g.moveTo(8, 12); g.lineTo(54, 6); g.lineTo(58, 50); g.lineTo(14, 58); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,60,70,0.45)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(10 + i * 2, 16 + i * 10); g.lineTo(52, 12 + i * 10); g.stroke(); }
  g.fillStyle = 'rgba(80,60,40,0.3)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(8 + r() * 40, 10 + r() * 40); g.lineTo(24 + r() * 30, 14 + r() * 40); g.lineTo(18 + r() * 30, 30 + r() * 20); g.fill(); }
});
export const hazeTex = () => T('c_haze', 256, 256, (g) => {   // a soft cloud puff for ground fog
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
// a very soft round halo (no visible edge) for the big glow round a lamp
export const haloTex = () => T('c_halo', 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let k = 0; k <= 10; k++) { const u = k / 10; gr.addColorStop(u, `rgba(255,255,255,${(Math.pow(1 - u, 2.6) * 0.95).toFixed(3)})`); }
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
// a cone of lamp light in damp air: alpha along its height only (bright at the lamp, gone at the ground)
export const coneTex = () => T('c_cone', 16, 256, (g) => {
  const gy = g.createLinearGradient(0, 0, 0, 256); gy.addColorStop(0, 'rgba(255,255,255,1)'); gy.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gy.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gy; g.fillRect(0, 0, 16, 256);
});

// ============================================================================================ the hospital corridor
export const hospTileTex = () => T('c_htile', 1024, 1024, (g, r) => {   // 1.2 m tile: 8 x 8 white 15 cm ceramic tiles, grey grout
  g.fillStyle = '#8E948E'; g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = mixc('#E4EAE6', '#F6F8F4', r()); g.fillRect(i * 128 + 4, j * 128 + 4, 120, 120); const gr = g.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128); gr.addColorStop(0, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(60,70,70,0.22)'); g.fillStyle = gr; g.fillRect(i * 128 + 4, j * 128 + 4, 120, 120); }
  blot(g, r, 1024, 1024, 30, ['rgba(60,70,60,1)', 'rgba(255,255,240,1)'], [40, 160], 0.14); speck(g, r, 1024, 1024, 2500, ['#8A9088', '#FFFFFF'], 1, 3, 0.1, 0.3);
});
export const hospPaintTex = () => T('c_hpaint', 512, 512, (g, r) => {   // the lower wall: oil paint, grey-green, scuffed by trolleys
  g.fillStyle = '#6F8A7C'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.04})`; g.fillRect(r() * 512, 0, 2 + r() * 6, 512); }
  blot(g, r, 512, 512, 30, ['rgba(30,50,40,1)', 'rgba(170,200,185,1)'], [20, 90], 0.22);
  for (let i = 0; i < 24; i++) { g.strokeStyle = `rgba(30,40,36,${0.1 + r() * 0.2})`; g.lineWidth = 2 + r() * 3; const y = 300 + r() * 200, x = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + r() * 60, y + (r() - 0.5) * 12); g.stroke(); }
  speck(g, r, 512, 512, 3000, ['#3A5044', '#C8DCD0'], 1, 2, 0.1, 0.3);
});
export const linoTex = () => T('c_lino', 1024, 1024, (g, r) => {   // 2 m tile of welded linoleum, grey-green marble, darker speckle, seam lines
  g.fillStyle = '#6B7A72'; g.fillRect(0, 0, 1024, 1024);
  blot(g, r, 1024, 1024, 90, ['rgba(40,56,48,1)', 'rgba(160,178,166,1)', 'rgba(96,84,70,1)'], [30, 120], 0.28);
  for (let i = 0; i < 220; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '30,44,38' : '190,204,194'},${0.1 + r() * 0.16})`; g.lineWidth = 1 + r() * 3; g.beginPath(); let x = r() * 1024, y = r() * 1024; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 120; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  speck(g, r, 1024, 1024, 18000, ['#2A3A32', '#C0D0C4', '#4A5A50'], 1, 3, 0.15, 0.5);
  g.fillStyle = 'rgba(16,24,20,0.7)'; g.fillRect(0, 0, 1024, 3); g.fillRect(0, 0, 3, 1024);   // welded seams
  for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(20,24,22,0.3)'; g.lineWidth = 6 + r() * 10; g.beginPath(); const x = r() * 1024, y = r() * 1024; g.moveTo(x, y); g.lineTo(x + 100 + r() * 240, y + (r() - 0.5) * 30); g.stroke(); }   // trolley scuffs
});
export const ceilTileTex = () => T('c_ceil', 512, 512, (g, r) => {   // 1.2 m tile: 2 x 2 perforated ceiling panels
  g.fillStyle = '#4A4E4C'; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { g.fillStyle = mixc('#C8CCC6', '#DCE0DA', r()); g.fillRect(i * 256 + 5, j * 256 + 5, 246, 246); g.fillStyle = 'rgba(70,74,72,0.55)'; for (let y = 16; y < 246; y += 9) for (let x = 16 + ((y / 9) % 2) * 4; x < 246; x += 9) { g.beginPath(); g.arc(i * 256 + x, j * 256 + y, 1.4, 0, 7); g.fill(); } }
  blot(g, r, 512, 512, 12, ['rgba(70,50,30,1)'], [20, 70], 0.18);
});
export const hospDoorTex = (key: string, tone: string, glass: boolean) => T('c_hdoor_' + key, 512, 1024, (g, r) => {
  g.fillStyle = tone; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.05})`; g.fillRect(0, r() * 1024, 512, 1 + r() * 2); }
  g.strokeStyle = 'rgba(30,40,36,0.7)'; g.lineWidth = 8; g.strokeRect(22, 22, 468, 980); g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 2; g.strokeRect(30, 30, 452, 964);
  if (glass) { const gr = g.createLinearGradient(0, 110, 0, 470); gr.addColorStop(0, '#CFE6E0'); gr.addColorStop(1, '#9CBAB2'); g.fillStyle = gr; g.fillRect(96, 110, 320, 360); g.strokeStyle = 'rgba(40,60,56,0.5)'; g.lineWidth = 2; for (let k = 0; k <= 320; k += 20) { g.beginPath(); g.moveTo(96 + k, 110); g.lineTo(96 + k, 470); g.moveTo(96, 110 + k * 1.1); g.lineTo(416, 110 + k * 1.1); g.stroke(); } g.strokeStyle = '#2A3632'; g.lineWidth = 12; g.strokeRect(96, 110, 320, 360); }
  g.fillStyle = '#B8BEBA'; g.fillRect(40, 500, 18, 140);   // push bar
  g.fillStyle = 'rgba(40,46,42,0.55)'; g.fillRect(22, 900, 468, 100);   // kick plate
  speck(g, r, 512, 1024, 3000, ['#1A2420', '#E4F0EA'], 1, 2, 0.1, 0.3); blot(g, r, 512, 1024, 14, ['rgba(20,30,26,1)', 'rgba(220,240,232,1)'], [30, 100], 0.2, false);
});
export const platesTex = (key: string, lines: string[], bg: string, ink: string, w = 768, h = 192) => T('c_plate_' + key, w, h, (g, r) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = mixc(ink, bg, 0.2); g.lineWidth = h * 0.04; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => { const hh = h / lines.length; fit(g, ln, w / 2, hh * (i + 0.52), w * 0.86, hh * (lines.length === 1 ? 0.56 : 0.62), 900); });
  speck(g, r, w, h, 120, ['#00000044'], 1, 2, 0.1, 0.3);
});
export const clockTex = () => T('c_clock', 256, 256, (g) => {   // 02:40, an old wall clock
  g.fillStyle = '#1C1E1E'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#EEF0E8'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill();
  g.strokeStyle = '#1A1A1A'; g.lineCap = 'round';
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, L = i % 5 ? 6 : 14; g.lineWidth = i % 5 ? 2 : 4; g.beginPath(); g.moveTo(128 + Math.sin(a) * (108 - L), 128 - Math.cos(a) * (108 - L)); g.lineTo(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108); g.stroke(); }
  g.fillStyle = '#1A1A1A'; g.font = FONT(900, 24); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let h = 1; h <= 12; h++) { const a = (h / 12) * Math.PI * 2; g.fillText(String(h), 128 + Math.sin(a) * 84, 128 - Math.cos(a) * 84); }
  const hand = (ang: number, L: number, w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(128 - Math.sin(ang) * 14, 128 + Math.cos(ang) * 14); g.lineTo(128 + Math.sin(ang) * L, 128 - Math.cos(ang) * L); g.stroke(); };
  hand(((2 + 40 / 60) / 12) * Math.PI * 2, 56, 8); hand((40 / 60) * Math.PI * 2, 88, 5);   // 02:40
  g.strokeStyle = '#C02020'; hand((13 / 60) * Math.PI * 2, 96, 2); g.fillStyle = '#1A1A1A'; g.beginPath(); g.arc(128, 128, 8, 0, 7); g.fill();
});
export const noticeTex = () => T('c_notice', 512, 384, (g, r) => {   // a cork noticeboard with a few sheets
  g.fillStyle = '#9C7048'; g.fillRect(0, 0, 512, 384); speck(g, r, 512, 384, 5000, ['#6A4628', '#C89868', '#7A5434'], 1, 3, 0.2, 0.6); g.strokeStyle = '#3A2A1C'; g.lineWidth = 16; g.strokeRect(0, 0, 512, 384);
  const sheet = (x: number, y: number, w: number, h: number, rot: number, head: string, body: string[], col = '#F4F2E8') => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-w / 2 + 4, -h / 2 + 4, w, h); g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#B02020'; g.beginPath(); g.arc(0, -h / 2 + 8, 5, 0, 7); g.fill(); g.fillStyle = '#1A1A1A'; g.textAlign = 'center'; fit(g, head, 0, -h / 2 + 30, w * 0.86, 22, 900); g.font = FONT(700, 12); body.forEach((b, i) => g.fillText(b, 0, -h / 2 + 52 + i * 16)); g.restore(); };
  sheet(26, 36, 150, 200, -0.03, 'КҮНТІЗБЕ', ['Ұйқы: 22:00', 'Тамақ: 8:00 / 13:00', 'Қонақтар: 16-18', '', 'Тыныштық сақтаңыз']);
  sheet(196, 30, 140, 150, 0.04, 'ЕСКЕРТУ', ['Қолды жуыңыз', 'Бетперде тағыңыз'], '#FFF6D0');
  sheet(352, 44, 140, 190, -0.02, 'КЕЗЕКШІ', ['Дәрігер: Ахметов', 'Мейірбике: Н.', 'Тел.: 103'], '#E4F0FF');
  sheet(60, 250, 200, 110, 0.02, 'ТЕКСЕРУ', ['ЭКГ · қан · рентген']);
});
export const sheetTex = () => T('c_sheet', 256, 256, (g, r) => {   // a white hospital sheet: soft folds
  g.fillStyle = '#EDEBE6'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) { const y = r() * 256; const gr = g.createLinearGradient(0, y, 0, y + 30); gr.addColorStop(0, 'rgba(140,140,160,0)'); gr.addColorStop(0.5, 'rgba(140,140,160,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0.0)'); g.fillStyle = gr; g.fillRect(0, y, 256, 30); }
  speck(g, r, 256, 256, 900, ['#C8C6C0', '#FFFFFF'], 1, 2, 0.1, 0.3);
});

// the lit keypad of the code lock (drawn bright, used on an unlit quad so it glows)
export const keypadTex = () => T('c_keypad', 128, 192, (g) => {
  g.fillStyle = '#0A2A1A'; g.fillRect(0, 0, 128, 192); g.fillStyle = '#58FF9A'; g.fillRect(8, 8, 112, 30); g.fillStyle = '#04200E'; g.font = FONT(900, 22); g.textAlign = 'center'; g.fillText('* 1 0 3 *', 64, 31);
  for (let i = 0; i < 12; i++) { const x = 10 + (i % 3) * 38, y = 50 + Math.floor(i / 3) * 34; g.fillStyle = '#F4FAE8'; g.fillRect(x, y, 32, 28); g.fillStyle = '#10181A'; g.font = FONT(900, 18); g.fillText(i < 9 ? String(i + 1) : ['*', '0', '#'][i - 9], x + 16, y + 21); }
});
// a rain / damp streak under a sill: dark at the top, fading down, ragged
export const streakTex = () => T('c_streak', 128, 256, (g, r) => {
  g.clearRect(0, 0, 128, 256);
  for (let i = 0; i < 26; i++) { const x = 8 + r() * 112, L = 60 + r() * 190, w = 2 + r() * 10; const gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, `rgba(255,255,255,${0.5 + r() * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - w / 2, 0, w, L); }
});
// an air-conditioner outdoor unit: white case, a round fan grille on the face
export const acTex = () => T('c_ac', 128, 96, (g, r) => {
  g.fillStyle = '#E4E4E0'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#C0C0BC'; g.fillRect(0, 0, 128, 6); g.fillStyle = '#26282C'; g.beginPath(); g.arc(64, 50, 36, 0, 7); g.fill();
  g.strokeStyle = '#8C8E92'; g.lineWidth = 2; for (let k = 6; k < 36; k += 6) { g.beginPath(); g.arc(64, 50, k, 0, 7); g.stroke(); } for (let a = 0; a < 6; a++) { g.beginPath(); g.moveTo(64, 50); g.lineTo(64 + Math.cos(a) * 36, 50 + Math.sin(a) * 36); g.stroke(); }
  speck(g, r, 128, 96, 200, ['#8A8A84', '#FFFFFF'], 1, 2, 0.1, 0.3);
});

// ============================================================================================ materials (cached; names matter for the mirror)
export const M = {
  asphalt: (rep: [number, number]) => tm('asphalt', asphaltTex(), { rough: 0.28, bump: 1.6, rep }),
  paint: (rep: [number, number]) => { const m = tm('roadpaint', paintTex(), { rough: 0.4, bump: 0.6, rep, transparent: true }); m.name = 'asphalt'; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.depthWrite = false; return m; },
  puddle: () => { const m = tm('puddle', puddleTex(), { rough: 0.03, noBump: true, transparent: true }); m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4; m.depthWrite = false; return m; },
  kerb: (rep: [number, number]) => tm('kerb', kerbTex(), { rough: 0.55, bump: 2.0, rep }),
  pave: (rep: [number, number]) => tm('pave', paveTex(), { rough: 0.32, bump: 1.8, rep }),
  concrete: (rep: [number, number] = [1 / 1.5, 1 / 1.5], color = '#FFFFFF') => tm('concrete', concreteTex(), { rough: 0.82, bump: 2, rep, color }),
  metal: (key: string, base: string, o: { rough?: number; metal?: number; color?: string; rep?: [number, number] } = {}) => tm('metal_' + key, metalTex(key, base), { rough: o.rough ?? 0.5, metal: o.metal ?? 0.7, bump: 1.2, color: o.color, rep: o.rep }),
  rubber: () => tm('rubber', rubberTex(), { rough: 0.9, bump: 1 }),
  lino: (rep: [number, number]) => tm('lino', linoTex(), { rough: 0.22, bump: 0.7, rep }),
};
// a unit-sheet of every surface for the harness (texture previews)
export const SHEET: Record<string, () => THREE.Texture> = {
  asphalt: asphaltTex, paint: paintTex, puddle: puddleTex, kerb: kerbTex, pave: paveTex, concrete: concreteTex,
  panelA: () => panelTex('A', '#C4B48E', '#B2A27E'), panelB: () => panelTex('B', '#D8D0B4', '#C6BEA2'), far: () => farFacadeTex('f', '#BDB093'), shopWall: shopWallTex,
  rib: ribTex, orn: ornamentTex, frame: frameTex, glass0: () => glassTex(0), glass1: () => glassTex(1), lit0: () => litTex(0), lit1: () => litTex(1), lit2: () => litTex(2), lit3: () => litTex(3),
  blit0: () => balcLitTex(0), blit1: () => balcLitTex(1), door: entranceDoorTex, shopP: () => shopInteriorTex('pharmacy'), shopG: () => shopInteriorTex('grocery'), shopC: () => shopInteriorTex('cafe'),
  ad: adTex, manhole: manholeTex, leaf0: () => leafTex(0), leaf1: () => leafTex(1), paper: paperTex, htile: hospTileTex, hpaint: hospPaintTex, lino: linoTex, ceil: ceilTileTex,
  hdoor: () => hospDoorTex('a', '#C9D2CC', true), keypad: keypadTex, streak: streakTex, ac: acTex, clock: clockTex, notice: noticeTex, cross: crossTex, tyre: tyreTex,
  plate: () => platesTex('rean', ['РЕАНИМАЦИЯ'], '#1E5AA8', '#FFFFFF'), plate2: () => platesTex('qab', ['ҚАБЫЛДАУ', 'БӨЛІМІ'], '#1E5AA8', '#FFFFFF'),
};
export { plankTex };
