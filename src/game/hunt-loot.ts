import type { ItemDef } from "./gear";
import { DROPS, rollDrops } from "./drops.ts";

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
  presa:    ["presa", "Presa de fera", 0xffdfb4, "Lobo Demoníaco"],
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

function ruleOf(kind: string): DropRule {
  const table = DROPS[kind];
  const [first, second] = table;
  const rule: DropRule = { primary: first.id as Material["id"] };
  if (second) rule.extra = { id: second.id, chance: second.chance };
  return rule;
}

// Cada material tem chance própria. A tabela antiga continua como índice do atlas.
export const HUNT_TABLE: Record<string, DropRule> = Object.fromEntries(
  Object.keys(DROPS).map((kind) => [kind, ruleOf(kind)]),
);

type Bonus = { dmg: number; speed: number; thirst: number; ignite: number };
export type Relic = Bonus & {
  id: `reliquia:${string}`; boss: string; name: string; chance: number; color: number;
};
export const RELICS: Record<string, Relic> = Object.create(null);

function boss(kind: string, boss: string, main: Raw, name: string, color: number, chance: number, bonus: Partial<Bonus>) {
  const id = `reliquia:${kind}` as const;
  HUNT_TABLE[kind] = { primary: DROPS[kind][0].id, extra: { id, chance } };
  if (DROPS[kind][0].id !== `caca:${main}`) throw new Error(kind);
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
    text: `Pode cair de ${source}. Na bancada, 2 unidades rendem 1 ${COMPONENT_NAMES[aspect].toLowerCase()}.`,
  })),
  ...Object.values(RELICS).map((r): ItemDef => ({
    id: r.id, name: r.name, color: r.color, group: "caca",
    text: `${r.boss} · ${pct.format(r.chance)} por vitória. Na bigorna, transforme uma arma épica em lendária. ${relicEffect(r)}.`,
  })),
];

export function huntDrops(kind: string, rng: () => number = Math.random): { id: HuntId; n: number }[] {
  if (!Object.hasOwn(HUNT_TABLE, kind)) return [];
  const drops: { id: HuntId; n: number }[] = rollDrops(kind, rng);
  const relic = RELICS[kind];
  if (relic && rng() < relic.chance) drops.push({ id: relic.id, n: 1 });
  return drops;
}
