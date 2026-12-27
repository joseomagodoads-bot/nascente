import * as THREE from "three";
import type { Pal } from "@/game/spectacle";
import { Sculpt, type Surf, type Vec3 } from "@/game/sculpt";

/**
 * Os colossos das ults: corpos de dez a quinze metros, articulados, que se
 * erguem do chão, golpeiam com o próprio peso e se desfazem em brasa. Cada um
 * tem corpo, rosto e arma próprios; o que muda de dono é só a cor da energia.
 */
export type TitanKind =
  | "guerreiro" | "paladino" | "samurai" | "buda" | "gladiador" | "mecha" | "raijin" | "esqueleto" | "demonio" | "guardiao" | "totem" | "serafim" | "ceifador" | "homunculo"
  | "lobo" | "mamute" | "farao" | "jarl";
/** `esmaga` com os dois braços, `varre` com a arma de lado, `soco` alternado, `pisa`, `invoca` de braços abertos. */
export type Blow = "esmaga" | "varre" | "soco" | "pisa" | "invoca";

export const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;

/** Luz em três degraus, veios de energia e borda acesa, sobre a cor de cada peça. */
export const BODY = `
vec3 body(vec3 skin, float glow, vec3 n, vec3 view, vec3 at, float t, vec3 uMain, vec3 uDeep, vec3 uHot) {
  float rim = pow(1.0 - abs(dot(n, view)), 2.2);
  float l = n.y * 0.6 + n.x * 0.42 + n.z * 0.18; float band = smoothstep(-0.12, -0.04, l) * 0.5 + smoothstep(0.34, 0.42, l) * 0.5;
  float grit = n2(at.xy * 7.0 + at.z * 3.0); float flow = n2(vec2(at.x * 1.6 + at.z, at.y * 1.9 - t * 0.55)); float vein = smoothstep(0.045, 0.0, abs(flow - 0.5));
  vec3 c = skin * (0.16 + 0.95 * band) * (0.82 + 0.3 * grit); c = mix(c, uDeep * (0.25 + 0.5 * band), 0.12);
  c += uMain * (rim * 0.85 + vein * 0.55);
  return mix(c, mix(uMain, uHot, 0.45 + 0.35 * sin(t * 5.0 + at.y * 4.0)) * 1.25, glow);
}`;

const VERT = `
attribute vec3 color; attribute vec4 surf;
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; varying float vG; varying float vH;
uniform float uBase; uniform float uTall;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * w;
  vH = (w.y - uBase) / uTall; vL = position; vN = normalize(normalMatrix * normal); vV = -mv.xyz; vC = color; vG = step(0.5, surf.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; varying float vG; varying float vH;
uniform vec3 uMain; uniform vec3 uDeep; uniform vec3 uHot; uniform float uT; uniform float uShow; uniform float uGone; uniform float uWarm;
${NOISE}${BODY}
void main() {
  float g = n2(vL.xy * 5.0 + 3.0) * 0.6 + n2(vL.zy * 9.0) * 0.4;
  // Nasce de baixo para cima e some em pedaços.
  float up = uShow * 1.3 - vH - g * 0.2; float eat = uGone * 1.05; if (up < 0.0 || g < eat) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 c = body(vC, vG, n, normalize(vV), vL * 1.4, uT, uMain, uDeep, uHot);
  float edge = max(smoothstep(0.12, 0.0, up) * step(uShow, 0.999), smoothstep(eat + 0.13, eat, g) * step(0.001, eat));
  c = mix(c, uHot * 1.3, edge); c += uMain * uWarm * 0.35;
  float a = smoothstep(1.8, 6.5, length(vV)); if (a < 0.01) discard;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

const S: Surf = [0.5, 0, 0, 0];
const L: Surf = [0.5, 0, 1, 0];
const HI = 0xffffff;

type Bone = "quadril" | "tronco" | "cabeca" | "bracoD" | "maoD" | "bracoE" | "maoE" | "pernaD" | "pernaE" | "asaD" | "asaE" | "pataD" | "pataE" | "cauda";
type Rig = Partial<Record<Bone, { s: Sculpt; at: Vec3; on: Bone | null }>>;

/** Tamanho natural dos corpos: 4 unidades da sola à testa. */
const TALL = 4;

type Shape = { skin: number; armor: number; trim: number; bulk?: number; bone?: boolean; legs?: "pernas" | "manto" | "chao"; plates?: boolean };

/** O corpo de gente que serve de base; rosto, ombros e arma entram depois. */
function human(o: Shape) {
  const { skin, armor, trim, bulk = 1, bone = false, legs = "pernas", plates = true } = o;
  const make = (at: Vec3, on: Bone | null) => ({ s: new Sculpt(), at, on });
  const rig = {
    quadril: make([0, 1.95, 0], null), tronco: make([0, 0.05, 0], "quadril"), cabeca: make([0, 1.32, 0.06], "tronco"),
    bracoD: make([-0.74 * bulk, 1.02, 0], "tronco"), maoD: make([0, -0.78, 0], "bracoD"), bracoE: make([0.74 * bulk, 1.02, 0], "tronco"), maoE: make([0, -0.78, 0], "bracoE"),
    pernaD: make([-0.3, 0, 0], "quadril"), pernaE: make([0.3, 0, 0], "quadril"),
  };
  const t = rig.tronco.s;
  if (bone) {
    for (let i = 0; i < 7; i++) t.ball([0, -0.05 + i * 0.19, -0.1], [0.12, 0.09, 0.12], skin, S, 0, [0, 0, 0], true);
    for (let i = 0; i < 5; i++) {
      const y = 1.02 - i * 0.17, w = (0.62 - i * 0.045) * bulk;
      for (const x of [-1, 1]) t.tube([[0, y, -0.12], [x * w * 0.85, y - 0.04, -0.02], [x * w * 0.75, y - 0.12, 0.3], [x * 0.09, y - 0.16, 0.38]], [0.075, 0.07, 0.06, 0.04], skin, S, 0, { segs: 6 });
    }
    t.box([0, 0.72, 0.36], [0.13, 0.62, 0.07], skin, S);
    t.ball([0, 0.66, 0.08], [0.2, 0.24, 0.17], HI, L);
    for (const x of [-1, 1]) t.tube([[0, 1.1, 0.28], [x * 0.4 * bulk, 1.16, 0.12], [x * 0.72 * bulk, 1.1, 0]], [0.06, 0.07, 0.08], skin, S);
  } else {
    t.ball([0, 0.78, 0], [0.68 * bulk, 0.55, 0.44 * bulk], skin, S);
    t.ball([0, 0.24, 0], [0.46 * bulk, 0.42, 0.34 * bulk], skin, S);
    if (plates) {
      for (const x of [-1, 1]) t.ball([x * 0.3 * bulk, 0.88, 0.24 * bulk], [0.36 * bulk, 0.3, 0.24], armor, S, 0, [0, x * 0.25, 0]);
      for (let i = 0; i < 3; i++) t.box([0, 0.5 - i * 0.19, 0.27 * bulk - i * 0.02], [(0.66 - i * 0.07) * bulk, 0.16, 0.18], i % 2 ? trim : armor, S, 0, [0.08, 0, 0]);
      t.ball([0, 0.88, 0.45 * bulk], [0.1, 0.13, 0.07], HI, L);
    }
    t.cyl([0, 1.22, 0], 0.2, 0.3, skin, S);
  }
  for (const [k, x] of [["D", -1], ["E", 1]] as const) {
    const up = rig[`braco${k}`].s, low = rig[`mao${k}`].s, w = bone ? 0.1 : 0.21 * bulk;
    up.tube([[0, 0.02, 0], [x * 0.04, -0.36, 0], [0, -0.76, 0]], [w * 1.2, w * 1.05, w * 0.85], skin, S, 0, { segs: 9 });
    up.ball([0, -0.78, 0], w * 1.05, bone ? skin : armor, S, 0, [0, 0, 0], true);
    if (bone) for (const s of [-1, 1]) low.tube([[s * 0.07, 0, 0], [s * 0.1, -0.35, 0.03], [s * 0.05, -0.7, 0]], [0.055, 0.05, 0.055], skin, S);
    else low.tube([[0, 0, 0], [0, -0.3, 0.02], [0, -0.68, 0]], [w * 0.9, w * 1.15, w * 0.8], plates ? armor : skin, S, 0, { segs: 9 });
    if (plates && !bone) low.ring([0, -0.6, 0], [w, w, 0.12], trim, S, 0, [Math.PI / 2, 0, 0]);
    low.box([0, -0.82, 0.02], [0.26 * (bone ? 0.9 : bulk), 0.24, 0.26], bone ? skin : trim, S);
    for (let i = 0; i < 4; i++) low.box([-0.1 + i * 0.066, -0.94, 0.12], [0.055, 0.12, 0.2], skin, S, 0, [0.5, 0, 0]);
  }
  const q = rig.quadril.s;
  if (legs === "pernas") {
    q.ball([0, 0, 0], [0.46 * bulk, 0.28, 0.34 * bulk], bone ? skin : armor, S);
    for (const [k, x] of [["D", -1], ["E", 1]] as const) {
      const g = rig[`perna${k}`].s, w = bone ? 0.11 : 0.26 * bulk;
      g.tube([[0, 0, 0], [x * 0.05, -0.5, 0.05], [x * 0.03, -0.95, 0.04]], [w * 1.15, w, w * 0.75], skin, S, 0, { segs: 9 });
      g.tube([[x * 0.03, -0.95, 0.04], [x * 0.04, -1.3, -0.03], [x * 0.02, -1.78, 0]], [w * 0.8, w * 0.95, w * 0.6], plates && !bone ? armor : skin, S, 0, { segs: 9 });
      g.ball([x * 0.03, -0.95, 0.12], w * 0.8, bone ? skin : trim, S, 0, [0, 0, 0], true);
      g.box([x * 0.04, -1.86, 0.14], [0.34 * bulk, 0.18, 0.66], bone ? skin : armor, S);
    }
  } else if (legs === "manto") {
    // Barra larga e rasgada, que termina em pontas.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      q.cone([Math.sin(a) * 0.42 * bulk, 0.18, Math.cos(a) * 0.34 * bulk], 0.3, 2 + (i % 3) * 0.16, i % 4 === 0 ? trim : i % 2 ? armor : skin, S, 0, [Math.PI - Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], 0.4);
    }
  } else {
    // Sai do chão pela cintura.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      q.crystal([Math.sin(a) * 1.05, -2.1, Math.cos(a) * 1], 0.42, 0.75 + ((i * 5) % 7) * 0.13, i % 2 ? 0x2a2428 : 0x3c343a, S, 0, [Math.cos(a) * (i % 2 ? 0.25 : -0.3), 0, Math.sin(a) * (i % 2 ? -0.25 : 0.3)]);
      if (!bone) q.cone([Math.sin(a) * 0.36 * bulk, 0.12, Math.cos(a) * 0.3 * bulk], 0.22, 0.9 + (i % 3) * 0.2, i % 2 ? armor : trim, S, 0, [Math.PI - Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], 0.35);
    }
    q.tube([[0, 0.1, 0], [0, -0.8, -0.05], [0, -2, 0]], bone ? [0.13, 0.12, 0.14] : [0.42 * bulk, 0.5 * bulk, 0.85 * bulk], skin, S, 0, { segs: 12 });
  }
  return rig as typeof rig & Rig;
}

/** Placas de ombro. */
function pads(r: ReturnType<typeof human>, color: number, trim: number, n = 3, size = 1) {
  for (const [k, x] of [["D", -1], ["E", 1]] as const) for (let i = 0; i < n; i++)
    r[`braco${k}`].s.ball([x * (0.05 + i * 0.05), 0.12 - i * 0.2, 0], [0.4 * size, 0.16, 0.38 * size], i % 2 ? trim : color, S, 0, [0, 0, x * (-0.35 - i * 0.22)]);
}
/** Rosto fechado de armadura com a fenda acesa. */
function helm(s: Sculpt, color: number, trim: number) {
  s.ball([0, 0.26, 0], [0.31, 0.37, 0.34], color, S);
  s.box([0, 0.13, 0.24], [0.42, 0.34, 0.2], color, S, 0, [-0.15, 0, 0]);
  s.box([0, 0.27, 0.33], [0.4, 0.055, 0.07], HI, L);
  s.box([0, 0.12, 0.35], [0.05, 0.3, 0.05], trim, S);
}
function skull(s: Sculpt, c: number, k = 1) {
  s.ball([0, 0.3, -0.03], [0.33 * k, 0.34 * k, 0.38 * k], c, S);
  s.box([0, 0.06, 0.2], [0.34 * k, 0.2, 0.26], c, S);
  s.box([0, -0.14, 0.17], [0.3 * k, 0.1, 0.28], c, S, 0, [0.28, 0, 0]);
  for (const x of [-1, 1]) {
    s.ball([x * 0.14 * k, 0.25, 0.29 * k], [0.105, 0.095, 0.08], 0x070508, S, 0, [0, 0, 0], true);
    s.ball([x * 0.14 * k, 0.24, 0.35 * k], 0.045, HI, L, 0, [0, 0, 0], true);
    s.box([x * 0.2 * k, 0.12, 0.24], [0.13, 0.1, 0.2], c, S, 0, [0, x * 0.4, x * -0.3]);
  }
  for (let i = -3; i <= 3; i++) {
    s.box([i * 0.045, -0.05, 0.33], [0.034, 0.08, 0.04], 0xf4ead2, S);
    s.box([i * 0.04, -0.12, 0.3], [0.03, 0.07, 0.04], 0xf4ead2, S);
  }
}
const horn = (s: Sculpt, x: number, path: Vec3[], r: number, c: number) => s.tube(path.map(([a, b, d]): Vec3 => [a * x, b, d]), [r, r * 0.75, r * 0.4, 0.01], c, S, 0, { segs: 8 });
/** Lâmina reta que sai da mão para baixo do braço: no golpe, fica à frente. */
function sword(s: Sculpt, len: number, w: number, c: number, trim: number, curve = 0) {
  s.cyl([0, -0.86, 0.24], 0.05, 0.62, 0x2a1c18, S, 0, [Math.PI / 2, 0, 0]);
  s.box([0, -0.86, 0.58], [w * 2.6, 0.12, 0.09], trim, S);
  s.grid(14, 4, (r, k) => {
    const u = r / 13, half = w * (1 - u ** 5) * [0, 1, 0, -1][k], fat = 0.045 * (1 - u) * [1, 0, -1, 0][k];
    return [fat, -0.86 + half + Math.sin(u * 1.5) * curve, 0.62 + u * len];
  }, true, c, S, 0);
  s.box([0, -0.86 + curve * 0.45, 0.62 + len * 0.44], [0.1, w * 0.4, len * 0.78], HI, L);
}
function haft(s: Sculpt, len: number, back = 0.7) {
  s.cyl([0, -0.86, len / 2 - back], 0.055, len, 0x33241e, S, 0, [Math.PI / 2, 0, 0]);
}
function wings(r: Rig, rows: number, c: number, tip: number, bat = false) {
  for (const [k, x] of [["asaD", -1], ["asaE", 1]] as const) {
    const s = new Sculpt();
    r[k] = { s, at: [x * 0.22, 0.95, -0.34], on: "tronco" };
    if (bat) {
      s.tube([[0, 0, 0], [x * 0.9, 0.95, -0.1], [x * 1.7, 0.9, -0.2]], [0.1, 0.08, 0.05], c, S);
      for (let i = 0; i < 4; i++) {
        const a = 0.25 + i * 0.42;
        s.tube([[x * 0.9, 0.95, -0.1], [x * (1 + Math.cos(a) * 0.9), 0.95 - Math.sin(a) * 0.8, -0.2], [x * (0.95 + Math.cos(a) * 1.7), 0.95 - Math.sin(a) * 1.9, -0.25]], [0.06, 0.045, 0.012], c, S);
      }
      s.grid(8, 10, (i, j) => { const a = 0.25 + (j / 9) * 1.5, q = (i / 7) * (1.55 + 0.25 * Math.cos(j * 2.1)); return [x * (0.92 + Math.cos(a) * q), 0.95 - Math.sin(a) * q * 1.1, -0.22]; }, false, tip, S, 0, true);
      continue;
    }
    for (let row = 0; row < rows; row++) for (let i = 0; i < 11; i++) {
      const u = i / 10, len = (1.5 - row * 0.4) * (0.55 + Math.sin(u * 2.4) * 0.6);
      s.cone([x * (0.1 + u * 1.55), 0.1 + Math.sin(u * 2) * 0.75 - row * 0.02, -0.04 + row * 0.07], 0.13, len, row === 0 ? (i % 2 ? c : tip) : row === 1 ? c : HI, row > 1 ? L : S, 0, [0.05, 0, x * (2.95 - u * 1.15)], 0.22);
    }
    s.tube([[0, 0, 0], [x * 0.8, 0.72, 0.05], [x * 1.7, 0.78, 0.05]], [0.13, 0.11, 0.04], c, S);
  }
}
function halo(s: Sculpt, r: number, n = 12, y = 0.4) {
  s.ring([0, y, -0.32], [r, r, r * 0.5], HI, L);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; s.cone([Math.sin(a) * r * 1.05, y + Math.cos(a) * r * 1.05, -0.32], 0.07, i % 2 ? 0.24 : 0.46, HI, L, 0, [0, 0, -a], 0.4); }
}

/** Bicho de quatro patas, 4 unidades de comprido, com a cabeça para +z. */
function beast(kind: "lobo" | "mamute"): Rig {
  const big = kind === "mamute", fur = big ? 0x6a4c34 : 0x3a3440, pale = big ? 0x94704a : 0x6a6070;
  const make = (at: Vec3, on: Bone | null) => ({ s: new Sculpt(), at, on });
  const h = big ? 2.1 : 1.9;
  const rig: Rig = {
    quadril: make([0, h, 0], null), cabeca: make([0, big ? 0.5 : 0.42, big ? 1.35 : 1.4], "quadril"), cauda: make([0, 0.2, -1.5], "quadril"),
    pernaD: make([-0.55, 0, 1], "quadril"), pernaE: make([0.55, 0, 1], "quadril"), pataD: make([-0.5, 0, -1.1], "quadril"), pataE: make([0.5, 0, -1.1], "quadril"),
  };
  const b = rig.quadril!.s, c = rig.cabeca!.s;
  b.ball([0, 0.15, 0.7], [big ? 1 : 0.72, big ? 1 : 0.78, 0.95], fur, S);
  b.ball([0, big ? 0.05 : 0, -0.7], [big ? 0.88 : 0.55, big ? 0.85 : 0.58, 1], fur, S);
  if (big) b.ball([0, 0.85, 0.75], [0.6, 0.5, 0.6], pale, S);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, z = 1.4 - (i / 26) * 2.9;
    b.cone([Math.sin(a) * 0.45, 0.5 + Math.cos(a * 1.7) * 0.2, z], 0.2, 0.75, i % 2 ? fur : pale, S, 0, [-1.9, 0, -Math.sin(a) * 0.9], 0.55);
    if (big) b.cone([Math.sin(a) * 0.8, -0.35, z], 0.18, 0.7, i % 3 ? fur : pale, S, 0, [Math.PI, 0, Math.sin(a) * 0.2], 0.5);
  }
  if (big) {
    c.ball([0, 0.2, 0.2], [0.62, 0.72, 0.62], fur, S);
    c.ball([0, 0.75, 0.05], [0.42, 0.38, 0.4], pale, S);
    c.tube([[0, 0.05, 0.7], [0, -0.5, 1.1], [0, -1.15, 1.15], [0, -1.45, 1.5]], [0.3, 0.23, 0.17, 0.1], fur, S, 0, { segs: 10 });
    for (const x of [-1, 1]) {
      horn(c, x, [[0.35, -0.15, 0.6], [0.75, -0.75, 1.2], [0.75, -0.65, 2.1], [0.3, 0.05, 2.65]], 0.17, 0xf2e6c8);
      c.ball([x * 0.4, 0.3, 0.7], [0.09, 0.09, 0.07], HI, L);
      c.ball([x * 0.72, 0.15, -0.1], [0.12, 0.5, 0.42], pale, S, 0, [0, x * 0.4, 0]);
    }
  } else {
    c.ball([0, 0.16, 0.05], [0.42, 0.42, 0.5], fur, S);
    c.box([0, 0.08, 0.68], [0.34, 0.28, 0.72], pale, S, 0, [0.12, 0, 0]);
    c.box([0, -0.18, 0.55], [0.28, 0.12, 0.7], fur, S, 0, [0.36, 0, 0]);
    c.ball([0, -0.04, 0.5], [0.14, 0.09, 0.34], HI, L);
    c.box([0, 0.14, 1.04], [0.16, 0.1, 0.08], 0x0c0a0c, S);
    for (const x of [-1, 1]) {
      c.cone([x * 0.27, 0.42, -0.12], 0.17, 0.62, fur, S, 0, [-0.25, 0, x * -0.25], 0.5);
      c.ball([x * 0.22, 0.26, 0.42], [0.06, 0.045, 0.11], HI, L, 0, [0, 0, x * -0.5]);
      for (let i = 0; i < 5; i++) {
        c.cone([x * 0.14, -0.02, 0.98 - i * 0.13], 0.035, i ? 0.13 : 0.26, 0xf6eedc, S, 0, [Math.PI, 0, 0]);
        c.cone([x * (0.36 - i * 0.02), 0.2 - i * 0.14, -0.22], 0.16, 0.85, i % 2 ? fur : pale, S, 0, [-1.6, 0, x * (-0.7 - i * 0.2)], 0.5);
      }
    }
  }
  for (const k of ["pernaD", "pernaE", "pataD", "pataE"] as const) {
    const g = rig[k]!.s, w = big ? 0.36 : 0.22, back = k[2] === "t";
    g.tube([[0, 0.1, 0], [0, -h * 0.45, back ? -0.16 : 0.08], [0, -h * 0.94, 0]], [w * 1.35, w, w * 0.8], fur, S, 0, { segs: 9 });
    if (big) g.cyl([0, -h * 0.95, 0], w * 1.15, 0.2, pale, S);
    for (let i = -1; i <= 1; i++) g.cone([i * w * 0.6, -h * 0.93, w * 0.6], big ? 0.12 : 0.08, big ? 0.22 : 0.36, big ? 0xe8dcc0 : HI, big ? S : L, 0, [1.7, 0, 0]);
  }
  for (let i = 0; i < 7; i++) rig.cauda!.s.cone([0, -i * 0.06, -i * 0.16], big ? 0.08 : 0.22, big ? 0.4 : 0.6, i % 2 ? fur : pale, S, 0, [-2.1, 0, (i % 3 - 1) * 0.3]);
  return rig;
}

function build(kind: TitanKind): Rig {
  switch (kind) {
    case "lobo": case "mamute": return beast(kind);
    case "guerreiro": {
      const r = human({ skin: 0x6b5a4a, armor: 0x9a6a34, trim: 0xe8c070, bulk: 1.1 });
      helm(r.cabeca.s, 0x9a6a34, 0xe8c070);
      for (let i = 0; i < 9; i++) r.cabeca.s.cone([0, 0.55 - Math.abs(i - 3) * 0.02, 0.28 - i * 0.09], 0.09, 0.5, 0xc03028, S, 0, [-0.3 - i * 0.12, 0, 0], 0.45);
      pads(r, 0x9a6a34, 0xe8c070);
      haft(r.maoD.s, 3.2, 1); r.maoD.s.crystal([0, -0.86, 2.1], 0.17, 0.9, 0xf4e6c4, S, 0, [Math.PI / 2, 0, 0]);
      r.maoE.s.cyl([0.18, -0.6, 0.05], 0.85, 0.12, 0xb07c3c, S, 0, [0, 0, Math.PI / 2]);
      r.maoE.s.ring([0.26, -0.6, 0.05], [0.72, 0.72, 0.3], 0xe8c070, S, 0, [0, Math.PI / 2, 0]);
      r.maoE.s.ball([0.27, -0.6, 0.05], [0.09, 0.26, 0.26], HI, L);
      return r;
    }
    case "paladino": {
      const r = human({ skin: 0xc9ccd6, armor: 0xf0e8d4, trim: 0xe0ac3c, bulk: 1.18 });
      helm(r.cabeca.s, 0xf0e8d4, 0xe0ac3c);
      for (const x of [-1, 1]) for (let i = 0; i < 4; i++) r.cabeca.s.cone([x * 0.28, 0.34, -0.02], 0.08, 0.75 - i * 0.12, 0xfff8e8, S, 0, [-0.25, 0, x * (-0.5 - i * 0.28)], 0.4);
      halo(r.cabeca.s, 0.72);
      pads(r, 0xf0e8d4, 0xe0ac3c, 3, 1.25); wings(r, 3, 0xfff4dc, 0xe8c878);
      const m = r.maoD.s; haft(m, 2.7);
      m.box([0, -0.86, 1.95], [0.72, 1.5, 0.78], 0xb9a888, S);
      for (const y of [-1, 1]) { m.box([0, -0.86 + y * 0.72, 1.95], [0.86, 0.22, 0.94], 0xe0ac3c, S); m.box([0, -0.86 + y * 0.4, 1.95], [0.76, 0.1, 0.82], HI, L); }
      return r;
    }
    case "samurai": {
      const r = human({ skin: 0x3a2230, armor: 0x7c1c30, trim: 0x18121c, bulk: 1.08 });
      const c = r.cabeca.s;
      helm(c, 0x7c1c30, 0x18121c);
      c.box([0, -0.02, 0.36], [0.36, 0.2, 0.12], 0x18121c, S);
      for (const x of [-1, 1]) { horn(c, x, [[0.1, 0.5, 0.3], [0.45, 0.85, 0.32], [0.55, 1.35, 0.2], [0.42, 1.7, 0.1]], 0.075, 0xf0c050); c.cone([x * 0.11, -0.06, 0.4], 0.04, 0.2, 0xfff0d8, S); }
      for (let i = 0; i < 4; i++) c.ring([0, 0.14 - i * 0.09, -0.04], [0.38 + i * 0.075, 0.38 + i * 0.075, 0.2], i % 2 ? 0x18121c : 0x7c1c30, S, 0, [Math.PI / 2, 0, 0]);
      for (const [k, x] of [["bracoD", -1], ["bracoE", 1]] as const) for (let i = 0; i < 5; i++) r[k].s.box([x * 0.2, 0.08 - i * 0.18, 0], [0.12, 0.16, 0.72], i % 2 ? 0x18121c : 0x7c1c30, S, 0, [0, 0, x * 0.22]);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; r.quadril.s.box([Math.sin(a) * 0.52, -0.42, Math.cos(a) * 0.42], [0.42, 0.75, 0.08], i % 2 ? 0x7c1c30 : 0x2a1a24, S, 0, [-Math.cos(a) * 0.25, a, 0]); }
      sword(r.maoD.s, 3.9, 0.17, 0xf0ecf4, 0xf0c050, 0.5);
      return r;
    }
    case "buda": {
      const r = human({ skin: 0xd89a3c, armor: 0xb87828, trim: 0xf4c860, bulk: 1.2, legs: "chao", plates: false });
      const c = r.cabeca.s;
      c.ball([0, 0.26, 0], [0.35, 0.42, 0.37], 0xe0a848, S);
      for (let i = 0; i < 30; i++) { const y = 1 - i / 34, a = i * 2.4, k = Math.sqrt(1 - y * y * 0.92); c.ball([Math.sin(a) * 0.35 * k, 0.3 + y * 0.36, Math.cos(a) * 0.35 * k - 0.05], 0.07, 0x3a2a5c, S, 0, [0, 0, 0], true); }
      c.ball([0, 0.72, -0.04], 0.14, 0x3a2a5c, S);
      for (const x of [-1, 1]) { c.box([x * 0.14, 0.28, 0.33], [0.17, 0.025, 0.06], HI, L, 0, [0, x * 0.3, x * -0.1]); c.ball([x * 0.37, 0.1, 0], [0.06, 0.25, 0.09], 0xe0a848, S); }
      c.ball([0, 0.42, 0.36], 0.045, HI, L); c.ball([0, 0.16, 0.37], [0.05, 0.09, 0.07], 0xe8b458, S); c.box([0, 0.03, 0.34], [0.17, 0.035, 0.05], 0xa04a28, S);
      halo(c, 1.05, 20, 0.2);
      // Os mil braços: três leques atrás das costas, com a palma aberta.
      for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 12; i++) {
        const a = -1.95 + (i / 11) * 3.9, len = 1.35 + ring * 0.52, x = Math.sin(a) * len, y = 0.85 + Math.cos(a) * len, z = -0.42 - ring * 0.13;
        r.tronco.s.tube([[Math.sin(a) * 0.3, 0.8 + Math.cos(a) * 0.25, z], [x * 0.62 + Math.cos(a) * 0.12, 0.85 + (y - 0.85) * 0.62, z - 0.05], [x, y, z + 0.06]], [0.12, 0.09, 0.07], ring % 2 ? 0xb87828 : 0xd89a3c, S, 0, { segs: 6, steps: 2 });
        r.tronco.s.box([x * 1.08, 0.85 + (y - 0.85) * 1.08, z + 0.1], [0.2, 0.28, 0.07], 0xf4c860, S, 0, [0, 0, -a]);
        r.tronco.s.ball([x * 1.08, 0.85 + (y - 0.85) * 1.08, z + 0.15], 0.05, HI, L, 0, [0, 0, 0], true);
      }
      for (let i = 0; i < 9; i++) r.tronco.s.ball([(i - 4) * 0.13, 0.82 - Math.cos((i - 4) * 0.36) * 0.3 + 0.24, 0.5], 0.09, 0x7a2a1c, S, 0, [0, 0, 0], true);
      return r;
    }
    case "gladiador": {
      const r = human({ skin: 0x9a6038, armor: 0x8a5a2c, trim: 0xe0a848, bulk: 1.22, plates: false });
      const c = r.cabeca.s;
      helm(c, 0xb87a38, 0xe0a848);
      c.cyl([0, 0.34, 0], 0.5, 0.05, 0xb87a38, S);
      for (let i = 0; i < 10; i++) c.cone([0, 0.56, 0.32 - i * 0.085], 0.1, 0.42 + Math.sin(i * 0.35) * 0.25, i % 2 ? 0xd84828 : 0xf07838, S, 0, [-0.05 - i * 0.09, 0, 0], 0.4);
      for (let i = 0; i < 5; i++) r.bracoE.s.ring([0, 0.02 - i * 0.16, 0], [0.34 - i * 0.02, 0.34 - i * 0.02, 0.3], i % 2 ? 0xe0a848 : 0x8a5a2c, S, 0, [Math.PI / 2, 0, 0.2]);
      r.tronco.s.box([0, 0.7, 0.3], [0.16, 1.2, 0.36], 0x5a3420, S, 0, [0, 0, 0.75]);
      for (let i = 0; i < 9; i++) r.quadril.s.box([(i - 4) * 0.13, -0.45, 0.36 - Math.abs(i - 4) * 0.05], [0.11, 0.8, 0.05], i % 2 ? 0x8a5a2c : 0xc04028, S, 0, [-0.1, 0, 0]);
      const m = r.maoD.s; haft(m, 3.4, 1);
      for (let i = -1; i <= 1; i++) { m.cyl([i * 0.3, -0.86, 2.7], 0.05, 0.75, 0xe0a848, S, 0, [Math.PI / 2, 0, 0]); m.crystal([i * 0.3, -0.86, 2.95], 0.12, i ? 0.55 : 0.85, HI, L, 0, [Math.PI / 2, 0, 0]); }
      m.cyl([0, -0.86, 2.36], 0.06, 0.7, 0xe0a848, S, 0, [0, 0, Math.PI / 2]);
      return r;
    }
    case "mecha": {
      const r = human({ skin: 0x4a505c, armor: 0xd87828, trim: 0x2c3038, bulk: 1.3 });
      const t = r.tronco.s, c = r.cabeca.s;
      t.box([0, 0.82, 0.12], [1.35, 0.72, 0.85], 0xd87828, S); t.box([0, 0.34, 0.08], [0.85, 0.4, 0.62], 0x3a4048, S);
      t.cyl([0, 0.84, 0.58], 0.24, 0.12, 0x2c3038, S, 0, [Math.PI / 2, 0, 0]); t.ball([0, 0.84, 0.62], [0.19, 0.19, 0.08], HI, L);
      for (const x of [-1, 1]) {
        t.cyl([x * 0.4, 1.1, -0.62], 0.17, 0.95, 0x3a4048, S, 0, [0.25, 0, 0]); t.cyl([x * 0.4, 0.62, -0.74], 0.14, 0.12, HI, L, 0, [0.25, 0, 0]);
        t.box([x * 0.72, 1.45, -0.1], [0.42, 0.42, 0.62], 0x3a4048, S);
        for (let i = 0; i < 4; i++) t.cyl([x * (0.63 + (i % 2) * 0.19), 1.35 + Math.floor(i / 2) * 0.19, 0.22], 0.07, 0.06, 0xf04828, S, 0, [Math.PI / 2, 0, 0]);
      }
      c.box([0, 0.2, 0], [0.5, 0.38, 0.5], 0xd87828, S); c.box([0, 0.22, 0.25], [0.4, 0.1, 0.05], HI, L); c.box([0, 0.02, 0.18], [0.3, 0.14, 0.24], 0x2c3038, S);
      for (const x of [-1, 1]) c.cone([x * 0.24, 0.3, 0], 0.05, 0.7, 0xe8ecf4, S, 0, [-0.3, 0, x * -0.45]);
      pads(r, 0xd87828, 0x2c3038, 2, 1.4);
      for (const k of ["maoD", "maoE"] as const) { const m = r[k].s; m.box([0, -0.36, 0], [0.52, 0.62, 0.52], 0xd87828, S); m.cyl([0, -0.36, -0.36], 0.12, 0.5, 0x2c3038, S); m.box([0, -0.86, 0.06], [0.56, 0.42, 0.56], 0x3a4048, S); for (let i = 0; i < 4; i++) m.box([-0.2 + i * 0.133, -1.08, 0.14], [0.12, 0.16, 0.38], 0x5a606c, S); m.ring([0, -0.66, 0], [0.38, 0.38, 0.2], HI, L, 0, [Math.PI / 2, 0, 0]); }
      return r;
    }
    case "raijin": {
      const r = human({ skin: 0x4a5a9a, armor: 0xe8d068, trim: 0xf4ecc8, bulk: 1.15, plates: false, legs: "chao" });
      const c = r.cabeca.s, t = r.tronco.s;
      c.ball([0, 0.24, 0], [0.33, 0.37, 0.34], 0x5a6cb0, S); c.box([0, 0.02, 0.26], [0.36, 0.16, 0.18], 0x1c1430, S);
      for (const x of [-1, 1]) {
        c.ball([x * 0.13, 0.28, 0.3], [0.08, 0.05, 0.05], HI, L, 0, [0, 0, x * -0.4]); c.box([x * 0.14, 0.38, 0.3], [0.2, 0.06, 0.08], 0xf4ecc8, S, 0, [0, 0, x * 0.4]);
        c.cone([x * 0.13, 0, 0.35], 0.04, 0.22, 0xffffff, S); horn(c, x, [[0.16, 0.5, 0.1], [0.3, 0.75, 0.12], [0.32, 1.05, 0.05], [0.22, 1.25, 0]], 0.08, 0xe8d068);
        for (let i = 0; i < 6; i++) c.cone([x * 0.16, 0.42, -0.12], 0.14, 0.9, i % 2 ? 0xf4ecc8 : 0xc8d4ff, S, 0, [-0.8 - i * 0.12, 0, x * (-0.2 - i * 0.25)], 0.5);
      }
      // O arco de tambores nas costas.
      t.tube(Array.from({ length: 9 }, (_, i): Vec3 => { const a = -1.9 + (i / 8) * 3.8; return [Math.sin(a) * 1.5, 0.95 + Math.cos(a) * 1.5, -0.55]; }), [0.05, 0.05], 0x8a5a2c, S);
      for (let i = 0; i < 8; i++) { const a = -1.9 + (i / 7) * 3.8, x = Math.sin(a) * 1.5, y = 0.95 + Math.cos(a) * 1.5; t.cyl([x, y, -0.5], 0.28, 0.24, 0xa83028, S, 0, [Math.PI / 2, 0, 0]); t.cyl([x, y, -0.37], 0.22, 0.04, HI, L, 0, [Math.PI / 2, 0, 0]); }
      for (const k of ["maoD", "maoE"] as const) { const m = r[k].s; m.cyl([0, -0.86, 0.5], 0.07, 1.1, 0xe8d068, S, 0, [Math.PI / 2, 0, 0]); for (const z of [-0.1, 1.05]) m.ball([0, -0.86, z], 0.16, HI, L); m.ring([0, -0.5, 0], [0.26, 0.26, 0.3], 0xe8d068, S, 0, [Math.PI / 2, 0, 0]); }
      return r;
    }
    case "esqueleto": {
      const r = human({ skin: 0xd8ceb0, armor: 0x4a4450, trim: 0x8a7a50, bulk: 1.15, bone: true, legs: "chao" });
      const c = r.cabeca.s;
      skull(c, 0xe0d6b8, 1.25);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; c.cone([Math.sin(a) * 0.34, 0.5, Math.cos(a) * 0.34 - 0.04], 0.09, 0.5, 0x8a7a50, S, 0, [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2], 0.5); }
      c.ring([0, 0.5, -0.04], [0.37, 0.37, 0.3], 0x8a7a50, S, 0, [Math.PI / 2, 0, 0]);
      pads(r, 0x4a4450, 0x8a7a50, 2, 1.15);
      for (const x of [-1, 1]) for (let i = 0; i < 3; i++) r[x < 0 ? "bracoD" : "bracoE"].s.cone([x * 0.12, 0.16, (i - 1) * 0.2], 0.08, 0.6, 0xd8ceb0, S, 0, [(i - 1) * 0.4, 0, x * -0.6]);
      sword(r.maoD.s, 3.3, 0.32, 0x6a6470, 0x8a7a50);
      return r;
    }
    case "demonio": {
      const r = human({ skin: 0x4a1a2c, armor: 0x22101c, trim: 0x8a3040, bulk: 1.35, legs: "chao", plates: false });
      const c = r.cabeca.s;
      c.ball([0, 0.2, 0], [0.36, 0.36, 0.38], 0x5a2034, S); c.box([0, 0, 0.26], [0.42, 0.24, 0.34], 0x4a1a2c, S); c.ball([0, -0.02, 0.36], [0.17, 0.09, 0.1], HI, L);
      for (const x of [-1, 1]) {
        horn(c, x, [[0.24, 0.4, 0], [0.75, 0.6, -0.05], [0.95, 1.1, 0.15], [0.7, 1.55, 0.45]], 0.15, 0x1a1218); horn(c, x, [[0.12, 0.48, 0.18], [0.24, 0.72, 0.2], [0.25, 0.9, 0.3], [0.2, 1.02, 0.4]], 0.07, 0x1a1218);
        c.ball([x * 0.16, 0.24, 0.33], [0.1, 0.05, 0.05], HI, L, 0, [0, 0, x * -0.5]);
        for (let i = 0; i < 4; i++) c.cone([x * (0.05 + i * 0.05), 0.02, 0.44 - i * 0.03], 0.028, i === 2 ? 0.24 : 0.13, 0xf4e8d8, S, 0, [i % 2 ? 0 : Math.PI, 0, 0]);
      }
      for (const [k, x] of [["maoD", -1], ["maoE", 1]] as const) for (let i = 0; i < 4; i++) { r[k].s.cone([-0.14 + i * 0.09, -1, 0.2], 0.055, 0.55, 0x120c12, S, 0, [2.2, 0, 0]); r[k].s.cone([x * 0.2, -0.2 - i * 0.13, -0.08], 0.07, 0.38, 0x1a1218, S, 0, [-0.5, 0, x * -1.4]); }
      wings(r, 0, 0x22101c, 0x7a1c38, true);
      return r;
    }
    case "guardiao": {
      const r = human({ skin: 0x5c4630, armor: 0x47653a, trim: 0x8ab050, bulk: 1.35, legs: "chao" });
      const c = r.cabeca.s;
      c.ball([0, 0.2, 0], [0.34, 0.42, 0.36], 0x5c4630, S); c.box([0, 0.02, 0.27], [0.28, 0.42, 0.18], 0x7a5c3c, S);
      for (const x of [-1, 1]) {
        c.ball([x * 0.15, 0.27, 0.3], [0.08, 0.055, 0.06], HI, L);
        horn(c, x, [[0.2, 0.45, 0], [0.75, 0.95, -0.1], [0.9, 1.5, 0.05], [1.25, 1.95, 0.1]], 0.11, 0x6a5034); horn(c, x, [[0.62, 0.82, -0.08], [0.45, 1.2, 0], [0.55, 1.6, 0.1], [0.4, 1.9, 0.15]], 0.07, 0x6a5034);
        for (let i = 0; i < 5; i++) c.ball([x * (0.6 + i * 0.13), 1.15 + i * 0.18, (i % 2) * 0.2 - 0.1], [0.2, 0.15, 0.2], i % 2 ? 0x6a9a3c : 0x8ac050, S, 0, [0, 0, 0], true);
      }
      for (let i = 0; i < 9; i++) c.cone([(i - 4) * 0.06, 0, 0.26], 0.07, 0.75 - Math.abs(i - 4) * 0.09, 0x6a9a3c, S, 0, [Math.PI - 0.15, 0, 0], 0.5);
      for (const [k, x] of [["bracoD", -1], ["bracoE", 1]] as const) for (let i = 0; i < 7; i++) { const a = i * 0.9; r[k].s.ball([x * (0.1 + Math.sin(a) * 0.22), 0.18 + (i % 3) * 0.08, Math.cos(a) * 0.3], [0.24, 0.18, 0.24], i % 2 ? 0x6a9a3c : 0x47653a, S, 0, [0, 0, 0], true); }
      for (const k of ["maoD", "maoE"] as const) for (let i = 0; i < 6; i++) { const a = i * 1.05; r[k].s.tube([[Math.sin(a) * 0.15, 0.1, Math.cos(a) * 0.15], [Math.sin(a + 1.2) * 0.34, -0.4, Math.cos(a + 1.2) * 0.34], [Math.sin(a + 2) * 0.24, -1.1, Math.cos(a + 2) * 0.24]], [0.05, 0.08, 0.02], 0x6a5034, S, 0, { segs: 5, steps: 2 }); }
      r.maoD.s.ball([0, -0.98, 0.05], [0.42, 0.42, 0.42], 0x5c4630, S); r.maoE.s.ball([0, -0.98, 0.05], [0.42, 0.42, 0.42], 0x5c4630, S);
      return r;
    }
    case "totem": {
      const r = human({ skin: 0x7a4c2c, armor: 0x2c7a80, trim: 0xd8583c, bulk: 1.15, legs: "chao" });
      const c = r.cabeca.s;
      // Quatro rostos empilhados: urso, águia, lobo e o ancestral.
      for (let i = 0; i < 4; i++) {
        const y = 0.12 + i * 0.52, w = 0.62 - i * 0.05, col = [0x7a4c2c, 0x2c7a80, 0xd8583c, 0xe8c060][i];
        c.box([0, y, 0], [w, 0.48, w * 0.9], col, S);
        for (const x of [-1, 1]) { c.ball([x * w * 0.24, y + 0.08, w * 0.45], [0.09, 0.07, 0.05], HI, L); c.box([x * w * 0.24, y + 0.19, w * 0.46], [0.2, 0.05, 0.05], 0xf4ead0, S, 0, [0, 0, x * 0.3]); if (i === 0) c.ball([x * 0.32, y + 0.26, 0], 0.13, col, S); }
        if (i === 1) c.cone([0, y + 0.02, w * 0.42], 0.13, 0.42, 0xf0c050, S, 0, [1.75, 0, 0]);
        else { c.box([0, y - 0.13, w * 0.46], [w * 0.55, 0.1, 0.05], 0x1c1010, S); for (let k = -2; k <= 2; k++) c.cone([k * 0.07, y - 0.08, w * 0.49], 0.028, 0.1, 0xf4ead0, S, 0, [Math.PI, 0, 0]); }
      }
      for (const x of [-1, 1]) for (let i = 0; i < 6; i++) { c.cone([x * 0.28, 0.75, -0.02], 0.13, 1.5 - i * 0.14, i % 2 ? 0xf4ead0 : 0xd8583c, S, 0, [-0.1, 0, x * (-0.75 - i * 0.24)], 0.2); if (i < 4) c.cone([x * 0.1 * i, 1.95, 0], 0.09, 0.8 - i * 0.1, i % 2 ? 0x2c7a80 : 0xf4ead0, S, 0, [-0.15, 0, x * -i * 0.25], 0.3); }
      pads(r, 0x2c7a80, 0xd8583c, 3, 1.1);
      return r;
    }
    case "serafim": {
      const r = human({ skin: 0xf0e4d0, armor: 0xfff6e0, trim: 0xe8b850, bulk: 0.95, legs: "manto" });
      const c = r.cabeca.s;
      c.ball([0, 0.26, 0], [0.28, 0.34, 0.3], 0xf4e8d8, S); c.box([0, 0.28, 0.25], [0.44, 0.13, 0.1], 0xe8b850, S);
      c.ball([0, 0.46, 0.27], [0.08, 0.05, 0.04], HI, L);
      for (let i = 0; i < 12; i++) { const a = 1.5 + (i / 11) * 3.3; c.tube([[Math.sin(a) * 0.24, 0.45, Math.cos(a) * 0.24], [Math.sin(a) * 0.38, 0.05, Math.cos(a) * 0.36], [Math.sin(a) * 0.45, -0.7, Math.cos(a) * 0.42 - 0.1]], [0.09, 0.085, 0.015], 0xf0d490, S, 0, { segs: 5, steps: 2 }); }
      halo(c, 0.85, 16, 0.45);
      wings(r, 3, 0xffffff, 0xf4d890);
      sword(r.maoD.s, 3.6, 0.2, 0xfff4d8, 0xe8b850);
      return r;
    }
    case "ceifador": {
      const r = human({ skin: 0xc8c0b0, armor: 0x1c1826, trim: 0x3a3250, bulk: 1.05, bone: true, legs: "manto" });
      const c = r.cabeca.s;
      skull(c, 0xd8d0bc, 1.1);
      c.grid(12, 14, (i, j) => { const a = 0.75 + (j / 13) * 4.78, u = i / 11, w = 0.3 + u * 0.28 + Math.sin(u * 3) * 0.12; return [Math.sin(a) * w, 0.82 - u * 1.15 - (1 - u) * 0.1, Math.cos(a) * w * 0.95 - 0.08 - (1 - u) ** 2 * 0.25]; }, false, 0x1c1826, S, 0, true);
      for (let i = 0; i < 14; i++) { const a = 0.9 + (i / 13) * 4.5; r.tronco.s.cone([Math.sin(a) * 0.62, 1.22, Math.cos(a) * 0.42 - 0.05], 0.3, 1.9 + (i % 3) * 0.4, i % 2 ? 0x1c1826 : 0x2a2438, S, 0, [Math.PI - Math.cos(a) * 0.28, 0, Math.sin(a) * 0.34], 0.35); }
      const m = r.maoD.s;
      m.cyl([0, -0.86, 0.75], 0.06, 4.4, 0x2a2028, S, 0, [Math.PI / 2, 0, 0]);
      m.grid(20, 4, (i, j) => { const u = i / 19, a = 0.1 + u * 1.75, w = Math.sin((1 - u) * 1.5 + 0.04) * 0.5, k = [0, 0.5, 1, 0.5][j] * w; return [j === 1 ? 0.05 : j === 3 ? -0.05 : 0, -0.86 - Math.sin(a) * (2 - k), 2.9 - (1 - Math.cos(a)) * (1.7 - k * 0.6)]; }, true, 0xc8d0dc, S);
      m.ball([0, -0.86, 2.9], [0.14, 0.14, 0.2], HI, L);
      for (let i = 0; i < 9; i++) { const u = i / 8, a = 0.2 + u * 1.55; m.ball([0, -0.86 - Math.sin(a) * 1.96, 2.9 - (1 - Math.cos(a)) * 1.68], [0.05, 0.12, 0.12], HI, L, 0, [0, 0, 0], true); }
      return r;
    }
    case "homunculo": {
      const r = human({ skin: 0xe0b030, armor: 0xf4d060, trim: 0xb07818, bulk: 1.3, plates: false });
      const c = r.cabeca.s;
      c.ball([0, 0.22, 0], [0.38, 0.4, 0.38], 0xe8bc3c, S); c.ball([0, 0.3, 0.3], [0.2, 0.2, 0.14], 0x2a1a08, S); c.ball([0, 0.3, 0.38], [0.12, 0.12, 0.09], HI, L);
      c.box([0, 0.02, 0.32], [0.34, 0.06, 0.08], 0x2a1a08, S);
      const t = r.tronco.s;
      t.ball([0, 0.55, 0.32], [0.36, 0.42, 0.26], 0x50e0b0, L);
      for (let i = 0; i < 3; i++) t.ring([0, 0.55, 0.36 + i * 0.03], [0.44 - i * 0.06, 0.5 - i * 0.06, 0.2], 0xb07818, S);
      for (const [k, x] of [["bracoD", -1], ["bracoE", 1]] as const) for (let i = 0; i < 3; i++) r[k].s.cyl([x * 0.12 + (i - 1) * 0.02, 0.32, (i - 1) * 0.22], 0.09, 0.42, [0x9ae04a, 0xff8a3a, 0x9ae4ff][i], L, 0, [0, 0, x * -0.3]);
      for (const k of ["maoD", "maoE"] as const) r[k].s.ball([0, -0.88, 0.05], [0.44, 0.44, 0.44], 0xf4d060, S);
      // Ouro que ainda escorre.
      for (let i = 0; i < 16; i++) { const a = i * 2.4; t.cone([Math.sin(a) * 0.6, 0.4 + (i % 4) * 0.12, Math.cos(a) * 0.38], 0.08, 0.5 + (i % 3) * 0.2, 0xffe080, S, 0, [Math.PI, 0, 0]); }
      return r;
    }
    case "farao": {
      const r = human({ skin: 0x2a2430, armor: 0xd8a030, trim: 0x2a8a98, bulk: 1.15, legs: "chao" });
      const c = r.cabeca.s;
      c.ball([0, 0.24, 0], [0.28, 0.34, 0.32], 0x1c1822, S); c.tube([[0, 0.2, 0.2], [0, 0.14, 0.55], [0, 0.08, 0.95]], [0.2, 0.14, 0.07], 0x1c1822, S);
      for (const x of [-1, 1]) {
        c.cone([x * 0.17, 0.5, 0], 0.11, 0.85, 0x1c1822, S, 0, [0, 0, x * -0.12], 0.5); c.ball([x * 0.16, 0.3, 0.28], [0.07, 0.045, 0.05], HI, L); c.box([x * 0.27, 0.3, 0.2], [0.05, 0.03, 0.24], 0xd8a030, S);
        for (let i = 0; i < 6; i++) c.box([x * 0.36, 0.42 - i * 0.17, -0.02 + i * 0.02], [0.2 + i * 0.03, 0.15, 0.4], i % 2 ? 0x2a8a98 : 0xd8a030, S, 0, [0, 0, x * 0.18]);
      }
      for (let i = 0; i < 4; i++) r.tronco.s.ring([0, 1.16 - i * 0.06, 0.04], [0.4 + i * 0.12, 0.34 + i * 0.09, 0.4], i % 2 ? 0x2a8a98 : 0xd8a030, S, 0, [Math.PI / 2 + 0.15, 0, 0]);
      pads(r, 0xd8a030, 0x2a8a98, 2);
      const m = r.maoD.s; haft(m, 3.4, 1); m.ring([0, -0.86, 2.75], [0.4, 0.4, 0.5], 0xd8a030, S, 0, [0, Math.PI / 2, 0]); m.ball([0, -0.86, 2.75], 0.24, HI, L);
      return r;
    }
    case "jarl": {
      const r = human({ skin: 0x5a7088, armor: 0x34465c, trim: 0xb8d8f0, bulk: 1.28 });
      helm(r.cabeca.s, 0x34465c, 0xb8d8f0);
      for (const x of [-1, 1]) horn(r.cabeca.s, x, [[0.26, 0.42, 0], [0.7, 0.55, 0], [0.9, 0.95, 0.1], [0.8, 1.35, 0.2]], 0.12, 0xd8ecf8);
      for (let i = 0; i < 9; i++) r.cabeca.s.crystal([(i - 4) * 0.07, -0.02, 0.27], 0.07, 0.8 - Math.abs(i - 4) * 0.1, 0xd8f0ff, S, 0, [Math.PI - 0.2, 0, 0]);
      pads(r, 0x34465c, 0xb8d8f0, 3, 1.2);
      for (const [k, x] of [["bracoD", -1], ["bracoE", 1]] as const) for (let i = 0; i < 4; i++) r[k].s.crystal([x * 0.1, 0.1, (i - 1.5) * 0.16], 0.1, 0.75, 0xb8e4ff, S, 0, [(i - 1.5) * 0.3, 0, x * -0.7]);
      const m = r.maoD.s; haft(m, 3.1);
      for (const y of [-1, 1]) m.grid(10, 4, (i, j) => { const u = i / 9, h = 0.35 + u * 0.75; return [[0.07, 0, -0.07, 0][j] * (1 - u), -0.86 + y * (0.1 + u * 0.85), 1.95 + [0, h, 0, -h][j]]; }, true, 0xa8c8e0, S);
      m.box([0, -0.86, 1.95], [0.16, 1.5, 0.12], HI, L);
      return r;
    }
  }
}

// ---- movimento

type Turn = [number, number, number];
type Stance = Partial<Record<Bone, Turn>> & { y?: number; z?: number };
const REST: Stance = { bracoD: [-0.35, 0, -0.35], maoD: [-0.7, 0, 0], bracoE: [-0.3, 0, 0.35], maoE: [-0.6, 0, 0], tronco: [0.06, 0, 0] };
/** Armado e no golpe, para gente e para bicho. */
const HUMAN: Record<Blow, [Stance, Stance]> = {
  esmaga: [
    { tronco: [-0.42, 0, 0], cabeca: [-0.25, 0, 0], bracoD: [-2.95, 0, -0.18], maoD: [-0.6, 0, 0], bracoE: [-2.95, 0, 0.18], maoE: [-0.6, 0, 0], pernaD: [-0.25, 0, 0], pernaE: [0.2, 0, 0], y: 0.15 },
    { tronco: [0.95, 0, 0], cabeca: [-0.4, 0, 0], bracoD: [-1.25, 0, 0.22], maoD: [-0.08, 0, 0], bracoE: [-1.25, 0, -0.22], maoE: [-0.08, 0, 0], pernaD: [0.35, 0, 0], pernaE: [-0.4, 0, 0], y: -0.3 },
  ],
  varre: [
    { tronco: [0.02, -1.05, 0], cabeca: [0, 0.7, 0], bracoD: [-1.35, -0.9, -0.5], maoD: [-0.5, 0, 0], bracoE: [-0.7, 0, 0.7], maoE: [-1, 0, 0], y: -0.1 },
    { tronco: [0.32, 1.15, 0], cabeca: [0, -0.6, 0], bracoD: [-1.4, 0.75, 0.25], maoD: [-0.05, 0, 0], bracoE: [0.3, 0, 0.9], maoE: [-0.4, 0, 0], y: -0.25 },
  ],
  soco: [
    { tronco: [-0.1, -0.75, 0], bracoD: [0.7, 0, -0.35], maoD: [-1.9, 0, 0], bracoE: [-1.2, 0, 0.2], maoE: [-1.1, 0, 0] },
    { tronco: [0.75, 0.7, 0], cabeca: [-0.3, -0.4, 0], bracoD: [-1.3, 0, 0.15], maoD: [-0.05, 0, 0], bracoE: [0.6, 0, 0.35], maoE: [-1.5, 0, 0], y: -0.25 },
  ],
  pisa: [
    { tronco: [-0.25, 0, 0.12], bracoD: [-0.6, 0, -1.1], maoD: [-0.8, 0, 0], bracoE: [-0.6, 0, 1.1], maoE: [-0.8, 0, 0], pernaD: [-1.55, 0, 0], y: 0.1 },
    { tronco: [0.42, 0, 0], bracoD: [0.25, 0, -0.9], maoD: [-0.6, 0, 0], bracoE: [0.25, 0, 0.9], maoE: [-0.6, 0, 0], pernaD: [-0.42, 0, 0], pernaE: [0.45, 0, 0], y: -0.32 },
  ],
  invoca: [
    { tronco: [0.38, 0, 0], cabeca: [0.45, 0, 0], bracoD: [-0.9, 0, 0.5], maoD: [-1.5, 0, 0], bracoE: [-0.9, 0, -0.5], maoE: [-1.5, 0, 0] },
    { tronco: [-0.35, 0, 0], cabeca: [-0.5, 0, 0], bracoD: [-2.1, 0, -1.05], maoD: [-0.35, 0, 0], bracoE: [-2.1, 0, 1.05], maoE: [-0.35, 0, 0], y: 0.2 },
  ],
};
const BEAST: [Stance, Stance] = [
  { quadril: [-0.62, 0, 0], cabeca: [-0.35, 0, 0], pernaD: [-0.9, 0, 0.1], pernaE: [-1.2, 0, -0.1], pataD: [0.5, 0, 0], pataE: [0.5, 0, 0], y: 0.6, z: -0.5 },
  { quadril: [0.3, 0, 0], cabeca: [0.45, 0, 0], pernaD: [-0.5, 0, 0], pernaE: [-0.35, 0, 0], pataD: [0.15, 0, 0], pataE: [0.3, 0, 0], y: -0.3, z: 0.9 },
];
const ZERO: Turn = [0, 0, 0];
const ease = (u: number) => u * u * (3 - 2 * u);

export type Titan = {
  /** Onde pisa, para onde olha (0 é +z), altura em blocos e quanto voa. */
  x: number; y: number; z: number; yaw: number; size: number;
  readonly kind: TitanKind;
  strike: (blow: Blow, time: number, mirror?: boolean) => void;
  end: () => void;
  readonly live: boolean;
};
type Puppet = Titan & {
  group: THREE.Group; bones: Map<Bone, THREE.Group>; mat: THREE.ShaderMaterial; age: number; left: number; gone: number; live: boolean;
  blow: { b: Blow; u: number; time: number; mirror: boolean } | null;
};

const MIRROR: Partial<Record<Bone, Bone>> = { bracoD: "bracoE", bracoE: "bracoD", maoD: "maoE", maoE: "maoD", pernaD: "pernaE", pernaE: "pernaD" };

/** Fração do golpe em que o peso chega ao chão. */
export const HIT_AT = 0.56;

export class Titans {
  private readonly all: Puppet[] = [];
  private readonly rigs = new Map<TitanKind, Map<Bone, { geo: THREE.BufferGeometry; at: Vec3; on: Bone | null }>>();
  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  private rig(kind: TitanKind) {
    let r = this.rigs.get(kind);
    if (!r) {
      r = new Map();
      for (const [k, b] of Object.entries(build(kind)) as [Bone, NonNullable<Rig[Bone]>][]) r.set(k, { geo: b.s.build(false), at: b.at, on: b.on });
      this.rigs.set(kind, r);
    }
    return r;
  }

  private body(kind: TitanKind): Puppet {
    const idle = this.all.find((p) => !p.live && p.kind === kind);
    if (idle) return idle;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { uMain: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uT: { value: 0 }, uShow: { value: 0 }, uGone: { value: 0 }, uWarm: { value: 0 }, uBase: { value: 0 }, uTall: { value: 10 } },
      side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const group = new THREE.Group();
    const bones = new Map<Bone, THREE.Group>();
    const rig = this.rig(kind);
    for (const [k, b] of rig) {
      const g = new THREE.Group();
      g.position.set(...b.at);
      g.rotation.order = "YXZ";
      const mesh = new THREE.Mesh(b.geo, mat);
      mesh.renderOrder = 11.2;
      mesh.frustumCulled = false;
      g.add(mesh);
      bones.set(k, g);
    }
    for (const [k, b] of rig) (b.on ? bones.get(b.on)! : group).add(bones.get(k)!);
    const p: Puppet = {
      kind, x: 0, y: 0, z: 0, yaw: 0, size: 10, group, bones, mat, age: 0, left: 0, gone: 0, live: false, blow: null,
      strike: (b, time, mirror = false) => { p.blow = { b, u: 0, time, mirror }; },
      end: () => { p.left = 0; },
    };
    this.all.push(p);
    return p;
  }

  call(kind: TitanKind, pal: Pal, o: { x: number; y: number; z: number; yaw: number; size: number; dur: number }): Titan {
    const p = this.body(kind);
    Object.assign(p, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, size: o.size, left: o.dur, age: 0, gone: 0, live: true, blow: null });
    const u = p.mat.uniforms;
    u.uMain.value.set(pal.main); u.uDeep.value.set(pal.deep); u.uHot.value.set(pal.hot);
    this.scene.add(p.group);
    this.pose(p, 0, 0);
    return p;
  }

  private pose(p: Puppet, t: number, dt: number) {
    const four = p.bones.has("pataD");
    let from: Stance = four ? {} : REST, to = from, k = 0;
    const b = p.blow;
    if (b) {
      b.u += dt / b.time;
      const [wind, hit] = four ? BEAST : HUMAN[b.b];
      if (b.u < HIT_AT - 0.1) { to = wind; k = ease(Math.min(1, b.u / (HIT_AT - 0.18))); }
      else if (b.u < HIT_AT) { from = wind; to = hit; k = ((b.u - HIT_AT + 0.1) / 0.1) ** 2; }
      else if (b.u < 0.78) from = to = hit;
      else { from = hit; to = four ? {} : REST; k = ease(Math.min(1, (b.u - 0.78) / 0.22)); }
      if (b.u >= 1) p.blow = null;
    }
    const breath = Math.sin(t * 1.7) * 0.03;
    for (const [name, g] of p.bones) {
      const src = b?.mirror ? MIRROR[name] ?? name : name;
      const s = b?.mirror ? -1 : 1;
      const a = from[src] ?? ZERO, c = to[src] ?? ZERO;
      g.rotation.set(a[0] + (c[0] - a[0]) * k + (name === "tronco" ? breath : 0), (a[1] + (c[1] - a[1]) * k) * s, (a[2] + (c[2] - a[2]) * k) * s);
      if (name === "asaD" || name === "asaE") { const f = Math.sin(t * 2.6) * 0.22 + 0.1; g.rotation.set(0, (name === "asaD" ? -1 : 1) * (0.25 + f * 0.5), (name === "asaD" ? -1 : 1) * f); }
      if (name === "cauda") g.rotation.y = Math.sin(t * 3) * 0.4;
    }
    const y = (from.y ?? 0) + ((to.y ?? 0) - (from.y ?? 0)) * k, z = (from.z ?? 0) + ((to.z ?? 0) - (from.z ?? 0)) * k;
    const s = p.size / TALL;
    // Quem sai do chão sobe; os outros se montam onde estão.
    const rise = 1 - (1 - Math.min(1, p.age / 0.75)) ** 3;
    p.group.scale.setScalar(s);
    p.group.position.set(p.x + Math.sin(p.yaw) * z * s, p.y + y * s - (1 - rise) * p.size * 0.35, p.z + Math.cos(p.yaw) * z * s);
    p.group.rotation.y = p.yaw;
    const u = p.mat.uniforms;
    u.uT.value = t; u.uShow.value = Math.min(1, p.age / 0.7); u.uGone.value = p.gone; u.uBase.value = p.y; u.uTall.value = p.size * 1.3;
    u.uWarm.value = b ? Math.max(0, 1 - Math.abs(b.u - HIT_AT) * 5) : 0;
  }

  update(dt: number, t: number) {
    let live = false;
    for (const p of this.all) {
      if (!p.live) continue;
      live = true;
      p.age += dt;
      p.left -= dt;
      if (p.left <= 0 && !p.blow) p.gone += dt / 0.8;
      if (p.gone >= 1) {
        p.live = false;
        p.group.removeFromParent();
        continue;
      }
      this.pose(p, t, dt);
    }
    return live;
  }

  /** Prepara as malhas de quem a classe vai chamar, antes da primeira ult. */
  /** Todo corpo já montado aparece um quadro, pequeno demais para ver: na hora da ult a placa já o conhece. */
  rehearse(pal: Pal, x: number, y: number, z: number) {
    const kinds = [...new Set(this.all.map((p) => p.kind))];
    for (const kind of kinds.length ? kinds : ["guerreiro" as const]) this.call(kind, pal, { x, y, z, yaw: 0, size: 0.002, dur: 0.05 });
  }
  prepare(kind: TitanKind) {
    this.body(kind);
  }
  clear() {
    for (const p of this.all) {
      p.live = false;
      p.group.removeFromParent();
    }
  }
  dispose() {
    this.clear();
    for (const p of this.all) p.mat.dispose();
    for (const r of this.rigs.values()) for (const b of r.values()) b.geo.dispose();
    this.all.length = 0;
    this.rigs.clear();
  }
}
