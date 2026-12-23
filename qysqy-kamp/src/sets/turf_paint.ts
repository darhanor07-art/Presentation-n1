// Canvas textures of the football hall: artificial turf (blades + black rubber crumb), dusk windows, snow layer, ball, sign, clock, board.
import * as THREE from 'three';
import { canvasTex } from '../lib/tex';

type G = CanvasRenderingContext2D;
/** wrap a stroke around the edges of a tile */
function wr(S: number, x: number, y: number, m: number, f: (x: number, y: number) => void) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const X = x + dx, Y = y + dy; if (X > -m && X < S + m && Y > -m && Y < S + m) f(X, Y); }
}
/** 1024 px = 2 m of carpet. white = the line turf */
export function turfTex(key: string, white: boolean, height = false) {
  return canvasTex(key, white ? 512 : 1024, white ? 512 : 1024, (g, rnd) => {
    const S = g.canvas.width, k = S / 1024 * (white ? 2 : 1);
    g.fillStyle = height ? '#383838' : white ? '#b9cdb8' : '#1f6a2a'; g.fillRect(0, 0, S, S);
    const cols = height ? ['#8a8a8a', '#a8a8a8', '#c4c4c4', '#e4e4e4'] : white ? ['#cfdccc', '#e6eee0', '#f6faf0', '#ffffff'] : ['#24782c', '#2f9234', '#3ea83a', '#55bd42', '#73cd52'];
    // tufts laid in rows 1.6 cm apart
    const n = white ? 3000 : 9000;
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = rnd() * S, y = rnd() * S, c = rnd();
      wr(S, x, y, 30 * k, (X, Y) => {
        for (let b = 0; b < 4; b++) {
          const r = ((i * 7 + b * 13) % 17) / 17, a = -1.57 + (r - 0.5) * 3.4 + b * 1.6, l = (9 + 13 * ((i + b * 5) % 7) / 7) * k;
          g.strokeStyle = cols[Math.floor((c * 0.6 + r * 0.4) * cols.length) % cols.length]; g.lineWidth = (2.2 + r * 1.8) * k;
          g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * l * 0.6, Y + Math.sin(a) * l * 0.6 - 2, X + Math.cos(a + 0.35) * l, Y + Math.sin(a + 0.35) * l); g.stroke();
        }
      });
    }
    // black rubber crumb between the blades
    const m = white ? 500 : 7000;
    for (let i = 0; i < m; i++) {
      const x = rnd() * S, y = rnd() * S, r = (1.1 + rnd() * 2) * k;
      wr(S, x, y, 8, (X, Y) => {
        g.fillStyle = height ? '#787878' : '#141019'; g.beginPath(); g.ellipse(X, Y, r, r * 0.8, i, 0, 6.3); g.fill();
        if (!height && i % 3 === 0) { g.fillStyle = 'rgba(190,190,230,0.55)'; g.fillRect(X - r * 0.4, Y - r * 0.5, r * 0.6, r * 0.5); }
      });
    }
  }, { srgb: !height, repeat: [0.5, 0.5] });
}

/** high window: blue dusk, far snowy ridge, black spruces */
export function duskTex() {
  return canvasTex('tf:dusk', 512, 320, (g, rnd) => {
    const gr = g.createLinearGradient(0, 0, 0, 320);
    gr.addColorStop(0, '#1d2572'); gr.addColorStop(0.55, '#4a55c0'); gr.addColorStop(0.8, '#b587d8'); gr.addColorStop(1, '#ffb58a');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + rnd() * 0.6) + ')'; g.fillRect(rnd() * 512, rnd() * 140, 2, 2); }
    const ridge = (base: number, amp: number, col: string, snow: string) => {
      const p: [number, number][] = [];
      for (let x = 0; x <= 512; x += 64) p.push([x, base - rnd() * amp]);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 320); for (const [x, y] of p) g.lineTo(x, y); g.lineTo(512, 320); g.fill();
      g.fillStyle = snow;
      for (let i = 1; i < p.length - 1; i++) if (p[i][1] < p[i - 1][1] && p[i][1] < p[i + 1][1]) { const [x, y] = p[i]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y + 30); g.lineTo(x + 8, y + 22); g.lineTo(x - 6, y + 34); g.lineTo(x - 24, y + 26); g.fill(); }
    };
    ridge(250, 130, '#5a5fb0', '#dbe2ff'); ridge(290, 70, '#333a82', '#aab6f4');
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 512, h = 40 + rnd() * 70, y = 325;
      for (let t = 0; t < 5; t++) { const yy = y - h * (t / 5), w = h * 0.27 * (1 - t / 6); g.fillStyle = '#171a4a'; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - h * 0.36); g.lineTo(x + w, yy); g.fill(); g.strokeStyle = 'rgba(205,215,255,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w * 0.8, yy - 3); g.lineTo(x, yy - h * 0.3); g.stroke(); }
    }
  });
}
/** transparent tile of snowflakes, scrolled by the set */
export function snowTex(key: string, count: number) {
  return canvasTex(key, 256, 256, (g, rnd) => {
    for (let i = 0; i < count; i++) {
      const x = 6 + rnd() * 244, y = 6 + rnd() * 244, r = 1 + rnd() * rnd() * 3.4;
      g.fillStyle = `rgba(255,255,255,${0.55 + rnd() * 0.45})`; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
  });
}
export function ballTex() {
  return canvasTex('tf:ball', 512, 256, g => {
    g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 512, 256);
    const pent = (x: number, y: number, r: number, sx: number) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; g.lineTo(x + Math.cos(a) * r * sx, y + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#1b1222'; g.fill(); g.strokeStyle = '#8a8494'; g.lineWidth = 2; g.stroke(); };
    for (let i = 0; i < 6; i++) { pent(i * 102 + 20, 90, 24, 1.05); pent(i * 102 + 72, 166, 24, 1.05); }
    for (let i = 0; i < 5; i++) { pent(i * 102 + 60, 12, 20, 2.2); pent(i * 102 + 30, 244, 20, 2.2); }
  });
}
export function signTex() {
  return canvasTex('tf:sign', 1024, 224, g => {
    g.fillStyle = '#1E3C8A'; g.beginPath(); g.roundRect(0, 0, 1024, 224, 30); g.fill();
    g.strokeStyle = '#FFF4E0'; g.lineWidth = 8; g.beginPath(); g.roundRect(14, 14, 996, 196, 20); g.stroke();
    g.fillStyle = '#FFB52E'; g.fillRect(40, 180, 944, 10);
    g.fillStyle = '#FFF4E0'; g.font = '900 104px "Inter", "Noto Sans", "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ФУТБОЛ ЗАЛЫ', 512, 108, 920);
  });
}
export function clockTex(key: string) {
  return canvasTex(key, 256, 256, g => {
    g.fillStyle = '#FFF4E0'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#1B1222';
    for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, big = i % 5 === 0; g.lineWidth = big ? 7 : 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * (big ? 92 : 104), 128 + Math.sin(a) * (big ? 92 : 104)); g.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(82, 100); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(160, 46); g.stroke();
    g.fillStyle = '#E8542A'; g.beginPath(); g.arc(128, 128, 9, 0, 6.3); g.fill();
  });
}
export function boardTex() {
  return canvasTex('tf:board', 512, 384, g => {
    g.fillStyle = '#2f8a4a'; g.fillRect(0, 0, 512, 384);
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(20, 20, 472, 344); g.beginPath(); g.moveTo(256, 20); g.lineTo(256, 364); g.stroke(); g.beginPath(); g.arc(256, 192, 52, 0, 6.3); g.stroke();
    g.beginPath(); g.arc(20, 192, 90, -1.57, 1.57); g.stroke(); g.beginPath(); g.arc(492, 192, 90, 1.57, 4.71); g.stroke();
    for (const [x, y] of [[60, 192], [140, 100], [140, 284], [220, 150], [220, 250]]) { g.fillStyle = '#FFB52E'; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); }
    for (const [x, y] of [[450, 192], [380, 110], [380, 270], [300, 140], [300, 250]]) { g.strokeStyle = '#FF5A5A'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 11, y - 11); g.lineTo(x + 11, y + 11); g.moveTo(x + 11, y - 11); g.lineTo(x - 11, y + 11); g.stroke(); }
    g.strokeStyle = '#FFF4E0'; g.lineWidth = 5; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(150, 100); g.quadraticCurveTo(260, 60, 350, 190); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(352, 165); g.lineTo(352, 193); g.lineTo(325, 186); g.stroke();
  });
}
export const unlit = (key: string, tex: THREE.Texture, k = 1) => {
  const m = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: k, roughness: 1 });
  m.name = key; return m;
};
export type { G };
