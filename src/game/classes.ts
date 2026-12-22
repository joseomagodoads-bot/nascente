/**
 * As trinta classes. Cada uma tem arma, recurso, uma mecânica só dela, uma
 * sequência de golpes, dois dons e uma ult. Os golpes são listas de `Act`:
 * o que acontece em cada fração da animação. `combat.ts` aplica, `vfx.ts` desenha.
 */

export type ClassId =
  | "guerreiro" | "berserker" | "paladino" | "cavaleiroMorte" | "samurai" | "ninja" | "ladino" | "monge" | "lanceiro" | "duelista"
  | "gladiador" | "arqueiro" | "pistoleiro" | "engenheiro" | "domador" | "piromante" | "criomante" | "eletromante" | "arcanista" | "necromante"
  | "bruxo" | "hemomante" | "druida" | "xama" | "sacerdote" | "bardo" | "ceifador" | "runico" | "alquimista" | "cronomante";

export type StatusId = "burn" | "chill" | "stun" | "slow" | "poison" | "bleed" | "curse" | "fear" | "freeze";
export type Shape =
  | "orb" | "arrow" | "shard" | "crescent" | "axe" | "hammer" | "star" | "bullet" | "bone" | "note" | "flask" | "net" | "beast" | "blood" | "sword" | "spirit";
export type AllyId = "lobo" | "esqueleto" | "sombra" | "torreta" | "golem" | "totem" | "demonio";

export type ActKind =
  | "cut" | "nova" | "bolt" | "beam" | "dash" | "blink" | "leap" | "rain" | "zone" | "buff" | "heal" | "shield"
  | "pull" | "summon" | "execute" | "chain" | "rewind" | "freeze" | "vanish" | "pillar" | "spikes" | "command" | "reload";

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
};

export type ResourceDef = {
  name: string;
  color: string;
  start: number;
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
  stam: number[];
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
  res: ResourceDef;
  mech: { name: string; text: string; max: number };
  basic: Basic;
  skills: [Dom, Dom, Dom];
};

const mana = (regen = 7): ResourceDef => ({ name: "Mana", color: "#5b9be6", start: 100, regen, hit: 4, hurt: 0, kill: 6 });
const energia = (regen = 13): ResourceDef => ({ name: "Energia", color: "#e6d05b", start: 100, regen, hit: 5, hurt: 0, kill: 8 });
const furia = (): ResourceDef => ({ name: "Fúria", color: "#d8503c", start: 25, regen: 1.5, hit: 13, hurt: 12, kill: 10 });
const foco = (): ResourceDef => ({ name: "Foco", color: "#e08b3e", start: 60, regen: 5, hit: 11, hurt: 0, kill: 8 });
const fe = (): ResourceDef => ({ name: "Fé", color: "#f0cd6a", start: 70, regen: 5, hit: 9, hurt: 5, kill: 6 });
const almas = (): ResourceDef => ({ name: "Almas", color: "#74dba4", start: 50, regen: 3, hit: 7, hurt: 0, kill: 30 });

export const CLASSES: ClassDef[] = [
  {
    id: "guerreiro", name: "Guerreiro", role: "Linha de frente", school: "force", hue: 0xffd08a, hp: 1.15,
    blurb: "Escudo na frente, conta para acertar depois.",
    weapon: "sword", off: "shield", stance: "guard",
    outfit: { kit: "plate", main: 0x7d3b2e, second: 0x4a3a30, trim: 0xb9b4aa, head: "helm", pads: "big", extra: "banner" },
    res: furia(),
    mech: { name: "Guarda", text: "Golpes pela frente doem 30% menos e carregam a Guarda. Com 3 cargas, o próximo golpe atordoa e dói em dobro.", max: 3 },
    basic: { clips: ["slash", "reverse", "shieldBash"], durs: [0.52, 0.5, 0.62], mul: [1, 1.1, 1.5], stam: [11, 11, 15], range: 2.45, arc: 0.15 },
    skills: [
      { id: "gue1", name: "Carga de Escudo", blurb: "Corre atrás do escudo e atordoa quem parar na frente.", cost: 20, cd: 6, clip: "shieldCharge", dur: 0.6, acts: [{ at: 0.12, k: "dash", d: 5, m: 0.8, st: "stun", t: 1 }, { at: 0.55, k: "nova", r: 2.4, m: 0.7, st: "stun", t: 1 }] },
      { id: "gue2", name: "Giro de Aço", blurb: "Duas voltas completas com a lâmina aberta.", cost: 30, cd: 7, clip: "whirl", dur: 0.95, acts: [{ at: 0.3, k: "cut", r: 3, s: -1, m: 0.9, look: "spin" }, { at: 0.62, k: "cut", r: 3.2, s: -1, m: 1, look: "spin" }] },
      { id: "gueU", name: "Estandarte de Guerra", blurb: "Finca a bandeira. Perto dela você bate mais e fecha feridas.", cost: 50, cd: 24, clip: "banner", dur: 1.25, acts: [{ at: 0.45, k: "nova", r: 5.5, m: 2.6, st: "stun", t: 1.4 }, { at: 0.47, k: "zone", r: 5.5, t: 9, m: 0.14, heal: 0.02 }, { at: 0.5, k: "buff", t: 9, dmg: 1.4, dr: 0.25, label: "Estandarte" }] },
    ],
  },
  {
    id: "berserker", name: "Berserker", role: "Linha de frente", school: "force", hue: 0xff5a3a, hp: 1.12,
    blurb: "Quanto mais perto do fim, mais perigoso.",
    weapon: "greataxe", off: "none", stance: "heavy",
    outfit: { kit: "fur", main: 0x5a3324, second: 0x2f2520, trim: 0x9a8060, head: "horned", pads: "fur", extra: "skulls" },
    res: furia(),
    mech: { name: "Sede de Sangue", text: "O dano cresce com a vida que falta, até 80% a mais.", max: 0 },
    basic: { clips: ["heavySweep", "heavyBack", "heavyChop"], durs: [0.68, 0.64, 0.82], mul: [1.35, 1.35, 2.1], stam: [15, 15, 21], range: 2.9, arc: -0.05 },
    skills: [
      { id: "ber1", name: "Machado Arremessado", blurb: "Vai girando, atravessa e volta para a mão.", cost: 25, cd: 5, clip: "axeThrow", dur: 0.62, acts: [{ at: 0.45, k: "bolt", m: 1.5, v: 15, shape: "axe", pierce: true, t: 0.7, st: "bleed" }] },
      { id: "ber2", name: "Salto Brutal", blurb: "Sobe alto e desce com o machado primeiro.", cost: 30, cd: 7.5, clip: "leapSmash", dur: 0.9, acts: [{ at: 0.18, k: "leap", d: 5, v: 8.5 }, { at: 0.72, k: "nova", r: 3.6, m: 1.8, st: "stun", t: 0.7, look: "slam" }] },
      { id: "berU", name: "Carnificina", blurb: "Um rugido que espanta. Depois, só sangue, e parte dele volta.", cost: 45, cd: 25, clip: "berserkRoar", dur: 1.3, acts: [{ at: 0.35, k: "nova", r: 6, m: 1.6, st: "fear", t: 2.2 }, { at: 0.5, k: "buff", t: 9, dmg: 1.55, speed: 1.3, heal: 0.18, grow: 1.14, label: "Carnificina" }] },
    ],
  },
  {
    id: "paladino", name: "Paladino", role: "Linha de frente", school: "force", hue: 0xffe08a, hp: 1.14,
    blurb: "Reza batendo.",
    weapon: "hammer", off: "tower", stance: "guard",
    outfit: { kit: "plate", main: 0xe4d9c0, second: 0x8a6a3a, trim: 0xd9b04a, head: "winged", pads: "big", extra: "beads" },
    res: fe(),
    mech: { name: "Selos", text: "Cada golpe grava um selo. O próximo dom gasta todos: 20% mais forte e 4% de cura por selo.", max: 3 },
    basic: { clips: ["hammerSide", "hammerBack", "hammerDown"], durs: [0.6, 0.56, 0.74], mul: [1.1, 1.15, 1.7], stam: [12, 12, 17], range: 2.45, arc: 0.1 },
    skills: [
      { id: "pal1", name: "Martelo da Luz", blurb: "Um martelo dourado que persegue e atordoa.", cost: 25, cd: 5.5, clip: "holyThrow", dur: 0.6, acts: [{ at: 0.44, k: "bolt", m: 1.5, v: 14, shape: "hammer", home: true, st: "stun", t: 1.1 }] },
      { id: "pal2", name: "Consagração", blurb: "O chão vira altar: queima a cria, cura você.", cost: 35, cd: 10, clip: "consecrate", dur: 0.85, acts: [{ at: 0.48, k: "zone", r: 3.8, t: 6, m: 0.32, heal: 0.03 }] },
      { id: "palU", name: "Julgamento", blurb: "A coluna de luz cai onde o martelo aponta.", cost: 60, cd: 25, clip: "judgment", dur: 1.4, acts: [{ at: 0.55, k: "pillar", d: 4, r: 4.4, m: 4.4, st: "stun", t: 2 }, { at: 0.6, k: "heal", heal: 0.3 }] },
    ],
  },
  {
    id: "cavaleiroMorte", name: "Cavaleiro da Morte", role: "Linha de frente", school: "force", hue: 0x7ad8c0, hp: 1.1,
    blurb: "O juramento não acabou com o enterro.",
    weapon: "greatsword", off: "none", stance: "heavy",
    outfit: { kit: "plate", main: 0x2c3440, second: 0x1c1e26, trim: 0x6a8a90, head: "greathelm", pads: "spiked", extra: "skulls" },
    res: { name: "Runas", color: "#7ad8c0", start: 100, regen: 9, hit: 4, hurt: 4, kill: 12 },
    mech: { name: "Praga", text: "Quem morre envenenado estoura e passa a praga para quem estiver perto.", max: 0 },
    basic: { clips: ["greatSweep", "greatRise", "greatFall"], durs: [0.66, 0.62, 0.8], mul: [1.3, 1.3, 1.9], stam: [14, 14, 19], range: 2.85, arc: 0 },
    skills: [
      { id: "cav1", name: "Garra do Túmulo", blurb: "Puxa todo mundo para o alcance da espada.", cost: 33, cd: 7, clip: "graspPull", dur: 0.7, acts: [{ at: 0.38, k: "pull", r: 8, s: 0.35, m: 0.5 }, { at: 0.72, k: "cut", r: 3.2, s: -0.1, m: 1, st: "chill" }] },
      { id: "cav2", name: "Corte da Praga", blurb: "Meia-lua podre. O veneno continua o serviço.", cost: 33, cd: 6, clip: "plagueCut", dur: 0.7, acts: [{ at: 0.46, k: "cut", r: 3.7, s: -0.1, m: 1.1, st: "poison", hue: 0x9ad04a }, { at: 0.5, k: "zone", d: 1.8, r: 2.4, t: 4, m: 0.2, hue: 0x9ad04a }] },
      { id: "cavU", name: "Exército dos Mortos", blurb: "O chão devolve três soldados.", cost: 66, cd: 28, clip: "raiseDead", dur: 1.4, acts: [{ at: 0.45, k: "nova", r: 5, m: 2.2, st: "poison" }, { at: 0.5, k: "summon", ally: "esqueleto", n: 3, t: 16 }] },
    ],
  },
  {
    id: "samurai", name: "Samurai", role: "Lâmina", school: "force", hue: 0xffc4d0, hp: 1,
    blurb: "Um corte só, se for o certo.",
    weapon: "katana", off: "none", stance: "katana",
    outfit: { kit: "mail", main: 0x3a2f44, second: 0x8a2a32, trim: 0xc8a45a, head: "kabuto", pads: "small", extra: "sheath" },
    res: foco(),
    mech: { name: "Sen", text: "Cada golpe da sequência acende um Sen. Com os três acesos, o próximo dom acerta em dobro.", max: 3 },
    basic: { clips: ["katanaDraw", "katanaRise", "katanaCross"], durs: [0.44, 0.42, 0.56], mul: [0.95, 0.95, 1.45], stam: [9, 9, 14], range: 2.75, arc: 0.1 },
    skills: [
      { id: "sam1", name: "Iaijutsu", blurb: "Quando a bainha estala, já passou.", cost: 25, cd: 5, clip: "iaido", dur: 0.66, acts: [{ at: 0.42, k: "dash", d: 6, m: 1.7, v: 38 }] },
      { id: "sam2", name: "Lua Crescente", blurb: "O corte sai da lâmina e segue sozinho.", cost: 25, cd: 5.5, clip: "moonWave", dur: 0.58, acts: [{ at: 0.45, k: "bolt", m: 1.4, v: 19, shape: "crescent", pierce: true, r: 1 }] },
      { id: "samU", name: "Mil Pétalas", blurb: "Seis cortes no mesmo suspiro, e o último separa.", cost: 55, cd: 23, clip: "thousandCuts", dur: 1.7, acts: [{ at: 0.2, k: "cut", r: 4.6, s: -1, m: 0.5, look: "cross" }, { at: 0.28, k: "cut", r: 4.6, s: -1, m: 0.5, look: "cross" }, { at: 0.36, k: "cut", r: 4.6, s: -1, m: 0.5, look: "cross" }, { at: 0.44, k: "cut", r: 4.6, s: -1, m: 0.5, look: "cross" }, { at: 0.52, k: "cut", r: 4.6, s: -1, m: 0.5, look: "cross" }, { at: 0.82, k: "nova", r: 5.4, m: 2.4, st: "bleed" }] },
    ],
  },
  {
    id: "ninja", name: "Ninja", role: "Lâmina", school: "force", hue: 0xb48aff, hp: 0.92,
    blurb: "Você viu o segundo. O primeiro já foi.",
    weapon: "ninjato", off: "twin", stance: "low",
    outfit: { kit: "wrap", main: 0x23242e, second: 0x3c3f52, trim: 0x8a5ad0, head: "mask", pads: "none", extra: "scrolls" },
    res: energia(),
    mech: { name: "Selos de Mão", text: "Usar um dom diferente do anterior faz um selo. Com 3, o próximo dom solta uma explosão de sombra.", max: 3 },
    basic: { clips: ["twinA", "twinB", "twinC", "twinSpin"], durs: [0.32, 0.32, 0.36, 0.5], mul: [0.66, 0.66, 0.8, 1.3], stam: [6, 6, 7, 11], range: 2.2, arc: 0.1 },
    skills: [
      { id: "nin1", name: "Leque de Estrelas", blurb: "Cinco estrelas de ferro abertas na mão.", cost: 25, cd: 4.5, clip: "shurikenFan", dur: 0.5, acts: [{ at: 0.42, k: "bolt", n: 5, s: 0.16, m: 0.5, v: 21, shape: "star" }] },
      { id: "nin2", name: "Troca de Sombras", blurb: "Some daqui, aparece atrás dele.", cost: 30, cd: 6, clip: "shadowSwap", dur: 0.55, acts: [{ at: 0.25, k: "blink", d: 7 }, { at: 0.5, k: "cut", r: 2.8, s: -0.2, m: 1.7, look: "cross", st: "bleed" }] },
      { id: "ninU", name: "Dança das Sombras", blurb: "Faz os selos e se divide em três.", cost: 55, cd: 26, clip: "handSeals", dur: 1.3, acts: [{ at: 0.6, k: "vanish", t: 1.6 }, { at: 0.62, k: "nova", r: 4.5, m: 1.6, st: "slow", t: 2 }, { at: 0.64, k: "summon", ally: "sombra", n: 3, t: 12 }] },
    ],
  },
  {
    id: "ladino", name: "Ladino", role: "Lâmina", school: "force", hue: 0x9ad46a, hp: 0.92,
    blurb: "Honra é para quem chega de frente.",
    weapon: "dagger", off: "twin", stance: "low",
    outfit: { kit: "leather", main: 0x3a3a2c, second: 0x2a241c, trim: 0x7a8a4a, head: "hood", pads: "small", extra: "potions" },
    res: energia(),
    mech: { name: "Pontos de Abertura", text: "Golpes juntam até 5 pontos, 2 pelas costas. O próximo dom gasta tudo e ganha 22% por ponto.", max: 5 },
    basic: { clips: ["stabR", "stabL", "crossCut", "backflipCut"], durs: [0.3, 0.3, 0.36, 0.54], mul: [0.66, 0.66, 0.9, 1.25], stam: [6, 6, 8, 11], range: 2.15, arc: 0.2 },
    skills: [
      { id: "lad1", name: "Lâmina Venenosa", blurb: "Dois cortes rápidos e um veneno sem pressa.", cost: 25, cd: 4.5, clip: "venomCombo", dur: 0.56, acts: [{ at: 0.32, k: "cut", r: 2.5, s: 0.1, m: 0.7, st: "poison" }, { at: 0.6, k: "cut", r: 2.6, s: 0.1, m: 0.9, st: "poison", look: "cross" }] },
      { id: "lad2", name: "Cortina de Fumaça", blurb: "Eles perdem você de vista. Você não perde ninguém.", cost: 30, cd: 11, clip: "smokeBomb", dur: 0.55, acts: [{ at: 0.42, k: "vanish", t: 3 }, { at: 0.44, k: "zone", r: 3.6, t: 4, m: 0.05, st: "slow", hue: 0x8a8f94 }] },
      { id: "ladU", name: "Golpe de Misericórdia", blurb: "Surge nas costas. Quem está mal, termina ali.", cost: 50, cd: 20, clip: "assassinate", dur: 1, acts: [{ at: 0.24, k: "blink", d: 9 }, { at: 0.52, k: "execute", r: 3.4, m: 4.2, look: "thrust" }] },
    ],
  },
  {
    id: "monge", name: "Monge", role: "Lâmina", school: "force", hue: 0x7ae0d0, hp: 1.04,
    blurb: "A arma já veio com ele.",
    weapon: "fist", off: "none", stance: "fists",
    outfit: { kit: "wrap", main: 0xb8652a, second: 0x5a2a1c, trim: 0xe0b050, head: "band", pads: "none", extra: "beads" },
    res: { name: "Chi", color: "#7ae0d0", start: 50, regen: 5, hit: 9, hurt: 4, kill: 6 },
    mech: { name: "Fluxo", text: "Cada acerto seguido deixa você 7% mais rápido, até 6 vezes. Parar esfria.", max: 6 },
    basic: { clips: ["jab", "cross", "hook", "roundhouse", "palmBlast"], durs: [0.28, 0.28, 0.34, 0.46, 0.52], mul: [0.6, 0.65, 0.8, 1.1, 1.5], stam: [5, 5, 6, 9, 11], range: 2.05, arc: 0.15, look: "thrust" },
    skills: [
      { id: "mon1", name: "Palma do Vento", blurb: "O ar chega antes da mão e joga longe.", cost: 25, cd: 4.5, clip: "windPalm", dur: 0.52, acts: [{ at: 0.44, k: "beam", r: 6, m: 1.4, knock: 3.4 }] },
      { id: "mon2", name: "Chute do Dragão", blurb: "Três voltas no ar, um chute em cada.", cost: 30, cd: 6.5, clip: "tornadoKick", dur: 0.95, acts: [{ at: 0.14, k: "dash", d: 4, v: 9, m: 0 }, { at: 0.28, k: "cut", r: 2.7, s: -1, m: 0.65, look: "spin" }, { at: 0.5, k: "cut", r: 2.7, s: -1, m: 0.65, look: "spin" }, { at: 0.72, k: "cut", r: 2.9, s: -1, m: 0.8, look: "spin", st: "stun", t: 0.7 }] },
      { id: "monU", name: "Cem Punhos", blurb: "Conte até cem. Ele não vai conseguir.", cost: 60, cd: 22, clip: "hundredFists", dur: 1.9, acts: [...[0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58].map((at): Act => ({ at, k: "cut", r: 3.2, s: 0.2, m: 0.36, look: "thrust" })), { at: 0.8, k: "beam", r: 8, m: 2.2, knock: 6, st: "stun", t: 1.2 }] },
    ],
  },
  {
    id: "lanceiro", name: "Lanceiro Dragão", role: "Lâmina", school: "force", hue: 0x6aa8ff, hp: 1.05,
    blurb: "Mora a um salto de distância.",
    weapon: "lance", off: "none", stance: "pole",
    outfit: { kit: "mail", main: 0x2c4a72, second: 0x1e2a40, trim: 0xa8b8d0, head: "winged", pads: "spiked", extra: "banner" },
    res: foco(),
    mech: { name: "Ponta da Lança", text: "Acertar com a ponta, longe do corpo, causa 50% mais dano. Cair do ar também conta.", max: 0 },
    basic: { clips: ["lanceThrust", "lanceSweep", "lanceDouble"], durs: [0.5, 0.56, 0.66], mul: [1.05, 1.1, 1.6], stam: [10, 11, 16], range: 3.5, arc: 0.62, look: "thrust" },
    skills: [
      { id: "lan1", name: "Estocada Longa", blurb: "Atravessa a fila inteira.", cost: 25, cd: 5, clip: "piercing", dur: 0.6, acts: [{ at: 0.44, k: "beam", r: 6.5, m: 1.6, st: "bleed" }] },
      { id: "lan2", name: "Salto do Dragão", blurb: "Some para cima, volta com o peso todo.", cost: 30, cd: 7, clip: "dragonJump", dur: 1, acts: [{ at: 0.2, k: "leap", d: 6.5, v: 10.5 }, { at: 0.76, k: "nova", r: 3.2, m: 2, look: "slam" }] },
      { id: "lanU", name: "Queda do Dragão", blurb: "Ele sobe. O que desce é outra coisa.", cost: 55, cd: 24, clip: "dragonDive", dur: 1.7, acts: [{ at: 0.18, k: "leap", d: 5, v: 14 }, { at: 0.74, k: "pillar", r: 5.6, m: 4, st: "burn" }, { at: 0.78, k: "spikes", r: 6, m: 0.8, hue: 0x6aa8ff }] },
    ],
  },
  {
    id: "duelista", name: "Duelista", role: "Lâmina", school: "force", hue: 0xffe6a0, hp: 0.95,
    blurb: "Educado até a terceira estocada.",
    weapon: "rapier", off: "none", stance: "fence",
    outfit: { kit: "coat", main: 0x6a2238, second: 0xd8ccb4, trim: 0xd9b04a, head: "tricorn", pads: "none", extra: "sheath" },
    res: energia(11),
    mech: { name: "Riposte", text: "Escapar de um golpe rolando garante um acerto crítico triplo nos próximos 3 segundos.", max: 1 },
    basic: { clips: ["fenceThrust", "fenceRiposte", "fenceFlick", "fenceLunge"], durs: [0.34, 0.34, 0.36, 0.52], mul: [0.75, 0.75, 0.8, 1.4], stam: [7, 7, 7, 12], range: 2.85, arc: 0.55, look: "thrust" },
    skills: [
      { id: "due1", name: "Tripla", blurb: "Alto, baixo, coração.", cost: 25, cd: 4.5, clip: "tripleThrust", dur: 0.7, acts: [{ at: 0.24, k: "cut", r: 3.2, s: 0.5, m: 0.55, look: "thrust" }, { at: 0.44, k: "cut", r: 3.2, s: 0.5, m: 0.55, look: "thrust" }, { at: 0.64, k: "cut", r: 3.5, s: 0.5, m: 0.8, look: "thrust", st: "bleed" }] },
      { id: "due2", name: "Balestra", blurb: "Recua um passo só para voltar mais forte.", cost: 25, cd: 6, clip: "balestra", dur: 0.8, acts: [{ at: 0.05, k: "dash", d: -2.4, m: 0, v: 14 }, { at: 0.5, k: "dash", d: 5.5, m: 1.7, v: 30 }] },
      { id: "dueU", name: "Flor de Aço", blurb: "Oito pétalas ao redor, e a reverência no fim.", cost: 50, cd: 21, clip: "steelFlower", dur: 1.8, acts: [...[0.14, 0.21, 0.28, 0.35, 0.42, 0.49, 0.56].map((at): Act => ({ at, k: "cut", r: 4, s: -1, m: 0.42, look: "thrust" })), { at: 0.72, k: "nova", r: 4.8, m: 1.8, st: "bleed" }] },
    ],
  },
  {
    id: "gladiador", name: "Gladiador", role: "Linha de frente", school: "force", hue: 0xffb050, hp: 1.12,
    blurb: "Sem plateia, inventa uma.",
    weapon: "trident", off: "net", stance: "pole",
    outfit: { kit: "leather", main: 0x8a5a30, second: 0x4a2a1c, trim: 0xd0a050, head: "greathelm", pads: "spiked", extra: "none" },
    res: furia(),
    mech: { name: "Plateia", text: "Cada acerto sem apanhar soma 5% de dano, até 10 vezes. Levar um golpe tira metade.", max: 10 },
    basic: { clips: ["lanceThrust", "tridentTwirl", "tridentSlam"], durs: [0.5, 0.6, 0.72], mul: [1.05, 1.2, 1.7], stam: [10, 12, 17], range: 3, arc: 0.3 },
    skills: [
      { id: "gla1", name: "Rede", blurb: "Prende quem ela cobrir.", cost: 20, cd: 7, clip: "netThrow", dur: 0.6, acts: [{ at: 0.46, k: "bolt", m: 0.5, v: 14, shape: "net", boom: 2.6, st: "stun", t: 2.2 }] },
      { id: "gla2", name: "Tridente Lançado", blurb: "Vai reto, atravessa e a plateia grita.", cost: 25, cd: 5, clip: "javelin", dur: 0.62, acts: [{ at: 0.46, k: "bolt", m: 1.7, v: 24, shape: "arrow", pierce: true, r: 0.7 }] },
      { id: "glaU", name: "Arena", blurb: "Ergue o círculo. Ninguém sai, e você é a atração.", cost: 50, cd: 26, clip: "arenaCall", dur: 1.4, acts: [{ at: 0.4, k: "pull", r: 9, s: -1, m: 0.6 }, { at: 0.55, k: "zone", r: 6.2, t: 9, m: 0.24, st: "slow" }, { at: 0.56, k: "buff", t: 9, dmg: 1.45, speed: 1.15, label: "Arena" }] },
    ],
  },
  {
    id: "arqueiro", name: "Arqueiro", role: "Distância", school: "force", hue: 0xb8e08a, hp: 0.92,
    blurb: "A paciência tem ponta.",
    weapon: "bow", off: "none", stance: "bow",
    outfit: { kit: "leather", main: 0x3f5a3a, second: 0x5a4028, trim: 0xb89a5a, head: "hood", pads: "small", extra: "quiver" },
    res: foco(),
    mech: { name: "Mira Firme", text: "Ficar parado por meio segundo carrega a flecha: 80% mais dano e ela atravessa.", max: 1 },
    basic: { clips: ["bowShot", "bowQuick"], durs: [0.58, 0.46], mul: [1.05, 0.95], stam: [7, 7], range: 13, arc: 0.8, shot: { shape: "arrow", speed: 24 } },
    skills: [
      { id: "arq1", name: "Flecha Explosiva", blurb: "A ponta tem opinião própria.", cost: 25, cd: 5.5, clip: "bowHigh", dur: 0.68, acts: [{ at: 0.5, k: "bolt", m: 1.5, v: 22, shape: "arrow", boom: 2.8, st: "burn", hue: 0xffa050 }] },
      { id: "arq2", name: "Salto e Leque", blurb: "Pula para trás soltando três flechas.", cost: 25, cd: 6, clip: "bowBackflip", dur: 0.72, acts: [{ at: 0.1, k: "leap", d: -4.2, v: 6.5 }, { at: 0.5, k: "bolt", n: 3, s: 0.15, m: 0.7, v: 23, shape: "arrow" }] },
      { id: "arqU", name: "Chuva de Flechas", blurb: "Uma flecha para o céu. Voltam muitas.", cost: 55, cd: 23, clip: "arrowRain", dur: 1.2, acts: [{ at: 0.5, k: "rain", d: 6, r: 4.6, n: 22, m: 0.42, t: 2.4, shape: "arrow", st: "slow" }] },
    ],
  },
  {
    id: "pistoleiro", name: "Pistoleiro", role: "Distância", school: "force", hue: 0xffcf7a, hp: 0.94,
    blurb: "Seis opiniões por pistola.",
    weapon: "pistol", off: "twin", stance: "guns",
    outfit: { kit: "coat", main: 0x4a3a2c, second: 0x7a2a22, trim: 0xc9a24a, head: "tricorn", pads: "none", extra: "gears" },
    res: energia(12),
    mech: { name: "Tambor", text: "Seis balas. A última dói em triplo. Rolar recarrega na hora.", max: 6 },
    basic: { clips: ["gunR", "gunL"], durs: [0.3, 0.3], mul: [0.62, 0.62], stam: [3, 3], range: 11, arc: 0.8, shot: { shape: "bullet", speed: 34 } },
    skills: [
      { id: "pis1", name: "Rajada em Leque", blurb: "Bate no cão até o tambor acabar.", cost: 30, cd: 5.5, clip: "gunFan", dur: 0.62, acts: [{ at: 0.3, k: "bolt", n: 3, s: 0.14, m: 0.42, v: 32, shape: "bullet" }, { at: 0.46, k: "bolt", n: 4, s: 0.14, m: 0.42, v: 32, shape: "bullet" }, { at: 0.6, k: "reload" }] },
      { id: "pis2", name: "Ricochete", blurb: "Uma bala, quatro donos.", cost: 25, cd: 5, clip: "gunTrick", dur: 0.6, acts: [{ at: 0.44, k: "chain", n: 4, r: 10, m: 1.1 }] },
      { id: "pisU", name: "Meio-Dia", blurb: "O relógio bate. Todo mundo que ele olhou cai.", cost: 55, cd: 23, clip: "highNoon", dur: 1.9, acts: [{ at: 0.1, k: "zone", r: 9, t: 1.1, m: 0, st: "slow" }, ...[0.44, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.86].map((at): Act => ({ at, k: "bolt", m: 0.62, v: 38, shape: "bullet", home: true })), { at: 0.9, k: "reload" }] },
    ],
  },
  {
    id: "engenheiro", name: "Engenheiro", role: "Distância", school: "force", hue: 0xffa84a, hp: 1.02,
    blurb: "Se não resolveu, faltou parafuso.",
    weapon: "wrench", off: "none", stance: "casual",
    outfit: { kit: "coat", main: 0x8a6230, second: 0x3a3a40, trim: 0xc87a3a, head: "goggles", pads: "small", extra: "tank" },
    res: { name: "Sucata", color: "#d0a060", start: 60, regen: 4, hit: 8, hurt: 0, kill: 18 },
    mech: { name: "Oficina", text: "Perto de uma máquina sua, você recebe 25% menos dano e junta sucata em dobro.", max: 0 },
    basic: { clips: ["wrenchSwing", "wrenchUpper", "rivetShot"], durs: [0.5, 0.48, 0.56], mul: [1, 1.05, 1.5], stam: [9, 9, 12], range: 2.4, arc: 0.1 },
    skills: [
      { id: "eng1", name: "Torreta", blurb: "Bate duas vezes e ela já sai atirando.", cost: 35, cd: 9, clip: "buildTurret", dur: 0.9, acts: [{ at: 0.6, k: "summon", ally: "torreta", n: 1, t: 14 }] },
      { id: "eng2", name: "Granada de Pressão", blurb: "Quica, apita, some com a vizinhança.", cost: 25, cd: 5, clip: "lob", dur: 0.55, acts: [{ at: 0.46, k: "bolt", m: 1.6, v: 13, shape: "flask", boom: 3, st: "burn", knock: 2 }] },
      { id: "engU", name: "Golem de Guerra", blurb: "A obra-prima. Pesa duas toneladas e obedece.", cost: 60, cd: 30, clip: "golemCall", dur: 1.4, acts: [{ at: 0.5, k: "pillar", d: 2.5, r: 4, m: 2, st: "stun", t: 1.2 }, { at: 0.55, k: "summon", ally: "golem", n: 1, t: 20 }] },
    ],
  },
  {
    id: "domador", name: "Domador", role: "Distância", school: "force", hue: 0xd8a45a, hp: 1.04,
    blurb: "Nunca caça sozinho.",
    weapon: "whip", off: "none", stance: "casual",
    outfit: { kit: "fur", main: 0x6a4a2c, second: 0x3a4a2a, trim: 0xc0a878, head: "hat", pads: "fur", extra: "beads" },
    res: foco(),
    mech: { name: "Vínculo", text: "Um lobo anda sempre com você e volta 10 segundos depois de cair. Juntos no mesmo alvo, batem 25% mais.", max: 0 },
    basic: { clips: ["whipCrack", "whipBack", "whipSpin"], durs: [0.5, 0.48, 0.62], mul: [0.95, 0.95, 1.4], stam: [8, 8, 12], range: 4, arc: 0.3 },
    skills: [
      { id: "dom1", name: "Laço", blurb: "O chicote agarra e traz.", cost: 25, cd: 5.5, clip: "whipPull", dur: 0.62, acts: [{ at: 0.36, k: "beam", r: 7.5, m: 0.6 }, { at: 0.44, k: "pull", r: 8, s: 0.7, m: 0.7, st: "slow", t: 2 }] },
      { id: "dom2", name: "Ao Ataque", blurb: "Um assobio e o lobo salta no pescoço certo.", cost: 25, cd: 7, clip: "whistle", dur: 0.6, acts: [{ at: 0.4, k: "command", m: 1.8, heal: 0.4 }] },
      { id: "domU", name: "Estouro da Manada", blurb: "O chão treme antes de você ver o motivo.", cost: 55, cd: 24, clip: "stampede", dur: 1.5, acts: [0.34, 0.44, 0.54, 0.64].map((at, i): Act => ({ at, k: "bolt", n: 3, s: 0.2 - i * 0.02, m: 0.5, v: 15, shape: "beast", pierce: true, knock: 2, r: 0.8 })) },
    ],
  },
  {
    id: "piromante", name: "Piromante", role: "Magia", school: "magic", hue: 0xff7a2a, hp: 0.9,
    blurb: "Primeiro acende. Depois explica.",
    weapon: "staffFire", off: "none", stance: "staff",
    outfit: { kit: "robe", main: 0x7a2418, second: 0x2c1a18, trim: 0xf0a040, head: "hood", pads: "small", extra: "beads" },
    res: mana(),
    mech: { name: "Combustão", text: "Fogo em cima de fogo acumula. A terceira queimadura no mesmo alvo explode.", max: 0 },
    basic: { clips: ["staffFlick", "staffThrust"], durs: [0.5, 0.5], mul: [0.95, 1.05], stam: [5, 5], range: 10, arc: 0.7, shot: { shape: "orb", speed: 16, st: "burn" } },
    skills: [
      { id: "pir1", name: "Bola de Fogo", blurb: "Clássica por um motivo.", cost: 25, cd: 4.5, clip: "fireball", dur: 0.66, acts: [{ at: 0.52, k: "bolt", m: 1.6, v: 15, shape: "orb", r: 0.7, boom: 3, st: "burn" }] },
      { id: "pir2", name: "Anel de Chamas", blurb: "Bate o cajado e o fogo corre para fora.", cost: 30, cd: 7, clip: "groundStaff", dur: 0.72, acts: [{ at: 0.46, k: "nova", r: 4.4, m: 1.2, st: "burn" }, { at: 0.5, k: "zone", r: 3, t: 3.5, m: 0.2, st: "burn" }] },
      { id: "pirU", name: "Meteoro", blurb: "Olhe para cima. Não, corra.", cost: 65, cd: 25, clip: "meteorCall", dur: 1.6, acts: [{ at: 0.55, k: "rain", d: 6, r: 4.2, n: 7, m: 1.05, t: 2, shape: "orb", boom: 2.6, st: "burn" }] },
    ],
  },
  {
    id: "criomante", name: "Criomante", role: "Magia", school: "magic", hue: 0x9ae4ff, hp: 0.92,
    blurb: "Não tem pressa. Nada mais tem.",
    weapon: "staffIce", off: "none", stance: "staff",
    outfit: { kit: "robe", main: 0x3a6a92, second: 0xd8e6f0, trim: 0x9ae4ff, head: "circlet", pads: "spiked", extra: "none" },
    res: mana(),
    mech: { name: "Gelo Frágil", text: "O frio acumula. No terceiro toque o alvo congela, e gelado ele sofre 80% mais dano.", max: 0 },
    basic: { clips: ["staffSweep", "staffFlick"], durs: [0.52, 0.5], mul: [0.9, 0.9], stam: [5, 5], range: 10, arc: 0.7, shot: { shape: "shard", speed: 18, st: "chill" } },
    skills: [
      { id: "cri1", name: "Lança de Gelo", blurb: "Atravessa o primeiro e cumprimenta o segundo.", cost: 25, cd: 4.5, clip: "iceLance", dur: 0.6, acts: [{ at: 0.48, k: "bolt", m: 1.5, v: 22, shape: "shard", r: 0.6, pierce: true, st: "chill" }] },
      { id: "cri2", name: "Jardim de Geada", blurb: "Espinhos brotam do chão em volta.", cost: 30, cd: 7.5, clip: "frostBloom", dur: 0.8, acts: [{ at: 0.46, k: "spikes", r: 4.4, m: 1.2, st: "freeze", t: 1.6 }] },
      { id: "criU", name: "Nevasca", blurb: "O inverno inteiro, em oito passos.", cost: 65, cd: 26, clip: "blizzard", dur: 1.5, acts: [{ at: 0.42, k: "zone", r: 6.4, t: 7, m: 0.42, st: "chill", follow: true }, { at: 0.46, k: "rain", d: 0, r: 5.6, n: 20, m: 0.24, t: 6, shape: "shard", follow: true, st: "chill" }] },
    ],
  },
  {
    id: "eletromante", name: "Eletromante", role: "Magia", school: "magic", hue: 0xaab4ff, hp: 0.9,
    blurb: "Aponta para um. Pega em três.",
    weapon: "staffBolt", off: "orb", stance: "staff",
    outfit: { kit: "robe", main: 0x3a3478, second: 0x1e1c38, trim: 0xe8e070, head: "goggles", pads: "small", extra: "gears" },
    res: mana(),
    mech: { name: "Carga", text: "A cada 5 acertos cai um raio de graça no alvo.", max: 5 },
    basic: { clips: ["sparkPoint", "sparkBack"], durs: [0.44, 0.44], mul: [0.72, 0.78], stam: [5, 5], range: 9, arc: 0.6, shot: { shape: "spirit", speed: 0, n: 2 } },
    skills: [
      { id: "ele1", name: "Corrente", blurb: "O raio escolhe o caminho.", cost: 25, cd: 4.5, clip: "chainCast", dur: 0.58, acts: [{ at: 0.45, k: "chain", n: 5, r: 10, m: 1.2, st: "stun", t: 0.35 }] },
      { id: "ele2", name: "Passo do Trovão", blurb: "Você chega. O barulho chega depois.", cost: 30, cd: 6.5, clip: "thunderStep", dur: 0.6, acts: [{ at: 0.2, k: "nova", r: 2.6, m: 0.6, st: "stun", t: 0.5 }, { at: 0.24, k: "blink", d: 6.5 }, { at: 0.5, k: "nova", r: 3.4, m: 1.1, st: "stun", t: 0.8 }] },
      { id: "eleU", name: "Tempestade Viva", blurb: "Levanta do chão e deixa o céu escolher.", cost: 65, cd: 25, clip: "stormLevitate", dur: 2, acts: [...[0.3, 0.38, 0.46, 0.54, 0.62, 0.7].map((at): Act => ({ at, k: "chain", n: 3, r: 11, m: 0.5 })), { at: 0.84, k: "pillar", d: 0, r: 6.2, m: 2, st: "stun", t: 1.4 }] },
    ],
  },
  {
    id: "arcanista", name: "Arcanista", role: "Magia", school: "magic", hue: 0xd88aff, hp: 0.9,
    blurb: "Leu o aviso. Leu também o que estava depois.",
    weapon: "wand", off: "tome", stance: "tome",
    outfit: { kit: "robe", main: 0x54307a, second: 0x241a38, trim: 0xe0c060, head: "hat", pads: "none", extra: "book" },
    res: mana(8),
    mech: { name: "Sobrecarga", text: "Dons em sequência ficam 20% mais fortes e mais caros, até 4 vezes. Cinco segundos sem usar zeram.", max: 4 },
    basic: { clips: ["wandFlick", "wandSwirl"], durs: [0.42, 0.44], mul: [0.8, 0.85], stam: [4, 4], range: 10, arc: 0.7, shot: { shape: "spirit", speed: 17 } },
    skills: [
      { id: "arc1", name: "Mísseis Arcanos", blurb: "Cinco, e todos sabem o endereço.", cost: 25, cd: 4.5, clip: "missiles", dur: 0.66, acts: [0.3, 0.38, 0.46, 0.54, 0.62].map((at, i): Act => ({ at, k: "bolt", m: 0.4, v: 15, s: (i - 2) * 0.35, shape: "spirit", home: true })) },
      { id: "arc2", name: "Singularidade", blurb: "Um ponto escuro que puxa a sala.", cost: 35, cd: 9, clip: "singularity", dur: 0.8, acts: [{ at: 0.5, k: "zone", d: 5, r: 4.4, t: 3, m: 0.34, st: "slow", knock: -2.2 }] },
      { id: "arcU", name: "Raio do Fim", blurb: "Abre o livro na última página.", cost: 70, cd: 26, clip: "arcaneBeam", dur: 2.1, acts: [0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.78].map((at): Act => ({ at, k: "beam", r: 12, m: 0.72, s: 1 })) },
    ],
  },
  {
    id: "necromante", name: "Necromante", role: "Magia", school: "magic", hue: 0x7af0a8, hp: 0.94,
    blurb: "Ninguém pediu demissão.",
    weapon: "staffBone", off: "skull", stance: "staff",
    outfit: { kit: "robe", main: 0x26302c, second: 0x14181a, trim: 0xc8bc98, head: "skullcap", pads: "spiked", extra: "skulls" },
    res: almas(),
    mech: { name: "Recrutamento", text: "Cada monstro abatido levanta um esqueleto do seu lado, até 3.", max: 3 },
    basic: { clips: ["boneToss", "staffSweep"], durs: [0.52, 0.52], mul: [0.95, 0.95], stam: [5, 5], range: 10, arc: 0.7, shot: { shape: "bone", speed: 16 } },
    skills: [
      { id: "nec1", name: "Lança de Osso", blurb: "Fura fila.", cost: 25, cd: 4.5, clip: "boneSpear", dur: 0.6, acts: [{ at: 0.46, k: "bolt", m: 1.6, v: 20, shape: "bone", r: 0.7, pierce: true, st: "bleed" }] },
      { id: "nec2", name: "Coro dos Mortos", blurb: "Mãos frias saem do chão e apertam.", cost: 30, cd: 8, clip: "graveHands", dur: 0.85, acts: [{ at: 0.5, k: "spikes", d: 4, r: 3.6, m: 1.1, st: "slow", t: 3, heal: 0.15 }, { at: 0.52, k: "summon", ally: "esqueleto", n: 1, t: 14 }] },
      { id: "necU", name: "Forma de Lich", blurb: "Larga o corpo um pouco. Os outros vêm junto.", cost: 65, cd: 28, clip: "lichRise", dur: 1.7, acts: [{ at: 0.4, k: "buff", t: 10, dmg: 1.35, dr: 0.3, heal: 0.1, grow: 1.15, label: "Lich" }, { at: 0.55, k: "bolt", n: 8, s: 0.78, m: 0.55, v: 10, shape: "spirit", home: true }, { at: 0.7, k: "bolt", n: 8, s: 0.78, m: 0.55, v: 10, shape: "spirit", home: true }] },
    ],
  },
  {
    id: "bruxo", name: "Bruxo", role: "Magia", school: "magic", hue: 0xc45aff, hp: 0.96,
    blurb: "Leu as letras miúdas e assinou assim mesmo.",
    weapon: "hexblade", off: "tome", stance: "tome",
    outfit: { kit: "robe", main: 0x3c1e46, second: 0x1a1220, trim: 0x9ad04a, head: "horned", pads: "spiked", extra: "book" },
    res: mana(5),
    mech: { name: "Pacto", text: "Sem mana, o dom cobra em vida. Parte do dano das maldições volta para você.", max: 0 },
    basic: { clips: ["hexPoint", "wandSwirl"], durs: [0.48, 0.48], mul: [0.8, 0.8], stam: [4, 4], range: 10, arc: 0.7, shot: { shape: "spirit", speed: 14, st: "curse" } },
    skills: [
      { id: "bru1", name: "Corrupção", blurb: "Marca todos em volta. O tempo faz o resto.", cost: 30, cd: 6, clip: "curseSpread", dur: 0.7, acts: [{ at: 0.46, k: "nova", d: 3, r: 4.4, m: 0.6, st: "curse", t: 7 }] },
      { id: "bru2", name: "Dreno de Alma", blurb: "Um fio roxo do peito dele até o seu.", cost: 30, cd: 7, clip: "drainChannel", dur: 1.1, acts: [0.25, 0.4, 0.55, 0.7].map((at): Act => ({ at, k: "beam", r: 8, m: 0.5, heal: 0.6, s: 1 })) },
      { id: "bruU", name: "Porta do Abismo", blurb: "Alguém do outro lado estava esperando.", cost: 65, cd: 30, clip: "abyssGate", dur: 1.6, acts: [{ at: 0.46, k: "zone", d: 4, r: 4.6, t: 5, m: 0.34, st: "curse" }, { at: 0.55, k: "summon", ally: "demonio", n: 1, t: 16 }, { at: 0.57, k: "rain", d: 4, r: 4, n: 6, m: 0.55, t: 2, shape: "orb", boom: 1.8 }] },
    ],
  },
  {
    id: "hemomante", name: "Hemomante", role: "Magia", school: "magic", hue: 0xe0304a, hp: 1.2,
    blurb: "Paga tudo à vista.",
    weapon: "ritual", off: "orb", stance: "casual",
    outfit: { kit: "robe", main: 0x5a1220, second: 0x1e0e12, trim: 0xd8c8b8, head: "crown", pads: "none", extra: "beads" },
    res: { name: "Sangue", color: "#c43a4a", start: 100, regen: 0, hit: 0, hurt: 0, kill: 0, blood: true },
    mech: { name: "Hemorragia", text: "Os dons custam vida, nunca a última gota. Golpes devolvem vida, e quanto menos você tem, mais devolvem.", max: 0 },
    basic: { clips: ["bloodSlash", "bloodFling"], durs: [0.44, 0.46], mul: [0.95, 1], stam: [6, 6], range: 6.5, arc: 0.5, shot: { shape: "blood", speed: 20, n: 1, st: "bleed" } },
    skills: [
      { id: "hem1", name: "Lanças de Sangue", blurb: "Três, tiradas de um lugar que dói.", cost: 9, cd: 4, clip: "bloodLances", dur: 0.6, acts: [{ at: 0.46, k: "bolt", n: 3, s: 0.12, m: 0.75, v: 21, shape: "blood", pierce: true, r: 0.5, st: "bleed", heal: 0.1 }] },
      { id: "hem2", name: "Marionete", blurb: "O sangue deles ouve você também.", cost: 10, cd: 8, clip: "puppet", dur: 0.95, acts: [{ at: 0.35, k: "nova", d: 3, r: 4, m: 0.4, st: "stun", t: 1.6 }, { at: 0.7, k: "nova", d: 3, r: 4, m: 1, st: "bleed", heal: 0.25 }] },
      { id: "hemU", name: "Maré Rubra", blurb: "Três ondas. A última volta para casa.", cost: 18, cd: 24, clip: "redTide", dur: 1.8, acts: [{ at: 0.3, k: "nova", r: 3.6, m: 1, heal: 0.2, st: "bleed" }, { at: 0.5, k: "nova", r: 5.2, m: 1.2, heal: 0.2 }, { at: 0.72, k: "nova", r: 6.8, m: 1.8, heal: 0.3 }] },
    ],
  },
  {
    id: "druida", name: "Druida", role: "Apoio", school: "magic", hue: 0x8ae05a, hp: 1.02,
    blurb: "A floresta mandou lembranças.",
    weapon: "staffRoot", off: "none", stance: "staff",
    outfit: { kit: "fur", main: 0x4a5a2c, second: 0x6a4a2c, trim: 0xb8c86a, head: "antlers", pads: "fur", extra: "beads" },
    res: mana(),
    mech: { name: "Florescer", text: "Cada dom deixa uma flor no chão por 12 segundos. Pisar nela cura 7% da vida.", max: 0 },
    basic: { clips: ["staffSweep", "staffThrust", "staffSlam"], durs: [0.5, 0.5, 0.62], mul: [0.9, 0.9, 1.3], stam: [6, 6, 9], range: 9, arc: 0.6, shot: { shape: "spirit", speed: 15 } },
    skills: [
      { id: "dru1", name: "Raízes Vivas", blurb: "O chão segura as pernas de quem pisa errado.", cost: 25, cd: 6.5, clip: "groundStaff", dur: 0.72, acts: [{ at: 0.46, k: "spikes", d: 3, r: 4, m: 1, st: "stun", t: 1.8 }] },
      { id: "dru2", name: "Seiva", blurb: "Fecha ferida e engrossa a casca.", cost: 30, cd: 9, clip: "bloomHeal", dur: 0.8, acts: [{ at: 0.45, k: "heal", heal: 0.2 }, { at: 0.47, k: "shield", heal: 0.18, t: 6 }] },
      { id: "druU", name: "Guardião da Mata", blurb: "Cresce, cria casca, e a mata bate junto.", cost: 60, cd: 28, clip: "guardianForm", dur: 1.5, acts: [{ at: 0.45, k: "spikes", r: 6, m: 2.2, st: "stun", t: 1.6 }, { at: 0.5, k: "buff", t: 11, dmg: 1.45, dr: 0.4, grow: 1.34, heal: 0.06, label: "Guardião" }] },
    ],
  },
  {
    id: "xama", name: "Xamã", role: "Apoio", school: "magic", hue: 0x5ad0e0, hp: 1.08,
    blurb: "Conversa com quem já foi embora.",
    weapon: "totem", off: "none", stance: "casual",
    outfit: { kit: "fur", main: 0x7a4a2c, second: 0x2c5a5e, trim: 0xe0b060, head: "mask", pads: "fur", extra: "skulls" },
    res: mana(6),
    mech: { name: "Roda de Espíritos", text: "Cada totem de pé dá 14% de dano e acelera a mana.", max: 3 },
    basic: { clips: ["maceSwing", "maceBack", "maceSlam"], durs: [0.54, 0.52, 0.68], mul: [1.05, 1.05, 1.55], stam: [10, 10, 14], range: 2.6, arc: 0.1 },
    skills: [
      { id: "xam1", name: "Totem de Brasa", blurb: "Finca no chão um que cospe fogo.", cost: 25, cd: 6, clip: "plantTotem", dur: 0.7, acts: [{ at: 0.5, k: "summon", ally: "totem", n: 1, t: 13 }] },
      { id: "xam2", name: "Totem das Marés", blurb: "Água que cura quem fica perto.", cost: 30, cd: 10, clip: "rainDance", dur: 0.95, acts: [{ at: 0.5, k: "zone", r: 4, t: 9, m: 0.1, heal: 0.035, st: "slow", label: "totem" }] },
      { id: "xamU", name: "Fúria dos Ancestrais", blurb: "Bate no chão cinco vezes. Eles batem de volta.", cost: 60, cd: 26, clip: "earthDrum", dur: 2, acts: [0.2, 0.34, 0.48, 0.62, 0.82].map((at, i): Act => ({ at, k: i === 4 ? "spikes" : "nova", r: 3.4 + i * 0.8, m: i === 4 ? 1.8 : 0.65, st: i === 4 ? "stun" : "slow", t: 1.5 })) },
    ],
  },
  {
    id: "sacerdote", name: "Sacerdote", role: "Apoio", school: "magic", hue: 0xfff0b0, hp: 1,
    blurb: "A luz também queima.",
    weapon: "scepter", off: "tome", stance: "tome",
    outfit: { kit: "robe", main: 0xf0e8d8, second: 0xb89040, trim: 0xe8c860, head: "circlet", pads: "small", extra: "book" },
    res: fe(),
    mech: { name: "Luz Guardada", text: "Cura que sobra vira escudo, até 35% da vida.", max: 0 },
    basic: { clips: ["scepterRaise", "scepterSweep"], durs: [0.5, 0.5], mul: [0.9, 0.95], stam: [5, 5], range: 10, arc: 0.7, shot: { shape: "orb", speed: 17 } },
    skills: [
      { id: "sac1", name: "Luz que Fecha", blurb: "Cura você e empurra a escuridão.", cost: 30, cd: 7, clip: "prayer", dur: 0.85, acts: [{ at: 0.45, k: "heal", heal: 0.24 }, { at: 0.47, k: "nova", r: 3.6, m: 0.9, knock: 1.6 }] },
      { id: "sac2", name: "Castigo", blurb: "Três colunas caem, uma atrás da outra.", cost: 30, cd: 6, clip: "smite", dur: 0.8, acts: [{ at: 0.36, k: "pillar", d: 2.5, r: 1.9, m: 0.7 }, { at: 0.5, k: "pillar", d: 4.7, r: 1.9, m: 0.7 }, { at: 0.64, k: "pillar", d: 6.9, r: 1.9, m: 0.9, st: "stun", t: 0.8 }] },
      { id: "sacU", name: "Asas da Aurora", blurb: "Por um instante, não é mais só gente.", cost: 65, cd: 28, clip: "ascension", dur: 2, acts: [{ at: 0.22, k: "vanish", t: 1.6, wings: true }, { at: 0.4, k: "heal", heal: 0.6 }, { at: 0.62, k: "pillar", r: 7, m: 3.2, st: "stun", t: 1.6 }, { at: 0.64, k: "buff", t: 8, dmg: 1.3, dr: 0.2, wings: true, label: "Aurora" }] },
    ],
  },
  {
    id: "bardo", name: "Bardo", role: "Apoio", school: "magic", hue: 0xff9ad0, hp: 0.96,
    blurb: "Toca enquanto você corre.",
    weapon: "lute", off: "none", stance: "lute",
    outfit: { kit: "coat", main: 0x2c6a62, second: 0xc86a3a, trim: 0xe8c860, head: "beret", pads: "none", extra: "scrolls" },
    res: { name: "Inspiração", color: "#ff9ad0", start: 60, regen: 6, hit: 8, hurt: 0, kill: 8 },
    mech: { name: "Compasso", text: "Bater de novo logo que o golpe termina mantém o ritmo: 10% de dano e velocidade por tempo, até 5.", max: 5 },
    basic: { clips: ["strum", "strumUp", "luteSpin"], durs: [0.46, 0.46, 0.56], mul: [0.8, 0.85, 1.2], stam: [5, 5, 8], range: 8.5, arc: 0.5, shot: { shape: "note", speed: 15, n: 1 } },
    skills: [
      { id: "bar1", name: "Acorde Cortante", blurb: "Três notas afiadas em leque.", cost: 25, cd: 4.5, clip: "powerChord", dur: 0.6, acts: [{ at: 0.46, k: "bolt", n: 3, s: 0.2, m: 0.7, v: 17, shape: "crescent", pierce: true, r: 0.7 }] },
      { id: "bar2", name: "Canção de Estrada", blurb: "Pé leve, ferida fechando.", cost: 30, cd: 11, clip: "songDance", dur: 1, acts: [{ at: 0.4, k: "heal", heal: 0.12 }, { at: 0.42, k: "buff", t: 7, speed: 1.3, dmg: 1.2, label: "Canção" }] },
      { id: "barU", name: "Grande Final", blurb: "Cinco batidas. O monstro dança, querendo ou não.", cost: 60, cd: 24, clip: "grandFinale", dur: 2.1, acts: [0.18, 0.32, 0.46, 0.6, 0.8].map((at, i): Act => ({ at, k: "nova", r: 4.2 + i * 0.6, m: i === 4 ? 1.9 : 0.55, st: "stun", t: i === 4 ? 1.4 : 0.5, hue: [0xff9ad0, 0xffd06a, 0x7ae0d0, 0xb48aff, 0xffffff][i] })) },
    ],
  },
  {
    id: "ceifador", name: "Ceifador", role: "Lâmina", school: "force", hue: 0x74e0b0, hp: 1,
    blurb: "Chega na hora. Sempre.",
    weapon: "scythe", off: "none", stance: "scythe",
    outfit: { kit: "robe", main: 0x1e2226, second: 0x0f1114, trim: 0x74dba4, head: "hood", pads: "spiked", extra: "skulls" },
    res: almas(),
    mech: { name: "Colheita", text: "Quem tem menos de 25% da vida sofre em dobro. Cada abate corta pela metade a recarga dos dons.", max: 0 },
    basic: { clips: ["scytheReap", "scytheBack", "scytheWheel"], durs: [0.62, 0.58, 0.76], mul: [1.15, 1.15, 1.7], stam: [12, 12, 17], range: 3.1, arc: -0.15 },
    skills: [
      { id: "cei1", name: "Ceifa", blurb: "Puxa o mato inteiro para o fio.", cost: 25, cd: 6, clip: "reapSpin", dur: 0.85, acts: [{ at: 0.28, k: "pull", r: 5.5, s: -1, m: 0.3 }, { at: 0.55, k: "cut", r: 3.7, s: -1, m: 1.5, look: "spin", heal: 0.12 }] },
      { id: "cei2", name: "Passo Espectral", blurb: "Atravessa como quem não está.", cost: 25, cd: 5.5, clip: "wraithStep", dur: 0.6, acts: [{ at: 0.15, k: "vanish", t: 0.6 }, { at: 0.18, k: "dash", d: 6.5, m: 1.3, v: 26, st: "curse" }] },
      { id: "ceiU", name: "Sentença", blurb: "Lê os nomes. Quem está fraco responde.", cost: 55, cd: 22, clip: "deathSentence", dur: 1.6, acts: [{ at: 0.2, k: "zone", r: 7, t: 1.2, m: 0, st: "slow" }, { at: 0.62, k: "execute", r: 7, m: 2.6, n: 9, look: "spin" }] },
    ],
  },
  {
    id: "runico", name: "Lâmina Rúnica", role: "Lâmina", school: "magic", hue: 0x6ac8ff, hp: 1,
    blurb: "Estudou os dois lados da briga.",
    weapon: "runeblade", off: "none", stance: "katana",
    outfit: { kit: "mail", main: 0x2f4058, second: 0x5a4a7a, trim: 0x6ac8ff, head: "circlet", pads: "small", extra: "runes" },
    res: mana(6),
    mech: { name: "Alternância", text: "Depois de um dom, os 2 golpes seguintes saem encantados e doem 70% mais. Depois de 3 golpes, o dom sai pela metade do preço.", max: 3 },
    basic: { clips: ["runeCut", "runeBack", "runeSpin"], durs: [0.48, 0.46, 0.6], mul: [1, 1, 1.5], stam: [9, 9, 13], range: 2.6, arc: 0.1 },
    skills: [
      { id: "run1", name: "Onda Elemental", blurb: "A lâmina acende e solta a chama.", cost: 30, cd: 5, clip: "runeWave", dur: 0.6, acts: [{ at: 0.44, k: "bolt", m: 1.4, v: 18, shape: "crescent", r: 1, boom: 2, st: "burn", hue: 0xff8a4a }] },
      { id: "run2", name: "Fenda", blurb: "Corta o espaço e passa por ele.", cost: 30, cd: 6, clip: "riftCut", dur: 0.62, acts: [{ at: 0.24, k: "blink", d: 6 }, { at: 0.48, k: "cut", r: 3.2, s: -0.4, m: 1.6, st: "chill", look: "cross" }] },
      { id: "runU", name: "Oito Espadas", blurb: "Elas giram, escolhem e vão.", cost: 60, cd: 24, clip: "swordOrbit", dur: 1.9, acts: [{ at: 0.2, k: "nova", r: 3.4, m: 0.8 }, ...[0.4, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.82].map((at): Act => ({ at, k: "bolt", m: 0.6, v: 22, shape: "sword", home: true, pierce: false }))] },
    ],
  },
  {
    id: "alquimista", name: "Alquimista", role: "Apoio", school: "magic", hue: 0xb8e04a, hp: 1,
    blurb: "Quase sempre sabe o que tem no frasco.",
    weapon: "flask", off: "none", stance: "casual",
    outfit: { kit: "coat", main: 0x5a5f3a, second: 0x3a2c22, trim: 0xd08a3a, head: "goggles", pads: "none", extra: "potions" },
    res: { name: "Reagentes", color: "#b8e04a", start: 80, regen: 6, hit: 7, hurt: 0, kill: 10 },
    mech: { name: "Reação", text: "Fogo em cima de ácido detona a poça: o dano dobra e se espalha.", max: 0 },
    basic: { clips: ["lob", "lobUnder"], durs: [0.5, 0.5], mul: [0.95, 0.95], stam: [6, 6], range: 8.5, arc: 0.5, shot: { shape: "flask", speed: 14, boom: 1.6 } },
    skills: [
      { id: "alq1", name: "Frasco Ácido", blurb: "Deixa uma poça que ninguém deveria pisar.", cost: 25, cd: 5, clip: "bigLob", dur: 0.6, acts: [{ at: 0.46, k: "bolt", m: 0.6, v: 13, shape: "flask", boom: 2.8, st: "poison", hue: 0x9ae04a, label: "acido" }] },
      { id: "alq2", name: "Frasco Volátil", blurb: "Não agite. Jogue.", cost: 25, cd: 5, clip: "spinLob", dur: 0.62, acts: [{ at: 0.48, k: "bolt", m: 1.4, v: 15, shape: "flask", boom: 2.8, st: "burn", hue: 0xff8a3a, label: "fogo" }] },
      { id: "alqU", name: "Grande Obra", blurb: "Bebe um, joga dez.", cost: 60, cd: 25, clip: "magnumOpus", dur: 1.8, acts: [{ at: 0.28, k: "buff", t: 9, dmg: 1.35, speed: 1.15, heal: 0.08, label: "Ouro vivo" }, { at: 0.5, k: "rain", d: 4, r: 5, n: 10, m: 0.6, t: 1.6, shape: "flask", boom: 2, st: "poison" }] },
    ],
  },
  {
    id: "cronomante", name: "Cronomante", role: "Magia", school: "magic", hue: 0xf0d890, hp: 0.94,
    blurb: "Já leu esta frase.",
    weapon: "staffClock", off: "orb", stance: "staff",
    outfit: { kit: "robe", main: 0x2c4a5a, second: 0xc8a860, trim: 0xf0d890, head: "circlet", pads: "small", extra: "gears" },
    res: mana(6),
    mech: { name: "Eco", text: "O último golpe de cada dom acontece de novo um segundo depois, com metade da força.", max: 0 },
    basic: { clips: ["staffFlick", "clockSweep"], durs: [0.5, 0.5], mul: [0.9, 0.95], stam: [5, 5], range: 10, arc: 0.7, shot: { shape: "star", speed: 16, st: "slow" } },
    skills: [
      { id: "cro1", name: "Estilhaço de Hora", blurb: "Um pedaço de ontem na testa.", cost: 25, cd: 4.5, clip: "clockSweep", dur: 0.6, acts: [{ at: 0.46, k: "bolt", m: 1.5, v: 18, shape: "star", r: 0.7, boom: 2.2, st: "slow", t: 3 }] },
      { id: "cro2", name: "Retroceder", blurb: "Volta três segundos. A ferida também.", cost: 40, cd: 12, clip: "rewindPose", dur: 0.7, acts: [{ at: 0.45, k: "rewind" }, { at: 0.5, k: "nova", r: 3.2, m: 0.9, st: "slow", t: 2 }] },
      { id: "croU", name: "Parar o Tempo", blurb: "Tique.", cost: 70, cd: 30, clip: "timeStop", dur: 1.5, acts: [{ at: 0.5, k: "freeze", r: 12, t: 4, m: 1.4 }] },
    ],
  },
];

const D = (id: string, name: string, blurb: string, cd: number, clip: string, dur: number, acts: Act[], cost = 25): Dom => ({ id, name, blurb, cost, cd, clip, dur, acts });

/** O dom da alma: um só, sorteado, de qualquer classe. É o que faz dois guerreiros serem diferentes. */
export const SOUL_DOMS: Dom[] = [
  D("investida", "Investida", "Atravessa em linha e corta quem estiver no caminho.", 6.5, "rush", 0.5, [{ at: 0.1, k: "dash", d: 5, m: 1.2 }]),
  D("arco", "Arco de Ferro", "Meia-lua à frente. Curta e honesta.", 5, "wideCut", 0.56, [{ at: 0.44, k: "cut", r: 3.5, s: 0.1, m: 1.3 }]),
  D("orbe", "Orbe Errante", "Um projétil que não erra de perto.", 4.2, "castPush", 0.52, [{ at: 0.42, k: "bolt", m: 1.2, v: 15, shape: "orb", home: true, hue: 0xf3ead7 }], 20),
  D("raizes", "Raízes", "O chão segura as pernas ao redor.", 8, "castGround", 0.66, [{ at: 0.46, k: "spikes", r: 4.4, m: 0.6, st: "stun", t: 1.6, hue: 0x7fae5a }]),
  D("sismo", "Salto Sísmico", "Sobe pouco e desce em área.", 7, "quake", 0.8, [{ at: 0.12, k: "leap", d: 0, v: 7 }, { at: 0.68, k: "nova", r: 4.3, m: 1.3, st: "slow", t: 1.5, hue: 0xcbb894, look: "slam" }], 30),
  D("lamina", "Lâmina de Vento", "Corte longo, fino, rápido.", 4.8, "windBlade", 0.5, [{ at: 0.44, k: "bolt", m: 1.1, v: 22, shape: "crescent", pierce: true, r: 0.8, hue: 0xc4f0e0 }], 20),
  D("furia", "Fúria Curta", "Por uns segundos, tudo dói mais e anda mais.", 11, "warCry", 0.62, [{ at: 0.4, k: "buff", t: 5, dmg: 1.4, speed: 1.22, label: "Fúria" }], 30),
  D("muralha", "Muralha", "A pele vira pedra por um instante.", 11, "bulwark", 0.6, [{ at: 0.4, k: "shield", heal: 0.3, t: 6 }], 30),
  D("dreno", "Dreno", "Corta e toma um pouco de volta.", 7, "clawDrain", 0.58, [{ at: 0.44, k: "cut", r: 3.1, s: 0.1, m: 1.1, heal: 0.55, look: "claw", hue: 0xd04a5a }]),
  D("pulso", "Pulso", "Onda curta em volta do corpo.", 6.2, "burstOut", 0.56, [{ at: 0.42, k: "nova", r: 3.5, m: 1.1, knock: 1.4, hue: 0xaad4ff }]),
  D("gancho", "Gancho de Cinza", "Agarra de longe e traz para perto.", 6, "hookPull", 0.6, [{ at: 0.4, k: "beam", r: 8, m: 0.7, hue: 0x9a948c }, { at: 0.46, k: "pull", r: 8.5, s: 0.75, m: 0.5, hue: 0x9a948c }]),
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
