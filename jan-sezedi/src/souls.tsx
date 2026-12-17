// The soul orbs (the x-ray of the soul world, CHOREO.md): an additive glow at each person's chest. Calm gold; when Z is near a person with
// soulReact r > 0 the orb goes gold -> icy blue -> violet-red, flickers, and beats a double thump with an expanding ring on every beat.
// Police and medics (r = 0) stay steady gold with a slow 0.3 Hz breathing glow. Everything is a pure function of t.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { EV, V3, clamp, ease, prog, zNear, SCALE_ } from './cues';
import { Actor } from './cast';
import { glowTex } from './tex2';

const GOLD = new THREE.Color('#FFE6A8'), ICE = new THREE.Color('#9FD8FF'), VIO = new THREE.Color('#C04A8A');
const hash = (x: number) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
// the thump shape: 1 -> 1.7 -> 1.1 (first beat), then 1.5 -> 1 (second beat 0.3 s later); u = seconds since the beat
const thump = (u: number) => {
  if (u < 0 || u > 0.62) return 1;
  if (u < 0.08) return 1 + 0.7 * ease(u / 0.08);
  if (u < 0.2) return 1.7 - 0.6 * ease((u - 0.08) / 0.12);
  if (u < 0.3) return 1.1 - 0.1 * ease((u - 0.2) / 0.1);
  if (u < 0.37) return 1 + 0.5 * ease((u - 0.3) / 0.07);
  return 1.5 - 0.5 * ease((u - 0.37) / 0.25);
};
export type OrbState = { col: THREE.Color; bright: number; scale: number; ring: { r: number; a: number }[]; cr: number };
export const orbState = (key: string, t: number): OrbState => {
  const r = EV.soulReact[key] ?? 0, tp = EV.zPass[key] ?? -99, c = zNear(key, t.valueOf()), cr = c * r;
  const col = c < 0.5 ? GOLD.clone().lerp(ICE, c / 0.5) : ICE.clone().lerp(VIO, (c - 0.5) / 0.5);
  const col2 = r > 0 ? col : GOLD.clone();
  let bright = 1 + 0.08 * Math.sin(t * Math.PI * 2 * 0.3 + 1);
  if (r > 0) bright = 1 + (hash(Math.floor(t * 30) + key.length * 13) - 0.5) * 1.5 * cr + 0.04 * Math.sin(t * 1.9);
  let scale = 1; const ring: { r: number; a: number }[] = [];
  if (cr > 0.02) for (let k = -2; k <= 2; k++) {
    const tb = tp + k * EV.soulPeriod;
    scale *= 1 + (thump(t - tb) - 1) * cr;
    if (cr > 0.25 && t >= tb && t < tb + 0.4) ring.push({ r: 0.11 + 0.3 * ((t - tb) / 0.4), a: (1 - (t - tb) / 0.4) * Math.min(1, cr * 1.4) });
  }
  return { col: col2, bright, scale, ring, cr };
};
// a thin ring texture
let RING: THREE.Texture | null = null;
const ringTex = () => {
  if (RING) return RING;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 44, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); RING = new THREE.CanvasTexture(c); return RING;
};
// where an orb sits: the chest of the card, 5 cm toward the lens
export const orbPos = (a: Actor, cam: V3): V3 => {
  const s = a.s ?? 1, yaw = Math.atan2(cam[0] - a.pos[0], cam[2] - a.pos[2]), f = 0.05;
  return [a.pos[0] + Math.sin(yaw) * f, a.pos[1] + 0.98 * (s / SCALE_), a.pos[2] + Math.cos(yaw) * f];
};
export const orbFade = (a: Actor, t: number) => (a.orbK ?? ease(prog(t, EV.zAppears, EV.zAppears + 0.8) + (t > 50 ? 1 : 0)));
export const Orb: React.FC<{ a: Actor; t: number; cam: V3 }> = ({ a, t, cam }) => {
  const key = a.orb!;
  const st = orbState(key, t), fade = clamp(orbFade(a, t), 0, 1), pos = orbPos(a, cam);
  const mats = useMemo(() => [0, 1, 2, 3, 4, 5].map((i) => new THREE.SpriteMaterial({ map: i >= 2 ? ringTex() : glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })), []);
  const R = 0.11 * (a.s ?? 1) / SCALE_;
  const sc = st.scale, b = st.bright * fade;
  mats[0].color.copy(st.col).multiplyScalar(3.2 * b); mats[0].opacity = 1;
  mats[1].color.copy(st.col).multiplyScalar(0.9 * b); mats[1].opacity = 0.9;
  const rings = [0, 1].map((i) => st.ring[i]);
  for (let i = 0; i < 4; i++) { const r = rings[i]; mats[2 + i].color.copy(st.col).multiplyScalar(2.2 * fade); mats[2 + i].opacity = r ? r.a : 0; }
  return (
    <group position={pos}>
      <sprite material={mats[1]} scale={[R * 5.2 * sc, R * 5.2 * sc, 1]} renderOrder={6} />
      <sprite material={mats[0]} scale={[R * 2.1 * sc, R * 2.1 * sc, 1]} renderOrder={7} />
      {[0, 1].map((i) => <sprite key={i} material={mats[2 + i]} scale={[rings[i] ? rings[i].r * 2 : 0.01, rings[i] ? rings[i].r * 2 : 0.01, 1]} renderOrder={7} />)}
    </group>
  );
};
