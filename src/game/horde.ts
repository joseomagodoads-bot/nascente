import { OWNER_EDITION } from "./developer";
import { bossReady, clearBossModels, prepareBoss, strikeTime } from "./boss-model";
import { NAUSEA_SECONDS } from "@/game/geysers";
import * as THREE from "three";
import type { Blow } from "@/game/titans";
import { Zs } from "./zone-shape";
import { BOSS_ULTIMATES, bossUltimate, choreograph, ultimateOf, type RiteId } from "./boss-ultimates";
import { bossShelters, eruptionAngle, formation, insideArena } from "./battlefield";
import { Encounters, type Mode } from "./hunts/encounters";
import { capacity, hunts, sourceOf, type Source, type Position } from "./hunts/rules";
import type { CoreBiomeId } from "./content";
import type { AudioBus } from "@/game/audio";
import {
  BOSSES, CAVE_SPAWNS, CLASSES, CORRUPTED, MAX_LEVEL, MONSTER_KINDS, RANKS, RANK_COLOR, SECRET_BOSSES, SPAWNS, STAGES, defOf, mobDmg, mobHp, rankIndex, rollLevel, rollRank, stageIndex,
  type BossDef, type MonsterDef, type Rank,
} from "@/game/bestiary";
import type { MobFx } from "@/game/combat";
import { HordeFx, Mark } from "@/game/horde-fx";
import type { Spectacle } from "./spectacle";
import { bake, clearKit, makeMonster, type MonsterRig } from "@/game/monster-kit";
import { findPath, flankGoal, lineOfSight, openGround, perceive, retreat, temperOf, type Temper } from "@/game/monster-mind";
import { poseCorrupted } from "./corrupted-bodies";
import { SWEEP_HALF, HIT_AT, type Corruption } from "./corruption";
import { poseMonster, type Anim } from "@/game/monster-pose";
import { postureCap, shotContact, type Impact } from "./duel";
import { ELEMENTS, type Ail, type Element, type Fx, type Move } from "@/game/moves";
import type { Save } from "@/game/save";
import type { World } from "@/game/world";
import { canSwim, daylight, habitat, habitatWeight, safeFloor } from "@/game/mob-habitat";
import { M } from "./blocks";
import { approach, flightOf, flightRoom, flyAcross, flyToY, steerHeight, type MobFlight } from "./mob-flight";

type Mind = "calmo" | "caca" | "busca" | "casa" | "fuga";

type Prey = Position & { mob: Mob | null; bait?: boolean };

type Act = {
  /** Posição travada ao fim da preparação de um disparo. */
  aim?: Position;
  /** Um gancho depende de acertar a corrente desta mesma sequência. */
  hooked?: boolean;
  mv: Move;
  t: number;
  wind: number;
  total: number;
  next: number;
  /** Trechos de animação: quando começa, quando bate. */
  segs: { from: number; hit: number; anim: Anim }[];
  basic: boolean;
};

export type Mob = {
  corruption?: Corruption;
  guard?: number;
  id: number;
  kind: string;
  name: string;
  rank: Rank;
  /** 1 a 10, dentro da classe. */
  level: number;
  team: "wild" | "ally";
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  max: number;
  alive: boolean;
  cd: number;
  slow: number;
  nauseaUntil?: number;
  stun: number;
  /** 0 a 1: quanto ignora atordoamento e empurrão. */
  poise: number;
  aggro: boolean;
  homeX: number;
  homeZ: number;
  hurt: number;
  dying: number;
  wait: number;
  ally: number;
  mesh: THREE.Group;
  rig: MonsterRig;
  /** Altura do corpo em escala 1. */
  crown: number;
  scale: number;
  gem: THREE.Mesh;
  /** Posição do passo anterior, para interpolar. */
  ox: number;
  oy: number;
  oz: number;
  lift: number;
  /** Altura a que um golpe do herói o jogou. */
  air?: number;
  face: number;
  phase: number;
  speed: number;
  age: number;

  boss: BossDef | null;
  def: MonsterDef;
  temper: Temper;
  mind: Mind;
  sees: boolean;
  /** Id positivo para criatura, -1 para o herói, -2 para a isca. */
  focus: number;
  senseT: number;
  /** Tempo restante da lembrança da agressão e da última posição acessível. */
  provoked: number;
  attacker: number;
  blocked: number;
  anchorX: number;
  anchorZ: number;
  restT: number;
  /** Onde viu ou ouviu o alvo pela última vez, e há quanto tempo. */
  lastX: number;
  lastZ: number;
  blind: number;
  /** Estados que o herói pôs nele; quem cuida é `combat.ts`. */
  fx?: MobFx;
  mindT: number;
  react: number;
  orbit: number;
  orbitT: number;
  wx: number;
  wz: number;
  path: { x: number; z: number }[];
  pathT: number;
  stuck: number;
  hopT: number;
  hopX: number;
  hopZ: number;
  dodgeCd: number;

  act: Act | null;
  after: number;
  lastAnim: Anim | null;
  lastSince: number;
  skillCd: number[];
  ultimateAt?: { time: number; used: boolean };
  pickT: number;
  combo: number;
  dashT: number;
  dashV: number;
  climb?: { x: number; y: number; z: number };
  leap: { t: number; full: number; x0: number; z0: number; x1: number; z1: number; h: number; from: number; toY?: number } | null;
  flight?: MobFlight;
  alt: number;
  oalt: number;
  soarT: number;
  soarH: number;
  under: number;
  sink: number;
  ghost: number;
  sweep: { t: number; full: number; yaw: number; arc: number } | null;

  wardT: number;
  wardDr: number;
  rageT: number;
  fury: boolean;
  revived: boolean;
  /** Dano acumulado contra a postura (boss). */
  strain: number;
  daze: number;
  asleep: number;
  phase2: boolean;
  /** Terceira forma, só dos bosses secretos. */
  phase3: boolean;
  shift: number;
  /** Voo em volta da arena. */
  circle: { t: number; full: number; a: number; r: number; h: number; laps: number } | null;
  pullT: number;
  pullF: number;
  gazeT: number;
  gazeM: number;
  gazeTick: number;
  bank: number;
  /** Altura livre onde nasceu: em caverna, ninguém atravessa o teto. */
  room: number;
  growT: number;
  cap: number;
  flash: number;
  grow: number;
  minion: boolean;
};

export type Zone = {
  /** Sincroniza o aviso com o próprio ataque, inclusive no quadro de criação. */
  gesture?: Act;
  contactAt?: number;
  source: Source;
  shape: Zs;
  owner: Mob;
  team: "wild" | "ally";
  x: number;
  y: number;
  z: number;
  yaw: number;
  r: number;
  arc: number;
  w: number;
  /** Tempo até valer, e quanto dura depois. */
  delay: number;
  full: number;
  dur: number;
  live: number;
  dmg: number;
  /** 0 = acerta uma vez; senão, de quanto em quanto tempo dói. */
  tick: number;
  next: number;
  hits: Set<number>;
  el: Element;
  show: number;
  /** 1 gruda em quem bate, 2 gruda no alvo, até faltar `lock` segundos. */
  follow: 0 | 1 | 2;
  landing?: boolean;
  /** Golpe de colosso: o impacto é desenhado do tamanho dele. */
  blow?: Blow;
  /** Orientação do aviso em relação à frente do atacante. */
  offset?: number;
  charge?: boolean;
  rite?: RiteId;
  lock: number;
  ahead: number;
  hold: number;
  puddle: boolean;
  soft: boolean;
  loud: boolean;
  ail: boolean;
  /** Giro por segundo, para feixes presos ao corpo. */
  turn: number;
  /** Muralha: rompe o chão no comprimento todo. */
  wall: boolean;
  safe: { x: number; z: number; r: number }[] | null;
};

type Shot = {
  source: Source;
  alive: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  spd: number;
  homing: number;
  life: number;
  size: number;
  dmg: number;
  el: Element;
  owner: Mob;
  team: "wild" | "ally";
  ail: boolean;
};

/** O que o motor empresta para os monstros existirem. */
export type Stage = {
  immersed: (x: number, y: number, z: number) => boolean;
  lavaAt?(x: number, y: number, z: number): boolean;
  world: World;
  scene: THREE.Scene;
  save: Save;
  audio: AudioBus;
  /** Camada de espetáculo, a mesma dos dons do herói. */
  spectacle?: Spectacle;
  hero: {
    hurtHeight?: number;
    x: number; y: number; z: number; yaw: number; hp: number; maxHp: number; dead: boolean; level: number;
    grounded: boolean; rollT: number; striking: boolean; poseT: number; stamina: number;
  };
  /** Isca do herói perto dali, se houver. */
  bait: (x: number, z: number) => { x: number; y: number; z: number } | null;
  /** Barulho que o herói faz: 0 parado, 0.5 andando, 1 correndo, 1.6 lutando. */
  noise(): number;
  hour?(): number;
  day?(): number;
  /** `soft`: veneno e queimadura, sem empurrão nem instante intocável. */
  hurtHero(amount: number, by: Mob | null, soft?: boolean, source?: Source, impact?: Impact): void;
  protectedAt(p: Position): boolean;
  hurtMob(m: Mob, dmg: number, kx: number, kz: number): number;
  killMob(m: Mob, byPlayer: boolean): void;
  slide(b: { x: number; y: number; z: number }, dx: number, dz: number, r: number): void;
  float(x: number, y: number, z: number, text: string, color: string): void;
  say(text: string): void;
  shake(n: number): void;
  /** Longe demais, e sem ninguém vendo: pode ir nascer noutro canto. */
  lost(m: Mob): boolean;
  canSpawnAt?(p: Position): boolean;
  findSpot(first: boolean): { x: number; y: number; z: number } | null;
};

export type Lair = { x: number; z: number; r: number; boss: BossDef };

export type HudBoss = {
  name: string;
  title: string;
  rank: Rank;
  hp: number;
  max: number;
  form: string;
  /** 0 a 1: quanto falta para quebrar a postura. */
  strain: number;
  charging?: boolean;
  impactIn?: number;
  cue?: string;
  dazed: boolean;
};

export type Banner = { title: string; sub: string; kind: "boss" | "forma" | "vitoria" };

const MOB_R = 0.34;
const MAX_MINIONS = 3;
const DYING = 1.25;
/** Descanso de um boss vencido, em minutos. */
const BOSS_REST = 12;
const TAU = Math.PI * 2;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (u: number) => u * u * (3 - 2 * u);

/** Bichos que andam em grupo: nascem com companhia. */
const PACKS: Record<string, number> = {
  lobo: 2, loboGelo: 2, loboDemon: 1, duende: 1, abutre: 1, mosquito: 2, morcego: 2, diabrete: 2, zumbi: 1, querubim: 1, caoBrasa: 1, bandido: 1, esqueleto: 1,
  morcegoGruta: 3, kobold: 2, lacraia: 1, rastejante: 1,
};

export class Horde {
  readonly mobs: Mob[] = [];
  readonly hunts: Encounters;
  readonly fx: HordeFx;
  private bakeT = 0;
  private preparing = new Map<string, number>();
  private tick = 0;
  banner: Banner | null = null;

  private readonly zones: Zone[] = [];
  private readonly shots: Shot[] = [];
  private readonly basics = new Map<string, Move[]>();
  private readonly busy = new Set<number>();
  private nextId = 1;
  private t = 0;
  private bannerT = 0;
  private pathBudget = 0;
  private lairT = 0;
  private denList: Lair[] | null = null;
  private fight: { boss: Mob; lair: Lair; y: number } | null = null;
  private wallOn = 0;
  private drumT = 0;
  private readonly gemGeo = new THREE.OctahedronGeometry(0.085, 0);
  private readonly ail: Record<Ail, number> = { sangra:0, queima: 0, veneno: 0, frio: 0, preso: 0 };
  private ailT = 0;
  private nauseaUntil = 0;
  private lastAil: "queima" | "veneno" = "queima";
  private bloodTick = 0;
  private wound?: {source:Source; dmg:number};
  private readonly ailHits: Partial<Record<"queima" | "veneno", { dmg: number; source: Source }>> = {};
  private readonly dir = new THREE.Vector3();

  constructor(private readonly on: Stage) {
    this.fx = new HordeFx(on.scene, on.audio, on.spectacle);
    this.hunts = new Encounters(on, this.mobs, this.fx);
  }

  dispose() {
    this.clearPopulation();
    this.hunts.dispose();
    this.gemGeo.dispose();
    this.fx.dispose();
    clearKit();
    this.preparing.clear();
    clearBossModels();
  }

  /* ---------- o que o motor pergunta ---------- */

  /** Multiplicador de velocidade do herói: gelo atrasa, raiz prende. */
  drag(): number {
    return this.ail.preso > 0 ? 0.08 : this.ail.frio > 0 ? 0.62 : this.nauseaUntil > this.t ? 0.9 : 1;
  }

  ailWord(): string {
    const a = this.ail;
    return a.preso > 0 ? "Preso" : a.sangra > 0 ? "Sangrando" : a.veneno > 0 ? "Envenenado" : a.queima > 0 ? "Queimando" : a.frio > 0 ? "Congelando" : this.nauseaUntil > this.t ? "Náusea" : "";
  }

  /** O enxofre reduz a passada sem mexer na câmera nem acumular penalidades. */
  inhale(m: Mob | null, lift: number) {
    const until = this.t + NAUSEA_SECONDS;
    if (!m) {
      this.nauseaUntil = until;
      return;
    }
    m.nauseaUntil = until;
    if (lift <= 0 || m.leap || m.climb || m.air || m.def.fly || m.flight) return;
    this.cancel(m);
    m.stun = Math.max(m.stun, 0.72);
    m.hopT = 0;
    m.leap = { t: 0, full: 0.72, x0: m.x, z0: m.z, x1: m.x, z1: m.z, h: lift, from: m.alt };
  }

  wildCount(): number {
    let n = 0;
    for (const m of this.mobs) if (m.team === "wild" && m.alive && !m.boss) n++;
    return n;
  }

  /** O boss da luta em curso. */
  rival(): Mob | null {
    return this.hunts.active?.enemy ?? this.fight?.boss ?? null;
  }

  /** Está fora de alcance: debaixo da terra, no alto ou sumido. */
  gone(m: Mob): boolean {
    return m.under > 0.15 || m.alt > 3.2 || m.ghost > 0 || m.shift > 0;
  }

  bossHud(): HudBoss | null {
    const hunt = this.hunts.active;
    const cast = this.rival()?.act;
    let soonest = Infinity;
    if (cast?.mv.ultimate) for (const z of this.zones) {
      if (z.rite && z.dur > 0 && z.delay > 0) soonest = Math.min(soonest, z.delay);
    }
    const warning = cast?.mv.ultimate && Number.isFinite(soonest) ? { impactIn: soonest, cue: cast.mv.name } : {};
    if (hunt) {
      const m = hunt.enemy;
      return { ...warning, name: m.name, title: hunt.mode === "rival" ? "revanche" : OWNER_EDITION && hunt.mode === "training" ? "treino" : hunt.mode === "lesson" ? "duelo" : `fase ${m.phase2 ? 2 : 1}`,
        rank: m.rank, hp: Math.max(0, m.hp), max: m.max, form: "", strain: m.strain / 100, dazed: m.daze > 0 };
    }
    const m = this.fight?.boss;
    if (!m?.boss) return null;
    return {
      ...warning, name: m.boss.name, title: m.boss.title, rank: m.rank, hp: Math.max(0, m.hp), max: m.max,
      form: m.phase3 ? m.boss.secret!.form : m.phase2 ? m.boss.form : "", strain: Math.min(1, m.strain / this.breakAt(m)), dazed: m.daze > 0,
    };
  }

  lairs(): { x: number; z: number; r: number; boss: BossDef; awake: boolean; wins: number }[] {
    const book = this.on.save.bosses;
    // O secreto só entra no mapa depois de encontrado.
    return this.dens()
      .filter(({ boss }) => !boss.secret || book?.[boss.kind])
      .map(({ x, z, r, boss }) => ({ x, z, r, boss, awake: this.ready(boss), wins: book?.[boss.kind]?.n ?? 0 }));
  }

  /** Todos os covis, os do bioma e os escondidos. */
  private dens(): Lair[] {
    const w = this.on.world;
    if (w.ruined) return (this.denList ??= []);
    return (this.denList ??= [
      ...w.lairs.map((l) => ({ x: l.x, z: l.z, r: l.r, boss: BOSSES[l.biome as keyof typeof BOSSES] })),
      ...w.secretLairs.map((l) => ({ x: l.x, z: l.z, r: l.r, boss: SECRET_BOSSES[l.kind] })),
    ]);
  }

  /* ---------- nascer ---------- */

  cure() {
    this.nauseaUntil = 0;
    for (const k of Object.keys(this.ail) as Ail[]) this.ail[k] = 0;
    this.ailT = 0;
    delete this.ailHits.queima;
    delete this.ailHits.veneno;
    this.wound = undefined;
    this.bloodTick = 0;
  }

  clearPopulation() {
    this.hunts.clear();
    this.fx.reset();
    for (const m of this.mobs) {
      m.alive = false;
      m.mesh.removeFromParent();
      (m.gem.material as THREE.Material).dispose();
      m.rig.dispose();
    }
    this.mobs.length = this.zones.length = this.shots.length = 0;
    this.fight = null;
    this.banner = null;
    this.wallOn = 0;
    this.cure();
  }

  beginHunt(region: CoreBiomeId, mode: Mode, origin: Position) {
    if (mode === "training" && !OWNER_EDITION) return;
    const h = hunts[region];
    const saved = mode === "rival" ? this.on.save.rivals?.[region] : null;
    const kind = saved?.kind ?? (mode === "lesson" ? h.lesson : h.kind);
    this.clearPopulation();
    const enemy = this.createMob(kind, saved?.rank ?? "C", "wild");
    this.mobs.push(enemy);
    this.placeMob(enemy, kind, enemy.rank, "wild", origin.x, origin.y, origin.z, saved?.name, saved?.level);
    const radius = this.on.world.lairs.find((l) => l.biome === region)?.r ?? 16;
    this.hunts.active = { region, mode, enemy, center: origin, radius };
    this.hunts.attach(enemy);
    if (mode === "boss" || mode === "training") enemy.ultimateAt = { time: this.t + 7, used: false };
    if (this.hunts.custom(enemy)) enemy.flight = undefined;
    enemy.cd = 1.2;
    enemy.yaw = enemy.face = Math.atan2(enemy.x - this.on.hero.x, enemy.z - this.on.hero.z);
    enemy.aggro = true;
    enemy.mind = "caca";
    if (mode === "lesson" && this.on.save.lessons?.[region] === 1) {
      const x = origin.x + 3;
      const y = this.on.world.standY(x, origin.z);
      if (y !== null && Math.abs(y - origin.y) <= 1) {
        const mate = this.createMob("bandido", "D", "wild");
        this.placeMob(mate, "bandido", "D", "wild", x, y, origin.z);
        mate.cd = 3.3;
        this.mobs.push(mate);
      }
    }
    const covers = mode === "boss"
      ? [[-4,3],[4,-3],[-3,-7],[3,8],[-11,-2],[10,2],[-7,10],[7,-11]]
      : [[-3,2],[3,-2],[0,7],[0,-6]];
    if (mode !== "rival") for (const [dx,dz] of covers) {
      this.hunts.pillar({x: origin.x+dx,z:origin.z+dz},region === "floresta" ? "tronco" : region === "deserto" ? "argila" : "pilar");
    }
  }

  createMob(kind: string, rank: Rank, team: "wild" | "ally"): Mob {
    const def = defOf(kind);
    const rig = makeMonster(def.kind, def.look);
    const gem = new THREE.Mesh(this.gemGeo, new THREE.MeshBasicMaterial({ color: RANK_COLOR[rank] }));
    rig.group.add(gem);
    this.on.scene.add(rig.group);
    rig.group.visible = false;
    return {
      id: this.nextId++, kind, name: def.name, rank, level: 1, team,
      x: 0, y: 0, z: 0, yaw: 0, hp: 1, max: 1, alive: false, cd: 0, slow: 0, stun: 0, poise: 0, aggro: false, homeX: 0, homeZ: 0,
      hurt: 0, dying: 0, wait: 0, ally: 0, mesh: rig.group, rig, crown: rig.height, scale: 1, gem,
      ox: 0, oy: 0, oz: 0, lift: 0, face: 0, phase: 0, speed: 0, age: 0,
      boss: null, def, temper: "frente", mind: "calmo", sees: false, focus: 0, senseT: 0, lastX: 0, lastZ: 0, blind: 0, mindT: 0, react: 0,
      provoked: 0, attacker: 0, blocked: 0, anchorX: 0, anchorZ: 0, restT: 0,
      orbit: 1, orbitT: 0, wx: 0, wz: 0, path: [], pathT: 0, stuck: 0, hopT: 0, hopX: 0, hopZ: 0, dodgeCd: 0,
      act: null, after: 0, lastAnim: null, lastSince: 0, skillCd: [], pickT: 0, combo: 0, dashT: 0, dashV: 0, leap: null,
      alt: 0, oalt: 0, soarT: 0, soarH: 0, under: 0, sink: 0, ghost: 0, sweep: null,
      wardT: 0, wardDr: 0, rageT: 0, fury: false, revived: false, strain: 0, daze: 0, asleep: 0, phase2: false, phase3: false, shift: 0,
      circle: null, pullT: 0, pullF: 0, gazeT: 0, gazeM: 0, gazeTick: 0, bank: 0, room: Infinity,
      growT: 60, cap: RANKS.length - 1, flash: 0, grow: 1, minion: false,
    };
  }

  placeMob(m: Mob, kind: string, rank: Rank, team: "wild" | "ally", x: number, y: number, z: number, name?: string, level = 1) {
    m.id = this.nextId++;
    m.guard = 0;
    m.corruption = undefined;
    const def = defOf(kind);
    if (m.kind !== kind) {
      m.gem.removeFromParent();
      m.rig.dispose();
      m.rig = makeMonster(def.kind, def.look);
      m.mesh = m.rig.group;
      m.mesh.visible = false;
      m.mesh.add(m.gem);
      this.on.scene.add(m.mesh);
    }
    m.crown = m.rig.height;
    m.gem.position.y = m.crown + 0.28;
    m.kind = kind;
    m.def = def;
    m.boss = null;
    m.temper = temperOf(def.look, !!def.shoots);
    m.name = name ?? def.name;
    m.team = team;
    m.x = m.ox = m.homeX = m.wx = m.lastX = x;
    m.y = m.oy = y;
    m.z = m.oz = m.homeZ = m.wz = m.lastZ = z;
    m.nauseaUntil = 0;
    m.air = m.lift = m.speed = m.age = m.hurt = m.stun = m.slow = m.after = m.dying = m.wait = m.under = m.sink = m.ghost = m.soarT = m.dashT = 0;
    m.wardT = m.rageT = m.strain = m.daze = m.asleep = m.shift = m.flash = m.hopT = m.stuck = m.blind = m.react = m.combo = m.lastSince = 0;
    m.flight = flightOf(def, y);
    m.alt = m.oalt = m.flight ? 0 : def.fly ?? 0;
    m.pullT = m.gazeT = m.bank = 0;
    m.circle = null;
    m.fx = undefined;
    m.room = this.on.world.caveAt(x, y + 0.5, z) ? this.headroom(x, y, z) : Infinity;
    m.fury = m.revived = m.phase2 = m.phase3 = m.aggro = m.sees = m.minion = false;
    m.act = null;
    m.lastAnim = null;
    m.leap = null;
    m.climb = undefined;
    m.sweep = null;
    m.path = [];
    m.focus = m.pickT = m.pathT = m.orbitT = 0;
    m.attacker = m.provoked = m.blocked = m.restT = 0;
    m.anchorX = x;
    m.anchorZ = z;
    m.mind = "calmo";
    m.mindT = 1 + Math.random() * 2;
    m.senseT = Math.random() * 0.2;
    m.orbit = Math.random() < 0.5 ? 1 : -1;
    m.cd = 0.4;
    m.dodgeCd = 1;
    m.grow = 1;
    m.growT = 45 + Math.random() * 60;
    m.cap = RANKS.length - 1;
    m.ultimateAt = undefined;
    m.skillCd = def.skills.map(() => 1 + Math.random() * 2);
    m.yaw = m.face = Math.random() * TAU;
    m.alive = true;
    m.hp = m.max = 1;
    m.rank = rank;
    m.level = level;
    this.tune(m);
    m.mesh.rotation.order = "YXZ";
    // Primeira pose pronta, sem nascer de braço aberto.
    this.poseOne(m, 0, 1, 1e9);
  }

  /** Recalcula vida, tamanho e aparência pela classe e pelo nível. */
  private tune(m: Mob) {
    const c = CLASSES[m.rank];
    const st = STAGES[stageIndex(m.level)];
    const part = m.max > 0 ? m.hp / m.max : 1;
    m.max = m.boss ? this.bossHp(m.boss) : mobHp(m.def, m.rank, m.level);
    m.hp = Math.max(1, m.max * part);
    m.poise = m.boss ? 0.9 : c.poise;
    m.scale = m.boss ? m.def.scale : m.def.scale * st.size * (1 + rankIndex(m.rank) * 0.025) * m.grow;
    m.scale = Math.min(m.scale, Math.max(0.5, (m.room - 0.2) / m.crown));
    const crest = m.boss ? 0 : st.crest;
    m.rig.crest.forEach((o, i) => (o.visible = i < crest));
    const aura = m.rig.aura;
    aura.visible = !!c.aura && !m.boss;
    (aura.material as THREE.MeshBasicMaterial).color.set(RANK_COLOR[m.rank]);
    aura.scale.setScalar(1.05 + rankIndex(m.rank) * 0.04);
    m.gem.visible = !m.boss;
    m.gem.scale.setScalar(m.rank === "SSS+" ? 1.7 : m.rank === "SSS" || m.rank === "SS" ? 1.35 : 1);
    (m.gem.material as THREE.MeshBasicMaterial).color.set(RANK_COLOR[m.rank]);
  }

  private free(): Mob | null {
    if (this.hunts.active) return null;
    const old = this.mobs.find((m) => m.team === "wild" && !m.boss && !m.alive && m.dying <= 0 && m.wait <= 0);
    if (old) return old;
    if (this.mobs.filter((m) => m.team === "wild" && !m.boss).length >= capacity(this.on.hero.level)) return null;
    const m = this.createMob("slime", "F", "wild");
    this.mobs.push(m);
    return m;
  }

  /** Sem vaga: usa a cria mais distante que não está caçando ninguém. */
  private spare(): Mob | null {
    const p = this.on.hero;
    let best: Mob | null = null;
    let bd = 26;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || m.boss || m.minion || m.mind === "caca") continue;
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d > bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  }

  /** Põe uma criatura já caçando em (x, y, z), sem passar pelo sorteio nem pelo habitat. */
  loose(kind: string, rank: Rank, level: number, at: Position): Mob {
    // Nunca reciclar um corpo no meio da morte nem um projétil que ainda tem dono.
    const slot = this.mobs.find(o => !o.alive && o.team === "wild" && o.kind === kind &&
      o.dying <= 0 && !this.zones.some(z => z.owner === o) && !this.shots.some(s => s.alive && s.source.id === o.id));
    const m = slot ?? this.createMob(kind, rank, "wild");
    if (!slot) this.mobs.push(m);
    this.placeMob(m, kind, rank, "wild", at.x, at.y, at.z, undefined, level);
    m.age = 1;
    m.yaw = m.face = Math.atan2(at.x - this.on.hero.x, at.z - this.on.hero.z);
    m.aggro = true;
    m.mind = "caca";
    m.provoked = 6;
    return m;
  }

  /** Afasta a sentinela sem XP nem saque. Não deixa projéteis chegarem à fogueira. */
  dismissUnder(m: Mob) {
    if (!this.on.world.ruined) return;
    this.cancel(m);
    m.alive = m.aggro = false;
    m.dying = 0;
    for (const shot of this.shots) if (shot.source.id === m.id) shot.alive = false;
    for (let i = this.zones.length - 1; i >= 0; i--)
      if (this.zones[i].owner === m) this.zones.splice(i, 1);
  }

  /** A fauna de superfície não aparece nas ruínas. */
  spawnWild(first = false) {
    if (this.fight || this.hunts.active || this.on.world.ruined) return;
    const m = this.free();
    if (m) this.relocate(m, first);
  }

  relocate(m: Mob, first = false) {
    if (this.on.world.ruined) return;
    if (this.hunts.active || this.fight) return;
    const spot = this.on.findSpot(first);
    // Descartar antes de medir o habitat também evita carregar terreno proibido.
    if (!spot || this.inLair(spot.x, spot.z, 3) || this.on.protectedAt(spot) || this.on.canSpawnAt?.(spot) === false) {
      m.alive = false;
      m.wait = 1;
      return;
    }
    const { world, hero } = this.on;
    const hour = this.on.hour?.() ?? this.on.save.clock?.hour ?? 12;
    const day = this.on.day?.() ?? this.on.save.clock?.day ?? 0;
    const sample = (q: Position) => habitat(world, q, hour, day, this.on.immersed(q.x, q.y + 0.04, q.z));
    const site = sample(spot);
    if (!site) {
      m.alive = false;
      m.wait = 1;
      return;
    }
    const deep = world.caveAt(spot.x, spot.y + 0.5, spot.z);
    const biome = world.biomeId(spot.x, spot.z);
    const table = deep ? CAVE_SPAWNS[deep] : SPAWNS[biome];
    const near = (who: Mob, q: Position, distance: number) => who !== m && who.alive &&
      Math.abs(who.y - q.y) < 5 && Math.hypot(who.x - q.x, who.z - q.z) < distance;
    const local = (q: Position) => this.mobs.filter(o => o.team === "wild" && near(o, q, 14)).length;
    const eligible = table.map(row => {
      const def = defOf(row.kind);
      const weight = row.weight * habitatWeight(def, site);
      if (!weight || Math.hypot(spot.x - hero.x, spot.z - hero.z) < def.aggro * 1.8) return { row, weight: 0 };
      const same = this.mobs.filter(o => o.kind === row.kind && near(o, spot, 25)).length;
      return { row, weight: weight / (1 + same * 2) };
    }).filter(r => r.weight > 0);
    if (!eligible.length || local(spot) >= 4) {
      m.alive = false;
      m.wait = 1;
      return;
    }
    let t = Math.random() * eligible.reduce((s, r) => s + r.weight, 0);
    const row = (eligible.find(r => (t -= r.weight) < 0) ?? eligible[0]).row;
    const place = (who: Mob, x: number, y: number, z: number) => {
      const at = { x, y, z };
      const placeSite = who === m ? site : sample(at);
      if (!placeSite || placeSite.deep !== deep || (!deep && biome !== world.biomeId(x, z)) ||
        !habitatWeight(defOf(row.kind), placeSite) ||
        Math.hypot(x - this.on.hero.x, z - this.on.hero.z) < defOf(row.kind).aggro * 1.8 ||
        (who !== m && (this.on.protectedAt(at) || this.inLair(x, z, 2) || this.on.canSpawnAt?.(at) === false || local(at) >= 3)) ||
        this.mobs.some(o => o !== who && o.alive && Math.abs(o.y - y) < 2 && Math.hypot(o.x - x, o.z - z) < 1.35)
      ) {
        who.alive = false;
        who.wait = 1;
        return;
      }
      const threat = this.on.save.threat[MONSTER_KINDS.indexOf(row.kind)] ?? 0;
      const hero = this.on.hero.level;
      this.placeMob(who, row.kind, rollRank(row.min, row.max, threat, hero), "wild", x, y, z, undefined, rollLevel(hero));
      // Sozinha, a cria só evolui até uma classe acima do teto do bioma.
      who.cap = Math.min(RANKS.length - 1, rankIndex(row.max) + 1);
    };
    place(m, spot.x, spot.y, spot.z);
    if (!m.alive) return;
    const mates = Math.floor(Math.random() * ((PACKS[row.kind] ?? 0) + 1));
    for (let i = 0; i < mates; i++) {
      const a = Math.random() * TAU;
      const x = spot.x + Math.cos(a) * 2.6;
      const z = spot.z + Math.sin(a) * 2.6;
      const y = deep ? this.ground(x, z, spot.y) : this.on.world.standY(x, z);
      if (deep && y !== null && this.headroom(x, y, z) < 2) continue;
      const mate = y === null || Math.abs(y - spot.y) > 2 ? null : this.free();
      if (mate && y !== null) place(mate, x, y, z);
    }
  }

  private inLair(x: number, z: number, pad: number) {
    return this.dens().some((l) => Math.hypot(l.x - x, l.z - z) < l.r + pad);
  }

  /** Blocos livres acima do piso, até 14. */
  private headroom(x: number, y: number, z: number) {
    let n = 0;
    while (n < 14 && !this.on.world.solid(Math.floor(x), Math.floor(y) + n, Math.floor(z))) n++;
    return n;
  }

  /** Chão perto da altura `y`. Embaixo da terra não procura acima do teto. */
  private ground(x: number, z: number, y: number, up = 2) {
    const from = this.on.world.caveAt(x, y + 0.5, z) ? 1.2 : up;
    return this.on.world.floorY(x, z, y + from);
  }

  /* ---------- evolução ---------- */

  /** Sobe `n` níveis. Passando do 10, ascende para a classe seguinte. */
  evolve(m: Mob, n: number) {
    if (m.boss || !m.alive || m.team === "ally") return;
    const stage = stageIndex(m.level);
    let rose = false;
    for (let i = 0; i < n; i++) {
      if (m.level < MAX_LEVEL) m.level += 1;
      else if (rankIndex(m.rank) < m.cap) {
        m.rank = RANKS[rankIndex(m.rank) + 1];
        m.level = 1;
        rose = true;
      } else break;
    }
    const grew = rose || stageIndex(m.level) !== stage;
    this.tune(m);
    if (!grew) return;
    m.hp = Math.min(m.max, m.hp + m.max * 0.35);
    m.flash = 1;
    const near = Math.hypot(m.x - this.on.hero.x, m.z - this.on.hero.z) < 26;
    this.fx.bursts.emit(m.x, m.y + 0.4, m.z, { n: 26, color: new THREE.Color(RANK_COLOR[m.rank]).getHex(), size: 0.3, speed: 2.6, up: 3.2, life: 0.9, spread: 0.7 });
    if (!near) return;
    this.fx.pillar(m.x, m.y, m.z, 1.6 * m.scale, 6, new THREE.Color(RANK_COLOR[m.rank]).getHex(), 0.8);
    this.on.float(m.x, m.y + m.crown * m.scale + 0.4, m.z, rose ? `classe ${m.rank}` : STAGES[stageIndex(m.level)].name, RANK_COLOR[m.rank]);
    if (rose) {
      this.on.say(`${m.name} ascendeu para ${m.rank}`);
      this.on.audio.roar(1.2);
      m.act = null;
      this.start(m, SHOUT, true);
    this.fx.show?.wake(m);
    }
  }

  /* ---------- ganchos de dano do motor ---------- */

  /** Dano que realmente entra. 0 = não dá para acertar agora. */
  soften(m: Mob, dmg: number, lethal = false): number {
    if (this.gone(m) || (m.boss && m.asleep > 0.5)) return 0;
    if (lethal) return m.hp;
    let d = dmg;
    if (m.wardT > 0) d *= 1 - m.wardDr;
    if (m.daze > 0) d *= 1.35;
    return d;
  }

  /** O dano passa pelo mesmo cálculo do herói. Preserve quem disparou,
   * inclusive quando a posição do invocador já foi reutilizada. */
  private alliedHit(m: Mob, damage: number, dx: number, dz: number, author: Mob, sourceId: number) {
    if (this.on.hurtMob(m, damage, dx, dz) <= 0 || !m.alive) return;
    if (!author.alive || author.id !== sourceId) {
      m.provoked = 0;
      return;
    }
    m.attacker = sourceId;
    m.lastX = author.x;
    m.lastZ = author.z;
  }

  /** Depois do golpe entrar: reage, avisa o bando, perde a postura. */
  struck(m: Mob, dealt: number, pressure = 0) {
    if (this.hunts.custom(m)) return;
    if (m.kind === "esqueleto" && m.act && m.act.t < m.act.wind) {
      this.cancel(m);
      m.cd = 1.1;
      this.on.say("Disparo interrompido");
    }
    // Uma isca não substitui imediatamente quem acabou de golpear a criatura.
    m.provoked = 2;
    m.attacker = -1;
    if (m.mind === "casa") m.mind = "calmo";
    m.restT = m.blocked = 0;
    this.notice(m, 0);
    m.senseT = 0;
    m.blind = 0;
    m.lastX = this.on.hero.x;
    m.lastZ = this.on.hero.z;
    if (m.wardT > 0) {
      this.on.float(m.x, m.y + m.crown * m.scale * 0.6, m.z, "casca", "#9fc4d8");
      return;
    }
    if (m.boss) {
      if (m.daze > 0 || m.shift > 0) return;
      m.strain += dealt * (pressure >= 32 ? 1.6 : 1);
      if (m.strain >= this.breakAt(m)) {
        m.strain = 0;
        m.daze = 3.4;
        this.cancel(m);
        this.on.float(m.x, m.y + m.crown * m.scale * 0.7, m.z, "Postura quebrada", "#ffe7a3");
        this.on.audio.stagger();
        this.on.shake(0.3);
      }
      return;
    }
    // Os golpes diretos acumulam pressão. Dano periódico não trava o monstro.
    if (pressure > 0 && !m.stun && !m.daze) {
      m.strain += pressure;
      if (m.strain >= postureCap(m.poise)) {
        this.unbalance(m, .72);
        this.on.float(m.x,m.y + m.crown * m.scale + .25,m.z,"Postura quebrada","#ffe7a3");
        this.on.audio.stagger();
        return;
      }
    }
    if (!pressure && dealt > m.max * (0.13 + m.poise * 0.45)) {
      m.stun = Math.max(m.stun, 0.32 * (1 - m.poise * 0.6));
      this.cancel(m);
      m.cd = Math.max(m.cd, 0.45);
    }
  }

  unbalance(m: Mob, seconds: number) {
    this.cancel(m);
    m.guard = 0;
    m.strain = 0;
    m.stun = Math.max(m.stun, seconds);
    m.cd = Math.max(m.cd, seconds + .12);
  }

  /** `true` se a cria não morre agora: a primordial levanta uma vez. */
  refuses(m: Mob): boolean {
    if (m.team !== "wild" || m.boss || m.revived || !CLASSES[m.rank].second) return false;
    m.revived = true;
    m.grow = 1.14;
    this.cancel(m);
    this.tune(m);
    m.hp = m.max * 0.45;
    m.shift = 1.1;
    m.flash = 1;
    this.on.say(`${m.name} levanta de novo`);
    this.on.audio.roar(1);
    this.start(m, RISE, true);
    return true;
  }

  /** Chamado por `killMob` depois que o monstro caiu. */
  fell(m: Mob) {
    this.cancel(m);
    for (const z of this.zones) if (z.owner === m && z.live <= 0) z.dur = -1;
    if (m.boss) for (const z of this.zones) if (z.team === "wild") z.dur = -1;
    m.dying = m.boss ? 3.2 : DYING;
    const hex = ELEMENTS[m.def.el].color;
    this.fx.bursts.emit(m.x, m.y + 0.6 + m.alt, m.z, { n: m.boss ? 90 : 18, color: hex, size: m.boss ? 0.5 : 0.22, speed: m.boss ? 5 : 1.6, up: m.boss ? 5 : 1.9, life: m.boss ? 1.8 : 0.9, spread: m.scale * 0.5 });
    if (!m.boss) return;
    const book = (this.on.save.bosses ??= {});
    const old = book[m.kind];
    book[m.kind] = { n: (old?.n ?? 0) + 1, at: Date.now() };
    this.fight = null;
    m.wait = 1e9;
    for (const s of this.shots) s.alive = false;
    for (const o of this.mobs) if (o.minion && o.alive) this.on.killMob(o, false);
    this.fx.show?.fell(m);
    this.show({ title: "Lenda abatida", sub: m.boss.says[2], kind: "vitoria" }, 5);
    this.on.audio.triumph();
    this.on.shake(0.6);
    if (!this.fx.show) this.fx.pillar(m.x, m.y, m.z, m.scale * 1.6, 14, hex, 1.8);
    for (const k of Object.keys(this.ail) as Ail[]) this.ail[k] = 0;
  }

  /** O herói caiu: quem matou evolui, o resto se acalma, o boss volta a dormir. */
  heroFell(killer: Mob | null) {
    if (killer && !killer.boss) this.evolve(killer, 2);
  }

  heroBack() {
    this.zones.length = 0;
    for (const s of this.shots) s.alive = false;
    for (const k of Object.keys(this.ail) as Ail[]) this.ail[k] = 0;
    if (this.fight) {
      const m = this.fight.boss;
      this.fight = null;
      this.bed(m);
    }
    for (const m of this.mobs) {
      if (m.boss || !m.alive) continue;
      this.cancel(m);
      this.goHome(m);
      if (m.minion) this.on.killMob(m, false);
    }
  }

  /** Tira de perto da fogueira quem seguiu o herói até lá. */
  clearAround(x: number, z: number, r: number) {
    for (const m of this.mobs) if (m.alive && m.team === "wild" && !m.boss && Math.hypot(m.x - x, m.z - z) < r) this.relocate(m);
  }

  /* ---------- passo do mundo ---------- */

  step(dt: number) {
    this.t += dt;
    this.pathBudget = 1;
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner = null;
    }
    const duel = this.hunts.active;
    if (duel) {
      this.wallOn += (1 - this.wallOn) * Math.min(1, dt * 3);
      insideArena(this.on.hero, duel.center, duel.radius - 0.6);
    } else this.stepLairs(dt);
    this.hunts.tick(dt);
    for (const m of this.mobs) {
      if (this.hunts.custom(m)) {
        if (!m.alive) continue;
        if (m.act?.mv.ultimate) {
          this.hunts.update(m, dt);
          if (m.stun > 0 || m.daze > 0 || this.on.hero.dead) this.cancel(m);
          else this.runAct(m, dt);
        } else if (!m.action && !m.stun && !m.daze && m.cd <= 0 && this.ultimateReady(m)) {
          m.model.moving = false;
          this.start(m, bossUltimate(ultimateOf(m.kind)!), false);
        } else this.hunts.update(m, dt);
      }
      else this.stepMob(m, dt);
    }
    // Antes de resolver dano, inclusive depois de um empurrão ou investida.
    if (duel) {
      insideArena(this.on.hero, duel.center, duel.radius - 0.6);
      insideArena(duel.enemy, duel.center, duel.radius - 1.2);
    } else if (this.fight) insideArena(this.on.hero, this.fight.lair, this.fight.lair.r - 0.6);
    this.stepZones(dt);
    this.stepShots(dt);
    this.stepAil(dt);
    this.bakeT -= dt;
    if (this.bakeT <= 0) {
      this.bakeT = 0.2;
      this.bakeNext();
    }
  }

  /** Molda aos poucos quem pode aparecer por aqui. Devolve false quando está tudo pronto. */
  private bakeNext(): boolean {
    const p = this.on.hero;
    const w = this.on.world;
    const kinds: string[] = [];
    const deep = w.caveAt(p.x, p.y + 0.5, p.z);
    if (w.ruined) kinds.push("titereiro", ...CORRUPTED);
    else if (deep) for (const r of CAVE_SPAWNS[deep]) kinds.push(r.kind);
    else {
      for (const [dx, dz] of AROUND) for (const r of SPAWNS[w.biomeId(p.x + dx, p.z + dz)]) kinds.push(r.kind);
      if (w.mouths(p.x, p.z, 30).length) for (const r of CAVE_SPAWNS[1]) kinds.push(r.kind);
    }
    // Os chefes são carregados à parte em stepLairs, sem gerar a forma antiga.
    return kinds.some((k) => {
      const def = defOf(k);
      return bake(def.kind, def.look);
    });
  }

  /** Tudo de uma vez, atrás da tela de abertura ou da viagem. */
  bakeAll() {
    for (let i = 0; i < 80 && this.bakeNext(); i++);
  }

  private stepMob(m: Mob, dt: number) {
    m.ox = m.x;
    m.oy = m.y + m.lift;
    m.oz = m.z;
    m.oalt = m.alt;
    // No ar, quem manda na altura é o golpe que jogou para cima.
    m.lift = m.air ? m.air : m.lift * Math.exp(-dt * 11);
    m.flash = Math.max(0, m.flash - dt * 1.4);
    if (!m.alive) {
      m.dying -= dt;
      m.wait -= dt;
      m.alt = Math.max(0, m.alt - dt * 5);
      m.under = Math.max(0, m.under - dt * 3);
      // Waiting slots are filled only by spawnWild; no second respawn clock.
      return;
    }
    if(!m.boss && m.fx && m.fx.frozen>0){
      // A duração corre em Combat.stepStatus. O monstro não avança nem termina um golpe no gelo.
      m.stun=Math.max(0,m.stun-dt);
      m.hurt=Math.max(0,m.hurt-dt);
      return;
    }
    m.age += dt;
    m.provoked = Math.max(0, m.provoked - dt);
    m.restT = Math.max(0, m.restT - dt);
    for (const k of ["cd", "slow", "hurt", "stun", "after", "react", "hopT", "dodgeCd", "wardT", "rageT", "daze", "ghost", "shift", "pickT", "orbitT", "pathT"] as const) m[k] = Math.max(0, m[k] - dt);
    for (let i = 0; i < m.skillCd.length; i++) m.skillCd[i] = Math.max(0, m.skillCd[i] - dt);
    m.lastSince += dt;
    m.strain = Math.max(0, m.strain - (m.boss ? m.max * 0.012 : 7) * dt);
    // A IA de emboscada usa os mesmos temporizadores, dano e interpolação,
    // mas só o encontro do avesso pode mover ou armar essas criaturas.
    if (m.corruption) return;
    if (m.team === "ally") {
      m.ally -= dt;
      if (m.ally <= 0) {
        this.on.killMob(m, false);
        return;
      }
    }
    if (m.asleep > 0 && m.boss) {
      if (!this.fight || this.fight.boss !== m) {
        this.settle(m, dt, m.x, m.z);
        return;
      }
      m.asleep = Math.max(0, m.asleep - dt * 0.9);
    }
    if (m.climb && this.climbWall(m, dt)) return;
    const x0 = m.x;
    const z0 = m.z;
    const cls = CLASSES[m.rank];
    if (cls.fury && !m.fury && m.hp < m.max * 0.4 && !m.boss) {
      m.fury = true;
      m.flash = 1;
      this.on.float(m.x, m.y + m.crown * m.scale + 0.3, m.z, "Fúria", "#ff6a4a");
      this.cancel(m);
      this.start(m, SHOUT, true);
    }
    const turns = m.boss && (m.phase2 ? m.boss.secret && !m.phase3 && m.hp < m.max * 0.27 : m.hp < m.max * (m.boss.secret ? 0.62 : 0.52));
    if (turns && !m.act?.mv.ultimate && !m.circle && m.daze <= 0 && !m.leap && m.under <= 0) this.shiftForm(m);

    if (m.boss && m.stun > 0) {
      // Boss não para: atordoar só o atrasa e desgasta a postura.
      m.strain += m.max * 0.04 * dt;
      m.slow = Math.max(m.slow, m.stun);
      m.stun = 0;
    }
    if (m.daze > 0 || (m.stun > 0 && (!m.act || m.poise < 0.69))) {
      if (m.act) this.cancel(m);
    } else if (m.act) this.runAct(m, dt);
    else if (m.asleep <= 0) {
      if (m.flight) m.flight.targetY = undefined;
      this.think(m, dt);
    }

    this.stepBody(m, dt);
    this.settle(m, dt, x0, z0);
    if (m.pullT > 0) this.drain(m, dt);
    if (m.gazeT > 0) this.watch(m, dt);

    // Envelhece no mundo: quem sobrevive perto do herói evolui sozinho.
    if (!this.hunts.active && !m.boss && m.team === "wild" && !m.minion) {
      m.growT -= dt * (m.aggro ? 2 : 1);
      if (m.growT <= 0) {
        m.growT = 45 + Math.random() * 60;
        this.evolve(m, 1);
      }
      if ((m.mind !== "caca" || Math.hypot(m.x - this.on.hero.x, m.z - this.on.hero.z) > 128) && this.on.lost(m))
        this.relocate(m);
    }
    if (m.rank === "SS" || m.rank === "SSS" || m.rank === "SSS+" || m.fury) {
      if (Math.random() < dt * (m.fury ? 9 : 4)) {
        const c = m.fury ? 0xff6a3a : new THREE.Color(RANK_COLOR[m.rank]).getHex();
        this.fx.bursts.emit(m.x, m.y + m.alt + 0.2, m.z, { n: 1, color: c, size: 0.16, speed: 0.4, up: 1.6, life: 0.9, spread: m.scale * 0.5 });
      }
    }
  }

  /** Dash, salto, voo, mergulho na terra: o que move o corpo durante o golpe. */
  private stepBody(m: Mob, dt: number) {
    const fx = -Math.sin(m.yaw);
    const fz = -Math.cos(m.yaw);
    if (m.dashT > 0) {
      const travel = m.dashV * Math.min(dt, m.dashT);
      m.dashT = Math.max(0, m.dashT - dt);
      this.move(m, fx * travel, fz * travel);
      if (Math.random() < dt * 30) this.fx.bursts.emit(m.x, m.y + 0.1, m.z, { n: 2, color: ELEMENTS[m.def.el].color, size: 0.22, speed: 1, up: 0.9, life: 0.45, spread: 0.4 * m.scale });
    }
    const ring = m.circle;
    const turn = m.flight && !m.act ? Math.max(-0.35, Math.min(0.35, wrap(m.yaw - m.face) * -0.7)) : 0;
    m.bank += ((ring ? Math.sign(ring.laps) * -0.5 : turn) - m.bank) * Math.min(1, dt * 4);
    if (ring && this.fight) {
      const l = this.fight.lair;
      ring.t += dt;
      const a = ring.a + (ring.t / ring.full) * ring.laps * TAU;
      const k = Math.min(1, dt * (2 + ring.t * 6));
      const nx = m.x + (l.x + Math.sin(a) * ring.r - m.x) * k;
      const nz = m.z + (l.z + Math.cos(a) * ring.r - m.z) * k;
      m.yaw = Math.atan2(-(nx - m.x), -(nz - m.z));
      if (m.flight) {
        this.move(m, nx - m.x, nz - m.z);
        const next = m.alt + (ring.h - m.alt) * Math.min(1, dt * 4);
        if (flightRoom(this.on.world, m, m.x, m.y + next, m.z)) m.alt = next;
      } else {
        m.x = nx;
        m.z = nz;
        m.alt += (ring.h - m.alt) * Math.min(1, dt * 4);
      }
      if (Math.random() < dt * 40) this.fx.bursts.emit(m.x, m.y + m.alt + 1, m.z, { n: 2, color: ELEMENTS[m.def.el].color, size: 0.34, speed: 0.6, up: 0.2, life: 1.1, spread: m.scale * 0.5 });
      if (ring.t >= ring.full) m.circle = null;
    } else if (m.leap) {
      const l = m.leap;
      l.t += dt;
      const u = Math.min(1, l.t / l.full);
      const nx = l.x0 + (l.x1 - l.x0) * u;
      const nz = l.z0 + (l.z1 - l.z0) * u;
      this.move(m, nx - m.x, nz - m.z);
      if (m.flight && l.toY !== undefined) {
        flyToY(this.on.world, m, l.from + (l.toY - l.from) * ease(u) + Math.sin(u * Math.PI) * l.h);
        if (u >= 1) {
          m.flight.phase = "pouso";
          m.flight.time = 1.6;
        }
      } else {
        const base = m.def.fly ?? 0;
        m.alt = l.from + (base - l.from) * ease(u) + Math.sin(u * Math.PI) * l.h;
      }
      if (u >= 1) {
        m.leap = null;
        m.soarT = 0;
      }
    } else if (m.soarT > 0) {
      m.soarT -= dt;
      if (m.flight && !m.boss) flyToY(this.on.world, m, m.y + (m.soarH - m.y) * Math.min(1, dt * 4.5));
      else {
        const next = m.alt + (m.soarH - m.alt) * Math.min(1, dt * 4.5);
        if (!m.flight || flightRoom(this.on.world, m, m.x, m.y + next, m.z)) m.alt = next;
      }
    } else if (m.flight) {
      if (m.alt > 0) {
        m.y += m.alt;
        m.alt = 0;
      }
      steerHeight(this.on.world, m, m.flight, dt);
    } else m.alt += ((m.def.fly ?? 0) - m.alt) * Math.min(1, dt * 5);
    if (m.room < 14) m.alt = Math.min(m.alt, Math.max(0.2, m.room - m.crown * m.scale));
    if (m.under > 0 || m.sink > 0) {
      m.sink = Math.max(0, m.sink - dt);
      const want = m.sink > 0 ? 1 : 0;
      m.under += (want - m.under) * Math.min(1, dt * (want ? 9 : 16));
      if (m.under < 0.02 && !want) m.under = 0;
      if (Math.random() < dt * 40) this.fx.bursts.emit(m.x, m.y + 0.1, m.z, { n: 2, color: 0xb89a70, size: 0.3, speed: 1.4, up: 1.6, life: 0.5, spread: m.scale * 0.6 });
    }
    if (m.hopT > 0) this.move(m, m.hopX * dt, m.hopZ * dt);
    if (m.sweep) {
      m.sweep.t += dt;
      const u = Math.min(1, m.sweep.t / m.sweep.full);
      m.yaw = m.sweep.yaw + (u - 0.5) * m.sweep.arc;
      if (u >= 1) m.sweep = null;
    }
  }

  /** Assenta no chão, afasta dos outros, mede a passada. */
  private settle(m: Mob, dt: number, x0: number, z0: number) {
    const p = this.on.hero;
    if (m.under < 0.3) {
      for (const o of this.mobs) {
        if (o === m || !o.alive || o.boss || Math.abs(o.y + o.alt - (m.y + m.alt)) >= 2) continue;
        const dx = m.x - o.x;
        const dz = m.z - o.z;
        const d = Math.hypot(dx, dz);
        const room = 0.55 * (m.scale + o.scale);
        if (d > 0.001 && d < room && !m.boss) this.move(m, (dx / d) * 1.8 * dt, (dz / d) * 1.8 * dt);
      }
      if (m.team === "wild" && !p.dead && p.rollT <= 0 && m.alt < 1.6 && !m.leap) {
        const dx = m.x - p.x;
        const dz = m.z - p.z;
        const d = Math.hypot(dx, dz);
        const room = m.boss ? 0.4 + m.scale * 0.34 : 0.35 + m.scale * 0.4;
        if (d > 0.001 && d < room && Math.abs(m.y - p.y) < 1.5) {
          const k = (room - d) * (m.boss ? 0.9 : 0.5);
          // O boss não sai do lugar: quem é empurrado é o herói.
          if (m.boss) this.on.slide(p, (-dx / d) * k, (-dz / d) * k, 0.3);
          else this.move(m, (dx / d) * k, (dz / d) * k);
        }
      }
    }
    if (this.fight && !m.boss && !m.minion && m.team === "wild") {
      const l = this.fight.lair;
      const d = Math.hypot(m.x - l.x, m.z - l.z) || 1;
      if (d < l.r + 1) this.move(m, ((m.x - l.x) / d) * 4 * dt, ((m.z - l.z) / d) * 4 * dt);
    }
    if (m.boss && this.fight?.boss === m) {
      const l = this.fight.lair;
      insideArena(m, l, l.r - 1.6);
    }
    if (!m.flight) {
      const floor = this.on.world.floorY(m.x, m.z, m.y + 1.05);
      if (floor !== m.y) {
        m.lift += m.y - floor;
        m.y = floor;
      }
    }
    const moved = Math.hypot(m.x - x0, m.z - z0) / dt;
    m.speed += (Math.min(9, moved) - m.speed) * Math.min(1, dt * 10);
    m.phase += (m.speed * dt * 5.2) / Math.max(0.7, m.scale * (m.boss ? 0.62 : 1));
    m.face += wrap(m.yaw - m.face) * Math.min(1, dt * (m.sweep || m.dashT > 0 ? 24 : 10));
  }

  /** Toda decisão de rota, esquiva e aterrissagem usa a mesma regra. */
  private dangerous(m: Mob, q: Position) {
    if (m.team === "wild" && this.on.protectedAt(q)) return true;
    if (m.flight || m.def.fly || m.boss || !this.on.world.cell) return false;
    const { world } = this.on;
    const x = Math.floor(q.x), y = Math.floor(q.y), z = Math.floor(q.z);
    if (m.def.el !== "fogo" && (this.on.lavaAt?.(x, y, z) || world.cell(x, y, z) === M.LAVA)) return true;
    if (world.isWater(x, y, z))
      return !canSwim(m.kind) && !world.isWater(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z));
    return !safeFloor(m.def, world.cell(x, y - 1, z));
  }

  pushFlyer(m: Mob, dx: number, dz: number) {
    if (m.flight) this.move(m, dx, dz);
  }

  private move(m: Mob, dx: number, dz: number) {
    if (m.team === "wild" && this.on.protectedAt({ x: m.x + dx, y: m.y, z: m.z + dz })) {
      m.stuck++;
      return;
    }
    if (m.flight) {
      const x = m.x, z = m.z;
      flyAcross(this.on.world, m, dx, dz);
      if (Math.hypot(m.x - x, m.z - z) < Math.hypot(dx, dz) * 0.4 && !m.act) {
        const up = flightRoom(this.on.world, m, m.x, m.y + 0.4, m.z);
        m.flight.avoid = up ? 0.38 : -0.42;
      }
      return;
    }
    // A perseguição, o cerco e o recuo nunca jogam o corpo em uma ravina.
    // Saltos, escavação e investidas especiais continuam seguindo a própria trajetória.
    if (!m.def.fly && !m.act && !m.leap && !m.under &&
      (Math.floor(m.x + dx) !== Math.floor(m.x) || Math.floor(m.z + dz) !== Math.floor(m.z)) &&
      this.on.world.floorY(m.x + dx, m.z + dz, m.y + 1.05) < m.y - 3) {
      m.stuck++;
      return;
    }
    if (!m.def.fly && !m.leap && !m.under && !m.boss &&
      (Math.floor(m.x + dx) !== Math.floor(m.x) || Math.floor(m.z + dz) !== Math.floor(m.z))) {
      const x = m.x + dx, z = m.z + dz;
      const y = this.on.world.floorY(x, z, m.y + 1.05);
      if (this.dangerous(m, { x, y, z })) {
        m.stuck++;
        return;
      }
    }
    const x = m.x;
    const z = m.z;
    this.on.slide(m, dx, dz, MOB_R);
    const want = Math.hypot(dx, dz);
    if (want > 0.004) m.stuck = Math.hypot(m.x - x, m.z - z) < want * 0.35 ? m.stuck + 1 : Math.max(0, m.stuck - 2);
  }

  /* ---------- sentidos ---------- */

  private targetOf(m: Mob): Prey | null {
    const p = this.on.hero;
    if (m.team === "wild" && this.on.protectedAt(p)) return null;
    if (m.team === "wild" && m.provoked > 0) {
      if (m.attacker === -1 && !p.dead) return { x: p.x, y: p.y, z: p.z, mob: null };
      const by = this.mobs.find(o => o.team === "ally" && o.alive && o.id === m.attacker);
      if (by && !this.on.protectedAt(by)) return { x: by.x, y: by.y + by.alt, z: by.z, mob: by };
      m.provoked = 0;
    }
    let best: Mob | null = null;
    let bd = m.team === "ally" ? 17 : 14;
    for (const o of this.mobs) {
      if (!o.alive || o.team === m.team || (o.boss && o.asleep > 0) || this.gone(o)) continue;
      const d = Math.hypot(o.x - m.x, o.y + o.alt - m.y - m.alt, o.z - m.z);
      // Não abandonar uma presa acessível por alguém atrás de uma parede ou no outro andar.
      if (d < bd && (m.team !== "wild" || !this.on.protectedAt(o)) &&
        lineOfSight(this.on.world, { x: m.x, y: m.y + m.alt + 1, z: m.z }, { x: o.x, y: o.y + o.alt + 1, z: o.z })) {
        bd = d;
        best = o;
      }
    }
    if (m.team === "ally") return best ? { x: best.x, y: best.y + best.alt, z: best.z, mob: best } : null;
    const dp = p.dead ? 1e9 : Math.hypot(p.x - m.x, p.y - m.y - m.alt, p.z - m.z);
    if (best && bd + 1.5 < dp) return { x: best.x, y: best.y + best.alt, z: best.z, mob: best };
    if (p.dead) return null;
    // Isca no chão: ele vai no boneco. Boss não cai nessa.
    const bait = m.boss ? null : this.on.bait(m.x, m.z);
    return bait ? { x: bait.x, y: bait.y, z: bait.z, mob: null, bait: true } : { x: p.x, y: p.y, z: p.z, mob: null };
  }

  /** Sensores escalonados. Um ruído atrás da parede dá uma pista, nunca uma mira. */
  private observe(m: Mob, target: Prey | null, dt: number) {
    const focus = target ? target.mob?.id ?? (target.bait ? -2 : -1) : 0;
    m.senseT -= dt;
    if (m.senseT > 0 && m.focus === focus) return;
    m.senseT = 0.12 + Math.random() * 0.08;
    m.focus = focus;
    m.sees = false;
    if (!target || m.age < 0.4 || (this.fight && !m.minion) || m.restT > 0) return;
    if (m.kind === "aranha" && !m.minion && m.mind === "calmo" && m.provoked <= 0 &&
      daylight(this.on.world, m, this.on.hour?.() ?? 12) > 8) return;
    const noise = target.mob ? Math.min(1, target.mob.speed / 4) : target.bait ? 1 : this.on.noise();
    const base = m.def.aggro * (1 + rankIndex(m.rank) * 0.04);
    const contact = perceive(this.on.world, m, target, noise, base, m.mind === "caca" || m.mind === "busca");
    if (!contact) return;
    m.sees = contact === "direto";
    m.lastX = target.x;
    m.lastZ = target.z;
    m.blind = 0;
    if (m.mind === "calmo" || m.mind === "busca") this.notice(m, 0, true, target);
  }

  /** Percebeu. Avisa os parecidos em volta, que percebem um instante depois. */
  private notice(m: Mob, delay: number, spread = true, source: {x: number; z: number} = this.on.hero) {
    if (m.team !== "wild" || m.mind === "caca" || m.mind === "casa" || m.boss || m.restT > 0) return;
    const first = m.mind !== "busca";
    m.mind = "caca";
    m.blocked = 0;
    m.anchorX = m.x;
    m.anchorZ = m.z;
    m.aggro = true;
    m.blind = 0;
    m.path = [];
    m.react = delay + 0.22;
    m.lastX = source.x;
    m.lastZ = source.z;
    if (first) {
      this.on.float(m.x, m.y + m.crown * m.scale + m.alt + 0.35, m.z, "!", "#ffcf4a");
      if (spread && m.kind.startsWith("lobo")) this.on.audio.signal("howl");
      else if (spread) this.on.audio.alert();
    }
    if (!spread) return;
    for (const o of this.mobs) {
      if (o === m || !o.alive || o.team !== "wild" || o.boss || o.mind === "caca") continue;
      const near = Math.hypot(o.x - m.x, o.z - m.z);
      if (Math.abs(o.y - m.y) < 4 && near < (o.kind === m.kind ? 13 : 5) &&
        lineOfSight(this.on.world, { x: m.x, y: m.y + 1, z: m.z }, { x: o.x, y: o.y + 1, z: o.z }))
        this.notice(o, 0.15 + near * 0.05, false, source);
    }
  }

  /* ---------- decidir ---------- */

  private think(m: Mob, dt: number) {
    const target = this.targetOf(m);
    const p = this.on.hero;
    if (m.boss) {
      if (target) this.duel(m, target, dt);
      return;
    }
    if (m.team === "ally") {
      if (target) this.duel(m, target, dt);
      else {
        if (m.flight) m.flight.targetY = p.y;
        const bx = p.x + Math.sin(p.yaw) * 1.8;
        const bz = p.z + Math.cos(p.yaw) * 1.8;
        const d = Math.hypot(bx - m.x, bz - m.z);
        if (d > 24) {
          m.x = m.ox = bx;
          m.z = m.oz = bz;
          m.y = m.oy = this.on.world.floorY(bx, bz, p.y + 1);
        } else if (d > 1.2) this.go(m, bx, bz, m.def.speed * 1.15, dt);
      }
      return;
    }

    this.observe(m, target, dt);
    if (!m.sees) m.blind += dt;
    m.mindT -= dt;
    const home = Math.hypot(m.x - m.homeX, m.z - m.homeZ);

    if (m.mind === "caca") {
      if (!target || home > 26) {
        this.goHome(m);
        return;
      }
      // A Árvore Devoradora finca as raízes sob o olhar do herói. Ao receber
      // dano ainda pode retaliar, e ataques já anunciados terminam normalmente.
      if (m.kind === "arvore" && !m.provoked && m.sees && !target.mob && !target.bait) {
        const dx = m.x - p.x, dz = m.z - p.z;
        if (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz > Math.hypot(dx, dz) * 0.82) {
          this.turn(m, p.x, p.z, dt, 5);
          return;
        }
      }
      // Uma pista sonora constante não deve manter o bicho preso a uma parede.
      if (Math.hypot(m.anchorX - m.x, m.anchorZ - m.z) > 0.8) {
        m.anchorX = m.x;
        m.anchorZ = m.z;
        m.blocked = 0;
      } else if (!m.sees || (!m.flight && !m.def.shoots && Math.abs(target.y - m.y) > 2.6 + m.scale * 0.4)) {
        m.blocked += dt;
        if (m.blocked > 5) {
          m.restT = 3;
          this.goHome(m);
          return;
        }
      } else m.blocked = 0;
      if (m.react > 0) {
        this.turn(m, m.lastX, m.lastZ, dt, 14);
        return;
      }
      // Cria fraca e ferida foge para o bando.
      if (m.hp < m.max * 0.22 && rankIndex(m.rank) <= 2 && m.temper !== "vazio" && m.temper !== "tocaia" && !m.minion && !m.fury) {
        m.mind = "fuga";
        m.mindT = 4.5;
        m.fury = true;
        this.on.float(m.x, m.y + m.crown * m.scale + 0.3, m.z, "foge", "#c9d6a4");
        return;
      }
      if (!m.sees) {
        // Perdeu de vista: vai até onde viu por último.
        const d = Math.hypot(m.lastX - m.x, m.lastZ - m.z);
        if (d > 0.7 && m.blind < 7.5) {
          this.go(m, m.lastX, m.lastZ, m.def.speed * this.pace(m), dt, true);
          return;
        }
        m.mind = "busca";
        m.path = [];
        m.mindT = 4.5;
        m.wx = m.x;
        m.wz = m.z;
        this.on.float(m.x, m.y + m.crown * m.scale + 0.35, m.z, "?", "#c9c0a8");
        return;
      }
      this.duel(m, target, dt);
      return;
    }

    if (m.mind === "fuga") {
      const buddy = this.mobs.find((o) => o !== m && o.alive && o.team === "wild" && !o.boss && Math.abs(o.y - m.y) < 4 && Math.hypot(o.x - m.x, o.z - m.z) < 18 && Math.hypot(o.x - m.lastX, o.z - m.lastZ) > 6);
      const ax = m.x - m.lastX;
      const az = m.z - m.lastZ;
      const d = Math.hypot(ax, az) || 1;
      const tx = buddy ? buddy.x : m.x + (ax / d) * 6;
      const tz = buddy ? buddy.z : m.z + (az / d) * 6;
      this.go(m, tx, tz, m.def.speed * 1.12, dt);
      if (buddy && Math.hypot(buddy.x - m.x, buddy.z - m.z) < 2.6) {
        this.notice(buddy, 0.1, true, {x:m.lastX, z:m.lastZ});
        m.mindT = 0;
      }
      if (m.mindT <= 0) {
        m.hp = Math.min(m.max, m.hp + m.max * 0.15);
        m.mind = "calmo";
        this.notice(m, 0, false, {x:m.lastX, z:m.lastZ});
      }
      return;
    }

    if (m.mind === "busca") {
      if (Math.hypot(m.wx - m.x, m.wz - m.z) < 0.7) {
        const a = Math.random() * TAU;
        m.wx = m.lastX + Math.cos(a) * 3.5;
        m.wz = m.lastZ + Math.sin(a) * 3.5;
      }
      this.go(m, m.wx, m.wz, m.def.speed * 0.6, dt);
      if (m.mindT <= 0) this.goHome(m);
      return;
    }

    if (m.mind === "casa") {
      if (home < 3) {
        m.mind = "calmo";
        m.hp = m.max;
      } else this.go(m, m.homeX, m.homeZ, m.def.speed * 0.8, dt);
      return;
    }

    // Um arco contínuo sobre o território, com sentido e fase individuais.
    if (m.flight) {
      const a = m.id * 2.4 + m.age * m.orbit * Math.min(0.48, m.def.speed * 0.095);
      this.go(m, m.homeX + 6 * Math.cos(a), m.homeZ + 4.5 * Math.sin(a), m.def.speed * 0.82, dt);
      return;
    }
    // Calmo: passeia, para, olha em volta. O de tocaia nem isso.
    if (m.temper === "tocaia") return;
    if (m.mindT <= 0) {
      const idle = Math.random() < 0.45;
      const a = Math.random() * TAU;
      m.wx = idle ? m.x : m.homeX + Math.cos(a) * 5.5;
      m.wz = idle ? m.z : m.homeZ + Math.sin(a) * 5.5;
      m.mindT = 2 + Math.random() * 3.5;
      if (idle) m.yaw += (Math.random() - 0.5) * 2;
    }
    if (Math.hypot(m.wx - m.x, m.wz - m.z) > 0.6) this.go(m, m.wx, m.wz, m.def.speed * 0.38, dt);
  }

  private goHome(m: Mob) {
    m.mind = "casa";
    m.sees = false;
    m.focus = m.pathT = m.provoked = m.blocked = 0;
    m.aggro = false;
    m.path = [];
  }

  private pace(m: Mob) {
    return (0.96 + rankIndex(m.rank) * 0.025) * (m.slow > 0 ? 0.42 : (m.nauseaUntil ?? 0) > this.t ? 0.9 : 1) * (m.fury ? 1.16 : 1) * (m.rageT > 0 ? 1.3 : 1) * (m.phase2 ? 1.12 : 1);
  }

  /** A matilha divide a aproximação e conserva as posições mesmo com a câmera girando. */
  private packGoal(m: Mob, target: Prey, near: number) {
    const packmate = (o: Mob) => o !== m && o.alive && o.team === m.team && o.kind === m.kind &&
      o.mind === "caca" && o.focus === m.focus && Math.abs(o.y - m.y) < 3 &&
      Math.hypot(o.x - target.x, o.z - target.z) <= 14;
    let lead = m;
    for (const o of this.mobs) if (o.id < lead.id && packmate(o)) lead = o;
    if (lead === m) return target;
    // O mais à direita vai pela direita. Assim dois lobos não precisam atravessar um ao outro.
    const side = (o: Mob) => (target.x - lead.x) * (o.z - lead.z) - (target.z - lead.z) * (o.x - lead.x);
    let before = 0;
    let after = 0;
    const at = side(m);
    for (const o of this.mobs) {
      if (o === lead || !packmate(o)) continue;
      const pos = side(o);
      if (pos < at || (pos === at && o.id < m.id)) before++;
      else after++;
    }
    const right = before > after || (before === after && at >= 0);
    const slot = 2 * Math.min(before, after) + (right ? 1 : 2);
    return flankGoal(lead, target, slot, near + 1.55);
  }

  private canShoot(m: Mob, target: Position) {
    const y = m.y + m.alt + 1.05 * Math.max(0.8, m.scale);
    return lineOfSight(this.on.world, {x:m.x, y, z:m.z}, {x:target.x, y:target.y + 0.95, z:target.z});
  }

  /** A luta: escolhe golpe, distância, lado e hora de se esquivar. */
  private duel(m: Mob, target: Prey, dt: number) {
    const p = this.on.hero;
    const dx = target.x - m.x;
    const dz = target.z - m.z;
    const d = Math.hypot(dx, dz) || 1;
    const cls = CLASSES[m.rank];
    const reach = m.def.shoots ? m.def.range : m.def.range * (m.boss ? 1 : 0.55 + m.scale * 0.45);
    const near = m.def.shoots ? 1.6 + m.scale * 0.5 : reach;
    this.turn(m, target.x, target.z, dt, m.boss ? 3.6 : 8);
    const flight = m.flight;
    if (flight) approach(flight, m, target.y, d, dt);
    const high = flight?.phase === "alto";
    const low = flight && !high;

    // Sob pressão o arqueiro recua para um ângulo de tiro, se houver espaço.
    if (!flight && m.team === "wild" && !m.boss && m.def.shoots && d < 3.25 &&
      m.dodgeCd <= 0 && m.hopT <= 0 && m.slow <= 0) {
      const step = retreat(this.on.world, m, target, m.orbit, (q) => this.dangerous(m, q));
      m.dodgeCd = step ? 3.4 : 0.7;
      if (step) {
        m.hopT = 0.3;
        m.hopX = step.x / m.hopT;
        m.hopZ = step.z / m.hopT;
        m.lift += 0.18;
        this.on.audio.jump();
        return;
      }
    }

    // Esquiva: lê o golpe do herói. Só as classes altas são boas nisso.
    if (!low && !m.boss && !target.mob && !target.bait && m.team === "wild" && p.striking && p.poseT < 0.35 && d < 3.4 && m.dodgeCd <= 0 && m.temper !== "vazio" && m.temper !== "tocaia") {
      m.dodgeCd = 1.1;
      const facing = (-Math.sin(p.yaw) * -dx - Math.cos(p.yaw) * -dz) / d;
      if (facing > 0.6 && Math.random() < 0.06 + rankIndex(m.rank) * 0.065) {
        const s = Math.random() < 0.5 ? 1 : -1;
        m.hopT = 0.24;
        m.hopX = (-dx / d) * 4 + (-dz / d) * s * 8;
        m.hopZ = (-dz / d) * 4 + (dx / d) * s * 8;
        m.dodgeCd = 2.6;
        m.lift += 0.18;
        return;
      }
    }
    if (m.hopT > 0) return;

    const level = Math.abs(target.y - m.y) < (flight ? 1.1 : 2.6 + m.scale * 0.4);
    const busy = this.busy;
    busy.clear();
    for (const o of this.mobs) if (o !== m && o.alive && o.team === "wild" && o.act?.mv.fx.length) busy.add(o.id);
    for (const shot of this.shots) if (shot.alive && shot.team === "wild") busy.add(shot.source.id);
    for (const z of this.zones) if (z.team === "wild" && z.dmg && z.delay > 0) busy.add(z.source.id);
    const turn = !!m.boss || m.team === "ally" || (!busy.has(m.id) && busy.size < (this.on.save.kills ? 2 : 1));

    // O rasante chega ao alcance da espada antes de armar o ataque. O retorno
    // ao alto dá distância aos arqueiros, que só disparam com mira livre.
    const canStrike = !flight ? level || m.def.shoots
      : high ? d > 3 : level && (!!m.boss || flight.phase === "pouso");
    if (turn && m.pickT <= 0 && m.after <= 0 && m.cd <= 0 && canStrike) {
      m.pickT = 0.16;
      if (!m.boss && !this.canShoot(m, target)) {
        m.orbit *= -1;
        m.orbitT = 0.8;
        m.pickT = 0.45;
        return;
      }
      const vulnerable = !target.mob && !target.bait && m.team === "wild" && p.stamina <= 0;
      const mv = this.choose(m, d, cls.skills, near, vulnerable);
      if (mv) {
        this.start(m, mv.mv, mv.basic);
        return;
      }
    }

    // Posição: cada temperamento ocupa um lugar diferente.
    // Fecha o espaço extra da arena, mas desacelera antes de armar o golpe.
    const pursuit = m.boss ? 1 + Math.min(0.6, Math.max(0, d - 10) * 0.06) : 1;
    const speed = m.def.speed * this.pace(m) * pursuit * (flight?.phase === "rasante" ? 1.5 : 1);
    if (m.orbitT <= 0) {
      m.orbitT = 1.2 + Math.random() * 1.8;
      if (Math.random() < 0.4) m.orbit *= -1;
    }
    let want = near * 0.78;
    let circle = 0;
    if (low) {
      want = m.boss ? 2.1 : Math.min(1.45, near * 0.78);
    } else if (high) {
      want = m.def.shoots ? Math.min(m.def.range * 0.72, 6.4) : 4.4;
      circle = d > 2 ? 0.66 : 0.25;
    } else if (m.def.shoots) {
      want = Math.min(m.def.range * 0.72, 6.4);
      circle = 0.45;
    } else if (m.boss) {
      if (m.cd > 0 && d < reach * 1.5) {
        want = reach * 1.05;
        circle = 0.35;
      }
    } else if (m.temper === "bando" && (!turn || m.cd > 0.25)) {
      want = near + 1.7;
      circle = 0.85;
    } else if (!turn) {
      want = near + 2.2;
      circle = 0.4;
    } else if (m.cd > 0.3 && m.temper === "frente") {
      want = near * 1.1;
      circle = 0.3;
    }
    if (d > want + 1.6) {
      const dest = !flight && m.team === "wild" && m.temper === "bando" && d < 13 && d > near + 2.15
        ? this.packGoal(m, target, near) : target;
      this.go(m, dest.x, dest.z, speed, dt);
      this.turn(m, target.x, target.z, dt, m.boss ? 3 : 7);
      return;
    }
    m.path = [];
    const gap = d - want;
    const push = Math.abs(gap) < 0.3 ? 0 : Math.max(-0.75, Math.min(1, gap));
    const ux = dx / d;
    const uz = dz / d;
    this.move(m, (ux * push - uz * circle * m.orbit) * speed * dt, (uz * push + ux * circle * m.orbit) * speed * dt);
    if (m.stuck > 6) {
      m.orbit *= -1;
      m.stuck = 0;
    }
  }

  /** Pesa os golpes possíveis nesta distância e sorteia um. */
  private choose(m: Mob, d: number, open: number, near: number, vulnerable: boolean): { mv: Move; basic: boolean } | null {
    const grow = m.boss ? 0 : Math.max(0, (m.scale - 1) * 0.6);
    const list = m.def.skills;
    const life = m.hp / m.max;
    if (m.boss && this.ultimateReady(m)) {
      const mv = list.find(s => s.ultimate);
      if (mv) return { mv, basic: false };
    }
    let sum = 0;
    const can: { i: number; w: number }[] = [];
    const n = m.boss ? list.length : Math.min(list.length, m.team === "ally" ? Math.min(1, open) : open);
    for (let i = 0; i < n; i++) {
      const s = list[i];
      if (s.ultimate || m.skillCd[i] > 0 || d < s.min || d > s.max + grow || (s.below !== undefined && life > s.below)) continue;
      const stage = m.phase3 ? 3 : m.phase2 ? 2 : 1;
      if (s.phase && (s.phase > stage || (s.phase === 1 && stage > 1))) continue;
      // O primeiro ataque completo da segunda fase apresenta o desenho desse chefe.
      if (m.boss && m.phase2 && !m.phase3 && m.combo === -1 && s.fx[0]?.[1].k === "formation") {
        m.combo = 0;
        m.skillCd[i] = s.cd;
        return { mv: s, basic: false };
      }
      if (m.flight?.phase === "alto" && !s.fx.some(([, f]) =>
        f.k === "soar" || f.k === "orbit" || (!m.boss && (f.k === "bolts" || f.k === "rain")))) continue;
      if (s.fx.some(([, f]) => f.k === "summon") && this.mobs.filter((o) => o.minion && o.alive).length >= MAX_MINIONS) continue;
      // Se a presa ficou sem fôlego, há uma abertura para uma investida.
      const punish = vulnerable && !m.boss && s.fx.some(([, f]) => f.k === "dash" || f.k === "leap");
      const w = (s.weight ?? 1) * (m.boss ? 1 : 1.4) * (d > near && s.max > near + 1 ? 1.5 : 1) * (punish ? 2 : 1);
      can.push({ i, w });
      sum += w;
    }
    const basic = !m.boss && d < (m.def.shoots ? m.def.range : near * 1.02);
    const wb = basic ? 1.5 : 0;
    // Longe e sem golpe básico, a cria nem sempre gasta a habilidade: fecha a distância.
    if (!m.boss && !basic && sum > 0 && Math.random() > (vulnerable ? 0.55 : 0.3)) return null;
    if (sum + wb <= 0) return null;
    let r = Math.random() * (sum + wb);
    for (const c of can) {
      r -= c.w;
      if (r <= 0) {
        m.skillCd[c.i] = list[c.i].cd * CLASSES[m.rank].haste * (m.boss ? (m.phase2 ? 0.8 : 1) : 1.1) * (0.85 + Math.random() * 0.3);
        return { mv: list[c.i], basic: false };
      }
    }
    if (!basic) return null;
    const hits = this.basicOf(m.def);
    m.combo = (m.combo + 1 + Math.floor(Math.random() * 1.4)) % hits.length;
    if (m.def.shoots && hits.length > 1) {
      // Quem tem arco e garras só tenta arranhar de perto.
      const close = d < 2.1;
      const suited = hits.find((hit) => hit.fx[0][1].k === (close ? "cone" : "bolts"));
      if (suited) return { mv: suited, basic: true };
      if (!close) return null;
    }
    return { mv: hits[m.combo], basic: true };
  }

  private basicOf(def: MonsterDef): Move[] {
    const old = this.basics.get(def.kind);
    if (old) return old;
    const slow = 0.34 + def.scale * 0.12;
    const made = def.hits.map((anim): Move => {
      const shot = def.shoots && anim !== "garra" && anim !== "estocada" && anim !== "abraco";
      const heavy = anim === "cutelo" || anim === "pancada";
      return {
        name: def.kind === "esqueleto" && shot ? "Arco · interrompa o disparo" : def.kind === "arvore" ? "Raiz erguida · pule" : "", anim, wind: shot ? 0.55 : heavy ? slow * 1.35 : slow, act: 0.16, rest: heavy ? 0.5 : 0.34, min: 0, max: def.range, cd: 0,
        fx: [[0, shot ? { k: "bolts", n: 1, fan: 0, spd: 10.5, m: 1 } : { k: "cone", r: def.shoots ? 2.2 : def.range, arc: anim === "estocada" ? 1.1 : 1.7, m: heavy ? 1.3 : 1 }]],
      };
    });
    this.basics.set(def.kind, made);
    return made;
  }

  /* ---------- andar ---------- */

  private turn(m: Mob, x: number, z: number, dt: number, rate: number) {
    const want = Math.atan2(-(x - m.x), -(z - m.z));
    const diff = wrap(want - m.yaw);
    const most = rate * dt;
    m.yaw += Math.max(-most, Math.min(most, diff));
  }

  /** A tecelã escala uma face vertical contínua. O espaço para as pernas e
   * a saída são revistos durante a escalada para lidar com obras do jogador. */
  private climbWall(m: Mob, dt: number) {
    const top = m.climb!;
    const w = this.on.world;
    const x = Math.floor(top.x), z = Math.floor(top.z);
    const bx = Math.floor(m.x), bz = Math.floor(m.z);
    let blocked = m.stun > 0 || m.daze > 0 || m.act || this.dangerous(m, top) ||
      w.solid(x, top.y, z) || w.solid(x, top.y + 1, z) || this.on.protectedAt(this.on.hero);
    for (let y = Math.floor(m.y); !blocked && y < top.y; y++) {
      blocked = !w.solid(x, y, z) || w.solid(bx, y + 2, bz);
    }
    if (blocked) {
      m.climb = undefined;
      return false;
    }
    this.turn(m, top.x, top.z, dt, 9);
    m.face = m.yaw;
    m.speed = 3;
    m.phase += dt * 14;
    m.alt = Math.min(top.y - m.y, m.alt + dt * 3.5);
    if (m.alt < top.y - m.y) return true;
    const dx = top.x - m.x, dz = top.z - m.z;
    const left = Math.hypot(dx, dz);
    const step = Math.min(1, 3 * dt / (left || 1));
    m.x += dx * step;
    m.z += dz * step;
    if (Math.floor(m.x) === x && Math.floor(m.z) === z) {
      m.y = top.y;
      m.alt = m.stuck = m.pathT = 0;
      m.climb = undefined;
      m.path = [];
      m.senseT = 0;
    }
    return true;
  }

  private wallAhead(m: Mob, x: number, z: number) {
    if (m.stuck < 2 || m.mind !== "caca" || m.alt > 0.08 ||
      (m.kind !== "aranha" && m.kind !== "aranhaSombra")) return false;
    const dx = x - m.x, dz = z - m.z;
    const side = Math.abs(dx) > Math.abs(dz);
    const tx = Math.floor(m.x) + (side ? Math.sign(dx) : 0);
    const tz = Math.floor(m.z) + (side ? 0 : Math.sign(dz));
    if (Math.hypot(tx + 0.5 - m.x, tz + 0.5 - m.z) > 1.08) return false;
    const w = this.on.world;
    let ty = Math.floor(m.y);
    while (ty - m.y <= 4 && w.solid(tx, ty, tz)) ty++;
    if (ty - m.y < 2 || ty - m.y > 4) return false;
    m.climb = { x: tx + 0.5, y: ty, z: tz + 0.5 };
    return true;
  }

  /** Um único A* por quadro. A rota dura até chegar ou até a presa mudar de lugar. */
  private go(m: Mob, x: number, z: number, speed: number, dt: number, track = false) {
    if (m.flight) {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d < 0.05) return;
      const step = Math.min(1, speed * dt / d);
      this.turn(m, x, z, dt, 6);
      this.move(m, (x - m.x) * step, (z - m.z) * step);
      return;
    }
    if (this.wallAhead(m, x, z)) return;
    const end = m.path[m.path.length - 1];
    if (end && m.pathT <= 0 && Math.hypot(end.x - x, end.z - z) > 2.5) m.path = [];
    if ((m.stuck > 5 || (track && !m.path.length)) && m.pathT <= 0 && this.pathBudget > 0) {
      this.pathBudget--;
      m.pathT = 0.75 + (m.id % 4) * 0.08;
      m.stuck = 0;
      m.path = findPath(this.on.world, m.x, m.y, m.z, x, z, 132,
        (q) => this.dangerous(m, q));
    }
    while (m.path.length && Math.hypot(m.path[0].x - m.x, m.path[0].z - m.z) < 0.24) m.path.shift();
    const tx = m.path[0]?.x ?? x;
    const tz = m.path[0]?.z ?? z;
    const dx = tx - m.x;
    const dz = tz - m.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    // Quem anda não se joga de penhasco sem estar caçando.
    const step = Math.min(d, speed * dt);
    if (m.mind === "calmo") {
      const ahead = this.on.world.floorY(m.x + (dx / d) * 0.8, m.z + (dz / d) * 0.8, m.y + 1.05);
      if (ahead < m.y - 2) {
        m.mindT = 0;
        return;
      }
    }
    this.move(m, (dx / d) * step, (dz / d) * step);
    this.turn(m, tx, tz, dt, 9);
  }

  /* ---------- golpes ---------- */

  private haste(m: Mob) {
    if (m.boss) return m.phase2 ? 0.86 : 1;
    return CLASSES[m.rank].haste * (m.fury ? 0.85 : 1) * (m.rageT > 0 ? 0.8 : 1);
  }

  private ultimateReady(m: Mob) {
    const state = m.ultimateAt;
    return state && !this.on.hero.dead && (this.t >= state.time || (!state.used && m.hp <= 0.74 * m.max)) && !!ultimateOf(m.kind);
  }

  private armUltimate(m: Mob, kind: RiteId) {
    const duel = this.hunts.active;
    const arena = duel ? { x: duel.center.x, z: duel.center.z, r: duel.radius } : this.fight?.lair;
    if (!arena) return;
    const spec = BOSS_ULTIMATES[kind], action = m.act!;
    m.ultimateAt = { time: this.t + spec.cd, used: true };
    const hero = this.on.hero;
    const hits = choreograph(kind, m, hero, arena);
    const base = m.boss ? this.power(m) : m.def.dmg;
    let last = 0, lastBeat = -1, audible = -1;
    m.yaw = Math.atan2(m.x - hero.x, m.z - hero.z);
    for (const hit of hits) {
      const { multiplier, ...area } = hit;
      const loud = area.delay > audible + 0.29;
      if (loud) audible = area.delay;
      last = Math.max(last, area.delay + area.dur);
      if (lastBeat < 0) lastBeat = area.delay;
      if (area.delay - lastBeat >= 0.55) {
        action.segs.push({ from: lastBeat + 0.21, hit: area.delay, anim: spec.anim });
        lastBeat = area.delay;
      }
      const y = this.ground(hit.x, hit.z, m.y);
      this.zone(m, { ...area, rite: kind, el: spec.el, dmg: multiplier * base, loud, ail: false,
        y: Math.abs(y - m.y) > 2.5 ? m.y : y });
    }
    action.mv = { ...action.mv, act: last - action.wind };
    action.total = last + action.mv.rest;
    this.show({ title: "Ultimate · " + spec.name, sub: spec.guide, kind: "forma" }, spec.wind + 0.5);
    this.on.audio.roar(0.72);
    this.fx.show?.ultimate(m, last, arena, hits[0]);
  }

  private start(m: Mob, mv: Move, basic: boolean) {
    const h = this.haste(m);
    const wind = mv.ultimate ? mv.wind : Math.max(m.boss ? 0.56 : 0.26, mv.wind * h);
    const segs: Act["segs"] = [];
    const hitAfter = (t: number) => {
      for (const [at] of mv.fx) if (at >= t - 0.001) return at;
      return t + 0.25;
    };
    segs.push({ from: 0, hit: wind, anim: mv.anim });
    for (const [at, anim] of mv.then ?? []) segs.push({ from: wind + at, hit: wind + hitAfter(at + 0.05), anim });
    m.act = { mv, t: 0, wind, total: wind + mv.act + mv.rest * h, next: 0, segs, basic };
    if (mv.ultimate) return this.armUltimate(m, ultimateOf(m.kind)!);
    if (m.boss) {
      const target = this.targetOf(m);
      if (target) m.act.aim = { x: target.x, y: target.y, z: target.z };
    }
    if (mv.name && m.team === "wild" && Math.hypot(m.x - this.on.hero.x, m.z - this.on.hero.z) < (m.boss ? 50 : 20)) {
      if (!m.boss) this.on.float(m.x, m.y + m.crown * m.scale + m.alt + 0.45, m.z, mv.name, RANK_COLOR[m.rank]);
      if (mv.anim === "urro") this.on.audio.roar(m.boss ? 0.55 : 1.1);
      else if (!basic) this.on.audio.warn();
    }
    // As áreas que o jogador precisa ler aparecem já na hora de armar.
    for (const [at, f] of mv.fx) {
      const first = this.zones.length;
      this.foretell(m, f, wind + at, basic);
      for (let i = first; i < this.zones.length; ++i) {
        const z = this.zones[i];
        if (z.landing || z.puddle) continue;
        z.gesture = m.act;
        z.contactAt = z.delay;
        if (basic && f.k === "cone") z.dur = mv.act;
      }
    }
  }

  private cancel(m: Mob) {
    if (m.act || m.leap) {
      if (m.act?.mv.ultimate) {
        this.banner = null;
        this.bannerT = 0;
        this.on.spectacle?.domains.fall();
      }
      m.lastAnim = null;
      for (const z of this.zones) {
        if (z.owner === m && (z.gesture === m.act || z.rite || ((m.boss || z.follow || z.landing) && (z.live <= 0 || z.lock < 0 || z.turn)))) z.dur = -1;
      }
    }
    m.act = null;
    m.circle = null;
    m.pullT = m.gazeT = 0;
    m.dashT = 0;
    m.sweep = null;
    if (m.leap) m.leap = null;
    m.climb = undefined;
    m.soarT = 0;
    m.sink = 0;
  }

  private runAct(m: Mob, dt: number) {
    const a = m.act!;
    a.t += dt;
    if (a.mv.ultimate) {
      if (a.t >= a.total) {
        m.act = null;
        m.lastAnim = null;
        m.senseT = 0;
        m.cd = 0.36;
      }
      return;
    }
    const target = this.targetOf(m);
    const strike = a.t - a.wind;
    // A mira de cada golpe é memorizada antes do impacto, inclusive em voo.
    // Um combo muito rápido conserva a mira anterior. Ele não vira no último quadro.
    const next = a.next < a.mv.fx.length ? a.mv.fx[a.next][0] - strike : Infinity;
    const canAim = next !== Infinity && next > (m.boss ? BOSS_LOCK : 0.16 * this.haste(m));
    if (m.boss && canAim && target) a.aim = { x: target.x, y: target.y, z: target.z };
    if (target && canAim && !m.sweep && m.dashT <= 0 && !m.leap && !m.circle) {
      this.turn(m, target.x, target.z, dt, m.boss ? 4.2 : 6);
      const f = a.mv.fx[a.next][1];
      if (f.k === "bolts" && !m.boss) a.aim = { x: target.x, y: target.y, z: target.z };
      const span = f.k === "cone" ? f.r : f.k === "disc" && f.at === "frente" ? (f.ahead ?? 1) + f.r * 0.6 : 0;
      const d = Math.hypot(target.x - m.x, target.z - m.z);
      if (span && next < 0.5 && d > span * 0.7) {
        const v = m.def.speed * (m.boss ? 1.5 : 1.15);
        this.move(m, -Math.sin(m.yaw) * v * dt, -Math.cos(m.yaw) * v * dt);
      }
    }
    while (a.next < a.mv.fx.length && a.mv.fx[a.next][0] <= strike) {
      const f = a.mv.fx[a.next][1];
      a.next++;
      if (f.k === "bolts" && !m.boss) {
        const aim = a.aim ?? target;
        a.aim = undefined;
        if (aim && this.canShoot(m, aim)) this.fire(m, f, { ...aim, mob: null }, a.basic);
      } else {
        const aim = m.boss ? (a.aim ? { ...a.aim, mob: null } : null) : target;
        this.fire(m, f, aim, a.basic);
      }
      if (!m.alive || m.act !== a) return;
    }
    if (a.t >= a.total) {
      m.act = null;
      m.senseT = 0;
      m.lastAnim = null;
      m.cd = m.boss ? (m.phase3 ? 0.10 : m.phase2 ? 0.18 : 0.38) + Math.random() * 0.3 : (0.5 + Math.random() * 0.8) * this.haste(m) + (a.basic ? 0 : 0.5);
    }
  }

  private power(m: Mob) {
    const base = m.boss ? m.boss.dmg * 0.8 * (1 + Math.max(0, this.on.hero.level - m.boss.heroLevel) * 0.03) : mobDmg(m.def, m.rank, m.level);
    return base * (m.rageT > 0 ? 1.3 : 1) * (m.minion ? 0.7 : 1);
  }

  private zone(m: Mob, z: Partial<Zone> & { shape: Zs; delay: number; dmg: number }): Zone {
    const made: Zone = {
      source: sourceOf(m, m.act?.mv.name || "Golpe"),
      owner: m, team: m.team, x: m.x, y: m.y, z: m.z, yaw: m.yaw, r: 1, arc: 1.6, w: 1, full: Math.max(0.01, z.delay), dur: 0.1, live: 0, tick: 0, next: 0, hits: new Set(), el: m.def.el,
      show: 1, follow: 0, lock: 0.18, ahead: 0, hold: 0, puddle: false, soft: false, loud: true, ail: true, turn: 0, wall: false, safe: null, ...z,
    };
    if (m.boss && made.follow === 1 && made.lock >= 0) made.lock = BOSS_LOCK;
    this.zones.push(made);
    return made;
  }

  /** Cria, já no começo do golpe, as áreas que avisam onde vai doer. */
  private foretell(m: Mob, f: Fx, delay: number, basic: boolean) {
    const p = this.power(m);
    const infused = !basic || !!CLASSES[m.rank].infused;
    const size = m.boss ? 1 : 0.6 + m.scale * 0.4;
    if (f.k === "cone") this.zone(m, { shape: Zs.Cone, delay, dmg: p * f.m, r: f.r * size, arc: f.arc, follow: 1, show: f.tell ? 0.75 : 0.42, loud: !!f.tell, ail: infused });
    else if (f.k === "disc") {
      const aimed = f.at === "alvo";
      const aim = aimed ? m.act?.aim : undefined;
      this.zone(m, { shape: Zs.Disc, delay, dmg: p * f.m, r: f.r * (aimed ? 1 : size),
        follow: aimed ? 2 : 1, ahead: f.at === "frente" ? (f.ahead ?? 1) : 0,
        lock: aimed ? (m.boss ? Math.min(delay, 0.42 + f.r / 7) : Math.min(0.45, delay * 0.5)) : 0.12,
        hold: f.hold ?? 0, ...aim });
    } else if (f.k === "line") this.zone(m, { shape: Zs.Line, delay, dmg: p * f.m, r: f.len, w: f.w, follow: 1, lock: 0.2 });
    else if (f.k === "dash" && f.m > 0)
      this.zone(m, { shape: Zs.Line, delay, dmg: 0, r: f.d, w: f.w * size * 2, follow: 1, lock: 0.12, show: 0.8, dur: 0.01, charge: true });
    else if (f.k === "breath")
      this.zone(m, { shape: Zs.Cone, delay, dmg: 0, r: f.r * size, arc: f.arc, offset: -f.sweep / 2, follow: 1, show: 0.65, dur: 0.01 });
    else if (f.k === "beam")
      this.zone(m, { shape: Zs.Line, delay, dmg: 0, r: f.len, w: f.w, offset: -f.sweep / 2, follow: 1, show: 0.7, dur: 0.01 });
    else if (f.k === "erupt") {
      const n = f.fan ?? 1;
      for (let i = 0; i < n; i++) {
        this.zone(m, { shape: Zs.Line, delay, dmg: 0, r: f.len + (m.boss ? m.scale * 0.5 : 0.7),
          w: f.r * 2, follow: 1, offset: eruptionAngle(i, n), show: 0.55, dur: 0.01, lock: 0.12 });
      }
    }
  }

  /** Executa uma peça do golpe na hora certa. */
  private fire(m: Mob, f: Fx, target: { x: number; y: number; z: number; mob: Mob | null } | null, basic: boolean) {
    const on = this.on;
    const p = this.power(m);
    const hex = ELEMENTS[m.def.el].color;
    const fx = -Math.sin(m.yaw);
    const fz = -Math.cos(m.yaw);
    const size = m.boss ? 1 : 0.6 + m.scale * 0.4;
    const infused = !basic || !!CLASSES[m.rank].infused;
    const muzzle = m.boss ? m.crown * m.scale * 0.55 : 1.05 * Math.max(0.8, m.scale);
    const tx = target?.x ?? m.x + fx * 5;
    const tz = target?.z ?? m.z + fz * 5;
    const ty = (target?.y ?? m.y) + 0.95;
    switch (f.k) {
      case "formation": {
        const arena = this.fight?.lair;
        if (!arena || !m.boss) return;
        const points = formation(m.kind, arena, { x: tx, z: tz }, m.yaw, m.phase3);
        const marks: Zone[] = [];
        for (const [i, point] of points.entries()) {
          marks.push(this.zone(m, { shape: Zs.Disc, ...point, dmg: p * f.m, loud: i % 5 === 0, show: 0.8 }));
        }
        this.fx.show?.blades(m, marks);
        on.audio.warn();
        return;
      }
      case "cone":
        this.on.audio.swing(!!m.boss || !basic);
        return;
      case "wave":
        this.zone(m, { shape: Zs.Ring, delay: 0, dmg: p * f.m, r: f.r, dur: f.r / 8.5 });
        on.shake(m.boss ? 0.34 : 0.14);
        on.audio.boom(m.boss ? 0.8 : 1.2);
        this.fx.bursts.emit(m.x, m.y + 0.15, m.z, { n: m.boss ? 30 : 14, color: hex, size: 0.36, speed: 5, up: 1, life: 0.6, spread: m.scale * 0.4 });
        return;
      case "erupt": {
        const fan = f.fan ?? 1;
        for (let j = 0; j < fan; j++) {
          const off = eruptionAngle(j, fan);
          const a = m.yaw + off;
          for (let i = 0; i < f.n; i++) {
            const d = (m.boss ? m.scale * 0.5 : 0.7) + ((i + 0.6) * f.len) / f.n;
            const x = m.x - Math.sin(a) * d;
            const z = m.z - Math.cos(a) * d;
            this.zone(m, { shape: Zs.Disc, delay: (m.boss ? 0.24 : 0.06) + i * 0.075, dmg: p * f.m, r: f.r, x, z, y: this.ground(x, z, m.y), show: 0.5, loud: j === 0 && i % 2 === 0 });
          }
        }
        return;
      }
      case "rain": {
        for (let i = 0; i < f.n; i++) {
          // O primeiro cai na mira já gravada, os demais se espalham em volta.
          const a = Math.random() * TAU;
          const d = i % 5 === 0 ? 0 : Math.sqrt(Math.random()) * f.area;
          const x = tx + Math.cos(a) * d;
          const z = tz + Math.sin(a) * d;
          this.zone(m, { shape: Zs.Disc, delay: 0.75 + i * f.gap, dmg: p * f.m, r: f.r, x, z, y: this.ground(x, z, m.y, 3), loud: i % 2 === 0, follow: i % 5 === 0 && !m.boss ? 2 : 0, lock: 0.6 });
        }
        return;
      }
      case "pool": {
        const at = f.at === "alvo" ? [tx, tz] : f.at === "frente" ? [m.x + fx * (f.ahead ?? 2), m.z + fz * (f.ahead ?? 2)] : [m.x, m.z];
        if (f.at === "alvo") this.lob(m, at[0], at[1], muzzle, hex);
        this.zone(m, { shape: Zs.Disc, delay: 0.55, dmg: p * f.m, r: f.r, x: at[0], z: at[1], y: this.ground(at[0], at[1], m.y), dur: f.dur, tick: 0.55, puddle: true, soft: true });
        return;
      }
      case "breath":
        m.sweep = { t: 0, full: f.dur, yaw: m.yaw, arc: f.sweep };
        m.yaw = m.sweep.yaw - f.sweep / 2;
        this.zone(m, { shape: Zs.Cone, delay: 0, dmg: p * f.m, r: f.r * size, arc: f.arc, dur: f.dur, tick: 0.3, follow: 1, lock: -1, show: 0.25, soft: true });
        on.audio.breath(f.dur);
        return;
      case "beam":
        m.sweep = { t: 0, full: f.dur, yaw: m.yaw, arc: f.sweep };
        m.yaw = m.sweep.yaw - f.sweep / 2;
        this.zone(m, { shape: Zs.Line, delay: 0, dmg: p * f.m, r: f.len, w: f.w, dur: f.dur, tick: 0.34, follow: 1, lock: -1, show: 0.4, soft: true });
        on.audio.breath(f.dur);
        return;
      case "bolts": {
        const base = Math.atan2(-(tx - m.x), -(tz - m.z));
        const dist = Math.hypot(tx - m.x, tz - m.z) || 1;
        const y = m.y + m.alt + muzzle;
        // O projétil nasce adiante do corpo. Descontar esse trecho da trajetória vertical.
        const rise = (ty - y) / (m.boss || m.flight ? Math.max(0.5, dist - (0.35 + m.scale * 0.3)) : dist);
        for (let i = 0; i < f.n; i++) {
          const a = base + (i - (f.n - 1) / 2) * f.fan;
          this.shoot(m, y, a, rise, f.spd, p * f.m, m.boss ? 0 : (f.homing ?? 0), (f.size ?? 1) * (m.boss ? 1.5 : 1), infused);
        }
        on.audio.shot();
        return;
      }
      case "radial":
        for (let i = 0; i < f.n; i++) this.shoot(m, m.y + 0.9, (i / f.n) * TAU + this.t, 0, f.spd, p * f.m, 0, m.boss ? 1.4 : 1, infused);
        on.audio.shot();
        return;
      case "dash":
        m.dashT = f.t;
        m.dashV = f.d / f.t;
        if (f.m > 0) this.zone(m, { shape: Zs.Disc, delay: 0, dmg: p * f.m, r: f.w * size, dur: f.t + 0.05, follow: 1, lock: -1, show: 0 });
        on.audio.swing(true);
        return;
      case "leap": {
        const d = Math.hypot(tx - m.x, tz - m.z) || 1;
        // Cai um pouco antes do alvo, para não engolir a câmera.
        const go = Math.max(0, Math.min(f.max, d - (m.boss ? m.scale * 0.35 : 0.5)));
        const x1 = m.x + ((tx - m.x) / d) * go;
        const z1 = m.z + ((tz - m.z) / d) * go;
        const y = m.flight ? (target?.y ?? m.flight.floor) + 0.18 : this.ground(x1, z1, m.y);
        if (this.dangerous(m, { x: x1, y, z: z1 }) || (!m.boss && !m.flight && !m.def.fly && y < m.y - 3) ||
          !lineOfSight(on.world, { x: m.x, y: m.y + m.alt + 0.9, z: m.z }, { x: x1, y: y + 0.9, z: z1 })) return;
        if (m.flight) {
          m.y += m.alt;
          m.alt = 0;
        }
        m.leap = { t: 0, full: f.t, x0: m.x, z0: m.z, x1, z1, h: f.h, from: m.flight ? m.y : m.alt, toY: m.flight ? y : undefined };
        m.soarT = 0;
        this.zone(m, { shape: Zs.Disc, delay: f.t, dmg: p * f.m, r: f.r * size, x: x1, z: z1, y, landing: true });
        on.audio.swing(true);
        return;
      }
      case "blink": {
        this.fx.bursts.emit(m.x, m.y + 0.8, m.z, { n: 26, color: hex, size: 0.34, speed: 2.4, up: 1.6, life: 0.6, spread: 0.7 * m.scale });
        const yaw = m.boss ? m.yaw : (target?.mob ?? on.hero).yaw;
        const back = m.boss ? 1.2 + m.scale * 0.7 : 1.5;
        const spots = [yaw, yaw + 1.2, yaw - 1.2, yaw + Math.PI];
        for (const a of spots) {
          const x = tx + Math.sin(a) * back;
          const z = tz + Math.cos(a) * back;
          const y = m.flight && !m.boss ? target?.y ?? m.y : this.ground(x, z, m.y);
          const lair = this.fight?.lair;
          if (m.boss && lair && Math.hypot(x - lair.x, z - lair.z) > lair.r - 1.6) continue;
          if (this.dangerous(m, { x, y, z })) continue;
          if (Math.abs(y - m.y) > 2.5 || (m.flight ? !flightRoom(on.world, m, x, y, z) :
            on.world.solid(Math.floor(x), y, Math.floor(z)) || on.world.solid(Math.floor(x), y + 1, Math.floor(z)))) continue;
          m.x = m.ox = x;
          m.z = m.oz = z;
          m.y = m.oy = y;
          m.lift = 0;
          break;
        }
        m.yaw = m.face = Math.atan2(-(tx - m.x), -(tz - m.z));
        m.ghost = 0.3;
        this.fx.bursts.emit(m.x, m.y + 0.8, m.z, { n: 26, color: hex, size: 0.34, speed: 2.4, up: 1.6, life: 0.6, spread: 0.7 * m.scale });
        on.audio.blink();
        return;
      }
      case "burrow":
        m.sink = f.t - 0.1;
        this.zone(m, { shape: Zs.Disc, delay: f.t, dmg: p * f.m, r: f.r * size, follow: 2, lock: m.boss ? Math.min(f.t - 0.12, 0.48 + f.r / 7) : 0.5, x: tx, z: tz }).ahead = -1;
        on.audio.boom(1.4);
        return;
      case "soar":
        m.soarH = m.flight && !m.boss ? Math.max(m.y + 1.5, (target?.y ?? m.flight.floor) + f.h) : f.h;
        m.soarT = f.t;
        this.fx.bursts.emit(m.x, m.y + 0.2, m.z, { n: 18, color: 0xd8d0c0, size: 0.4, speed: 4, up: 0.8, life: 0.6, spread: 0.8 * m.scale });
        return;
      case "summon": {
        if (this.hunts.active) return;
        let left = MAX_MINIONS - this.mobs.filter((o) => o.minion && o.alive).length;
        for (let i = 0; i < f.n && left > 0; i++) {
          const a = m.yaw + (i % 2 ? 1 : -1) * (1.2 + i * 0.4);
          const d = 1.6 + m.scale * 0.6;
          const x = m.x + Math.sin(a) * d;
          const z = m.z + Math.cos(a) * d;
          const y = this.ground(x, z, m.y, 1.5);
          const point = { x, y, z };
          if (on.protectedAt(point) || on.canSpawnAt?.(point) === false || !openGround(on.world, x, y, z) ||
            on.immersed(x, y + 0.04, z) ||
            (on.world.cell && !safeFloor(defOf(f.kind), on.world.cell(Math.floor(x), y - 1, Math.floor(z)))) ||
            this.mobs.some(o => o.alive && Math.abs(o.y - y) < 2 && Math.hypot(o.x - x, o.z - z) < 1.15)) continue;
          const slot = Math.abs(y - m.y) > 2 ? null : (this.free() ?? this.spare());
          if (!slot) continue;
          this.placeMob(slot, f.kind, RANKS[Math.max(0, Math.min(4, rankIndex(m.rank) - 3))], "wild", x, y, z, undefined, 1 + Math.floor(Math.random() * 3));
          slot.minion = true;
          left--;
          slot.max = slot.hp = Math.max(8, Math.round(slot.max * 0.55));
          slot.mind = "calmo";
          this.notice(slot, 0.4, false);
          this.fx.pillar(x, y, z, 1, 4, hex, 0.7);
          this.fx.bursts.emit(x, y + 0.3, z, { n: 14, color: hex, size: 0.26, speed: 1.6, up: 2.2, life: 0.7, spread: 0.5 });
        }
        return;
      }
      case "heal": {
        const got = Math.round(m.max * f.f * (m.minion ? 0.5 : 1));
        m.hp = Math.min(m.max, m.hp + got);
        on.float(m.x, m.y + m.crown * m.scale + 0.2, m.z, `+${got}`, "#c9d6a4");
        this.fx.bursts.emit(m.x, m.y + 0.3, m.z, { n: 18, color: 0xb0f090, size: 0.2, speed: 0.9, up: 2.6, life: 0.9, spread: 0.6 });
        return;
      }
      case "ward":
        m.wardT = f.t;
        m.wardDr = f.dr;
        on.audio.stagger();
        return;
      case "rage":
        m.rageT = f.t;
        m.flash = 1;
        // O uivo acorda o bando inteiro.
        for (const o of this.mobs) {
          if (o === m || !o.alive || o.team !== m.team || o.boss || Math.hypot(o.x - m.x, o.z - m.z) > 14) continue;
          if (o.kind === m.kind) o.rageT = f.t;
          this.notice(o, 0.3, false, {x:m.lastX, z:m.lastZ});
        }
        return;
      case "orbit": {
        const l = this.fight?.lair;
        if (!l) return;
        m.circle = { t: 0, full: f.t, a: Math.atan2(m.x - l.x, m.z - l.z), r: Math.min(l.r - 4, f.r * 1.55), h: f.h, laps: f.laps };
        this.fx.bursts.emit(m.x, m.y + 0.2, m.z, { n: 40, color: 0xd8d0c0, size: 0.5, speed: 6, up: 0.9, life: 0.8, spread: 0.8 * m.scale });
        on.audio.breath(1.2);
        on.shake(0.3);
        return;
      }
      case "pull": {
        if (f.hook && !m.act?.hooked) return;
        if (!this.clearPull(m, on.hero)) return;
        m.pullT = f.t;
        if (m.boss) this.fx.show?.pull(m, f.t);
        m.pullF = f.f;
        on.audio.breath(f.t);
        return;
      }
      case "gaze":
        m.gazeT = f.t;
        m.gazeM = f.m;
        // Um instante para parar antes de ela começar a ver.
        m.gazeTick = 0.45;
        this.show({ title: "Não se mexa", sub: "Ela só vê o que se move.", kind: "forma" }, f.t);
        on.audio.warn();
        return;
      case "cross":
        for (let i = 0; i < f.arms; i++) {
          this.zone(m, { shape: Zs.Line, delay: 0.75, dmg: p * f.m, r: f.len, w: f.w, dur: f.dur - 0.75, tick: 0.4, follow: 1, lock: -1, yaw: m.yaw + 0.5 + (i / f.arms) * TAU, turn: f.turn, show: 0.5, soft: true });
        }
        on.audio.breath(f.dur);
        return;
      case "rows": {
        const l = this.fight?.lair;
        if (!l) return;
        // As muralhas vêm do lado do boss e atravessam a arena até o outro.
        const a = Math.atan2(tx - m.x, tz - m.z);
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        const step = (l.r * 2) / f.n;
        let hole = (Math.random() - 0.5) * l.r;
        for (let i = 0; i < f.n; i++) {
          const at = -l.r + (i + 0.5) * step;
          const half = Math.sqrt(l.r * l.r - at * at);
          const most = Math.max(0, half - f.gap * 0.5 - 0.4);
          // A passagem anda pouco de uma muralha para a outra: dá para correr de uma à seguinte.
          hole = Math.max(-most, Math.min(most, hole + (Math.random() - 0.5) * 7));
          for (const s of [-1, 1]) {
            const len = half + hole * s - f.gap * 0.5;
            if (len < 0.5) continue;
            this.zone(m, {
              shape: Zs.Line, delay: 1.05 + i * f.dt, dmg: p * f.m, r: len, w: step * 0.72, wall: true, x: l.x + dx * at + dz * half * s, z: l.z + dz * at - dx * half * s,
              yaw: Math.atan2(dz * s, -dx * s), y: m.y, loud: s > 0,
            });
          }
        }
        return;
      }
      case "colossus": {
        const l = this.fight?.lair;
        if (!l) return;
        const last = f.i === f.n - 1;
        const delay = last ? 1.5 : 1.2;
        const z = this.zone(m, { shape: Zs.Disc, delay, dmg: p * f.m * (last ? 1.3 : 1), r: f.r * (last ? 1.35 : 1), x: tx, z: tz, y: this.ground(tx, tz, m.y, 3), follow: 2, lock: last ? 0.95 : 0.72 });
        this.fx.show?.colossus(m, f, z, l);
        if (!f.i) on.audio.roar(0.4);
        on.shake(0.2);
        return;
      }
      case "lanes": {
        const l = this.fight?.lair;
        if (!l) return;
        // Do lado do boss para o do herói, como as muralhas; aqui a passagem é a faixa ao lado.
        const a = Math.atan2(tx - m.x, tz - m.z), dx = Math.sin(a), dz = Math.cos(a), w = (l.r * 2) / f.n;
        const lanes: Zone[] = [];
        for (let i = f.odd; i < f.n; i += 2) {
          const off = -l.r + (i + 0.5) * w, half = Math.sqrt(l.r * l.r - off * off);
          lanes.push(this.zone(m, { shape: Zs.Line, delay: 1.25, dur: 0.45, dmg: p * f.m, r: half * 2, w: w * 0.84, wall: true, x: l.x + dz * off - dx * half, z: l.z - dx * off - dz * half, y: m.y, yaw: Math.atan2(-dx, -dz), loud: i < 2 }));
        }
        this.fx.show?.cavalry(m, lanes);
        on.audio.warn();
        return;
      }
      case "blades": {
        const l = this.fight?.lair;
        if (!l) return;
        const spots: Zone[] = [];
        for (let i = 0; i < f.n; i++) {
          const a = i * 2.39996 + m.id, d = i % 6 ? Math.sqrt((i + 0.5) / f.n) * (l.r - 1.5) : 0;
          const x = i % 6 ? l.x + Math.sin(a) * d : on.hero.x, z = i % 6 ? l.z + Math.cos(a) * d : on.hero.z;
          spots.push(this.zone(m, { shape: Zs.Disc, delay: 1 + Math.floor(i / 6) * f.gap + (i % 6) * 0.04, dmg: p * f.m, r: f.r, x, z, y: this.ground(x, z, m.y, 3), loud: i % 6 === 0, follow: i % 6 ? 0 : 2, lock: 0.7 }));
        }
        this.fx.show?.blades(m, spots, true);
        on.audio.warn();
        return;
      }
      case "maw": {
        const l = this.fight?.lair;
        if (!l) return;
        const a = Math.random() * TAU, reach = 10;
        const z = this.zone(m, { shape: Zs.Line, delay: 1.05, dur: 0.3, dmg: p * f.m, r: reach * 2, w: f.w, wall: true, x: tx + Math.sin(a) * reach, z: tz + Math.cos(a) * reach, y: m.y, yaw: a });
        this.fx.show?.maw(m, z);
        on.audio.warn();
        return;
      }
      case "doom": {
        const l = this.fight?.lair;
        if (!l) return;
        // A rota de fuga é calculada da posição atual do herói, nunca da mira da rajada.
        const safe = bossShelters(l, m, on.hero, f.r, f.n, f.t);
        if (!safe.length) return;
        for (const spot of safe) this.fx.pillar(spot.x, m.y, spot.z, f.r * 1.7, 7, 0x5c5236, f.t + 0.4);
        const doom = this.zone(m, { shape: Zs.Doom, delay: f.t, dmg: p * f.m, r: l.r, x: l.x, z: l.z, dur: 0.09, safe });
        this.fx.show?.doom(m, doom);
        this.show({ title: m.act?.mv.name ?? "", sub: "Corra para a luz.", kind: "forma" }, f.t);
        on.audio.warn();
        return;
      }
    }
  }

  private clearPull(m: Mob, p: Stage["hero"]) {
    return !p.dead && p.rollT <= 0 && lineOfSight(this.on.world,
      { x: m.x, y: m.y + 1, z: m.z }, { x: p.x, y: p.y + 1, z: p.z });
  }

  /** Uma esquiva ou parede rompe o vínculo pelo resto da conjuração. */
  private drain(m: Mob, dt: number) {
    m.pullT -= dt;
    const p = this.on.hero;
    const dx = m.x - p.x;
    const dz = m.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const hex = ELEMENTS[m.def.el].color;
    if (!this.clearPull(m, p)) { m.pullT = 0; return; }
    const hook = m.pullF > 8;
    if (d > m.scale * 0.45 + 1.1) this.on.slide(p, (dx / d) * m.pullF * dt, (dz / d) * m.pullF * dt, 0.3);
    if (hook) {
      if (Math.floor(m.pullT / 0.045) === Math.floor((m.pullT + dt) / 0.045)) return;
      const y = m.y + m.alt + m.crown * m.scale * 0.42;
      const len = Math.hypot(d, p.y + 1 - y);
      this.dir.set(-dx / len, (p.y + 1 - y) / len, -dz / len);
      this.fx.pillar(m.x, y, m.z, 0.5, len, hex, 0.12, this.dir);
      return;
    }
    // Poeira caindo em espiral para o centro.
    for (let i = 0; i < 2; i++) {
      const u = (this.t * 0.9 + i * 0.5 + Math.random() * 0.1) % 1;
      const a = Math.random() * TAU;
      const r = 1 + (1 - u) * 11;
      this.fx.bursts.emit(m.x + Math.sin(a) * r, m.y + 0.3 + u * 2, m.z + Math.cos(a) * r, { n: 1, color: hex, size: 0.2 + u * 0.3, speed: 0.2, up: 0.6, life: 0.5, spread: 0.1 });
    }
  }

  /** Ysmir ouve movimento. A estaca nasce onde houve ruído, após um aviso. */
  private watch(m: Mob, dt: number) {
    m.gazeT -= dt;
    m.gazeTick -= dt;
    const p = this.on.hero;
    if (p.dead || m.gazeTick > 0 || this.on.noise() < 0.15) return;
    m.gazeTick = 0.48;
    this.zone(m, { shape: Zs.Disc, delay: 0.72, x: p.x, y: this.ground(p.x, p.z, m.y), z: p.z,
      r: 1.85, dmg: this.power(m) * m.gazeM });
    this.on.audio.warn();
  }

  /** Parte do dano volta como vida para quem se alimenta. */
  private feed(m: Mob, took: number) {
    if (!m.boss?.leech || !m.alive) return;
    const got = Math.min(m.max - m.hp, took * m.boss.leech);
    if (got < 1) return;
    m.hp += got;
    this.on.float(m.x, m.y + m.crown * m.scale * 0.5, m.z, `+${Math.round(got)}`, "#ff7a6a");
  }

  private lob(m: Mob, x: number, z: number, h: number, color: number) {
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      this.fx.bursts.emit(m.x + (x - m.x) * u, m.y + m.alt + h * (1 - u) + Math.sin(u * Math.PI) * 1.6, m.z + (z - m.z) * u, { n: 2, color, size: 0.26, speed: 0.3, up: 0.1, life: 0.35 + u * 0.3, spread: 0.1 });
    }
  }

  private shoot(m: Mob, y: number, a: number, rise: number, spd: number, dmg: number, homing: number, size: number, ail: boolean) {
    let s = this.shots.find((o) => !o.alive);
    if (!s) {
      if (this.shots.length >= 90) return;
      s = { source: sourceOf(m, "Disparo"), alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spd: 0, homing: 0, life: 0, size: 1, dmg: 0, el: "corte", owner: m, team: "wild", ail };
      this.shots.push(s);
    }
    const out = 0.35 + m.scale * 0.3;
    const dx = -Math.sin(a);
    const dz = -Math.cos(a);
    if ((m.boss || m.flight) && !lineOfSight(this.on.world, { x: m.x, y, z: m.z }, { x: m.x + dx * out, y, z: m.z + dz * out })) return;
    const planar = m.flight ? spd / Math.hypot(1, rise) : spd;
    Object.assign(s, { source: sourceOf(m, m.act?.mv.name || "Disparo"), alive: true, x: m.x + dx * out, y, z: m.z + dz * out, vx: dx * planar, vy: rise * planar, vz: dz * planar, spd, homing, life: homing ? 4.2 : 2.4, size, dmg, el: m.def.el, owner: m, team: m.team, ail });
  }

  /* ---------- áreas e projéteis ---------- */

  private inside(z: Zone, x: number, y: number, zz: number, pad: number): boolean {
    const dx = x - z.x;
    const dz = zz - z.z;
    const d = Math.hypot(dx, dz);
    // No duelo vale o centro dos pés. Não aumentar a marca por uma colisão invisível.
    if (z.owner.boss || z.rite) pad = 0;
    if (z.shape === Zs.Ring) {
      const at = z.r * Math.min(1, z.live / z.dur) * 0.94;
      return Math.abs(d - at) < 0.5 + pad * 0.3 && y - z.y < 0.55 && y - z.y > -1.5;
    }
    if (Math.abs(y - z.y) > (z.owner.boss ? 4 : 2.6)) return false;
    if (z.source.kind === "arvore" && z.shape === Zs.Cone && y - z.y > 0.4) return false;
    if (z.shape === Zs.Cone || z.shape === Zs.Line || (z.shape === Zs.Disc && (z.follow === 1 || z.landing))) {
      const origin = z.follow === 1 && z.ahead > 0 ? z.owner : z;
      if (!lineOfSight(this.on.world, { x: origin.x, y: origin.y + 0.9, z: origin.z }, { x, y: y + 0.9, z: zz })) return false;
    }
    if (z.shape === Zs.Doom) return d <= z.r && !z.safe!.some((s) => Math.hypot(x - s.x, zz - s.z) <= s.r);
    if (z.shape === Zs.Disc) return d < z.r + pad * 0.5;
    const fx = -Math.sin(z.yaw);
    const fz = -Math.cos(z.yaw);
    const along = dx * fx + dz * fz;
    if (z.shape === Zs.Line) return along >= (z.owner.boss || z.rite ? 0 : -0.3) && along < z.r + pad * 0.4 && Math.abs(dx * fz - dz * fx) < z.w / 2 + pad * 0.6;
    if (d > z.r + pad * 0.6) return false;
    return d < .001 || along / d >= Math.cos(z.arc / 2);
  }

  private stepZones(dt: number) {
    const p = this.on.hero;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      const m = z.owner;
      if (z.dur < 0 || (z.gesture?.basic && z.shape === Zs.Cone &&
          (m.act !== z.gesture || z.gesture.t >= z.gesture.wind + z.gesture.mv.act)) || ((!m.alive || m.id !== z.source.id) && !z.puddle && z.live <= 0 && (z.follow || z.landing))) {
        this.zones.splice(i, 1);
        continue;
      }
      if (z.follow && (z.lock < 0 || z.delay > z.lock) && z.delay >= 0) {
        if (z.turn) {
          if (z.live > 0) z.yaw += z.turn * dt;
          z.x = m.x;
          z.y = m.y;
          z.z = m.z;
        } else if (z.follow === 1) {
          z.yaw = m.yaw + (z.offset ?? 0);
          z.x = m.x - Math.sin(m.yaw) * z.ahead;
          z.z = m.z - Math.cos(m.yaw) * z.ahead;
          z.y = m.y;
        } else {
          const t = this.targetOf(m);
          if (t) {
            z.x = t.x;
            z.z = t.z;
            z.y = this.on.world.floorY(t.x, t.z, t.y + 0.5);
            // Cavando: o corpo segue o alvo por baixo.
            if (z.ahead === -1) {
              m.x = m.ox = z.x;
              m.z = m.oz = z.z;
              m.y = m.oy = z.y;
            }
          }
        }
      }
      if (z.delay > 0) {
        // O aviso marca o destino previsto. Paredes podem encurtar o salto.
        if (z.landing) {
          if (m.leap) {
            z.delay = m.leap.full - m.leap.t;
            continue;
          }
          z.x = m.x;
          z.y = m.y;
          z.z = m.z;
          z.delay = 0;
        } else if (z.gesture && z.contactAt !== undefined && m.act === z.gesture) {
          z.delay = Math.max(0, z.contactAt - z.gesture.t);
        } else z.delay = Math.max(0, z.delay - dt);
        if (z.delay > 0) continue;
        this.land(z);
      }
      z.live += dt;
      if (z.dmg > 0) {
        if (z.tick) {
          z.next -= dt;
          if (z.next <= 0) {
            z.next = z.tick;
            z.hits.clear();
          }
        }
        this.strike(z, p);
        if (z.tick && z.shape !== Zs.Disc) this.spray(z, dt);
      }
      if (z.live >= z.dur) this.zones.splice(i, 1);
    }
  }

  private strike(z: Zone, p: Stage["hero"]) {
    const m = z.owner;
    if (z.team === "wild") {
      if (!p.dead && !z.hits.has(-1) && this.inside(z, p.x, p.y, p.z, 0.35)) {
        const before = p.hp;
        const author = m.alive && m.id === z.source.id ? m : null;
        const melee = z.shape === Zs.Cone && !z.tick && !z.rite && !z.soft;
        const anim = z.gesture?.mv.anim;
        const crushing = anim === "cutelo" || anim === "pancada" || !!m.boss;
        // O gume alto passa sobre o corpo encolhido. Pancadas, raízes e áreas
        // continuam perigosas no chão, inclusive no final da cambalhota.
        if (melee && !crushing && m.kind !== "arvore" && !m.def.fly) {
          const edge = z.y + m.alt + Math.min(1.42, m.crown * m.scale * .64);
          if (p.y > edge + .24 || p.y + (p.hurtHeight ?? 1.8) < edge - .16) return;
        }
        this.on.hurtHero(z.dmg, author, z.soft, z.source, {
          kind: melee ? crushing ? "crush" : "blade" : "area", dx: z.x-p.x, dz: z.z-p.z,
        });
        z.hits.add(-1);
        if (p.hp < before) {
          if (author?.act && z.shape === Zs.Line && author.act.mv.name === z.source.move) author.act.hooked = true;
          if (author) this.feed(author, before - p.hp);
          if (z.ail) this.afflict(z.el, z.dmg, z.hold, z.source);
        }
      }
      for (const o of this.mobs) {
        if (o.team !== "ally" || !o.alive || z.hits.has(o.id) || !this.inside(z, o.x, o.y, o.z, 0.4)) continue;
        z.hits.add(o.id);
        o.hp -= z.dmg * 0.6;
        o.hurt = 0.12;
        if (o.hp <= 0) this.on.killMob(o, false);
      }
      return;
    }
    for (const o of this.mobs) {
      if (o.team !== "wild" || !o.alive || z.hits.has(o.id) || !this.inside(z, o.x, o.y, o.z, 0.3 + o.scale * 0.3)) continue;
      z.hits.add(o.id);
      this.alliedHit(o, z.dmg, o.x - m.x, o.z - m.z, m, z.source.id);
    }
  }

  /** O golpe chega: desenha do jeito do elemento. */
  private land(z: Zone) {
    const m = z.owner;
    if (z.dmg <= 0) return;
    const hex = ELEMENTS[z.el].color;
    const big = m.boss ? 1.6 : 1;
    if (m.boss || z.rite) this.fx.boss.impact(m, z);
    this.fx.show?.land(m, z);
    if (z.ahead === -1) {
      m.sink = 0;
      this.on.shake(m.boss ? 0.45 : 0.2);
    }
    if (z.shape === Zs.Doom) {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const d = Math.sqrt((i + 0.5) / 26) * z.r;
        const x = z.x + Math.sin(a) * d;
        const y = z.y;
        const q = z.z + Math.cos(a) * d;
        if (z.safe!.some((s) => Math.hypot(x - s.x, q - s.z) < s.r + 0.9)) continue;
        if (z.el === "gelo") this.fx.erupt(x, y, q, 1.4, hex, 2.4);
        else if (!this.fx.show) this.fx.pillar(x, y, q, 2.4, 13, hex, 0.55);
        this.fx.bursts.emit(x, y + 0.3, q, { n: 4, color: hex, size: 0.45, speed: 3, up: 4, life: 0.8, spread: 0.8 });
      }
      this.on.audio.boom(0.5);
      this.on.shake(0.6);
    } else if (z.wall) {
      for (let d = 0.9; d < z.r; d += 2.2) this.fx.erupt(z.x - Math.sin(z.yaw) * d, z.y, z.z - Math.cos(z.yaw) * d, 1, hex, 2.6);
      if (z.loud) {
        this.on.audio.boom(1);
        this.on.shake(0.16);
      }
    } else if (z.shape === Zs.Disc && !z.puddle && z.show > 0) {
      if (z.el === "gelo" || z.el === "terra" || z.el === "sombra" || z.el === "veneno") this.fx.erupt(z.x, z.y, z.z, z.r, z.el === "terra" ? 0x8a6a48 : hex, 0.9 + z.r * 0.35);
      if (!this.fx.show && (z.el === "luz" || z.el === "raio" || z.el === "fogo" || z.el === "sangue")) this.fx.pillar(z.x, z.y, z.z, z.r * 1.3, z.el === "luz" || z.el === "raio" ? 11 : 3.4, hex, 0.42);
      this.fx.bursts.emit(z.x, z.y + 0.15, z.z, { n: Math.round(8 + z.r * 4), color: hex, size: 0.26 * big, speed: 2 + z.r, up: 2.4, life: 0.55, spread: z.r * 0.5 });
      if (z.loud) {
        this.on.audio.boom(m.boss ? 0.9 : 1.3);
        this.on.shake(m.boss ? 0.24 : 0.1);
      }
    } else if (z.shape === Zs.Line && !z.tick) {
      for (let i = 1; i <= 5; i++) {
        const d = (i / 5) * z.r;
        this.fx.bursts.emit(z.x - Math.sin(z.yaw) * d, z.y + 0.4, z.z - Math.cos(z.yaw) * d, { n: 4, color: hex, size: 0.26 * big, speed: 1.4, up: 1.6, life: 0.4, spread: z.w * 0.4 });
      }
      if (z.loud) {
        this.on.audio.boom(1.2);
        this.on.shake(m.boss ? 0.2 : 0.08);
      }
    } else if (z.shape === Zs.Cone && !z.tick) {
      // Rastro do corte: um arco de faíscas.
      const n = z.show > 0 ? 9 : 5;
      for (let i = 0; i < n; i++) {
        const a = z.yaw + (i / (n - 1) - 0.5) * z.arc * 0.85;
        const d = z.r * 0.78;
        this.fx.bursts.emit(z.x - Math.sin(a) * d, z.y + (m.boss ? 1.3 : 0.9) * Math.max(0.8, m.scale * 0.6) + m.alt * 0.5, z.z - Math.cos(a) * d, { n: m.boss ? 3 : 1, color: z.ail ? hex : 0xfff0d0, size: 0.2 * big, speed: 0.8, up: 0.3, life: 0.26, spread: 0.12 });
      }
    }
  }

  /** Sopro e feixe enquanto duram. */
  private spray(z: Zone, dt: number) {
    const m = z.owner;
    const hex = ELEMENTS[z.el].color;
    const y = m.y + m.alt + m.crown * m.scale * (m.boss ? 0.5 : 0.6);
    if (Math.floor(z.live / 0.09) !== Math.floor((z.live - dt) / 0.09)) this.fx.show?.spray(m, z, y);
    if (z.shape === Zs.Line) {
      if (Math.floor(z.live / 0.045) !== Math.floor((z.live - dt) / 0.045)) {
        const drop = Math.max(-0.9, (z.y + 0.7 - y) / z.r);
        this.dir.set(-Math.sin(z.yaw), drop, -Math.cos(z.yaw)).normalize();
        this.fx.pillar(m.x - Math.sin(z.yaw) * m.scale * 0.35, y, m.z - Math.cos(z.yaw) * m.scale * 0.35, z.w * 0.85, z.r * 1.02, hex, 0.11, this.dir);
        this.fx.bursts.emit(z.x - Math.sin(z.yaw) * z.r * 0.92, z.y + 0.3, z.z - Math.cos(z.yaw) * z.r * 0.92, { n: 3, color: hex, size: 0.3, speed: 2.6, up: 2, life: 0.4, spread: 0.4 });
      }
      return;
    }
    const n = m.boss ? 5 : 3;
    if (Math.random() > dt * 45) return;
    for (let i = 0; i < n; i++) {
      const a = z.yaw + (Math.random() - 0.5) * z.arc * 0.9;
      const u = 0.12 + Math.random() * 0.85;
      this.fx.bursts.emit(m.x - Math.sin(a) * z.r * u, y + (z.y + 0.5 - y) * u, m.z - Math.cos(a) * z.r * u, { n: 1, color: Math.random() < 0.3 ? 0xfff0b0 : hex, size: (0.3 + u * 0.6) * (m.boss ? 1.5 : 1), speed: 0.7, up: 0.7, life: 0.42, spread: 0.2 });
    }
  }

  eachShot(see: (s: Shot) => void) {
    for (const s of this.shots) if (s.alive) see(s);
  }

  private stepShots(dt: number) {
    const p = this.on.hero;
    for (const s of this.shots) {
      if (!s.alive) continue;
      s.life -= dt;
      if (s.homing > 0 && s.life > 0.6 && s.owner.id === s.source.id) {
        const t = this.targetOf(s.owner);
        if (t) {
          const dx = t.x - s.x;
          const dy = t.y + 0.9 - s.y;
          const dz = t.z - s.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          const k = Math.min(1, s.homing * dt);
          s.vx += ((dx / d) * s.spd - s.vx) * k;
          s.vy += ((dy / d) * s.spd - s.vy) * k;
          s.vz += ((dz / d) * s.spd - s.vz) * k;
        }
      }
      const from = { x: s.x, y: s.y, z: s.z };
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const reach = 0.42 + s.size * 0.16;
      let hit = s.life <= 0 || this.on.world.solid(Math.floor(from.x), Math.floor(from.y), Math.floor(from.z)) ||
        !lineOfSight(this.on.world, from, s);
      if (!hit && s.team === "wild") {
        if (!p.dead && shotContact(from, s, p, reach)) {
          const before = p.hp;
          const author = s.owner.alive && s.owner.id === s.source.id ? s.owner : null;
          this.on.hurtHero(s.dmg, author, false, s.source, {kind:"shot", dx:-s.vx, dz:-s.vz});
          hit = true;
          if (p.hp < before) {
            if (author) this.feed(author, before - p.hp);
            if (s.ail) this.afflict(s.el, s.dmg, 0, s.source);
          }
        }
        for (const o of this.mobs) {
          if (hit || o.team !== "ally" || !o.alive || Math.hypot(o.x - s.x, o.z - s.z) > reach + 0.3 || Math.abs(o.y + 0.8 - s.y) > 1.2) continue;
          hit = true;
          o.hp -= s.dmg * 0.6;
          if (o.hp <= 0) this.on.killMob(o, false);
        }
      } else if (!hit) {
        for (const o of this.mobs) {
          if (o.team !== "wild" || !o.alive || Math.hypot(o.x - s.x, o.z - s.z) > reach + o.scale * 0.35 || Math.abs(o.y + o.alt + 0.8 - s.y) > 1.5) continue;
          this.alliedHit(o, s.dmg, s.vx, s.vz, s.owner, s.source.id);
          hit = true;
          break;
        }
      }
      if (Math.random() < dt * 14) this.fx.bursts.emit(s.x, s.y, s.z, { n: 1, color: ELEMENTS[s.el].color, size: 0.13 * s.size, speed: 0.2, up: 0.1, life: 0.35, spread: 0.05 });
      if (hit) {
        s.alive = false;
        this.fx.bursts.emit(s.x, s.y, s.z, { n: 9, color: ELEMENTS[s.el].color, size: 0.15 * s.size, speed: 2.8, up: 1, life: 0.35, spread: 0.1 });
      }
    }
  }

  /* ---------- marcas no herói ---------- */

  private afflict(el: Element, dmg: number, hold: number, source: Source) {
    const a = ELEMENTS[el].ail;
    if (hold > 0) this.ail.preso = Math.max(this.ail.preso, hold);
    if (!a) return;
    if (a === "sangra") {
      if (!this.ail.sangra) this.bloodTick = .65;
      this.ail.sangra = 3.4;
      this.wound = {source, dmg: Math.max(1, dmg * .09)};
      return;
    }
    this.ail[a] = Math.max(this.ail[a], a === "frio" ? 2 : 3);
    if (a === "queima" || a === "veneno") {
      this.lastAil = a;
      this.ailHits[a] = { dmg: Math.max(1, dmg * 0.07), source };
    }
  }

  private stepAil(dt: number) {
    const a = this.ail;
    const p = this.on.hero;
    for (const k of Object.keys(a) as Ail[]) a[k] = Math.max(0, a[k] - dt);
    if (!p.dead && a.sangra > 0 && this.wound && (this.bloodTick -= dt) <= 0) {
      this.bloodTick += .65;
      const {source,dmg} = this.wound;
      const owner = this.mobs.find(m => m.alive && m.id === source.id) ?? null;
      this.on.hurtHero(dmg,owner,true,source,{kind:"tick",dx:0,dz:0});
      this.fx.bursts.emit(p.x, p.y+.88, p.z,{n:3,color:0xc03947,size:.1,speed:1.4,up:.5,life:.38,spread:.26});
    }
    // Uma lâmina nos pés não basta. A água na cintura apaga a queimadura.
    if (a.queima > 0 && this.on.immersed(p.x, p.y + 0.65, p.z)) a.queima = 0;
    else if (p.rollT > 0) a.queima = Math.max(0, a.queima - dt * 2);
    if (p.dead || (a.queima <= 0 && a.veneno <= 0)) return;
    this.ailT -= dt;
    if (this.ailT > 0) return;
    this.ailT = 0.5;
    // Rolar pode apagar o fogo e deixar somente o veneno de outro inimigo.
    const kind = a[this.lastAil] > 0 ? this.lastAil : a.queima > 0 ? "queima" : "veneno";
    const hit = this.ailHits[kind];
    if (!hit) return;
    const owner = this.mobs.find((m) => m.alive && m.id === hit.source.id) ?? null;
    this.on.hurtHero(hit.dmg, owner, true, hit.source, {kind:"tick",dx:0,dz:0});
    this.fx.bursts.emit(p.x, p.y + 1, p.z, { n: 3, color: kind === "queima" ? 0xff8a3a : 0xa8e04a, size: 0.16, speed: 0.6, up: 1.5, life: 0.5, spread: 0.3 });
  }

  /* ---------- bosses ---------- */

  private bossHp(b: BossDef) {
    const wins = this.on.save.bosses?.[b.kind]?.n ?? 0;
    return Math.round(b.hp * (1 + Math.max(0, this.on.hero.level - b.heroLevel) * 0.05) * (1 + wins * 0.15));
  }

  private breakAt(m: Mob) {
    return m.max * (m.phase2 ? 0.2 : 0.17);
  }

  ready(b: BossDef): boolean {
    const old = this.on.save.bosses?.[b.kind];
    return !old || Date.now() - old.at > BOSS_REST * 60_000;
  }

  /** Põe o boss dormindo no centro do covil, inteiro. */
  private bed(m: Mob) {
    const boss = m.boss!;
    const l = this.dens().find((q) => q.boss === boss)!;
    const y = this.on.world.floorY(l.x, l.z, 200);
    this.placeMob(m, boss.kind, boss.rank, "wild", l.x, y, l.z, boss.name);
    m.boss = boss;
    m.def = boss;
    m.max = m.hp = 1;
    this.tune(m);
    m.asleep = 1;
    m.alt = m.oalt = 0;
    m.yaw = m.face = Math.atan2(l.x - this.on.hero.x, l.z - this.on.hero.z);
    m.rig.glowColor.set(0xffffff);
    m.skillCd = boss.skills.map(() => 0);
  }

  private stepLairs(dt: number) {
    const p = this.on.hero;
    this.wallOn += ((this.fight ? 1 : 0) - this.wallOn) * Math.min(1, dt * 3);
    if (this.fight) {
      const { boss, lair } = this.fight;
      // A névoa fecha a arena: ninguém sai até alguém cair.
      insideArena(p, lair, lair.r - 0.6);
      this.drumT -= dt;
      if (this.drumT <= 0 && boss.alive && !p.dead) {
        this.drumT = boss.phase3 ? 0.34 : boss.phase2 ? 0.42 : 0.6;
        this.on.audio.drum(boss.phase2);
      }
      return;
    }
    this.lairT -= dt;
    if (this.lairT > 0) return;
    this.lairT = 0.25;
    for (const l of this.dens()) {
      const { boss } = l;
      const d = Math.hypot(p.x - l.x, p.z - l.z);
      const at = this.mobs.findIndex((m) => m.kind === boss.kind);
      let m: Mob | undefined = this.mobs[at];
      if (d > 105) {
        if (m && !(m.dying > 0)) {
          (m.gem.material as THREE.Material).dispose();
          m.rig.dispose();
          this.mobs.splice(at, 1);
        }
        continue;
      }
      if (!this.ready(boss)) continue;
      if (!m && !bossReady(boss.kind)) {
        // Não crie uma entidade invisível capaz de atacar durante o download.
        if ((this.preparing.get(boss.kind) ?? 0) <= this.t) {
          this.preparing.set(boss.kind, Infinity);
          void prepareBoss(boss.kind).then(() => {
            this.preparing.delete(boss.kind);
            this.lairT = 0;
          }, () => {
            if (!this.preparing.has(boss.kind)) return;
            this.preparing.set(boss.kind, this.t + 5);
            if (Math.hypot(p.x - l.x, p.z - l.z) < l.r)
              this.on.say("Falha ao carregar o chefe. Tentando novamente…");
          });
        }
        continue;
      }
      if (!m) {
        m = this.createMob(boss.kind, boss.rank, "wild");
        m.boss = boss;
        this.mobs.push(m);
        this.bed(m);
      } else if (!m.alive && m.dying <= 0) this.bed(m);
      // Visitar o túnel sob o covil ou passar por um portal vizinho não inicia uma luta.
      if (d < Math.min(l.r - 3, 13) && Math.abs(p.y - m.y) < 4 && !p.dead && m.alive) {
        this.wake(m, l);
        return;
      }
    }
  }

  private wake(m: Mob, lair: Lair) {
    this.fight = { boss: m, lair, y: m.y };
    m.ultimateAt = { time: this.t + 8, used: false };
    this.zones.length = 0;
    for (const shot of this.shots) shot.alive = false;
    m.aggro = true;
    m.mind = "caca";
    // Encontrou: o secreto passa a existir no mapa e no bestiário.
    if (m.boss!.secret) (this.on.save.bosses ??= {})[m.kind] ??= { n: 0, at: 0 };
    for (const o of this.mobs) {
      if (!o.alive || o.team !== "wild" || o.boss) continue;
      this.cancel(o);
      if (Math.hypot(o.x - lair.x, o.z - lair.z) < lair.r + 6) this.on.killMob(o, false);
      else if (o.aggro) {
        this.goHome(o);
      }
    }
    this.show({ title: `${m.boss!.name}, ${m.boss!.title}`, sub: m.boss!.says[0], kind: "boss" }, 4.2);
    this.on.audio.roar(0.5);
    this.on.shake(0.5);
    m.shift = 1.6;
    this.start(m, SHOUT, true);
  }

  private shiftForm(m: Mob) {
    const last = m.phase2;
    if (last) m.phase3 = true;
    else m.combo = -1;
    m.phase2 = true;
    const stage = last ? 3 : 2;
    this.cancel(m);
    m.shift = 2.1;
    m.flash = 1;
    m.strain = 0;
    m.scale = m.def.scale * (last ? 1.14 : 1.07);
    m.skillCd = m.skillCd.map((v, i) => (m.def.skills[i].phase === stage ? 0 : Math.max(v, 2)));
    this.start(m, FORM, true);
    this.fx.show?.form(m, last);
    this.show(last ? { title: m.boss!.secret!.form, sub: m.boss!.secret!.say, kind: "forma" } : { title: m.boss!.form, sub: m.boss!.says[1], kind: "forma" }, 3.6);
    this.on.audio.roar(0.42);
    const hex = ELEMENTS[m.def.el].color;
    if (!this.fx.show) this.fx.pillar(m.x, m.y, m.z, m.scale * 1.8, 16, hex, 1.6);
    this.fx.bursts.emit(m.x, m.y + 1, m.z, { n: 80, color: hex, size: 0.45, speed: 6, up: 4, life: 1.4, spread: m.scale * 0.5 });
  }

  private show(b: Banner, secs: number) {
    this.banner = b;
    this.bannerT = secs;
  }

  /* ---------- desenho ---------- */

  /** `hide`: além desta distância nada é desenhado. */
  pose(dt: number, a: number, hide: number, eye?: Eye) {
    this.tick += 1;
    this.hunts.render(dt, this.t);
    for (const m of this.mobs) {
      if (this.hunts.custom(m)) continue;
      const g = m.mesh;
      g.visible = this.inView(m, hide, eye);
      // Fora da cena quem ninguém vê: escondido, ainda custaria a conta de cada osso.
      if (!g.visible) {
        if (g.parent) g.removeFromParent();
        continue;
      }
      if (!g.parent) this.on.scene.add(g);
      this.poseOne(m, dt, a, hide);
    }
    this.fx.begin();
    const duel = this.hunts.active;
    if (duel && this.hunts.custom(duel.enemy)) this.fx.boss.hunt(duel.enemy, duel.region, this.t);
    if (duel && this.hunts.custom(duel.enemy)) this.fx.show?.hunt(duel.enemy, duel.region, this.t);
    if (this.fight) {
      this.fx.boss.world(this.fight.boss, this.t);
      this.fx.show?.frame(this.fight.boss);
    }
    for (const z of this.zones) this.drawZone(z);
    for (const m of this.mobs) {
      if (!m.alive) continue;
      const hex = ELEMENTS[m.def.el].color;
      const c = m.corruption;
      if (c?.phase === "fuse") {
        this.fx.mark(Mark.Disc, m.x, m.y, m.z, 0, c.radius, c.radius, c.progress, 0, m.def.look.g, .95);
      } else if (c?.phase === "strike" && c.progress < HIT_AT) {
        this.fx.mark(Mark.Cone, m.x, m.y, m.z, m.face, c.radius, c.radius, c.progress / HIT_AT, SWEEP_HALF, 0xff603c, 1);
      }
      // Anéis que encolhem: o puxão. Anel aberto e parado: o olhar.
      if (m.pullT > 0 && m.pullF < 8) for (let i = 0; i < 3; i++) this.fx.mark(Mark.Ring, m.x, m.y, m.z, 0, 12, 12, 1 - ((this.t * 0.8 + i / 3) % 1), 0.05, hex, 0.7);
      if (m.gazeT > 0 && this.fight) this.fx.mark(Mark.Disc, this.fight.lair.x, m.y, this.fight.lair.z, 0, this.fight.lair.r, this.fight.lair.r, m.gazeT % 0.7, 0, 0xd8f8ff, 0.4);
    }
    for (const s of this.shots) if (s.alive) this.fx.shot(s.x, s.y, s.z, s.vx, s.vy, s.vz, 0.2 * s.size, ELEMENTS[s.el].color, this.t);
    const f = this.fight;
    if (f) this.fx.arena(this.wallOn, f.lair.x, f.y, f.lair.z, f.lair.r, ELEMENTS[f.boss.def.el].color);
    else if (duel) this.fx.arena(this.wallOn, duel.center.x, duel.center.y, duel.center.z, duel.radius, ELEMENTS[BOSSES[duel.region].el].color);
    else this.fx.arena(this.wallOn < 0.02 ? 0 : this.wallOn);
    this.fx.end(dt, this.t);
  }

  private drawZone(z: Zone) {
    if (z.rite) {
      if (z.dur < 0) return;
      this.fx.boss.ultimate(z);
    }
    if (z.owner.boss && z.dmg > 0 && z.delay <= 0 && (z.tick || z.shape === Zs.Ring)) this.fx.boss.sustain(z.owner, z, this.t);
    if (z.show <= 0) return;
    const hex = z.rite ? BOSS_ULTIMATES[z.rite].color : ELEMENTS[z.el].color;
    const staged = z.rite ? z.shape !== Zs.Doom : z.wall || (z.owner.boss && z.shape === Zs.Disc && !z.landing && !z.puddle);
    const full = staged ? Math.min(1.3, z.full) : z.full;
    const u = z.delay > 0 ? 1 - z.delay / full : 1;
    if (z.shape === Zs.Ring) {
      if (z.rite && z.delay > 0) {
        if (z.delay < 1.3) this.fx.mark(Mark.Ring, z.x, z.y, z.z, 0, z.r, z.r, 1 - u, 0.32 / z.r, hex, 0.6);
        return;
      }
      this.fx.mark(Mark.Ring, z.x, z.y, z.z, 0, z.r, z.r, Math.min(1, z.live / z.dur), 0.5 / z.r, hex, 1);
      return;
    }
    if (z.puddle && z.delay <= 0) {
      const left = Math.min(1, (z.dur - z.live) * 2, z.live * 4);
      this.fx.mark(Mark.Pool, z.x, z.y, z.z, 0, z.r, z.r, 1, z.x, hex, left * 0.9);
      return;
    }
    if (z.shape === Zs.Doom) {
      if (z.delay > 0) this.fx.mark(Mark.Disc, z.x, z.y, z.z, 0, z.r, z.r, u, 0, hex, 0.75);
      for (const s of z.safe!) this.fx.mark(Mark.Safe, s.x, z.y, s.z, 0, s.r, s.r, 1, 0, 0xfff0c0, 1);
      return;
    }
    // Muralhas distantes no tempo ainda não aparecem: só as próximas interessam.
    if (staged && z.delay > 1.3) return;
    // Aparece aos poucos e some rápido depois de bater.
    const alpha = z.show * (z.delay > 0 ? Math.min(1, (full - z.delay) * 6) : z.tick ? 1 : 0.8);
    if (z.charge) {
      for (const dist of [0, z.r]) this.fx.mark(Mark.Disc, z.x - Math.sin(z.yaw) * dist, z.y,
        z.z - Math.cos(z.yaw) * dist, 0, z.w / 2, z.w / 2, u, 0, hex, alpha);
    }
    if (z.shape === Zs.Disc) this.fx.mark(Mark.Disc, z.x, z.y, z.z, 0, z.r, z.r, u, 0, hex, alpha);
    else if (z.shape === Zs.Cone) this.fx.mark(Mark.Cone, z.x, z.y, z.z, z.yaw, z.r, z.r, u, z.arc / 2, hex, alpha);
    else this.fx.mark(Mark.Line, z.x - Math.sin(z.yaw) * z.r * 0.5, z.y, z.z - Math.cos(z.yaw) * z.r * 0.5, z.yaw, z.w / 2, z.r / 2, u, 0, hex, alpha);
  }

  private inView(m: Mob, hide: number, eye?: Eye) {
    const p = this.on.hero;
    const away = Math.hypot(m.x - p.x, m.z - p.z);
    if (!(m.alive || m.dying > 0) || away >= hide || m.under >= 0.97) return false;
    if (!eye || m.boss || away < 12) return true;
    const dx = m.x - eye.x;
    const dz = m.z - eye.z;
    return (dx * eye.fx + dz * eye.fz) / (Math.hypot(dx, dz) || 1) > eye.cos;
  }

  private poseOne(m: Mob, dt: number, a: number, hide: number) {
    const p = this.on.hero;
    const away = Math.hypot(m.x - p.x, m.z - p.z);
    const g = m.mesh;
    m.rig.veil(Math.min(1, (hide - away) / 10));
    m.rig.shade(away < 30 || !!m.boss);
    m.rig.near(away < 13 || !!m.boss);
    const full = m.boss ? 3.2 : DYING;
    const dead = m.alive ? 0 : 1 - Math.max(0, m.dying) / full;
    const bob = !m.flight && m.def.fly && m.alive ? Math.sin(this.t * 1.7 + m.id) * 0.1 : 0;
    const alt = m.oalt + (m.alt - m.oalt) * a;
    const tall = m.crown * m.scale;
    g.position.set(
      m.ox + (m.x - m.ox) * a,
      m.oy + (m.y + m.lift - m.oy) * a + alt + bob - m.under * (tall + 0.4) - Math.max(0, dead - 0.62) * tall * 0.8,
      m.oz + (m.z - m.oz) * a,
    );
    g.rotation.set(0, m.face + Math.PI, 0);
    // Surge do nada só de longe: perto, cresce do chão.
    const born = Math.min(1, 0.15 + m.age * 2.4);
    const faint = m.ghost > 0 ? 0.35 + (1 - m.ghost / 0.3) * 0.65 : 1;
    g.scale.setScalar(m.scale * (m.boss ? 1 : born) * faint);

    let anim: Anim | null = null;
    let wind = 0;
    let hit = 0;
    let since = 0;
    let progress: number | null = null;
    let until = 0;
    if (m.act) {
      const act = m.act;
      let seg = act.segs[0];
      for (const s of act.segs) if (act.t >= s.from) seg = s;
      anim = seg.anim;
      if (m.rig.bossBody) {
        const next = act.segs[act.segs.indexOf(seg) + 1];
        progress = strikeTime(act.t, seg.from, seg.hit, next?.from ?? act.total);
      }
      until = seg.hit - act.t;
      if (act.t < seg.hit) wind = ease(Math.min(1, ((act.t - seg.from) / Math.max(0.05, seg.hit - seg.from)) * 1.25));
      else {
        since = act.t - seg.hit;
        const snap = Math.min(1, since / 0.09);
        const end = act.wind + act.mv.act;
        const back = act.t > end ? 1 - Math.min(1, (act.t - end) / Math.max(0.1, act.total - end)) : 1;
        wind = 1 - snap;
        hit = snap * ease(back);
      }
    }
    // Longe, o corpo mexe em quadros alternados; o passo e a posição seguem lisos.
    const every = away < 24 || m.boss ? 1 : 2;
    const body = m.rig.bossBody?.(m.phase2);
    if (body) {
      const rest = m.asleep;
      const death = dead * dead;
      body.animate(dt, m.alive ? progress : null, m.alive ? m.speed : 0);
      body.group.rotation.set(
        rest * 0.22 + Math.min(1, m.daze) * 0.29 - Math.min(m.hurt, 0.12),
        anim === "giro" ? (progress ?? 0) * TAU : 0,
        m.bank * 0.14 + death * 1.38,
      );
      body.group.scale.y = 1 - rest * 0.22 - death * 0.3;
      m.rig.veil(Math.min(1, (hide - away) / 10, 2 * (1 - dead)));
    } else if ((this.tick + m.id) % every === 0) poseMonster(m.rig, {
      t: this.t, dt: dt * every, id: m.id, phase: m.phase, speed: m.alive ? m.speed : 0,
      flying: m.alive && (m.alt > 0.45 || m.leap !== null || !!m.flight && m.y - m.flight.floor > 0.45) &&
        (!!m.def.fly || !!m.def.look.wings || m.def.look.a === "dragao"),
      alert: m.aggro || m.team === "ally", boss: !!m.boss, anim, wind, hit, since, until,
      hurt: m.hurt, daze: Math.min(1, Math.max(m.daze, m.stun * 1.5)), dead, asleep: m.asleep, bank: m.bank,
    });

    const c = m.alive ? m.corruption : undefined;
    if (c && (this.tick + m.id) % every === 0)
      poseCorrupted(m.rig, c.phase, c.progress, this.t);
    m.gem.visible = m.alive && !c && !m.boss && !body && away < 22;
    m.gem.rotation.y += dt * 1.5;
    if (m.rig.aura.visible) {
      m.rig.aura.rotation.y = this.t * 0.8;
      (m.rig.aura.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(this.t * 3 + m.id) * 0.18;
      m.rig.aura.position.y = 0.06 - alt / m.scale;
    }
    // Branco ao apanhar, cor do elemento quando arma a habilidade.
    const em = m.rig.solid.emissive;
    const hex = ELEMENTS[m.def.el].color;
    const heat = anim && !m.act?.basic ? wind * (m.boss ? 0.09 : 0.2) : m.act?.basic && wind > 0.5 ? 0.1 : 0;
    if (m.hurt > 0) em.setRGB(0.55, 0.5, 0.42).multiplyScalar(m.boss ? 0.3 : 1);
    else if (m.flash > 0) em.set(RANK_COLOR[m.rank]).multiplyScalar(m.flash * (m.boss ? 0.2 : 0.7));
    else if (m.wardT > 0) em.setRGB(0.1, 0.2, 0.28);
    else em.set(m.rageT > 0 || m.fury ? 0xff3a1a : hex).multiplyScalar(Math.max(heat, m.rageT > 0 || m.fury ? 0.14 + Math.sin(this.t * 9) * 0.05 : 0));
    const dim = m.asleep > 0.5 ? 0.25 : 1;
    const pulse = (m.phase3 ? 2 : m.phase2 ? 1.5 : 1) + wind * 0.9 + Math.sin(this.t * 3 + m.id) * 0.1;
    if (c?.phase === "fuse") em.set(m.def.look.g).multiplyScalar(.1 + .6 * c.progress ** 2);
    body?.light(em, dim * pulse * (1 - dead));
    m.rig.glow.color.copy(m.rig.glowColor).multiplyScalar(dim * pulse * (m.alive ? 1 : 1 - dead));
  }
}

/** Abertura entre as linhas de espinhos de um golpe em leque. */
const BOSS_LOCK = 0.4;

/** De onde e para onde a câmera olha no plano, e o cosseno da abertura. */
export type Eye = { x: number; z: number; fx: number; fz: number; cos: number };

/** Onde o herói está e o que ele alcança em alguns segundos. */
const AROUND = [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]];
const SHOUT: Move = { name: "", anim: "urro", wind: 0.5, act: 0.9, rest: 0.3, min: 0, max: 99, cd: 0, fx: [] };
const RISE: Move = { name: "Segunda Vida", anim: "urro", wind: 0.7, act: 0.7, rest: 0.3, min: 0, max: 99, cd: 0, fx: [[0, { k: "wave", r: 7, m: 1 }]] };
const FORM: Move = { name: "", anim: "urro", wind: 1, act: 1, rest: 0.4, min: 0, max: 99, cd: 0, fx: [[0, { k: "wave", r: 10, m: 0.6 }]] };

