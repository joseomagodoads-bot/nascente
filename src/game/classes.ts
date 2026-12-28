/**
 * As trinta classes. Cada uma tem arma, recurso, uma mecânica só dela, uma
 * sequência de golpes, dois dons e uma ult. Os golpes são listas de `Act`:
 * o que acontece em cada fração da animação. `combat.ts` aplica, `vfx.ts` desenha.
 */

import type { Motif, OrbKind } from "./domains";
import type { ArmKind, TroopKind } from "./legions";
import type { El } from "./spectacle";
import type { TitanKind } from "./titans";

export type ClassId =
  | "guerreiro" | "berserker" | "paladino" | "cavaleiroMorte" | "samurai" | "ninja" | "ladino" | "monge" | "lanceiro" | "duelista"
  | "gladiador" | "arqueiro" | "pistoleiro" | "engenheiro" | "domador" | "piromante" | "criomante" | "eletromante" | "arcanista" | "necromante"
  | "bruxo" | "hemomante" | "druida" | "xama" | "sacerdote" | "bardo" | "ceifador" | "runico" | "alquimista" | "cronomante";

export type StatusId = "burn" | "chill" | "stun" | "slow" | "poison" | "bleed" | "curse" | "fear" | "freeze";
export type Shape =
  | "orb" | "arrow" | "shard" | "crescent" | "axe" | "hammer" | "star" | "bullet" | "bone" | "note" | "flask" | "net" | "beast" | "blood" | "sword" | "spirit"
  | "bird" | "skull" | "gear" | "coin" | "rock" | "spear" | "leaf" | "palm" | "cloud";
/** Desenho no chão no lugar do anel comum. */
export type Art = "clock" | "echo" | "petal" | "mark" | "eye" | "crack" | "sigil";
/** Corpo emprestado por alguns segundos: troca os golpes comuns. */
export type FormId = "fera" | "urso" | "lich";
export type AllyId = "lobo" | "esqueleto" | "sombra" | "torreta" | "golem" | "totem" | "demonio";

/** Colosso, tropa, arma, lugar e astro das ults; os corpos ficam em `titans.ts`, `legions.ts` e `domains.ts`. */
export type ActKind =
  | "cut" | "nova" | "bolt" | "beam" | "dash" | "blink" | "leap" | "rain" | "zone" | "buff" | "heal" | "shield"
  | "pull" | "summon" | "execute" | "chain" | "rewind" | "freeze" | "vanish" | "pillar" | "spikes" | "command" | "reload"
  // Os que duram ou se movem sozinhos ficam em `arts.ts`.
  /** Apara por `t` segundos: o golpe que vier vira `then`. */
  | "guard"
  /** Onda que corre pelo chão por `d` blocos. */
  | "wave"
  /** `n` peças girando em volta; com `home`, no fim elas voam no alvo. */
  | "orbit"
  /** Espera no chão até alguém pisar. */
  | "trap"
  /** Marca quem está perto: junta o dano do período e devolve `m` dele no fim. */
  | "mark"
  /** Prende um no outro: o dano em um passa `m` para os demais. */
  | "tether"
  /** Muro que segura monstro e tiro. */
  | "wall"
  /** Redemoinho que anda e puxa. */
  | "vortex"
  /** Sopro contínuo à frente. */
  | "breath"
  /** Feixe contínuo que acompanha o alvo. */
  | "ray"
  /** Some e corta `n` vezes, de alvo em alvo. */
  | "flurry"
  /** Levanta o mais próximo e arremessa. */
  | "grab"
  /** Isca: os monstros vão nela, não em você. */
  | "lure"
  /** Os próximos `n` golpes comuns soltam `then`. */
  | "charm"
  | "form"
  /** Gira andando. */
  | "whirl"
  /** Tiros em espiral. */
  | "spiral"
  /** Empurra longe; bater na parede dói de novo. */
  | "shove"
  /** Joga uns contra os outros. */
  | "clash"
  /** Bolha: dentro dela tiros param e monstros quase não andam. */
  | "bubble"
  /** Cerca: quem está dentro não sai. */
  | "cage"
  /** Estoura quem morreu há pouco. */
  | "corpse"
  /** Pedra do céu: marca o chão e cai depois de `t`. */
  | "meteor"
  /** Bicho que voa ao lado e ataca sozinho. */
  | "familiar"
  /** Fio que suga o alvo, mesmo que ele corra. */
  | "leech"
  /** Um dos `pick`, por sorte ou em rodízio (`cycle`). */
  | "dice"
  /** Voa até a arma plantada, o ponto de partida ou o alvo. */
  | "zip"
  | "anchor"
  /** Adianta a recarga dos outros dons. */
  | "haste"
  /** Moeda no ar. */
  | "toss"
  /** Flores que curam quem pisa. */
  | "bloom"
  // As mecânicas de ult ficam em `ultimates.ts`.
  /** Exército de `n`: caça sozinho, marcha em fileiras ou carrega em ondas. `m` é por batida de 0,3 s. */
  | "host"
  /** Colosso que dá `n` golpes de `m`, um a cada `v` segundos; o último dói quase o dobro. */
  | "titan"
  /** O lugar vira outro por `t` segundos; quem está dentro fica lento. */
  | "domain"
  /** `n` armas no ar que esperam `t` e disparam ao longo de `v` segundos. */
  | "arsenal"
  /** Sol que cresce e cai, ou buraco negro que engole. */
  | "orb"
  /** `n` serpentes que caçam por `t` segundos. */
  | "hydra"
  /** `n` descargas do elemento da classe, uma a uma. */
  | "storm";

export type Act = {
  /** Fração da animação em que acontece. */
  at: number;
  k: ActKind;
  /** Dano, em múltiplos da força do dom. */
  m?: number;
  /** Raio ou alcance. */
  r?: number;
  /** Distância à frente (salto, área no alvo, passo). Negativo vai para trás. */
  d?: number;
  n?: number;
  /** Abertura do leque ou produto escalar mínimo do corte. */
  s?: number;
  v?: number;
  t?: number;
  hue?: number;
  st?: StatusId;
  shape?: Shape;
  pierce?: boolean;
  home?: boolean;
  /** Raio da explosão ao acertar. */
  boom?: number;
  knock?: number;
  /** Fração do dano que volta como vida, ou da vida curada. */
  heal?: number;
  follow?: boolean;
  ally?: AllyId;
  label?: string;
  dmg?: number;
  speed?: number;
  dr?: number;
  grow?: number;
  /** Desenho do corte: giro, fenda vertical, estocada. */
  look?: "arc" | "spin" | "slam" | "thrust" | "cross" | "claw";
  wings?: boolean;
  art?: Art;
  /** O que acontece no fim, no acerto ou no gatilho, naquele lugar. */
  then?: Act[];
  /** Altura a que joga o alvo. */
  up?: number;
  /** Tempo do estado, quando `t` já é outra coisa. */
  stT?: number;
  /** A marca cobra `m` inteiro, sem somar o dano do período. */
  flat?: boolean;
  /** Vira o leque inteiro, em radianos. */
  turn?: number;
  /** Quantas vezes o projétil pula para outro alvo. */
  jump?: number;
  /** Gruda no alvo e só estoura depois de tantos segundos. */
  fuse?: number;
  /** O projétil volta para a mão. */
  back?: boolean;
  /** A investida leva junto quem acertar. */
  carry?: boolean;
  /** O projétil fica fincado onde cair, e `zip` vai até ele. */
  plant?: boolean;
  /** A marca só paga se o alvo morrer com ela. */
  fatal?: boolean;
  /** A investida deixa um rastro no chão. */
  trail?: boolean;
  pick?: { name: string; acts: Act[] }[];
  cycle?: boolean;
  form?: FormId;
  to?: "anchor" | "foe";
  titan?: TitanKind;
  troop?: TroopKind;
  way?: "caca" | "marcha" | "carga";
  arm?: ArmKind;
  /** De onde saem as armas: das costas do herói, em volta do alvo ou do céu. */
  from?: "costas" | "alvo" | "ceu";
  /** A arma fica no lugar e atira. */
  stay?: boolean;
  motif?: Motif;
  orb?: OrbKind;
  /** Altura do colosso em blocos, ou tamanho da arma, da tropa e da serpente. */
  size?: number;
  /** Quanto o colosso voa. */
  fly?: number;
  /** Elemento do impacto quando não é o da classe. */
  el?: El;
  /** Animação do contragolpe. */
  clip?: string;
  /** Golpe da ficha de onde esta cópia saiu; o desenho procura por ele. */
  of?: Act;
};

export type Dom = {
  id: string;
  name: string;
  blurb: string;
  cost: number;
  cd: number;
  clip: string;
  dur: number;
  acts: Act[];
  /** Dom em etapas: tocar de novo dentro da janela solta a próxima, sem custo. */
  next?: { clip: string; dur: number; acts: Act[] }[];
};

export type ResourceDef = {
  name: string;
  color: string;
  /** Quanto cabe, antes da raça. */
  pool: number;
  /** Por segundo. */
  regen: number;
  hit: number;
  hurt: number;
  kill: number;
  /** O recurso é a própria vida. */
  blood?: boolean;
};

export type Weapon =
  | "sword" | "greatsword" | "greataxe" | "hammer" | "katana" | "ninjato" | "dagger" | "fist" | "lance" | "rapier" | "trident" | "bow" | "pistol"
  | "wrench" | "whip" | "staffFire" | "staffIce" | "staffBolt" | "wand" | "staffBone" | "ritual" | "staffRoot" | "totem" | "scepter" | "lute"
  | "scythe" | "runeblade" | "flask" | "staffClock" | "hexblade";
export type Offhand = "none" | "shield" | "tower" | "twin" | "tome" | "net" | "orb" | "skull";

export type Outfit = {
  kit: "plate" | "mail" | "leather" | "robe" | "wrap" | "coat" | "fur";
  main: number;
  second: number;
  trim: number;
  /** Peça de cabeça da classe. */
  head: "helm" | "greathelm" | "winged" | "horned" | "hood" | "hat" | "mask" | "crown" | "band" | "goggles" | "skullcap" | "antlers" | "circlet" | "kabuto" | "tricorn" | "beret";
  pads: "none" | "small" | "big" | "spiked" | "fur";
  extra: "none" | "quiver" | "scrolls" | "tank" | "skulls" | "potions" | "gears" | "beads" | "book" | "sheath" | "runes" | "banner";
};

/** Como o corpo fica parado, corre e segura a arma. */
export type Stance =
  | "guard" | "heavy" | "katana" | "low" | "fists" | "pole" | "fence" | "bow" | "guns" | "staff" | "tome" | "lute" | "scythe" | "casual";

export type Basic = {
  clips: string[];
  durs: number[];
  mul: number[];
  /** Fôlego de cada golpe. Quem bate com magia não gasta. */
  stam: number[];
  /** Mana de cada golpe mágico. */
  mana?: number;
  range: number;
  /** Produto escalar mínimo: 1 é uma linha, -1 é a volta inteira. */
  arc: number;
  /** Atira em vez de cortar. */
  shot?: { shape: Shape; speed: number; n?: number; s?: number; st?: StatusId; boom?: number };
  look?: Act["look"];
  st?: StatusId;
};

export type ClassDef = {
  id: ClassId;
  name: string;
  role: "Linha de frente" | "Lâmina" | "Distância" | "Magia" | "Apoio";
  blurb: string;
  school: "force" | "magic";
  hue: number;
  hp: number;
  weapon: Weapon;
  off: Offhand;
  stance: Stance;
  outfit: Outfit;
  /** Fôlego: quanto cabe e quanto volta por segundo. */
  stam: number;
  wind: number;
  res: ResourceDef;
  mech: { name: string; text: string; max: number };
  basic: Basic;
  skills: [Dom, Dom, Dom];
};

/**
 * Todo mundo tem mana, em quantidades bem diferentes. Quem luta de perto guarda
 * pouca e ganha um tanto a cada acerto; quem conjura guarda muita e ela volta sozinha.
 */
const mana = (pool: number, regen: number, hit = 0, kill = 6, hurt = 0): ResourceDef => ({ name: "Mana", color: "#5b9be6", pool, regen, hit, hurt, kill });

export const CLASSES: ClassDef[] = [
  {
    id: "guerreiro", name: "Guerreiro", role: "Linha de frente", school: "force", hue: 0xffd08a, hp: 1.15,
    blurb: "Escudo na frente, conta para acertar depois.",
    weapon: "sword", off: "shield", stance: "guard",
    outfit: { kit: "plate", main: 0x7d3b2e, second: 0x4a3a30, trim: 0xb9b4aa, head: "helm", pads: "big", extra: "banner" },
    stam: 170, wind: 46,
    res: mana(60, 2.8, 2.5, 5, 2),
    mech: { name: "Guarda", text: "Golpes pela frente doem 30% menos e carregam a Guarda. Com 3 cargas, o próximo golpe atordoa e dói em dobro.", max: 3 },
    basic: { clips: ["slash", "reverse", "swordUpper", "shieldBash"], durs: [0.52, 0.5, 0.54, 0.62], mul: [1, 1.05, 1.15, 1.55], stam: [10, 10, 11, 14], range: 2.45, arc: 0.15 },
    skills: [
      { id: "gue1", name: "Carga de Escudo", blurb: "Leva no escudo quem estiver na frente e larga todo mundo tonto no fim.", cost: 16, cd: 6, clip: "shieldCharge", dur: 0.66, acts: [{ at: 0.12, k: "dash", d: 6, m: 0.7, v: 15, carry: true }, { at: 0.72, k: "shove", r: 3, s: 0.1, m: 0.9, knock: 3, st: "stun", t: 1.1 }, { at: 0.2, k: "host", troop: "legiao", way: "carga", n: 10, t: 3, v: 13, m: 0.3, knock: 0.6 }] },
      { id: "gue2", name: "Resposta de Ferro", blurb: "Espera atrás do escudo. O golpe que vier volta em dobro; se não vier, sai um corte simples.", cost: 18, cd: 7, clip: "shieldWait", dur: 1.15, acts: [{ at: 0.05, k: "guard", t: 1.05, clip: "shieldAnswer", then: [{ at: 0, k: "cut", r: 3.4, s: -1, m: 2.4, look: "spin", st: "stun", t: 1.3 }, { at: 0, k: "nova", r: 3.4, m: 0.4, art: "crack" }] }] },
      { id: "gueU", name: "Legião Eterna", blurb: "Chama os mortos da guarda. Eles vêm em fileiras, e as lanças vêm depois.", cost: 38, cd: 24, clip: "banner", dur: 1.5, acts: [{ at: 0.3, k: "nova", r: 5.5, m: 1.6, st: "stun", t: 1.4, look: "slam" }, { at: 0.34, k: "host", troop: "legiao", way: "marcha", n: 32, t: 7, v: 4.5, m: 0.24, size: 1.15, knock: 0.3 }, { at: 0.47, k: "zone", r: 6, t: 9, m: 0.14, heal: 0.02 }, { at: 0.5, k: "buff", t: 9, dmg: 1.4, dr: 0.25, label: "Legião" }, { at: 0.8, k: "arsenal", arm: "lanca", from: "ceu", d: 6, n: 36, r: 6, t: 1.5, v: 2.4, m: 0.13, size: 2.8, then: [{ at: 0, k: "nova", r: 6.5, m: 2.2, st: "stun", t: 1.2, up: 1.6 }] }] },
    ],
  },
  {
    id: "berserker", name: "Berserker", role: "Linha de frente", school: "force", hue: 0xff5a3a, hp: 1.12,
    blurb: "Quanto mais perto do fim, mais perigoso.",
    weapon: "greataxe", off: "none", stance: "heavy",
    outfit: { kit: "fur", main: 0x5a3324, second: 0x2f2520, trim: 0x9a8060, head: "horned", pads: "fur", extra: "skulls" },
    stam: 185, wind: 48,
    res: mana(45, 2.1, 3, 6, 2),
    mech: { name: "Sede de Sangue", text: "O dano cresce com a vida que falta, até 80% a mais.", max: 0 },
    basic: { clips: ["heavySweep", "heavyBack", "axeWheel", "heavyChop"], durs: [0.68, 0.64, 0.7, 0.82], mul: [1.35, 1.35, 1.45, 2.1], stam: [15, 15, 17, 21], range: 2.9, arc: -0.05 },
    skills: [
      { id: "ber1", name: "Machado Arremessado", blurb: "Vai girando, atravessa e volta para a mão.", cost: 13, cd: 5, clip: "axeThrow", dur: 0.62, acts: [{ at: 0.45, k: "bolt", n: 3, s: 0.34, m: 0.9, v: 15, shape: "axe", pierce: true, t: 0.7, st: "bleed" }] },
      { id: "ber2", name: "Redemoinho de Aço", blurb: "Gira com o machado aberto e continua andando para onde você quiser.", cost: 17, cd: 8, clip: "maelstrom", dur: 2.1, acts: [{ at: 0.06, k: "whirl", t: 1.85, r: 3.1, m: 0.42, st: "bleed" }] },
      { id: "berU", name: "Lua do Predador", blurb: "A lua fica vermelha. Você muda, e algo maior responde ao uivo.", cost: 30, cd: 25, clip: "beastForm", dur: 1.3, acts: [{ at: 0.16, k: "domain", motif: "lua", r: 16, t: 8, hue: 0xff3a2a }, { at: 0.34, k: "nova", r: 6.5, m: 1.6, st: "fear", t: 2.2, art: "echo" }, { at: 0.5, k: "form", form: "fera", t: 10 }, { at: 0.52, k: "buff", t: 10, dmg: 1.35, speed: 1.3, heal: 0.14, grow: 1.16, label: "Predador" }, { at: 0.7, k: "titan", titan: "lobo", d: 5, n: 5, v: 0.95, m: 1.5, r: 4.8, size: 7, st: "bleed" }] },
    ],
  },
  {
    id: "paladino", name: "Paladino", role: "Linha de frente", school: "force", hue: 0xffe08a, hp: 1.14,
    blurb: "Reza batendo.",
    weapon: "hammer", off: "tower", stance: "guard",
    outfit: { kit: "plate", main: 0xe4d9c0, second: 0x8a6a3a, trim: 0xd9b04a, head: "winged", pads: "big", extra: "beads" },
    stam: 145, wind: 40,
    res: mana(85, 4.1, 3),
    mech: { name: "Selos", text: "Cada golpe grava um selo. O próximo dom gasta todos: 20% mais forte e 4% de cura por selo.", max: 3 },
    basic: { clips: ["hammerSide", "hammerBack", "towerSlam", "hammerDown"], durs: [0.6, 0.56, 0.6, 0.74], mul: [1.1, 1.15, 1.25, 1.7], stam: [12, 12, 12, 16], range: 2.45, arc: 0.1 },
    skills: [
      { id: "pal1", name: "Martelo da Luz", blurb: "Bate em um, pula para o próximo, até três cabeças.", cost: 20, cd: 5.5, clip: "holyThrow", dur: 0.6, acts: [{ at: 0.44, k: "bolt", m: 1.3, v: 15, shape: "hammer", home: true, jump: 2, st: "stun", t: 0.9 }] },
      { id: "pal2", name: "Juramento", blurb: "Os três próximos golpes chamam uma coluna de luz que cura você.", cost: 24, cd: 10, clip: "oathRaise", dur: 0.9, acts: [{ at: 0.56, k: "charm", n: 3, t: 10, label: "Juramento", then: [{ at: 0, k: "pillar", r: 1.8, m: 0.75, heal: 0.35 }] }, { at: 0.6, k: "storm", n: 7, t: 2.6, r: 6, m: 0.3, boom: 1.6, follow: true }] },
      { id: "palU", name: "Julgamento Final", blurb: "O juiz se levanta do chão, e o martelo dele tem a altura de uma torre.", cost: 48, cd: 25, clip: "skyHammer", dur: 1.5, acts: [{ at: 0.28, k: "titan", titan: "paladino", d: 5, n: 3, v: 1.45, m: 2.1, r: 6, size: 8.8, st: "stun", stT: 1 }, { at: 0.5, k: "heal", heal: 0.35 }, { at: 0.6, k: "storm", d: 5, n: 18, t: 4, r: 8, m: 0.26, boom: 2.2 }, { at: 0.74, k: "buff", t: 8, dr: 0.35, dmg: 1.2, wings: true, label: "Juízo" }] },
    ],
  },
  {
    id: "cavaleiroMorte", name: "Cavaleiro da Morte", role: "Linha de frente", school: "force", hue: 0x7ad8c0, hp: 1.1,
    blurb: "O juramento não acabou com o enterro.",
    weapon: "greatsword", off: "none", stance: "heavy",
    outfit: { kit: "plate", main: 0x2c3440, second: 0x1c1e26, trim: 0x6a8a90, head: "greathelm", pads: "spiked", extra: "skulls" },
    stam: 150, wind: 40,
    res: mana(80, 3.9, 3, 9),
    mech: { name: "Praga", text: "Quem morre envenenado estoura e passa a praga para quem estiver perto.", max: 0 },
    basic: { clips: ["greatSweep", "greatRise", "greatStab", "greatFall"], durs: [0.66, 0.62, 0.62, 0.8], mul: [1.3, 1.3, 1.35, 1.9], stam: [16, 16, 16, 21], range: 2.85, arc: 0 },
    skills: [
      { id: "cav1", name: "Garra do Túmulo", blurb: "Puxa todo mundo para o alcance da espada.", cost: 20, cd: 7, clip: "graspPull", dur: 0.7, acts: [{ at: 0.38, k: "pull", r: 8, s: 0.35, m: 0.5 }, { at: 0.72, k: "cut", r: 3.2, s: -0.1, m: 1, st: "chill" }, { at: 0.6, k: "arsenal", arm: "foice", from: "alvo", d: 3, n: 8, r: 2.4, t: 0.4, v: 0.35, m: 0.13, size: 2, st: "chill" }] },
      { id: "cav2", name: "Correntes da Peste", blurb: "Acorrenta quatro. O que dói em um dói em todos, e a terra embaixo adoece.", cost: 24, cd: 9, clip: "graveChain", dur: 0.95, acts: [{ at: 0.42, k: "tether", r: 7.5, n: 4, t: 7, m: 0.45, st: "poison", hue: 0x9ad04a }, { at: 0.7, k: "zone", d: 2.4, r: 4, t: 4, m: 0.22, st: "poison", art: "crack", hue: 0x9ad04a }] },
      { id: "cavU", name: "Cavalgada dos Mortos", blurb: "O chão devolve um exército. Depois passa a cavalaria.", cost: 48, cd: 28, clip: "raiseDead", dur: 1.5, acts: [{ at: 0.3, k: "nova", r: 6, m: 1.4, st: "poison", t: 5 }, { at: 0.36, k: "host", troop: "esqueleto", way: "caca", n: 24, t: 10, m: 0.28, st: "poison", stT: 3 }, { at: 0.72, k: "host", troop: "cavaleiro", way: "carga", n: 30, t: 6, v: 14, m: 0.75, size: 1.25, knock: 1, st: "slow", stT: 2 }, { at: 0.8, k: "buff", t: 9, dr: 0.3, heal: 0.08, label: "Cavalgada" }] },
    ],
  },
  {
    id: "samurai", name: "Samurai", role: "Lâmina", school: "force", hue: 0xffc4d0, hp: 1,
    blurb: "Um corte só, se for o certo.",
    weapon: "katana", off: "none", stance: "katana",
    outfit: { kit: "mail", main: 0x3a2f44, second: 0x8a2a32, trim: 0xc8a45a, head: "kabuto", pads: "small", extra: "sheath" },
    stam: 130, wind: 46,
    res: mana(65, 3.2, 3),
    mech: { name: "Sen", text: "Cada golpe da sequência acende um Sen. Com os três acesos, o próximo dom acerta em dobro.", max: 3 },
    basic: { clips: ["katanaDraw", "katanaRise", "katanaThrust", "katanaCross"], durs: [0.44, 0.42, 0.44, 0.56], mul: [0.95, 0.95, 1, 1.45], stam: [10, 10, 10, 15], range: 2.75, arc: 0.1 },
    skills: [
      { id: "sam1", name: "Corte Atrasado", blurb: "Passa por eles e guarda a lâmina. O corte só abre quando a bainha estala.", cost: 16, cd: 5.5, clip: "lateCut", dur: 1.05, acts: [{ at: 0.18, k: "dash", d: 6.5, m: 0.35, v: 38, pierce: true }, { at: 0.2, k: "mark", r: 7, n: 8, s: -1, t: 0.62, m: 1.45, flat: true, look: "cross" }] },
      { id: "sam2", name: "Três Luas", blurb: "Três toques: minguante corta, crescente voa, cheia joga para o alto.", cost: 18, cd: 7, clip: "moonWave", dur: 0.5, acts: [{ at: 0.45, k: "cut", r: 3.3, s: -0.1, m: 0.7 }],
        next: [{ clip: "iaido", dur: 0.5, acts: [{ at: 0.44, k: "bolt", m: 0.8, v: 19, shape: "crescent", pierce: true, r: 1 }] }, { clip: "moonFull", dur: 0.7, acts: [{ at: 0.4, k: "nova", r: 3.4, m: 1.1, up: 2.4, art: "crack" }, { at: 0.42, k: "cut", r: 3.4, s: -1, m: 0, look: "slam" }] }] },
      { id: "samU", name: "Lua Partida", blurb: "Dezesseis cortes que ninguém vê. O último corta a lua junto.", cost: 40, cd: 23, clip: "petalStorm", dur: 1.9, acts: [{ at: 0.06, k: "domain", motif: "lua", r: 17, t: 5.2 }, { at: 0.16, k: "flurry", r: 10, n: 16, m: 0.34, v: 0.075, back: true, then: [{ at: 0, k: "nova", r: 5.4, m: 1.2, st: "bleed", art: "petal" }] }, { at: 0.72, k: "titan", titan: "samurai", d: 5, n: 1, v: 2, m: 6.5, r: 8, size: 9, st: "bleed", up: 1.4 }] },
    ],
  },
  {
    id: "ninja", name: "Ninja", role: "Lâmina", school: "force", hue: 0xb48aff, hp: 0.92,
    blurb: "Você viu o segundo. O primeiro já foi.",
    weapon: "ninjato", off: "twin", stance: "low",
    outfit: { kit: "wrap", main: 0x23242e, second: 0x3c3f52, trim: 0x8a5ad0, head: "mask", pads: "none", extra: "scrolls" },
    stam: 125, wind: 56,
    res: mana(72, 4.4, 1.8, 8),
    mech: { name: "Selos de Mão", text: "Usar um dom diferente do anterior faz um selo. Com 3, o próximo dom solta uma explosão de sombra.", max: 3 },
    basic: { clips: ["twinA", "twinB", "twinC", "twinSpin"], durs: [0.32, 0.32, 0.36, 0.5], mul: [0.66, 0.66, 0.8, 1.3], stam: [6, 6, 7, 11], range: 2.2, arc: 0.1 },
    skills: [
      { id: "nin1", name: "Estrela Errante", blurb: "Uma estrela só, que ricocheteia de um para o outro.", cost: 16, cd: 4.5, clip: "shurikenFan", dur: 0.5, acts: [{ at: 0.42, k: "bolt", n: 3, s: 0.3, m: 0.5, v: 23, shape: "star", jump: 5, home: true }] },
      { id: "nin2", name: "Troca de Sombras", blurb: "Deixa um boneco para eles baterem. O boneco não aguenta a raiva e estoura.", cost: 20, cd: 7, clip: "decoyDrop", dur: 0.7, acts: [{ at: 0.3, k: "lure", t: 2.4, then: [{ at: 0, k: "nova", r: 3.6, m: 1.7, st: "slow", t: 2, art: "eye" }, { at: 0, k: "arsenal", arm: "adaga", from: "alvo", n: 14, r: 2.6, t: 0.35, v: 0.4, m: 0.09, size: 1.5, st: "bleed" }] }, { at: 0.34, k: "vanish", t: 0.7 }, { at: 0.36, k: "leap", d: -5, v: 7 }] },
      { id: "ninU", name: "Noite das Mil Sombras", blurb: "Faz os selos, apaga o dia e vira quarenta.", cost: 42, cd: 26, clip: "handSeals", dur: 1.3, acts: [{ at: 0.4, k: "domain", motif: "tinta", r: 16, t: 8, then: [{ at: 0, k: "nova", r: 9, m: 3, st: "bleed", t: 5, up: 1.4 }] }, { at: 0.55, k: "vanish", t: 2 }, { at: 0.6, k: "host", troop: "sombra", way: "caca", n: 40, t: 7.6, v: 11, m: 0.3, st: "slow", stT: 1 }] },
    ],
  },
  {
    id: "ladino", name: "Ladino", role: "Lâmina", school: "force", hue: 0x9ad46a, hp: 0.92,
    blurb: "Honra é para quem chega de frente.",
    weapon: "dagger", off: "twin", stance: "low",
    outfit: { kit: "leather", main: 0x3a3a2c, second: 0x2a241c, trim: 0x7a8a4a, head: "hood", pads: "small", extra: "potions" },
    stam: 125, wind: 54,
    res: mana(65, 4.1, 1.8, 8),
    mech: { name: "Pontos de Abertura", text: "Golpes juntam até 5 pontos, 2 pelas costas. O próximo dom gasta tudo e ganha 22% por ponto.", max: 5 },
    basic: { clips: ["stabR", "stabL", "crossCut", "backflipCut"], durs: [0.3, 0.3, 0.36, 0.54], mul: [0.66, 0.66, 0.9, 1.25], stam: [6, 6, 8, 11], range: 2.15, arc: 0.2 },
    skills: [
      { id: "lad1", name: "Facas na Linha", blurb: "Cinco facas vão no fio e voltam no puxão. Cortam nos dois caminhos.", cost: 15, cd: 5, clip: "knifeThread", dur: 0.75, acts: [{ at: 0.34, k: "bolt", n: 5, s: 0.17, m: 0.42, v: 19, shape: "sword", pierce: true, back: true, t: 0.42, st: "poison" }] },
      { id: "lad2", name: "Cortina de Fumaça", blurb: "Eles atacam a fumaça. Você já saiu dela.", cost: 20, cd: 11, clip: "smokeBomb", dur: 0.55, acts: [{ at: 0.4, k: "lure", t: 3.6, label: "fumaca" }, { at: 0.42, k: "vanish", t: 1 }, { at: 0.44, k: "zone", r: 3.6, t: 4, m: 0.12, st: "slow", hue: 0x8a8f94 }, { at: 0.46, k: "buff", t: 4, dmg: 1.35, speed: 1.3, label: "Oculto" }] },
      { id: "ladU", name: "Mil Facas", blurb: "As facas param em volta dele. Você estala os dedos.", cost: 38, cd: 20, clip: "assassinate", dur: 1.1, acts: [{ at: 0.2, k: "vanish", t: 2.4 }, { at: 0.24, k: "arsenal", arm: "adaga", from: "alvo", d: 5, n: 44, r: 4, t: 1, v: 1.3, m: 0.14, size: 1.9, st: "bleed", then: [{ at: 0, k: "blink", d: 12 }, { at: 0, k: "execute", r: 4.5, m: 4, look: "thrust" }] }] },
    ],
  },
  {
    id: "monge", name: "Monge", role: "Lâmina", school: "force", hue: 0x7ae0d0, hp: 1.04,
    blurb: "A arma já veio com ele.",
    weapon: "fist", off: "none", stance: "fists",
    outfit: { kit: "wrap", main: 0xb8652a, second: 0x5a2a1c, trim: 0xe0b050, head: "band", pads: "none", extra: "beads" },
    stam: 140, wind: 58,
    res: mana(70, 3.7, 1.7),
    mech: { name: "Fluxo", text: "Cada acerto seguido deixa você 7% mais rápido, até 6 vezes. Parar esfria.", max: 6 },
    basic: { clips: ["jab", "cross", "hook", "roundhouse", "palmBlast"], durs: [0.28, 0.28, 0.34, 0.46, 0.52], mul: [0.6, 0.65, 0.8, 1.1, 1.5], stam: [5, 5, 6, 9, 11], range: 2.05, arc: 0.15, look: "thrust" },
    skills: [
      { id: "mon1", name: "Palma do Vento", blurb: "Empurra longe. Quem bater na parede apanha da parede também.", cost: 14, cd: 4.5, clip: "windPalm", dur: 0.52, acts: [{ at: 0.44, k: "shove", r: 5.5, s: 0.55, m: 1.3, knock: 6 }, { at: 0.2, k: "titan", titan: "buda", d: 4, n: 1, v: 0.8, m: 0.8, r: 3.4, size: 5.6 }] },
      { id: "mon2", name: "Chute do Dragão", blurb: "O primeiro toque joga para o alto. O segundo busca lá em cima.", cost: 19, cd: 7, clip: "risingKick", dur: 0.55, acts: [{ at: 0.34, k: "cut", r: 2.8, s: 0, m: 0.9, up: 3.4, look: "slam" }, { at: 0.36, k: "leap", d: 1, v: 8 }],
        next: [{ clip: "meteorKick", dur: 0.7, acts: [{ at: 0.15, k: "leap", d: 3, v: 6 }, { at: 0.6, k: "nova", r: 3.4, m: 1.5, st: "stun", t: 0.9, look: "slam" }] }] },
      { id: "monU", name: "Mil Palmas", blurb: "Um Buda se senta atrás de você e bate junto. Quatorze vezes.", cost: 42, cd: 22, clip: "heavenPalm", dur: 1.7, acts: [{ at: 0.24, k: "titan", titan: "buda", d: 5, n: 14, v: 0.24, m: 0.42, r: 4.6, size: 8.8, st: "slow", stT: 1, then: [{ at: 0, k: "meteor", r: 7, m: 4, t: 0.62, v: 5.5, shape: "palm", art: "petal", st: "stun", stT: 1.6, then: [{ at: 0, k: "wave", n: 8, s: 0.785, d: 8, r: 1, m: 0.6, v: 13 }] }] }, { at: 0.5, k: "heal", heal: 0.15 }] },
    ],
  },
  {
    id: "lanceiro", name: "Lanceiro Dragão", role: "Lâmina", school: "force", hue: 0x6aa8ff, hp: 1.05,
    blurb: "Mora a um salto de distância.",
    weapon: "lance", off: "none", stance: "pole",
    outfit: { kit: "mail", main: 0x2c4a72, second: 0x1e2a40, trim: 0xa8b8d0, head: "winged", pads: "spiked", extra: "banner" },
    stam: 140, wind: 46,
    res: mana(62, 3.2, 3),
    mech: { name: "Ponta da Lança", text: "Acertar com a ponta, longe do corpo, causa 50% mais dano. Cair do ar também conta.", max: 0 },
    basic: { clips: ["lanceThrust", "lanceSweep", "lanceUpper", "lanceDouble"], durs: [0.5, 0.56, 0.54, 0.66], mul: [1.05, 1.1, 1.1, 1.6], stam: [11, 12, 12, 17], range: 3.5, arc: 0.62, look: "thrust" },
    skills: [
      { id: "lan1", name: "Lança Fincada", blurb: "Arremessa e deixa cravada. Outro toque leva você até ela.", cost: 16, cd: 6, clip: "spearPlant", dur: 0.6, acts: [{ at: 0.4, k: "bolt", m: 1.1, v: 26, shape: "spear", pierce: true, plant: true, st: "bleed", r: 0.6 }, { at: 0.7, k: "arsenal", arm: "lanca", from: "ceu", d: 6, n: 10, r: 2.8, t: 0.35, v: 0.5, m: 0.12, size: 2, st: "bleed" }],
        next: [{ clip: "spearRecall", dur: 0.7, acts: [{ at: 0.1, k: "zip", to: "anchor", m: 0.6, v: 30 }, { at: 0.6, k: "nova", r: 3.2, m: 1.2, look: "slam" }] }] },
      { id: "lan2", name: "Salto do Dragão", blurb: "Cai de ponta e o chão racha em três caminhos.", cost: 19, cd: 7.5, clip: "dragonJump", dur: 1, acts: [{ at: 0.2, k: "leap", d: 6.5, v: 10.5 }, { at: 0.76, k: "nova", r: 2.6, m: 1.1, look: "slam" }, { at: 0.78, k: "wave", n: 3, s: 0.55, d: 8, r: 1.1, m: 0.95, v: 15, up: 1.4 }] },
      { id: "lanU", name: "Ninho do Dragão Celeste", blurb: "Você sobe e some. Quem desce são três dragões, e depois a lança.", cost: 40, cd: 24, clip: "dragonDive", dur: 1.7, acts: [{ at: 0.18, k: "leap", d: 5, v: 14 }, { at: 0.2, k: "vanish", t: 1.3 }, { at: 0.26, k: "hydra", n: 3, t: 5.5, m: 0.34, size: 0.72, st: "burn", stT: 3, knock: 0.3 }, { at: 0.3, k: "meteor", d: 0, r: 6, m: 3.6, t: 0.72, v: 5, shape: "spear", st: "burn", art: "mark" }, { at: 0.76, k: "wave", n: 8, s: 0.785, d: 7, r: 1, m: 0.7, v: 12 }] },
    ],
  },
  {
    id: "duelista", name: "Duelista", role: "Lâmina", school: "force", hue: 0xffe6a0, hp: 0.95,
    blurb: "Educado até a terceira estocada.",
    weapon: "rapier", off: "none", stance: "fence",
    outfit: { kit: "coat", main: 0x6a2238, second: 0xd8ccb4, trim: 0xd9b04a, head: "tricorn", pads: "none", extra: "sheath" },
    stam: 130, wind: 52,
    res: mana(60, 3.7, 2.1),
    mech: { name: "Riposte", text: "Escapar de um golpe rolando garante um acerto crítico triplo nos próximos 3 segundos.", max: 1 },
    basic: { clips: ["fenceThrust", "fenceRiposte", "fenceFlick", "fenceLunge"], durs: [0.34, 0.34, 0.36, 0.52], mul: [0.75, 0.75, 0.8, 1.4], stam: [7, 7, 7, 12], range: 2.85, arc: 0.55, look: "thrust" },
    skills: [
      { id: "due1", name: "Três Tempos", blurb: "Alto, baixo, coração. Um toque para cada, e cada um avança.", cost: 15, cd: 6, clip: "lungeOne", dur: 0.4, acts: [{ at: 0.2, k: "dash", d: 2.6, m: 0, v: 18 }, { at: 0.42, k: "cut", r: 3.3, s: 0.4, m: 0.7, look: "thrust" }],
        next: [{ clip: "lungeTwo", dur: 0.42, acts: [{ at: 0.2, k: "dash", d: 2.6, m: 0, v: 18 }, { at: 0.42, k: "cut", r: 3.3, s: 0, m: 0.75, st: "slow" }] }, { clip: "lungeThree", dur: 0.56, acts: [{ at: 0.24, k: "dash", d: 5, m: 1.3, v: 32, pierce: true, st: "bleed" }] }] },
      { id: "due2", name: "Convite", blurb: "Abre a guarda de propósito. Quem aceitar leva a ponta nas costas.", cost: 17, cd: 7, clip: "parryDance", dur: 1, acts: [{ at: 0.04, k: "guard", t: 0.95, clip: "balestra", then: [{ at: 0, k: "blink", d: 6 }, { at: 0, k: "cut", r: 3.6, s: -0.2, m: 2.6, look: "thrust", st: "bleed" }] }] },
      { id: "dueU", name: "Valsa das Mil Rosas", blurb: "Escolhe um par. O salão se abre, e vinte e quatro floretes esperam a deixa.", cost: 38, cd: 24, clip: "duelSalute", dur: 1.3, acts: [{ at: 0.14, k: "domain", motif: "rosas", r: 15, t: 7.5, hue: 0xe83a5c }, { at: 0.42, k: "mark", r: 12, n: 1, s: 0.2, t: 5.2, m: 0.35, look: "thrust", then: [{ at: 0, k: "nova", r: 4.6, m: 2.6, st: "stun", t: 1.2, art: "petal" }] }, { at: 0.5, k: "buff", t: 9, dmg: 1.35, speed: 1.25, dr: 0.3, label: "Valsa" }, { at: 0.56, k: "arsenal", arm: "florete", from: "alvo", d: 5, n: 24, r: 5, t: 1, v: 2.8, m: 0.26, size: 2.3, st: "bleed" }] },
    ],
  },
  {
    id: "gladiador", name: "Gladiador", role: "Linha de frente", school: "force", hue: 0xffb050, hp: 1.12,
    blurb: "Sem plateia, inventa uma.",
    weapon: "trident", off: "net", stance: "pole",
    outfit: { kit: "leather", main: 0x8a5a30, second: 0x4a2a1c, trim: 0xd0a050, head: "greathelm", pads: "spiked", extra: "none" },
    stam: 165, wind: 50,
    res: mana(50, 2.3, 3, 6, 1),
    mech: { name: "Plateia", text: "Cada acerto sem apanhar soma 5% de dano, até 10 vezes. Levar um golpe tira metade.", max: 10 },
    basic: { clips: ["lanceThrust", "tridentTwirl", "tridentLow", "tridentSlam"], durs: [0.5, 0.6, 0.58, 0.72], mul: [1.05, 1.2, 1.2, 1.7], stam: [10, 12, 12, 16], range: 3, arc: 0.3 },
    skills: [
      { id: "gla1", name: "Rede", blurb: "Prende quem ela cobrir.", cost: 12, cd: 7, clip: "netThrow", dur: 0.6, acts: [{ at: 0.46, k: "bolt", m: 0.9, v: 14, shape: "net", boom: 2.6, st: "stun", t: 2.2 }] },
      { id: "gla2", name: "Arremesso de Arena", blurb: "Ergue o mais próximo acima da cabeça e joga nos outros.", cost: 15, cd: 7, clip: "grabThrow", dur: 1.05, acts: [{ at: 0.26, k: "grab", r: 3.4, t: 0.42, d: 7, m: 1.2, then: [{ at: 0, k: "nova", r: 3.2, m: 1.2, st: "stun", t: 1, look: "slam" }] }] },
      { id: "glaU", name: "Coliseu dos Titãs", blurb: "As grades sobem, a plateia grita, e o campeão da casa entra.", cost: 32, cd: 26, clip: "arenaCall", dur: 1.5, acts: [{ at: 0.2, k: "domain", motif: "arena", r: 15, t: 9 }, { at: 0.38, k: "pull", r: 10, s: -1, m: 0.7 }, { at: 0.55, k: "cage", r: 6.6, t: 8, m: 0.5, hue: 0xd8a060 }, { at: 0.56, k: "buff", t: 9, dmg: 1.45, speed: 1.15, label: "Coliseu" }, { at: 0.62, k: "titan", titan: "gladiador", d: 3, n: 4, v: 1.35, m: 1.5, r: 5.2, size: 8, st: "stun", stT: 0.6 }] },
    ],
  },
  {
    id: "arqueiro", name: "Arqueiro", role: "Distância", school: "force", hue: 0xb8e08a, hp: 0.92,
    blurb: "A paciência tem ponta.",
    weapon: "bow", off: "none", stance: "bow",
    outfit: { kit: "leather", main: 0x3f5a3a, second: 0x5a4028, trim: 0xb89a5a, head: "hood", pads: "small", extra: "quiver" },
    stam: 110, wind: 42,
    res: mana(70, 3.7, 2.6),
    mech: { name: "Mira Firme", text: "Ficar parado por meio segundo carrega a flecha: 80% mais dano e ela atravessa.", max: 1 },
    basic: { clips: ["bowShot", "bowQuick", "bowKneel"], durs: [0.58, 0.46, 0.56], mul: [1.05, 0.95, 1.1], stam: [9, 9, 10], range: 13, arc: 0.8, shot: { shape: "arrow", speed: 24 } },
    skills: [
      { id: "arq1", name: "Flecha Relógio", blurb: "Crava, chia por um segundo e leva os vizinhos.", cost: 16, cd: 5.5, clip: "stickShot", dur: 0.68, acts: [{ at: 0.5, k: "bolt", m: 0.5, v: 26, shape: "arrow", fuse: 1.1, hue: 0xffa050, then: [{ at: 0, k: "nova", r: 3.2, m: 1.6, st: "burn", up: 1.2, hue: 0xffa050 }] }, { at: 0.3, k: "arsenal", arm: "flecha", from: "costas", d: 6, n: 12, r: 2.6, t: 0.4, v: 0.4, m: 0.1, size: 1.8 }] },
      { id: "arq2", name: "Salto e Espinheiro", blurb: "Pula para trás e deixa uma armadilha onde estava.", cost: 18, cd: 7, clip: "bowBackflip", dur: 0.72, acts: [{ at: 0.06, k: "trap", d: 0, r: 1.5, t: 14, shape: "leaf", then: [{ at: 0, k: "spikes", r: 2.8, m: 1, st: "stun", t: 1.8 }] }, { at: 0.1, k: "leap", d: -4.6, v: 6.5 }, { at: 0.5, k: "bolt", n: 3, s: 0.15, m: 0.55, v: 23, shape: "arrow" }] },
      { id: "arqU", name: "Eclipse de Flechas", blurb: "Cobre o sol de flechas. A última é do tamanho de um mastro.", cost: 42, cd: 23, clip: "arrowRain", dur: 1.3, acts: [{ at: 0.3, k: "arsenal", arm: "flecha", from: "costas", d: 6, n: 48, r: 5, t: 0.9, v: 1.9, m: 0.16, size: 2.5, then: [{ at: 0, k: "meteor", r: 6.5, m: 4.4, t: 0.7, v: 6, shape: "arrow", st: "stun", stT: 1.4 }] }, { at: 0.5, k: "rain", d: 6, r: 6.5, n: 30, m: 0.3, t: 3.4, shape: "arrow", st: "slow" }] },
    ],
  },
  {
    id: "pistoleiro", name: "Pistoleiro", role: "Distância", school: "force", hue: 0xffcf7a, hp: 0.94,
    blurb: "Seis opiniões por pistola.",
    weapon: "pistol", off: "twin", stance: "guns",
    outfit: { kit: "coat", main: 0x4a3a2c, second: 0x7a2a22, trim: 0xc9a24a, head: "tricorn", pads: "none", extra: "gears" },
    stam: 100, wind: 42,
    res: mana(66, 4.4, 1.5, 8),
    mech: { name: "Tambor", text: "Seis balas. A última dói em triplo. Rolar recarrega na hora.", max: 6 },
    basic: { clips: ["gunR", "gunL", "gunBehind", "gunCross"], durs: [0.3, 0.3, 0.38, 0.32], mul: [0.62, 0.62, 0.74, 0.66], stam: [4, 4, 5, 5], range: 11, arc: 0.8, shot: { shape: "bullet", speed: 34 } },
    skills: [
      { id: "pis1", name: "Dança de Chumbo", blurb: "Gira atirando para todo lado, e o chumbo abre em espiral.", cost: 18, cd: 7, clip: "gunDance", dur: 1.35, acts: [{ at: 0.1, k: "spiral", n: 26, t: 1, m: 0.4, v: 24, shape: "bullet" }, { at: 0.94, k: "reload" }] },
      { id: "pis2", name: "Cara ou Coroa", blurb: "Joga a moeda e atira nela. Cara explode; coroa recarrega tudo.", cost: 16, cd: 6, clip: "coinFlip", dur: 0.85, acts: [{ at: 0.3, k: "toss" }, { at: 0.64, k: "dice", pick: [{ name: "Cara", acts: [{ at: 0, k: "bolt", m: 2.4, v: 34, shape: "coin", boom: 2.8, st: "stun", t: 0.8 }] }, { name: "Coroa", acts: [{ at: 0, k: "chain", n: 4, r: 10, m: 0.9 }, { at: 0, k: "reload" }, { at: 0, k: "haste", heal: 0.45 }] }] }] },
      { id: "pisU", name: "Meio-Dia", blurb: "O relógio bate doze. Os revólveres de todo pistoleiro morto atiram com você.", cost: 42, cd: 23, clip: "highNoon", dur: 1.9, acts: [{ at: 0.06, k: "domain", motif: "relogio", r: 16, t: 6 }, { at: 0.12, k: "mark", r: 14, n: 8, s: -0.2, t: 5.4, m: 1.8, flat: true, look: "arc" }, { at: 0.2, k: "arsenal", arm: "revolver", from: "costas", d: 6, n: 18, r: 6, t: 0.7, v: 3.3, m: 0.08, size: 1.9, stay: true, boom: 1.2, then: [{ at: 0, k: "chain", n: 8, r: 14, m: 1.8 }, { at: 0, k: "nova", r: 5, m: 1.4, st: "stun", t: 1 }] }, { at: 0.9, k: "reload" }] },
    ],
  },
  {
    id: "engenheiro", name: "Engenheiro", role: "Distância", school: "force", hue: 0xffa84a, hp: 1.02,
    blurb: "Se não resolveu, faltou parafuso.",
    weapon: "wrench", off: "none", stance: "casual",
    outfit: { kit: "coat", main: 0x8a6230, second: 0x3a3a40, trim: 0xc87a3a, head: "goggles", pads: "small", extra: "tank" },
    stam: 115, wind: 38,
    res: mana(82, 3.9, 2.6, 10),
    mech: { name: "Oficina", text: "Perto de uma máquina sua, você recebe 25% menos dano e recupera mana em dobro.", max: 0 },
    basic: { clips: ["wrenchSwing", "wrenchUpper", "wrenchSpin", "rivetShot"], durs: [0.5, 0.48, 0.54, 0.56], mul: [1, 1.05, 1.15, 1.5], stam: [10, 10, 11, 14], range: 2.4, arc: 0.1 },
    skills: [
      { id: "eng1", name: "Torreta", blurb: "Bate duas vezes e ela já sai atirando.", cost: 26, cd: 9, clip: "buildTurret", dur: 0.9, acts: [{ at: 0.6, k: "summon", ally: "torreta", n: 2, t: 14 }, { at: 0.7, k: "rain", d: 6, r: 3.4, n: 7, m: 0.24, t: 1.4, shape: "orb", boom: 1.7, st: "burn", hue: 0xff8a3a }] },
      { id: "eng2", name: "Minas de Pressão", blurb: "Espalha três no chão. Elas esperam melhor que você.", cost: 18, cd: 7, clip: "mineScatter", dur: 0.8, acts: [{ at: 0.4, k: "trap", n: 3, s: 0.75, d: 3, r: 1.5, t: 18, shape: "gear", then: [{ at: 0, k: "nova", r: 2.8, m: 1.15, st: "burn", up: 1.8, look: "slam" }] }] },
      { id: "engU", name: "Colosso de Guerra", blurb: "A obra-prima. Tem a altura de um prédio, dois punhos e mísseis.", cost: 50, cd: 30, clip: "golemCall", dur: 1.5, acts: [{ at: 0.36, k: "pillar", d: 2.5, r: 5, m: 1.6, st: "stun", t: 1.2 }, { at: 0.42, k: "titan", titan: "mecha", d: 5, n: 7, v: 0.8, m: 1.1, r: 5.2, size: 9, knock: 0.6 }, { at: 0.6, k: "rain", d: 6, r: 7, n: 16, m: 0.34, t: 5, shape: "orb", boom: 2.2, st: "burn", hue: 0xff8a3a }] },
    ],
  },
  {
    id: "domador", name: "Domador", role: "Distância", school: "force", hue: 0xd8a45a, hp: 1.04,
    blurb: "Nunca caça sozinho.",
    weapon: "whip", off: "none", stance: "casual",
    outfit: { kit: "fur", main: 0x6a4a2c, second: 0x3a4a2a, trim: 0xc0a878, head: "hat", pads: "fur", extra: "beads" },
    stam: 115, wind: 40,
    res: mana(75, 3.9, 2.6),
    mech: { name: "Vínculo", text: "Um lobo anda sempre com você e volta 10 segundos depois de cair. Juntos no mesmo alvo, batem 25% mais.", max: 0 },
    basic: { clips: ["whipCrack", "whipBack", "whipLow", "whipSpin"], durs: [0.5, 0.48, 0.5, 0.62], mul: [0.95, 0.95, 1, 1.4], stam: [9, 9, 10, 13], range: 4, arc: 0.3 },
    skills: [
      { id: "dom1", name: "Laço", blurb: "O chicote agarra e traz.", cost: 16, cd: 5.5, clip: "whipPull", dur: 0.62, acts: [{ at: 0.36, k: "beam", r: 7.5, m: 0.6 }, { at: 0.44, k: "pull", r: 8, s: 0.7, m: 0.7, st: "slow", t: 2 }, { at: 0.6, k: "host", troop: "fera", way: "carga", n: 10, t: 3, v: 14, m: 0.3, knock: 0.4 }] },
      { id: "dom2", name: "Falcão", blurb: "Por doze segundos ele escolhe os olhos certos.", cost: 22, cd: 13, clip: "falconCall", dur: 0.85, acts: [{ at: 0.56, k: "familiar", shape: "bird", t: 12, v: 0.95, r: 12, m: 0.62, st: "bleed" }, { at: 0.6, k: "command", heal: 0.4 }] },
      { id: "domU", name: "Grande Manada", blurb: "O chão treme antes de você ver o motivo. O motivo tem presas.", cost: 44, cd: 24, clip: "stampede", dur: 1.5, acts: [{ at: 0.24, k: "nova", r: 5, m: 0.8, art: "echo", st: "fear", t: 1 }, { at: 0.34, k: "host", troop: "fera", way: "carga", n: 42, t: 6, v: 15, m: 0.45, size: 1.35, knock: 1.4, up: 0.5 }, { at: 0.6, k: "titan", titan: "mamute", d: 5, n: 3, v: 1.4, m: 1.9, r: 6, size: 8, st: "stun", stT: 0.8 }] },
    ],
  },
  {
    id: "piromante", name: "Piromante", role: "Magia", school: "magic", hue: 0xff7a2a, hp: 0.9,
    blurb: "Primeiro acende. Depois explica.",
    weapon: "staffFire", off: "none", stance: "staff",
    outfit: { kit: "robe", main: 0x7a2418, second: 0x2c1a18, trim: 0xf0a040, head: "hood", pads: "small", extra: "beads" },
    stam: 60, wind: 25,
    res: mana(170, 12.6),
    mech: { name: "Combustão", text: "Fogo em cima de fogo acumula. A terceira queimadura no mesmo alvo explode.", max: 0 },
    basic: { clips: ["staffFlick", "staffThrust", "staffTwirl"], durs: [0.5, 0.5, 0.56], mul: [0.95, 1.05, 1.15], stam: [0], mana: 3, range: 10, arc: 0.7, shot: { shape: "orb", speed: 16, st: "burn" } },
    skills: [
      { id: "pir1", name: "Bola de Fogo", blurb: "Estoura, e as brasas saem procurando o próximo.", cost: 28, cd: 4.8, clip: "fireball", dur: 0.66, acts: [{ at: 0.52, k: "bolt", m: 1.1, v: 15, shape: "orb", r: 0.7, boom: 2.6, st: "burn", then: [{ at: 0, k: "bolt", n: 4, s: 1.571, m: 0.3, v: 9, shape: "orb", home: true, st: "burn" }] }] },
      { id: "pir2", name: "Sopro do Dragão", blurb: "Um segundo e meio de fogo pela boca. O sopro acompanha quem foge.", cost: 34, cd: 7.5, clip: "dragonBreath", dur: 1.7, acts: [{ at: 0.22, k: "breath", r: 5.6, s: 0.62, t: 1.2, m: 0.27, st: "burn" }, { at: 0.3, k: "hydra", n: 1, t: 2.4, m: 0.3, size: 0.44, st: "burn", stT: 2 }] },
      { id: "pirU", name: "Sol Negro", blurb: "Não é um meteoro. É uma estrela, e ela cansou de ficar no alto.", cost: 75, cd: 25, clip: "skyPull", dur: 1.8, acts: [{ at: 0.26, k: "orb", orb: "sol", d: 6, r: 7, t: 2.8, m: 3.6, st: "burn", stT: 5, then: [{ at: 0, k: "zone", r: 6, t: 5, m: 0.32, st: "burn" }, { at: 0, k: "wave", n: 10, s: 0.628, d: 8, r: 1.1, m: 0.5, v: 12, st: "burn" }] }, { at: 0.5, k: "rain", d: 6, r: 7, n: 14, m: 0.3, t: 2.2, shape: "orb", boom: 1.8, st: "burn" }, { at: 0.7, k: "hydra", n: 2, t: 5, m: 0.34, size: 0.62, st: "burn", stT: 3 }] },
    ],
  },
  {
    id: "criomante", name: "Criomante", role: "Magia", school: "magic", hue: 0x9ae4ff, hp: 0.92,
    blurb: "Não tem pressa. Nada mais tem.",
    weapon: "staffIce", off: "none", stance: "staff",
    outfit: { kit: "robe", main: 0x3a6a92, second: 0xd8e6f0, trim: 0x9ae4ff, head: "circlet", pads: "spiked", extra: "none" },
    stam: 62, wind: 25,
    res: mana(175, 12.6),
    mech: { name: "Gelo Frágil", text: "O frio acumula. No terceiro toque o alvo congela, e gelado ele sofre 80% mais dano.", max: 0 },
    basic: { clips: ["staffSweep", "staffHover", "staffFlick"], durs: [0.52, 0.5, 0.5], mul: [0.9, 0.95, 0.9], stam: [0], mana: 3, range: 10, arc: 0.7, shot: { shape: "shard", speed: 18, st: "chill" } },
    skills: [
      { id: "cri1", name: "Lança de Gelo", blurb: "Atravessa a fila e se parte em oito no fim.", cost: 28, cd: 4.8, clip: "iceLance", dur: 0.6, acts: [{ at: 0.48, k: "bolt", m: 1.2, v: 20, shape: "shard", r: 0.6, pierce: true, st: "chill", then: [{ at: 0, k: "bolt", n: 8, s: 0.785, m: 0.3, v: 13, shape: "shard", st: "chill" }] }] },
      { id: "cri2", name: "Muralha de Gelo", blurb: "Um muro no meio do caminho. Segura monstro e segura tiro.", cost: 34, cd: 9, clip: "iceWall", dur: 0.75, acts: [{ at: 0.44, k: "wall", d: 2.6, r: 3.4, t: 5, m: 0.9, st: "chill" }] },
      { id: "criU", name: "Era Glacial", blurb: "A noite do polo desce sobre a luta. Quando ela vai embora, tudo quebra.", cost: 78, cd: 26, clip: "blizzard", dur: 1.6, acts: [{ at: 0.2, k: "domain", motif: "aurora", r: 17, t: 7.5, st: "chill", then: [{ at: 0, k: "nova", r: 9, m: 4, st: "freeze", t: 1.4, up: 1 }] }, { at: 0.42, k: "nova", r: 8, m: 1.2, st: "freeze", t: 1.6 }, { at: 0.46, k: "zone", r: 7, t: 7, m: 0.22, st: "chill", follow: true }, { at: 0.6, k: "storm", n: 24, t: 6, r: 8, m: 0.3, boom: 2.1, follow: true, st: "chill", stT: 2 }] },
    ],
  },
  {
    id: "eletromante", name: "Eletromante", role: "Magia", school: "magic", hue: 0xaab4ff, hp: 0.9,
    blurb: "Aponta para um. Pega em três.",
    weapon: "staffBolt", off: "orb", stance: "staff",
    outfit: { kit: "robe", main: 0x3a3478, second: 0x1e1c38, trim: 0xe8e070, head: "goggles", pads: "small", extra: "gears" },
    stam: 64, wind: 27,
    res: mana(165, 13.3),
    mech: { name: "Carga", text: "A cada 5 acertos cai um raio de graça no alvo.", max: 5 },
    basic: { clips: ["sparkPoint", "sparkBack", "sparkClap"], durs: [0.44, 0.44, 0.48], mul: [0.72, 0.78, 0.86], stam: [0], mana: 2.8, range: 9, arc: 0.6, shot: { shape: "spirit", speed: 0, n: 2 } },
    skills: [
      { id: "ele1", name: "Corrente", blurb: "O raio escolhe o caminho.", cost: 28, cd: 4.5, clip: "chainCast", dur: 0.58, acts: [{ at: 0.45, k: "chain", n: 5, r: 10, m: 1.2, st: "stun", t: 0.35 }, { at: 0.6, k: "storm", d: 5, n: 7, t: 1.1, r: 4, m: 0.2, boom: 1.6 }] },
      { id: "ele2", name: "Passo do Trovão", blurb: "Você chega. O barulho chega depois.", cost: 32, cd: 6.5, clip: "thunderStep", dur: 0.6, acts: [{ at: 0.2, k: "nova", r: 2.6, m: 0.6, st: "stun", t: 0.5 }, { at: 0.24, k: "blink", d: 6.5 }, { at: 0.5, k: "nova", r: 3.4, m: 1.1, st: "stun", t: 0.8 }] },
      { id: "eleU", name: "Trono do Trovão", blurb: "O deus dos tambores desce para ver quem chamou. Ele não gostou.", cost: 74, cd: 25, clip: "stormCrown", dur: 1.6, acts: [{ at: 0.14, k: "domain", motif: "tempestade", r: 17, t: 8 }, { at: 0.36, k: "nova", r: 6, m: 1, st: "stun", t: 0.7, art: "echo" }, { at: 0.4, k: "storm", n: 34, t: 6, r: 9, m: 0.28, boom: 2, follow: true }, { at: 0.5, k: "titan", titan: "raijin", d: 5, n: 3, v: 1.5, m: 1.6, r: 6, size: 8.5, st: "stun", stT: 0.6 }, { at: 0.6, k: "buff", t: 9, speed: 1.3, dmg: 1.25, label: "Trovão" }] },
    ],
  },
  {
    id: "arcanista", name: "Arcanista", role: "Magia", school: "magic", hue: 0xd88aff, hp: 0.9,
    blurb: "Leu o aviso. Leu também o que estava depois.",
    weapon: "wand", off: "tome", stance: "tome",
    outfit: { kit: "robe", main: 0x54307a, second: 0x241a38, trim: 0xe0c060, head: "hat", pads: "none", extra: "book" },
    stam: 52, wind: 23,
    res: mana(210, 15.4),
    mech: { name: "Sobrecarga", text: "Dons em sequência ficam 20% mais fortes e mais caros, até 4 vezes. Cinco segundos sem usar zeram.", max: 4 },
    basic: { clips: ["wandFlick", "wandSwirl", "pageFlip"], durs: [0.42, 0.44, 0.46], mul: [0.8, 0.85, 0.95], stam: [0], mana: 3, range: 10, arc: 0.7, shot: { shape: "spirit", speed: 17 } },
    skills: [
      { id: "arc1", name: "Mísseis Arcanos", blurb: "Cinco giram em volta de você. Depois todos sabem o endereço.", cost: 30, cd: 5.5, clip: "runeOrbit", dur: 0.66, acts: [{ at: 0.42, k: "orbit", n: 5, r: 1.7, t: 1.5, m: 0.42, v: 5, shape: "spirit", home: true }] },
      { id: "arc2", name: "Singularidade", blurb: "Um ponto escuro puxa a sala. Quando fecha, devolve.", cost: 38, cd: 9, clip: "singularity", dur: 0.8, acts: [{ at: 0.5, k: "vortex", d: 5, r: 4.6, v: 0, t: 2.6, m: 0.26, st: "slow", then: [{ at: 0, k: "nova", r: 4, m: 1, knock: 3, art: "eye" }] }] },
      { id: "arcU", name: "Horizonte de Eventos", blurb: "Abre na última página, onde só há um ponto preto. Ele puxa.", cost: 85, cd: 26, clip: "arcaneBeam", dur: 2.1, acts: [{ at: 0.1, k: "domain", motif: "galaxia", r: 18, t: 7 }, { at: 0.3, k: "orb", orb: "buraco", d: 7, r: 6, t: 4, m: 0.65, st: "slow", stT: 1, then: [{ at: 0, k: "nova", r: 8.5, m: 5.2, st: "stun", t: 1.4, up: 2.4 }] }, { at: 0.4, k: "ray", r: 13, t: 1.2, m: 0.42, s: 1 }] },
    ],
  },
  {
    id: "necromante", name: "Necromante", role: "Magia", school: "magic", hue: 0x7af0a8, hp: 0.94,
    blurb: "Ninguém pediu demissão.",
    weapon: "staffBone", off: "skull", stance: "staff",
    outfit: { kit: "robe", main: 0x26302c, second: 0x14181a, trim: 0xc8bc98, head: "skullcap", pads: "spiked", extra: "skulls" },
    stam: 60, wind: 25,
    res: mana(165, 11.2, 0, 16),
    mech: { name: "Recrutamento", text: "Cada monstro abatido levanta um esqueleto do seu lado, até 3.", max: 3 },
    basic: { clips: ["boneToss", "staffSweep", "boneRise"], durs: [0.52, 0.52, 0.52], mul: [0.95, 0.95, 1.05], stam: [0], mana: 3, range: 10, arc: 0.7, shot: { shape: "bone", speed: 16 } },
    skills: [
      { id: "nec1", name: "Explosão de Cadáver", blurb: "Quem já caiu ainda serve. Sem corpo por perto, vai uma lança de osso.", cost: 28, cd: 5, clip: "corpseBurst", dur: 0.65, acts: [{ at: 0.5, k: "corpse", r: 13, n: 3, then: [{ at: 0, k: "nova", r: 3.4, m: 1.5, st: "poison", look: "slam" }], pick: [{ name: "", acts: [{ at: 0, k: "bolt", m: 1.6, v: 20, shape: "bone", r: 0.7, pierce: true, st: "bleed" }] }] }] },
      { id: "nec2", name: "Coro dos Mortos", blurb: "Mãos frias saem do chão e apertam.", cost: 34, cd: 8, clip: "graveHands", dur: 0.85, acts: [{ at: 0.5, k: "spikes", d: 4, r: 3.6, m: 1.1, st: "slow", t: 3, heal: 0.15 }, { at: 0.52, k: "host", troop: "esqueleto", way: "caca", n: 10, t: 9, m: 0.09 }] },
      { id: "necU", name: "Rei da Legião Morta", blurb: "Quarenta se levantam. Depois, o rei deles.", cost: 74, cd: 28, clip: "lichRise", dur: 1.8, acts: [{ at: 0.1, k: "domain", motif: "cemiterio", r: 17, t: 9.5 }, { at: 0.3, k: "form", form: "lich", t: 11 }, { at: 0.32, k: "buff", t: 11, dmg: 1.15, dr: 0.3, heal: 0.08, grow: 1.15, label: "Rei dos mortos" }, { at: 0.36, k: "host", troop: "esqueleto", way: "caca", n: 40, t: 10, m: 0.2, st: "curse", stT: 2 }, { at: 0.6, k: "titan", titan: "esqueleto", d: 5, n: 5, v: 1.3, m: 1.1, r: 5.6, size: 9, st: "fear", stT: 0.8 }, { at: 0.7, k: "orbit", n: 4, r: 2, t: 10, m: 0.24, v: 3, shape: "skull" }] },
    ],
  },
  {
    id: "bruxo", name: "Bruxo", role: "Magia", school: "magic", hue: 0xc45aff, hp: 0.96,
    blurb: "Leu as letras miúdas e assinou assim mesmo.",
    weapon: "hexblade", off: "tome", stance: "tome",
    outfit: { kit: "robe", main: 0x3c1e46, second: 0x1a1220, trim: 0x9ad04a, head: "horned", pads: "spiked", extra: "book" },
    stam: 64, wind: 26,
    res: mana(150, 9.8),
    mech: { name: "Pacto", text: "Sem mana, o dom cobra em vida. Parte do dano das maldições volta para você.", max: 0 },
    basic: { clips: ["hexPoint", "wandSwirl", "hexCross"], durs: [0.48, 0.48, 0.5], mul: [0.8, 0.8, 0.95], stam: [0], mana: 2.8, range: 10, arc: 0.7, shot: { shape: "skull", speed: 14, st: "curse" } },
    skills: [
      { id: "bru1", name: "Contágio", blurb: "Uma praga sussurrada. Se um morre com ela, ela procura outro corpo.", cost: 30, cd: 6, clip: "plagueWhisper", dur: 0.72, acts: [{ at: 0.48, k: "nova", d: 3, r: 3.6, m: 0.5, st: "curse", t: 7, art: "eye" }, { at: 0.5, k: "mark", d: 3, r: 3.8, n: 6, s: -1, t: 7, m: 0, fatal: true, then: [{ at: 0, k: "nova", r: 4.4, m: 0.9, st: "curse", t: 7, art: "eye" }] }] },
      { id: "bru2", name: "Dreno de Alma", blurb: "Um fio do peito dele até o seu. Correr não solta.", cost: 32, cd: 7.5, clip: "soulThread", dur: 1.6, acts: [{ at: 0.12, k: "leech", r: 9, t: 1.3, m: 0.3, heal: 0.55 }, { at: 0.2, k: "hydra", n: 2, t: 2.6, m: 0.18, size: 0.4, label: "tentaculo", st: "curse", stT: 2 }] },
      { id: "bruU", name: "Porta do Abismo", blurb: "Alguém do outro lado estava esperando. Ele trouxe os braços todos.", cost: 70, cd: 30, clip: "abyssGate", dur: 1.7, acts: [{ at: 0.16, k: "domain", motif: "olhos", r: 16, t: 8.5 }, { at: 0.4, k: "zone", d: 4, r: 5.4, t: 6, m: 0.2, st: "curse" }, { at: 0.44, k: "hydra", n: 4, t: 6, m: 0.24, size: 0.6, label: "tentaculo", st: "curse", stT: 2 }, { at: 0.55, k: "titan", titan: "demonio", d: 5, n: 5, v: 1.15, m: 0.85, r: 5.6, size: 9, st: "burn", stT: 2 }, { at: 0.7, k: "rain", d: 5, r: 6, n: 8, m: 0.4, t: 4, shape: "orb", boom: 2 }] },
    ],
  },
  {
    id: "hemomante", name: "Hemomante", role: "Magia", school: "magic", hue: 0xe0304a, hp: 1.2,
    blurb: "Paga tudo à vista.",
    weapon: "ritual", off: "orb", stance: "casual",
    outfit: { kit: "robe", main: 0x5a1220, second: 0x1e0e12, trim: 0xd8c8b8, head: "crown", pads: "none", extra: "beads" },
    stam: 90, wind: 34,
    res: { name: "Sangue", color: "#c43a4a", pool: 100, regen: 0, hit: 0, hurt: 0, kill: 0, blood: true },
    mech: { name: "Hemorragia", text: "Os dons custam vida, nunca a última gota. Golpes devolvem vida, e quanto menos você tem, mais devolvem.", max: 0 },
    basic: { clips: ["bloodSlash", "bloodFling", "bloodWhirl"], durs: [0.44, 0.46, 0.52], mul: [0.95, 1, 1.15], stam: [0], range: 6.5, arc: 0.5, shot: { shape: "blood", speed: 20, n: 1, st: "bleed" } },
    skills: [
      { id: "hem1", name: "Gêiser", blurb: "O sangue deles sobe, e eles sobem junto.", cost: 9, cd: 5, clip: "geyser", dur: 0.7, acts: [{ at: 0.48, k: "pillar", d: 4, r: 2.8, m: 1.5, up: 3.2, st: "bleed", heal: 0.18 }, { at: 0.52, k: "hydra", n: 1, t: 2.8, m: 0.26, size: 0.42, heal: 0.08, st: "bleed", stT: 2 }] },
      { id: "hem2", name: "Marionetes", blurb: "Puxa os fios e eles batem um no outro. Quanto mais gente, pior.", cost: 10, cd: 8, clip: "puppet", dur: 0.95, acts: [{ at: 0.35, k: "tether", r: 6.5, n: 5, t: 3, m: 0.25 }, { at: 0.7, k: "clash", d: 3, r: 7, m: 1.1, st: "bleed", heal: 0.18 }] },
      { id: "hemU", name: "Lua de Sangue", blurb: "O céu sangra, e o sangue obedece. O que ele beber é seu.", cost: 18, cd: 24, clip: "redTide", dur: 1.8, acts: [{ at: 0.12, k: "domain", motif: "sangue", r: 16, t: 7, then: [{ at: 0, k: "nova", r: 9, m: 3.4, heal: 0.25, st: "bleed", t: 5, up: 1.6 }] }, { at: 0.3, k: "nova", r: 5.4, m: 1, heal: 0.2, st: "bleed", knock: 2 }, { at: 0.42, k: "hydra", n: 3, t: 6, m: 0.36, size: 0.76, heal: 0.12, st: "bleed", stT: 3 }, { at: 0.72, k: "pull", r: 11, s: -1, m: 1.4, heal: 0.25 }] },
    ],
  },
  {
    id: "druida", name: "Druida", role: "Apoio", school: "magic", hue: 0x8ae05a, hp: 1.02,
    blurb: "A floresta mandou lembranças.",
    weapon: "staffRoot", off: "none", stance: "staff",
    outfit: { kit: "fur", main: 0x4a5a2c, second: 0x6a4a2c, trim: 0xb8c86a, head: "antlers", pads: "fur", extra: "beads" },
    stam: 85, wind: 31,
    res: mana(140, 10.6),
    mech: { name: "Florescer", text: "Cada dom deixa uma flor no chão por 12 segundos. Pisar nela cura 7% da vida.", max: 0 },
    basic: { clips: ["staffSweep", "staffThrust", "staffSlam"], durs: [0.5, 0.5, 0.62], mul: [0.9, 0.9, 1.3], stam: [0], mana: 3, range: 9, arc: 0.6, shot: { shape: "leaf", speed: 15 } },
    skills: [
      { id: "dru1", name: "Raízes Corredoras", blurb: "Correm por baixo da terra e agarram quem encontrarem.", cost: 26, cd: 6.5, clip: "seedRoots", dur: 0.75, acts: [{ at: 0.5, k: "wave", n: 3, s: 0.32, d: 9, r: 1, m: 0.85, v: 12, st: "stun", t: 1.8, home: true }] },
      { id: "dru2", name: "Jardim", blurb: "Escudo de casca, e cinco flores no chão esperando seu pé.", cost: 32, cd: 10, clip: "bloomHeal", dur: 0.8, acts: [{ at: 0.45, k: "bloom", n: 5, r: 2.6 }, { at: 0.46, k: "nova", r: 3, m: 0.5, art: "petal", hue: 0xff9ac0 }, { at: 0.47, k: "shield", heal: 0.2, t: 6 }] },
      { id: "druU", name: "Árvore do Mundo", blurb: "Uma floresta inteira nasce em volta, e a mais velha das árvores anda.", cost: 64, cd: 28, clip: "guardianForm", dur: 1.6, acts: [{ at: 0.14, k: "domain", motif: "mata", r: 17, t: 9.5 }, { at: 0.4, k: "spikes", r: 7, m: 1.6, st: "stun", t: 1.6 }, { at: 0.46, k: "form", form: "urso", t: 12 }, { at: 0.48, k: "buff", t: 12, dmg: 1.3, dr: 0.4, grow: 1.34, heal: 0.06, label: "Guardião" }, { at: 0.62, k: "titan", titan: "guardiao", d: 5, n: 4, v: 1.4, m: 1.9, r: 6, size: 8.8, st: "slow", stT: 2, then: [{ at: 0, k: "heal", heal: 0.25 }] }] },
    ],
  },
  {
    id: "xama", name: "Xamã", role: "Apoio", school: "magic", hue: 0x5ad0e0, hp: 1.08,
    blurb: "Conversa com quem já foi embora.",
    weapon: "totem", off: "none", stance: "casual",
    outfit: { kit: "fur", main: 0x7a4a2c, second: 0x2c5a5e, trim: 0xe0b060, head: "mask", pads: "fur", extra: "skulls" },
    stam: 110, wind: 36,
    res: mana(118, 7.8, 2),
    mech: { name: "Roda de Espíritos", text: "Cada totem de pé dá 14% de dano e acelera a mana.", max: 3 },
    basic: { clips: ["maceSwing", "maceBack", "maceSlam"], durs: [0.54, 0.52, 0.68], mul: [1.05, 1.05, 1.55], stam: [12, 12, 16], range: 2.6, arc: 0.1 },
    skills: [
      { id: "xam1", name: "Totem de Brasa", blurb: "Finca no chão um que cospe fogo e esquenta a terra em volta.", cost: 24, cd: 6, clip: "plantTotem", dur: 0.7, acts: [{ at: 0.5, k: "summon", ally: "totem", n: 1, t: 13 }, { at: 0.55, k: "zone", d: 1.2, r: 2.4, t: 6, m: 0.15, st: "burn", art: "echo" }, { at: 0.6, k: "storm", d: 1.2, n: 9, t: 4, r: 5, m: 0.22, boom: 1.6, el: "fogo", st: "burn", stT: 2, hue: 0xff8a3a }] },
      { id: "xam2", name: "Totem das Marés", blurb: "Água que cura quem fica perto.", cost: 28, cd: 10, clip: "rainDance", dur: 0.95, acts: [{ at: 0.5, k: "zone", r: 4, t: 9, m: 0.1, heal: 0.035, st: "slow", label: "totem" }, { at: 0.55, k: "wave", n: 6, s: 1.047, d: 6, r: 1, m: 0.5, v: 10, up: 1, hue: 0x5ac8e8 }] },
      { id: "xamU", name: "Conselho dos Ancestrais", blurb: "Três batidas no tambor. O totem inteiro acorda e vem ver.", cost: 56, cd: 26, clip: "earthDrum", dur: 2, acts: [{ at: 0.2, k: "wave", n: 6, s: 1.047, d: 7, r: 1.1, m: 0.5, v: 13, up: 0.7 }, { at: 0.36, k: "wave", n: 6, s: 1.047, d: 8, r: 1.1, m: 0.5, v: 13, turn: 0.52, up: 0.7 }, { at: 0.52, k: "wave", n: 6, s: 1.047, d: 9, r: 1.1, m: 0.5, v: 13, turn: 1.04, up: 0.7 }, { at: 0.54, k: "nova", r: 5.4, m: 1.2, st: "stun", t: 1.5, look: "slam" }, { at: 0.56, k: "titan", titan: "totem", d: 5, n: 5, v: 1.15, m: 1.5, r: 5.6, size: 9, st: "stun", stT: 0.4 }, { at: 0.8, k: "storm", n: 16, t: 4.5, r: 8, m: 0.22, boom: 2.1, follow: true, el: "raio" }] },
    ],
  },
  {
    id: "sacerdote", name: "Sacerdote", role: "Apoio", school: "magic", hue: 0xfff0b0, hp: 1,
    blurb: "A luz também queima.",
    weapon: "scepter", off: "tome", stance: "tome",
    outfit: { kit: "robe", main: 0xf0e8d8, second: 0xb89040, trim: 0xe8c860, head: "circlet", pads: "small", extra: "book" },
    stam: 70, wind: 27,
    res: mana(160, 11.5),
    mech: { name: "Luz Guardada", text: "Cura que sobra vira escudo, até 35% da vida.", max: 0 },
    basic: { clips: ["scepterRaise", "scepterSweep", "scepterTwirl"], durs: [0.5, 0.5, 0.52], mul: [0.9, 0.95, 1.05], stam: [0], mana: 3, range: 10, arc: 0.7, shot: { shape: "orb", speed: 17 } },
    skills: [
      { id: "sac1", name: "Luz que Fecha", blurb: "Cura você e empurra a escuridão.", cost: 32, cd: 7, clip: "prayer", dur: 0.85, acts: [{ at: 0.45, k: "heal", heal: 0.24 }, { at: 0.47, k: "nova", r: 3.6, m: 0.9, knock: 1.6 }, { at: 0.55, k: "storm", n: 6, t: 1.6, r: 5, m: 0.24, boom: 1.6, follow: true, st: "slow", stT: 1 }] },
      { id: "sac2", name: "Castigo", blurb: "Três colunas caem, uma atrás da outra.", cost: 30, cd: 6, clip: "smite", dur: 0.8, acts: [{ at: 0.36, k: "pillar", d: 2.5, r: 1.9, m: 0.7 }, { at: 0.5, k: "pillar", d: 4.7, r: 1.9, m: 0.7 }, { at: 0.64, k: "pillar", d: 6.9, r: 1.9, m: 0.9, st: "stun", t: 0.8 }] },
      { id: "sacU", name: "Descida do Serafim", blurb: "O céu abre. O que olha de volta tem seis asas e uma espada.", cost: 72, cd: 28, clip: "ascension", dur: 2, acts: [{ at: 0.12, k: "domain", motif: "ceu", r: 17, t: 8 }, { at: 0.22, k: "vanish", t: 1.6, wings: true }, { at: 0.36, k: "heal", heal: 0.6 }, { at: 0.44, k: "titan", titan: "serafim", d: 5, n: 3, v: 1.4, m: 1.9, r: 6, size: 7.4, fly: 0.4, st: "stun", stT: 0.8 }, { at: 0.6, k: "pillar", r: 7, m: 1.8, st: "stun", t: 1.4 }, { at: 0.64, k: "buff", t: 9, dmg: 1.35, dr: 0.25, wings: true, label: "Serafim" }, { at: 0.7, k: "storm", n: 18, t: 4.4, r: 8, m: 0.2, boom: 2 }] },
    ],
  },
  {
    id: "bardo", name: "Bardo", role: "Apoio", school: "magic", hue: 0xff9ad0, hp: 0.96,
    blurb: "Toca enquanto você corre.",
    weapon: "lute", off: "none", stance: "lute",
    outfit: { kit: "coat", main: 0x2c6a62, second: 0xc86a3a, trim: 0xe8c860, head: "beret", pads: "none", extra: "scrolls" },
    stam: 85, wind: 35,
    res: mana(122, 9.8),
    mech: { name: "Compasso", text: "Bater de novo logo que o golpe termina mantém o ritmo: 10% de dano e velocidade por tempo, até 5.", max: 5 },
    basic: { clips: ["strum", "strumUp", "strumKick", "luteSpin"], durs: [0.46, 0.46, 0.48, 0.56], mul: [0.8, 0.85, 0.95, 1.2], stam: [0], mana: 2.5, range: 8.5, arc: 0.5, shot: { shape: "note", speed: 15, n: 1 } },
    skills: [
      { id: "bar1", name: "Redemoinho de Notas", blurb: "A música sai andando e leva quem estiver no caminho.", cost: 26, cd: 7, clip: "vortexReel", dur: 0.75, acts: [{ at: 0.46, k: "vortex", d: 1.6, r: 3, v: 4.6, t: 2.4, m: 0.2, then: [{ at: 0, k: "nova", r: 3, m: 0.6, up: 1.6, art: "echo" }] }] },
      { id: "bar2", name: "Canção de Estrada", blurb: "Pé leve, ferida fechando.", cost: 30, cd: 11, clip: "songDance", dur: 1, acts: [{ at: 0.4, k: "heal", heal: 0.12 }, { at: 0.42, k: "buff", t: 7, speed: 1.3, dmg: 1.2, label: "Canção" }, { at: 0.46, k: "arsenal", arm: "nota", from: "costas", d: 4, n: 10, r: 5, t: 0.4, v: 4.4, m: 0.05, size: 1.3, boom: 1.1, stay: true }] },
      { id: "barU", name: "Concerto do Fim", blurb: "Cinco batidas, casa cheia. O bis cai do teto.", cost: 58, cd: 24, clip: "grandFinale", dur: 2.1, acts: [{ at: 0.1, k: "domain", motif: "palco", r: 16, t: 7 }, ...[0.18, 0.32, 0.46, 0.6, 0.8].map((at, i): Act => ({ at, k: "nova", r: 4.8 + i * 0.8, m: i === 4 ? 2.2 : 0.6, st: "stun", t: i === 4 ? 1.4 : 0.5, up: i === 4 ? 2.6 : 0.5, art: "echo", hue: [0xff9ad0, 0xffd06a, 0x7ae0d0, 0xb48aff, 0xffffff][i] })), { at: 0.62, k: "arsenal", arm: "nota", from: "ceu", d: 5, n: 34, r: 6.5, t: 0.9, v: 3, m: 0.14, size: 2, boom: 1.7, then: [{ at: 0, k: "nova", r: 8, m: 2.8, st: "stun", t: 1.2, up: 2.2 }] }] },
    ],
  },
  {
    id: "ceifador", name: "Ceifador", role: "Lâmina", school: "force", hue: 0x74e0b0, hp: 1,
    blurb: "Chega na hora. Sempre.",
    weapon: "scythe", off: "none", stance: "scythe",
    outfit: { kit: "robe", main: 0x1e2226, second: 0x0f1114, trim: 0x74dba4, head: "hood", pads: "spiked", extra: "skulls" },
    stam: 130, wind: 44,
    res: mana(76, 3.9, 3, 14),
    mech: { name: "Colheita", text: "Quem tem menos de 25% da vida sofre em dobro. Cada abate corta pela metade a recarga dos dons.", max: 0 },
    basic: { clips: ["scytheReap", "scytheBack", "scytheUpper", "scytheWheel"], durs: [0.62, 0.58, 0.6, 0.76], mul: [1.15, 1.15, 1.2, 1.7], stam: [14, 14, 14, 19], range: 3.1, arc: -0.15 },
    skills: [
      { id: "cei1", name: "Ceifa", blurb: "O giro corta perto. O vento do giro corta longe.", cost: 18, cd: 6, clip: "reapSpin", dur: 0.85, acts: [{ at: 0.4, k: "cut", r: 3.7, s: -1, m: 1.4, look: "spin", heal: 0.12 }, { at: 0.56, k: "wave", n: 7, s: 0.898, d: 6.5, r: 1, m: 0.6, v: 15 }, { at: 0.3, k: "titan", titan: "ceifador", d: 3, n: 1, v: 1, m: 0.8, r: 3.6, size: 5.6, st: "curse", stT: 3 }] },
      { id: "cei2", name: "Passo Espectral", blurb: "Atravessa e deixa um rastro no ponto de partida. Outro toque leva de volta.", cost: 18, cd: 7, clip: "wraithStep", dur: 0.6, acts: [{ at: 0.12, k: "anchor" }, { at: 0.15, k: "vanish", t: 0.6 }, { at: 0.18, k: "dash", d: 7, m: 1, v: 26, st: "curse", pierce: true }],
        next: [{ clip: "ghostReturn", dur: 0.6, acts: [{ at: 0.08, k: "vanish", t: 0.5 }, { at: 0.1, k: "zip", to: "anchor", m: 1, v: 34 }, { at: 0.46, k: "cut", r: 3.4, s: -1, m: 0.9, look: "spin" }] }] },
      { id: "ceiU", name: "Sentença Final", blurb: "Lê os nomes. A Morte em pessoa confere a lista.", cost: 44, cd: 22, clip: "deathSentence", dur: 1.7, acts: [{ at: 0.1, k: "domain", motif: "inferno", r: 16, t: 7 }, { at: 0.2, k: "zone", r: 8, t: 4, m: 0.1, st: "slow" }, { at: 0.3, k: "titan", titan: "ceifador", d: 4, n: 3, v: 1.5, m: 2, r: 6.8, size: 8.8, st: "curse", stT: 4, then: [{ at: 0, k: "execute", r: 10, m: 2.6, n: 9, look: "spin" }] }] },
    ],
  },
  {
    id: "runico", name: "Lâmina Rúnica", role: "Lâmina", school: "magic", hue: 0x6ac8ff, hp: 1,
    blurb: "Estudou os dois lados da briga.",
    weapon: "runeblade", off: "none", stance: "katana",
    outfit: { kit: "mail", main: 0x2f4058, second: 0x5a4a7a, trim: 0x6ac8ff, head: "circlet", pads: "small", extra: "runes" },
    stam: 115, wind: 40,
    res: mana(110, 5.3, 3),
    mech: { name: "Alternância", text: "Depois de um dom, os 2 golpes seguintes saem encantados e doem 70% mais. Depois de 3 golpes, o dom sai pela metade do preço.", max: 3 },
    basic: { clips: ["runeCut", "runeBack", "runeStab", "runeSpin"], durs: [0.48, 0.46, 0.46, 0.6], mul: [1, 1, 1.05, 1.5], stam: [10, 10, 10, 14], range: 2.6, arc: 0.1 },
    skills: [
      { id: "run1", name: "Onda dos Três Elementos", blurb: "Fogo, gelo, raio, nessa ordem. Decore.", cost: 24, cd: 5, clip: "triWave", dur: 0.62, acts: [{ at: 0.46, k: "dice", cycle: true, pick: [{ name: "Fogo", acts: [{ at: 0, k: "bolt", m: 1.3, v: 18, shape: "crescent", r: 1, boom: 2.4, st: "burn", hue: 0xff8a4a }] }, { name: "Gelo", acts: [{ at: 0, k: "wave", n: 3, s: 0.35, d: 8, r: 1.1, m: 0.95, v: 15, st: "freeze", t: 1.2, hue: 0x9ae4ff }] }, { name: "Raio", acts: [{ at: 0, k: "chain", n: 5, r: 9, m: 1.1, st: "stun", t: 0.5, hue: 0xffe86a }] }] }] },
      { id: "run2", name: "Fenda", blurb: "Corta o espaço e passa por ele. A fenda fica aberta e corta de novo.", cost: 26, cd: 7, clip: "riftCut", dur: 0.62, acts: [{ at: 0.22, k: "blink", d: 6 }, { at: 0.48, k: "cut", r: 3.2, s: -0.4, m: 1.2, st: "chill", look: "cross" }, { at: 0.5, k: "meteor", d: 0, r: 2.8, m: 1, t: 1.1, v: 1.6, shape: "sword", art: "eye" }] },
      { id: "runU", name: "Arsenal dos Reis", blurb: "Toda espada que já teve nome, no ar, ao mesmo tempo.", cost: 56, cd: 25, clip: "swordOrbit", dur: 1.5, acts: [{ at: 0.1, k: "domain", motif: "espadas", r: 16, t: 7 }, { at: 0.24, k: "arsenal", arm: "espada", from: "costas", d: 6, n: 60, r: 5, t: 0.9, v: 2.6, m: 0.12, size: 2.6, then: [{ at: 0, k: "meteor", r: 7, m: 4.2, t: 0.7, v: 6, shape: "sword", st: "stun", stT: 1.4 }] }, { at: 0.36, k: "orbit", n: 8, r: 2.5, t: 7, m: 0.24, v: 3.4, shape: "sword", home: true }] },
    ],
  },
  {
    id: "alquimista", name: "Alquimista", role: "Apoio", school: "magic", hue: 0xb8e04a, hp: 1,
    blurb: "Quase sempre sabe o que tem no frasco.",
    weapon: "flask", off: "none", stance: "casual",
    outfit: { kit: "coat", main: 0x5a5f3a, second: 0x3a2c22, trim: 0xd08a3a, head: "goggles", pads: "none", extra: "potions" },
    stam: 90, wind: 34,
    res: mana(118, 7.8, 2),
    mech: { name: "Reação", text: "Fogo em cima de ácido detona a poça: o dano dobra e se espalha.", max: 0 },
    basic: { clips: ["lob", "lobUnder", "lobTwin"], durs: [0.5, 0.5, 0.52], mul: [0.95, 0.95, 1.05], stam: [8, 8, 9], range: 8.5, arc: 0.5, shot: { shape: "flask", speed: 14, boom: 1.6 } },
    skills: [
      { id: "alq1", name: "Frasco Ácido", blurb: "Deixa uma poça que ninguém deveria pisar.", cost: 22, cd: 5, clip: "bigLob", dur: 0.6, acts: [{ at: 0.46, k: "bolt", m: 0.6, v: 13, shape: "flask", boom: 2.8, st: "poison", hue: 0x9ae04a, label: "acido" }] },
      { id: "alq2", name: "Frasco Volátil", blurb: "Quica até três vezes. Estoura em cada parada.", cost: 22, cd: 5, clip: "spinLob", dur: 0.62, acts: [{ at: 0.48, k: "bolt", m: 0.8, v: 15, shape: "flask", jump: 3, boom: 2.2, st: "burn", hue: 0xff8a3a, label: "fogo" }] },
      { id: "alqU", name: "Homúnculo de Ouro", blurb: "Bebe um, joga doze, e o resto do caldeirão se levanta sozinho.", cost: 56, cd: 25, clip: "magnumOpus", dur: 1.8, acts: [{ at: 0.28, k: "buff", t: 9, dmg: 1.35, speed: 1.15, heal: 0.08, label: "Ouro vivo" }, { at: 0.44, k: "titan", titan: "homunculo", d: 5, n: 4, v: 1.25, m: 1.4, r: 5.6, size: 8.5, st: "slow", stT: 1.5 }, { at: 0.5, k: "rain", d: 5, r: 6, n: 7, m: 0.34, t: 4, shape: "flask", boom: 2.3, st: "poison", hue: 0x9ae04a }, { at: 0.52, k: "rain", d: 5, r: 5.4, n: 7, m: 0.34, t: 4.2, shape: "flask", boom: 2.3, st: "burn", hue: 0xff8a3a }, { at: 0.54, k: "rain", d: 5, r: 5.8, n: 7, m: 0.34, t: 4.4, shape: "flask", boom: 2.3, st: "chill", hue: 0x9ae4ff }] },
    ],
  },
  {
    id: "cronomante", name: "Cronomante", role: "Magia", school: "magic", hue: 0xf0d890, hp: 0.94,
    blurb: "Já leu esta frase.",
    weapon: "staffClock", off: "orb", stance: "staff",
    outfit: { kit: "robe", main: 0x2c4a5a, second: 0xc8a860, trim: 0xf0d890, head: "circlet", pads: "small", extra: "gears" },
    stam: 58, wind: 25,
    res: mana(180, 12),
    mech: { name: "Eco", text: "O último golpe de cada dom acontece de novo um segundo depois, com metade da força.", max: 0 },
    basic: { clips: ["staffFlick", "clockSweep", "clockPoint"], durs: [0.5, 0.5, 0.5], mul: [0.9, 0.95, 1], stam: [0], mana: 3, range: 10, arc: 0.7, shot: { shape: "star", speed: 16, st: "slow" } },
    skills: [
      { id: "cro1", name: "Bolha de Tempo", blurb: "Lá dentro o tiro para no ar e o passo leva um minuto.", cost: 30, cd: 8, clip: "bubbleCast", dur: 0.7, acts: [{ at: 0.5, k: "bubble", d: 4.5, r: 4.2, t: 5, m: 0.16 }, { at: 0.55, k: "arsenal", arm: "ponteiro", from: "alvo", d: 4.5, n: 14, r: 3.2, t: 1.4, v: 0.25, m: 0.08, size: 2 }] },
      { id: "cro2", name: "Retroceder", blurb: "Volta três segundos. A ferida também, e o relógio adianta seus dons.", cost: 40, cd: 13, clip: "rewindPose", dur: 0.7, acts: [{ at: 0.45, k: "rewind" }, { at: 0.48, k: "haste", heal: 0.3 }, { at: 0.5, k: "nova", r: 3.2, m: 0.9, st: "slow", t: 2, art: "clock" }] },
      { id: "croU", name: "Fim das Horas", blurb: "Tique. Os ponteiros param no ar. Taque.", cost: 82, cd: 30, clip: "timeStop", dur: 1.5, acts: [{ at: 0.3, k: "domain", motif: "relogio", r: 17, t: 6.5 }, { at: 0.5, k: "freeze", r: 13, t: 4, m: 1.4 }, { at: 0.56, k: "arsenal", arm: "ponteiro", from: "alvo", d: 6, n: 32, r: 6, t: 3, v: 0.35, m: 0.2, size: 3, then: [{ at: 0, k: "nova", r: 9, m: 4, st: "stun", t: 1.2, up: 1.6, art: "clock" }] }] },
    ],
  },
];

const D = (id: string, name: string, blurb: string, cd: number, clip: string, dur: number, acts: Act[], cost = 20): Dom => ({ id, name, blurb, cost, cd, clip, dur, acts });

/** O dom da alma: um só, sorteado, de qualquer classe. É o que faz dois guerreiros serem diferentes. */
export const SOUL_DOMS: Dom[] = [
  D("investida", "Investida", "Arrasta quem estiver no caminho até o fim da corrida.", 6.5, "rush", 0.5, [{ at: 0.1, k: "dash", d: 5.5, m: 1.2, v: 18, carry: true }]),
  D("arco", "Arco de Ferro", "O corte bate no chão e segue por ele.", 5.5, "wideCut", 0.56, [{ at: 0.44, k: "wave", d: 7, r: 1.4, m: 1.3, v: 14 }]),
  D("orbe", "Orbes Errantes", "Três rodam em volta de você antes de escolher alguém.", 6, "castPush", 0.52, [{ at: 0.42, k: "orbit", n: 3, r: 1.6, t: 2, m: 0.5, v: 4, shape: "orb", home: true, hue: 0xf3ead7 }], 18),
  D("raizes", "Raízes", "O chão segura as pernas ao redor.", 8, "castGround", 0.66, [{ at: 0.46, k: "spikes", r: 4.4, m: 0.6, st: "stun", t: 1.6, hue: 0x7fae5a }]),
  D("sismo", "Salto Sísmico", "Sobe pouco e desce em área.", 7, "quake", 0.8, [{ at: 0.12, k: "leap", d: 0, v: 7 }, { at: 0.68, k: "nova", r: 4.3, m: 1.3, st: "slow", t: 1.5, hue: 0xcbb894, look: "slam" }], 30),
  D("lamina", "Lâmina de Vento", "Corte longo, fino, rápido.", 4.8, "windBlade", 0.5, [{ at: 0.44, k: "bolt", m: 1.1, v: 22, shape: "crescent", pierce: true, r: 0.8, hue: 0xc4f0e0 }], 20),
  D("furia", "Fúria Curta", "Por uns segundos, tudo dói mais e anda mais.", 11, "warCry", 0.62, [{ at: 0.4, k: "buff", t: 5, dmg: 1.4, speed: 1.22, label: "Fúria" }], 30),
  D("muralha", "Muralha", "A pele vira pedra por um instante.", 11, "bulwark", 0.6, [{ at: 0.4, k: "shield", heal: 0.3, t: 6 }], 30),
  D("dreno", "Dreno", "Corta e toma um pouco de volta.", 7, "clawDrain", 0.58, [{ at: 0.44, k: "cut", r: 3.1, s: 0.1, m: 1.1, heal: 0.55, look: "claw", hue: 0xd04a5a }]),
  D("pulso", "Pulso", "Puxa o ar para dentro e devolve de uma vez.", 6.2, "burstOut", 0.56, [{ at: 0.14, k: "pull", r: 5, s: -1, m: 0.2, hue: 0xaad4ff }, { at: 0.5, k: "shove", r: 3.6, s: -1, m: 1, knock: 4, hue: 0xaad4ff }]),
  D("gancho", "Gancho de Cinza", "Prende neles e puxa você até lá.", 6, "hookPull", 0.6, [{ at: 0.4, k: "zip", to: "foe", r: 10, m: 0.9, v: 28, hue: 0x9a948c }, { at: 0.75, k: "cut", r: 2.8, s: 0, m: 0.6, look: "claw", hue: 0x9a948c }]),
  D("aparar", "Mão Aberta", "Um segundo de calma. O golpe que vier volta para o dono.", 8, "soulGuard", 0.9, [{ at: 0.05, k: "guard", t: 0.8, clip: "soulAnswer", then: [{ at: 0, k: "shove", r: 4, s: 0, m: 2.1, knock: 4, st: "stun", t: 1 }], hue: 0xe8dcc0 }], 18),
  D("cilada", "Cilada", "Um círculo no chão, com paciência.", 7, "soulTrap", 0.7, [{ at: 0.48, k: "trap", d: 1.6, r: 1.6, t: 16, shape: "star", hue: 0xd0a0ff, then: [{ at: 0, k: "nova", r: 2.8, m: 1.6, up: 2, st: "slow", hue: 0xd0a0ff }] }]),
  D("tufao", "Tufão", "Anda sozinho e junta quem não foi convidado.", 9, "soulTwister", 0.7, [{ at: 0.44, k: "vortex", d: 1.6, r: 2.8, v: 3.8, t: 2.6, m: 0.3, hue: 0xc4f0e0 }], 24),
  D("estrela", "Estrela Cadente", "Aponte. Espere. Pronto.", 8, "soulStar", 0.66, [{ at: 0.44, k: "meteor", d: 5, r: 3.2, m: 1.9, t: 0.7, v: 3, hue: 0xffd08a, st: "burn" }], 26),
  D("elo", "Elo de Dor", "Amarra até três. Bater em um basta.", 10, "soulLink", 0.7, [{ at: 0.44, k: "tether", r: 7, n: 3, t: 6, m: 0.4, hue: 0xff8ab0 }]),
  D("bencao", "Bênção Menor", "Fecha ferida. Não faz milagre.", 9, "blessing", 0.75, [{ at: 0.45, k: "heal", heal: 0.2 }], 30),
];

export function classById(id: ClassId): ClassDef {
  return CLASSES.find((c) => c.id === id) ?? CLASSES[0];
}

export function soulDomById(id: string): Dom {
  return SOUL_DOMS.find((d) => d.id === id) ?? SOUL_DOMS[0];
}

/** Os quatro botões: dois dons da classe, o dom da alma e a ult. */
export function domsOf(classId: ClassId, dom: string): Dom[] {
  const c = classById(classId);
  return [c.skills[0], c.skills[1], soulDomById(dom), c.skills[2]];
}
