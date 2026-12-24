// The painted pictures of the night city: window interiors, people in the windows, cobbles and puddles, posters, moon, clouds, soft light.
import * as THREE from 'three';
import { canvasTex } from '../lib/tex';
import { rng } from '../lib/geo';

type C = CanvasRenderingContext2D;
const INK = '#160C0E';
const rr = (g: C, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const ell = (g: C, x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
const fs = (g: C, fill: string, lw = 0, stroke = INK) => { g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); } };

// ---------------------------------------------------------------- 16 rooms seen through a window, painted as they look LIT
export const ROOMS = 4;
export function roomsTex() {
  return canvasTex('city_rooms', 1024, 1024, (g, rnd) => {
    const walls = ['#ffc45c', '#ffb14a', '#ffd27a', '#f8a85a', '#ffc86a', '#f2b46a', '#ffd890', '#ff9e58'];
    const curtains = ['#c8553a', '#8a3a4c', '#e8e0c8', '#3f7a78', '#c98a2e', '#6a5a9a', '#b8452f', '#f1d9b0'];
    for (let k = 0; k < 16; k++) {
      const x = (k % 4) * 256, y = Math.floor(k / 4) * 256;
      g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip(); g.translate(x, y);
      const wall = walls[k % 8];
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#fff0b8'); gr.addColorStop(0.35, wall); gr.addColorStop(1, '#a8563a');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      // the lamp of the room
      const lx = 60 + rnd() * 140, gl = g.createRadialGradient(lx, 56, 4, lx, 56, 120);
      gl.addColorStop(0, 'rgba(255,250,220,0.95)'); gl.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = gl; g.fillRect(0, 0, 256, 256);
      const t = k % 4;
      if (t === 0) { g.strokeStyle = '#6a3a28'; g.lineWidth = 4; g.beginPath(); g.moveTo(lx, 0); g.lineTo(lx, 36); g.stroke(); g.beginPath(); g.moveTo(lx - 30, 66); g.quadraticCurveTo(lx, 16, lx + 30, 66); g.closePath(); fs(g, '#e0603a', 3, '#5a2a20'); }
      if (t === 1) { rr(g, 140, 60, 76, 56, 3); fs(g, '#7aa0b0', 7, '#7a4a2a'); g.fillStyle = '#4a7a52'; g.beginPath(); g.moveTo(146, 112); g.lineTo(172, 82); g.lineTo(210, 112); g.fill(); }
      if (t === 2) { for (let s = 0; s < 3; s++) { g.fillStyle = '#7a4630'; g.fillRect(30, 70 + s * 46, 110, 8); let bx = 34; while (bx < 132) { const w = 8 + rnd() * 8, h = 22 + rnd() * 14; g.fillStyle = curtains[Math.floor(rnd() * 8)]; g.fillRect(bx, 70 + s * 46 - h, w - 2, h); bx += w; } } }
      if (t === 3) { ell(g, 184, 90, 30, 30); fs(g, '#fff2d0', 6, '#8a5030'); g.strokeStyle = '#3a2018'; g.lineWidth = 4; g.beginPath(); g.moveTo(184, 90); g.lineTo(184, 70); g.moveTo(184, 90); g.lineTo(198, 96); g.stroke(); }
      // things on the sill
      const s = (k * 7) % 5;
      if (s === 0 || s === 3) { const px = s ? 196 : 50; rr(g, px - 18, 214, 36, 42, 5); fs(g, '#b85a38', 3, '#4a2018'); for (let i = 0; i < 12; i++) { ell(g, px + (rnd() - 0.5) * 56, 196 + (rnd() - 0.5) * 44, 9, 15); fs(g, i % 2 ? '#3f7a48' : '#5a9a52'); } }
      if (s === 1) { rr(g, 42, 180, 8, 70, 2); fs(g, '#6a3a28'); g.beginPath(); g.moveTo(22, 196); g.lineTo(34, 156); g.lineTo(58, 156); g.lineTo(70, 196); g.closePath(); fs(g, '#ffe89a', 3, '#8a4a20'); }
      if (s === 2) { const cx = 190; ell(g, cx, 232, 26, 24); fs(g, '#2a1a22'); ell(g, cx - 6, 202, 17, 16); fs(g, '#2a1a22'); g.beginPath(); g.moveTo(cx - 22, 196); g.lineTo(cx - 20, 176); g.lineTo(cx - 8, 188); g.moveTo(cx - 4, 188); g.lineTo(cx + 9, 176); g.lineTo(cx + 10, 196); fs(g, '#2a1a22'); g.strokeStyle = '#2a1a22'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 22, 236); g.quadraticCurveTo(cx + 46, 240, cx + 42, 214); g.stroke(); }
      // curtains
      const col = curtains[(k * 3 + 1) % 8], kind = (k * 5 + Math.floor(k / 4)) % 4;
      const fold = (x0: number, x1: number, y1: number, tie: boolean, side: number) => {
        g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 0);
        if (tie) { g.quadraticCurveTo(x1 - side * 4, 100, x0 + side * 22, 156); g.quadraticCurveTo(x0 + side * 40, 210, x0 + side * 46, y1); g.lineTo(x0, y1); }
        else { g.lineTo(x1 + side * 6, y1); g.lineTo(x0, y1); }
        g.closePath(); fs(g, col);
        g.save(); g.clip(); for (let i = 0; i < 7; i++) { const fx = x0 + side * i * 16; g.fillStyle = i % 2 ? 'rgba(60,10,30,0.22)' : 'rgba(255,240,200,0.2)'; g.fillRect(fx - 4, 0, 8, 256); } g.restore();
      };
      if (kind === 0) { fold(0, 90, 256, true, 1); fold(256, 166, 256, true, -1); }
      if (kind === 1) { fold(0, 66 + rnd() * 30, 256, false, 1); }
      if (kind === 2) { g.fillStyle = col; g.fillRect(0, 0, 256, 54 + rnd() * 30); g.strokeStyle = 'rgba(60,10,30,0.3)'; g.lineWidth = 3; for (let i = 14; i < 70; i += 14) { g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }
      if (kind === 3) { fold(256, 188 - rnd() * 20, 256, false, -1); g.fillStyle = 'rgba(255,248,230,0.34)'; g.fillRect(0, 0, 70, 256); for (let i = 10; i < 70; i += 15) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(i, 0, 5, 256); } }
      g.restore();
    }
  });
}

// ---------------------------------------------------------------- the people in the windows: 6 x 5 cells, head and shoulders, feet of the cell = the sill
export const FIG = { cols: 6, rows: 5, people: 26, cat: 26, couple: 27, hand: 28, sitcat: 29 };
interface Who { hair: number; hc: string; cloth: string; old?: boolean; child?: boolean; mo?: boolean; glasses?: boolean; lean?: boolean; arm?: number; mug?: boolean }
function bust(g: C, w: Who, cx: number, base: number, k: number) {
  g.save(); g.translate(cx, base); g.scale(k, k);
  const skin = '#FDEFE2';
  // hair behind
  if (w.hair === 1) { rr(g, -54, -176, 108, 112, 44); fs(g, w.hc, 6); }        // bob
  if (w.hair === 2) { ell(g, -52, -96, 20, 32); fs(g, w.hc, 6); ell(g, 52, -96, 20, 32); fs(g, w.hc, 6); }     // pigtails
  if (w.hair === 3) { ell(g, 0, -172, 25, 23); fs(g, w.hc, 6); }               // bun
  if (w.hair === 6) { g.beginPath(); g.moveTo(-58, -40); g.quadraticCurveTo(-66, -176, 0, -178); g.quadraticCurveTo(66, -176, 58, -40); g.closePath(); fs(g, w.hc, 6); }   // long / scarf
  // shoulders
  g.beginPath(); g.moveTo(-60, 8); g.quadraticCurveTo(-58, -66, -22, -74); g.lineTo(22, -74); g.quadraticCurveTo(58, -66, 60, 8); g.closePath(); fs(g, w.cloth, 7);
  g.beginPath(); g.moveTo(-14, -73); g.lineTo(0, -54); g.lineTo(14, -73); fs(g, '#FFF4E0', 4);
  // head
  ell(g, -46, -110, 9, 12); fs(g, skin, 5); ell(g, 46, -110, 9, 12); fs(g, skin, 5);
  ell(g, 0, -116, 47, 45); fs(g, skin, 7);
  g.save(); ell(g, 0, -116, 44, 42); g.clip(); g.fillStyle = 'rgba(150,110,170,0.22)'; ell(g, 26, -104, 30, 44); g.fill(); g.restore();
  // face
  g.fillStyle = INK; for (const x of [-17, 17]) { ell(g, x, -112, 5, 6.5); g.fill(); }
  g.fillStyle = 'rgba(240,110,100,0.35)'; for (const x of [-28, 28]) { ell(g, x, -99, 9, 6); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(0, -100, 9, 0.25, Math.PI - 0.25); g.stroke();
  if (w.glasses) { g.lineWidth = 3.5; for (const x of [-17, 17]) { ell(g, x, -112, 13, 12); g.stroke(); } g.beginPath(); g.moveTo(-4, -113); g.lineTo(4, -113); g.stroke(); }
  if (w.mo) { g.beginPath(); g.moveTo(0, -101); g.quadraticCurveTo(-18, -106, -26, -92); g.quadraticCurveTo(-10, -90, 0, -96); g.quadraticCurveTo(10, -90, 26, -92); g.quadraticCurveTo(18, -106, 0, -101); fs(g, w.old ? '#e8e4f0' : w.hc, 3.5); }
  if (w.old) { g.strokeStyle = '#c9a090'; g.lineWidth = 2.5; for (const x of [-30, 30]) { g.beginPath(); g.moveTo(x - 5, -126); g.lineTo(x + 5, -125); g.stroke(); } }
  // hair in front
  if (w.hair === 4) { ell(g, -40, -136, 13, 18); fs(g, w.hc, 5); ell(g, 40, -136, 13, 18); fs(g, w.hc, 5); }   // bald with sides
  else if (w.hair === 5) { g.beginPath(); g.ellipse(0, -138, 49, 30, 0, Math.PI, 0); g.closePath(); fs(g, w.hc, 6); rr(g, -52, -142, 104, 12, 6); fs(g, w.hc, 5); ell(g, 0, -168, 8, 8); fs(g, w.hc, 4); }   // cap
  else if (w.hair === 7) { for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; ell(g, Math.cos(a) * 42, -122 + Math.sin(a) * 40, 17, 17); fs(g, w.hc, 5); } }   // curls
  else { g.beginPath(); g.moveTo(-48, -112); g.quadraticCurveTo(-56, -166, 0, -166); g.quadraticCurveTo(56, -166, 48, -112); g.quadraticCurveTo(36, -140, 14, -142); g.quadraticCurveTo(-4, -124, -46, -124); g.closePath(); fs(g, w.hc, 6); }
  if (w.mug) { rr(g, 8, -52, 28, 30, 5); fs(g, '#e8604a', 5); ell(g, 12, -36, 11, 10); fs(g, skin, 5); }
  if (w.lean) { rr(g, -62, -32, 90, 26, 13); fs(g, w.cloth, 6); rr(g, -26, -18, 90, 24, 12); fs(g, w.cloth, 6); ell(g, 36, -19, 12, 11); fs(g, skin, 5); ell(g, -36, -5, 12, 11); fs(g, skin, 5); }
  if (w.arm) { const s = w.arm; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 34; g.beginPath(); g.moveTo(s * 42, -46); g.lineTo(s * 68, -40); g.stroke(); g.strokeStyle = w.cloth; g.lineWidth = 22; g.stroke(); }
  g.restore();
}
export function figuresTex() {
  return canvasTex('city_figs', 1024, 1024, (g, rnd) => {
    const hairs = ['#261A22', '#5a3020', '#a8642c', '#d8a050', '#3a2430', '#8a8494', '#1c1418'];
    const cloths = ['#D8342C', '#3f6fb5', '#E3A72F', '#3f8a6a', '#8a4a9a', '#e8804a', '#46508a', '#c8d0e8', '#a83a5a', '#2f8a9a'];
    const cw = 1024 / FIG.cols, ch = 1024 / FIG.rows;
    const cell = (i: number, fn: () => void) => { g.save(); g.beginPath(); g.rect((i % 6) * cw, Math.floor(i / 6) * ch, cw, ch); g.clip(); g.translate((i % 6) * cw + cw / 2, Math.floor(i / 6) * ch + ch - 8); fn(); g.restore(); };
    const styles = [0, 1, 4, 3, 7, 5, 2, 6, 0, 1];
    for (let i = 0; i < FIG.people; i++) cell(i, () => {
      const old = i % 9 === 2, child = i % 6 === 5;
      const w: Who = { hair: old ? (i % 2 ? 4 : 3) : child ? (i % 4 === 1 ? 2 : 7) : styles[i % 10], hc: old ? '#cfcad8' : hairs[(i * 3) % 7], cloth: cloths[(i * 7) % 10], old, child, mo: (i % 9 === 2 && i % 2 === 0) || i % 11 === 8, glasses: old || i % 13 === 4, lean: i % 4 === 1, mug: i % 8 === 3, arm: i % 5 === 0 ? (i % 2 ? -1 : 1) : 0 };
      if (child) bust(g, w, 0, 0, 0.74); else bust(g, w, 0, 0, 0.97);
      if (child && i % 12 === 11) { ell(g, 34, -20, 18, 17); fs(g, '#b8743a', 5); ell(g, 22, -34, 7, 7); fs(g, '#b8743a', 4); ell(g, 46, -34, 7, 7); fs(g, '#b8743a', 4); }
    });
    cell(FIG.cat, () => cat(g, 0, -6, 1.25, '#e89a4a'));
    cell(FIG.couple, () => { bust(g, { hair: 0, hc: hairs[0], cloth: cloths[1] }, -34, 0, 0.68); bust(g, { hair: 1, hc: hairs[2], cloth: cloths[0] }, 32, 4, 0.64); });
    cell(FIG.hand, () => {            // a raised forearm and open hand; the elbow is at the foot of the cell
      g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 42; g.beginPath(); g.moveTo(0, -14); g.lineTo(0, -100); g.stroke(); g.strokeStyle = '#d8a040'; g.lineWidth = 29; g.stroke();
      for (const [dx, dy] of [[-30, -122], [-15, -152], [3, -158], [20, -150]]) { g.strokeStyle = INK; g.lineWidth = 21; g.beginPath(); g.moveTo(0, -120); g.lineTo(dx, dy); g.stroke(); g.strokeStyle = '#FDEFE2'; g.lineWidth = 11; g.stroke(); }
      ell(g, 0, -122, 22, 23); fs(g, '#FDEFE2', 6);
    });
    cell(FIG.sitcat, () => cat(g, 0, -6, 1.3, '#3a2a36'));
  });
}
function cat(g: C, x: number, y: number, k: number, col: string) {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.beginPath(); g.moveTo(-34, 0); g.bezierCurveTo(-42, -50, -16, -74, 0, -74); g.bezierCurveTo(16, -74, 42, -50, 34, 0); g.closePath(); fs(g, col, 6);
  g.beginPath(); g.moveTo(-31, -92); g.lineTo(-30, -128); g.lineTo(-8, -112); g.lineTo(8, -112); g.lineTo(30, -128); g.lineTo(31, -92); g.quadraticCurveTo(28, -66, 0, -66); g.quadraticCurveTo(-28, -66, -31, -92); fs(g, col, 6);
  for (const s of [-12, 12]) { ell(g, s, -92, 6, 7); fs(g, '#ffd860'); ell(g, s, -92, 2, 6); fs(g, INK); }
  g.restore();
}

// ---------------------------------------------------------------- wet cobbles: a 5 m tile, and a 40 m map of puddles (roughness)
export const COBBLE_M = 5, PUDDLE_M = 44;
export function cobbleTex() {
  const height = document.createElement('canvas'); height.width = height.height = 1024;
  const h = height.getContext('2d')!; h.fillStyle = '#202020'; h.fillRect(0, 0, 1024, 1024);
  const map = canvasTex('city_cobble', 1024, 1024, (g, rnd) => {
    g.fillStyle = '#242038'; g.fillRect(0, 0, 1024, 1024);
    const cols = ['#77749a', '#68688c', '#837a9a', '#5c6488', '#8a7e94', '#66607e'];
    const rows = 32, rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      const widths: number[] = []; let tot = 0;
      while (tot < 1024) { const w = 30 + rnd() * 20; widths.push(w); tot += w; }
      const k = 1024 / tot; let x = rnd() * 40;
      for (const w0 of widths) {
        const w = w0 * k, col = cols[Math.floor(rnd() * cols.length)], jy = (rnd() - 0.5) * 4;
        for (const X of [x, x - 1024]) {
          const y = r * rh + jy + Math.sin((X + w / 2) / 1024 * Math.PI * 6) * 7;
          for (const Y of [y, y + 1024, y - 1024]) {
            rr(g, X + 2, Y + 2, w - 4, rh - 4, 10); g.fillStyle = col; g.fill();
            rr(g, X + 5, Y + 4, w - 12, rh * 0.4, 8); g.fillStyle = 'rgba(200,205,255,0.16)'; g.fill();
            for (const [pad, v] of [[2, '#707070'], [5, '#a0a0a0'], [9, '#c8c8c8']] as [number, string][]) { rr(h, X + pad, Y + pad, w - 2 * pad, rh - 2 * pad, 9); h.fillStyle = v; h.fill(); }
          }
        }
        x += w;
      }
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '20,10,40' : '220,220,255'},0.12)`; g.fillRect(rnd() * 1024, rnd() * 1024, 2 + rnd() * 4, 2 + rnd() * 4); }
  });
  const bump = canvasTex('city_cobbleH', 1024, 1024, g => g.drawImage(height, 0, 0), { srgb: false });
  for (const t of [map, bump]) t.repeat.set(1 / COBBLE_M, 1 / COBBLE_M);
  return { map, bump };
}
export function puddleTex() {
  const t = canvasTex('city_puddles', 1024, 1024, (g, rnd) => {
    g.fillStyle = 'rgb(118,118,118)'; g.fillRect(0, 0, 1024, 1024);
    const blob = (x: number, y: number, r: number, v: number, a: number) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},${a})`); gr.addColorStop(0.7, `rgba(${v},${v},${v},${a * 0.8})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let i = 0; i < 260; i++) blob(rnd() * 1024, rnd() * 1024, 16 + rnd() * 50, rnd() < 0.5 ? 70 : 165, 0.5);
    // puddles: clusters of soft flat ovals
    for (let i = 0; i < 70; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = 10 + rnd() * 34; for (let j = 0; j < 7; j++) { g.save(); g.translate(x + (rnd() - 0.5) * r * 2.2, y + (rnd() - 0.5) * r); g.scale(1.4, 0.8); blob(0, 0, r * (0.4 + rnd() * 0.6), 8, 0.95); g.restore(); } }
  }, { srgb: false });
  t.repeat.set(1 / PUDDLE_M, 1 / PUDDLE_M); t.offset.set(0.5, 0.5);
  return t;
}

// ---------------------------------------------------------------- posters (pictures only), 4 in a row
export function postersTex() {
  return canvasTex('city_posters', 1024, 384, (g, rnd) => {
    const bg = ['#e8d4a8', '#2f6a7a', '#d8604a', '#3a3a7a'];
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(i * 256, 0); g.fillStyle = bg[i]; g.fillRect(8, 8, 240, 368);
      if (i === 0) { ell(g, 128, 130, 70, 70); fs(g, '#e8603a', 6); g.fillStyle = '#3f7a68'; g.beginPath(); g.moveTo(8, 376); g.lineTo(90, 210); g.lineTo(150, 300); g.lineTo(200, 240); g.lineTo(248, 376); g.fill(); }
      if (i === 1) { for (let k = 5; k > 0; k--) { g.beginPath(); g.arc(128, 190, k * 24, 0, 7); g.lineWidth = 9; g.strokeStyle = k % 2 ? '#FFB52E' : '#FFF4E0'; g.stroke(); } }
      if (i === 2) { rr(g, 92, 170, 72, 150, 12); fs(g, '#FFF4E0', 6); ell(g, 128, 120, 46, 46); fs(g, '#FFF4E0', 6); g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 170); g.lineTo(128, 320); g.stroke(); }
      if (i === 3) { for (let k = 0; k < 26; k++) { ell(g, 20 + rnd() * 216, 20 + rnd() * 240, 3, 3); fs(g, '#FFF4E0'); } ell(g, 160, 120, 40, 40); fs(g, '#ffe9b0'); ell(g, 176, 108, 36, 36); fs(g, bg[3]); g.fillStyle = INK; g.fillRect(8, 300, 240, 76); }
      g.restore();
    }
  });
}

export function softTex(key: string, stops: [number, number][]) {
  return canvasTex(key, 128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [u, a] of stops) r.addColorStop(u, `rgba(255,255,255,${a})`);
    g.clearRect(0, 0, 128, 128); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }, { srgb: false });
}
export function moonTex() {
  return canvasTex('city_moon', 256, 256, (g, rnd) => {
    g.clearRect(0, 0, 256, 256);
    ell(g, 128, 128, 120, 120); fs(g, '#fff0cc');
    g.save(); g.clip();
    for (let i = 0; i < 26; i++) { ell(g, 40 + rnd() * 180, 40 + rnd() * 180, 6 + rnd() * 24, 5 + rnd() * 20); fs(g, 'rgba(190,160,170,0.22)'); }
    const gr = g.createRadialGradient(92, 92, 30, 128, 128, 140); gr.addColorStop(0.6, 'rgba(120,110,190,0)'); gr.addColorStop(1, 'rgba(120,110,190,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.restore();
  });
}
export function cloudTex() {
  return canvasTex('city_cloud', 1024, 256, (g, rnd) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 150; i++) {
      const u = rnd(), x = 130 + u * 760 + (rnd() - 0.5) * 60, y = 130 + (rnd() - 0.5) * 70 * Math.sin(u * Math.PI) + Math.sin(u * 9) * 18, r = 14 + rnd() * 46 * Math.sin(u * Math.PI);
      g.save(); g.translate(x, y); g.scale(1.9, 0.55);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
    }
  }, { srgb: false });
}
