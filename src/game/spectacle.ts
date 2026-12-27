import * as THREE from "three";
import { Domains } from "@/game/domains";
import { Giants } from "@/game/giants";
import { Legions } from "@/game/legions";
import { warm } from "@/game/rites/stage";
import { Titans } from "@/game/titans";

/**
 * Espetáculo: a camada de desenho animado dos poderes. Rajadas de espinhos de
 * luz, rastros pintados, raios, chão rachado, pedra, fumaça, cristais e lâminas.
 *
 * Cada família é um lote só, com a animação inteira feita na placa: o processador
 * escreve a peça uma vez, ao nascer, e não toca mais nela. Quem nasce com atraso
 * (`d`) já fica escrito e espera escondido, e é assim que um golpe tem começo,
 * meio e fim. Nada aqui decide dano.
 */

export type Pal = { hot: number; bright: number; main: number; deep: number; alt: number; ink: number };
const pals = new Map<string, Pal>();
const c1 = new THREE.Color();
const c2 = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };
/** Cinco tons de uma cor: miolo quase branco, claro, cheio, fundo e o contraponto. */
export function palette(hue: number, accent?: number): Pal {
  const key = `${hue}/${accent}`;
  const old = pals.get(key);
  if (old) return old;
  c1.set(hue).getHSL(hsl);
  const { h } = hsl;
  // Cinza continua cinza; o resto fica mais vivo que a cor da ficha.
  const s = hsl.s < 0.12 ? hsl.s : Math.min(1, hsl.s * 0.55 + 0.5);
  const tone = (dh: number, ds: number, l: number) => c1.setHSL((h + dh + 1) % 1, Math.min(1, s * ds), l).getHex();
  const made: Pal = {
    hot: tone(0, 0.9, 0.93), bright: tone(0.02, 1, 0.7), main: tone(0, 1, 0.53), deep: tone(-0.035, 1, 0.33),
    alt: accent ?? tone(0.09, 1, 0.58), ink: tone(-0.03, 0.8, 0.007),
  };
  pals.set(key, made);
  return made;
}

/** Fumaça de explosão: poeira escura com um resto da cor do golpe. */
export const dusk = (pal: Pal) => c1.set(0x2b2730).lerp(c2.set(pal.deep), 0.09).getHex();

const NOISE = `
float h11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const OUT = `
  #include <colorspace_fragment>
`;

const SPIKE_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform float uT; varying vec2 v; varying vec3 vC; varying float vS; varying float vA; varying float vU;
void main() {
  float u = (uT - i0.w) / i1.w;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float len = i3.x; float mode = i3.w; float head; float tail; float w = i3.y;
  if (mode < 0.5) {
    // Rajada: abre num estalo, segura um instante, e a base corre atrás da ponta.
    head = len * (1.0 - pow(1.0 - min(1.0, u * 2.6), 4.0)) + len * 0.12 * u; tail = len * pow(u, 1.7) * 1.05; w *= 1.0 - pow(u, 3.0);
  } else if (mode < 1.5) {
    // Carga: as linhas vêm de fora e entram.
    float k = 1.0 - u * u; tail = len * k * 0.9; head = tail + len * 0.5 * sin(u * 3.1416) + 0.02; w *= sin(u * 3.1416);
  } else {
    // Subida contínua, para auras e colunas.
    tail = len * u * 1.3; head = tail + len * (0.55 - 0.35 * u); w *= sin(min(1.0, u * 1.15) * 3.1416 * 0.94);
  }
  tail = min(tail, head - 0.01);
  vec3 at = i0.xyz + i1.xyz * (i3.z + mix(tail, head, uv.y));
  vec4 mv = viewMatrix * vec4(at, 1.0);
  vec3 dir = mat3(viewMatrix) * i1.xyz; vec3 side = cross(dir, mv.xyz); float sl = length(side);
  side = sl > 0.0001 ? side / sl : vec3(1.0, 0.0, 0.0);
  mv.xyz += side * (uv.x - 0.5) * 2.0 * w * 1.9;
  v = vec2(uv.x * 2.0 - 1.0, uv.y); vC = i2.rgb; vS = i2.w; vU = u;
  // Some colado à lente, para um efeito nunca tapar a tela.
  vA = smoothstep(0.8, 3.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const SPIKE_F = `
varying vec2 v; varying vec3 vC; varying float vS; varying float vA; varying float vU;
${NOISE}
void main() {
  // Lança pintada: gorda perto da base, ponta fina, cortada em fios.
  float body = pow(sin(pow(v.y, 0.62) * 3.1416), 0.75); float x = abs(v.x) * 1.9;
  float edge = body - x; float fil = n2(vec2(v.x * 9.0 + vS * 31.0, v.y * 2.2 + vS * 7.0));
  float ink = smoothstep(0.0, 0.16, edge - fil * (0.25 + 0.55 * v.y));
  float core = smoothstep(0.34, 0.8, edge - fil * 0.25) * (1.0 - v.y * 0.55);
  float halo = exp(-x * 2.6) * body * 0.13;
  float a = (ink * 0.95 + halo) * vA * (1.0 - smoothstep(0.82, 1.0, vU)); if (a < 0.008) discard;
  vec3 c = mix(vC * (0.62 + 0.55 * fil), vec3(1.0), core * 0.5);
  gl_FragColor = vec4(c, 1.0);${OUT}
  gl_FragColor = vec4(gl_FragColor.rgb * a, ink * vA * 0.9);
}`;

const SWOOSH_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3; attribute vec4 i4; attribute vec4 i5;
uniform float uT; varying vec2 v; varying vec3 vC; varying vec3 vD; varying float vS; varying float vA; varying float vU; varying float vM; varying float vR;
vec3 turn(vec4 q, vec3 p) { return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
vec3 path(float x, float grow) {
  float a = i2.w + i2.z * x; float r = i2.x * mix(1.0, i5.y, x) * grow;
  return vec3(sin(a) * r, i5.x * x, cos(a) * r);
}
void main() {
  float u = (uT - i0.w) / i3.w;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float e = 1.0 - pow(1.0 - u, 3.0); float grow = mix(i5.w, 1.0, e); float x = uv.x;
  vec3 p = path(x, grow); vec3 q = path(x + 0.01, grow);
  float w = i2.y * (0.35 + 0.65 * min(1.0, grow));
  if (i5.z < 0.5) p += normalize(vec3(p.x, 0.0, p.z) + vec3(0.0001)) * (uv.y - 1.0) * w;
  else if (i5.z < 1.5) p.y += (uv.y - 0.5) * w;
  vec3 world = i0.xyz + turn(i1, p); vec4 mv = viewMatrix * vec4(world, 1.0);
  if (i5.z > 1.5) {
    vec3 along = mat3(viewMatrix) * turn(i1, q - p); vec3 side = cross(along, mv.xyz); float l = length(side);
    mv.xyz += (l > 0.00001 ? side / l : vec3(0.0, 1.0, 0.0)) * (uv.y - 0.5) * w;
  }
  v = uv; vC = i3.rgb; vD = i4.rgb; vS = i4.w; vU = u; vM = i5.z; vR = abs(i2.z) >= 6.28 && i5.w < 0.99 ? 1.0 : 0.0;
  vA = smoothstep(0.8, 3.0, -mv.z); gl_Position = projectionMatrix * mv;
}`;
const SWOOSH_F = `
varying vec2 v; varying vec3 vC; varying vec3 vD; varying float vS; varying float vA; varying float vU; varying float vM; varying float vR;
${NOISE}
void main() {
  float across = vM < 0.5 ? v.y : 1.0 - abs(v.y - 0.5) * 2.0;
  // Fios longos no sentido do corte, como pincel seco.
  float fil = n2(vec2(v.y * 17.0 + vS * 13.0, v.x * 3.2 - vU * 1.5)) * 0.62 + n2(vec2(v.y * 46.0 + vS * 5.0, v.x * 6.0)) * 0.38;
  float along; float gone;
  if (vR > 0.5) { along = 1.0; gone = 1.0 - smoothstep(0.35, 1.0, vU); }
  else {
    float head = min(1.0, vU * 3.4) * 1.02; float tail = max(0.0, (vU - 0.22) * 1.32);
    along = smoothstep(tail, tail + 0.3, v.x) * smoothstep(head, head - 0.05, v.x) * smoothstep(1.0, 0.93, v.x); gone = 1.0 - smoothstep(0.7, 1.0, vU);
  }
  float cut = mix(0.98, 0.18, along * gone) - 0.16 * across;
  float ink = smoothstep(cut, cut + 0.13, fil * (0.35 + 0.95 * pow(across, 0.8))) * smoothstep(0.0, 0.12, across) * along;
  if (vM < 0.5) ink *= smoothstep(1.0, 0.985, v.y);
  float hot = vM < 0.5 ? smoothstep(0.72, 0.97, v.y) : smoothstep(0.55, 1.0, across);
  float halo = across * across * along * gone * 0.16;
  float a = (ink * min(1.0, gone * 1.4) + halo) * vA; if (a < 0.008) discard;
  vec3 c = mix(mix(vD, vC, smoothstep(0.15, 0.75, across + fil * 0.25)), vec3(1.0), hot * 0.7 * smoothstep(0.35, 0.8, fil + 0.2));
  gl_FragColor = vec4(c, 1.0);${OUT}
  gl_FragColor = vec4(gl_FragColor.rgb * a, ink * vA * gone * 0.85);
}`;

const BOLT_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform float uT; varying vec2 v; varying vec3 vC; varying float vA; varying float vU;
${NOISE}
vec3 at(float k, float n, float beat) {
  float s = i2.w * 57.0 + k * 13.7 + beat * 7.9; float amp = i3.y * distance(i0.xyz, i1.xyz) * sin(k / n * 3.1416);
  return mix(i0.xyz, i1.xyz, k / n) + (vec3(h11(s), h11(s + 1.7), h11(s + 3.1)) - 0.5) * 2.0 * amp;
}
void main() {
  float u = (uT - i0.w) / i1.w;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float n = 13.0; float k = floor(uv.y * n + 0.5); float beat = floor(uT * i3.z);
  vec3 p = at(k, n, beat); vec3 a = at(max(0.0, k - 1.0), n, beat); vec3 b = at(min(n, k + 1.0), n, beat);
  vec4 mv = viewMatrix * vec4(p, 1.0); vec3 side = cross(mat3(viewMatrix) * (b - a), mv.xyz); float l = length(side);
  mv.xyz += (l > 0.00001 ? side / l : vec3(1.0, 0.0, 0.0)) * (uv.x - 0.5) * 2.0 * i3.x * 3.4 * (1.0 - 0.5 * uv.y * i3.w);
  v = uv; vC = i2.rgb; vU = u; vA = smoothstep(0.8, 3.0, -mv.z); gl_Position = projectionMatrix * mv;
}`;
const BOLT_F = `
varying vec2 v; varying vec3 vC; varying float vA; varying float vU;
void main() {
  float x = abs(v.x - 0.5) * 2.0; float core = 1.0 - smoothstep(0.13, 0.24, x); float halo = pow(max(0.0, 1.0 - x), 3.0) * 0.6;
  float a = (core + halo) * vA * (1.0 - vU * vU); if (a < 0.008) discard;
  gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.85), 1.0);${OUT}
  gl_FragColor = vec4(gl_FragColor.rgb * a, core * vA * (1.0 - vU) * 0.7);
}`;

/** Desenhos deitados no chão. */
export const Floor = { Web: 0, Seal: 1, Shock: 2, Ink: 3, Rays: 4 } as const;
export type Floor = (typeof Floor)[keyof typeof Floor];
const FLOOR_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform float uT; varying vec2 v; varying vec3 vC; varying vec3 vD; varying float vS; varying float vA; varying float vU; varying float vM; varying float vT;
void main() {
  float u = (uT - i0.w) / i1.y;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = sin(i2.w); float c = cos(i2.w); v = position.xz; vec3 p = vec3(position.x * c - position.z * s, 0.0, position.x * s + position.z * c) * i1.x;
  // De pé: o mesmo selo vira um portal atrás de quem conjura.
  if (i3.w > 0.5) p = vec3(position.x * cos(i2.w), position.z, position.x * sin(i2.w)) * i1.x;
  vec4 mv = viewMatrix * vec4(i0.xyz + p, 1.0);
  vC = i2.rgb; vD = i3.rgb; vS = i1.z; vM = i1.w; vU = u; vT = uT - i0.w; vA = smoothstep(0.6, 2.2, -mv.z); gl_Position = projectionMatrix * mv;
}`;
const FLOOR_F = `
varying vec2 v; varying vec3 vC; varying vec3 vD; varying float vS; varying float vA; varying float vU; varying float vM; varying float vT;
${NOISE}
vec2 h22(vec2 p) { return vec2(h21(p + vS), h21(p + vS + 17.3)); }
float web(vec2 p) {
  vec2 g = floor(p); vec2 f = fract(p); float a = 8.0; float b = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(i, j); float d = length(o + h22(g + o) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
}
float line(float d, float at, float w) { return smoothstep(w, 0.0, abs(d - at)); }
void main() {
  float r = length(v); if (r > 1.0) discard; float th = atan(v.y, v.x); float a = 0.0; float hot = 0.0; float ink = 0.0;
  if (vM < 0.5) {
    // Fendas acesas: correm do centro para fora e esfriam de fora para dentro.
    float open = min(1.0, vU * 7.0); vec2 p = v * 4.3 + (vec2(n2(v * 5.0 + vS), n2(v * 5.0 - vS)) - 0.5) * 1.1;
    float w = web(p); float w2 = web(p * 2.3 + 5.0); float cool = 1.0 - smoothstep(0.25, 1.0, vU);
    float reach = smoothstep(open, open - 0.25, r + n2(vec2(th * 4.0, vS)) * 0.22);
    float px = length(fwidth(v)) * 4.3; float k = smoothstep(max(px * 1.1, 0.10 * (1.2 - r) + 0.015), 0.0, w) + smoothstep(0.05 + px, 0.0, w2) * 0.45 * smoothstep(0.16, 0.05, px) * step(r, 0.62);
    a = (k * (1.15 - 0.5 * r) + exp(-w * 7.0) * 0.28 * (1.0 - r)) * reach * cool; hot = k * cool * (1.0 - r * 0.6); ink = k * reach * cool;
    a += exp(-r * 5.0) * 0.5 * cool * cool;
  } else if (vM < 1.5) {
    float spin = vT * 0.55; float s = th + spin; float t = th - spin * 1.4; float w = 0.011;
    a = line(r, 0.96, w * 1.6) + line(r, 0.90, w) + line(r, 0.66, w) + line(r, 0.62, w * 0.7) + line(r, 0.30, w);
    float id = floor(s * 24.0 / 6.2832); float cell = fract(s * 24.0 / 6.2832);
    a += step(0.22, cell) * step(cell, 0.78) * step(0.42, h21(floor(vec2(cell * 5.0 + id * 9.0, r * 46.0)) + vS)) * step(0.70, r) * step(r, 0.86) * 0.9;
    for (int i = 0; i < 4; i++) {
      float k = float(i) * 1.5708; float k1 = k - spin * 1.4; float k2 = k + 0.7854 + spin * 1.1;
      a += (line(dot(v, vec2(cos(k1), sin(k1))), 0.44, w * 0.9) + line(dot(v, vec2(cos(k2), sin(k2))), 0.44, w * 0.9)) * step(r, 0.63);
    }
    vec2 orb = vec2(cos(floor(t / 0.7854 + 0.5) * 0.7854), sin(floor(t / 0.7854 + 0.5) * 0.7854)) * 0.48; vec2 q = vec2(cos(t), sin(t)) * r; a += line(length(q - orb), 0.065, w);
    float show = smoothstep(0.0, 0.12, vU) * (1.0 - smoothstep(0.78, 1.0, vU)); float sweep = step(r, vU * 9.0);
    ink = clamp(a, 0.0, 1.0) * show * sweep; a = (a + (0.10 + 0.14 * exp(-r * 3.0))) * show * sweep; hot = a * 0.45;
  } else if (vM < 2.5) {
    float at = 0.15 + 0.82 * (1.0 - pow(1.0 - vU, 3.0)); float rough = n2(vec2(th * 6.0 + vS, vU * 3.0)) * 0.12; float d = at - r - rough * 0.5;
    float fil = n2(vec2(th * 26.0 + vS, r * 3.0)); a = smoothstep(0.0, 0.03, d) * smoothstep(0.34 * (1.1 - vU), 0.0, d) * (0.45 + fil); hot = smoothstep(0.08, 0.0, d) * step(0.0, d);
    a *= 1.0 - vU * vU; ink = a;
  } else if (vM < 3.5) {
    float rim = 0.58 + 0.38 * pow(n2(vec2(th * 5.0 + vS * 3.0, 1.0)), 1.5) + 0.1 * n2(vec2(th * 17.0, vS)); a = smoothstep(rim, rim - 0.08, r) * 0.0; ink = smoothstep(rim, rim - 0.1, r) * 0.72 * (1.0 - smoothstep(0.55, 1.0, vU)) * min(1.0, vU * 12.0);
    a = line(r, rim, 0.05) * 0.6 * (1.0 - smoothstep(0.1, 0.5, vU));
  } else {
    float k = floor(th * 40.0 / 6.2832); float g = h11(k + vS * 91.0); float c = abs(fract(th * 40.0 / 6.2832) - 0.5) * 2.0;
    a = smoothstep(0.75 * g, 0.55 * g, c) * step(0.35, g) * smoothstep(0.08, 0.3, r) * smoothstep(g, g * 0.55, r) * (1.0 - vU); hot = a * (1.0 - r); ink = a * 0.7;
  }
  a = clamp(a, 0.0, 1.3) * vA; ink = clamp(ink, 0.0, 1.0) * vA; if (a + ink < 0.01) discard;
  gl_FragColor = vec4(mix(mix(vD, vC, clamp(a, 0.0, 1.0)), vec3(1.0), clamp(hot, 0.0, 1.0) * 0.75), 1.0);${OUT}
  gl_FragColor = vec4(gl_FragColor.rgb * a, ink * 0.6);
}`;

/** O que sempre olha para a câmera. */
export const Puff = { Smoke: 0, Glow: 1, Flare: 2, Hole: 3, Orb: 4, Flake: 5 } as const;
export type Puff = (typeof Puff)[keyof typeof Puff];
const PUFF_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform float uT; varying vec2 v; varying vec3 vC; varying float vS; varying float vA; varying float vU; varying float vM; varying float vT;
void main() {
  float u = (uT - i0.w) / i1.w;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = uT - i0.w; float ease = 1.0 - pow(1.0 - u, 2.5); vec3 p = i0.xyz + i1.xyz * (i3.w > 4.5 ? t : ease * i1.w * 0.45);
  float size = mix(i2.x, i2.y, ease); float mode = i3.w;
  if (mode > 0.5 && mode < 2.5) size = mix(i2.x, i2.y, u);
  if (mode > 2.5 && mode < 4.5) size = i2.y * min(1.0, (1.0 - pow(1.0 - min(1.0, u * 2.2), 3.0))) * (1.0 - smoothstep(0.9, 1.0, u));
  if (mode > 4.5) { p += vec3(sin(t * 3.0 + i2.z * 40.0), 0.0, cos(t * 2.6 + i2.z * 25.0)) * 0.22; size = i2.x * (1.0 - u * u); }
  vec4 mv = viewMatrix * vec4(p, 1.0); vec2 q = position.xy; float a = i2.z * 6.2832 + (mode < 0.5 ? t * 0.4 : mode > 4.5 ? t * 5.0 : 0.0);
  if (mode < 0.5 || mode > 4.5) q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
  mv.xy += q * size; v = position.xy; vC = i3.rgb; vS = i2.z; vU = u; vM = mode; vT = t;
  // Quem está dentro da nuvem enxerga através dela: fumaça grande some mais longe da lente.
  vA = i2.w * smoothstep(max(0.8, size * 0.7), max(3.2, size * 2.6), -mv.z); gl_Position = projectionMatrix * mv;
}`;
const PUFF_F = `
varying vec2 v; varying vec3 vC; varying float vS; varying float vA; varying float vU; varying float vM; varying float vT;
${NOISE}
void main() {
  float r = length(v); float a = 0.0; float ink = 0.0; float hot = 0.0; vec3 c = vC; float th = atan(v.y, v.x);
  if (vM < 0.5) {
    float f = n2(v * 2.1 + vS * 40.0) * 0.6 + n2(v * 5.0 + vS * 11.0 + vT * 0.3) * 0.4; float d = 1.0 - r + (f - 0.5) * 0.75; float eat = vU * vU * 0.95;
    ink = smoothstep(eat, eat + 0.16, d * f * 1.8) * smoothstep(1.0, 0.8, r); float lit = step(0.45, f + v.y * 0.35 + 0.06); c = vC * (0.45 + 0.55 * lit); a = ink; ink *= 0.9;
  } else if (vM < 1.5) { a = pow(max(0.0, 1.0 - r), 2.4) * (1.0 - vU); hot = pow(max(0.0, 1.0 - r * 1.8), 2.0) * 0.9; ink = a * 0.25; }
  else if (vM < 2.5) {
    float k = 1.0 - vU; float s = 0.028 * k; a = s / (abs(v.y) + s * 0.6) * pow(max(0.0, 1.0 - abs(v.x)), 3.0) + s / (abs(v.x) + s * 0.6) * pow(max(0.0, 1.0 - abs(v.y) * 1.3), 3.0);
    vec2 d = mat2(0.7071, -0.7071, 0.7071, 0.7071) * v; a += 0.45 * (s / (abs(d.y) + s) * pow(max(0.0, 1.0 - abs(d.x) * 2.0), 3.0) + s / (abs(d.x) + s) * pow(max(0.0, 1.0 - abs(d.y) * 2.0), 3.0));
    a = min(a, 1.4) * k + pow(max(0.0, 1.0 - r * 3.0), 2.0) * k; hot = clamp(a, 0.0, 1.0); ink = a * 0.3; if (r > 1.0) a = 0.0;
  } else if (vM < 3.5) {
    // Buraco negro: disco preto, aro aceso, braços que giram e a lâmina de luz no meio.
    float R = 0.36; float swirl = th + 2.6 * log(max(r, 0.05)) + vT * 3.2; float arm = n2(vec2(swirl * 2.55, r * 3.0 + vS * 9.0)) * 0.55 + n2(vec2(swirl * 7.64, r * 6.0)) * 0.45;
    float seam = smoothstep(0.0, 0.35, abs(abs(mod(swirl + 3.1416, 6.2832) - 3.1416))); arm = mix(0.5, arm, seam);
    float fall = smoothstep(1.0, 0.42, r); a = smoothstep(0.62 - 0.35 * fall, 0.8, arm + fall * 0.35) * fall * step(R, r); float rim = exp(-abs(r - R) * 26.0); a += rim * 1.2;
    float disc = exp(-abs(v.y + v.x * 0.10) * 60.0 / (1.1 - min(1.0, abs(v.x)))) * smoothstep(1.0, 0.2, abs(v.x)); a += disc * 1.3; hot = clamp(rim + disc, 0.0, 1.0);
    float body = smoothstep(R + 0.01, R - 0.01, r); ink = max(body * (1.0 - min(1.0, disc)), a * 0.7); a *= mix(1.0, disc, body); c = mix(vC, vC.brg, smoothstep(0.55, 0.2, arm) * 0.5); if (r > 1.0) { a = 0.0; ink = 0.0; }
  } else if (vM < 4.5) {
    float z = sqrt(max(0.0, 1.0 - r * r * 2.2)); vec2 q = v / (0.6 + z); float f = n2(q * 4.0 + vT * vec2(0.8, -1.7) + vS) * 0.6 + n2(q * 9.0 - vT * 1.3) * 0.4; float body = smoothstep(0.675, 0.64, r);
    a = body * (0.55 + f * 0.8) + exp(-max(0.0, r - 0.62) * 9.0) * 0.6 * (1.0 - smoothstep(0.7, 1.0, r)); hot = body * smoothstep(0.5, 0.8, f) * 0.8 + smoothstep(0.08, 0.0, abs(r - 0.64)) * 0.6; ink = body * 0.85;
  } else { float d = length(vec2(v.x * 2.4 + v.y * v.y * 0.9, v.y)); a = smoothstep(1.0, 0.7, d); ink = a * 0.8; hot = smoothstep(0.4, 0.0, d) * 0.45; }
  a *= vA; ink = clamp(ink, 0.0, 1.0) * vA; if (a + ink < 0.008) discard;
  gl_FragColor = vec4(mix(c, vec3(1.0), clamp(hot, 0.0, 1.0) * 0.85), 1.0);${OUT}
  gl_FragColor = vec4(gl_FragColor.rgb * a, ink);
}`;

const ROCK_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform float uT; varying vec3 vN; varying vec3 vC; varying vec3 vP; varying float vG; varying float vU;
void main() {
  float u = (uT - i0.w) / i1.w;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = uT - i0.w; vec3 p = i0.xyz; float fall = i2.z;
  if (fall < 0.0) { float k = 1.0 - pow(1.0 - min(1.0, u * 1.6), 3.0); p += i1.xyz * k; p.y += sin(t * 2.2 + i2.w * 30.0) * 0.12 - pow(max(0.0, u - 0.75) * 4.0, 2.0) * i1.y; }
  else { p += i1.xyz * t; p.y -= 0.5 * fall * t * t; p.y = max(p.y, i0.y - 0.05 + i2.x * 0.2); }
  float a = i2.w * 40.0 + t * i2.y * (fall < 0.0 ? 0.3 : max(0.0, 1.0 - u * 0.6)); vec3 ax = normalize(vec3(sin(i2.w * 91.0), cos(i2.w * 57.0), 0.6));
  float s = sin(a); float c = cos(a); vec3 q = position * i2.x * (1.0 - smoothstep(0.8, 1.0, u)); q *= vec3(1.0, 0.6 + 0.7 * fract(i2.w * 7.0), 0.8);
  q = q * c + cross(ax, q) * s + ax * dot(ax, q) * (1.0 - c); vN = normal * c + cross(ax, normal) * s + ax * dot(ax, normal) * (1.0 - c);
  float near = -(viewMatrix * vec4(p, 1.0)).z; q *= smoothstep(1.2, 4.5, near);
  vec4 mv = viewMatrix * vec4(p + q, 1.0); vP = -mv.xyz; vC = i3.rgb; vG = i3.w; vU = u; gl_Position = projectionMatrix * mv;
}`;
const ROCK_F = `
varying vec3 vN; varying vec3 vC; varying vec3 vP; varying float vG; varying float vU; uniform vec3 uStone;
void main() {
  vec3 n = normalize(vN); float top = step(0.25, dot(n, normalize(vec3(0.3, 0.85, 0.2)))); float under = smoothstep(0.35, -0.7, n.y);
  vec3 base = mix(uStone, vC, step(1.0, vG)); vec3 c = base * (0.4 + 0.6 * top) + vC * (under * 0.85 + 0.1) * (1.0 - vU * 0.7);
  gl_FragColor = vec4(c, 1.0);${OUT}
}`;

/** Peças duras que brotam ou caem: cristal, lâmina. */
const SOLID_V = `
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3; attribute float edge;
uniform float uT; varying vec3 vN; varying vec3 vC; varying vec3 vV; varying float vE; varying float vU; varying float vS; varying vec3 vL; varying float vG;
void main() {
  float u = (uT - i0.w) / i1.w;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = uT - i0.w; vec3 y = i1.xyz; vec3 x = normalize(cross(y, abs(y.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0))); vec3 z = cross(x, y);
  float a = i3.w * 6.2832; vec3 q = position; q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz; vec3 p = i0.xyz;
  if (i2.w < 0.5) { float k = 1.0 - pow(1.0 - min(1.0, t / 0.14), 3.0); k *= 1.0 + 0.18 * exp(-t * 9.0); q *= vec3(i2.x, i2.y * k, i2.x); }
  else { float k = min(1.0, t / i2.z); p -= y * (1.0 - k * k) * i2.y * 3.2; q *= vec3(i2.x, i2.y, i2.x); }
  vec3 n = normalize(vec3(position.x, position.y * 0.25, position.z)); mat3 m = mat3(x, y, z); vL = q; vN = mat3(viewMatrix) * (m * normal);
  vec4 mv = viewMatrix * vec4(p + m * q, 1.0); vV = -mv.xyz; vC = i3.rgb; vE = edge; vU = u; vS = i3.w; vG = i2.w; gl_Position = projectionMatrix * mv;
}`;
const SOLID_F = `
varying vec3 vN; varying vec3 vC; varying vec3 vV; varying float vE; varying float vU; varying float vS; varying vec3 vL; varying float vG;
${NOISE}
void main() {
  // No fim a peça se come em cacos de luz.
  float g = n2(vL.xy * 5.0 + vS * 20.0) * 0.6 + n2(vL.zy * 9.0) * 0.4; float gone = smoothstep(0.62, 1.0, vU) * 1.05; if (g < gone) discard;
  vec3 n = normalize(vN); float face = step(0.2, n.y * 0.7 + n.x * 0.5) * 0.35 + 0.35; float rim = pow(1.0 - abs(dot(n, normalize(vV))), 2.0);
  float w = fwidth(vE) * 1.4; float line = 1.0 - smoothstep(0.03, 0.03 + w + 0.03, vE); float burn = smoothstep(gone + 0.12, gone, g) * step(0.001, gone);
  float spark = step(0.86, n2(vL.xy * 16.0 + vS * 9.0)) * 0.5;
  vec3 c = vC * (face * 1.15 + spark) + vC * rim * 0.7; c = mix(c, vec3(1.0), clamp(line * 0.6 + burn + rim * 0.2 + (vG > 0.5 ? 0.12 : 0.0), 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);${OUT}
}`;

const FAMILIES = {
  spike: [SPIKE_V, SPIKE_F, 4, 760, 13], swoosh: [SWOOSH_V, SWOOSH_F, 6, 170, 12], bolt: [BOLT_V, BOLT_F, 4, 120, 14], floor: [FLOOR_V, FLOOR_F, 4, 56, 10.5],
  puff: [PUFF_V, PUFF_F, 4, 420, 12.5], rock: [ROCK_V, ROCK_F, 4, 240, 11], crystal: [SOLID_V, SOLID_F, 4, 190, 11], blade: [SOLID_V, SOLID_F, 4, 72, 11],
} as const;
type Family = keyof typeof FAMILIES;

/** Um lote: `n` vetores de quatro números por peça, em fila circular. */
class Batch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly data: Float32Array;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private at = 0;
  private high = 0;
  private lo = Infinity;
  private hi = -1;
  private until = -1;

  constructor(scene: THREE.Scene, name: Family, base: THREE.BufferGeometry, time: { value: number }, stone: { value: THREE.Color }) {
    const [vert, frag, vecs, max, order] = FAMILIES[name];
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(base.index);
    for (const key of Object.keys(base.attributes)) geo.setAttribute(key, base.attributes[key]);
    this.stride = vecs * 4;
    this.max = max;
    this.data = new Float32Array(max * this.stride);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
    for (let i = 0; i < vecs; i++) geo.setAttribute(`i${i}`, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4));
    geo.instanceCount = 0;
    const solid = name === "rock" || name === "crystal" || name === "blade";
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms: { uT: time, uStone: stone },
      transparent: true, depthWrite: solid, side: name === "crystal" || name === "rock" ? THREE.FrontSide : THREE.DoubleSide, forceSinglePass: true,
      ...(solid ? { blending: THREE.NoBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }),
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = `Espetáculo · ${name}`;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  readonly stride: number;
  readonly max: number;

  push(until: number, v: ArrayLike<number>) {
    if (this.at >= this.max) this.at = 0;
    this.data.set(v, this.at * this.stride);
    this.lo = Math.min(this.lo, this.at);
    this.hi = Math.max(this.hi, this.at);
    this.high = Math.max(this.high, ++this.at);
    this.until = Math.max(this.until, until);
  }

  /** Verdadeiro enquanto houver peça viva ou por nascer. */
  flush(t: number) {
    const live = t < this.until;
    this.mesh.visible = live;
    if (!live) {
      this.at = this.high = 0;
      this.lo = Infinity;
      this.hi = this.until = -1;
      this.buf.clearUpdateRanges();
      return false;
    }
    if (this.hi >= 0) {
      // Soma, não troca: no quadro de impacto nada disto é desenhado, e o que nasceu ali
      // ainda espera para subir. O próprio motor esvazia a lista depois de enviar.
      this.buf.addUpdateRange(this.lo * this.stride, (this.hi - this.lo + 1) * this.stride);
      this.buf.needsUpdate = true;
      this.lo = Infinity;
      this.hi = -1;
    }
    this.mesh.geometry.instanceCount = this.high;
    return true;
  }
  clear() {
    this.until = -1;
    this.flush(0);
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function strip(n: number, along: "x" | "y") {
  const g = new THREE.BufferGeometry();
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    for (const k of [0, 1]) uv.push(...(along === "x" ? [i / n, k] : [k, i / n]));
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Faces chapadas com a distância até a aresta, para o fio de luz nas quinas. */
function faceted(rings: [number, number, number][], sides: number, rough = 0) {
  const p: number[] = [];
  const e: number[] = [];
  const at = (r: number, i: number) => {
    const a = (i / sides) * Math.PI * 2;
    // Cristal de verdade não é lápis: cada quina quebra numa altura.
    const k = rough && r < rings.length - 1 ? 1 + rough * Math.sin((i % sides) * 2.7 + r) : 1;
    return [Math.sin(a) * rings[r][0] * k, rings[r][1] + (r ? (k - 1) * 0.5 : 0), Math.cos(a) * rings[r][2] * k];
  };
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) {
    const [a, b, c, d] = [at(r, i), at(r, i + 1), at(r + 1, i), at(r + 1, i + 1)];
    const m = a.map((_, k) => (a[k] + b[k] + c[k] + d[k]) / 4);
    for (const [s, t] of [[a, b], [b, d], [d, c], [c, a]]) {
      if (Math.hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]) < 1e-5) continue;
      p.push(...s, ...t, ...m);
      // No cristal só a quina de pé acende; a do meio desenharia uma cinta.
      const flat = rough > 0 && Math.abs(s[1] - t[1]) < 0.25 ? 1 : 0;
      e.push(flat, flat, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("edge", new THREE.Float32BufferAttribute(e, 1));
  g.computeVertexNormals();
  return g;
}

function stone() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.72 + 0.4 * Math.abs(Math.sin(p.getX(i) * 7.1 + p.getY(i) * 13.7 + p.getZ(i) * 5.3));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const q1 = new THREE.Quaternion();
const e1 = new THREE.Euler(0, 0, 0, "YXZ");
const d1 = new THREE.Vector3();
const d2 = new THREE.Vector3();
const d3 = new THREE.Vector3();
type V3 = { x: number; y: number; z: number };

export class Spectacle {
  readonly scene: THREE.Scene;
  /** Fração das peças desenhadas: aparelho fraco recebe menos, nunca nada. */
  density = 1;
  /** Preferência "reduzir movimento": sem quadro de impacto nem escurecer forte. */
  calm = false;
  readonly giants: Giants;
  readonly titans: Titans;
  readonly legions: Legions;
  readonly domains: Domains;
  /** Quanto a câmera deve recuar para caber uma ult enorme, e por quanto tempo. */
  readonly lens = { want: 0, hold: 0 };
  /** Escurecer pedido agora, cor dele e onde fica o clarão. */
  readonly mood = { dim: 0, want: 0, hold: 0, tint: new THREE.Color(), focus: new THREE.Vector3(), heat: 0 };
  /** Quadro de impacto em curso. */
  readonly blow = { t: 0, cool: 0, bg: new THREE.Color(), ray: new THREE.Color(), hot: new THREE.Color(), at: new THREE.Vector3(), seed: 0 };
  private kick = 0;
  private sample: ReturnType<typeof warm> | null = null;
  private readonly time = { value: 0 };
  private readonly stoneTint = { value: new THREE.Color(0x4a4650) };
  private readonly set: Record<Family, Batch>;
  private readonly bases: THREE.BufferGeometry[] = [];
  private plays: { t: number; dur: number; run: (t: number) => void; done?: () => void }[] = [];
  private later: { t: number; run: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const quad = new THREE.PlaneGeometry(2, 2);
    const base: Record<Family, THREE.BufferGeometry> = {
      spike: strip(7, "y"), swoosh: strip(56, "x"), bolt: strip(13, "y"), floor: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), puff: quad, rock: stone(),
      crystal: faceted([[0.62, -0.12, 0.62], [1, 0.42, 1], [0, 1, 0]], 6, 0.28),
      // Lâmina de pé, ponta para +y: pomo, punho, guarda e gume.
      blade: faceted([[0.05, 0, 0.05], [0.09, 0.02, 0.09], [0.06, 0.05, 0.06], [0.06, 0.2, 0.06], [0.62, 0.215, 0.12], [0.7, 0.245, 0.12], [0.2, 0.265, 0.09], [0.23, 0.3, 0.07], [0.2, 0.86, 0.06], [0, 1, 0]], 4),
    };
    this.set = {} as Record<Family, Batch>;
    for (const name of Object.keys(FAMILIES) as Family[]) {
      this.bases.push(base[name]);
      this.set[name] = new Batch(scene, name, base[name], this.time, this.stoneTint);
    }
    this.giants = new Giants(scene);
    this.titans = new Titans(scene);
    this.legions = new Legions(scene);
    this.domains = new Domains(scene);
  }

  get now() {
    return this.time.value;
  }
  /** Quanto a cena está em efeito agora; é o que liga o brilho da tela. */
  get heat() {
    return Math.min(1, this.mood.heat);
  }
  private n(k: number) {
    return Math.max(1, Math.round(k * this.density));
  }
  private rgb(hex: number) {
    return c1.set(hex);
  }
  /** Agenda algo que depende de onde as coisas estarão. */
  wait(d: number, run: () => void) {
    if (d <= 0) run();
    else this.later.push({ t: this.time.value + d, run });
  }

  /** Move peças quadro a quadro por `dur` segundos. */
  play(dur: number, run: (t: number) => void, done?: () => void) {
    this.plays.push({ t: 0, dur, run, done });
  }

  update(dt: number) {
    this.time.value += dt;
    const t = this.time.value;
    this.plays = this.plays.filter((p) => {
      p.t += dt;
      if (p.t < p.dur) p.run(p.t);
      else p.done?.();
      return p.t < p.dur;
    });
    for (let i = 0; i < this.later.length; i++) {
      if (this.later[i].t > t) continue;
      const [it] = this.later.splice(i--, 1);
      it.run();
    }
    const m = this.mood;
    m.hold -= dt;
    if (m.hold <= 0) m.want = 0;
    m.dim += (m.want - m.dim) * (1 - Math.exp(-dt * (m.want > m.dim ? 13 : 3.4)));
    if (m.dim < 0.004) m.dim = 0;
    m.heat *= Math.exp(-dt * 1.7);
    if (m.heat < 0.02) m.heat = 0;
    this.blow.cool -= dt;
    if ((this.lens.hold -= dt) <= 0) this.lens.want = 0;
    let live = this.giants.update(dt, t) || this.later.length + this.plays.length > 0;
    live = this.titans.update(dt, t) || live;
    live = this.legions.update(t) || live;
    live = this.domains.update(dt, t) || live;
    for (const b of Object.values(this.set)) live = b.flush(t) || live;
    // Com a cena vazia o relógio volta a zero: a conta na placa perde precisão com o tempo.
    if (!live && t > 60) this.time.value = 0;
  }

  clear() {
    this.later.length = 0;
    for (const p of this.plays) p.done?.();
    this.plays = [];
    this.sample?.hide();
    for (const b of Object.values(this.set)) b.clear();
    this.giants.clear();
    this.titans.clear();
    this.legions.clear();
    this.domains.clear();
    this.lens.want = this.lens.hold = 0;
    Object.assign(this.mood, { dim: 0, want: 0, hold: 0, heat: 0 });
    this.blow.t = this.kick = 0;
  }
  dispose() {
    this.clear();
    for (const b of Object.values(this.set)) b.dispose();
    this.sample?.dispose();
    for (const g of this.bases) g.dispose();
    this.giants.dispose();
    this.titans.dispose();
    this.legions.dispose();
    this.domains.dispose();
  }

  /** Uma peça de cada, para o aparelho preparar os desenhos na abertura. */
  rehearse(x: number, y: number, z: number) {
    const pal = palette(0xffffff);
    this.spikes(x, y, z, pal, { n: 1, r: 0.01, dur: 0.05 });
    this.swoosh(x, y, z, pal, { r: 0.01, dur: 0.05 });
    this.bolt({ x, y, z }, { x, y: y + 0.01, z }, pal.main, { dur: 0.05 });
    this.floor(Floor.Web, x, y, z, 0.01, pal, 0.05);
    this.puff(Puff.Glow, x, y, z, pal.main, { s0: 0.01, s1: 0.01, dur: 0.05 });
    this.rocks(x, y, z, pal, { n: 1, size: 0.01, dur: 0.05 });
    this.crystal(x, y, z, pal.main, 0.01, 0.01, 0.05);
    this.blade(x, y, z, pal.main, 0.01, 0.05);
    this.giants.rehearse(x, y, z);
    this.titans.rehearse(pal, x, y, z);
    this.legions.rehearse(pal, x, y, z);
    this.domains.raise("lua", pal, { x, y, z, r: 0.002, yaw: 0, dur: 0.05 });
    this.domains.orb("sol", pal, x, y, z);
    this.sample ??= warm(this.scene, pal, x, y, z);
    this.wait(0.05, () => this.sample?.hide());
    for (const b of Object.values(this.set)) b.flush(this.time.value);
  }

  // ---- clima da tela

  /** Apaga o mundo em volta para o golpe acender. */
  dim(k: number, hold: number, pal: Pal, at?: V3) {
    const m = this.mood;
    if (this.calm) k *= 0.4;
    if (k < m.want && m.hold > 0) return;
    m.want = k;
    m.hold = hold;
    m.tint.set(pal.ink);
    if (at) m.focus.set(at.x, at.y + 1, at.z);
  }
  /** Pede distância: 1 enquadra um colosso inteiro. */
  wide(k: number, hold: number) {
    this.lens.want = Math.max(this.lens.want, k);
    this.lens.hold = Math.max(this.lens.hold, hold);
  }
  glow(k: number) {
    this.mood.heat = Math.min(1.4, this.mood.heat + k);
  }
  /**
   * Quadro de impacto: por menos de um décimo de segundo a cena vira tinta.
   * Nunca dois em menos de 1,2 s, para não piscar a tela em sequência.
   */
  impact(at: V3, pal: Pal, dur = 0.085) {
    const b = this.blow;
    if (this.calm || b.cool > 0) return false;
    b.cool = 1.2;
    b.t = dur;
    b.at.set(at.x, at.y + 1, at.z);
    b.bg.set(pal.ink);
    b.ray.set(pal.main);
    b.hot.set(pal.hot);
    b.seed = Math.random() * 50;
    this.kick = 1;
    return true;
  }
  /** O empurrão de câmera que o último impacto pediu, uma vez só. */
  takeKick() {
    const k = this.kick;
    this.kick = 0;
    return k;
  }

  // ---- peças

  /** Rajada de espinhos de luz. `up` é a inclinação mínima; `dir` fecha o leque num rumo. */
  spikes(x: number, y: number, z: number, pal: Pal, o: { n?: number; r?: number; w?: number; dur?: number; d?: number; up?: number; dir?: V3; spread?: number; mode?: 0 | 1 | 2; gap?: number; area?: number; tint?: number } = {}) {
    const { r = 3, dur = 0.5, d = 0, up = 0.05, spread = 0.5, mode = 0, gap = 0.1, area = 0 } = o;
    const n = this.n(o.n ?? 26);
    const t0 = this.time.value + d;
    if (o.dir) {
      d1.set(o.dir.x, o.dir.y, o.dir.z).normalize();
      d2.set(d1.y, d1.z, -d1.x).cross(d1).normalize();
      d3.crossVectors(d1, d2);
    }
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random()) * 2.39996;
      let ux: number, uy: number, uz: number;
      if (o.dir) {
        const k = Math.sqrt(Math.random()) * spread;
        const c = Math.cos(a) * k, s = Math.sin(a) * k;
        ux = d1.x + d2.x * c + d3.x * s;
        uy = d1.y + d2.y * c + d3.y * s;
        uz = d1.z + d2.z * c + d3.z * s;
      } else {
        uy = up >= 1 ? 1 : up + Math.random() * (1 - up);
        const h = Math.sqrt(Math.max(0, 1 - uy * uy));
        ux = Math.sin(a) * h;
        uz = Math.cos(a) * h;
      }
      const l = Math.hypot(ux, uy, uz) || 1;
      const p = Math.random();
      const hex = o.tint ?? (p < 0.42 ? pal.main : p < 0.66 ? pal.bright : p < 0.82 ? pal.hot : p < 0.93 ? pal.alt : pal.deep);
      const len = r * rnd(0.45, 1.15) * (i % 5 === 0 ? 1.35 : 1);
      const life = dur * rnd(0.72, 1.15);
      const wide = (o.w ?? r * 0.035 + 0.03) * rnd(0.35, 1.3);
      const ang = Math.random() * TAU, far = Math.sqrt(Math.random()) * area;
      const c = this.rgb(hex);
      const born = t0 + Math.random() * (mode ? dur * 0.6 : 0.03);
      this.set.spike.push(born + life, [x + Math.sin(ang) * far, y, z + Math.cos(ang) * far, born, ux / l, uy / l, uz / l, life, c.r, c.g, c.b, Math.random(), len, wide, gap, mode]);
    }
    this.glow(0.12 + Math.min(0.5, r * 0.05));
  }

  /**
   * Rastro pintado num arco. `yaw` 0 olha para -z, `tilt` deita ou levanta o plano.
   * `kind`: 0 lâmina no plano, 1 parede (hélice e anel de pé), 2 fita que olha para a câmera.
   */
  swoosh(x: number, y: number, z: number, pal: Pal, o: { r?: number; w?: number; sweep?: number; from?: number; yaw?: number; tilt?: number; pitch?: number; dur?: number; d?: number; rise?: number; end?: number; kind?: 0 | 1 | 2; grow?: number; hue?: number; back?: number } = {}) {
    const { r = 2.4, sweep = Math.PI, dur = 0.34, d = 0, kind = 0 } = o;
    const w = o.w ?? r * 0.4;
    q1.setFromEuler(e1.set(o.pitch ?? 0, (o.yaw ?? 0) + Math.PI, o.tilt ?? 0));
    const t0 = this.time.value + d;
    const a = this.rgb(o.hue ?? pal.main);
    const row = [x, y, z, t0, q1.x, q1.y, q1.z, q1.w, r, w, sweep, o.from ?? -sweep / 2, a.r, a.g, a.b, dur];
    const b = this.rgb(o.back ?? pal.deep);
    row.push(b.r, b.g, b.b, Math.random(), o.rise ?? 0, o.end ?? 1, kind, o.grow ?? 1);
    this.set.swoosh.push(t0 + dur, row);
    this.glow(0.06);
  }

  /** Anel de choque no ar. */
  halo(x: number, y: number, z: number, r: number, pal: Pal, dur = 0.5, d = 0, tilt = 0, w = 0) {
    this.swoosh(x, y, z, pal, { r, w: w || Math.min(0.42, 0.07 + r * 0.035), sweep: TAU, kind: 2, grow: 0.2, dur, d, tilt, yaw: Math.random() * TAU, hue: pal.bright });
  }

  bolt(a: V3, b: V3, hue: number, o: { w?: number; jag?: number; dur?: number; d?: number; beat?: number } = {}) {
    const { w = 0.07, jag = 0.07, dur = 0.28, d = 0, beat = 20 } = o;
    const t0 = this.time.value + d;
    const c = this.rgb(hue);
    this.set.bolt.push(t0 + dur, [a.x, a.y, a.z, t0, b.x, b.y, b.z, dur, c.r, c.g, c.b, Math.random(), w, jag, beat, 1]);
    this.glow(0.05);
  }
  /** Raio do céu com galhos. */
  thunder(x: number, y: number, z: number, pal: Pal, o: { h?: number; w?: number; d?: number; dur?: number; n?: number } = {}) {
    const { h = 13, w = 0.13, d = 0, dur = 0.34, n = 3 } = o;
    const top = { x: x + rnd(-2, 2), y: y + h, z: z + rnd(-2, 2) };
    this.bolt(top, { x, y, z }, pal.bright, { w, jag: 0.06, dur, d });
    for (let i = 0; i < this.n(n); i++) {
      const k = rnd(0.25, 0.8);
      const a = { x: top.x + (x - top.x) * k, y: top.y + (y - top.y) * k, z: top.z + (z - top.z) * k };
      this.bolt(a, { x: a.x + rnd(-3, 3), y: a.y - rnd(1, 3), z: a.z + rnd(-3, 3) }, pal.main, { w: w * 0.45, jag: 0.12, dur: dur * 0.8, d });
    }
    this.puff(Puff.Flare, x, y + 0.4, z, pal.bright, { s0: 1.6, s1: 2.6, dur: 0.22, d });
  }
  /** Faíscas elétricas rentes ao chão, em volta de um ponto. */
  arcs(x: number, y: number, z: number, r: number, pal: Pal, n = 6, o: { d?: number; dur?: number; up?: number } = {}) {
    for (let i = 0; i < this.n(n); i++) {
      const a = Math.random() * TAU, k = rnd(0.55, 1.1) * r;
      this.bolt({ x: x + Math.sin(a) * r * 0.2, y: y + rnd(0.1, 0.8) + (o.up ?? 0), z: z + Math.cos(a) * r * 0.2 }, { x: x + Math.sin(a) * k, y: y + rnd(0.05, 0.5) + (o.up ?? 0) * Math.random(), z: z + Math.cos(a) * k }, i % 3 ? pal.bright : pal.alt, { w: 0.035, jag: 0.14, dur: rnd(0.18, 0.4), d: (o.d ?? 0) + Math.random() * (o.dur ?? 0.15) });
    }
  }

  floor(kind: Floor, x: number, y: number, z: number, r: number, pal: Pal, dur = 1, d = 0, yaw?: number, stand = false) {
    const t0 = this.time.value + d;
    const c = this.rgb(kind === Floor.Ink ? pal.deep : pal.main);
    const row = [x, y + (stand ? 0 : 0.07 + Math.random() * 0.03), z, t0, r, dur, Math.random() * 40, kind, c.r, c.g, c.b, yaw ?? (kind === Floor.Seal ? 0 : Math.random() * TAU)];
    const b = this.rgb(kind === Floor.Ink ? pal.ink : pal.deep);
    row.push(b.r, b.g, b.b, stand ? 1 : 0);
    this.set.floor.push(t0 + dur, row);
  }

  puff(kind: Puff, x: number, y: number, z: number, hue: number, o: { s0?: number; s1?: number; dur?: number; d?: number; vx?: number; vy?: number; vz?: number; a?: number } = {}) {
    const { s0 = 0.5, s1 = 1.4, dur = 0.8, d = 0 } = o;
    const t0 = this.time.value + d;
    const c = this.rgb(hue);
    this.set.puff.push(t0 + dur, [x, y, z, t0, o.vx ?? 0, o.vy ?? 0, o.vz ?? 0, dur, s0, s1, Math.random(), o.a ?? 1, c.r, c.g, c.b, kind]);
    if (kind === Puff.Hole || kind === Puff.Orb) this.glow(0.5);
  }
  /** Fumaça rente ao chão, empurrada para fora. */
  smoke(x: number, y: number, z: number, r: number, hue: number, n = 10, o: { d?: number; dur?: number; up?: number; a?: number } = {}) {
    for (let i = 0; i < this.n(n); i++) {
      const a = (i + Math.random()) * 2.4, k = rnd(0.2, 0.75) * r, v = r * rnd(0.5, 1.3);
      this.puff(Puff.Smoke, x + Math.sin(a) * k, y + rnd(0.15, 0.6), z + Math.cos(a) * k, hue, { s0: r * 0.14 + 0.2, s1: r * rnd(0.22, 0.4) + 0.4, dur: (o.dur ?? 1.1) * rnd(0.7, 1.2), d: o.d, vx: Math.sin(a) * v, vy: (o.up ?? 0.7) * rnd(0.4, 1.4), vz: Math.cos(a) * v, a: o.a ?? 0.8 });
    }
  }
  /** Folha, pétala, brasa ou floco solto no ar. */
  flakes(x: number, y: number, z: number, r: number, hues: number[], n = 24, o: { up?: number; dur?: number; d?: number; size?: number; out?: number } = {}) {
    for (let i = 0; i < this.n(n); i++) {
      const a = Math.random() * TAU, k = Math.sqrt(Math.random()) * r, out = o.out ?? 0.8;
      this.puff(Puff.Flake, x + Math.sin(a) * k, y + Math.random() * 1.6, z + Math.cos(a) * k, hues[i % hues.length], { s0: (o.size ?? 0.11) * rnd(0.6, 1.5), dur: (o.dur ?? 1.6) * rnd(0.6, 1.2), d: (o.d ?? 0) + Math.random() * 0.25, vx: Math.sin(a) * out, vy: (o.up ?? 0.9) * rnd(0.3, 1.3), vz: Math.cos(a) * out });
    }
  }

  /** Pedras: `lift` flutua, o resto explode e cai. */
  rocks(x: number, y: number, z: number, pal: Pal, o: { n?: number; r?: number; size?: number; v?: number; up?: number; dur?: number; d?: number; lift?: number; own?: boolean } = {}) {
    const { r = 1, size = 0.16, v = 4, up = 6, dur = 1.1, d = 0 } = o;
    const c = this.rgb(pal.main);
    for (let i = 0; i < this.n(o.n ?? 14); i++) {
      const a = Math.random() * TAU, k = Math.sqrt(Math.random()) * r, t0 = this.time.value + d + Math.random() * (o.lift ? 0.3 : 0.05), life = dur * rnd(0.7, 1.15);
      const s = o.lift ? 0.25 : rnd(0.4, 1.2) * v;
      this.set.rock.push(t0 + life, [x + Math.sin(a) * k, y + 0.1, z + Math.cos(a) * k, t0, Math.sin(a) * s, o.lift ? o.lift * rnd(0.35, 1) : up * rnd(0.5, 1.2), Math.cos(a) * s, life, size * rnd(0.4, 1.6), rnd(4, 14), o.lift ? -1 : 15, Math.random(), c.r, c.g, c.b, o.own ? 1 : 0.5]);
    }
  }

  crystal(x: number, y: number, z: number, hue: number, r: number, h: number, dur = 1.1, o: { d?: number; lean?: V3 } = {}) {
    const t0 = this.time.value + (o.d ?? 0);
    const c = this.rgb(hue);
    const l = o.lean ?? { x: 0, y: 1, z: 0 };
    const k = Math.hypot(l.x, l.y, l.z) || 1;
    this.set.crystal.push(t0 + dur, [x, y, z, t0, l.x / k, l.y / k, l.z / k, dur, r, h, 0, 0, c.r, c.g, c.b, Math.random()]);
    this.glow(0.02);
  }
  /** Moita de cristais: um grande no meio e os menores abrindo em volta. */
  cluster(x: number, y: number, z: number, r: number, pal: Pal, o: { h?: number; n?: number; dur?: number; d?: number; hub?: boolean } = {}) {
    const n = this.n(o.n ?? 12), h = o.h ?? 1 + r * 0.6;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + Math.random() * 0.5, k = i === 0 && o.hub !== false ? 0 : Math.sqrt((i + 0.6) / n), s = 1 - k * 0.55;
      // Sem o do meio, ninguém que esteja no centro fica dentro de um cristal.
      const out = o.hub === false ? Math.max(1.3, k * r * 0.85) : k * r * 0.85;
      this.crystal(x + Math.sin(a) * out, y - 0.1, z + Math.cos(a) * out, i % 3 ? pal.main : pal.bright, (0.13 + h * 0.055) * s * rnd(0.8, 1.3), h * s * rnd(0.7, 1.15), (o.dur ?? 1.2) * rnd(0.85, 1.1), { d: (o.d ?? 0) + k * 0.12, lean: { x: Math.sin(a) * k * 0.75, y: 1, z: Math.cos(a) * k * 0.75 } });
    }
  }
  /** Espada de luz que cai e crava, ou que voa em `dir`. */
  blade(x: number, y: number, z: number, hue: number, size: number, dur = 1, o: { d?: number; dir?: V3; fly?: number } = {}) {
    const t0 = this.time.value + (o.d ?? 0);
    const c = this.rgb(hue);
    const v = o.dir ?? { x: 0, y: -1, z: 0 };
    const l = Math.hypot(v.x, v.y, v.z) || 1;
    // A geometria aponta para +y a partir do pomo: recua para a ponta tocar o alvo.
    this.set.blade.push(t0 + dur, [x - (v.x / l) * size * 0.86, y - (v.y / l) * size * 0.86, z - (v.z / l) * size * 0.86, t0, v.x / l, v.y / l, v.z / l, dur, size * 0.34, size, o.fly ?? 0.16, 1, c.r, c.g, c.b, Math.random() < 0.5 ? 0 : 0.25]);
    this.glow(0.06);
  }

  // ---- conjuntos prontos

  /** Estrela curta de um acerto. */
  hit(x: number, y: number, z: number, pal: Pal, k = 1, dir?: V3) {
    this.spikes(x, y, z, pal, { n: 7 + k * 4, r: 0.8 + k * 0.7, w: 0.05 + k * 0.02, dur: 0.24, up: -1, gap: 0.05 });
    if (dir) this.spikes(x, y, z, pal, { n: 5 + k * 2, r: 1.2 + k * 0.9, w: 0.05, dur: 0.28, dir, spread: 0.45 });
    this.puff(Puff.Flare, x, y, z, pal.bright, { s0: 0.7 + k * 0.4, s1: 1.1 + k * 0.6, dur: 0.16 });
  }

  /** Energia entrando em quem conjura. */
  charge(x: number, y: number, z: number, r: number, pal: Pal, dur = 0.6) {
    this.spikes(x, y + 1, z, pal, { n: 22, r: r * 1.5, w: 0.035, dur: dur * 0.6, up: -0.5, mode: 1, gap: 0.2 });
    this.spikes(x, y, z, pal, { n: 16, r: 1.9, w: 0.05, dur: dur * 0.7, up: 1, mode: 2, area: r * 0.45 });
    this.floor(Floor.Web, x, y, z, r, pal, dur * 1.7);
    this.arcs(x, y, z, r, pal, 5, { dur });
    this.rocks(x, y, z, pal, { n: 7, r: r * 0.7, size: 0.1, lift: 1.7, dur: dur * 1.5 });
    this.puff(Puff.Glow, x, y + 1, z, pal.main, { s0: r * 0.9, s1: r * 1.6, dur, a: 0.55 });
  }

  /** Explosão no chão, a peça central de quase todo impacto. */
  blast(x: number, y: number, z: number, r: number, pal: Pal, o: { d?: number; k?: number; web?: boolean; rock?: boolean; smoke?: boolean; up?: number } = {}) {
    const { d = 0, k = 1 } = o;
    this.puff(Puff.Glow, x, y + 0.6, z, pal.main, { s0: r * 1.1, s1: r * 1.9, dur: 0.34, d, a: 0.85 });
    this.puff(Puff.Flare, x, y + 0.7, z, pal.bright, { s0: r * 0.9, s1: r * 1.7, dur: 0.24, d });
    this.spikes(x, y + 0.05, z, pal, { n: 20 + 14 * k, r: r * (1 + 0.35 * k), w: 0.05 + r * 0.032, dur: 0.46 + 0.1 * k, d, up: o.up ?? 0.12 });
    this.spikes(x, y + 0.1, z, pal, { n: 10 + 6 * k, r: r * 1.5, w: 0.03 + r * 0.01, dur: 0.6, d: d + 0.05, up: 0.02 });
    this.floor(Floor.Shock, x, y, z, r * 1.25, pal, 0.42, d);
    if (o.web !== false) this.floor(Floor.Web, x, y, z, r * 1.15, pal, 1.3 + 0.3 * k, d);
    if (o.rock !== false) this.rocks(x, y, z, pal, { n: 8 + 7 * k, r: r * 0.5, size: 0.08 + r * 0.032, v: 1.5 + r * 1.1, up: 4 + r * 0.8, d });
    if (o.smoke !== false) this.smoke(x, y, z, r, dusk(pal), 5 + 4 * k, { d: d + 0.03 });
  }

  /** Coluna de luz pintada, com a luz correndo para cima. */
  column(x: number, y: number, z: number, r: number, h: number, pal: Pal, dur = 0.7, d = 0) {
    this.spikes(x, y - 0.3, z, pal, { n: 20, r: h, w: r * 0.24, dur: dur * 0.75, d, up: 1, area: r * 0.55 });
    this.spikes(x, y, z, pal, { n: 16, r: h * 0.6, w: r * 0.09, dur: dur * 0.6, d, up: 1, mode: 2, area: r });
    for (let i = 0; i < 3; i++) this.halo(x, y + h * (0.12 + i * 0.2), z, r * (1.5 + i * 0.35), pal, 0.5, d + 0.05 + i * 0.06);
  }

  /** Espiral que sobe em volta de um ponto. */
  helix(x: number, y: number, z: number, r: number, h: number, pal: Pal, o: { turns?: number; n?: number; w?: number; dur?: number; d?: number; end?: number; spin?: 1 | -1 } = {}) {
    const n = o.n ?? 3;
    for (let i = 0; i < n; i++) this.swoosh(x, y, z, pal, { r: r * (1 - i * 0.1), w: o.w ?? r * 0.24, sweep: TAU * (o.turns ?? 2) * (o.spin ?? 1), from: (i / n) * TAU, rise: h * (1 - i * 0.12), end: o.end ?? 1.3, kind: 1, dur: o.dur ?? 0.9, d: (o.d ?? 0) + i * 0.06, hue: i % 2 ? pal.alt : pal.main });
  }

  /** Fogo, gelo, raio e companhia por cima de uma explosão. */
  flourish(el: El, x: number, y: number, z: number, r: number, pal: Pal, d = 0) {
    switch (el) {
      case "fogo":
        this.spikes(x, y, z, pal, { n: 16, r: r * 0.9, w: 0.11 + r * 0.03, dur: 0.8, d, up: 0.8, mode: 2, area: r * 0.7 });
        this.flakes(x, y, z, r, [pal.bright, pal.main, pal.alt], 18, { up: 2.4, d, size: 0.08 });
        break;
      case "gelo":
        this.cluster(x, y, z, r, pal, { d, hub: false });
        this.flakes(x, y, z, r, [pal.hot, pal.bright], 14, { up: 0.8, d, size: 0.07 });
        break;
      case "raio":
        this.thunder(x, y, z, pal, { d });
        this.arcs(x, y, z, r * 1.2, pal, 9, { d, dur: 0.4 });
        break;
      case "terra":
        this.rocks(x, y, z, pal, { n: 12, r: r * 0.8, size: 0.14 + r * 0.05, v: r, up: 7, d });
        this.cluster(x, y, z, r * 0.9, { ...pal, main: 0x7d6a58, bright: 0x9a8570 }, { d, n: 9, h: 0.7 + r * 0.35, dur: 0.9, hub: false });
        break;
      case "sombra":
        this.floor(Floor.Ink, x, y, z, r * 1.2, pal, 1.2, d);
        this.spikes(x, y, z, pal, { n: 14, r: r * 1.2, w: 0.1 + r * 0.03, dur: 0.6, d, up: 0.3, tint: pal.ink });
        this.smoke(x, y, z, r * 0.9, pal.ink, 7, { d, dur: 1.5, up: 1.4 });
        break;
      case "luz":
        this.column(x, y, z, r * 0.4, 7 + r, pal, 0.75, d);
        this.floor(Floor.Rays, x, y, z, r * 1.5, pal, 0.5, d);
        this.flakes(x, y, z, r, [pal.hot, pal.bright], 14, { up: 1.8, d, size: 0.07 });
        break;
      case "sangue":
        this.floor(Floor.Ink, x, y, z, r, pal, 1.4, d);
        this.spikes(x, y, z, pal, { n: 14, r: r * 1.1, w: 0.12 + r * 0.03, dur: 0.55, d, up: 0.5 });
        this.swoosh(x, y + 0.6, z, pal, { r: r * 0.9, sweep: 5, tilt: 0.3, d, dur: 0.5, yaw: Math.random() * TAU });
        break;
      case "veneno":
        this.smoke(x, y, z, r, pal.main, 10, { d, dur: 1.7, up: 1, a: 0.6 });
        for (let i = 0; i < this.n(6); i++) this.puff(Puff.Orb, x + rnd(-r, r) * 0.6, y + 0.3, z + rnd(-r, r) * 0.6, pal.main, { s1: rnd(0.2, 0.5), dur: rnd(0.4, 0.9), d: d + Math.random() * 0.3, vy: 1.6 });
        break;
      case "natureza":
        this.cluster(x, y, z, r, { ...pal, main: 0x6d8a3c, bright: pal.main }, { d, n: 10, h: 0.8 + r * 0.5, hub: false });
        this.flakes(x, y, z, r, [pal.main, pal.bright, pal.alt], 22, { up: 1.5, d, out: 1.5 });
        break;
      case "vento":
        this.helix(x, y, z, r * 0.6, 2.2 + r * 0.5, pal, { d, dur: 0.7, turns: 1.6 });
        this.halo(x, y + 0.5, z, r * 1.2, pal, 0.45, d, 0.15);
        break;
      case "arcano":
        this.floor(Floor.Seal, x, y, z, r * 1.05, pal, 0.9, d);
        this.arcs(x, y, z, r, pal, 6, { d, dur: 0.3, up: 0.6 });
        this.halo(x, y + 1, z, r, pal, 0.5, d, 0.4);
        this.halo(x, y + 1, z, r * 0.9, pal, 0.55, d + 0.04, -0.4);
        break;
      default:
        this.halo(x, y + 0.35, z, r * 1.15, pal, 0.42, d);
        this.spikes(x, y + 0.2, z, pal, { n: 10, r: r * 0.9, w: 0.04, dur: 0.4, d, up: 0.05, tint: pal.hot });
    }
  }
}

export type El = "aço" | "fogo" | "gelo" | "raio" | "terra" | "sombra" | "luz" | "sangue" | "veneno" | "natureza" | "vento" | "arcano";
