import type { ItemDef } from "./gear";

export type HuntId = `caca:${string}` | `reliquia:${string}`;
export const COMPONENT_NAMES = {
  presa: "Fio serrilhado",
  couro: "Tira curtida",
  essencia: "Essência destilada",
  placa: "Placa temperada",
} as const;
export type Aspect = keyof typeof COMPONENT_NAMES;

type Material = { id: `caca:${string}`; aspect: Aspect; name: string; color: number; source: string };
const raw = {
  presa:    ["presa", "Presa de fera", 0xffdfb4, "Lobo Cinzento"],
  garra:    ["presa", "Garra curva", 0xb7a6a1, "Toupeira de Pá"],
  chifre:   ["presa", "Ponta de chifre", 0xc89264, "Cabra de Geada"],
  osso:     ["presa", "Osso talhado", 0xe2d4ac, "Esqueleto da Duna"],
  ferrao:   ["presa", "Ferrão farpado", 0xcca344, "Escorpião de Vidro"],
  pele:     ["couro", "Pele espessa", 0xc07a45, "Urso Musgoso"],
  seda:     ["couro", "Seda de caça", 0xdac5ef, "Aranha Tecelã"],
  membrana: ["couro", "Membrana alada", 0xb37c94, "Morcego de Gruta"],
  tecido:   ["couro", "Tecido trançado", 0xcd985f, "Bandido da Estrada"],
  pena:     ["couro", "Pena de voo", 0x9fdbff, "Harpia Nevada"],
  seiva:    ["essencia", "Seiva viva", 0x89ce60, "Bocarra"],
  gel:      ["essencia", "Gel pulsante", 0x52e199, "Slime da Mata"],
  veneno:   ["essencia", "Bolsa de veneno", 0xb3da35, "Víbora do Charco"],
  espectro: ["essencia", "Névoa espectral", 0xb190fb, "Alma do Brejo"],
  brasa:    ["essencia", "Brasa eterna", 0xff6632, "Slime de Magma"],
  luz:      ["essencia", "Orvalho de luz", 0xffed90, "Luz Errante"],
  raio:     ["essencia", "Centelha azul", 0x69b2ff, "Djinn da Tormenta"],
  casca:    ["placa", "Casca de cerne", 0x927249, "Árvore Devoradora"],
  quitina:  ["placa", "Quitina rígida", 0x59b6a4, "Besouro de Casca"],
  escama:   ["placa", "Escama de draco", 0xe1473d, "Dragão Jovem"],
  malha:    ["placa", "Elo de malha", 0xa0acbd, "Cavaleiro Gélido"],
  cristal:  ["placa", "Cristal de núcleo", 0x70dfec, "Golem de Geleira"],
} as const;
type Raw = keyof typeof raw;
export const MATERIALS = Object.entries(raw).map(([key, [aspect, name, color, source]]): Material =>
  ({ id: `caca:${key}`, aspect, name, color, source }),
);

type DropRule = { primary: Material["id"]; extra?: { id: HuntId; chance: number } };
function prey(main: Raw, extra?: Raw, chance = 0.3): DropRule {
  const rule: DropRule = { primary: `caca:${main}` };
  if (extra) rule.extra = { id: `caca:${extra}`, chance };
  return rule;
}

// O primeiro material é certo. Há um único sorteio, inclusive nos chefes.
export const HUNT_TABLE: Record<string, DropRule> = {
  // Floresta
  lobo: prey("presa", "pele"),
  slime: prey("gel"),
  bandido: prey("tecido", "malha", 0.2),
  arvore: prey("casca", "seiva", 0.45),
  javali: prey("pele", "presa", 0.4),
  aranha: prey("seda", "veneno"),
  urso: prey("pele", "garra", 0.45),
  duende: prey("tecido", "pena"),
  // Pântano
  zumbi: prey("osso", "tecido"),
  slimeLodo: prey("gel", "osso", 0.2),
  sapo: prey("veneno", "pele", 0.25),
  serpente: prey("veneno", "presa", 0.4),
  bruxa: prey("tecido", "veneno", 0.45),
  fantasma: prey("espectro"),
  mosquito: prey("ferrao", "membrana", 0.25),
  planta: prey("seiva", "presa"),
  // Deserto
  esqueleto: prey("osso"),
  escorpiao: prey("ferrao", "quitina", 0.4),
  mumia: prey("tecido", "espectro", 0.25),
  verme: prey("quitina", "presa"),
  abutre: prey("pena", "garra", 0.2),
  saqueador: prey("malha", "tecido"),
  escaravelho: prey("quitina", "luz", 0.2),
  djinn: prey("raio", "espectro", 0.4),
  // Gelo
  loboGelo: prey("pele", "presa", 0.35),
  yeti: prey("garra", "pele", 0.5),
  armadura: prey("malha", "cristal", 0.4),
  viuva: prey("seda", "cristal"),
  golemGelo: prey("cristal"),
  draugr: prey("osso", "malha"),
  harpia: prey("pena", "garra", 0.4),
  geada: prey("espectro", "cristal"),
  // Trevas
  loboDemon: prey("presa", "brasa", 0.4),
  demonio: prey("chifre", "brasa", 0.5),
  ceifador: prey("espectro", "osso", 0.35),
  morcego: prey("membrana", "presa"),
  aranhaSombra: prey("seda", "espectro", 0.45),
  cavaleiro: prey("malha", "espectro", 0.4),
  olho: prey("espectro", "gel", 0.25),
  cultista: prey("tecido", "osso"),
  // Sagrado
  celestial: prey("pena", "luz", 0.5),
  armaduraSacra: prey("malha", "luz", 0.5),
  querubim: prey("luz", "pena", 0.25),
  leao: prey("presa", "luz", 0.4),
  grifo: prey("garra", "pena", 0.5),
  guardiao: prey("cristal", "luz", 0.45),
  luzErrante: prey("luz"),
  inquisidor: prey("tecido", "malha", 0.45),
  // Vulcão
  dragao: prey("escama", "chifre", 0.55),
  slimeMagma: prey("brasa", "gel"),
  salamandra: prey("pele", "brasa", 0.4),
  golemMagma: prey("cristal", "brasa", 0.5),
  diabrete: prey("chifre", "membrana"),
  caoBrasa: prey("presa", "brasa", 0.45),
  fenix: prey("pena", "brasa", 0.5),
  forjado: prey("malha", "brasa", 0.45),
  // Grutas e galerias
  morcegoGruta: prey("membrana"),
  kobold: prey("tecido", "malha", 0.25),
  toupeira: prey("garra", "pele"),
  slimeCristal: prey("gel", "cristal", 0.35),
  fungo: prey("seiva", "veneno"),
  veio: prey("presa", "cristal", 0.4),
  lacraia: prey("quitina", "ferrao", 0.45),
  golemMinerio: prey("malha", "cristal", 0.5),
  mineiro: prey("espectro", "brasa"),
  rastejante: prey("garra", "osso", 0.4),
  geodo: prey("cristal", "raio", 0.5),
  vermeMitril: prey("quitina", "raio", 0.5),
  dracoCego: prey("escama", "membrana", 0.5),
  // Fronteiras. O único sorteio usa o minério regional e a classe da criatura.
  oncaLiquen: prey("garra"),
  bocaCipo: prey("seiva"),
  tatuLaje: prey("quitina"),
  quebraFalha: prey("cristal"),
  vespaVidro: prey("ferrao"),
  espelhoVivo: prey("luz"),
  // Mundo Invertido. O fio é entregue pela cena, separado da matéria-prima.
  mimico: prey("espectro", "garra", 0.45),
  saltadorBrasa: prey("brasa", "gel", 0.25),
  saltadorGelo: prey("cristal", "gel", 0.25),
  saltadorMinerio: prey("malha", "cristal", 0.25),
  saltadorCristal: prey("cristal", "raio", 0.35),
  titereiro: prey("espectro"),
  caoOssario: prey("osso", "presa", 0.35),
  sineiroOco: prey("malha", "espectro", 0.3),
  mariposaLuto: prey("membrana", "seda", 0.4),
  // Lições de caça
  besouro: prey("quitina", "casca"),
  ra: prey("gel", "veneno"),
  arraia: prey("ferrao", "pele"),
  cabra: prey("chifre", "pele", 0.4),
  vigia: prey("espectro", "tecido"),
  novico: prey("tecido", "luz"),
  caramujo: prey("quitina", "brasa", 0.4),
};

type Bonus = { dmg: number; speed: number; thirst: number; ignite: number };
export type Relic = Bonus & {
  id: `reliquia:${string}`; boss: string; name: string; chance: number; color: number;
};
export const RELICS: Record<string, Relic> = Object.create(null);

function boss(kind: string, boss: string, main: Raw, name: string, color: number, chance: number, bonus: Partial<Bonus>) {
  const id = `reliquia:${kind}` as const;
  HUNT_TABLE[kind] = { primary: `caca:${main}`, extra: { id, chance } };
  RELICS[kind] = { id, boss, name, color, chance, dmg: 0, speed: 0, thirst: 0, ignite: 0, ...bonus };
}

// As relíquias dos duelos são independentes das recompensas que liberam construções.
boss("galhardo", "Galhardo, o Cervo das Cercas", "chifre", "Chifre das cercas", 0xe5b576, 0.2, { dmg: 0.07 });
boss("avo", "Avó do Brejo", "seiva", "Vitória-régia de jade", 0x89ce79, 0.2, { thirst: 0.02 });
boss("oleiro", "O Oleiro Cego", "cristal", "Máscara de terracota", 0xe7804b, 0.2, { dmg: 0.04, ignite: 2 });
boss("viuvaLago", "A Viúva do Lago", "cristal", "Lágrima do lago", 0xafe9ff, 0.2, { speed: 0.07 });
boss("colecionador", "O Colecionador de Passos", "espectro", "Espora sem sombra", 0xb98df2, 0.2, { speed: 0.05, thirst: 0.01 });
boss("sacristao", "Sacristão de Mármore", "luz", "Sino de mármore", 0xffdc8a, 0.2, { dmg: 0.05, speed: 0.04 });
boss("fornalha", "Fornalha, o Dragão de Basalto", "escama", "Pulmão de basalto", 0xff723b, 0.2, { speed: 0.04, ignite: 3 });

boss("bossFloresta", "Carvorn", "casca", "Coroa de raízes", 0xbbd86b, 0.25, { dmg: 0.05, thirst: 0.015 });
boss("bossPantano", "Mãe Sorva", "veneno", "Língua da hidra", 0x98e366, 0.25, { thirst: 0.03 });
boss("bossDeserto", "Serkhet-Am", "quitina", "Olho da rainha", 0xfec762, 0.25, { speed: 0.08, ignite: 2 });
boss("bossGelo", "Hroldar", "malha", "Dente de inverno", 0x99d8ff, 0.25, { dmg: 0.12 });
boss("bossTrevas", "Malakar", "chifre", "Chama negra", 0xcf7aff, 0.25, { thirst: 0.02, ignite: 4 });
boss("bossSagrado", "Seraphel", "pena", "Pluma da alvorada", 0xffed9d, 0.25, { speed: 0.1, thirst: 0.01 });
boss("bossVulcao", "Ignarok", "escama", "Coração da fenda", 0xff5931, 0.25, { dmg: 0.08, ignite: 5 });

boss("secretoDragao", "Vharoth", "raio", "Estrela eclipsada", 0x9da1ff, 0.35, { dmg: 0.1, speed: 0.07 });
boss("secretoDemonio", "Azhgorath", "presa", "Mandíbula do abismo", 0xf04759, 0.35, { dmg: 0.07, thirst: 0.035 });
boss("secretoGelo", "Ysmir", "cristal", "Prisma do zero", 0xb9f9ff, 0.35, { dmg: 0.15, speed: 0.02 });
boss("canglong", "Canglong", "escama", "Pérola do trovão", 0x55dfff, 0.5, { dmg: 0.08, speed: 0.12 });

boss("orvath", "Orvath", "cristal", "Íris do eclipse", 0x82fff2, 0.5, { dmg: 0.12, thirst: 0.035 });

const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
export function relicEffect({ dmg, speed, thirst, ignite }: Relic): string {
  return [
    dmg && `+${pct.format(dmg)} de dano`,
    speed && `+${pct.format(speed)} de velocidade de ataque`,
    thirst && `+${pct.format(thirst)} de roubo de vida`,
    ignite && `+${ignite} s de queimadura`,
  ].filter(Boolean).join(" · ");
}

export const HUNT_ITEMS: ItemDef[] = [
  ...MATERIALS.map(({ id, name, color, aspect, source }): ItemDef => ({
    id, name, color, group: "caca",
    text: `Coleta garantida · ${source}. Na bancada, 2 unidades rendem 1 ${COMPONENT_NAMES[aspect].toLowerCase()}.`,
  })),
  ...Object.values(RELICS).map((r): ItemDef => ({
    id: r.id, name: r.name, color: r.color, group: "caca",
    text: `${r.boss} · ${pct.format(r.chance)} por vitória. Na bigorna, transforme uma arma épica em lendária. ${relicEffect(r)}.`,
  })),
];

export function huntDrops(kind: string, rng: () => number = Math.random): { id: HuntId; n: number }[] {
  if (!Object.hasOwn(HUNT_TABLE, kind)) return [];
  const { primary, extra } = HUNT_TABLE[kind];
  const drops: { id: HuntId; n: number }[] = [{ id: primary, n: 1 }];
  if (extra && rng() < extra.chance) drops.push({ id: extra.id, n: 1 });
  return drops;
}
