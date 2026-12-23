// Painted surfaces of the bedroom: wall stencil, the Kazakh rug, the bed cover, the night outside, poster and calendar.
import * as THREE from 'three';
import { canvasTex, mat } from '../lib/tex';

type G = CanvasRenderingContext2D;
type R = () => number;

/** a qoshqar muyiz (ram's horn): a stem that splits into two curls; base at (0,0), grows toward -y, size s */
export function horn(g: G, x: number, y: number, s: number, rot: number, col: string, lw = 0.15) {
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = col; g.lineWidth = s * lw; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(k * s * 0.05, 0); g.lineTo(k * s * 0.05, -s * 0.34);
    g.bezierCurveTo(k * s * 0.08, -s * 0.86, k * s * 0.74, -s * 0.9, k * s * 0.72, -s * 0.46);
    g.bezierCurveTo(k * s * 0.7, -s * 0.12, k * s * 0.28, -s * 0.16, k * s * 0.32, -s * 0.42);
    g.bezierCurveTo(k * s * 0.34, -s * 0.56, k * s * 0.5, -s * 0.56, k * s * 0.5, -s * 0.44);
    g.stroke();
  }
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -s * 1.02); g.lineTo(s * 0.11, -s * 0.84); g.lineTo(0, -s * 0.66); g.lineTo(-s * 0.11, -s * 0.84); g.fill();
  g.restore();
}

const speck = (g: G, w: number, h: number, rnd: R, n: number, size: number, a: number) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(255,244,224,${a})` : `rgba(50,16,52,${a})`;
    g.fillRect(rnd() * w, rnd() * h, size * (0.5 + rnd()), size * (0.5 + rnd()));
  }
};

export function wallMat(): THREE.MeshStandardMaterial {
  const map = canvasTex('room:wall', 512, 512, (g, rnd) => {
    g.fillStyle = '#e2925c'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 30 + rnd() * 80;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        const c = i % 2 ? '255,214,170' : '120,40,60';
        gr.addColorStop(0, `rgba(${c},0.10)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
    // a quiet stencil of horns and diamonds
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128 + (j % 2) * 64 + 32, y = j * 128 + 80;
      horn(g, x, y, 34, 0, 'rgba(255,221,178,0.20)', 0.13); horn(g, x, y, 20, Math.PI, 'rgba(255,221,178,0.16)', 0.14);
      g.fillStyle = 'rgba(110,34,52,0.18)'; g.beginPath(); g.moveTo(x + 64, y - 16); g.lineTo(x + 71, y - 6); g.lineTo(x + 64, y + 4); g.lineTo(x + 57, y - 6); g.fill();
    }
    speck(g, 512, 512, rnd, 5000, 2, 0.08);
  });
  map.repeat.set(1 / 0.9, 1 / 0.9);
  return mat('room:wallm', { map, rough: 0.92, bump: map, bumpScale: 0.6 });
}

/** the rug: 2.6 x 1.7 m on one 2048 canvas */
export function rugMat(): THREE.MeshStandardMaterial {
  const W = 2048, H = 1340;
  const map = canvasTex('room:rug', W, H, (g, rnd) => {
    const TERRA = '#b5472f', CREAM = '#f1e2c4', NAVY = '#24305c', MUST = '#e3a23a';
    const rect = (i: number, c: string) => { g.fillStyle = c; g.fillRect(i, i, W - i * 2, H - i * 2); };
    rect(0, TERRA); rect(14, NAVY);
    // triangles
    rect(20, CREAM);
    const tri = 34;
    for (const [len, ox, oy, rot] of [[W - 40, 20, 20, 0], [H - 40, W - 20, 20, Math.PI / 2], [W - 40, W - 20, H - 20, Math.PI], [H - 40, 20, H - 20, -Math.PI / 2]] as number[][]) {
      g.save(); g.translate(ox, oy); g.rotate(rot);
      const n = Math.round(len / tri), t = len / n;
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? NAVY : TERRA; g.beginPath(); g.moveTo(i * t, 0); g.lineTo((i + 1) * t, 0); g.lineTo((i + 0.5) * t, 28); g.fill(); }
      g.restore();
    }
    rect(50, NAVY); rect(58, MUST); rect(64, TERRA);
    // main border of horns, alternating
    const mid = 64 + 52;
    for (const [len, ox, oy, rot] of [[W, 0, 0, 0], [H, W, 0, Math.PI / 2], [W, W, H, Math.PI], [H, 0, H, -Math.PI / 2]] as number[][]) {
      g.save(); g.translate(ox, oy); g.rotate(rot);
      const a = mid + 70, b = len - mid - 70, n = Math.max(1, Math.round((b - a) / 112)), t = (b - a) / n;
      for (let i = 0; i <= n; i++) {
        const x = a + i * t, up = i % 2 === 0;
        horn(g, x, up ? mid + 44 : mid - 44, 80, up ? 0 : Math.PI, NAVY, 0.25);
        horn(g, x, up ? mid + 44 : mid - 44, 80, up ? 0 : Math.PI, up ? CREAM : MUST, 0.13);
      }
      g.restore();
    }
    for (const [cx, cy] of [[mid, mid], [W - mid, mid], [W - mid, H - mid], [mid, H - mid]]) {
      g.fillStyle = NAVY; g.fillRect(cx - 52, cy - 52, 104, 104); g.fillStyle = MUST; g.fillRect(cx - 46, cy - 46, 92, 92); g.fillStyle = NAVY; g.fillRect(cx - 42, cy - 42, 84, 84);
      for (let k = 0; k < 4; k++) horn(g, cx, cy, 40, k * Math.PI / 2 + Math.PI / 4, CREAM, 0.17);
    }
    rect(168, NAVY); rect(176, CREAM); rect(182, MUST); rect(189, '#bb9c74');
    // the calm field: a very faint medallion and corner horns
    const f = 189;
    g.save(); g.globalAlpha = 0.1;
    g.translate(W / 2, H / 2);
    g.strokeStyle = TERRA; g.lineWidth = 10;
    for (const r of [250, 300]) { g.beginPath(); g.moveTo(-r * 1.6, 0); g.lineTo(0, -r); g.lineTo(r * 1.6, 0); g.lineTo(0, r); g.closePath(); g.stroke(); }
    for (let k = 0; k < 4; k++) horn(g, 0, 0, 170, k * Math.PI / 2, TERRA, 0.13);
    g.restore();
    g.save(); g.globalAlpha = 0.32;
    horn(g, f + 24, f + 24, 90, Math.PI * 0.75, TERRA); horn(g, W - f - 24, f + 24, 90, -Math.PI * 0.75, TERRA);
    horn(g, f + 24, H - f - 24, 90, Math.PI * 0.25, TERRA); horn(g, W - f - 24, H - f - 24, 90, -Math.PI * 0.25, TERRA);
    g.restore();
    // woven pile
    for (let y = 0; y < H; y += 5) { g.fillStyle = `rgba(70,28,50,${0.04 + rnd() * 0.05})`; g.fillRect(0, y, W, 1.5); }
    for (let i = 0; i < 60000; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,246,228,0.17)' : 'rgba(60,20,50,0.12)';
      g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 2, 3 + rnd() * 4);
    }
  });
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bump = canvasTex('room:pile', 512, 512, (g, rnd) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const v = rnd() * 255 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 1.5 + rnd() * 2, 0, 7); g.fill(); }
  }, { srgb: false, repeat: [6, 4] });
  return mat('room:rugm', { map, bump, bumpScale: 1.6, rough: 0.97 });
}

/** the woven bed cover; u along the bed, v from the wall side to the hem */
export function coverMat(): THREE.MeshStandardMaterial {
  const W = 1024, H = 768;
  const map = canvasTex('room:cover', W, H, (g, rnd) => {
    g.fillStyle = '#2f7f82'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 6) { g.fillStyle = `rgba(${y % 12 ? '255,240,215' : '30,14,60'},0.10)`; g.fillRect(0, y, W, 3); }
    for (let x = 0; x < W; x += 6) { g.fillStyle = `rgba(${x % 12 ? '255,240,215' : '30,14,60'},0.07)`; g.fillRect(x, 0, 3, H); }
    const band = (x: number, w: number, c: string) => { g.fillStyle = c; g.fillRect(x, 0, w, H); };
    for (const s of [0, 1]) {
      const X = (x: number, w: number) => s ? W - x - w : x;
      band(X(70, 10), 10, '#f1e2c4'); band(X(90, 4), 4, '#e3a23a'); band(X(104, 44), 44, '#1f5a68'); band(X(158, 4), 4, '#e3a23a'); band(X(172, 10), 10, '#f1e2c4');
      for (let y = 20; y < H; y += 48) { g.fillStyle = '#f1e2c4'; const cx = X(104, 44) + 22; g.beginPath(); g.moveTo(cx, y - 17); g.lineTo(cx + 15, y); g.lineTo(cx, y + 17); g.lineTo(cx - 15, y); g.fill(); g.fillStyle = '#c0553a'; g.fillRect(cx - 4, y - 4, 8, 8); }
    }
    for (let i = 0; i < 14000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,240,215,0.10)' : 'rgba(26,10,56,0.10)'; g.fillRect(rnd() * W, rnd() * H, 5, 3); }
  });
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bump = canvasTex('room:weave', 256, 256, g => {
    for (let y = 0; y < 256; y += 8) for (let x = 0; x < 256; x += 8) { g.fillStyle = (x + y) % 16 ? '#b0b0b0' : '#606060'; g.fillRect(x, y, 8, 8); g.fillStyle = '#e0e0e0'; g.fillRect(x + 2, y + 2, 4, 4); }
  }, { srgb: false, repeat: [9, 7] });
  return mat('room:coverm', { map, bump, bumpScale: 1.4, rough: 0.95, side: THREE.DoubleSide });
}

/** the night outside the window (emissive) */
export function skyMat(): THREE.MeshStandardMaterial {
  const map = canvasTex('room:sky', 1024, 768, (g, rnd) => {
    const gr = g.createLinearGradient(0, 0, 0, 768);
    gr.addColorStop(0, '#141a52'); gr.addColorStop(0.55, '#35459c'); gr.addColorStop(1, '#6d67b8');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(230,238,255,${0.3 + rnd() * 0.7})`; g.fillRect(rnd() * 1024, rnd() * 360, 2.2, 2.2); }
    g.fillStyle = '#eef2ff'; g.beginPath(); g.arc(640, 300, 34, 0, 7); g.fill();
    // mountains
    for (const [base, amp, col, cap] of [[480, 120, '#38407f', '#aab6ee'], [545, 80, '#2a2f68', '#7f8ad0']] as [number, number, string, string][]) {
      const pts: [number, number][] = [];
      for (let x = -60; x <= 1090; x += 115) pts.push([x + rnd() * 50, base - (pts.length % 2 ? amp * (0.6 + rnd() * 0.5) : rnd() * 20)]);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 768); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(1024, 768); g.fill();
      for (let i = 1; i < pts.length; i += 2) {
        const [x, y] = pts[i]; g.fillStyle = cap; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40, y + 34); g.lineTo(x + 18, y + 26); g.lineTo(x + 4, y + 44); g.lineTo(x - 16, y + 24); g.lineTo(x - 36, y + 32); g.fill();
      }
    }
    // far houses with lit windows
    for (let i = 0; i < 9; i++) {
      const x = i * 118 + rnd() * 40 - 20, w = 70 + rnd() * 50, h = 70 + rnd() * 130, y = 700 - h;
      g.fillStyle = '#1c1c4a'; g.fillRect(x, y, w, h + 80);
      g.fillStyle = '#dfe6ff'; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + w / 2, y - 24); g.lineTo(x + w + 6, y); g.fill();
      for (let wy = y + 14; wy < 700; wy += 30) for (let wx = x + 10; wx < x + w - 14; wx += 24) if (rnd() < 0.42) {
        g.fillStyle = rnd() < 0.8 ? '#ffc66e' : '#ffe9b8'; g.fillRect(wx, wy, 11, 15);
      }
    }
    // spruces and snow
    for (let i = 0; i < 16; i++) {
      const x = rnd() * 1024, h = 90 + rnd() * 110, y = 740;
      for (let k = 0; k < 4; k++) {
        const yy = y - k * h * 0.2, w = h * 0.3 * (1 - k * 0.18);
        g.fillStyle = '#14163c'; g.beginPath(); g.moveTo(x, yy - h * 0.4); g.lineTo(x + w, yy); g.lineTo(x - w, yy); g.fill();
        g.fillStyle = '#b9c4f4'; g.beginPath(); g.moveTo(x, yy - h * 0.4); g.lineTo(x + w * 0.4, yy - h * 0.22); g.lineTo(x - w * 0.4, yy - h * 0.22); g.fill();
      }
    }
    g.fillStyle = '#c9d2fa'; g.beginPath(); g.moveTo(0, 768);
    for (let x = 0; x <= 1024; x += 64) g.lineTo(x, 725 + Math.sin(x * 0.011) * 14);
    g.lineTo(1024, 768); g.fill();
  });
  return mat('room:skym', { color: '#000000', emiMap: map, emi: 0.95, rough: 1 });
}

export function posterMat(): THREE.MeshStandardMaterial {
  const map = canvasTex('room:poster', 512, 720, (g, rnd) => {
    g.fillStyle = '#f4e6c8'; g.fillRect(0, 0, 512, 720);
    g.fillStyle = '#1e8c8a'; g.fillRect(30, 30, 452, 660);
    g.save(); g.beginPath(); g.rect(30, 30, 452, 660); g.clip();
    for (const [c, o, w] of [['#e8a33c', 0, 60], ['#f4e6c8', 80, 26], ['#c0502f', 124, 60]] as [string, number, number][]) {
      g.fillStyle = c; g.beginPath(); g.moveTo(0, 520 + o); g.lineTo(520, 250 + o); g.lineTo(520, 250 + o + w); g.lineTo(0, 520 + o + w); g.fill();
    }
    g.strokeStyle = 'rgba(244,230,200,0.6)'; g.lineWidth = 7; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(60 + i * 18, 420 - i * 34); g.lineTo(150 + i * 14, 370 - i * 34); g.stroke(); }
    g.restore();
    const cx = 300, cy = 270, R = 140;
    g.fillStyle = 'rgba(27,18,34,0.3)'; g.beginPath(); g.arc(cx + 12, cy + 16, R, 0, 7); g.fill();
    g.fillStyle = '#fff6e4'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.save(); g.clip();
    const pent = (x: number, y: number, r: number, a: number) => { g.fillStyle = '#1b1222'; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(x + Math.cos(a + i * 1.2566) * r, y + Math.sin(a + i * 1.2566) * r); g.fill(); };
    pent(cx, cy, 46, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * 1.2566; pent(cx + Math.cos(a) * 126, cy + Math.sin(a) * 126, 36, a + Math.PI);
      g.strokeStyle = '#1b1222'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46); g.lineTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); g.stroke();
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); g.lineTo(cx + Math.cos(a + 0.628) * 140, cy + Math.sin(a + 0.628) * 140); g.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92); g.lineTo(cx + Math.cos(a - 0.628) * 140, cy + Math.sin(a - 0.628) * 140); g.stroke();
    }
    const sh = g.createRadialGradient(cx - 50, cy - 60, 20, cx, cy, R); sh.addColorStop(0, 'rgba(255,255,255,0.25)'); sh.addColorStop(1, 'rgba(70,40,120,0.4)');
    g.fillStyle = sh; g.fillRect(cx - R, cy - R, R * 2, R * 2); g.restore();
    g.fillStyle = '#f4e6c8'; for (let i = 0; i < 3; i++) { const x = 90 + i * 40; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 7 : 17; g.lineTo(x + Math.cos(a) * r, 80 + Math.sin(a) * r); } g.fill(); }
    speck(g, 512, 720, rnd, 2500, 2, 0.08);
  });
  return mat('room:posterm', { map, rough: 0.7 });
}

export function calendarMat(): THREE.MeshStandardMaterial {
  const map = canvasTex('room:cal', 256, 384, g => {
    g.fillStyle = '#fbf1dc'; g.fillRect(0, 0, 256, 384);
    g.fillStyle = '#5663b8'; g.fillRect(14, 14, 228, 150);
    g.fillStyle = '#e8ecff'; g.beginPath(); g.moveTo(14, 164); g.lineTo(88, 62); g.lineTo(130, 112); g.lineTo(178, 46); g.lineTo(242, 164); g.fill();
    g.fillStyle = '#ffc66e'; g.beginPath(); g.arc(60, 50, 16, 0, 7); g.fill();
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
      g.fillStyle = i > 4 ? '#e59a7a' : '#c9bfd2'; g.beginPath(); g.roundRect(18 + i * 32, 190 + j * 35, 24, 24, 5); g.fill();
    }
    g.strokeStyle = '#c0502f'; g.lineWidth = 5; g.beginPath(); g.arc(18 + 2 * 32 + 12, 190 + 2 * 35 + 12, 19, 0, 7); g.stroke();
  });
  return mat('room:calm', { map, rough: 0.8 });
}
