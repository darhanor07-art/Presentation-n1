// Canvas textures of the lecture room: stone, flames, window view, books, paintings, flip chart, programme, rugs.
import * as THREE from 'three';
import { canvasTex } from '../lib/tex';

export const stoneTex = (height = false) => canvasTex(height ? 'lc:stoneh' : 'lc:stone', 512, 512, (g, rnd) => {
  g.fillStyle = height ? '#808080' : '#e8e0da'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 2 + rnd() * rnd() * 26, l = rnd() < 0.5;
    g.fillStyle = height ? (l ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)') : (l ? 'rgba(255,248,236,0.22)' : 'rgba(80,55,90,0.14)');
    g.beginPath(); g.ellipse(x, y, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 6.3); g.fill();
  }
}, { srgb: !height, repeat: [2.2, 2.2] });

/** one tongue of flame on black, for additive planes */
export function flameTex(k: number) {
  return canvasTex('lc:flame' + k, 128, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
    const tongue = (w: number, h: number, lean: number, col: [number, string][]) => {
      const gr = g.createLinearGradient(0, 250, 0, 250 - h);
      for (const [a, c] of col) gr.addColorStop(a, c);
      g.fillStyle = gr; g.beginPath(); g.moveTo(64, 254);
      g.bezierCurveTo(64 - w, 250, 64 - w * 0.9, 250 - h * 0.35, 64 - w * 0.35 + lean * 0.5, 250 - h * 0.62);
      g.bezierCurveTo(64 - w * 0.1 + lean, 250 - h * 0.76, 64 + lean * 1.6, 250 - h * 0.86, 64 + lean, 250 - h);
      g.bezierCurveTo(64 + w * 0.45 + lean, 250 - h * 0.7, 64 + w * 1.05, 250 - h * 0.34, 64 + w * 0.85, 250 - h * 0.14);
      g.bezierCurveTo(64 + w * 0.8, 250, 64 + w * 0.4, 254, 64, 254); g.fill();
    };
    g.filter = 'blur(3px)';
    tongue(46, 236, k % 2 ? 12 : -12, [[0, '#d8400a'], [0.55, '#b02a06'], [1, '#380400']]);
    tongue(32, 170, k % 3 ? -9 : 10, [[0, '#ff9a1c'], [0.7, '#e85a08'], [1, '#601000']]);
    tongue(17, 100, k % 2 ? -5 : 6, [[0, '#ffe9a0'], [0.7, '#ffb528'], [1, '#a03000']]);
    g.filter = 'none';
  });
}
export function viewTex() {
  return canvasTex('lc:view', 1024, 512, (g, rnd) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#171c66'); gr.addColorStop(0.45, '#3a49b4'); gr.addColorStop(0.68, '#8f78d0'); gr.addColorStop(0.8, '#f0a0a0'); gr.addColorStop(1, '#8c84c8');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.6})`; g.fillRect(rnd() * 1024, rnd() * 190, 2, 2); }
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(760, 90, 22, 0, 6.3); g.fill();
    const ridge = (base: number, amp: number, step: number, col: string, snow: string) => {
      const p: [number, number][] = [];
      for (let x = -step, i = 0; x <= 1024 + step; x += step, i++) p.push([x + rnd() * step * 0.4, base - (i % 2 ? amp * (0.6 + rnd() * 0.4) : amp * rnd() * 0.3)]);
      g.fillStyle = col; g.beginPath(); g.moveTo(-step, 512); for (const [x, y] of p) g.lineTo(x, y); g.lineTo(1100, 512); g.fill();
      for (let i = 1; i < p.length - 1; i++) if (p[i][1] < p[i - 1][1] && p[i][1] < p[i + 1][1]) {
        const [x, y] = p[i], a = p[i - 1], b = p[i + 1], L = (t: number) => [x + (a[0] - x) * t, y + (a[1] - y) * t], R = (t: number) => [x + (b[0] - x) * t, y + (b[1] - y) * t];
        g.fillStyle = snow; g.beginPath(); g.moveTo(x, y); for (const q of [R(0.55), R(0.34), R(0.3)]) g.lineTo(q[0], q[1]); g.lineTo(x + 4, y + (b[1] - y) * 0.45); g.lineTo(x - 14, y + (a[1] - y) * 0.28); g.lineTo(...(L(0.56) as [number, number])); g.fill();
      }
    };
    ridge(390, 190, 130, '#4b50a4', '#cfd8ff'); ridge(440, 110, 90, '#2f3684', '#9caaf0');
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 1024, h = 40 + rnd() * 90, y = 450 + rnd() * 40;
      for (let t = 0; t < 4; t++) { const yy = y - h * t * 0.2, w = h * 0.25 * (1 - t * 0.18); g.fillStyle = '#1b2160'; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - h * 0.4); g.lineTo(x + w, yy); g.fill(); }
    }
    g.fillStyle = '#aab2ee'; g.beginPath(); g.moveTo(0, 512); g.lineTo(0, 465); for (let x = 0; x <= 1024; x += 128) g.lineTo(x, 455 + rnd() * 25); g.lineTo(1024, 512); g.fill();
  });
}
export function paintingTex(k: number) {
  return canvasTex('lc:paint' + k, 256, 192, (g, rnd) => {
    const skies = [['#3a5bc0', '#ffc58a'], ['#1d2a70', '#9a7ad8'], ['#2a9ab0', '#fff0c8']][k % 3];
    const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, skies[0]); gr.addColorStop(0.8, skies[1]); g.fillStyle = gr; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(50 + k * 60, 45, 16, 0, 6.3); g.fill();
    for (const [x, y, w, c] of [[90, 50, 100, '#4a4890'], [185, 75, 85, '#353578']] as [number, number, number, string][]) {
      g.fillStyle = c; g.beginPath(); g.moveTo(x - w, 160); g.lineTo(x, y); g.lineTo(x + w, 160); g.fill();
      g.fillStyle = '#f4f2ff'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.3, y + (160 - y) * 0.3); g.lineTo(x + w * 0.1, y + (160 - y) * 0.24); g.lineTo(x - w * 0.05, y + (160 - y) * 0.36); g.lineTo(x - w * 0.28, y + (160 - y) * 0.28); g.fill();
    }
    g.fillStyle = '#20603e'; g.fillRect(0, 155, 256, 37);
    for (let i = 0; i < 24; i++) { const x = rnd() * 256, h = 16 + rnd() * 28, y = 165 + rnd() * 16; g.fillStyle = '#123c34'; g.beginPath(); g.moveTo(x - h * 0.3, y); g.lineTo(x, y - h); g.lineTo(x + h * 0.3, y); g.fill(); }
  });
}
export function flipTex() {
  return canvasTex('lc:flip', 512, 704, g => {
    g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 512, 704);
    g.lineCap = g.lineJoin = 'round';
    const path = (col: string, w: number, p: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    path('#2c4fb0', 11, [50, 320, 190, 110, 255, 200, 320, 140, 455, 320, 50, 320]);
    path('#2c4fb0', 8, [155, 162, 180, 185, 195, 165, 215, 180, 228, 165]);
    path('#e8542a', 9, [190, 110, 190, 48]); g.fillStyle = '#e8542a'; g.beginPath(); g.moveTo(194, 50); g.lineTo(245, 66); g.lineTo(194, 84); g.fill();
    path('#1e8c8a', 14, [50, 560, 130, 500, 180, 530, 290, 420]); path('#1e8c8a', 14, [240, 420, 292, 418, 294, 470]);
    g.strokeStyle = '#e8a33c'; g.lineWidth = 11; g.beginPath(); g.arc(398, 480, 58, 2.3, 7.1); g.lineTo(420, 560); g.lineTo(376, 560); g.closePath(); g.stroke();
    for (const y of [580, 598]) path('#6a5a70', 8, [377, y, 419, y]);
    for (let i = 0; i < 7; i++) { const a = 3.14 + i * 0.524; path('#ffb52e', 8, [398 + Math.cos(a) * 76, 480 + Math.sin(a) * 76, 398 + Math.cos(a) * 100, 480 + Math.sin(a) * 100]); }
    path('#2c4fb0', 6, [60, 645, 300, 645]); path('#2c4fb0', 6, [60, 672, 230, 672]);
  });
}
export function programmeTex() {
  return canvasTex('lc:prog', 384, 512, g => {
    g.fillStyle = '#FFF4E0'; g.fillRect(0, 0, 384, 512);
    g.fillStyle = '#1E8C8A'; g.fillRect(0, 0, 384, 170);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFF4E0';
    g.font = '900 62px "Inter", "Noto Sans", "DejaVu Sans", sans-serif'; g.fillText('ҚЫСҚЫ', 192, 58, 350); g.fillText('КАМП', 192, 124, 350);
    g.fillStyle = '#E8A33C'; g.beginPath(); g.moveTo(60, 300); g.lineTo(150, 205); g.lineTo(200, 262); g.lineTo(245, 225); g.lineTo(325, 300); g.fill();
    for (let i = 0; i < 5; i++) { const y = 345 + i * 32; g.fillStyle = '#FFB52E'; g.beginPath(); g.arc(52, y, 8, 0, 6.3); g.fill(); g.fillStyle = '#4a3a58'; g.fillRect(74, y - 5, 180 + ((i * 53) % 80), 10); }
  });
}
/** woven rug with a ram's-horn border; calm in the middle */
export function rugTex(key: string, w: number, h: number, field: string, band: string, ink: string) {
  return canvasTex(key, w, h, (g, rnd) => {
    g.fillStyle = field; g.fillRect(0, 0, w, h);
    const b = Math.round(h * 0.17);
    g.fillStyle = band; g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h);
    g.strokeStyle = ink; g.lineWidth = Math.max(3, b * 0.09); g.lineCap = 'round';
    const horn = (x: number, y: number, a: number) => {
      g.save(); g.translate(x, y); g.rotate(a);
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, b * 0.3); g.bezierCurveTo(0, -b * 0.3, s * b * 0.5, -b * 0.36, s * b * 0.44, -b * 0.02); g.bezierCurveTo(s * b * 0.4, b * 0.2, s * b * 0.14, b * 0.12, s * b * 0.2, -b * 0.04); g.stroke(); }
      g.restore();
    };
    for (let x = b * 1.5; x < w - b; x += b * 1.15) { horn(x, b * 0.5, 0); horn(x, h - b * 0.5, Math.PI); }
    for (let y = b * 1.5; y < h - b; y += b * 1.15) { horn(b * 0.5, y, -Math.PI / 2); horn(w - b * 0.5, y, Math.PI / 2); }
    for (const [x, y] of [[b * 0.5, b * 0.5], [w - b * 0.5, b * 0.5], [b * 0.5, h - b * 0.5], [w - b * 0.5, h - b * 0.5]]) { g.fillStyle = ink; g.beginPath(); g.moveTo(x - b * 0.3, y); g.lineTo(x, y - b * 0.3); g.lineTo(x + b * 0.3, y); g.lineTo(x, y + b * 0.3); g.fill(); }
    g.strokeRect(b, b, w - 2 * b, h - 2 * b); g.strokeRect(4, 4, w - 8, h - 8);
    for (let i = 0; i < w * h / 22; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,240,220,0.13)' : 'rgba(40,10,50,0.16)'; g.fillRect(rnd() * w, rnd() * h, 3, 2); }
  });
}
export const unlit = (key: string, tex: THREE.Texture, k = 1) => {
  const m = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: k, roughness: 1 });
  m.name = key; return m;
};
