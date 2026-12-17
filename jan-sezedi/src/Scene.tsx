// «Жан сезеді»: the whole 3D scene per frame. LOCKED LIGHT via the light kit: the world's practical lights (fxLights, the top 3 as real point
// lights, the strongest throws the shadows) plus the moon, the police and ambulance bars (they are in fxLights), a soul orb or the phone
// screen as a small fill. Cards are lit by the same lights (LitCard), grading/bloom/depth of field/mirror is LightPost.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { getInputProps } from 'remotion';
import { V3, camAt, palette, clamp, shotNo, setOf, st, carsOn, EV, BODY, POOL, KERB_H, SPOT_C, ZX, SCALE_ } from './cues';
import { Actor } from './cast';
import { castLook } from './lookmotion';
import { charTexture, setFrame, setLook, CW, CH, PX, OY as CANVAS_OY, FEET } from './draw';
import { World, fxLights, sceneMirrorFloors } from './world';
import { setRimLights, lightSide } from './rimcard';
import { LitCard, LightPost, setCardLights, CardLight } from './lightkit';
import { AuditPass, AUDIT } from './audit';
import { Orb, orbState, orbPos, orbFade } from './souls';
import { updateSheet, TILT, bodyRise } from './cloth';
import { Phone, phonePos } from './phone';
import { Smoke } from './envkit';
import { glowTex } from './tex2';

type Cam = ReturnType<typeof camAt>;
const Setup: React.FC<{ c: Cam }> = ({ c }) => {
  const { gl, camera } = useThree();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...c.p); cam.up.set(0, 1, 0); cam.lookAt(...c.l); cam.rotateZ(c.r);
  cam.near = c.near; cam.far = 3200; cam.fov = c.f; cam.updateProjectionMatrix();
  return null;
};

// the soft violet contact pool under the feet
let BLOB: THREE.Texture | null = null;
const blobTex = () => {
  if (BLOB) return BLOB;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); BLOB = new THREE.CanvasTexture(c); return BLOB;
};
const Contact: React.FC<{ a: Actor }> = ({ a }) => {
  const s = a.s ?? 1;
  return (
    <mesh position={[a.pos[0], a.pos[1] + 0.012, a.pos[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <planeGeometry args={[0.62 * s, 0.34 * s]} />
      <meshBasicMaterial map={blobTex()} color="#1A0E38" transparent opacity={0.6 * (a.fade ?? 1)} depthWrite={false} />
    </mesh>
  );
};
const Char: React.FC<{ a: Actor; cam: V3 }> = ({ a, cam }) => {
  const s = a.s ?? 1;
  const side = lightSide(a.pos, cam, 1.4 * s);   // the baked face and body shade go on the side away from the strongest light
  const tex = charTexture(side ? { ...a.spec, shadeSide: (side > 0 ? -1 : 1) as 1 | -1 } : a.spec);
  const w = (CW / PX) * s, h = (CH / PX) * s;
  const feet = ((CH - (CANVAS_OY + FEET)) / PX) * s;
  // seen from above, lean the card back toward the lens so the figure still reads (pivot at the feet)
  const pitch = Math.atan2(cam[1] - (a.pos[1] + 0.9), Math.hypot(cam[0] - a.pos[0], cam[2] - a.pos[2]));
  const tilt = clamp((pitch - 0.25) * 0.75, 0, 0.06);
  return <LitCard id={a.id} tex={tex} base={a.pos} w={w} h={h} yOff={-feet} pivot={a.pivot ?? 1.0 * s} roll={a.roll ?? 0} cam={cam} shadow={!a.noShadow} texPx={[CW, CH]} tilt={tilt} dim={a.fade ?? 1} dark={a.dark ?? 1} />;
};

// the body: the D card laid on the ground along z (head end toward the lens), raised 3 cm, tipped toward the lens so it reads
const BodyPlane: React.FC<{ a: Actor }> = ({ a }) => {
  const s = a.s ?? 1, tex = charTexture(a.spec);
  const w = (CW / PX) * s, h = (CH / PX) * s, feet = ((CH - (CANVAS_OY + FEET)) / PX) * s;
  return (
    <group position={[BODY.x, KERB_H + 0.03 + bodyRise(BODY.z1), BODY.z1]} rotation={[Math.PI / 2 + TILT, 0, 0]} userData={{ auditSkip: true }}>
      <mesh position={[0, h / 2 - feet, 0]} userData={{ auditSkip: true }}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} alphaTest={0.5} color={new THREE.Color(5, 5, 6.2)} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
const Pool: React.FC = () => (
  <mesh position={[POOL.x, KERB_H + 0.006, POOL.z]} rotation={[-Math.PI / 2, 0, 0]} userData={{ auditSkip: true }}>
    <circleGeometry args={[POOL.r, 28]} />
    <meshStandardMaterial color="#2A0A10" roughness={0.12} metalness={0} polygonOffset polygonOffsetFactor={-5} polygonOffsetUnits={-5} />
  </mesh>
);
// S3: a dark motion-blurred streak (no figure) falling down the facade between events.streak
const Streak: React.FC<{ t: number }> = ({ t }) => {
  const dark = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: '#000000', transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false }), []);
  const halo = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: '#7F96E0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false }), []);
  const [a, b] = EV.streak, u = (t - a) / (b - a);
  if (u < 0 || u > 1) return null;
  const e = u * u * 0.8 + u * 0.2;
  dark.opacity = 0.97; halo.opacity = 0.55;
  const p: V3 = [-7.7 + 0.5 * e, 27.5 - 27.0 * e, -11.9];
  // a pale air-trail halo behind a dark, motion-blurred core (no figure)
  return <group position={p}><sprite material={halo} scale={[3.0, 10, 1]} renderOrder={8} /><sprite material={dark} scale={[1.4, 6.5, 1]} renderOrder={9} /></group>;
};

export const Scene: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  setFrame(frame);
  setLook('locked', false);
  // a debug camera from the input props (node tools/stills.mjs with PROPS='{"dbg":{"p":[x,y,z],"l":[x,y,z],"f":50}}')
  const dbg = (getInputProps() as { dbg?: { p: V3; l: V3; f: number } }).dbg;
  const c0 = camAt(t), c: Cam = dbg ? { ...c0, p: dbg.p, l: dbg.l, f: dbg.f, r: 0, fd: Math.hypot(dbg.l[0] - dbg.p[0], dbg.l[1] - dbg.p[1], dbg.l[2] - dbg.p[2]), ap: 2 } : c0;
  const n = shotNo(t), pal = palette(t), set = setOf(n), wt = st(t), cars = carsOn(t);
  const actors = castLook(t, c.p);
  AUDIT.actors = actors;
  const people = actors.filter((a) => !a.lie && a.who !== 'Z');
  const lead = people[0] ?? actors[0];
  const focus: V3 = lead ? [lead.pos[0], lead.pos[1] + 1.2, lead.pos[2]] : c.l;
  // the soul world has no vehicles: drop the police and ambulance bar lights with the cars
  const fx = fxLights(wt, set, focus, pal.name).filter((l) => cars || !(l.col === '#FF3030' || l.col === '#3060FF')).slice(0, 3);
  const card: CardLight[] = fx.map((l) => ({ pos: l.pos, col: l.col, i: l.i, rim: 2.4 }));
  if (pal.moonI > 0) card.push({ dir: pal.moonDir, col: pal.moon, i: pal.moonI, rim: pal.moonRim });
  // a soul orb is a small coloured fill for the person it belongs to (the lead of the shot); the phone screen in S6
  const orbOwner = actors.find((a) => a.orb && a === lead) ?? actors.find((a) => a.orb);
  if (orbOwner?.orb && n !== 23) { const os = orbState(orbOwner.orb, t); card.push({ pos: orbPos(orbOwner, c.p), col: '#' + os.col.getHexString(), i: 0.9 * os.bright * orbFade(orbOwner, t), fill: true }); }
  if (n === 6) card.push({ pos: phonePos(), col: '#9FD8FF', i: 1.4, fill: true });
  setCardLights(card.slice(0, 4), { amb: pal.amb, ambI: pal.ambI, at: lead?.pos ?? c.l, level: pal.level / pal.exp });
  setRimLights(fx.map((l, i) => ({ pos: l.pos, col: l.col, s: l.i * 0.35, shadow: i === 0 })));
  const audit = (getInputProps() as { audit?: boolean }).audit;
  const sheet = updateSheet(wt);
  const zs = actors.find((a) => a.who === 'Z');
  const probe: V3 = set === 'corridor' ? [400, 1.4, -8] : [-2, 1.4, -10];
  const showBody = n >= 4 && !(n <= 2);
  void SPOT_C; void ZX; void SCALE_;
  return (
    <>
      <Setup c={c} />
      <color attach="background" args={[pal.fog]} />
      <fog attach="fog" args={[pal.fog, pal.fogNear, pal.fogFar]} />
      <hemisphereLight args={[pal.hemiTop, pal.hemiBot, pal.hemi]} />
      {pal.moonI > 0 && set === 'street' && <directionalLight position={[pal.moonDir[0] * 80 + c.l[0], pal.moonDir[1] * 80, pal.moonDir[2] * 80 + c.l[2]]} target-position={[c.l[0], 0, c.l[2]]} intensity={pal.moonI * 0.5} color={pal.moon} />}
      {fx.map((l, i) => <pointLight key={'pl' + i} position={l.pos} intensity={l.i} color={l.col} decay={2} distance={0} castShadow={i === 0}
        shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0015} shadow-radius={3} shadow-camera-near={0.05} shadow-camera-far={40} />)}
      {n === 6 && <pointLight position={phonePos()} intensity={0.05} color="#9FD8FF" decay={2} distance={0} />}
      <World t={wt} cam={c.p} set={set} pal={pal.name} cars={cars} />
      {set === 'street' && (n <= 2 || t >= EV.impact) && <Pool />}
      {set === 'street' && <primitive object={sheet} />}
      {showBody && actors.filter((a) => a.lie).map((a) => <BodyPlane key={a.id} a={a} />)}
      {n === 3 && <Streak t={t} />}
      {n === 6 && <Phone t={t} />}
      {actors.filter((a) => !a.lie).map((a) => <Char key={a.id} a={a} cam={c.p} />)}
      {actors.filter((a) => !a.lie && a.who !== 'Z').map((a) => <Contact key={'c' + a.id} a={a} />)}
      {actors.filter((a) => a.orb && !audit).map((a) => <Orb key={'o' + a.id} a={a} t={t} cam={c.p} />)}
      {zs && (zs.fade ?? 1) > 0.05 && <Smoke p={[zs.pos[0], zs.pos[1] + 0.12, zs.pos[2] - 0.5]} t={t} cam={c.p} n={7} s={0.55} rise={0.35} col="#20283A" o={0.5 * (zs.fade ?? 1)} wind={0} />}
      {audit ? <AuditPass frame={frame} /> : <LightPost fd={c.fd} ap={c.ap} bloom={pal.bloom} expo={pal.exp} probe={probe} pkey={'set_' + set + pal.name} floors={sceneMirrorFloors} floorY={0} metal={1.2} />}
    </>
  );
};
