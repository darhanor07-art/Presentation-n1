import * as THREE from 'three';
import { FREE } from '../camera.js';
const D2R = Math.PI / 180;

/**
 * orbitCam({center, dist, polar, azimuth, fov, off, sway}) -> функция камеры для ctx.camera(fn)
 * Каждый параметр может быть числом или функцией (t) => число. Углы в градусах. off — сдвиг центра проекции (доля ширины).
 */
export function orbitCam(p) {
  const v = (x, t) => (typeof x === 'function' ? x(t) : x);
  const c = new THREE.Vector3();
  return (cam, ct, t) => {
    const polar = v(p.polar ?? 55, t) * D2R, az = v(p.azimuth ?? 0, t) * D2R, d = v(p.dist ?? 30, t), fov = v(p.fov ?? 38, t);
    const ctr = typeof p.center === 'function' ? p.center(t) : p.center;
    c.copy(ctr);
    const sp = Math.sin(polar), cp = Math.cos(polar);
    cam.position.set(c.x + d * sp * Math.sin(az), c.y + d * cp, c.z + d * sp * Math.cos(az));
    cam.up.set(0, 1, 0);
    if (polar < 0.01) cam.up.set(0, 0, -1);
    cam.lookAt(c);
    if (cam.fov !== fov) { cam.fov = fov; }
    cam.setViewOffset(1920, 1080, -v(p.off ?? FREE.OFF_COND, t) * 1920, 0, 1920, 1080);
    cam.updateMatrixWorld();
  };
}
