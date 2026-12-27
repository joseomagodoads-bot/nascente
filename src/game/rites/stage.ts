import * as THREE from "three";
import type { Act } from "@/game/classes";
import type { Pal, Spectacle } from "@/game/spectacle";

/**
 * O palco das ults. Aqui só há o que todo espetáculo precisa: o relógio do
 * roteiro, a luz das peças, a mira e o acerto. O que cada ult é (ideia, modelo,
 * movimento, efeito) mora no arquivo dela e não sai de lá.
 *
 * O centro do palco é o alvo, e +z aponta para o herói: peça de frente para +z
 * olha para a câmera.
 */
const NOISE = `
float h31(vec3 p) { p = fract(p * 0.3183 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p) { return n3(p) * 0.55 + n3(p * 2.1 + 7.0) * 0.3 + n3(p * 4.3 + 3.0) * 0.15; }`;

const VERT = `
attribute vec3 color; attribute vec4 surf;
uniform float uWave; uniform float uT;
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; varying vec4 vS; varying float vH; varying vec3 vW;
void main() {
  vec3 p = position; vec3 n = normal; vC = color;
  #ifdef USE_INSTANCING
    p = (instanceMatrix * vec4(p, 1.0)).xyz; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC *= instanceColor;
  #endif
  // Pano, corda e folhagem respiram.
  p += n * sin(uT * 2.3 + position.x * 1.7 + position.y * 1.3 + position.z * 1.1) * uWave;
  vec4 w = modelMatrix * vec4(p, 1.0); vec4 mv = viewMatrix * w;
  vW = w.xyz; vL = position; vN = mat3(viewMatrix) * mat3(modelMatrix) * n; vV = -mv.xyz; vS = surf; vH = position.y;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; varying vec4 vS; varying float vH; varying vec3 vW;
uniform vec3 uMain; uniform vec3 uHot; uniform vec3 uTint; uniform float uT; uniform float uShow; uniform float uGone; uniform float uHeat; uniform float uAlpha; uniform vec2 uSpan; uniform float uGrain; uniform vec4 uHero;
${NOISE}
// Relevo de cada matéria: é ele que faz pedra parecer pedra.
float relief(vec3 p, float k) {
  if (k < 0.5) return 0.0;
  if (k < 1.5) { float a = fb(p * 1.6); return a * 0.9 + smoothstep(0.06, 0.0, abs(n3(p * 1.1 + 9.0) - 0.5)) * -0.5; }
  if (k < 2.5) return n3(vec3(p.x * 6.0, p.y * 0.8, p.z * 6.0) + n3(p * 0.9) * 2.0) * 0.8 + smoothstep(0.1, 0.0, abs(n3(vec3(p.x * 2.6, p.y * 0.35, p.z * 2.6)) - 0.5)) * -0.7;
  if (k < 3.5) return n3(p * 5.0) * 0.12 + smoothstep(0.62, 0.7, n3(p * 3.1 + 4.0)) * -0.16;
  if (k < 4.5) { vec2 q = vec2(atan(p.z, p.x) * 3.4, p.y * 3.4); q.x += step(1.0, mod(q.y, 2.0)) * 0.5; vec2 f = fract(q) - vec2(0.5, 0.0); return smoothstep(0.72, 0.2, length(f * vec2(1.1, 0.8))) * 0.9; }
  if (k < 5.5) return n3(vec3(p.x * 9.0, p.y * 1.4, p.z * 9.0)) * 0.55;
  if (k < 6.5) return abs(n3(p * 1.3) - 0.5) * 1.1 + n3(p * 3.0) * 0.25;
  if (k < 7.5) return n3(p * 2.6) * 0.45 + smoothstep(0.07, 0.0, abs(n3(p * 1.9 + 2.0) - 0.5)) * 0.8;
  if (k < 8.5) { vec3 q = p * 2.4; float a = sin(q.x * 3.0 + sin(q.y * 2.0) * 1.6) * sin(q.y * 3.0 + sin(q.z * 2.0 + q.x) * 1.6); return smoothstep(0.1, 0.25, abs(a)) * 0.55; }
  if (k < 9.5) return fb(p * 1.5) * 1.3;
  if (k < 10.5) return n3(p * vec3(14.0, 2.0, 14.0)) * 0.12;
  return n3(p * 1.4 + vec3(0.0, -uT * 1.6, uT * 0.4)) * 0.8 + n3(p * 3.4 + vec3(uT * 0.7, -uT * 2.4, 0.0)) * 0.3;
}
void main() {
  float tall = uSpan.y - uSpan.x; float up = (vH - uSpan.x) / (abs(tall) < 0.001 ? 0.001 : tall); float g = n3(vL * 2.3) * 0.65 + n3(vL * 6.0) * 0.35;
  float line = uShow * 1.25 - up - g * 0.2; float eat = uGone * 1.08; if (line < 0.0 || g < eat) discard;
  float kind = floor(vS.w + 0.5); vec3 p = vL * uGrain; vec3 view = normalize(vV);
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float h = relief(p, kind);
  // O relevo inclina a luz: derivada na tela, sem textura nem tangente.
  if (kind > 0.5) { vec3 dx = dFdx(vV); vec3 dy = dFdy(vV); vec3 r1 = cross(dy, n); vec3 r2 = cross(n, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) / max(1e-6, abs(det)) * 0.13 / max(0.2, uGrain); float far = smoothstep(0.16, 0.02, length(fwidth(p))); n = normalize(n - gr * far / (1.0 + length(gr) * 1.1)); }
  vec3 key = normalize((viewMatrix * vec4(0.45, 0.8, 0.4, 0.0)).xyz); vec3 sky = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float d = dot(n, key); float lit = smoothstep(-0.25, 0.9, d); float amb = 0.5 + 0.5 * dot(n, sky);
  float rough = clamp(vS.x, 0.06, 1.0); vec3 hv = normalize(key + view); float spec = pow(max(0.0, dot(n, hv)), mix(130.0, 6.0, sqrt(rough))) * mix(1.6, 0.0, sqrt(rough)) * (1.0 - 0.3 * rough);
  float fr = pow(1.0 - max(0.0, dot(n, view)), 3.0);
  vec3 skin = vC * uTint * (0.74 + 0.42 * h + 0.12 * n3(vL * 0.9));
  vec3 c = skin * (0.17 + 0.24 * amb + 0.8 * lit);
  // Metal reflete um céu de duas faixas.
  vec3 rf = reflect(-view, n); float band = dot(rf, sky); float env = smoothstep(-0.05, 0.12, band) * 0.75 + smoothstep(0.55, 0.62, band) * 0.6 + 0.12;
  c = mix(c, skin * (0.14 + 0.98 * env) + skin * lit * 0.3, vS.y);
  c += mix(vec3(1.0), skin * 1.6, vS.y) * spec;
  c += uMain * fr * 0.55;
  if (kind > 5.5 && kind < 6.5) c += mix(uMain, vec3(1.0), 0.45) * (fr * 0.9 + smoothstep(0.02, 0.0, abs(h - 0.42)) * 0.35);
  if (kind > 8.5 && kind < 9.5) { float crack = smoothstep(0.1, 0.0, abs(n3(p * 1.5 + 2.0) - 0.5)); c = mix(c, mix(uMain, uHot, crack * 0.45) * 1.35, crack * (0.55 + 0.45 * sin(uT * 3.0 + vL.y))); }
  if (kind > 10.5) c += mix(uHot * 0.4, skin * 1.5, 0.75) * smoothstep(0.62, 0.85, h) * 0.8;
  c = mix(c, vC * uTint * (1.15 + 0.25 * sin(uT * 5.0 + vL.y * 2.0)), clamp(vS.z, 0.0, 1.0));
  c = mix(c, c * 1.5 + skin * 0.4 + uHot * 0.4, clamp(uHeat, 0.0, 1.0) * (0.55 + 0.55 * fr + 0.2 * h));
  float edge = max(smoothstep(0.09, 0.0, line) * step(uShow, 0.999), smoothstep(eat + 0.1, eat, g) * step(0.001, eat)); c = mix(c, uHot * 1.4, edge);
  float a = smoothstep(1.3, 4.6, length(vV)) * mix(uAlpha, 1.0, clamp(spec + fr * 0.6 + edge, 0.0, 1.0) * step(uAlpha, 0.999)); 
  // Na luta contra o chefe, o que passa entre a câmera e o herói abre uma janela: ele precisa se ver.
  if (uHero.w > 0.5) { vec3 q = (viewMatrix * vec4(uHero.xyz, 1.0)).xyz; vec2 off = vV.xy / vV.z * -q.z + q.xy; a *= 1.0 - 0.86 * smoothstep(0.8, 2.6, -q.z - vV.z) * smoothstep(3.6, 1.5, length(off * vec2(1.0, 0.8))); }
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

export type Look = { show?: number; gone?: number; heat?: number; alpha?: number; wave?: number; grain?: number; tint?: number; /** Revela de cima para baixo. */ flip?: boolean };
export type Piece = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
export type Swarm = THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
export type Script = Generator<number, void, void>;
/** Uma ult inteira: as peças que ela modela e o roteiro que as move. */
export type Rite = {
  parts: Record<string, () => THREE.BufferGeometry>;
  play: (s: Stage) => Script;
  /** A que distância do herói o palco se abre quando não há alvo. */
  reach?: number;
};
export type Blow = Partial<Pick<Act, "st" | "stT" | "knock" | "up" | "heal">>;
/** Uma área que a ult de um chefe avisa no chão antes de doer. Coordenadas do mundo. */
export type Threat = {
  shape: "disc" | "lane" | "doom" | "wave";
  x: number; z: number; r: number; m: number; delay: number;
  w?: number; yaw?: number; dur?: number;
  /** Faixa que gira e queima enquanto dura, em radianos por segundo. */
  turn?: number;
  /** Quantos abrigos o golpe da arena inteira deixa. */
  n?: number;
};
type Spot = { x: number; z: number };
/** O que o palco pede ao combate. */
export type Ring = {
  hero: { x: number; y: number; z: number };
  fx: Spectacle;
  floor: (x: number, z: number, y: number) => number;
  area: (x: number, z: number, r: number, m: number, o: Blow) => number;
  aim: () => { x: number; y: number; z: number } | null;
  /** Arrasta quem estiver no círculo na direção dada, em blocos. */
  drag: (x: number, z: number, r: number, move: (dx: number, dz: number) => [number, number]) => void;
  shake: (k: number) => void;
  freeze: (t: number) => void;
  sound: () => void;
  mend: (k: number) => void;
  /** Segura o alvo no centro do palco: ult que começou não erra porque o boss pulou. */
  grip?: (x: number, z: number) => void;
  /** Só na ult de chefe: marca o chão e devolve os abrigos, se houver. */
  threat?: (t: Threat) => Spot[];
  /** Só na ult de chefe: raio da arena e onde o dono está. */
  arena?: number;
  boss?: () => { x: number; y: number; z: number };
};

function clothe(pal: Pal) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uMain: { value: new THREE.Color(pal.main) }, uHot: { value: new THREE.Color(pal.hot) }, uTint: { value: new THREE.Color(1, 1, 1) }, uT: { value: 0 }, uShow: { value: 1 }, uGone: { value: 0 },
      uHeat: { value: 0 }, uAlpha: { value: 1 }, uWave: { value: 0 }, uGrain: { value: 1 }, uHero: { value: new THREE.Vector4() }, uSpan: { value: new THREE.Vector2(0, 1) },
    },
    side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

/** Amostras que guardam o desenho das ults pronto na placa: material sem ninguém usando é esquecido. */
export function warm(scene: THREE.Object3D, pal: Pal, x: number, y: number, z: number) {
  const geo = new THREE.BufferGeometry(), flat = (n: number) => new THREE.Float32BufferAttribute(new Float32Array(3 * n).fill(1), n);
  geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  for (const [name, n] of [["normal", 3], ["color", 3], ["surf", 4]] as const) geo.setAttribute(name, flat(n));
  const one = new THREE.Mesh(geo, clothe(pal)), many = new THREE.InstancedMesh(geo, clothe(pal), 1), both = [one, many];
  many.setMatrixAt(0, new THREE.Matrix4());
  for (const m of both) { m.scale.setScalar(0.001); m.position.set(x, y, z); m.frustumCulled = false; m.castShadow = true; scene.add(m); }
  return {
    hide: () => { for (const m of both) m.removeFromParent(); },
    dispose: () => { for (const m of both) { m.removeFromParent(); m.material.dispose(); } many.dispose(); geo.dispose(); },
  };
}

/** Troca o que a luz faz com uma peça. */
export function look(m: Piece | Swarm, o: Look) {
  const u = m.material.uniforms;
  if (o.show !== undefined) u.uShow.value = o.show;
  if (o.gone !== undefined) { u.uGone.value = o.gone; m.castShadow = o.gone < 0.35 && u.uAlpha.value > 0.7; }
  if (o.heat !== undefined) u.uHeat.value = o.heat;
  if (o.wave !== undefined) u.uWave.value = o.wave;
  if (o.grain !== undefined) u.uGrain.value = o.grain;
  if (o.flip) { const v = u.uSpan.value as THREE.Vector2, b = m.geometry.boundingBox!; v.set(b.max.y, b.min.y); }
  if (o.tint !== undefined) u.uTint.value.set(o.tint);
  if (o.alpha !== undefined) { u.uAlpha.value = o.alpha; m.material.depthWrite = o.alpha > 0.7; }
}

/** Guarda as malhas de cada ult entre um uso e outro. */
export class Wardrobe {
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  geo(id: string, name: string, make: () => THREE.BufferGeometry) {
    const key = `${id}/${name}`;
    let g = this.geos.get(key);
    if (!g) {
      g = make();
      g.computeBoundingBox();
      this.geos.set(key, g);
    }
    return g;
  }
  dispose() {
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
  }
}

const TAU = Math.PI * 2;
export const clamp = (u: number) => Math.min(1, Math.max(0, u));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (u: number) => { const k = clamp(u); return k * k * (3 - 2 * k); };
export const out = (u: number) => 1 - (1 - clamp(u)) ** 3;
export const into = (u: number) => clamp(u) ** 3;
/** Passa do ponto e volta. */
export const spring = (u: number) => { const k = clamp(u); return 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; };
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();

/** Põe a peça `i` de um enxame no lugar. */
export function put(w: Swarm, i: number, x: number, y: number, z: number, size: number | [number, number, number], rx = 0, ry = 0, rz = 0) {
  if (typeof size === "number") S.setScalar(size);
  else S.set(...size);
  w.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S));
  w.instanceMatrix.needsUpdate = true;
}

export class Stage {
  readonly root = new THREE.Group();
  readonly pal: Pal;
  readonly fx: Spectacle;
  readonly ring: Ring;
  /** Segundos desde o começo, e os do quadro. */
  t = 0;
  dt = 1 / 60;
  /** Preso: o palco para de seguir o alvo. */
  hold = false;
  /** O golpe final já saiu: o alvo está livre. */
  private freed = false;
  private readonly rite: Rite;
  private readonly id: string;
  private readonly closet: Wardrobe;
  private scripts: { gen: Script; wait: number }[] = [];
  private loops: ((dt: number) => void)[] = [];
  private readonly skins: THREE.ShaderMaterial[] = [];
  private readonly swarms: Swarm[] = [];

  constructor(id: string, rite: Rite, closet: Wardrobe, scene: THREE.Object3D, pal: Pal, ring: Ring, at: { x: number; y: number; z: number }) {
    this.id = id;
    this.rite = rite;
    this.closet = closet;
    this.pal = pal;
    this.ring = ring;
    this.fx = ring.fx;
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = Math.atan2(ring.hero.x - at.x, ring.hero.z - at.z);
    scene.add(this.root);
    this.scripts.push({ gen: rite.play(this), wait: 0 });
  }

  // ---- elenco

  part(name: string, on: THREE.Object3D = this.root, o: Look = {}): Piece {
    const geo = this.closet.geo(this.id, name, this.rite.parts[name]);
    const m: Piece = new THREE.Mesh(geo, this.skin(geo));
    this.dress(m, on, o);
    return m;
  }
  /** Muitas cópias de uma peça num desenho só. Começam todas invisíveis. */
  swarm(name: string, n: number, on: THREE.Object3D = this.root, o: Look = {}): Swarm {
    const geo = this.closet.geo(this.id, name, this.rite.parts[name]);
    const m: Swarm = new THREE.InstancedMesh(geo, this.skin(geo), n);
    for (let i = 0; i < n; i++) put(m, i, 0, 0, 0, 0);
    this.swarms.push(m);
    this.dress(m, on, o);
    return m;
  }
  group(on: THREE.Object3D = this.root) {
    const g = new THREE.Group();
    on.add(g);
    return g;
  }
  private skin(geo: THREE.BufferGeometry) {
    const mat = clothe(this.pal), b = geo.boundingBox!;
    mat.uniforms.uSpan.value.set(b.min.y, b.max.y);
    this.skins.push(mat);
    return mat;
  }
  private dress(m: Piece | Swarm, on: THREE.Object3D, o: Look) {
    m.renderOrder = o.alpha !== undefined && o.alpha < 0.7 ? 11.6 : 11.2;
    m.frustumCulled = false;
    m.castShadow = o.alpha === undefined;
    look(m, o);
    on.add(m);
  }

  // ---- roteiro

  /** `yield* s.go(1.2, (u) => …)`: roda a cada quadro, com `u` de 0 a 1. */
  *go(dur: number, run: (u: number, dt: number) => void): Script {
    for (let t = 0; t < dur;) {
      t += this.dt;
      run(Math.min(1, t / dur), this.dt);
      yield 0;
    }
  }
  /** Outra linha do roteiro, em paralelo. */
  also(gen: Script) {
    this.scripts.push({ gen, wait: 0 });
  }
  after(d: number, run: () => void) {
    this.also((function* () { yield d; run(); })());
  }
  /** Todo quadro até a ult acabar. */
  each(run: (dt: number) => void) {
    this.loops.push(run);
  }

  step(dt: number) {
    this.dt = dt;
    this.t += dt;
    if (!this.hold) {
      const m = this.ring.aim();
      if (m) {
        const p = this.root.position, dx = m.x - p.x, dz = m.z - p.z, l = Math.hypot(dx, dz);
        if (l > 0.05) { const k = Math.min(1, (6 * dt) / l); p.x += dx * k; p.z += dz * k; p.y += (m.y - p.y) * Math.min(1, dt * 4); }
      }
    }
    else if (!this.freed) this.ring.grip?.(this.root.position.x, this.root.position.z);
    for (const run of this.loops) run(dt);
    // O que nasce durante a volta entra na fila nova, não na que está sendo lida.
    const now = this.scripts;
    this.scripts = [];
    const left = now.filter((s) => {
      s.wait -= dt;
      while (s.wait <= 1e-6) {
        const r = s.gen.next();
        if (r.done) return false;
        if (r.value <= 0) { s.wait = 0; break; }
        s.wait += r.value;
      }
      return true;
    });
    this.scripts = left.concat(this.scripts);
    const h = this.ring.hero;
    for (const m of this.skins) { m.uniforms.uT.value = this.t; if (this.ring.arena) m.uniforms.uHero.value.set(h.x, h.y + 1, h.z, 1); }
    return this.scripts.length > 0;
  }
  end() {
    this.root.removeFromParent();
    for (const m of this.skins) m.dispose();
    for (const w of this.swarms) w.dispose();
    this.scripts = [];
    this.loops = [];
  }

  // ---- mundo

  /** Ponto do palco em coordenadas do mundo. */
  world(x = 0, y = 0, z = 0) {
    const a = this.root.rotation.y, c = Math.cos(a), s = Math.sin(a), p = this.root.position;
    const k = this.root.scale.x;
    return { x: p.x + (x * c + z * s) * k, y: p.y + y * k, z: p.z + (z * c - x * s) * k };
  }
  /** Onde o herói está, visto do palco. */
  get hero() {
    return this.local(this.ring.hero);
  }
  private local(p: { x: number; y?: number; z: number }) {
    const a = this.root.rotation.y, o = this.root.position, dx = p.x - o.x, dz = p.z - o.z, k = this.root.scale.x;
    return { x: (dx * Math.cos(a) - dz * Math.sin(a)) / k, y: ((p.y ?? o.y) - o.y) / k, z: (dx * Math.sin(a) + dz * Math.cos(a)) / k };
  }

  // ---- ult de chefe: tudo que dói é avisado no chão antes

  get reach() { return this.ring.arena ?? 16; }
  get boss() { return this.local(this.ring.boss?.() ?? this.root.position); }
  private warn(shape: Threat["shape"], x: number, z: number, r: number, m: number, delay: number, o: Partial<Threat> = {}) {
    const w = this.world(x, 0, z);
    return (this.ring.threat?.({ shape, x: w.x, z: w.z, r, m, delay, ...o }) ?? []).map((p) => this.local(p));
  }
  mark(x: number, z: number, r: number, m: number, delay: number) { this.warn("disc", x, z, r, m, delay); }
  /** Faixa que sai de (x, z) na direção `a`, em que 0 aponta para +z e π/2 para +x. */
  lane(x: number, z: number, a: number, len: number, w: number, m: number, delay: number, o: { dur?: number; turn?: number } = {}) {
    this.warn("lane", x, z, len, m, delay, { w, yaw: a + this.root.rotation.y + Math.PI, ...o });
  }
  /** A arena inteira, menos os abrigos que devolve. */
  doom(delay: number, m: number, r: number, n: number) { return this.warn("doom", 0, 0, r, m, delay, { n }); }
  wave(x: number, z: number, r: number, m: number) { this.warn("wave", x, z, r, m, 0); }

  hit(r: number, m: number, o: Blow = {}, x = 0, z = 0) {
    const w = this.world(x, 0, z);
    const n = this.ring.area(w.x, w.z, r * this.root.scale.x, m, o);
    if (n) this.ring.sound();
    if (m >= 3.3 && this.t > 2.4) this.freed = true;
    return n;
  }
  /** Puxa (positivo) ou empurra para longe do ponto, em blocos por segundo. */
  pull(r: number, v: number, x = 0, z = 0) {
    const w = this.world(x, 0, z), k = v * this.dt;
    this.ring.drag(w.x, w.z, r * this.root.scale.x, (dx, dz) => { const l = Math.hypot(dx, dz); return l < 0.6 && k > 0 ? [0, 0] : [(-dx / (l || 1)) * k, (-dz / (l || 1)) * k]; });
  }
  quake(k: number, stop = 0) {
    this.ring.shake(k);
    if (stop) this.ring.freeze(stop);
  }
  dust(x: number, z: number, r: number, hue: number, n = 8, y = 0, o: { up?: number; dur?: number; a?: number } = {}) {
    const w = this.world(x, y, z);
    this.fx.smoke(w.x, w.y, w.z, r * this.root.scale.x, hue, n, o);
  }
  /** Peças que voam, quicam e somem; o modelo é sempre da própria ult. */
  spill(name: string, n: number, o: { x?: number; y?: number; z?: number; r?: number; v?: number; up?: number; size?: number; g?: number; dur?: number; bounce?: number; spin?: number; look?: Look } = {}) {
    const { x = 0, y = 0.3, z = 0, r = 0.5, v = 5, up = 7, size = 1, g = 16, dur = 1.8, bounce = 0.35, spin = 9 } = o;
    n = Math.max(3, Math.round(n * (0.5 + this.fx.density * 0.5)));
    const w = this.swarm(name, n, this.root, o.look);
    const bits = Array.from({ length: n }, () => {
      const a = Math.random() * TAU, k = Math.sqrt(Math.random()), c = rnd(0.35, 1) * v;
      return { x: x + Math.sin(a) * k * r, y: y + Math.random() * 0.4, z: z + Math.cos(a) * k * r, vx: Math.sin(a) * c, vy: up * rnd(0.45, 1.15), vz: Math.cos(a) * c, a: Math.random() * TAU, b: Math.random() * TAU, s: spin * rnd(-1, 1), k: size * rnd(0.55, 1.25) };
    });
    const fly = this.go(dur, (u, dt) => {
        bits.forEach((b, i) => {
        b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.s * dt; b.b += b.s * 0.7 * dt;
          if (b.y < b.k * 0.12 && b.vy < 0) { b.y = b.k * 0.12; b.vy *= -bounce; b.vx *= 0.6; b.vz *= 0.6; b.s *= 0.5; }
          put(w, i, b.x, b.y, b.z, b.k * (1 - into((u - 0.7) / 0.3)), b.a, b.b, b.a * 0.4);
        });
    });
    this.also((function* () {
      yield* fly;
      w.visible = false;
    })());
    return w;
  }
}
