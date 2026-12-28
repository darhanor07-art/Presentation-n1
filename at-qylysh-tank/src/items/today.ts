// The last picture of the film (s11).
// hitchpost  an old, slightly crooked and cracked wooden post, 1.82 m, a worn groove under its top. y 0 = ground
// ribbon     the white cloth with red lines and fringe tied to it, ORIGIN = the knot, two tails fly toward +x. state t, wind 0..1
import * as THREE from 'three';
import type { ItemBuilder, State } from '../types';
import { inked } from '../lib/bin';
import { box, clamp, hash, merge } from '../lib/geo';
import { items as small } from './small';
import { ground } from '../lib/steppe/land';

export const POST_H = 1.82;

const hitchpost: ItemBuilder = () => {
  const root = new THREE.Group(), g = new THREE.CylinderGeometry(0.075, 0.1, POST_H, 14, 40), P = g.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(P.count * 3), c = new THREE.Color(), wood = new THREE.Color('#8a7262'), pale = new THREE.Color('#c4b29c'), dark = new THREE.Color('#4a3440');
  const bend = (y: number) => 0.075 * (y / POST_H) ** 2 + 0.012 * Math.sin(y * 4.3);
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i) + POST_H / 2, z = P.getZ(i);
    const a = Math.atan2(z, x), groove = Math.exp(-(((y - (POST_H - 0.13)) / 0.035) ** 2));
    const k = (1 - 0.24 * groove) * (1 + 0.07 * Math.sin(a * 3 + y * 2.1) + 0.05 * (hash(Math.round(a * 4), Math.round(y * 9)) - 0.5));
    x = x * k + bend(y); z *= k;
    if (y > POST_H - 0.01) y += 0.025 * Math.sin(a * 2 + 1) - 0.01;
    P.setXYZ(i, x, y, z);
    // long grain, weathered pale, the worn groove bare
    const grain = hash(Math.round(a * 6), 3) * 0.6 + hash(Math.round(a * 13), Math.round(y * 3)) * 0.4;
    c.copy(wood).lerp(pale, clamp((grain - 0.45) * 2 + groove)).lerp(dark, clamp((0.35 - grain) * 2.2));
    colour.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.computeVertexNormals();
  root.add(inked(g, new THREE.MeshLambertMaterial({ vertexColors: true }), 0.007, 1, 4));
  // cracks: thin dark splits down the grain
  const cracks: [THREE.BufferGeometry, string][] = [];
  for (let i = 0; i < 9; i++) {
    const a = -0.3 + hash(i, 11) * 3.7, len = 0.14 + 0.34 * hash(i, 12), y = 0.25 + hash(i, 13) * (POST_H - 0.55), r = 0.093 - 0.012 * (y / POST_H);
    cracks.push([box(0.008, len, 0.008, bend(y) + Math.cos(a) * r, y, Math.sin(a) * r), '#2c1c28']);
  }
  root.add(new THREE.Mesh(merge(cracks), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return { root };
};

const ribbon: ItemBuilder = () => {
  const root = new THREE.Group(), N = 48, ACROSS = [-0.5, -0.42, -0.2, -0.14, 0.14, 0.2, 0.42, 0.5];
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const cream = new THREE.Color('#F1E2C4'), shade = new THREE.Color('#B7A4AE'), red = new THREE.Color('#A8463C'), ink = new THREE.Color('#2a1730'), c = new THREE.Color();
  const strip = (rows: number, cols: number) => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(rows * cols * 3), col = new Float32Array(rows * cols * 3), ix: number[] = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + cols; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; root.add(m);
    return { g, pos, col };
  };
  const tails = [{ len: 0.33, w: 0.095, ph: 0, a: 0.5, z: 0.02 }, { len: 0.25, w: 0.085, ph: 2.1, a: 0.0, z: -0.02 }].map(t => ({ ...t, cloth: strip(N, ACROSS.length), fringe: Array.from({ length: 9 }, () => strip(2, 2)) }));
  const wrap = new THREE.TorusGeometry(0.09, 0.016, 8, 24).rotateX(Math.PI / 2), knot = new THREE.SphereGeometry(0.036, 12, 9).scale(1.1, 0.85, 1).translate(0.09, -0.005, 0.03);
  for (const g of [wrap, knot]) {
    const n = g.attributes.normal, a = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { c.copy(cream).lerp(shade, clamp(0.35 - n.getY(i) * 0.8)); a.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    // the wrap goes round the post, whose axis stands behind the knot
    root.add(inked(g, mat, 0.006, 1, 3));
  }
  const set = (s: State) => {
    const t = s.t ?? 0, wind = clamp(s.wind ?? 0.6);
    for (const tail of tails) {
      // a wave runs from the knot outwards and grows toward the free end
      const spine = Array.from({ length: N }, (_, j) => {
        const u = j / (N - 1), d = u * tail.len, w = t * (7 + 4 * wind);
        const wave = Math.sin(d * 14 - w + tail.ph) * 0.055 * u + Math.sin(d * 27 - w * 1.6 + tail.ph * 2) * 0.016 * u;
        const sag = -(1 - wind) * 0.5 * d * u - 0.05 * u * u + tail.a * d * (1 - 0.5 * wind);
        return new THREE.Vector3(0.09 + d * (0.96 - 0.04 * Math.sin(d * 9 - w)), sag + wave, tail.z + Math.sin(d * 11 - w * 0.9 + tail.ph) * 0.04 * u);
      });
      spine.forEach((p, j) => {
        const u = j / (N - 1), nx = spine[Math.min(N - 1, j + 1)], pr = spine[Math.max(0, j - 1)];
        const dx = nx.x - pr.x, dy = nx.y - pr.y, l = Math.hypot(dx, dy) || 1, wide = tail.w * clamp(0.35 + u * 2.2) * (0.9 + 0.1 * Math.sin(u * 9 - t * 8));
        const lit = clamp(dy / l * 1.6 + 0.15);
        ACROSS.forEach((a, i) => {
          const edge = i === 0 || i === ACROSS.length - 1, stripe = (u > 0.74 && u < 0.79) || (u > 0.85 && u < 0.9);
          if (edge) c.copy(ink); else if (stripe) c.copy(red).lerp(shade, 0.3 * (1 - lit)); else c.copy(cream).lerp(shade, clamp(0.45 - lit * 1.3) + (i === 3 ? 0.4 : 0));
          const k = (j * ACROSS.length + i) * 3;
          tail.cloth.pos.set([p.x - dy / l * a * wide, p.y + dx / l * a * wide, p.z + a * 0.02], k);
          tail.cloth.col.set([c.r, c.g, c.b], k);
        });
      });
      const end = spine[N - 1], before = spine[N - 3], dir = end.clone().sub(before).normalize();
      tail.fringe.forEach((f, i) => {
        const a = (i + 0.5) / 9 - 0.5, base = new THREE.Vector3(end.x - dir.y * a * tail.w, end.y + dir.x * a * tail.w, end.z);
        const tip = base.clone().addScaledVector(dir, 0.045).add(new THREE.Vector3(0, 0.008 * Math.sin(t * 13 + i * 2), 0));
        [base, base.clone().add(new THREE.Vector3(0, 0.007, 0)), tip, tip.clone().add(new THREE.Vector3(0, 0.002, 0))].forEach((q, k) => { f.pos.set([q.x, q.y, q.z], k * 3); f.col.set([cream.r, cream.g, cream.b], k * 3); });
        f.g.attributes.position.needsUpdate = f.g.attributes.color.needsUpdate = true;
      });
      tail.cloth.g.attributes.position.needsUpdate = tail.cloth.g.attributes.color.needsUpdate = true;
    }
  };
  set({ t: 0 });
  return { root, set };
};

// meadow     the living grass of the last picture over the rise, with flowers that thin out toward the top, and the gusts in it: inside a soft
//            band the blades lean away and turn silvery. state x (middle), z0 near edge, z1 far edge, t, g1 g2 g3 (world z of each front), k1 k2 k3
const meadow: ItemBuilder = () => {
  const root = new THREE.Group(), N = 26000, F = 900, pos = new Float32Array(N * 9), col = new Float32Array(N * 9), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const blades = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  blades.frustumCulled = false; root.add(blades);
  const flowers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1).scale(1, 0.45, 1), new THREE.MeshBasicMaterial(), F);
  flowers.frustumCulled = false; root.add(flowers);
  const tones = ['#5C8C2C', '#78A834', '#98BC40', '#B8C850', '#6E9C3A'].map(c => new THREE.Color(c)), silver = new THREE.Color('#DCEAC4'), root0 = new THREE.Color('#3E5C26');
  const petals = ['#FFF6E0', '#FFD23C', '#F4642C', '#7C8CF0'].map(c => new THREE.Color(c)), M = new THREE.Matrix4(), c = new THREE.Color();
  /** how the value noise of the field breaks the edges of a gust */
  const rough = (x: number, z: number) => 0.55 + 0.45 * Math.sin(x * 2.3 + 1.7 * Math.sin(z * 1.1)) * Math.sin(x * 0.9 - z * 0.7 + 2);
  const set = (s: State) => {
    const cx = s.x ?? 0, z0 = s.z0 ?? 0, z1 = s.z1 ?? 1, t = s.t ?? 0;
    for (let i = 0; i < N; i++) {
      // denser toward the lens, where each blade is seen
      const u = hash(i, 2) ** 1.25, z = z0 + (z1 - z0) * u, x = cx + (hash(i, 1) - 0.5) * (6 + 7 * u);
      const y = ground(x, z) - 0.02, h = (0.11 + 0.17 * hash(i, 4) ** 1.5) * (0.75 + 0.25 * Math.sin(x * 3.1) * Math.sin(z * 2.3));
      let gust = 0;
      for (let k = 1; k <= 3; k++) { const d = z - (s['g' + k] ?? -99) - 0.5 * Math.sin(x * 1.7 + k); gust += (s['k' + k] ?? 0) * Math.exp(-((d / 1.2) ** 2)); }
      gust = clamp(gust * rough(x, z) * 1.4);
      const sway = 0.035 * Math.sin(t * 3.4 + x * 1.9 + z * 1.3 + hash(i, 7) * 2) + 0.03;
      const tx = x + sway * h * 4 + (hash(i, 6) - 0.5) * 0.09, tz = z - (hash(i, 8) - 0.5) * 0.08 - h * 0.85 * gust, ty = y + h * (1 - 0.45 * gust);
      pos.set([x - 0.006, y, z, x + 0.006, y, z, tx, ty, tz], i * 9);
      c.copy(tones[Math.floor(hash(i, 9) * tones.length)]).lerp(silver, 0.75 * gust);
      col.set([root0.r, root0.g, root0.b, root0.r, root0.g, root0.b, c.r, c.g, c.b], i * 9);
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    for (let i = 0; i < F; i++) {
      const u = hash(i, 22) ** 2, z = z0 + (z1 - z0) * u, x = cx + (hash(i, 21) - 0.5) * (6 + 7 * u), r = 0.018 + 0.012 * hash(i, 23);
      const sway = 0.02 * Math.sin(t * 3.4 + x * 1.9 + z * 1.3);
      M.makeScale(r, r, r).setPosition(x + sway, ground(x, z) + 0.14 + 0.13 * hash(i, 24), z);
      flowers.setMatrixAt(i, M); flowers.setColorAt(i, petals[Math.floor(hash(i, 25) * petals.length)]);
    }
    flowers.instanceMatrix.needsUpdate = true; if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  };
  set({ t: 0 });
  return { root, set };
};

// sleeves    carry the arms of s04's two palms on beyond the lower edge of their card. ORIGIN = the card's grip, s = the hands' s
const sleeves: ItemBuilder = () => {
  const root = new THREE.Group(), flat = (c: string) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const shape = (pts: number[][], e: number) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * e / 200, y / 200))));
  for (const e of [-1, 1]) {
    const add = (pts: number[][], c: string, z: number) => { const m = new THREE.Mesh(shape(pts, e), flat(c)); m.position.z = z; root.add(m); };
    add([[64, -222], [216, -222], [392, -760], [148, -780]], '#2a1730', -0.0006);
    add([[72, -222], [208, -222], [380, -756], [158, -772]], '#3E6284', -0.0004);
    add([[72, -222], [112, -222], [228, -768], [158, -772]], '#33527A', -0.0002);
  }
  return { root };
};

// handshade  the soft shadow of the hands on the grass under them: ORIGIN = its middle, lying flat, radius 1 m (scale it)
const handshade: ItemBuilder = () => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(24,14,48,0.75)'); grad.addColorStop(0.55, 'rgba(24,14,48,0.5)'); grad.addColorStop(1, 'rgba(24,14,48,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  const root = new THREE.Group(); root.add(mesh);
  return { root };
};

// shoeshade  the soft violet shadow under a horseshoe on skin: a U open to the left, ORIGIN = its middle, facing +z, 1 m across (scale it)
const shoeshade: ItemBuilder = () => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.filter = 'blur(9px)'; g.strokeStyle = 'rgba(62,26,96,0.62)'; g.lineWidth = 56; g.lineCap = 'round';
  g.beginPath(); g.arc(128, 128, 80, -2.45, 2.45); g.stroke();
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false })));
  return { root };
};

/** what the warm sun and the grade of today would add to the painted earth is taken away here */
const SOIL_TINT = '#807a7c';
// soil       the earth round the find, painted for a lens half a metre away: a soft-rimmed disc of 1.2 m, round crumbs, a few small stones. ORIGIN = under the horseshoe
const soil: ItemBuilder = () => {
  const t0 = performance.now();
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, PPM = S / 1.2, R = (i: number, k: number) => hash(i * 17 + k, 41);
  g.fillStyle = '#76492f'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#5b4433'; g.fillRect(0, 0, S, S);
  // soft shapes are radial gradients, never g.filter: in software a filtered shape costs some 50 ms
  const blob = (x: number, y: number, r: number, col: string) => {
    const soft = g.createRadialGradient(x, y, 0, x, y, r); soft.addColorStop(0, col); soft.addColorStop(0.45, col); soft.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = soft; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  // slow changes of the brown, and the wet darker earth round the horseshoe
  for (let i = 0; i < 300; i++) blob(S / 2 + (R(i, 1) - 0.5) * 1100, S / 2 + (R(i, 2) - 0.5) * 1100, 20 + 70 * R(i, 3), ['rgba(104,78,58,0.4)', 'rgba(76,56,44,0.45)', 'rgba(96,68,48,0.4)'][i % 3]);
  blob(S / 2, S / 2, 0.12 * PPM, 'rgba(58,40,32,0.75)');
  // crumbs: broken shapes of 5-7 corners, mostly tiny, in clusters; each with a thin violet shadow
  const TONES = ['#66503c', '#53402f', '#6e5340', '#4d3a2c', '#624834'];
  const crumb = (x: number, y: number, r: number, i: number, col: string) => {
    const n = 5 + (i % 3); g.fillStyle = col; g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = r * 0.45; g.beginPath();
    for (let k = 0; k < n; k++) { const a = k / n * 6.283 + R(i, 9), q = r * (0.6 + 0.6 * R(i * 7 + k, 10)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8); }
    g.closePath(); g.fill(); g.stroke();
  };
  for (let i = 0; i < 6000; i++) {
    const cl = Math.floor(i / 24), loose = R(i, 5) < 0.2, spread = loose ? 500 : 26 + 60 * R(cl, 4);
    const x = S / 2 + (R(cl, 1) - 0.5) * 980 + (R(i, 6) - 0.5) * spread, y = S / 2 + (R(cl, 2) - 0.5) * 1100 + (R(i, 7) - 0.5) * spread;
    const r = R(i, 8) < 0.9 ? 0.9 + 1.1 * R(i, 3) : 2.2 + 3.4 * R(i, 4) ** 2, wet = Math.hypot(x - S / 2, y - S / 2) < 0.1 * PPM;
    crumb(x + r * 0.35, y + r * 0.4, r, i, 'rgba(56,30,70,0.35)');
    crumb(x, y, r, i, wet ? ['#493428', '#3f2d24', '#50392c'][i % 3] : TONES[i % 5]);
  }
  // a few thin straws
  g.lineCap = 'round'; g.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const a = R(i, 13) * 6.3, d = 130 + 160 * R(i, 11), x = S / 2 + Math.cos(i * 2.4) * d, y = S / 2 + Math.sin(i * 2.4) * d * 1.2, l = 40 + 60 * R(i, 14);
    for (const [dx, col] of [[2, 'rgba(56,30,70,0.35)'], [0, '#8c7354']] as const) { g.strokeStyle = col; g.beginPath(); g.moveTo(x + dx, y + dx); g.quadraticCurveTo(x + dx + Math.cos(a + 0.15) * l * 0.5, y + dx + Math.sin(a + 0.15) * l * 0.5, x + dx + Math.cos(a) * l, y + dx + Math.sin(a) * l); g.stroke(); }
  }
  g.globalCompositeOperation = 'destination-in';
  const rim = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2); rim.addColorStop(0, '#000'); rim.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rim; g.fillRect(0, 0, S, S);
  console.log('soil painted in ms', Math.round(performance.now() - t0));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const root = new THREE.Group(), disc = new THREE.Mesh(new THREE.CircleGeometry(0.6, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex, transparent: true, color: SOIL_TINT }));
  disc.receiveShadow = true; root.add(disc);
  // crumbs that stand up, and four or five small stones
  const round = new THREE.IcosahedronGeometry(1, 0), rough = new THREE.DodecahedronGeometry(1, 0), shadow = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const under = new THREE.MeshBasicMaterial({ color: '#38203c', transparent: true, opacity: 0.35, depthWrite: false });
  const tinted = (c: string) => new THREE.Color(c).multiply(new THREE.Color(SOIL_TINT));
  const earth = ['#66503c', '#53402f', '#6e5340', '#4d3a2c'].map(c => new THREE.MeshLambertMaterial({ color: tinted(c) })), stone = new THREE.MeshLambertMaterial({ color: tinted('#62493a'), flatShading: true });
  for (let i = 0; i < 41; i++) {
    const big = i >= 36, a = R(i, 21) * 6.3, d = (big ? 0.1 : 0.068) + (big ? 0.07 : 0.13) * R(i, 22), x = Math.cos(a) * d, z = Math.sin(a) * d * 1.3;
    const r = big ? 0.007 + 0.004 * R(i, 23) : 0.0022 + 0.0042 * R(i, 23) ** 2;
    const m = new THREE.Mesh(big ? rough : round, big ? stone : earth[i % 4]); m.castShadow = false; m.scale.set(r, r * 0.65, r * 0.85); m.position.set(x, r * 0.45, z); m.rotation.y = R(i, 24) * 6; root.add(m);
    const sh = new THREE.Mesh(shadow, under); sh.scale.set(r * 1.3, 1, r * 1.1); sh.position.set(x + r * 0.45, 0.0006, z + r * 0.35); root.add(sh);
  }
  return { root };
};

// mythblade  the raised arm and sabre of the rider in the old painting, drawn flat in picture units: ORIGIN = the fist, x right, y up, 1 unit = 1 pixel of 1080x1920
const mythblade: ItemBuilder = () => {
  const root = new THREE.Group(), flat = (col: string) => new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true });
  let order = 0;
  const poly = (pts: number[][], col: string, rim = 7) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const line = new THREE.BufferGeometry().setFromPoints([...pts, pts[0]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    if (rim) for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * rim, ny = (bx - ax) / l * rim;
      const q = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]].map(([x, y]) => new THREE.Vector2(x, y)))), flat('#22142a'));
      q.renderOrder = order; q.position.z = order++ * 0.02; root.add(q);
    }
    line.dispose();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), flat(col)); m.renderOrder = order; m.position.z = order++ * 0.02; root.add(m);
  };
  /** a rounded stroke from a to b */
  const stroke = (a: number[], b: number[], ra: number, rb: number, col: string) => {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), pts: number[][] = [];
    for (let i = 0; i <= 8; i++) { const q = t + Math.PI / 2 + i / 8 * Math.PI; pts.push([a[0] + Math.cos(q) * ra, a[1] + Math.sin(q) * ra]); }
    for (let i = 0; i <= 8; i++) { const q = t - Math.PI / 2 + i / 8 * Math.PI; pts.push([b[0] + Math.cos(q) * rb, b[1] + Math.sin(q) * rb]); }
    poly(pts, col, 6);
  };
  // the blade: 330 long, 20 wide, tapering in its last fifth, a gentle curve
  const ux = -0.6, uy = 0.8, nx = -0.8, ny = -0.6, back: number[][] = [], edge: number[][] = [], shine: number[][] = [];
  const along = (u: number, side: number) => { const k = u / 330, sag = 18 * Math.sin(Math.PI * k), d = 24 + u; return [ux * d + nx * (sag + side), uy * d + ny * (sag + side)]; };
  for (let i = 0; i <= 20; i++) {
    const k = i / 20, w = k < 0.8 ? 10 : 10 * Math.max(0.05, 1 - ((k - 0.8) / 0.2) ** 2);
    back.push(along(330 * k, -w)); edge.push(along(330 * k, w)); if (i < 19) shine.push(along(330 * k, w - 4));
  }
  poly([...back, ...[...edge].reverse()], '#c9cdd4', 5);
  poly([...shine, ...shine.map((_, i) => along(330 * i / 20, (i < 16 ? 10 : 10 - (i - 16) * 2.4) - 1)).reverse()], '#ffffff', 0);
  // upper arm, then the forearm with a bend at the elbow
  stroke([108, -47], [40, -58], 25, 21, '#7c7450');
  stroke([40, -58], [10, -15], 21, 17, '#857d58');
  stroke([15, -23], [7, -11], 20, 20, '#5e5840');
  // grip and pommel, the fist round it, the brass guard over the fist
  stroke([ux * -34, uy * -34], [ux * 20, uy * 20], 9, 8, '#5a3a2c');
  stroke([ux * -38, uy * -38], [ux * -34, uy * -34], 12, 12, '#d2a95a');
  stroke([-4, -6], [2, 6], 19, 18, '#d8a888');
  stroke([ux * 24 + nx * -24, uy * 24 + ny * -24], [ux * 24 + nx * 24, uy * 24 + ny * 24], 7, 7, '#d2a95a');
  return { root };
};

// oldshoe    the horseshoe of src/items/small.ts in a darker rust, for the sun at half a metre
const oldshoe: ItemBuilder = (...args) => {
  const built = small.horseshoe(...args);
  built.root.traverse(o => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m) return;
    // the clods on the iron are darkened with it
    if (m.customProgramCacheKey() !== 'small:shoe') { if (m.type === 'MeshStandardMaterial') m.color.multiplyScalar(0.3); return; }
    const own = m.onBeforeCompile.bind(m);
    m.onBeforeCompile = (s, r) => {
      own(s, r);
      s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb * 0.08 + vec3(0.9, 0.55, 0.25) * edge * uClean * 0.45', 'vec3(0.9, 0.55, 0.25) * edge * uClean * 0.12')
        .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb *= vec3(0.072, 0.068, 0.11);\n#include <lights_physical_fragment>');
    };
    m.customProgramCacheKey = () => 'today:shoe';
  });
  return built;
};

// lostcap    the ushanka in the grass: lying back on its crown, two broad flaps close to the body, the red star toward +z. ORIGIN = on the ground
const lostcap: ItemBuilder = () => {
  const root = new THREE.Group(), tip = new THREE.Group();
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; g.lineWidth = 5;
  for (let i = 0; i < 190; i++) { const x = hash(i, 1) * 256, y = hash(i, 2) * 256; g.strokeStyle = i % 3 ? '#c4bccc' : '#f4eef0'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 7, y + 8, x + 4, y + 19); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); map.colorSpace = THREE.SRGBColorSpace;
  const fur = (col: string) => new THREE.MeshStandardMaterial({ map, color: col, roughness: 1, emissive: col, emissiveIntensity: 0.2 });
  const body = fur('#77727e'), flaps = fur('#a39da8');
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
    const o = inked(geo, m, 0.0045, 1.4, 6); o.position.set(...pos); o.rotation.set(...rot); tip.add(o); return o;
  };
  put(new THREE.SphereGeometry(1, 36, 22).scale(0.12, 0.092, 0.104), body, [0, 0.082, -0.012]);
  // the turned-up front, broad, with the star
  put(new THREE.SphereGeometry(1, 30, 18).scale(0.09, 0.056, 0.026), flaps, [0, 0.092, 0.09], [-0.22, 0, 0]);
  for (const e of [-1, 1]) put(new THREE.SphereGeometry(1, 30, 18).scale(0.034, 0.078, 0.07), flaps, [e * 0.108, 0.064, 0.004], [0, 0, e * 0.34]);
  const star = (r: number) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; s.lineTo(Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ShapeGeometry(s); };
  for (const [r, col, z] of [[0.038, '#160c0e', 0.118], [0.029, '#d63a30', 0.1195]] as const) { const m = new THREE.Mesh(star(r), new THREE.MeshBasicMaterial({ color: col })); m.position.set(0, 0.096, z); m.rotation.x = -0.22; tip.add(m); }
  root.add(tip);
  return { root };
};

export const items: Record<string, ItemBuilder> = { hitchpost, ribbon, meadow, sleeves, handshade, shoeshade, soil, mythblade, oldshoe, lostcap };
