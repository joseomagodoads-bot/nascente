import { acquireBoss, hasBossModel, type BossActor } from "./boss-model";
import { portrait } from "./portrait-rig";
import { acquireHD, hasHD, prepareHD } from "./hd-model";
import * as THREE from "three";
import { BONE_SHADOW } from "@/game/sculpt";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Oficina dos monstros. Cada espécie é um `Look`: um corpo base (`a`) e os
 * detalhes que a distinguem. As peças de uma mesma junta viram uma malha só,
 * com a cor nos vértices, e a forma pronta fica guardada: nascer de novo é
 * barato e um monstro inteiro custa poucas chamadas de desenho.
 *
 * Todo corpo olha para +z, tem a altura de uma pessoa e o tamanho vem do motor.
 */
export type Body =
  | "fera" | "cervo" | "gente" | "bruto" | "gosma" | "arvore" | "aranha" | "sapo" | "cobra" | "alma" | "inseto"
  | "planta" | "ave" | "genio" | "nucleo" | "olho" | "dragao" | "hidra" | "abismo" | "tita" | "fungo" | "veio" | "lacraia";

export type Arms = "nada" | "garras" | "espada" | "duas" | "montante" | "machado" | "malho" | "lanca" | "tridente" | "cajado" | "arco";

export type Look = {
  a: Body;
  /** Cor do corpo, do detalhe e do que brilha. */
  c: number;
  b: number;
  g: number;
  skin?: number;
  arm?: Arms;
  cape?: number;
  /** Pares de asas (gente e fera) e pares de chifres. */
  wings?: number;
  horns?: number;
  legs?: number;
  mane?: number;
  tail?: number;
  bulk?: number;
  snout?: number;
  big?: number;
} & Partial<Record<Flag, boolean>>;

type Flag =
  | "hood" | "ears" | "bones" | "limp" | "robe" | "hat" | "wraps" | "plate" | "shield" | "beard" | "tailH" | "bare" | "halo" | "magma" | "mask" | "boss"
  | "tusks" | "moss" | "spikes" | "sun" | "beak" | "low" | "sting" | "claws" | "shell" | "horn" | "worm" | "veil" | "scythe" | "bald" | "face" | "bat" | "fire"
  | "fur" | "rock" | "crown" | "star";

export type Joint = {
  name: string;
  o: THREE.Object3D;
  /** Repouso. */
  rx: number; ry: number; rz: number;
  px: number; py: number; pz: number;
  /** Alvo deste quadro, somado ao repouso. */
  tx: number; ty: number; tz: number;
  mx: number; my: number; mz: number;
};

export type MonsterRig = {
  group: THREE.Group;
  look: Look;
  joints: Joint[];
  /** Uma chave pode mover várias juntas (os gomos do pescoço, os pares de asas). */
  tags: Map<string, Joint[]>;
  height: number;
  /** Espinhos que crescem com o estágio. */
  crest: THREE.Object3D[];
  solid: THREE.MeshLambertMaterial;
  glow: THREE.MeshBasicMaterial;
  glowColor: THREE.Color;
  aura: THREE.Mesh;
  bossBody?: (phase2: boolean) => BossActor;
  updatePortrait?: () => void;
  /** Esmaece quem está no limite do que se enxerga: 0 sumido, 1 inteiro. */
  veil(alpha: number): void;
  /** Troca entre a malha de perto e a de longe. */
  near(on: boolean): void;
  /** Liga a sombra só de quem está perto. */
  shade(on: boolean): void;
  dispose(): void;
};

/* ---------- formas ---------- */

function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) {
    const n = g.getAttribute("position").count;
    g.setIndex(Array.from({ length: n }, (_, i) => i));
  }
  g.deleteAttribute("uv");
  return g;
}

const SHAPES = {
  ball: indexed(new THREE.SphereGeometry(0.5, 12, 9)),
  rock: indexed(new THREE.IcosahedronGeometry(0.5, 0)),
  rock2: indexed(new THREE.DodecahedronGeometry(0.5, 0)),
  box: indexed(new THREE.BoxGeometry(1, 1, 1)),
  cone: indexed(new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0)),
  cyl: indexed(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
  gem: indexed(new THREE.OctahedronGeometry(0.5, 0)),
  ring: indexed(new THREE.TorusGeometry(0.5, 0.06, 6, 22)),
  skirt: indexed(new THREE.CylinderGeometry(0.3, 0.5, 1, 14, 3, true)),
  hood: indexed(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64)),
} as const;

type Shape = keyof typeof SHAPES;

/** As mesmas formas com menos lados, para quem está longe. */
const ROUGH: Partial<Record<Shape, THREE.BufferGeometry>> = {
  ball: indexed(new THREE.SphereGeometry(0.51, 7, 5)),
  cone: indexed(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0)),
  cyl: indexed(new THREE.CylinderGeometry(0.5, 0.5, 1, 6)),
  ring: indexed(new THREE.TorusGeometry(0.5, 0.06, 4, 12)),
  skirt: indexed(new THREE.CylinderGeometry(0.3, 0.5, 1, 9, 2, true)),
  hood: indexed(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.64)),
};
type V3 = [number, number, number];

type JointPlan = { name: string; parent: string | null; pos: V3; rot: V3; tags: string[]; solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] };

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpC = new THREE.Color();

/** Pinta os vértices: mais claro em cima, mais escuro embaixo, com um grão leve. */
function paint(g: THREE.BufferGeometry, hex: number, flat: boolean) {
  tmpC.set(hex);
  const pos = g.getAttribute("position");
  const norm = g.getAttribute("normal");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const grain = Math.sin(pos.getX(i) * 91.7 + pos.getY(i) * 47.3 + pos.getZ(i) * 71.9) * 0.05;
    const l = flat ? 1 : 0.8 + norm.getY(i) * 0.22 + grain;
    col[i * 3] = tmpC.r * l;
    col[i * 3 + 1] = tmpC.g * l;
    col[i * 3 + 2] = tmpC.b * l;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

class Kit {
  readonly plan: JointPlan[] = [];
  readonly crests: THREE.BufferGeometry[][] = [[], [], []];
  crestOn = "body";
  height = 1.8;

  constructor(private readonly rough = false, private readonly jointsOnly = false) {}

  j(name: string, parent: string | null, x: number, y: number, z: number, rot: V3 = [0, 0, 0], ...tags: string[]) {
    this.plan.push({ name, parent, pos: [x, y, z], rot, tags: [name, ...tags], solid: [], glow: [] });
    return name;
  }

  private at(name: string) {
    const p = this.plan.find((q) => q.name === name);
    if (!p) throw new Error(`junta ${name}`);
    return p;
  }

  private form(shape: Shape | THREE.BufferGeometry, s: V3, p: V3, r: V3) {
    const g = (typeof shape === "string" ? ((this.rough && ROUGH[shape]) || SHAPES[shape]) : shape).clone();
    tmpM.compose(new THREE.Vector3(...p), tmpQ.setFromEuler(tmpE.set(...r)), new THREE.Vector3(...s));
    g.applyMatrix4(tmpM);
    return g;
  }

  put(joint: string, shape: Shape | THREE.BufferGeometry, color: number, s: V3, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    if (this.jointsOnly) return;
    this.at(joint).solid.push(paint(this.form(shape, s, p, r), color, false));
  }

  shine(joint: string, shape: Shape | THREE.BufferGeometry, color: number, s: V3, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    if (this.jointsOnly) return;
    this.at(joint).glow.push(paint(this.form(shape, s, p, r), color, true));
  }

  /** Osso com carne: desce de y=0 até -len, com uma bola na articulação. */
  limb(joint: string, len: number, r0: number, r1: number, color: number) {
    if (this.jointsOnly) return;
    const g = indexed(new THREE.CylinderGeometry(r0, r1, len, this.rough ? 6 : 9));
    this.put(joint, g, color, [1, 1, 1], [0, -len / 2, 0]);
    this.put(joint, "ball", color, [r0 * 2.1, r0 * 2.1, r0 * 2.1]);
    this.put(joint, "ball", color, [r1 * 2, r1 * 2, r1 * 2], [0, -len, 0]);
  }

  spike(level: 1 | 2 | 3, color: number, len: number, p: V3, r: V3, fat = 0.35) {
    this.crests[level - 1].push(paint(this.form("cone", [len * fat, len, len * fat], p, r), color, false));
  }

  horn(joint: string, color: number, p: V3, r: V3, len: number, bend: number, fat = 0.05, n = 5) {
    const dir = new THREE.Vector3();
    const at = new THREE.Vector3(...p);
    const e = new THREE.Euler(...r);
    for (let i = 0; i < n; i++) {
      const seg = len / n;
      const w = fat * 2 * (1 - i / (n + 0.4));
      this.put(joint, "cone", color, [w * 1.25, seg * 1.8, w * 1.25], [at.x, at.y, at.z], [e.x, e.y, e.z]);
      dir.set(0, seg, 0).applyEuler(e);
      at.add(dir);
      e.x += bend / n;
      e.z *= 1 + 0.05 * i;
    }
  }
}

/** Membrana entre dedos, para asa de couro. */
function membrane(pts: V3[], ribs: number[][]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts.flat()), 3));
  g.setIndex(ribs.flat());
  g.computeVertexNormals();
  return g;
}

const dim = (hex: number, m: number) => new THREE.Color(hex).multiplyScalar(m).getHex();
const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/* ---------- partes comuns ---------- */

type WingStyle = "couro" | "pena" | "luz";

function wing(k: Kit, parent: string, id: number, side: 1 | -1, at: V3, len: number, tilt: number, look: Look, style: WingStyle) {
  const s = side > 0 ? "L" : "R";
  const a = k.j(`wing${id}${s}`, parent, at[0] * side, at[1], at[2], [0, side * 0.35, side * tilt], `wing${s}`);
  const b = k.j(`tip${id}${s}`, a, len * 0.5 * side, 0, 0, [0, 0, 0], `tip${s}`);
  const h = len * 0.5;
  const w = side;
  if (style === "couro") {
    const skin = mix(look.b, look.c, 0.35);
    k.put(a, "cone", look.c, [0.09 * len, h * 1.08, 0.09 * len], [0, 0, 0], [0, 0, -w * Math.PI * 0.5]);
    k.put(a, membrane([[0, 0, 0], [w * h, 0, 0], [w * h * 0.96, 0, -h * 0.95], [w * h * 0.45, 0, -h * 0.8], [0, 0, -h * 0.75]], [[0, 1, 2], [0, 2, 3], [0, 3, 4]]), skin, [1, 1, 1]);
    k.put(b, "cone", look.c, [0.07 * len, h * 1.1, 0.07 * len], [0, 0, 0], [0, w * 0.1, -w * Math.PI * 0.5]);
    k.put(b, "cone", look.c, [0.04 * len, h, 0.04 * len], [0, 0, 0], [-Math.PI * 0.5, 0, -w * 0.15]);
    k.put(b, membrane([[0, 0, 0], [w * h * 1.1, 0, -h * 0.05], [w * h * 0.72, 0, -h * 0.6], [w * h * 0.42, 0, -h * 0.98], [-w * h * 0.04, 0, -h * 0.95]], [[0, 1, 2], [0, 2, 3], [0, 3, 4]]), skin, [1, 1, 1]);
    return;
  }
  const quill = style === "luz" ? k.shine.bind(k) : k.put.bind(k);
  k.put(a, "ball", look.c, [h * 1.1, h * 0.16, h * 0.24], [w * h * 0.5, 0, 0]);
  k.put(b, "ball", look.c, [h * 1.0, h * 0.13, h * 0.2], [w * h * 0.4, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    const l = h * (0.72 + u * 0.22);
    k.put(a, "ball", i % 2 ? look.c : mix(look.c, look.b, 0.25), [h * 0.24, 0.025, l], [w * h * (0.12 + u * 0.84), -0.015 * i, -l * 0.46], [0, w * -0.06, 0]);
  }
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const turn = u * 1.25;
    const l = h * (0.95 + u * 0.25);
    const cx = w * h * (0.05 + u * 0.72);
    quill(b, "ball", style === "luz" ? mix(look.c, look.g, 0.6) : i > 3 ? look.b : look.c, [h * 0.22, 0.02, l], [cx + w * Math.sin(turn) * l * 0.42, -0.012 * i, -Math.cos(turn) * l * 0.42], [0, -w * turn, 0]);
  }
}

function eyes(k: Kit, joint: string, color: number, x: number, y: number, z: number, size: number) {
  for (const s of [1, -1]) {
    k.put(joint, "ball", 0x0c0a0a, [size * 1.5, size * 1.4, size], [x * s, y, z - size * 0.15]);
    k.shine(joint, "ball", color, [size, size, size], [x * s, y, z + size * 0.12]);
  }
}

function teeth(k: Kit, joint: string, n: number, w: number, y: number, z: number, len: number, up: boolean) {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    k.put(joint, "cone", 0xf0e6cc, [len * 0.45, len, len * 0.45], [u * w, y, z - Math.abs(u) * w * 0.7], [up ? 0 : Math.PI, 0, 0]);
  }
}

function weapon(k: Kit, hand: string, side: "L" | "R", look: Look) {
  const steel = look.magma ? 0x3a3030 : look.plate ? mix(look.c, 0xd8dce0, 0.6) : 0xb8bcc0;
  const kind = look.arm ?? "nada";
  if (kind === "nada") return;
  if (kind === "garras") {
    for (let i = -1; i <= 1; i++) k.put(hand, "cone", 0x1c1414, [0.035, 0.17, 0.035], [i * 0.04, -0.06, 0.02], [Math.PI * 0.9, 0, 0]);
    return;
  }
  const w = k.j(`weapon${side}`, hand, 0, -0.03, 0.02, [Math.PI * 0.5, 0, 0], "weapon");
  const wood = 0x4a3424;
  const hot = look.magma || look.boss;
  const blade = (len: number, wide: number) => {
    k.put(w, "box", steel, [wide, len, 0.03], [0, len / 2 + 0.12, 0]);
    k.put(w, "cone", steel, [wide * 1.02, wide * 1.5, 0.03], [0, len + 0.12, 0]);
    k.put(w, "box", look.b, [wide * 3.4, 0.05, 0.07], [0, 0.11, 0]);
    k.put(w, "cyl", wood, [0.045, 0.24, 0.045], [0, 0, 0]);
    k.put(w, "ball", look.b, [0.08, 0.08, 0.08], [0, -0.13, 0]);
    if (hot) k.shine(w, "box", look.g, [wide * 0.28, len * 0.86, 0.042], [0, len / 2 + 0.14, 0]);
  };
  if (kind === "espada" || kind === "duas") blade(0.72, 0.07);
  else if (kind === "montante") blade(1.25, 0.13);
  else if (kind === "machado") {
    k.put(w, "cyl", wood, [0.05, 1.0, 0.05], [0, 0.35, 0]);
    k.put(w, "ball", steel, [0.42, 0.36, 0.05], [0.14, 0.76, 0]);
    k.put(w, "cone", steel, [0.08, 0.2, 0.05], [0, 0.84, 0]);
  } else if (kind === "malho") {
    k.put(w, "cyl", wood, [0.055, 1.05, 0.055], [0, 0.36, 0]);
    k.put(w, "box", look.magma ? 0x2c2220 : steel, [0.26, 0.24, 0.42], [0, 0.9, 0]);
    k.put(w, "box", look.b, [0.29, 0.07, 0.45], [0, 0.9, 0]);
    if (hot) k.shine(w, "box", look.g, [0.18, 0.16, 0.435], [0, 0.9, 0]);
  } else if (kind === "lanca") {
    k.put(w, "cyl", look.b, [0.04, 1.9, 0.04], [0, 0.35, 0]);
    k.shine(w, "gem", look.g, [0.13, 0.55, 0.05], [0, 1.45, 0]);
    k.put(w, "ring", look.b, [0.24, 0.24, 0.24], [0, 1.2, 0]);
  } else if (kind === "tridente") {
    k.put(w, "cyl", 0x2a1c18, [0.04, 1.2, 0.04], [0, 0.3, 0]);
    k.put(w, "box", 0x2a1c18, [0.24, 0.04, 0.04], [0, 0.9, 0]);
    for (const x of [-0.1, 0, 0.1]) k.shine(w, "cone", look.g, [0.045, 0.26, 0.045], [x, 0.9, 0]);
  } else if (kind === "cajado") {
    k.put(w, "cyl", wood, [0.045, 1.5, 0.045], [0, 0.25, 0]);
    k.put(w, "ring", wood, [0.26, 0.26, 0.3], [0, 1.08, 0]);
    k.shine(w, "gem", look.g, [0.15, 0.2, 0.15], [0, 1.08, 0]);
  } else if (kind === "arco") {
    for (const s of [1, -1]) {
      k.put(w, "cone", wood, [0.045, 0.5, 0.045], [0, 0.02 * s, 0.02], [s > 0 ? 0.35 : Math.PI - 0.35, 0, 0]);
      k.put(w, "cone", wood, [0.03, 0.28, 0.03], [0, s * 0.42, 0.17], [s > 0 ? -0.35 : Math.PI + 0.35, 0, 0]);
    }
    k.put(w, "box", 0xe8e0c8, [0.008, 1.3, 0.008], [0, 0, 0.06]);
  }
}

/* ---------- corpos ---------- */

function gente(k: Kit, l: Look) {
  const skin = l.bones ? l.c : (l.skin ?? l.c);
  const cloth = l.bare ? skin : l.c;
  const fat = l.bones ? 0.5 : l.plate ? 1.28 : 1;
  const hd = l.big ?? 1;
  k.crestOn = "chest";
  k.j("body", null, 0, 0.92, 0);
  if (!l.bones) k.put("body", "ball", dim(cloth, 0.8), [0.34 * fat, 0.26, 0.26 * fat]);
  else k.put("body", "box", skin, [0.26, 0.08, 0.14]);
  for (const [s, x] of [["L", 0.11], ["R", -0.11]] as const) {
    k.j(`leg${s}`, "body", x * (l.plate ? 1.2 : 1), -0.04, 0);
    k.limb(`leg${s}`, 0.42, 0.09 * fat, 0.065 * fat, l.robe ? dim(l.c, 0.6) : l.bare ? skin : dim(cloth, 0.7));
    k.j(`shin${s}`, `leg${s}`, 0, -0.42, 0, [0.06, 0, 0]);
    k.limb(`shin${s}`, 0.38, 0.062 * fat, 0.045 * fat, l.plate ? l.c : l.bare || l.bones ? skin : 0x2e261e);
    k.put(`shin${s}`, "ball", l.plate ? l.b : l.bare || l.bones ? dim(skin, 0.8) : 0x241c16, [0.12 * fat, 0.1, 0.26], [0, -0.41, 0.05]);
    if (l.plate) k.put(`shin${s}`, "ball", l.b, [0.16, 0.16, 0.14], [0, 0, 0.05]);
  }
  if (l.robe) {
    k.put("body", "skirt", l.c, [0.62, 0.86, 0.56], [0, -0.42, 0]);
    k.put("body", "skirt", l.b, [0.66, 0.1, 0.6], [0, -0.82, 0]);
  } else if (!l.bones && !l.bare) k.put("body", "skirt", dim(l.b, 0.9), [0.46 * fat, 0.26, 0.4 * fat], [0, -0.13, 0]);
  k.j("chest", "body", 0, 0.1, 0);
  if (l.bones) {
    k.put("chest", "cyl", skin, [0.06, 0.5, 0.06], [0, 0.22, -0.04]);
    for (let i = 0; i < 4; i++) k.put("chest", "ring", skin, [0.34 - i * 0.02, 0.24, 0.5], [0, 0.42 - i * 0.09, 0], [Math.PI / 2, 0, 0]);
  } else {
    k.put("chest", "ball", cloth, [0.38 * fat, 0.44, 0.27 * fat], [0, 0.14, 0]);
    k.put("chest", "ball", cloth, [0.46 * fat, 0.4, 0.3 * fat], [0, 0.33, 0.01]);
    k.put("chest", "cyl", l.b, [0.36 * fat, 0.07, 0.28 * fat], [0, 0, 0]);
  }
  if (l.plate) {
    k.put("chest", "rock2", l.c, [0.6, 0.52, 0.44], [0, 0.3, 0.02]);
    k.put("chest", "box", l.b, [0.06, 0.42, 0.05], [0, 0.28, 0.21]);
    for (const s of [1, -1]) {
      k.put("chest", "ball", l.c, [0.3, 0.24, 0.32], [0.33 * s, 0.48, 0]);
      k.put("chest", "ring", l.b, [0.28, 0.3, 0.3], [0.33 * s, 0.43, 0], [Math.PI / 2, 0, 0]);
    }
  }
  if (l.magma) for (const [x, y, r] of [[0.1, 0.36, 0.4], [-0.12, 0.24, -0.5], [0.02, 0.1, 1.2]]) k.shine("chest", "box", l.g, [0.03, 0.2, 0.03], [x, y, 0.23], [0, 0, r]);
  if (l.wraps) for (let i = 0; i < 5; i++) k.put("chest", "ring", i % 2 ? l.b : dim(l.c, 1.1), [0.4, 0.3, 0.5], [0, 0.04 + i * 0.1, 0], [Math.PI / 2 + (i % 2 ? 0.2 : -0.2), 0.15, 0]);
  if (l.bare && !l.wraps) k.put("chest", "box", l.b, [0.05, 0.5, 0.3], [0, 0.26, 0], [0, 0, 0.6]);

  k.j("neck", "chest", 0, 0.54, 0);
  k.put("neck", "cyl", skin, [0.11, 0.14, 0.11], [0, 0.02, 0]);
  k.j("head", "neck", 0, 0.08, 0.01);
  const H = 0.27 * hd;
  if (l.plate && !l.boss) {
    k.put("head", "rock2", l.c, [0.34, 0.4, 0.36], [0, 0.13, 0]);
    k.put("head", "box", 0x0c0a0c, [0.24, 0.045, 0.06], [0, 0.15, 0.15]);
    k.put("head", "box", l.b, [0.04, 0.3, 0.05], [0, 0.18, 0.15]);
    k.shine("head", "box", l.g, [0.17, 0.022, 0.05], [0, 0.15, 0.165]);
    k.put("head", "cone", l.b, [0.06, 0.22, 0.3], [0, 0.3, -0.04]);
  } else {
    const face = l.mask ? l.b : skin;
    k.put("head", "ball", face, [H * 0.86, H * 1.1, H * 0.95], [0, H * 0.5, 0]);
    k.put("head", "ball", face, [H * 0.62, H * 0.5, H * 0.66], [0, H * 0.18, H * 0.1]);
    if (l.bones) {
      eyes(k, "head", l.g, H * 0.2, H * 0.55, H * 0.4, 0.055);
      k.put("head", "cone", 0x18120e, [0.03, 0.05, 0.03], [0, H * 0.3, H * 0.46]);
    } else eyes(k, "head", l.boss || l.mask || l.horns || l.halo || l.hood || l.arm === "nada" ? l.g : 0xf0e8d8, H * 0.19, H * 0.55, H * 0.42, 0.038 * hd);
    if (!l.mask && !l.bones) {
      k.put("head", "cone", dim(face, 0.95), [0.045, 0.08, 0.05], [0, H * 0.32, H * 0.42], [0.35, 0, 0]);
      k.j("jaw", "head", 0, H * 0.16, H * 0.12);
      k.put("jaw", "ball", dim(face, 0.82), [H * 0.5, H * 0.2, H * 0.55], [0, -0.012, H * 0.14]);
    }
    if (l.mask) k.shine("head", "box", l.g, [0.02, H * 0.7, 0.02], [0, H * 0.45, H * 0.49]);
  }
  if (l.halo && l.bare) {
    // Cachos dourados.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const up = 0.95 - (i / 14) * 0.62;
      const wide = Math.sqrt(Math.max(0, 1 - (up - 0.45) ** 2 * 3)) * 0.44;
      const z = Math.cos(a) * H * wide - H * 0.1;
      if (z > H * 0.22 && up < 0.8) continue;
      k.put("head", "ball", i % 2 ? l.b : mix(l.b, 0xffffff, 0.25), [H * 0.46, H * 0.4, H * 0.46], [Math.sin(a) * H * wide, H * (up + 0.08), z]);
    }
  }
  if (l.hood) {
    k.put("head", "hood", l.c, [H * 1.28, H * 1.42, H * 1.36], [0, H * 0.52, -0.03], [-0.42, 0, 0]);
    k.put("chest", "ball", l.c, [0.5, 0.18, 0.36], [0, 0.5, -0.02]);
  }
  if (l.hat) {
    k.put("head", "cyl", l.b, [0.62, 0.03, 0.62], [0, H * 0.86, 0], [-0.1, 0, 0]);
    k.put("head", "cone", l.b, [0.34, 0.34, 0.34], [0, H * 0.86, -0.01], [-0.15, 0, 0.1]);
    k.put("head", "cone", l.b, [0.16, 0.26, 0.16], [-0.03, H * 0.86 + 0.24, -0.06], [-0.7, 0, 0.3]);
    for (let i = 0; i < 6; i++) k.put("head", "ball", 0x5a6448, [0.05, 0.42, 0.05], [Math.cos(i * 0.62 + 3.2) * 0.13, 0.02, Math.sin(i * 0.62 + 3.2) * 0.12]);
  }
  if (l.ears) for (const s of [1, -1]) k.put("head", "cone", skin, [0.09, 0.26, 0.05], [0.12 * s, H * 0.5, 0], [0, 0, -s * 1.35]);
  if (l.beard) {
    k.put("head", "cone", l.boss ? 0xd8e8f0 : l.b, [0.2, l.boss ? 0.5 : 0.32, 0.12], [0, 0.07, 0.1], [Math.PI - 0.12, 0, 0]);
    k.put("head", "hood", l.boss ? 0xd8e8f0 : l.b, [H * 1.02, H * 1.1, H * 1.08], [0, H * 0.6, -0.02], [-0.5, 0, 0]);
  }
  for (let i = 0; i < (l.horns ?? 0); i++) {
    for (const s of [1, -1]) {
      const len = 0.42 - i * 0.1 + (l.boss ? 0.14 : 0);
      k.horn("head", l.boss && l.a === "gente" && l.beard ? 0xd8eef8 : mix(l.b, 0x181010, 0.4), [0.09 * s, H * (0.92 - i * 0.18), 0.03 - i * 0.06], [0.1 - i * 0.5, 0, -s * (0.6 + i * 0.35)], len, i % 2 ? 0.9 : -0.7, 0.045);
    }
  }
  if (l.halo) {
    k.j("halo", "head", 0, H * (l.boss ? 0.6 : 1.25), l.boss ? -0.2 : -0.02, [l.boss ? 0 : Math.PI / 2 - 0.12, 0, 0]);
    const R = l.boss ? 0.95 : 0.4;
    k.shine("halo", "ring", l.g, [R, R, R * 0.6]);
    if (l.boss) {
      k.shine("halo", "ring", l.b, [R * 0.72, R * 0.72, R * 0.5]);
      for (let i = 0; i < 12; i++) k.shine("halo", "gem", i % 3 ? l.b : l.g, [0.05, i % 3 ? 0.16 : 0.3, 0.03], [Math.sin((i / 12) * 6.283) * R * 0.6, Math.cos((i / 12) * 6.283) * R * 0.6, 0], [0, 0, (-i / 12) * 6.283]);
    }
  }
  for (const [s, x] of [["L", 0.25], ["R", -0.25]] as const) {
    k.j(`arm${s}`, "chest", x * (l.plate ? 1.22 : 1), 0.44, 0, [0, 0, x > 0 ? 0.12 : -0.12]);
    k.limb(`arm${s}`, 0.29, 0.068 * fat, 0.05 * fat, l.robe ? l.c : l.bare || l.bones ? skin : cloth);
    k.j(`fore${s}`, `arm${s}`, 0, -0.29, 0, [-0.35, 0, 0]);
    k.limb(`fore${s}`, 0.26, 0.052 * fat, 0.038 * fat, l.plate ? l.c : skin);
    if (l.robe) k.put(`fore${s}`, "skirt", l.c, [0.24, 0.24, 0.24], [0, -0.13, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.29, 0);
    k.put(`hand${s}`, "ball", l.plate ? l.b : skin, [0.085, 0.11, 0.1]);
    if (l.arm === "nada" || l.arm === "garras") for (let i = -1; i <= 1; i++) k.put(`hand${s}`, "cone", dim(skin, 0.7), [0.03, 0.12, 0.03], [i * 0.03, -0.03, 0.02], [Math.PI * 0.92, 0, 0]);
  }
  weapon(k, "handR", "R", l);
  if (l.arm === "duas" || l.arm === "garras") weapon(k, "handL", "L", l);
  if (l.shield) {
    k.put("foreL", "ball", l.b, [0.1, 0.72, 0.52], [0.1, -0.14, 0.04]);
    k.put("foreL", "ball", l.c, [0.12, 0.62, 0.43], [0.11, -0.14, 0.04]);
    k.shine("foreL", "gem", l.g, [0.06, 0.2, 0.12], [0.17, -0.14, 0.04]);
  }
  if (l.cape !== undefined) {
    let hook = "chest";
    for (let i = 0; i < 3; i++) {
      k.j(`cape${i}`, hook, 0, i === 0 ? 0.5 : -0.36, i === 0 ? -0.2 : 0, [i === 0 ? 0.12 : 0, 0, 0], "cape");
      k.put(`cape${i}`, "box", l.cape, [0.52 + i * 0.1, 0.38, 0.02], [0, -0.18, 0]);
      if (i === 2) k.put(`cape${i}`, "box", l.b, [0.73, 0.05, 0.025], [0, -0.35, 0]);
      hook = `cape${i}`;
    }
  }
  const wings = l.wings ?? 0;
  const bat = !!l.horns;
  if (wings > 0 && wings < 4) {
    for (let i = 0; i < wings; i++) for (const s of [1, -1] as const) wing(k, "chest", i, s, [0.1, 0.42 - i * 0.2, -0.16], (l.boss ? 2.1 : 1.5) - i * 0.4, 0.5 - i * 0.75, l, bat ? "couro" : "pena");
  } else if (wings >= 4) {
    for (let i = 0; i < 3; i++) for (const s of [1, -1] as const) wing(k, "chest", i, s, [0.1, 0.52 - i * 0.18, -0.18], [2.1, 2.4, 1.7][i], [1, 0.15, -0.6][i], l, i === 1 ? "luz" : "pena");
  }
  if (l.tailH) tail(k, "body", 4, [0, -0.02, -0.12], 0.26, 0.05, skin, l.g, true);
  const y = 0.4;
  k.spike(1, l.b, 0.2, [0.3 * fat, y, 0], [0, 0, -0.7]);
  k.spike(1, l.b, 0.2, [-0.3 * fat, y, 0], [0, 0, 0.7]);
  k.spike(2, l.b, 0.32, [0.27 * fat, y + 0.03, -0.09], [-0.3, 0, -0.45]);
  k.spike(2, l.b, 0.32, [-0.27 * fat, y + 0.03, -0.09], [-0.3, 0, 0.45]);
  for (let i = 0; i < 3; i++) k.spike(3, l.b, 0.42 - i * 0.07, [0, 0.42 - i * 0.16, -0.13], [-0.95, 0, 0]);
  k.height = 1.78 + (hd - 1) * 0.3 + (l.horns ? 0.25 : 0) + (l.hat ? 0.3 : 0) + (l.halo ? 0.25 : 0);
}

function tail(k: Kit, parent: string, n: number, at: V3, seg: number, r: number, color: number, tip: number, barb = false, tag = "tail") {
  let hook = parent;
  for (let i = 0; i < n; i++) {
    const name = `${tag}${i}`;
    k.j(name, hook, i ? 0 : at[0], i ? 0 : at[1], i ? -seg : at[2], [i ? 0 : -0.35, 0, 0], tag);
    const w = r * (1 - (i / n) * 0.7);
    const g = indexed(new THREE.CylinderGeometry(w, r * (1 - ((i + 1) / n) * 0.7), seg * 1.05, 8).rotateX(-Math.PI / 2));
    k.put(name, g, color, [1, 1, 1], [0, 0, -seg / 2]);
    k.put(name, "ball", color, [w * 2, w * 2, w * 2]);
    hook = name;
  }
  if (barb) k.put(hook, "cone", tip, [0.13, 0.2, 0.05], [0, 0, -seg], [-Math.PI / 2, 0, 0]);
  return hook;
}

function fera(k: Kit, l: Look) {
  const b = l.bulk ?? 1;
  const low = l.low ? 1 : 0;
  const hy = low ? 0.42 : 0.74;
  const belly = l.magma ? dim(l.c, 0.8) : mix(l.c, 0xffffff, 0.12);
  k.j("body", null, 0, hy, 0);
  k.put("body", "ball", l.c, [0.46 * b, 0.48 * b, 0.72], [0, 0.04, 0.24]);
  k.put("body", "ball", belly, [0.38 * b, 0.4 * b, 0.86], [0, -0.01, -0.06]);
  k.put("body", "ball", l.c, [0.4 * b, 0.42 * b, 0.56], [0, 0.03, -0.36]);
  k.j("neck", "body", 0, 0.12, 0.48);
  k.put("neck", "ball", l.c, [0.3 * b, 0.34 * b, 0.42], [0, 0.06, 0.06], [-0.5, 0, 0]);
  k.j("head", "neck", 0, low ? 0.02 : 0.2, 0.18);
  const sn = l.snout ?? 1;
  k.put("head", "ball", l.c, [0.3 * Math.sqrt(b), 0.29, 0.34], [0, 0.03, 0.05]);
  if (l.beak) {
    k.put("head", "ball", l.b, [0.29, 0.28, 0.32], [0, 0.04, 0.04]);
    k.put("head", "cone", l.g, [0.15, 0.3, 0.17], [0, 0.03, 0.16], [Math.PI / 2 + 0.25, 0, 0]);
    k.j("jaw", "head", 0, -0.03, 0.12);
    k.put("jaw", "cone", dim(l.g, 0.8), [0.11, 0.17, 0.06], [0, 0, 0.03], [Math.PI / 2, 0, 0]);
  } else {
    k.put("head", "ball", mix(l.c, l.b, 0.35), [0.18 * Math.sqrt(b), 0.14, 0.34 * sn], [0, 0.01, 0.12 + 0.12 * sn]);
    k.put("head", "ball", 0x14100e, [0.07, 0.055, 0.05], [0, 0.05, 0.12 + 0.28 * sn]);
    teeth(k, "head", 4, 0.055, -0.045, 0.1 + 0.25 * sn, 0.06, false);
    k.j("jaw", "head", 0, -0.05, 0.08);
    k.put("jaw", "ball", dim(l.c, 0.75), [0.14 * Math.sqrt(b), 0.07, 0.32 * sn], [0, -0.01, 0.13 * sn]);
    teeth(k, "jaw", 4, 0.05, 0, 0.22 * sn, 0.05, true);
  }
  eyes(k, "head", l.g, 0.095 * Math.sqrt(b), 0.09, 0.17, 0.045);
  if (l.moss) {
    // Orelha redonda de urso, no lugar da pontuda.
    for (const s of [1, -1]) {
      k.put("head", "ball", l.c, [0.14, 0.14, 0.07], [0.14 * s, 0.17, -0.01]);
      k.put("head", "ball", dim(l.c, 0.6), [0.08, 0.08, 0.05], [0.14 * s, 0.17, 0.02]);
    }
  } else if (l.tusks) {
    for (const s of [1, -1]) k.put("head", "cone", dim(l.c, 0.8), [0.12, 0.17, 0.05], [0.16 * s, 0.13, -0.02], [0.5, 0, -s * 1.15]);
    k.put("head", "cyl", 0xb08078, [0.15, 0.05, 0.13], [0, 0.03, 0.14 + 0.28 * sn], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) k.put("head", "ball", 0x2a1614, [0.035, 0.05, 0.02], [0.033 * s, 0.03, 0.17 + 0.28 * sn]);
  } else if (!low) for (const s of [1, -1]) k.put("head", "cone", l.b, [0.1, l.sun ? 0.1 : 0.2, 0.06], [0.1 * s, 0.14, -0.01], [-0.15, 0, -s * 0.25]);
  if (l.tusks) for (const s of [1, -1]) k.horn("head", 0xf0e6cc, [0.08 * s, -0.02, 0.28], [1, 0, -s * 0.5], 0.24, -1.5, 0.028, 4);
  for (let i = 0; i < (l.horns ?? 0); i++) for (const s of [1, -1]) k.horn("head", 0x1a1212, [0.09 * s, 0.15, 0.04], [-0.3, 0, -s * 0.5], 0.36, -1.1, 0.04);
  const mane = l.mane ?? 0;
  if (mane) {
    const n = l.sun ? 16 : 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const len = (l.sun ? 0.34 : 0.24) * Math.min(1.5, 0.6 + mane * 0.45) * (0.85 + (i % 3) * 0.15);
      const put = l.sun && i % 2 ? k.shine.bind(k) : k.put.bind(k);
      put("neck", "cone", l.sun && i % 2 ? l.g : l.b, [0.15, len, 0.1], [Math.sin(a) * 0.12 * b, 0.07 + Math.cos(a) * 0.13 * b, 0.03], [-Math.cos(a) * 1.1 - 0.5, 0, -Math.sin(a) * 1.35]);
    }
    if (!l.sun) for (let i = 0; i < 5; i++) k.put("body", "cone", l.b, [0.14, 0.17 * mane, 0.13], [0, 0.22 * b + 0.02, 0.34 - i * 0.16], [-0.85, 0, 0]);
  }
  if (l.moss) for (let i = 0; i < 9; i++) k.put("body", "ball", i % 2 ? l.b : dim(l.b, 0.75), [0.24, 0.13, 0.26], [Math.sin(i * 2.4) * 0.2, 0.32 - (i % 3) * 0.05, 0.4 - i * 0.1]);
  if (l.magma) for (let i = 0; i < 8; i++) k.shine("body", "box", l.g, [0.025, 0.2, 0.03], [(i % 2 ? 1 : -1) * 0.205 * b, 0.02 + (i % 3) * 0.05, 0.4 - i * 0.12], [0.6 * (i % 2 ? 1 : -1), 0, 0]);
  if (l.spikes) for (let i = 0; i < 7; i++) (l.magma || low ? k.shine.bind(k) : k.put.bind(k))("body", "cone", low ? l.g : l.b, [0.07, 0.2, 0.07], [0, 0.2 * b, 0.42 - i * 0.14], [-0.6, 0, 0]);
  const T = low ? 0.2 : 0.36;
  const S = low ? 0.22 : 0.36;
  for (const [n, x, z] of [["FL", 0.17, 0.36], ["FR", -0.17, 0.36], ["BL", 0.16, -0.42], ["BR", -0.16, -0.42]] as const) {
    const back = n[0] === "B";
    k.j(`leg${n}`, "body", x * b, -0.04, z, [back ? 0.18 : 0, 0, low ? Math.sign(x) * 0.95 : 0]);
    k.limb(`leg${n}`, T, (back ? 0.105 : 0.085) * Math.sqrt(b), 0.055 * b, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -T, 0, [back ? -0.32 : 0, 0, low ? -Math.sign(x) * 0.95 : 0]);
    k.limb(`shin${n}`, S - 0.05, 0.05 * b, 0.036 * b, mix(l.c, l.b, 0.45));
    k.put(`shin${n}`, "ball", l.b, [0.12 * b, 0.08, 0.17], [0, -S + 0.03, 0.03]);
    for (let i = -1; i <= 1; i++) k.put(`shin${n}`, "cone", 0x1a1412, [0.025, 0.07, 0.025], [i * 0.035, -S + 0.02, 0.1], [Math.PI * 0.6, 0, 0]);
  }
  if (l.wings) for (const s of [1, -1] as const) wing(k, "body", 0, s, [0.16, 0.24, 0.2], 1.9, 0.55, l, "pena");
  const tl = l.tail ?? 0.8;
  const end = tail(k, "body", low ? 5 : 3, [0, 0.08, -0.6], 0.19 * tl + 0.03, low ? 0.13 : 0.06 + (l.mane && !l.sun ? 0.02 * l.mane : 0), l.c, l.b);
  k.put(end, "ball", l.b, [0.13, 0.13, 0.26], [0, 0, -0.1 - 0.08 * tl]);
  const top = 0.24 * b;
  k.spike(1, l.b, 0.2, [0, top, 0.32], [-0.5, 0, 0]);
  k.spike(1, l.b, 0.18, [0, top, 0.12], [-0.6, 0, 0]);
  for (const s of [1, -1]) {
    k.spike(2, l.b, 0.3, [0.14 * s * b, top - 0.06, 0.32], [-0.4, 0, -s * 0.6]);
    k.spike(3, l.b, 0.42, [0.16 * s * b, top - 0.08, 0.1], [-0.6, 0, -s * 0.55]);
  }
  k.spike(3, l.b, 0.34, [0, top, -0.1], [-0.8, 0, 0]);
  k.height = hy + 0.72;
}

function cervo(k: Kit, l: Look) {
  const bark = l.c;
  const leaf = l.b;
  k.j("body", null, 0, 1.0, 0);
  k.put("body", "ball", bark, [0.5, 0.56, 0.8], [0, 0.05, 0.3]);
  k.put("body", "ball", dim(bark, 0.85), [0.4, 0.44, 0.9], [0, 0, -0.1]);
  k.put("body", "ball", bark, [0.44, 0.48, 0.6], [0, 0.04, -0.45]);
  for (let i = 0; i < 16; i++) k.put("body", "ball", i % 3 ? leaf : dim(leaf, 0.7), [0.26, 0.15, 0.3], [Math.sin(i * 2.4) * 0.2, 0.27 - Math.abs(Math.sin(i * 2.4)) * 0.1, 0.5 - i * 0.075], [0, i, 0]);
  for (let i = 0; i < 9; i++) k.put("body", "cyl", dim(bark, 0.65), [0.035, 0.62, 0.035], [(i % 2 ? 1 : -1) * 0.2, 0, 0.42 - i * 0.12], [0.5, 0, (i % 2 ? 1 : -1) * 0.25]);
  for (let i = 0; i < 6; i++) k.shine("body", "ball", l.g, [0.05, 0.09, 0.05], [(i % 2 ? 1 : -1) * 0.235, -0.02 + (i % 3) * 0.07, 0.42 - i * 0.16]);
  k.j("neck0", "body", 0, 0.16, 0.58, [0.5, 0, 0], "neck");
  k.limb("neck0", -0.42, 0.18, 0.13, bark);
  k.j("neck1", "neck0", 0, 0.4, 0, [0.1, 0, 0], "neck");
  k.limb("neck1", -0.34, 0.13, 0.1, bark);
  for (let i = 0; i < 10; i++) k.put(i < 5 ? "neck0" : "neck1", "cone", i % 2 ? leaf : 0x7a7060, [0.12, 0.34, 0.08], [Math.sin(i * 1.7) * 0.09, 0.1 + (i % 5) * 0.06, 0.09], [Math.PI * 0.86, 0, Math.sin(i) * 0.2]);
  k.j("head", "neck1", 0, 0.36, 0.02, [0.3, 0, 0]);
  // Caveira de cervo.
  const bone = 0xe4dcc4;
  k.put("head", "ball", bone, [0.26, 0.26, 0.32], [0, 0.05, 0.03]);
  k.put("head", "ball", bone, [0.16, 0.15, 0.48], [0, -0.01, 0.26]);
  k.put("head", "ball", dim(bone, 0.6), [0.08, 0.06, 0.1], [0, 0.03, 0.46]);
  k.j("jaw", "head", 0, -0.06, 0.08);
  k.put("jaw", "ball", dim(bone, 0.85), [0.11, 0.06, 0.38], [0, -0.02, 0.15]);
  eyes(k, "head", l.g, 0.1, 0.08, 0.13, 0.075);
  for (const s of [1, -1]) {
    k.put("head", "cone", bark, [0.1, 0.26, 0.06], [0.14 * s, 0.08, -0.06], [0, 0, -s * 1.3]);
    // Galhada: haste que sobe curvando para trás, com pontas.
    const at = new THREE.Vector3(0.08 * s, 0.16, 0);
    const e = new THREE.Euler(-0.25, 0, -s * 0.75);
    const step = new THREE.Vector3();
    for (let i = 0; i < 7; i++) {
      const w = 0.09 * (1 - i / 9);
      k.put("head", "cone", dim(bark, 1.15), [w * 1.3, 0.3, w * 1.3], [at.x, at.y, at.z], [e.x, 0, e.z]);
      step.set(0, 0.18, 0).applyEuler(e);
      at.add(step);
      e.z += s * 0.13;
      e.x += i < 3 ? -0.12 : 0.2;
      if (i > 0) {
        k.put("head", "cone", dim(bark, 1.25), [0.05, 0.34 - i * 0.02, 0.05], [at.x, at.y, at.z], [0.75, 0, -s * 0.35]);
        k.shine("head", "ball", l.g, [0.045, 0.045, 0.045], [at.x, at.y + 0.02, at.z]);
        k.put("head", "ball", i % 2 ? leaf : dim(leaf, 0.75), [0.17, 0.1, 0.17], [at.x + s * 0.04, at.y + 0.05, at.z - 0.04]);
      }
    }
  }
  for (const [n, x, z] of [["FL", 0.17, 0.4], ["FR", -0.17, 0.4], ["BL", 0.16, -0.52], ["BR", -0.16, -0.52]] as const) {
    const back = n[0] === "B";
    k.j(`leg${n}`, "body", x, -0.08, z, [back ? 0.22 : 0, 0, 0]);
    k.limb(`leg${n}`, 0.46, back ? 0.13 : 0.11, 0.055, bark);
    k.j(`shin${n}`, `leg${n}`, 0, -0.46, 0, [back ? -0.38 : 0, 0, 0]);
    k.limb(`shin${n}`, 0.42, 0.052, 0.04, dim(bark, 0.8));
    k.put(`shin${n}`, "cone", 0x241a12, [0.13, 0.13, 0.16], [0, -0.46, 0.01]);
    k.shine(`shin${n}`, "ring", l.g, [0.13, 0.13, 0.14], [0, -0.32, 0], [Math.PI / 2, 0, 0]);
  }
  tail(k, "body", 3, [0, 0.14, -0.72], 0.14, 0.07, leaf, leaf);
  k.height = 2.55;
}

function bruto(k: Kit, l: Look) {
  const shape: Shape = l.rock ? "rock2" : "ball";
  k.crestOn = "chest";
  k.j("body", null, 0, 0.72, 0);
  k.put("body", shape, dim(l.c, 0.85), [0.58, 0.44, 0.44]);
  for (const [s, x] of [["L", 0.19], ["R", -0.19]] as const) {
    k.j(`leg${s}`, "body", x, -0.04, 0);
    k.put(`leg${s}`, shape, l.c, [0.27, 0.42, 0.29], [0, -0.15, 0]);
    k.j(`shin${s}`, `leg${s}`, 0, -0.32, 0);
    k.put(`shin${s}`, shape, dim(l.c, 0.85), [0.26, 0.38, 0.28], [0, -0.13, 0]);
    k.put(`shin${s}`, shape, l.rock ? l.c : l.b, [0.29, 0.15, 0.4], [0, -0.29, 0.06]);
  }
  k.j("chest", "body", 0, 0.16, 0, [0.12, 0, 0]);
  k.put("chest", shape, l.c, [0.78, 0.6, 0.56], [0, 0.18, 0]);
  k.put("chest", shape, l.c, [0.98, 0.52, 0.62], [0, 0.48, 0]);
  if (l.rock) {
    for (const [x, y, z, w] of [[0.3, 0.68, -0.08, 0.36], [-0.32, 0.66, -0.06, 0.4], [0, 0.72, -0.2, 0.34], [0.2, 0.2, 0.2, 0.28], [-0.22, 0.32, 0.22, 0.26]]) k.put("chest", "rock", mix(l.c, l.b, 0.35), [w, w * 0.9, w], [x, y, z], [x * 5, y * 7, z * 3]);
    k.shine("chest", "gem", l.g, [0.16, 0.26, 0.1], [0, 0.4, 0.29]);
    for (const [x, y, r] of [[0.16, 0.32, 0.8], [-0.17, 0.5, -0.7], [0.14, 0.56, -1], [-0.1, 0.18, 0.5]]) k.shine("chest", "box", l.g, [0.02, l.magma ? 0.28 : 0.18, 0.03], [x, y, 0.27], [0, 0, r]);
  }
  if (l.fur) for (let i = 0; i < 22; i++) k.put("chest", "cone", i % 3 ? l.c : dim(l.c, 0.88), [0.17, 0.3, 0.12], [Math.sin(i * 2.4) * 0.42, 0.68 - (i % 7) * 0.09, Math.cos(i * 2.4) * 0.24], [Math.PI * 0.92 - Math.cos(i * 2.4) * 0.35, 0, Math.sin(i * 2.4) * 0.35]);
  k.j("neck", "chest", 0, 0.64, 0.16);
  k.j("head", "neck", 0, 0.04, 0.06);
  if (l.fur) {
    k.put("head", "ball", l.c, [0.38, 0.4, 0.36], [0, 0.1, 0]);
    k.put("head", "ball", l.b, [0.26, 0.28, 0.14], [0, 0.07, 0.13]);
    for (const s of [1, -1]) k.horn("head", 0x3a3430, [0.14 * s, 0.22, 0], [0, 0, -s * 1], 0.3, -1, 0.045);
    k.j("jaw", "head", 0, -0.02, 0.08);
    k.put("jaw", "ball", dim(l.b, 0.8), [0.2, 0.09, 0.18], [0, -0.03, 0.06]);
    teeth(k, "jaw", 4, 0.07, 0, 0.13, 0.06, true);
  } else {
    k.put("head", "rock2", l.c, [0.32, 0.34, 0.32], [0, 0.1, 0]);
    k.put("head", "box", l.b, [0.3, 0.07, 0.1], [0, 0.18, 0.12]);
    if (l.crown) for (let i = 0; i < 7; i++) k.put("head", "cone", l.b, [0.06, 0.18, 0.06], [Math.sin((i / 7) * 6.28) * 0.14, 0.24, Math.cos((i / 7) * 6.28) * 0.14]);
  }
  eyes(k, "head", l.g, 0.075, 0.11, 0.17, 0.05);
  for (const [s, x] of [["L", 0.5], ["R", -0.5]] as const) {
    k.j(`arm${s}`, "chest", x, 0.52, 0.02, [0, 0, x > 0 ? 0.2 : -0.2]);
    k.put(`arm${s}`, shape, l.c, [0.36, 0.36, 0.36]);
    k.put(`arm${s}`, shape, l.c, [0.25, 0.46, 0.27], [0, -0.24, 0]);
    k.j(`fore${s}`, `arm${s}`, 0, -0.44, 0, [-0.3, 0, 0]);
    k.put(`fore${s}`, shape, mix(l.c, l.b, l.rock ? 0.25 : 0), [0.3, 0.48, 0.32], [0, -0.2, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.44, 0);
    k.put(`hand${s}`, l.rock ? "rock2" : "ball", l.fur ? l.b : l.c, [0.34, 0.3, 0.36], [0, -0.03, 0]);
    if (l.magma) k.shine(`fore${s}`, "ring", l.g, [0.31, 0.31, 0.4], [0, -0.28, 0], [Math.PI / 2, 0, 0]);
    if (l.fur) for (let i = 0; i < 6; i++) k.put(`fore${s}`, "cone", l.c, [0.12, 0.24, 0.1], [Math.sin(i) * 0.13, -0.12 - (i % 3) * 0.1, Math.cos(i) * 0.13], [Math.PI, 0, 0]);
  }
  const sc = l.rock ? l.b : 0x9fd8f0;
  for (const s of [1, -1]) {
    k.spike(1, sc, 0.26, [0.36 * s, 0.7, -0.04], [-0.1, 0, -s * 0.4]);
    k.spike(2, sc, 0.4, [0.22 * s, 0.72, -0.16], [-0.4, 0, -s * 0.25]);
    k.spike(3, sc, 0.55, [0.42 * s, 0.62, -0.12], [-0.3, 0, -s * 0.8]);
  }
  k.height = 1.95;
}

function gosma(k: Kit, l: Look) {
  k.j("body", null, 0, 0, 0);
  k.put("body", "ball", l.c, [1.15, 0.86, 1.15], [0, 0.4, 0]);
  k.put("body", "ball", dim(l.c, 0.8), [1.42, 0.3, 1.42], [0, 0.12, 0]);
  k.put("body", "ball", mix(l.c, 0xffffff, 0.35), [0.4, 0.16, 0.3], [-0.2, 0.74, 0.12], [0.3, 0, 0.4]);
  for (let i = 0; i < 7; i++) k.put("body", "ball", mix(l.c, l.b, 0.35), [0.2, 0.2, 0.2], [Math.sin(i * 0.9) * 0.6, 0.12 + (i % 3) * 0.08, Math.cos(i * 0.9) * 0.6]);
  if (l.bones) for (let i = 0; i < 5; i++) k.put("body", "cyl", l.b, [0.06, 0.42, 0.06], [Math.sin(i * 1.9) * 0.42, 0.46 + (i % 2) * 0.14, Math.cos(i * 1.9) * 0.42], [i, 0, i * 1.3]);
  // Cristais furando a pele.
  if (l.spikes) for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const u = 0.2 + (i % 5) * 0.2;
    const n = 0.3 + (i % 3) * 0.12;
    const mk = i % 3 ? "put" : "shine";
    k[mk]("body", "gem", i % 2 ? l.b : l.g, [0.15, n, 0.15], [Math.sin(a) * u * 0.56, 0.42 + Math.sqrt(1 - u * u * 0.8) * 0.4, -0.12 + Math.cos(a) * u * 0.42], [Math.cos(a) * u * 1.2 - 0.2, 0, -Math.sin(a) * u * 1.2]);
  }
  if (l.magma) {
    for (let i = 0; i < 9; i++) k.put("body", "rock", 0x2a1610, [0.36, 0.2, 0.36], [Math.sin(i * 2.4) * 0.4, 0.62 - (i % 4) * 0.13, Math.cos(i * 2.4) * 0.42], [i, i * 2, 0]);
    for (let i = 0; i < 6; i++) k.shine("body", "box", l.g, [0.04, 0.34, 0.04], [Math.sin(i * 1.05) * 0.545, 0.4, Math.cos(i * 1.05) * 0.545], [0, 0, i % 2 ? 0.7 : -0.6]);
  }
  for (const s of [1, -1]) {
    k.put("body", "ball", 0x10100c, [0.17, 0.22, 0.1], [0.19 * s, 0.52, 0.49]);
    k.shine("body", "ball", l.g, [0.07, 0.09, 0.05], [0.17 * s, 0.56, 0.54]);
  }
  k.j("jaw", "body", 0, 0.32, 0.5);
  k.put("jaw", "ball", dim(l.c, 0.35), [0.4, 0.1, 0.16]);
  teeth(k, "jaw", 5, 0.13, 0.01, 0.07, 0.07, false);
  k.spike(1, l.b, 0.2, [0, 0.78, 0], [0, 0, 0]);
  for (const s of [1, -1]) {
    k.spike(2, l.b, 0.28, [0.26 * s, 0.7, 0], [0, 0, -s * 0.5]);
    k.spike(3, l.b, 0.36, [0.42 * s, 0.52, -0.1], [-0.2, 0, -s * 0.95]);
  }
  k.height = 1.0;
}

function arvore(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.5, 0);
  k.put("body", "cyl", l.c, [0.5, 0.4, 0.5], [0, 0.02, 0]);
  for (const [s, x] of [["L", 0.24], ["R", -0.24]] as const) {
    k.j(`leg${s}`, "body", x, 0, 0);
    k.limb(`leg${s}`, 0.26, 0.13, 0.1, dim(l.c, 0.85));
    k.j(`shin${s}`, `leg${s}`, 0, -0.26, 0);
    for (let i = 0; i < 4; i++) k.put(`shin${s}`, "cone", dim(l.c, 0.7), [0.12, 0.36, 0.12], [0, -0.04, 0], [Math.PI / 2 + 0.55, i * 1.5 + 0.5, 0]);
  }
  k.j("chest", "body", 0, 0.12, 0);
  k.put("chest", indexed(new THREE.CylinderGeometry(0.24, 0.32, 1.05, 9)), l.c, [1, 1, 1], [0, 0.46, 0]);
  for (let i = 0; i < 9; i++) k.put("chest", "cyl", dim(l.c, 0.65), [0.05, 0.85, 0.05], [Math.sin(i * 0.7) * 0.27, 0.45, Math.cos(i * 0.7) * 0.27], [Math.cos(i * 0.7) * -0.08, 0, Math.sin(i * 0.7) * 0.08]);
  eyes(k, "chest", l.g, 0.11, 0.62, 0.27, 0.08);
  k.put("chest", "ball", 0x140c08, [0.34, 0.24, 0.12], [0, 0.32, 0.27]);
  teeth(k, "chest", 6, 0.13, 0.42, 0.32, 0.1, false);
  k.j("jaw", "chest", 0, 0.24, 0.24);
  k.put("jaw", "ball", dim(l.c, 0.8), [0.38, 0.12, 0.2], [0, -0.02, 0.03]);
  teeth(k, "jaw", 5, 0.12, 0.02, 0.11, 0.09, true);
  k.j("head", "chest", 0, 0.98, 0);
  for (let i = 0; i < 15; i++) {
    const r = i === 0 ? 0 : 0.42;
    k.put("head", "rock2", i % 3 === 0 ? dim(l.b, 0.72) : i % 3 === 1 ? l.b : mix(l.b, 0xffffa0, 0.14), [0.66, 0.5, 0.66], [Math.sin(i * 2.4) * r, 0.24 + (i % 4) * 0.13, Math.cos(i * 2.4) * r], [i, i * 2, i]);
  }
  for (const [s, x] of [["L", 0.27], ["R", -0.27]] as const) {
    k.j(`arm${s}`, "chest", x, 0.72, 0, [0, 0, x > 0 ? 0.55 : -0.55]);
    k.limb(`arm${s}`, 0.5, 0.1, 0.075, l.c);
    k.put(`arm${s}`, "rock2", l.b, [0.3, 0.24, 0.3], [0, -0.05, 0]);
    k.j(`fore${s}`, `arm${s}`, 0, -0.5, 0, [-0.4, 0, x > 0 ? -0.4 : 0.4]);
    k.limb(`fore${s}`, 0.46, 0.075, 0.06, l.c);
    for (let i = 0; i < 4; i++) k.put(`fore${s}`, "cone", dim(l.c, 0.75), [0.06, 0.32, 0.06], [0, -0.44, 0], [Math.PI + (i - 1.5) * 0.35, 0, i % 2 ? 0.25 : -0.25]);
  }
  for (const s of [1, -1]) {
    k.spike(1, 0x8a5a3a, 0.28, [0.24 * s, 0.86, 0.1], [0.3, 0, -s * 0.9]);
    k.spike(2, 0x8a5a3a, 0.38, [0.26 * s, 0.5, -0.12], [-0.5, 0, -s * 1]);
    k.spike(3, 0x9a3a4a, 0.5, [0.2 * s, 0.98, -0.2], [-0.8, 0, -s * 0.5]);
  }
  k.height = 2.5;
}

function aranha(k: Kit, l: Look) {
  const n = l.legs ?? 8;
  k.j("body", null, 0, 0.5, 0);
  k.put("body", "ball", l.c, [0.5, 0.34, 0.54], [0, 0, 0.12]);
  if (l.shell) {
    k.put("body", "ball", l.c, [0.86, 0.62, 1.0], [0, 0.12, -0.14]);
    k.put("body", "box", dim(l.c, 0.4), [0.02, 0.4, 0.92], [0, 0.26, -0.16]);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) k.shine("body", "gem", l.g, [0.07, 0.03, 0.12], [0.24 * s, 0.36 - i * 0.05, 0.05 - i * 0.2], [0, 0, -s * 0.6]);
  }
  k.j("head", "body", 0, 0.02, 0.36);
  k.put("head", "ball", l.b, [0.36, 0.28, 0.32], [0, 0, 0.05]);
  if (l.mask) {
    // A rainha: busto humano com máscara de faraó.
    k.j("chest", "head", 0, 0.1, 0.02);
    k.put("chest", "ball", l.c, [0.3, 0.46, 0.24], [0, 0.18, 0]);
    k.put("chest", "ring", l.b, [0.4, 0.34, 0.7], [0, 0.36, 0], [Math.PI / 2, 0, 0]);
    k.put("chest", "ball", l.b, [0.24, 0.32, 0.22], [0, 0.56, 0.03]);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) k.put("chest", "box", i % 2 ? l.b : 0x2a4a7a, [0.07, 0.34, 0.12], [s * (0.13 + i * 0.014), 0.5 - i * 0.02, 0.02 - i * 0.03], [0, 0, s * 0.14]);
    k.horn("chest", l.b, [0, 0.7, 0.1], [0.3, 0, 0], 0.3, -1.6, 0.035);
    eyes(k, "chest", l.g, 0.05, 0.57, 0.13, 0.04);
    k.shine("chest", "gem", l.g, [0.08, 0.1, 0.05], [0, 0.3, 0.13]);
  } else {
    for (let i = 0; i < 6; i++) k.shine("head", "ball", l.g, [0.05, 0.05, 0.04], [(i % 2 ? 1 : -1) * (0.05 + Math.floor(i / 2) * 0.045), 0.08 - Math.floor(i / 2) * 0.02, 0.19 - Math.floor(i / 2) * 0.025]);
    for (const s of [1, -1]) k.horn("head", 0x1a1210, [0.07 * s, -0.07, 0.18], [2.2, 0, s * 0.25], 0.22, 0.9, 0.03, 4);
  }
  if (l.horn) k.horn("head", dim(l.c, 0.6), [0, 0.06, 0.18], [1.1, 0, 0], 0.52, -1.1, 0.055);
  if (l.sting) {
    let hook = "body";
    for (let i = 0; i < 6; i++) {
      k.j(`tail${i}`, hook, 0, i ? 0.27 : 0.02, i ? 0 : -0.22, [i ? 0.42 : -1.15, 0, 0], "tail");
      const w = 0.27 - i * 0.027;
      k.put(`tail${i}`, "ball", i % 2 ? l.c : l.b, [w, 0.34, w], [0, 0.13, 0]);
      hook = `tail${i}`;
    }
    k.horn(hook, 0x1c1210, [0, 0.27, 0], [0.5, 0, 0], 0.36, 1, 0.06);
    k.shine(hook, "ball", l.g, [0.16, 0.18, 0.16], [0, 0.26, 0]);
  } else if (!l.shell) {
    k.j("abd", "body", 0, 0.06, -0.14, [0.2, 0, 0]);
    k.put("abd", "ball", l.c, [0.72, 0.6, 0.86], [0, 0.08, -0.36]);
    for (let i = 0; i < 4; i++) k.put("abd", "ball", l.b, [0.4 - i * 0.07, 0.1, 0.16], [0, 0.35 - i * 0.04, -0.14 - i * 0.16]);
    k.shine("abd", "gem", l.g, [0.14, 0.05, 0.22], [0, 0.4, -0.36]);
  }
  const half = n / 2;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? -1 : 1;
    const row = Math.floor(i / 2);
    const a = 0.7 - (row / (half - 1)) * 1.4;
    k.j(`leg${i}`, "body", 0.18 * s, 0, 0.16 - row * 0.09, [0, -s * a, s * 0.7], s > 0 ? "legsL" : "legsR");
    const up = indexed(new THREE.CylinderGeometry(0.055, 0.04, 0.5, 7).rotateZ(Math.PI / 2));
    k.put(`leg${i}`, up, l.c, [1, 1, 1], [0.25 * s, 0, 0]);
    k.put(`leg${i}`, "ball", l.b, [0.12, 0.12, 0.12], [0.5 * s, 0, 0]);
    k.j(`shin${i}`, `leg${i}`, 0.5 * s, 0, 0, [0, 0, -s * 0.72]);
    k.put(`shin${i}`, "cone", dim(l.c, 0.8), [0.085, 0.92, 0.085], [0, 0.02, 0], [Math.PI, 0, s * 0.1]);
  }
  if (l.claws) for (const s of [1, -1] as const) {
    const S = s > 0 ? "L" : "R";
    k.j(`arm${S}`, "body", 0.22 * s, 0.02, 0.34, [-1.2, 0, s * 0.6]);
    k.limb(`arm${S}`, 0.36, 0.08, 0.07, l.c);
    k.j(`fore${S}`, `arm${S}`, 0, -0.36, 0, [-0.25, 0, -s * 0.9]);
    k.limb(`fore${S}`, 0.22, 0.07, 0.08, l.c);
    k.put(`fore${S}`, "ball", l.b, [0.24, 0.32, 0.2], [0, -0.32, 0]);
    k.horn(`fore${S}`, dim(l.b, 0.7), [0.08, -0.4, 0], [Math.PI, 0, 0.35], 0.36, 0, 0.055, 4);
    k.horn(`fore${S}`, dim(l.b, 0.7), [-0.08, -0.4, 0], [Math.PI, 0, -0.35], 0.3, 0, 0.045, 4);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.2, [0.12 * s, 0.14, 0.18], [0.3, 0, -s * 0.5]);
    k.spike(2, l.b, 0.3, [0.2 * s, 0.14, 0.02], [0, 0, -s * 0.7]);
    k.spike(3, l.b, 0.42, [0.14 * s, 0.16, -0.12], [-0.4, 0, -s * 0.4]);
  }
  k.height = l.sting ? 1.6 : l.shell ? 1.1 : 1.15;
}

function sapo(k: Kit, l: Look) {
  k.j("body", null, 0, 0.42, 0, [-0.18, 0, 0]);
  k.put("body", "ball", l.c, [0.88, 0.66, 0.96]);
  k.put("body", "ball", l.b, [0.76, 0.52, 0.84], [0, -0.09, 0.08]);
  for (let i = 0; i < 12; i++) k.put("body", "ball", dim(l.c, i % 2 ? 0.7 : 1.2), [0.11, 0.08, 0.11], [Math.sin(i * 2.4) * 0.3, 0.27, Math.cos(i * 2.4) * 0.3 - 0.1]);
  k.j("head", "body", 0, 0.14, 0.32);
  k.put("head", "ball", l.c, [0.78, 0.36, 0.56], [0, 0.04, 0.04]);
  for (const s of [1, -1]) {
    k.put("head", "ball", l.c, [0.24, 0.26, 0.24], [0.24 * s, 0.2, 0.06]);
    k.shine("head", "ball", l.g, [0.16, 0.17, 0.12], [0.26 * s, 0.22, 0.13]);
    k.put("head", "ball", 0x0c0a08, [0.12, 0.04, 0.1], [0.265 * s, 0.22, 0.16]);
  }
  k.j("jaw", "head", 0, -0.04, -0.02);
  k.put("jaw", "ball", l.b, [0.74, 0.2, 0.56], [0, -0.05, 0.08]);
  k.put("jaw", "ball", 0xb8485a, [0.24, 0.08, 0.5], [0, 0.03, 0.14]);
  for (const [n, x, z] of [["FL", 0.3, 0.26], ["FR", -0.3, 0.26]] as const) {
    k.j(`leg${n}`, "body", x, -0.1, z, [0.18, 0, Math.sign(x) * 0.3]);
    k.limb(`leg${n}`, 0.2, 0.09, 0.07, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -0.2, 0);
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.24, 0.07, 0.26], [0, -0.08, 0.06]);
  }
  for (const [n, x] of [["BL", 0.38], ["BR", -0.38]] as const) {
    k.j(`leg${n}`, "body", x, -0.08, -0.24, [-0.9, 0, 0]);
    k.put(`leg${n}`, "ball", l.c, [0.26, 0.54, 0.32], [0, -0.12, 0]);
    k.j(`shin${n}`, `leg${n}`, 0, -0.28, 0, [1.08, 0, 0]);
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.26, 0.08, 0.46], [0, -0.1, 0.1]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.g, 0.18, [0.14 * s, 0.3, -0.1], [-0.4, 0, -s * 0.3]);
    k.spike(2, l.g, 0.26, [0.26 * s, 0.26, -0.2], [-0.5, 0, -s * 0.6]);
    k.spike(3, l.g, 0.36, [0.1 * s, 0.28, -0.3], [-0.9, 0, -s * 0.2]);
  }
  k.height = 1.05;
}

function neck(k: Kit, parent: string, id: string, n: number, at: V3, rot: V3, seg: number, r0: number, r1: number, l: Look, bend: number) {
  let hook = parent;
  for (let i = 0; i < n; i++) {
    const w = r0 + ((r1 - r0) * i) / n;
    const w1 = r0 + ((r1 - r0) * (i + 1)) / n;
    const name = `neck${id}${i}`;
    k.j(name, hook, i ? 0 : at[0], i ? seg : at[1], i ? 0 : at[2], i ? [bend, 0, 0] : rot, `neck${id}`, "neck");
    k.put(name, indexed(new THREE.CylinderGeometry(w1, w, seg * 1.05, 10)), l.c, [1, 1, 1], [0, seg / 2, 0]);
    k.put(name, "ball", l.c, [w * 2.1, w * 2.1, w * 2.1]);
    k.put(name, "ball", l.b, [w * 1.5, seg * 0.95, w * 0.9], [0, seg / 2, w * 0.68]);
    k.put(name, "cone", dim(l.b, 0.7), [0.07, 0.17, 0.07], [0, seg * 0.6, -w * 0.9], [-1.1, 0, 0]);
    hook = name;
  }
  return hook;
}

function serpentHead(k: Kit, name: string, jaw: string, parent: string, y: number, l: Look, s: number, tilt: number) {
  k.j(name, parent, 0, y, 0, [tilt, 0, 0]);
  k.put(name, "ball", l.c, [0.32 * s, 0.24 * s, 0.4 * s], [0, 0.04, 0.08 * s]);
  k.put(name, "ball", mix(l.c, l.b, 0.2), [0.24 * s, 0.14 * s, 0.42 * s], [0, 0.03, 0.24 * s]);
  eyes(k, name, l.g, 0.11 * s, 0.1 * s, 0.2 * s, 0.06 * s);
  teeth(k, name, 2, 0.07 * s, -0.01, 0.42 * s, 0.13 * s, false);
  k.j(jaw, name, 0, -0.04, 0.04 * s, [0.12, 0, 0]);
  k.put(jaw, "ball", dim(l.b, 0.9), [0.22 * s, 0.09 * s, 0.44 * s], [0, -0.02, 0.17 * s]);
  teeth(k, jaw, 4, 0.07 * s, 0, 0.34 * s, 0.06 * s, true);
}

function cobra(k: Kit, l: Look) {
  if (l.worm) {
    k.j("body", null, 0, 0, 0);
    for (let i = 0; i < 9; i++) k.put("body", "rock", dim(l.c, 0.8), [0.34, 0.2, 0.34], [Math.sin(i * 0.7) * 0.44, 0.03, Math.cos(i * 0.7) * 0.44], [i, i, 0]);
    let hook = "body";
    for (let i = 0; i < 5; i++) {
      k.j(`neck${i}`, hook, 0, i ? 0.32 : -0.1, 0, [i === 0 ? -0.3 : 0.22, 0, 0], "neck");
      const w = 0.62 - i * 0.05;
      k.put(`neck${i}`, "ball", i % 2 ? l.c : dim(l.c, 0.85), [w, 0.5, w], [0, 0.16, 0]);
      k.put(`neck${i}`, "ring", l.b, [w * 0.98, w * 0.98, 0.7], [0, 0.3, 0], [Math.PI / 2, 0, 0]);
      hook = `neck${i}`;
    }
    k.j("head", hook, 0, 0.32, 0, [0.5, 0, 0]);
    k.put("head", "ball", l.c, [0.5, 0.46, 0.5], [0, 0.1, 0]);
    k.put("head", "ball", 0x3a0c10, [0.4, 0.14, 0.4], [0, 0.29, 0]);
    k.shine("head", "ball", l.g, [0.18, 0.08, 0.18], [0, 0.34, 0]);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.put("head", "cone", 0xf0e6cc, [0.07, 0.2, 0.07], [Math.sin(a) * 0.2, 0.28, Math.cos(a) * 0.2], [-Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3]);
    }
    k.crestOn = "neck2";
    for (const s of [1, -1]) {
      k.spike(1, l.b, 0.24, [0.2 * s, 0.2, -0.08], [-0.5, 0, -s * 0.8]);
      k.spike(2, l.b, 0.34, [0.12 * s, 0.2, -0.2], [-1, 0, -s * 0.4]);
      k.spike(3, l.b, 0.46, [0.24 * s, 0.1, 0], [0, 0, -s * 1.1]);
    }
    k.height = 1.95;
    return;
  }
  k.j("body", null, 0, 0.14, -0.1);
  k.put("body", "ball", l.c, [0.32, 0.28, 0.5]);
  tail(k, "body", 6, [0, 0, -0.12], 0.26, 0.15, l.c, l.b);
  const top = neck(k, "body", "", 4, [0, 0.02, 0.1], [-0.25, 0, 0], 0.22, 0.15, 0.11, l, 0.12);
  if (l.hood) for (const s of [1, -1]) k.put(top, "ball", mix(l.c, l.b, 0.3), [0.24, 0.4, 0.06], [0.13 * s, 0.1, -0.02], [0, 0, -s * 0.2]);
  serpentHead(k, "head", "jaw", top, 0.24, l, 0.9, 0.3);
  k.crestOn = "head";
  k.spike(1, l.b, 0.18, [0, 0.12, 0], [-0.7, 0, 0]);
  for (const s of [1, -1]) {
    k.spike(2, l.b, 0.26, [0.09 * s, 0.1, 0], [-0.9, 0, -s * 0.4]);
    k.spike(3, l.b, 0.36, [0.12 * s, 0.06, -0.02], [-1.1, 0, -s * 0.8]);
  }
  k.height = 1.4;
}

function hidra(k: Kit, l: Look) {
  k.j("body", null, 0, 0.5, 0);
  k.put("body", "ball", l.c, [1.05, 0.86, 1.5]);
  k.put("body", "ball", l.b, [0.8, 0.6, 1.3], [0, -0.14, 0.12]);
  for (let i = 0; i < 9; i++) k.put("body", "cone", dim(l.b, 0.7), [0.13, 0.28, 0.1], [0, 0.38 - Math.abs(i - 4) * 0.02, 0.5 - i * 0.13], [-0.8, 0, 0]);
  for (let i = 0; i < 12; i++) k.put("body", "ball", 0x3a5230, [0.26, 0.12, 0.26], [Math.sin(i * 2.4) * 0.38, 0.3, Math.cos(i * 2.4) * 0.5 - 0.1]);
  for (let i = 0; i < 8; i++) k.shine("body", "ball", l.g, [0.07, 0.07, 0.07], [(i % 2 ? 1 : -1) * 0.48, 0.08, 0.4 - i * 0.12]);
  for (const [n, x, z] of [["FL", 0.42, 0.36], ["FR", -0.42, 0.36], ["BL", 0.44, -0.4], ["BR", -0.44, -0.4]] as const) {
    k.j(`leg${n}`, "body", x, -0.1, z, [0, 0, Math.sign(x) * 0.4]);
    k.limb(`leg${n}`, 0.24, 0.16, 0.12, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -0.24, 0, [0, 0, -Math.sign(x) * 0.4]);
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.32, 0.16, 0.4], [0, -0.1, 0.08]);
    for (let i = -1; i <= 1; i++) k.put(`shin${n}`, "cone", 0x1c1a10, [0.05, 0.13, 0.05], [i * 0.09, -0.12, 0.25], [Math.PI * 0.6, 0, 0]);
  }
  for (const [id, x, z, yaw, size] of [["A", 0, 0.62, 0, 1.25], ["B", 0.3, 0.52, 0.42, 1.05], ["C", -0.3, 0.52, -0.42, 1.05]] as const) {
    const top = neck(k, "body", id, 5, [x, 0.16, z], [0.32, yaw, -x * 0.7], 0.3, 0.19, 0.12, l, id === "A" ? -0.02 : 0.03);
    serpentHead(k, `head${id}`, `jaw${id}`, top, 0.32, l, size, 0.5);
    const h = k.plan.find((p) => p.name === `head${id}`);
    h?.tags.push("head");
    k.plan.find((p) => p.name === `jaw${id}`)?.tags.push("jaw");
    for (const s of [1, -1]) k.horn(`head${id}`, 0x2a2818, [0.1 * s, 0.12, 0], [-1, 0, -s * 0.4], 0.34, -0.5, 0.04);
  }
  tail(k, "body", 6, [0, 0, -0.66], 0.3, 0.26, l.c, l.b, true);
  k.height = 2.4;
}

function alma(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.8, 0);
  k.put("body", "skirt", l.c, [0.56, 0.6, 0.46], [0, -0.16, 0]);
  let hook = "body";
  for (let i = 0; i < 3; i++) {
    k.j(`tail${i}`, hook, 0, i ? -0.2 : -0.36, 0, [0.2, 0, 0], "tail");
    k.put(`tail${i}`, "ball", mix(l.c, l.b, 0.2 + i * 0.2), [0.46 - i * 0.13, 0.36, 0.36 - i * 0.1]);
    hook = `tail${i}`;
  }
  for (let i = 0; i < 7; i++) k.put("body", "cone", mix(l.c, l.b, 0.5), [0.16, 0.42, 0.05], [Math.sin(i * 0.9) * 0.24, -0.34, Math.cos(i * 0.9) * 0.2], [Math.PI, i * 0.9, 0]);
  k.j("chest", "body", 0, 0.08, 0);
  k.put("chest", "ball", l.c, [0.42, 0.5, 0.3], [0, 0.18, 0]);
  k.put("chest", "ball", l.b, [0.5, 0.2, 0.34], [0, 0.4, 0]);
  for (let i = 0; i < 4; i++) k.put("chest", "ring", mix(l.c, 0xffffff, 0.3), [0.3 - i * 0.02, 0.2, 0.3], [0, 0.32 - i * 0.07, 0.07], [Math.PI / 2, 0, 0]);
  k.j("neck", "chest", 0, 0.48, 0);
  k.j("head", "neck", 0, 0.04, 0.04);
  k.put("head", "ball", l.veil ? 0xf4faff : 0xd8d4c4, [0.23, 0.29, 0.24], [0, 0.12, 0]);
  eyes(k, "head", l.g, 0.055, 0.14, 0.1, 0.055);
  k.j("jaw", "head", 0, 0.03, 0.04);
  k.put("jaw", "ball", 0x14101a, [0.1, 0.09, 0.09], [0, -0.01, 0.06]);
  k.put("head", "hood", l.robe ? l.c : l.b, [0.36, 0.46, 0.4], [0, 0.13, -0.03], [-0.45, 0, 0]);
  if (l.veil) for (let i = 0; i < 7; i++) k.put("head", "ball", mix(l.c, 0xffffff, 0.5), [0.07, 0.72, 0.05], [Math.cos(i * 0.5 + 3.3) * 0.15, -0.16, Math.sin(i * 0.5 + 3.3) * 0.13]);
  for (const [s, x] of [["L", 0.24], ["R", -0.24]] as const) {
    k.j(`arm${s}`, "chest", x, 0.38, 0, [-0.4, 0, x > 0 ? 0.35 : -0.35]);
    k.limb(`arm${s}`, 0.3, 0.065, 0.05, l.c);
    k.j(`fore${s}`, `arm${s}`, 0, -0.3, 0, [-0.6, 0, 0]);
    k.limb(`fore${s}`, 0.3, 0.045, 0.028, 0xd8d4c4);
    k.put(`fore${s}`, "skirt", l.c, [0.28, 0.34, 0.26], [0, -0.12, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.31, 0);
    for (let i = 0; i < 4; i++) k.put(`hand${s}`, "cone", 0xd8d4c4, [0.022, 0.16, 0.022], [(i - 1.5) * 0.025, 0, 0], [Math.PI - 0.3, 0, (i - 1.5) * 0.14]);
  }
  if (l.fire) {
    // Lampião pendurado e capacete de mina.
    k.j("weaponL", "handL", 0, -0.08, 0.04, [0.9, 0, 0], "weapon");
    k.put("weaponL", "ring", 0x3a3430, [0.16, 0.2, 0.16], [0, -0.04, 0]);
    k.put("weaponL", "cone", 0x3a3430, [0.24, 0.12, 0.24], [0, -0.2, 0]);
    k.shine("weaponL", "ball", l.g, [0.17, 0.22, 0.17], [0, -0.29, 0]);
    k.put("weaponL", "cyl", 0x3a3430, [0.24, 0.05, 0.24], [0, -0.41, 0]);
    k.put("head", "hood", 0xb88a30, [0.42, 0.36, 0.44], [0, 0.18, 0]);
    k.put("head", "cyl", 0x8a6620, [0.5, 0.03, 0.54], [0, 0.19, 0.03]);
    k.shine("head", "ball", l.g, [0.1, 0.1, 0.07], [0, 0.27, 0.2]);
  }
  if (l.scythe) {
    k.j("weaponR", "handR", 0, -0.02, 0.02, [Math.PI * 0.5, 0, 0], "weapon");
    k.put("weaponR", "cyl", 0x3a2a20, [0.05, 1.9, 0.05], [0, 0.35, 0]);
    k.horn("weaponR", 0xc8ccd4, [0, 1.25, 0], [1.5, 0, 0], 0.95, 1.3, 0.09, 7);
    k.shine("weaponR", "gem", l.g, [0.09, 0.14, 0.09], [0, 1.25, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.g, 0.2, [0.2 * s, 0.42, -0.02], [0, 0, -s * 0.8]);
    k.spike(2, l.g, 0.3, [0.14 * s, 0.42, -0.12], [-0.6, 0, -s * 0.5]);
    k.spike(3, l.g, 0.42, [0.24 * s, 0.36, -0.1], [-0.4, 0, -s * 1]);
  }
  k.height = 1.65;
}

function genio(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.78, 0);
  let hook = "body";
  for (let i = 0; i < 5; i++) {
    k.j(`tail${i}`, hook, 0, i ? -0.16 : -0.06, 0, [i % 2 ? 0.25 : -0.12, 0, 0], "tail");
    k.put(`tail${i}`, "ball", mix(l.c, l.b, i / 5), [0.44 - i * 0.07, 0.24, 0.4 - i * 0.065]);
    k.shine(`tail${i}`, "ring", l.g, [0.46 - i * 0.07, 0.46 - i * 0.07, 0.3], [0, 0, 0], [Math.PI / 2 + 0.2, 0, 0]);
    hook = `tail${i}`;
  }
  k.j("chest", "body", 0, 0.06, 0);
  k.put("chest", "ball", l.c, [0.42, 0.42, 0.3], [0, 0.12, 0]);
  k.put("chest", "ball", l.c, [0.66, 0.42, 0.38], [0, 0.36, 0.01]);
  k.put("chest", "ring", l.b, [0.5, 0.4, 0.8], [0, 0.5, 0.02], [Math.PI / 2 + 0.2, 0, 0]);
  k.shine("chest", "gem", l.g, [0.1, 0.14, 0.06], [0, 0.4, 0.2]);
  k.j("neck", "chest", 0, 0.54, 0);
  k.j("head", "neck", 0, 0.06, 0.02);
  k.put("head", "ball", l.c, [0.25, 0.3, 0.27], [0, 0.13, 0]);
  k.put("head", "ball", l.b, [0.36, 0.2, 0.36], [0, 0.27, -0.02]);
  k.put("head", "cone", l.b, [0.14, 0.26, 0.14], [0, 0.32, -0.04], [-0.3, 0, 0]);
  k.put("head", "cone", 0x2a1c14, [0.1, 0.22, 0.08], [0, 0.05, 0.1], [Math.PI - 0.2, 0, 0]);
  eyes(k, "head", l.g, 0.06, 0.15, 0.12, 0.05);
  k.j("jaw", "head", 0, 0.04, 0.04);
  for (const [s, x] of [["L", 0.34], ["R", -0.34]] as const) {
    k.j(`arm${s}`, "chest", x, 0.44, 0, [-0.2, 0, x > 0 ? 0.35 : -0.35]);
    k.limb(`arm${s}`, 0.3, 0.1, 0.08, l.c);
    k.j(`fore${s}`, `arm${s}`, 0, -0.3, 0, [-0.8, 0, 0]);
    k.limb(`fore${s}`, 0.28, 0.08, 0.065, l.c);
    k.put(`fore${s}`, "cyl", l.b, [0.17, 0.12, 0.17], [0, -0.2, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.32, 0);
    k.put(`hand${s}`, "ball", l.c, [0.13, 0.15, 0.13]);
    k.shine(`hand${s}`, "gem", l.g, [0.08, 0.08, 0.08], [0, -0.13, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.24, [0.32 * s, 0.5, 0], [0, 0, -s * 0.6]);
    k.spike(2, l.b, 0.34, [0.22 * s, 0.52, -0.1], [-0.5, 0, -s * 0.3]);
    k.spike(3, l.b, 0.46, [0.34 * s, 0.42, -0.1], [-0.4, 0, -s * 1]);
  }
  k.height = 1.95;
}

function inseto(k: Kit, l: Look) {
  k.j("body", null, 0, 0.6, 0);
  k.put("body", "ball", l.c, [0.34, 0.34, 0.4]);
  k.j("abd", "body", 0, -0.04, -0.14, [0.45, 0, 0]);
  for (let i = 0; i < 4; i++) k.put("abd", "ball", i % 2 ? l.c : l.b, [0.36 - i * 0.05, 0.34 - i * 0.05, 0.3], [0, 0, -0.1 - i * 0.16]);
  k.j("head", "body", 0, 0.04, 0.2);
  k.put("head", "ball", l.c, [0.26, 0.24, 0.24], [0, 0, 0.05]);
  k.put("head", "cone", 0x1c1210, [0.05, 0.6, 0.05], [0, -0.04, 0.12], [1.9, 0, 0]);
  for (const s of [1, -1]) {
    k.shine("head", "ball", l.g, [0.15, 0.17, 0.14], [0.1 * s, 0.05, 0.08]);
    k.put("head", "cone", l.c, [0.02, 0.24, 0.02], [0.05 * s, 0.1, 0.06], [0.6, 0, -s * 0.5]);
  }
  for (const s of [1, -1] as const) {
    const S = s > 0 ? "L" : "R";
    for (let i = 0; i < 2; i++) {
      k.j(`wing${i}${S}`, "body", 0.08 * s, 0.14, 0.02 - i * 0.12, [0, s * (0.2 + i * 0.5), s * 0.25], `wing${S}`);
      k.put(`wing${i}${S}`, "ball", 0xc8d0d0, [0.86 - i * 0.2, 0.012, 0.26], [0.42 * s, 0, -0.04]);
      k.put(`wing${i}${S}`, "box", l.c, [0.8 - i * 0.2, 0.02, 0.02], [0.4 * s, 0.005, 0.03]);
    }
    for (let i = 0; i < 3; i++) {
      k.j(`leg${i}${S}`, "body", 0.1 * s, -0.12, 0.1 - i * 0.1, [0.2 - i * 0.35, 0, s * 0.5], "legs");
      k.put(`leg${i}${S}`, "cone", l.c, [0.035, 0.5, 0.035], [0, 0, 0], [Math.PI, 0, 0]);
    }
    k.spike(1, l.g, 0.16, [0.08 * s, 0.14, 0.08], [0, 0, -s * 0.3]);
    k.spike(2, l.g, 0.22, [0.12 * s, 0.12, -0.02], [-0.4, 0, -s * 0.6]);
    k.spike(3, l.g, 0.32, [0.05 * s, 0.15, -0.1], [-0.9, 0, -s * 0.2]);
  }
  k.height = 1.0;
}

function ave(k: Kit, l: Look) {
  k.j("body", null, 0, 0.78, 0, [-0.25, 0, 0]);
  k.put("body", "ball", l.c, [0.4, 0.42, 0.66]);
  k.put("body", "ball", mix(l.c, l.b, 0.5), [0.32, 0.34, 0.46], [0, -0.04, 0.14]);
  k.j("neck", "body", 0, 0.12, 0.26, [0.2, 0, 0]);
  k.put("neck", "ball", l.bald ? 0xc8806a : l.c, [0.17, 0.32, 0.19], [0, 0.1, 0.04]);
  if (l.bald) for (let i = 0; i < 9; i++) k.put("neck", "ball", l.b, [0.15, 0.1, 0.15], [Math.sin(i * 0.7) * 0.12, 0.0, Math.cos(i * 0.7) * 0.12]);
  k.j("head", "neck", 0, 0.24, 0.06, [0.05, 0, 0]);
  const hc = l.bald ? 0xc8806a : l.face ? 0xe8d4c4 : l.c;
  k.put("head", "ball", hc, [0.23, 0.25, 0.26], [0, 0.05, 0.02]);
  eyes(k, "head", l.g, 0.07, 0.08, 0.11, 0.045);
  k.j("jaw", "head", 0, -0.01, 0.06);
  if (l.bat) {
    for (const s of [1, -1]) k.put("head", "cone", l.b, [0.15, 0.3, 0.05], [0.09 * s, 0.13, 0], [0, 0, -s * 0.3]);
    teeth(k, "head", 2, 0.04, 0, 0.14, 0.09, false);
    k.put("jaw", "ball", dim(l.c, 0.7), [0.12, 0.05, 0.13], [0, -0.02, 0.05]);
  } else if (l.face) {
    for (let i = 0; i < 9; i++) k.put("head", "ball", l.b, [0.08, 0.36, 0.07], [Math.cos(i * 0.4 + 3.1) * 0.12, 0, Math.sin(i * 0.4 + 3.1) * 0.12]);
    k.put("jaw", "ball", 0x5a1420, [0.07, 0.03, 0.05], [0, 0, 0.07]);
  } else {
    k.put("head", "cone", l.fire ? l.b : 0x3a2c20, [0.1, 0.27, 0.11], [0, 0.04, 0.1], [Math.PI / 2 + 0.3, 0, 0]);
    k.put("jaw", "cone", 0x3a2c20, [0.07, 0.15, 0.04], [0, 0, 0.03], [Math.PI / 2, 0, 0]);
  }
  if (l.fire) for (let i = 0; i < 5; i++) k.shine("head", "cone", l.g, [0.05, 0.28, 0.05], [0, 0.14, 0.02 - i * 0.04], [-0.3 - i * 0.3, 0, 0]);
  for (const s of [1, -1] as const) wing(k, "body", 0, s, [0.14, 0.14, 0.06], 1.9, 0.15, l, l.bat ? "couro" : l.fire ? "luz" : "pena");
  for (const [s, x] of [["L", 0.1], ["R", -0.1]] as const) {
    k.j(`leg${s}`, "body", x, -0.16, -0.06, [0.5, 0, 0]);
    k.limb(`leg${s}`, 0.18, 0.06, 0.035, l.c);
    k.j(`shin${s}`, `leg${s}`, 0, -0.18, 0, [-0.3, 0, 0]);
    k.limb(`shin${s}`, 0.14, 0.03, 0.025, 0x8a7040);
    for (let i = -1; i <= 2; i++) k.put(`shin${s}`, "cone", 0x1c1612, [0.04, 0.17, 0.04], [(i === 2 ? 0 : i) * 0.04, -0.14, 0], [i === 2 ? -2.3 : 2.3, 0, 0]);
  }
  if (!l.bat) {
    k.j("tail0", "body", 0, 0, -0.3, [0.1, 0, 0], "tail");
    for (let i = -2; i <= 2; i++) (l.fire ? k.shine.bind(k) : k.put.bind(k))("tail0", "ball", i % 2 ? l.b : l.c, [0.11, 0.02, l.fire ? 0.9 : 0.5], [i * 0.07, 0, l.fire ? -0.4 : -0.2], [0, i * 0.14, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.18, [0.08 * s, 0.17, 0.12], [-0.6, 0, -s * 0.3]);
    k.spike(2, l.b, 0.26, [0.12 * s, 0.15, 0], [-0.8, 0, -s * 0.4]);
    k.spike(3, l.b, 0.36, [0.06 * s, 0.17, -0.12], [-1.1, 0, -s * 0.2]);
  }
  k.height = 1.4;
}

function planta(k: Kit, l: Look) {
  k.j("body", null, 0, 0, 0);
  for (let i = 0; i < 9; i++) k.put("body", "ball", i % 2 ? l.c : dim(l.c, 0.75), [0.26, 0.05, 0.8], [Math.sin(i * 0.7) * 0.4, 0.13, Math.cos(i * 0.7) * 0.4], [-0.25, i * 0.7, 0]);
  k.put("body", "ball", dim(l.c, 0.7), [0.6, 0.4, 0.6], [0, 0.1, 0]);
  let hook = "body";
  for (let i = 0; i < 4; i++) {
    k.j(`neck${i}`, hook, 0, i ? 0.28 : 0.14, 0, [[-0.5, 0.15, 0.4, 0.35][i], 0, 0], "neck");
    k.put(`neck${i}`, "cyl", l.c, [0.2 - i * 0.02, 0.32, 0.2 - i * 0.02], [0, 0.14, 0]);
    k.put(`neck${i}`, "ball", l.c, [0.21, 0.21, 0.21]);
    k.put(`neck${i}`, "cone", l.b, [0.05, 0.14, 0.05], [0, 0.16, -0.08], [-1.3, 0, 0]);
    hook = `neck${i}`;
  }
  k.j("head", hook, 0, 0.28, 0.04, [0.2, 0, 0]);
  k.put("head", "ball", l.b, [0.76, 0.4, 0.86], [0, 0.12, 0.24]);
  k.put("head", "ball", 0x4a1024, [0.6, 0.2, 0.68], [0, 0.02, 0.28]);
  teeth(k, "head", 9, 0.3, 0.02, 0.64, 0.15, false);
  for (let i = 0; i < 7; i++) k.put("head", "ball", l.g, [0.09, 0.05, 0.09], [Math.sin(i * 2) * 0.24, 0.3 - (i % 3) * 0.02, 0.2 + Math.cos(i * 2) * 0.24]);
  k.j("jaw", "head", 0, -0.04, 0, [0.35, 0, 0]);
  k.put("jaw", "ball", l.b, [0.7, 0.24, 0.82], [0, -0.05, 0.28]);
  k.put("jaw", "ball", 0x7a2038, [0.3, 0.1, 0.6], [0, 0.04, 0.28]);
  teeth(k, "jaw", 8, 0.27, 0.02, 0.62, 0.13, true);
  for (let i = 0; i < 6; i++) k.put("head", "ball", dim(l.c, 1.2), [0.26, 0.04, 0.42], [Math.sin(i * 1.05) * 0.24, 0.1, -0.1 + Math.cos(i * 1.05) * 0.1], [0.5, i * 1.05, 0]);
  for (const [s, x] of [["L", 0.26], ["R", -0.26]] as const) {
    k.j(`arm${s}`, "body", x, 0.22, 0.06, [-0.9, 0, x > 0 ? 1.4 : -1.4]);
    k.limb(`arm${s}`, 0.5, 0.075, 0.055, l.c);
    k.j(`fore${s}`, `arm${s}`, 0, -0.5, 0, [-0.5, 0, x > 0 ? -1 : 1]);
    k.limb(`fore${s}`, 0.5, 0.05, 0.03, l.c);
    k.put(`fore${s}`, "ball", l.b, [0.14, 0.24, 0.14], [0, -0.54, 0]);
  }
  k.crestOn = "head";
  for (const s of [1, -1]) {
    k.spike(1, l.g, 0.2, [0.18 * s, 0.28, 0.08], [-0.5, 0, -s * 0.4]);
    k.spike(2, l.g, 0.3, [0.28 * s, 0.2, 0], [-0.7, 0, -s * 0.8]);
    k.spike(3, l.g, 0.42, [0.1 * s, 0.28, -0.08], [-1.1, 0, -s * 0.2]);
  }
  k.height = 1.65;
}

function nucleo(k: Kit, l: Look) {
  k.j("body", null, 0, 0.75, 0);
  k.shine("body", "gem", l.g, [0.4, 0.56, 0.4]);
  k.put("body", "rock", l.c, [0.46, 0.4, 0.46], [0, -0.16, 0]);
  k.put("body", "rock", l.b, [0.34, 0.3, 0.34], [0, 0.22, -0.03], [1, 1, 0]);
  for (const s of [1, -1]) k.put("body", "ball", 0x10141c, [0.08, 0.11, 0.05], [0.08 * s, 0.05, 0.19]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.j(`orb${i}`, "body", Math.sin(a) * 0.48, (i % 2 ? 0.14 : -0.12), Math.cos(a) * 0.48, [0.3, a, 0.3], "orb");
    k.put(`orb${i}`, "gem", i % 2 ? l.c : l.b, [0.16, 0.42, 0.16]);
    k.shine(`orb${i}`, "gem", l.g, [0.08, 0.5, 0.05]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.3, [0.1 * s, 0.28, 0], [0, 0, -s * 0.4]);
    k.spike(2, l.b, 0.4, [0.18 * s, 0.16, 0], [0, 0, -s * 1.1]);
    k.spike(3, l.b, 0.55, [0, 0.26, -0.08 * s], [-s * 0.5, 0, 0]);
  }
  k.height = 1.35;
}

function olho(k: Kit, l: Look) {
  k.j("body", null, 0, 0.8, 0);
  k.put("body", "ball", l.c, [0.95, 0.9, 0.9], [0, 0, -0.05]);
  k.j("head", "body", 0, 0, 0);
  k.put("head", "ball", 0xe8dcd8, [0.78, 0.74, 0.74], [0, 0, 0.1]);
  for (let i = 0; i < 8; i++) k.put("head", "ball", 0xb04050, [0.015, 0.3, 0.03], [Math.sin(i * 0.785) * 0.26, Math.cos(i * 0.785) * 0.26, 0.37], [0, 0, -i * 0.785]);
  k.shine("head", "ball", l.g, [0.4, 0.4, 0.2], [0, 0, 0.42]);
  k.put("head", "ball", 0x08040c, [0.1, 0.32, 0.1], [0, 0, 0.5]);
  k.j("jaw", "body", 0, 0, 0);
  k.put("body", "ball", l.b, [1, 0.34, 0.78], [0, 0.36, 0.02], [0.25, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = -1.25 + i * 0.5;
    k.j(`stalk${i}`, "body", Math.sin(a) * 0.34, 0.34, -0.1, [-0.2, 0, -a * 0.8], "stalk");
    k.limb(`stalk${i}`, -0.36, 0.045, 0.03, l.b);
    k.put(`stalk${i}`, "ball", 0xe8dcd8, [0.15, 0.15, 0.15], [0, 0.4, 0]);
    k.shine(`stalk${i}`, "ball", l.g, [0.08, 0.08, 0.06], [0, 0.4, 0.055]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.j(`tent${i}a`, "body", Math.sin(a) * 0.22, -0.36, Math.cos(a) * 0.18, [0, 0, 0], "tail");
    k.limb(`tent${i}a`, 0.24, 0.05, 0.035, l.b);
    k.j(`tent${i}b`, `tent${i}a`, 0, -0.24, 0, [0, 0, 0], "tail");
    k.put(`tent${i}b`, "cone", l.b, [0.07, 0.3, 0.07], [0, 0, 0], [Math.PI, 0, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.24, [0.4 * s, 0.14, 0], [0, 0, -s * 1.3]);
    k.spike(2, l.b, 0.34, [0.42 * s, -0.1, 0], [0, 0, -s * 1.7]);
    k.spike(3, l.b, 0.46, [0.3 * s, 0.24, -0.26], [-0.9, 0, -s * 0.8]);
  }
  k.height = 1.65;
}

function dragao(k: Kit, l: Look) {
  const big = !!l.boss;
  k.j("body", null, 0, 0.82, 0);
  k.put("body", "ball", l.c, [0.66, 0.68, 0.8], [0, 0.03, 0.24]);
  k.put("body", "ball", l.c, [0.54, 0.54, 0.96], [0, 0, -0.16]);
  k.put("body", "ball", l.b, [0.46, 0.4, 1.15], [0, -0.16, 0.08]);
  for (let i = 0; i < 9; i++) k.put("body", "cone", dim(l.b, 0.8), [0.1, 0.24 - Math.abs(i - 3) * 0.015, 0.12], [0, 0.32 - Math.abs(i - 3) * 0.02, 0.5 - i * 0.13], [-0.65, 0, 0]);
  for (let i = 0; i < 18; i++) k.put("body", "rock", dim(l.c, i % 2 ? 0.75 : 1.25), [0.2, 0.09, 0.2], [(i % 2 ? 1 : -1) * (0.24 + (i % 3) * 0.03), 0.2 - (i % 3) * 0.13, 0.52 - i * 0.065], [0, i, (i % 2 ? -1 : 1) * 0.8]);
  if (big) for (let i = 0; i < 10; i++) k.shine("body", "box", l.g, [0.03, 0.26, 0.035], [(i % 2 ? 1 : -1) * 0.318, -0.02 + (i % 3) * 0.06, 0.45 - i * 0.09], [i % 2 ? 0.6 : -0.6, 0, 0]);
  const top = neck(k, "body", "", 4, [0, 0.16, 0.5], [0.55, 0, 0], 0.24, 0.19, 0.12, l, 0.02);
  k.j("head", top, 0, 0.26, 0, [0.45, 0, 0]);
  k.put("head", "ball", l.c, [0.32, 0.27, 0.36], [0, 0.03, 0.05]);
  k.put("head", "ball", l.c, [0.22, 0.17, 0.46], [0, 0.01, 0.27]);
  for (const s of [1, -1]) {
    k.put("head", "ball", dim(l.c, 0.6), [0.08, 0.06, 0.22], [0.1 * s, 0.13, 0.14], [0.2, 0, 0]);
    k.horn("head", dim(l.b, 0.8), [0.1 * s, 0.12, -0.04], [-1, 0, -s * 0.35], big ? 0.6 : 0.42, -0.7, 0.05);
    k.horn("head", dim(l.b, 0.7), [0.14 * s, 0.02, -0.03], [-1.2, 0, -s * 0.9], 0.26, -0.5, 0.032, 4);
    k.shine("head", "ball", l.g, [0.025, 0.025, 0.03], [0.05 * s, 0.07, 0.47]);
  }
  eyes(k, "head", l.g, 0.125, 0.09, 0.16, 0.055);
  teeth(k, "head", 6, 0.085, -0.03, 0.44, 0.08, false);
  k.j("jaw", "head", 0, -0.06, 0.04, [0.08, 0, 0]);
  k.put("jaw", "ball", mix(l.c, l.b, 0.4), [0.19, 0.08, 0.44], [0, -0.02, 0.2]);
  k.shine("jaw", "ball", l.g, [0.1, 0.03, 0.26], [0, 0.015, 0.14]);
  teeth(k, "jaw", 5, 0.07, 0.01, 0.37, 0.06, true);
  for (const [n, x, z] of [["FL", 0.27, 0.36], ["FR", -0.27, 0.36], ["BL", 0.26, -0.4], ["BR", -0.26, -0.4]] as const) {
    const back = n[0] === "B";
    k.j(`leg${n}`, "body", x, -0.08, z, [back ? 0.4 : 0.15, 0, Math.sign(x) * 0.12]);
    k.limb(`leg${n}`, 0.38, back ? 0.16 : 0.12, 0.075, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -0.38, 0, [back ? -0.7 : -0.25, 0, -Math.sign(x) * 0.12]);
    k.limb(`shin${n}`, 0.32, 0.075, 0.055, dim(l.c, 0.85));
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.2, 0.1, 0.26], [0, -0.34, 0.06]);
    for (let i = -1; i <= 1; i++) k.put(`shin${n}`, "cone", 0x18120e, [0.045, 0.14, 0.045], [i * 0.06, -0.35, 0.16], [Math.PI * 0.6, 0, 0]);
  }
  for (const s of [1, -1] as const) wing(k, "body", 0, s, [0.2, 0.3, 0.26], big ? 3.1 : 2.4, 0.55, l, "couro");
  tail(k, "body", 7, [0, 0.04, -0.58], 0.26, 0.2, l.c, l.b, true);
  if (l.star) {
    // Segundo par de asas, anel de eclipse nas costas e estrelas no corpo.
    for (const s of [1, -1] as const) wing(k, "body", 1, s, [0.2, 0.2, -0.16], 2.1, 0.2, l, "couro");
    k.j("halo", "body", 0, 0.95, -0.1);
    k.put("halo", "ring", 0x0a0814, [1.75, 1.75, 1.6]);
    k.shine("halo", "ring", l.g, [1.9, 1.9, 0.5]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.shine("halo", "cone", i % 3 ? l.b : l.g, [0.07, i % 3 ? 0.24 : 0.5, 0.04], [Math.sin(a) * 0.96, Math.cos(a) * 0.96, 0], [0, 0, -a]);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const z = 0.6 - (i / 26) * 1.3;
      const w = 0.33 * Math.sqrt(Math.max(0.1, 1 - (z - 0.1) ** 2 * 1.2));
      k.shine("body", "gem", i % 4 ? l.g : 0xffe0a0, [0.035, 0.035, 0.035], [Math.sin(a) * w, 0.03 + Math.cos(a) * w, z]);
    }
    for (const s of [1, -1]) {
      k.horn("head", l.b, [0.07 * s, 0.14, 0.02], [-0.3, 0, -s * 0.2], 0.5, -0.9, 0.035);
      k.horn("head", l.b, [0.15 * s, -0.04, 0.02], [-1.5, 0, -s * 1.2], 0.3, -0.4, 0.03, 4);
    }
    k.shine("head", "gem", l.g, [0.09, 0.15, 0.06], [0, 0.17, 0.16]);
  }
  k.crestOn = "body";
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.26, [0.2 * s, 0.3, 0.4], [-0.3, 0, -s * 0.5]);
    k.spike(2, l.b, 0.36, [0.24 * s, 0.26, 0.1], [-0.5, 0, -s * 0.6]);
    k.spike(3, l.b, 0.5, [0.2 * s, 0.26, -0.2], [-0.7, 0, -s * 0.5]);
  }
  k.height = 2.05;
}

/** Azhgorath: tronco sem pernas, quatro braços e a boca no lugar da barriga. */
function abismo(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.95, 0);
  let hook = "body";
  for (let i = 0; i < 6; i++) {
    const w = 0.5 - i * 0.07;
    k.j(`tail${i}`, hook, 0, i ? -0.17 : -0.05, 0, [i % 2 ? 0.2 : -0.1, 0, 0], "tail");
    k.put(`tail${i}`, "rock2", dim(l.c, 1 - i * 0.08), [w, 0.26, w * 0.9]);
    for (let j = 0; j < 4; j++) k.put(`tail${i}`, "cone", dim(l.b, 0.6), [0.05, 0.16, 0.05], [Math.sin(j * 1.57 + i) * w * 0.42, 0, Math.cos(j * 1.57 + i) * w * 0.4], [Math.cos(j * 1.57 + i) * 1.9, 0, -Math.sin(j * 1.57 + i) * 1.9]);
    hook = `tail${i}`;
  }
  k.j("chest", "body", 0, 0.05, 0);
  k.put("chest", "ball", l.c, [0.74, 0.8, 0.54], [0, 0.26, -0.04]);
  k.put("chest", "ball", l.c, [1.02, 0.5, 0.52], [0, 0.62, -0.03]);
  for (const s of [1, -1]) {
    k.put("chest", "ball", dim(l.b, 0.9), [0.34, 0.3, 0.36], [0.45 * s, 0.72, -0.02]);
    for (let i = 0; i < 3; i++) k.put("chest", "cone", 0x1a0a0c, [0.09, 0.3 - i * 0.05, 0.09], [(0.42 + i * 0.07) * s, 0.82 - i * 0.05, -0.08], [-0.5, 0, -s * (0.4 + i * 0.4)]);
    for (let i = 0; i < 3; i++) k.shine("chest", "box", l.g, [0.02, 0.2, 0.02], [0.3 * s, 0.5 + i * 0.11, 0.2 - i * 0.015], [0.2, 0, s * 0.9]);
  }
  // A boca: fundo em brasa, dentes em pé e a mandíbula que desce.
  k.shine("chest", "ball", l.g, [0.42, 0.5, 0.2], [0, 0.22, 0.16]);
  k.put("chest", "ball", 0x140406, [0.34, 0.42, 0.16], [0, 0.22, 0.22]);
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    k.put("chest", "cone", 0xf0dcc0, [0.06, 0.24 - Math.abs(u) * 0.08, 0.06], [u * 0.25, 0.46 - u * u * 0.08, 0.24 - Math.abs(u) * 0.06], [Math.PI - 0.15, 0, 0]);
  }
  k.j("jaw", "chest", 0, 0.08, 0.1);
  k.put("jaw", "ball", l.b, [0.56, 0.16, 0.38], [0, -0.05, 0.1]);
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    k.put("jaw", "cone", 0xf0dcc0, [0.06, 0.22 - Math.abs(u) * 0.06, 0.06], [u * 0.23, 0, 0.24 - Math.abs(u) * 0.09], [0.15, 0, 0]);
  }
  k.j("neck", "chest", 0, 0.84, 0.02);
  k.limb("neck", -0.12, 0.12, 0.1, l.c);
  k.j("head", "neck", 0, 0.16, 0.05);
  k.put("head", "ball", 0xd8c8b0, [0.32, 0.36, 0.34], [0, 0.1, 0.02]);
  k.put("head", "ball", 0xc0ae96, [0.2, 0.26, 0.26], [0, -0.05, 0.1]);
  eyes(k, "head", l.g, 0.075, 0.13, 0.15, 0.06);
  eyes(k, "head", l.g, 0.12, 0.22, 0.09, 0.035);
  for (let i = 0; i < 5; i++) k.put("head", "cone", 0xf0e6cc, [0.028, 0.11, 0.028], [(i - 2) * 0.035, -0.12, 0.19], [Math.PI, 0, 0]);
  for (let i = 0; i < (l.horns ?? 1); i++) for (const s of [1, -1]) k.horn("head", 0x1a0c0e, [0.13 * s, 0.24 - i * 0.12, -0.02 - i * 0.05], [0.2 - i * 0.7, 0, -s * (0.75 + i * 0.35)], 0.62 - i * 0.13, i % 2 ? 0.9 : -1, 0.055, 6);
  for (const [low, y, x, len] of [["", 0.68, 0.52, 0.42], ["low", 0.4, 0.4, 0.36]] as const) {
    for (const [S, s] of [["L", 1], ["R", -1]] as const) {
      const arm = k.j(`${low}arm${S}`, "chest", x * s, y, -0.02, [low ? -0.45 : -0.15, 0, s * (low ? 0.75 : 0.45)]);
      k.limb(arm, len, 0.12, 0.08, l.c);
      const fore = k.j(`${low}fore${S}`, arm, 0, -len, 0, [low ? -1.2 : -0.7, 0, 0]);
      k.limb(fore, len, 0.085, 0.07, mix(l.c, l.b, 0.4));
      k.shine(fore, "ring", l.g, [0.2, 0.2, 0.3], [0, -len * 0.6, 0], [Math.PI / 2, 0, 0]);
      const hand = k.j(`${low}hand${S}`, fore, 0, -len - 0.04, 0);
      k.put(hand, "ball", l.b, [0.2, 0.16, 0.16]);
      for (let i = 0; i < 4; i++) k.put(hand, "cone", 0x120a0a, [0.05, 0.28, 0.05], [(i - 1.5) * 0.055, -0.04, 0.02], [Math.PI - 0.25, 0, (i - 1.5) * -0.16]);
    }
  }
  if (l.boss) {
    // Coroa de ossos girando atrás da cabeça.
    k.j("halo", "chest", 0, 0.95, -0.34);
    k.put("halo", "ring", 0x2a1418, [1.5, 1.5, 1.4]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      k.put("halo", "ball", 0xd8c8b0, [0.2, 0.22, 0.18], [Math.sin(a) * 0.75, Math.cos(a) * 0.75, 0.03]);
      for (const s of [1, -1]) k.shine("halo", "ball", l.g, [0.045, 0.05, 0.03], [Math.sin(a) * 0.75 + 0.045 * s, Math.cos(a) * 0.75, 0.125]);
    }
  }
  k.height = 2.25;
}

/** Ysmir: um torso de geleira flutuando, sem braços: as mãos andam sozinhas. */
function tita(k: Kit, l: Look) {
  const deep = l.b;
  const pale = mix(l.c, 0xffffff, 0.55);
  k.j("body", null, 0, 1.05, 0);
  k.j("chest", "body", 0, 0, 0);
  k.put("chest", "rock2", l.c, [1.1, 0.8, 0.74], [0, 0.52, 0], [0.2, 0.3, 0]);
  k.put("chest", "rock", deep, [0.72, 0.78, 0.56], [0, 0.12, 0], [0, 0.6, 0.2]);
  k.shine("chest", "gem", l.g, [0.24, 0.5, 0.2], [0, 0.42, 0.34]);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    const u = (i >> 1) / 5;
    k.put("chest", "cone", i % 3 ? l.c : pale, [0.2, 0.75 - u * 0.25, 0.2], [s * (0.3 + u * 0.3), 0.74 - u * 0.12, -0.12 - u * 0.05], [-0.35 - u * 0.2, i, -s * (0.3 + u * 0.75)]);
  }
  for (let i = 0; i < 6; i++) k.shine("chest", "box", l.g, [0.025, 0.3, 0.02], [(i % 2 ? 1 : -1) * (0.16 + i * 0.05), 0.5 - i * 0.05, 0.33 - i * 0.02], [0, 0, (i % 2 ? 1 : -1) * 0.7]);
  let hook = "body";
  for (let i = 0; i < 4; i++) {
    k.j(`tail${i}`, hook, 0, i ? -0.24 : -0.2, 0, [0, i * 0.4, 0], "tail");
    k.put(`tail${i}`, "rock2", mix(deep, l.c, i * 0.25), [0.5 - i * 0.1, 0.3, 0.44 - i * 0.09]);
    k.put(`tail${i}`, "cone", pale, [0.12, 0.3, 0.12], [0.14 - i * 0.03, -0.05, 0], [Math.PI, 0, 0]);
    hook = `tail${i}`;
  }
  k.j("neck", "chest", 0, 0.86, 0.06);
  k.j("head", "neck", 0, 0.1, 0.04);
  // Rosto liso rachado ao meio; a fenda é o olho.
  k.put("head", "ball", pale, [0.6, 0.78, 0.5], [0, 0.24, 0]);
  k.put("head", "gem", deep, [0.26, 0.74, 0.16], [0, 0.26, 0.2], [0.06, 0, 0.1]);
  k.shine("head", "gem", l.g, [0.15, 0.52, 0.12], [0, 0.26, 0.25], [0.06, 0, 0.1]);
  k.put("head", "ball", 0x0c1824, [0.05, 0.16, 0.05], [0, 0.26, 0.3], [0, 0, 0.1]);
  for (const s of [1, -1]) k.put("head", "box", l.c, [0.03, 0.26, 0.03], [0.17 * s, 0.12, 0.19], [0.2, 0, s * 0.5]);
  for (let i = 0; i < 9; i++) {
    const u = (i / 8) * 2 - 1;
    k.put("head", "cone", i % 2 ? pale : l.c, [0.12, 0.72 - Math.abs(u) * 0.3, 0.12], [u * 0.3, 0.5 - Math.abs(u) * 0.14, -0.04], [-0.15, 0, -u * 0.85]);
  }
  k.j("halo", "chest", 0, 0.95, -0.4);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.put("halo", "gem", i % 2 ? l.c : pale, [0.12, i % 2 ? 0.34 : 0.55, 0.1], [Math.sin(a) * 1, Math.cos(a) * 1, 0], [0, 0, -a]);
  }
  k.put("halo", "ring", deep, [1.6, 1.6, 0.9]);
  for (const [S, s] of [["L", 1], ["R", -1]] as const) {
    const h = k.j(`float${S}`, "body", 1.12 * s, 0.1, 0.42);
    k.put(h, "rock2", l.c, [0.5, 0.26, 0.52]);
    k.put(h, "rock", deep, [0.34, 0.3, 0.3], [0, 0.04, -0.28]);
    k.shine(h, "gem", l.g, [0.16, 0.06, 0.2], [0, 0.13, 0]);
    for (let i = 0; i < 4; i++) {
      k.put(h, "box", l.c, [0.1, 0.11, 0.24], [(i - 1.5) * 0.13, -0.02, 0.34], [0.35, 0, 0]);
      k.put(h, "cone", pale, [0.11, 0.3, 0.11], [(i - 1.5) * 0.14, -0.07, 0.44], [1.95, 0, 0]);
    }
    k.put(h, "cone", pale, [0.13, 0.34, 0.13], [-0.24 * s, -0.02, 0.1], [1.4, 0, s * 0.8]);
    k.put(h, "gem", pale, [0.12, 0.3, 0.12], [0.1 * s, 0.1, -0.42], [-0.9, 0, 0]);
  }
  k.height = 2.5;
}

/** Cogumelo de pernas curtas: o chapéu é metade do corpo. */
function fungo(k: Kit, l: Look) {
  k.crestOn = "head";
  k.j("body", null, 0, 0.34, 0);
  k.put("body", "ball", l.c, [0.56, 0.7, 0.52], [0, 0.18, 0]);
  k.put("body", "skirt", dim(l.c, 0.85), [0.8, 0.16, 0.8], [0, 0.4, 0]);
  eyes(k, "body", 0x1a1410, 0.11, 0.26, 0.22, 0.07);
  k.put("body", "ball", 0x4a2a2a, [0.2, 0.07, 0.08], [0, 0.12, 0.24]);
  k.j("head", "body", 0, 0.5, 0);
  k.put("head", "hood", l.b, [1.3, 0.95, 1.3], [0, -0.02, 0]);
  k.put("head", "cyl", mix(l.c, 0x8a6a5a, 0.4), [1.16, 0.05, 1.16], [0, 0.02, 0]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const u = 0.25 + (i / 9) * 0.62;
    const s = 0.24 - (i / 9) * 0.1;
    k.shine("head", "ball", l.g, [s, s * 0.45, s], [Math.sin(a) * u * 0.58, 0.02 + Math.sqrt(1 - u * u) * 0.44, Math.cos(a) * u * 0.58], [Math.cos(a) * u, 0, -Math.sin(a) * u]);
  }
  // Dois filhotes agarrados no pé.
  for (const [x, z, s] of [[0.24, -0.2, 0.7], [-0.27, -0.12, 0.5]]) {
    k.put("body", "cyl", l.c, [0.08 * s, 0.24 * s, 0.08 * s], [x, 0.02, z]);
    k.put("body", "hood", l.b, [0.3 * s, 0.24 * s, 0.3 * s], [x, 0.12 * s, z]);
  }
  for (const [S, s] of [["L", 1], ["R", -1]] as const) {
    k.j(`leg${S}`, "body", 0.15 * s, -0.06, 0);
    k.limb(`leg${S}`, 0.26, 0.11, 0.09, dim(l.c, 0.8));
    k.put(`leg${S}`, "ball", dim(l.c, 0.7), [0.2, 0.1, 0.28], [0, -0.26, 0.05]);
    k.j(`arm${S}`, "body", 0.25 * s, 0.24, 0.02, [0, 0, 0.5 * s]);
    k.limb(`arm${S}`, 0.26, 0.07, 0.06, l.c);
    k.put(`arm${S}`, "ball", l.c, [0.13, 0.13, 0.13], [0, -0.28, 0]);
  }
  k.height = 1.35;
}

/** Finge ser um veio de minério até abrir a boca. */
function veio(k: Kit, l: Look) {
  k.crestOn = "head";
  k.j("body", null, 0, 0.3, 0);
  k.put("body", "rock2", l.c, [1.05, 0.5, 0.95], [0, 0, 0], [0.2, 0.5, 0]);
  k.put("body", "rock", dim(l.c, 0.85), [0.6, 0.45, 0.6], [0.38, -0.04, -0.2]);
  k.put("body", "ball", 0x1c0a0c, [0.8, 0.2, 0.74], [0, 0.17, 0.04]);
  k.put("body", "ball", l.b, [0.32, 0.1, 0.66], [0, 0.24, 0.16]);
  k.j("jaw", "body", 0, 0.24, -0.36);
  k.put("jaw", "rock2", l.c, [1.02, 0.62, 0.92], [0, 0.24, 0.38], [0.1, 1.1, 0.1]);
  k.put("jaw", "rock", dim(l.c, 1.15), [0.5, 0.5, 0.45], [-0.3, 0.38, 0.22], [0.5, 0, 0.3]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 7 - 0.5) * 2.6;
    const at: [number, number, number] = [Math.sin(a) * 0.4, 0.16, 0.04 + Math.cos(a) * 0.38];
    k.put("body", "cone", 0xf0e4c4, [0.09, 0.22, 0.09], at);
    k.put("jaw", "cone", 0xf0e4c4, [0.08, 0.2, 0.08], [at[0] * 0.94, 0.04, at[2] + 0.34], [Math.PI, 0, 0]);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const s = 0.12 + (i % 3) * 0.05;
    k.shine("jaw", "gem", i % 4 === 3 ? 0xfff0b0 : l.g, [s, s * 1.5, s], [Math.sin(a) * 0.4, 0.3 + (i % 4) * 0.07, 0.36 + Math.cos(a) * 0.36], [Math.cos(a) * 0.8, i, -Math.sin(a) * 0.8]);
  }
  for (let i = 0; i < 4; i++) k.shine("body", "gem", l.g, [0.12, 0.17, 0.12], [Math.sin(i * 1.7 + 0.4) * 0.48, -0.02, Math.cos(i * 1.7 + 0.4) * 0.42], [0.6, i, 0.4]);
  for (const [z, Z] of [[0.28, "F"], [-0.3, "B"]] as const) {
    for (const [S, s] of [["L", 1], ["R", -1]] as const) {
      k.j(`leg${Z}${S}`, "body", 0.36 * s, -0.08, z, [0, 0, 0.35 * s]);
      k.limb(`leg${Z}${S}`, 0.24, 0.13, 0.08, dim(l.c, 0.7));
    }
  }
  k.j("head", "jaw", 0, 0.42, 0.34);
  k.height = 1.15;
}

/** Lacraia: gomos em fila, um par de pernas em cada, pinça na frente e atrás. */
function lacraia(k: Kit, l: Look) {
  k.crestOn = "body";
  k.j("body", null, 0, 0.34, 0.36);
  k.put("body", "ball", l.c, [0.42, 0.3, 0.42]);
  k.j("head", "body", 0, 0.05, 0.26);
  k.put("head", "ball", l.b, [0.4, 0.24, 0.36], [0, 0, 0.06]);
  eyes(k, "head", l.g, 0.1, 0.07, 0.19, 0.05);
  for (const [S, s] of [["L", 1], ["R", -1]] as const) {
    k.horn("head", dim(l.b, 0.7), [0.13 * s, -0.04, 0.18], [1.4, 0, -s * 0.5], 0.3, 0.9, 0.04, 4);
    k.horn("head", l.b, [0.07 * s, 0.1, 0.16], [0.9, 0, -s * 0.5], 0.66, -0.7, 0.016, 6);
    void S;
  }
  let hook = "body";
  for (let i = 0; i < 9; i++) {
    const w = 0.44 - Math.max(0, i - 4) * 0.045;
    if (i) {
      k.j(`tail${i}`, hook, 0, 0, i === 1 ? -0.24 : -0.23, [0, 0, 0], "tail");
      hook = `tail${i}`;
      k.put(hook, "ball", i % 2 ? l.b : l.c, [w, 0.27, 0.32]);
      k.put(hook, "box", dim(l.c, 0.7), [w * 0.8, 0.05, 0.2], [0, 0.125, 0]);
      k.shine(hook, "ball", l.g, [0.05, 0.05, 0.05], [0, 0.15, 0]);
    }
    for (const s of [1, -1]) {
      const leg = k.j(`pata${i}${s}`, hook, w * 0.42 * s, -0.02, 0, [0, 0, 1.05 * s], i % 2 === (s > 0 ? 0 : 1) ? "legA" : "legB");
      k.limb(leg, 0.34, 0.035, 0.02, l.b);
    }
  }
  for (const s of [1, -1]) k.horn(hook, dim(l.b, 0.7), [0.07 * s, 0, -0.12], [-1.5, 0, -s * 0.3], 0.4, 0.8, 0.035, 4);
  k.height = 0.85;
}

const BODIES: Record<Body, (k: Kit, l: Look) => void> = {
  fera, cervo, gente, bruto, gosma, arvore, aranha, sapo, cobra, alma, inseto, planta, ave, genio, nucleo, olho, dragao, hidra, abismo, tita, fungo, veio, lacraia,
};

/* ---------- montagem ---------- */

type Cut = {
  plan: { name: string; parent: string | null; pos: V3; rot: V3; tags: string[] }[];
  /** Todas as juntas numa malha só: cada vértice guarda a junta que o move. */
  solid: THREE.BufferGeometry | null;
  /** A malha de longe, com um terço dos lados. */
  rough: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  crest: (THREE.BufferGeometry | null)[];
  height: number;
};

const cuts = new Map<string, Cut>();
let cancelCelestialWarmup: (() => void) | undefined;

function weld(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null;
  const g = mergeGeometries(list, false);
  for (const old of list) old.dispose();
  return g;
}

/** Prende cada peça à sua junta. */
function tie(list: THREE.BufferGeometry[], joint: number) {
  for (const g of list) {
    const n = g.getAttribute("position").count;
    const index = new Uint8Array(n * 4);
    const weight = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      index[i * 4] = joint;
      weight[i * 4] = 255;
    }
    g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
  }
  return list;
}

function cutOf(kind: string, look: Look): Cut {
  const old = cuts.get(kind);
  if (old) return old;
  // A Celestial consome o mesmo esquema de articulações das outras
  // criaturas. A anatomia e as asas vêm apenas da malha 42.
  const k = new Kit(false, kind === "celestial");
  BODIES[look.a](k, look);
  const cut: Cut = {
    plan: k.plan.map((p) => ({ name: p.name, parent: p.parent, pos: p.pos, rot: p.rot, tags: p.tags })),
    solid: weld(k.plan.flatMap((p, i) => tie(p.solid, i))),
    rough: null,
    glow: weld(k.plan.flatMap((p, i) => tie(p.glow, i))),
    crest: k.crests.map((list) => weld(tie(list, Math.max(0, k.plan.findIndex((p) => p.name === k.crestOn))))),
    height: k.height,
  };
  cuts.set(kind, cut);
  return cut;
}

/**
 * Molda a espécie antes de ela nascer, uma malha por chamada: fazer tudo na hora
 * do nascimento trava o quadro. Devolve false quando não falta nada.
 */
export function bake(kind: string, look: Look): boolean {
  const cut = cuts.get(kind);
  if (!cut) {
    cutOf(kind, look);
    if (kind === "celestial" && typeof Image !== "undefined" && !hasHD(42))
      cancelCelestialWarmup = prepareHD(42, () => {}, () => {});
    return true;
  }
  if (cut.rough || kind === "celestial") return false;
  const k = new Kit(true);
  BODIES[look.a](k, look);
  for (const g of [...k.plan.flatMap((p) => p.glow), ...k.crests.flat()]) g.dispose();
  cut.rough = weld(k.plan.flatMap((p, i) => tie(p.solid, i))) ?? cut.solid;
  return true;
}

/** Joga fora as formas guardadas. Só quando o jogo fecha. */
export function clearKit() {
  cancelCelestialWarmup?.();
  cancelCelestialWarmup = undefined;
  for (const c of cuts.values()) {
    c.solid?.dispose();
    c.rough?.dispose();
    c.glow?.dispose();
    for (const g of c.crest) g?.dispose();
  }
  cuts.clear();
}

const auraGeo = new THREE.RingGeometry(0.15, 1, 28, 3).rotateX(-Math.PI / 2);
{
  // Anel que some para dentro e para fora: a transparência vai na cor, com mistura aditiva.
  const pos = auraGeo.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    col.fill(Math.max(0, 1 - Math.abs(r - 0.62) * 2.6), i * 3, i * 3 + 3);
  }
  auraGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

const FADE_HEAD = "#include <common>\nuniform float uFade;";
/** Some em pontilhado: não troca de material, então não recompila nada no meio da luta. */
const FADE = `#include <clipping_planes_fragment>
  if (uFade < 0.99) {
    ivec2 g = ivec2(mod(gl_FragCoord.xy, 4.0)); int bx = g.x ^ g.y;
    float grain = (float(((bx & 1) << 3) | ((g.y & 1) << 2) | (bx & 2) | ((g.y & 2) >> 1)) + 0.5) / 16.0;
    if (uFade < grain) discard;
  }`;

function fading<T extends THREE.Material>(mat: T, name: string, fade: { value: number }): T {
  mat.customProgramCacheKey = () => `cria-${name}`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = fade;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", FADE_HEAD).replace("#include <clipping_planes_fragment>", FADE);
  };
  return mat;
}

const STILL = new THREE.Matrix4();

// Os chefes entram por este caminho antes de cutOf. Não construímos a malha
// procedural nem um segundo esqueleto para servir de suporte ao GLB.
function makeBoss(kind: string, look: Look): MonsterRig {
  const normal = acquireBoss(kind);
  const veil = kind === "bossSagrado" ? acquireBoss(kind, true) : undefined;
  const group = new THREE.Group();
  let current = normal;
  group.add(current.group);
  const fade = { value: 1 };
  for (const actor of [normal, veil]) {
    actor?.surfaces(mat => fading(mat, "chefe", fade));
  }
  // Canais de cor e estado do contrato MonsterRig. Não entram na cena.
  const solid = new THREE.MeshLambertMaterial();
  const glow = new THREE.MeshBasicMaterial();
  const aura = new THREE.Mesh(auraGeo, new THREE.MeshBasicMaterial());
  aura.visible = false;
  let shaded = true;
  return {
    group, look, height: normal.height, solid, glow, glowColor: new THREE.Color(),
    joints: [], tags: new Map(), crest: [], aura,
    bossBody(phase2) {
      const desired = phase2 && veil ? veil : normal;
      if (current !== desired) {
        current.group.removeFromParent();
        current = desired;
        group.add(current.group);
      }
      return current;
    },
    near() {},
    veil(alpha) { fade.value = alpha; },
    shade(on) {
      if (on === shaded) return;
      shaded = on;
      normal.shade(on);
      veil?.shade(on);
    },
    dispose() {
      group.removeFromParent();
      normal.dispose();
      veil?.dispose();
      solid.dispose();
      glow.dispose();
      aura.material.dispose();
    },
  };
}

export function makeMonster(kind: string, look: Look): MonsterRig {
  if (hasBossModel(kind)) return makeBoss(kind, look);
  const cut = cutOf(kind, look);
  const group = new THREE.Group();
  const misty = look.a === "alma" && !look.scythe;
  const fade = { value: 1 };
  const solid = fading(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: misty, opacity: misty ? 0.82 : 1 }), "corpo", fade);
  const glow = fading(new THREE.MeshBasicMaterial({ vertexColors: true }), "brilho", fade);
  const joints: Joint[] = [];
  const tags = new Map<string, Joint[]>();
  const by = new Map<string, THREE.Bone>();
  const casters: THREE.Mesh[] = [];
  for (const p of cut.plan) {
    const o = new THREE.Bone();
    o.position.set(...p.pos);
    o.rotation.set(...p.rot);
    (p.parent ? by.get(p.parent)! : group).add(o);
    by.set(p.name, o);
    const j: Joint = {
      name: p.name, o,
      rx: p.rot[0], ry: p.rot[1], rz: p.rot[2], px: p.pos[0], py: p.pos[1], pz: p.pos[2],
      tx: 0, ty: 0, tz: 0, mx: 0, my: 0, mz: 0,
    };
    joints.push(j);
    for (const t of p.tags) {
      const list = tags.get(t);
      if (list) list.push(j);
      else tags.set(t, [j]);
    }
  }
  // As peças já nascem no espaço da junta: o osso é a própria matriz dela.
  const skeleton = new THREE.Skeleton(joints.map((j) => j.o as THREE.Bone), joints.map(() => STILL));
  const bounds = new THREE.Sphere(new THREE.Vector3(0, cut.height * 0.5, 0), cut.height * 2.4 + 1.5);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, casts: boolean) => {
    const it = new THREE.SkinnedMesh(g, m);
    it.bind(skeleton, STILL);
    it.boundingSphere = bounds;
    it.customDepthMaterial = BONE_SHADOW;
    it.castShadow = casts;
    if (casts) casters.push(it);
    group.add(it);
    return it;
  };
  const flesh = cut.solid ? mesh(cut.solid, solid, !misty) : null;
  if (cut.glow) mesh(cut.glow, glow, false);
  const crest = cut.crest.map((g) => {
    const it = g ? mesh(g, solid, true) : new THREE.Object3D();
    it.visible = false;
    return it;
  });
  const auraMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const aura = new THREE.Mesh(auraGeo, auraMat);
  aura.position.y = 0.06;
  aura.visible = false;
  group.add(aura);
  let shaded = true;
  const shade = (on: boolean) => {
    if (on === shaded) return;
    shaded = on;
    for (const c of casters) c.castShadow = on;
  };
  let close = true;
  let model: ReturnType<typeof portrait> | undefined;
  let updatePortrait: (() => void) | undefined;
  let release: (() => void) | undefined;
  let cancel: (() => void) | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  if (kind === "celestial" && typeof Image !== "undefined") {
    // Os adornos de nível podem ser ativados pela horda durante o download.
    // Inclua-os na cena só quando o corpo estiver pronto.
    group.remove(...crest, aura);
    const named = new Map(joints.map(j => [j.name, j]));
    updatePortrait = () => model?.animate(named);
    const load = () => {
      cancel = prepareHD(42, () => {
        const parts = acquireHD(42, { tint: { flash: { value: solid.emissive }, fade } });
        release = parts.release;
        model = portrait(42, parts.body, parts.material);
        model.animate(named);
        model.near(close);
        model.mesh.castShadow = shaded;
        casters.push(model.mesh);
        if (model.weapon) {
          model.weapon.material.emissive = solid.emissive;
          fading(model.weapon.material, "lancaHD", fade);
        }
        group.add(model.mesh, ...crest, aura);
      }, () => {
        release?.();
        retry = setTimeout(load, 3000);
      });
    };
    load();
  }
  return {
    updatePortrait,
    veil: (alpha) => (fade.value = alpha), shade,
    near(on) {
      close = on;
      model?.near(on);
      if (flesh && cut.solid && cut.rough) flesh.geometry = on ? cut.solid : cut.rough;
    },
    group, look, joints, tags, height: cut.height, crest, solid, glow, glowColor: new THREE.Color(1, 1, 1), aura,
    dispose() {
      group.removeFromParent();
      cancel?.();
      clearTimeout(retry);
      model?.dispose();
      release?.();
      skeleton.dispose();
      solid.dispose();
      glow.dispose();
      auraMat.dispose();
    },
  };
}
