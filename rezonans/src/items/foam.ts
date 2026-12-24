// The broken water round the waist of the man who stands up out of the river (s02-s04): a ring 0.9 m across lying on the surface, two layers of
// lumpy foam that turn a little against each other and breathe with the loop. state {ph, a} : ph = the loop, a 0..1 = how much of it.
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import { group } from '../lib/geo';
import { canvasTex } from '../lib/tex';

const foam: ItemBuilder = () => {
  const tex = canvasTex('br_waist', 256, 256, (g, rnd) => {
    for (let i = 0; i < 620; i++) {
      const a = rnd() * Math.PI * 2, r = 74 + (rnd() - 0.5) * (rnd() < 0.8 ? 30 : 84), s = 1 + rnd() * rnd() * 7;
      g.fillStyle = `rgba(226,236,255,${0.25 + 0.6 * rnd()})`;
      g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, s * 1.5, s, a + Math.PI / 2, 0, 7); g.fill();
    }
  }, { srgb: true });
  const layers = [1, 1.22].map((k, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.06 * k, 0.86 * k).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, color: '#aebbdc', transparent: true, depthWrite: false, opacity: i ? 0.5 : 0.95 }));
    m.renderOrder = 500; m.position.y = 0.012 * i; return m;
  });
  return {
    root: group(...layers),
    set(s) {
      const w = Math.sin(2 * Math.PI * (s.ph ?? 0)), a = s.a ?? 1;
      layers.forEach((m, i) => { m.rotation.y = (i ? -0.12 : 0.09) * w; m.scale.setScalar(1 + (i ? 0.05 : -0.035) * w + 0.4 * (1 - a)); (m.material as THREE.MeshBasicMaterial).opacity = (i ? 0.5 : 0.95) * a; });
    },
  };
};

export const items: Record<string, ItemBuilder> = { bridgeFoam: foam };
