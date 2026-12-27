import * as THREE from "three";
import type { Pal } from "@/game/spectacle";
import { NOISE } from "@/game/titans";

/**
 * Os domínios: por alguns segundos o céu e o chão em volta da luta viram outro
 * lugar. Uma cúpula vista por dentro, um disco no chão e, para quem pede, um sol
 * ou um buraco negro no meio. Só desenho.
 */
export type Motif = "lua" | "sangue" | "tinta" | "rosas" | "arena" | "relogio" | "aurora" | "tempestade" | "galaxia" | "olhos" | "ceu" | "palco" | "cemiterio" | "inferno" | "espadas" | "mata";
const MOTIFS: Motif[] = ["lua", "sangue", "tinta", "rosas", "arena", "relogio", "aurora", "tempestade", "galaxia", "olhos", "ceu", "palco", "cemiterio", "inferno", "espadas", "mata"];
export type OrbKind = "sol" | "buraco";

const COMMON = `
uniform vec3 uMain; uniform vec3 uDeep; uniform vec3 uHot; uniform vec3 uAlt; uniform vec3 uInk; uniform float uT; uniform float uShow; uniform float uGone; uniform int uKind;
${NOISE}
float fbm(vec2 p) { return n2(p) * 0.52 + n2(p * 2.03 + 7.1) * 0.28 + n2(p * 4.1 + 2.7) * 0.2; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }`;

const SKY = `
varying vec3 vP; uniform float uFront;
${COMMON}
float stars(vec2 q, float d) { vec2 i = floor(q * d); vec2 f = fract(q * d) - 0.5; float h = h21(i); return step(0.9, h) * smoothstep(0.16 * h, 0.0, length(f + (h21(i + 3.0) - 0.5) * 0.5)) * (0.6 + 0.4 * sin(uT * 3.0 + h * 40.0)); }
void main() {
  vec3 d = normalize(vP); float el = asin(clamp(d.y, -1.0, 1.0)); float az = atan(d.x, d.z) - uFront; az = mod(az + 3.14159265, 6.2831853) - 3.14159265;
  vec2 q = vec2(az, el); float grit = fbm(q * 5.0 + 3.0);
  // A cortina sobe do chão; no fim o céu racha em cacos e some.
  float up = uShow * 1.75 - max(0.0, el) - grit * 0.25; if (up < 0.0) discard;
  vec2 cell = floor(q * vec2(7.0, 6.0) + grit * 1.3); float shard = h21(cell) * 0.75 + grit * 0.25; if (uGone > 0.0 && shard < uGone * 1.1) discard;
  float low = exp(-max(0.0, el) * 3.2); vec3 c = mix(uInk * 1.2, uDeep * 0.36, low) + uMain * 0.24 * exp(-max(0.0, el) * 7.5); float fog = fbm(vec2(az * 2.4 + uT * 0.1, el * 7.0 - uT * 0.05));
  vec2 m = vec2(az * cos(el), el - 0.62);
  if (uKind <= 1 || uKind == 12) {
    // Lua enorme atrás de fiapos de nuvem.
    float r = length(m); float size = uKind == 1 ? 0.42 : uKind == 12 ? 0.24 : 0.36; float face = smoothstep(size, size - 0.008, r); float spots = fbm(m * 8.0 + 4.0);
    c += stars(q, 14.0) * 0.8; c = mix(c, mix(uHot, uMain, smoothstep(0.42, 0.62, spots) * (uKind == 1 ? 0.95 : 0.4)) * (uKind == 1 ? 0.95 : 1.05), face); c += uMain * exp(-max(0.0, r - size) * 6.0) * 0.6 * (1.0 - face);
    float cloud = smoothstep(0.5, 0.74, fbm(vec2(az * 1.8 - uT * 0.05, el * 9.0))) * smoothstep(1.2, 0.2, el); c = mix(c, uDeep * 0.5 + uMain * 0.12, cloud * 0.75);
    if (uKind == 1) { float drip = n2(vec2(az * 13.0, 1.0)); c = mix(c, uMain * 0.75, smoothstep(0.0, 0.03, el - (1.12 - drip * drip * 0.75 * min(1.0, uT * 0.2 + 0.4)))); }
  } else if (uKind == 2) {
    // Pinceladas de nanquim, com fendas de olho entre elas.
    float a = fbm(vec2(az * 1.3 + el * 1.4, el * 2.2 - uT * 0.12)); float b = abs(fract(a * 5.0) - 0.5); c = mix(uInk, uDeep * 0.55, smoothstep(0.1, 0.42, b)); c += uMain * smoothstep(0.06, 0.0, b) * 0.9;
    vec2 e = vec2(mod(az + 0.35, 0.7) - 0.35, el - 0.42 - 0.22 * sin(floor((az + 0.35) / 0.7) * 2.3)); float lid = 0.05 * (0.6 + 0.4 * sin(uT * 1.7 + floor((az + 0.35) / 0.7))); float eye = smoothstep(1.0, 0.8, length(vec2(e.x / 0.17, (e.y - e.x * 0.35) / lid))); c = mix(c, uHot * 1.1, eye); c *= 1.0 - eye * smoothstep(0.02, 0.012, abs(e.x)) * 0.95;
  } else if (uKind == 3 || uKind == 15) {
    // Rosas (ou copas) em camadas que giram, com luz por trás.
    c += uMain * exp(-length(m) * 2.4) * 0.8;
    for (int i = 0; i < 4; i++) { float s = 3.0 + float(i) * 1.7; vec2 g = q * s + vec2(uT * 0.06 * float(i + 1), float(i) * 4.3); vec2 id = floor(g); vec2 f = fract(g) - 0.5; float a = atan(f.y, f.x), r = length(f); float ros = 0.36 + 0.05 * cos(a * 5.0 + h21(id) * 6.0);
      float in1 = smoothstep(ros, ros - 0.03, r) * step(uKind == 3 ? 0.42 : 0.25, h21(id + float(i))); float swirl = 0.5 + 0.5 * sin(r * 34.0 - a * 2.0 + uT * 0.6); vec3 pet = mix(uDeep * 0.5, uKind == 3 ? uMain : uAlt, swirl) * (0.4 + 0.2 * float(i)); c = mix(c, uKind == 3 ? pet : mix(uDeep * 0.5, uMain * 0.6, swirl), in1 * smoothstep(1.3, 0.1, el - 0.15 * float(i)) * 0.9); }
  } else if (uKind == 4) {
    // Três andares de arcos lotados.
    c = mix(uDeep * 0.45, uInk, smoothstep(0.5, 1.4, el)) + uMain * 0.5 * exp(-abs(el - 0.74) * 7.0);
    float tier = el / 0.22; float row = floor(tier); vec2 f = vec2(fract(az * 5.0 + row * 0.5) - 0.5, fract(tier)); if (tier > 0.0 && tier < 3.0) { float arch = step(abs(f.x), 0.33) * step(f.y, 0.5 + sqrt(max(0.0, 0.1089 - f.x * f.x))); vec3 wall = mix(uDeep, uAlt, 0.35) * (0.45 + 0.35 * n2(q * 40.0)) * (0.6 + 0.4 * f.y);
      vec2 cr = q * vec2(70.0, 60.0); float head = smoothstep(0.42, 0.3, length(fract(cr + vec2(0.0, sin(uT * 9.0 + floor(cr.x) * 1.7) * 0.18)) - 0.5)) * step(0.3, h21(floor(cr))); c = mix(wall, uInk + uMain * head * (0.35 + 0.5 * h21(floor(cr) + 1.0)), arch * step(0.05, f.y)); c += uHot * smoothstep(0.03, 0.0, abs(f.y - 0.97)) * 0.4; }
    float ban = abs(fract(az * 1.25) - 0.5); if (el > 0.42 && el < 0.68) c = mix(c, uMain * (0.5 + 0.3 * sin(el * 30.0 + uT * 3.0)), smoothstep(0.06, 0.05, ban));
  } else if (uKind == 5) {
    // Relógio do tamanho do céu e engrenagens.
    c += stars(q, 12.0) * 0.6; float r = length(m), a = atan(m.x, m.y); float ring = smoothstep(0.012, 0.0, abs(r - 0.46)) + smoothstep(0.006, 0.0, abs(r - 0.42)) + smoothstep(0.006, 0.0, abs(r - 0.28)); float tick = step(abs(fract(a * 1.9098593 + 0.5) - 0.5), 0.06) * step(0.33, r) * step(r, 0.41); float h1 = smoothstep(0.012, 0.004, abs(sin(a - uT * 0.0) * r)) * step(0.0, cos(a)) * step(r, 0.36); float h2 = smoothstep(0.016, 0.006, abs(sin(a - 2.1) * r)) * step(0.0, cos(a - 2.1)) * step(r, 0.24);
    c = mix(c, uDeep * 0.5, smoothstep(0.47, 0.45, r) * 0.7); c += (uHot * (ring + tick) + uMain * 1.3 * (h1 + h2)); c += uMain * exp(-r * 3.0) * 0.4;
    for (int i = 0; i < 3; i++) { vec2 g = q - vec2(float(i) * 2.0 - 2.2, 0.35 + 0.2 * float(i)); float rr = length(g), aa = atan(g.y, g.x) + uT * 0.05 * (float(i) - 1.0); float teeth = 0.3 + 0.03 * step(0.0, sin(aa * 16.0)); c += uAlt * (smoothstep(teeth, teeth - 0.01, rr) - smoothstep(0.23, 0.22, rr) + smoothstep(0.012, 0.0, abs(sin(aa * 2.0) * rr)) * step(rr, 0.23)) * 0.4; }
  } else if (uKind == 6) {
    c += stars(q, 15.0); for (int i = 0; i < 3; i++) { float w = 0.42 + 0.2 * float(i) + 0.16 * sin(az * (1.4 + float(i) * 0.6) + uT * 0.3 + float(i) * 2.0); float cur = smoothstep(0.0, 0.06, el - w) * exp(-(el - w) * 4.2) * (0.5 + 0.5 * n2(vec2(az * 26.0 + float(i) * 9.0, uT * 0.8))); c += mix(uMain, uAlt, float(i) * 0.45) * cur * 0.95; }
    float ridge = 0.12 + 0.2 * abs(fract(az * 1.6) - 0.5) + 0.1 * abs(fract(az * 4.3 + 0.3) - 0.5); c = mix(c, mix(uDeep * 0.5, uHot, smoothstep(ridge - 0.12, ridge, el) * 0.55 * step(0.45, fract(az * 3.2 + el * 2.0))), step(el, ridge));
  } else if (uKind == 7) {
    float cl = fbm(vec2(az * 2.0 + uT * 0.12, el * 3.0) + fbm(q * 3.0 - uT * 0.08)); c = mix(uInk, uDeep * 0.6, smoothstep(0.32, 0.7, cl)); float beat = floor(uT * 5.0); float at = (h21(vec2(beat, 1.0)) - 0.5) * 6.0; float on = step(0.45, h21(vec2(beat, 4.0))) * (1.0 - fract(uT * 5.0));
    c += uMain * on * exp(-abs(az - at) * 2.2) * cl * 1.5; float jag = at + (n2(vec2(el * 9.0, beat)) - 0.5) * 0.5 + (n2(vec2(el * 31.0, beat)) - 0.5) * 0.12; c += uHot * on * smoothstep(0.02, 0.0, abs(az - jag)) * 1.6; float eye = length(m); c += uMain * smoothstep(0.03, 0.0, abs(eye - 0.36 - 0.05 * cl)) * 0.6;
  } else if (uKind == 8) {
    vec2 g = rot(uT * 0.05) * m; float r = length(g), a = atan(g.y, g.x); float arm = 0.5 + 0.5 * cos(a * 2.0 - log(r + 0.03) * 5.0); c += mix(uMain, uAlt, arm) * arm * exp(-r * 1.9) * (0.4 + fog) * 1.15 + uHot * exp(-r * 11.0) * 1.2; c += stars(q, 13.0) + stars(q + 4.0, 24.0) * 0.8; c += uAlt * smoothstep(0.5, 0.8, fbm(q * 2.2 + 9.0)) * 0.3;
  } else if (uKind == 9) {
    // Olhos que se abrem no escuro e seguem quem luta.
    c = mix(uInk, uDeep * 0.4, fog); for (int i = 0; i < 2; i++) { float s = i == 0 ? 1.5 : 3.2; vec2 g = q * s + float(i) * 3.7; vec2 id = floor(g); vec2 f = fract(g) - 0.5; float h = h21(id + 5.0); f = rot((h - 0.5) * 1.2) * f; float open = smoothstep(0.0, 0.25, uShow * 1.4 - h) * (0.75 + 0.25 * step(0.06, fract(uT * 0.3 + h))); float lid = 0.21 * open * sqrt(max(0.0, 1.0 - pow(abs(f.x) / 0.42, 1.6))); float in1 = smoothstep(lid, lid - 0.02, abs(f.y)) * step(0.35, h); float r = length(f); vec3 iris = mix(uHot, uMain, smoothstep(0.05, 0.18, r)) * (0.75 + 0.35 * n2(vec2(atan(f.y, f.x) * 9.0, 1.0))); vec3 ball = mix(iris, uDeep * 0.6, smoothstep(0.18, 0.2, r)); ball *= 1.0 - smoothstep(0.035, 0.025, abs(f.x)) * step(r, 0.15); c = mix(c, ball * 1.15, in1); c += uMain * smoothstep(0.03, 0.0, abs(abs(f.y) - lid)) * step(0.35, h) * step(abs(f.x), 0.41) * 0.8; }
  } else if (uKind == 10) {
    float a = atan(m.x, m.y); float r = length(m); float ray = 0.5 + 0.5 * sin(a * 18.0 + sin(a * 5.0 + uT * 0.4) * 2.0); c = mix(uDeep * 0.55, uMain * 0.75, exp(-r * 1.3)) + uHot * ray * exp(-r * 1.9) * 0.55; c += uHot * smoothstep(0.17, 0.14, r) + uHot * smoothstep(0.014, 0.0, abs(r - 0.27)); float cl = smoothstep(0.42, 0.7, fbm(vec2(az * 2.6 + uT * 0.05, el * 7.0))) * smoothstep(0.75, 0.0, el); c = mix(c, mix(uMain, uHot, 0.65) * (0.75 + 0.35 * fog), cl * 0.85);
    float col = abs(fract(az * 2.2) - 0.5); c = mix(c, uHot * (0.45 + 0.35 * sin(col * 90.0) * 0.5) , smoothstep(0.1, 0.09, col) * smoothstep(0.55, 0.52, el) * 0.8);
  } else if (uKind == 11) {
    for (int i = 0; i < 7; i++) { float w = (float(i) - 3.0) * 0.55 + sin(uT * (0.9 + float(i) * 0.17) + float(i)) * 0.3; float ray = smoothstep(0.02 + el * 0.13, 0.0, abs(az - w * (0.35 + el))); vec3 h = mod(float(i), 3.0) < 1.0 ? uMain : mod(float(i), 3.0) < 2.0 ? uAlt : uHot; c += h * ray * 0.55; }
    float st = abs(fract((el + 0.06 * sin(az * 3.0 + uT * 1.5)) * 22.0) - 0.5); if (el > 0.45 && el < 0.68) c += uHot * smoothstep(0.42, 0.5, st) * 0.6; float eq = 0.05 + 0.24 * h21(vec2(floor(az * 16.0), floor(uT * 7.0))); c += mix(uMain, uAlt, el * 4.0) * step(el, eq) * step(0.12, fract(az * 16.0)) * step(0.25, fract(el * 38.0)) * 0.9;
  } else if (uKind == 13) {
    float f = fbm(vec2(az * 4.0, el * 3.4 - uT * 0.9)); float fl = smoothstep(0.0, 0.32, f + 0.42 - el * 1.05); c = mix(uInk, mix(uDeep, uMain, smoothstep(0.35, 0.65, f)), fl * 0.85); c = mix(c, uHot, smoothstep(0.62, 0.8, f) * fl * 0.8); c += uAlt * stars(q + vec2(0.0, -uT * 0.13), 11.0);
  } else if (uKind == 14) {
    // Um campo de espadas cravadas contra o pôr do sol.
    c = mix(uMain * 0.75, uInk, smoothstep(0.0, 1.1, el)) + uHot * smoothstep(0.24, 0.225, length(q - vec2(0.0, 0.2))); c = mix(c, uDeep * 0.55, smoothstep(0.5, 0.7, fbm(vec2(az * 2.0 + uT * 0.04, el * 8.0))) * 0.6);
    for (int i = 0; i < 3; i++) { float s = 4.0 + float(i) * 3.0; float x = az * s + float(i) * 0.37; float id = floor(x); float h = h21(vec2(id, float(i))); float fx = fract(x) - 0.5 + (el * s - 0.2) * (h - 0.5) * 0.7; float top = (0.26 + h * 0.34) / (0.8 + float(i) * 0.35); float sw = step(abs(fx), 0.055) * step(el, top) + step(abs(fx), 0.17) * step(abs(el - top * 0.8), 0.014); c = mix(c, uInk + uDeep * (0.32 - 0.1 * float(i)), clamp(sw, 0.0, 1.0)); }
  }
  if (uKind == 12) { float x = az * 4.6; float id = floor(x); float h = h21(vec2(id, 2.0)); vec2 f = vec2(fract(x) - 0.5, el); float top = 0.1 + h * 0.14; float tomb = h > 0.5 ? step(abs(f.x), 0.2) * step(f.y, top + sqrt(max(0.0, 0.04 - f.x * f.x)) * 0.22) : step(abs(f.x), 0.05) * step(f.y, top + 0.1) + step(abs(f.x), 0.17) * step(abs(f.y - top), 0.018); c = mix(c, uInk, clamp(tomb, 0.0, 1.0)); }
  c = mix(c, uDeep * 0.45 + uMain * 0.16, smoothstep(0.22, 0.0, el) * fog * 0.75);
  c = mix(c, uHot, smoothstep(0.07, 0.0, up) * step(uShow, 0.999)); if (uGone > 0.0) c = mix(c, uHot, smoothstep(0.1, 0.0, shard - uGone * 1.1));
  gl_FragColor = vec4(c * 0.72, 1.0);
  #include <colorspace_fragment>
}`;

const GROUND = `
varying vec2 vQ;
${COMMON}
void main() {
  float r = length(vQ); if (r > 1.0) discard; float a = atan(vQ.y, vQ.x); float grit = fbm(vQ * 9.0); float edge = uShow - uGone * 1.1; if (r > edge + grit * 0.12 - 0.06) discard;
  float web = abs(fbm(vQ * 7.0 + 2.0) - 0.5); vec3 c = mix(uInk, uDeep * 0.26, grit); c += uMain * smoothstep(0.022, 0.0, web) * 0.32;
  float ring = smoothstep(0.008, 0.0, abs(r - 0.96)) + smoothstep(0.005, 0.0, abs(r - 0.9)) + smoothstep(0.005, 0.0, abs(r - 0.52)); float glyph = step(0.55, n2(vec2(a * 22.0 + uT * 0.4, floor(r * 40.0)))) * step(0.905, r) * step(r, 0.953); float spoke = smoothstep(0.01, 0.0, abs(sin(a * 6.0 + uT * 0.1)) * r) * step(0.52, r) * step(r, 0.9); c += mix(uMain, uHot, 0.4) * (ring + glyph * 0.8 + spoke * 0.6);
  c = mix(c, uHot, smoothstep(0.05, 0.0, abs(r - edge)) * step(uShow, 0.999)); float al = 0.8 * smoothstep(1.0, 0.97, r);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al);
}`;

const ORB = `
varying vec2 vQ;
${COMMON}
void main() {
  float r = length(vQ) * 2.0, a = atan(vQ.y, vQ.x); vec3 c = vec3(0.0); float al = 0.0;
  if (uKind == 0) {
    float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = vec3(vQ * 2.0, z); vec2 s = n.xy / (0.6 + z) * 2.6; float f = fbm(s + vec2(uT * 0.25, 0.0) + fbm(s * 2.0 - uT * 0.3)); float in1 = smoothstep(1.0, 0.985, r);
    vec3 face = mix(uDeep, uMain, smoothstep(0.25, 0.5, f)); face = mix(face, uHot, smoothstep(0.52, 0.72, f)); face = mix(face, uInk, smoothstep(0.34, 0.2, f) * 0.8); face += uHot * pow(1.0 - z, 3.0) * 0.8; float tongue = fbm(vec2(a * 3.0, r * 2.0 - uT * 1.3)); float cor = exp(-(r - 1.0) * 5.0) * smoothstep(0.28, 0.75, tongue + 0.22) * smoothstep(1.95, 1.2, r); c = mix(uMain * 1.5 * cor + uHot * exp(-(r - 1.0) * 16.0) * 0.8, face * 1.15, in1); al = max(in1, cor * 0.8);
  } else {
    // Disco inclinado que passa na frente e se dobra por cima da sombra.
    float hole = smoothstep(0.62, 0.6, r); vec2 d = rot(0.32) * vQ * 2.0; vec2 k = vec2(d.x, d.y * 4.6); float dr = length(k), da = atan(k.y, k.x); float band = smoothstep(0.72, 0.95, dr) * smoothstep(1.95, 1.2, dr); float str = 0.45 + 0.75 * n2(vec2(dr * 12.0, da * 2.0 - uT * 4.0 / (0.4 + dr))); vec3 disc = mix(uHot, mix(uMain, uAlt, smoothstep(1.2, 1.9, dr)), smoothstep(0.75, 1.4, dr)) * str * (1.15 + 0.5 * cos(da)); float front = step(d.y, 0.0);
    float lens = smoothstep(0.07, 0.0, abs(r - 0.69)); float bend = smoothstep(0.62, 0.7, r) * smoothstep(1.12, 0.72, r) * (0.55 + 0.45 * n2(vec2(a * 7.0 + uT * 2.0, r * 9.0))); c = uMain * bend * 0.9 + uHot * lens * 1.3; al = max(hole, max(lens, bend * 0.8)); c = mix(c, uInk * 0.2, hole); float vis = band * max(front, 1.0 - hole); c = mix(c, disc * 1.25, vis); al = max(al, vis); float halo = exp(-(r - 0.6) * 2.6) * smoothstep(2.0, 1.4, r) * 0.42 * (1.0 - hole); c += uMain * halo; al = max(al, halo * 0.5);
  }
  float g = n2(vQ * 14.0); float eat = max(uGone, 1.0 - uShow) * 1.05; if (g < eat || al < 0.004) discard; gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * min(1.0, al * 1.4), al);
}`;

type Uni = Record<string, THREE.IUniform>;
const uniforms = (): Uni => ({
  uMain: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uAlt: { value: new THREE.Color() }, uInk: { value: new THREE.Color() },
  uT: { value: 0 }, uShow: { value: 0 }, uGone: { value: 0 }, uKind: { value: 0 }, uFront: { value: 0 },
});
function paint(u: Uni, pal: Pal, kind: number) {
  u.uMain.value.set(pal.main); u.uDeep.value.set(pal.deep); u.uHot.value.set(pal.hot); u.uAlt.value.set(pal.alt); u.uInk.value.set(pal.ink);
  u.uKind.value = kind; u.uShow.value = 0; u.uGone.value = 0;
}

export type Orb = { x: number; y: number; z: number; size: number; end: () => void };
type Ball = Orb & { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number; gone: number; dying: boolean; live: boolean };

export class Domains {
  private readonly scene: THREE.Scene;
  private readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly disc: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private readonly plane = new THREE.PlaneGeometry(4, 4);
  private readonly balls: Ball[] = [];
  private age = 0;
  private left = 0;
  private gone = 0;
  private open = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const u = uniforms();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
      uniforms: u, vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: SKY, side: THREE.BackSide, transparent: true, depthWrite: false,
    }));
    // Logo depois da penumbra, antes de todo efeito.
    this.dome.renderOrder = 9.7;
    this.dome.frustumCulled = false;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: u, vertexShader: `varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: GROUND, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.disc.renderOrder = 9.75;
    this.disc.frustumCulled = false;
  }

  /** Abre o domínio. `yaw` é para onde fica a lua, o relógio ou o sol dele. */
  raise(kind: Motif, pal: Pal, o: { x: number; y: number; z: number; r: number; yaw: number; dur: number }) {
    paint(this.dome.material.uniforms, pal, MOTIFS.indexOf(kind));
    this.dome.material.uniforms.uFront.value = o.yaw;
    this.dome.position.set(o.x, o.y - 0.6, o.z);
    this.dome.scale.setScalar(o.r);
    this.disc.position.set(o.x, o.y + 0.06, o.z);
    this.disc.scale.setScalar(o.r * 0.99);
    this.age = this.gone = 0;
    this.left = o.dur;
    this.open = true;
    this.scene.add(this.dome, this.disc);
  }
  /** Fecha já. */
  fall() {
    this.left = 0;
  }
  get up() {
    return this.open;
  }

  orb(kind: OrbKind, pal: Pal, x: number, y: number, z: number): Orb {
    let b = this.balls.find((o) => !o.live);
    if (!b) {
      const mesh = new THREE.Mesh(this.plane, new THREE.ShaderMaterial({
        uniforms: uniforms(), vertexShader: `varying vec2 vQ; void main() { vQ = position.xy * 0.5; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }`, fragmentShader: ORB, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      }));
      mesh.renderOrder = 11.1;
      mesh.frustumCulled = false;
      const made: Ball = { mesh, x, y, z, size: 1, age: 0, gone: 0, dying: false, live: false, end: () => { made.dying = true; } };
      this.balls.push((b = made));
    }
    Object.assign(b, { x, y, z, size: 0.01, age: 0, gone: 0, dying: false, live: true });
    paint(b.mesh.material.uniforms, pal, kind === "sol" ? 0 : 1);
    this.scene.add(b.mesh);
    return b;
  }

  update(dt: number, t: number) {
    let live = false;
    if (this.open) {
      live = true;
      this.age += dt;
      this.left -= dt;
      if (this.left <= 0) this.gone += dt / 0.7;
      const u = this.dome.material.uniforms;
      u.uT.value = t; u.uShow.value = Math.min(1, this.age / 0.55); u.uGone.value = Math.min(1, this.gone);
      if (this.gone >= 1) this.shut();
    }
    for (const b of this.balls) {
      if (!b.live) continue;
      live = true;
      b.age += dt;
      if (b.dying) b.gone += dt / 0.3;
      const u = b.mesh.material.uniforms;
      u.uT.value = t; u.uShow.value = Math.min(1, b.age / 0.3); u.uGone.value = Math.min(1, b.gone);
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.scale.setScalar(Math.max(0.01, b.size));
      if (b.gone >= 1) { b.live = false; b.mesh.removeFromParent(); }
    }
    return live;
  }
  private shut() {
    this.open = false;
    this.dome.removeFromParent();
    this.disc.removeFromParent();
  }
  clear() {
    this.shut();
    for (const b of this.balls) { b.live = false; b.mesh.removeFromParent(); }
  }
  dispose() {
    this.clear();
    this.dome.geometry.dispose(); this.dome.material.dispose(); this.disc.geometry.dispose(); this.disc.material.dispose(); this.plane.dispose();
    for (const b of this.balls) b.mesh.material.dispose();
  }
}
