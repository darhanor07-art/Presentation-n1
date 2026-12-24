// Polished floors: the scene seen from below the floor plane, at half resolution, then laid over the floor, blurrier the further the
// reflected thing is from its contact, stronger at grazing angles.
import * as THREE from 'three';

export class Mirror {
  rt: THREE.WebGLRenderTarget;
  private raw: THREE.WebGLRenderTarget;
  private clean: THREE.ShaderMaterial;
  private pass = new THREE.Scene();
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private cam = new THREE.PerspectiveCamera();
  private plane = new THREE.Plane();
  uniforms = {
    tRefl: { value: null as THREE.Texture | null }, tReflD: { value: null as THREE.Texture | null },
    uReflVP: { value: new THREE.Matrix4() }, uReflPos: { value: new THREE.Vector3() }, uReflInv: { value: new THREE.Matrix4() }, uReflK: { value: 1 },
  };
  private patched = new WeakSet<THREE.Material>();

  constructor(w: number, h: number) {
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.raw = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(w, h) });
    // one broken or white-hot texel would spread over whole blocks of the blurred levels, so the picture is cleaned before they are made
    this.clean = new THREE.ShaderMaterial({
      uniforms: { t: { value: this.raw.texture } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D t; varying vec2 v; void main() { vec3 c = texture2D(t, v).rgb; bvec3 ok = lessThan(abs(c), vec3(1000.0)); gl_FragColor = vec4(ok.r && ok.g && ok.b ? clamp(c, 0.0, 4.0) : vec3(0.0), 1.0); }',
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.clean); quad.frustumCulled = false; this.pass.add(quad);
    this.uniforms.tRefl.value = this.rt.texture; this.uniforms.tReflD.value = this.raw.depthTexture;
  }
  patch(m: THREE.Material) {
    if (this.patched.has(m)) return;
    this.patched.add(m);
    const u = this.uniforms;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vMirW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vMirW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `uniform sampler2D tRefl, tReflD; uniform mat4 uReflVP, uReflInv; uniform vec3 uReflPos; uniform float uReflK; varying vec3 vMirW;\n` +
        sh.fragmentShader.replace('#include <opaque_fragment>', `{
          vec4 q = uReflVP * vec4(vMirW, 1.0); vec2 ruv = q.xy / q.w * 0.5 + 0.5;
          float d = texture2D(tReflD, ruv).x;
          vec4 h = uReflInv * vec4(ruv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); h.xyz /= h.w;
          float dist = d >= 0.99999 ? 6.0 : max(0.0, distance(h.xyz, uReflPos) - distance(vMirW, uReflPos));
          if (!(dist < 60.0)) dist = 60.0;
          float lod = clamp(0.6 + log2(1.0 + dist * 9.0) * 1.25 + roughnessFactor * 1.2, 0.0, 6.0);
          vec2 o = exp2(lod) * 0.6 / vec2(textureSize(tRefl, 0));
          vec3 rc = (textureLod(tRefl, ruv + vec2(o.x, o.y * 1.8), lod).rgb + textureLod(tRefl, ruv + vec2(-o.x, o.y * 0.6), lod).rgb
                   + textureLod(tRefl, ruv + vec2(o.x, -o.y * 0.6), lod).rgb + textureLod(tRefl, ruv + vec2(-o.x, -o.y * 1.8), lod).rgb) * 0.25;
          if (!(dot(rc, rc) < 400.0)) rc = vec3(0.0); rc = min(rc, vec3(3.0));   // a broken texel must not flood the floor
          vec3 V = normalize(cameraPosition - vMirW);
          float F = (0.22 + 0.75 * pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0)) * uReflK * (1.0 - 0.6 * roughnessFactor);
          F *= 1.0 / (1.0 + dist * 0.25);
          outgoingLight = outgoingLight * (1.0 - F * 0.55) + rc * F;
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'mirror';
    m.needsUpdate = true;
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, y: number, k: number, floors: THREE.Object3D[]) {
    const c = this.cam;
    c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far;
    cam.updateMatrixWorld();
    const p = cam.position.clone(), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    p.y = 2 * y - p.y; fwd.y = -fwd.y; up.y = -up.y;
    c.position.copy(p); c.up.copy(up); c.lookAt(p.clone().add(fwd)); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.uniforms.uReflVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.uniforms.uReflInv.value.copy(this.uniforms.uReflVP.value).invert();
    this.uniforms.uReflPos.value.copy(p); this.uniforms.uReflK.value = k;
    this.plane.set(new THREE.Vector3(0, 1, 0), -(y + 0.004));
    const was = floors.map(o => o.visible);
    for (const o of floors) o.visible = false;
    r.clippingPlanes = [this.plane];
    // the floor must not sample the target it is not part of: unbind while drawing into it
    this.uniforms.tRefl.value = null; this.uniforms.tReflD.value = null;
    r.setRenderTarget(this.raw); r.clear(); r.render(scene, c);
    r.clippingPlanes = [];
    r.setRenderTarget(this.rt); r.render(this.pass, this.flat);
    this.uniforms.tRefl.value = this.rt.texture; this.uniforms.tReflD.value = this.raw.depthTexture;
    floors.forEach((o, i) => { o.visible = was[i]; });
  }
}
