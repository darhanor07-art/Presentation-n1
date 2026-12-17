// The phone insert of S6: a 3D phone (rounded box 0.072 x 0.152 x 0.008, black glass, thin metal rim, camera bump) in a big mitten in front of
// the lens. The screen is an emissive canvas drawn per frame: the dial pad with «1» «10» «103» typed on events.taps (a ripple on the pressed
// key), then at callPress the call screen «103 / Жедел жәрдем / Қоңырау шалынуда…» with a timer. The screen is also a fill light (Scene).
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { EV, V3, S6_P, S6_DIR, FPS, clamp, ease } from './cues';
import { liveTex } from './draw';

const PW = 0.072, PH = 0.152, PD = 0.008;
export const PHONE_DIST = 0.4;
export const phonePos = (): V3 => [S6_P[0] + S6_DIR[0] * PHONE_DIST, S6_P[1] + S6_DIR[1] * PHONE_DIST, S6_P[2] + S6_DIR[2] * PHONE_DIST];
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const KEYS = [['1', 0, 0], ['2', 1, 0], ['3', 2, 0], ['4', 0, 1], ['5', 1, 1], ['6', 2, 1], ['7', 0, 2], ['8', 1, 2], ['9', 2, 2], ['*', 0, 3], ['0', 1, 3], ['#', 2, 3]] as [string, number, number][];
const SW = 304, SH = 640;
// the key centre on the screen texture
const keyXY = (c: number, r: number): [number, number] => [SW * (0.2 + 0.3 * c), SH * 0.4 + r * 86];
const tapState = (t: number) => {
  const taps = EV.taps; let n = 0; for (const x of taps) if (t >= x) n++;
  return { n, last: n > 0 ? taps[n - 1] : -9, digits: ['1', '10', '103'][Math.max(0, n - 1)] ?? '' };
};
export const screenTex = (t: number) => {
  const { n, last, digits } = tapState(t);
  const call = t >= EV.callPress;
  const ph = Math.floor((t - last) * FPS), key = call ? 'call' + (t >= 13.3 ? 1 : 0) + Math.min(8, Math.floor((t - EV.callPress) * FPS / 3)) : 'dial' + n + '_' + Math.min(12, ph) + (t >= EV.callPress - 0.3 ? 'c' + Math.floor((t - EV.callPress + 0.3) * FPS / 3) : '');
  return liveTex('phone_' + key, SW, SH, (g) => {
    const f = 'Inter, sans-serif';
    if (call) {
      const gr = g.createLinearGradient(0, 0, 0, SH); gr.addColorStop(0, '#1C2A44'); gr.addColorStop(1, '#0B111C'); g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
      g.textAlign = 'center'; g.fillStyle = '#FFFFFF'; g.font = `900 132px ${f}`; g.fillText('103', SW / 2, 230);
      g.font = `800 36px ${f}`; g.fillText('Жедел жәрдем', SW / 2, 296);
      g.fillStyle = '#9FD8FF'; g.font = `700 28px ${f}`; g.fillText('Қоңырау шалынуда…', SW / 2, 350);
      g.fillStyle = '#C8D4E8'; g.font = `700 30px ${f}`; g.fillText(t >= 13.3 ? '00:01' : '00:00', SW / 2, 400);
      g.fillStyle = '#1F8A5A'; g.beginPath(); g.arc(SW / 2, 500, 0, 0, 7); g.fill();
      g.fillStyle = '#E23B3B'; g.beginPath(); g.arc(SW / 2, 540, 44, 0, 7); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(SW / 2 - 18, 546); g.quadraticCurveTo(SW / 2, 530, SW / 2 + 18, 546); g.stroke();
      return;
    }
    g.fillStyle = '#0E1218'; g.fillRect(0, 0, SW, SH);
    g.textAlign = 'left'; g.fillStyle = '#6E7B90'; g.font = `700 22px ${f}`; g.fillText('Телефон', 22, 38);
    g.textAlign = 'center'; g.fillStyle = '#FFFFFF'; g.font = `900 ${digits.length > 2 ? 104 : 120}px ${f}`; g.fillText(digits, SW / 2, 190);
    g.fillStyle = '#2A3140'; g.fillRect(SW * 0.12, 214, SW * 0.76, 3);
    for (const [lab, c, r] of KEYS) {
      const [x, y] = keyXY(c, r), pressed = n > 0 && lab === ['1', '0', '3'][n - 1];
      g.fillStyle = pressed && ph < 5 ? '#3A5C8C' : '#222833'; g.beginPath(); g.arc(x, y, 38, 0, 7); g.fill();
      if (pressed && ph >= 0 && ph < 9) { const u = ph / 9; g.strokeStyle = `rgba(159,216,255,${1 - u})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 38 + u * 24, 0, 7); g.stroke(); }
      g.fillStyle = '#F2F5FA'; g.font = `800 44px ${f}`; g.fillText(lab, x, y + 15);
    }
    // the green call button
    const cp = t >= EV.callPress - 0.25 && t < EV.callPress ? 1 : 0;
    g.fillStyle = cp ? '#6EE8A0' : '#2EB872'; g.beginPath(); g.arc(SW / 2, SH * 0.4 + 4 * 86 + 6, 40, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(SW / 2 - 16, SH * 0.4 + 4 * 86 + 18); g.quadraticCurveTo(SW / 2, SH * 0.4 + 4 * 86 - 4, SW / 2 + 16, SH * 0.4 + 4 * 86 + 18); g.stroke();
  });
};
// the big mitten (dark rounded shapes, the cards' line colour and outline style, painted on planes)
let MIT: THREE.Texture | null = null, THUMB: THREE.Texture | null = null;
const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const LINE = '#160C0E';
const mitTex = () => MIT ??= paint(512, 640, (g) => {
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = LINE; g.lineWidth = 12;
  // the sleeve (navy puffer with quilt lines and a ribbed cuff) rising from the bottom, the palm blob behind the phone, four finger tips at the right edge
  g.fillStyle = '#2A3346'; rr(g, 180, 380, 250, 270, 40); g.fill(); g.stroke();
  g.lineWidth = 6; for (const y of [450, 520, 590]) { g.beginPath(); g.moveTo(190, y); g.lineTo(420, y); g.stroke(); }
  g.lineWidth = 12; g.fillStyle = '#17161B'; rr(g, 170, 350, 270, 60, 26); g.fill(); g.stroke();
  g.fillStyle = '#1B1A22'; g.beginPath(); g.moveTo(140, 330); g.bezierCurveTo(110, 200, 130, 90, 220, 70); g.lineTo(380, 70); g.bezierCurveTo(470, 90, 500, 220, 450, 360); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1B1A22'; for (const y of [120, 190, 260, 330]) { g.beginPath(); g.ellipse(458, y, 38, 30, 0, 0, 7); g.fill(); g.stroke(); }
});
const thumbTex = () => THUMB ??= paint(192, 288, (g) => {
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = LINE; g.lineWidth = 12; g.fillStyle = '#1B1A22';
  g.beginPath(); g.moveTo(60, 288); g.bezierCurveTo(40, 200, 50, 90, 96, 30); g.bezierCurveTo(130, 6, 170, 40, 160, 100); g.bezierCurveTo(158, 180, 150, 240, 170, 288); g.closePath(); g.fill(); g.stroke();
  g.lineWidth = 7; g.beginPath(); g.moveTo(80, 60); g.quadraticCurveTo(110, 40, 140, 66); g.stroke();
});
export const Phone: React.FC<{ t: number }> = ({ t }) => {
  const geo = useMemo(() => {
    const sh = new THREE.Shape(), w = PW / 2, h = PH / 2, r = 0.011;
    sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
    return new THREE.ExtrudeGeometry(sh, { depth: PD, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 6 });
  }, []);
  const body = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0C0D10', roughness: 0.25, metalness: 0.4 }), []);
  const rim = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7C828C', roughness: 0.3, metalness: 0.9 }), []);
  const p = phonePos();
  // the phone faces the lens; a slight tilt so it reads as held
  const yaw = Math.atan2(-S6_DIR[0], -S6_DIR[2]), tilt = 0.14, tap = (() => { let k = 0; for (const x of EV.taps) { const u = (t - x) / 0.12; if (u >= 0 && u < 1) k = Math.sin(u * Math.PI); } return k; })();
  const { n } = tapState(t), pressed = n > 0 && t < EV.callPress ? ['1', '0', '3'][n - 1] : t >= EV.callPress - 0.25 && t < EV.callPress ? 'call' : '';
  const [kc, kr] = pressed === 'call' ? [1, 4] : (KEYS.find((k) => k[0] === pressed) ?? ['', 1, 3]).slice(1) as [number, number];
  const [kx, ky] = pressed === 'call' ? [SW / 2, SH * 0.4 + 4 * 86 + 6] : keyXY(kc, kr);
  const thumbX = (kx / SW - 0.5) * PW, thumbY = (0.5 - ky / SH) * PH;
  const tex = screenTex(t);
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      <group rotation={[-tilt, 0, 0.05]}>
        <mesh geometry={geo} material={body} position={[0, 0, -PD]} userData={{ auditSkip: true }} />
        <mesh position={[0, 0, 0.0022]} userData={{ auditSkip: true }}><planeGeometry args={[PW - 0.004, PH - 0.006]} /><meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(1.5, 1.5, 1.5)} /></mesh>
        <mesh position={[0, 0, -PD / 2]} scale={[1.02, 1.01, 0.34]} geometry={geo} material={rim} userData={{ auditSkip: true }} />
        {/* the big mitten: palm behind the phone, sleeve below, the thumb pressing the key */}
        <mesh position={[0.006, -0.03, -PD - 0.003]} userData={{ auditSkip: true }}><planeGeometry args={[0.2, 0.25]} /><meshBasicMaterial map={mitTex()} alphaTest={0.4} toneMapped={false} color={new THREE.Color(0.5, 0.52, 0.6)} /></mesh>
        <mesh position={[thumbX + 0.004, thumbY - 0.034 + 0.003 * tap, 0.004 + 0.006 * (1 - tap)]} rotation={[0, 0, -0.18]} userData={{ auditSkip: true }}><planeGeometry args={[0.052, 0.078]} /><meshBasicMaterial map={thumbTex()} alphaTest={0.4} toneMapped={false} color={new THREE.Color(0.5, 0.52, 0.6)} /></mesh>
      </group>
    </group>
  );
};
void clamp; void ease;
