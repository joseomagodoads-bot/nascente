import { LegendInk } from "./legend-ink";
import type { Stage as LegendStage } from "./legend-stage";
import * as THREE from "three";
import { Bursts } from "@/game/atmosphere";
import type { Act, Art, ClassId, Shape } from "@/game/classes";
import type { Hero } from "@/game/hero";
import { landed, originOf, perform, windup } from "@/game/signatures";
import { Floor, Puff, Spectacle, palette } from "@/game/spectacle";
import { Sculpt, makeHeroMaterial, type Surf } from "@/game/sculpt";

/**
 * Desenho dos golpes: riscos, ondas, círculos de magia, raios, colunas e
 * projéteis. Só desenha; quem acerta o quê é decidido em `combat.ts`. A tela de
 * nascimento usa a mesma classe para mostrar os dons.
 */

const enum Mode {
  Ring = 0,
  Sigil = 1,
  Arc = 2,
  Column = 3,
  Field = 4,
  Crack = 5,
  Dome = 6,
  Bolt = 7,
  Pool = 8,
  Swirl = 9,
  Clock = 10,
  Echo = 11,
  Petal = 12,
  Mark = 13,
  Flame = 14,
  Chain = 15,
  Eye = 16,
}

const VERT = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main() {
  vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
uniform vec3 uC; uniform float uU; uniform float uT; uniform float uA; uniform float uS; uniform float uB; uniform int uM;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float line(float v, float at, float w) { return smoothstep(w, 0.0, abs(v - at)); }
void main() {
  float a = 0.0; float hot = 0.0;
  vec2 q = vUv * 2.0 - 1.0; float r = length(q); float th = atan(q.y, q.x);
  if (uM == 0) {
    float w = 0.05 + 0.16 * (1.0 - uU);
    float rough = n2(vec2(th * 5.0 + uS, uU * 6.0)) * 0.09;
    a = line(r + rough, 0.94, w) + smoothstep(0.1, 0.95, r) * step(r, 0.95) * 0.28;
    hot = line(r + rough, 0.94, w * 0.35); a *= 1.0 - uU;
  } else if (uM == 1) {
    float s = th + uT * 0.7; float s2 = th - uT * 1.1;
    a = line(r, 0.95, 0.02) + line(r, 0.86, 0.012) + line(r, 0.52, 0.014);
    float cell = fract(s * 16.0 / 6.2832); float id = floor(s * 16.0 / 6.2832);
    float glyph = step(0.2, cell) * step(cell, 0.8) * step(0.35, h21(floor(vec2(cell * 5.0 + id * 7.0, r * 36.0)) + uS));
    a += glyph * step(0.885, r) * step(r, 0.93) * 0.0 + glyph * step(0.62, r) * step(r, 0.8) * 0.75;
    float star = 0.0;
    for (int i = 0; i < 3; i++) { float k = s2 + float(i) * 2.0944; star = max(star, line(abs(dot(q, vec2(cos(k), sin(k)))), 0.26, 0.012) * step(r, 0.53)); }
    a += star; a *= smoothstep(0.0, 0.18, uU) * (1.0 - smoothstep(0.72, 1.0, uU)); a += smoothstep(1.0, 0.0, r) * 0.13 * (1.0 - uU);
  } else if (uM == 2) {
    float head = uU * 1.55; float tail = head - 0.62;
    float x = vUv.x; float along = smoothstep(tail, head, x) * step(x, head);
    float body = smoothstep(0.0, 0.75, vUv.y) * smoothstep(1.0, 0.93, vUv.y);
    float streak = 0.6 + 0.6 * n2(vec2(vUv.y * 22.0, x * 3.0 + uS));
    a = along * body * streak * 1.25; hot = along * line(vUv.y, 0.9, 0.12); a += hot; a *= 1.0 - smoothstep(0.75, 1.0, uU);
  } else if (uM == 3) {
    float f = n2(vec2(abs(vUv.x * 2.0 - 1.0) * 7.0, vUv.y * 3.0 - uT * 5.0 + uS)); float edge = pow(abs(dot(normalize(vV), vN)), 1.4);
    a = (0.45 + f) * edge * (1.0 - smoothstep(0.5, 1.0, vUv.y)); hot = pow(edge, 4.0) * 0.55;
    a *= smoothstep(0.0, 0.08, uU) * (1.0 - smoothstep(0.45, 1.0, uU));
  } else if (uM == 4) {
    float f = n2(q * 5.0 + vec2(uT * 0.5, uS)) * n2(q * 9.0 - vec2(uT * 0.7, uS));
    a = step(r, 1.0) * (0.16 + f * 0.75) * smoothstep(1.0, 0.82, r) + line(r, 0.95, 0.03) * (0.6 + 0.3 * sin(uT * 4.0));
    a *= smoothstep(0.0, 0.06, uU) * (1.0 - smoothstep(0.88, 1.0, uU)) * 0.8;
  } else if (uM == 5) {
    float w = n2(vec2(th * 2.6 + uS, r * 3.0)) * 0.9; float k = abs(fract((th + w) * 9.0 / 6.2832) - 0.5);
    a = smoothstep(0.5, 0.46 - 0.1 * (1.0 - r), 1.0 - k) ; a = line(k, 0.0, 0.05 * (1.15 - r)) * step(r, 0.96 * min(1.0, uU * 7.0));
    a += smoothstep(0.4, 0.0, r) * 0.5; a *= 1.0 - smoothstep(0.35, 1.0, uU);
  } else if (uM == 6) {
    float edge = 1.0 - abs(dot(normalize(vV), vN)); vec2 g = vUv * vec2(26.0, 14.0); g.x += mod(floor(g.y), 2.0) * 0.5;
    float hex = smoothstep(0.38, 0.5, max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)));
    a = pow(edge, 2.6) * 0.85 + hex * 0.12 * (0.4 + edge); a *= smoothstep(0.0, 0.05, uU) * (1.0 - smoothstep(0.93, 1.0, uU));
  } else if (uM == 7) {
    a = line(vUv.y, 0.5, 0.5); a = a * a * 0.7; hot = line(vUv.y, 0.5, 0.16); a += hot; a *= 1.0 - uU * uU;
  } else if (uM == 9) {
    float f = fract(vUv.x * 3.0 + vUv.y * 1.7 - uT * 1.5); float g = n2(vec2(vUv.x * 14.0 - uT * 5.0, vUv.y * 5.0 + uS));
    a = (smoothstep(0.35, 0.0, abs(f - 0.5)) * 0.75 + g * 0.35) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    hot = smoothstep(0.1, 0.0, abs(f - 0.5)) * 0.5; a *= smoothstep(0.0, 0.1, uU) * (1.0 - smoothstep(0.85, 1.0, uU));
  } else if (uM == 10) {
    float cell = abs(fract(th * 12.0 / 6.2832) - 0.5); float big = abs(fract(th * 4.0 / 6.2832) - 0.5);
    a = line(r, 0.95, 0.025) + line(r, 0.6, 0.012) + step(0.455, cell) * step(0.76, r) * step(r, 0.9) + step(0.47, big) * step(0.66, r) * step(r, 0.9);
    vec2 h1 = vec2(cos(-uT * 5.0), sin(-uT * 5.0)); vec2 h2 = vec2(cos(-uT * 0.6), sin(-uT * 0.6));
    a += line(q.x * h1.y - q.y * h1.x, 0.0, 0.025) * step(0.0, dot(q, h1)) * step(r, 0.82) + line(q.x * h2.y - q.y * h2.x, 0.0, 0.045) * step(0.0, dot(q, h2)) * step(r, 0.52);
    a += step(r, 0.95) * 0.12; a *= smoothstep(0.0, 0.1, uU) * (1.0 - smoothstep(0.8, 1.0, uU));
  } else if (uM == 11) {
    float w = r + 0.05 * sin(th * 9.0 + uS) * sin(uT * 14.0); float k = fract(w * 4.0 - uU * 4.0);
    a = smoothstep(0.22, 0.0, abs(k - 0.5)) * step(w, min(0.97, uU * 1.8 + 0.1)) * (1.1 - r * 0.6); hot = a * 0.3; a *= 1.0 - smoothstep(0.45, 1.0, uU);
  } else if (uM == 12) {
    float open = smoothstep(0.0, 0.35, uU); float b1 = abs(cos(th * 4.0 + uT * 0.4)); float b2 = abs(cos(th * 4.0 + 0.785 - uT * 0.3));
    float p1 = 0.94 * open * pow(b1, 0.55); float p2 = 0.62 * open * pow(b2, 0.55);
    a = smoothstep(p1, p1 - 0.12, r) * 0.42 + line(r, p1, 0.035) + smoothstep(p2, p2 - 0.1, r) * 0.45 + line(r, p2, 0.03);
    hot = smoothstep(0.16, 0.0, r); a *= 1.0 - smoothstep(0.65, 1.0, uU);
  } else if (uM == 13) {
    float c = max(abs(q.x + q.y), abs(q.x - q.y)); float gap = step(0.3, abs(q.x)) * step(0.3, abs(q.y));
    float turn = uT * 2.0; vec2 z = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q; float d = max(abs(z.x), abs(z.y));
    a = line(d, 0.62, 0.05) * step(0.28, min(abs(z.x), abs(z.y))) * 1.3 + line(c, 0.42, 0.05) + smoothstep(0.12, 0.05, r) + line(r, 0.93, 0.03) * step(fract(uU * 1.02), 1.0 - (th + 3.1416) / 6.2832);
    a += gap * 0.0; a *= 1.0 - smoothstep(0.96, 1.0, uU);
  } else if (uM == 14) {
    float f = n2(vec2(vUv.x * 9.0 + uS, vUv.y * 5.0 - uT * 7.0)) * 0.65 + n2(vec2(vUv.x * 21.0, vUv.y * 11.0 - uT * 11.0)) * 0.35;
    float side = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
    a = smoothstep(vUv.y * 0.85, vUv.y * 0.85 + 0.35, f + 0.22) * side * smoothstep(0.0, 0.08, vUv.y); hot = a * (1.0 - vUv.y) * 0.75;
    a *= smoothstep(0.0, 0.05, uU) * (1.0 - smoothstep(0.9, 1.0, uU));
  } else if (uM == 15) {
    float k = fract(vUv.y * 14.0 - uT * 0.8); float e = abs(fract(vUv.x * 2.0) - 0.5) * 2.0;
    a = smoothstep(0.42, 0.3, abs(k - 0.5)) * (0.55 + 0.5 * e); hot = smoothstep(0.12, 0.0, abs(k - 0.5)) * 0.5; a *= smoothstep(0.0, 0.05, uU) * (1.0 - smoothstep(0.92, 1.0, uU));
  } else if (uM == 16) {
    float lid = 0.5 * cos(clamp(q.x * 1.57, -1.57, 1.57)) * smoothstep(0.0, 0.25, uU); float iris = length(q - vec2(0.18 * sin(uT * 1.7), 0.0));
    a = line(abs(q.y), lid, 0.035) * step(abs(q.x), 0.98) + step(abs(q.y), lid) * (0.18 + line(iris, 0.3, 0.05) + smoothstep(0.17, 0.1, iris) * (1.0 - smoothstep(0.045, 0.03, abs(q.x - 0.18 * sin(uT * 1.7)))));
    a += line(r, 0.95, 0.02) * step(0.5, fract(th * 12.0 / 6.2832 + uT * 0.2)); a *= 1.0 - smoothstep(0.8, 1.0, uU);
  } else {
    float f = n2(q * 4.0 + uS + uT * 0.35); float rim = 0.86 + 0.12 * n2(vec2(th * 3.0, uS));
    a = smoothstep(rim, rim - 0.12, r) * (0.42 + f * 0.5) + step(0.8, n2(q * 11.0 + uT)) * step(r, rim) * 0.5;
    a *= smoothstep(0.0, 0.08, uU) * (1.0 - smoothstep(0.85, 1.0, uU));
  }
  // Some perto da lente: dentro de uma coluna de luz não se enxerga nada.
  a = clamp(a * uA, 0.0, 1.0) * smoothstep(0.7, 2.6, length(vV)); if (a < 0.006) discard;
  gl_FragColor = vec4(mix(uC, vec3(1.0), clamp(hot, 0.0, 0.7)), 1.0);
  #include <colorspace_fragment>
  // Cobre parte do fundo, para a cor não virar branco sobre a grama clara.
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * uB);
}`;

type FxMat = THREE.ShaderMaterial;
export type Live = {
  mesh: THREE.Object3D;
  t: number;
  dur: number;
  tick?: (u: number, dt: number) => void;
  end?: () => void;
};

const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const column = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0);
/** Funil do redemoinho: estreito embaixo, aberto em cima. */
const funnel = new THREE.CylinderGeometry(1, 0.24, 1, 28, 6, true).translate(0, 0.5, 0);
const dome = new THREE.SphereGeometry(1, 28, 16);
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);

/** Setor de anel deitado, de raio 1, aberto para +z. */
function sector(half: number) {
  const n = Math.max(12, Math.round(half * 14));
  const g = new THREE.BufferGeometry();
  const p: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = half - (i / n) * half * 2;
    for (const k of [0, 1]) {
      const r = k ? 1 : 0.34;
      p.push(Math.sin(a) * r, 0, Math.cos(a) * r);
      uv.push(1 - i / n, k);
    }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const narrow = sector(0.5);

const GLOW: Surf = [0.3, 0, 1.4, 0];
const STEEL: Surf = [0.25, 0.5, 0.15, 0];
const MIST: Surf = [1, 0, 0.25, 0];

/** Projéteis esculpidos, voando para +z. A cor vem depois, pelo material. */
function shapeGeo(shape: Shape): THREE.BufferGeometry {
  const s = new Sculpt();
  const W = 0xffffff;
  const F: [number, number, number] = [Math.PI / 2, 0, 0];
  switch (shape) {
    case "arrow":
      s.cyl([0, 0, 0], 0.014, 0.75, 0xb89a6a, STEEL, 0, F);
      s.crystal([0, 0, 0.36], 0.04, 0.14, W, GLOW, 0, F);
      for (let i = 0; i < 3; i++) s.box([Math.sin(i * 2.1) * 0.03, Math.cos(i * 2.1) * 0.03, -0.32], [0.008, 0.06, 0.14], W, GLOW, 0, [0, 0, -i * 2.1]);
      break;
    case "shard":
      s.crystal([0, 0, 0], 0.09, 0.42, W, GLOW, 0, F);
      s.crystal([0, 0, 0], 0.09, 0.16, W, GLOW, 0, [-Math.PI / 2, 0, 0]);
      break;
    case "crescent":
    case "blood":
      s.grid(13, 4, (r, c) => {
        const a = ((r / 12) * 2 - 1) * 1.25;
        const w = Math.cos(a * 1.2) * (shape === "blood" ? 0.12 : 0.16);
        const k = [-w, 0, w * 0.5, 0][c];
        return [Math.sin(a) * (0.75 + k), c === 1 ? 0.03 : c === 3 ? -0.03 : 0, Math.cos(a) * (0.75 + k) - 0.5];
      }, true, W, GLOW);
      break;
    case "axe":
      s.cyl([0, 0, 0], 0.02, 0.9, 0x6a4a30, STEEL);
      for (const k of [-1, 1]) s.cone([0, 0.32, k * 0.02], 0.2, 0.24, 0x9a9ca2, STEEL, 0, [k * 1.57, 0, 0], 0.16);
      break;
    case "hammer":
      s.cyl([0, -0.15, 0], 0.03, 0.55, W, GLOW);
      s.box([0, 0.2, 0], [0.2, 0.22, 0.42], W, GLOW);
      break;
    case "star":
      for (let i = 0; i < 4; i++) s.crystal([0, 0, 0], 0.05, 0.3, W, GLOW, 0, [Math.PI / 2, (i * Math.PI) / 2, 0]);
      s.ring([0, 0, 0], 0.09, W, GLOW, 0, F);
      break;
    case "bullet":
      s.ball([0, 0, 0], [0.045, 0.045, 0.22], W, GLOW);
      break;
    case "bone":
      s.cyl([0, 0, 0], 0.035, 0.42, 0xe8dfc4, STEEL, 0, F);
      for (const z of [-1, 1]) for (const x of [-1, 1]) s.ball([x * 0.04, 0, z * 0.21], 0.05, 0xe8dfc4, STEEL, 0, [0, 0, 0], true);
      break;
    case "note":
      s.ball([-0.06, -0.12, 0], [0.09, 0.065, 0.05], W, GLOW, 0, [0, 0, 0.4]);
      s.box([0.015, 0.06, 0], [0.022, 0.36, 0.022], W, GLOW);
      s.box([0.065, 0.2, 0], [0.12, 0.05, 0.022], W, GLOW, 0, [0, 0, -0.5]);
      break;
    case "flask":
      s.ball([0, 0, 0], 0.11, W, GLOW);
      s.cyl([0, 0.12, 0], 0.035, 0.12, 0xd8e8d0, STEEL);
      s.cyl([0, 0.19, 0], 0.034, 0.04, 0xa8804a, STEEL);
      break;
    case "net":
      for (let i = 0; i < 4; i++) {
        s.box([0, 0, 0], [1.1, 0.02, 0.02], 0xc8b080, STEEL, 0, [0, 0, (i * Math.PI) / 4]);
        s.ring([0, 0, 0], 0.16 + i * 0.13, 0xc8b080, STEEL);
      }
      break;
    case "sword":
      s.cone([0, 0, 0.1], 0.07, 0.75, W, GLOW, 0, F, 0.25);
      s.box([0, 0, 0.08], [0.26, 0.03, 0.05], W, GLOW);
      s.cyl([0, 0, -0.06], 0.02, 0.22, W, GLOW, 0, F);
      break;
    case "beast":
      s.ball([0, 0, 0], [0.24, 0.24, 0.42], W, GLOW);
      s.ball([0, 0.1, 0.42], [0.17, 0.16, 0.22], W, GLOW);
      for (const x of [-1, 1]) s.cone([x * 0.09, 0.2, 0.38], 0.05, 0.16, W, GLOW);
      break;
    case "bird":
      s.ball([0, 0, 0], [0.07, 0.07, 0.2], W, GLOW);
      s.ball([0, 0.05, 0.2], 0.055, W, GLOW);
      s.cone([0, 0.04, 0.29], 0.02, 0.08, 0xe0b040, STEEL, 0, F);
      for (const x of [-1, 1]) {
        s.box([x * 0.2, 0.05, 0.02], [0.32, 0.02, 0.15], W, GLOW, 0, [0, x * 0.3, x * 0.35]);
        s.box([x * 0.44, 0.12, -0.05], [0.24, 0.016, 0.09], W, GLOW, 0, [0, x * 0.6, x * 0.15]);
      }
      s.box([0, 0, -0.26], [0.13, 0.016, 0.16], W, GLOW);
      break;
    case "skull":
      s.ball([0, 0.03, 0], [0.13, 0.13, 0.14], 0xe8dfc4, STEEL);
      s.box([0, -0.09, 0.05], [0.12, 0.07, 0.1], 0xe8dfc4, STEEL);
      for (const x of [-1, 1]) s.ball([x * 0.05, 0.03, 0.12], 0.034, W, GLOW);
      s.cone([0, 0.04, -0.2], 0.1, 0.34, W, GLOW, 0, [-Math.PI / 2, 0, 0]);
      break;
    case "gear":
      s.ring([0, 0, 0], 0.15, 0xb08040, STEEL);
      s.ball([0, 0, 0], [0.09, 0.07, 0.09], W, GLOW);
      for (let i = 0; i < 8; i++) s.box([Math.sin(i * 0.785) * 0.19, 0, Math.cos(i * 0.785) * 0.19], [0.06, 0.07, 0.06], 0x8a8e98, STEEL, 0, [0, i * 0.785, 0]);
      break;
    case "coin":
      s.cyl([0, 0, 0], 0.13, 0.03, 0xffd060, STEEL, 0, F);
      s.ring([0, 0, 0], 0.1, W, GLOW, 0, F);
      break;
    case "rock":
      s.ball([0, 0, 0], [0.36, 0.32, 0.36], 0x5a4a44, STEEL);
      for (let i = 0; i < 9; i++) s.crystal([Math.sin(i * 2.4) * 0.24, Math.cos(i * 1.7) * 0.24, Math.cos(i * 2.4) * 0.24], 0.12, 0.24, i % 2 ? W : 0x6a5a50, i % 2 ? GLOW : STEEL, 0, [i, i * 2, 0]);
      break;
    case "spear":
      s.cyl([0, 0, -0.1], 0.022, 1.5, 0x8a6a48, STEEL, 0, F);
      s.crystal([0, 0, 0.72], 0.07, 0.36, W, GLOW, 0, F);
      s.ring([0, 0, 0.5], 0.05, W, GLOW, 0);
      break;
    case "leaf":
      s.grid(9, 3, (r, c) => {
        const u = r / 8;
        const w = Math.sin(u * Math.PI) * 0.11;
        return [(c - 1) * w, c === 1 ? -0.02 : 0.02, u * 0.42 - 0.2];
      }, false, W, GLOW);
      break;
    case "palm":
      s.box([0, 0, 0], [0.5, 0.16, 0.5], W, GLOW);
      for (let i = 0; i < 4; i++) s.box([-0.19 + i * 0.127, 0, 0.42 + (i === 1 || i === 2 ? 0.06 : 0)], [0.105, 0.13, 0.42], W, GLOW);
      s.box([-0.34, 0, 0.04], [0.12, 0.13, 0.32], W, GLOW, 0, [0, -0.6, 0]);
      s.ring([0, -0.09, 0], 0.17, W, GLOW);
      break;
    case "cloud":
      for (let i = 0; i < 9; i++) {
        const w = i * 2.4;
        const r = i ? 0.2 + (i % 3) * 0.05 : 0;
        s.ball([Math.sin(w) * r * 1.5, (i % 2) * 0.07, Math.cos(w) * r * 1.5], [0.2 - i * 0.006, 0.15, 0.2 - i * 0.006], i % 2 ? 0x5a6078 : 0x747c98, MIST);
      }
      s.ball([0, -0.06, 0], [0.2, 0.07, 0.2], W, GLOW);
      break;
    case "spirit":
      s.ball([0, 0, 0], 0.12, W, GLOW);
      s.cone([0, 0, -0.04], 0.11, 0.5, W, GLOW, 0, [-Math.PI / 2, 0, 0]);
      break;
    default:
      s.ball([0, 0, 0], 0.17, W, GLOW);
      s.cone([0, 0, -0.05], 0.15, 0.42, W, GLOW, 0, [-Math.PI / 2, 0, 0]);
  }
  return s.build(false);
}
const SPINNING = new Set<Shape>(["axe", "hammer", "star", "bone", "flask", "net", "coin", "rock", "gear", "leaf"]);

function glowTex() {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - 31.5, y - 31.5) / 32;
    const v = Math.max(0, 1 - r) ** 2.2;
    data.set([255, 255, 255, Math.round(v * 255)], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const hsl = { h: 0, s: 0, l: 0 };
/** A mesma cor, mais viva: a luz já clareia sozinha ao somar. */
function vivid(c: THREE.Color, hue: number) {
  c.set(hue).getHSL(hsl);
  if (hsl.s > 0.15) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.35), Math.min(hsl.l, 0.56));
}

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();

export type Shot = { mesh: THREE.Group; body: THREE.Mesh; glow: THREE.Sprite; spin: boolean; hue: number; next: number; shape: Shape };

export class Vfx {
  private ink?: LegendInk;
  paintLegend(stage: LegendStage) {
    (this.ink ??= new LegendInk(this.scene)).render(stage, this.show.density < .65);
  }
  endLegend() { this.ink?.clear(); }

  readonly bursts: Bursts;
  private live: Live[] = [];
  private pool: THREE.Mesh<THREE.BufferGeometry, FxMat>[] = [];
  private shapes = new Map<Shape, THREE.BufferGeometry>();
  private shots: Shot[] = [];
  private ghosts: { mesh: THREE.SkinnedMesh; mat: THREE.MeshBasicMaterial }[] = [];
  private tex = glowTex();
  /** Clarão dos dons. No jogo é a mesma lâmpada da fogueira: cada luz a mais pesa em todo pixel da tela. */
  readonly light = new THREE.PointLight(0xffffff, 0, 11, 1.6);
  private t = 0;
  private seed = 1;

  /** A camada de espetáculo; no jogo é uma só, dividida com os chefes. */
  readonly show: Spectacle;
  private readonly ownShow: boolean;

  constructor(private readonly scene: THREE.Scene, ownLight = true, show?: Spectacle) {
    this.show = show ?? new Spectacle(scene);
    this.ownShow = !show;
    this.bursts = new Bursts(scene, 320);
    if (ownLight) scene.add(this.light);
  }

  /** Uma nova escolha no palco encerra inclusive os vultos do herói anterior. */
  clearPreview() {
    this.endLegend();
    if (this.ownShow) this.show.clear();
    for (const l of this.live) {
      l.mesh.removeFromParent();
      l.end?.();
    }
    this.live.length = 0;
    this.bursts.clear();
    this.light.intensity = 0;
    for (const g of this.ghosts) {
      g.mat.dispose();
      g.mesh.skeleton.dispose();
    }
    this.ghosts.length = 0;
  }

  dispose() {
    this.clearPreview();
    this.ink?.dispose();
    if (this.ownShow) this.show.dispose();
    for (const m of this.pool) m.material.dispose();
    for (const g of this.shapes.values()) g.dispose();
    for (const s of this.shots) {
      (s.body.material as THREE.Material).dispose();
      s.glow.material.dispose();
    }
    this.tex.dispose();
    this.bursts.dispose();
    this.light.removeFromParent();
  }

  /** Um efeito de cada família em cena, para o ensaio da abertura. */
  rehearse(hero: Hero, x: number, y: number, z: number) {
    this.show.rehearse(x, y, z);
    this.ring(x, y, z, 0.01, 0xffffff, 0.05);
    this.spark(x, y, z, 0xffffff, 0.01, 0.05);
    this.after(hero, 0xffffff, 0.05);
    this.light.intensity = 0;
  }

  update(dt: number) {
    this.t += dt;
    if (this.ownShow) this.show.update(dt);
    this.light.intensity *= Math.exp(-dt * 9);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i];
      l.t += dt;
      const u = Math.min(1, l.t / l.dur);
      if (u >= 1) {
        l.mesh.removeFromParent();
        l.end?.();
        this.live.splice(i, 1);
        continue;
      }
      const m = (l.mesh as THREE.Mesh).material as FxMat | undefined;
      if (m?.uniforms?.uU) {
        m.uniforms.uU.value = u;
        m.uniforms.uT.value = this.t;
      }
      l.tick?.(u, dt);
    }
    this.bursts.update(dt);
  }

  /** Clarão que ilumina o chão em volta. */
  flash(x: number, y: number, z: number, hue: number, k = 1) {
    this.light.position.set(x, y + 1.1, z);
    this.light.color.set(hue);
    this.light.intensity = Math.max(this.light.intensity, 24 * k);
  }

  private take(geo: THREE.BufferGeometry, mode: Mode, hue: number, dur: number, alpha = 1, tick?: Live["tick"]) {
    const mesh =
      this.pool.pop() ??
      new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms: { uC: { value: new THREE.Color() }, uU: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uS: { value: 0 }, uB: { value: 0 }, uM: { value: 0 } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          forceSinglePass: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        }),
      );
    mesh.geometry = geo;
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    mesh.frustumCulled = true;
    mesh.renderOrder = 10.6;
    const un = mesh.material.uniforms;
    vivid(un.uC.value as THREE.Color, hue);
    un.uU.value = 0;
    un.uA.value = alpha;
    un.uM.value = mode;
    un.uS.value = (this.seed = (this.seed * 7.13 + 3.7) % 97);
    // Pó e veneno escurecem o chão em vez de acender.
    un.uB.value = mode === Mode.Pool ? 1 : mode === Mode.Dome ? 0.35 : 0.72;
    this.scene.add(mesh);
    const live: Live = { mesh, t: 0, dur, tick, end: () => this.pool.push(mesh) };
    this.live.push(live);
    return { mesh, live };
  }

  /** Encerra antes da hora, com o mesmo sumiço suave. */
  stop(live: Live) {
    if (live.t > live.dur * 0.92) return;
    live.dur = 3;
    live.t = 2.76;
  }

  ring(x: number, y: number, z: number, r: number, hue: number, dur = 0.5) {
    const pal = palette(hue);
    this.show.floor(Floor.Shock, x, y, z, r * 1.1, pal, dur);
    if (r > 1.6) this.show.halo(x, y + 0.35, z, r, pal, dur * 0.9);
    const { mesh } = this.take(plane, Mode.Ring, hue, dur, 1.1, (u) => mesh.scale.setScalar(r * (0.25 + 0.8 * (1 - (1 - u) ** 2.4))));
    mesh.position.set(x, y + 0.08, z);
    mesh.scale.setScalar(r * 0.25);
  }
  sigil(x: number, y: number, z: number, r: number, hue: number, dur = 1, art: Art = "sigil") {
    const { mesh, live } = this.take(plane, GLYPHS[art], hue, dur, 1, (u) => mesh.scale.setScalar(r * (0.6 + 0.4 * Math.min(1, u * 6))));
    mesh.position.set(x, y + 0.07, z);
    return live;
  }
  crack(x: number, y: number, z: number, r: number, hue: number) {
    const pal = palette(hue);
    this.show.floor(Floor.Web, x, y, z, r * 1.15, pal, 1.1);
    this.show.rocks(x, y, z, pal, { n: 3 + r * 1.6, r: r * 0.5, size: 0.06 + r * 0.025, v: r, up: 4, dur: 0.8 });
    const { mesh } = this.take(plane, Mode.Crack, hue, 0.95, 1.3);
    mesh.position.set(x, y + 0.06, z);
    mesh.scale.setScalar(r);
  }
  field(x: number, y: number, z: number, r: number, hue: number, dur: number, liquid = false) {
    const { mesh, live } = this.take(plane, liquid ? Mode.Pool : Mode.Field, hue, dur, liquid ? 0.8 : 0.9);
    mesh.position.set(x, y + 0.09, z);
    mesh.scale.setScalar(r);
    return live;
  }
  pillar(x: number, y: number, z: number, size: number, hue: number, tall = 9, dur = 0.75, glow = 1) {
    const r = Math.min(size, 1.25);
    for (const k of [1, 0.55]) {
      const { mesh } = this.take(column, Mode.Column, hue, dur, (k === 1 ? 0.16 : 0.3) * glow, (u) => mesh.scale.set(r * k * (1 + u * 0.12), tall, r * k * (1 + u * 0.12)));
      mesh.position.set(x, y, z);
      mesh.scale.set(r * k, tall, r * k);
    }
    this.show.column(x, y, z, r * 0.7, tall * 0.9, palette(hue), dur);
    this.flash(x, y, z, hue, 1.4);
    this.bursts.emit(x, y + 0.2, z, { n: 18, color: hue, size: 0.2, speed: r * 1.4, up: 5, life: 0.7, spread: r * 0.7 });
  }
  dome(hue: number, r: number, dur: number, follow: () => THREE.Vector3, alpha = 0.85) {
    const { mesh, live } = this.take(dome, Mode.Dome, hue, dur, alpha, () => mesh.position.copy(follow()));
    mesh.position.copy(follow());
    mesh.scale.setScalar(r);
    return live;
  }
  /** Luz no peito, no punho ou no cajado. */
  spark(x: number, y: number, z: number, hue: number, size = 1, dur = 0.22) {
    const mat = new THREE.SpriteMaterial({ map: this.tex, color: hue, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    const mesh = new THREE.Sprite(mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    this.scene.add(mesh);
    this.live.push({ mesh, t: 0, dur, tick: (u) => (mat.opacity = 1 - u, mesh.scale.setScalar(size * (0.6 + u * 0.7))), end: () => mat.dispose() });
  }

  slash(x: number, y: number, z: number, yaw: number, r: number, hue: number, look: Act["look"] = "arc", flip = false, dur = 0.26, pitch = 0) {
    // `yaw` é o do motor: 0 olha para -z.
    const pal = palette(hue);
    const s = this.show;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    // Cada corte são três rastros: o gume, o eco mais curto e um fio de luz na borda.
    const add = (sweep: number, tilt: number, size: number, h: number, d = 0, back = false) => {
      const way = back ? -sweep : sweep;
      s.swoosh(x, y + h, z, pal, { r: size, w: size * 0.5, sweep: way, yaw, tilt, pitch, dur: dur * 1.35, d });
      s.swoosh(x, y + h, z, pal, { r: size * 0.8, w: size * 0.3, sweep: way * 0.8, yaw, tilt: tilt * 0.8, pitch, dur: dur * 1.2, d: d + 0.03, hue: pal.alt });
      s.swoosh(x, y + h, z, pal, { r: size * 1.05, w: 0.09, sweep: way * 1.1, yaw, tilt, pitch, dur: dur * 1.5, d: d + 0.015, kind: 2, hue: pal.hot });
    };
    switch (look) {
      case "spin":
        add(Math.PI * 1.95, 0.08, r, 0.95);
        add(Math.PI * 1.7, -0.12, r * 0.84, 1.25, 0.05);
        s.floor(Floor.Shock, x, y, z, r, pal, dur * 1.6);
        break;
      case "slam":
        add(2.7, Math.PI / 2, r * 0.95, 0.9);
        if (pitch < .3) this.crack(x + fx * r * 0.6, y, z + fz * r * 0.6, r * 0.55, hue);
        break;
      case "thrust":
        s.spikes(x + fx * 0.3, y + 1.1, z + fz * 0.3, pal, { n: 12, r: r * 1.15, w: 0.07, dur: dur * 1.1, dir: { x: fx, y: Math.sin(pitch), z: fz }, spread: 0.12 });
        s.halo(x + fx * r * 0.6, y + 1.1 + Math.sin(pitch) * r * 0.6, z + fz * r * 0.6, 0.55, pal, dur, 0, Math.PI / 2);
        add(0.9, 0, r * 1.05, 1.05);
        break;
      case "cross":
        add(2.7, 0.75, r, 1.05);
        add(2.7, -0.75, r, 1.05, 0.06, true);
        s.puff(Puff.Flare, x + fx * r * 0.7, y + 1.1, z + fz * r * 0.7, pal.bright, { s0: r * 0.5, s1: r * 0.9, dur: 0.2, d: 0.08 });
        break;
      case "claw":
        for (let i = -1; i <= 1; i++) s.swoosh(x, y + 1.05 + i * 0.28, z, pal, { r: r * (0.95 + i * 0.06), w: r * 0.16, sweep: flip ? -2.5 : 2.5, yaw, tilt: 0.55, pitch, dur: dur * 1.4, d: (i + 1) * 0.012, hue: i ? pal.main : pal.bright });
        break;
      default:
        add(2.7, flip ? -0.24 : 0.24, r, 1.02, 0, flip);
    }
  }

  beam(from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, hue: number, dur = 0.34) {
    for (const k of [1, 0.45]) {
      const { mesh } = this.take(beamGeo, Mode.Dome, hue, dur, k === 1 ? 1 : 2.2, (u) => mesh.scale.set(r * k * (1 - u * 0.8), r * k * (1 - u * 0.8), len));
      mesh.position.copy(from);
      mesh.lookAt(v1.copy(from).add(dir));
      mesh.scale.set(r * k, r * k, len);
    }
    const pal = palette(hue);
    this.show.spikes(from.x, from.y, from.z, pal, { n: 16, r: len, w: r * 0.55 + 0.04, dur, dir, spread: 0.02 + r / len });
    this.show.spikes(from.x + dir.x * len, from.y + dir.y * len, from.z + dir.z * len, pal, { n: 12, r: 1.4 + r * 2, w: 0.07, dur: dur * 0.9, up: -1 });
    this.show.puff(Puff.Flare, from.x, from.y, from.z, pal.bright, { s0: 0.8 + r * 2, s1: 1.4 + r * 3, dur: dur * 0.8 });
    for (let i = 0; i < 6; i++) this.bursts.emit(from.x + dir.x * len * (i / 6), from.y + dir.y * len * (i / 6), from.z + dir.z * len * (i / 6), { n: 2, color: hue, size: 0.13, speed: 1.6, up: 1, life: 0.4, spread: 0.15 });
    this.flash(from.x, from.y - 0.8, from.z, hue, 0.9);
  }

  /** Raio quebrado entre dois pontos, que treme enquanto dura. */
  bolt(a: THREE.Vector3, b: THREE.Vector3, hue: number, width = 0.12, dur = 0.24) {
    const pal = palette(hue);
    this.show.bolt(a, b, pal.bright, { w: width * 0.75, dur: dur * 1.2 });
    const len = a.distanceTo(b);
    for (let i = 0; i < 2; i++) {
      v1.lerpVectors(a, b, 0.25 + Math.random() * 0.5);
      v2.set(v1.x + (Math.random() - 0.5) * len * 0.35, v1.y - Math.random() * len * 0.2, v1.z + (Math.random() - 0.5) * len * 0.35);
      this.show.bolt(v1, v2, pal.main, { w: width * 0.35, jag: 0.12, dur });
    }
    this.show.hit(b.x, b.y, b.z, pal, 0.7);
    this.flash(b.x, b.y - 1, b.z, hue, 0.8);
  }

  /** Desenho no chão que não é o anel de sempre: relógio, som, flor, olho ou alvo. */
  glyph(art: Art, x: number, y: number, z: number, r: number, hue: number, dur = 0.9, follow?: () => { x: number; y: number; z: number }) {
    const { mesh, live } = this.take(plane, GLYPHS[art], hue, dur, 1.15, () => {
      if (follow) {
        const p = follow();
        mesh.position.set(p.x, p.y + 0.1, p.z);
      }
    });
    mesh.position.set(x, y + 0.1, z);
    mesh.scale.setScalar(r);
    return live;
  }

  /** Redemoinho: três funis girando em alturas diferentes. */
  twister(x: number, y: number, z: number, r: number, hue: number, dur: number, follow?: () => { x: number; y: number; z: number }) {
    const pal = palette(hue);
    const gusts = Math.max(1, Math.round(dur / 0.45));
    for (let i = 0; i < gusts; i++) this.show.wait(i * 0.45, () => {
      const p = follow?.() ?? { x, y, z };
      this.show.helix(p.x, p.y, p.z, r * 0.8, 3.4, pal, { n: 2, turns: 1.5, dur: 0.7, w: r * 0.3 });
    });
    return [0, 1, 2].map((i) => {
      const { mesh, live } = this.take(funnel, Mode.Swirl, hue, dur, 0.9 - i * 0.15, (u) => {
        const p = follow?.() ?? { x, y, z };
        const w = this.t * 5 + i * 2;
        mesh.position.set(p.x + Math.sin(w) * 0.12, p.y + i * 0.12, p.z + Math.cos(w) * 0.12);
        const k = Math.min(1, u * 9);
        mesh.scale.set(r * (0.55 + i * 0.22) * k, (2.7 - i * 0.55) * k, r * (0.55 + i * 0.22) * k);
      });
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(0.01);
      return live;
    });
  }

  /** Fio, corrente ou jorro esticado entre dois pontos que se mexem. */
  link(a: () => THREE.Vector3, b: () => THREE.Vector3, hue: number, dur: number, width = 0.07, chain = true) {
    const { mesh, live } = this.take(beamGeo, chain ? Mode.Chain : Mode.Swirl, hue, dur, 1.3, () => {
      const p = a();
      const q = b();
      mesh.position.copy(p);
      mesh.scale.set(width, width, p.distanceTo(q));
      mesh.lookAt(q);
    });
    mesh.frustumCulled = false;
    return live;
  }

  /** Sopro em leque, colado no herói enquanto durar. */
  flame(hue: number, r: number, dur: number, follow: () => { x: number; y: number; z: number; yaw: number; pitch?: number }) {
    const pal = palette(hue);
    for (let i = 0; i * 0.07 < dur; i++) this.show.wait(i * 0.07, () => {
      const p = follow();
      const dir = { x: -Math.sin(p.yaw) * Math.cos(p.pitch ?? 0), y: Math.sin(p.pitch ?? 0) + 0.02, z: -Math.cos(p.yaw) * Math.cos(p.pitch ?? 0) };
      this.show.spikes(p.x + dir.x * 0.5, p.y + 1.25, p.z + dir.z * 0.5, pal, { n: 9, r, w: 0.2, dur: 0.34, dir, spread: 0.42 });
      this.show.puff(Puff.Smoke, p.x + dir.x * r * 0.6, p.y + 1, p.z + dir.z * r * 0.6, pal.main, { s0: 0.4, s1: 1.3, dur: 0.5, vx: dir.x * 5, vy: 1, vz: dir.z * 5, a: 0.7 });
    });
    for (const k of [0, 1, 2]) {
      const { mesh } = this.take(narrow, Mode.Flame, hue, dur, 1.25 - k * 0.2, (u) => {
        const p = follow();
        const g = Math.min(1, u * 6);
        mesh.position.set(p.x, p.y + 0.75 + k * 0.28, p.z);
        mesh.rotation.set((k - 1) * -0.1 - (p.pitch ?? 0), p.yaw + Math.PI + Math.sin(this.t * 9 + k * 2) * 0.05, (k - 1) * 0.5);
        mesh.scale.set(r * g, r * g, r * g);
      });
      mesh.rotation.order = "YXZ";
    }
  }

  /** `n` peças girando em volta de quem conjurou. */
  halo(shape: Shape, n: number, r: number, hue: number, dur: number, spin: number, follow: () => { x: number; y: number; z: number }, size = 1): Live[] {
    return Array.from({ length: n }, (_, i) => {
      const s = this.shot(shape, hue, size);
      const live: Live = {
        mesh: s.mesh, t: 0, dur,
        tick: (u, dt) => {
          const p = follow();
          const a = haloAt(live.t, i, n, spin);
          const k = r * Math.min(1, u * 8 + 0.2);
          this.moveShot(s, p.x + Math.sin(a) * k, p.y + 1 + Math.sin(live.t * 3 + i) * 0.12, p.z + Math.cos(a) * k, Math.cos(a) * spin, 0, -Math.sin(a) * spin, dt);
        },
      };
      this.live.push(live);
      return live;
    });
  }

  /** Peça parada ou guiada por `follow`: mina, lança fincada, falcão. */
  prop(shape: Shape, hue: number, dur: number, size: number, follow: (t: number) => { x: number; y: number; z: number; vx: number; vy: number; vz: number }) {
    const s = this.shot(shape, hue, size);
    const live: Live = {
      mesh: s.mesh, t: 0, dur,
      tick: (_u, dt) => {
        const p = follow(live.t);
        this.moveShot(s, p.x, p.y, p.z, p.vx, p.vy, p.vz, dt);
      },
    };
    this.live.push(live);
    return live;
  }

  /** Apaga já uma peça guiada. */
  drop(live: Live) {
    live.t = Math.max(live.t, live.dur - 0.001);
  }

  /** Muro de cristais ou espinhos atravessado na frente. */
  rampart(x: number, y: number, z: number, rx: number, rz: number, half: number, hue: number, dur: number, floor: (x: number, z: number) => number) {
    const n = Math.max(3, Math.round(half * 1.5));
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1) - 0.5) * 2 * half;
      const px = x + rx * k;
      const pz = z + rz * k;
      this.spikes(px, floor(px, pz), pz, 0.78, hue, dur, 2.3);
    }
    void y;
  }

  spikes(x: number, y: number, z: number, r: number, hue: number, dur = 1.1, tall = 0) {
    const pal = palette(hue);
    const h = tall || Math.min(2, 0.75 + r * 0.3);
    // Os que ficam muito tempo no chão são obstáculo: sempre inteiros, em qualquer aparelho.
    this.show.cluster(x, y, z, r, pal, { h: h * 1.05, n: Math.min(13, (4 + r * 3) / (dur > 2 ? this.show.density : 1)), dur });
    this.show.spikes(x, y, z, pal, { n: 6 + r * 4, r: 0.8 + r * 0.9, w: 0.06, dur: 0.35, up: 0.3, area: r * 0.4 });
    this.crack(x, y, z, r, hue);
  }

  // ---- projéteis: o combate move, o vfx veste

  shot(shape: Shape, hue: number, size = 1): Shot {
    let s = this.shots.find((o) => !o.mesh.parent && o.shape === shape);
    if (!s) {
      let geo = this.shapes.get(shape);
      if (!geo) this.shapes.set(shape, (geo = shapeGeo(shape)));
      const mesh = new THREE.Group();
      const body = new THREE.Mesh(geo, makeHeroMaterial());
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 }));
      mesh.add(body, glow);
      s = { mesh, body, glow, spin: SPINNING.has(shape), hue, next: 0, shape };
      this.shots.push(s);
    }
    s.hue = hue;
    (s.body.material as THREE.MeshStandardMaterial).color.set(hue).lerp(WHITE, 0.25);
    s.glow.material.color.set(hue);
    s.glow.scale.setScalar(shape === "bullet" ? 0.5 : 0.95);
    s.mesh.scale.setScalar(size);
    this.scene.add(s.mesh);
    return s;
  }
  moveShot(s: Shot, x: number, y: number, z: number, vx: number, vy: number, vz: number, dt: number) {
    s.mesh.position.set(x, y, z);
    if (s.spin) {
      s.body.rotation.x += dt * (s.shape === "star" ? 0 : 15);
      if (s.shape === "star") s.body.rotation.y += dt * 22;
      s.mesh.rotation.y = Math.atan2(vx, vz);
    } else s.mesh.lookAt(x + vx, y + vy, z + vz);
    s.next -= dt;
    if (s.next <= 0) {
      s.next = 0.035;
      const v = Math.hypot(vx, vy, vz);
      if (v > 5) this.show.spikes(x, y, z, palette(s.hue), { n: 2, r: Math.min(2.4, 0.4 + v * 0.06) * s.mesh.scale.x, w: 0.08 * s.mesh.scale.x, dur: 0.3, dir: { x: -vx, y: -vy, z: -vz }, spread: 0.12, gap: 0 });
      this.bursts.emit(x, y, z, { n: 1, color: s.hue, size: 0.16, speed: 0.4, up: 0.2, life: 0.32, spread: 0.08 });
    }
  }
  endShot(s: Shot, burst = true) {
    const p = s.mesh.position;
    if (burst) {
      this.bursts.emit(p.x, p.y, p.z, { n: 9, color: s.hue, size: 0.15, speed: 3, up: 1.6, life: 0.35, spread: 0.1 });
      this.show.hit(p.x, p.y, p.z, palette(s.hue), 1);
    }
    s.mesh.removeFromParent();
  }
  /** Projétil que despenca do céu e chega ao chão em `dur`. */
  fall(shape: Shape, x: number, y: number, z: number, hue: number, dur: number, size = 1) {
    const s = this.shot(shape, hue, size);
    s.mesh.position.set(x - 2.4, y + 9, z);
    this.live.push({
      mesh: s.mesh, t: 0, dur,
      tick: (u, dt) => this.moveShot(s, x - 2.4 * (1 - u), y + 9 * (1 - u), z, 2.4, -9, 0, dt),
    });
  }

  /** Vulto parado na pose em que o herói estava. */
  after(hero: Hero, hue: number, dur = 0.34) {
    const src = hero.mesh;
    let g = this.ghosts.find((o) => !o.mesh.parent && o.mesh.geometry === src.geometry);
    if (!g) {
      const old = this.ghosts.find((o) => !o.mesh.parent);
      if (old && this.ghosts.length >= 5) {
        old.mesh.geometry = src.geometry;
        g = old;
      } else {
        const mat = new THREE.MeshBasicMaterial({ transparent: true });
        const mesh = new THREE.SkinnedMesh(src.geometry, mat);
        const sk = new THREE.Skeleton(src.skeleton.bones);
        // Osso congelado: a pose é copiada uma vez e não acompanha mais o herói.
        sk.update = () => undefined;
        mesh.bind(sk, new THREE.Matrix4());
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        g = { mesh, mat };
        this.ghosts.push(g);
      }
    }
    const sk = g.mesh.skeleton;
    src.skeleton.update();
    sk.boneInverses = src.skeleton.boneInverses;
    if (!sk.boneTexture) sk.computeBoneTexture();
    sk.boneMatrices!.set(src.skeleton.boneMatrices!.subarray(0, src.skeleton.bones.length * 16));
    sk.boneTexture!.needsUpdate = true;
    g.mesh.bindMatrix.copy(src.bindMatrix);
    g.mesh.matrix.copy(src.matrixWorld);
    this.scene.add(g.mesh);
    const mat = g.mat;
    vivid(mat.color, hue);
    this.live.push({ mesh: g.mesh, t: 0, dur, tick: (u) => (mat.opacity = 0.4 * (1 - u)) });
    mat.opacity = 0.42;
  }

  /** Asas de luz nas costas enquanto durar. */
  wings(hue: number, dur: number, follow: () => { x: number; y: number; z: number; yaw: number; size: number }) {
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      const { mesh } = this.take(narrow, Mode.Dome, hue, dur, 1.5, (u) => {
        const f = follow();
        const beat = Math.sin(this.t * 4.5) * 0.18;
        mesh.position.set(f.x + Math.sin(f.yaw) * 0.16, f.y + (1.15 + i * -0.12) * f.size, f.z + Math.cos(f.yaw) * 0.16);
        mesh.rotation.set(-0.5 - i * 0.25 + beat, f.yaw + s * (1.25 + beat), s * 1.2);
        mesh.scale.setScalar((1.9 - i * 0.5) * f.size * Math.min(1, u * 12));
      });
      mesh.rotation.order = "YXZ";
    }
  }

  /** Projétil de vitrine: voa reto e some. */
  private toss(shape: Shape, x: number, y: number, z: number, dx: number, dz: number, v: number, hue: number, dur: number) {
    const s = this.shot(shape, hue);
    let d = 0.4;
    this.live.push({
      mesh: s.mesh, t: 0, dur,
      tick: (_u, dt) => {
        d += v * dt;
        this.moveShot(s, x + dx * d, y, z + dz * d, dx * v, 0, dz * v, dt);
      },
    });
  }

  /**
   * Desenho de um `Act` com a origem nos pés e `yaw` do motor (0 olha para -z).
   * `solo` é a vitrine: ali os projéteis também são desenhados aqui.
   */
  act(a: Act, o: { x: number; y: number; z: number; yaw: number; pitch?: number; getPitch?: () => number; hue: number; hero: Hero; ax?: number; az?: number; floor?: (x: number, z: number) => number; flip?: boolean; solo?: boolean }) {
    const hue = a.hue ?? o.hue;
    const fx = -Math.sin(o.yaw);
    const fz = -Math.cos(o.yaw);
    const { x, y, z, hero } = o;
    const d = a.d ?? 0;
    // Centro das áreas: à frente do herói ou no ponto mirado.
    const cx = o.ax ?? x + fx * d;
    const cz = o.az ?? z + fz * d;
    const cy = o.floor ? o.floor(cx, cz) : y;
    const r = a.r ?? 3;
    const size = hero.group.scale.y;
    perform(this.show, a.of ?? a, { x, y, z, cx, cy, cz, r, yaw: o.yaw, hue: o.hue, hero, solo: o.solo, t: a.t });
    switch (a.k) {
      case "cut":
        this.slash(x, y + (size - 1) * 0.8, z, o.yaw, r, hue, a.look ?? ((a.s ?? 0) <= -0.8 ? "spin" : "arc"), o.flip, .26, o.pitch);
        break;
      case "nova":
        if (a.art) this.glyph(a.art, cx, cy, cz, r * 1.05, hue, a.art === "echo" ? 0.7 : 0.9);
        else this.ring(cx, cy, cz, r, hue);
        if (a.look === "slam" || (a.st === "stun" && !a.art)) this.crack(cx, cy, cz, r * 0.8, hue);
        this.bursts.emit(cx, cy + 0.3, cz, { n: 22, color: hue, size: 0.26, speed: r * 2, up: 1.8, life: 0.6, spread: 0.6 });
        this.flash(cx, cy, cz, hue);
        break;
      case "bolt":
        hero.muzzle(v1);
        this.spark(v1.x, v1.y, v1.z, hue, 0.8, 0.18);
        if (o.solo) for (let i = 0; i < (a.n ?? 1); i++) {
          const w = o.yaw + (i - ((a.n ?? 1) - 1) / 2) * (a.s ?? 0.16);
          this.toss(a.shape ?? "orb", x, y + 1.1, z, -Math.sin(w), -Math.cos(w), a.v ?? 16, hue, 0.6);
        }
        break;
      case "beam":
        hero.muzzle(v1);
        v1.y = Math.max(v1.y, y + 0.6);
        this.beam(v1.clone(), v2.set(fx, 0, fz).clone(), r, 0.26, hue);
        break;
      case "dash":
      case "blink":
        this.after(hero, hue, 0.45);
        this.bursts.emit(x, y + 0.7, z, { n: 14, color: hue, size: 0.2, speed: 2.4, up: 1, life: 0.45, spread: 0.4 });
        break;
      case "leap":
        this.ring(x, y, z, 1.4, hue, 0.35);
        break;
      case "rain":
        this.sigil(cx, cy, cz, r, hue, (a.t ?? 2) + 0.5);
        if (o.solo) for (let i = 0; i < Math.min(12, a.n ?? 8); i++) {
          const w = i * 2.4;
          const k = Math.sqrt((i + 0.5) / 12) * r;
          this.fall(a.shape ?? "orb", cx + Math.sin(w) * k, cy, cz + Math.cos(w) * k, hue, 0.45 + i * 0.09);
        }
        break;
      case "buff":
        this.ring(x, y, z, 1.7, hue, 0.45);
        this.pillar(x, y, z, 0.75, hue, 3.4, 0.6, 0.6);
        if (a.wings) this.wings(hue, a.t ?? 6, () => this.back(hero));
        break;
      case "heal":
        this.pillar(x, y, z, 0.85, 0xb8f0a0, 3.2, 0.7, 0.6);
        this.sigil(x, y, z, 1.4, 0xb8f0a0, 0.8);
        break;
      case "shield":
        this.ring(x, y, z, 1.5, hue, 0.4);
        break;
      case "pull":
        for (let i = 0; i < 3; i++) this.ring(cx, cy + i * 0.5, cz, r * (1 - i * 0.25), hue, 0.4);
        if ((a.s ?? 0) > 0) this.beam(v1.set(x, y + 1, z).clone(), v2.set(fx, 0, fz).clone(), r, 0.1, hue, 0.4);
        break;
      case "summon":
        this.sigil(x + fx * 1.6, y, z + fz * 1.6, 1.7, hue, 1);
        this.pillar(x + fx * 1.6, y, z + fz * 1.6, 0.7, hue, 3.5, 0.6);
        break;
      case "execute":
        this.slash(x, y, z, o.yaw, Math.min(r, 5), hue, a.look ?? "cross", false, .26, o.pitch);
        this.flash(x, y, z, hue, 1.4);
        break;
      case "rewind":
        this.after(hero, hue, 0.8);
        this.sigil(x, y, z, 1.8, hue, 0.9);
        break;
      case "freeze":
        this.dome(hue, r, 0.7, () => v2.set(x, y, z));
        this.ring(x, y, z, r, hue, 0.8);
        this.sigil(x, y, z, r * 0.8, hue, a.t ?? 3);
        break;
      case "vanish":
        this.after(hero, hue, 0.6);
        this.bursts.emit(x, y + 0.6, z, { n: 24, color: 0x6a6470, size: 0.5, speed: 1.6, up: 0.9, life: 0.8, spread: 0.6 });
        if (a.wings) this.wings(hue, a.t ?? 2, () => this.back(hero));
        break;
      case "pillar":
        this.pillar(cx, cy, cz, r * 0.62, hue, 10, 0.8);
        this.ring(cx, cy, cz, r, hue, 0.45);
        this.crack(cx, cy, cz, r * 0.8, hue);
        break;
      case "spikes":
        this.spikes(cx, cy, cz, r, hue);
        break;
      case "chain":
        if (o.solo) {
          hero.muzzle(v1);
          const p = v1.clone();
          for (let i = 0; i < 3; i++) {
            const q = new THREE.Vector3(x + fx * (i + 1) * 1.6 + (i % 2 ? 0.8 : -0.6), y + 0.9, z + fz * (i + 1) * 1.6);
            this.bolt(p, q, hue);
            p.copy(q);
          }
        }
        break;
      case "zone":
        if (a.art && !o.solo) this.glyph(a.art, cx, cy, cz, r, hue, a.t ?? 3, a.follow ? () => hero.group.position : undefined);
        if (o.solo) this.field(cx, cy, cz, r, hue, Math.min(2, a.t ?? 3));
        break;
      default:
        this.art(a, { ...o, cx, cy, cz, hue, r, fx, fz });
    }
  }

  /** Energia que se junta quando o dom começa. */
  windup(cls: ClassId, ult: boolean, dur: number, x: number, y: number, z: number) {
    windup(this.show, cls, ult, dur, x, y, z);
  }
  /** Só a cena do golpe, para a área e o feixe, que o combate desenha por conta própria. */
  cue(a: Act, o: { x: number; y: number; z: number; cx: number; cy: number; cz: number; yaw: number; hue: number; hero: Hero }) {
    perform(this.show, a, { ...o, r: a.r ?? 3, t: a.t });
  }
  /** O que caiu do céu chegou. */
  land(a: Act, cx: number, cy: number, cz: number, r: number, yaw: number, hue: number, hero: Hero) {
    landed(this.show, a, { cx, cy, cz, r, yaw, hue, hero });
  }
  /** Estrela de acerto no corpo do alvo. */
  hit(x: number, y: number, z: number, hue: number, k: number, dx: number, dz: number) {
    this.show.hit(x, y, z, palette(hue), k, dx || dz ? { x: dx, y: 0.25 * Math.hypot(dx, dz), z: dz } : undefined);
  }

  /** Os golpes com desenho próprio. Em `solo` a vitrine mostra também o que o combate moveria. */
  private art(a: Act, o: { x: number; y: number; z: number; yaw: number; pitch?: number; getPitch?: () => number; hue: number; hero: Hero; cx: number; cy: number; cz: number; r: number; fx: number; fz: number; solo?: boolean; floor?: (x: number, z: number) => number }) {
    const { x, y, z, hue, hero, r, fx, fz, cx, cy, cz, solo } = o;
    const at = () => hero.group.position;
    const t = solo ? Math.min(1.6, a.t ?? 1) : (a.t ?? 1);
    const floor = o.floor ?? (() => y);
    switch (a.k) {
      case "guard":
        this.dome(hue, 1.15, t, () => v2.set(at().x + fx * 0.3, at().y + 0.95, at().z + fz * 0.3), 1);
        this.glyph("mark", x, y, z, 1.3, hue, t, at);
        break;
      case "wave":
        if (solo) for (let i = 0; i < 4; i++) this.spikes(x + fx * (0.8 + i * 0.6), y, z + fz * (0.8 + i * 0.6), 0.5, hue, 0.5 + i * 0.15);
        this.crack(x + fx, y, z + fz, 1.3, hue);
        break;
      case "orbit":
        if (solo) this.halo(a.shape ?? "orb", a.n ?? 3, Math.min(1.5, r), hue, t, 4, at);
        this.ring(x, y, z, 1.2, hue, 0.4);
        break;
      case "trap":
      case "mark":
        if (solo) this.glyph(a.k === "trap" ? "eye" : "mark", cx, cy, cz, a.k === "trap" ? 0.8 : 1.1, hue, t);
        break;
      case "tether":
      case "leech":
        if (solo) this.link(() => v1.set(at().x, at().y + 1.1, at().z), () => v2.set(x + fx * 2.4, y + 0.9 + Math.sin(this.t * 5) * 0.2, z + fz * 2.4), hue, t, 0.09, a.k === "tether");
        break;
      case "wall":
        this.rampart(cx, cy, cz, fz, -fx, solo ? 1.2 : r, hue, t, floor);
        this.flash(cx, cy, cz, hue);
        break;
      case "vortex":
        if (solo) this.twister(cx, cy, cz, Math.min(1.2, r * 0.5), hue, t);
        break;
      case "breath":
        this.flame(hue, solo ? 2.4 : r, t, () => ({ x: at().x, y: at().y, z: at().z, yaw: solo ? o.yaw : hero.group.rotation.y + Math.PI, pitch: o.getPitch?.() ?? o.pitch }));
        break;
      case "ray":
        if (solo) this.beam(v1.set(x, y + 1.1, z).clone(), v2.set(fx, 0, fz).clone(), 3, 0.22, hue, t);
        break;
      case "flurry":
        for (let i = 0; i < (solo ? 4 : 1); i++) this.slash(x + (solo ? Math.sin(i * 2.1) * 0.6 : 0), y, z + (solo ? Math.cos(i * 2.1) * 0.6 : 0), o.yaw + i * 1.9, 1.7, hue, "cross", i % 2 === 1, 0.3 + i * 0.12);
        break;
      case "lure":
        this.after(hero, hue, t);
        this.bursts.emit(x, y + 0.6, z, { n: 18, color: hue, size: 0.35, speed: 1.2, up: 1, life: 0.7, spread: 0.5 });
        break;
      case "charm":
        this.glyph("petal", x, y, z, 1.4, hue, 0.8, at);
        hero.muzzle(v1);
        this.spark(v1.x, v1.y, v1.z, hue, 2, 0.5);
        break;
      case "form":
        this.pillar(x, y, z, 0.9, hue, 4.5, 0.7);
        this.glyph("eye", x, y, z, 1.9, hue, 1.1, at);
        break;
      case "meteor":
        this.glyph(a.art ?? "mark", cx, cy, cz, solo ? 1.4 : r, hue, t + 0.1);
        // A ult traz a própria figura gigante no lugar da peça que cai.
        if (solo || !originOf(a.of ?? a)?.ult) this.fall(a.shape ?? "rock", cx, cy, cz, hue, t, solo ? 1.6 : a.v ?? 4);
        break;
      case "familiar":
        if (solo) this.halo(a.shape ?? "bird", 1, 1.3, hue, t, 3.4, () => ({ x: at().x, y: at().y + 0.6, z: at().z }), 1.3);
        break;
      case "whirl":
        this.slash(x, y, z, o.yaw, solo ? 1.9 : r, hue, "spin", false, 0.4);
        break;
      case "spiral":
        if (solo) for (let i = 0; i < 8; i++) this.toss(a.shape ?? "bullet", x, y + 1.1, z, Math.sin(i * 0.785), Math.cos(i * 0.785), 9, hue, 0.35);
        break;
      case "shove":
        for (let i = 0; i < 3; i++) this.slash(x + fx * i * 0.7, y, z + fz * i * 0.7, o.yaw, Math.min(2.4, r * 0.5) + i * 0.25, hue, "arc", i % 2 === 1, 0.28 + i * 0.06);
        break;
      case "clash":
        this.glyph("eye", cx, cy, cz, Math.min(r, 3), hue, 0.8);
        this.ring(cx, cy, cz, r, hue, 0.35);
        break;
      case "bubble":
        this.dome(hue, solo ? 1.5 : r, t, () => v2.set(cx, cy + 0.2, cz), 1.1);
        this.glyph("clock", cx, cy, cz, solo ? 1.4 : r, hue, t);
        break;
      case "cage":
        for (let i = 0; i < (solo ? 8 : 16); i++) {
          const w = (i / (solo ? 8 : 16)) * Math.PI * 2;
          const k = solo ? 1.7 : r;
          this.spikes(x + Math.sin(w) * k, floor(x + Math.sin(w) * k, z + Math.cos(w) * k), z + Math.cos(w) * k, 0.5, hue, t, 1.5);
        }
        break;
      case "corpse":
        this.glyph("eye", x, y, z, 1.6, hue, 0.8);
        break;
      case "haste":
        this.glyph("clock", x, y, z, 1.5, hue, 0.8, at);
        break;
      case "toss":
        this.prop("coin", 0xffd060, 0.5, 1.2, (k) => ({ x: x + fx * (0.4 + k * 1.6), y: y + 1.3 + k * 7 - k * k * 12, z: z + fz * (0.4 + k * 1.6), vx: fx, vy: 0, vz: fz }));
        break;
      case "bloom":
        for (let i = 0; i < 5; i++) this.glyph("petal", x + Math.sin(i * 1.257) * (solo ? 1.2 : r), y, z + Math.cos(i * 1.257) * (solo ? 1.2 : r), 0.7, 0xff9ac0, 0.9);
        break;
      case "grab":
        this.ring(x + fx, y, z + fz, 1.3, hue, 0.35);
        break;
      default:
        if (a.k !== "dice" && a.k !== "zip") this.ring(x, y, z, 1.1, hue, 0.35);
    }
  }

  private back(hero: Hero) {
    const p = hero.group.position;
    return { x: p.x, y: p.y, z: p.z, yaw: hero.group.rotation.y + Math.PI, size: hero.group.scale.y };
  }
}

const GLYPHS: Record<Art, Mode> = { clock: Mode.Clock, echo: Mode.Echo, petal: Mode.Petal, mark: Mode.Mark, eye: Mode.Eye, crack: Mode.Crack, sigil: Mode.Sigil };

/** Ângulo da peça `i` do halo no instante `t`; o combate usa a mesma conta para acertar. */
export const haloAt = (t: number, i: number, n: number, spin: number) => t * spin + (i / n) * Math.PI * 2;

const WHITE = new THREE.Color(1, 1, 1);
