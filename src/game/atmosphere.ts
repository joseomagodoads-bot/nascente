import * as THREE from "three";
import type { BiomeId } from "@/game/content";

export type Air = {
  fog: number;
  zenith: number;
  near: number;
  far: number;
  sun: number;
  sunPower: number;
  hemiSky: number;
  hemiGround: number;
  hemiPower: number;
  mote: number;
  /** Velocidade do ar: x/z arrasta, y sobe (positivo) ou cai (negativo). */
  drift: [number, number, number];
  moteSize: number;
  moteAlpha: number;
};

/**
 * O fim da neblina nunca passa do raio de chunks carregados (48 blocos),
 * então nem terreno nem monstro surge no ar limpo.
 */
export const AIR: Record<BiomeId, Air> = {
  floresta: {
    fog: 0xb9d2cb, zenith: 0x5f9cc4, near: 14, far: 44, sun: 0xffe3b8, sunPower: 2.5,
    hemiSky: 0xcfe6f2, hemiGround: 0x5a5a3a, hemiPower: 1.5, mote: 0xf4efb0, drift: [0.25, 0.05, 0.12], moteSize: 0.06, moteAlpha: 0.7,
  },
  pantano: {
    fog: 0x7f8f7e, zenith: 0x5c6d68, near: 5, far: 32, sun: 0xd6dcae, sunPower: 1.3,
    hemiSky: 0xa9bcae, hemiGround: 0x3a4030, hemiPower: 1.5, mote: 0xb8e08a, drift: [0.1, 0.12, 0.06], moteSize: 0.07, moteAlpha: 0.75,
  },
  deserto: {
    fog: 0xe8cd9f, zenith: 0x6fa9cc, near: 16, far: 46, sun: 0xffe0a6, sunPower: 3,
    hemiSky: 0xf2e4c8, hemiGround: 0x8a6a42, hemiPower: 1.3, mote: 0xf2dcae, drift: [2.6, 0.1, 0.7], moteSize: 0.045, moteAlpha: 0.55,
  },
  gelo: {
    fog: 0xcfdfea, zenith: 0x7fa6c8, near: 9, far: 38, sun: 0xeaf3ff, sunPower: 2,
    hemiSky: 0xd8e8f6, hemiGround: 0x7d90a4, hemiPower: 1.4, mote: 0xffffff, drift: [0.9, -1.5, 0.4], moteSize: 0.075, moteAlpha: 0.9,
  },
  trevas: {
    fog: 0x2b2140, zenith: 0x0d0a1a, near: 5, far: 29, sun: 0x9a86d8, sunPower: 1.5,
    hemiSky: 0x8674b4, hemiGround: 0x40325a, hemiPower: 3, mote: 0xb48af0, drift: [0.1, 0.35, 0.1], moteSize: 0.06, moteAlpha: 0.8,
  },
  sagrado: {
    fog: 0xefe2c0, zenith: 0x9cc3dc, near: 14, far: 45, sun: 0xfff0c4, sunPower: 2.3,
    hemiSky: 0xfff6e0, hemiGround: 0xa89a74, hemiPower: 1.3, mote: 0xffe9a0, drift: [0.05, 0.4, 0.05], moteSize: 0.07, moteAlpha: 0.9,
  },
  vulcao: {
    fog: 0x6e4038, zenith: 0x2a1a1c, near: 6, far: 36, sun: 0xffa877, sunPower: 2.2,
    hemiSky: 0xc98a72, hemiGround: 0x5a2a1c, hemiPower: 1.6, mote: 0xff8a3c, drift: [0.4, 1.1, 0.2], moteSize: 0.06, moteAlpha: 1,
  },
};

const SUN_OFFSET = new THREE.Vector3(16, 26, 11);
const SHADOW_SPAN = 17;
const SHADOW_MAP = 1024;

/** Céu, luz e neblina que deslizam de um bioma para o outro. */
export class Atmosphere {
  readonly fog = new THREE.Fog(AIR.floresta.fog, AIR.floresta.near, AIR.floresta.far);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  private readonly zenith = new THREE.Color();
  private readonly dome: THREE.Mesh;
  private readonly tmp = new THREE.Color();
  private readonly motes: Sparks;
  private readonly moteColor = new THREE.Color();
  private readonly drift = new THREE.Vector3();
  private moteSize = 0.06;
  private moteAlpha = 0.8;
  private started = false;

  constructor(private readonly scene: THREE.Scene, moteCount: number) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: {
        uLow: { value: this.fog.color },
        uHigh: { value: this.zenith },
        uSun: { value: this.sun.color },
        uDir: { value: SUN_OFFSET.clone().normalize() },
      },
      vertexShader: `varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uSun; uniform vec3 uDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = mix(uLow, uHigh, smoothstep(0.02, 0.62, d.y));
          float s = max(0.0, dot(d, uDir));
          c += uSun * (pow(s, 6.0) * 0.12 + pow(s, 220.0) * 0.9);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 14), mat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -SHADOW_SPAN;
    cam.right = cam.top = SHADOW_SPAN;
    cam.near = 1;
    cam.far = 70;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0006;
    scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = this.fog;

    this.motes = new Sparks(moteCount);
    scene.add(this.motes.points);
    for (let i = 0; i < moteCount; i++) {
      const o = i * 3;
      this.motes.pos[o] = (Math.random() - 0.5) * MOTE_BOX;
      this.motes.pos[o + 1] = Math.random() * MOTE_TALL;
      this.motes.pos[o + 2] = (Math.random() - 0.5) * MOTE_BOX;
    }
  }

  /** Mistura para o ar do bioma. `snap` pula a transição (nascer, renascer). */
  update(dt: number, t: number, id: BiomeId, camera: THREE.Vector3, x: number, y: number, z: number, snap = false) {
    const air = AIR[id];
    const k = snap || !this.started ? 1 : 1 - Math.exp(-dt * 1.1);
    this.started = true;
    const mix = (c: THREE.Color, hex: number) => c.lerp(this.tmp.set(hex), k);
    mix(this.fog.color, air.fog);
    mix(this.zenith, air.zenith);
    mix(this.sun.color, air.sun);
    mix(this.hemi.color, air.hemiSky);
    mix(this.hemi.groundColor, air.hemiGround);
    mix(this.moteColor, air.mote);
    this.fog.near += (air.near - this.fog.near) * k;
    this.fog.far += (air.far - this.fog.far) * k;
    this.sun.intensity += (air.sunPower - this.sun.intensity) * k;
    this.hemi.intensity += (air.hemiPower - this.hemi.intensity) * k;
    this.moteSize += (air.moteSize - this.moteSize) * k;
    this.moteAlpha += (air.moteAlpha - this.moteAlpha) * k;
    this.drift.lerp(this.tmpV.set(...air.drift), k);

    this.dome.position.copy(camera);
    // Anda em passos de um texel, senão a sombra treme quando o herói anda.
    const step = (SHADOW_SPAN * 2) / SHADOW_MAP * 8;
    this.sun.target.position.set(Math.round(x / step) * step, Math.round(y), Math.round(z / step) * step);
    this.sun.position.copy(this.sun.target.position).add(SUN_OFFSET);
    this.driftMotes(dt, t, x, y, z);
  }

  private readonly tmpV = new THREE.Vector3();

  private driftMotes(dt: number, t: number, x: number, y: number, z: number) {
    const m = this.motes;
    const wrap = (v: number, c: number, span: number) => v - Math.round((v - c) / span) * span;
    for (let i = 0; i < m.count; i++) {
      const o = i * 3;
      const sway = Math.sin(t * 0.9 + i * 1.7) * 0.25;
      m.pos[o] = wrap(m.pos[o] + (this.drift.x + sway) * dt, x, MOTE_BOX);
      m.pos[o + 1] = wrap(m.pos[o + 1] + (this.drift.y + sway * 0.4) * dt, y + MOTE_TALL * 0.4, MOTE_TALL);
      m.pos[o + 2] = wrap(m.pos[o + 2] + (this.drift.z - sway) * dt, z, MOTE_BOX);
      m.col[o] = this.moteColor.r;
      m.col[o + 1] = this.moteColor.g;
      m.col[o + 2] = this.moteColor.b;
      m.size[i] = this.moteSize * (0.6 + ((i * 7) % 10) * 0.09);
      m.alpha[i] = this.moteAlpha * (0.55 + Math.sin(t * 1.6 + i * 2.3) * 0.45);
    }
    m.flush();
  }

  dispose() {
    this.dome.geometry.dispose();
    (this.dome.material as THREE.Material).dispose();
    this.motes.dispose();
    this.sun.dispose();
    this.scene.fog = null;
  }
}

const MOTE_BOX = 22;
const MOTE_TALL = 9;

/** Pontos redondos com cor, tamanho e transparência próprios. */
class Sparks {
  readonly points: THREE.Points;
  readonly pos: Float32Array;
  readonly col: Float32Array;
  readonly size: Float32Array;
  readonly alpha: Float32Array;
  private readonly geo = new THREE.BufferGeometry();
  private readonly mat: THREE.ShaderMaterial;

  constructor(readonly count: number) {
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 800 } },
      vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uScale;
        varying vec3 vC; varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(64.0, aSize * uScale / max(0.1, -mv.z));
          vC = aColor; vA = aAlpha * smoothstep(0.4, 1.6, -mv.z);
        }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vC, vA * smoothstep(1.0, 0.35, d));
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.onBeforeRender = (renderer, _s, camera) => {
      const h = renderer.domElement.height;
      this.mat.uniforms.uScale.value = h * 0.5 * camera.projectionMatrix.elements[5];
    };
  }

  flush() {
    for (const key of ["position", "aColor", "aSize", "aAlpha"]) this.geo.getAttribute(key).needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

type Puff = { n: number; color: number; size: number; speed: number; up: number; life: number; spread: number; fall?: number };

/** Poeira da rolagem, faísca de golpe, cinza de quem morre. */
export class Bursts {
  private readonly sparks: Sparks;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly full: Float32Array;
  private readonly base: Float32Array;
  private readonly fall: Float32Array;
  private readonly tmp = new THREE.Color();
  private next = 0;

  constructor(scene: THREE.Scene, count = 140) {
    this.sparks = new Sparks(count);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.full = new Float32Array(count).fill(1);
    this.base = new Float32Array(count);
    this.fall = new Float32Array(count);
    scene.add(this.sparks.points);
  }

  emit(x: number, y: number, z: number, p: Puff) {
    this.tmp.set(p.color);
    for (let i = 0; i < p.n; i++) {
      const id = this.next;
      this.next = (this.next + 1) % this.sparks.count;
      const o = id * 3;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random();
      this.sparks.pos[o] = x + Math.cos(a) * r * p.spread;
      this.sparks.pos[o + 1] = y + Math.random() * p.spread * 0.6;
      this.sparks.pos[o + 2] = z + Math.sin(a) * r * p.spread;
      this.vel[o] = Math.cos(a) * p.speed * (0.4 + r);
      this.vel[o + 1] = p.up * (0.4 + Math.random() * 0.9);
      this.vel[o + 2] = Math.sin(a) * p.speed * (0.4 + r);
      this.sparks.col[o] = this.tmp.r;
      this.sparks.col[o + 1] = this.tmp.g;
      this.sparks.col[o + 2] = this.tmp.b;
      this.life[id] = this.full[id] = p.life * (0.6 + Math.random() * 0.6);
      this.base[id] = p.size * (0.7 + Math.random() * 0.7);
      this.fall[id] = p.fall ?? 0;
    }
  }

  update(dt: number) {
    const s = this.sparks;
    const drag = Math.exp(-dt * 3);
    for (let i = 0; i < s.count; i++) {
      if (this.life[i] <= 0) {
        s.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const o = i * 3;
      this.vel[o] *= drag;
      this.vel[o + 1] = this.vel[o + 1] * drag - this.fall[i] * dt;
      this.vel[o + 2] *= drag;
      for (let a = 0; a < 3; a++) s.pos[o + a] += this.vel[o + a] * dt;
      const u = Math.max(0, this.life[i] / this.full[i]);
      s.alpha[i] = u * 0.8;
      s.size[i] = this.base[i] * (1.5 - u * 0.5);
    }
    s.flush();
  }

  dispose() {
    this.sparks.dispose();
  }
}

/** Capim que balança. O vértice traz em `sway` a própria altura. */
export function makeDecoMaterial(time: { value: number }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float sway; uniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float gust = sin(uTime * 1.6 + position.x * 0.5 + position.z * 0.35) + 0.4 * sin(uTime * 4.1 + position.x * 2.0);
         transformed.x += gust * sway * 0.16;
         transformed.z += gust * sway * 0.09;`,
      );
    // Lâmina de capim vista por trás recebe a mesma luz que pela frente.
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;");
  };
  return mat;
}

/**
 * Árvore e coluna: o que ficar entre a câmera e o herói vira um pontilhado,
 * em vez de tapar a luta ou empurrar a câmera.
 */
export function makeFeatureMaterial(hero: { value: THREE.Vector3 }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHero = hero;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uHero;")
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
         {
           vec3 v = -vViewPosition;
           float depth = v.z / min(-0.01, uHero.z);
           float off = length(v.xy - uHero.xy * depth) / max(0.2, depth);
           float open = (1.0 - smoothstep(0.9, 1.7, off)) * (1.0 - smoothstep(0.72, 0.9, depth));
           open = max(open, 1.0 - smoothstep(0.6, 1.4, -v.z));
           ivec2 g = ivec2(mod(gl_FragCoord.xy, 4.0));
           int bx = g.x ^ g.y;
           float grain = (float(((bx & 1) << 3) | ((g.y & 1) << 2) | (bx & 2) | ((g.y & 2) >> 1)) + 0.5) / 16.0;
           if (open * 0.94 > grain) discard;
         }`,
      );
  };
  return mat;
}

/** Água do pântano: transparente, com reflexo que anda. */
export function makeWaterMaterial(time: { value: number }) {
  const mat = new THREE.MeshLambertMaterial({
    color: 0x3c6e62,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position.xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vW; uniform float uTime;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         float w = sin(vW.x * 1.7 + uTime * 0.7 + sin(vW.y * 1.3 - uTime * 0.5) * 1.4) * sin(vW.y * 2.1 - uTime * 0.6 + sin(vW.x * 0.9) * 1.6);
         diffuseColor.rgb += smoothstep(0.72, 0.98, w) * 0.3;
         diffuseColor.a += smoothstep(0.72, 0.98, w) * 0.2;`,
      );
  };
  return mat;
}
