/* Мысал 17 (электровоз) и Мысал 18 (кран): разобранные примеры. На шаге 2 — карточка «ШЕШУІ». */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mod = (a, n) => ((a % n) + n) % n;

// ───────────────────────── Мысал 17. Электровоздың қуаты ─────────────────────────
function ex17(ctx) {
  ctx.plane('H');
  ctx.focus([3.6, 0, 0], 14, { halfW: 11.2, halfH: 4.2 });
  ctx.f.bp = { center: P3(3.6, 0, 0.6), halfW: 10, halfH: 3.2 };
  ctx.view({ endPolar: 64, turn: 16 });
  ctx.env({ sky: ['#4a8ddb', '#e9e2cf', '#a89a63'], sun: P3(-0.55, 0.7, 0.55) });
  const R = ctx.root, V = 7;                  // V — скорость «беговой дорожки» (ед./с)
  R.add(kit.scrollGround('grass', 14 * 70, 0.22, { speed: V, tint: '#d2c47c' }));
  const track = kit.railTrack({ len: 150, x0: -75 }); R.add(track);
  const loco = kit.locomotive(); loco.position.y = kit.RAIL_Y; R.add(loco);
  // контактная сеть: провод и мачты, которые «едут» назад
  const wire = kit.annoLine([P3(-75, 7.0, 0), P3(75, 7.0, 0)], { layers: [0], w: 2, color: '#222831' }); R.add(wire);
  const poles = [];
  const pm = new THREE.MeshStandardMaterial({ color: '#7d838c', roughness: 0.5, metalness: 0.7 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(); g.userData.bp = 'hide';
    const p = kit.cyl(0.14, 0.2, 8.0, pm, { seg: 8 }); p.position.set(0, 0, -3.3); g.add(p);
    const arm = kit.box(0.16, 0.16, 3.4, pm); arm.position.set(0, 7.0, -1.65); g.add(arm);
    R.add(g); poles.push(g);
  }
  R.add(kit.treesScatter({ minX: -110, maxX: 110, minZ: -90, maxZ: -16, exclude: () => false }, 30, 21, { h: [4, 7] }));
  // стороны: F (сцепка), v (над кузовом), N — метка
  const yF = kit.RAIL_Y + 1.05, yV = kit.RAIL_Y + 6.4;
  ctx.side('a', [[P3(8.9, yF, 0), P3(16.2, yF, 0)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.09, outBp: P3(0, 0, 1), dim: 0.13 });
  ctx.side('b', [[P3(-5.2, yV, 0), P3(5.2, yV, 0)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.08, outBp: P3(0, 0, 1), dim: 0.24 });
  ctx.side('q', [[P3(0.6, kit.RAIL_Y + 2.3, 1.6)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    const off = V * t;
    track.scroll(off);
    poles.forEach((g, i) => { g.position.x = mod(i * 20 - off, 160) - 80; });
  });
}

// ───────────────────────── Мысал 18. Кран көтерген жүктің массасы ─────────────────────────
function ex18(ctx) {
  const H = 18, JX = 10.5;
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  ctx.focus([4.5, 11.5, 0], 21, { halfW: 11.5, halfH: 12.3 });
  ctx.f.bp = { center: P3(4.5, 11.5, 0), halfW: 12, halfH: 12.6 };
  ctx.env({ sky: ['#4f93e0', '#dbeaf6', '#7aa05a'], sun: P3(-0.5, 0.75, 0.7) });
  const R = ctx.root;
  R.add(kit.ground('grass', 21 * 70, 0.3));
  const pav = kit.slab([[-12, 9], [18, 9], [18, -7], [-12, -7]], 0.08, M('paving', { repeat: 0.3 })); pav.userData.bp = 'hide'; R.add(pav);
  const cr = kit.crane({ mast: H, jib: 15, counter: 5 }); R.add(cr);
  const load = kit.crateLoad({ w: 2.4, h: 2.0, d: 2.4, tex: '#c8582b' }); cr.hook.add(load);
  const wall = kit.box(14, 15, 7, M('facade', { repeat: [1.2, 1.4] })); wall.position.set(-20, 0, -11); wall.userData.bp = 'hide'; R.add(wall);
  R.add(kit.treesScatter({ minX: -150, maxX: 150, minZ: -170, maxZ: -40, exclude: () => false }, 40, 14, { h: [9, 15] }));
  const hy = (t) => 5.6 + 0.32 * t;                        // груз поднимается медленно, равномерно
  // стороны: N — контур кабины, v — стрелка вверх у груза, q — метка «m = ?» на грузе
  const cx = 1.6, cy = H + 0.9;
  ctx.side('p', [[P3(cx - 0.95, cy - 0.15, 2.5), P3(cx + 0.95, cy - 0.15, 2.5), P3(cx + 0.95, cy + 1.75, 2.5), P3(cx - 0.95, cy + 1.75, 2.5), P3(cx - 0.95, cy - 0.15, 2.5)]], { closed: true, offset: 0.12, anchors: [P3(cx + 4.4, cy + 3.6, 2.5)] });
  ctx.side('b', [[P3(JX + 2.6, 5.4, 1.4), P3(JX + 2.6, 9.4, 1.4)]], { kind: 'vec', out: P3(1, 0, 0), labelOff: 0.1, dim: 0.2 });
  ctx.side('q', [[P3(JX, 0, 0)]], { kind: 'tag' });
  kit.followLabel(ctx, 'q', (t) => P3(JX, hy(t) - 4.5, 2.0));
  ctx.update((dt, t) => { cr.setHook(JX, hy(t)); });
}

export const SCENES = { 17: ex17, 18: ex18 };
