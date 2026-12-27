// Uniforms every material of the steppe reads, and the way they are hung onto a Lambert material (three gives sun, fill, shadow and haze).
import * as THREE from 'three';
import { fbm, tone, vigor, drift } from './land';

export const U = {
  uT: { value: 0 }, uWind: { value: 1 }, uSnow: { value: 0 }, uGreen: { value: 0 }, uFlowers: { value: 0 }, uTracks: { value: 0 }, uOver: { value: 0 },
  uHole: { value: 0 }, uWet: { value: 0 }, uOpen: { value: 0 }, uShade: { value: 0 }, uField: { value: null as THREE.Texture | null },
};
/** 512 x 512 m at 1 m: r = tone, g = vigor, b = soft noise for cloud shadows, a = flower drifts */
export function fieldTex(): THREE.DataTexture {
  const N = 512, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i - 255.5, z = j - 255.5, k = (j * N + i) * 4;
    d[k] = tone(x, z) * 255; d[k + 1] = vigor(x, z) * 255; d[k + 2] = fbm(x / 34, z / 34, 71) * 255; d[k + 3] = drift(x, z) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true;
  return t;
}
export const lin = (hex: string) => new THREE.Color(hex);
export const v3 = (hex: string) => { const c = lin(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

export const HEAD = `
uniform float uT, uWind, uSnow, uGreen, uFlowers, uTracks, uOver, uHole, uWet, uOpen, uShade;
uniform sampler2D uField;
vec4 field(vec2 p){ return texture2D(uField, p / 512.0 + 0.5); }
`;
/** big soft cloud shadows drifting over the land: 1 = sun, lower = in shadow */
export const CLOUD = `
float cloudSun(vec2 p){
  if (uShade <= 0.0) return 1.0;
  float n = texture2D(uField, (p + vec2(uT * 4.2, uT * 1.7)) / 330.0).b;
  return 1.0 - uShade * 0.8 * smoothstep(0.43, 0.6, n);
}
`;
/** the chapter's haze; a dark blue one (dusk) is taken down, or the far land glows like water against the sky */
export const HAZE = '(fogColor * mix(1.0, 0.55, smoothstep(0.02, 0.13, fogColor.b - fogColor.r) * (1.0 - smoothstep(0.1, 0.25, fogColor.r))))';
/** the fog of the chapter, but never fully: far things keep their form */
export const fogCap = (cap: string) => `#ifdef USE_FOG
  float fogF = smoothstep(fogNear, fogFar, vFogDepth);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, ${HAZE}, min(fogF, ${cap}));
#endif`;

export interface Patch { key: string; vHead?: string; vNormal?: string; vBegin?: string; fHead?: string; fColor?: string; fNormal?: string; fLight?: string; fFog?: string; uniforms?: Record<string, THREE.IUniform> }
/** a Lambert material with these pieces put in */
export function lambert(p: Patch, o: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial(o);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, p.uniforms ?? {});
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = v.replace('#include <common>', '#include <common>\n' + HEAD + (p.vHead ?? ''));
    if (p.vNormal) v = v.replace('#include <beginnormal_vertex>', p.vNormal);
    if (p.vBegin) v = v.replace('#include <begin_vertex>', p.vBegin);
    f = f.replace('#include <common>', '#include <common>\n' + HEAD + CLOUD + (p.fHead ?? ''));
    if (p.fColor) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + p.fColor);
    if (p.fNormal) f = f.replace('#include <normal_fragment_begin>', p.fNormal);
    if (p.fLight) f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + p.fLight);
    if (p.fFog) f = f.replace('#include <fog_fragment>', p.fFog);
    sh.vertexShader = v; sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'steppe:' + p.key;
  return m;
}
/** for the solid props (stones, wood, clods): vertex colours, snow on what looks up, cloud shadows */
export function solid(key: string, o: { snow?: number; side?: THREE.Side } = {}): THREE.MeshLambertMaterial {
  return lambert({
    key: 'solid' + key,
    vHead: 'varying vec3 vW; varying float vUp;\n',
    vBegin: `vec3 transformed = vec3(position);
      { vec4 w4 = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          w4 = instanceMatrix * w4; n = mat3(instanceMatrix) * n;
        #endif
        vW = (modelMatrix * w4).xyz; vUp = normalize(mat3(modelMatrix) * n).y; }`,
    fHead: 'varying vec3 vW; varying float vUp;\n',
    fColor: `{ float s = smoothstep(0.75 - uSnow * 0.95, 1.05 - uSnow * 0.75, vUp) * smoothstep(0.02, 0.35, uSnow);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${v3('#dfe6fa')}, s * ${(o.snow ?? 1).toFixed(2)});
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.55, 0.65), uWet); }`,
    fLight: 'reflectedLight.directDiffuse *= cloudSun(vW.xz);',
  }, { vertexColors: true, side: o.side ?? THREE.FrontSide });
}
