// Signs (spec.signs): big extruded letters standing in the world (outlines: tools/bake/type.py -> assets/type.json, letters of «АТ», «ҚЫЛЫШ»,
// «ТАНК» only). pos = middle of the base line, h = capital height in metres, yaw 0 faces +z. rise 0..1 = up out of the ground line (cut off below
// it), op by coverage, glow = light of their own for the bloom. Cream faces that keep their colour in any light, lit and violet sides, a thin
// dark edge, real shadows, part of the haze.
import * as THREE from 'three';
import { smoothOut } from '../lib/bin';
import type { FrameSpec, Sign } from '../types';
import type { Layer, LayerCtx } from './layers';
import { skyOf } from './light';
import type { Sky } from './light';
import type_ from '../../assets/type.json';

interface Glyph { adv: number; cmds: (string | number)[][] }
const TYPE = type_ as unknown as { cap: number; glyphs: Record<string, Glyph>; kern: Record<string, number> };
const DEPTH = 0.16, TRACK = 45;

const geos = new Map<string, THREE.BufferGeometry>();
/** one letter, capital height 1, base line on y = 0, back at z = -DEPTH / 2 */
function letter(ch: string) {
  let g = geos.get(ch);
  if (g) return g;
  const path = new THREE.ShapePath(), k = 1 / TYPE.cap;
  for (const c of TYPE.glyphs[ch].cmds) {
    const v = c.slice(1).map(x => (x as number) * k);
    if (c[0] === 'M') path.moveTo(v[0], v[1]); else if (c[0] === 'L') path.lineTo(v[0], v[1]);
    else if (c[0] === 'Q') path.quadraticCurveTo(v[0], v[1], v[2], v[3]); else if (c[0] === 'C') path.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5]);
  }
  const bevel = 0.016;
  // TrueType turns the outer rings clockwise
  g = new THREE.ExtrudeGeometry(path.toShapes(false), { depth: DEPTH - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -(DEPTH - 2 * bevel) / 2);
  smoothOut(g);
  geos.set(ch, g);
  return g;
}

const VERT = `varying vec3 vN, vW, vO; varying float vZ;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vO = normal; vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`;
const HEAD = `precision highp float;
uniform vec3 uSunDir, uSun, uTop, uBot, uFog, uCol; uniform float fogNear, fogFar, uOp, uGlow, uFloor, uExpo;
varying vec3 vN, vW, vO; varying float vZ;
void cut(){ if (vW.y < uFloor) discard; }
vec4 cover(vec3 c){ float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float a = uOp >= 0.999 ? 1.0 : uOp + (n - 0.5) * 0.25; if (a < 0.03) discard; return vec4(c, clamp(a, 0.0, 1.0)); }`;
const FRAG = HEAD + `
void main(){
  cut();
  vec3 n = normalize(vN);
  float lit = smoothstep(-0.05, 0.45, dot(n, uSunDir));
  float face = smoothstep(0.55, 0.92, abs(vO.z));
  // the face: mostly its own colour, a little of the light, a soft fall toward the foot
  vec3 sunHue = uSun / max(max(uSun.r, max(uSun.g, uSun.b)), 1e-3);
  float hgt = clamp((vW.y - uFloor) * 0.6, 0.0, 1.0);
  vec3 f = uCol * (0.66 + 0.2 * lit * sunHue + 0.06 * uTop) * mix(0.9, 1.04, hgt);
  vec3 violet = uCol * vec3(0.17, 0.10, 0.27) + uTop * 0.07;
  vec3 warm = uCol * sunHue * vec3(0.78, 0.55, 0.38);
  vec3 side = mix(violet, warm, lit);
  vec3 c = mix(side, f, face) / uExpo;
  c += uCol * uGlow * (0.4 + 1.4 * face);
  c = mix(c, uFog, smoothstep(fogNear, fogFar, vZ) * 0.7);
  gl_FragColor = cover(c);
}`;
const INKV = `attribute vec3 aOut; varying vec3 vN, vW, vO; varying float vZ;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * aOut); float px = distance(w.xyz, cameraPosition) * 2.0 / (projectionMatrix[0][0] * 1080.0);
  w.xyz += n * clamp(0.02, 1.6 * px, 3.6 * px); vW = w.xyz; vN = n; vO = n; vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`;
const INKF = HEAD + `
void main(){ cut(); gl_FragColor = cover(mix(vec3(0.012, 0.005, 0.012), uFog, smoothstep(fogNear, fogFar, vZ) * 0.7)); }`;

interface Built { group: THREE.Group; face: THREE.Mesh[]; uni: Record<string, THREE.IUniform> }

export class SignLayer implements Layer {
  group = new THREE.Group();
  private built = new Map<string, Built>();

  private make(s: Sign): Built {
    const key = `${s.id}|${s.txt}`;
    let b = this.built.get(key);
    if (b) return b;
    const uni = { uSunDir: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
      uCol: { value: new THREE.Color() }, fogNear: { value: 1e5 }, fogFar: { value: 2e5 }, uOp: { value: 1 }, uGlow: { value: 0 }, uFloor: { value: 0 }, uExpo: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, alphaToCoverage: true });
    const ink = new THREE.ShaderMaterial({ vertexShader: INKV, fragmentShader: INKF, uniforms: uni, side: THREE.BackSide, alphaToCoverage: true });
    const group = new THREE.Group(), face: THREE.Mesh[] = [], chars = [...s.txt].filter(c => TYPE.glyphs[c]);
    let x = 0; const at = chars.map((c, i) => { const x0 = x; x += (TYPE.glyphs[c].adv + (i < chars.length - 1 ? (TYPE.kern[c + chars[i + 1]] ?? 0) + TRACK : 0)) / TYPE.cap; return x0; });
    chars.forEach((c, i) => {
      const m = new THREE.Mesh(letter(c), mat), line = new THREE.Mesh(letter(c), ink);
      m.position.x = line.position.x = at[i] - x / 2; m.castShadow = true; m.frustumCulled = line.frustumCulled = false;
      group.add(m, line); face.push(m);
    });
    this.group.add(group);
    b = { group, face, uni }; this.built.set(key, b);
    return b;
  }

  update(spec: FrameSpec, ctx: LayerCtx) {
    for (const b of this.built.values()) b.group.visible = false;
    const list = spec.signs ?? [];
    if (!list.length) return;
    const sky: Sky = skyOf(ctx);
    for (const s of list) {
      const op = s.op ?? 1, rise = Math.min(1, Math.max(0, s.rise ?? 1));
      if (op <= 0.01 || rise <= 0.001) continue;
      const b = this.make(s), u = b.uni;
      b.group.visible = true;
      b.group.position.set(s.pos[0], s.pos[1] - (1 - rise) * s.h * 1.06, s.pos[2]); b.group.rotation.set(0, s.yaw ?? 0, 0); b.group.scale.setScalar(s.h);
      for (const m of b.face) m.castShadow = op > 0.5;
      u.uSunDir.value.copy(sky.dir); u.uSun.value.copy(sky.sun); u.uTop.value.copy(sky.top); u.uBot.value.copy(sky.bot); u.uFog.value.copy(sky.fog);
      u.fogNear.value = sky.fogNear; u.fogFar.value = sky.fogFar; u.uCol.value.set(s.col ?? '#FFF1D8'); u.uOp.value = op; u.uGlow.value = s.glow ?? 0;
      // standing: the ground hides what is below. rising: cut at the base line, so that it comes out of the line and not out of nowhere
      u.uFloor.value = rise < 0.999 ? s.pos[1] : s.pos[1] - s.h * 0.3; u.uExpo.value = ctx.pal.expo || 1;
    }
  }
}
