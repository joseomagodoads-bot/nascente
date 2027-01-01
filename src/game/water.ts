import * as THREE from "three";
import { BOREAL_LAKE } from "@/game/boreal-lake";
import { WaterReflection } from "@/game/water-reflection";
import { CLOUD_FIELD } from "@/game/clouds";
import type { SkyUniforms } from "@/game/atmosphere";
import { CHUNK, WATER, WATER_GAP, WORLD, chunkX, chunkZ, type World } from "@/game/world";

/** Altura do espelho d'água. */
export const SURFACE = WATER - WATER_GAP;
const RIPPLES = 6;

/** Os pedaços detalhados ocupam menos de 256 blocos de uma ponta à outra.
 * Um byte por coluna, sem interpolação: zero é seco, os demais são a fundura. */
const WATER_SIDE = 256;
export class WaterField {
  readonly cells = new Uint8Array(WATER_SIDE * WATER_SIDE);
  readonly texture = new THREE.DataTexture(this.cells, WATER_SIDE, WATER_SIDE, THREE.RedFormat);
  private readonly dirty = new Set<number>();
  private revision = -1;

  touch(id: number) {
    this.dirty.add(id);
  }

  sync(world: World, near: ReadonlyMap<number, unknown>) {
    // Fechar uma comporta pode secar um canal em vários pedaços.
    if (this.revision !== world.changes) {
      this.revision = world.changes;
      for (const id of near.keys()) this.dirty.add(id);
    }
    if (!this.dirty.size) return false;
    for (const id of this.dirty) {
      const x0 = chunkX(id) * CHUNK;
      const z0 = chunkZ(id) * CHUNK;
      const chunk = near.has(id) && world.has(x0, z0) ? world.chunk(chunkX(id), chunkZ(id)) : null;
      for (let z = z0; z < z0 + CHUNK; z++) {
        const row = (z & (WATER_SIDE - 1)) * WATER_SIDE;
        for (let x = x0; x < x0 + CHUNK; x++) {
          let depth = 0;
          if (chunk) {
            // Acima do bloco mais alto e do leito original há só água.
            // Mesmo com uma barragem, só a faixa inferior exige teste célula a célula.
            const bed = chunk.col[(x - x0) + (z - z0) * CHUNK];
            depth = Math.max(0, WATER - Math.max(bed, chunk.high));
            while (depth < WATER && world.isWater(x, WATER - 1 - depth, z)) depth++;
          }
          this.cells[row + (x & (WATER_SIDE - 1))] = depth;
        }
      }
    }
    this.dirty.clear();
    this.texture.needsUpdate = true;
    return true;
  }
}

/** Perto, a mesma coluna da simulação. O relevo suavizado fica só no horizonte. */
export const SOAK_HEAD = `
uniform sampler2D uDepth;
uniform sampler2D uLoaded;
uniform sampler2D uWaterCells;
float waterDepth(vec2 pos) {
  ivec2 chunk = ivec2(mod(floor(pos / ${CHUNK}.0), ${WORLD / CHUNK}.0));
  if (texelFetch(uLoaded, chunk, 0).r > 0.5) {
    ivec2 cell = ivec2(mod(floor(pos), ${WATER_SIDE}.0));
    float depth = texelFetch(uWaterCells, cell, 0).r * 255.0;
    return depth < 0.5 ? -2.0 : depth;
  }
  float coarse = (texture2D(uDepth, fract(pos / ${WORLD}.0)).r * 255.0 - 40.0) / 28.0;
  #ifdef BOREAL_WATER
    // Ao carregar o horizonte, zero é um quadro ainda sem dados. A água
    // da arena precisa ir até a névoa mesmo na qualidade mínima. Uma
    // célula local seca já retornou acima e nunca é coberta por este atalho.
    vec2 lake = pos - vec2(${BOREAL_LAKE.x}.0, ${BOREAL_LAKE.z}.0);
    if (coarse < -1.3 && dot(lake, lake) < 275.0 * 275.0) return 8.0;
  #endif
  return coarse;
}
// Distância às duas bordas mais próximas, só onde uma célula muda de seco para molhado.
float bankGap(vec2 pos, bool inWater) {
  vec2 local = fract(pos);
  vec2 edge = min(local, 1.0 - local);
  vec2 stepTo = step(vec2(0.5), local) * 2.0 - 1.0;
  vec2 center = floor(pos) + 0.5;
  float gap = 1.0;
  if (edge.x < 0.43 && (waterDepth(center + vec2(stepTo.x, 0.0)) > 0.0) != inWater) gap = edge.x;
  if (edge.y < 0.43 && (waterDepth(center + vec2(0.0, stepTo.y)) > 0.0) != inWater) gap = min(gap, edge.y);
  return gap;
}`;

/** Absorção no leito, cáusticas projetadas pelo sol e uma faixa úmida na margem. */
export const SOAK = `
{
  float sink = ${SURFACE.toFixed(2)} - vWp.y;
  if (sink > 0.0) {
    float wd = waterDepth(vWp.xz + vWn.xz * 0.015);
    if (wd > -0.9 && sink <= wd + 0.1) {
      vec3 absorb = exp(-sink * vec3(0.32, 0.105, 0.071));
      float web = 0.0;
      if (uRich > 0.5 && uDay > 0.06 && sink < 9.0 && vViewPosition.z < 46.0) {
        vec2 at = (vWp.xz + uSunDir.xz * sink / max(0.38, uSunDir.y)) * 0.16;
        vec2 a = texture2D(uNoise, at + uTime * vec2(0.018, -0.024)).rg;
        vec2 b = texture2D(uNoise, at.yx * 1.28 + a * 0.09 + uTime * vec2(0.014, 0.021)).gb;
        vec2 lines = abs(a - b);
        web = 1.0 - smoothstep(0.0, 0.049, min(lines.x, lines.y));
        web *= uDay * exp(-sink * 0.28) * (1.0 - smoothstep(28.0, 46.0, vViewPosition.z));
      }
      reflectedLight.directDiffuse *= absorb * (0.8 + web * 1.85);
      reflectedLight.indirectDiffuse *= absorb * vec3(0.78, 0.94, 1.0);
    }
  } else if (sink > -0.46 && uRich > 0.5 && vViewPosition.z < 38.0) {
    vec2 base = vWp.xz - vWn.xz * 0.02;
    float gap = bankGap(base, false);
    if (gap < 0.43) {
      float wash = texture2D(uNoise, vWp.xz * 0.31 + uTime * vec2(0.018, -0.025)).g;
      float wet = (1.0 - smoothstep(0.015, 0.14 + wash * 0.29, gap))
        * (1.0 - smoothstep(0.15, 0.45, -sink)) * (1.0 - smoothstep(25.0, 38.0, vViewPosition.z));
      vec3 viewWet = normalize(cameraPosition - vWp);
      float glimmer = pow(max(0.0, dot(reflect(-uSunDir, vWn), viewWet)), 32.0);
      reflectedLight.directDiffuse *= 1.0 - wet * 0.39;
      reflectedLight.indirectDiffuse *= 1.0 - wet * 0.46;
      reflectedLight.indirectDiffuse += wet * (uLow * 0.047 + uSunGlow * glimmer * 0.24);
    }
  }
}`;

/**
 * Marulho: ondas largas que erguem a água de verdade. Alto no fundo, quase nada
 * na beira, para não passar por cima da margem. `slope` é a inclinação da onda.
 */
const SWELL = `
float swell(vec2 p, float d, float away, out vec2 slope) {
  float amp = (0.22 + 0.78 * smoothstep(0.4, 5.0, d)) * (1.0 - smoothstep(60.0, 150.0, away));
  #ifdef BOREAL_WATER
    vec2 lakeOffset = p - vec2(${BOREAL_LAKE.x}.0, ${BOREAL_LAKE.z}.0);
    float openSea = (1. - smoothstep(230., 322., length(lakeOffset))) * smoothstep(2., 7., d);
    amp *= 1.0 + openSea * 1.7;
  #endif
  float h = 0.0; slope = vec2(0.0);
  vec4 w[4];
  w[0] = vec4(0.34, 0.13, 0.055, 1.15); w[1] = vec4(-0.24, 0.45, 0.034, 1.5);
  w[2] = vec4(0.72, 0.58, 0.017, 2.1); w[3] = vec4(-1.05, 0.42, 0.011, 2.6);
  for (int i = 0; i < 4; i++) {
    float a = dot(p, w[i].xy) + uTime * w[i].w;
    h += sin(a) * w[i].z; slope += cos(a) * w[i].z * w[i].xy;
  }
  slope *= amp;
  return h * amp;
}`;

/** Malha da água: fina em volta da câmera, larga no horizonte. */
export const POOL_STEP = 1.5;
export function poolGeometry(): THREE.BufferGeometry {
  const half = [0];
  for (let i = 1; i <= 26; i++) half.push(i * POOL_STEP);
  for (let v = 26 * POOL_STEP, step = POOL_STEP; v < 450; ) half.push((v = Math.min(450, v + (step *= 1.42))));
  const axis = [...half.slice(1).reverse().map((v) => -v), ...half];
  const n = axis.length;
  const pos = new Float32Array(n * n * 3);
  axis.forEach((z, j) => axis.forEach((x, i) => pos.set([x, 0, z], (i + j * n) * 3)));
  const idx: number[] = [];
  for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) {
    const v = i + j * n;
    idx.push(v, v + n, v + 1, v + 1, v + n, v + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Água vista dos dois lados: por cima reflete o céu, por baixo abre a janela de luz. */
export function waterMaterial(sky: SkyUniforms, depth: THREE.DataTexture, rich: { value: number }, loaded: THREE.DataTexture, cells: THREE.DataTexture, boreal = false) {
  return new THREE.ShaderMaterial({
    defines: boreal ? { BOREAL_WATER: 1 } : {},
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...sky, uDepth: { value: depth }, uLoaded: { value: loaded }, uWaterCells: { value: cells }, uRich: rich,
      uMirrorMap: { value: null }, uMirrorPV: { value: new THREE.Matrix4() }, uMirrorReach: { value: 0 },
      uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 9, 0)) },
      uGlowAt: { value: new THREE.Vector3() },
      uGlow: { value: new THREE.Color(0) },
    },
    vertexShader: `varying vec3 vWp; varying vec4 vMirror; uniform mat4 uMirrorPV; ${SOAK_HEAD} uniform float uTime;
      #include <fog_pars_vertex>
      ${SWELL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float deep = w.y < ${WATER - 1}.0 ? 1.0 : waterDepth(w.xz);
        vMirror = uMirrorPV * w;
        vec2 slope;
        w.y += swell(w.xz, deep, distance(w.xz, cameraPosition.xz), slope);
        vWp = w.xyz;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vWp; varying vec4 vMirror;
      uniform vec2 uFirmament; uniform vec3 uLow; uniform sampler2D uMirrorMap; uniform float uMirrorReach;
      uniform sampler2D uNoise; ${SOAK_HEAD} uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uAirHigh; uniform vec3 uAirLow; uniform float uTime; uniform float uDay; uniform float uCover;
      uniform float uRich; uniform vec4 uRip[${RIPPLES}]; uniform vec3 uGlowAt; uniform vec3 uGlow;
      #include <fog_pars_fragment>
      ${SWELL}
      ${CLOUD_FIELD}
      void main() {
        vec2 p = vWp.xz;
        float d = vWp.y < ${WATER - 1}.0 ? 1.0 : waterDepth(p);
        // Terra firme: nada de lençol d'água atravessando poço ou buraco.
        if (d < -1.3) discard;
        float dist = length(cameraPosition - vWp);
        vec3 eye = (cameraPosition - vWp) / max(0.001, dist);
        bool channel = vWp.y < ${WATER - 1}.0;
        bool detail = uRich > 0.5 && dist < 56.0;
        // Onda longa na geometria e ondulações menores cruzando o vento na superfície.
        vec3 a = texture2D(uNoise, p * vec2(0.059, 0.12) + uTime * vec2(0.018, 0.029)).rgb - 0.5;
        vec3 b = texture2D(uNoise, p.yx * vec2(0.11, 0.22) - uTime * vec2(0.023, 0.018)).rgb - 0.5;
        vec2 g = (a.gr * 0.19 + b.rg * 0.14);
        float fleck = a.b + b.g;
        #ifdef BOREAL_WATER
          float polar = (1. - smoothstep(236., 345., length(p - vec2(${BOREAL_LAKE.x}.0, ${BOREAL_LAKE.z}.0)))) * smoothstep(2., 6., d);
          g *= 1. + polar * .82;
        #endif
        if (detail) {
          vec3 chop = texture2D(uNoise, p * vec2(0.44, 0.83) + a.bg * 0.13 + uTime * vec2(-0.036, 0.067)).rgb - 0.5;
          float fade = 1.0 - smoothstep(21.0, 56.0, dist);
          g += chop.gb * 0.106 * fade;
          fleck += chop.r * fade;
        }
        float crest = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
          vec4 r = uRip[i];
          if (r.w <= 0.0) continue;
          vec2 q = p - r.xy;
          float len = length(q);
          float ring = len - r.z * 2.6;
          float amp = r.w * exp(-r.z * 1.7 - ring * ring * 5.0);
          g += q / max(0.05, len) * sin(ring * 9.0) * amp * 0.42;
          crest += amp * max(0.0, cos(ring * 9.0));
        }
        vec2 slope;
        swell(p, d, length(p - cameraPosition.xz), slope);
        vec2 tilt = slope * 1.42 + g / (1.0 + dist * 0.028);
        vec3 n = normalize(vec3(-tilt.x, 1.0, -tilt.y));
        vec3 c;
        float alpha;
        if (cameraPosition.y < vWp.y) {
          // Janela de Snell. Fora do cone crítico o céu desaparece no reflexo interno.
          float opening = smoothstep(0.65, 0.71, dot(-eye, n));
          vec3 through = refract(-eye, -n, 1.333);
          vec3 above = mix(uAirLow, uAirHigh, smoothstep(0.0, 0.92, through.y));
          float sun = max(0.0, dot(through, uSunDir));
          above += uSunGlow * (pow(sun, 155.0) * 4.5 + pow(sun, 8.0) * 0.48);
          vec3 inside = mix(uLow, uAirLow * vec3(0.12, 0.39, 0.47), 0.38 + fleck * 0.18);
          c = mix(inside, above * vec3(0.8, 1.0, 1.04), opening);
          alpha = 0.96;
        } else {
          float cosine = clamp(dot(n, eye), 0.0, 1.0);
          float fres = 0.041 + 0.94 * pow(1.0 - cosine, 4.45);
          vec3 r = reflect(-eye, n);
          vec3 heaven = mix(uAirLow, uAirHigh, 1.0 - exp(-4.55 * abs(r.y)));
          if (uRich > 0.5) {
            float cl = cloudMass(cloudsAt(vWp, r)) - cloudLevel();
            heaven = mix(heaven, uAirLow * 1.05 + uSunGlow * 0.18, smoothstep(-0.05, 0.09, cl) * smoothstep(0.025, 0.15, r.y) * 0.63);
          }
          // A captura anterior é reprojetada pela posição no mundo, não pela tela.
          if (!channel && dist < uMirrorReach && vMirror.w > 0.0) {
            vec2 right = vec2(viewMatrix[0][0], viewMatrix[2][0]);
            vec2 offset = vec2(dot(tilt, right), dot(tilt, vec2(-right.y, right.x)));
            vec2 uv = vMirror.xy / vMirror.w * 0.5 + 0.5 + offset * vec2(0.16, 0.32);
            vec2 edge = min(uv, 1.0 - uv);
            float weight = smoothstep(0.0, 0.05, min(edge.x, edge.y))
              * (1.0 - smoothstep(uMirrorReach * 0.69, uMirrorReach, dist));
            vec3 mirror = texture2D(uMirrorMap, uv).rgb;
            heaven = mix(heaven, mirror, weight);
            fres = mix(fres, 0.125 + 0.87 * fres, weight);
          }

          // Absorção pelo caminho percorrido na água. O fundo real é desenhado
          // antes desta camada e continua visível na margem e nos canais.
          float depth = max(0.1, d - ${WATER_GAP});
          float path = depth / sqrt(0.438 + cosine * cosine * 0.562);
          float opacity = 1.0 - exp(-path * 0.285);
          vec3 body = mix(vec3(0.023, 0.208, 0.173), vec3(0.005, 0.048, 0.073), smoothstep(0.5, 6.0, depth));
          float exposure = channel ? uFirmament.y : 1.0;
          body *= (0.092 + uDay * exposure * 0.908) * (1.0 + fleck * 0.19);
          body += vec3(0.014, 0.064, 0.058) * uDay * exposure * max(0.0, fleck) * max(0.0, dot(-eye, uSunDir));
          alpha = fres + opacity * (1.0 - fres);
          // A água dispersa parte do brilho, sobretudo na faixa vermelha.
          heaven *= vec3(0.81, 0.91, 0.965);
          c = mix(body, heaven, fres / max(0.01, alpha));

          float sun = max(0.0, dot(r, uSunDir));
          float shine = pow(sun, 620.0) * 3.45 + pow(sun, 64.0) * 0.16;
          c += uSunGlow * shine;
          alpha = mix(alpha, 1.0, min(1.0, shine));
          vec3 toGlow = uGlowAt - vWp;
          float gd = max(0.01, length(toGlow));
          c += uGlow / (1.0 + gd * gd * 0.07) * (pow(max(0.0, dot(r, toGlow / gd)), 26.0) * 1.6 + 0.05 * max(0.0, toGlow.y / gd));

          // Escuma estreita apenas no contato com terra. As ondas desmancham
          // a linha branca em fiapos, sem cobrir cada quadrado de água rasa.
          float foam = crest * 0.76;
          #ifdef BOREAL_WATER
            // Estrias de espuma nas cristas mais altas, desfeitas pelo vento.
            float wind = smoothstep(.102,.26,vWp.y - ${SURFACE.toFixed(2)});
            foam += polar * wind * smoothstep(.25,.76,fleck + b.r*.3) * .72;
            c += polar * (vec3(.006,.033,.069)*(.25+fres) + vec3(.32,.66,.79)*pow(max(0.,r.y),8.)*.32);
          #endif
          float shoreRange = uRich > 0.5 ? 46.0 : 18.0;
          if (!channel && dist < shoreRange) {
            float shore = bankGap(p, true);
            float lap = 0.5 + 0.5 * sin(uTime * 1.7 + dot(p, vec2(1.1, 0.39)) + a.g * 5.6);
            float width = 0.065 + lap * 0.165 + fleck * 0.084;
            float lace = 1.0 - smoothstep(0.0, 0.039, abs(shore - width));
            float edge = 1.0 - smoothstep(0.0, max(0.03, width), shore);
            foam += (edge * 0.72 + lace * 0.55) * smoothstep(-0.32, 0.21, fleck + b.r * 0.36)
              * (1.0 - smoothstep(shoreRange * 0.63, shoreRange, dist));
          }
          foam = clamp(foam, 0.0, 1.0);
          c = mix(c, (uAirLow * 0.65 + uSunGlow * 0.57) * vec3(0.9, 1.0, 1.04), foam);
          alpha = mix(alpha, 1.0, foam);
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
  private readonly reflection: WaterReflection;

  constructor(scene: THREE.Scene, mat: THREE.ShaderMaterial, sky: SkyUniforms) {
    this.reflection = new WaterReflection(scene, mat, SURFACE);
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
        uniforms: { uTime: sky.uTime, uSunDir: sky.uSunDir, uSunGlow: sky.uSunGlow, uDay: sky.uDay, uDeep: this.deep, uNoise: sky.uNoise, uFineSky: sky.uFineSky },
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
          uniform sampler2D uNoise; uniform float uTime; uniform float uFineSky;
          void main() {
            float a = (1.0 - vU.x * vU.x) * (1.0 - vU.y) * max(0.0, vA) * uDeep * uDay * 0.14;
            if (uFineSky > 0.5) {
              vec2 at = vU * vec2(0.49, 0.15) + vec2(uTime * 0.063, vA * 0.13);
              a *= 0.35 + 1.35 * texture2D(uNoise, at).g;
            }
            gl_FragColor = vec4(uSunGlow * vec3(0.67, 1.08, 1.27) * a, 1.0);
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

  reflect(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, tier: number, ultra = false, interval = 0, shadow = false) {
    this.reflection.draw(renderer, camera, tier, ultra, interval, shadow);
  }

  dispose() {
    this.reflection.dispose();
    this.rays.removeFromParent();
    this.rays.geometry.dispose();
    (this.rays.material as THREE.Material).dispose();
  }
}
