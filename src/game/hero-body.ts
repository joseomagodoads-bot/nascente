import * as THREE from "three";
import { ROSTER } from "./roster";
import { classById, type ClassDef, type ClassId, type Outfit } from "@/game/classes";
import { DYES, MARK_COLORS, type Look } from "@/game/looks";
import { PAT, raceById, type BodySpec, type RaceId } from "@/game/races";
import { Sculpt, type Paint, type Ring, type Surf, type Vec3, type Weights } from "@/game/sculpt";

/** Medidas do esqueleto, já com raça e porte aplicados. */
export type Dims = {
  thigh: number;
  shin: number;
  sole: number;
  hipX: number;
  shoulderX: number;
  shoulderY: number;
  headY: number;
  upper: number;
  fore: number;
  headR: number;
  bulk: number;
};

export const BONES = [
  "hips", "waist", "spine", "head", "lids", "shoulderL", "elbowL", "wristL", "fingersL", "shoulderR", "elbowR", "wristR", "fingersR",
  "thighL", "shinL", "ankleL", "thighR", "shinR", "ankleR", "cape0", "cape1", "cape2", "cape3", "tail0", "tail1", "tail2", "tail3",
  "wingL", "wingR", "hair0", "hair1", "hair2",
] as const;
export type BoneId = (typeof BONES)[number];
const PARENT: Partial<Record<BoneId, BoneId>> = {
  waist: "hips", spine: "waist", head: "spine", lids: "head", shoulderL: "spine", elbowL: "shoulderL", wristL: "elbowL", fingersL: "wristL",
  shoulderR: "spine", elbowR: "shoulderR", wristR: "elbowR", fingersR: "wristR", thighL: "hips", shinL: "thighL", ankleL: "shinL",
  thighR: "hips", shinR: "thighR", ankleR: "shinR", cape0: "spine", cape1: "cape0", cape2: "cape1", cape3: "cape2", tail0: "hips",
  tail1: "tail0", tail2: "tail1", tail3: "tail2", wingL: "spine", wingR: "spine", hair0: "head", hair1: "hair0", hair2: "hair1",
};
const ID = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneId, number>;

export type Soulful = { race: RaceId; cls: ClassId; look: Look };

export const WAIST_UP = 0.1;
const SPINE_UP = 0.07;

export function dimsOf(s: Soulful): Dims {
  const b = raceById(s.race).body;
  const bulk = b.bulk * (0.84 + s.look.bulk * 0.08);
  const wide = s.look.frame === 0;
  return {
    thigh: 0.416 * b.leg,
    shin: 0.37 * b.leg,
    sole: 0.06,
    hipX: 0.088 * (wide ? 1 : 1.04) * (0.6 + bulk * 0.4),
    shoulderX: 0.182 * (wide ? 1.04 : 0.92) * (0.4 + bulk * 0.6),
    shoulderY: 0.41,
    headY: 0.525 + (b.head - 1) * 0.03,
    upper: 0.275,
    fore: 0.238,
    headR: b.head * 0.91,
    bulk,
  };
}

/** Escala final do corpo: raça e altura pessoal. */
export function heightOf(s: Soulful) {
  return raceById(s.race).body.height * (0.93 + s.look.tall * 0.035);
}

export function buildSkeleton(d: Dims) {
  const off: Record<BoneId, Vec3> = {
    hips: [0, d.thigh + d.shin + d.sole, 0],
    waist: [0, WAIST_UP, 0],
    spine: [0, SPINE_UP, 0],
    head: [0, d.headY - WAIST_UP - SPINE_UP, 0],
    lids: [0, 0.1 * d.headR, 0],
    shoulderL: [d.shoulderX, d.shoulderY - WAIST_UP - SPINE_UP, 0],
    elbowL: [0, -d.upper, 0],
    wristL: [0, -d.fore, 0],
    fingersL: [0, -0.055, 0.004],
    shoulderR: [-d.shoulderX, d.shoulderY - WAIST_UP - SPINE_UP, 0],
    elbowR: [0, -d.upper, 0],
    wristR: [0, -d.fore, 0],
    fingersR: [0, -0.055, 0.004],
    thighL: [d.hipX, 0, 0],
    shinL: [0, -d.thigh, 0],
    ankleL: [0, -d.shin, 0],
    thighR: [-d.hipX, 0, 0],
    shinR: [0, -d.thigh, 0],
    ankleR: [0, -d.shin, 0],
    cape0: [0, d.shoulderY - WAIST_UP - SPINE_UP + 0.03, -0.1 * d.bulk - 0.015],
    cape1: [0, -0.21, 0],
    cape2: [0, -0.21, 0],
    cape3: [0, -0.21, 0],
    tail0: [0, 0.0, -0.09 * d.bulk],
    tail1: [0, -0.1, -0.12],
    tail2: [0, -0.1, -0.13],
    tail3: [0, -0.06, -0.14],
    wingL: [0.07, d.shoulderY - WAIST_UP - SPINE_UP - 0.04, -0.1 * d.bulk],
    wingR: [-0.07, d.shoulderY - WAIST_UP - SPINE_UP - 0.04, -0.1 * d.bulk],
    hair0: [0, 0.13 * d.headR, -0.1 * d.headR],
    hair1: [0, -0.13, -0.045],
    hair2: [0, -0.13, 0],
  };
  const bones = {} as Record<BoneId, THREE.Bone>;
  const rest = {} as Record<BoneId, Vec3>;
  for (const id of BONES) {
    const bone = new THREE.Bone();
    bone.name = id;
    bone.position.set(...off[id]);
    bones[id] = bone;
    const p = PARENT[id];
    if (p) {
      bones[p].add(bone);
      rest[id] = [rest[p][0] + off[id][0], rest[p][1] + off[id][1], rest[p][2] + off[id][2]];
    } else rest[id] = off[id];
  }
  return { bones, rest };
}

const S = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const shade = (c: number, m: number) => new THREE.Color(c).multiplyScalar(m).getHex();
const blend = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
/** Ruído parado, para franja, rasgo e pelo saírem sempre iguais no mesmo herói. */
const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const SKIN: Surf = [0.62, 0, 0, 0];
const CLOTH: Surf = [0.95, 0, 0, PAT.cloth];
const LEATHER: Surf = [0.7, 0.02, 0, PAT.leather];
const METAL: Surf = [0.34, 0.42, 0, PAT.metal];
const MAILS: Surf = [0.51, 0.46, 0, PAT.mail];
const FUR: Surf = [1, 0, 0, PAT.fur];
const HAIR: Surf = [0.7, 0, 0, PAT.fur];
const SHINE: Surf = [0.25, 0.1, 0.9, 0];
const GLOW: Surf = [0.5, 0, 1.6, 0];
const BONE: Surf = [0.7, 0, 0, PAT.leather];

export function buildBody(s: Soulful, d: Dims, rest: Record<BoneId, Vec3>) {
  return sculptParts(s, d, rest, false);
}

export function buildAccessories(s: Soulful, d: Dims, rest: Record<BoneId, Vec3>, lightWings = false) {
  return sculptParts(s, d, rest, true, lightWings);
}

function sculptParts(s: Soulful, d: Dims, rest: Record<BoneId, Vec3>, regaliaOnly: boolean, lightWings = false): THREE.BufferGeometry {
  const sc = new Sculpt();
  const cls = classById(s.cls);
  const race = raceById(s.race).body;
  const look = s.look;
  const wear = dress(cls, look);
  const skin = race.skins[look.skin % race.skins.length];
  const hair = race.hairs[look.hairColor % race.hairs.length];
  const skinS: Surf = [race.pat === PAT.metal ? 0.36 : race.pat === PAT.scales ? 0.45 : 0.62, race.pat === PAT.metal ? 0.45 : 0, 0, race.pat];
  const c: Ctx = { sc, cls, race, look, d, rest, wear, skin, skinS, hair };
  if (!regaliaOnly) {
    torso(c);
    arm(c, 1);
    arm(c, -1);
    leg(c, 1);
    leg(c, -1);
    head(c);
    outfit(c);
  }
  // O elenco já traz as peças esculpidas com seus materiais, incluindo
  // caudas articuladas, asas, estandartes, aljava e os adornos de cintura.
  if (!regaliaOnly) {
    if (race.tail !== "none") tail(c);
    if (race.wings !== "none") wings(c);
    extras(c);
  } else {
    // Todas as raças com asas usam as asas NHD, exceto a guerreira
    // Acólita original, cujo estandarte substituía as penas na prancha.
    if (lightWings) wings(c);
    const original = ROSTER.find(p => p.cls === cls.id);
    if (look.cape && look.cape !== original?.look.cape) cape(c);
    if (cls.outfit.extra === "sheath" || (cls.id === "bardo" && cls.outfit.extra === "scrolls")) extras(c);
  }
  if (cls.id === "monge") {
    for(const side of ["wristR", "wristL"] as const) {
      const [x,y,z]=rest[side];
      for(let i=0;i<5;i++) sc.ring([x,y+.006*i,z],[.034+i*.001,.034+i*.001,.116],
        i%2 ? 0xa88463 : 0xc6b598,CLOTH,ID[side],[Math.PI/2+.12*Math.sin(i),.06,0]);
    }
  }
  if (regaliaOnly && (cls.id==="engenheiro" || cls.id==="cronomante")) {
    const [x,y,z]=rest.head, clock=cls.id==="cronomante";
    const h=y-.064;
    sc.loft([[h-.024,.083,.077,x,z],[h-.008,.074,.069,x,z],[h+.014,.07,.065,x,z]],
      clock?0x242132:0x512d1b,LEATHER,ID.spine,{segs:28});
    for(const d of [-1,1]) sc.ring([x,h+.012*d,z],[.074-d*.003,.069-d*.003,.028],
      0xba8446,METAL,ID.spine,[Math.PI/2,0,0]);
    sc.ball([x,h,z+.069],[.015,.017,.005],0xbf8d4a,METAL,ID.spine);
    sc.ball([x,h,z+.074],[.009,.011,.005],clock?0x45709b:0x4a3025,METAL,ID.spine);
  }
  return sc.build(true);
}

type Wear = { main: number; second: number; trim: number; dark: number; kit: Outfit["kit"] };
type Ctx = {
  sc: Sculpt;
  cls: ClassDef;
  race: BodySpec;
  look: Look;
  d: Dims;
  rest: Record<BoneId, Vec3>;
  wear: Wear;
  skin: number;
  skinS: Surf;
  hair: number;
};

// Cores dos tecidos e dos acabamentos nas pranchas. O tingimento do jogador
// altera o pano e o forro, mantendo a leitura do metal e dos fechos.
const CLOTH_DYES: Partial<Record<ClassId, [number, number, number]>> = {
  guerreiro: [0xc9b18c, 0x493129, 0xc6a168],
  cavaleiroMorte: [0x474142, 0x2e2522, 0x93806b],
  paladino: [0xe4d5b4, 0x5d3b26, 0xd4a454],
  ninja: [0x2b2835, 0x363340, 0x76508b],
  samurai: [0x422f36, 0x822e29, 0xc59961],
  ladino: [0x43352e, 0x514e35, 0xb8925c],
  monge: [0xb76732, 0xd0b897, 0x803729],
  arqueiro: [0x414b35, 0x4c3627, 0xbd925c],
  pistoleiro: [0x48332a, 0x77362e, 0xbd925c],
  piromante: [0x863223, 0x473127, 0xcc8d4f],
  criomante: [0x465d77, 0xc3c6cb, 0xc6d8e3],
  eletromante: [0x433453, 0x372741, 0xc89d59],
  arcanista: [0x543450, 0x36243c, 0xbc8a58],
  bruxo: [0x492e40, 0x271e26, 0x9c845d],
  hemomante: [0x6c1f27, 0x301f22, 0xc8a08b],
  ceifador: [0x3d3b3a, 0x252223, 0x97887a],
  cronomante: [0x304258, 0x2a3546, 0xc69556],
};

function steelOf(c: Ctx) {
  switch (c.cls.id) {
    case "guerreiro": return 0xaaa39d;
    case "paladino": return 0xcdbb9e;
    case "cavaleiroMorte": return 0x51545d;
    case "lanceiro": return 0x526987;
    case "runico": return 0x736960;
    case "samurai": return 0x463435;
    case "criomante": return 0x9fb3c4;
    case "gladiador": return 0x90603b;
    default: return blend(c.wear.main, 0x77777a, 0.42);
  }
}

/** Rebite em duas voltas, sem criar uma esfera completa para cada ponto. */
function rivet(c: Ctx, p: Vec3, color: number, w: Weights, rad = 0.0055) {
  c.sc.grid(3, 6, (r, q) => {
    const a = Math.PI * q / 3;
    const k = rad * (r === 1 ? 1 : 0.16);
    return [p[0] + k * Math.sin(a), p[1] + rad * (r - 1), p[2] + k * Math.cos(a)];
  }, true, color, METAL, w);
}

function dress(cls: ClassDef, look: Look): Wear {
  const o = cls.outfit;
  const dye = DYES[look.dye % DYES.length];
  const [base, lining, trim] = CLOTH_DYES[cls.id] ?? [o.main, o.second, o.trim];
  const main = blend(base, dye.main, dye.mix);
  return { main, second: blend(lining, dye.main, dye.mix * 0.25), trim, dark: shade(main, 0.5), kit: o.kit };
}

const bare = (kit: Outfit["kit"]) => kit === "fur" || kit === "wrap";

/** Cor da pele com veios de luz, quando a raça tem. */
function skinPaint(c: Ctx, base = c.skin): Paint {
  if (!c.race.vein) return base;
  const a = new THREE.Color(base);
  const b = new THREE.Color(c.race.vein);
  return (x, y, z, out) => {
    const v = Math.abs(Math.sin(y * 34 + Math.sin(x * 40 + z * 31) * 1.6));
    out.copy(a).lerp(b, v < 0.1 ? 0.55 : 0);
  };
}

const torsoW = (c: Ctx): Weights => {
  const h = c.rest.hips[1];
  return (_x, y) => {
    const t = y - h;
    const a = S(t, 0.0, 0.12);
    const b = S(t, 0.1, 0.24);
    return [[ID.hips, 1 - a], [ID.waist, a * (1 - b)], [ID.spine, a * b]];
  };
};

/** Saia, casaco e manto seguem as duas coxas e o quadril. */
const skirtW = (c: Ctx, top: number, long: number): Weights => {
  const h = c.rest.hips[1];
  return (x, y) => {
    const t = S(h + top - y, 0, 0.2);
    const l = S(x, -0.09, 0.09);
    const low = long > 0.45 ? S(h - y, 0.42, 0.7) * 0.75 : 0;
    const leg = t * 0.82;
    return [[ID.hips, 1 - leg], [ID.thighL, leg * l * (1 - low)], [ID.thighR, leg * (1 - l) * (1 - low)], [ID.shinL, leg * l * low], [ID.shinR, leg * (1 - l) * low]];
  };
};

function torsoRings(c: Ctx, grow = 0): Ring[] {
  const b = 0.45 + c.d.bulk * 0.55;
  const f = c.look.frame;
  const waist = f ? 0.9 : 1;
  const chest = f ? 0.93 : 1.02;
  const hip = f ? 1.08 : 1;
  const belly = Math.max(0, c.d.bulk - 1.15) * 0.05;
  const w = (r: number) => r * b + grow;
  return [
    [-0.1, w(0.072 * hip), w(0.074), 0, -0.004],
    [-0.045, w(0.142 * hip), w(0.112), 0, -0.01],
    [0.03, w(0.146 * hip), w(0.112), 0, -0.006 + belly],
    [0.11, w(0.12 * waist), w(0.092) + belly, 0, 0.002 + belly],
    [0.18, w(0.124 * waist), w(0.094) + belly * 0.6, 0, 0.004],
    [0.27, w(0.152 * chest), w(0.113), 0, 0.004],
    [0.35, w(0.163 * chest), w(0.112), 0, -0.002],
    [0.41, w(0.142 * chest), w(0.094), 0, -0.01],
    [0.455, w(0.082), w(0.07), 0, -0.012],
    [0.49, w(0.054), w(0.056), 0, -0.006],
    [0.57, w(0.05), w(0.053), 0, 0],
  ];
}

function torso(c: Ctx) {
  const { sc, wear, cls } = c;
  const at = c.rest.hips;
  const bust = c.look.frame ? 0.016 : 0.006;
  const bump = (y: number, a: number) => {
    const front = Math.max(0, Math.cos(a));
    const pec = Math.exp(-(((y - 0.31) / 0.05) ** 2)) * front * Math.abs(Math.sin(a * 1.6)) * (bust + 0.004);
    const spineDip = Math.max(0, -Math.cos(a)) ** 8 * -0.008;
    const abs = bare(wear.kit) ? Math.exp(-(((y - 0.17) / 0.07) ** 2)) * front * Math.sin(y * 130) * 0.0025 : 0;
    return pec + spineDip + abs;
  };
  const neck = at[1] + 0.462;
  const skinC = new THREE.Color(c.skin);
  const main = new THREE.Color(wear.main);
  const second = new THREE.Color(wear.kit === "coat" ? 0x44332b : wear.second);
  if (cls.id === "berserker") {
    sc.loft(torsoRings(c), skinPaint(c), c.skinS, torsoW(c), { at, segs: 26, steps: 4, bump });
  } else {
    // Túnica por baixo de tudo; pescoço de pele.
    sc.loft(torsoRings(c), (_x, y, _z, o) => o.copy(y > neck ? skinC : y < at[1] + 0.05 ? second : main), wear.kit === "leather" ? LEATHER : CLOTH, torsoW(c), { at, segs: 26, steps: 4, bump });
    sc.loft([[0.45, 0.066, 0.066, 0, -0.008], [0.49, 0.057, 0.059, 0, -0.005], [0.575, 0.053, 0.056]], skinPaint(c), c.skinS, ID.spine, { at, segs: 16 });
  }
  if (wear.kit === "plate") {
    sc.loft([[0.494, 0.073, 0.073], [0.5, 0.072, 0.072], [0.501, 0.049, 0.051]], shade(steelOf(c), 0.55), METAL, ID.spine, { at, segs: 22, steps: 1 });
  } else {
    const broad = cls.outfit.kit === "robe" || cls.outfit.kit === "coat";
    const collar = wear.kit === "mail" ? shade(steelOf(c), 0.58) : shade(wear.main, 0.88);
    const mat = wear.kit === "mail" ? MAILS : CLOTH;
    sc.loft([[0.407, 0.135, 0.107, 0, -0.009], [0.434, 0.123, 0.096, 0, -0.006], [0.465, 0.087, 0.079, 0, -0.007], [0.479, 0.073, 0.074, 0, -0.006], [0.481, 0.055, 0.056, 0, -0.005]], collar, mat, ID.spine, { at, segs: 24, steps: 2 });
    if (broad) {
      sc.loft([[0.427, 0.133, 0.104, 0, -0.008], [0.47, 0.097, 0.082, 0, -0.008], [0.513, 0.092, 0.087, 0, -0.012]], shade(wear.main, 0.9), CLOTH, ID.spine, { at, segs: 20, open: 1.41, both: true });
      sc.loft([[0.509, 0.093, 0.088, 0, -0.012], [0.515, 0.094, 0.088, 0, -0.012]], wear.trim, CLOTH, ID.spine, { at, segs: 20, steps: 1, open: 1.41, both: true });
    }
  }
}

function arm(c: Ctx, side: 1 | -1) {
  const { sc, d, wear } = c;
  const L = side > 0;
  const sh = c.rest[L ? "shoulderL" : "shoulderR"];
  const [iS, iE, iW, iF] = L ? [ID.shoulderL, ID.elbowL, ID.wristL, ID.fingersL] : [ID.shoulderR, ID.elbowR, ID.wristR, ID.fingersR];
  const b = 0.35 + d.bulk * 0.65;
  const u = d.upper;
  const f = d.fore;
  const w: Weights = (x, y) => {
    const t = sh[1] - y;
    const e = S(t, u - 0.055, u + 0.055);
    const wr = S(t, u + f - 0.03, u + f + 0.02);
    const root = (1 - S(t, -0.05, 0.05)) * S(side * (sh[0] - x), -0.02, 0.05) * 0.8;
    return [[ID.spine, root], [iS, (1 - root) * (1 - e)], [iE, (1 - root) * e * (1 - wr)], [iW, (1 - root) * e * wr]];
  };
  const kit = wear.kit;
  const sleeve = c.cls.id === "berserker" ? -1 : kit === "robe" ? u + f * 0.55
    : kit === "wrap" && c.cls.id === "monge" ? u * 0.9 : kit === "fur" ? u * 0.85 : u + f;
  const mail = kit === "plate" || kit === "mail";
  const main = new THREE.Color(mail ? shade(steelOf(c), 0.36) : kit === "leather" ? wear.second : wear.main);
  const flesh = new THREE.Color(c.skin);
  const k = (r: number) => r * b;
  const rings: Ring[] = [
    [0.043, k(0.009), k(0.012), -side * 0.02],
    [0.03, k(0.048), k(0.05), -side * 0.012],
    [-0.01, k(0.066), k(0.068), side * 0.004],
    [-u * 0.32, k(0.058), k(0.062), side * 0.003, 0.002],
    [-u * 0.58, k(0.052), k(0.058), 0, 0.006],
    [-u * 0.92, k(0.041), k(0.043), 0, 0],
    [-u - f * 0.12, k(0.045), k(0.047), side * 0.003, 0],
    [-u - f * 0.32, k(0.045), k(0.044), side * 0.003, 0],
    [-u - f * 0.72, k(0.033), k(0.033)],
    [-u - f, k(0.026), k(0.03)],
    [-u - f - 0.02, k(0.024), k(0.03)],
  ];
  const skinP = skinPaint(c);
  sc.loft(
    rings.map((r) => (-r[0] < sleeve ? [r[0], r[1] + 0.006, r[2] + 0.006, r[3], r[4]] : r)),
    sleeve < 0 ? skinP : (x, y, z, o) => (sh[1] - y < sleeve ? o.copy(main) : typeof skinP === "number" ? o.copy(flesh) : skinP(x, y, z, o)),
    sleeve < 0 ? c.skinS : mail ? MAILS : CLOTH,
    w,
    { at: sh, segs: 16, steps: 3 },
  );
  if ((sleeve > 0 && sleeve < u) || kit === "wrap") {
    sc.loft([[-u * 0.69, k(0.061), k(0.063)], [-u * 0.753, k(0.059), k(0.061)], [-u * 0.796, k(0.06), k(0.062)]], shade(wear.main, 0.84), CLOTH, iS, { at: sh, segs: 16, steps: 2, both: true });
    sc.loft([[-u * 0.78, k(0.062), k(0.064)], [-u * 0.808, k(0.06), k(0.062)]], wear.trim, CLOTH, iS, { at: sh, segs: 16, steps: 1, both: true });
  }
  if (kit === "robe") {
    // Manga larga que abre no antebraço.
    sc.loft([[-u * 0.75, k(0.052), k(0.054)], [-u - f * 0.3, k(0.062), k(0.066), 0, -0.01], [-u - f * 0.85, k(0.078), k(0.105), 0, -0.035]], wear.main, CLOTH, w, { at: sh, segs: 16, both: true });
    sc.loft([[-u - f * 0.8, k(0.081), k(0.106), 0, -0.033], [-u - f * 0.88, k(0.083), k(0.111), 0, -0.036]], wear.trim, METAL, iE, { at: sh, segs: 16, both: true, steps: 1 });
  } else if (kit === "plate" || c.cls.id === "lanceiro" || c.cls.id === "runico") {
    const steel = steelOf(c);
    const elbow = c.rest[L ? "elbowL" : "elbowR"];
    const shells: Ring[] = [[-0.012, k(0.048), k(0.052)], [-f * 0.23, k(0.056), k(0.058)], [-f * 0.55, k(0.048), k(0.052)], [-f * 0.86, k(0.04), k(0.044)], [-f, k(0.045), k(0.049)]];
    sc.loft(shells, steel, METAL, iE, { at: elbow, segs: 16, steps: 2, bump: (_y, a) => Math.max(0, side * Math.sin(a)) ** 12 * 0.005 });
    for (const j of [1, 4]) {
      const [y, x, z] = shells[j];
      sc.loft([[y + 0.006, x + 0.003, z + 0.003], [y, x + 0.005, z + 0.005], [y - 0.004, x + 0.003, z + 0.003]], wear.trim, METAL, iE, { at: elbow, segs: 16, steps: 1 });
    }
    sc.ball([sh[0] + side * k(0.018), sh[1] - u, -0.018], [k(0.046), 0.05, k(0.05)], steel, METAL, iE, [0, 0, 0], true);
    rivet(c, [sh[0] + side * k(0.064), sh[1] - u, -0.018], wear.trim, iE);
    if (c.cls.id === "cavaleiroMorte") sc.cone([sh[0] + side * 0.03, sh[1] - u, -0.046], 0.02, 0.07, steel, METAL, iE, [-2, 0, -side * 0.5]);
  } else if (kit === "wrap") {
    for (let i = 0; i < 6; i++) {
      const at = c.rest[L ? "elbowL" : "elbowR"];
      const radius = k(0.056 - i * 0.0036);
      const y = -f * (0.247 + i * 0.123);
      const cloth = c.cls.id === "monge" ? 0xd6c5a3 : shade(wear.second, 1.2);
      sc.loft([[y, radius, radius], [y - 0.02, radius + 0.001, radius + 0.001], [y - 0.031, radius - 0.002, radius - 0.002]], i % 2 ? cloth : shade(cloth, 0.77), CLOTH, iE, { at, segs: 12, steps: 1 });
    }
  } else {
    // Bracelete de couro com fivela.
    sc.loft([[-u - f * 0.25, k(0.052), k(0.052)], [-u - f * 0.5, k(0.048), k(0.049)], [-u - f * 0.92, k(0.039), k(0.041)]], kit === "coat" ? shade(wear.trim, 0.6) : shade(wear.second, 0.8), LEATHER, iE, { at: sh, segs: 14 });
    for (const t of [0.34, 0.76]) {
      const radius = k(0.061 - t * 0.019);
      const y = -u - f * t;
      sc.loft([[y + 0.012, radius, radius + 0.002], [y - 0.012, radius, radius + 0.002]], shade(wear.second, 0.68), LEATHER, iE, { at: sh, segs: 14, steps: 1, both: true });
      sc.loft([[y, radius + 0.001, radius + 0.003], [y - 0.005, radius + 0.001, radius + 0.003]], wear.trim, METAL, iE, { at: sh, segs: 14, steps: 1 });
      rivet(c, [sh[0] + side * radius * 0.84, sh[1] + y, radius * 0.56], wear.trim, iE);
    }
  }
  hand(c, side, iW, iF, kit === "plate" || kit === "leather" || kit === "coat");
}

function hand(c: Ctx, side: 1 | -1, iW: number, iF: number, glove: boolean) {
  const { sc } = c;
  const at = c.rest[side > 0 ? "wristL" : "wristR"];
  const k = 0.78 + c.d.bulk * 0.24;
  const paint: Paint = glove ? shade(c.wear.second, 0.7) : c.skin;
  const surf = glove ? LEATHER : c.skinS;
  sc.loft([[0.012, 0.026 * k, 0.03 * k], [-0.02, 0.026 * k, 0.041 * k], [-0.052, 0.022 * k, 0.043 * k], [-0.066, 0.014 * k, 0.038 * k]], paint, surf, iW, { at, segs: 12, square: 2.6 });
  // As falanges saem debaixo da placa do dorso, dobrando em torno do
  // cabo. Uma transição curta entre os ossos evita frestas na articulação.
  const plate = c.wear.kit === "plate";
  const steel = steelOf(c);
  if (plate) {
    sc.ball([at[0] + side * k * 0.018, at[1] - 0.028, 0], [0.014 * k, 0.032, 0.041 * k], steel, METAL, iW, [0, 0, 0], true);
    sc.loft([[0.008, 0.048 * k, 0.052 * k], [0.001, 0.041 * k, 0.046 * k], [-0.003, 0.024 * k, 0.031 * k]], shade(steel, 0.62), METAL, iW, {at, segs: 14, steps: 1});
  }
  const claw = ["wolf", "cat", "drake", "beak"].includes(c.race.face) && !glove;
  const fingerW: Weights = (x, y) => {
    const bend = S(at[1] - y - side * (x - at[0]) * 0.45, 0.048, 0.083);
    return [[iW, 1 - bend], [iF, bend]];
  };
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.0192 * k;
    const scale = [0.86, 0.97, 1, 0.94][i] * k;
    const point = (x: number, y: number): Vec3 => [at[0] + side * x * scale, at[1] - 0.055 - y * scale, z];
    const path = [point(0.015, -0.012), point(0.018, 0.005), point(0.016, 0.021), point(0.006, 0.033), point(-0.008, 0.033), point(-0.014, 0.026)];
    const finger = plate ? steel : paint;
    const surface = plate ? METAL : surf;
    sc.tube(path, [0.011, 0.011, 0.0096, 0.0093, 0.0081, 0.005], finger, surface, fingerW, { segs: 8, steps: 2 });
    sc.ball(path[1], [0.012, 0.013, 0.0095 * k], finger, surface, iW, [0, 0, 0], true);
    sc.ball(path[5], 0.0053, finger, surface, iF, [0, 0, 0], true);
    if (claw) sc.cone(path[5], 0.0055, 0.012, 0x2a2420, BONE, iF, [0, 0, side * 0.8]);
  }
  const thumb: Vec3[] = [[at[0], at[1] - 0.014, 0.026 * k], [at[0] - side * 0.023, at[1] - 0.026, 0.042 * k], [at[0] - side * 0.032, at[1] - 0.046, 0.038 * k], [at[0] - side * 0.03, at[1] - 0.055, 0.019 * k]];
  sc.tube(thumb, [0.016 * k, 0.013 * k, 0.011 * k, 0.008 * k], plate ? steel : paint, plate ? METAL : surf, iW, { segs: 8, steps: 3 });
  sc.ball(thumb[3], 0.008 * k, plate ? steel : paint, plate ? METAL : surf, iW, [0, 0, 0], true);
}

function leg(c: Ctx, side: 1 | -1) {
  const { sc, d, wear } = c;
  const L = side > 0;
  const hip = c.rest[L ? "thighL" : "thighR"];
  const [iT, iS, iA] = L ? [ID.thighL, ID.shinL, ID.ankleL] : [ID.thighR, ID.shinR, ID.ankleR];
  const b = 0.42 + d.bulk * 0.58;
  const T = d.thigh;
  const H = d.shin;
  const w: Weights = (_x, y) => {
    const t = hip[1] - y;
    const up = 1 - S(t, -0.06, 0.07);
    const k = S(t, T - 0.07, T + 0.07);
    const an = S(t, T + H - 0.04, T + H + 0.01);
    return [[ID.hips, up * 0.7], [iT, (1 - up * 0.7) * (1 - k)], [iS, k * (1 - an)], [iA, k * an]];
  };
  const k = (r: number) => r * b * (c.look.frame ? 1.04 : 1);
  const hoof = c.race.face === "bull";
  const pants = wear.kit === "coat" ? 0x44332b : c.cls.id === "samurai" ? 0x382732
    : wear.kit === "fur" ? 0x3c3027 : shade(wear.second, 0.84);
  const loose = wear.kit === "wrap" || wear.kit === "fur" || wear.kit === "coat" || c.cls.id === "samurai" ? 0.014 : 0;
  sc.loft(
    [
      [0.06, k(0.04), k(0.05), -side * 0.02],
      [0.02, k(0.084), k(0.092), -side * 0.006, -0.008],
      [-T * 0.25, k(0.088) + loose, k(0.094) + loose, 0, -0.004],
      [-T * 0.62, k(0.071) + loose, k(0.077) + loose, 0, 0.002],
      [-T * 0.95, k(0.055) + loose * 0.6, k(0.058) + loose * 0.6, 0, 0.004],
      [-T - H * 0.1, k(0.052) + loose, k(0.055) + loose, 0, 0],
      [-T - H * 0.32, k(0.058) + loose, k(0.064) + loose, 0, -0.012],
      [-T - H * 0.7, k(0.04), k(0.044), 0, -0.006],
      [-T - H, k(0.034), k(0.04)],
      [-T - H - 0.03, k(0.034), k(0.042)],
    ],
    pants,
    wear.kit === "leather" ? LEATHER : CLOTH,
    w,
    { at: hip, segs: 16, steps: 3, bump: (y, a) => loose * 0.51 * Math.sin(8 * a + y * 7) * S(-y, 0.04, 0.27) * (1 - S(-y, T, T + H * 0.32)) },
  );
  const plated = wear.kit === "plate" || c.cls.id === "lanceiro" || c.cls.id === "runico";
  const boot = plated ? shade(steelOf(c), 0.81) : c.cls.id === "monge" ? 0x9e7654 : c.cls.id === "ninja" ? 0x2e2838 : 0x443129;
  const bootS = plated ? METAL : wear.kit === "wrap" ? CLOTH : LEATHER;
  if (hoof) {
    sc.loft([[-T - H * 0.45, k(0.058), k(0.062), 0, -0.01], [-T - H * 0.9, k(0.05), k(0.056)], [-T - H, k(0.045), k(0.052)]], skinPaint(c), FUR, w, { at: hip, segs: 14 });
    sc.loft([[0.02, 0.05, 0.055, 0, 0.012], [-0.02, 0.056, 0.066, 0, 0.022], [-0.058, 0.064, 0.082, 0, 0.034]], 0x2a201a, SKIN, iA, { at: c.rest[L ? "ankleL" : "ankleR"], segs: 14 });
  } else {
    const top = wear.kit === "wrap" ? 0.62 : 0.34;
    sc.loft(
      [[-T - H * top, k(0.066), k(0.074), 0, -0.01], [-T - H * (top + 0.06), k(0.062), k(0.07), 0, -0.01], [-T - H * 0.75, k(0.047), k(0.052), 0, -0.006], [-T - H, k(0.043), k(0.05)], [-T - H - 0.03, k(0.044), k(0.052), 0, 0.004]],
      boot,
      bootS,
      w,
      { at: hip, segs: 16 },
    );
    if (wear.kit !== "wrap" && wear.kit !== "plate" && c.cls.id !== "lanceiro" && c.cls.id !== "runico") {
      sc.loft([[-T - H * (top - 0.03), k(0.072), k(0.08), 0, -0.01], [-T - H * (top + 0.12), k(0.07), k(0.078), 0, -0.01]], wear.kit === "fur" ? shade(wear.trim, 0.8) : shade(boot, 1.5), wear.kit === "fur" ? FUR : bootS, iS, { at: hip, segs: 16, steps: 2, both: true });
    }
    if (wear.kit !== "plate" && c.cls.id !== "lanceiro" && c.cls.id !== "runico") {
      const color = c.cls.id === "monge" ? 0x74372a : wear.kit === "wrap" ? wear.trim : 0x714a32;
      for (const start of [0.485, 0.796]) {
        const width = k(start < 0.6 ? 0.066 : 0.051);
        const z = start < 0.6 ? -0.008 : -0.003;
        sc.loft([[-T - H * start, width, width + 0.008, 0, z], [-T - H * start - 0.025, width - 0.001, width + 0.007, 0, z]], color, LEATHER, iS, {at: hip, segs: 16, steps: 1, both: true});
        sc.box([hip[0] + side * width * 0.8, hip[1] - T - H * start - 0.011, z + 0.61 * (width + 0.008)], [0.021, 0.023, 0.007], wear.trim, METAL, iS, [0, side * 0.904, 0]);
      }
    }
    foot(c, L, iA, boot, bootS, k(1));
  }
  if (plated) {
    const steel = steelOf(c);
    const knee = c.rest[L ? "shinL" : "shinR"];
    sc.loft([[-T * 0.22, k(0.093), k(0.101)], [-T * 0.49, k(0.085), k(0.091)], [-T * 0.84, k(0.065), k(0.07), 0, 0.004], [-T * 0.95, k(0.058), k(0.063), 0, 0.004]], shade(steel, 0.77), METAL, iT, { at: hip, segs: 16 });
    sc.loft([[-T * 0.81, k(0.069), k(0.074), 0, 0.004], [-T * 0.84, k(0.067), k(0.072), 0, 0.004]], wear.trim, METAL, iT, { at: hip, segs: 16, steps: 1 });
    // A nervura desce da joelheira até a caneleira. Duas abas laterais
    // e os pinos externos mantêm a articulação livre para flexionar.
    const kneePlate = (r: number, q: number, relief = 0): Vec3 => {
      const a = Math.PI * q / 10;
      const t = (r + 0.02) / 7.02;
      const y = Math.cos(a);
      const x = Math.sin(a);
      const tip = y < 0 ? 0.032 : 0.011;
      const ridge = 0.01 * (1 - Math.abs(x * t)) ** 8;
      return [hip[0] + k(0.067) * x * t, knee[1] + y * t * (0.058 + tip * Math.abs(y) ** 12),
        k(0.092 - t * t * (0.022 + 0.032 * x ** 2) + ridge + relief)];
    };
    sc.ball([hip[0], knee[1], 0.016], [k(0.061), 0.055, k(0.046)], shade(steel, 0.56), METAL, iS, [0, 0, 0], true);
    sc.grid(8, 20, kneePlate, true, shade(steel, 0.92), METAL, iS);
    sc.grid(3, 20, (r, q) => kneePlate(6.52 + r * 0.34, q, r === 1 ? 0.004 : 0.002), true, wear.trim, METAL, iS);
    sc.grid(3, 20, (r, q) => kneePlate(7.18 - r * 0.47, q, -r * 0.007), true, shade(steel, 0.4), METAL, iS, true);
    for (const q of [4, 16]) rivet(c, kneePlate(5.8, q, 0.002), wear.trim, iS, 0.005);
    const pin = side * k(0.06);
    sc.ball([knee[0] + pin, knee[1], 0.003], [0.014, 0.034, 0.044], shade(steel, 0.7), METAL, iS, [0, 0, 0], true);
    sc.cyl([knee[0] + pin * 1.19, knee[1], 0.004], 0.011, 0.007, wear.trim, METAL, iS, [0, 0, Math.PI / 2]);
    sc.loft([[-H * 0.014, k(0.062), k(0.065)], [-H * 0.11, k(0.06), k(0.067)]], shade(steel, 0.63), METAL, iS, { at: knee, segs: 14, steps: 1 });
    sc.loft([[-H * 0.1, k(0.061), k(0.067)], [-H * 0.33, k(0.068), k(0.077), 0, -0.009], [-H * 0.62, k(0.055), k(0.061), 0, -0.006], [-H * 0.94, k(0.047), k(0.054)]], steel, METAL, iS, { at: knee, segs: 18, bump: (_y, a) => Math.max(0, Math.cos(a)) ** 20 * 0.009 });
    for (const s of [-1, 1]) {
      sc.tube([[knee[0] + s * k(0.054), knee[1] - H * 0.145, k(0.036)], [knee[0] + s * k(0.029), knee[1] - H * 0.333, k(0.064)], [knee[0] + s * k(0.003), knee[1] - H * 0.555, k(0.067)]], [0.003, 0.002, 0.001], shade(steel, 0.54), METAL, iS, { segs: 5, steps: 3 });
    }
    sc.loft([[-H * 0.867, k(0.048), k(0.059)], [-H * 0.919, k(0.051), k(0.063)], [-H * 0.944, k(0.054), k(0.064)], [-H * 0.965, k(0.053), k(0.062)]], shade(steel, 0.73), METAL, iS, { at:knee, segs: 16, steps: 1 });
    sc.loft([[-H * 0.941, k(0.055), k(0.065)], [-H * 0.96, k(0.054), k(0.065)]], wear.trim, METAL, iS, { at:knee, segs: 16, steps: 1 });
    for (const [t, x, z, dz] of [[0.25, 0.07, 0.079, -0.008], [0.76, 0.054, 0.061, -0.003]]) {
      const y = -H * t;
      sc.loft([[y + 0.01, k(x), k(z), 0, dz], [y - 0.01, k(x), k(z), 0, dz]], 0x412d24, LEATHER, iS, { at: knee, segs: 18, open: 1.64, steps: 1, both: true });
      sc.box([knee[0] + side * k(x * 0.79), knee[1] + y, dz + k(z * 0.67)], [0.022, 0.024, 0.006], shade(steel, 0.46), METAL, iS, [0, side * 0.86, 0]);
      rivet(c, [knee[0] + side * k(x * 0.82), knee[1] + y, dz + k(z * 0.705)], wear.trim, iS);
    }
  } else if (wear.kit === "mail" || wear.kit === "leather") {
    sc.ball([hip[0], hip[1] - T + 0.005, hip[2] + 0.024], [k(0.052), 0.058, k(0.045)], shade(wear.second, 1.25), LEATHER, iS);
    sc.ring([hip[0], hip[1] - T * 0.5, hip[2]], [k(0.082), k(0.086), 0.05], shade(wear.second, 0.7), LEATHER, iT, [Math.PI / 2 + side * 0.1, 0, 0]);
  }
}

function foot(c: Ctx, L: boolean, iA: number, paint: number, surf: Surf, k: number) {
  const at = c.rest[L ? "ankleL" : "ankleR"];
  const z = [-0.052, -0.03, 0.02, 0.07, 0.115, 0.145];
  const wx = [0.026, 0.038, 0.042, 0.048, 0.044, 0.018];
  const hy = [0.034, 0.058, 0.062, 0.044, 0.032, 0.014];
  const cols = 14;
  c.sc.grid(
    z.length,
    cols,
    (r, q) => {
      const a = (q / cols) * Math.PI * 2;
      const s = Math.sin(a);
      const co = Math.cos(a);
      const y = co > 0 ? co * hy[r] : co * 0.012;
      return [at[0] + s * wx[r] * k, at[1] - 0.046 + y, at[2] + z[r] * (0.85 + k * 0.15)];
    },
    true,
    paint,
    surf,
    iA,
  );
  // Fechamento da ponta e do calcanhar.
  for (const j of [0, z.length - 1]) {
    c.sc.ball([at[0], at[1] - 0.037, z[j] * (0.85 + k * 0.15)], [wx[j] * k, j === 0 ? 0.024 : 0.019, 0.007], paint, surf, iA, [0, 0, 0], true);
  }
  // Bordo da sola segue o pé. A biqueira tem lâminas articuladas sobre o peito do pé.
  const sole = shade(paint, 0.35);
  c.sc.loft([[-0.059, 0.047 * k, 0.097, 0, 0.047], [-0.052, 0.049 * k, 0.1, 0, 0.047], [-0.044, 0.046 * k, 0.098, 0, 0.047]], sole, LEATHER, iA, { at, square: 3, steps: 1, segs: 16 });
  if (surf === METAL) {
    c.sc.ball([at[0], at[1] - 0.031, 0.127], [0.044 * k, 0.022, 0.026], steelOf(c), METAL, iA, [0, 0, 0], true);
    const zScale = 0.85 + k * 0.15;
    c.sc.loft([[0.015, 0.048 * k, 0.052 * k], [0.005, 0.047 * k, 0.055 * k], [-0.014, 0.051 * k, 0.061 * k]], shade(steelOf(c), 0.8), METAL, iA, {at, segs: 16, steps: 1});
    for (let i = 0; i < 4; i++) {
      const plate = (r: number, q: number): Vec3 => {
        const a = (q / 10 - 0.5) * Math.PI;
        const t = i + r / 2;
        const rx = (0.045 + 0.007 * Math.sin(t * 0.9)) * k;
        return [at[0] + Math.sin(a) * rx, at[1] - 0.045 + Math.cos(a) * (0.081 - t * 0.012 + r * 0.0025), (0.019 + t * 0.031) * zScale];
      };
      c.sc.grid(3, 11, plate, false, steelOf(c), METAL, iA, true);
      c.sc.grid(2, 11, (r, q) => plate(2.05 - r * 0.42, q), false, i === 3 ? c.wear.trim : sole, METAL, iA, true);
    }
  } else {
    for (let i = 0; i < 2; i++) c.sc.tube([[-0.044 * k, -0.031, 0.028], [0, 0.012, 0.057], [0.044 * k, -0.031, 0.084]].map(([x,y,z0]): Vec3 => [at[0] + (i ? x : -x), at[1] + y, z0]), [0.004], shade(paint, 1.65), LEATHER, iA, { steps: 3, segs: 5 });
  }
}

// ---- cabeça -------------------------------------------------------------

/**
 * Perfil anatômico em milímetros, antes da escala racial.
 * Altura, meia largura, projeção anterior, distância até a nuca e dorso nasal.
 * As linhas mais próximas seguem a órbita, a ponta do nariz e o mento.
 */
const PROFILE = [
  [-118, 1, 65, -64, 0], [-116, 17, 81, -47, 0], [-111, 30, 92, -24, 0],
  [-103, 47, 97, 7, 0], [-95, 59, 98, 32, 0], [-88, 66, 96, 50, 0],
  [-82, 70, 96, 62, 0], [-75, 73, 100, 71, 0], [-68, 74, 103, 79, 0],
  [-61, 76, 104, 86, 0], [-55, 77, 105, 91, 0], [-50, 78, 106, 95, 1],
  [-46, 79, 106, 98, 5], [-43, 80, 105, 100, 13], [-39, 81, 105, 102, 24],
  [-35, 82, 104, 104, 28], [-31, 83, 104, 105, 27], [-26, 84, 104, 107, 24],
  [-20, 85, 104, 108, 20], [-14, 85, 104, 109, 17], [-9, 85, 103, 110, 15],
  [-4, 85, 102, 110, 13], [0, 85, 101, 111, 12], [5, 85, 100, 111, 12],
  [10, 85, 100, 111, 12], [15, 85, 101, 111, 11], [20, 85, 103, 111, 10],
  [25, 86, 105, 111, 8], [30, 87, 107, 110, 6], [36, 88, 109, 109, 3],
  [43, 89, 110, 107, 1], [51, 90, 110, 105, 0], [61, 90, 108, 102, 0],
  [71, 89, 105, 98, 0], [82, 86, 99, 93, 0], [93, 81, 90, 86, 0],
  [104, 74, 80, 76, 0], [114, 63, 68, 65, 0], [122, 48, 52, 50, 0],
  [128, 32, 34, 32, 0], [131, 18, 19, 18, 0], [133, 0.1, 0.1, 0.1, 0],
];
const relief = (x: number, y: number) => Math.exp(-x * x - y * y);
type FaceDepth = (x: number, y: number) => number;

function portrait(c: Ctx, P: Place, R: number, pigment: Paint) {
  const { sc, look, race, skin, skinS } = c;
  const goblin = race.face === "goblin";
  const tusk = race.face === "tusk";
  const broad = tusk || look.frame === 0;
  const mm = R / 1000;
  const at: Place = (x, y, z) => P(x / 1000, y / 1000, z / 1000);
  const eyeX = goblin ? 40 : tusk ? 39 : 36;
  const bridge = goblin ? 1.85 : tusk ? 0.82 : broad ? 1.13 : 1;
  const jaw = tusk ? 0.27 : goblin ? 0.13 : broad ? 0.08 : -0.095;
  const rows = PROFILE.map(([y, w, f, b, n]) => {
    // A calota cabe sob todos os cortes, inclusive o raspado.
    const arc = Math.sqrt(Math.max(0.000001, 1 - (Math.max(0, y) / 133) ** 2));
    const width = Math.min(w, 97 * arc) * (1 + jaw * S(-y, 13, 93));
    const front = Math.min(f, 7.5 + 111 * arc) + (tusk ? 12 : broad ? 3 : 0) * S(-y, 35, 90);
    return [y, width, front, Math.min(b, 111 * arc - 7.5), n];
  });
  const zAt = (x: number, y: number, cosine: number, front: number, back: number, nose: number) => {
    const base = ((front - back) + cosine * (front + back)) * 0.5;
    if (cosine <= 0) return base;
    const u = Math.abs(x);
    const orbital = relief((u - eyeX) / 20, (y - 6) / 13);
    const brow = relief((u - 33) / 29, (y - 27 - u * 0.045) / 9);
    const cheek = relief((u - 51) / 23, (y + 16) / 20);
    const jawline = relief((u - 56) / 18, (y + 55) / 24);
    const ridge = nose * bridge * relief(x / ((tusk ? 16 : 11) + Math.max(0, y) * 0.21), 0);
    const ala = (tusk ? 16 : 11) * relief((u - (tusk ? 17 : 13)) / 7.4, (y + 37) / 7);
    const philtrum = 1.5 * relief((u - 5) / 3, (y + 52) / 7);
    const chin = 3 * relief(x / 24, (y + 97) / 11);
    return base + S(cosine, 0, 0.64) * (ridge + ala + philtrum + chin
      - 6.3 * orbital + (tusk ? 14 : broad ? 9 : 6) * brow + 9.8 * cheek - (broad ? 6 : 3) * jawline);
  };
  // Todas as peças se apoiam na mesma superfície, inclusive quando muda o maxilar.
  const face: FaceDepth = (x, y) => {
    let i = 1;
    while (i < rows.length - 1 && y > rows[i][0]) i++;
    const a = rows[i - 1], b = rows[i];
    const t = (y - a[0]) / (b[0] - a[0]);
    const mix = (j: number) => a[j] + (b[j] - a[j]) * t;
    return zAt(x, y, Math.sqrt(Math.max(0, 1 - (x / mix(1)) ** 2)), mix(2), mix(3), mix(4));
  };
  const skinColor = new THREE.Color(skin);
  const warm = new THREE.Color(1.08, 0.55, 0.52);
  const warmSkin = race.face === "human" && race.pat === PAT.none && race.horns === "none";
  const tissue: Paint = (x, y, z, out) => {
    if (typeof pigment === "number") out.set(pigment);
    else pigment(x, y, z, out);
    const u = Math.abs(x - c.rest.head[0]) / mm;
    const v = (y - c.rest.lids[1]) / mm + 5;
    if (z < c.rest.head[2] + 0.05 * R) return;
    const socket = relief((u - eyeX) / 22, (v - 9) / 12);
    const crease = relief((u - 17) / 8, (v + 44) / 4);
    const underLip = relief(u / 17, (v + 81) / 4);
    if (race.vein && !look.mark) out.lerp(skinColor, 0.68);
    const cheek = relief((u - 50) / 27, (v + 24) / 18);
    const nose = relief(u / 24, (v + 34) / 14);
    if (warmSkin) {
      const freckles = noise(127 * u + v * 132) ** 8;
      out.r *= 1 + (warm.r - 1) * cheek;
      out.g *= 1 - (1 - warm.g) * (0.47 * cheek + 0.38 * nose + 0.22 * socket);
      out.b *= 1 - (1 - warm.b) * (0.32 * cheek + 0.27 * nose + 0.14 * socket);
      out.multiplyScalar(1 - freckles * 0.12 * (cheek + nose));
    }
    const fringe = look.hair === 3 && race.mane === "hair" ? S(v, 16, 46) : 0;
    const temple = S(u, 55, 87);
    out.multiplyScalar(1 - 0.45 * socket - 0.36 * crease - 0.24 * underLip - 0.29 * fringe - 0.19 * temple);
  };
  // Mais amostras no centro da face, onde o relevo muda em poucos milímetros.
  const cols = 68;
  sc.grid(rows.length, cols, (r, j) => {
    const [y, radius, front, back, nose] = rows[r];
    const theta = j * 2 * Math.PI / cols;
    const a = theta - 0.64 * Math.sin(theta);
    const x = radius * Math.sin(a);
    return at(x, y, zAt(x, y, Math.cos(a), front, back, nose));
  }, true, tissue, skinS, ID.head);
  const dark = shade(skin, 0.082);
  for (const side of [-1, 1]) {
    const nostril = tusk ? 13 : 9;
    const p = (x: number, y: number) => at(side * x, y, face(x, y) + 0.48);
    sc.tube([p(nostril - 4, -43), p(nostril, -41), p(nostril + 3, -40.5), p(nostril + 5, -42)],
      [0.26 * mm, 1.4 * mm, 1.25 * mm, 0.12 * mm], dark, SKIN, ID.head, { steps: 2, segs: 5 });
    portraitEye(c, at, face, side, eyeX, mm);
  }
  const width = goblin ? 38 : tusk ? 36 : broad ? 31 : 28;
  const mouthY = (x: number) => -67 + 0.75 * Math.cos(x * 2 * Math.PI) - 1 * x * x + (goblin ? 5 : 1) * x * x;
  const rosy = new THREE.Color(skin).multiply(new THREE.Color(0.92, 0.42, 0.46));
  for (const side of [-1, 1]) {
    const lip: Paint = (x, y, _z, out) => {
      const u = (x - c.rest.head[0]) / mm / width;
      const h = Math.abs((y - c.rest.lids[1]) / mm + 5 - mouthY(u));
      out.copy(rosy).lerp(skinColor, S(Math.abs(u), 0.72, 1) * 0.55);
      out.multiplyScalar((side > 0 ? 0.73 : 0.96) * (0.15 + 0.85 * S(h, 0.2, 2.8)));
    };
    sc.grid(6, 25, (r, j) => {
      const u = j / 12 - 1, t = r / 5, x = u * width;
      const span = 1 - u * u;
      const high = side > 0 ? 6.8 + 1.8 * relief((Math.abs(u) - 0.26) / 0.14, 0) : 8.5;
      const y = mouthY(u) + side * t * high * span * (broad ? 0.83 : 1);
      const z = face(x, y) + span * (4 * (1 - t) + 2.9 * Math.sin(Math.PI * t)) + 0.49 - 1.9 * t ** 3;
      return at(x, y, z);
    }, false, lip, [0.49, 0, 0, 0], ID.head, true);
  }
  if (tusk) for (const s of [-1, 1]) {
    sc.tube([at(s * 27, -80, 103), at(s * 34, -67, 119), at(s * 36, -50, 126), at(s * 33, -33, 124)],
      [0.009 * R, 0.008 * R, 0.005 * R, 0.0004 * R], 0xe8dcc0, BONE, ID.head, { segs: 9 });
  }
  if (goblin) for (const s of [-1, 1]) sc.cone(at(s * 22, -74, 102), 0.004 * R, 0.014 * R, 0xe8dcc0, BONE, ID.head);
}

/** Olho amendoado. A borda interna da pálpebra pisca junto com a córnea. */
function portraitEye(c: Ctx, at: Place, face: FaceDepth, s: number, center: number, mm: number) {
  const { sc, race, look } = c;
  const iris = new THREE.Color(race.eyes[look.eyes % race.eyes.length]);
  const g = race.gaze;
  const pupil = new THREE.Color(0x111018);
  const white = new THREE.Color(0xddd1c5).lerp(iris, g * 0.15);
  const skin = new THREE.Color(c.skin);
  const dark = new THREE.Color(c.hair).lerp(new THREE.Color(0x211620), 0.55);
  const width = race.face === "goblin" ? 20 : 17.5;
  const tilt = race.ears === "elf" ? 3.4 : 1.5;
  const xAt = (t: number) => center + width * t;
  const lid = (t: number, side: number) => {
    const h = Math.max(0, 1 - t * t) ** 0.79;
    return 5 + tilt * t + h * (side > 0 ? 6.54 - 1.4 * t : -5.08 - t);
  };
  const surface = (t: number, y: number) => {
    const x = xAt(t);
    const irisDepth = face(x, 5) + 7.5 - 6.6 * t * t - 0.039 * (y - 5) ** 2;
    return Math.max(face(x, y) + 0.7, irisDepth);
  };
  const paint: Paint = (x, y, _z, out) => {
    const dx = ((x - c.rest.head[0]) * s / mm - center + 0.85) / 7.7;
    const dy = ((y - c.rest.lids[1]) / mm - 0.3) / 7.7;
    const radius = Math.hypot(dx, dy);
    out.copy(iris).multiplyScalar((0.35 - dy * 0.17 + 0.16 * noise(Math.atan2(dx, dy) * 132)) * (1 - 0.78 * S(radius, 0.76, 1)));
    out.lerp(pupil, 1 - S(radius, 0.45, 0.61)).lerp(white, S(radius, 1, 1.15));
    out.multiplyScalar(1 - 0.46 * S(dy, 0.23, 0.94) - 0.32 * S(radius, 1.5, 2.5));
  };
  sc.grid(13, 29, (r, j) => {
    const t = j / 14 - 1;
    const y = lid(t, -1) + (lid(t, 1) - lid(t, -1)) * r / 12;
    return at(s * xAt(t), y, surface(t, y));
  }, false, paint, [0.2, 0, 0.036 + g * 0.15, 0], ID.lids, true);
  const glint = -s * 2.2 / width;
  sc.ball(at(s * xAt(glint), 8.1, surface(glint, 8.1) + 0.28), 1.21 * mm, 0xfff6e8, SHINE, ID.lids, [0, 0, 0], true);
  const lash = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(j => {
    const t = j / 4 - 1;
    const y = lid(t, 1);
    return at(s * xAt(t), y, surface(t, y) + 0.66);
  });
  sc.tube(lash, [0.25, 0.68, 1.02, 1.25, 1.35, 1.48, 1.56, 1.2, 0.44].map(x => x * mm),
    0x271921, SKIN, ID.lids, { steps: 2, segs: 5 });
  for (let i = 0; i < 6; i++) {
    const t = 0.27 + i * 0.125;
    const x = xAt(t), y = lid(t, 1), z = surface(t, y) + 0.55;
    sc.tube([at(s * x, y, z), at(s * (x + 1), y + 0.8, z + 2.3), at(s * (x + 2.6), y + 2, z + 3.3)],
      [0.7 * mm, 0.52 * mm, 0.01 * mm], 0x231619, HAIR, ID.lids, { segs: 3, steps: 1 });
  }
  for (const dir of [-1, 1]) {
    const fraction = (x: number, y: number) => {
      const u = Math.min(1, Math.max(-1, ((x - c.rest.head[0]) * s / mm - center) / width));
      return S(Math.abs((y - c.rest.lids[1]) / mm + 5 - lid(u, dir)), 0, 8);
    };
    const blink: Weights = (x, y) => [[ID.lids, 1 - fraction(x, y)], [ID.head, fraction(x, y)]];
    const rim: Paint = (x, y, _z, out) => {
      const t = fraction(x, y);
      out.copy(skin).multiplyScalar((dir > 0 ? 0.33 : 0.55) + (dir > 0 ? 0.32 : 0.33) * t).lerp(dark, (dir > 0 ? 0.99 : 0.61) * (1 - S(t, 0, 0.24)));
    };
    sc.grid(7, 21, (r, j) => {
      const t = j / 10 - 1, u = r / 6, x = xAt(t) + t * u * 6;
      const edge = lid(t, dir);
      const y = edge + dir * (dir > 0 ? 9 : 11) * u;
      const root = face(x, y);
      const span = (1 - t * t) ** 0.5;
      const z = root + (surface(t, edge) + 0.23 - face(xAt(t), edge)) * (1 - S(u, 0, 1))
        + Math.sin(u * Math.PI) * span * (dir > 0 ? 0.85 : -1.2) - 0.5 * u ** 3 - 2.2 * Math.abs(t) ** 6 * u;
      return at(s * x, y, z);
    }, false, rim, SKIN, blink, true);
  }
  const brow: Paint = (x, y, _z, out) => out.set(c.hair)
    .multiplyScalar(0.53 + 0.41 * noise(x / mm * 7 + y / mm));
  const hairs = (t: number, v: number) => {
    const x = center - 23 + t * 50;
    const y = 20.4 + 7.8 * Math.sin(t * 2.59) + t * (look.frame ? 0.5 : 2.2) + (v - 0.5) * (look.frame ? 5.8 : 8.7) * (1 - t ** 2) * (0.26 + 0.74 * S(t, 0, 0.1));
    return at(s * x, y, face(x, y) + 0.76 + Math.sin(Math.PI * v) * 0.68);
  };
  sc.grid(4, 17, (r, j) => hairs(j / 16, r / 3), false, brow, HAIR, ID.head, true);
}

function head(c: Ctx) {
  const { sc, race, look, skin, d } = c;
  const o = c.rest.head;
  const R = d.headR;
  const HX = 0.099 * R;
  const HY = 0.132 * R;
  const HZ = 0.113 * R;
  const cy = o[1] + 0.095 * R;
  const long = ["wolf", "cat", "drake", "bull", "beak"].includes(race.face);
  const wideJaw = race.face === "tusk" ? 0.1 : race.face === "goblin" ? 0.0 : look.frame ? 0.36 : 0.24;
  const humanoid = race.face === "human" || race.face === "tusk" || race.face === "goblin";
  const rows = 40;
  const cols = 44;
  const mark = markPaint(c, cy, HX, HY);
  const place = (nx: number, ny: number, nz: number): Vec3 => {
    const low = Math.max(0, -ny);
    let x = nx * HX * (1 - wideJaw * S(low, 0.1, 0.95));
    const y = ny * HY;
    let z = nz * HZ;
    if (nz > 0) {
      z *= 0.95;
      z += S(low, 0.35, 0.8) * 0.014 * R * (1 - Math.abs(nx));
      // Órbita, testa e maçã do rosto.
      const eye = Math.exp(-(((Math.abs(nx) - 0.4) / 0.2) ** 2) - ((ny - 0.05) / 0.13) ** 2);
      z -= eye * (race.face === "skull" ? 0.024 : 0.011) * R;
      z += Math.exp(-(((ny - 0.27) / 0.1) ** 2)) * 0.006 * R * (race.face === "tusk" ? 2 : 1);
      const cheek = Math.exp(-(((Math.abs(nx) - 0.55) / 0.2) ** 2) - ((ny + 0.18) / 0.16) ** 2);
      z += cheek * (race.face === "skull" ? -0.014 : 0.005) * R;
      if (race.face === "skull") {
        const hollow = relief((Math.abs(nx) - 0.44) / 0.22, (ny + 0.43) / 0.20);
        x -= Math.sign(nx) * hollow * 0.022 * R;
        z += (0.018 * cheek - 0.019 * hollow - 0.012 * relief(nx / 0.12, (ny + 0.24) / 0.14)) * R;
      }
    } else z *= 1.02;
    return [o[0] + x, cy + y, o[2] + z + 0.008];
  };
  const P = (x: number, y: number, z: number): Vec3 => [o[0] + x * R, cy + y * R, o[2] + z * R];
  const dark = 0x1a1210;
  if (humanoid) portrait(c, P, R, mark);
  else {
    sc.grid(
      rows,
      cols,
      (r, q) => {
        const th = 0.02 + (r / (rows - 1)) * (Math.PI - 0.04);
        const a = (q / cols) * Math.PI * 2;
        return place(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a));
      },
      true,
      mark,
      c.skinS,
      ID.head,
    );
    eyes(c, cy, HX, HY, HZ);
  }
  if (race.face === "skull") {
    const bone = blend(skin, 0xf3e7cf, 0.4);
    for (const s of [-1, 1]) {
      sc.tube([P(s * 0.009, 0.011, 0.11), P(s * 0.033, 0.032, 0.111), P(s * 0.062, 0.028, 0.083), P(s * 0.079, 0.011, 0.051)],
        [0.009, 0.012, 0.013, 0.006].map(r => r * R), bone, BONE, ID.head, { segs: 8 });
      sc.tube([P(s * 0.016, -0.021, 0.104), P(s * 0.052, -0.022, 0.092), P(s * 0.073, -0.032, 0.069), P(s * 0.088, -0.029, 0.009)],
        [0.008, 0.011, 0.018, 0.005].map(r => r * R), skin, BONE, ID.head, { segs: 8 });
      sc.tube([P(s * 0.07, -0.042, 0.036), P(s * 0.059, -0.086, 0.046), P(s * 0.025, -0.098, 0.09), P(0, -0.103, 0.094)],
        [0.013, 0.012, 0.014, 0.012].map(r => r * R), skin, BONE, ID.head, { segs: 8 });
      sc.ball(P(s * 0.006, -0.035, 0.113), [0.006 * R, 0.012 * R, 0.002 * R], dark, SKIN, ID.head, [0, 0, 0.3 * s], true);
    }
    sc.ball(P(0, -0.073, 0.105), [0.041 * R, 0.014 * R, 0.008 * R], dark, SKIN, ID.head);
    for (let i = -4; i <= 4; i++) {
      const arc = i * i * 0.001;
      const rot: Vec3 = [0, i * 0.155, 0];
      sc.ball(P(i * 0.009, -0.065, 0.115 - arc), [0.0047 * R, 0.009 * R, 0.004 * R], bone, BONE, ID.head, rot, true);
      sc.ball(P(i * 0.0088, -0.082, 0.112 - arc), [0.0047 * R, 0.007 * R, 0.004 * R], shade(bone, 0.89), BONE, ID.head, rot, true);
    }
  } else if (race.face === "mask") {
    const plate = shade(skin, 1.12);
    sc.loft([[0.035, 0.02 * R, 0.008], [-0.03, 0.03 * R, 0.012], [-0.09, 0.042 * R, 0.016], [-0.125, 0.026 * R, 0.01]], plate, METAL, ID.head, { at: P(0, 0, 0.1), segs: 14, square: 3 });
    for (let i = 0; i < 4; i++) sc.box(P(0, -0.052 - i * 0.015, 0.117), [0.04 * R, 0.0045, 0.006], dark, METAL, ID.head);
    for (const s of [-1, 1]) {
      sc.cyl(P(s * 0.1, 0.0, 0), 0.03 * R, 0.022, shade(skin, 0.7), METAL, ID.head, [0, 0, Math.PI / 2]);
      sc.ball(P(s * 0.113, 0, 0), 0.012, race.vein || 0xffffff, GLOW, ID.head);
    }
    sc.loft([[0.09, 0.012, 0.118 * R, 0, 0], [0.145 * 1, 0.009, 0.08 * R, 0, -0.01]], shade(skin, 0.75), METAL, ID.head, { at: [o[0], cy, o[2]], segs: 12 });
  }
  if (long) muzzle(c, P, R, skin);
  ears(c, P, R);
  horns(c, P, R);
  const covered = look.head === 1;
  hairdo(c, P, R, HX, HY, HZ, cy, covered);
  if (race.beard && look.beard > 0) beard(c, P, R);
  if (look.head === 1) headpiece(c, P, R, HX, HY, HZ, cy);
  else if (look.head === 2) {
    sc.ring(P(0, 0.052, 0.002), [0.101 * R, 0.113 * R, 0.05], c.wear.trim, METAL, ID.head, [Math.PI / 2 - 0.12, 0, 0]);
    sc.ball(P(0, 0.064, 0.117), [0.011, 0.015, 0.008], c.cls.hue, GLOW, ID.head);
  }
}

function eyes(c: Ctx, cy: number, HX: number, HY: number, HZ: number) {
  const { sc, race, look } = c;
  const o = c.rest.head;
  const R = c.d.headR;
  const iris = race.eyes[look.eyes % race.eyes.length];
  const g = race.gaze;
  const wide = race.face === "bull" || race.face === "beak" || race.face === "drake" ? 0.56 : 0.4;
  const y = cy + HY * 0.05;
  const z = o[2] + HZ * (race.face === "bull" || race.face === "beak" ? 0.79 : 0.86) + 0.004;
  if (race.face === "mask") {
    sc.box([o[0], y, z + 0.016], [0.13 * R, 0.017 * R, 0.02], 0x14161a, METAL, ID.head);
    for (const s of [-1, 1]) sc.ball([o[0] + s * 0.034 * R, y, z + 0.024], [0.015 * R, 0.0075 * R, 0.008], iris, GLOW, ID.lids);
    return;
  }
  for (const s of [-1, 1]) {
    const x = o[0] + s * HX * wide;
    if (race.face === "skull") {
      sc.ball([x, y, z - 0.004], [0.024 * R, 0.021 * R, 0.009 * R], 0x0c0a0a, SKIN, ID.head);
      sc.ball([x, y, z + 0.005], 0.0058 * R, iris, GLOW, ID.lids);
      continue;
    }
    const white = race.pat === PAT.fur || race.pat === PAT.scales ? blend(iris, 0x1a1410, 0.87) : g > 0.85 ? blend(iris, 0x000000, 0.55) : 0xf2ece4;
    sc.ball([x, y, z], [0.022 * R, 0.0135 * R, 0.0115 * R], white, [0.25, 0, 0.08, 0], ID.lids, [0, s * 0.28, 0]);
    sc.ball([x - s * 0.0015, y, z + 0.0082 * R], [0.0098 * R, 0.0112 * R, 0.0055 * R], iris, [0.2, 0, 0.1 + g * 0.72, 0], ID.lids);
    if (g < 0.95) sc.ball([x - s * 0.0015, y, z + 0.0118 * R], [race.face === "cat" || race.face === "drake" ? 0.0026 : 0.0048 * R, 0.0062 * R, 0.0032], 0x08060a, [0.15, 0, 0, 0], ID.lids);
    sc.ball([x + 0.004, y + 0.0045 * R, z + 0.0142 * R], 0.0019 * R, 0xffffff, [0.3, 0, 0.8, 0], ID.lids, [0, 0, 0], true);
    // Pálpebra de cima, sempre da cor da pele, e sobrancelha.
    sc.tube([[x - 0.021 * R, y + 0.0055 * R, z + 0.003], [x, y + 0.0155 * R, z + 0.0105 * R], [x + 0.021 * R, y + 0.0055 * R, z + 0.003]], [0.0028 * R, 0.0052 * R, 0.0028 * R], shade(c.skin, 0.72), SKIN, ID.head, { segs: 6 });
    if (race.mane === "hair" && race.pat !== PAT.fur) sc.tube([[x - s * 0.02 * R, y + 0.0265 * R, z + 0.009], [x, y + 0.0315 * R, z + 0.0125], [x + s * 0.024 * R, y + 0.0255 * R, z + 0.001]], [0.0044 * R, 0.0052 * R, 0.0018 * R], shade(c.hair, 0.8), HAIR, ID.head, { segs: 6 });
  }
}

function markPaint(c: Ctx, cy: number, HX: number, HY: number): Paint {
  const base = skinPaint(c);
  const flat = new THREE.Color(c.skin);
  const belly = new THREE.Color(c.skin).lerp(new THREE.Color(0xf4ead8), 0.45);
  const ink = new THREE.Color(MARK_COLORS[c.look.markColor % MARK_COLORS.length]);
  const blush = new THREE.Color(c.skin).lerp(new THREE.Color(0xc04a3a), 0.28);
  const human = c.race.face === "human";
  const ox = c.rest.head[0];
  const oz = c.rest.head[2];
  return (x, y, z, out) => {
    if (typeof base === "number") out.copy(flat);
    else base(x, y, z, out);
    const u = (x - ox) / HX;
    const v = (y - cy) / HY;
    if (z - oz < 0) return;
    if (c.race.pat === PAT.fur && v < -0.05) out.lerp(belly, S(-v, 0.05, 0.4) * 0.8);
    if (human) out.lerp(blush, Math.exp(-(((Math.abs(u) - 0.52) / 0.18) ** 2) - ((v + 0.2) / 0.14) ** 2) * 0.5);
    let hit = 0;
    switch (c.look.mark) {
      case 1:
        hit = Math.abs(u - 0.4 - v * 0.12) < 0.055 && v > -0.38 && v < 0.5 ? 0.75 : 0;
        break;
      case 2:
        hit = v > -0.1 && v < 0.2 ? 0.9 : Math.abs(u) < 0.09 && v < -0.1 ? 0.8 : 0;
        break;
      case 3:
        hit = [-0.72, -0.5, -0.28].some((k) => Math.abs(u - k - v * 0.35) < 0.05) && v > -0.6 && v < 0.62 ? 0.8 : 0;
        break;
      case 4:
        hit = (Math.abs(u) < 0.06 && v > 0.2) || (Math.abs(Math.abs(u) - 0.55) < 0.06 && v < 0.02 && v > -0.5) || (Math.abs(v + 0.22) < 0.04 && Math.abs(u) > 0.4) || (Math.abs(v - 0.46) < 0.045 && Math.abs(u) < 0.4) ? 0.95 : 0;
        break;
      case 5:
        hit = noise(Math.round(u * 16) * 13 + Math.round(v * 16) * 7) > 0.72 && Math.abs(u) > 0.15 && Math.abs(v + 0.12) < 0.24 ? 0.45 : 0;
        break;
      case 6:
        hit = u > 0.02 + Math.sin(v * 9) * 0.05 ? 0.85 : 0;
        break;
    }
    if (hit) out.lerp(ink, hit);
  };
}

type Place = (x: number, y: number, z: number) => Vec3;

/** Rostro por seções transversais. Maxila e mandíbula têm perfis independentes. */
function muzzle(c: Ctx, P: Place, R: number, skin: number) {
  const { sc, race } = c;
  const f = race.face;
  const mm = R / 1000;
  const at: Place = (x, y, z) => P(x / 1000, y / 1000, z / 1000);
  const dark = 0x211917;
  const cat = f === "cat", drake = f === "drake", bull = f === "bull", bird = f === "beak";
  const pale = blend(skin, 0xf4ead8, drake ? 0.23 : bull ? 0.12 : 0.44);
  const coat = new THREE.Color(skin), lower = new THREE.Color(pale);
  const muzzleCoat: Paint = (x, y, _z, out) => {
    const height = (y - c.rest.lids[1]) / mm + 5;
    const side = Math.abs(x / mm);
    out.copy(coat).lerp(lower, S(-height, 16, 64) * (0.41 + 0.59 * S(side, 6, 26)));
    if (bull || drake) out.multiplyScalar(1 - S(-height, 11, 73) * 0.24);
  };
  type Section = [number, number, number, number];
  const muzzlePart = (rings: Section[], paint: Paint, square = 1, surf = c.skinS) => {
    sc.grid(rings.length, 20, (r, j) => {
      const [z, mid, width, depth] = rings[r];
      const a = j * Math.PI / 10;
      const profile = (n: number) => Math.sign(n) * Math.abs(n) ** square;
      return at(width * profile(Math.sin(a)), mid + depth * profile(Math.cos(a)), z);
    }, true, paint, surf, ID.head);
  };
  if (bird) {
    muzzlePart([[66, -21, 42, 42], [96, -11, 34, 36], [121, -8, 27, 31],
      [147, -13, 20, 25], [169, -21, 13, 18], [180, -29, 10, 16],
      [186, -41, 7, 14], [185, -52, 4, 9], [181, -64, 0.3, 1]], 0xd59422, 0.86, BONE);
    muzzlePart([[66, -54, 42, 27], [106, -55, 29, 16], [142, -52, 19, 11], [169, -46, 1, 2]], 0xab6b21, 0.83, BONE);
    for (const s of [-1, 1]) sc.ball(at(s * 25, 1, 123), [2.4 * mm, 2.6 * mm, 7 * mm], 0x553724, BONE, ID.head, [0.05, -s * 0.29, 0], true);
  } else {
    const len = cat ? 141 : bull ? 186 : drake ? 211 : 196;
    const width = cat ? 33 : bull ? 53 : drake ? 45 : 34;
    const high = cat ? 18 : bull ? 32 : drake ? 30 : 23;
    const lip = cat ? -50 : bull ? -70 : drake ? -48 : -56;
    const end = len - 12;
    const mid = (end + 107) / 2;
    muzzlePart([[39, -29, 68, 57], [79, -19, 59, 48], [101, -14, 41, 38], [mid, lip + high + 6, width * 0.96, high + 5],
      [end, lip + high, width, high], [len, lip + high + 0.5, width * 0.88, high - 1],
      [len + 6, lip + high, width * 0.54, high * 0.75], [len + 8, lip + high, 0.1, 0.1]], muzzleCoat, drake ? 0.7 : 0.89);
    muzzlePart([[25, -61, 69, 47], [63, -65, 62, 44], [99, lip - 13, 48, 26],
      [mid, lip - 17, width * 0.9, 17], [end, lip - 15, width * 0.8, 13], [len + 2, lip - 11, 0.1, 1]], pale, 0.81);
    muzzlePart([[92, lip - 1, 40, 8], [mid, lip - 1, width * 0.88, 5], [end, lip - 1, width * 0.75, 4],
      [len + 3, lip, 0.2, 0.2]], dark, 0.72, SKIN);
    for (const s of [-1, 1]) {
      const strip = (path: Vec3[], radii: number[], col: number, surf = c.skinS) =>
        sc.tube(path, radii.map(r => r * mm), col, surf, ID.head, { segs: 7, steps: 3 });
      if (bull || drake) {
        sc.ball(at(s * width * 0.47, lip + high + 6, len + 5.2), [8 * mm, 6.2 * mm, 3.4 * mm], dark, SKIN, ID.head, [0.12, s * 0.26, -s * 0.35]);
        strip([at(s * 12, 5, 93), at(s * 24, lip + high * 2.04, mid), at(s * 32, lip + high + 10, len)],
          [7, 6, 2.4], shade(skin, 1.18));
        if (drake) for (let i = 0; i < 5; i++) {
          sc.cone(at(s * (39 - i), lip + 2, mid + i * 14 - 12), 3.9 * mm, (12 - i) * mm, 0xd7bd8d, BONE, ID.head, [Math.PI + 0.18, 0, 0]);
        }
      } else {
        sc.ball(at(s * 14, lip + 8, len), [19 * mm, 14 * mm, 9 * mm], pale, FUR, ID.head);
        sc.cone(at(s * 21, lip + 3, len - 7), 4 * mm, 15 * mm, 0xe6d4bb, BONE, ID.head, [Math.PI, 0, 0]);
        for (let i = 0; i < (cat ? 5 : 3); i++) {
          const y = lip + 5 + 2.6 * i;
          strip([at(s * 16, y, len + 5), at(s * 63, y + i * 4 - 7, len), at(s * (98 + i * 4), y + i * 10 - 27, len - 20)],
            [0.86, 0.53, 0.09], pale, SKIN);
        }
      }
    }
    if (bull) sc.ring(at(0, lip + 1, len + 9), 0.018 * R, 0xcda248, METAL, ID.head);
    if (!bull && !drake) {
      const nose = cat ? 0x86403b : 0x1f191b;
      sc.ball(at(0, lip + 22, len + 9), [16 * mm, 10.5 * mm, 9 * mm], nose, [0.35, 0, 0, 0], ID.head);
      for (const s of [-1, 1]) sc.ball(at(s * 8, lip + 22, len + 16), [3.5 * mm, 2.7 * mm, 2 * mm], 0x120f0f, SKIN, ID.head, [0, 0, s * 0.3], true);
    }
  }
  for (const s of [-1, 1]) {
    // Arcada, crista zigomática e leque de penas, pelos ou escamas das faces.
    const x = bull || bird || drake ? 57 : 41;
    const z = bull || bird ? 94 : 103;
    sc.tube([at(s * (x - 23), 15, z + 1), at(s * x, 25, z - 1), at(s * (x + 21), 29, z - 18), at(s * 85, 13, 23)],
      [8, 12, 11, 3].map(k => k * mm), shade(skin, drake ? 0.77 : 0.95), c.skinS, ID.head, { segs: 8 });
    const layers = drake ? 4 : bull ? 4 : 7;
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1), y = -9 - t * 65;
      const n = 1 - t * 0.17;
      const root = (76 - t * 13) * s;
      const reach = (drake ? 135 : bull ? 98 : 110) - t * 22 + 7 * noise(i);
      const color = blend(skin, pale, 0.2 + t * 0.77);
      sc.tube([at(root * 0.87, y, 49), at(root * 1.16, y - 6, 35),
        at(s * reach * 0.89, y - (drake ? 13 : 27), -4), at(reach * s, y - (drake ? 9 : 39 + noise(i) * 16), drake ? -70 : -26)],
        [14 * n * mm, 18 * n * mm, 14 * n * mm, 0.38 * mm], shade(color, 0.8 + 0.35 * noise(i)), c.skinS, ID.head,
        { segs: 6, steps: 2, flat: drake ? 0.74 : 0.84 });
    }
  }
}

function ears(c: Ctx, P: Place, R: number) {
  const { sc, race, skin, skinS } = c;
  const inner = blend(skin, 0xb05a4a, 0.45);
  for (const s of [-1, 1]) {
    switch (race.ears) {
      case "round":
        sc.ball(P(s * 0.088, -0.005, -0.004), [0.012 * R, 0.031 * R, 0.019 * R], skin, skinS, ID.head, [0.12, -s * 0.35, 0]);
        sc.ball(P(s * 0.096, -0.003, 0.001), [0.004 * R, 0.018 * R, 0.012 * R], shade(inner, 0.7), skinS, ID.head, [0.12, -s * 0.35, 0]);
        break;
      case "elf":
        sc.tube([P(s * 0.092, -0.014, 0.004), P(s * 0.115, 0.018, -0.02), P(s * 0.142, 0.062, -0.058)], [0.02 * R, 0.017 * R, 0.0015], skin, skinS, ID.head, { flat: 0.42 });
        sc.tube([P(s * 0.1, -0.006, 0.008), P(s * 0.118, 0.02, -0.014), P(s * 0.134, 0.046, -0.04)], [0.009 * R, 0.0075 * R, 0.001], inner, skinS, ID.head, { flat: 0.42 });
        break;
      case "goblin":
        sc.tube([P(s * 0.09, -0.004, 0), P(s * 0.15, 0.022, -0.018), P(s * 0.235, 0.028, -0.055)], [0.03 * R, 0.032 * R, 0.001], skin, skinS, ID.head, { flat: 0.3 });
        sc.tube([P(s * 0.1, 0, 0.007), P(s * 0.15, 0.022, -0.009), P(s * 0.2, 0.026, -0.036)], [0.016 * R, 0.018 * R, 0.001], inner, skinS, ID.head, { flat: 0.3 });
        sc.ring(P(s * 0.154, 0.008, -0.015), 0.011 * R, c.wear.trim, METAL, ID.head);
        break;
      case "cat":
      case "wolf": {
        const h = race.ears === "cat" ? 0.11 : 0.128;
        sc.cone(P(s * 0.063, 0.097, 0.007), 0.042 * R, h * R, skin, skinS, ID.head, [-0.15, 0, -s * 0.32], 0.5);
        sc.cone(P(s * 0.065, 0.108, 0.022), 0.033 * R, h * 0.74 * R, inner, FUR, ID.head, [-0.12, 0, -s * 0.32], 0.4);
        if (race.ears === "cat") {
          for (let n = 0; n < 4; n++) sc.tube([P(s * 0.09, 0.182, 0), P(s * 0.099, 0.216, 0.005), P(s * (0.118 + n * 0.006), 0.24 - n * 0.005, -0.012)],
            [0.0025 * R, 0.0018 * R, 0.0003 * R], shade(skin, 0.32), FUR, ID.head, { segs: 4, steps: 2 });
        }
        break;
      }
      case "bull":
        sc.tube([P(s * 0.092, 0.03, -0.01), P(s * 0.145, 0.022, -0.02), P(s * 0.19, -0.014, -0.024)], [0.018 * R, 0.026 * R, 0.002], skin, skinS, ID.head, { flat: 0.4 });
        break;
      case "fin":
        for (let i = 0; i < 3; i++) sc.tube([P(s * 0.092, 0.014 - i * 0.02, -0.004), P(s * (0.135 - i * 0.008), 0.05 - i * 0.034, -0.04), P(s * (0.168 - i * 0.018), 0.086 - i * 0.052, -0.074)], [0.012 * R, 0.014 * R, 0.001], i % 2 ? c.hair : shade(c.hair, 1.3), SKIN, ID.head, { flat: 0.25 });
        break;
      default:
        break;
    }
  }
}

function horns(c: Ctx, P: Place, R: number) {
  const { sc, race } = c;
  const horn = race.horns === "antler" ? 0x8a6a48 : race.horns === "bull" ? 0xd8c8a8 : blend(c.skin, 0x2a201c, 0.7);
  for (const s of [-1, 1]) {
    switch (race.horns) {
      case "curl":
        sc.tube([P(s * 0.05, 0.1, 0.05), P(s * 0.085, 0.155, 0.02), P(s * 0.12, 0.13, -0.06), P(s * 0.135, 0.06, -0.055), P(s * 0.15, 0.045, 0.01)], [0.02 * R, 0.018 * R, 0.014 * R, 0.009 * R, 0.001], horn, BONE, ID.head, { segs: 8, steps: 5 });
        break;
      case "bull":
        sc.tube([P(s * 0.075, 0.09, 0), P(s * 0.15, 0.1, 0.0), P(s * 0.205, 0.145, 0.03), P(s * 0.2, 0.215, 0.055)], [0.027 * R, 0.024 * R, 0.016 * R, 0.001], (x, _y, _z, out) => out.set(horn).lerp(new THREE.Color(0x2a201c), S(Math.abs(x), 0.15, 0.23)), BONE, ID.head, { segs: 9, steps: 4 });
        break;
      case "drake":
        sc.tube([P(s * 0.05, 0.1, 0.01), P(s * 0.075, 0.14, -0.06), P(s * 0.085, 0.15, -0.14), P(s * 0.08, 0.19, -0.2)], [0.02 * R, 0.017 * R, 0.011 * R, 0.001], horn, BONE, ID.head, { segs: 8, steps: 4 });
        break;
      case "antler":
        sc.tube([P(s * 0.045, 0.11, 0), P(s * 0.08, 0.19, -0.02), P(s * 0.14, 0.26, -0.01), P(s * 0.15, 0.34, 0.03)], [0.013 * R, 0.011 * R, 0.008 * R, 0.002], horn, [0.95, 0, 0, PAT.bark], ID.head, { segs: 6, steps: 3 });
        sc.tube([P(s * 0.078, 0.185, -0.02), P(s * 0.075, 0.23, 0.045), P(s * 0.09, 0.275, 0.07)], [0.009, 0.007, 0.001], horn, [0.95, 0, 0, PAT.bark], ID.head, { segs: 5 });
        sc.tube([P(s * 0.13, 0.25, -0.012), P(s * 0.19, 0.275, -0.035), P(s * 0.22, 0.32, -0.03)], [0.008, 0.006, 0.001], horn, [0.95, 0, 0, PAT.bark], ID.head, { segs: 5 });
        break;
      case "ice":
        for (let i = 0; i < 3; i++) sc.crystal(P(s * (0.018 + i * 0.03), 0.108 - i * 0.016, 0.052 - i * 0.03), (0.013 - i * 0.001) * R, (0.085 - i * 0.014) * R, 0xbdeeff, [0.15, 0, 0.45, 0], ID.head, [-0.2 - i * 0.15, 0, -s * (0.12 + i * 0.25)]);
        break;
      default:
        break;
    }
  }
}

/** Corte solto. A raiz acompanha o crânio, as pontas repousam nos ombros. */
function looseHair(c: Ctx, P: Place, R: number, strand: Weights) {
  const { sc, hair } = c;
  const mm = R / 1000;
  const base = new THREE.Color(hair);
  const point: Place = (x, y, z) => P(x / 1000, y / 1000, z / 1000);
  const pigment = (factor: number): Paint => (x, y, z, out) => {
    const a = Math.atan2(x, z);
    const v = (y - c.rest.lids[1]) / mm;
    const light = 0.7 + 0.35 * S(v, -45, 100) + 0.16 * Math.sin(a * 47 + v / 31) + 0.13 * Math.sin(a * 105 - v / 19);
    out.copy(base).multiplyScalar(factor * light);
  };
  const hairFiber: Surf = [0.6, 0, 0, PAT.fur];
  const edge = (a: number) => S(Math.cos(a), 0.24, 0.87);
  // A mesma coroa de malha continua pela nuca, sem fendas entre as mechas.
  const cap = (a: number, t: number, lift: number): Vec3 => {
    const fringe = edge(a);
    const stop = 1.84 - 0.69 * fringe;
    const theta = 0.0001 + stop * Math.min(1, t);
    const drop = Math.max(0, t - 1) * (1 - fringe);
    const wave = Math.sin(a * 15 + 5 * t) * 1.5 + 1.1 * Math.sin(32 * a + 6 * t);
    const puff = lift + wave + drop * 4;
    const x = Math.sin(theta) * Math.sin(a) * (108 + puff) + 5 * Math.sin(8 * t + a * 3) * drop;
    const y = Math.cos(theta) * (145 + puff) - drop * (105 + 7 * Math.cos(8 * a));
    const z = Math.sin(theta) * Math.cos(a) * (126 + puff) + 3 - 44 * drop;
    return point(x, y, z);
  };
  sc.grid(17, 64, (i, j) => cap(Math.PI * j / 32, i / 12, 0), true, pigment(0.82), hairFiber, ID.head);
  const spread = Math.PI - 1.07;
  sc.grid(14, 52, (i, j) => cap(Math.PI + (j / 25.5 - 1) * spread, 0.91 + 1.28 * i / 13, -1.7),
    false, pigment(0.61), hairFiber, strand, true);
  // Mechas curvas, com pinceladas de valores diferentes e pontas irregulares.
  for (let i = 0; i < 27; i++) {
    const a = Math.PI + (i / 13 - 1) * spread;
    const tip = 2.15 + 0.32 * noise(i + 6) + 0.12 * Math.cos(5 * a);
    const sway = 0.035 + 0.042 * noise(i * 4.1);
    sc.grid(14, 5, (r, j) => {
      const t = r / 13, u = j / 2 - 1;
      const center = a + Math.sin(t * 9.5 + 3 * a) * sway * t + 0.16 * Math.sin(3 * a) * (1 - t);
      const side = u * 0.125 * (1 - 0.95 * S(t, 0.68, 1));
      return cap(center + side, 0.16 + (tip - 0.16) * t, (6.5 - 8 * u * u) * Math.sin(t * 2.1));
    }, false, pigment(0.77 + 0.45 * noise(3 * i + 5)), hairFiber, strand);
  }
  // Franja ao longo da testa, com as pontas laterais mais compridas.
  for (let i = -12; i <= 12; i++) {
    const k = i / 12;
    const end = 1.25 + 0.129 * noise(i * 3) + 0.43 * k ** 4;
    const sweep = (0.02 + 0.065 * noise(3 * i)) * (i > -3 ? 1 : -1);
    sc.grid(11, 5, (r, j) => {
      const t = r / 10, u = j / 2 - 1;
      const a = k * (1.13 - 0.45 * (1 - t)) + u * (0.098 - 0.075 * S(t, 0.8, 1)) + sweep * t ** 4;
      const th = 0.22 + (end - 0.22) * t - 0.019 * u ** 2 + 0.02 * u * Math.sin(i * 3);
      const puff = 4.6 + (4.3 + Math.sin(i) * 2.5) * Math.sin(t * Math.PI) - 3.9 * u * u + noise(2 * i) * 2.6 - 2 * S(t, 0.8, 1);
      return point(Math.sin(th) * Math.sin(a) * (108 + puff), Math.cos(th) * (144 + puff), Math.cos(a) * Math.sin(th) * (125 + puff) + 1);
    }, false, pigment(0.63 + noise(i * 2) * 0.68), hairFiber, ID.head);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = 84 + 4 * i;
    sc.tube([point(s * 75, 85, 65), point(s * x, 16, 54 - 6 * i), point(s * (x - 3), -36, 47 - 4 * i),
      point(s * (x + 6), -84, 42 - 8 * i), point(s * (x - 8 + 4 * i), -118 - i * 14, 62 - 10 * i)],
      [7 * mm, 9 * mm, 8 * mm, 6 * mm, 0.25 * mm], pigment(0.7 + 0.12 * i), hairFiber, strand, { segs: 6, steps: 3, flat: 0.5 });
  }
}

function hairdo(c: Ctx, P: Place, R: number, HX: number, HY: number, HZ: number, cy: number, covered: boolean) {
  const { sc, race, look } = c;
  const o = c.rest.head;
  const col = c.hair;
  const shadeAt = (x: number, y: number, z: number, out: THREE.Color) => {
    out.set(col).multiplyScalar(0.72 + 0.5 * noise(Math.round(Math.atan2(x - o[0], z - o[2]) * 9)) * 0.8 + S(y, cy, cy + HY) * 0.14);
  };
  const cap = (grow: number, front: number, back: number, paint: Paint = shadeAt) => {
    sc.grid(
      14,
      30,
      (r, q) => {
        const a = (q / 30) * Math.PI * 2;
        const f = (Math.cos(a) + 1) / 2;
        const edge = back + (front - back) * f ** 1.6 + noise(q * 3.1) * 0.1;
        const th = 0.02 + (r / 13) * edge;
        const puff = grow * (r === 13 ? 0.99 : 1);
        return [o[0] + Math.sin(th) * Math.sin(a) * HX * puff, cy + Math.cos(th) * HY * puff, o[2] + 0.008 + Math.sin(th) * Math.cos(a) * HZ * puff];
      },
      true,
      paint,
      HAIR,
      ID.head,
    );
  };
  const lock = (a: Vec3, b: Vec3, e: Vec3, r: number, w: Weights = ID.head, flat = 0.6) => sc.tube([a, b, e], [r, r * 0.95, 0.0012], shadeAt, HAIR, w, { segs: 6, steps: 3, flat });
  const strand: Weights = (_x, y) => {
    const t = S(o[1] - y, -0.05, 0.12);
    return [[ID.head, 1 - t], [ID.spine, t]];
  };
  const tailW: Weights = (_x, y) => {
    const t = c.rest.hair0[1] - y;
    const a = S(t, 0.05, 0.17);
    const b = S(t, 0.18, 0.3);
    return [[ID.hair0, 1 - a], [ID.hair1, a * (1 - b)], [ID.hair2, a * b]];
  };

  if (race.mane === "none" || (race.face === "skull" && look.hair === 0)) return;
  if (race.mane !== "hair") {
    if (covered) return;
    const tall = [0.6, 1, 1.45, 1][look.hair % 4];
    const lanes = look.hair % 4 === 3 ? [-0.035, 0.035] : [0];
    if (race.mane === "leaf") {
      cap(1.046, 1.07, 2.02, blend(col, c.skin, 0.45));
      for (let j = 0; j < 35; j++) {
        const a = j * 2.399;
        const s = Math.sin(a), k = Math.cos(a);
        const y = 0.152 - 0.109 * j / 35;
        const r = Math.sqrt(Math.max(0, 1 - (y / 0.159) ** 2));
        const bark = blend(0x536a30, col, noise(j * 8) * 0.57);
        sc.tube([P(s * 0.076 * r, y - 0.028, k * 0.096 * r), P(s * 0.103 * r, y - 0.018, k * 0.124 * r),
          P(s * 0.127 * r, y - 0.05, k * 0.137 * r - 0.018)], [0.008 * R, 0.021 * R, 0.0009 * R],
          bark, CLOTH, ID.head, { steps: 2, segs: 6, flat: 0.28 });
      }
    }
    for (const lane of lanes) {
      const n = race.mane === "leaf" ? 8 : 9;
      for (let i = 0; i < n; i++) {
        const th = -0.5 + (i / (n - 1)) * 2.4;
        const y = Math.cos(th) * 0.128;
        const z = -Math.sin(th) * 0.112 + 0.008;
        const h = (0.05 + Math.sin((i / (n - 1)) * Math.PI) * 0.07) * tall;
        const tilt = -th - 0.55;
        if (race.mane === "fin") sc.cone(P(lane, y * 0.97, z * 0.97), 0.026 * R, h * R * 1.25, i % 2 ? col : shade(col, 1.35), [0.5, 0, 0.12, 0], ID.head, [tilt, 0, -lane * 6], 0.28);
        else if (race.mane === "spikes") sc.cone(P(lane, y * 0.98, z * 0.98), 0.015 * R, h * R, blend(col, 0xf0e0c0, i % 2 ? 0.1 : 0), BONE, ID.head, [tilt, 0, -lane * 8]);
        else if (race.mane === "feather") for (const s of [-1, 0, 1]) sc.cone(P(lane + s * 0.028, y * 0.96, z * 0.96), 0.017 * R, h * R * 1.2, s ? shade(col, 0.8 + noise(i) * 0.4) : col, FUR, ID.head, [tilt - 0.25, 0, -s * 0.4], 0.3);
        else if (race.mane === "leaf" && i > 3) for (const s of [-1.6, -0.6, 0.6, 1.6]) sc.ball(P(lane + s * 0.034 * (1 - i * 0.03), y * 1.02 + 0.012 * tall + noise(i * 7 + s) * 0.02 * tall, z), [0.021 * R, 0.009 * R, 0.034 * R * Math.sqrt(tall)], (_x, _y, _z, out) => out.set(col).multiplyScalar(0.7 + noise(i * 3 + s * 5) * 0.6), CLOTH, ID.head, [tilt * 0.6, noise(i + s) * 3, s * 0.4], true);
      }
    }
    return;
  }

  const style = look.hair % 12;
  const long = style === 3 || style === 4 || style === 11;
  if (covered) {
    // Capuz ou elmo: só aparece o que sai por baixo.
    if (c.cls.outfit.head === "crown" || (c.cls.outfit.head === "hat" && race.face === "human")) hairBit(c, P, R);
    if (long) for (let i = -2; i <= 2; i++) lock(P(i * 0.03, -0.05, -0.085), P(i * 0.036, -0.16, -0.11), P(i * 0.04, -0.27 - noise(i) * 0.04, -0.1), 0.024, strand);
    return;
  }
  if (style === 3 && (race.face === "human" || race.face === "tusk" || race.face === "goblin")) {
    looseHair(c, P, R, strand);
    return;
  }
  const scalp: Paint = (_x, _y, _z, out) => out.set(col).lerp(new THREE.Color(c.skin), 0.4);
  if (style === 0) return cap(1.04, 0.98, 1.95, scalp);
  if (style === 5) {
    cap(1.018, 0.95, 1.95, scalp);
    for (let i = 0; i < 11; i++) {
      const th = -0.62 + (i / 10) * 2.35;
      for (const s of [-1, 1]) sc.cone(P(s * 0.006, Math.cos(th) * 0.126, -Math.sin(th) * 0.11 + 0.008), 0.019 * R, (0.085 + Math.sin((i / 10) * Math.PI) * 0.055) * R, shadeAt, HAIR, ID.head, [-th - 0.2 + s * 0.06, 0, s * 0.05], 0.55);
    }
    return;
  }
  cap(style === 8 || style === 10 ? 1.1 : 1.075, 0.98, style === 1 ? 1.95 : 2.15);
  // Franja: mechas que quebram a linha da testa.
  const fringe = style === 9 ? 0 : style === 7 || style === 4 || style === 11 ? 3 : 7;
  for (let i = 0; i < fringe; i++) {
    const a = ((i + 0.5) / fringe - 0.5) * 1.9;
    const j = noise(i * 5.3 + style);
    lock(P(Math.sin(a) * 0.082, 0.098, Math.cos(a) * 0.075), P(Math.sin(a) * 0.1, 0.074, Math.cos(a) * 0.108), P(Math.sin(a + 0.25) * 0.105, 0.051 - j * 0.018, Math.cos(a + 0.25) * 0.112), 0.016 * R);
  }
  if (style === 1) for (let i = 0; i < 6; i++) lock(P((i - 2.5) * 0.03, 0.1, -0.06), P((i - 2.5) * 0.036, 0.04, -0.118), P((i - 2.5) * 0.034, -0.03 - noise(i) * 0.02, -0.112), 0.022 * R);
  if (style === 2) {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const th = 0.12 + Math.sqrt(i / 26) * 1.35;
      const front = Math.cos(a) > 0.2 && th > 0.95;
      if (front) continue;
      const n: Vec3 = [Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)];
      sc.cone(P(n[0] * 0.085, n[1] * 0.115, n[2] * 0.095 + 0.004), 0.022 * R, (0.085 + noise(i) * 0.05) * R, shadeAt, HAIR, ID.head, [th * Math.cos(a) - 0.25, 0, -th * Math.sin(a)]);
    }
  }
  if (style === 3 || style === 6) {
    const drop = style === 3 ? 0.33 : 0.16;
    for (let i = 0; i < 13; i++) {
      const a = Math.PI + ((i / 12) - 0.5) * 3.5;
      const s = Math.sin(a);
      const k = Math.cos(a);
      const len = drop * (0.85 + noise(i * 3) * 0.3);
      lock(P(s * 0.098, 0.03, k * 0.105), P(s * 0.118, -0.08, k * 0.122 - 0.01), P(s * 0.125, -0.06 - len, k * 0.1 - 0.035), 0.027 * R, strand);
    }
  }
  const braid = (path: Vec3[], r: number, w: Weights) => {
    const cv = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    const n = Math.max(12, Math.round(cv.getLength() / (r * 0.65)));
    const curves: Vec3[][] = [[], [], []];
    for (let i = 0; i <= n; i++) {
      const p = cv.getPoint(i / n);
      const k = 1 - (i / n) * 0.45;
      for (let j = 0; j < 3; j++) {
        const angle = i * 1.22 + j * Math.PI * 2 / 3;
        curves[j].push([p.x + Math.sin(angle) * r * k * 0.52, p.y, p.z + Math.sin(angle * 2) * r * k * 0.27]);
      }
    }
    for (const part of curves) sc.tube(part, [r * 0.61, r * 0.35], shadeAt, HAIR, w, { steps: 2, segs: 6 });
    const e = cv.getPoint(1);
    sc.cyl([e.x, e.y, e.z], r * 0.62, 0.02, c.wear.trim, METAL, w);
    sc.cone([e.x, e.y - 0.006, e.z], r * 0.55, 0.045, shadeAt, HAIR, w, [Math.PI, 0, 0]);
  };
  if (style === 4) {
    sc.ring(P(0, 0.066, -0.125), 0.02, c.wear.trim, METAL, ID.hair0, [0.7, 0, 0]);
    sc.tube([P(0, 0.07, -0.115), P(0, 0.05, -0.175), P(0, -0.08, -0.19), P(0, -0.23, -0.165)], [0.02 * R, 0.036 * R, 0.034 * R, 0.002], shadeAt, HAIR, tailW, { segs: 10, steps: 5, flat: 0.75 });
  }
  if (style === 6) for (const s of [-1, 1]) braid([P(s * 0.098, 0.0, 0.03), P(s * 0.115, -0.08, 0.05), P(s * 0.105, -0.2, 0.075)], 0.0165, strand);
  if (style === 7) {
    sc.ball(P(0, 0.118, -0.082), 0.05 * R, shadeAt, HAIR, ID.head);
    sc.ring(P(0, 0.09, -0.066), 0.032, c.wear.trim, METAL, ID.head, [Math.PI / 2 - 0.7, 0, 0]);
    sc.tube([P(-0.1, 0.135, -0.09), P(0, 0.125, -0.082), P(0.1, 0.112, -0.074)], [0.004, 0.004, 0.003], c.wear.trim, METAL, ID.head);
  }
  if (style === 8) {
    for (let i = 0; i < 30; i++) {
      const a = 0.9 + noise(i * 1.7) * 4.5;
      const h = 0.09 - (i / 30) * 0.15;
      const s = Math.sin(a);
      const k = Math.cos(a);
      lock(P(s * 0.08, h, k * 0.085), P(s * 0.125, h - 0.015, k * 0.13), P(s * (0.145 + noise(i) * 0.02), h - 0.075 - noise(i * 9) * 0.05, k * 0.14), 0.022 * R, strand);
    }
  }
  if (style === 9) {
    for (let i = 0; i < 9; i++) lock(P(-0.05 + i * 0.006, 0.122 - i * 0.004, 0.05 - i * 0.018), P(0.075, 0.115 - i * 0.005, 0.085 - i * 0.022), P(0.122, -0.01 - noise(i) * 0.06, 0.07 - i * 0.024), 0.028 * R);
  }
  if (style === 10) {
    for (let i = 0; i < 74; i++) {
      const a = i * 2.399;
      const th = 0.1 + Math.sqrt(i / 74) * 1.95;
      if (Math.cos(a) > 0.25 && th > 1.02) continue;
      sc.ball(P(Math.sin(th) * Math.sin(a) * 0.112, Math.cos(th) * 0.142 + 0.004, Math.sin(th) * Math.cos(a) * 0.122), (0.026 + noise(i) * 0.01) * R, shadeAt, HAIR, ID.head, [0, 0, 0], true);
    }
  }
  if (style === 11) {
    if (c.cls.id === "arqueiro") {
      braid([P(0.029, 0.02, -0.09), P(0.1, -0.061, -0.029), P(0.091, -0.14, 0.088),
        P(0.081, -0.25, 0.159), P(0.067, -0.39, 0.16)], 0.025 * R, strand);
    } else braid([P(0, 0.03, -0.115), P(0, -0.05, -0.15), P(0, -0.18, -0.15), P(0.02, -0.34, -0.14)], 0.028 * R, tailW);
    for (const s of [-1, 1]) lock(P(s * 0.082, 0.046, 0.049), P(s * 0.094, -0.01, 0.046), P(s * 0.083, -0.069, 0.056), 0.009 * R);
  }
}

function beard(c: Ctx, P: Place, R: number) {
  const { sc, look } = c;
  const paint: Paint = (x, _y, z, out) => out.set(c.hair).multiplyScalar(0.7 + noise(Math.round(x * 160) + Math.round(z * 90)) * 0.45);
  const chinW: Weights = (_x, y) => {
    const t = S(c.rest.head[1] - y, 0, 0.12) * 0.6;
    return [[ID.head, 1 - t], [ID.spine, t]];
  };
  const drop = [0, 0.045, 0.05, 0.17, 0.13, 0][look.beard];
  const mustache = () => {
    for (const s of [-1, 1]) sc.tube([P(0, -0.054, 0.121), P(s * 0.024, -0.058, 0.114), P(s * 0.05, -0.078, 0.092)], [0.009 * R, 0.0095 * R, 0.0015], paint, HAIR, ID.head, { segs: 6 });
  };
  if (look.beard === 1 || look.beard === 5) {
    mustache();
    if (look.beard === 1) sc.tube([P(0, -0.09, 0.106), P(0, -0.118, 0.115), P(0, -0.118 - drop, 0.102)], [0.02 * R, 0.017 * R, 0.0015], paint, HAIR, ID.head, { segs: 8 });
    return;
  }
  mustache();
  // Barba cheia: mechas da costeleta até o queixo.
  for (let i = 0; i < 17; i++) {
    const a = ((i / 16) - 0.5) * 3.3;
    const s = Math.sin(a);
    const k = Math.cos(a);
    const mid = 1 - Math.abs(a) / 1.7;
    sc.tube([P(s * 0.079, -0.014 - mid * 0.059, k * 0.085 + 0.009), P(s * 0.083, -0.071 - mid * 0.024, k * 0.101 + 0.017), P(s * 0.06, -0.105 - mid * (0.02 + drop), k * 0.088 + 0.012)], [0.009 * R, 0.018 * R, 0.002], paint, HAIR, chinW, { segs: 6 });
  }
  if (look.beard === 4) for (const s of [-1, 0, 1]) {
    const x = s * 0.041, base = 0.127 - Math.abs(s) * 0.014, end = -0.275 + Math.abs(s) * 0.027;
    for (const dir of [-1, 1]) {
      const path: Vec3[] = [];
      for (let i = 0; i < 16; i++) {
        const u = i / 15;
        path.push(P(x + dir * Math.sin(i * 1.36) * 0.006, -0.098 + u * (end + 0.098), base + dir * Math.cos(i * 1.36) * 0.007));
      }
      sc.tube(path, [0.012 * R, 0.008 * R], paint, HAIR, chinW, { steps: 1, segs: 6 });
    }
    sc.cyl(P(x, end, base), 0.018 * R, 0.022 * R, c.wear.trim, METAL, chinW);
    sc.cone(P(x, end - 0.008, base), 0.014 * R, 0.04 * R, paint, HAIR, chinW, [Math.PI, 0, 0]);
  }
}

function headpiece(c: Ctx, P: Place, R: number, HX: number, HY: number, HZ: number, cy: number) {
  const { sc, wear, cls } = c;
  const o = c.rest.head;
  const kind = cls.outfit.head;
  const steel = wear.trim;
  const cloth = wear.main;
  const shell = (grow: number, front: number, back: number, paint: Paint, surf: Surf, both = false, lift = 0) =>
    sc.grid(
      14,
      28,
      (r, q) => {
        const a = (q / 28) * Math.PI * 2;
        const f = ((Math.cos(a) + 1) / 2) ** 1.5;
        const th = 0.02 + (r / 13) * (back + (front - back) * f);
        return [o[0] + Math.sin(th) * Math.sin(a) * HX * grow, cy + lift + Math.cos(th) * HY * grow, o[2] + 0.008 + Math.sin(th) * Math.cos(a) * HZ * grow];
      },
      true,
      paint,
      surf,
      ID.head,
      both,
    );
  const brim = (y: number, r0: number, r1: number, bend: (a: number) => number, paint: Paint, surf: Surf) =>
    sc.grid(3, 32, (r, q) => {
      const a = (q / 32) * Math.PI * 2;
      const k = r0 + (r / 2) * (r1 - r0);
      return P(Math.sin(a) * k, y + bend(a) * (r / 2) ** 1.5, Math.cos(a) * k * 1.06);
    }, true, paint, surf, ID.head, true);
  switch (kind) {
    case "helm":
    case "winged":
    case "horned":
    case "kabuto": {
      const base = kind === "kabuto" ? shade(wear.second, 0.9) : kind === "horned" ? shade(steel, 0.75) : steel;
      shell(1.16, 1.02, 1.95, base, METAL);
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.29;
        sc.ball(P(0.115 * Math.sin(a), 0.059, 0.129 * Math.cos(a) + 0.003), 0.0045 * R, 0xc5a472, METAL, ID.head, [0, 0, 0], true);
      }
      if (kind !== "helm") for (const s of [-1, 1]) {
        sc.tube([P(s * 0.097, 0.045, 0.038), P(s * 0.095, -0.015, 0.042), P(s * 0.082, -0.059, 0.068)],
          [0.024 * R, 0.023 * R, 0.009 * R], base, METAL, ID.head, { flat: 0.45, steps: 3 });
      }
      sc.ring(P(0, 0.045, 0.004), [0.117 * R, 0.132 * R, 0.06], shade(base, 0.7), METAL, ID.head, [Math.PI / 2 - 0.1, 0, 0]);
      if (kind === "helm" && c.race.face !== "beak") sc.box(P(0, 0.012, 0.133), [0.014, 0.075 * R, 0.01], shade(base, 0.8), METAL, ID.head, [0.08, 0, 0]);
      if (kind === "helm") {
        for (let i = 0; i < 8; i++) {
          const th = -0.6 + (i / 7) * 2.2;
          sc.cone(P(0, Math.cos(th) * 0.142, -Math.sin(th) * 0.128 + 0.008), 0.02 * R, 0.085 * R, blend(cloth, 0xc03a2a, 0.5), FUR, ID.head, [-th - 0.35, 0, 0], 0.5);
        }
        for (const s of [-1, 1]) sc.box(P(s * 0.105, -0.045, 0.035), [0.01, 0.09 * R, 0.07 * R], base, METAL, ID.head, [0.1, s * 0.2, s * 0.08]);
      }
      if (kind === "winged") for (const s of [-1, 1]) for (let i = 0; i < 4; i++) sc.tube([P(s * 0.112, 0.05 - i * 0.012, 0.01), P(s * 0.14, 0.12 - i * 0.022, -0.04 - i * 0.012), P(s * 0.138, 0.23 - i * 0.045, -0.1 - i * 0.02)], [0.012, 0.018, 0.0015], i % 2 ? 0xf4eedf : shade(steel, 1.15), METAL, ID.head, { flat: 0.25 });
      if (kind === "horned") for (const s of [-1, 1]) sc.tube([P(s * 0.1, 0.07, 0.01), P(s * 0.165, 0.09, 0.012), P(s * 0.205, 0.15, 0.035), P(s * 0.19, 0.23, 0.05)], [0.026, 0.022, 0.014, 0.001], 0xd8c8a4, BONE, ID.head, { segs: 9, steps: 4 });
      if (kind === "kabuto") {
        for (let i = 0; i < 3; i++) sc.loft([[-0.02 - i * 0.03, (0.122 + i * 0.012) * R, (0.13 + i * 0.012) * R], [-0.055 - i * 0.03, (0.138 + i * 0.013) * R, (0.146 + i * 0.013) * R]], i % 2 ? shade(base, 0.8) : base, METAL, ID.head, { at: [o[0], cy, o[2]], segs: 26, steps: 1, open: 2.1, both: true });
        for (const s of [-1, 1]) sc.tube([P(s * 0.012, 0.07, 0.137), P(s * 0.074, 0.098, 0.145), P(s * 0.124, 0.156, 0.135)], [0.009, 0.012, 0.001], 0xe0b84a, METAL, ID.head, { flat: 0.3 });
        sc.ball(P(0, 0.07, 0.138), 0.014, 0xe0b84a, METAL, ID.head);
      }
      break;
    }
    case "greathelm": {
      const m = shade(steel, 0.8);
      if (c.race.face === "skull") {
        // Viseira levantada, com o pivô preso às duas faces do elmo.
        shell(1.18, 1.11, 2.25, m, METAL);
        sc.loft([[0.075, 0.119, 0.13], [0.036, 0.118, 0.133], [-0.094, 0.114, 0.126], [-0.133, 0.129, 0.128]].map(
          ([y, w, d]): Ring => [y * R, w * R, d * R]), m, METAL, ID.head, { at: P(0, 0, 0), segs: 24, steps: 2, open: 1.7, both: true });
        sc.loft([[0.091 * R, 0.101 * R, 0.067 * R], [0.148 * R, 0.115 * R, 0.06 * R], [0.186 * R, 0.104 * R, 0.044 * R]],
          shade(m, 0.76), METAL, ID.head, { at: P(0, 0, 0.084), square: 3.6, segs: 24, steps: 2, both: true });
        for (let i = -3; i <= 3; i++) sc.box(P(i * 0.024, 0.14, 0.145 - 0.0013 * i * i), [0.007 * R, 0.044 * R, 0.006 * R], 0x17232e, METAL, ID.head, [-0.32, 0, 0]);
        for (const s of [-1, 1]) {
          sc.cyl(P(s * 0.12, 0.06, 0.03), 0.017 * R, 0.023 * R, 0xc69a55, METAL, ID.head, [0, 0, Math.PI / 2]);
          sc.tube([P(s * 0.09, -0.119, 0.091), P(s * 0.088, 0.006, 0.105), P(s * 0.11, 0.08, 0.064), P(s * 0.096, 0.13, 0.105)],
            [0.009, 0.011, 0.012, 0.009].map(n => n * R), shade(steel, 1.15), METAL, ID.head);
        }
        break;
      }
      sc.loft([[0.155, 0.02, 0.02], [0.148, 0.07 * R, 0.08 * R], [0.1, 0.112 * R, 0.128 * R], [0.02, 0.12 * R, 0.139 * R], [-0.09, 0.11 * R, 0.136 * R], [-0.125, 0.098 * R, 0.12 * R]], m, METAL, ID.head, { at: [o[0], cy, o[2] + 0.004], segs: 24, both: true });
      if (c.race.face === "human" || c.race.face === "mask" || c.race.face === "goblin" || c.race.face === "tusk") {
        sc.box(P(0, 0.008, 0.137), [0.13 * R, 0.014, 0.018], 0x0a0a0c, METAL, ID.head);
        for (const s of [-1, 1]) sc.ball(P(s * 0.036, 0.008, 0.142), [0.012, 0.005, 0.006], cls.hue, GLOW, ID.head);
        sc.box(P(0, -0.02, 0.14), [0.013, 0.17 * R, 0.014], shade(steel, 1.15), METAL, ID.head);
        for (let i = 0; i < 6; i++) sc.ball(P((i % 2 ? 1 : -1) * 0.045, -0.045 - Math.floor(i / 2) * 0.02, 0.129), 0.005, 0x0a0a0c, METAL, ID.head, [0, 0, 0], true);
      }
      for (let i = 0; i < 5; i++) sc.cone(P(0, 0.146 - Math.abs(i - 1.5) * 0.008, 0.06 - i * 0.045), 0.011, 0.05, steel, METAL, ID.head, [-0.2 - i * 0.12, 0, 0]);
      break;
    }
    case "hood": {
      shell(1.27, 1.12, 2.35, cloth, CLOTH, true, 0.004);
      sc.tube([P(-0.105, -0.075, 0.06), P(-0.116, 0.02, 0.092), P(-0.07, 0.108, 0.092), P(0, 0.135, 0.096), P(0.07, 0.108, 0.092), P(0.116, 0.02, 0.092), P(0.105, -0.075, 0.06)], [0.012, 0.014, 0.014, 0.015, 0.014, 0.014, 0.012], wear.trim, CLOTH, ID.head, { segs: 7, steps: 4 });
      sc.cone(P(0, 0.09, -0.1), 0.07 * R, 0.13 * R, cloth, CLOTH, ID.head, [-1.9, 0, 0]);
      break;
    }
    case "hat":
      if (cls.id === "domador") {
        brim(0.058, 0.09, 0.205, a => 0.013 - Math.cos(2 * a) * 0.037, cloth, LEATHER);
        sc.loft([[0.052, 0.112, 0.128], [0.103, 0.104, 0.114], [0.146, 0.094, 0.103],
          [0.15, 0.078, 0.086], [0.132, 0.01, 0.02]].map(([y, w, d]): Ring => [y * R, w * R, d * R]), cloth, LEATHER, ID.head, { at: P(0, 0, 0), square: 2.3, segs: 22 });
        sc.ring(P(0, 0.078, 0), [0.105 * R, 0.12 * R, 0.04 * R], wear.second, LEATHER, ID.head, [Math.PI / 2, 0, 0]);
        break;
      }
      brim(0.066, 0.088, 0.235, (a) => Math.sin(a * 2 + 0.6) * 0.022 - 0.012, cloth, CLOTH);
      sc.tube([P(0, 0.06, 0), P(0, 0.16, -0.004), P(0.012, 0.27, -0.03), P(0.04, 0.33, -0.1)], [0.112 * R, 0.08 * R, 0.042 * R, 0.002], cloth, CLOTH, ID.head, { segs: 16, steps: 5 });
      sc.ring(P(0, 0.084, 0), [0.11 * R, 0.11 * R, 0.09], wear.trim, LEATHER, ID.head, [Math.PI / 2, 0, 0]);
      sc.box(P(0, 0.086, 0.113), [0.034, 0.034, 0.012], shade(wear.trim, 1.2), METAL, ID.head);
      break;
    case "mask":
      if (cls.id === "xama") {
        const wood: Surf = [0.78, 0, 0, PAT.bark];
        const rim = 0xd4ab62;
        sc.loft([[-0.042, 0.03, 0.011], [-0.005, 0.099, 0.027], [0.038, 0.112, 0.031],
          [0.083, 0.095, 0.028], [0.114, 0.042, 0.016], [0.122, 0.001, 0.001]].map(
          ([y, w, d]): Ring => [y * R, w * R, d * R]), 0x79502b, wood, ID.head, { at: P(0, 0, 0.113), segs: 22 });
        for (const s of [-1, 1]) {
          const rot: Vec3 = [0, 0, s * 0.22];
          const contour = (x: number, y: number, z: number) => P(s * x, y, z);
          sc.ball(contour(0.043, 0.011, 0.142), [0.032 * R, 0.02 * R, 0.007 * R], 0x14100c, CLOTH, ID.head, rot);
          sc.ring(contour(0.043, 0.011, 0.144), [0.032 * R, 0.02 * R, 0.018 * R], rim, METAL, ID.head, rot);
          sc.ball(contour(0.043, 0.011, 0.149), 0.006 * R, cls.hue, GLOW, ID.head);
          sc.tube([contour(0.009, 0.033, 0.148), contour(0.048, 0.051, 0.142), contour(0.096, 0.05, 0.13),
            contour(0.108, 0.016, 0.117), contour(0.083, -0.012, 0.114)], [0.006, 0.006, 0.005, 0.005, 0.002].map(x => x * R), rim, METAL, ID.head);
          for (let i = 0; i < 6; i++) {
            const f = i / 5;
            sc.tube([contour(0.009 + f * 0.061, 0.074, 0.1), contour(0.019 + f * 0.082, 0.145 - 0.049 * f, 0.086),
              contour(0.028 + f * 0.114, 0.202 - 0.113 * f, 0.041)], [0.009 * R, 0.017 * R, 0.001 * R],
              blend(0x387261, 0xa0ac68, f), FUR, ID.head, { flat: 0.48, segs: 6 });
          }
        }
        sc.tube([P(0, 0.096, 0.133), P(0, 0.035, 0.152), P(0, -0.014, 0.172), P(0, -0.047, 0.155)],
          [0.008, 0.016, 0.012, 0.001].map(r => r * R), rim, METAL, ID.head);
        sc.ring(P(0, 0.077, 0.147), 0.019 * R, rim, METAL, ID.head);
        sc.ball(P(0, 0.077, 0.149), 0.014 * R, 0x26756d, SHINE, ID.head);
      } else {
        if (c.race.mane === "hair") hairBit(c, P, R);
        else shell(1.14, 1.0, 2.3, cloth, CLOTH);
        if (c.race.face === "human" || c.race.face === "goblin" || c.race.face === "tusk" || c.race.face === "skull" || c.race.face === "mask") sc.loft([[-0.005, 0.107 * R, 0.13 * R], [-0.05, 0.1 * R, 0.134 * R], [-0.1, 0.078 * R, 0.115 * R], [-0.135, 0.062, 0.08]], shade(cloth, 0.8), CLOTH, ID.head, { at: [o[0], cy, o[2] + 0.002], segs: 24, both: true });
        sc.loft([[0.048 * R, 0.107 * R, 0.122 * R], [0.075 * R, 0.1 * R, 0.11 * R]],
          shade(cloth, 0.6), CLOTH, ID.head, { at: P(0, 0, 0.003), steps: 1, segs: 24, both: true });
        sc.box(P(0, 0.062, 0.126), [0.074 * R, 0.024 * R, 0.009 * R], steel, METAL, ID.head, [-0.2, 0, 0]);
        for (const s of [-1, 1]) sc.tube([P(s * 0.012, 0.055, -0.128), P(s * 0.04, 0.02, -0.19), P(s * 0.05, -0.08, -0.23)], [0.014, 0.018, 0.012], shade(wear.trim, 0.9), CLOTH, ID.hair0, { flat: 0.25 });
      }
      break;
    case "crown":
      sc.loft([[0.05, 0.108 * R, 0.122 * R], [0.082, 0.112 * R, 0.126 * R]], steel, METAL, ID.head, { at: [o[0], cy, o[2] + 0.004], segs: 24, steps: 1, both: true });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        sc.crystal(P(Math.sin(a) * 0.11, 0.075, Math.cos(a) * 0.122), 0.014, i % 2 ? 0.05 : 0.085, i % 2 ? steel : cls.hue, i % 2 ? METAL : [0.2, 0.1, 0.7, 0], ID.head, [Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18]);
      }
      break;
    case "band":
      sc.loft([[0.036, 0.107 * R, 0.121 * R], [0.074, 0.103 * R, 0.117 * R]], wear.trim, CLOTH, ID.head, { at: [o[0], cy, o[2] + 0.006], segs: 24, steps: 1, both: true });
      for (const s of [-1, 1]) sc.tube([P(s * 0.01, 0.05, -0.118), P(s * 0.035, 0.03, -0.18), P(s * 0.03, -0.1, -0.22)], [0.012, 0.016, 0.01], wear.trim, CLOTH, ID.hair0, { flat: 0.22 });
      hairBit(c, P, R);
      break;
    case "goggles":
      hairBit(c, P, R);
      sc.loft([[0.046 * R, 0.111 * R, 0.122 * R], [0.068 * R, 0.106 * R, 0.118 * R]], 0x4e3323, LEATHER, ID.head, { at: P(0, 0, 0), segs: 24, steps: 1, both: true });
      for (const s of [-1, 1]) {
        sc.cyl(P(s * 0.038, 0.068, 0.12), 0.031 * R, 0.03, steel, METAL, ID.head, [Math.PI / 2 - 0.2, 0, 0]);
        sc.cyl(P(s * 0.038, 0.071, 0.134), 0.024 * R, 0.008, blend(0x172837, cls.hue, 0.075), [0.17, 0.26, 0.06, 0], ID.head, [Math.PI / 2 - 0.2, 0, 0]);
      }
      break;
    case "skullcap":
      shell(1.2, 1.02, 1.9, 0xd8ceb0, BONE);
      for (const s of [-1, 1]) {
        sc.ball(P(s * 0.044, 0.084, 0.108), [0.025, 0.023, 0.016], 0x14100c, CLOTH, ID.head, [0, 0, s * 0.3]);
        sc.ball(P(s * 0.044, 0.084, 0.122), 0.006, cls.hue, GLOW, ID.head);
      }
      for (let i = -3; i <= 3; i++) sc.cone(P(i * 0.02, 0.046, 0.128 - Math.abs(i) * 0.006), 0.0072, 0.03, 0xe8e0c4, BONE, ID.head, [Math.PI - 0.1, 0, 0]);
      shell(1.27, 1.6, 2.3, shade(cloth, 0.8), CLOTH, true, -0.028);
      break;
    case "antlers":
      hairBit(c, P, R);
      sc.ring(P(0, 0.064, 0.002), [0.108 * R, 0.12 * R, 0.09], 0x5a7a34, [0.95, 0, 0, PAT.bark], ID.head, [Math.PI / 2 - 0.1, 0, 0]);
      for (const s of [-1, 1]) {
        sc.tube([P(s * 0.075, 0.08, 0), P(s * 0.12, 0.17, -0.02), P(s * 0.18, 0.22, 0.0), P(s * 0.19, 0.3, 0.04)], [0.013, 0.011, 0.008, 0.001], 0xa08058, [0.95, 0, 0, PAT.bark], ID.head, { segs: 6 });
        sc.tube([P(s * 0.115, 0.16, -0.018), P(s * 0.1, 0.22, 0.035), P(s * 0.115, 0.27, 0.06)], [0.008, 0.007, 0.001], 0xa08058, [0.95, 0, 0, PAT.bark], ID.head, { segs: 5 });
        for (let i = 0; i < 4; i++) sc.ball(P(s * (0.03 + i * 0.026), 0.076, 0.112 - i * 0.03), [0.018, 0.009, 0.026], i % 2 ? 0x6a9a3a : 0x8ab84a, CLOTH, ID.head, [0.4, i, 0], true);
      }
      break;
    case "tricorn": {
      brim(0.066, 0.092, 0.19, (a) => 0.05 + Math.cos(a * 3) * -0.045, cloth, LEATHER);
      sc.loft([[0.055, 0.106 * R, 0.118 * R], [0.12, 0.1 * R, 0.11 * R], [0.155, 0.07 * R, 0.078 * R], [0.162, 0.01, 0.01]], cloth, LEATHER, ID.head, { at: [o[0], cy, o[2]], segs: 22 });
      sc.ring(P(0, 0.078, 0.002), [0.108 * R, 0.12 * R, 0.06], wear.trim, METAL, ID.head, [Math.PI / 2, 0, 0]);
      const braid = Array.from({ length: 37 }, (_, j) => {
        const a = Math.PI * j / 18;
        return P(0.19 * Math.sin(a), 0.116 - 0.045 * Math.cos(3 * a), 0.2014 * Math.cos(a));
      });
      sc.tube(braid, [0.0035 * R, 0.0035 * R], wear.trim, LEATHER, ID.head, { steps: 1, segs: 5 });
      sc.tube([P(0.1, 0.08, 0.02), P(0.15, 0.17, -0.03), P(0.13, 0.22, -0.14)], [0.006, 0.022, 0.001], cls.id === "duelista" ? 0xf4eedf : 0xb03a2a, FUR, ID.head, { flat: 0.3, steps: 5 });
      hairBit(c, P, R);
      break;
    }
    case "beret":
      hairBit(c, P, R);
      sc.ball(P(-0.03, 0.115, -0.01), [0.142, 0.046, 0.138], wear.second, CLOTH, ID.head, [0, 0, 0.28]);
      sc.ring(P(0, 0.082, 0), [0.106 * R, 0.118 * R, 0.07], shade(wear.second, 0.7), CLOTH, ID.head, [Math.PI / 2, 0.12, 0]);
      sc.tube([P(0.07, 0.11, 0.06), P(0.13, 0.2, 0.0), P(0.12, 0.26, -0.11)], [0.006, 0.02, 0.001], cls.hue, FUR, ID.head, { flat: 0.3, steps: 5 });
      break;
    default: {
      hairBit(c, P, R);
      sc.ring(P(0, 0.054, 0.002), [0.109 * R, 0.123 * R, 0.037 * R], steel, METAL, ID.head, [Math.PI / 2 - 0.14, 0, 0]);
      sc.crystal(P(0, 0.054, 0.135), 0.013 * R, 0.042 * R, cls.hue, [0.15, 0, 0.9, 0], ID.head, [-0.15, 0, 0]);
      for (const s of [-1, 1]) sc.crystal(P(s * 0.05, 0.058, 0.12), 0.008 * R, 0.028 * R, cls.hue, [0.15, 0, 0.7, 0], ID.head, [-0.15, 0, -s * 0.3]);
    }
  }
}

/** Peças abertas em cima deixam ver o cabelo. */
function hairBit(c: Ctx, P: Place, R: number) {
  if (c.race.mane !== "hair") return;
  const paint: Paint = (x, _y, z, out) => out.set(c.hair).multiplyScalar(0.72 + noise(Math.round(Math.atan2(x, z) * 9)) * 0.42);
  c.sc.ball(P(0, 0.039, -0.014), [0.104 * R, 0.11 * R, 0.103 * R], paint, HAIR, ID.head);
  c.sc.grid(11, 32, (r, j) => {
    const a = Math.PI * j / 16;
    const t = r / 10;
    const th = 0.012 + t * (2.18 - 1.1 * S(Math.cos(a), 0.08, 0.78));
    const radius = Math.sin(th) * (1 + 0.018 * Math.sin(11 * a + 2 * t));
    return P(Math.sin(a) * radius * 0.104, Math.cos(th) * 0.144, Math.cos(a) * radius * 0.118 + 0.005);
  }, true, paint, HAIR, ID.head);
  for (const side of [-1, 1]) for (let n = 0; n < 4; n++) {
    c.sc.tube([P(side * (0.04 + n * 0.009), 0.095, 0.064), P(side * 0.088, 0.047, 0.046 - 0.009 * n), P(side * 0.087, 0.012 - 0.017 * n, 0.034 - 0.02 * n)],
      [0.012 * R, 0.016 * R, 0.0005 * R], paint, HAIR, ID.head, { segs: 5, steps: 3 });
  }
  if (c.look.hair === 7) {
    c.sc.ball(P(0, 0.117, -0.085), [0.063 * R, 0.059 * R, 0.067 * R], paint, HAIR, ID.head);
    c.sc.ring(P(0, 0.093, -0.065), 0.049 * R, c.wear.trim, METAL, ID.head, [0.78, 0, 0]);
  }
  for (let i = -3; i <= 3; i++) c.sc.tube([P(i * 0.026, 0.03, -0.1), P(i * 0.03, -0.04, -0.118), P(i * 0.03, -0.1 - noise(i) * 0.03, -0.095)], [0.022 * R, 0.021 * R, 0.0015], paint, HAIR, ID.head, { segs: 6 });
}

// ---- roupa --------------------------------------------------------------

function outfit(c: Ctx) {
  const { sc, wear, d, cls, look } = c;
  const at = c.rest.hips;
  const kit = wear.kit;
  const W = torsoW(c);
  const rings = torsoRings(c);
  const at2 = (y: number) => {
    const i = Math.max(0, rings.findIndex((r) => r[0] > y) - 1);
    const a = rings[i];
    const b = rings[i + 1];
    const t = (y - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (a[4] ?? 0) + ((b[4] ?? 0) - (a[4] ?? 0)) * t] as const;
  };
  const shellRings = (from: number, to: number, grow: number, n = 6): Ring[] =>
    Array.from({ length: n }, (_, i) => {
      const y = from + ((to - from) * i) / (n - 1);
      const [rx, rz, cz] = at2(y);
      return [y, rx + grow, rz + grow, 0, cz];
    });
  const skirt = (len: number, flare: number, paint: Paint, surf: Surf, o: { top?: number; open?: number; grow?: number; frill?: number } = {}) => {
    const top = o.top ?? 0.07;
    const [rx, rz] = at2(top);
    const g = o.grow ?? 0.016;
    const h0 = at2(-0.03);
    sc.loft(
      [[top, rx + g, rz + g], [-0.03, h0[0] + g + flare * 0.12, h0[1] + g + flare * 0.12], [-len * 0.55, h0[0] + g + flare * 0.55, h0[1] + g + flare * 0.6], [-len, h0[0] + g + flare, h0[1] + g + flare * 1.05]],
      paint,
      surf,
      skirtW(c, top, len),
      { at, segs: 34, steps: 5, open: o.open, both: true, bump: (y, a) => Math.sin(a * 9) * 0.011 * S(-y, 0, len) * (o.frill ?? 1) },
    );
  };
  // Costuras e lapelas assentam no mesmo perfil do corpo, inclusive nas
  // variantes de ombro e cintura. Cada peça preserva os pesos do tronco.
  const chest = (a: number, y: number, relief = 0.025): Vec3 => {
    const [x, z, center] = at2(y);
    return [Math.sin(a) * (x + relief), at[1] + y, center + Math.cos(a) * (z + relief)];
  };
  const braid = (path: Vec3[], thread = wear.trim, rad = 0.003, binding = W, surface: Surf = METAL) =>
    sc.tube(path, [rad], thread, surface, binding, { segs: 5, steps: 1 });
  const strip = (from: number, to: number, a: number, a2: number, width: number, tone: number, surface: Surf, relief = 0.024) => {
    const fn = (j: number, side: number) => {
      const t = j / 12;
      return chest(a * (1 - t) + a2 * t + side * width, from * (1 - t) + t * to, relief);
    };
    sc.grid(13, 4, (j, q) => fn(j, (q - 1.5) / 1.5), false, tone, surface, W, true);
    for (const s of [-1, 1]) braid(Array.from({ length: 13 }, (_, j) => fn(j, s)), wear.trim, 0.002);
  };
  // Painéis recortados de saiotes e mantos. A orla acompanha o corte de
  // cada painel, inclusive quando o personagem gira ou flexiona a perna.
  const drape = (length: number, tone: number, surface: Surf, start: number, end: number, shape: {
    curve?: number; point?: number; flare?: number; fold?: number; offset?: number;
    torn?: boolean; border?: number; top?: number; edging?: number;
  } = {}) => {
    const span = end - start;
    const cols = Math.max(6, Math.round(Math.abs(span) * 6));
    const rows = length > 0.35 ? 12 : 6;
    const top = shape.top ?? 0.064;
    const flow = skirtW(c, top, length);
    const [baseX, baseZ] = at2(-0.02);
    const tip = (r: number, q: number, lift = 0): Vec3 => {
      const t = r / rows;
      const u = q / cols;
      const a = start + span * u;
      const tipY = (shape.curve ?? 0) * Math.cos(a) + (shape.point ?? 0) * Math.abs(u * 2 - 1);
      const torn = shape.torn && r === rows ? noise(q + 3.2) * 0.047 : 0;
      const y = top - (length + top - tipY) * t + torn;
      const fold = (shape.fold ?? 0.007) * Math.sin(10 * a + 2.6 * t) * t;
      const depth = (shape.offset ?? 0.023) + (shape.flare ?? 0.075) * t + lift + fold - 0.012 * (1 - S(t, 0, 0.21));
      return [Math.sin(a) * (baseX + depth), at[1] + y, Math.cos(a) * (baseZ + depth * 0.96)];
    };
    const clothColor = new THREE.Color(tone);
    const paint: Paint = (x, y, z, o) => {
      const a = Math.atan2(x, z);
      const t = (at[1] + top - y) / (length + top);
      o.copy(clothColor).multiplyScalar(0.72 + 0.17 * Math.sin(10 * a + 2.6 * t) + 0.19 * t);
    };
    sc.grid(rows + 1, cols + 1, tip, false, paint, surface, flow, true);
    const border = shape.border ?? 0.003;
    const thread = shape.edging ?? wear.trim;
    if (border) {
      for (const q of [0, cols]) braid(Array.from({ length: rows + 1 }, (_, r) => tip(r, q)), thread, border, flow, CLOTH);
      braid(Array.from({ length: cols + 1 }, (_, j) => tip(rows, j)), thread, border, flow, CLOTH);
    }
    return { tip, cols, rows, flow };
  };
  const satchel = (side: number) => {
    const x = side * (at2(-0.02)[0] + 0.027);
    const p: Vec3 = [x, at[1] + 0.006, 0.061];
    sc.loft([[-0.067, 0.016, 0.037], [-0.055, 0.032, 0.045], [0.024, 0.035, 0.047], [0.054, 0.019, 0.038]], 0x5b3928, LEATHER, ID.hips, { at: p, segs: 12, steps: 2, square: 3.2 });
    sc.box([x, p[1] + 0.023, p[2] + 0.044], [0.062, 0.047, 0.013], 0x744c33, LEATHER, ID.hips);
    rivet(c, [x, p[1] + 0.007, p[2] + 0.051], wear.trim, ID.hips, 0.007);
  };
  // Cinto de couro chanfrado. A mesma curva de pesos da cintura mantém as
  // presilhas presas ao torso nas torções de ataque e ao nadar.
  const beltY = 0.085;
  const textile = kit === "wrap";
  const beltColor = textile ? wear.trim : kit === "robe" || kit === "coat" ? 0x503529 : shade(wear.second, 0.76);
  const belt = shellRings(0.057, 0.113, 0.025, 6);
  belt.forEach((ring, i) => {
    const bevel = i === 0 || i === 5 ? 0.006 : 0;
    ring[1] -= bevel;
    ring[2] -= bevel;
  });
  sc.loft(belt, (_x, y, _z, out) => out.set(beltColor).multiplyScalar(Math.abs(y - at[1] - beltY) < 0.018 ? 1 : 0.5), textile ? CLOTH : LEATHER, W, { at, segs: 28, steps: 1 });
  const front = at2(beltY)[1] + at2(beltY)[2] + 0.031;
  if (!textile) {
    const buckle = kit === "plate" ? wear.trim : 0xb69059;
    for (const s of [-1, 1]) {
      sc.box([s * 0.025, at[1] + beltY, front], [0.006, 0.046, 0.008], buckle, METAL, W);
      sc.box([0, at[1] + beltY + s * 0.02, front], [0.046, 0.006, 0.008], buckle, METAL, W);
      for (const j of [0.35, 0.66, 1, 1.34, 2, 2.66]) {
        const [x, z, offset] = at2(beltY);
        rivet(c, [s * Math.sin(j) * (x + 0.026), at[1] + beltY, offset + Math.cos(j) * (z + 0.026)], buckle, W, 0.004);
      }
    }
    sc.box([0.014, at[1] + beltY, front + 0.004], [0.031, 0.004, 0.004], buckle, METAL, W);
  }

  if (kit === "plate") {
    const steel = steelOf(c);
    const mail = shade(steel, 0.36);
    // Gola de malha, peitoral abaulado e nervura central.
    sc.loft([[0.373, 0.119, 0.093], [0.447, 0.088, 0.081, 0, -0.007], [0.477, 0.072, 0.071, 0, -0.004], [0.499, 0.071, 0.071]], mail, MAILS, ID.spine, { at, segs: 22, steps: 2 });
    const shell = (t: number, a: number, pad = 0): Vec3 => {
      const f = Math.max(0, Math.cos(a));
      const y = 0.11 + t * 0.318 + t ** 6 * (0.014 * Math.abs(Math.sin(a)) - 0.018 * f ** 8);
      const [rx, rz, cz] = at2(y);
      const ridge = f ** 20 * 0.009 + f * Math.exp(-(((y - 0.304) / 0.072) ** 2)) * 0.017;
      return [Math.sin(a) * (rx + 0.017 + pad), at[1] + y, cz + Math.cos(a) * (rz + 0.018 + pad + ridge)];
    };
    sc.grid(17, 32, (r, q) => shell(r / 16, q * Math.PI / 16), true, steel, METAL, W);
    sc.grid(3, 32, (r, q) => shell(1 - r * 0.037, q * Math.PI / 16, -0.014 * r), true, shade(steel, 0.55), METAL, W, true);
    for (const t of [0, 0.925, 1]) {
      sc.grid(3, 32, (r, q) => shell(t + 0.012 * (r - 1), q * Math.PI / 16, r === 1 ? 0.005 : 0.002), true, t === 1 ? shade(steel, 0.45) : wear.trim, METAL, W);
    }
    // Arnês em ambos os lados. Fivelas e rebites seguem a superfície do aço.
    for (const s of [-1, 1]) {
      const leather = 0x4a3127;
      const arc = (a: number, x = 0): Vec3 => [s * (0.105 * (0.45 + d.bulk * 0.55) + x), at[1] + 0.372 + 0.095 * Math.sin(a), Math.cos(a) * (0.081 + 0.02 * d.bulk) - 0.011];
      sc.grid(12, 3, (r, q) => arc(Math.PI * (r / 10 - 0.04), (q - 1) * 0.015), false, leather, LEATHER, W, true);
      sc.tube([arc(0.19), arc(0.66), arc(1.58), arc(2.1), arc(3)], [0.013], leather, LEATHER, W, { segs: 7, steps: 3, flat: 0.35 });
      for (const a of [0.12, 3.06]) {
        const [x, y, z] = arc(a);
        sc.box([x, y, z], [0.034, 0.031, 0.012], wear.trim, METAL, W);
        sc.box([x, y, z], [0.025, 0.021, 0.015], leather, LEATHER, W);
        rivet(c, [x, y, z + (z > 0 ? 0.008 : -0.008)], wear.trim, W, 0.004);
      }
      sc.grid(10, 3, (r, q) => shell(r * 0.1, Math.PI + s * (0.69 + 0.12 * r / 9) + (q - 1) * 0.102, 0.003), false, leather, LEATHER, W, true);
      for (const t of [0.15, 0.38, 0.63, 0.81]) {
        rivet(c, shell(t, Math.PI + s * (0.69 + 0.12 * t), 0.005), wear.trim, W);
        rivet(c, shell(t, s * 1.17, 0.002), wear.trim, W, 0.004);
      }
    }
    if (cls.id === "paladino") {
      sc.ring(shell(0.58, 0, 0.008), 0.027, wear.trim, METAL, ID.spine);
      sc.ball(shell(0.58, 0, 0.012), [0.022, 0.022, 0.01], cls.hue, SHINE, ID.spine);
    }
    // A cota cai por baixo das três lâminas do saiote. Cada uma termina
    // numa dobra de metal, deixando espaço para o tabardo central.
    const legScale = d.thigh / 0.416;
    skirt(0.293 * legScale, 0.033, mail, MAILS, { frill: 0.32 });
    const waistW = skirtW(c, 0.055, 0.28);
    const span = at2(-0.025);
    for (let layer = 0; layer < 3; layer++) {
      const panel = (v: number, j: number, relief = 0): Vec3 => {
        const t = layer + v;
        const inset = (layer === 0 ? 0.19 : 0.30) + v * 0.024;
        const a = inset + (Math.PI * 2 - 2 * inset) * j / 30;
        const fold = 0.012 + layer * 0.014 + v * 0.032 + relief;
        const y = 0.062 - (layer * 0.075 + v * 0.104) * legScale + 0.013 * Math.max(0, Math.cos(a)) ** 6 + (j === 0 || j === 30 ? 0.009 : 0);
        return [Math.sin(a) * (span[0] + fold), at[1] + y, Math.cos(a) * (span[1] + fold * 0.83 + 0.005) - t * 0.002];
      };
      const under = new THREE.Color(steel);
      const top = 0.062 - layer * 0.075 * legScale;
      sc.grid(6, 31, (r, q) => panel(r / 5, q), false, (_x, y, _z, o) => o.copy(under).multiplyScalar(0.53 + 0.47 * S(top + at[1] - y, 0, 0.05)), METAL, waistW, true);
      sc.grid(3, 31, (r, q) => panel(0.971 + r * 0.035, q, r === 1 ? 0.003 : 0), false, wear.trim, METAL, waistW, true);
      for (const q of [0.45, 5, 10, 20, 25, 29.55]) rivet(c, panel(0.79, q, 0.002), wear.trim, waistW, 0.004);
    }
    cloth(c, (cls.id === "guerreiro" ? 0.43 : 0.55) * legScale, wear.main, cls.id === "guerreiro" ? shade(wear.main, 0.75) : wear.trim, 0.88);
  } else if (kit === "mail") {
    const steel = steelOf(c);
    const samurai = cls.id === "samurai";
    const runic = cls.id === "runico";
    const shell = samurai ? wear.main : steel;
    sc.loft(shellRings(0.116, 0.45, 0.012, 8), shade(steel, 0.52), MAILS, W, { at, segs: 28, steps: 2 });
    sc.loft(shellRings(0.115, 0.405, 0.018, 8), shell, METAL, W, { at, segs: 30, steps: 3, bump: (_y, a) => 0.007 * Math.max(0, Math.cos(a)) ** 14 });
    for (const s of [-1, 1]) {
      strip(0.397, 0.122, s * 0.74, s * 0.21, 0.06, shade(shell, 0.86), METAL);
      for (const h of [0.15, 0.24, 0.33]) rivet(c, chest(s * 1.12, h, 0.02), wear.trim, W);
    }
    if (samurai) {
      for (let j = 0; j < 6; j++) {
        const y = 0.124 + j * 0.051;
        sc.loft(shellRings(y, y + 0.01, 0.023, 2), wear.second, LEATHER, W, { at, segs: 24, steps: 1 });
        for (const a of [-0.91, -0.23, 0.23, 0.91]) rivet(c, chest(a, y + 0.005, 0.025), wear.trim, W);
      }
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI * 0.25;
        const { tip, flow, cols } = drape(0.282, shell, METAL, a - 0.365, a + 0.365, { fold: 0, flare: 0.051 });
        for (const r of [1, 2, 3, 4, 5]) braid(Array.from({ length: cols + 1 }, (_, q) => tip(r, q, 0.003)), wear.second, 0.004, flow, LEATHER);
      }
    } else {
      if (runic) {
        const p = chest(0, 0.288, 0.036);
        sc.box(p, [0.063, 0.063, 0.013], 0x503933, METAL, ID.spine, [0, 0, Math.PI / 4]);
        sc.box([0, p[1], p[2] + 0.008], [0.045, 0.045, 0.012], cls.hue, SHINE, ID.spine, [0, 0, Math.PI / 4]);
        sc.box([0, p[1], p[2] + 0.015], [0.022, 0.022, 0.008], 0x354467, METAL, ID.spine, [0, 0, Math.PI / 4]);
      }
      skirt(0.312, 0.04, shade(steel, 0.51), MAILS);
      drape(0.378, wear.main, CLOTH, -0.405, 0.405, { point: 0.06, flare: 0.055 });
      drape(0.29, wear.main, CLOTH, 0.433, Math.PI * 2 - 0.433, { curve: 0.058, flare: 0.065 });
    }
  } else if (kit === "leather") {
    const gladiator = cls.id === "gladiador";
    const thief = cls.id === "ladino";
    sc.loft(shellRings(0.11, 0.415, 0.014, 8), wear.main, LEATHER, W, { at, segs: 28, steps: 3, bump: (y, a) => Math.sin(y * 62 + Math.sin(a * 2)) * 0.002 });
    strip(0.113, 0.424, -0.008, 0.04, 0.049, shade(wear.main, 0.55), LEATHER, 0.02);
    for (let i = 0; i < 4; i++) {
      const y = 0.162 + i * 0.06;
      const [x, h, z] = chest(0, y, 0.026);
      sc.box([x, h, z], [0.082, 0.019, 0.007], 0x41291c, LEATHER, W);
      sc.box([0.015, h, z + 0.005], [0.023, 0.023, 0.007], wear.trim, METAL, W);
      sc.box([0.015, h, z + 0.01], [0.014, 0.014, 0.005], 0x41291c, LEATHER, W);
    }
    if (!thief) strap(c, 1, 0x603d29);
    if (gladiator) {
      for (let i = 0; i < 14; i++) {
        const a = i * Math.PI / 7;
        const {tip, flow} = drape(0.245 + (i % 2) * 0.019, i % 2 ? wear.main : wear.second, LEATHER, a - 0.20, a + 0.20, { point: 0.024, fold: 0, border: 0, flare: 0.045 });
        rivet(c, tip(5, 3, 0.003), wear.trim, flow);
      }
    } else {
      drape(thief ? 0.165 : 0.246, wear.main, LEATHER, 0.19, Math.PI * 2 - 0.19, { curve: 0.064, flare: 0.039, edging: 0x8d6646 });
      drape(thief ? 0.104 : 0.16, shade(wear.main, 1.21), LEATHER, 0.51, Math.PI * 2 - 0.51, { curve: 0.061, offset: 0.033, flare: 0.042 });
      satchel(-1);
    }
  } else if (kit === "robe") {
    const frost = cls.id === "criomante";
    const bones = cls.id === "necromante";
    const fire = cls.id === "piromante";
    const ragged = bones || cls.id === "ceifador";
    const short = cls.id === "eletromante";
    const high = cls.id === "hemomante";
    const cleric = cls.id === "sacerdote";
    const length = d.thigh + d.shin * (short ? 0.035 : 0.78);
    const border = ragged ? 0.002 : 0.0035;
    const thread = ragged ? 0x998470 : wear.trim;
    // Lados abertos e comprimentos diferentes deixam visível o forro entre
    // as pregas. Um painel central une as duas faixas da gola.
    drape(length, wear.second, CLOTH, -Math.PI, Math.PI, { curve: 0.025, flare: 0.074, torn: ragged, border: 0, fold: 0.013 });
    const robe = drape(length * 0.914, wear.main, CLOTH, 0.284, Math.PI * 2 - 0.284, { curve: 0.065, flare: 0.108, fold: 0.013, offset: 0.029, torn: ragged, border, edging: thread });
    const upper = drape(length * (fire ? 0.626 : 0.524), wear.main, CLOTH, 0.435, Math.PI * 2 - 0.435, { curve: 0.093, flare: 0.115, fold: 0.011, offset: 0.034, border, edging: thread });
    const bib = drape(length * 0.947, frost || cleric ? wear.second : shade(wear.main, 0.68), CLOTH, -0.257, 0.257, { point: 0.04, flare: 0.113, border, edging: thread });
    if (!ragged) {
      for (const layer of [robe, upper, bib]) {
        const {tip, cols, flow, rows} = layer;
        braid(Array.from({length: cols + 1}, (_, q) => tip(rows - 0.43, q, 0.003)), thread, 0.0017, flow, CLOTH);
      }
      if (cls.id === "cronomante" || cls.id === "arcanista" || cleric) {
        const p = bib.tip(bib.rows - 2.4, bib.cols * 0.5, 0.008);
        for (const radius of [0.016, 0.037]) braid(Array.from({ length: 21 }, (_, j): Vec3 => {
          const a = Math.PI * j / 10;
          return [p[0] + Math.sin(a) * radius, p[1] + Math.cos(a) * radius, p[2] - Math.cos(a) * radius * 0.14];
        }), thread, 0.002, bib.flow);
      }
    }
    sc.loft(shellRings(0.109, 0.441, 0.015, 8), wear.main, CLOTH, W, { at, segs: 28, steps: 3, bump: (y, a) => Math.sin(7 * a + 9 * y) * 0.002 });
    for (const s of [-1, 1]) {
      strip(0.115, 0.422, s * (bones ? 0.525 : 0.146), s * 0.71, high ? 0.07 : 0.159, wear.second, CLOTH, 0.023);
      strip(0.11, 0.406, Math.PI - s * 0.249, Math.PI - s * 0.704, 0.061, wear.main, CLOTH, 0.023);
      if (bones) {
        for (let j = 0; j < 6; j++) {
          const h = 0.163 + j * 0.04;
          const ribs = Array.from({length: 6}, (_, q) => chest(s * q * 0.103, h + (q / 5) ** 2 * 0.018, 0.026));
          braid(ribs, 0xb19f83, 0.009, W, BONE);
        }
      }
    }
    if (high || fire) {
      for (let chain = 0; chain < 2; chain++) for (let j = 0; j < 15; j++) {
        const t = j / 14;
        const a = -1.14 + t * 0.79;
        const h = 0.05 - (0.094 + chain * 0.044) * Math.sin(t * Math.PI);
        rivet(c, [Math.sin(a) * (at2(-0.02)[0] + 0.053), at[1] + h, Math.cos(a) * (at2(-0.02)[1] + 0.052)], j % 2 ? wear.trim : cls.hue, ID.hips, 0.008);
      }
    }
  } else if (kit === "wrap") {
    const monk = cls.id === "monge";
    const lining = monk ? 0xc69268 : 0x41384c;
    sc.loft(shellRings(0.103, 0.441, 0.016, 8), wear.main, CLOTH, W, { at, segs: 30, steps: 4, bump: (y, a) => Math.sin(y * 142 + 6 * Math.sin(a)) * 0.003 });
    for (const s of [-1, 1]) strip(0.127, 0.439, -s * 0.914, s * 0.708, 0.127, shade(wear.main, s < 0 ? 0.86 : 1.12), CLOTH, s < 0 ? 0.024 : 0.03);
    sc.loft(shellRings(0.027, 0.139, 0.027, 7), wear.trim, CLOTH, W, { at, segs: 32, steps: 3, bump: (y, a) => Math.sin(y * 156 + 3 * Math.sin(a)) * 0.006 });
    drape(monk ? 0.274 : 0.143, wear.main, CLOTH, -Math.PI, Math.PI, { curve: 0.035, flare: 0.046, edging: lining });
    drape(0.142, shade(wear.main, 1.16), CLOTH, -1.52, 0.26, { curve: 0.084, flare: 0.064, edging: lining });
    drape(monk ? 0.433 : 0.313, wear.trim, CLOTH, 0.195, 0.541, { point: 0.042, flare: 0.088, offset: 0.039, edging: lining, fold: 0.009, border: 0.002 });
  } else if (kit === "coat") {
    const apron = cls.id === "engenheiro" || cls.id === "alquimista";
    const lining = cls.id === "bardo" ? 0xeddfc6 : wear.second;
    sc.loft(shellRings(0.105, 0.437, 0.014, 8), lining, CLOTH, W, { at, segs: 28, steps: 3 });
    sc.loft(shellRings(0.107, 0.447, 0.02, 8), wear.main, LEATHER, W, { at, segs: 30, steps: 3, open: 0.75, both: true });
    for (const s of [-1, 1]) {
      strip(0.116, 0.423, s * 0.34, s * 0.709, 0.152, shade(wear.main, 1.34), LEATHER, 0.029);
      strip(0.117, 0.421, Math.PI + s * 0.36, Math.PI + s * 0.82, 0.037, wear.main, LEATHER, 0.023);
      for (let i = 0; i < 5; i++) rivet(c, chest(s * 0.18, 0.152 + i * 0.05, 0.017), wear.trim, W, 0.006);
    }
    const length = d.thigh * (apron ? 0.85 : 1.18);
    const gap = apron ? 0.74 : 0.394;
    drape(length, wear.main, LEATHER, gap, Math.PI * 2 - gap, { curve: 0.09, fold: 0.009, flare: 0.083 });
    if (apron) {
      const tone = 0x60402d;
      drape(length, tone, LEATHER, -0.819, 0.819, { curve: 0.01, offset: 0.037, flare: 0.082, fold: 0.002, edging: 0x906642 });
      strip(0.115, 0.362, 0, 0, 0.573, tone, LEATHER, 0.026);
      for (const s of [-1, 1]) {
        strip(0.333, 0.463, s * 0.51, s * 0.932, 0.074, tone, LEATHER, 0.031);
        const x = s * 0.069;
        const dz = at2(-0.02)[1] + 0.089;
        sc.box([x, at[1] - 0.157, dz], [0.109, 0.111, 0.037], shade(tone, 0.7), LEATHER, skirtW(c, 0.064, length), [-0.21, s * 0.31, 0]);
        rivet(c, [x, at[1] - 0.118, dz + 0.012], wear.trim, skirtW(c, 0.064, length));
      }
    } else if (cls.id === "pistoleiro") {
      strap(c, 1, 0x673f28);
      strap(c, -1, 0x673f28);
    } else if (cls.id === "bardo") satchel(1);
  } else {
    const berserk = cls.id === "berserker";
    const druid = cls.id === "druida";
    const body = berserk ? 0x53372c : wear.main;
    const surface = berserk || cls.id === "domador" ? LEATHER : CLOTH;
    sc.loft(shellRings(0.088, 0.434, 0.016, 8), body, surface, W, { at, segs: 26, steps: 3, bump: (y, a) => Math.sin(y * 62 + 3 * Math.cos(a)) * 0.004 });
    if (berserk) for (let j = 0; j < 4; j++) {
      const y = 0.119 + j * 0.06;
      sc.loft(shellRings(y, y + 0.056, 0.022, 3), shade(body, 1.17 - j * 0.073), METAL, W, { at, steps: 1, segs: 20 });
    }
    strip(0.115, 0.431, -0.91, 0.9, 0.125, shade(wear.second, 0.94), LEATHER, 0.031);
    if (berserk || cls.id === "xama") strip(0.115, 0.431, 0.91, -0.9, 0.116, shade(wear.second, 1.12), LEATHER, 0.036);
    drape(0.324, body, surface, -Math.PI, Math.PI, { curve: 0.039, flare: 0.066, torn: true, border: 0 });
    drape(0.205, shade(wear.second, 1.25), LEATHER, 0.36, Math.PI * 2 - 0.36, { curve: 0.033, flare: 0.069, offset: 0.031, torn: druid, edging: 0x8a6745 });
    drape(0.39, wear.second, CLOTH, -0.393, 0.393, { point: 0.046, offset: 0.032, flare: 0.074, torn: true, border: cls.id === "xama" ? 0.007 : 0 });
    if (druid || cls.id === "domador") satchel(-1);
  }

  pads(c);
  if (look.cape > 0) cape(c);
}

/** Tiras de tecido na frente e atrás do cinto, presas às coxas. */
function cloth(c: Ctx, len: number, color: number, trim: number, wide = 1) {
  const at = c.rest.hips;
  const w = skirtW(c, 0.05, len);
  for (const s of [1, -1]) {
    c.sc.grid(
      10,
      5,
      (r, q) => {
        const t = r / 9;
        const x = (q / 4 - 0.5) * (0.13 + t * 0.03) * wide;
        const fold = Math.sin(q * 2 + t * 4) * 0.003;
        const z = 0.112 * (0.45 + c.d.bulk * 0.55) + 0.029 + 0.055 * S(t, 0, 0.46) + t * 0.016;
        const hem = c.cls.id === "guerreiro" ? -0.027 * q / 4 : q === 2 ? 0.028 : 0;
        return [x, at[1] + 0.056 - t * len - (r === 9 ? hem : 0), s * (z + fold + (s === -1 ? 0.012 : 0))];
      },
      false,
      (x, y, _z, o) => o.set(Math.abs(x) > 0.052 * wide || y < at[1] + 0.07 - len * 0.93 ? trim : color),
      CLOTH,
      w,
      true,
    );
  }
}

function strap(c: Ctx, s: 1 | -1, color: number) {
  const at = c.rest.hips;
  const b = 0.45 + c.d.bulk * 0.55;
  const r: Vec3[] = [
    [s * 0.115 * b, at[1] + 0.425, -0.02],
    [s * 0.085 * b, at[1] + 0.37, 0.09 * b + 0.018],
    [0, at[1] + 0.26, 0.115 * b + 0.024],
    [-s * 0.115 * b, at[1] + 0.13, 0.05 * b + 0.01],
    [-s * 0.1 * b, at[1] + 0.13, -0.07 * b - 0.01],
    [0, at[1] + 0.27, -0.112 * b - 0.02],
    [s * 0.115 * b, at[1] + 0.425, -0.02],
  ];
  c.sc.tube(r, [0.022, 0.022], color, LEATHER, torsoW(c), { flat: 0.3, steps: 6 });
}

function pads(c: Ctx) {
  const { sc, wear, d, cls } = c;
  const kind = cls.outfit.pads;
  if (kind === "none") return;
  for (const s of [-1, 1] as const) {
    const i = s > 0 ? ID.shoulderL : ID.shoulderR;
    const p = c.rest[s > 0 ? "shoulderL" : "shoulderR"];
    const w: Weights = () => [[i, 0.62], [ID.spine, 0.38]];
    const b = 0.5 + d.bulk * 0.5;
    const big = kind === "big" ? 1.22 : kind === "spiked" ? 1.12 : kind === "fur" ? 1.1 : 1.075;
    if (kind === "fur") {
      const pelt = cls.id === "berserker" ? 0x4f3d32 : cls.id === "domador" ? 0xb1926a : 0x886e50;
      // A gola é contínua. As mechas caem em camadas em vez de espetar o ombro.
      sc.ball([p[0] - s * 0.025 * b, p[1] + 0.018, p[2] - 0.022], [0.133 * b, 0.074, 0.129 * b], shade(pelt, 0.69), FUR, w);
      for (let k = 0; k < 23; k++) {
        const a = (k / 23) * Math.PI * 2;
        const x = Math.sin(a) * b;
        const z = Math.cos(a) * b;
        const len = 0.062 + noise(k * 3 + s) * 0.073;
        const ox = p[0] - s * 0.022 * b;
        const y = p[1] + 0.063;
        const at = (r: number, h: number): Vec3 => [ox + x * r, y + h, -0.019 + z * r];
        sc.tube([at(0.036, 0.005), at(0.091, -0.008), at(0.122, -0.045), at(0.133, -len)], [0.024, 0.032, 0.024, 0.001], shade(pelt, 0.58 + noise(k) * 0.68), FUR, w, { segs: 5, steps: 2, flat: 0.64 });
      }
      continue;
    }
    const soft = kind === "small" && (wear.kit === "leather" || wear.kit === "robe" || wear.kit === "coat");
    const col = soft ? shade(wear.second, 1.18) : steelOf(c);
    const surf = soft ? LEATHER : METAL;
    const n = kind === "small" ? 2 : 3;
    for (let k = 0; k < n; k++) {
      // Ombreiras sobrepostas. As inferiores giram mais com o braço,
      // enquanto a cobertura de cima acompanha a clavícula.
      const weight = 0.58 + 0.17 * k;
      const follow: Weights = () => [[i, weight], [ID.spine, 1 - weight]];
      const width = (0.081 - k * 0.004) * b * big;
      const shell = (t: number, q: number, lip = 0): Vec3 => {
        const a = q * Math.PI / 10;
        const outer = s * Math.sin(a);
        const rad = Math.sin(t * 1.37 + 0.004) * width + lip;
        const y = (kind === "small" ? 0.014 : 0.009) - k * 0.043 + Math.cos(t * 1.37) * 0.054 * big - t * (0.026 * outer + 0.027);
        return [p[0] + s * 0.01 * b + Math.sin(a) * rad, p[1] + y, p[2] + Math.cos(a) * rad * 1.13];
      };
      sc.grid(7, 20, (r, q) => shell(r / 6, q), true, shade(col, 1 - k * 0.09), surf, follow);
      sc.grid(3, 20, (r, q) => shell(1.04 - r * 0.13, q, -0.004 - r * 0.016), true, shade(col, 0.21), surf, follow, true);
      sc.grid(3, 20, (r, q) => shell(0.945 + r * 0.055, q, r === 1 ? 0.0035 : 0), true, wear.trim, METAL, follow);
      sc.grid(2, 20, (r, q) => shell(1.05, q, -r * 0.009), true, shade(col, 0.27), surf, follow, true);
      for (const q of [0, 5 * s, 10]) rivet(c, shell(0.82, q, 0.002), wear.trim, follow, 0.0045);
    }
    if (kind === "spiked") for (let k = 0; k < 3; k++) sc.cone([p[0] + s * (0.02 + k * 0.022), p[1] + 0.068 - k * 0.016, p[2]], 0.017, 0.085 - k * 0.012, cls.outfit.head === "circlet" ? cls.hue : 0xd8ceb4, cls.outfit.head === "circlet" ? SHINE : BONE, w, [0, 0, -s * (0.35 + k * 0.42)]);
    if (cls.id === "paladino") sc.ball([p[0] + s * 0.05 * b, p[1] + 0.035, p[2]], [0.018, 0.022, 0.022], cls.hue, SHINE, w);
  }
}

function cape(c: Ctx) {
  const { sc, wear, look, d } = c;
  const top = c.rest.cape0;
  const style = look.cape;
  const b = 0.5 + d.bulk * 0.5;
  const w: Weights = (_x, y) => {
    const t = (top[1] - y) / 0.21;
    const out: [number, number][] = [];
    const a = S(t, 0.75, 1.25);
    const m = S(t, 1.75, 2.25);
    const n = S(t, 2.75, 3.25);
    out.push([ID.cape0, 1 - a], [ID.cape1, a * (1 - m)], [ID.cape2, a * m * (1 - n)], [ID.cape3, a * m * n]);
    return out;
  };
  if (style === 4) {
    // Cachecol com duas pontas ao vento.
    sc.ring([0, top[1] + 0.025, 0.012], [0.09, 0.088, 0.2], wear.main, CLOTH, ID.spine, [Math.PI / 2 - 0.12, 0, 0]);
    sc.ring([0, top[1] + 0.05, 0.004], [0.08, 0.078, 0.18], shade(wear.main, 1.15), CLOTH, ID.spine, [Math.PI / 2 + 0.08, 0, 0]);
    for (const s of [-1, 1]) sc.grid(12, 4, (r, q) => [s * 0.045 + (q / 3 - 0.5) * 0.085, top[1] + 0.02 - (r / 11) * (s > 0 ? 0.62 : 0.46), top[2] - 0.012 - s * 0.006], false, (_x, y, _z, o) => o.set(Math.sin(y * 50) > 0.8 ? wear.trim : wear.main), CLOTH, w, true);
    return;
  }
  const len = Math.min(style === 2 ? 0.46 : 0.86, 0.36 + d.thigh + d.shin * 0.72);
  const cols = 15;
  const rows = 22;
  const back = shade(wear.second, 0.9);
  const face = wear.kit === "robe" ? wear.second : wear.main;
  sc.grid(
    rows,
    cols,
    (r, q) => {
      const t = r / (rows - 1);
      const u = (q / (cols - 1)) * 2 - 1;
      const half = (0.15 + t * 0.12) * b * (style === 2 ? 1.1 : 1);
      let y = top[1] + 0.012 - t * len;
      if (style === 3 && t > 0.6) y += (t - 0.6) * (noise(q * 7.3) * 0.55);
      const fold = Math.cos(u * 11) * 0.012 * S(t, 0.05, 0.5);
      return [u * half, y, top[2] + Math.abs(u) ** 2.4 * 0.075 * (1 - t * 0.5) - fold - 0.01];
    },
    false,
    (x, y, _z, o) => {
      const t = (top[1] - y) / len;
      const edge = Math.abs(x) > (0.15 + t * 0.12) * b * 0.9 || (t > 0.94 && style !== 3);
      o.set(edge ? wear.trim : t < 0.02 ? back : face);
    },
    CLOTH,
    w,
    true,
  );
  for (const s of [-1, 1]) sc.ball([s * 0.115 * b, top[1] + 0.005, top[2] + 0.13], [0.018, 0.018, 0.01], wear.trim, METAL, ID.spine);
  sc.tube([[-0.115 * b, top[1] + 0.003, top[2] + 0.135], [0, top[1] - 0.03, top[2] + 0.19], [0.115 * b, top[1] + 0.003, top[2] + 0.135]], [0.006, 0.006], wear.trim, METAL, ID.spine);
}

function tail(c: Ctx) {
  const { sc, race, skin } = c;
  const a = c.rest.tail0;
  const w: Weights = (_x, _y, z) => {
    const t = (a[2] - z) / 0.135;
    const p = S(t, 0.6, 1.3);
    const q = S(t, 1.6, 2.3);
    const r = S(t, 2.6, 3.2);
    return [[ID.tail0, 1 - p], [ID.tail1, p * (1 - q)], [ID.tail2, p * q * (1 - r)], [ID.tail3, p * q * r]];
  };
  const pts = (k: number, dy = 0): Vec3[] => [[0, a[1] + 0.02, a[2] + 0.05], [0, a[1] - 0.09, a[2] - 0.11], [0, a[1] - 0.2 + dy, a[2] - 0.25 * k], [0, a[1] - 0.26 + dy * 2, a[2] - 0.4 * k], [0, a[1] - 0.24 + dy * 3, a[2] - 0.54 * k]];
  switch (race.tail) {
    case "drake":
      sc.tube(pts(1.1), [0.072, 0.06, 0.044, 0.026, 0.003], skin, c.skinS, w, { segs: 12, steps: 5 });
      for (let i = 0; i < 9; i++) sc.cone([0, a[1] - 0.03 - i * 0.024, a[2] - 0.05 - i * 0.055], 0.016 - i * 0.001, 0.05 - i * 0.003, c.hair, BONE, w, [-0.7, 0, 0], 0.5);
      break;
    case "wolf":
      sc.tube(pts(0.95), [0.028, 0.05, 0.066, 0.055, 0.004], (_x, _y, z, o) => o.set(z < a[2] - 0.4 ? blend(skin, 0xf0e8d8, 0.6) : skin), FUR, w, { segs: 11, steps: 5 });
      break;
    case "cat":
      sc.tube(pts(1.15, 0.05), [0.022, 0.021, 0.02, 0.02, 0.012], (_x, _y, z, o) => o.set(Math.sin(z * 60) > 0.45 ? shade(skin, 0.55) : skin), FUR, w, { segs: 9, steps: 5 });
      break;
    case "imp":
      sc.tube(pts(1.15, 0.03), [0.024, 0.019, 0.015, 0.011, 0.007], skin, c.skinS, w, { segs: 8, steps: 5 });
      sc.crystal([0, a[1] - 0.16, a[2] - 0.6], 0.036, 0.1, shade(skin, 0.6), BONE, ID.tail3, [-1.5, 0, 0]);
      break;
    case "bull":
      sc.tube(pts(0.8, -0.06), [0.018, 0.016, 0.014, 0.012, 0.012], skin, FUR, w, { segs: 7, steps: 4 });
      sc.ball([0, a[1] - 0.46, a[2] - 0.45], [0.032, 0.03, 0.06], c.hair, FUR, ID.tail3, [0.5, 0, 0]);
      break;
    case "bird":
      for (let i = -3; i <= 3; i++) sc.tube([[i * 0.014, a[1], a[2] + 0.02], [i * 0.035, a[1] - 0.13, a[2] - 0.14], [i * 0.06, a[1] - 0.26, a[2] - 0.32 + Math.abs(i) * 0.02]], [0.014, 0.03, 0.004], i % 2 ? c.hair : skin, FUR, w, { segs: 6, flat: 0.2 });
      break;
    default:
      sc.tube(pts(0.95), [0.055, 0.045, 0.032, 0.018, 0.006], skin, c.skinS, w, { segs: 10, steps: 4 });
      for (const s of [-1, 1]) sc.tube([[0, a[1] - 0.25, a[2] - 0.46], [s * 0.07, a[1] - 0.24, a[2] - 0.56], [s * 0.15, a[1] - 0.2, a[2] - 0.66]], [0.012, 0.045, 0.002], c.hair, SKIN, ID.tail3, { segs: 7, flat: 0.18 });
  }
}

function wings(c: Ctx) {
  const { sc, race } = c;
  for (const s of [-1, 1] as const) {
    const i = s > 0 ? ID.wingL : ID.wingR;
    const p = c.rest[s > 0 ? "wingL" : "wingR"];
    if (race.wings === "light") {
      for (let k = 0; k < 5; k++) sc.tube([[p[0], p[1] - k * 0.018, p[2]], [p[0] + s * (0.11 - k * 0.008), p[1] + 0.1 - k * 0.055, p[2] - 0.07], [p[0] + s * (0.21 - k * 0.026), p[1] + 0.2 - k * 0.115, p[2] - 0.12]], [0.006, 0.02, 0.001], race.vein || 0xffe08a, [0.4, 0, 0.9, 0], i, { segs: 6, flat: 0.2, steps: 4 });
      continue;
    }
    const f = c.skin;
    sc.tube([[p[0], p[1], p[2]], [p[0] + s * 0.12, p[1] + 0.12, p[2] - 0.05], [p[0] + s * 0.24, p[1] + 0.06, p[2] - 0.08]], [0.024, 0.02, 0.008], f, FUR, i, { segs: 8, steps: 4 });
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const x = p[0] + s * (0.05 + t * 0.19);
      const y = p[1] + 0.07 + Math.sin(t * Math.PI) * 0.045;
      const len = 0.24 + t * 0.26;
      sc.tube([[x, y, p[2] - 0.045 - t * 0.03], [x + s * 0.03 * t, y - len * 0.55, p[2] - 0.075 - t * 0.02], [x + s * 0.055 * t, y - len, p[2] - 0.085]], [0.02, 0.029, 0.003], (_x, yy, _z, o) => o.set(yy < y - len * 0.72 ? shade(c.hair, 0.8) : k % 2 ? f : shade(f, 0.82)), FUR, i, { segs: 6, flat: 0.16 });
      if (k < 8) sc.tube([[x, y + 0.008, p[2] - 0.032 - t * 0.03], [x, y - len * 0.42, p[2] - 0.055 - t * 0.02]], [0.021, 0.008], shade(f, 1.12), FUR, i, { segs: 6, flat: 0.2 });
    }
  }
}

function extras(c: Ctx) {
  const { sc, wear, cls, d } = c;
  const at = c.rest.hips;
  const b = 0.45 + d.bulk * 0.55;
  const sideX = 0.15 * b + 0.03;
  const back = -0.112 * b - 0.03;
  const sp = c.rest.spine[1];
  switch (cls.outfit.extra) {
    case "quiver": {
      // O canudo, os aros e as hastes partilham o mesmo eixo inclinado.
      const q = (t: number, dx = 0, dz = 0): Vec3 => [-0.117 * b + 0.31 * t * b + dx, sp - 0.036 + 0.417 * t, back - 0.061 + 0.014 * t + dz];
      const leather = shade(wear.second, 0.86);
      sc.tube([q(0), q(0.03), q(0.61), q(0.88)], [0.009, 0.044, 0.052, 0.054], leather, LEATHER, ID.spine, { steps: 2, segs: 14 });
      for (const t of [0.08, 0.245, 0.69, 0.87]) {
        const radius = 0.046 + 0.013 * t;
        sc.tube([q(t - 0.017), q(t), q(t + 0.017)], [radius, radius + 0.003, radius], wear.trim, METAL, ID.spine, { segs: 14, steps: 1 });
        rivet(c, q(t, 0, -radius), 0x614631, ID.spine);
      }
      for (let i = 0; i < 7; i++) {
        const dx = Math.sin(i * 2.27) * 0.028;
        const dz = Math.cos(i * 2.27) * 0.027;
        const top = 1.1 + noise(i + 2) * 0.08;
        sc.tube([q(0.76, dx, dz), q(top, dx * 1.6, dz)], [0.0034], 0xb49263, BONE, ID.spine, { segs: 6, steps: 1 });
        for (const dir of [-1, 1]) {
          sc.grid(3, 2, (r, j) => q(top - 0.162 + r * 0.06 + j * 0.03, dx * 1.47 + j * 0.011 * dir, dz + j * 0.005 * dir), false, i % 2 ? 0xe8d8b7 : 0x9e694b, FUR, ID.spine, true);
        }
      }
      break;
    }
    case "scrolls":
      for (let i = 0; i < 2; i++) {
        sc.cyl([0, at[1] + 0.075 - i * 0.05, back - 0.012], 0.026, 0.19, 0xe8dcc0, CLOTH, ID.waist, [0, 0, Math.PI / 2 + 0.06]);
        for (const s of [-1, 1]) sc.cyl([s * 0.1, at[1] + 0.075 - i * 0.05 + s * 0.006, back - 0.012], 0.029, 0.014, wear.trim, METAL, ID.waist, [0, 0, Math.PI / 2 + 0.06]);
      }
      break;
    case "tank":
      sc.cyl([0, sp + 0.14, back - 0.075], 0.075, 0.26, 0xb87a3a, METAL, ID.spine);
      sc.ball([0, sp + 0.27, back - 0.075], [0.075, 0.045, 0.075], 0xb87a3a, METAL, ID.spine);
      sc.cyl([0.05, sp + 0.33, back - 0.075], 0.014, 0.14, 0x4a4a50, METAL, ID.spine);
      for (const y of [0.06, 0.2]) sc.ring([0, sp + y, back - 0.075], [0.077, 0.077, 0.06], 0x4a4a50, METAL, ID.spine, [Math.PI / 2, 0, 0]);
      sc.ball([-0.03, sp + 0.17, back - 0.147], [0.026, 0.026, 0.01], cls.hue, GLOW, ID.spine);
      sc.tube([[-0.07, sp + 0.08, back - 0.07], [-0.17 * b, sp + 0.02, -0.06], [-0.16 * b, at[1] + 0.09, 0.03]], [0.012, 0.012], 0x3a3a40, LEATHER, ID.spine);
      strap(c, 1, shade(wear.second, 0.7));
      break;
    case "skulls":
      for (const s of [-1, 1]) {
        const p: Vec3 = [s * sideX * 0.86, at[1] + 0.03, 0.075];
        sc.ball(p, [0.029, 0.033, 0.032], 0xd8ceb0, BONE, ID.hips);
        sc.box([p[0], p[1] - 0.031, p[2] + 0.01], [0.03, 0.02, 0.03], 0xcabf9e, BONE, ID.hips);
        for (const e of [-1, 1]) sc.ball([p[0] + e * 0.011, p[1], p[2] + 0.028], 0.0085, 0x14100c, CLOTH, ID.hips, [0, 0, 0], true);
      }
      break;
    case "potions": {
      const thief = cls.id === "ladino";
      const glass: Surf = [0.16, 0.18, 0.12, 0];
      for (let i = 0; i < (thief ? 3 : 5); i++) {
        const a = thief ? 0.63 + i * 0.305 : (i - 2) * 0.36;
        const p: Vec3 = [Math.sin(a) * (0.15 * b + 0.038), at[1] + 0.041, Math.cos(a) * (0.118 * b + 0.045)];
        const col = [0x9b3926, 0x427972, 0x7b7c30, 0x996122, 0x65518f][i];
        sc.loft([[-0.044, 0.012, 0.012], [-0.039, 0.02, 0.02], [0.007, 0.02, 0.02], [0.019, 0.011, 0.011], [0.03, 0.011, 0.011]], col, glass, ID.hips, { at: p, steps: 1, segs: 10 });
        sc.loft([[-0.026, 0.022, 0.022], [-0.013, 0.022, 0.022]], 0x4e3123, LEATHER, ID.hips, { at: p, steps: 1, segs: 10 });
        sc.cyl([p[0], p[1] + 0.032, p[2]], 0.01, 0.021, 0xb89a6a, BONE, ID.hips);
        sc.cyl([p[0], p[1] + 0.021, p[2]], 0.014, 0.007, wear.trim, METAL, ID.hips);
        rivet(c, [p[0] + Math.sin(a) * 0.021, p[1] - 0.019, p[2] + Math.cos(a) * 0.021], wear.trim, ID.hips, 0.003);
      }
      break;
    }
    case "gears":
      for (const [x, y, r] of [[0.07, 0.31, 0.03], [0.1, 0.27, 0.02]] as const) {
        sc.cyl([x * b, at[1] + y, 0.118 * b + 0.022], r, 0.01, wear.trim, METAL, ID.spine, [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 8; i++) sc.box([x * b + Math.sin(i * 0.785) * r, at[1] + y + Math.cos(i * 0.785) * r, 0.118 * b + 0.022], [0.009, 0.009, 0.01], wear.trim, METAL, ID.spine, [0, 0, -i * 0.785]);
      }
      sc.box([sideX * 0.92, at[1] + 0.02, 0], [0.05, 0.085, 0.09], shade(wear.second, 0.8), LEATHER, ID.hips);
      break;
    case "beads":
      for (let i = 0; i < 15; i++) {
        const a = ((i / 14) - 0.5) * 3.6;
        sc.ball([Math.sin(a) * 0.098 * b, at[1] + 0.4 - Math.cos(a) * 0.085, Math.max(-0.02, Math.cos(a)) * 0.115 * b + 0.022], i === 7 ? 0.02 : 0.0125, i === 7 ? cls.hue : wear.trim, i === 7 ? SHINE : BONE, ID.spine, [0, 0, 0], true);
      }
      break;
    case "book":
      sc.box([sideX * 0.95, at[1] - 0.02, 0.01], [0.035, 0.13, 0.1], shade(wear.second, 1.3), LEATHER, ID.hips, [0, 0, 0.06]);
      sc.box([sideX * 0.95, at[1] - 0.02, 0.014], [0.026, 0.116, 0.1], 0xe8dcc0, CLOTH, ID.hips, [0, 0, 0.06]);
      sc.ball([sideX * 0.95 + 0.02, at[1] - 0.02, 0.01], [0.006, 0.02, 0.02], cls.hue, SHINE, ID.hips);
      break;
    case "sheath":
      sc.tube([[sideX * 0.9, at[1] + 0.1, 0.11], [sideX, at[1] + 0.03, -0.06], [sideX * 1.05, at[1] - 0.1, -0.36], [sideX, at[1] - 0.15, -0.55]], [0.02, 0.021, 0.018, 0.012], shade(wear.second, 0.6), [0.3, 0.1, 0, 0], ID.hips, { flat: 0.55, steps: 4 });
      for (const z of [0.09, -0.06]) sc.ring([sideX * 0.95, at[1] + 0.07 + (z - 0.09) * 0.4, z], 0.022, wear.trim, METAL, ID.hips, [0.4, 0, 0]);
      break;
    case "runes":
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) sc.box([s * 0.075 * b, at[1] + 0.2 + i * 0.06, 0.113 * b + 0.02], [0.026, 0.005, 0.006], cls.hue, GLOW, ID.spine, [0, 0, (i - 1) * 0.6 * s]);
      break;
    case "banner": {
      const blue = cls.id === "lanceiro";
      const x = 0.112 * b;
      const pole = (y: number, offset = 0): Vec3 => [x + (y - 0.36) * 0.086 + offset, sp + y, back - 0.046 - (y - 0.36) * 0.08];
      const leather = 0x452f27;
      sc.tube([pole(-0.03), pole(0.64)], [0.011, 0.006], leather, LEATHER, ID.spine, { segs: 10, steps: 1 });
      for (const y of [0.022, 0.146]) {
        sc.box(pole(y), [0.034, 0.039, 0.038], leather, LEATHER, ID.spine);
        sc.tube([pole(y - 0.01), pole(y), pole(y + 0.01)], [0.019, 0.021, 0.019], wear.trim, METAL, ID.spine, { segs: 10, steps: 1 });
      }
      const width = blue ? 0.165 : 0.185;
      const top = 0.592;
      const clothPoint = (r: number, q: number): Vec3 => {
        const u = q / 12;
        const v = r / 12;
        const h = top - v * (blue ? 0.29 - 0.066 * (1 - Math.abs(2 * u - 1)) : 0.202) - 0.018 * u;
        const [x0,y0,z0] = pole(h, width * u + 0.006);
        return [x0, y0, z0 + u * Math.sin(7 * u + 1.9 * v) * 0.017];
      };
      const face = new THREE.Color(wear.main);
      sc.grid(13, 13, clothPoint, false, (vx, vy, vz, o) => o.copy(face).multiplyScalar(0.9 + 0.1 * noise(vx + vy + vz)), CLOTH, ID.spine, true);
      const seam = blue ? wear.trim : shade(wear.main, 0.63);
      for (const border of [0, 12]) {
        sc.tube(Array.from({length: 13}, (_, j) => clothPoint(border, j)), [0.002], seam, CLOTH, ID.spine, { steps: 1, segs: 4 });
        sc.tube(Array.from({length: 13}, (_, j) => clothPoint(j, border)), [0.002], seam, CLOTH, ID.spine, { steps: 1, segs: 4 });
        const h = top - border * (blue ? 0.023 : 0.016);
        sc.tube([pole(h - 0.007), pole(h + 0.006)], [0.011], wear.trim, METAL, ID.spine, { steps: 1, segs: 8 });
      }
      if (blue) {
        sc.tube([pole(top + 0.007), pole(top - 0.012, width + 0.018)], [0.006], wear.trim, METAL, ID.spine, { steps: 1 });
        const center = clothPoint(5, 6);
        sc.box(center, [0.032, 0.032, 0.008], wear.trim, METAL, ID.spine, [0, 0, Math.PI / 4]);
        sc.box(center, [0.008, 0.126, 0.009], wear.trim, METAL, ID.spine);
      }
      sc.tube([pole(0.608), pole(0.621), pole(0.629)], [0.009, 0.012, 0.007], wear.trim, METAL, ID.spine, { segs: 10, steps: 1 });
      sc.cone(pole(0.627), 0.013, 0.049, wear.trim, METAL, ID.spine, [-0.08, 0, -0.086]);
      break;
    }
    default:
      break;
  }
}
