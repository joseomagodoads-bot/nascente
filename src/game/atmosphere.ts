import * as THREE from "three";
import type { BiomeId } from "@/game/content";
import { advanceSky, moonIndex, moonlight, skyDaylight } from "@/game/sky-clock";
import { CLOUD_FIELD, CLOUD_SKY } from "@/game/clouds";
import { RIDGES } from "@/game/sky-ridges";
import { WATER } from "@/game/world";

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
  /** Quanto do céu as nuvens cobrem, 0 a 1. */
  cover: number;
  mote: number;
  /** Velocidade do ar: x/z arrasta, y sobe (positivo) ou cai (negativo). */
  drift: [number, number, number];
  moteSize: number;
  moteAlpha: number;
  /** Silhueta das serras ao longe e cobertura de neve nos picos. */
  ridge?: number;
  snow?: number;
};

/** Ar de cada bioma ao meio-dia. A hora do dia escurece e esquenta estas cores. */
export const AIR: Record<BiomeId, Air> = {
  floresta: {
    ridge: 1,
    fog: 0xb6cde7, zenith: 0x2355a0, near: 16, far: 400, sun: 0xfff1d8, sunPower: 5.55,
    hemiSky: 0x9bb8e8, hemiGround: 0x867455, hemiPower: 1.47, cover: 0.405, mote: 0xf4efb0, drift: [0.25, 0.05, 0.12], moteSize: 0.05, moteAlpha: 0.6,
  },
  pantano: {
    fog: 0x8fa294, zenith: 0x587a86, near: 6, far: 150, sun: 0xe6e2b4, sunPower: 2.7,
    hemiSky: 0xa9bcae, hemiGround: 0x4a4c34, hemiPower: 1.8, cover: 0.75, mote: 0xb8e08a, drift: [0.1, 0.12, 0.06], moteSize: 0.07, moteAlpha: 0.75,
  },
  deserto: {
    ridge: 0.38, snow: 0,
    fog: 0xecd2a4, zenith: 0x3d86c6, near: 34, far: 390, sun: 0xffe8bc, sunPower: 5.2,
    hemiSky: 0xd8dce0, hemiGround: 0xa07a4a, hemiPower: 1.6, cover: 0.14, mote: 0xf2dcae, drift: [2.6, 0.1, 0.7], moteSize: 0.045, moteAlpha: 0.55,
  },
  gelo: {
    ridge: 1, snow: 1,
    fog: 0xc2d8ef, zenith: 0x355e9e, near: 14, far: 330, sun: 0xfff6ea, sunPower: 4.1,
    hemiSky: 0xbcd6f4, hemiGround: 0x8296ac, hemiPower: 1.6, cover: 0.5, mote: 0xffffff, drift: [0.9, -1.5, 0.4], moteSize: 0.075, moteAlpha: 0.9,
  },
  trevas: {
    fog: 0x3a2b52, zenith: 0x120c24, near: 10, far: 235, sun: 0xb39af0, sunPower: 3.4,
    hemiSky: 0xa292d0, hemiGround: 0x5c4878, hemiPower: 3, cover: 0.82, mote: 0xb48af0, drift: [0.1, 0.35, 0.1], moteSize: 0.06, moteAlpha: 0.8,
  },
  sagrado: {
    ridge: 0.72,
    fog: 0xf0e2c2, zenith: 0x64a4dc, near: 34, far: 400, sun: 0xfff2cc, sunPower: 4.5,
    hemiSky: 0xe6ecf4, hemiGround: 0xa89a74, hemiPower: 1.6, cover: 0.36, mote: 0xffe9a0, drift: [0.05, 0.4, 0.05], moteSize: 0.07, moteAlpha: 0.9,
  },
  vulcao: {
    fog: 0x7d4a3c, zenith: 0x33232a, near: 12, far: 240, sun: 0xffb184, sunPower: 4.2,
    hemiSky: 0xe0aa94, hemiGround: 0x8a4a30, hemiPower: 2.6, cover: 0.8, mote: 0xff8a3c, drift: [0.4, 1.1, 0.2], moteSize: 0.06, moteAlpha: 1,
  },
  mata: {
    fog: 0x819e86, zenith: 0x356378, near: 8, far: 178, sun: 0xffedbf, sunPower: 3.95,
    hemiSky: 0xb6d8cf, hemiGround: 0x677944, hemiPower: 2.12, cover: 0.64, ridge: 0.48, snow: 0,
    mote: 0xd3f780, drift: [0.11, 0.08, -0.04], moteSize: 0.058, moteAlpha: 0.7,
  },
  pedral: {
    fog: 0xb2bdc9, zenith: 0x385c8c, near: 27, far: 405, sun: 0xf0f4ff, sunPower: 4.35,
    hemiSky: 0xb6cce4, hemiGround: 0x718397, hemiPower: 1.82, cover: 0.44, ridge: 1, snow: 0.14,
    mote: 0xd9dde2, drift: [1.85, -0.22, 0.58], moteSize: 0.033, moteAlpha: 0.42,
  },
  prisma: {
    fog: 0xb7c6ec, zenith: 0x413f90, near: 22, far: 338, sun: 0xe9f8ff, sunPower: 3.68,
    hemiSky: 0xa2dfff, hemiGround: 0x7866bd, hemiPower: 1.78, cover: 0.21, ridge: 0.77, snow: 0.32,
    mote: 0x9affff, drift: [-0.07, 0.46, 0.06], moteSize: 0.065, moteAlpha: 0.92,
  },
  savana: {
    fog: 0xedcea4, zenith: 0x346eaa, near: 28, far: 373, sun: 0xffdfa6, sunPower: 4.96,
    hemiSky: 0xdde4e9, hemiGround: 0xb37742, hemiPower: 1.55, cover: 0.22, ridge: 0.25, snow: 0,
    mote: 0xffd276, drift: [1.26, 0.03, 0.41], moteSize: 0.049, moteAlpha: 0.65,
  },
  brejoazul: {
    fog: 0x86b5b5, zenith: 0x24657b, near: 7, far: 186, sun: 0xdff5ef, sunPower: 3.32,
    hemiSky: 0xa7e0ec, hemiGround: 0x426b6b, hemiPower: 2.04, cover: 0.69,
    mote: 0x85f6e4, drift: [0.16, 0.16, 0.24], moteSize: 0.051, moteAlpha: 0.79,
  },
  salinas: {
    fog: 0xf5d5d3, zenith: 0x598fc0, near: 33, far: 388, sun: 0xfff3e9, sunPower: 3.48,
    hemiSky: 0xdcdff2, hemiGround: 0xdbaab0, hemiPower: 1.32, cover: 0.1,
    mote: 0xffe8ef, drift: [1.64, 0.09, -0.37], moteSize: 0.041, moteAlpha: 0.56,
  },
  outono: {
    fog: 0xe1b17c, zenith: 0x5c728a, near: 14, far: 278, sun: 0xffda95, sunPower: 4.6,
    hemiSky: 0xe7d9cb, hemiGround: 0x975127, hemiPower: 1.64, cover: 0.37, ridge: 0.64, snow: 0.19,
    mote: 0xffaa37, drift: [0.48, -0.61, 0.19], moteSize: 0.091, moteAlpha: 0.83,
  },
};

/** O ar do Mundo Invertido, igual em todo bioma: cinza que sobe e nenhuma hora do dia. */
export const UNDER_AIR: Air = {
  fog: 0x82565b, zenith: 0x211d30, near: 5, far: 104, sun: 0xffb18b, sunPower: 2.7,
  hemiSky: 0xacb8d8, hemiGround: 0x714b43, hemiPower: 2.55, cover: 0.78, mote: 0xffdcc3, drift: [0.06, 0.42, 0.03], moteSize: 0.055, moteAlpha: 0.75,
};
/** Sol parado no meio da manhã: sombra comprida o bastante para se ver, sem poente. */
const UNDER_HOUR = 9.4;

export type SkyUniforms = {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunGlow: { value: THREE.Color };
  uLow: { value: THREE.Color };
  uHigh: { value: THREE.Color };
  uDay: { value: number };
  uCover: { value: number };
  uRidge: { value: THREE.Vector2 };
  uFineSky: { value: number };
  uLamp: { value: number };
  uNoise: { value: THREE.Texture | null };
  /** Céu acima da água, que não muda quando a câmera mergulha. */
  uAirLow: { value: THREE.Color };
  uAirHigh: { value: THREE.Color };
  /** 1 com a câmera debaixo d'água. */
  uDeep: { value: number };
  /** Fase da lua em voltas: 0 é cheia, 0.5 é nova. De dia vale -1. */
  uMoon: { value: number };
  /** Intensidade da Lua de Sangue, sem alterar a fase do calendário. */
  uBlood?: { value: number };
  /** x é a transição do véu de Trevas. y é a visibilidade do firmamento. */
  uFirmament: { value: THREE.Vector2 };
  /** Eixo leste/oeste e intensidade do crepúsculo, giro do firmamento. */
  uTwilight: { value: THREE.Vector4 };
};

/** Ar das cavernas, da camada rasa à funda. */
const CAVE_AIR = [
  { fog: 0x1d2c30, light: 0xb8d6d0, ground: 0x74866f, near: 6, far: 74 },
  { fog: 0x221b38, light: 0xb4acec, ground: 0x6d6296, near: 5, far: 64 },
  { fog: 0x3a160e, light: 0xeab49a, ground: 0xb8603a, near: 5, far: 70 },
];

/** Cor da água por dentro e até onde se enxerga nela. */
const SEA: Partial<Record<BiomeId, { fog: number; far: number }>> & { rest: { fog: number; far: number } } = {
  rest: { fog: 0x14606c, far: 46 },
  pantano: { fog: 0x3a4a24, far: 17 },
  trevas: { fog: 0x23204e, far: 28 },
  sagrado: { fog: 0x2f94a0, far: 60 },
  vulcao: { fog: 0x4a3a34, far: 22 },
  mata: { fog: 0x245442, far: 29 },
  pedral: { fog: 0x2b516b, far: 52 },
  prisma: { fog: 0x3169a0, far: 67 },
  savana: { fog: 0x656441, far: 27 },
  brejoazul: { fog: 0x105566, far: 20 },
  salinas: { fog: 0xa16b82, far: 37 },
  outono: { fog: 0x685335, far: 33 },
};

const DAWN = 9.2;
const SHADOW_SPAN = 30;
const NIGHT_LOW = new THREE.Color(0x1a2a48);
const NIGHT_HIGH = new THREE.Color(0x060c1e);
const DUSK = new THREE.Color(0xf2935a);
const MOON = new THREE.Color(0x8fb0ea);
const AURORA_LOW = new THREE.Color(0x452e6c);
const AURORA_HIGH = new THREE.Color(0x120c2e);
const AURORA_LIGHT = new THREE.Color(0xb7a3ff);
const STORM_HORIZON = new THREE.Color(0x738599);
const STORM_ZENITH = new THREE.Color(0x25364e);
const STORM_LIGHT = new THREE.Color(0xabc8ef);
const BOLT_LIGHT = new THREE.Color(0xadddff);
const BLOOD_HORIZON = new THREE.Color(0x631d31);
const BLOOD_ZENITH = new THREE.Color(0x260d26);
const BLOOD_LIGHT = new THREE.Color(0xff472e);
const BLOOD_FILL = new THREE.Color(0xaa5362);

/** Neblina que engrossa em curva, igual em todos os materiais. */
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  float haze = clamp((vFogDepth - fogNear) / (fogFar - fogNear), 0.0, 1.4);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-haze * haze * 2.6));
#endif`;

/** Céu, sol, nuvens e neblina, que mudam com a hora e com o bioma. */
export class Atmosphere {
  readonly fog = new THREE.Fog(AIR.floresta.fog, AIR.floresta.near, AIR.floresta.far);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly lunarTint = { value: 0 };
  readonly sky: SkyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
    uSunGlow: { value: new THREE.Color() },
    uLow: { value: this.fog.color },
    uHigh: { value: new THREE.Color() },
    uDay: { value: 1 },
    uCover: { value: 0.4 },
    uRidge: { value: new THREE.Vector2() },
    uFineSky: { value: 1 },
    uLamp: { value: 1 },
    uNoise: { value: null },
    uAirLow: { value: new THREE.Color() },
    uAirHigh: { value: new THREE.Color() },
    uDeep: { value: 0 },
    uMoon: { value: 0 },
    uBlood: this.lunarTint,
    uFirmament: { value: new THREE.Vector2(0, 1) },
    uTwilight: { value: new THREE.Vector4() },
  };
  /** Hora do dia, 0 a 24. */
  hour = DAWN;
  /** Mundo Invertido: o relógio não anda e o bioma não muda o ar. */
  gloom = false;
  /** Dias já passados. A lua dá a volta em 8. */
  day = 0;
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  private readonly dome: THREE.Mesh;
  private readonly tmp = new THREE.Color();
  private readonly motes: Sparks;
  private readonly moteColor = new THREE.Color();
  private readonly drift = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  // Cores do bioma ao meio-dia, já deslizando de um para o outro.
  private readonly low = new THREE.Color();
  private readonly high = new THREE.Color();
  private readonly warm = new THREE.Color();
  private readonly skyLight = new THREE.Color();
  private readonly groundLight = new THREE.Color();
  private power = 4;
  private fill = 1.6;
  private moteSize = 0.06;
  private moteAlpha = 0.8;
  private started = false;
  /** 0 a céu aberto, 1 dentro da caverna. */
  under = 0;
  /** 1 com a câmera debaixo d'água. */
  deep = 0;
  private readonly caveFog = new THREE.Color(CAVE_AIR[0].fog);
  private caveFar = 70;
  private openNear = 36;
  private openFar = 400;
  private biomeCover = 0.4;
  private mapSize = 0;
  private ridgeCover = 0;
  private snow = 0;

  constructor(private readonly scene: THREE.Scene, moteCount: number) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.sky,
      vertexShader: `varying vec3 vDir;
        void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 vDir;
        uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uSunGlow; uniform vec3 uSunDir; uniform float uDay; uniform float uCover; uniform float uTime; uniform float uDeep; uniform float uMoon; uniform vec4 uTwilight; uniform vec2 uFirmament; uniform sampler2D uNoise;
        uniform vec2 uRidge; uniform float uFineSky; uniform float uBlood;
        ${CLOUD_FIELD}
        ${CLOUD_SKY}
        ${RIDGES}
        void main() {
          vec3 d = normalize(vDir);
          float s = max(0.0, dot(d, uSunDir));
          vec3 c = mix(uLow, uHigh, 1.0 - exp(-4.55 * max(0.0, d.y)));
          float veil = uFirmament.x;
          float opening = uFirmament.y;
          if (uDeep > 0.9 || opening < 0.002) { gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
            return; }
          // Leque de luz no horizonte. Continua no lado do sol mesmo quando a lua assume as sombras.
          float fan = max(0.0, d.x * uTwilight.x + 0.12 * d.z);
          float arc = (1.0 - smoothstep(0.0, 0.52, abs(d.y - 0.075))) * fan * fan * uTwilight.y;
          vec3 glow = mix(vec3(1.0, 0.23, 0.105), vec3(1.0, 0.51, 0.22), 0.5 + 0.5 * uTwilight.x);
          c += glow * (0.39 + 0.61 * pow(fan, 8.0)) * arc;
          // Halo largo, clarão e disco.
          c += uSunGlow * (pow(s, 5.0) * 0.16 + pow(s, 36.0) * 0.3);
          float moonlit = step(0.0, uMoon);
          float disc = smoothstep(0.99925, 0.9996, s) * step(-0.02, uSunDir.y) * (1.0 - moonlit);
          // Véu de Trevas. As cortinas seguem o horizonte do mundo e ondulam
          // continuamente, mesmo quando a câmera cruza o meridiano.
          if (veil > 0.001 && d.y > 0.01 && d.y < 0.95) {
            vec2 plane = d.xz / (d.y + 0.34);
            vec2 drift = vec2(uTime * 0.004, uTime * -0.0022);
            float fold = texture2D(uNoise, plane * 0.21 + drift).r;
            float fringe = texture2D(uNoise, plane * vec2(0.9, 0.22) + drift * 1.25).g;
            float base = 0.21 + 0.24 * fold + 0.07 * sin(plane.x * 3.3 + plane.y * 1.8 + uTime * 0.14);
            float h = d.y - base;
            float band = smoothstep(-0.065, 0.012, h) * (1.0 - smoothstep(0.025, 0.26, h));
            float silk = 1.0 - smoothstep(0.0, 0.032, abs(h));
            vec3 ice = mix(vec3(0.024, 0.25, 0.28), vec3(0.28, 0.075, 0.56), smoothstep(0.31, 0.78, fold + h));
            c += veil * opening * ice * (0.52 * band + 0.13 * silk) * (0.26 + 0.74 * fringe);
          }
          if (uDay < 0.6 && d.y > 0.0) {
            vec2 orbit = uTwilight.zw;
            vec3 stars = vec3(d.x * orbit.x - d.y * orbit.y, d.x * orbit.y + d.y * orbit.x, d.z) * 170.0;
            vec3 q = floor(stars);
            float h = fract(sin(dot(q, vec3(12.99, 78.23, 37.72))) * 43758.5453);
            float dotted = 1.0 - smoothstep(0.1, 0.45, length(fract(stars) - 0.5));
            c += opening * step(0.9965 - 0.003 * veil, h) * dotted * (1.0 - uDay / 0.6) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 900.0)) * smoothstep(0.0, 0.25, d.y);
          }
          float full = 0.5 + 0.5 * cos(uMoon * 6.2832);
          c += uSunGlow * (disc * 7.0 + pow(s, 700.0) * 2.0 * mix(1.0, full * 0.4, moonlit));
          if (uBlood > 0.0) {
            c += vec3(.35,.017,.002) * uBlood * opening * (pow(s, 40.) * .38 + pow(s, 145.));
          }
          if (moonlit > 0.5 && (veil < 0.999 || uBlood > 0.0) && s > 0.996) {
            vec3 r = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
            vec2 m = vec2(dot(d, r), dot(d, cross(r, uSunDir))) / mix(.042, .081, uBlood);
            float k = dot(m, m);
            if (k < 1.0) {
              float a = uMoon * 6.2832;
              float lit = smoothstep(-0.06, 0.22, m.x * sin(a) + sqrt(1.0 - k) * cos(a));
              float sea = smoothstep(0.42, 0.62, texture2D(uNoise, m * 0.11 + 0.3).r);
              vec3 face = vec3(0.86, 0.9, 1.0) * (1.0 - sea * 0.3);
              vec3 normalMoon = face * lit + c * 0.6 * (1.0 - lit);
              vec3 copper = mix(vec3(.42,.018,.012), vec3(1.,.13,.037), smoothstep(-.6,1.2,m.y + .6*k));
              copper *= 1.0 - sea * .48;
              copper += vec3(.76,.21,.06) * smoothstep(.7,.98,k);
              c = mix(c, mix(normalMoon, copper, uBlood), opening * (1.0 - veil * (1.0 - uBlood)) * (1.0 - smoothstep(0.88, 1.0, k)));
            }
          }
          if (d.y > 0.004) {
            float opacity = smoothstep(0.02, 0.145, d.y) * opening * (1.0 - veil * 0.79);
            opacity *= 1.0 - .83 * uBlood * smoothstep(.975, .996, s);
            c = mix(c, paintClouds(c, d, s, glow * arc), opacity);
          }
          c = ridges(c, d);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
    // Depois do chão: só pinta o que sobrou de céu.
    this.dome.renderOrder = 5;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -SHADOW_SPAN;
    cam.right = cam.top = SHADOW_SPAN;
    cam.near = 1;
    cam.far = 190;
    this.sun.shadow.normalBias = 0.052;
    this.sun.shadow.bias = -0.0004;
    this.setShadow(2048);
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

  setShadow(size: number) {
    if (size === this.mapSize) return;
    this.sky.uFineSky.value = size >= 1536 ? 1 : 0;
    this.sun.shadow.radius = size >= 3072 ? 2.6 : size >= 1536 ? 1.75 : 1.25;
    this.sun.shadow.normalBias = size >= 3072 ? 0.027 : size >= 1536 ? 0.041 : 0.06;
    this.sun.shadow.bias = size >= 3072 ? -0.00019 : -0.0004;
    this.sun.shadow.needsUpdate = true;
    this.mapSize = size;
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
  }

  /** Mistura para o ar do bioma. `snap` pula a transição (nascer, renascer). */
  update(dt: number, t: number, id: BiomeId, camera: THREE.Vector3, x: number, y: number, z: number, snap = false, depth = 0, sight = 1e3, sunk = false) {
    if (this.gloom) id = "pantano";
    const air = this.gloom ? UNDER_AIR : AIR[id];
    const k = snap || !this.started ? 1 : 1 - Math.exp(-dt * 0.8);
    this.started = true;
    const mix = (c: THREE.Color, hex: number) => c.lerp(this.tmp.set(hex), k);
    mix(this.low, air.fog);
    mix(this.high, air.zenith);
    mix(this.warm, air.sun);
    mix(this.skyLight, air.hemiSky);
    mix(this.groundLight, air.hemiGround);
    mix(this.moteColor, air.mote);
    this.openNear += (air.near - this.openNear) * k;
    this.openFar += (air.far - this.openFar) * k;
    this.power += (air.sunPower - this.power) * k;
    this.fill += (air.hemiPower - this.fill) * k;
    this.moteSize += (air.moteSize - this.moteSize) * k;
    this.moteAlpha += (air.moteAlpha - this.moteAlpha) * k;
    this.drift.lerp(this.tmpV.set(...air.drift), k);
    const sky = this.sky;
    this.biomeCover += (air.cover - this.biomeCover) * k;
    sky.uCover.value = this.biomeCover;
    this.lunarTint.value = 0;
    sky.uTime.value = t;

    if (this.gloom) this.hour = UNDER_HOUR;
    else {
      const clock = advanceSky(this.day, this.hour, dt);
      this.day = clock.day;
      this.hour = clock.hour;
    }
    const phase = moonIndex(this.day, this.hour) / 8;
    const full = moonlight(this.day, this.hour);
    sky.uFirmament.value.x += ((id === "trevas" ? 1 : 0) - sky.uFirmament.value.x) * k;
    const veil = sky.uFirmament.value.x;
    const a = ((this.hour - 6) / 12) * Math.PI;
    const lift = Math.sin(a);
    // A luz anda em passos pequenos: sombra que rasteja a cada quadro treme.
    const stepA = Math.round(a * 400) / 400;
    const isDay = lift > -0.03;
    const s = isDay ? 1 : -1;
    sky.uMoon.value = isDay ? -1 : phase;
    // Arco oblíquo: sombras longas de manhã e no fim da tarde. O relógio da
    // simulação permanece independente da elevação visual do sol.
    const elevation = Math.sin(stepA) * s;
    const dir = sky.uSunDir.value.set(Math.cos(stepA) * s, Math.max(0.09, elevation * 0.65), 0.52 * Math.max(0.3, Math.abs(elevation))).normalize();
    const day = skyDaylight(this.hour, veil);
    const dusk = Math.exp(-((lift / 0.24) ** 2)) * (isDay ? 1 : 0.4) * (1 - veil);
    const glow = THREE.MathUtils.smoothstep(Math.abs(lift + 0.03), 0, 0.1);
    sky.uDay.value = day;
    sky.uLamp.value = 0.8 + (1 - day) * 1.9;

    this.fog.color.copy(this.low).multiplyScalar(day).add(this.tmp.copy(NIGHT_LOW).lerp(this.low, 0.12).multiplyScalar(1 - day)).lerp(DUSK, dusk * 0.42);
    sky.uHigh.value.copy(this.high).multiplyScalar(day).add(this.tmp.copy(NIGHT_HIGH).multiplyScalar(1 - day));
    this.sun.color.copy(this.warm).lerp(DUSK, dusk * 0.75);
    if (!isDay) this.sun.color.copy(MOON);
    this.sun.intensity = isDay ? this.power * glow * (0.35 + 0.65 * THREE.MathUtils.smoothstep(lift, 0, 0.4)) : (0.75 + full * 0.75) * glow;
    sky.uSunGlow.value.copy(this.sun.color).multiplyScalar(isDay ? Math.min(1, this.power / 4.4) * glow : 0.3 * glow);
    this.hemi.color.copy(this.skyLight).lerp(this.tmp.set(0x4a6aa6), (1 - day) * 0.7);
    this.hemi.groundColor.copy(this.groundLight);
    this.hemi.intensity = this.fill * (0.55 + day * 0.45);

    // A aurora dá luz difusa ao terreno. Não há disco solar nem crepúsculo
    // laranja no interior de Trevas. A direção das sombras continua seguindo o relógio.
    if (veil > 0) {
      this.fog.color.lerp(AURORA_LOW, veil * (0.57 + 0.72 * day));
      sky.uHigh.value.lerp(AURORA_HIGH, veil);
      this.sun.color.lerp(AURORA_LIGHT, veil);
      this.sun.intensity *= 1 - 0.76 * veil;
      sky.uSunGlow.value.multiplyScalar(1 - veil);
      this.hemi.color.lerp(AURORA_LIGHT, 0.56 * veil);
      this.hemi.intensity += 0.2 * veil;
    }

    // A fumaça da cidade passa diante da luz. Nada de clarões ou relâmpagos.
    if (this.gloom) {
      const soot = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.cos(t * 0.11);
      this.fog.color.g *= 0.88 + 0.12 * soot;
      this.fog.color.b *= 0.92 + 0.08 * soot;
      this.sun.intensity *= 0.81 + 0.19 * soot;
      sky.uSunGlow.value.multiplyScalar(0.24);
    }
    const fast = snap ? 1 : 1 - Math.exp(-dt * 1.8);
    this.under += ((depth ? 1 : 0) - this.under) * fast;
    const dark = this.under;
    const cave = CAVE_AIR[Math.max(0, depth - 1)];
    if (depth) {
      this.caveFog.lerp(this.tmp.set(cave.fog), fast);
      this.caveFar += (cave.far - this.caveFar) * fast;
    }
    this.fog.near = this.openNear + (cave.near - this.openNear) * dark;
    // A neblina fecha antes da beira do que já foi montado: nada aparece do nada.
    const open = Math.min(this.openFar, sight * 0.92);
    this.fog.near = Math.min(this.fog.near, open * 0.3);
    this.fog.far = open + (this.caveFar - open) * dark;
    if (dark > 0.002) {
      this.fog.color.lerp(this.caveFog, dark);
      sky.uHigh.value.lerp(this.caveFog, dark);
      sky.uSunGlow.value.multiplyScalar(1 - dark);
      this.sun.intensity *= 1 - dark;
      this.hemi.color.lerp(this.tmp.set(cave.light), dark);
      this.hemi.groundColor.lerp(this.tmp.set(cave.ground), dark);
      this.hemi.intensity += (2 - this.hemi.intensity) * dark;
      sky.uLamp.value += (2.6 - sky.uLamp.value) * dark;
    }

    sky.uAirLow.value.copy(this.fog.color);
    sky.uAirHigh.value.copy(sky.uHigh.value);
    // A câmera cruzou a superfície: tudo muda na hora, como num mergulho de verdade.
    this.deep += ((sunk ? 1 : 0) - this.deep) * (snap ? 1 : 1 - Math.exp(-dt * 16));
    if (this.deep < 0.01 && !sunk) this.deep = 0;
    sky.uDeep.value = this.deep;
    sky.uFirmament.value.y = (1 - dark) * (1 - this.deep);
    this.ridgeCover += ((air.ridge ?? 0) - this.ridgeCover) * k;
    this.snow += ((air.snow ?? 0.55) - this.snow) * k;
    sky.uRidge.value.set(this.ridgeCover * sky.uFirmament.value.y, this.snow);
    const twilight = Math.exp(-((lift / 0.215) ** 2)) * sky.uFirmament.value.y * (1 - veil);
    sky.uTwilight.value.set(Math.cos(a), twilight, Math.cos(a), Math.sin(a));
    if (this.deep > 0) {
      const sea = SEA[id] ?? SEA.rest;
      const w = this.deep;
      const dim = 0.1 + day * 0.9;
      // Quanto mais fundo, mais escuro.
      const gloom = Math.exp(-Math.max(0, SURFACE_Y - camera.y) * 0.055);
      this.tmp.set(sea.fog).multiplyScalar(dim * (0.35 + 0.65 * gloom));
      this.fog.color.lerp(this.tmp, w);
      sky.uHigh.value.lerp(this.tmp, w);
      this.fog.near += (0.5 - this.fog.near) * w;
      this.fog.far += (sea.far - this.fog.far) * w;
      this.hemi.color.lerp(this.tmp.set(0x9fe0e4), w * 0.6);
      this.sun.intensity *= 1 - w * 0.35;
    }

    this.dome.position.copy(camera);
    // Alinha a sombra à grade do próprio mapa, senão ela treme quando o herói anda.
    this.right.set(dir.z, 0, -dir.x).normalize();
    this.up.crossVectors(dir, this.right);
    const texel = (SHADOW_SPAN * 2) / this.mapSize;
    const target = this.tmpV.set(x, y, z).addScaledVector(this.toward(camera, x, z), 9);
    const u = Math.round(target.dot(this.right) / texel) * texel;
    const v = Math.round(target.dot(this.up) / texel) * texel;
    const w = target.dot(dir);
    this.sun.target.position.copy(this.right).multiplyScalar(u).addScaledVector(this.up, v).addScaledVector(dir, w);
    this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 95);
    this.driftMotes(dt, t, x, y, z);
  }

  /** Depois de update. Só modifica os valores do quadro, sem tingir o próximo
   * bioma. A água já usa uAirLow, uAirHigh e uSunGlow para a reflexão. */
  applyWeather(rain: number, storm: number, blood: number, flash: number) {
    const sky = this.sky;
    const overcast = Math.max(.58 * rain, storm);
    this.lunarTint.value = blood;
    if (overcast + blood + flash <= 0) return;
    sky.uCover.value += (.99 - this.biomeCover) * overcast;
    sky.uTwilight.value.y *= 1 - .76 * overcast;
    const daylight = .19 + .81 * sky.uDay.value;
    this.fog.color.lerp(this.tmp.copy(STORM_HORIZON).multiplyScalar(daylight), .89 * overcast);
    sky.uHigh.value.lerp(this.tmp.copy(STORM_ZENITH).multiplyScalar(daylight), .91 * overcast);
    this.fog.color.lerp(BLOOD_HORIZON, .84 * blood).lerp(BOLT_LIGHT, flash * .17);
    sky.uHigh.value.lerp(BLOOD_ZENITH, .90 * blood).lerp(BOLT_LIGHT, flash * .13);
    sky.uAirLow.value.copy(this.fog.color);
    sky.uAirHigh.value.copy(sky.uHigh.value);
    this.sun.color.lerp(STORM_LIGHT, overcast).lerp(BLOOD_LIGHT, blood).lerp(BOLT_LIGHT, flash);
    this.sun.intensity = this.sun.intensity * (1 - .69 * overcast) + flash * 1.8;
    sky.uSunGlow.value.lerp(STORM_LIGHT, .31 * overcast).multiplyScalar(1 - .84 * overcast)
      .lerp(this.tmp.copy(BLOOD_LIGHT).multiplyScalar(.39), blood).lerp(BOLT_LIGHT, .36 * flash);
    this.hemi.color.lerp(STORM_LIGHT, .21 * overcast).lerp(BLOOD_FILL, .59 * blood).lerp(BOLT_LIGHT, .43 * flash);
    this.hemi.intensity = this.hemi.intensity * (1 - .20 * overcast) + .47 * flash;
    this.fog.far *= 1 - .18 * overcast;
  }

  private readonly tmpV = new THREE.Vector3();
  private readonly tmpW = new THREE.Vector3();

  /** Para onde a câmera olha no plano: a sombra cobre mais o que está na frente. */
  private toward(camera: THREE.Vector3, x: number, z: number) {
    return this.tmpW.set(x - camera.x, 0, z - camera.z).normalize();
  }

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

const SURFACE_Y = WATER - 0.14;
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
    this.sparks.points.renderOrder = 10.4;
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

  clear() {
    this.life.fill(0);
    this.sparks.alpha.fill(0);
    this.sparks.flush();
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
