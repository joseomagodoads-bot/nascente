import * as THREE from "three";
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
    headR: b.head * 1.15,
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
const MAILS: Surf = [0.5, 0.35, 0, PAT.scales];
const FUR: Surf = [1, 0, 0, PAT.fur];
const HAIR: Surf = [0.7, 0, 0, PAT.fur];
const SHINE: Surf = [0.25, 0.1, 0.9, 0];
const GLOW: Surf = [0.5, 0, 1.6, 0];
const BONE: Surf = [0.7, 0, 0, PAT.leather];

export function buildBody(s: Soulful, d: Dims, rest: Record<BoneId, Vec3>): THREE.BufferGeometry {
  const sc = new Sculpt();
  const cls = classById(s.cls);
  const race = raceById(s.race).body;
  const look = s.look;
  const wear = dress(cls, look);
  const skin = race.skins[look.skin % race.skins.length];
  const hair = race.hairs[look.hairColor % race.hairs.length];
  const skinS: Surf = [race.pat === PAT.metal ? 0.36 : race.pat === PAT.scales ? 0.45 : 0.62, race.pat === PAT.metal ? 0.45 : 0, 0, race.pat];
  const c: Ctx = { sc, cls, race, look, d, rest, wear, skin, skinS, hair };
  torso(c);
  arm(c, 1);
  arm(c, -1);
  leg(c, 1);
  leg(c, -1);
  head(c);
  outfit(c);
  if (race.tail !== "none") tail(c);
  if (race.wings !== "none") wings(c);
  extras(c);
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

function dress(cls: ClassDef, look: Look): Wear {
  const o = cls.outfit;
  const dye = DYES[look.dye % DYES.length];
  const main = blend(o.main, dye.main, dye.mix);
  return { main, second: blend(o.second, dye.main, dye.mix * 0.25), trim: o.trim, dark: shade(main, 0.5), kit: o.kit };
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
  const second = new THREE.Color(wear.second);
  if (bare(wear.kit)) {
    sc.loft(torsoRings(c), skinPaint(c), c.skinS, torsoW(c), { at, segs: 26, steps: 4, bump });
  } else {
    // Túnica por baixo de tudo; pescoço de pele.
    sc.loft(torsoRings(c), (_x, y, _z, o) => o.copy(y > neck ? skinC : y < at[1] + 0.05 ? second : main), wear.kit === "leather" ? LEATHER : CLOTH, torsoW(c), { at, segs: 26, steps: 4, bump });
    sc.loft([[0.45, 0.066, 0.066, 0, -0.008], [0.49, 0.057, 0.059, 0, -0.005], [0.575, 0.053, 0.056]], skinPaint(c), c.skinS, ID.spine, { at, segs: 16 });
  }
  if (cls.outfit.kit === "robe" || cls.outfit.kit === "coat") {
    // Gola alta.
    sc.loft([[0.43, 0.1, 0.085, 0, -0.012], [0.475, 0.082, 0.076, 0, -0.01], [0.52, 0.092, 0.088, 0, -0.016]], shade(wear.trim, 0.85), CLOTH, ID.spine, { at, segs: 20, open: 1.1, both: true });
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
  const sleeve = bare(kit) ? -1 : kit === "robe" ? u + f * 0.55 : kit === "coat" ? u + f * 0.86 : kit === "plate" || kit === "mail" ? u + f : u * 0.98;
  const main = new THREE.Color(kit === "leather" || kit === "mail" ? wear.second : wear.main);
  const flesh = new THREE.Color(c.skin);
  const k = (r: number) => r * b;
  const rings: Ring[] = [
    [0.048, k(0.02), k(0.022), -side * 0.03],
    [0.034, k(0.052), k(0.056), -side * 0.014],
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
    sleeve < 0 ? c.skinS : kit === "mail" ? MAILS : CLOTH,
    w,
    { at: sh, segs: 16, steps: 3 },
  );
  if (kit === "robe") {
    // Manga larga que abre no antebraço.
    sc.loft([[-u * 0.75, k(0.052), k(0.054)], [-u - f * 0.3, k(0.062), k(0.066), 0, -0.01], [-u - f * 0.85, k(0.078), k(0.105), 0, -0.035]], wear.main, CLOTH, w, { at: sh, segs: 16, both: true });
    sc.loft([[-u - f * 0.8, k(0.081), k(0.106), 0, -0.033], [-u - f * 0.88, k(0.083), k(0.111), 0, -0.036]], wear.trim, METAL, iE, { at: sh, segs: 16, both: true, steps: 1 });
  } else if (kit === "plate") {
    sc.loft([[-u - f * 0.06, k(0.05), k(0.052)], [-u - f * 0.4, k(0.053), k(0.054)], [-u - f * 0.85, k(0.042), k(0.044)], [-u - f, k(0.055), k(0.056)]], shade(wear.trim, 0.86), METAL, iE, { at: sh, segs: 14 });
    sc.ball([sh[0], sh[1] - u, sh[2] - 0.006], [k(0.056), 0.05, k(0.06)], wear.trim, METAL, iE);
    sc.cone([sh[0] + side * 0.03, sh[1] - u, sh[2] - 0.03], 0.02, 0.07, wear.trim, METAL, iE, [-2, 0, -side * 0.5]);
  } else if (kit === "wrap") {
    for (let i = 0; i < 6; i++) sc.ring([sh[0], sh[1] - u - f * (0.28 + i * 0.13), sh[2]], [k(0.042 - i * 0.002), k(0.042 - i * 0.002), 0.055], i % 2 ? wear.trim : shade(wear.trim, 0.8), CLOTH, iE, [Math.PI / 2 + 0.12, 0, 0]);
  } else {
    // Bracelete de couro com fivela.
    sc.loft([[-u - f * 0.25, k(0.052), k(0.052)], [-u - f * 0.5, k(0.048), k(0.049)], [-u - f * 0.92, k(0.039), k(0.041)]], kit === "coat" ? shade(wear.trim, 0.6) : shade(wear.second, 0.8), LEATHER, iE, { at: sh, segs: 14 });
    for (const t of [0.38, 0.72]) sc.ring([sh[0], sh[1] - u - f * t, sh[2]], [k(0.051 - t * 0.012), k(0.051 - t * 0.012), 0.03], wear.trim, METAL, iE, [Math.PI / 2, 0, 0]);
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
  const claw = ["wolf", "cat", "drake", "beak"].includes(c.race.face) && !glove;
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.02 * k;
    const len = [0.052, 0.062, 0.06, 0.048][3 - i] * k;
    const x = at[0];
    const y = at[1] - 0.056;
    sc.tube([[x, y, at[2] + z], [x, y - len * 0.5, at[2] + z * 1.04], [x - side * 0.006, y - len, at[2] + z * 1.02]], [0.0105 * k, 0.0098 * k, 0.0062 * k], paint, surf, iF, { segs: 6, steps: 2 });
    if (claw) sc.cone([x - side * 0.004, y - len + 0.004, at[2] + z], 0.006, 0.022, 0x2a2420, SHINE, iF, [Math.PI, 0, 0]);
  }
  sc.tube([[at[0], at[1] - 0.012, at[2] + 0.03 * k], [at[0] - side * 0.012, at[1] - 0.036, at[2] + 0.055 * k], [at[0] - side * 0.018, at[1] - 0.062, at[2] + 0.056 * k]], [0.013 * k, 0.012 * k, 0.007 * k], paint, surf, iW, { segs: 6, steps: 2 });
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
  const pants = c.wear.kit === "robe" ? shade(wear.second, 0.9) : wear.kit === "fur" ? shade(wear.second, 0.8) : shade(wear.second, 1.05);
  const loose = wear.kit === "wrap" ? 0.018 : 0;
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
    { at: hip, segs: 16, steps: 3 },
  );
  const boot = wear.kit === "plate" ? shade(wear.trim, 0.82) : wear.kit === "wrap" ? shade(wear.trim, 0.75) : shade(wear.second, 0.62);
  const bootS = wear.kit === "plate" ? METAL : wear.kit === "wrap" ? CLOTH : LEATHER;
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
    if (wear.kit !== "wrap") {
      sc.loft([[-T - H * (top - 0.03), k(0.072), k(0.08), 0, -0.01], [-T - H * (top + 0.12), k(0.07), k(0.078), 0, -0.01]], wear.kit === "fur" ? shade(wear.trim, 0.8) : shade(boot, 1.5), wear.kit === "fur" ? FUR : bootS, iS, { at: hip, segs: 16, steps: 2, both: true });
    }
    foot(c, L, iA, boot, bootS, k(1));
  }
  if (wear.kit === "plate") {
    sc.loft([[-T * 0.12, k(0.1), k(0.106)], [-T * 0.45, k(0.09), k(0.096), 0, 0.002], [-T * 0.8, k(0.07), k(0.076), 0, 0.004]], shade(wear.trim, 0.78), METAL, iT, { at: hip, segs: 16, open: 0, both: false });
    sc.ball([hip[0], hip[1] - T, hip[2] + 0.022], [k(0.06), 0.058, k(0.056)], wear.trim, METAL, iS);
    sc.loft([[-T - H * 0.12, k(0.063), k(0.068)], [-T - H * 0.35, k(0.07), k(0.078), 0, -0.008], [-T - H * 0.9, k(0.05), k(0.056)]], shade(wear.trim, 0.9), METAL, iS, { at: hip, segs: 16 });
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
  c.sc.box([at[0], at[1] - 0.055, at[2] + 0.044], [0.08 * k, 0.014, 0.19], shade(paint, 0.45), LEATHER, iA);
}

// ---- cabeça -------------------------------------------------------------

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
      if (race.face === "skull") x -= Math.sign(nx) * cheek * 0.012 * R;
    } else z *= 1.02;
    return [o[0] + x, cy + y, o[2] + z + 0.008];
  };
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
  const P = (x: number, y: number, z: number): Vec3 => [o[0] + x * R, cy + y * R, o[2] + z * R];
  const dark = 0x1a1210;
  const lip = shade(skin, 0.66);
  if (race.face === "human" || race.face === "tusk" || race.face === "goblin") {
    const big = race.face === "goblin" ? 2.2 : race.face === "tusk" ? 1.35 : 1;
    sc.tube([P(0, 0.018, 0.106), P(0, -0.006, 0.12 + 0.006 * big), P(0, -0.028, 0.12 + 0.016 * big), P(0, -0.036, 0.112)], [0.007 * R, 0.0095 * R * Math.sqrt(big), 0.0135 * R * Math.sqrt(big), 0.006 * R], skinPaint(c), c.skinS, ID.head, { segs: 8 });
    const wm = race.face === "goblin" ? 0.042 : 0.026;
    sc.tube([P(-wm, -0.066, 0.098), P(0, -0.07 - (race.face === "goblin" ? 0.006 : 0), 0.117), P(wm, -0.066, 0.098)], [0.002 * R, 0.0062 * R, 0.002 * R], lip, SKIN, ID.head, { segs: 6 });
    sc.tube([P(-wm * 0.8, -0.0765, 0.1), P(0, -0.081, 0.115), P(wm * 0.8, -0.0765, 0.1)], [0.002 * R, 0.0066 * R, 0.002 * R], shade(skin, 0.76), SKIN, ID.head, { segs: 6 });
    if (race.face === "tusk") for (const s of [-1, 1]) sc.tube([P(s * 0.03, -0.082, 0.105), P(s * 0.037, -0.062, 0.122), P(s * 0.034, -0.034, 0.122)], [0.0085 * R, 0.007 * R, 0.0012], 0xe8dcc0, BONE, ID.head, { segs: 7 });
    if (race.face === "goblin") for (const s of [-1, 1]) sc.cone(P(s * 0.022, -0.074, 0.111), 0.004, 0.014, 0xe8dcc0, BONE, ID.head);
  } else if (race.face === "skull") {
    sc.cone(P(0, -0.034, 0.112), 0.012 * R, 0.026 * R, dark, SKIN, ID.head, [0, 0, 0], 0.4);
    for (let i = -3; i <= 3; i++) {
      sc.box(P(i * 0.0092, -0.068, 0.105 - Math.abs(i) * 0.0034), [0.0074 * R, 0.013 * R, 0.008], 0xe8e0c8, BONE, ID.head);
      sc.box(P(i * 0.0086, -0.083, 0.102 - Math.abs(i) * 0.0036), [0.0068 * R, 0.012 * R, 0.008], 0xd8d0b4, BONE, ID.head);
    }
    sc.tube([P(-0.034, -0.0755, 0.09), P(0, -0.0755, 0.108), P(0.034, -0.0755, 0.09)], [0.002, 0.003, 0.002], dark, SKIN, ID.head);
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
      sc.ball([x, y, z - 0.004], [0.022 * R, 0.022 * R, 0.013], 0x0c0a0a, SKIN, ID.head);
      sc.ball([x, y, z + 0.007], 0.0085 * R, iris, GLOW, ID.lids);
      continue;
    }
    const white = race.pat === PAT.fur || race.pat === PAT.scales ? blend(iris, 0x1a1410, 0.4) : g > 0.85 ? blend(iris, 0x000000, 0.55) : 0xf2ece4;
    sc.ball([x, y, z], [0.0215 * R, 0.0148 * R, 0.0125 * R], white, [0.25, 0, 0.08, 0], ID.lids, [0, s * 0.28, 0]);
    sc.ball([x - s * 0.0015, y, z + 0.0082 * R], [0.0098 * R, 0.0112 * R, 0.0055 * R], iris, [0.2, 0, 0.15 + g * 1.3, 0], ID.lids);
    if (g < 0.95) sc.ball([x - s * 0.0015, y, z + 0.0118 * R], [race.face === "cat" || race.face === "drake" ? 0.0026 : 0.0048 * R, 0.0062 * R, 0.0032], 0x08060a, [0.15, 0, 0, 0], ID.lids);
    sc.ball([x + 0.004, y + 0.0045 * R, z + 0.0142 * R], 0.0019 * R, 0xffffff, [0.3, 0, 0.8, 0], ID.lids, [0, 0, 0], true);
    // Pálpebra de cima, sempre da cor da pele, e sobrancelha.
    sc.tube([[x - 0.021 * R, y + 0.0055 * R, z + 0.003], [x, y + 0.0155 * R, z + 0.0105 * R], [x + 0.021 * R, y + 0.0055 * R, z + 0.003]], [0.0028 * R, 0.0052 * R, 0.0028 * R], shade(c.skin, 0.72), SKIN, ID.head, { segs: 6 });
    if (race.mane === "hair") sc.tube([[x - s * 0.02 * R, y + 0.0265 * R, z + 0.009], [x, y + 0.0315 * R, z + 0.0125], [x + s * 0.024 * R, y + 0.0255 * R, z + 0.001]], [0.0044 * R, 0.0052 * R, 0.0018 * R], shade(c.hair, 0.8), HAIR, ID.head, { segs: 6 });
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

function muzzle(c: Ctx, P: Place, R: number, skin: number) {
  const { sc, race } = c;
  const dark = 0x1c1412;
  const pale = blend(skin, 0xf4ead8, race.pat === PAT.fur ? 0.5 : 0.2);
  const f = race.face;
  if (f === "beak") {
    const beak = 0xd8a03a;
    sc.tube([P(0, -0.004, 0.09), P(0, -0.008, 0.145), P(0, -0.03, 0.182), P(0, -0.062, 0.186)], [0.036 * R, 0.026 * R, 0.014 * R, 0.002], beak, BONE, ID.head, { segs: 10 });
    sc.tube([P(0, -0.04, 0.09), P(0, -0.044, 0.13), P(0, -0.05, 0.162)], [0.026 * R, 0.017 * R, 0.003], shade(beak, 0.75), BONE, ID.head, { segs: 8 });
    return;
  }
  const len = f === "cat" ? 0.142 : f === "wolf" ? 0.198 : f === "bull" ? 0.186 : 0.2;
  const tip = f === "bull" ? 0.05 : f === "cat" ? 0.026 : f === "wolf" ? 0.025 : 0.032;
  const top: Paint = c.race.pat === PAT.fur ? (x, y, _z, out) => out.set(skin).lerp(new THREE.Color(pale), S(Math.abs(x - c.rest.head[0]), 0.008, 0.03) * (y < c.rest.head[1] + 0.09 * R ? 1 : 0.4)) : skin;
  sc.tube([P(0, -0.012, 0.055), P(0, -0.022, 0.1), P(0, -0.034, (len + 0.1) / 2), P(0, -0.04, len)], [0.052 * R, 0.044 * R, (tip + 0.008) * R, tip * R], top, c.skinS, ID.head, { segs: 14, flat: f === "drake" ? 0.8 : 0.92 });
  sc.ball(P(0, -0.04, len), [tip * R, tip * 0.9 * R, 0.012], top, c.skinS, ID.head);
  sc.tube([P(0, -0.062, 0.05), P(0, -0.07, 0.1), P(0, -0.07, len - 0.012)], [0.034 * R, 0.028 * R, (tip * 0.72) * R], pale, c.skinS, ID.head, { segs: 10, flat: 0.7 });
  if (f === "cat" || f === "wolf") {
    sc.ball(P(0, -0.03, len + 0.012), [0.015 * R, 0.0105 * R, 0.01], f === "cat" ? 0xa86a60 : dark, [0.25, 0, 0, 0], ID.head);
    for (const s of [-1, 1]) {
      sc.cone(P(s * 0.016, -0.062, len - 0.012), 0.0045, 0.02, 0xf0e8d8, BONE, ID.head, [Math.PI, 0, 0]);
      if (f === "cat") for (let i = 0; i < 3; i++) sc.tube([P(s * 0.02, -0.044 - i * 0.006, len - 0.01), P(s * 0.075, -0.036 - i * 0.014, len - 0.02), P(s * 0.11, -0.04 - i * 0.022, len - 0.045)], [0.0012, 0.0009, 0.0004], 0xf0ece4, SKIN, ID.head, { segs: 3, steps: 2 });
    }
  } else {
    for (const s of [-1, 1]) sc.ball(P(s * (f === "bull" ? 0.024 : 0.014), -0.03, len + (f === "bull" ? 0.008 : 0.006)), [0.008 * R, 0.0065 * R, 0.006], dark, SKIN, ID.head);
    if (f === "bull") sc.ring(P(0, -0.056, len + 0.012), [0.017, 0.017, 0.016], 0xd9b04a, METAL, ID.head);
    else {
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) sc.cone(P(s * (0.026 - i * 0.002), -0.056, 0.115 + i * 0.024), 0.0035, 0.012, 0xf0e8d8, BONE, ID.head, [Math.PI, 0, 0]);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) sc.cone(P(s * (0.07 + i * 0.012), -0.04 - i * 0.018, 0.045 - i * 0.02), 0.012, 0.05, shade(skin, 0.7), c.skinS, ID.head, [-1.2, 0, -s * 1.1]);
    }
  }
}

function ears(c: Ctx, P: Place, R: number) {
  const { sc, race, skin, skinS } = c;
  const inner = blend(skin, 0xb05a4a, 0.45);
  for (const s of [-1, 1]) {
    switch (race.ears) {
      case "round":
        sc.ball(P(s * 0.1, -0.002, -0.004), [0.011 * R, 0.026 * R, 0.017 * R], skin, skinS, ID.head, [0.12, -s * 0.35, 0]);
        sc.ball(P(s * 0.108, -0.001, 0.001), [0.006 * R, 0.016 * R, 0.009 * R], inner, skinS, ID.head, [0.12, -s * 0.35, 0]);
        break;
      case "elf":
        sc.tube([P(s * 0.092, -0.014, 0.004), P(s * 0.115, 0.018, -0.02), P(s * 0.142, 0.062, -0.058)], [0.02 * R, 0.017 * R, 0.0015], skin, skinS, ID.head, { flat: 0.42 });
        sc.tube([P(s * 0.1, -0.006, 0.008), P(s * 0.118, 0.02, -0.014), P(s * 0.134, 0.046, -0.04)], [0.009 * R, 0.0075 * R, 0.001], inner, skinS, ID.head, { flat: 0.42 });
        break;
      case "goblin":
        sc.tube([P(s * 0.09, -0.004, 0), P(s * 0.15, 0.022, -0.018), P(s * 0.235, 0.028, -0.055)], [0.03 * R, 0.032 * R, 0.001], skin, skinS, ID.head, { flat: 0.3 });
        sc.tube([P(s * 0.1, 0, 0.007), P(s * 0.15, 0.022, -0.009), P(s * 0.2, 0.026, -0.036)], [0.016 * R, 0.018 * R, 0.001], inner, skinS, ID.head, { flat: 0.3 });
        sc.ring(P(s * 0.17, -0.004, -0.024), 0.011, c.wear.trim, METAL, ID.head);
        break;
      case "cat":
      case "wolf": {
        const h = race.ears === "cat" ? 0.075 : 0.095;
        sc.cone(P(s * 0.058, 0.098, -0.012), 0.034 * R, h * R, skin, skinS, ID.head, [-0.15, 0, -s * 0.32], 0.5);
        sc.cone(P(s * 0.059, 0.102, 0.001), 0.021 * R, h * 0.74 * R, inner, FUR, ID.head, [-0.12, 0, -s * 0.32], 0.4);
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

  if (race.mane === "none") return;
  if (race.mane !== "hair") {
    if (covered) return;
    const tall = [0.6, 1, 1.45, 1][look.hair % 4];
    const lanes = look.hair % 4 === 3 ? [-0.035, 0.035] : [0];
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
        else for (const s of [-1.6, -0.6, 0.6, 1.6]) sc.ball(P(lane + s * 0.034 * (1 - i * 0.03), y * 1.02 + 0.012 * tall + noise(i * 7 + s) * 0.02 * tall, z), [0.021 * R, 0.009 * R, 0.034 * R * Math.sqrt(tall)], (_x, _y, _z, out) => out.set(col).multiplyScalar(0.7 + noise(i * 3 + s * 5) * 0.6), CLOTH, ID.head, [tilt * 0.6, noise(i + s) * 3, s * 0.4], true);
      }
    }
    return;
  }

  const style = look.hair % 12;
  const long = style === 3 || style === 4 || style === 11;
  if (covered) {
    // Capuz ou elmo: só aparece o que sai por baixo.
    if (long) for (let i = -2; i <= 2; i++) lock(P(i * 0.03, -0.05, -0.085), P(i * 0.036, -0.16, -0.11), P(i * 0.04, -0.27 - noise(i) * 0.04, -0.1), 0.024, strand);
    return;
  }
  const scalp: Paint = (_x, _y, _z, out) => out.set(col).lerp(new THREE.Color(c.skin), 0.4);
  if (style === 0) return cap(1.018, 0.98, 1.95, scalp);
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
  const fringe = style === 9 ? 0 : style === 7 || style === 4 ? 3 : 7;
  for (let i = 0; i < fringe; i++) {
    const a = ((i + 0.5) / fringe - 0.5) * 1.9;
    const j = noise(i * 5.3 + style);
    lock(P(Math.sin(a) * 0.082, 0.098, Math.cos(a) * 0.075), P(Math.sin(a) * 0.1, 0.074, Math.cos(a) * 0.108), P(Math.sin(a + 0.25) * 0.105, 0.036 - j * 0.02, Math.cos(a + 0.25) * 0.112), 0.019 * R);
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
    const n = Math.round(cv.getLength() / (r * 1.15));
    for (let i = 0; i <= n; i++) {
      const p = cv.getPoint(i / n);
      const k = 1 - (i / n) * 0.45;
      sc.ball([p.x + (i % 2 ? r : -r) * 0.32, p.y, p.z], [r * k, r * 0.92 * k, r * 0.85 * k], shadeAt, HAIR, w, [0, 0, i % 2 ? 0.6 : -0.6], true);
    }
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
  if (style === 11) braid([P(0, 0.03, -0.115), P(0, -0.05, -0.15), P(0, -0.18, -0.15), P(0.02, -0.34, -0.14)], 0.028, tailW);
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
    sc.tube([P(s * 0.092, -0.03 - mid * 0.046, k * 0.088 + 0.008), P(s * 0.088, -0.082 - mid * 0.03, k * 0.1 + 0.012), P(s * 0.06, -0.105 - mid * (0.02 + drop), k * 0.088 + 0.012)], [0.02 * R, 0.022 * R, 0.002], paint, HAIR, chinW, { segs: 6 });
  }
  if (look.beard === 4) for (const s of [-1, 0, 1]) {
    for (let i = 0; i < 6; i++) sc.ball(P(s * 0.034, -0.13 - i * 0.02, 0.1 - Math.abs(s) * 0.012), [0.0125 - i * 0.001, 0.012, 0.0115], paint, HAIR, chinW, [0, 0, i % 2 ? 0.6 : -0.6], true);
    sc.cyl(P(s * 0.034, -0.25, 0.1 - Math.abs(s) * 0.012), 0.0095, 0.018, c.wear.trim, METAL, chinW);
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
      sc.ring(P(0, 0.045, 0.004), [0.117 * R, 0.132 * R, 0.06], shade(base, 0.7), METAL, ID.head, [Math.PI / 2 - 0.1, 0, 0]);
      if (kind !== "kabuto" && c.race.face !== "beak") sc.box(P(0, 0.012, 0.133), [0.014, 0.075 * R, 0.01], shade(base, 0.8), METAL, ID.head, [0.08, 0, 0]);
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
        for (const s of [-1, 1]) sc.tube([P(s * 0.012, 0.07, 0.137), P(s * 0.06, 0.13, 0.15), P(s * 0.075, 0.22, 0.135)], [0.009, 0.012, 0.001], 0xe0b84a, METAL, ID.head, { flat: 0.3 });
        sc.ball(P(0, 0.07, 0.138), 0.014, 0xe0b84a, METAL, ID.head);
      }
      break;
    }
    case "greathelm": {
      const m = shade(steel, 0.8);
      sc.loft([[0.155, 0.02, 0.02], [0.148, 0.07 * R, 0.08 * R], [0.1, 0.112 * R, 0.128 * R], [0.02, 0.12 * R, 0.139 * R], [-0.09, 0.11 * R, 0.136 * R], [-0.125, 0.098 * R, 0.12 * R]], m, METAL, ID.head, { at: [o[0], cy, o[2] + 0.004], segs: 24, both: true });
      if (c.race.face === "human" || c.race.face === "skull" || c.race.face === "mask" || c.race.face === "goblin" || c.race.face === "tusk") {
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
      brim(0.066, 0.1 * R, 0.235, (a) => Math.sin(a * 2 + 0.6) * 0.022 - 0.012, cloth, CLOTH);
      sc.tube([P(0, 0.06, 0), P(0, 0.16, -0.004), P(0.012, 0.27, -0.03), P(0.04, 0.33, -0.1)], [0.112 * R, 0.08 * R, 0.042 * R, 0.002], cloth, CLOTH, ID.head, { segs: 16, steps: 5 });
      sc.ring(P(0, 0.084, 0), [0.11 * R, 0.11 * R, 0.09], wear.trim, LEATHER, ID.head, [Math.PI / 2, 0, 0]);
      sc.box(P(0, 0.086, 0.113), [0.034, 0.034, 0.012], shade(wear.trim, 1.2), METAL, ID.head);
      break;
    case "mask":
      if (cls.id === "xama") {
        sc.loft([[0.16, 0.05, 0.01], [0.09, 0.105 * R, 0.022], [0, 0.112 * R, 0.03], [-0.1, 0.074 * R, 0.02], [-0.135, 0.03, 0.01]], shade(wear.trim, 0.9), [0.9, 0, 0, PAT.bark], ID.head, { at: P(0, 0, 0.112), segs: 18 });
        for (const s of [-1, 1]) {
          sc.ball(P(s * 0.04, 0.014, 0.142), [0.021, 0.013, 0.01], 0x14100c, CLOTH, ID.head, [0, 0, s * 0.3]);
          sc.ball(P(s * 0.04, 0.014, 0.15), 0.006, cls.hue, GLOW, ID.head);
          for (let i = 0; i < 3; i++) sc.cone(P(s * (0.03 + i * 0.03), 0.135 - i * 0.02, 0.1), 0.014, 0.16 - i * 0.03, i % 2 ? 0xb03a2a : 0xf0e6d0, FUR, ID.head, [-0.25, 0, -s * (0.15 + i * 0.28)], 0.3);
        }
        for (let i = -2; i <= 2; i++) sc.box(P(i * 0.016, -0.066, 0.137), [0.01, 0.022, 0.01], 0xf0e6d0, BONE, ID.head);
      } else {
        shell(1.14, 1.0, 2.3, cloth, CLOTH);
        if (c.race.face === "human" || c.race.face === "goblin" || c.race.face === "tusk" || c.race.face === "skull" || c.race.face === "mask") sc.loft([[-0.005, 0.107 * R, 0.13 * R], [-0.05, 0.1 * R, 0.134 * R], [-0.1, 0.078 * R, 0.115 * R], [-0.135, 0.062, 0.08]], shade(cloth, 0.8), CLOTH, ID.head, { at: [o[0], cy, o[2] + 0.002], segs: 24, both: true });
        sc.box(P(0, 0.062, 0.126), [0.09, 0.034, 0.014], steel, METAL, ID.head, [-0.2, 0, 0]);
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
      sc.ring(P(0, 0.062, 0.004), [0.108 * R, 0.122 * R, 0.07], shade(wear.second, 0.8), LEATHER, ID.head, [Math.PI / 2 - 0.1, 0, 0]);
      for (const s of [-1, 1]) {
        sc.cyl(P(s * 0.038, 0.068, 0.12), 0.031 * R, 0.03, steel, METAL, ID.head, [Math.PI / 2 - 0.2, 0, 0]);
        sc.cyl(P(s * 0.038, 0.071, 0.134), 0.024 * R, 0.008, cls.hue, [0.1, 0.1, 0.55, 0], ID.head, [Math.PI / 2 - 0.2, 0, 0]);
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
    case "tricorn":
      brim(0.066, 0.1 * R, 0.19, (a) => 0.05 + Math.cos(a * 3) * -0.045, cloth, LEATHER);
      sc.loft([[0.055, 0.106 * R, 0.118 * R], [0.12, 0.1 * R, 0.11 * R], [0.155, 0.07 * R, 0.078 * R], [0.162, 0.01, 0.01]], cloth, LEATHER, ID.head, { at: [o[0], cy, o[2]], segs: 22 });
      sc.ring(P(0, 0.078, 0.002), [0.108 * R, 0.12 * R, 0.06], wear.trim, METAL, ID.head, [Math.PI / 2, 0, 0]);
      sc.tube([P(0.1, 0.08, 0.02), P(0.15, 0.17, -0.03), P(0.13, 0.22, -0.14)], [0.006, 0.022, 0.001], cls.id === "duelista" ? 0xf4eedf : 0xb03a2a, FUR, ID.head, { flat: 0.3, steps: 5 });
      hairBit(c, P, R);
      break;
    case "beret":
      hairBit(c, P, R);
      sc.ball(P(-0.03, 0.115, -0.01), [0.142, 0.046, 0.138], wear.second, CLOTH, ID.head, [0, 0, 0.28]);
      sc.ring(P(0, 0.082, 0), [0.106 * R, 0.118 * R, 0.07], shade(wear.second, 0.7), CLOTH, ID.head, [Math.PI / 2, 0.12, 0]);
      sc.tube([P(0.07, 0.11, 0.06), P(0.13, 0.2, 0.0), P(0.12, 0.26, -0.11)], [0.006, 0.02, 0.001], cls.hue, FUR, ID.head, { flat: 0.3, steps: 5 });
      break;
    default: {
      hairBit(c, P, R);
      sc.ring(P(0, 0.054, 0.002), [0.105 * R, 0.118 * R, 0.045], steel, METAL, ID.head, [Math.PI / 2 - 0.14, 0, 0]);
      sc.crystal(P(0, 0.054, 0.121), 0.013, 0.05, cls.hue, [0.15, 0, 0.9, 0], ID.head, [-0.15, 0, 0]);
      for (const s of [-1, 1]) sc.crystal(P(s * 0.05, 0.058, 0.106), 0.008, 0.03, cls.hue, [0.15, 0, 0.7, 0], ID.head, [-0.15, 0, -s * 0.3]);
    }
  }
}

/** Peças abertas em cima deixam ver o cabelo. */
function hairBit(c: Ctx, P: Place, R: number) {
  if (c.race.mane !== "hair") return;
  const paint: Paint = (x, _y, z, out) => out.set(c.hair).multiplyScalar(0.72 + noise(Math.round(Math.atan2(x, z) * 9)) * 0.42);
  c.sc.ball(P(0, 0.034, -0.012), [0.107 * R, 0.112 * R, 0.112 * R], paint, HAIR, ID.head);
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
  // Cinto com fivela, em todos.
  const beltY = 0.085;
  sc.loft([[beltY - 0.022, at2(beltY)[0] + 0.018, at2(beltY)[1] + 0.018, 0, at2(beltY)[2]], [beltY + 0.022, at2(beltY)[0] + 0.018, at2(beltY)[1] + 0.018, 0, at2(beltY)[2]]], kit === "robe" || kit === "wrap" ? wear.trim : shade(wear.second, 0.6), kit === "robe" || kit === "wrap" ? CLOTH : LEATHER, W, { at, segs: 28, steps: 2, both: true });
  const front = at2(beltY)[1] + at2(beltY)[2] + 0.024;
  sc.box([0, at[1] + beltY, front], [0.052, 0.046, 0.014], wear.trim, METAL, ID.waist);
  sc.box([0, at[1] + beltY, front + 0.005], [0.03, 0.024, 0.012], shade(wear.second, 0.4), LEATHER, ID.waist);

  if (kit === "plate") {
    sc.loft(shellRings(0.11, 0.42, 0.018, 8), (_x, y, _z, o) => o.set(y > at[1] + 0.385 || y < at[1] + 0.135 ? wear.trim : shade(blend(wear.trim, wear.main, 0.22), 0.88)), METAL, W, {
      at, segs: 30, steps: 3,
      bump: (y, a) => Math.max(0, Math.cos(a)) ** 14 * 0.014 + Math.max(0, Math.cos(a)) * Math.exp(-(((y - 0.31) / 0.06) ** 2)) * 0.014,
    });
    sc.ring([0, at[1] + 0.44, -0.008], [0.092, 0.084, 0.13], wear.trim, METAL, ID.spine, [Math.PI / 2, 0, 0]);
    sc.ball([0, at[1] + 0.315, at2(0.315)[1] + 0.036], [0.026, 0.03, 0.012], cls.hue, SHINE, ID.spine);
    // Saiote de placas em camadas.
    for (let i = 0; i < 3; i++) skirt(0.1 + i * 0.065, 0.045 + i * 0.018, i % 2 ? shade(wear.trim, 0.65) : shade(wear.trim, 0.82), METAL, { top: 0.05 - i * 0.05, grow: 0.022 - i * 0.002, frill: 0.2 });
    cloth(c, 0.44, wear.main, wear.trim);
  } else if (kit === "mail") {
    sc.loft(shellRings(0.12, 0.42, 0.013, 8), shade(blend(wear.trim, 0x6a6a70, 0.6), 0.75), MAILS, W, { at, segs: 28, steps: 3 });
    sc.loft(shellRings(0.13, 0.36, 0.019, 6), wear.main, LEATHER, W, { at, segs: 28, steps: 3, open: 0.0 });
    for (const s of [-1, 1]) sc.tube([[s * 0.1, at[1] + 0.42, 0.05], [s * 0.05, at[1] + 0.3, at2(0.3)[1] + 0.03], [0, at[1] + 0.19, at2(0.19)[1] + 0.026]], [0.012, 0.012, 0.012], wear.trim, METAL, W, { flat: 0.35 });
    skirt(0.26, 0.05, shade(blend(wear.trim, 0x6a6a70, 0.6), 0.7), MAILS);
    skirt(0.36, 0.07, wear.main, CLOTH, { open: 1.5, grow: 0.022 });
    cloth(c, 0.4, wear.second, wear.trim);
  } else if (kit === "leather") {
    sc.loft(shellRings(0.11, 0.41, 0.014, 8), wear.main, LEATHER, W, { at, segs: 28, steps: 3, bump: (y, a) => (Math.abs(Math.sin(y * 60)) < 0.12 ? -0.003 : 0) + (Math.abs(a - Math.PI) > Math.PI - 0.06 ? -0.008 : 0) });
    for (let i = 0; i < 4; i++) sc.box([0, at[1] + 0.17 + i * 0.055, at2(0.17 + i * 0.055)[1] + at2(0.17 + i * 0.055)[2] + 0.018], [0.05, 0.007, 0.008], wear.trim, METAL, W, [0, 0, i % 2 ? 0.35 : -0.35]);
    strap(c, 1, shade(wear.second, 0.8));
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7 - 0.5) * 5.2;
      const x = Math.sin(a) * (at2(-0.03)[0] + 0.024);
      const z = Math.cos(a) * (at2(-0.03)[1] + 0.024);
      sc.box([x, at[1] - 0.06, z], [0.074, 0.2, 0.012], i % 2 ? wear.main : shade(wear.main, 0.8), LEATHER, skirtW(c, 0.05, 0.2), [0.12 * Math.cos(a), a, 0]);
    }
  } else if (kit === "robe") {
    skirt(d.thigh + d.shin * 0.82, 0.12, (_x, y, _z, o) => o.set(y < at[1] - d.thigh - d.shin * 0.74 ? wear.trim : wear.main), CLOTH, { top: 0.09 });
    skirt(d.thigh + d.shin * 0.45, 0.13, shade(wear.second, 1.1), CLOTH, { top: 0.08, open: 2.2, grow: 0.024 });
    sc.loft(shellRings(0.13, 0.42, 0.012, 7), wear.main, CLOTH, W, { at, segs: 28, steps: 3 });
    // Estola cruzada.
    for (const s of [-1, 1]) sc.tube([[s * 0.085, at[1] + 0.44, -0.03], [s * 0.088, at[1] + 0.38, 0.07], [s * 0.05, at[1] + 0.27, at2(0.27)[1] + 0.024], [s * 0.03, at[1] + 0.12, at2(0.12)[1] + 0.03]], [0.026, 0.026, 0.026, 0.024], wear.second, CLOTH, W, { flat: 0.25, steps: 4 });
    cloth(c, d.thigh + d.shin * 0.5, wear.second, wear.trim, 0.8);
  } else if (kit === "wrap") {
    // Faixa no peito e pontas soltas no quadril.
    sc.loft(shellRings(0.24, 0.37, 0.009, 5), wear.main, CLOTH, W, { at, segs: 28, steps: 3, bump: (y) => Math.sin(y * 190) * 0.002 });
    sc.loft(shellRings(0.03, 0.16, 0.013, 5), wear.trim, CLOTH, W, { at, segs: 28, steps: 3, bump: (y) => Math.sin(y * 150) * 0.003 });
    sc.tube([[-0.13, at[1] + 0.41, -0.04], [-0.07, at[1] + 0.38, 0.08], [0.03, at[1] + 0.26, at2(0.26)[1] + 0.018], [0.11, at[1] + 0.13, 0.05]], [0.03, 0.036, 0.034, 0.03], wear.main, CLOTH, W, { flat: 0.22, steps: 4 });
    skirt(0.2, 0.05, wear.second, CLOTH, { open: 0.8 });
    cloth(c, 0.46, wear.main, wear.trim, 0.8);
  } else if (kit === "coat") {
    sc.loft(shellRings(0.1, 0.42, 0.018, 8), wear.main, LEATHER, W, { at, segs: 30, steps: 3, open: 0.75, both: true });
    sc.loft(shellRings(0.12, 0.4, 0.008, 6), wear.second, CLOTH, W, { at, segs: 24, steps: 3 });
    for (const s of [-1, 1]) {
      sc.tube([[s * 0.075, at[1] + 0.44, 0.02], [s * 0.082, at[1] + 0.36, at2(0.36)[1] + 0.014], [s * 0.05, at[1] + 0.2, at2(0.2)[1] + 0.022]], [0.02, 0.034, 0.012], shade(wear.trim, 0.75), CLOTH, W, { flat: 0.22, steps: 4 });
      for (let i = 0; i < 3; i++) sc.ball([s * 0.03, at[1] + 0.15 + i * 0.05, at2(0.15 + i * 0.05)[1] + at2(0.15 + i * 0.05)[2] + 0.014], 0.0085, wear.trim, METAL, W, [0, 0, 0], true);
    }
    skirt(d.thigh * 1.18, 0.1, (_x, y, _z, o) => o.set(y < at[1] - d.thigh * 1.1 ? shade(wear.trim, 0.8) : wear.main), LEATHER, { open: 0.95, grow: 0.022 });
  } else {
    // Pele de bicho: tanga, tiras e manto no ombro.
    skirt(0.27, 0.05, wear.main, FUR, { frill: 1.6 });
    skirt(0.15, 0.05, shade(wear.second, 1.2), LEATHER, { grow: 0.024, open: 0.4 });
    cloth(c, 0.42, wear.second, wear.trim);
    strap(c, 1, shade(wear.second, 0.75));
    strap(c, -1, shade(wear.second, 0.75));
    if (c.look.frame) sc.loft(shellRings(0.23, 0.36, 0.01, 5), wear.main, LEATHER, W, { at, segs: 26, steps: 3 });
    sc.ring([0, at[1] + 0.315, at2(0.3)[1] + 0.024], 0.03, wear.trim, METAL, ID.spine);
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
        return [x, at[1] + 0.07 - t * len - (q === 2 && r === 9 ? 0.03 : 0), s * (0.128 * (0.45 + c.d.bulk * 0.55) + 0.024 + t * 0.055 - Math.abs(x) * 0.15 + Math.sin(q * 2 + t * 4) * 0.004)];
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
    const big = kind === "big" ? 1.22 : kind === "spiked" ? 1.12 : kind === "fur" ? 1.1 : 0.86;
    if (kind === "fur") {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = p[0] + Math.sin(a) * 0.055 * b;
        const z = p[2] + Math.cos(a) * 0.066 * b;
        sc.cone([x, p[1] + 0.05, z], 0.034 * b, 0.12 + noise(k * 3 + s) * 0.05, (_x, y, _z, o) => o.set(blend(wear.trim, wear.main, 0.35)).multiplyScalar(0.7 + S(y, p[1] - 0.06, p[1] + 0.05) * 0.5), FUR, w, [Math.cos(a) * 2.1, 0, -Math.sin(a) * 2.1]);
      }
      sc.ball([p[0] - s * 0.01, p[1] + 0.045, p[2]], [0.078 * b, 0.046, 0.086 * b], blend(wear.trim, wear.main, 0.35), FUR, w);
      continue;
    }
    const metal = kind === "small" && (wear.kit === "leather" || wear.kit === "robe" || wear.kit === "coat");
    const col = metal ? shade(wear.second, 1.2) : shade(wear.trim, 0.95);
    const surf = metal ? LEATHER : METAL;
    const n = kind === "small" ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const drop = k * 0.045;
      sc.grid(
        7,
        18,
        (r, q) => {
          const a = (q / 18) * Math.PI * 2;
          const th = (r / 6) * 1.5;
          const rx = (0.086 - k * 0.006) * b * big;
          return [p[0] + s * 0.012 + Math.sin(th) * Math.sin(a) * rx * 1.02, p[1] + 0.012 - drop + Math.cos(th) * 0.062 * big, p[2] + Math.sin(th) * Math.cos(a) * rx * 1.12];
        },
        true,
        (_x, y, _z, o) => o.set(y < p[1] + 0.026 - drop ? wear.trim : col).multiplyScalar(1 - k * 0.12),
        surf,
        w,
        true,
      );
    }
    if (kind === "spiked") for (let k = 0; k < 3; k++) sc.cone([p[0] + s * (0.02 + k * 0.022), p[1] + 0.068 - k * 0.016, p[2]], 0.017, 0.085 - k * 0.012, cls.outfit.head === "circlet" ? cls.hue : 0xd8ceb4, cls.outfit.head === "circlet" ? SHINE : BONE, w, [0, 0, -s * (0.35 + k * 0.42)]);
    if (kind === "big") sc.ball([p[0] + s * 0.05 * b, p[1] + 0.035, p[2]], [0.018, 0.022, 0.022], cls.hue, SHINE, w);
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
      const q: Vec3 = [-0.05, sp + 0.13, back - 0.045];
      sc.cyl(q, 0.048, 0.34, shade(wear.second, 0.9), LEATHER, ID.spine, [0.1, 0, -0.42]);
      sc.ring([-0.118, sp + 0.28, back - 0.03], 0.048, wear.trim, METAL, ID.spine, [Math.PI / 2 + 0.1, -0.42, 0]);
      for (let i = 0; i < 6; i++) {
        const ox = Math.sin(i * 2.1) * 0.024;
        const oz = Math.cos(i * 2.1) * 0.024;
        sc.cyl([-0.137 + ox, sp + 0.33, back - 0.03 + oz], 0.0035, 0.14, 0xb89a6a, BONE, ID.spine, [0.1, 0, -0.42]);
        sc.box([-0.158 + ox, sp + 0.38, back - 0.026 + oz], [0.02, 0.05, 0.003], i % 2 ? 0xe8e0d0 : cls.hue, FUR, ID.spine, [0.1, i, -0.42]);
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
    case "potions":
      for (let i = 0; i < 5; i++) {
        const a = -1.9 + i * 0.42;
        const p: Vec3 = [Math.sin(a) * sideX, at[1] + 0.045, Math.cos(a) * 0.13 * b];
        const col = [0x9ae04a, 0xff8a3a, 0x6ac8ff, 0xe05ad0, 0xf0d050][i];
        sc.ball(p, [0.02, 0.026, 0.02], col, [0.15, 0, 0.5, 0], ID.hips);
        sc.cyl([p[0], p[1] + 0.032, p[2]], 0.0085, 0.022, 0xb89a6a, BONE, ID.hips);
      }
      sc.box([sideX * 0.9, at[1] + 0.02, -0.03], [0.05, 0.09, 0.085], shade(wear.second, 0.85), LEATHER, ID.hips);
      break;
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
    case "banner":
      sc.cyl([0.09 * b, sp + 0.3, back - 0.02], 0.009, 0.72, shade(wear.second, 0.8), LEATHER, ID.spine, [-0.08, 0, -0.1]);
      sc.grid(8, 6, (r, q) => [0.13 * b + 0.008 + (q / 5) * 0.19, sp + 0.63 - (r / 7) * 0.24 - (q / 5) * 0.012, back - 0.06 + Math.sin(q * 1.3) * 0.014], false, (_x, y, _z, o) => o.set(Math.abs(y - sp - 0.52) < 0.02 ? wear.trim : wear.main), CLOTH, ID.spine, true);
      sc.cone([0.13 * b, sp + 0.65, back - 0.05], 0.014, 0.06, wear.trim, METAL, ID.spine);
      break;
    default:
      break;
  }
}
