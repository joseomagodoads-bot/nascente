import * as THREE from "three";
import type { Pal } from "@/game/spectacle";
import { Sculpt, type Surf, type Vec3 } from "@/game/sculpt";
import { BODY, NOISE } from "@/game/titans";

/**
 * Exércitos e arsenais: dezenas de corpos ou armas numa chamada de desenho só.
 * Quem manda é `ultimates.ts`, que diz a cada quadro onde está cada um; os
 * passos e o golpe saem do desenho de vértices.
 */
export type TroopKind = "legiao" | "esqueleto" | "cavaleiro" | "sombra" | "fera";
export type ArmKind = "espada" | "adaga" | "florete" | "flecha" | "lanca" | "revolver" | "nota" | "ponteiro" | "foice";

const S: Surf = [0.5, 0, 0, 0];
const G: Surf = [0.5, 0, 1, 0];
const HI = 0xffffff;

/** Onde cada membro dobra: 0 corpo, 1 e 2 pernas, 3 braço livre, 4 braço da arma, 5 e 6 patas de trás. */
type Rig = { geo: THREE.BufferGeometry; pivots: Vec3[]; stride: number };

function soldier(o: { skin: number; armor: number; trim: number; bone?: boolean; hood?: boolean; shield?: boolean; spear?: boolean; twin?: boolean }): Rig {
  const s = new Sculpt();
  const { skin, armor, trim, bone = false } = o;
  const w = bone ? 0.045 : 0.085;
  if (bone) {
    s.box([0, 1.06, -0.03], [0.07, 0.5, 0.07], skin, S);
    for (let i = 0; i < 4; i++) s.box([0, 1.3 - i * 0.09, 0.02], [0.36 - i * 0.03, 0.045, 0.22], skin, S);
    s.box([0, 0.84, 0], [0.26, 0.12, 0.15], skin, S);
    s.box([0, 1.16, 0.02], [0.13, 0.15, 0.11], HI, G);
  } else {
    s.box([0, 1.17, 0], [0.42, 0.46, 0.25], armor, S);
    s.box([0, 0.86, 0], [0.33, 0.2, 0.21], skin, S);
    for (let i = 0; i < 5; i++) s.box([(i - 2) * 0.085, 0.72, 0.1 - Math.abs(i - 2) * 0.02], [0.075, 0.28, 0.04], i % 2 ? trim : armor, S);
    s.box([0, 1.2, 0.135], [0.09, 0.12, 0.03], HI, G);
  }
  s.ball([0, 1.57, 0.01], [0.13, 0.155, 0.145], bone ? skin : o.hood ? armor : trim, S, 0, [0, 0, 0], true);
  if (o.hood) s.cone([0, 1.52, -0.04], 0.2, 0.42, armor, S, 0, [-0.35, 0, 0]);
  if (bone) s.box([0, 1.46, 0.07], [0.12, 0.08, 0.1], skin, S);
  for (const x of [-1, 1]) s.box([x * 0.05, 1.58, 0.14], [0.05, 0.032, 0.03], HI, G);
  if (o.shield) for (let i = 0; i < 5; i++) s.box([0, 1.74 - Math.abs(i - 1) * 0.03, 0.12 - i * 0.07], [0.05, 0.16, 0.07], 0xd04030, S);
  for (const [b, x] of [[1, -1], [2, 1]] as const) {
    s.box([x * 0.11, 0.6, 0], [w * 1.5, 0.42, w * 1.6], skin, S, b);
    s.box([x * 0.11, 0.24, 0.01], [w * 1.3, 0.42, w * 1.4], bone ? skin : trim, S, b);
    s.box([x * 0.11, 0.04, 0.06], [0.12, 0.08, 0.24], bone ? skin : armor, S, b);
  }
  for (const [b, x] of [[4, -1], [3, 1]] as const) {
    if (!bone) s.ball([x * 0.27, 1.36, 0], [0.13, 0.09, 0.14], trim, S, b, [0, 0, 0], true);
    s.box([x * 0.28, 1.2, 0], [w * 1.2, 0.34, w * 1.2], skin, S, b);
    s.box([x * 0.28, 1, 0.13], [w * 1.1, w * 1.1, 0.34], bone ? skin : armor, S, b);
  }
  const blade = (b: number, x: number) => {
    if (o.spear) {
      s.cyl([x, 1, 0.55], 0.022, 2.1, 0x4a3426, S, b, [Math.PI / 2, 0, 0]);
      s.crystal([x, 1, 1.58], 0.07, 0.36, HI, G, b, [Math.PI / 2, 0, 0]);
    } else {
      s.box([x, 1, 0.34], [0.2, 0.05, 0.05], trim, S, b);
      s.crystal([x, 1, 0.36], bone ? 0.075 : 0.055, bone ? 1.05 : 0.85, bone ? 0x9a94a8 : HI, bone ? S : G, b, [Math.PI / 2, 0, 0]);
    }
  };
  blade(4, -0.28);
  if (o.twin) blade(3, 0.28);
  if (o.shield) {
    s.cyl([0.36, 1.08, 0.24], 0.38, 0.06, armor, S, 3, [Math.PI / 2, 0, -0.1]);
    s.cyl([0.36, 1.08, 0.28], 0.12, 0.05, HI, G, 3, [Math.PI / 2, 0, 0]);
  }
  return { geo: s.build(true), pivots: [[0, 0, 0], [0, 0.8, 0], [0, 0.8, 0], [0, 1.34, 0], [0, 1.34, 0], [0, 0, 0], [0, 0, 0]], stride: 0.85 };
}

function quad(s: Sculpt, fur: number, pale: number, h: number, horse: boolean) {
  s.ball([0, h + 0.05, 0.35], [0.27, 0.32, 0.42], fur, S);
  s.ball([0, h, -0.35], [0.22, 0.26, 0.45], fur, S);
  if (horse) {
    s.box([0, h + 0.42, 0.78], [0.2, 0.7, 0.3], fur, S, 0, [0.6, 0, 0]);
    s.box([0, h + 0.7, 1.15], [0.17, 0.22, 0.52], pale, S, 0, [0.45, 0, 0]);
    for (let i = 0; i < 6; i++) s.cone([0, h + 0.78 - i * 0.12, 0.82 - i * 0.1], 0.08, 0.42, i % 2 ? HI : pale, i % 2 ? G : S, 0, [-1.3, 0, 0], 0.4);
  } else {
    s.ball([0, h + 0.28, 0.85], [0.2, 0.2, 0.24], fur, S);
    s.box([0, h + 0.2, 1.12], [0.14, 0.13, 0.32], pale, S);
    for (let i = 0; i < 6; i++) s.cone([(i % 3 - 1) * 0.12, h + 0.32, 0.6 - i * 0.14], 0.1, 0.36, i % 2 ? fur : pale, S, 0, [-1.6, 0, 0], 0.5);
    for (const x of [-1, 1]) { s.cone([x * 0.12, h + 0.42, 0.78], 0.06, 0.26, fur, S, 0, [-0.2, 0, 0]); s.cone([x * 0.05, h + 0.14, 1.24], 0.022, 0.13, HI, G, 0, [Math.PI, 0, 0]); }
  }
  for (const x of [-1, 1]) s.box([x * 0.09, h + (horse ? 0.78 : 0.33), horse ? 1.12 : 1.02], [0.045, 0.045, 0.09], HI, G);
  for (const [b, x, z] of [[1, -0.16, 0.45], [2, 0.16, 0.45], [5, -0.15, -0.55], [6, 0.15, -0.55]] as const) {
    s.box([x, h * 0.62, z], [0.13, h * 0.72, 0.17], fur, S, b);
    s.box([x, h * 0.18, z], [0.09, h * 0.4, 0.11], pale, S, b);
    s.box([x, 0.04, z + 0.03], [0.13, 0.09, 0.17], HI, G, b);
  }
  for (let i = 0; i < 4; i++) s.cone([0, h + 0.1 - i * 0.08, -0.72 - i * 0.1], 0.09, 0.42, i % 2 ? HI : pale, i % 2 ? G : S, 0, [-2, 0, 0], 0.5);
}

function rig(kind: TroopKind): Rig {
  switch (kind) {
    case "legiao": return soldier({ skin: 0x8a6a48, armor: 0xb07c3c, trim: 0xe8c878, shield: true, spear: true });
    case "esqueleto": return soldier({ skin: 0xd8d0b4, armor: 0x4a4450, trim: 0x8a7a50, bone: true });
    case "sombra": return soldier({ skin: 0x1c1628, armor: 0x2a2040, trim: 0x5a3a90, hood: true, twin: true });
    case "fera": {
      const s = new Sculpt();
      quad(s, 0x6a4a30, 0xb08a58, 0.82, false);
      return { geo: s.build(true), pivots: [[0, 0, 0], [0, 0.85, 0.45], [0, 0.85, 0.45], [0, 0, 0], [0, 0, 0], [0, 0.85, -0.55], [0, 0.85, -0.55]], stride: 1 };
    }
    case "cavaleiro": {
      const s = new Sculpt();
      quad(s, 0x2a2834, 0x6a6878, 1.2, true);
      s.box([0, 1.82, -0.02], [0.44, 0.56, 0.28], 0x34384a, S); s.box([0, 1.88, 0.14], [0.1, 0.16, 0.03], HI, G);
      s.ball([0, 2.26, 0], [0.16, 0.19, 0.17], 0xc8c4b0, S, 0, [0, 0, 0], true);
      for (const x of [-1, 1]) { s.box([x * 0.06, 2.27, 0.15], [0.055, 0.04, 0.03], HI, G); s.cone([x * 0.13, 2.36, 0], 0.05, 0.36, 0x7a7888, S, 0, [0, 0, x * -0.6]); s.box([x * 0.29, 1.35, 0.1], [0.14, 0.62, 0.2], 0x34384a, S); s.ball([x * 0.3, 2.05, 0], [0.17, 0.11, 0.18], 0x7a7888, S, 0, [0, 0, 0], true); }
      for (let i = 0; i < 4; i++) s.cone([(i - 1.5) * 0.13, 2.05, -0.16], 0.13, 1.15, i % 2 ? 0x1c1a28 : 0x3a3450, S, 0, [-1.9, 0, 0], 0.3);
      s.box([-0.34, 1.75, 0.12], [0.12, 0.42, 0.14], 0x6a6878, S, 4);
      s.cyl([-0.36, 1.62, 1], 0.035, 3.2, 0x3a2c30, S, 4, [Math.PI / 2, 0, 0]); s.crystal([-0.36, 1.62, 2.5], 0.11, 0.7, HI, G, 4, [Math.PI / 2, 0, 0]);
      return { geo: s.build(true), pivots: [[0, 0, 0], [0, 1.2, 0.45], [0, 1.2, 0.45], [0, 0, 0], [0, 1.95, 0], [0, 1.2, -0.55], [0, 1.2, -0.55]], stride: 1.1 };
    }
  }
}

/** Arma de 1 bloco de comprido, com a ponta em +z na origem do voo. */
function arm(kind: ArmKind) {
  const s = new Sculpt();
  const z: Vec3 = [Math.PI / 2, 0, 0];
  const cut = (from: number, len: number, w: number) => {
    s.grid(9, 4, (r, c) => { const u = r / 8, k = w * (1 - u ** 4); return [[0, 0.022, 0, -0.022][c] * (1 - u), [k, 0, -k, 0][c], from + u * len]; }, true, 0xdfe4f0, S);
    s.box([0, 0, from + len * 0.45], [0.05, w * 0.45, len * 0.82], HI, G);
  };
  switch (kind) {
    case "espada": cut(-0.62, 0.62, 0.075); s.box([0, 0, -0.64], [0.06, 0.34, 0.06], 0xe8b850, S); s.cyl([0, 0, -0.8], 0.025, 0.28, 0x4a2a20, S, 0, z); s.ball([0, 0, -0.96], 0.05, HI, G, 0, [0, 0, 0], true); break;
    case "adaga": cut(-0.55, 0.55, 0.1); s.box([0, 0, -0.57], [0.07, 0.28, 0.07], 0x3a3a48, S); s.cyl([0, 0, -0.76], 0.035, 0.34, 0x1c1c24, S, 0, z); break;
    case "florete": s.cone([0, 0, -0.78], 0.022, 0.78, HI, G, 0, z); s.ring([0, 0, -0.78], [0.11, 0.11, 0.12], 0xf0c860, S); s.ball([0, 0, -0.76], [0.1, 0.1, 0.03], 0xf0c860, S, 0, [0, 0, 0], true); s.cyl([0, 0, -0.9], 0.02, 0.2, 0x7a1c2c, S, 0, z); break;
    case "flecha": s.cyl([0, 0, -0.55], 0.014, 0.9, 0x8a6a40, S, 0, z); s.crystal([0, 0, -0.2], 0.055, 0.2, HI, G, 0, z); for (let i = 0; i < 3; i++) s.box([Math.sin(i * 2.09) * 0.045, Math.cos(i * 2.09) * 0.045, -0.92], [0.012, 0.1, 0.18], HI, G, 0, [0, 0, -i * 2.09]); break;
    case "lanca": s.cyl([0, 0, -0.62], 0.018, 0.86, 0x5a4030, S, 0, z); s.crystal([0, 0, -0.26], 0.06, 0.26, HI, G, 0, z); s.ring([0, 0, -0.26], 0.04, 0xe8b850, S); break;
    case "revolver":
      s.cyl([0, 0.08, -0.3], 0.07, 0.6, 0x5a5a68, S, 0, z); s.cyl([0, 0.08, 0.005], 0.045, 0.02, HI, G, 0, z); s.cyl([0, 0.05, -0.66], 0.12, 0.24, 0x8a8078, S, 0, z); s.box([0, 0.06, -0.82], [0.1, 0.2, 0.2], 0x5a5a68, S); s.box([0, -0.17, -0.92], [0.09, 0.38, 0.17], 0x7a4424, S, 0, [0.35, 0, 0]); s.ring([0, -0.1, -0.7], [0.07, 0.07, 0.05], 0xe8b850, S, 0, [0, Math.PI / 2, 0]);
      for (let i = 0; i < 6; i++) s.ball([Math.sin(i * 1.047) * 0.075, 0.05 + Math.cos(i * 1.047) * 0.075, -0.54], 0.022, HI, G, 0, [0, 0, 0], true);
      break;
    case "nota": for (const y of [-1, 1]) { s.ball([0, y * 0.22 - 0.2, -0.3], [0.07, 0.15, 0.11], HI, G, 0, [0.4, 0, 0], true); s.box([0, y * 0.22 - 0.2 + 0.32, -0.2], [0.04, 0.66, 0.04], HI, G); } s.box([0, 0.42, -0.2], [0.06, 0.52, 0.12], 0xffe0a0, S, 0, [0, 0, 0]); break;
    case "ponteiro": s.box([0, 0, -0.52], [0.03, 0.055, 0.8], 0xe8c060, S); s.crystal([0, 0, -0.2], 0.09, 0.22, HI, G, 0, z); s.ring([0, 0, -0.32], [0.1, 0.1, 0.1], 0xe8c060, S, 0, [0, Math.PI / 2, 0]); s.ring([0, 0, -0.95], [0.12, 0.12, 0.14], HI, G, 0, [0, Math.PI / 2, 0]); break;
    case "foice": s.cyl([0, 0, -0.5], 0.02, 1, 0x2a2028, S, 0, z); s.grid(12, 4, (r, c) => { const u = r / 11, a = u * 1.7, w = Math.sin((1 - u) * 1.5 + 0.05) * 0.13, k = [0, 0.5, 1, 0.5][c] * w; return [c === 1 ? 0.012 : c === 3 ? -0.012 : 0, Math.sin(a) * (0.55 - k), -(1 - Math.cos(a)) * (0.5 - k)]; }, true, HI, G); break;
  }
  return s.build(true);
}

const VERT = `
attribute vec3 color; attribute vec4 surf; attribute vec4 skinIndex;
attribute vec4 iAt; // lugar e tamanho
attribute vec4 iWay; // direção, quanto já apareceu
attribute vec4 iAct; // passo, corrida, golpe, sorte
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; varying float vG; varying float vS; varying float vH;
#ifdef TROOP
uniform vec3 uPivot[7];
#endif
mat3 facing(vec3 f) { vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0001), f)); return mat3(r, cross(f, r), f); }
void main() {
  vec3 p = position, n = normal; vL = position; vC = color; vG = step(0.5, surf.z); vS = iWay.w; vH = position.y;
#ifdef TROOP
  int b = int(skinIndex.x + 0.5); float a = 0.0; float s = sin(iAct.x);
  if (b == 1 || b == 6) a = s * 0.85 * iAct.y; if (b == 2 || b == 5) a = -s * 0.85 * iAct.y; if (b == 3) a = s * 0.5 * iAct.y;
  // O braço da arma sobe e desce de uma vez.
  if (b == 4) a = -s * 0.35 * iAct.y - (iAct.z < 0.45 ? 2.3 * smoothstep(0.0, 0.4, iAct.z) : 2.3 - 3.1 * smoothstep(0.45, 0.62, iAct.z)) * step(0.001, iAct.z) * (1.0 - smoothstep(0.8, 1.0, iAct.z));
  float ca = cos(a), sa = sin(a); mat3 turn = mat3(1.0, 0.0, 0.0, 0.0, ca, sa, 0.0, -sa, ca);
  p = uPivot[b] + turn * (p - uPivot[b]); n = turn * n;
  p.y += abs(s) * 0.09 * iAct.y; float lean = 0.22 * iAct.y; p.z += p.y * lean * 0.6;
#endif
  mat3 face = facing(normalize(iWay.xyz)); vec4 w = vec4(face * p * iAt.w + iAt.xyz, 1.0);
#ifdef TROOP
  w.y -= (1.0 - smoothstep(0.0, 1.0, iWay.w)) * iAt.w * 1.1 * step(iWay.w, 1.0);
#endif
  vec4 mv = viewMatrix * w; vN = normalize(mat3(viewMatrix) * face * n); vV = -mv.xyz; gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vL; varying float vG; varying float vS; varying float vH;
uniform vec3 uMain; uniform vec3 uDeep; uniform vec3 uHot; uniform float uT;
${NOISE}${BODY}
void main() {
  // vS até 1 aparece; de 1 a 2 se desfaz.
  float g = n2(vL.xy * 9.0 + 2.0) * 0.6 + n2(vL.zy * 13.0) * 0.4; float eat = vS > 1.0 ? (vS - 1.0) * 1.05 : (1.0 - vS) * 0.9; if (g < eat) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 c = body(vC, vG, n, normalize(vV), vL * 2.2, uT, uMain, uDeep, uHot); c = mix(c, uHot * 1.3, smoothstep(eat + 0.16, eat, g) * step(0.001, eat));
  float a = smoothstep(0.7, 2.6, length(vV)); if (a < 0.01) discard; gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

/** Quantos cabem numa turma. */
export const MOST = 64;

export type Unit = { x: number; y: number; z: number; size: number; dx: number; dy: number; dz: number; show: number; phase: number; run: number; act: number };
export const unit = (): Unit => ({ x: 0, y: 0, z: 0, size: 1, dx: 0, dy: 0, dz: 1, show: 0, phase: 0, run: 0, act: 0 });

export type Crowd = { readonly units: Unit[]; end: () => void };
type Host = Crowd & { key: string; mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; at: THREE.InstancedBufferAttribute; way: THREE.InstancedBufferAttribute; act: THREE.InstancedBufferAttribute; busy: boolean; units: Unit[] };

export class Legions {
  private readonly hosts: Host[] = [];
  private readonly rigs = new Map<string, Rig>();
  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  private host(key: string, troop: boolean): Host {
    const idle = this.hosts.find((h) => !h.busy && h.key === key);
    if (idle) return idle;
    let r = this.rigs.get(key);
    if (!r) this.rigs.set(key, (r = troop ? rig(key as TroopKind) : { geo: arm(key.slice(4) as ArmKind), pivots: [], stride: 1 }));
    const geo = new THREE.InstancedBufferGeometry();
    for (const name of ["position", "normal", "color", "surf", "skinIndex"]) geo.setAttribute(name, r.geo.getAttribute(name));
    geo.setIndex(r.geo.index);
    const attr = (name: string) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    };
    const at = attr("iAt"), way = attr("iWay"), act = attr("iAct");
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, defines: troop ? { TROOP: "" } : {},
      uniforms: { uMain: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uT: { value: 0 }, ...(troop ? { uPivot: { value: r.pivots.map((p) => new THREE.Vector3(...p)) } } : {}) },
      side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = troop ? 10.8 : 11.6;
    geo.instanceCount = 0;
    const h: Host = { key, mesh, at, way, act, busy: false, units: [], end: () => { h.busy = false; h.units = []; mesh.removeFromParent(); } };
    this.hosts.push(h);
    return h;
  }
  private open(key: string, troop: boolean, pal: Pal, n: number): Crowd {
    const h = this.host(key, troop);
    h.busy = true;
    h.units = Array.from({ length: Math.min(MOST, n) }, unit);
    const u = h.mesh.material.uniforms;
    u.uMain.value.set(pal.main); u.uDeep.value.set(pal.deep); u.uHot.value.set(pal.hot);
    this.scene.add(h.mesh);
    return h;
  }
  troop(kind: TroopKind, pal: Pal, n: number) {
    return this.open(kind, true, pal, n);
  }
  arms(kind: ArmKind, pal: Pal, n: number) {
    return this.open(`arma${kind}`, false, pal, n);
  }
  stride(kind: TroopKind) {
    return this.rigs.get(kind)?.stride ?? 1;
  }

  update(t: number) {
    let live = false;
    for (const h of this.hosts) {
      if (!h.busy) continue;
      live = true;
      let k = 0;
      for (const u of h.units) {
        if (u.show <= 0 || u.show >= 2) continue;
        h.at.setXYZW(k, u.x, u.y, u.z, u.size);
        h.way.setXYZW(k, u.dx, u.dy, u.dz, u.show);
        h.act.setXYZW(k, u.phase, u.run, u.act, 0);
        k++;
      }
      h.mesh.geometry.instanceCount = k;
      h.mesh.visible = k > 0;
      h.at.needsUpdate = h.way.needsUpdate = h.act.needsUpdate = true;
      h.mesh.material.uniforms.uT.value = t;
    }
    return live;
  }

  rehearse(pal: Pal, x: number, y: number, z: number) {
    const keys = [...new Set(this.hosts.map((h) => h.key))];
    if (!keys.some((k) => k.startsWith("arma"))) keys.push("armaespada");
    if (!keys.some((k) => !k.startsWith("arma"))) keys.push("esqueleto");
    for (const key of keys) for (const u of this.open(key, !key.startsWith("arma"), pal, 1).units) Object.assign(u, { x, y, z, size: 0.002, dz: 1, show: 1 });
    this.update(0);
  }
  prepare(kind: TroopKind | null, armKind: ArmKind | null) {
    if (kind) this.host(kind, true);
    if (armKind) this.host(`arma${armKind}`, false);
  }
  clear() {
    for (const h of this.hosts) if (h.busy) h.end();
  }
  dispose() {
    this.clear();
    for (const h of this.hosts) {
      h.mesh.geometry.dispose();
      h.mesh.material.dispose();
    }
    for (const r of this.rigs.values()) r.geo.dispose();
    this.hosts.length = 0;
    this.rigs.clear();
  }
}
