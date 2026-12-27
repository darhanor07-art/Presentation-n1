// The dome: two painted plates blended (state.sky, sky2, skyK), each turned so that its sun stands where the chapter's sun is. It goes with the lens.
import * as THREE from 'three';
import { CH, SKIES, skyTurn, type SkyName } from '../../film/looks';
import { loadTex } from '../../engine/assets';
import battle from '../../../assets/sky/battle.jpg';
import ash from '../../../assets/sky/ash.jpg';
import sunset from '../../../assets/sky/sunset.jpg';
import dusk from '../../../assets/sky/dusk.jpg';
import dawn from '../../../assets/sky/dawn.jpg';
import winter from '../../../assets/sky/winter.jpg';
import spring from '../../../assets/sky/spring.jpg';
import today from '../../../assets/sky/today.jpg';
import seasons from '../../../assets/sky/seasons.jpg';

const URLS: Record<SkyName, string> = { battle, ash, sunset, dusk, dawn, winter, spring, today, seasons };

export function makeSky() {
  // Every plate is fetched now (cheap), but becomes a texture only when a frame asks for it: the decoding then happens in the upload, so that the first frame has it.
  const imgs = new Map<SkyName, HTMLImageElement>(), texs = new Map<SkyName, THREE.Texture>();
  for (const n of SKIES) if (n !== 'battle') { const i = new Image(); i.src = URLS[n]; imgs.set(n, i); }
  texs.set('battle', loadTex(URLS.battle, { repeat: true }));
  const tex = (n: SkyName) => {
    let t = texs.get(n);
    if (!t) {
      const img = imgs.get(n)!;
      if (!img.complete || !img.naturalWidth) return texs.get('battle')!;
      t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; texs.set(n, t);
    }
    return t;
  };
  const u = { a: { value: texs.get('battle')! }, b: { value: texs.get('battle')! }, oa: { value: 0 }, ob: { value: 0 }, k: { value: 0 }, dim: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D a, b; uniform float oa, ob, k, dim; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(a, vec2(vUv.x + oa, vUv.y)).rgb;
        if (k > 0.001) c = mix(c, texture2D(b, vec2(vUv.x + ob, vUv.y)).rgb, k);
        gl_FragColor = vec4(mix(c, c * vec3(0.12, 0.09, 0.2), dim), 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(291, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.5625), m);
  dome.frustumCulled = false; dome.renderOrder = -5;
  return {
    mesh: dome,
    update(a: number, b: number, k: number, dim: number, turn: number, cam: THREE.Camera) {
      const na = SKIES[Math.round(a)] ?? 'battle', nb = SKIES[Math.round(b)] ?? na;
      // lifted a little so that the plate's horizon sits on the far ridge
      dome.position.set(cam.position.x, 0, cam.position.z);
      u.a.value = tex(na); u.b.value = tex(k > 0.001 ? nb : na); u.k.value = k; u.dim.value = dim;
      u.oa.value = -(skyTurn(na, CH[na].sun) + turn) / (2 * Math.PI); u.ob.value = -(skyTurn(nb, CH[nb].sun) + turn) / (2 * Math.PI);
    },
  };
}
