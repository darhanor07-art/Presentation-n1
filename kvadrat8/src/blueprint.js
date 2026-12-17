import * as THREE from 'three';
import { T } from './strings.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

const gridVS = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const gridFS = `precision highp float;
uniform vec3 uBg; uniform float uStep; uniform vec3 uP0; uniform vec3 uR; uniform vec3 uU; uniform vec2 uRes;
varying vec3 vW;
float gl2(vec2 p, float s){
  vec2 c = p/s; vec2 w = fwidth(c);
  vec2 g = abs(fract(c-0.5)-0.5)/max(w,vec2(1e-4));
  float l = 1.0-min(min(g.x,g.y),1.0);
  float fade = 1.0 - smoothstep(0.18,0.5,max(w.x,w.y));
  return l*fade;
}
void main(){
  vec3 d = vW - uP0; vec2 p = vec2(dot(d,uR), dot(d,uU));
  float mi = gl2(p,uStep), ma = gl2(p,uStep*5.0);
  vec2 q = gl_FragCoord.xy/uRes - 0.5;
  float vg = 1.0 - dot(q,q)*0.75;
  vec3 c = uBg + vec3(1.0)*(mi*0.11 + ma*0.16);
  c *= vg;
  gl_FragColor = vec4(c,1.0);
  #include <colorspace_fragment>
}`;

const nice = (v) => { const e = Math.pow(10, Math.floor(Math.log10(v))); const m = v / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; };

export function subHtml(s) {
  return s.replace(/(\d) (?=[\u0430-\u04FFa-zA-Z%°])/g, '$1\u00a0').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/[₀-₉]/g, (c) => '<sub>' + (c.charCodeAt(0) - 0x2080) + '</sub>');
}

export class Blueprint {
  constructor(ctx) { this.ctx = ctx; this.built = false; this.root = new THREE.Group(); this.root.name = 'blueprint'; ctx.scene.add(this.root); this.edgeMat = null; }

  build() {
    if (this.built) return; this.built = true;
    const ctx = this.ctx, size = ctx.f.size;
    const em = ctx.sides.lineMat({ w: 1.9, base: { color: new THREE.Color('#ffffff'), opacity: 0.88, toneMapped: false, depthTest: true } });
    em.polygonOffset = false;
    const fillMat = new THREE.MeshBasicMaterial({ color: 0x3b7bd8, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
    const edges = [];
    const walk = (o) => {
      if (o.userData.bp === 'hide') return;
      if (o.isMesh && !o.isInstancedMesh && !o.userData._bp) {
        const geo = o.geometry;
        if (geo && o.visible && geo.attributes.position) edges.push(o);
      }
      for (const c of o.children) walk(c);
    };
    walk(ctx.root);
    for (const m of edges) {
      const eg = new THREE.EdgesGeometry(m.geometry, 28);
      if (eg.attributes.position && eg.attributes.position.count > 0) {
        const sg = new LineSegmentsGeometry().fromEdgesGeometry(eg);
        const ls = new LineSegments2(sg, em);
        ls.frustumCulled = false; ls.renderOrder = 960; ls.layers.set(1); ls.userData._bp = true; ls.userData.bp = 'hide';
        m.add(ls);
      }
      eg.dispose();
      if (m.userData.bp === 'fill') {
        const f = new THREE.Mesh(m.geometry, fillMat); f.layers.set(1); f.userData._bp = true; f.userData.bp = 'hide'; f.renderOrder = 950; m.add(f);
      }
    }
    this.fillMat = fillMat;
    // сетка
    const { n, up } = ctx.planeBasis();
    const right = new THREE.Vector3().crossVectors(up, n).normalize();
    const step = nice((ctx.f.size * 2) / 24);
    const c = ctx.f.bp?.center || ctx.f.center;
    const depth = ctx.plane_ === 'H' ? size * 0.03 : size * 2.5;
    const p0 = c.clone().addScaledVector(n, -depth);
    this.gridMat = new THREE.ShaderMaterial({
      vertexShader: gridVS, fragmentShader: gridFS, toneMapped: false,
      uniforms: {
        uBg: { value: new THREE.Color(0x0b3a7e) }, uStep: { value: step }, uP0: { value: p0 }, uR: { value: right }, uU: { value: up },
        uRes: { value: new THREE.Vector2(1920, 1080) },
      },
    });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size * 120, size * 120), this.gridMat);
    g.matrixAutoUpdate = false; g.matrix.makeBasis(right, up, n).setPosition(p0);
    g.layers.set(1); g.renderOrder = -10; g.frustumCulled = false;
    this.root.add(g);
    ctx.sides.buildBlueprint();
  }
  resize(w, h) { if (this.gridMat) this.gridMat.uniforms.uRes.value.set(w * Math.min(window.devicePixelRatio || 1, 1.75), h * Math.min(window.devicePixelRatio || 1, 1.75)); }
}

export function sectionIcon(fig, color = '#dbe6f5') {
  const p = '<path d="M16 2 L5 16 H13 L11 26 L23 11 H15 Z"/>';   // молния
  return `<svg viewBox="0 0 28 28" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round">${p}</svg>`;
}

export function buildPanel(problem, n, isExample = false) {
  const dano = problem.dano.map((d) => `<div class="bp-d">${subHtml(d)}</div>`).join('');
  const lines = (isExample ? problem.solution : problem.hint) || [];
  const hint = lines.map((h) => {
    const cyr = (h.match(/[\u0400-\u04FF]/g) || []).length;
    if (/[a-z]{2}/.test(h)) return `<div class="hn">${subHtml(h)}</div>`;
    return cyr <= 3 ? `<div class="hf">${subHtml(h)}</div>` : `<div class="hi">${subHtml(h)}</div>`;
  }).join('');
  const cs = problem.case ? `<div class="bp-k bp-kc">${T.suspect}</div><div class="bp-cs">${problem.case.map((c) => `<div class="bp-c">${subHtml(c)}</div>`).join('')}</div>` : '';
  return `<div class="bp-h">${isExample ? T.bpExample(n) : T.bpProblem(n)}</div>
<div class="bp-k">${T.given}</div>${dano}${cs}
<div class="bp-k">${T.find}</div><div class="bp-n">${subHtml(problem.naiti)}</div>
<div class="bp-k bp-ks">${T.solve}</div><div class="bp-sol"><i></i><i></i><i></i><i></i></div>
<div class="hint${isExample ? ' sol' : ''}"><div class="hk">${isExample ? T.solution : T.hint}</div>${hint}</div>`;
}
