import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, delayRender, continueRender, getInputProps } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import { Scene } from './Scene';
import { FPS, camAt, clamp, prog, shotStart, NARRATION, BUBBLES, EV, V3 } from './cues';
import { castAt } from './cast';

const FONT = 'Inter, "Open Sans", sans-serif';
const KZ = 'ӘәІіҢңҒғҮүҰұҚқӨөҺһ АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЫЭЮЯабвгдежзийклмнопрстуфхцчшщыэюя0123456789«»…—?!,.';

// ---------- text measuring (the same font the page paints with) ----------
let MC: CanvasRenderingContext2D | null = null;
const measure = (txt: string, weight: number, size: number) => { MC ??= document.createElement('canvas').getContext('2d')!; MC.font = `${weight} ${size}px ${FONT}`; return MC.measureText(txt).width; };
const wrap = (words: string[], weight: number, size: number, maxW: number): string[][] => {
  const lines: string[][] = [[]];
  for (const w of words) { const cur = lines[lines.length - 1], test = [...cur, w].join(' '); if (cur.length && measure(test, weight, size) > maxW) lines.push([w]); else cur.push(w); }
  return lines;
};

// ---------- narration: phrase reveal, word by word ----------
const wordTimes = (words: string[], t0: number, t1: number) => {
  const L = words.map((w) => Math.max(2, w.length)), tot = L.reduce((a, b) => a + b, 0), span = 0.7 * (t1 - t0);
  let acc = 0, prev = -9; const out: number[] = [];
  for (let i = 0; i < words.length; i++) { let s = t0 + span * (acc / tot); s = Math.max(s, prev + 0.12); out.push(s); prev = s; acc += L[i]; }
  return out;
};
const Narration: React.FC<{ t: number }> = ({ t }) => {
  const ph = NARRATION.find((p) => t >= p.t0 - 0.001 && t < p.t1 + 0.25 + 0.1);
  if (!ph) return null;
  const words = ph.text.split(/\s+/), st = wordTimes(words, ph.t0, ph.t1);
  let size = 66, lines = wrap(words, 900, size, 960);
  while (lines.length > 2 && size > 46) { size -= 2; lines = wrap(words, 900, size, 960); }
  const clearAt = ph.t1 + 0.25, fade = 1 - clamp((t - clearAt) / 0.1);
  let k = 0;
  return (
    <div style={{ position: 'absolute', left: 60, width: 960, top: 1150, textAlign: 'center', opacity: fade, lineHeight: 1.12 }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ display: 'flex', justifyContent: 'center', gap: size * 0.28, whiteSpace: 'nowrap' }}>
          {ln.map((w) => {
            const i = k++, u = clamp((t - st[i]) * FPS / 2), shown = t >= st[i];
            return <span key={i} style={{
              display: 'inline-block', opacity: shown ? 1 : 0, transform: `scale(${0.9 + 0.1 * u})`, fontFamily: FONT, fontWeight: 900, fontSize: size, color: '#fff',
              WebkitTextStroke: '11px #000', paintOrder: 'stroke fill', textShadow: '0 4px 14px rgba(0,0,0,0.5)',
            }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

// ---------- speech bubbles, anchored on the speaker's head through the frame's own camera ----------
const projCam = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 500);
const project = (t: number, w: V3): [number, number] => {
  const c = camAt(t);
  projCam.position.set(...c.p); projCam.up.set(0, 1, 0); projCam.lookAt(...c.l); projCam.rotateZ(c.r); projCam.fov = c.f; projCam.aspect = 9 / 16; projCam.updateProjectionMatrix(); projCam.updateMatrixWorld();
  const v = new THREE.Vector3(...w).project(projCam);
  return [(v.x + 1) / 2 * 1080, (1 - v.y) / 2 * 1920];
};
const jag = (w: number, h: number, step = 30, amp = 11) => {
  const pts: string[] = []; let k = 0;
  const edge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / step));
    for (let i = 0; i < n; i++) { const u = i / n, o = (k++ % 2 ? amp : -amp * 0.2); pts.push(`${(x0 + (x1 - x0) * u + nx * o).toFixed(1)},${(y0 + (y1 - y0) * u + ny * o).toFixed(1)}`); }
  };
  edge(0, 0, w, 0, 0, -1); edge(w, 0, w, h, 1, 0); edge(w, h, 0, h, 0, 1); edge(0, h, 0, 0, -1, 0);
  return pts.join(' ');
};
const Bubbles: React.FC<{ t: number }> = ({ t }) => {
  const b = BUBBLES.find((x) => t >= x.t0 && t < x.t1);
  if (!b) return null;
  const c = camAt(t), who = castAt(t, c.p).find((a) => a.who === b.who);
  if (!who) return null;
  const shout = b.tone === 'shout';
  const weight = shout ? 900 : 800, size = shout ? 52 : 46, maxTextW = shout ? 640 : 600;
  const lines = wrap(b.text.split(/\s+/), weight, size, maxTextW);
  const tw = Math.max(...lines.map((l) => measure(l.join(' '), weight, size))), lh = size * 1.18, padX = 34, padY = 26;
  const bw = Math.ceil(tw + padX * 2), bh = Math.ceil(lines.length * lh + padY * 2);
  const sc = (who.s ?? 1) / 1.18;
  const [hx, hy] = project(t, [who.pos[0], who.pos[1] + 2.5 * sc, who.pos[2]]);   // just above the top of the head
  const tail = 40;
  let cx = clamp(hx, 60 + bw / 2, 1020 - bw / 2), by = hy - tail;                     // by = bottom of the box
  by = clamp(by, 150 + bh, 900); const top = by - bh;
  const tipX = clamp(hx, cx - bw / 2 + 50, cx + bw / 2 - 50);
  // pop in over 3 frames, out over 3 frames
  const inU = clamp((t - b.t0) * FPS / 3), outU = clamp((b.t1 - t) * FPS / 3), u = Math.min(inU, outU);
  const scale = 0.85 + 0.15 * u;
  const fill = shout ? '#FFF2D8' : '#FFFFFF', ink = '#160C0E', col = shout ? '#A4410E' : '#160C0E';
  const tipY = Math.min(by + tail, hy - 6);
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, opacity: u, transform: `scale(${scale})`, transformOrigin: `${tipX}px ${tipY}px` }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <g transform={`translate(${cx - bw / 2},${top})`}>
          {shout
            ? <polygon points={jag(bw, bh)} fill={fill} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
            : <rect x={0} y={0} width={bw} height={bh} rx={26} ry={26} fill={fill} stroke={ink} strokeWidth={5} />}
        </g>
        <polygon points={`${tipX - 22},${by - 3} ${tipX + 22},${by - 3} ${tipX},${tipY}`} fill={fill} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
        <rect x={tipX - 19} y={by - 8} width={38} height={9} fill={fill} />
      </svg>
      <div style={{ position: 'absolute', left: cx - bw / 2, top, width: bw, height: bh, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
        {lines.map((l, i) => <div key={i} style={{ fontFamily: FONT, fontWeight: weight, fontSize: size, lineHeight: `${lh}px`, color: col, whiteSpace: 'nowrap' }}>{l.join(' ')}</div>)}
      </div>
    </div>
  );
};

// ---------- the S4 white flash ----------
const Flash: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = EV.flash, pk = EV.impact + 0.01;
  const o = t < a ? 0 : t < pk ? prog(t, a, pk) : 1 - prog(t, pk, b);
  if (o <= 0.002) return null;
  return <AbsoluteFill style={{ backgroundColor: '#fff', opacity: clamp(o) }} />;
};

// white comic speed lines when the camera moves fast
const SpeedLines: React.FC<{ t: number }> = ({ t }) => {
  if (shotStart(t) !== shotStart(t + 1 / FPS) || shotStart(t) !== shotStart(t - 1 / FPS)) return null;
  const a = camAt(t), b = camAt(t + 1 / FPS);
  const v = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]) * FPS;
  const o = clamp((v - 8) / 6) * 0.4;
  if (o <= 0.01) return null;
  const lines = Array.from({ length: 28 }, (_, i) => {
    const an = (i / 28) * Math.PI * 2 + Math.sin(i * 7.3) * 0.1;
    const r0 = 560 + ((i * 97 + Math.floor(t * 20) * 31) % 200), len = 260 + ((i * 53) % 220);
    return <line key={i} x1={540 + Math.cos(an) * r0} y1={960 + Math.sin(an) * r0 * 1.4} x2={540 + Math.cos(an) * (r0 + len)} y2={960 + Math.sin(an) * (r0 + len) * 1.4} stroke="white" strokeWidth={6 + (i % 3) * 3} strokeLinecap="round" />;
  });
  return <svg width={1080} height={1920} style={{ position: 'absolute', opacity: o }}>{lines}</svg>;
};

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([900, 800, 700].map((w) => document.fonts.load(`${w} 40px Inter`, KZ))).catch(() => null).then(() => document.fonts.ready).then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  const props = getInputProps() as { noCaptions?: boolean; noAudio?: boolean };
  return (
    <AbsoluteFill style={{ backgroundColor: '#10141c' }}>
      {ready && (
        <ThreeCanvas width={1080} height={1920} dpr={1} gl={{ antialias: false, preserveDrawingBuffer: true }} camera={{ fov: 40, position: [0, 2, 6] }} shadows>
          <Scene t={t} frame={frame} />
        </ThreeCanvas>
      )}
      {ready && <SpeedLines t={t} />}
      {ready && !props.noCaptions && <Bubbles t={t} />}
      {ready && !props.noCaptions && <Narration t={t} />}
      <Flash t={t} />
      {!props.noAudio && <Audio src={staticFile('mix.wav')} />}
    </AbsoluteFill>
  );
};
