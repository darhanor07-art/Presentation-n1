// A preview harness for the sets: World + the lights of a palette + LightPost with a fixed camera, from inputProps
//   { cam: [x,y,z], look: [x,y,z], fov, t, set: 'street' | 'corridor', pal, ap?, fd?, people?: boolean, shadows?: boolean, exp?, bloom?, sheet?: string[] }
// Rendered by tools/settest.mjs (composition 'SetTest' in src/setroot.tsx). It does not touch Root.tsx / index.ts / Scene.tsx.
import React, { useEffect, useMemo, useState } from 'react';
import { AbsoluteFill, delayRender, continueRender, getInputProps, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import '@fontsource/inter/700.css';
import '@fontsource/inter/900.css';
import { World, fxLights, sceneMirrorFloors, RIG, shotAt, PalName, SetName } from './world';
import { LitCard, LightPost, setCardLights, CardLight } from './lightkit';
import { SPOTS, V3 } from './layout';
import { SHEET } from './citytex';
import { ct } from './tex2';

type P = { cam: V3; look: V3; fov: number; t: number; set?: SetName; pal?: PalName; ap?: number; fd?: number; people?: boolean; shadows?: boolean; exp?: number; bloom?: number; sheet?: string[]; probe?: V3; mirror?: boolean; cars?: boolean };
const KZ = 'ӘәІіҢңҒғҮүҰұҚқӨөҺһ АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЫЭЮЯабвгдежзийклмнопрстуфхцчшщыэюя';

const Setup: React.FC<{ cam: V3; look: V3; fov: number }> = ({ cam, look, fov }) => {
  const { gl, camera } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const c = camera as THREE.PerspectiveCamera;
  c.position.set(...cam); c.up.set(0, 1, 0); c.lookAt(...look); c.near = 0.05; c.far = 3200; c.fov = fov; c.updateProjectionMatrix();
  return null;
};

// a stand-in flat-paint figure (egg head, body, legs) so brightness and scale can be judged; the real cast comes from draw.ts
const figure = (key: string, body: string, accent: string, hair: string | null) => ct('t_fig_' + key, 256, 512, (g) => {
  g.clearRect(0, 0, 256, 512); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#160C0E'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(104, 330); g.lineTo(100, 500); g.moveTo(152, 330); g.lineTo(156, 500); g.stroke();
  g.fillStyle = body; g.beginPath(); g.ellipse(128, 262, 44, 78, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = accent; g.beginPath(); g.ellipse(128, 292, 44, 28, 0, 0, 7); g.fill();
  g.strokeStyle = '#160C0E'; g.beginPath(); g.moveTo(88, 230); g.quadraticCurveTo(60, 290, 70, 320); g.moveTo(168, 230); g.quadraticCurveTo(196, 290, 186, 320); g.stroke();
  g.fillStyle = '#FCF9F4'; g.beginPath(); g.ellipse(128, 118, 72, 84, 0.05, 0, 7); g.fill(); g.stroke();
  if (hair) { g.fillStyle = hair; g.beginPath(); g.ellipse(128, 60, 62, 26, 0, Math.PI, 0); g.fill(); }
  g.fillStyle = '#160C0E'; g.beginPath(); g.ellipse(100, 122, 7, 10, 0, 0, 7); g.ellipse(156, 122, 7, 10, 0, 0, 7); g.fill(); g.lineWidth = 6; g.beginPath(); g.moveTo(112, 160); g.quadraticCurveTo(128, 166, 144, 160); g.stroke();
});
const CAST: [string, string, string, string, string | null][] = [['W', '#E0A21E', '#2B3550', 'W', '#160C0E'], ['Wo', '#C9B08C', '#B0303A', 'Wo', '#2A1A18'], ['O', '#6E6A66', '#4A4440', 'O', null], ['C', '#2A3346', '#111111', 'C', null], ['P1', '#1E2A4A', '#C8E03A', 'P1', null], ['P2', '#1E2A4A', '#C8E03A', 'P2', '#160C0E']];

const Stage: React.FC<{ p: P }> = ({ p }) => {
  const shot = shotAt(p.t), S = p.set ?? shot.set, pal = p.pal ?? shot.pal, rig = RIG[pal];
  const focus: V3 = [(p.cam[0] + p.look[0]) / 2, 1.2, (p.cam[2] + p.look[2]) / 2];
  const lights = fxLights(p.t, S, p.look, pal).slice(0, 3);
  const card: CardLight[] = lights.map((l) => ({ pos: l.pos, col: l.col, i: l.i, rim: 2.4 }));
  const dist = Math.hypot(p.look[0] - p.cam[0], p.look[1] - p.cam[1], p.look[2] - p.cam[2]);
  const people = (p.people ?? S === 'street') && S === 'street';
  setCardLights(card, { amb: rig.amb, ambI: rig.ambI, at: [SPOTS.W[0], SPOTS.W[1], SPOTS.W[2]], level: rig.level / (p.exp ?? rig.exp) });
  const probe: V3 = p.probe ?? (S === 'street' ? [-2, 1.4, -10] : [400, 1.4, -8]);
  const lookDir = p.look, camP = p.cam; void focus; void lookDir;
  return (
    <>
      <Setup cam={p.cam} look={p.look} fov={p.fov} />
      <color attach="background" args={[rig.fog]} />
      <fog attach="fog" args={[rig.fog, rig.fogNear, rig.fogFar]} />
      <hemisphereLight args={[rig.hemiTop, rig.hemiBot, rig.hemi]} />
      {lights.map((l, i) => (
        <pointLight key={'pl' + i} position={l.pos} intensity={l.i} color={l.col} decay={2} distance={0} castShadow={(p.shadows ?? true) && i === 0}
          shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0015} shadow-radius={3} shadow-camera-near={0.05} shadow-camera-far={40} />
      ))}
      <World t={p.t} cam={p.cam} set={S} pal={pal} cars={p.cars} />
      {people && CAST.map(([id, body, acc, spot, hair]) => {
        const sp = SPOTS[spot]; if (!sp) return null;
        return <LitCard key={id} id={'st' + id} tex={figure(id, body, acc, hair)} base={sp} w={0.95} h={1.9} yOff={0} pivot={1.0} cam={camP} texPx={[256, 512]} />;
      })}
      <LightPost fd={p.fd ?? dist} ap={p.ap ?? 8} bloom={p.bloom ?? rig.bloom} expo={p.exp ?? rig.exp} probe={probe} pkey={'set_' + S + pal} floors={p.mirror === false ? [] : sceneMirrorFloors} floorY={0} metal={1.2} />
    </>
  );
};

// a flat grid of the named textures, unlit, for judging the surfaces themselves
const Sheet: React.FC<{ names: string[] }> = ({ names }) => {
  const cols = Math.ceil(Math.sqrt(names.length * 0.56));
  return (
    <>
      <color attach="background" args={['#202228']} />
      {names.map((n, i) => {
        const tex = SHEET[n]?.(); if (!tex) return null; const x = (i % cols) * 1.12 - ((cols - 1) * 1.12) / 2, y = -Math.floor(i / cols) * 1.12 + (Math.ceil(names.length / cols) - 1) * 0.56;
        return <mesh key={n} position={[x, y, 0]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>;
      })}
    </>
  );
};

export const SetTest: React.FC = () => {
  const p0 = getInputProps() as unknown as P, frame = useCurrentFrame();
  const p = useMemo(() => ({ ...p0, t: (p0.t ?? 0) + frame / 30 }), [p0, frame]);
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([document.fonts.load('900 40px Inter', KZ), document.fonts.load('700 40px Inter', KZ), document.fonts.load('900 40px "Open Sans"', KZ)]).catch(() => null).then(() => document.fonts.ready).then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  const full = useMemo(() => ({ cam: [0, 1.4, 5] as V3, look: [0, 1.4, -10] as V3, fov: 60, t: 9.5, ...p }) as P, [p]);
  return (
    <AbsoluteFill style={{ backgroundColor: '#10141c' }}>
      {ready && (full.sheet
        ? <ThreeCanvas width={1080} height={1920} dpr={1} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 30, position: [0, 0, 11] }}><Sheet names={full.sheet} /></ThreeCanvas>
        : <ThreeCanvas width={1080} height={1920} dpr={1} gl={{ antialias: false, preserveDrawingBuffer: true }} camera={{ fov: 60, position: [0, 2, 6] }} shadows><Stage p={full} /></ThreeCanvas>)}
    </AbsoluteFill>
  );
};
