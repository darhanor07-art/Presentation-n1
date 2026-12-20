// Particle effects: gold burst (pulse) + pollen sparkles on open flowers.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

const BURST_VS = /* glsl */ `
attribute float aAge;
attribute float aSize;
uniform float uPx;
varying float vAge;
void main(){
  vAge = aAge;
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  gl_Position = projectionMatrix * mv;
  float vis = step(aAge, 0.999);
  gl_PointSize = vis * aSize * uPx / max(0.5, -mv.z);
}`;
const BURST_FS = /* glsl */ `
varying float vAge;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  a *= a;
  float fade = (1.0 - vAge);
  fade *= smoothstep(0.0, 0.08, vAge);
  vec3 col = mix(vec3(1.0, 0.86, 0.45), vec3(1.0, 0.55, 0.15), vAge) * 3.0;
  gl_FragColor = vec4(col * a * fade, a * fade);
}`;

export class Bursts {
  constructor(max = 260) {
    this.max = max;
    this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.age = new Float32Array(max).fill(1);
    this.life = new Float32Array(max).fill(1);
    this.size = new Float32Array(max).fill(0.1);
    this.cursor = 0;
    this.live = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAge', new THREE.BufferAttribute(this.age, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.uPx = { value: 600 };
    this.material = new THREE.ShaderMaterial({
      vertexShader: BURST_VS,
      fragmentShader: BURST_FS,
      uniforms: { uPx: this.uPx },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    this.rng = mulberry32(777);
  }
  get active() {
    return this.live > 0;
  }
  spawn(p, count = 46, speed = 1.6, spread = 0.25) {
    const r = this.rng;
    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      const sp = speed * (0.25 + r() * 0.9);
      this.pos[i * 3] = p.x + (r() - 0.5) * spread;
      this.pos[i * 3 + 1] = p.y + (r() - 0.5) * spread;
      this.pos[i * 3 + 2] = p.z + (r() - 0.5) * spread;
      this.vel[i * 3] = Math.sin(ph) * Math.cos(th) * sp;
      this.vel[i * 3 + 1] = Math.abs(Math.cos(ph)) * sp * 0.9 + 0.35;
      this.vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
      this.age[i] = 0;
      this.life[i] = 1.1 + r() * 1.0;
      this.size[i] = 0.07 + r() * 0.1;
    }
    this.points.geometry.attributes.aSize.needsUpdate = true;
  }
  update(dt, pxScale) {
    this.uPx.value = pxScale;
    let live = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] >= 1) continue;
      live++;
      this.age[i] += dt / this.life[i];
      const damp = Math.exp(-1.6 * dt);
      this.vel[i * 3] *= damp;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * damp + 0.18 * dt;
      this.vel[i * 3 + 2] *= damp;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.live = live;
    if (live || this._wasLive) {
      const g = this.points.geometry;
      g.attributes.position.needsUpdate = true;
      g.attributes.aAge.needsUpdate = true;
    }
    this._wasLive = live > 0;
  }
  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}

const SPARK_VS = /* glsl */ `
attribute float aOn;
attribute float aSeed;
uniform float uTime;
uniform float uPx;
varying float vA;
void main(){
  vec3 p = position;
  p.y += sin(uTime*0.6 + aSeed*20.0) * 0.06 + fract(uTime*0.08 + aSeed) * 0.0;
  p.x += sin(uTime*0.5 + aSeed*31.0) * 0.04;
  vec4 mv = modelViewMatrix * vec4(p,1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.5 + 0.5 * sin(uTime*2.2 + aSeed*40.0);
  vA = aOn * tw;
  gl_PointSize = aOn * (0.045 + 0.04*tw) * uPx / max(0.5, -mv.z);
}`;
const SPARK_FS = /* glsl */ `
varying float vA;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  gl_FragColor = vec4(vec3(1.0, 0.9, 0.55) * 2.2 * a * vA, a * vA);
}`;

/** Faint pollen sparkles around flower units. */
export class Sparkles {
  constructor(points /* [{p:[x,y,z], unit}] */, unitCount) {
    const n = points.length;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    this.unit = new Int16Array(n);
    this.on = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set(points[i].p, i * 3);
      seed[i] = Math.random();
      this.unit[i] = points[i].unit;
    }
    this.unitOn = new Float32Array(unitCount);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aOn', new THREE.BufferAttribute(this.on, 1).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 30);
    this.uniforms = { uTime: { value: 0 }, uPx: { value: 600 } };
    this.material = new THREE.ShaderMaterial({
      vertexShader: SPARK_VS,
      fragmentShader: SPARK_FS,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 19;
    this.points.visible = false;
  }
  setUnit(i, v) {
    this.unitOn[i] = v;
    let any = false;
    for (let k = 0; k < this.on.length; k++) {
      this.on[k] = this.unitOn[this.unit[k]];
      if (this.on[k] > 0.001) any = true;
    }
    this.points.visible = any;
    this.points.geometry.attributes.aOn.needsUpdate = true;
  }
  update(t, px) {
    this.uniforms.uTime.value = t;
    this.uniforms.uPx.value = px;
  }
  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
