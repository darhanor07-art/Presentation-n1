import * as THREE from 'three';
import { setAnisotropy } from './textures.js';

export const BP_BG = 0x0b3a7e;

const skyVS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; }`;
const skyFS = `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol;
varying vec3 vDir;
void main(){
  float y = vDir.y;
  vec3 c = y>0.0 ? mix(hor, top, pow(clamp(y,0.0,1.0),0.55)) : mix(hor, bot, pow(clamp(-y*3.0,0.0,1.0),0.6));
  float s = max(dot(normalize(vDir), sunDir),0.0);
  c += sunCol * (pow(s,900.0)*2.0 + pow(s,12.0)*0.18);
  gl_FragColor = vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeSky(top, hor, bot, sunDir, sunCol = '#fff2cf') {
  const m = new THREE.ShaderMaterial({
    vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) }, bot: { value: new THREE.Color(bot) },
      sunDir: { value: sunDir.clone().normalize() }, sunCol: { value: new THREE.Color(sunCol) },
    },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m);
  sky.frustumCulled = false; sky.renderOrder = -1000;
  sky.userData.bp = 'hide';
  return sky;
}

export class World {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.setClearColor(0x05070d, 1);
    host.appendChild(r.domElement);
    r.domElement.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    setAnisotropy(r.capabilities.getMaxAnisotropy());
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 1000);
    this.w = 1920; this.h = 1080; this.ui = 1;
    this._pmrem = new THREE.PMREMGenerator(r);
    this._envCache = new Map();
    this.onResize = [];
  }

  resize(cssW, cssH) {
    this.w = cssW; this.h = cssH; this.ui = cssW / 1920;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(cssW, cssH, false);
    this.camera.aspect = 16 / 9;
    this.camera.updateProjectionMatrix();
    this.onResize.forEach((f) => f(cssW, cssH));
  }

  /** окружение для отражений из градиента неба (кешируется) */
  env(top, hor, bot, boxes = false) {
    const key = top + hor + bot + boxes;
    let e = this._envCache.get(key);
    if (!e) {
      const sc = new THREE.Scene();
      const sky = makeSky(top, hor, bot, new THREE.Vector3(-0.5, 0.8, 0.4));
      sky.scale.setScalar(10);
      sc.add(sky);
      if (boxes) {
        const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 6.5), side: THREE.DoubleSide });
        for (const [x, y, z, sx, sy, ry] of [[-4, 5, 3, 5, 3, 0.9], [5, 3.5, -3, 4, 2.4, -2.2], [0, 7, 0, 6, 6, 0]]) {
          const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), bm); p.position.set(x, y, z);
          if (y === 7) p.rotation.x = Math.PI / 2; else p.rotation.y = ry; sc.add(p);
        }
      }
      e = this._pmrem.fromScene(sc, 0.02).texture;
      this._envCache.set(key, e);
    }
    return e;
  }

  /** Рендер: bp ∈ [0,1] — прогресс «шторки» чертежа слева направо */
  render(scene, bpScene, bp) {
    const r = this.renderer, cam = this.camera;
    const full = this.w, hh = this.h;
    if (bp < 0.001) {
      cam.layers.set(0);
      r.setScissorTest(false);
      r.setClearColor(scene.fog ? scene.fog.color : 0x05070d, 1);
      r.render(scene, cam);
      return;
    }
    const fog = scene.fog;
    if (bp > 0.999) {
      cam.layers.set(1); scene.fog = null;
      r.setScissorTest(false); r.setClearColor(BP_BG, 1);
      r.shadowMap.autoUpdate = false;
      r.render(scene, cam);
      r.shadowMap.autoUpdate = true;
      scene.fog = fog;
      return;
    }
    cam.layers.set(0); r.setScissorTest(false);
    r.setClearColor(fog ? fog.color : 0x05070d, 1);
    r.render(scene, cam);
    r.shadowMap.autoUpdate = false;
    const x = Math.round(bp * full);
    r.setScissorTest(true); r.setScissor(0, 0, x, hh); r.setViewport(0, 0, full, hh);
    cam.layers.set(1); scene.fog = null; r.setClearColor(BP_BG, 1);
    r.render(scene, cam);
    scene.fog = fog;
    r.setScissorTest(false);
    r.shadowMap.autoUpdate = true;
  }
}
