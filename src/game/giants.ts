import * as THREE from "three";
import type { Hero } from "@/game/hero";
import type { Pal } from "@/game/spectacle";
import { Sculpt, type Surf } from "@/game/sculpt";

/**
 * As figuras gigantes das ults: o dragão que serpenteia, a fênix, a caveira, a
 * mão, o martelo, a foice e o vulto do próprio herói. São feitas de energia, com
 * borda acesa, e se desfazem em pedaços de luz no fim.
 */
export type GiantKind = "fenix" | "caveira" | "mao" | "martelo" | "foice" | "lanca" | "lobo" | "punho" | "relogio";

const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;

const VERT = `
#ifdef USE_SKINNING
#include <skinning_pars_vertex>
#endif
attribute vec3 color; uniform float uFlap; uniform float uT;
#ifdef SERPENT
uniform vec3 uP[24]; attribute vec3 body; // ao longo, ângulo, raio
vec3 curve(float s) { float k = clamp(s, 0.0, 0.9999) * 23.0; int i = int(floor(k)); float f = fract(k);
  vec3 a = uP[max(0, i - 1)]; vec3 b = uP[i]; vec3 c = uP[min(23, i + 1)]; vec3 d = uP[min(23, i + 2)];
  return 0.5 * (2.0 * b + (c - a) * f + (2.0 * a - 5.0 * b + 4.0 * c - d) * f * f + (3.0 * b - a - 3.0 * c + d) * f * f * f); }
#endif
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL;
void main() {
  vec3 p = position; vec3 n = normal;
#ifdef SERPENT
  vec3 at = curve(body.x); vec3 dir = normalize(curve(min(1.0, body.x + 0.012)) - curve(max(0.0, body.x - 0.012)) + vec3(0.00001));
  vec3 side = normalize(cross(dir, vec3(0.0, 1.0, 0.001))); vec3 up = cross(side, dir);
  n = side * sin(body.y) + up * cos(body.y); p = at + n * body.z * uFlap; vL = vec3(body.x * 34.0, body.y * 1.6, 0.0);
#else
  vL = p * 3.0;
  float wing = smoothstep(0.12, 1.0, abs(p.x)); float a = uFlap * wing * sign(p.x); p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
#endif
#ifdef USE_SKINNING
  vec3 transformed = p; vec3 objectNormal = n;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  p = transformed; n = objectNormal;
#endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * n); vV = -mv.xyz; vC = color; gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL;
uniform vec3 uMain; uniform vec3 uDeep; uniform vec3 uHot; uniform float uT; uniform float uGone; uniform float uShow; uniform float uGhost;
${NOISE}
void main() {
  float g = n2(vL.xy * 1.7 + 3.0) * 0.55 + n2(vL.yz * 3.1 + vL.x) * 0.45; float eat = max(uGone * 1.08, (1.0 - uShow) * 1.08); if (g < eat) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float rim = pow(1.0 - abs(dot(n, normalize(vV))), 1.8);
  float flow = n2(vec2(vL.x * 1.3 - uT * 2.6, vL.y * 2.4 + uT * 0.9)); float vein = smoothstep(0.12, 0.0, abs(flow - 0.5));
  float eye = step(0.95, min(vC.r, min(vC.g, vC.b))); float lit = step(0.15, n.y * 0.8 + n.x * 0.35);
  vec3 c = mix(uDeep * 0.55, uMain, 0.08 + 0.42 * lit + flow * 0.3) * (0.3 + 0.8 * vC.g); c += uMain * (vein * 0.5 + rim * 0.55); c = mix(c, uHot, clamp(rim * rim * 0.75 + eye, 0.0, 1.0));
  float burn = smoothstep(eat + 0.14, eat, g) * step(0.001, eat); c = mix(c, vec3(1.0), burn * 0.85);
  float a = mix(1.0, 0.34 + rim * 0.6 + vein * 0.2, uGhost) * smoothstep(1.6, 7.0, length(vV)); if (a < 0.01) discard;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * mix(1.0, 0.72, uGhost));
}`;

const RAYS = 12;
const SPINE = 110;
const G: Surf = [0.4, 0, 0, 0];
/** O verde da cor é o tom da peça: 1 em tudo vira miolo aceso. */
const LIT = 0xffffff;
const PALE = 0xd8d8d8;
const MID = 0x909090;
const DARK = 0x404040;

/** Corpo de serpente: anéis de escama, crista em cima e cauda que afina. */
function serpentGeo() {
  const body: number[] = [];
  const color: number[] = [];
  const idx: number[] = [];
  const ring = RAYS + 1;
  for (let i = 0; i <= SPINE; i++) {
    const s = i / SPINE;
    // s = 0 é a cauda, 1 é a nuca.
    const fat = Math.min(1, s * 3.2) ** 0.8 * (1 - 0.32 * Math.max(0, s - 0.72) / 0.28);
    const plate = i % 2 ? 1 : 0.84;
    for (let j = 0; j <= RAYS; j++) {
      const a = (j / RAYS) * Math.PI * 2;
      const top = Math.cos(a);
      const fin = top > 0.95 ? (i % 4 < 2 ? 1.9 : 1.15) : 1;
      body.push(s, a, fat * plate * fin);
      const tone = top > 0.95 ? 0.9 : top < -0.55 ? 0.95 : i % 2 ? 0.62 : 0.34;
      color.push(tone, tone, tone * 0.9);
      if (i < SPINE && j < RAYS) {
        const k = i * ring + j;
        idx.push(k, k + 1, k + ring, k + 1, k + ring + 1, k + ring);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(body.length), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(body.length), 3));
  g.setAttribute("body", new THREE.Float32BufferAttribute(body, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  return g;
}

/** Cabeça de dragão olhando para +z, com a nuca na origem. */
function headGeo() {
  const s = new Sculpt();
  s.ball([0, 0.1, 0.25], [0.82, 0.66, 0.9], MID, G);
  s.box([0, 0.12, 1.35], [0.92, 0.46, 1.7], MID, G, 0, [0.1, 0, 0]);
  s.box([0, 0.38, 1.2], [0.36, 0.28, 1.5], PALE, G, 0, [0.16, 0, 0]);
  s.box([0, -0.02, 2.2], [0.72, 0.3, 0.3], PALE, G);
  // Mandíbula aberta com a garganta acesa dentro.
  s.box([0, -0.62, 1.1], [0.72, 0.2, 1.75], DARK, G, 0, [0.42, 0, 0]);
  s.ball([0, -0.28, 0.75], [0.42, 0.2, 0.75], LIT, G);
  for (const x of [-1, 1]) {
    s.ball([x * 0.5, 0.42, 0.72], [0.12, 0.1, 0.24], LIT, G, 0, [0, x * 0.3, x * -0.5]);
    s.box([x * 0.5, 0.58, 0.7], [0.22, 0.12, 0.7], DARK, G, 0, [0.22, x * 0.32, x * -0.35]);
    s.cone([x * 0.42, 0.52, 0], 0.16, 1.9, PALE, G, 0, [-1.05, 0, x * -0.42]);
    s.cone([x * 0.62, 0.2, -0.05], 0.13, 1.15, PALE, G, 0, [-1.3, 0, x * -0.95]);
    for (let i = 0; i < 4; i++) s.cone([x * 0.7, -0.05 - i * 0.12, 0.1 - i * 0.08], 0.13, 0.8 - i * 0.1, MID, G, 0, [-1.35, 0, x * (-1 - i * 0.25)]);
    for (let i = 0; i < 6; i++) {
      s.cone([x * 0.4, -0.1, 2.05 - i * 0.27], 0.065, i === 0 ? 0.52 : 0.26, LIT, G, 0, [Math.PI, 0, 0]);
      s.cone([x * 0.3, -0.92 + i * 0.1, 1.85 - i * 0.25], 0.055, i === 0 ? 0.4 : 0.22, LIT, G);
    }
  }
  s.cone([0, -0.95, 1.7], 0.14, 0.75, PALE, G, 0, [2.6, 0, 0]);
  return s.build(false);
}

function figure(kind: GiantKind) {
  const s = new Sculpt();
  switch (kind) {
    case "fenix":
      s.ball([0, 0, 0], [0.17, 0.42, 0.19], PALE, G);
      s.ball([0, 0.52, 0.06], [0.1, 0.13, 0.13], LIT, G);
      s.cyl([0, 0.38, 0.02], 0.075, 0.3, PALE, G);
      s.cone([0, 0.51, 0.17], 0.04, 0.17, LIT, G, 0, [Math.PI / 2, 0, 0]);
      for (let i = -1; i <= 1; i++) s.cone([0, 0.62, 0.02], 0.025, 0.26, LIT, G, 0, [-0.5, 0, i * 0.4]);
      for (const x of [-1, 1]) {
        s.cone([x * 0.1, 0.2, 0], 0.09, 1.5, LIT, G, 0, [0, 0, x * -1.12], 0.6);
        for (let i = 0; i < 17; i++) {
          const u = i / 16;
          s.cone([x * (0.14 + u * 1.28), 0.26 + Math.sin(u * 2.2) * 0.5, -0.02 - (i % 2) * 0.03], 0.075, 0.62 + Math.sin(u * 2.6) * 0.75, i % 3 ? MID : PALE, G, 0, [0.06, 0, x * (2.95 - u * 0.95)], 0.22);
          if (i % 2) s.cone([x * (0.14 + u * 1.2), 0.3 + Math.sin(u * 2.2) * 0.48, 0.03], 0.06, 0.4 + Math.sin(u * 2.6) * 0.3, LIT, G, 0, [0.04, 0, x * (2.95 - u * 0.95)], 0.25);
        }
      }
      for (let i = -3; i <= 3; i++) {
        s.cone([i * 0.03, -0.3, -0.05], 0.055, 1.7 - Math.abs(i) * 0.16, i % 2 ? PALE : MID, G, 0, [0.12, 0, Math.PI + i * 0.15], 0.3);
        s.ball([Math.sin(i * 0.15) * 1.55, -0.3 - Math.cos(i * 0.15) * (1.55 - Math.abs(i) * 0.15), 0.12], [0.06, 0.11, 0.03], LIT, G);
      }
      break;
    case "caveira":
      s.ball([0, 0.26, -0.12], [0.52, 0.5, 0.62], MID, G);
      s.box([0, 0.36, 0.34], [0.7, 0.26, 0.3], PALE, G, 0, [-0.35, 0, 0]);
      for (const x of [-1, 1]) s.box([x * 0.38, -0.06, 0.3], [0.2, 0.2, 0.42], PALE, G, 0, [0, x * 0.35, x * -0.3]);
      s.box([0, -0.18, 0.28], [0.72, 0.34, 0.5], MID, G);
      s.box([0, -0.62, 0.2], [0.6, 0.18, 0.52], MID, G, 0, [0.25, 0, 0]);
      for (const x of [-1, 1]) {
        s.ball([x * 0.21, 0.1, 0.47], [0.17, 0.15, 0.13], 0x000000, G);
        s.ball([x * 0.21, 0.09, 0.57], 0.05, LIT, G);
        s.box([x * 0.26, 0.32, 0.5], [0.34, 0.1, 0.16], PALE, G, 0, [0, 0, x * 0.35]);
        s.cone([x * 0.42, 0.55, -0.1], 0.13, 0.95, MID, G, 0, [-0.35, 0, x * -0.65]);
      }
      s.cone([0, -0.12, 0.54], 0.08, 0.18, 0x000000, G);
      for (let i = -3; i <= 3; i++) {
        s.box([i * 0.09, -0.37, 0.5], [0.07, 0.14, 0.07], LIT, G);
        s.box([i * 0.08, -0.52, 0.43], [0.06, 0.12, 0.06], LIT, G);
      }
      break;
    case "mao":
    case "punho": {
      const fist = kind === "punho";
      s.box([0, 0, 0], [0.9, 0.34, 0.9], MID, G);
      for (let i = 0; i < 4; i++) {
        const x = -0.34 + i * 0.225;
        if (fist) {
          s.box([x, -0.05, 0.56], [0.21, 0.4, 0.34], PALE, G);
          s.box([x, -0.28, 0.4], [0.2, 0.2, 0.34], MID, G);
        } else {
          const l = i === 0 ? 0.62 : i === 3 ? 0.56 : 0.78;
          s.box([x, 0.02, 0.45 + l / 4], [0.19, 0.26, l / 2], PALE, G, 0, [0.12, 0, 0]);
          s.box([x, -0.04, 0.45 + l * 0.72], [0.17, 0.22, l / 2], MID, G, 0, [0.32, 0, 0]);
        }
      }
      s.box([-0.56, -0.05, 0.12], [0.24, 0.26, 0.56], PALE, G, 0, [0, fist ? 0.5 : -0.5, 0]);
      s.cyl([0, 0, -0.66], 0.34, 0.55, DARK, G, 0, [Math.PI / 2, 0, 0], 0.6);
      s.ring([0, 0, -0.5], 0.44, LIT, G);
      if (!fist) s.ring([0, -0.18, 0], 0.26, LIT, G, 0, [Math.PI / 2, 0, 0]);
      break;
    }
    case "martelo":
      s.cyl([0, 0.9, 0], 0.075, 1.9, DARK, G);
      for (let i = 0; i < 6; i++) s.ring([0, 0.2 + i * 0.22, 0], 0.09, PALE, G, 0, [Math.PI / 2, 0, 0]);
      s.box([0, 0, 0], [0.62, 0.6, 1.2], MID, G);
      for (const z of [-1, 1]) {
        s.box([0, 0, z * 0.62], [0.76, 0.74, 0.22], PALE, G);
        s.box([0, 0, z * 0.32], [0.68, 0.66, 0.08], LIT, G);
      }
      for (const x of [-1, 1]) s.crystal([x * 0.32, -0.16, 0], 0.13, 0.34, LIT, G);
      break;
    case "foice":
      s.cyl([0, 0, 0], 0.035, 2.4, DARK, G);
      s.ring([0, 1.08, 0], 0.09, LIT, G);
      s.grid(18, 4, (r, c) => {
        const u = r / 17;
        const a = 0.25 + u * 2.05;
        const w = Math.sin((1 - u) * 1.45 + 0.05) * 0.34;
        const k = [0, 0.5, 1, 0.5][c] * w;
        return [Math.sin(a) * (1.05 - k) , 0.22 + Math.cos(a) * (1.05 - k) * 0.92, c === 1 ? 0.04 : c === 3 ? -0.04 : 0];
      }, true, (_x, _y, _z, o) => o.set(PALE), G);
      break;
    case "lanca":
      s.cyl([0, 1.7, 0], 0.05, 2.6, DARK, G);
      s.crystal([0, 0.7, 0], 0.26, 1.35, PALE, G, 0, [Math.PI, 0, 0]);
      for (const x of [-1, 1]) s.cone([x * 0.1, 0.62, 0], 0.1, 0.75, MID, G, 0, [0, 0, Math.PI + x * 0.7]);
      s.ring([0, 0.72, 0], 0.16, LIT, G, 0, [Math.PI / 2, 0, 0]);
      break;
    case "lobo":
      s.ball([0, 0.12, -0.3], [0.32, 0.3, 0.4], DARK, G);
      for (let i = 0; i < 9; i++) s.cone([Math.sin(i * 2.4) * 0.2, 0.1 + Math.cos(i * 2.4) * 0.2, -0.45], 0.16, 1.1, i % 2 ? DARK : MID, G, 0, [-1.5 - Math.cos(i * 2.4) * 0.35, Math.sin(i * 2.4) * 0.4, 0], 0.6);
      s.box([0, 0.24, 0.02], [0.44, 0.2, 0.62], MID, G, 0, [0.32, 0, 0]);
      s.box([0, 0.02, 0.42], [0.3, 0.24, 0.74], PALE, G, 0, [0.16, 0, 0]);
      s.box([0, 0.04, 0.78], [0.17, 0.12, 0.12], DARK, G);
      for (const x of [-1, 1]) {
        s.box([x * 0.27, 0.0, 0.02], [0.2, 0.36, 0.5], MID, G, 0, [0, x * 0.3, x * 0.25]);
        s.box([x * 0.2, 0.28, 0.24], [0.26, 0.07, 0.2], PALE, G, 0, [0.2, 0, x * 0.42]);
        for (let i = 0; i < 6; i++) s.cone([x * (0.3 + (i % 2) * 0.1), 0.3 - i * 0.13, -0.42 - (i % 2) * 0.22], 0.15, 0.95, i % 2 ? DARK : MID, G, 0, [-1.75, 0, x * (-0.35 - i * 0.14)], 0.5);
      }
      for (let i = -1; i <= 1; i++) s.cone([i * 0.12, 0.42, -0.5], 0.14, 0.85, PALE, G, 0, [-1.35, 0, i * -0.3], 0.5);
      s.box([0, -0.42, 0.26], [0.34, 0.12, 0.72], DARK, G, 0, [0.42, 0, 0]);
      s.ball([0, -0.24, 0.2], [0.18, 0.1, 0.3], LIT, G);
      for (const x of [-1, 1]) {
        s.cone([x * 0.33, 0.42, -0.3], 0.17, 0.62, PALE, G, 0, [-0.2, 0, x * -0.25], 0.6);
        s.ball([x * 0.25, 0.14, 0.14], [0.05, 0.05, 0.11], LIT, G, 0, [0, 0, x * -0.5]);
        for (let i = 0; i < 5; i++) s.cone([x * (0.4 - i * 0.03), 0.1 - i * 0.14, -0.5], 0.13, 0.75, i % 2 ? MID : PALE, G, 0, [-1.5, 0, x * (-0.6 - i * 0.2)], 0.5);
        for (let i = 0; i < 3; i++) {
          s.cone([x * 0.17, -0.2, 0.7 - i * 0.16], 0.04, i ? 0.13 : 0.26, LIT, G, 0, [Math.PI, 0, 0]);
          s.cone([x * 0.13, -0.5 + i * 0.05, 0.55 - i * 0.16], 0.035, i ? 0.11 : 0.22, LIT, G);
        }
      }
      break;
    case "relogio":
      for (const r of [1, 0.92, 0.62]) s.ring([0, 0, 0], r, r === 0.92 ? LIT : PALE, G);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        s.box([Math.sin(a) * 0.79, Math.cos(a) * 0.79, 0], [i % 3 ? 0.04 : 0.09, i % 3 ? 0.13 : 0.22, 0.05], i % 3 ? PALE : LIT, G, 0, [0, 0, -a]);
      }
      s.box([0, 0.24, 0.03], [0.055, 0.6, 0.04], LIT, G);
      s.box([0.17, 0.1, 0.03], [0.075, 0.42, 0.04], LIT, G, 0, [0, 0, -1.05]);
      s.ball([0, 0, 0.03], 0.075, LIT, G);
      break;
  }
  return s.build(false);
}

function energy(serpent = false) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, defines: serpent ? { SERPENT: "" } : {},
    uniforms: {
      uMain: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uT: { value: 0 }, uGone: { value: 0 }, uShow: { value: 1 },
      uGhost: { value: 0 }, uFlap: { value: 0 }, ...(serpent ? { uP: { value: Array.from({ length: 24 }, () => new THREE.Vector3()) } } : {}),
    },
    side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

export type Pose = { x: number; y: number; z: number; yaw?: number; pitch?: number; roll?: number; size: number; flap?: number };
type Actor = { key: string; group: THREE.Group; mats: THREE.ShaderMaterial[]; busy: boolean; t: number; delay: number; dur: number; tick: (u: number, t: number) => void };
export type Path = (s: number, out: THREE.Vector3) => void;

const look = new THREE.Vector3();

export class Giants {
  private actors: Actor[] = [];
  private geos = new Map<string, THREE.BufferGeometry>();

  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  private geo(key: string, make: () => THREE.BufferGeometry) {
    let g = this.geos.get(key);
    if (!g) this.geos.set(key, (g = make()));
    return g;
  }

  private take(key: string, make: () => THREE.Mesh[]) {
    let a = this.actors.find((o) => !o.busy && o.key === key);
    if (!a) {
      const group = new THREE.Group();
      const parts = make();
      for (const p of parts) {
        p.frustumCulled = false;
        p.renderOrder = 11.5;
        group.add(p);
      }
      group.rotation.order = "YXZ";
      a = { key, group, mats: parts.map((p) => p.material as THREE.ShaderMaterial), busy: false, t: 0, delay: 0, dur: 1, tick: () => undefined };
      this.actors.push(a);
    }
    a.busy = true;
    a.t = 0;
    a.group.visible = false;
    this.scene.add(a.group);
    return a;
  }
  private paint(a: Actor, pal: Pal, ghost: number) {
    for (const m of a.mats) {
      (m.uniforms.uMain.value as THREE.Color).set(pal.main);
      (m.uniforms.uDeep.value as THREE.Color).set(pal.deep);
      (m.uniforms.uHot.value as THREE.Color).set(pal.hot);
      m.uniforms.uGhost.value = ghost;
      m.uniforms.uGone.value = 0;
      m.uniforms.uShow.value = 0;
      m.uniforms.uFlap.value = 0;
    }
  }
  private run(a: Actor, dur: number, delay: number, tick: Actor["tick"]) {
    a.dur = dur;
    a.delay = delay;
    a.tick = tick;
  }

  /** Dragão que percorre `path` (0 é a cauda no começo do trajeto, 1 o fim). */
  serpent(pal: Pal, path: Path, o: { dur?: number; d?: number; size?: number; len?: number; head?: boolean; ghost?: number } = {}) {
    const { dur = 1.6, d = 0, size = 0.7, len = 0.5, head = true, ghost = 0 } = o;
    const a = this.take("serpente", () => [new THREE.Mesh(this.geo("corpo", serpentGeo), energy(true)), new THREE.Mesh(this.geo("cabeça", headGeo), energy())]);
    this.paint(a, pal, ghost);
    const skull = a.group.children[1];
    const points = a.mats[0].uniforms.uP.value as THREE.Vector3[];
    skull.visible = head;
    this.run(a, dur, d, (u) => {
      // A cabeça anda na frente; o corpo ocupa `len` do trajeto atrás dela.
      const lead = u * (1 + len * 0.55);
      for (let i = 0; i < 24; i++) path(Math.max(0, Math.min(1, lead - len * (1 - i / 23))), points[i]);
      a.group.position.set(0, 0, 0);
      a.group.rotation.set(0, 0, 0);
      const n = points[23];
      path(Math.min(1, lead + 0.02), look);
      if (look.distanceToSquared(n) < 0.0001) look.copy(n).multiplyScalar(2).sub(points[21]);
      skull.position.copy(n);
      skull.lookAt(look);
      skull.scale.setScalar(size * 0.92);
      // Na serpente, `uFlap` é a grossura.
      a.mats[0].uniforms.uFlap.value = size;
    });
    return a;
  }

  /** Serpente guiada de fora: `fill` diz a cada quadro onde passa o corpo, da cauda à cabeça. */
  worm(pal: Pal, fill: (points: THREE.Vector3[]) => void, o: { dur: number; size: number; head?: boolean }) {
    const a = this.take("serpente", () => [new THREE.Mesh(this.geo("corpo", serpentGeo), energy(true)), new THREE.Mesh(this.geo("cabeça", headGeo), energy())]);
    this.paint(a, pal, 0);
    const skull = a.group.children[1];
    const points = a.mats[0].uniforms.uP.value as THREE.Vector3[];
    skull.visible = o.head !== false;
    this.run(a, o.dur, 0, () => {
      fill(points);
      a.group.position.set(0, 0, 0);
      a.group.rotation.set(0, 0, 0);
      const n = points[23];
      look.copy(n).multiplyScalar(2).sub(points[21]);
      skull.position.copy(n);
      if (look.distanceToSquared(n) > 0.0001) skull.lookAt(look);
      skull.scale.setScalar(o.size * 0.92);
      a.mats[0].uniforms.uFlap.value = o.size;
    });
    return a;
  }

  /** Figura inteira guiada por `pose`. */
  show(kind: GiantKind, pal: Pal, pose: (u: number, t: number) => Pose, o: { dur?: number; d?: number; ghost?: number; gone?: number } = {}) {
    const a = this.take(kind, () => [new THREE.Mesh(this.geo(kind, () => figure(kind)), energy())]);
    this.paint(a, pal, o.ghost ?? 0.25);
    this.run(a, o.dur ?? 1.4, o.d ?? 0, (u, t) => {
      const p = pose(u, t);
      a.group.position.set(p.x, p.y, p.z);
      // A mesma volta do motor: `yaw` 0 olha para -z.
      a.group.rotation.set(p.pitch ?? 0, (p.yaw ?? 0) + Math.PI, p.roll ?? 0);
      a.group.scale.setScalar(Math.max(0.001, p.size));
      a.mats[0].uniforms.uFlap.value = p.flap ?? 0;
    });
    return a;
  }

  /** O vulto do herói, enorme, copiando cada gesto dele. */
  titan(hero: Hero, pal: Pal, o: { size?: number; back?: number; dur?: number; d?: number } = {}) {
    const { size = 3, back = 1.4, dur = 1.6, d = 0 } = o;
    const src = hero.mesh;
    const a = this.take("vulto", () => [new THREE.SkinnedMesh(src.geometry, energy())]);
    // O vulto fica na cor do poder: branco, ele some na luz do golpe.
    this.paint(a, { ...pal, hot: pal.bright, bright: pal.main }, 1);
    const m = a.group.children[0] as THREE.SkinnedMesh;
    m.geometry = src.geometry;
    m.bindMode = THREE.DetachedBindMode;
    m.bind(src.skeleton, src.bindMatrix);
    // Os ossos já estão no mundo: a matriz do vulto só amplia em torno dos pés.
    m.bindMatrixInverse.identity();
    this.run(a, dur, d, (u) => {
      const p = hero.group.position;
      const yaw = hero.group.rotation.y;
      const k = size * (1 - (1 - Math.min(1, u * 5)) ** 3 * 0.45);
      a.group.scale.setScalar(k);
      a.group.rotation.set(0, 0, 0);
      a.group.position.set(p.x * (1 - k) - Math.sin(yaw) * back, p.y * (1 - k) - 0.1, p.z * (1 - k) - Math.cos(yaw) * back);
    });
    return a;
  }

  /** Desfaz já uma figura que ainda dura. */
  end(a: Actor) {
    if (a.busy) a.t = Math.max(a.t, a.dur * 0.78);
  }

  update(dt: number, t: number) {
    let live = false;
    for (const a of this.actors) {
      if (!a.busy) continue;
      live = true;
      if (a.delay > 0) {
        a.delay -= dt;
        continue;
      }
      a.t += dt;
      const u = a.t / a.dur;
      if (u >= 1) {
        a.busy = false;
        a.group.removeFromParent();
        continue;
      }
      a.tick(u, a.t);
      a.group.visible = true;
      for (const m of a.mats) {
        m.uniforms.uT.value = t;
        m.uniforms.uShow.value = Math.min(1, u * 8);
        m.uniforms.uGone.value = Math.max(0, (u - 0.74) / 0.26);
      }
    }
    return live;
  }

  /** Os três desenhos (liso, serpente e com ossos fica por conta do primeiro vulto). */
  rehearse(x: number, y: number, z: number) {
    const pal: Pal = { hot: 0, bright: 0, main: 0, deep: 0, alt: 0, ink: 0 };
    this.show("lanca", pal, () => ({ x, y, z, size: 0.002 }), { dur: 0.05 });
    this.serpent(pal, (_s, out) => out.set(x, y, z), { dur: 0.05, size: 0.001 });
    this.update(0.001, 0);
  }

  clear() {
    for (const a of this.actors) {
      a.busy = false;
      a.group.removeFromParent();
    }
  }
  dispose() {
    this.clear();
    for (const a of this.actors) for (const m of a.mats) m.dispose();
    for (const g of this.geos.values()) g.dispose();
  }
}
