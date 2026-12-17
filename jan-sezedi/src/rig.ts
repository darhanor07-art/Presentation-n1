// Lighting rigs per palette (LIGHT.md values). Split out of world.tsx so cues.ts can read them without pulling in three.js sets.
import { PalName } from './streetstate';

// a lighting rig per palette: LIGHT.md night values for the street, the corridor and dawn adapted. `amb`/`ambI`/`level` are for setCardLights.
export type Rig = { hemiTop: string; hemiBot: string; hemi: number; amb: string; ambI: number; level: number; exp: number; bloom: number; fog: string; fogNear: number; fogFar: number; rim: number };
const NIGHT: Rig = { hemiTop: '#3A48C0', hemiBot: '#40307A', hemi: 0.7, amb: '#C0B4F0', ambI: 0.14, level: 0.75, exp: 1.8, bloom: 0.16, fog: '#1D2268', fogNear: 30, fogFar: 520, rim: 3 };
export const RIG: Record<PalName, Rig> = {
  night: NIGHT,
  strobe: { ...NIGHT, hemi: 0.55, fog: '#1A1E5E', exp: 1.7 },
  soul: { ...NIGHT, hemiTop: '#2A6AA8', hemiBot: '#1A2860', hemi: 0.95, amb: '#A0C8F0', ambI: 0.14, fog: '#1E4A78', fogNear: 10, fogFar: 170, level: 0.8, bloom: 0.2, exp: 1.6 },
  corridor: { hemiTop: '#9CB8C8', hemiBot: '#4A6058', hemi: 1.0, amb: '#E0F0FF', ambI: 0.2, level: 1.2, exp: 1.8, bloom: 0.16, fog: '#2A3C3A', fogNear: 20, fogFar: 80, rim: 3 },
  dawn: { hemiTop: '#C8A0D8', hemiBot: '#8A6088', hemi: 1.5, amb: '#E8D0F0', ambI: 0.3, level: 1.15, exp: 1.5, bloom: 0.24, fog: '#C898A8', fogNear: 40, fogFar: 520, rim: 0.6 },
  predawn: { ...NIGHT, hemiTop: '#4256C8', hemi: 0.65, fog: '#2A3C88', fogNear: 30, fogFar: 520, bloom: 0.2, exp: 1.7 },
};

