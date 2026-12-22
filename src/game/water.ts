import * as THREE from "three";
import type { SkyUniforms } from "@/game/atmosphere";
import { WATER, WORLD } from "@/game/world";

/** Altura do espelho d'água. */
export const SURFACE = WATER - 0.14;
const RIPPLES = 6;

/** Luz filtrada pela água no que está submerso: cor que some com a fundura e teias de sol no fundo. */
export const SOAK_HEAD = "uniform sampler2D uDepth;";
export const SOAK = `
if (vWp.y < ${SURFACE.toFixed(2)}) {
  float wd = (texture2D(uDepth, fract(vWp.xz / ${WORLD}.0)).r * 255.0 - 40.0) / 28.0;
  if (wd > -0.9) {
    float sink = ${SURFACE.toFixed(2)} - vWp.y;
    vec3 soak = exp(-sink * vec3(0.26, 0.075, 0.055));
    float web = 0.0;
    if (uRich > 0.5) {
      vec2 q = vWp.xz * 0.085 + vWp.y * 0.03;
      float c1 = texture2D(uNoise, q + uTime * vec2(0.011, 0.007)).g;
      float c2 = texture2D(uNoise, q * 1.31 - uTime * vec2(0.009, 0.012)).g;
      web = pow(max(0.0, 1.0 - abs(c1 - c2) * 3.4), 6.0) * exp(-sink * 0.1);
    }
    reflectedLight.directDiffuse *= soak * (0.75 + web * 2.4);
    reflectedLight.indirectDiffuse *= soak;
  }
}`;

/** Água vista dos dois lados: por cima reflete o céu, por baixo abre a janela de luz. */
export function waterMaterial(sky: SkyUniforms, depth: THREE.DataTexture, rich: { value: number }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...sky, uDepth: { value: depth }, uRich: rich,
      uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 9, 0)) },
      uGlowAt: { value: new THREE.Vector3() },
      uGlow: { value: new THREE.Color(0) },
    },
    vertexShader: `varying vec3 vWp;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vWp;
      uniform sampler2D uNoise; uniform sampler2D uDepth; uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uAirHigh; uniform vec3 uAirLow; uniform float uTime; uniform float uDay; uniform float uCover;
      uniform float uRich; uniform vec4 uRip[${RIPPLES}]; uniform vec3 uGlowAt; uniform vec3 uGlow;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vWp.xz;
        float d = (texture2D(uDepth, fract(p / ${WORLD}.0)).r * 255.0 - 40.0) / 28.0;
        // Terra firme: nada de lençol d'água atravessando poço ou buraco.
        if (d < -1.3) discard;
        vec2 a = p * 0.034 + uTime * vec2(0.013, 0.009);
        vec2 b = p * 0.071 - uTime * vec2(0.011, 0.016);
        float e = 0.012;
        #define W(o) (texture2D(uNoise, a + o).g + texture2D(uNoise, b + o * 2.0).r * 0.7)
        float w0 = W(vec2(0.0));
        vec2 g = vec2(W(vec2(e, 0.0)) - w0, W(vec2(0.0, e)) - w0);
        // Anéis de quem entra, nada ou bate na água.
        float crest = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
          vec4 r = uRip[i];
          if (r.w <= 0.0) continue;
          vec2 q = p - r.xy;
          float len = length(q);
          float ring = len - r.z * 2.6;
          float amp = r.w * exp(-r.z * 1.7) * exp(-ring * ring * 5.0);
          g += q / max(0.05, len) * sin(ring * 9.0) * amp * 0.5;
          crest += amp * max(0.0, cos(ring * 9.0));
        }
        vec3 eye = normalize(cameraPosition - vWp);
        float far = 1.0 / (1.0 + distance(cameraPosition, vWp) * 0.02);
        vec3 n = normalize(vec3(-g.x * 2.4 * far, 1.0, -g.y * 2.4 * far));
        vec3 c;
        float alpha;
        if (cameraPosition.y < vWp.y) {
          // De baixo: um disco de céu em cima da cabeça, e em volta a água se espelha.
          float up = dot(-eye, n);
          float open = smoothstep(0.6, 0.74, up);
          vec3 above = mix(uAirLow, uAirHigh, smoothstep(0.6, 1.0, up)) * 1.05;
          float sun = max(0.0, dot(normalize(-eye + vec3(n.x, 0.0, n.z) * 0.5), uSunDir));
          above += uSunGlow * (pow(sun, 60.0) * 3.0 + pow(sun, 7.0) * 0.4);
          c = mix(fogColor * (0.9 + w0 * 0.35), above, open);
          alpha = 0.96;
        } else {
          float fres = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(n, eye)), 4.6);
          vec3 r = reflect(-eye, n);
          vec3 heaven = mix(uAirLow, uAirHigh, smoothstep(0.0, 0.55, abs(r.y)));
          if (uRich > 0.5) {
            float cl = texture2D(uNoise, r.xz / (abs(r.y) + 0.16) * 0.09 + uTime * vec2(0.0016, 0.0007)).r;
            heaven = mix(heaven, uAirLow * 1.15 + uSunGlow * 0.14, smoothstep(0.6 - uCover * 0.3, 0.84 - uCover * 0.3, cl) * 0.4);
          }
          vec3 deep = mix(vec3(0.05, 0.2, 0.2), vec3(0.01, 0.06, 0.085), smoothstep(0.5, 7.0, d)) * (0.12 + uDay * 0.88);
          // Sol atravessando a crista da onda.
          deep += vec3(0.02, 0.16, 0.13) * uDay * max(0.0, w0 - 0.8) * (1.0 + 2.0 * max(0.0, dot(-eye, uSunDir)));
          c = mix(deep, heaven, fres);
          float sun = max(0.0, dot(r, uSunDir));
          c += uSunGlow * (pow(sun, 420.0) * 7.0 + pow(sun, 40.0) * 0.22);
          // Fogueira, tocha e magia também se refletem.
          vec3 toGlow = uGlowAt - vWp;
          float gd = length(toGlow);
          float near = 1.0 / (1.0 + gd * gd * 0.07);
          c += uGlow * near * (pow(max(0.0, dot(r, toGlow / gd)), 26.0) * 1.6 + 0.05 * max(0.0, toGlow.y / gd));
          float foam = (1.0 - smoothstep(-0.5, 1.1, d)) * smoothstep(0.86, 1.12, w0 + sin(uTime * 0.8 + p.x * 0.2) * 0.05);
          foam = max(foam, crest * 0.7);
          c = mix(c, vec3(0.8, 0.86, 0.86) * (0.2 + uDay * 0.8), min(1.0, foam) * 0.55);
          // Perto da margem dá para ver o fundo; no fundo a água fecha.
          alpha = clamp(max(fres, smoothstep(-1.2, 6.5, d) * 0.9), 0.3, 0.97);
        }
        gl_FragColor = vec4(c, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** Anéis na superfície e raios de sol debaixo dela. */
export class Pool {
  readonly rays: THREE.Mesh;
  private readonly rip: THREE.Vector4[];
  private readonly glowAt: THREE.Vector3;
  private readonly glow: THREE.Color;
  private readonly deep = { value: 0 };
  private next = 0;

  constructor(scene: THREE.Scene, mat: THREE.ShaderMaterial, sky: SkyUniforms) {
    this.rip = mat.uniforms.uRip.value as THREE.Vector4[];
    this.glowAt = mat.uniforms.uGlowAt.value as THREE.Vector3;
    this.glow = mat.uniforms.uGlow.value as THREE.Color;
    const n = 26;
    const pos = new Float32Array(n * 12);
    const seed = new Float32Array(n * 12);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const s = [(i * 0.618) % 1, (i * 0.383 + 0.21) % 1, (i * 0.271 + 0.5) % 1];
      for (let k = 0; k < 4; k++) {
        pos.set([k & 1 ? 1 : -1, k >> 1, 0], (i * 4 + k) * 3);
        seed.set(s, (i * 4 + k) * 3);
      }
      const v = i * 4;
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    geo.setIndex(idx);
    this.rays = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: sky.uTime, uSunDir: sky.uSunDir, uSunGlow: sky.uSunGlow, uDay: sky.uDay, uDeep: this.deep },
        vertexShader: `attribute vec3 aSeed; uniform float uTime; uniform vec3 uSunDir; varying vec2 vU; varying float vA;
          void main() {
            // Cada raio mora num lugar do mundo e reaparece do outro lado quando fica para trás.
            vec2 home = aSeed.xy * 22.0;
            vec2 at = cameraPosition.xz + mod(home - cameraPosition.xz, 22.0) - 11.0;
            vec3 top = vec3(at.x, ${SURFACE.toFixed(2)}, at.y);
            vec3 down = -normalize(uSunDir + vec3(0.0, 0.6, 0.0));
            vec3 side = normalize(cross(down, top - cameraPosition + vec3(0.001)));
            float wide = 0.16 + aSeed.z * 0.5;
            vec3 w = top + down * position.y * (7.0 + aSeed.z * 5.0) + side * position.x * wide * (0.5 + position.y * 0.9);
            vU = position.xy;
            float d = distance(w, cameraPosition);
            vA = smoothstep(1.0, 3.5, d) * (1.0 - smoothstep(7.0, 11.5, length(at - cameraPosition.xz))) * (0.45 + 0.55 * sin(uTime * (0.5 + aSeed.z) + aSeed.x * 40.0));
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: `uniform vec3 uSunGlow; uniform float uDay; uniform float uDeep; varying vec2 vU; varying float vA;
          void main() {
            float a = (1.0 - vU.x * vU.x) * (1.0 - vU.y) * max(0.0, vA) * uDeep * uDay * 0.16;
            gl_FragColor = vec4((uSunGlow * 0.6 + vec3(0.2, 0.5, 0.45)) * a, 1.0);
          }`,
      }),
    );
    this.rays.frustumCulled = false;
    this.rays.renderOrder = 9;
    this.rays.visible = false;
    scene.add(this.rays);
  }

  /** Um anel novo em (x, z). `power`: 0,3 é um passo; 1,5 é um mergulho de cabeça. */
  ripple(x: number, z: number, power: number) {
    this.rip[this.next].set(x, z, 0, power);
    this.next = (this.next + 1) % this.rip.length;
  }

  update(dt: number, deep: number, light: THREE.PointLight) {
    for (const r of this.rip) if (r.w > 0 && (r.z += dt) > 3) r.w = 0;
    this.deep.value = deep;
    this.rays.visible = deep > 0.02;
    this.glowAt.copy(light.position);
    this.glow.copy(light.color).multiplyScalar(Math.min(1.5, light.intensity * 0.09));
  }

  dispose() {
    this.rays.removeFromParent();
    this.rays.geometry.dispose();
    (this.rays.material as THREE.Material).dispose();
  }
}
