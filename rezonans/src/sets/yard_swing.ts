// The two swings. Each: two ropes (radius 0.013) wound twice round the limb with a knot, down through a plank 0.5 x 0.03 x 0.22 and knotted below
// with a short tail; a patch of worn earth under it. The near rope runs at z -0.02 and 0.117 m forward of the seat's middle (where the
// father's card paints it: card x 22), the far one behind him at z -0.23. `left` fades the whole left swing.
import * as THREE from 'three';
import { at, rbox, rng } from '../lib/geo';
import { canvasTex, mat, wood } from '../lib/tex';
import { ROPE, SWING_L, SWING_R, seatAt } from '../lib/swing';
import { Bin, V, limb, noise3 } from './yard_kit';
import type { V3 } from '../types';

const LIMB_Y = 3.128, LIMB_Z = -0.12, LIMB_R = 0.093;
const DROP = 0.062;      // the plank's middle hangs this far below seatAt(): its top then meets the underside of the father's painted thighs
const ROPES: { dx: number; z: number }[] = [{ dx: 0.117, z: -0.02 }, { dx: 0.055, z: -0.23 }];

const ropeTex = () => {
  const t = canvasTex('yard:rope', 64, 64, g => {
    g.fillStyle = '#c99a5c'; g.fillRect(0, 0, 64, 64);
    for (let i = -4; i < 8; i++) {
      g.strokeStyle = '#7c5432'; g.lineWidth = 5; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 64, 64); g.stroke();
      g.strokeStyle = '#f0cd92'; g.lineWidth = 3; g.beginPath(); g.moveTo(i * 16 + 7, 0); g.lineTo(i * 16 + 71, 64); g.stroke();
    }
  });
  return t;
};
const earthTex = () => canvasTex('yard:earth', 256, 256, (g, r) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'lighten';
  for (let i = 0; i < 150; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 82, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, R = 9 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(200,200,200,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2);
  }
}, { srgb: false });
const dirtTex = () => canvasTex('yard:dirt', 256, 256, (g, r) => {
  g.fillStyle = '#a27852'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { const c = ['#8a6042', '#b88c60', '#96704e', '#c8a070', '#76543c'][(r() * 5) | 0]; g.fillStyle = c; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 3, r() * 3, 0, 7); g.fill(); }
});

export function makeSwings(root: THREE.Group) {
  const swings = [SWING_R, SWING_L].map((pivot, side) => {
    const tag = side ? 'L' : 'R';
    const g = new THREE.Group(); root.add(g);
    const rt = ropeTex().clone(); rt.needsUpdate = true; rt.repeat.set(1, 1);
    const rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85, vertexColors: true, emissive: new THREE.Color('#8a5828'), emissiveMap: rt }); rm.name = 'yardRope' + tag;
    const seatM = wood('yardSeat' + tag, '#b8743c', { vc: true, rough: 0.5, emissive: '#1e0c08' });
    // fixed: rings round the limb and the knots
    const fixed = new Bin();
    ROPES.forEach(({ dx }, i) => {
      const x = pivot[0] + dx;
      for (const k of [-0.016, 0.016]) fixed.add(rm, at(new THREE.TorusGeometry(LIMB_R + 0.006, 0.0135, 8, 28), x + k, LIMB_Y, LIMB_Z, 0, Math.PI / 2 + k * 3));
      const front = i === 0 ? LIMB_Z + LIMB_R + 0.014 : LIMB_Z - LIMB_R - 0.014;
      fixed.add(rm, at(new THREE.TorusKnotGeometry(0.024, 0.0125, 40, 7, 2, 3), x, LIMB_Y - 0.062, front, 0, 0, 0));
      fixed.add(rm, limb([[x + 0.012, LIMB_Y - 0.07, front], [x + 0.04, LIMB_Y - 0.14, front], [x + 0.05, LIMB_Y - 0.21, front + (i ? -0.005 : 0.005)]], [[0, 0.011], [1, 0.006]], { seg: 6, gnarl: 0 }), '#ffffff');
    });
    fixed.flush(g);
    // the two ropes: unit cylinders stretched each frame
    const unit = new THREE.CylinderGeometry(0.013, 0.013, 1, 8, 1, true).translate(0, -0.5, 0);
    { const c = new Float32Array(unit.attributes.position.count * 3).fill(1); unit.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    rt.repeat.set(1, 46);
    const ropes = new THREE.InstancedMesh(unit, rm, ROPES.length); ropes.castShadow = ropes.receiveShadow = true; ropes.frustumCulled = false; g.add(ropes);
    // the seat: plank, end grain bands, knots below
    const seat = new THREE.Group(); g.add(seat);
    const bin = new Bin();
    bin.add(seatM, at(rbox(0.5, 0.032, 0.232, 0.012, 2), 0, 0, -0.127));
    for (const s of [-1, 1]) bin.add(seatM, at(rbox(0.035, 0.038, 0.236, 0.008, 2), s * 0.21, 0, -0.127), '#8a5a48');
    ROPES.forEach(({ dx, z }, i) => {
      bin.add(rm, at(new THREE.SphereGeometry(0.026, 10, 8), dx, -0.038, z, 0, 0, 0, [1, 0.8, 1]));
      bin.add(rm, limb([[dx, -0.045, z], [dx - 0.012, -0.11, z + 0.006], [dx - 0.004 - i * 0.02, -0.17, z]], [[0, 0.012], [1, 0.007]], { seg: 6, gnarl: 0 }));
      bin.add(rm, at(new THREE.TorusGeometry(0.016, 0.007, 6, 12), dx, 0.022, z, Math.PI / 2));
    });
    bin.flush(seat);
    seat.children.forEach(c => { c.matrixAutoUpdate = true; });
    // worn earth
    const em = new THREE.MeshStandardMaterial({ map: dirtTex(), alphaMap: earthTex(), roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); em.name = 'yardEarth' + tag;
    const earth = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.25).rotateX(-Math.PI / 2), em);
    earth.position.set(pivot[0], 0.006, -0.02); earth.receiveShadow = true; earth.renderOrder = -3; g.add(earth);
    return { pivot, g, ropes, seat, mats: [rm, seatM], em };
  });

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  return function update(th: number, thL: number, left: number) {
    swings.forEach((s, i) => {
      const a = i ? thL : th, pv = s.pivot, c = Math.cos(a), sn = Math.sin(a);
      ROPES.forEach(({ dx, z }, k) => {
        // parallel to the line from the pivot to the seat, dx forward of it
        const top: V3 = [pv[0] + dx * c, pv[1] + dx * sn, z];
        const seat = seatAt(pv, a, ROPE + DROP);
        const bot: V3 = [seat[0] + dx * c, seat[1] + dx * sn, z];
        const d = V(bot[0] - top[0], bot[1] - top[1], 0), len = d.length();
        d.normalize();
        M.compose(V(top[0] - d.x * 0.03, top[1] - d.y * 0.03, z), Q.setFromUnitVectors(V(0, -1, 0), d), V(1, len + 0.03, 1)); s.ropes.setMatrixAt(k, M);
      });
      s.ropes.instanceMatrix.needsUpdate = true;
      const p = seatAt(pv, a, ROPE + DROP); s.seat.position.set(p[0], p[1], 0); s.seat.rotation.z = a;
      if (i) {
        const o = Math.min(1, Math.max(0, left));
        s.g.visible = o > 0.005;
        for (const m of s.mats) { const t = o < 0.999; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = o; m.depthWrite = o > 0.6; }
        s.em.opacity = o * 0.95;
        s.g.traverse(x => { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).castShadow = o > 0.5 && (x as THREE.Mesh).material !== s.em; });
      } else s.em.opacity = 0.95;
    });
  };
}
