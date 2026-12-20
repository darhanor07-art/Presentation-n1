// Post processing: RenderPass -> UnrealBloom -> grade (vignette, grain, warm) -> OutputPass (AgX).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.018 },
    uVignette: { value: 0.55 },
    uWarm: { value: 0.06 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uWarm;
    varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.85, 0.15, length(q * vec2(1.05, 1.0)));
      c.rgb *= mix(1.0 - uVignette, 1.0, v);
      // warm grade: lift reds in highlights, cool the deep shadows slightly
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb, c.rgb * vec3(1.06, 1.0, 0.92), uWarm * 4.0 * smoothstep(0.05, 0.6, l));
      c.rgb = 0.18 * pow(max(c.rgb, vec3(0.0)) / 0.18, vec3(1.14)); // gentle S-curve around mid grey
      c.rgb += vec3(0.002, 0.004, 0.012) * (1.0 - smoothstep(0.0, 0.12, l));
      float g = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 100.0) - 0.5;
      c.rgb += g * uGrain * (0.25 + 0.75 * (1.0 - smoothstep(0.0, 0.5, l)));
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera, opts = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: opts.msaa || 0 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.55, 0.6, 0.85);
  const grade = new ShaderPass(GradeShader);
  const output = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(grade);
  composer.addPass(output);

  let half = false;
  const baseSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => (half ? baseSetSize(Math.max(2, Math.floor(w / 2)), Math.max(2, Math.floor(h / 2))) : baseSetSize(w, h));

  const api = {
    composer, bloom, grade,
    setTier(tier, w, h) {
      half = tier !== 'high';
      bloom.enabled = tier !== 'min';
      grade.uniforms.uGrain.value = tier === 'high' ? 0.018 : 0;
      const samples = tier === 'high' ? 4 : 0;
      for (const target of [composer.renderTarget1, composer.renderTarget2]) {
        if (target.samples !== samples) {
          target.dispose();
          target.samples = samples;
        }
      }
      if (w && h) bloom.setSize(w * composer._pixelRatio, h * composer._pixelRatio);
    },
    setSize(w, h, dpr) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    },
    render(dt, t) {
      grade.uniforms.uTime.value = t;
      composer.render(dt);
    },
    dispose() {
      composer.dispose();
      renderPass.dispose && renderPass.dispose();
      bloom.dispose();
      output.dispose();
      grade.dispose && grade.dispose();
      rt.dispose();
    },
  };
  return api;
}
