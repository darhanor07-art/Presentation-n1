import * as THREE from 'three';

/* LitCard: сурет-карточка + 4 жарықтан «жастық» нормаль бойынша жарық, rim-жарық (жарыққа қарай ығысқан силуэт),
   сия көтеру; көлеңке үшін «қос» (alphaTest depth). Өз кодымыз. */
const VS = `varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FS = `precision highp float;
uniform sampler2D map; uniform vec2 uPx; uniform vec3 uLP[4]; uniform vec3 uLC[4]; uniform vec3 uAmb; uniform float uAlpha;
uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uFwd; uniform vec2 uRimDir; uniform vec3 uRimCol; uniform float uRimK;
varying vec2 vUv; varying vec3 vW;
void main(){
  vec4 c = texture2D(map, vUv);
  float a = c.a;
  // жастық нормаль: 8 үлгі
  vec2 g = vec2(0.0);
  for(int i=0;i<8;i++){
    float an = float(i)*0.785398; vec2 d = vec2(cos(an), sin(an));
    g += d * texture2D(map, vUv + d*uPx*16.0).a;
  }
  g /= 8.0;
  vec3 nl = normalize(vec3(-g*2.2, 1.0));
  vec3 N = normalize(uRight*nl.x + uUp*nl.y + uFwd*nl.z);
  vec3 lit = vec3(0.0);
  for(int i=0;i<4;i++){
    vec3 L = uLP[i]-vW; float d2 = max(dot(L,L), 16.0); L = normalize(L);
    float wr = clamp((dot(N,L)+0.3)/1.3, 0.0, 1.0);
    lit += uLC[i] * (100.0/d2) / 3.14159 * wr;
  }
  vec3 base = c.rgb;
  vec3 col = base * (uAmb + lit * 0.55);
  float ink = 1.0 - max(base.r, max(base.g, base.b));
  col += ink*ink*vec3(0.10,0.075,0.065)*0.12;
  // rim: жарыққа қарай ығысқан силуэт, картаның артында
  float as = texture2D(map, vUv - uRimDir*uPx*16.0).a;
  float ra = clamp(as*(1.0-a)*1.7*uRimK, 0.0, 1.0);
  float oa = a + ra*(1.0-a);
  vec3 outc = (col*a + uRimCol*ra*(1.0-a)) / max(oa, 1e-4);
  gl_FragColor = vec4(outc, oa*uAlpha);
  if (gl_FragColor.a < 0.01) discard;
  #include <colorspace_fragment>
}`;

export function makeCardMaterial(map) {
  const lp = [], lc = [];
  for (let i = 0; i < 4; i++) { lp.push(new THREE.Vector3(0, 100, 0)); lc.push(new THREE.Vector3()); }
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      map: { value: map }, uPx: { value: new THREE.Vector2(1 / 512, 1 / 640) }, uLP: { value: lp }, uLC: { value: lc },
      uAmb: { value: new THREE.Vector3(0.66, 0.64, 0.78) }, uAlpha: { value: 1 },
      uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFwd: { value: new THREE.Vector3(0, 0, 1) },
      uRimDir: { value: new THREE.Vector2(-1, 0.4) }, uRimCol: { value: new THREE.Vector3(1, 0.85, 0.6) }, uRimK: { value: 1 },
    },
  });
}

/** көлеңке «қосы»: көрінбейтін, бірақ көлеңке түсіретін */
export function makeShadowTwin(geo, map) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, map, alphaTest: 0.5 }));
  m.castShadow = true; m.receiveShadow = false;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, map });
  m.userData.bp = 'hide';
  return m;
}

let poolTex = null;
export function contactPool() {
  if (!poolTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(26,14,56,0.6)'); r.addColorStop(0.6, 'rgba(26,14,56,0.35)'); r.addColorStop(1, 'rgba(26,14,56,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    poolTex = new THREE.CanvasTexture(c); poolTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 1; m.userData.bp = 'hide';
  return m;
}
