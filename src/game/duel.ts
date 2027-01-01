import { STRIKE_AT } from "./motion.ts";
import type { Gear } from "./gear";
import type { ClassDef, Weapon } from "./classes";
import type { Slot } from "./kit";
import type { AttackAim } from "./combat-aim";

export type Load = "leve" | "média" | "pesada";
export type Shield = "arma" | "broquel" | "escudo" | "torre";
export type Contact = "blade" | "crush" | "shot" | "area" | "tick";
export type Impact = { kind: Contact; dx: number; dz: number };
export type Roll = { dur: number; dist: number; safeFrom: number; safeTo: number; cost: number };
export type Swing = {
  aim: AttackAim;
  heavy: boolean;
  melee: boolean;
  repeat?: () => void;
};
export type Phase = "preparo" | "golpe" | "recuperação";
type Body = { x: number; z: number; yaw: number };
const parts: Record<Slot, number> = { elmo: 7, peitoral: 20, grevas: 13, botas: 7, escudo: 14 };
const weights: Partial<Record<Weapon, number>> = {
  greatsword: 23,
  greataxe: 24,
  hammer: 21,
  scythe: 17,
  lance: 16,
  trident: 15,
  sword: 12,
  runeblade: 14,
  hexblade: 13,
  katana: 10,
  rapier: 7,
  ninjato: 8,
  dagger: 5,
  fist: 3,
  pistol: 6,
  whip: 6,
  bow: 9,
  wand: 5,
  flask: 4,
};
export const ROLLS: Record<Load, Roll> = {
  leve: { dur: 0.5, dist: 5.1, safeFrom: 2 / 60, safeTo: 23 / 60, cost: 21 },
  média: { dur: 0.62, dist: 4.25, safeFrom: 3 / 60, safeTo: 19 / 60, cost: 25 },
  pesada: { dur: 0.84, dist: 3.05, safeFrom: 5 / 60, safeTo: 14 / 60, cost: 32 },
};
export const safeMillis = (band: Load) =>
  Math.round(1000 * (ROLLS[band].safeTo - ROLLS[band].safeFrom));
export const GUARDS: Record<Shield, { stability: number; leak: number; parry: number }> = {
  arma: { stability: 0.1, leak: 0.48, parry: 0 },
  broquel: { stability: 0.33, leak: 0.24, parry: 13 / 60 },
  escudo: { stability: 0.5, leak: 0.12, parry: 9 / 60 },
  torre: { stability: 0.68, leak: 0.04, parry: 0 },
};
export const PARRY_START = 3 / 60;
export const PARRY_COST = 6;
export const postureCap = (poise: number) => 32 + 68 * poise;
export const loadBand = (weight: number): Load =>
  weight < 30 ? "leve" : weight < 70 ? "média" : "pesada";

export function equipment(g: Gear, cls: Pick<ClassDef, "weapon" | "off">) {
  const w = g.weapons.find((v) => v.id === g.equipped);
  const weaponMass = Math.round(
    (weights[cls.weapon] ?? 9) *
      (w?.metal === "tungstenio"
        ? 1.55
        : w?.metal === "mitril"
          ? 0.7
          : w?.metal === "ferro"
            ? 1.18
            : 1),
  );
  const worn = g.kit.worn;
  const shield: Shield = g.kit.amulet
    ? "arma"
    : worn.escudo === "escudo_cobre"
      ? "broquel"
      : worn.escudo === "escudo_ferro"
        ? "torre"
        : worn.escudo === "escudo_mitril"
          ? "escudo"
          : cls.off === "tower"
            ? "torre"
            : cls.off === "shield"
              ? "escudo"
              : "arma";
  let armor = 0;
  for (const k of Object.keys(parts) as Slot[]) {
    const id = worn[k];
    if (id)
      armor += parts[k] * (id.endsWith("_ferro") ? 1.15 : id.endsWith("_mitril") ? 0.68 : 0.85);
  }
  if (!worn.escudo) armor += shield === "torre" ? 19 : shield === "escudo" ? 11 : 0;
  const weight = Math.round(weaponMass + armor + (g.kit.amulet ? 1 : 0));
  const band = loadBand(weight);
  return {
    weight,
    band,
    shield,
    weaponMass,
    poise: Math.round(30 + armor * 0.95 + weaponMass * 0.25),
    roll: ROLLS[band],
  };
}

// Intervalos semiabertos. O início é válido e o fim já pertence à fase seguinte.
export const inWindow = (t: number, start: number, end: number) =>
  t + 1e-8 >= start && t + 1e-8 < end;
export const safeRoll = (r: Roll, remaining: number) =>
  remaining > 0 && inWindow(r.dur - remaining, r.safeFrom, r.safeTo);
export const swingPhase = (u: number): Phase =>
  u < STRIKE_AT ? "preparo" : u < 0.6 ? "golpe" : "recuperação";
export const armored = (heavy: boolean, u: number) => heavy && inWindow(u, 0.32, 0.6);
export const actionCost = (base: number, charged: boolean, magic: boolean) =>
  Math.ceil(Math.max(magic ? 5 : 8, base * 1.45) * (charged ? 1.8 : 1));
export function recoveryDelay(cost: number, empty: boolean) {
  return empty ? 0.93 : cost >= 28 ? 0.76 : cost >= 16 ? 0.56 : 0.42;
}
export function front(yaw: number, dx: number, dz: number) {
  const n = Math.hypot(dx, dz);
  return n > 0.0001 ? (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / n : -1;
}
export function behind(p: Body, m: Body) {
  const x = m.x - p.x,
    z = m.z - p.z;
  return Math.hypot(x, z) <= 2.15 && front(p.yaw, x, z) >= 0.74 && front(m.yaw, -x, -z) <= -0.68;
}
export function guardHit(
  shield: Shield,
  kind: Contact,
  damage: number,
  hp: number,
  stamina: number,
) {
  const def = GUARDS[shield];
  const cost = Math.ceil(
    (14 + 110 * Math.min(0.6, damage / Math.max(1, hp))) *
      (1 - def.stability) *
      (kind === "crush" ? 1.65 : kind === "shot" ? 0.76 : 1),
  );
  const broken = stamina <= cost;
  return {
    cost,
    broken,
    damage: damage * (broken ? 0.74 : def.leak + (kind === "crush" ? 0.1 : 0)),
  };
}
// A guarda é mantida pelo botão. A aparada só é armada na borda da pressão.
export class Defense {
  strain = 0;
  rest = 0;
  stun = 0;
  broken = false;
  exhausted = false;
  guard = false;
  raised = 0;
  parry = 0;
  cooldown = 0;
  target = -1;
  riposte = 0;
  braced = false;
  tick(dt: number) {
    this.stun = Math.max(0, this.stun - dt);
    this.rest = Math.max(0, this.rest - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.riposte = Math.max(0, this.riposte - dt);
    if (!this.stun) this.broken = false;
    if (!this.riposte) this.target = -1;
    if (!this.rest) this.strain = Math.max(0, this.strain - dt * 32);
    if (this.guard) this.raised += dt;
  }
  lower() {
    this.guard = false;
    this.parry = this.raised = 0;
  }
  raise(shield: Shield, pressed: boolean, stamina: number) {
    if (this.stun || this.exhausted || stamina <= 0) return 0;
    this.guard = true;
    const span = GUARDS[shield].parry;
    if (!pressed || !span || this.cooldown > 0 || stamina <= PARRY_COST) return 0;
    this.raised = 0;
    this.parry = PARRY_START + span;
    this.cooldown = 0.58;
    return PARRY_COST;
  }
  get deflecting() {
    return this.guard && inWindow(this.raised, PARRY_START, this.parry);
  }
  stagger(broken: boolean) {
    this.lower();
    this.stun = broken ? 1.1 : 0.54;
    this.broken = broken;
    this.strain = 0;
    this.rest = 1.2;
    this.riposte = 0;
    this.target = -1;
    this.braced = false;
  }
  hit(points: number, cap: number, protectedSwing: boolean) {
    if (this.stun) return false;
    this.rest = 1.3;
    this.strain = Math.min(cap, this.strain + points);
    if (this.strain < cap) return false;
    if (protectedSwing) {
      this.braced = true;
      return false;
    }
    return true;
  }
}

type XYZ = { x: number; y: number; z: number };
// Interseção com o cilindro durante todo o passo, inclusive em tiros verticais.
export function shotContact(a: XYZ, b: XYZ, p: XYZ & { hurtHeight?: number }, radius: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  const x = a.x - p.x,
    z = a.z - p.z;
  let lo = 0,
    hi = 1;
  const low = p.y - 0.12,
    top = p.y + (p.hurtHeight ?? 1.8) + 0.12;
  if (Math.abs(dy) < 1e-8) {
    if (a.y < low || a.y > top) return false;
  } else {
    const u = (low - a.y) / dy,
      v = (top - a.y) / dy;
    lo = Math.max(0, Math.min(u, v));
    hi = Math.min(1, Math.max(u, v));
    if (lo > hi) return false;
  }
  const t = Math.max(lo, Math.min(hi, -(x * dx + z * dz) / Math.max(1e-10, dx * dx + dz * dz)));
  return (x + t * dx) ** 2 + (z + t * dz) ** 2 <= radius * radius;
}
