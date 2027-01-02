// Қала материалы: бір шейдер, барлық үй. Қабаттың нөмірі, жарқырауы, жылтыры, көлеңкесі төбе атрибутында.
import * as THREE from 'three';
import { SKYF, SKYU, worldMat } from './env';
import { MOSQUE } from './plan';

const TILE = [2.6, 3.2, 3.4, 2.0, 1.5, 2.2, 2.3, 1.7, 1.9, 2.4, 1.0, .5, 2.6, 1.4, 4.2, 1.5, 1.2, 2.6, 1.3, 1.5, .9, 1.2, 1.5, .55];
export const BUILD_V = /* glsl */`
in vec3 aCol; in vec4 aL; out vec3 vW, vN, vC; out vec2 vU; flat out float vL; out vec3 vA;
void main(){ mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = M * instanceMatrix;
  #endif
  vec4 w = M * vec4(position, 1.0); vW = w.xyz; vN = mat3(M) * normal; vC = aCol * aCol; vU = uv; vL = aL.x; vA = vec3(aL.y / 50.0, aL.z / 255.0, aL.w / 255.0);
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w; }`;
export const ROOM = /* glsl */`
/** мешіттің іші: аспан жарығы тек есік-терезеден жетеді */
vec4 room(vec3 w){ vec2 q = abs(w.xz - vec2(${MOSQUE.cx.toFixed(2)}, ${MOSQUE.cz.toFixed(2)})) - vec2(${(MOSQUE.hw + .3).toFixed(2)}, ${(MOSQUE.hd + .3).toFixed(2)}); float in_ = smoothstep(.35, -.55, max(q.x, q.y)) * smoothstep(21.0, 19.9, w.y); if (in_ < .003) return vec4(1, 1, 1, 0);
  float e = exp(-length(w.xz - vec2(${(MOSQUE.cx + MOSQUE.hw).toFixed(2)}, 0.0)) * .26) + exp(-length(w.xz - vec2(${(MOSQUE.cx - 3.1).toFixed(2)}, ${MOSQUE.hd.toFixed(2)})) * .24) + exp(-length(w.xz - vec2(${(MOSQUE.cx - 3.1).toFixed(2)}, ${(-MOSQUE.hd).toFixed(2)})) * .24); return vec4(mix(vec3(1), vec3(.74, .66, .55) * (1.05 - .018 * w.y) + vec3(.62, .58, .50) * e, in_), in_); }
`;
const BUILD_F = ROOM + SKYF + /* glsl */`
in vec3 vW, vN, vC; in vec2 vU; flat in float vL; in vec3 vA; uniform float uEm;
const float TL[24] = float[24](${TILE.map(x => x.toFixed(3)).join(',')});
void main(){
  int li = int(vL + .5); vec2 u = vU / TL[li]; vec3 V = vW - cameraPosition; float d = length(V); V /= d; vec3 n = normalize(vN); if (dot(n, V) > 0.0) n = -n;
  vec2 ux = dFdx(u), uy = dFdy(u); vec4 t = textureGrad(uBl, vec3(u, vL), ux, uy); vec3 m = t.rgb * 2.0; vec3 c = vC * m * m; bool lit = vA.x > .01; if (lit) c *= .10;
  // қайталанған фотоны үлкен дақпен бұзу + жерге жақын кір, жаңбыр ізі
  vec4 rm = room(vW); if (li < 15 && li != 10 && rm.a < .5) { float q = texture(uField, vec2(vU.x + vU.y * .3, vU.y) / 41.0).g, q2 = texture(uField, vec2(vU.x * 2.3, vU.y * .22) / 23.0).b; c *= .82 + .36 * q; if (abs(n.y) < .5 && vW.y < 14.0) { c *= mix(.66, 1.0, smoothstep(-.1, 1.15 + q, vW.y)); c *= 1.0 - .22 * smoothstep(.5, .68, q2); } }
  if (d < 30.0 && !lit) { float a = li == 21 || li == 19 || li == 17 || li == 16 || li == 15 ? .006 : li == 8 ? .05 : li == 13 || li == 11 ? .004 : .018; float h1 = textureGrad(uBl, vec3(u + ux, vL), ux, uy).a, h2 = textureGrad(uBl, vec3(u + uy, vL), ux, uy).a; vec3 sx = dFdx(vW), sy = dFdy(vW), r1 = cross(sy, n), r2 = cross(n, sx); float dt = dot(sx, r1); if (abs(dt) > 1e-10) { vec3 nn = abs(dt) * n - sign(dt) * ((h1 - t.a) * r1 + (h2 - t.a) * r2) * a * smoothstep(30.0, 8.0, d); n = normalize(nn); } }
  float nl = clamp(dot(n, uSun), 0.0, 1.0), sh = nl > .001 ? shadowAt(vW + n * .035, 0.0) * mix(cloudSun(vW.xz), 1.0, rm.a) : 0.0; vec3 L = uSunC * nl * sh + (mix(ambient(n), (uSky + uGnd) * .5 + vec3(.20, .13, .06), rm.a * .8) * rm.rgb + lampAt(vW, n)) * vA.z; vec3 col = c * L;
  // күн тиген жерден шағылған жылы жарық
  col += c * uSunC * .07 * max(0.0, .6 - n.y * .6) * vA.z * rm.rgb * smoothstep(9.0, 0.0, vW.y);
  if (vA.y > .01) { float f = pow(1.0 - max(dot(-V, n), 0.0), 5.0), g = vA.y; vec3 r = reflect(V, n); vec3 h = normalize(uSun - V); col += (skyAt(r, 0.0) * rm.rgb * (.04 + .8 * f) * g * .8 + uSunC * sh * pow(max(dot(n, h), 0.0), mix(20.0, 220.0, g)) * g * 1.1); }
  if (lit) col += vC * vA.x * uEm * (.72 + .28 * sin(uT * 2.1 + floor(vW.x * .7) * 3.1 + floor(vW.z * .7) * 5.3) * .25);
  o = vec4(fogged(col, vW), 1.0);
}`;
export const uEm = { value: 0 };
export const townMat = () => worldMat(BUILD_V, BUILD_F, { ...SKYU, uEm }, { side: THREE.DoubleSide });
/** көлеңке картасына арналған ең жеңіл материал */
export const depthMat = (inst = false) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `void main(){ mat4 M = modelMatrix;\n#ifdef USE_INSTANCING\nM = M * instanceMatrix;\n#endif\n gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0); }`, fragmentShader: `precision lowp float; out vec4 o; void main(){ o = vec4(1); }`, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, ...(inst ? {} : {}) });
