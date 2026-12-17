// The cast lineup: every character of «Жан сезеді», painted straight from draw.ts (the same painter the film uses), with the
// poses and props the choreography needs. Render: node tools/stills.mjs lineup 0 with COMP=Lineup  (or: npx remotion still src/index.ts Lineup out/lineup.jpg)
// 'TrembleCheck' shows three consecutive shiver frames (1/30 s apart) of the witness and the three laid over each other,
// so the head, the torso and the hands can be seen to move while the feet stay put.
import React, { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, delayRender, continueRender } from 'remotion';
import '@fontsource/inter/700.css';
import '@fontsource/inter/900.css';
import { drawChar, setLook, CharSpec } from './draw';
import { W, C, Wo, O, P1, P2, R, M1, M2, Z, D, MOODS, POSES, SCALE, Z_SCALE } from './chars';

const FONT = 'Inter, sans-serif';
const INK = '#2a221a', SOFT = '#6a5a48';
const mood = (b: CharSpec, m: string, extra: Partial<CharSpec> = {}): CharSpec => ({ ...b, ...MOODS[m], ...extra });

// a card is painted in its body space: x -8..264, y -40..452 (hats and hoods fit; the soles sit at y 432)
const RX = 8, RY = -40, RW = 240, RH = 492, FEET_Y = 432;
type Item = { spec: CharSpec; name: string; sub: string; x: number; scale: number; flip?: boolean };

const Card: React.FC<{ it: Item; baseline: number; ready: boolean }> = ({ it, baseline, ready }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const S = it.scale, w = RW * S, h = RH * S, top = baseline - (FEET_Y - RY) * S;
  useEffect(() => {
    if (!ready || !ref.current) return;
    setLook('locked', false);
    const g = ref.current.getContext('2d')!;
    g.clearRect(0, 0, w * 2, h * 2); g.save(); g.scale(2 * S, 2 * S); g.translate(-RX, -RY);
    drawChar(g, it.spec); g.restore();
  }, [ready]);
  return (
    <div style={{ position: 'absolute', left: it.x, top: 0, width: w, textAlign: 'center', fontFamily: FONT, color: INK }}>
      <canvas ref={ref} width={w * 2} height={h * 2} style={{ position: 'absolute', left: 0, top, width: w, height: h }} />
      <div style={{ position: 'absolute', left: 0, top: baseline + 12, width: w, fontWeight: 900, fontSize: 21, whiteSpace: 'nowrap' }}>{it.name}</div>
      <div style={{ position: 'absolute', left: -16, top: baseline + 38, width: w + 32, fontWeight: 700, fontSize: 14, color: SOFT, whiteSpace: 'nowrap' }}>{it.sub}</div>
    </div>
  );
};

const useReady = () => {
  const [h] = useState(() => delayRender('fonts'));
  const [ready, set] = useState(false);
  useEffect(() => {
    const txt = 'ЕРЛАН НҰРЛАН АЙГҮЛ СЕРІК АТА ӘЗІРЕЙІЛ ДЕНЕ ПОЛИЦИЯ Жан сезеді';
    Promise.all([document.fonts.load('900 21px Inter', txt), document.fonts.load('700 14px Inter', txt)]).then(() => document.fonts.ready).then(() => {
      set(true); requestAnimationFrame(() => requestAnimationFrame(() => continueRender(h)));
    });
  }, [h]);
  return ready;
};

const row = (xs: Omit<Item, 'x'>[], x0: number, gap: number): Item[] => { let x = x0; return xs.map((it) => { const w = RW * it.scale; const o = { ...it, x }; x += w + gap; return o; }); };

export const Lineup: React.FC = () => {
  const ready = useReady();
  const s1 = 0.615, s2 = 0.88, sz = s1 * (Z_SCALE / SCALE);
  // row 1: everybody in the default mood; the hooded figure at 1.5 x a person (Z_SCALE / SCALE), the deceased seen from behind
  const r1 = row([
    { spec: mood(W, 'alarm'), name: 'ЕРЛАН · W', sub: 'witness, hero · alarm', scale: s1 },
    { spec: mood(C, 'worried'), name: 'НҰРЛАН · C', sub: 'caller · worried', scale: s1 },
    { spec: mood(Wo, 'alarm'), name: 'АЙГҮЛ · Wo', sub: 'woman · alarm', scale: s1 },
    { spec: mood(O, 'defeated'), name: 'СЕРІК АТА · O', sub: 'old man · defeated', scale: s1 },
    { spec: mood(P1, 'calm'), name: 'P1', sub: 'sergeant · calm', scale: s1 },
    { spec: mood(P2, 'focused'), name: 'P2', sub: 'officer · focused', scale: s1 },
    { spec: mood(R, 'fear'), name: 'ROOKIE · R', sub: 'young cop · fear', scale: s1 },
    { spec: mood(M1, 'calm'), name: 'M1', sub: 'paramedic · calm', scale: s1 },
    { spec: mood(M2, 'tender'), name: 'M2', sub: 'paramedic · tender', scale: s1 },
    { spec: D, name: 'ДЕНЕ · D', sub: 'lying, from behind', scale: s1 },
    { spec: Z, name: 'ӘЗІРЕЙІЛ · Z', sub: 'no face · 1.5 x', scale: sz },
  ], 14, 6);
  // row 2: the signature and test poses
  const r2 = row([
    { spec: mood(W, 'fear', { tremble: 1, tremT: 0.1 }), name: 'W fear', sub: 'tremble 1 (shiver)', scale: s2 },
    { spec: mood(W, 'plead'), name: 'W plead', sub: 'ring eyes, open mouth', scale: s2 },
    { spec: mood(W, 'focused', { ...POSES.fist }), name: 'W fistR', sub: 'clenched right fist', scale: s2 },
    { spec: mood(Wo, 'shock', { ...POSES.handMouth }), name: 'Wo shock', sub: 'handMouth', scale: s2 },
    { spec: mood(C, 'worried', { ...POSES.phoneEar }), name: 'C phone', sub: 'phoneEar + prop phone', scale: s2 },
    { spec: mood(P2, 'focused', { ...POSES.write }), name: 'P2 notes', sub: 'notepad + pen', scale: s2 },
    { spec: mood(M2, 'tender', { ...POSES.carry }), name: 'M2 sheet', sub: 'sheetFolded', scale: s2 },
    { spec: Z, name: 'Z', sub: 'void hood · fading hem', scale: s2 * 1.18 },
  ], 14, 4);
  return (
    <AbsoluteFill style={{ background: '#EFE6D6' }}>
      <div style={{ position: 'absolute', left: 24, top: 14, fontFamily: FONT, fontWeight: 900, fontSize: 30, color: INK }}>«Жан сезеді» · the cast <span style={{ fontWeight: 700, fontSize: 16, color: SOFT }}>  line #160C0E · head #FCF9F4 · one body plan, costume changes only</span></div>
      {r1.map((it) => <Card key={it.name} it={it} baseline={512} ready={ready} />)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 606, height: 2, background: '#d9ccb4' }} />
      {r2.map((it) => <Card key={it.name} it={it} baseline={1128} ready={ready} />)}
      <Palette />
    </AbsoluteFill>
  );
};

// the colour card of every character: the exact hexes the specs use
const Palette: React.FC = () => {
  const rows: [string, CharSpec, (string | undefined)[]][] = [
    ['W', W, [W.coat, W.trousers]], ['C', C, [C.coat, C.trousers, C.hatCol]], ['Wo', Wo, [Wo.coat, Wo.accent, Wo.hairCol]], ['O', O, [O.coat, O.hatCol, O.accent]],
    ['P1/P2/R', P1, [P1.coat, P1.accent, P1.hatCol]], ['M1/M2', M1, [M1.coat, M1.accent, M1.trousers]], ['Z', Z, [Z.coat, '#05030A']], ['D', D, [D.coat]],
  ];
  return (
    <div style={{ position: 'absolute', left: 24, top: 1228, right: 24, display: 'flex', flexWrap: 'wrap', gap: '18px 34px', fontFamily: FONT }}>
      {rows.map(([n, , cols]) => (
        <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: 900, fontSize: 15, color: INK, width: 62 }}>{n}</span>
          {cols.filter(Boolean).map((c, i) => (
            <span key={i} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ width: 54, height: 26, background: c, border: '2px solid #160C0E', borderRadius: 6 }} />
              <span style={{ fontWeight: 700, fontSize: 11, color: SOFT }}>{c}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};

// the shiver, frame by frame: three consecutive frames and the three laid over each other (feet planted, head/torso/hands jitter)
export const TrembleCheck: React.FC = () => {
  const ready = useReady();
  const ov = useRef<HTMLCanvasElement>(null);
  const T0 = 10 / 30, S = 1.3;
  const frames = [0, 1, 2].map((i) => mood(W, 'fear', { tremble: 1, tremT: T0 + i / 30 }));
  useEffect(() => {
    if (!ready || !ov.current) return;
    setLook('locked', false);
    const g = ov.current.getContext('2d')!;
    g.clearRect(0, 0, RW * S * 2, RH * S * 2);
    frames.forEach((sp, i) => { g.save(); g.globalAlpha = i === 0 ? 1 : 0.5; g.scale(2 * S, 2 * S); g.translate(-RX, -RY); drawChar(g, sp); g.restore(); });
  }, [ready]);
  const base = 690;
  return (
    <AbsoluteFill style={{ background: '#EFE6D6' }}>
      <div style={{ position: 'absolute', left: 24, top: 14, fontFamily: FONT, fontWeight: 900, fontSize: 26, color: INK }}>tremble 1 · three frames 1/30 s apart · and all three over each other <span style={{ fontWeight: 700, fontSize: 15, color: SOFT }}>  the soles stay on the red line</span></div>
      {frames.map((sp, i) => <Card key={i} it={{ spec: sp, name: `frame ${i}`, sub: `tremT ${(T0 + i / 30).toFixed(3)} s`, x: 22 + i * (RW * S + 6), scale: S }} baseline={base} ready={ready} />)}
      <div style={{ position: 'absolute', left: 22 + 3 * (RW * S + 6), top: base - (FEET_Y - RY) * S, width: RW * S, height: RH * S }}>
        <canvas ref={ov} width={RW * S * 2} height={RH * S * 2} style={{ width: RW * S, height: RH * S }} />
        <div style={{ position: 'absolute', left: 0, top: (FEET_Y - RY) * S + 12, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 21, color: INK }}>overlay</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: base, height: 1, background: '#E23B3B' }} />
    </AbsoluteFill>
  );
};
