import * as THREE from "three";
import { beamHits, bodyDistance, chestY, facing, inArc, type AttackAim } from "./combat-aim";
import { traceBlock } from "./block-target";
import { Arts, FORMS, type Core, type Hit, type Src } from "@/game/arts";
import { makeAlly, type AllyBody } from "@/game/allies";
import type { AudioBus } from "@/game/audio";
import { classById, domsOf, type Act, type AllyId, type Art, type Basic, type ClassDef, type Dom, type Shape, type StatusId } from "@/game/classes";
import { defOf } from "@/game/bestiary";
import { SKILL_MUL, skillRankIndex, type Soul } from "@/game/content";
import type { Mob } from "@/game/horde";

import type { Arm } from "@/game/gear";
import type { Hero } from "@/game/hero";
import { raceById, type RaceDef } from "@/game/races";
import { palette } from "@/game/spectacle";
import { ULT_KINDS, Ultimates } from "@/game/ultimates";
import type { Shot, Vfx } from "@/game/vfx";

/** O que o combate lê e escreve no herói. */
export type Fighter = {
  x: number; y: number; z: number; yaw: number;
  vy: number; grounded: boolean; air: number;
  hp: number; maxHp: number; level: number;
  stamina: number; dead: boolean;
  invuln: number; hurt: number;
  dashT: number; dashX: number; dashZ: number; dashV: number;
  leapT: number; leapX: number; leapZ: number;
  poseT: number; poseDur: number; rollT: number; rollBack: boolean;
  skillCd: number[];
};

/** O pedaço do motor de que o combate precisa. */
export type Host = {
  /** Energia da tempestade disparada no instante do golpe, após pagar o custo. */
  conduct?: (power:number, kind:"basic"|"skill"|"ult")=>void;
  blinkTo?: (m:Mob)=>void;
  sliceTerrain?: (x:number,y:number,z:number,radius:number)=>void;
  portalShot: (shot: Bolt, dt: number) => void;
  immersed: (x: number, y: number, z: number) => boolean;
  p: Fighter;
  mobs: Mob[];
  vfx: Vfx;
  audio: AudioBus;
  hero: () => Hero;
  soul: () => Soul;
  arm: () => Arm | null;
  /** Velocidade de agora no chão, em blocos por segundo. */
  pace: () => number;
  hurtMob: (m: Mob, dmg: number, kx: number, kz: number, basic?: boolean, heavy?: boolean, melee?: boolean) => number;
  canReach: (m: Mob) => boolean;
  aim: (range: number) => AttackAim;
  pushMob: (m: Mob, dx: number, dz: number) => void;
  slide: (dx: number, dz: number) => void;
  floor: (x: number, z: number, y: number) => number;
  solid: (x: number, y: number, z: number) => boolean;
  playClip: (id: string, dur: number) => void;
  say: (text: string) => void;
  floatAt: (x: number, y: number, z: number, text: string, color: string) => void;
  shake: (k: number) => void;
  freezeFrame: (s: number) => void;
  /** Passa por cada tiro de monstro no ar. */
  eachShot: (see: (s: FoeShot) => void) => void;
};
export type FoeShot = { x: number; y: number; z: number; vx: number; vy: number; vz: number; homing: number; life: number; dmg: number; team: "wild" | "ally" };

/** A prata queima estes. */
const UNHOLY = /zumbi|esqueleto|fantasma|mumia|draugr|diabrete|mineiro/;
/** Morto-vivo, demônio e tudo que nasce nas Trevas. */
const unholy = (kind: string) => defOf(kind).biome === "trevas" || UNHOLY.test(kind);

type Dot = { t: number; dps: number; n: number };
/** Estados que o herói põe num monstro. */
export type MobFx = { dots: Partial<Record<"burn" | "poison" | "bleed" | "curse", Dot>>; chill: number; chillT: number; frozen: number; fear: number; tick: number };

type Buff = { label: string; t: number; dmg: number; speed: number; dr: number; heal: number; grow: number };
type Run = { acts: Act[]; next: number; src: Src };
/** Dom em etapas: qual vem a seguir e até quando dá para pedir. */
type Chain = { i: number; stage: number; t: number; src: Src };
type Bolt = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number;
  life: number; dmg: number; r: number; hits: Set<number>; pierce: boolean; home: boolean; back: boolean;
  act: Act; src: Src; shot: Shot; basic: boolean; jumps: number;
};
type Zone = { x: number; y: number; z: number; r: number; t: number; tick: number; act: Act; src: Src; art: ReturnType<Vfx["field"]>; acid: boolean };
type Later = { t: number; run: () => void };
type Ally = {
  kind: AllyId; body: AllyBody; x: number; y: number; z: number; yaw: number; t: number; cd: number; hit: number; struck: boolean;
  power: number; hp: number; max: number; phase: number; speed: number; bond: boolean; wild: number; target: number;
};

// O ataque equipado é temporário. Não modifica a classe compartilhada nem a mochila.
const ASCENDED:Partial<Record<ClassDef["id"], Basic>>={
  guerreiro:{clips:["slash","reverse","swordUpper","greatFall"],durs:[.46,.44,.46,.59],mul:[1,1.05,1.15,1.55],stam:[6,6,7,8],range:27,arc:.15,shot:{shape:"crescent",speed:39}},
  berserker:{clips:["heavySweep","heavyBack","axeWheel","heavyChop"],durs:[.68,.64,.7,.82],mul:[1.62,1.62,1.8,2.45],stam:[7,7,8,9],range:4.7,arc:-.31},
  pistoleiro:{clips:["gunR","gunL","gunCross"],durs:[.22,.22,.25],mul:[2.48,2.48,2.87],stam:[2],range:29,arc:.84,shot:{shape:"bullet",speed:42,boom:3.45}},
  cavaleiroMorte:{clips:["greatStab","lanceThrust","greatRise"],durs:[.46,.46,.55],mul:[2.52,2.52,2.91],stam:[5],range:32,arc:.22,shot:{shape:"spirit",speed:36,n:3,s:.146,st:"curse"}},
  necromante:{clips:["boneToss","staffSweep","boneRise"],durs:[.4,.42,.44],mul:[1.67,1.67,1.85],stam:[1],range:33,arc:.4,shot:{shape:"orb",speed:34,n:3,s:.143,st:"burn",boom:2.18}},
};
const REACH = 1.35;
const HUES: Partial<Record<StatusId, number>> = { burn: 0xff8a3a, poison: 0x9ad04a, bleed: 0xd03a4a, curse: 0xb060e0, chill: 0x9ae4ff };

/** Áreas que `arts.ts` solta longe do corpo. */
const FAR = new Set(["wall", "vortex", "bubble", "meteor", "clash", "mark", "titan", "domain", "arsenal", "orb", "storm"]);
/** O círculo de magia no chão tem a letra de cada escola. */
const SEALS: Partial<Record<ClassDef["id"], Art>> = { cronomante: "clock", bardo: "echo", druida: "petal", sacerdote: "petal", bruxo: "eye", necromante: "eye", hemomante: "eye", pistoleiro: "clock", xama: "echo" };

export class Combat {
  res = 0;
  resMax = 100;
  /** Fôlego: guerreiro tem de sobra, mago quase nada. */
  stamMax = 100;
  shield = 0;
  pips = 0;
  cls!: ClassDef;
  race!: RaceDef;
  doms: Dom[] = [];
  /** Fração já tocada do dom em curso, para o motor não cortar no meio. */
  run: Run | null = null;
  private buffs: Buff[] = [];
  /** Quando cada alvo recebeu a última estrela de acerto. */
  private readonly starred = new WeakMap<Mob, number>();
  private bolts: Bolt[] = [];
  private zones: Zone[] = [];
  private later: Later[] = [];
  private allies: Ally[] = [];
  private flowers: { x: number; y: number; z: number; t: number; art: ReturnType<Vfx["field"]> }[] = [];
  private past: { x: number; y: number; z: number; hp: number }[] = [];
  private pastT = 0;
  private t = 0;
  private pipT = 0;
  private lastDom = -1;
  private riposte = 0;
  private still = 0;
  private reload = 0;
  private calm = 99;
  private spared = -99;
  private wolfWait = 0;
  private enchanted = 0;
  private hunt = 0;
  private flip = false;
  private rollHit = new Set<number>();
  private dashAct: { act: Act; src: Src; hits: Set<number>; ghost: number } | null = null;
  private dome: ReturnType<Vfx["dome"]> | null = null;
  private broke = 0;
  private stages: Chain | null = null;
  /** Golpe mágico sem mana: sai fraco, mas sai. */
  private faint = false;
  readonly arts: Arts;
  readonly ults: Ultimates;

  constructor(private readonly h: Host) {
    const core: Core = {
      h,
      inside: (x, z, r, dot, fx, fz) => this.inside(x, z, r, dot, fx, fz),
      strike: (m, src, mul, o, kx, kz) => this.strike(m, src, mul, o, kx, kz),
      status: (m, st, t, power) => this.status(m, st, t, power),
      play: (list, src, from) => {
        for (const a of list) this.doAct(a, src, from);
      },
      after: (t, run) => this.after(t, run),
      nearest: (x, z, r, skip) => this.nearest(x, z, r, skip),
      mend: (n, show) => this.mend(n, show),
      petal: (x, z) => this.petal(x, z),
      haste: (k) => h.p.skillCd.forEach((c, i) => i !== this.lastDom && (h.p.skillCd[i] = c * (1 - k))),
    };
    this.arts = new Arts(core);
    this.ults = new Ultimates(core);
    this.adopt();
  }

  /** Começa do zero com a alma atual. */
  adopt() {
    this.clear();
    const s = this.h.soul();
    this.cls = classById(s.cls);
    this.race = raceById(s.race);
    this.doms = domsOf(s.cls, s.dom);
    this.resMax = Math.round(this.cls.res.pool * this.race.mana);
    this.res = this.resMax;
    this.stamMax = Math.round(this.cls.stam * this.race.stam);
    this.pips = this.cls.id === "pistoleiro" ? 6 : 0;
    this.wolfWait = 0.5;
    this.spared = -99;
    for (const d of this.doms) this.ults.prepare(d.acts);
  }

  clear() {
    this.arts.clear();
    this.ults.clear();
    this.stages = null;
    this.run = null;
    this.buffs = [];
    for (const b of this.bolts) this.h.vfx.endShot(b.shot, false);
    for (const z of this.zones) this.h.vfx.stop(z.art);
    for (const f of this.flowers) this.h.vfx.stop(f.art);
    for (const a of this.allies) this.dropAlly(a);
    this.bolts = [];
    this.zones = [];
    this.flowers = [];
    this.allies = [];
    this.later = [];
    this.past = [];
    this.shield = 0;
    this.dashAct = null;
    this.riposte = this.enchanted = this.reload = this.hunt = 0;
    this.calm = 99;
  }

  dispose() {
    this.clear();
  }

  // ---- números que o motor consulta

  get speed() {
    let k = this.hunt > 0 ? 1.25 : 1;
    for (const b of this.buffs) k *= b.speed;
    if (this.cls.id === "monge") k *= 1 + this.pips * 0.035;
    const id=this.ults?.form;
    return k*(id==="ninja"?2.48:id==="pistoleiro"?1.76:id==="cavaleiroMorte"?2.38:id==="necromante"?1.6:id==="berserker"?1.24:1);
  }
  get grow() {
    return this.buffs.reduce((k, b) => Math.max(k, b.grow), this.ults?.form==="berserker"?1.75:1);
  }
  get buffName() {
    const stage=this.ults?.active;
    if(stage && stage.move.duration>5)return stage.move.name+" · "+Math.ceil(stage.move.duration-stage.time)+" s";
    const c = this.arts.charm;
    if (c) return `${c.a.label} ×${c.n}`;
    return this.buffs.length ? this.buffs[this.buffs.length - 1].label : "";
  }
  get casting() {
    return this.run !== null;
  }
  /** Golpes de agora: os da classe, ou os do corpo emprestado. */
  get basic(): Basic {
    if(this.ults?.form && ASCENDED[this.ults?.form])return ASCENDED[this.ults?.form]!;
    return this.arts.form ? FORMS[this.arts.form.id] : this.cls.basic;
  }
  /** Fôlego que volta por segundo. */
  get wind() {
    return this.cls.wind * this.race.stam;
  }
  /** O dom tem outra etapa esperando o toque. */
  again(i: number) {
    return this.stages?.i === i && !this.run;
  }
  private manaOf(b: Basic) {
    return b.mana ?? 0;
  }
  private get haste() {
    let k = this.race.id === "goblin" ? 1.12 : 1;
    if (this.cls.id === "monge") k *= 1 + this.pips * 0.07;
    if (this.cls.id === "bardo") k *= 1 + this.pips * 0.05;
    if(this.ults?.form==="berserker")k*=1.8;
    if(this.ults?.form==="ninja")k*=1.66;
    return k * (this.h.arm()?.speed ?? 1);
  }
  private get school() {
    return (this.cls.school === "magic" ? this.race.magic : this.race.force) * (this.h.arm()?.dmg ?? 1);
  }
  private basePower() {
    return (13 + (this.h.p.level - 1) * 1.7) * this.school;
  }
  private domPower(i: number) {
    // O ataque e os dons acompanham juntos o nível e o equipamento.
    // Cada coreografia já reparte a potência da ult entre seus impactos.
    return this.basePower() * SKILL_MUL[this.h.soul().ranks[i]] * (i === 3 ? 1.25 : 2.05);
  }
  cdOf(i: number) {
    const cd=this.doms[i].cd * this.race.cdr * (1 - skillRankIndex(this.h.soul().ranks[i]) * 0.025);
    return i===3?Math.max(cd, this.ults?.active?.move.duration??0):cd;
  }
  costOf(i: number) {
    let c = this.doms[i].cost;
    if (this.cls.id === "runico" && this.pips >= 3) c *= 0.5;
    if (this.cls.id === "arcanista") c *= 1 + this.pips * 0.2;
    return Math.min(this.resMax, Math.round(c));
  }
  canPay(i: number) {
    const id = this.cls.id;
    return id === "hemomante" || id === "bruxo" || this.res >= this.costOf(i);
  }

  hud() {
    const blood = this.cls.res.blood;
    const value = blood ? this.h.p.hp / this.h.p.maxHp : this.res / this.resMax;
    return {
      res: { name: this.cls.res.name, color: this.cls.res.color, value: Math.max(0, Math.min(1, value)), amount: Math.floor(blood ? this.h.p.hp : this.res), max: blood ? this.h.p.maxHp : this.resMax },
      shield: Math.min(1, this.shield / this.h.p.maxHp),
      mech: { name: this.cls.mech.name, now: this.mechNow(), max: this.cls.mech.max },
    };
  }
  private mechNow() {
    if (this.cls.id === "duelista") return this.riposte > 0 ? 1 : 0;
    if (this.cls.id === "arqueiro") return this.still >= 0.5 ? 1 : 0;
    if (this.cls.id === "necromante") return this.allies.filter((a) => a.kind === "esqueleto").length;
    if (this.cls.id === "xama") return Math.min(3, this.allies.filter((a) => a.kind === "totem").length);
    return this.pips;
  }

  // ---- golpe básico

  /** Próximo golpe da sequência, ou null enquanto recarrega. */
  swing(combo: number, inTime: boolean) {
    const b = this.basic;
    if (this.cls.id === "pistoleiro" && this.ults?.form!=="pistoleiro" && this.pips <= 0) return null;
    const mana = this.manaOf(b);
    this.faint = mana > this.res;
    if (mana) this.res = Math.max(0, this.res - mana);
    if (this.cls.id === "bardo") {
      // `inTime`: apertou de novo logo que o golpe terminou.
      this.pips = inTime ? Math.min(5, this.pips + 1) : 0;
      this.pipT = 1.6;
    }
    const i = combo % b.clips.length;
    this.flip = (this.cls.id === "monge" || this.cls.id === "ninja") && Math.random() < 0.4;
    return { i, clip: b.clips[i], left: this.flip, dur: b.durs[i % b.durs.length] / this.haste, stam: b.stam[i % b.stam.length], heavy: b.mul[i % b.mul.length] >= 1.5 };
  }

  /** O golpe básico passa: corta em volta ou solta o tiro. */
  land(i: number, aim: AttackAim | null = null, strength = 1, heavy = false) {
    const { p, vfx } = this.h;
    const b = this.basic;
    const fx = aim?.fx ?? -Math.sin(p.yaw);
    const fz = aim?.fz ?? -Math.cos(p.yaw);
    let mul = b.mul[i % b.mul.length] * (this.faint ? 0.55 : 1) * strength;
    const src: Src = {
      power: this.basePower(), dom: false, ult: false, hue: this.cls.hue, fx, fz,
      pitch: aim?.pitch, ax: aim?.x ?? 0, ay: aim?.y, az: aim?.z ?? 0,
      target: aim?.target, aimed: aim?.target !== undefined, charged: strength > 2 || heavy,
    };
    if (this.enchanted > 0) {
      this.enchanted--;
      mul *= 1.7;
      src.hue = 0xffffff;
    }
    const form=this.ults?.form;
    if(form==="guerreiro"){
      src.hue=0xffd864;
      mul*=3;
      if(this.pips>=3){mul*=2;this.pips=0;}
      vfx.slash(p.x,p.y,p.z,Math.atan2(-fx,-fz),3.62,src.hue,"arc",i%2===1,.25,src.pitch);
    }
    if(form==="berserker"){
      vfx.crack(p.x+fx*1.4,p.y,p.z+fz*1.4,4.75,0xff5022);
      this.h.shake(.32);
      this.h.audio.boom(.78);
      for(const m of this.h.mobs)if(m.alive&&m.team==="wild"&&this.h.canReach(m)&&bodyDistance(p,m)<=4.8)
        this.strike(m,src,.88,{st:"stun",t:.35,knock:.36},m.x-p.x,m.z-p.z);
    }
    this.h.conduct?.(src.power * mul, "basic");
    if (b.shot) return this.shootBasic(src, mul, i);
    const last = i === b.clips.length - 1;
    vfx.slash(p.x, p.y, p.z, Math.atan2(-fx,-fz), b.range, src.hue, b.look ?? (b.arc <= -0.9 ? "spin" : b.arc > 0.75 ? "thrust" : "arc"), i % 2 === 1, 0.2, src.pitch);
    const blow = this.cls.id === "guerreiro" && this.pips >= 3;
    if (blow) {
      mul *= 2;
      this.pips = 0;
      vfx.ring(p.x + fx, p.y, p.z + fz, 2.4, this.cls.hue, 0.35);
    }
    // O arco acompanha a posição do corpo, mas não volta a mirar. Um alvo
    // que entrar no fim da passagem ainda pode ser atingido uma única vez.
    const touched = new Set<number>();
    const contact = () => {
      for (const m of this.blade(p, src, b.range, b.arc)) {
        if (touched.has(m.id)) continue;
        const n = touched.size;
        touched.add(m.id);
        this.strike(m, src, mul * (n > 2 ? 0.7 : 1), { basic: true, first: n === 0, st: blow ? "stun" : b.st, t: blow ? 1 : undefined });
        if (n === 0) {
          if (this.cls.id === "samurai") this.gainPip(1);
          this.h.audio.hit();
          this.h.freezeFrame(last ? 0.07 : 0.042);
          this.h.shake(last ? 0.13 : 0.07);
        }
      }
    };
    contact();
    return contact;
  }

  private shootBasic(src: Src, mul: number, i: number) {
    const { p } = this.h;
    const b = this.basic;
    const shot = b.shot!;
    const act: Act = { at: 0, k: "bolt", m: mul, shape: shot.shape, v: shot.speed, n: shot.n ?? 1, s: shot.s ?? 0.14, st: shot.st, boom: shot.boom };
    if (this.cls.id === "eletromante") {
      this.chain({ at: 0, k: "chain", n: 2, r: b.range, m: mul }, src, true);
      return;
    }
    if (this.cls.id === "arqueiro" && this.still >= 0.5) {
      act.m = mul * 1.8;
      act.pierce = true;
      act.r = 0.55;
      this.still = 0;
      this.h.vfx.ring(p.x, p.y, p.z, 1.2, this.cls.hue, 0.3);
    }
    if(this.ults?.form==="pistoleiro"){act.hue=0x9d32ff;act.r=.62;}
    else if(this.ults?.form==="cavaleiroMorte"){act.hue=0x47ffce;act.pierce=true;act.r=.72;}
    else if(this.ults?.form==="necromante"){act.hue=0xff5511;act.label="fogo";act.r=.65;}
    else if(this.ults?.form==="guerreiro"){act.hue=0xffdf74;act.pierce=true;act.r=.91;}
    else if (this.cls.id === "pistoleiro") {
      this.pips--;
      if (this.pips <= 0) {
        act.m = mul * 3;
        act.boom = 1.4;
        this.reload = 0.85;
      }
    }
    if (this.ults?.form!=="guerreiro" && i === b.clips.length - 1 && b.clips.length > 2) act.m = (act.m ?? 1) * 1.1;
    this.shoot(act, src, true);
  }

  // ---- dons

  /** Começa o dom. Devolve false para o botão continuar guardado mais um instante. */
  begin(i: number, aim: AttackAim): boolean {
    const { p, vfx } = this.h;
    const dom = this.doms[i];
    if(i===3 && this.ults?.active)return false;
    if (this.again(i)) return this.follow(dom, aim);
    const finisher = dom.acts.find(a => a.k === "execute");
    if (finisher) {
      const range = Math.max(finisher.r ?? 3.5, dom.acts.find(a => a.k === "blink")?.d ?? 0);
      if (!this.blade(p, aim, range, -1).length) {
        this.h.say(`Sem alvo livre a ${range.toLocaleString("pt-BR")} blocos.`);
        return true;
      }
    }
    this.stages = null;
    const cost = this.costOf(i);
    if (!this.canPay(i)) {
      if (this.t - this.broke > 1.2) {
        this.broke = this.t;
        this.h.say(`Falta ${this.cls.res.name.toLowerCase()}`);
      }
      return true;
    }
    const id = this.cls.id;
    if (id === "hemomante") p.hp = Math.max(1, p.hp - (cost / 100) * p.maxHp * 0.32);
    else if (this.res < cost) {
      p.hp = Math.max(1, p.hp - ((cost - this.res) / 100) * p.maxHp * 0.4);
      this.res = 0;
    } else this.res -= cost;
    p.skillCd[i] = this.cdOf(i);
    const ult = i === 3;
    let power = this.domPower(i);
    let twice = false;
    if (id === "paladino" && this.pips) {
      power *= 1 + this.pips * 0.2;
      this.mend(p.maxHp * 0.04 * this.pips);
      this.pips = 0;
    } else if (id === "ladino") {
      power *= 1 + this.pips * 0.22;
      this.pips = 0;
    } else if (id === "samurai" && this.pips >= 3) {
      twice = true;
      this.pips = 0;
    } else if (id === "arcanista") {
      power *= 1 + this.pips * 0.2;
      this.gainPip(1, 5);
    } else if (id === "runico") {
      this.enchanted = 2;
      this.pips = 0;
    } else if (id === "ninja") {
      if (this.pips >= 3) {
        this.pips = 0;
        this.after(dom.dur * 0.6, () => this.doAct({ at: 0, k: "nova", r: 3.6, m: 1.5, hue: 0x9a5af0, st: "stun", t: 0.5 }, { ...src, power: this.domPower(i) }));
      } else if (this.lastDom !== i) this.gainPip(1);
    } else if (id === "druida") this.bloom();
    this.lastDom = i;
    const aimed = aim.target !== undefined && aim.dist < 12;
    const src: Src = { power, dom: true, ult, hue: this.cls.hue, fx: aim.fx, fz: aim.fz, pitch: aim.pitch, ax: aim.x, ay: aim.y, az: aim.z, target: aim.target, aimed };
    this.h.playClip(dom.clip, dom.dur);
    this.h.audio.cast(ult);
    this.run = { acts: dom.acts, next: 0, src };
    // O fio e a lança ficam mais tempo no chão que o embalo de um corte.
    if (dom.next) this.stages = { i, stage: 0, t: dom.dur + (dom.acts.some((a) => a.k === "anchor" || a.plant) ? 4 : 1.6), src };
    if(!ult)vfx.windup(id, false, dom.dur, p.x, p.y, p.z);
    if (!ult && this.cls.school === "magic") vfx.sigil(p.x, p.y, p.z, 1.25, this.cls.hue, dom.dur * .8, SEALS[id]);
    if (ult) {
      // Sen duplica o dano da sequência, preservando uma única animação.
      this.ults.unleash(id, twice ? { ...src, power: power * 2 } : src);
      p.skillCd[3] = Math.max(p.skillCd[3], (this.ults.active?.move.duration ?? 0) + 2);
      p.invuln = Math.max(p.invuln, 0.25);
    }
    const hits = dom.acts.filter((a) => a.m && a.k !== "orbit" && a.k !== "ray" && a.k !== "leech" && !ULT_KINDS.has(a.k));
    const lastHit = hits[hits.length - 1];
    if (twice) for (const a of hits) this.after(a.at * dom.dur + 0.16, () => this.doAct({ ...a, d: a.k === "dash" ? undefined : a.d, k: a.k === "dash" ? "cut" : a.k, r: a.r ?? 3 }, src));
    if (id === "cronomante" && lastHit && lastHit.k !== "freeze") {
      const x = p.x;
      const z = p.z;
      this.after(lastHit.at * dom.dur + 1, () => this.doAct(lastHit, { ...src, power: power * 0.5, echo: true }, { x, z }));
    }
    return true;
  }

  /** A etapa seguinte sai de graça, mirada de novo. */
  private follow(dom: Dom, aim: AttackAim) {
    const c = this.stages!;
    const step = dom.next![c.stage++];
    const src: Src = { ...c.src, fx: aim.fx, fz: aim.fz, pitch: aim.pitch, ax: aim.x, ay: aim.y, az: aim.z, target: aim.target, aimed: aim.target !== undefined && aim.dist < 12 };
    this.h.playClip(step.clip, step.dur);
    this.h.audio.cast(false);
    this.run = { acts: step.acts, next: 0, src };
    c.t = step.dur + 1.6;
    if (c.stage >= dom.next!.length) this.stages = null;
    return true;
  }

  /** Rolar no meio corta o que ainda não saiu. */
  cancel() {
    this.run = null;
  }

  private after(t: number, run: () => void) {
    this.later.push({ t, run });
  }

  private doAct(a: Act, src: Src, from?: { x: number; z: number }) {
    const { p, vfx } = this.h;
    if (p.dead || a.k.startsWith("legend:")) return;
    const ox = from?.x ?? p.x;
    const oz = from?.z ?? p.z;
    const oy = from ? this.h.floor(ox, oz, p.y + 0.6) : p.y;
    const fx = src.fx;
    const fz = src.fz;
    const m = a.m ?? 0;
    // Áreas lançadas longe caem no alvo; as coladas no corpo ficam à frente dele.
    const d = a.d ?? 0;
    const area = a.k === "zone" || a.k === "rain" || a.k === "pillar" || a.k === "nova" || a.k === "spikes" || a.k === "pull" || FAR.has(a.k);
    let cx = ox;
    let cz = oz;
    if (area && d) {
      const gap = Math.hypot(src.ax - ox, src.az - oz);
      const go = src.aimed && d >= 3.9 && (a.r ?? 0) >= 2.6 ? Math.min(gap, d + 5) : d;
      cx = ox + fx * go;
      cz = oz + fz * go;
    }
    const cy = this.h.floor(cx, cz, p.y);
    const hue = a.hue ?? src.hue;
    if (a.k !== "zone" && a.k !== "beam") vfx.act(a, { x: ox, y: oy, z: oz, pitch: src.pitch, getPitch: a.k === "breath" ? () => src.pitch ?? 0 : undefined, yaw: Math.atan2(-fx, -fz), hue: src.hue, hero: this.h.hero(), ax: area ? cx : undefined, az: area ? cz : undefined, floor: (x, z) => this.h.floor(x, z, p.y), flip: this.flip });
    else vfx.cue(a, { x: ox, y: oy, z: oz, cx, cy, cz, yaw: Math.atan2(-fx, -fz), hue: src.hue, hero: this.h.hero() });
    if (src.ult && m > 1) this.h.shake(0.34);
    switch (a.k) {
      case "cut": {
        const hits = this.blade({x:ox,y:oy,z:oz}, src, a.r ?? 3, a.s ?? 0.1);
        for (const o of hits) this.strike(o, src, m, a);
        if (hits.length) {
          this.h.freezeFrame(src.ult ? 0.06 : 0.04);
          this.h.audio.hit();
        }
        break;
      }
      case "nova":
      case "pillar":
      case "spikes": {
        const hits = this.inside(cx, cz, a.r ?? 3, -1, fx, fz);
        for (const o of hits) this.strike(o, src, m, a, o.x - cx, o.z - cz);
        this.h.shake(a.look === "slam" || a.k === "pillar" ? 0.24 : 0.12);
        break;
      }
      case "execute": {
        const hits = this.blade(p, src, a.r ?? 3.5, a.look === "spin" ? -1 : 0).sort((x, y) => x.hp / x.max - y.hp / y.max).slice(0, a.n ?? 1);
        for (const o of hits) this.strike(o, src, m * (o.hp / o.max < 0.4 ? 2 : 1), a);
        if (hits.length) {
          this.h.freezeFrame(0.09);
          this.h.shake(0.3);
        }
        break;
      }
      case "bolt":
        this.shoot(a, src, false, from);
        break;
      case "beam": {
        // O desenho e o teste de acerto percorrem o mesmo raio 3D.
        const from = new THREE.Vector3(ox, oy + 1.1, oz);
        const dir = facing(src);
        let len = a.r ?? 8;
        const stop = traceBlock(from, dir, 0, len, this.h.solid);
        if (stop) {
          const c = stop.hit;
          const edge = (x:number, dx:number, i:number) => dx ? (i + (dx < 0 ? 1 : 0) - x) / dx : -Infinity;
          len = Math.max(0,edge(ox,dir.x,c.x),edge(from.y,dir.y,c.y),edge(oz,dir.z,c.z));
        }
        vfx.beam(from,new THREE.Vector3(dir.x,dir.y,dir.z),len,.26,hue);
        for (const o of this.h.mobs) {
          if (o.alive && o.team === "wild" && beamHits(from,dir,len,o) && this.h.canReach(o))
            this.strike(o, src, m, a);
        }
        break;
      }
      case "dash": {
        const v = a.v ?? 22;
        let go = d || 4;
        // Não passa voando do alvo que está perto.
        if (src.aimed && go > 0 && !a.pierce) go = Math.min(go, Math.max(1.5, Math.hypot(src.ax - p.x, src.az - p.z) + 1.4));
        p.dashT = Math.abs(go) / v;
        p.dashV = v;
        p.dashX = fx * Math.sign(go);
        p.dashZ = fz * Math.sign(go);
        this.dashAct = { act: a, src, hits: new Set(), ghost: 0 };
        break;
      }
      case "blink": {
        let go = Math.abs(d) || 5;
        const s = Math.sign(d) || 1;
        // Com alvo ao alcance, surge logo atrás dele e já virado para as costas.
        const reach = Math.hypot(src.ax - p.x, src.az - p.z) + 1.3;
        const cross = src.aimed && s > 0 && reach <= go + 2;
        if (cross) go = reach;
        for (let i = 0; i < go / 0.3; i++) this.h.slide(fx * s * 0.3, fz * s * 0.3);
        if (cross) {
          p.yaw += Math.PI;
          src.fx = -fx;
          src.fz = -fz;
        }
        p.invuln = Math.max(p.invuln, 0.25);
        vfx.bursts.emit(p.x, p.y + 0.8, p.z, { n: 16, color: hue, size: 0.2, speed: 2.2, up: 1, life: 0.4, spread: 0.4 });
        vfx.flash(p.x, p.y, p.z, hue);
        break;
      }
      case "leap": {
        const v = a.v ?? 7.5;
        p.vy = v;
        p.grounded = false;
        p.air = 1;
        const time = (2 * v) / 27;
        const go = src.aimed && d > 0 ? Math.min(d + 2, Math.max(0, Math.hypot(src.ax - p.x, src.az - p.z) - 0.9)) : d;
        p.leapT = time;
        p.leapX = (fx * go) / time;
        p.leapZ = (fz * go) / time;
        break;
      }
      case "rain": {
        const n = a.n ?? 10;
        const time = a.t ?? 2;
        for (let i = 0; i < n; i++) {
          const at = 0.12 + (i / n) * time;
          const w = i * 2.4 + 1;
          const k = Math.sqrt((i * 0.618 + 0.3) % 1) * (a.r ?? 4);
          this.after(at, () => {
            const bx = (a.follow ? p.x : cx) + Math.sin(w) * k;
            const bz = (a.follow ? p.z : cz) + Math.cos(w) * k;
            const by = this.h.floor(bx, bz, p.y + 3);
            vfx.fall(a.shape ?? "orb", bx, by, bz, hue, 0.34, a.boom ? 1.5 : 1);
            this.after(0.34, () => {
              const r = a.boom ?? 1.3;
              if (a.boom) {
                vfx.ring(bx, by, bz, r, hue, 0.35);
                vfx.flash(bx, by, bz, hue, 0.8);
                this.h.shake(0.08);
              }
              vfx.show.blast(bx, by, bz, r, palette(hue), { k: a.boom ? 0.4 : 0, web: !!a.boom, rock: !!a.boom, smoke: !!a.boom });
              vfx.bursts.emit(bx, by + 0.15, bz, { n: a.boom ? 12 : 4, color: hue, size: 0.18, speed: r * 1.8, up: 1.8, life: 0.4, spread: 0.2 });
              for (const o of this.inside(bx, bz, r, -1, 0, 1)) this.strike(o, src, m, { ...a, k: "nova" }, o.x - bx, o.z - bz);
            });
          });
        }
        break;
      }
      case "zone":
        this.addZone(a, src, cx, cy, cz);
        break;
      case "buff":
        this.buffs = this.buffs.filter((b) => b.label !== (a.label ?? ""));
        this.buffs.push({ label: a.label ?? "", t: a.t ?? 5, dmg: a.dmg ?? 1, speed: a.speed ?? 1, dr: a.dr ?? 0, heal: a.heal ?? 0, grow: a.grow ?? 1 });
        if (a.label) this.h.say(a.label);
        break;
      case "heal":
        this.mend(p.maxHp * (a.heal ?? 0.2) * (src.ult ? 1 : 0.8 + SKILL_MUL[this.h.soul().ranks[Math.max(0, this.lastDom)]] * 0.25));
        break;
      case "shield":
        this.giveShield(p.maxHp * (a.heal ?? 0.25));
        break;
      case "pull":
        for (const o of this.inside(p.x, p.z, a.r ?? 7, a.s ?? -1, fx, fz)) {
          const k = 1 - (o.poise ?? 0) * 0.85;
          const gap = Math.hypot(o.x - p.x, o.z - p.z);
          const go = Math.max(0, gap - 1.6) * k;
          for (let i = 1; i <= 8; i++) this.after(i * 0.025, () => o.alive && this.h.pushMob(o, ((p.x - o.x) / (Math.hypot(p.x - o.x, p.z - o.z) || 1)) * (go / 8), ((p.z - o.z) / (Math.hypot(p.x - o.x, p.z - o.z) || 1)) * (go / 8)));
          this.strike(o, src, m, { ...a, knock: 0 });
        }
        break;
      case "summon":
        for (let i = 0; i < (a.n ?? 1); i++) {
          // Um corpo por vez: montar três no mesmo quadro trava.
          const rise = () => this.call(a.ally ?? "lobo", a.t ?? 14, src.power, i, a.n ?? 1);
          if (i) this.after(i * 0.12, rise);
          else rise();
        }
        break;
      case "chain":
        this.chain(a, src, false);
        break;
      case "rewind": {
        const old = this.past[0];
        if (!old) break;
        const back = Math.max(p.hp, old.hp);
        if (back > p.hp) this.mend(back - p.hp);
        p.x = old.x;
        p.y = old.y;
        p.z = old.z;
        p.vy = 0;
        p.invuln = Math.max(p.invuln, 0.6);
        break;
      }
      case "freeze":
        for (const o of this.inside(p.x, p.z, a.r ?? 10, -1, fx, fz)) {
          this.strike(o, src, m, { ...a, st: undefined, knock: 0 });
          if (o.alive) this.status(o, "freeze", a.t ?? 3, src.power);
        }
        break;
      case "vanish":
        p.invuln = Math.max(p.invuln, a.t ?? 1);
        break;
      case "command":
        for (const al of this.allies) {
          al.wild = 5;
          al.cd = 0;
          al.hp = Math.min(al.max, al.hp + al.max * (a.heal ?? 0.4));
          vfx.ring(al.x, al.y, al.z, 1.6, hue, 0.4);
        }
        break;
      case "reload":
        if (this.cls.id === "pistoleiro") this.pips = 6;
        this.reload = 0;
        break;
      default:
        if (ULT_KINDS.has(a.k)) this.ults.start(a, src, ox, oy, oz, cx, cy, cz);
        else this.arts.start(a, src, ox, oy, oz, cx, cy, cz);
    }
  }

  private addZone(a: Act, src: Src, x: number, y: number, z: number) {
    const hue = a.hue ?? HUES[a.st as StatusId] ?? src.hue;
    const t = a.t ?? 4;
    const acid = a.label === "acido";
    if (a.art) this.h.vfx.glyph(a.art, x, y, z, a.r ?? 3, hue, t);
    this.zones.push({ x, y, z, r: a.r ?? 3, t, tick: 0.12, act: a, src, art: this.h.vfx.field(x, y, z, a.r ?? 3, hue, t, a.st === "poison" || acid), acid });
  }

  private bloom() {
    const { p } = this.h;
    this.petal(p.x + Math.sin(p.yaw) * 1.2, p.z + Math.cos(p.yaw) * 1.2);
  }
  private petal(x: number, z: number) {
    const { p, vfx } = this.h;
    const y = this.h.floor(x, z, p.y);
    if (this.flowers.length >= 8) {
      const old = this.flowers.shift()!;
      vfx.stop(old.art);
    }
    this.flowers.push({ x, y, z, t: 12, art: vfx.field(x, y, z, 0.75, 0xff9ac0, 12) });
  }

  // ---- acertar

  private blade(p: {x:number;y:number;z:number}, src: {fx:number;fz:number;pitch?:number}, r: number, arc: number) {
    return this.h.mobs.filter(m => m.alive && m.team === "wild" && inArc(p,src,r,arc,m) && this.h.canReach(m));
  }

  /** Áreas no chão, mantidas separadas dos ataques direcionais. */
  private inside(x: number, z: number, r: number, dot: number, fx: number, fz: number) {
    return this.h.mobs.filter((m) => {
      if (!m.alive || m.team !== "wild" || Math.abs(m.y - this.h.p.y) > 3) return false;
      const dx = m.x - x;
      const dz = m.z - z;
      const d = Math.hypot(dx, dz);
      if (d > r + m.scale * 0.25) return false;
      return dot <= -1 || d < 1.15 || (dx * fx + dz * fz) / d >= dot;
    });
  }

  /** Um acerto do herói. Junta raça, classe, estados e devolve o dano feito. */
  private strike(m: Mob, src: Src, mul: number, o: Hit, kx = src.fx, kz = src.fz): number {
    const { p } = this.h;
    if (!m.alive) return 0;
    const id = this.cls.id;
    const poise = m.poise ?? 0;
    const low = p.hp / p.maxHp;
    const gap = Math.hypot(m.x - p.x, m.z - p.z);
    const fx = this.fxOf(m);
    let k = mul;
    let crit = false;
    for (const b of this.buffs) k *= b.dmg;
    if (this.race.id === "elfo" && (o.ranged || o.k === "beam")) k *= 1.15;
    if (this.race.id === "orc" && low < 0.4) k *= 1.25;
    if (this.race.id === "sombrio" && !src.echo && Math.random() < 0.15) {
      k *= 2;
      crit = true;
    }
    if (id === "berserker") k *= 1 + (1 - low) * 0.8;
    else if (id === "lanceiro" && (!p.grounded || (gap > this.basic.range * 0.62 && !o.ranged))) k *= 1.5;
    else if (id === "duelista" && this.riposte > 0) {
      k *= 3;
      crit = true;
      this.riposte = 0;
    } else if (id === "gladiador") {
      k *= 1 + this.pips * 0.05;
      this.gainPip(1, 8);
    } else if (id === "domador" && this.allies.some((a) => a.target === m.id)) k *= 1.25;
    else if (id === "criomante" && fx.frozen > 0) k *= 1.8;
    else if (id === "xama") k *= 1 + this.mechNow() * 0.14;
    else if (id === "bardo" && o.basic) k *= 1 + this.pips * 0.1;
    else if (id === "ceifador" && m.hp / m.max < 0.25) {
      k *= 2;
      crit = true;
    }
    if (fx.dots.curse) k *= 1.12;
    if (this.arts.aloft(m)) k *= 1.2;
    // O metal da arma forjada só fala no golpe comum.
    const arm = o.basic ? this.h.arm() : null;
    const perk = arm?.perk;
    if (perk === "luz" && unholy(m.kind)) k *= 1.35;
    else if (perk === "fortuna" && !crit && Math.random() < 0.15) {
      k *= 2;
      crit = true;
    }
    if (id === "ladino" && o.basic) {
      const behind = -Math.sin(m.yaw) * src.fx - Math.cos(m.yaw) * src.fz > 0.35;
      this.gainPip(behind ? 2 : 1, 8);
    }
    if (o.basic && o.first && (id === "paladino" || id === "runico")) this.gainPip(1);
    if (id === "monge") this.gainPip(o.basic ? 1 : 0, 2.2);
    const knock = (o.knock ?? 0) * (1 - poise * 0.85);
    const dealt = this.h.hurtMob(m, src.power * k, kx, kz, o.basic, src.charged, !!o.basic && !o.ranged && !this.basic.shot && !src.dom);
    if (dealt <= 0) return 0;
    if(o.basic&&m.alive)this.ults?.active?.onStrike?.(m,dealt);
    this.arts.felt(m, dealt);
    // Golpe que bate várias vezes por segundo não precisa de uma estrela por batida.
    const now = this.h.vfx.show.now;
    if (now - (this.starred.get(m) ?? -1) > 0.07) {
      this.starred.set(m, now);
      this.h.vfx.hit(m.x, m.y + m.alt + m.crown * m.scale * 0.55, m.z, o.hue ?? this.cls.hue, (crit ? 1.8 : o.basic ? 0.8 : 1.7) * Math.min(1.6, 0.8 + m.scale * 0.2), kx, kz);
    }
    if (o.up && m.alive) this.arts.toss(m, o.up, src);
    if (o.basic && o.first) this.arts.struck(m);
    if (crit) this.h.floatAt(m.x, m.y + m.alt + m.crown * m.scale + 0.35, m.z, "crítico", "#ffd06a");
    if (knock && m.alive) {
      const l = Math.hypot(kx, kz) || 1;
      for (let i = 0; i < 6; i++) this.after(i * 0.022, () => m.alive && this.h.pushMob(m, (kx / l) * knock * 0.17, (kz / l) * knock * 0.17));
    }
    // Recurso: o primeiro do golpe paga inteiro, os outros quase nada.
    if (o.basic) this.gainRes(this.cls.res.hit * (o.first ? 1 : 0.2) * (id === "engenheiro" && this.nearMachine() ? 2 : 1));
    let steal = o.heal ?? 0;
    for (const b of this.buffs) steal += b.heal;
    if (id === "hemomante") steal += o.basic ? 0.12 + (1 - low) * 0.3 : 0.05;
    if (perk === "vampiro") steal += 0.06;
    steal += arm?.thirst ?? 0;
    if (steal > 0) this.mend(dealt * steal, false);
    if (m.alive) {
      if (perk === "gelo") this.status(m, "slow", 1.6, src.power);
      else if (perk === "peso") this.status(m, "stun", 0.35, src.power);
      // Uma só queimadura por impacto, mesmo que arma e golpe tragam fogo.
      const ignite = Math.max(arm?.ignite ?? 0, o.st === "burn" ? o.t ?? 3 : 0);
      if (ignite > 0) this.status(m, "burn", ignite, src.power);
      if (o.st && o.st !== "burn") this.status(m, o.st, o.t, src.power);
      if (src.dom && this.race.id === "draconato" && !ignite) this.status(m, "burn", 3, src.power * 0.7);
      if (o.basic && id === "eletromante" && o.first) {
        this.gainPip(1);
        if (this.pips >= 5) {
          this.pips = 0;
          const top = new THREE.Vector3(m.x + 0.5, m.y + 9, m.z);
          this.h.vfx.bolt(top, new THREE.Vector3(m.x, m.y + 0.4, m.z), this.cls.hue, 0.26, 0.34);
          this.h.vfx.crack(m.x, m.y, m.z, 1.6, this.cls.hue);
          for (const e of this.inside(m.x, m.z, 1.8, -1, 0, 1)) this.strike(e, src, 2.2, { st: "stun", t: 0.5 });
        }
      }
    }
    return dealt;
  }

  private fxOf(m: Mob): MobFx {
    return (m.fx ??= { dots: {}, chill: 0, chillT: 0, frozen: 0, fear: 0, tick: 0.5 });
  }

  private status(m: Mob, st: StatusId, t: number | undefined, power: number) {
    const fx = this.fxOf(m);
    const firm = 1 - (m.poise ?? 0) * 0.72;
    const dot = (id: "burn" | "poison" | "bleed" | "curse", k: number, time: number, most: number) => {
      const old = fx.dots[id];
      // Golpe contínuo não empilha a cada batida, só a cada 0,4 s.
      if (old && old.t <= time && time - old.t < 0.4) {
        old.dps = Math.max(old.dps, power * k);
        return old;
      }
      fx.dots[id] = { t: time, dps: Math.max(old?.dps ?? 0, power * k), n: Math.min(most, (old?.n ?? 0) + 1) };
      return fx.dots[id]!;
    };
    switch (st) {
      case "burn": {
        if (this.h.immersed(m.x, m.y + m.alt + 0.4 * m.crown * m.scale, m.z)) {
          delete fx.dots.burn;
          break;
        }
        const d = dot("burn", 0.2, Math.max(fx.dots.burn?.t ?? 0, t ?? 3), 3);
        if (this.cls.id === "piromante" && d.n >= 3) {
          delete fx.dots.burn;
          this.h.vfx.ring(m.x, m.y, m.z, 2.6, 0xff7a2a, 0.4);
          this.h.vfx.pillar(m.x, m.y, m.z, 0.9, 0xff7a2a, 4, 0.5);
          this.h.shake(0.14);
          const src: Src = { power, dom: false, ult: false, hue: 0xff7a2a, fx: 0, fz: 1, ax: 0, az: 0, aimed: false };
          for (const o of this.inside(m.x, m.z, 2.6, -1, 0, 1)) this.strike(o, src, 1.3, {}, o.x - m.x, o.z - m.z);
        }
        break;
      }
      case "poison":
        dot("poison", 0.16, t ?? 5, 1);
        break;
      case "bleed":
        dot("bleed", 0.12, t ?? 4, 3);
        break;
      case "curse":
        dot("curse", 0.17, t ?? 5, 1);
        break;
      case "slow":
        m.slow = Math.max(m.slow, t ?? 2);
        break;
      case "chill": {
        m.slow = Math.max(m.slow, t ?? 2.4);
        if (fx.frozen > 0) break;
        fx.chill++;
        fx.chillT = 4;
        if (fx.chill >= (this.cls.id === "criomante" ? 3 : 5)) this.status(m, "freeze", 1.9, power);
        break;
      }
      case "freeze":
        fx.chill = 0;
        fx.frozen = this.ults?.id==="criomante" && t===7 && !m.boss?7:(t ?? 2) * firm;
        m.stun = Math.max(m.stun, fx.frozen);
        this.h.vfx.spikes(m.x, m.y, m.z, 0.7 * m.scale, 0x9ae4ff, Math.max(0.6, fx.frozen));
        break;
      case "fear":
        fx.fear = (t ?? 1.6) * firm;
        m.stun = Math.max(m.stun, fx.fear);
        break;
      case "stun":
        m.stun = Math.max(m.stun, (t ?? 0.8) * firm);
        break;
    }
  }

  private chain(a: Act, src: Src, basic: boolean) {
    const { p, vfx } = this.h;
    const hue = a.hue ?? src.hue;
    let from = this.h.hero().muzzle(new THREE.Vector3()).clone();
    const seen = new Set<number>();
    let first = true;
    for (let i = 0; i < (a.n ?? 3); i++) {
      let best: Mob | null = null;
      const length = i === 0 ? a.r ?? 9 : 5.5;
      const origin = i ? from : new THREE.Vector3(p.x,p.y+1.1,p.z);
      const dir = facing(src);
      let bd = Infinity;
      for (const m of this.h.mobs) {
        if (!m.alive || m.team !== "wild" || seen.has(m.id)) continue;
        const d = bodyDistance(origin,m);
        if (d > length || (!i && !beamHits(origin,dir,length,m,.88)) || !this.h.canReach(m)) continue;
        const score = !i && m.id === src.target ? -1 : d;
        if (score < bd) {
          bd = score;
          best = m;
        }
      }
      if (!best) {
        if (i === 0) vfx.bolt(from, origin.addScaledVector(new THREE.Vector3(dir.x,dir.y,dir.z),5), hue, 0.1);
        break;
      }
      seen.add(best.id);
      const to = new THREE.Vector3(best.x, best.y + best.alt + best.crown * best.scale * 0.55, best.z);
      vfx.bolt(from, to, hue, basic ? 0.09 : 0.15);
      this.strike(best, src, (a.m ?? 1) * 0.88 ** i, { ...a, basic, first, ranged: true });
      if (first) this.h.audio.hit();
      first = false;
      from = to;
    }
  }

  // ---- projéteis

  private shoot(a: Act, src: Src, basic: boolean, at?: { x: number; z: number }) {
    const { p, vfx } = this.h;
    const n = a.n ?? 1;
    const shape: Shape = a.shape ?? "orb";
    const v = a.v ?? 16;
    const hero=this.h.hero();
    const from = hero.muzzle(new THREE.Vector3());
    const dragon=basic&&this.ults?.form==="necromante";
    if(dragon)hero.dragonJaw?.(from);
    const extended=dragon && from.distanceTo(p)<6 && !traceBlock(new THREE.Vector3(p.x,p.y+1.4,p.z),
      new THREE.Vector3(from.x-p.x,from.y-p.y-1.4,from.z-p.z).normalize(),0,Math.hypot(from.x-p.x,from.y-p.y-1.4,from.z-p.z),this.h.solid);
    // Sai de perto do corpo: a ponta da arma pode estar dentro de uma parede.
    const ox = extended?from.x:at?.x ?? p.x + Math.max(-0.7, Math.min(0.7, from.x - p.x));
    const oz = extended?from.z:at?.z ?? p.z + Math.max(-0.7, Math.min(0.7, from.z - p.z));
    const oy = extended?from.y:at ? this.h.floor(at.x, at.z, p.y + 0.6) + 0.9 : Math.max(p.y + 0.7, Math.min(p.y + 2, from.y));
    // Identidade e altura impedem que um inimigo no solo roube o disparo
    // de outro voando logo acima dele. O leque gira em torno da mesma mira.
    const prey = src.aimed ? this.h.mobs.find(m => m.alive && m.team === "wild" && m.id === src.target) : undefined;
    const dx = (prey?.x ?? src.ax) - ox;
    const dz = (prey?.z ?? src.az) - oz;
    const dy = (prey ? chestY(prey) : src.ay ?? oy) - oy;
    const flat = Math.hypot(dx,dz);
    const direction = src.aimed ? {
      fx: flat > 1e-6 ? dx/flat : src.fx, fz: flat > 1e-6 ? dz/flat : src.fz,
      pitch: Math.atan2(dy,flat),
    } : src;
    const g = shape === "flask" || shape === "net" ? 14 : 0;
    const time = Math.max(.15, (src.aimed ? Math.min(11,Math.hypot(flat,dy)) : 9) / v);
    if (basic && !at) vfx.spark(from.x, from.y, from.z, src.hue, 0.7, 0.14);
    for (let i = 0; i < n; i++) {
      if (this.bolts.length > 44) return;
      const d = facing(direction,(i - (n - 1) / 2) * (a.s ?? .16));
      this.bolts.push({
        x: ox, y: oy, z: oz, vx: d.x * v, vz: d.z * v,
        vy: d.y * v + (g * time) / 2,
        g, life: a.t && (a.back || shape === "axe") ? a.t * 2 : basic ? this.basic.range / v + 0.25 : 1.15, dmg: a.m ?? 1,
        r: (a.r ?? 0.42) + (shape === "crescent" ? 0.35 : 0), hits: new Set(), pierce: !!a.pierce, home: !!a.home, back: !!a.back || shape === "axe", jumps: a.jump ?? 0,
        act: a, src, shot: vfx.shot(shape, a.hue ?? src.hue, a.boom && a.boom > 2 ? 1.35 : 1), basic,
      });
    }
  }

  private stepBolts(dt: number) {
    const { p, vfx } = this.h;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      const speed = Math.hypot(b.vx,b.vy,b.vz) || 1;
      if (b.back && b.life < (b.act.t ?? 0.7)) {
        // O machado volta para a mão e pode acertar de novo.
        if (b.dmg > 0 && b.hits.size && !b.hits.has(-1)) b.hits.clear();
        b.hits.add(-1);
        const dx = p.x - b.x, dy = p.y + 1 - b.y, dz = p.z - b.z;
        const l = Math.hypot(dx,dy,dz);
        if (l < 0.8) b.life = 0;
        const gain = speed / Math.max(.001,l);
        b.vx = dx * gain;
        b.vy = dy * gain;
        b.vz = dz * gain;
      } else if (b.home) {
        const m = this.nextBoltTarget(b, 9, true);
        if (m) {
          const dx = m.x - b.x, dy = chestY(m) - b.y, dz = m.z - b.z;
          const gain = speed / Math.max(.001,Math.hypot(dx,dy,dz));
          const k = Math.min(1, dt * 9);
          b.vx += (dx*gain - b.vx)*k;
          b.vy += (dy*gain - b.vy)*k;
          b.vz += (dz*gain - b.vz)*k;
        }
      }
      b.vy -= b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.life > 0 && !b.back) this.h.portalShot(b, dt);
      vfx.moveShot(b.shot, b.x, b.y, b.z, b.vx, b.vy, b.vz, dt);
      let end = b.life <= 0 || (!b.back && this.h.solid(b.x, b.y, b.z));
      for (const m of this.h.mobs) {
        if (end || !m.alive || m.team !== "wild" || b.hits.has(m.id)) continue;
        if (Math.hypot(m.x - b.x, m.z - b.z) > b.r + m.scale * 0.35 || b.y < m.y + m.alt - 0.4 || b.y > m.y + m.alt + m.crown * m.scale + 0.6) continue;
        const first = b.hits.size === 0;
        b.hits.add(m.id);
        if (!b.act.boom) {
          this.strike(m, b.src, b.dmg, { ...b.act, basic: b.basic, first, ranged: true }, b.vx, b.vz);
          this.h.audio.hit();
          if (first) this.h.freezeFrame(0.02);
        }
        if (b.act.fuse) this.fuse(b, m);
        if (b.jumps > 0 && this.bounce(b)) break;
        if (!b.pierce) end = true;
      }
      if (!end) continue;
      if (b.act.boom) this.explode(b);
      if (b.act.plant) this.arts.plant(b.x, this.h.floor(b.x, b.z, p.y + 0.8), b.z, b.src.hue, b.shot.shape);
      if (b.act.then && !(b.act.fuse && b.hits.size)) {
        const flat = Math.hypot(b.vx,b.vz);
        for (const a of b.act.then) this.doAct(a, { ...b.src, fx: flat ? b.vx/flat : b.src.fx, fz: flat ? b.vz/flat : b.src.fz,
          pitch: Math.atan2(b.vy,flat), target:undefined, aimed: false }, b);
      }
      vfx.endShot(b.shot, !b.back);
      this.bolts.splice(i, 1);
    }
  }

  private nextBoltTarget(b: Bolt, range: number, forward: boolean) {
    let best: Mob | null = null;
    const speed = Math.hypot(b.vx,b.vy,b.vz);
    for (const m of this.h.mobs) {
      if (!m.alive || m.team !== "wild" || b.hits.has(m.id)) continue;
      const x=m.x-b.x, y=chestY(m)-b.y, z=m.z-b.z;
      const d=Math.hypot(x,y,z);
      if (d>=range || (forward && x*b.vx + y*b.vy + z*b.vz < .45 * d * speed)) continue;
      range=d;
      best=m;
    }
    return best;
  }

  /** Pula para o próximo que ainda não apanhou. */
  private bounce(b: Bolt) {
    const m = this.nextBoltTarget(b, 8, false);
    if (!m) return false;
    b.jumps--;
    if (b.act.boom) this.explode(b);
    const dx=m.x-b.x, dy=chestY(m)-b.y, dz=m.z-b.z;
    const gain=Math.hypot(b.vx,b.vy,b.vz) / Math.max(.001,Math.hypot(dx,dy,dz));
    b.vx = dx * gain;
    b.vz = dz * gain;
    b.vy = dy * gain;
    b.life = 1;
    this.h.vfx.spark(b.x, b.y, b.z, b.src.hue, 1.4, 0.18);
    return true;
  }

  /** Fica cravado no alvo, pisca cada vez mais rápido e estoura. */
  private fuse(b: Bolt, m: Mob) {
    const { vfx } = this.h;
    const t = b.act.fuse!;
    const hue = b.act.hue ?? b.src.hue;
    for (let i = 0; i < 6; i++) this.after(t * (1 - (1 - i / 6) ** 1.6), () => vfx.spark(m.x, m.y + m.alt + m.crown * m.scale * 0.6, m.z, hue, 1 + i * 0.2, 0.14));
    this.after(t, () => {
      for (const a of b.act.then ?? []) this.doAct(a, { ...b.src, aimed: false }, { x: m.x, z: m.z });
      this.h.shake(0.2);
    });
  }

  private explode(b: Bolt) {
    const { vfx } = this.h;
    const r = b.act.boom!;
    const hue = b.act.hue ?? b.src.hue;
    const y = b.y;
    vfx.ring(b.x, y, b.z, r, hue, 0.4);
    vfx.flash(b.x, y, b.z, hue, r > 2 ? 1 : 0.5);
    vfx.bursts.emit(b.x, y + 0.3, b.z, { n: r > 2 ? 18 : 8, color: hue, size: 0.26, speed: r * 2, up: 2.2, life: 0.5, spread: 0.3 });
    vfx.show.blast(b.x, y, b.z, r, palette(hue), { k: r > 2 ? 0.7 : 0.2, web: r > 2 });
    if (r > 2) this.h.shake(0.12);
    let n = 0;
    for (const m of this.h.mobs) {
      if (!m.alive || m.team !== "wild" || bodyDistance(b,m) > r || (b.basic && !this.h.canReach(m))) continue;
      this.strike(m, b.src, b.dmg, { ...b.act, basic: b.basic, first: n++ === 0, ranged: true }, m.x - b.x, m.z - b.z);
    }
    if (n) this.h.audio.hit();
    if (b.act.label === "acido" && Math.abs(this.h.floor(b.x,b.z,y+.5)-y)<1.5) this.addZone({ at: 0, k: "zone", r: r * 0.9, t: 6, m: 0.2, st: "poison", hue, label: "acido" }, b.src, b.x, this.h.floor(b.x,b.z,y+.5), b.z);
    // Reação: fogo em cima de ácido.
    if (b.act.label === "fogo" || b.act.st === "burn") {
      for (const z of this.zones.filter((o) => o.acid && Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z) < o.r + r)) {
        z.t = 0;
        vfx.stop(z.art);
        vfx.pillar(z.x, z.y, z.z, z.r * 0.6, 0xffb03a, 5, 0.6);
        vfx.crack(z.x, z.y, z.z, z.r * 1.4, 0xffb03a);
        this.h.shake(0.3);
        for (const m of this.inside(z.x, z.z, z.r * 1.5, -1, 0, 1)) this.strike(m, b.src, b.dmg * 2, { st: "burn" }, m.x - z.x, m.z - z.z);
      }
    }
  }

  private nearest(x: number, z: number, r: number, skip?: Set<number>): Mob | null {
    let best: Mob | null = null;
    for (const m of this.h.mobs) {
      if (!m.alive || m.team !== "wild" || skip?.has(m.id)) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < r) {
        r = d;
        best = m;
      }
    }
    return best;
  }

  // ---- vida, escudo, recurso

  mend(amount: number, show = true) {
    const { p } = this.h;
    const full = amount * (this.race.id === "acolito" ? 1.4 : 1);
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + full);
    const got = p.hp - before;
    const spare = full - got;
    if (this.cls.id === "sacerdote" && spare > 0.5) this.giveShield(Math.min(spare, p.maxHp * 0.35 - this.shield));
    if ((show && got >= 1) || got >= p.maxHp * 0.03) this.h.floatAt(p.x, p.y + 1.7, p.z, `+${Math.round(got)}`, "#c9d6a4");
  }

  private giveShield(amount: number) {
    if (amount <= 0) return;
    const { p, vfx } = this.h;
    this.shield = Math.min(p.maxHp * 0.6, this.shield + amount);
    if (this.dome) vfx.stop(this.dome);
    const at = new THREE.Vector3();
    this.dome = vfx.dome(this.cls.hue, 1.25, 3600, () => at.set(p.x, p.y + 0.95, p.z), 0.45);
  }

  private gainRes(n: number) {
    this.res = Math.min(this.resMax, Math.max(0, this.res + n));
  }
  private gainPip(n: number, hold = 9) {
    this.pips = Math.min(this.cls.mech.max, this.pips + n);
    this.pipT = hold;
  }
  private nearMachine() {
    const { p } = this.h;
    return this.allies.some((a) => (a.kind === "torreta" || a.kind === "golem") && Math.hypot(a.x - p.x, a.z - p.z) < 6);
  }

  // ---- apanhar

  /** Rolou na hora do golpe. */
  dodged() {
    if (this.cls.id !== "duelista" || this.riposte > 2.6) return;
    this.riposte = 3;
    const { p } = this.h;
    this.h.vfx.ring(p.x, p.y, p.z, 1.6, this.cls.hue, 0.4);
    this.h.floatAt(p.x, p.y + 1.9, p.z, "riposte", "#ffd06a");
  }

  /** Quanto do golpe passa. Zero quando o escudo segura tudo. */
  absorb(amount: number, from: Mob | null): number {
    if(from && this.ults?.active?.onBlock?.(from,amount))return 0;
    if(this.ults?.form==="paladino" && from)return 0;
    const { p, vfx } = this.h;
    const id = this.cls.id;
    let k = 1;
    for (const b of this.buffs) k *= 1 - b.dr;
    if (this.run?.src.ult) k *= 0.5;
    if (this.race.id === "anao") k *= 0.88;
    if (id === "engenheiro" && this.nearMachine()) k *= 0.75;
    if (from) {
      const dx = from.x - p.x;
      const dz = from.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      const near = l < 3.4 + from.scale * 0.5;
      if (id === "guerreiro" && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / l > 0.3) {
        k *= 0.7;
        this.gainPip(1, 12);
        vfx.spark(p.x + (dx / l) * 0.6, p.y + 1.1, p.z + (dz / l) * 0.6, this.cls.hue, 1.1);
      }
      if (near && this.race.id === "infernal") {
        const back = amount * 0.25;
        this.after(0, () => from.alive && this.h.hurtMob(from, back, dx, dz));
        vfx.spark(from.x, from.y + 0.9, from.z, 0xff7a3a, 1);
      }
      if (near && this.race.id === "gelo") from.slow = Math.max(from.slow, 2.5);
    }
    this.calm = 0;
    if (id === "gladiador") this.pips = Math.floor(this.pips / 2);
    this.gainRes(this.cls.res.hurt);
    let left = amount * k;
    if (this.shield > 0) {
      const eat = Math.min(this.shield, left);
      this.shield -= eat;
      left -= eat;
      vfx.spark(p.x, p.y + 1, p.z, this.cls.hue, 2);
    }
    return left;
  }

  /** O golpe seria fatal: o Renascido pode recusar. */
  refuseDeath() {
    if (this.race.id !== "renascido" || this.t - this.spared < 60) return false;
    this.spared = this.t;
    const { p, vfx } = this.h;
    p.hp = p.maxHp * 0.3;
    p.invuln = Math.max(p.invuln, 1.6);
    vfx.pillar(p.x, p.y, p.z, 1, 0x74e0b0, 6, 0.9);
    this.h.say("Ainda não.");
    return true;
  }
  get steady() {
    return this.race.id === "anao" || this.run?.src.ult === true;
  }

  killed(m: Mob) {
    const { p, vfx } = this.h;
    this.ults?.active?.onKill?.(m);
    this.arts.fell(m);
    this.gainRes(this.cls.res.kill);
    const fx = m.fx;
    if (this.race.id === "licano") this.hunt = 4;
    if (this.cls.id === "ceifador") p.skillCd.forEach((c, i) => (p.skillCd[i] = c / 2));
    if (this.cls.id === "necromante" && this.allies.filter((a) => a.kind === "esqueleto").length < 3) this.call("esqueleto", 14, this.basePower(), 0, 1, m);
    if (this.cls.id === "cavaleiroMorte" && fx?.dots.poison) {
      const dps = fx.dots.poison.dps;
      vfx.ring(m.x, m.y, m.z, 3.4, 0x9ad04a, 0.5);
      this.after(0.1, () => {
        for (const o of this.inside(m.x, m.z, 3.4, -1, 0, 1)) {
          this.h.hurtMob(o, dps * 5, o.x - m.x, o.z - m.z);
          if (o.alive) this.status(o, "poison", 5, dps / 0.16);
        }
      });
    }
    m.fx = undefined;
  }

  // ---- rolagem, pulo, investida

  rolled() {
    this.rollHit.clear();
    if (this.cls.id === "pistoleiro" && this.pips < 6) {
      this.pips = 6;
      this.reload = 0;
    }
  }
  get rollCost() {
    return this.race.id === "espirito" ? 0.5 : 1;
  }
  get rollFar() {
    return this.race.id === "felinar" ? 1.28 : 1;
  }
  get jumpV() {
    return this.ults?.form==="cavaleiroMorte"?19.6:this.race.id === "felinar" ? 10.6 : 8.4;
  }
  get flies() {
    return this.race.id === "aviano";
  }

  /** Chamado a cada passo enquanto o herói rola ou investe. */
  sweep(dt: number) {
    const { p, vfx } = this.h;
    if (p.rollT > 0 && !p.rollBack && this.race.id === "minotauro") {
      const src: Src = { power: this.basePower(), dom: false, ult: false, hue: 0xd8b07a, fx: -Math.sin(p.yaw), fz: -Math.cos(p.yaw), ax: 0, az: 0, aimed: false };
      for (const m of this.inside(p.x, p.z, 1.3, -1, 0, 1)) {
        if (this.rollHit.has(m.id)) continue;
        this.rollHit.add(m.id);
        this.strike(m, src, 0.9, { st: "stun", t: 0.9, knock: 1.4 });
        this.h.shake(0.12);
      }
    }
    const d = this.dashAct;
    if (!d) return;
    if (p.dashT <= 0) {
      this.dashAct = null;
      return;
    }
    d.ghost -= dt;
    if (d.ghost <= 0) {
      d.ghost = 0.055;
      vfx.after(this.h.hero(), d.act.hue ?? d.src.hue, 0.3);
    }
    if (!d.act.m) return;
    for (const m of this.inside(p.x, p.z, REACH, -1, 0, 1)) {
      if (d.act.carry && d.hits.has(m.id) && !m.boss) {
        // Vai no escudo até o fim da corrida.
        const k = 1 - m.poise * 0.8;
        this.h.pushMob(m, p.dashX * p.dashV * dt * k, p.dashZ * p.dashV * dt * k);
        m.stun = Math.max(m.stun, 0.2);
      }
      if (d.hits.has(m.id)) continue;
      d.hits.add(m.id);
      this.strike(m, d.src, d.act.m, d.act);
      this.h.freezeFrame(0.03);
      this.h.audio.hit();
    }
  }

  // ---- aliados

  private call(kind: AllyId, t: number, power: number, i: number, n: number, at?: { x: number; y: number; z: number }) {
    const { p, vfx } = this.h;
    const same = this.allies.filter((a) => a.kind === kind && !a.bond);
    const most = kind === "esqueleto" ? 4 : kind === "totem" || kind === "sombra" ? 3 : kind === "torreta" ? 2 : 1;
    if (same.length >= most) {
      this.dropAlly(same[0]);
      this.allies.splice(this.allies.indexOf(same[0]), 1);
    }
    const a = p.yaw + Math.PI + ((i + 0.5) / n - 0.5) * 2.4;
    const x = at?.x ?? p.x + Math.sin(a) * 1.7;
    const z = at?.z ?? p.z + Math.cos(a) * 1.7;
    const y = this.h.floor(x, z, p.y);
    const { race, cls, look } = this.h.soul();
    const body = makeAlly(kind, this.cls.hue, { race, cls, look });
    vfx.bursts.emit(x, y + 0.4, z, { n: 16, color: this.cls.hue, size: 0.24, speed: 2, up: 2, life: 0.6, spread: 0.4 });
    const max = p.maxHp * (kind === "golem" || kind === "demonio" ? 1.2 : 0.6);
    this.allies.push({ kind, body, x, y, z, yaw: p.yaw, t, cd: 0.4 + i * 0.15, hit: 0, struck: true, power, hp: max, max, phase: 0, speed: 0, bond: false, wild: 0, target: -1 });
    vfx.bursts.emit(x, y, z, { n: 6, color: 0xffffff, size: 0.12, speed: 1, up: 1, life: 0.4, spread: 0.3 });
    this.sceneAdd(body.group);
  }
  /** O motor põe o corpo na cena; o combate só guarda a referência. */
  sceneAdd: (o: THREE.Object3D) => void = () => undefined;

  private dropAlly(a: Ally) {
    this.h.vfx.bursts.emit(a.x, a.y + 0.6, a.z, { n: 12, color: this.cls?.hue ?? 0xffffff, size: 0.2, speed: 1.4, up: 1.4, life: 0.6, spread: 0.4 });
    a.body.group.removeFromParent();
    a.body.dispose();
  }

  private stepAllies(dt: number) {
    const { p, vfx } = this.h;
    if (this.cls.id === "domador" && !this.allies.some((a) => a.bond)) {
      this.wolfWait -= dt;
      if (this.wolfWait <= 0 && !p.dead) {
        this.call("lobo", 9999, this.basePower(), 0, 1);
        const w = this.allies[this.allies.length - 1];
        w.bond = true;
        this.wolfWait = 10;
      }
    }
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.t -= dt;
      a.cd -= dt;
      a.wild = Math.max(0, a.wild - dt);
      const heavy = a.kind === "golem" || a.kind === "demonio";
      const range = a.body.still ? 11 : heavy ? 2.1 : 1.6;
      const m = this.nearest(a.x, a.z, a.body.still ? 11 : 12);
      a.target = m?.id ?? -1;
      const far = Math.hypot(p.x - a.x, p.z - a.z);
      let want = 0;
      let tx = a.x;
      let tz = a.z;
      if (!a.body.still) {
        if (far > 18) {
          a.x = p.x + Math.sin(p.yaw) * 1.6;
          a.z = p.z + Math.cos(p.yaw) * 1.6;
        }
        const chase = m && far < 13;
        tx = chase ? m.x : p.x + Math.sin(p.yaw + (i % 2 ? 0.8 : -0.8)) * 1.9;
        tz = chase ? m.z : p.z + Math.cos(p.yaw + (i % 2 ? 0.8 : -0.8)) * 1.9;
        const gap = Math.hypot(tx - a.x, tz - a.z);
        const stop = chase ? range * 0.8 + m.scale * 0.2 : 0.5;
        if (gap > stop && a.hit <= 0) want = Math.min((chase ? 6.4 : Math.max(2.5, Math.min(7.5, gap * 2.6))) * (heavy ? 0.75 : 1) * (a.wild ? 1.3 : 1), (gap - stop) / dt);
        if (want > 0.1) {
          const nx = a.x + ((tx - a.x) / gap) * want * dt;
          const nz = a.z + ((tz - a.z) / gap) * want * dt;
          if (!this.h.solid(nx, a.y + 1.3, nz)) {
            a.x = nx;
            a.z = nz;
          }
        }
      }
      if (m || want > 0.3) {
        const w = Math.atan2((m ? m.x : tx) - a.x, (m ? m.z : tz) - a.z);
        a.yaw += Math.atan2(Math.sin(w - a.yaw), Math.cos(w - a.yaw)) * Math.min(1, dt * 10);
      }
      a.y += (this.h.floor(a.x, a.z, a.y + 1.1) - a.y) * Math.min(1, dt * 14);
      a.speed += (want - a.speed) * Math.min(1, dt * 9);
      a.phase += ((a.speed * dt) / (1.15 + a.speed * 0.31)) * Math.PI * 2;
      const gap = m ? Math.hypot(m.x - a.x, m.z - a.z) : 99;
      const dur = heavy ? 0.85 : 0.5;
      if (m && a.cd <= 0 && gap < range + m.scale * 0.3 && a.kind !== "totem") {
        a.cd = (a.kind === "torreta" ? 0.55 : heavy ? 1.5 : 1) * (a.wild ? 0.6 : 1);
        a.hit = 1;
        a.struck = false;
      }
      if (a.hit > 0) {
        a.hit = Math.max(0, a.hit - dt / dur);
        if (!a.struck && a.hit < 0.58) {
          a.struck = true;
          const k = { lobo: 0.55, esqueleto: 0.4, sombra: 0.45, torreta: 0.32, golem: 1.1, demonio: 1.1, totem: 0 }[a.kind] * (a.wild ? 1.8 : 1);
          const fx = Math.sin(a.yaw);
          const fz = Math.cos(a.yaw);
          const src: Src = { power: a.power, dom: false, ult: false, hue: this.cls.hue, fx, fz, ax: m?.x ?? 0, az: m?.z ?? 0, aimed: false };
          if (a.kind === "torreta" && m) {
            vfx.bolt(new THREE.Vector3(a.x + fx * 0.5, a.y + 0.78, a.z + fz * 0.5), new THREE.Vector3(m.x, m.y + 0.8, m.z), 0xffd08a, 0.05, 0.1);
            this.strike(m, src, k, { ranged: true });
          } else if (m && heavy) {
            vfx.ring(a.x + fx * 1.2, a.y, a.z + fz * 1.2, 2.2, this.cls.hue, 0.35);
            for (const o of this.inside(a.x + fx * 1.2, a.z + fz * 1.2, 2.2, -1, 0, 1)) this.strike(o, src, k, { st: a.kind === "demonio" ? "burn" : "stun", t: a.kind === "demonio" ? 3 : 0.4 });
          } else if (m && gap < range + 1) this.strike(m, src, k, { knock: 0.2 });
        }
      }
      // Quem encosta machuca o aliado; longe da briga ele se recompõe.
      if (a.kind !== "totem" && a.kind !== "torreta") {
        const close = this.h.mobs.filter((o) => o.alive && o.team === "wild" && o.aggro && o.stun <= 0 && Math.hypot(o.x - a.x, o.z - a.z) < 1.9 + o.scale * 0.2).length;
        a.hp = Math.min(a.max, a.hp + (close ? -a.max * 0.055 * close : a.max * 0.05) * dt);
      }
      if (a.t <= 0 || a.hp <= 0) {
        if (a.bond) this.wolfWait = 10;
        this.dropAlly(a);
        this.allies.splice(i, 1);
      }
    }
  }

  /** Aliados no quadro desenhado. */
  poseAllies(dt: number, t: number) {
    for (const a of this.allies) {
      a.body.group.position.set(a.x, a.y, a.z);
      a.body.group.rotation.y = a.yaw;
      a.body.pose({ t, dt, speed: a.speed, phase: a.phase, hit: a.hit, fade: a.t < 0.6 ? Math.max(0.1, a.t / 0.6) : 1 });
    }
  }

  // ---- relógio

  step(dt: number) {
    const { p, vfx } = this.h;
    this.t += dt;
    this.calm += dt;
    const id = this.cls.id;
    const race = this.race.id;
    this.riposte = Math.max(0, this.riposte - dt);
    this.hunt = Math.max(0, this.hunt - dt);
    const still = this.h.pace() < 0.4 && p.grounded && p.rollT <= 0;
    this.still = still ? this.still + dt : 0;

    if (this.reload > 0) {
      this.reload -= dt;
      if (this.reload <= 0) this.pips = 6;
    }
    if (this.pips > 0 && id !== "pistoleiro") {
      this.pipT -= dt;
      // Monge esfria um por vez; os outros perdem tudo.
      if (this.pipT <= 0) {
        this.pips = id === "monge" ? this.pips - 1 : 0;
        this.pipT = 0.5;
      }
    }

    const r = this.cls.res;
    let regen = r.regen * this.race.mana;
    if (race === "tritao") regen *= 1.35;
    if (race === "silvano" && this.still > 0.8) regen = regen * 2 + 2;
    if (id === "xama") regen *= 1 + this.mechNow() * 0.35;
    this.gainRes(regen * dt);
    if (!p.dead) {
      if (race === "pantano") p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.011 * dt);
      if (race === "silvano" && this.still > 0.8) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.03 * dt);
      if (race === "forjado" && this.calm > 6 && this.shield < p.maxHp * 0.15) this.giveShield(p.maxHp * 0.15 - this.shield);
    }
    if (this.dome && this.shield <= 0) {
      vfx.stop(this.dome);
      this.dome = null;
    }

    for (const b of this.buffs) b.t -= dt;
    this.buffs = this.buffs.filter((b) => b.t > 0);

    this.pastT -= dt;
    if (this.pastT <= 0) {
      this.pastT = 0.1;
      this.past.push({ x: p.x, y: p.y, z: p.z, hp: p.hp });
      if (this.past.length > 30) this.past.shift();
    }

    if (this.run) {
      const { acts, src } = this.run;
      const u = p.poseT > 0 ? p.poseT : 1;
      while (this.run && this.run.next < acts.length && acts[this.run.next].at <= u) {
        const index = this.run.next++;
        const act = acts[index];
        // Só o primeiro impacto ofensivo conduz a corrente, mesmo em rajadas.
        if (act.m && act.m > 0 && index === acts.findIndex(a => (a.m ?? 0) > 0))
          this.h.conduct?.(src.power * act.m, src.ult ? "ult" : "skill");
        this.doAct(act, src);
      }
      if (this.run && (this.run.next >= acts.length || p.dead)) this.run = null;
    }
    for (let i = 0; i < this.later.length; i++) this.later[i].t -= dt;
    const due = this.later.filter((l) => l.t <= 0);
    if (due.length) {
      this.later = this.later.filter((l) => l.t > 0);
      for (const l of due) l.run();
    }

    if(this.ults?.form==="pistoleiro"){this.pips=6;this.reload=0;}
    if (this.stages && (this.stages.t -= dt) <= 0) this.stages = null;
    this.arts.step(dt);
    this.ults.step(dt);
    this.stepBolts(dt);
    this.stepZones(dt);
    this.stepAllies(dt);
    this.stepStatus(dt);
  }

  private stepZones(dt: number) {
    const { p, vfx } = this.h;
    for (const z of this.zones) {
      z.t -= dt;
      if (z.act.follow) {
        z.x = p.x;
        z.z = p.z;
        z.y = p.y;
        z.art.mesh.position.set(p.x, p.y + 0.09, p.z);
      }
      z.tick -= dt;
      if (z.tick > 0 || z.t <= 0) continue;
      z.tick = 0.5;
      const hue = z.act.hue ?? z.src.hue;
      for (const m of this.inside(z.x, z.z, z.r, -1, 0, 1)) {
        const l = Math.hypot(m.x - z.x, m.z - z.z) || 1;
        const pull = (z.act.knock ?? 0) < 0 ? -z.act.knock! * 0.22 * (1 - (m.poise ?? 0) * 0.85) : 0;
        if (pull && l > 0.7) this.h.pushMob(m, ((z.x - m.x) / l) * pull, ((z.z - m.z) / l) * pull);
        if (z.act.m) this.strike(m, z.src, z.act.m * 0.5, { st: z.act.st, t: z.act.t ? 1.2 : undefined }, 0, 0);
        else if (z.act.st) this.status(m, z.act.st, 0.8, z.src.power);
      }
      if (z.act.heal && Math.hypot(p.x - z.x, p.z - z.z) < z.r) this.mend(p.maxHp * z.act.heal * 0.5, false);
      const a = Math.random() * 6.28;
      const k = Math.sqrt(Math.random()) * z.r;
      vfx.bursts.emit(z.x + Math.sin(a) * k, z.y + 0.1, z.z + Math.cos(a) * k, { n: 5, color: hue, size: 0.18, speed: 0.5, up: 1.7, life: 0.8, spread: z.r * 0.4 });
    }
    this.zones = this.zones.filter((z) => z.t > 0);
    this.flowers = this.flowers.filter((f) => {
      f.t -= dt;
      if (f.t <= 0) return false;
      if (f.t > 11.3 || Math.hypot(p.x - f.x, p.z - f.z) > 0.95 || p.hp >= p.maxHp) return true;
      this.mend(p.maxHp * 0.07);
      vfx.stop(f.art);
      vfx.bursts.emit(f.x, f.y + 0.2, f.z, { n: 16, color: 0xff9ac0, size: 0.18, speed: 1.4, up: 2.2, life: 0.7, spread: 0.4 });
      return false;
    });
  }

  private stepStatus(dt: number) {
    const { p, vfx } = this.h;
    for (const m of this.h.mobs) {
      const fx = m.fx;
      if (!fx) continue;
      if (!m.alive) {
        m.fx = undefined;
        continue;
      }
      fx.frozen = Math.max(0, fx.frozen - dt);
      fx.chillT -= dt;
      if (fx.chillT <= 0) fx.chill = 0;
      if (fx.frozen > 0) m.stun = Math.max(m.stun, 0.05);
      if (fx.fear > 0) {
        fx.fear -= dt;
        m.stun = Math.max(m.stun, 0.05);
        const l = Math.hypot(m.x - p.x, m.z - p.z) || 1;
        this.h.pushMob(m, ((m.x - p.x) / l) * 3.2 * dt, ((m.z - p.z) / l) * 3.2 * dt);
        m.yaw = Math.atan2(p.x - m.x, p.z - m.z);
      }
      if (fx.dots.burn && this.h.immersed(m.x, m.y + m.alt + 0.4 * m.crown * m.scale, m.z)) delete fx.dots.burn;
      fx.tick -= dt;
      const beat = fx.tick < 1e-9;
      if (beat) fx.tick += 0.5;
      let sum = 0;
      for (const id of ["burn", "poison", "bleed", "curse"] as const) {
        const d = fx.dots[id];
        if (!d) continue;
        d.t -= dt;
        if (beat) {
          const dmg = d.dps * d.n * 0.5;
          sum += dmg;
          if (id === "curse" && this.cls.id === "bruxo") this.mend(dmg * 0.35, false);
          vfx.bursts.emit(m.x, m.y + m.crown * m.scale * 0.5, m.z, { n: 3, color: HUES[id]!, size: 0.17, speed: 0.7, up: 1.6, life: 0.55, spread: 0.35 });
        }
        if (d.t < 1e-9) delete fx.dots[id];
      }
      if (sum > 0) this.h.hurtMob(m, sum, 0, 0);
    }
  }
}
