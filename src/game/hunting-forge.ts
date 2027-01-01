import type { Weapon as ClassWeapon } from "@/game/classes";
import type { BarId, ItemDef, Metal, Recipe, Weapon } from "@/game/gear";
import { COMPONENT_NAMES, MATERIALS, RELICS, type Aspect } from "@/game/hunt-loot";
import { ORES } from "@/game/ores";

export type ComponentId = `liga:${Aspect}`;
export const COMPONENTS = (Object.keys(COMPONENT_NAMES) as Aspect[]).map((aspect): ItemDef => ({
  id: `liga:${aspect}`, name: COMPONENT_NAMES[aspect], group: "caca",
  color: { presa: 0xffd598, couro: 0xd38950, essencia: 0x79e7d8, placa: 0xacbcda }[aspect],
  text: "Use na bigorna para forjar armas ou na bancada para fabricar suprimentos e peças de construção.",
}));

// Os nomes ficam separados da qualidade das marteladas. Uma lâmina épica pode
// ser mal batida. Uma de pedra pode ser uma obra-prima.
export const RARITIES = [
  { name: "Comum", color: "#e6ddd1" },
  { name: "Incomum", color: "#94d795" },
  { name: "Rara", color: "#82c5ff" },
  { name: "Épica", color: "#d1a0ff" },
  { name: "Lendária", color: "#ffca68" },
] as const;

type Bar = Exclude<Metal, "pedra">;
type Design = {
  name: string; metal: Bar; first: Aspect; second: Aspect;
  dmg: number; speed: number; color: number;
};
function design(name: string, metal: Bar, first: Aspect, second: Aspect,
                dmg: number, speed: number, color: number): Design {
  return { name, metal, first, second, dmg, speed, color };
}

export type Model = ClassWeapon | "feral" | "vento";
// As duas primeiras matrizes servem a qualquer família. As demais ficam
// vinculadas à arma da classe, inclusive entre usuários da mesma família.
export const DESIGNS: Record<Model, Design> = {
  feral: design("da Alcateia", "cobre", "presa", "couro", .11, 0, 0xefad68),
  vento: design("do Vento Norte", "ferro", "couro", "essencia", .03, .12, 0x86d8d5),

  sword: design("Muralha de Sal", "adamante", "placa", "couro", .13, .04, 0x9be4ca),
  greataxe: design("Quebra-Cumes", "adamante", "presa", "placa", .19, 0, 0xfa7854),
  hammer: design("Primeiro Sino", "solarita", "placa", "essencia", .17, .02, 0xffd15b),
  greatsword: design("Última Sentença", "umbrita", "placa", "presa", .18, .01, 0xa48ae8),
  katana: design("Lua no Juncal", "mitril", "presa", "essencia", .1, .07, 0xa2d8ff),
  ninjato: design("Passo de Névoa", "umbrita", "couro", "essencia", .05, .12, 0xa598fa),
  dagger: design("Dente de Prata", "prata", "presa", "couro", .08, .14, 0xe1edff),
  fist: design("Nove Trovões", "cobalto", "couro", "placa", .06, .1, 0x78b0ff),
  lance: design("Estrela Caída", "cobalto", "placa", "presa", .12, .05, 0x80caff),
  rapier: design("Rosa de Ouro", "ouro", "presa", "placa", .08, .13, 0xffb66b),
  trident: design("Maré de Ferro", "adamante", "placa", "couro", .12, .05, 0x5bdbcf),
  bow: design("Cantiga do Teixo", "verdita", "couro", "presa", .18, .09, 0xc8ea76),
  pistol: design("Gêmeas de Âmbar", "kheprita", "placa", "essencia", .1, .09, 0xffc161),
  wrench: design("Cataclisma", "cobalto", "placa", "couro", .15, .02, 0x77bdef),
  whip: design("Laço das Feras", "brejita", "couro", "presa", .12, .09, 0x5be7a1),
  staffFire: design("Coração da Caldeira", "draconita", "essencia", "placa", .14, .01, 0xff602f),
  staffIce: design("Inverno Imóvel", "gelaria", "essencia", "placa", .14, .05, 0xb3edff),
  staffBolt: design("Veia da Tormenta", "nitrio", "essencia", "presa", .05, .08, 0x82f6ff),
  wand: design("Fenda de Vidro", "mitril", "essencia", "placa", .13, .04, 0xcfa6ff),
  staffBone: design("Procissão de Marfim", "umbrita", "presa", "essencia", .15, .03, 0xe1d4bc),
  hexblade: design("Juramento Partido", "umbrita", "essencia", "presa", .12, .06, 0xd08cff),
  ritual: design("Pacto Rubro", "brejita", "presa", "essencia", .1, .11, 0xff5573),
  staffRoot: design("Raiz do Mundo", "verdita", "essencia", "couro", .2, .07, 0x87df81),
  totem: design("Voz dos Antigos", "kheprita", "essencia", "couro", .15, .05, 0xf4ae62),
  scepter: design("Luz da Vigília", "solarita", "essencia", "placa", .11, .07, 0xffe185),
  lute: design("Corda do Horizonte", "platina", "couro", "essencia", .06, .11, 0xffcf8b),
  scythe: design("Colheita Sombria", "umbrita", "presa", "placa", .18, 0, 0xb778da),
  runeblade: design("Sétimo Selo", "nitrio", "placa", "essencia", .09, .04, 0x59ebe5),
  flask: design("Elixir do Eclipse", "brejita", "essencia", "presa", .16, .05, 0x97ee7d),
  staffClock: design("Último Segundo", "platina", "essencia", "placa", .06, .12, 0xe2caff),
};

export function boundTo(model?: Model): ClassWeapon | undefined {
  return model === "feral" || model === "vento" ? undefined : model;
}

type Spec = Pick<Weapon, "metal" | "model" | "relic">;
export function baseTier({ metal, model }: Spec) {
  if (model) return model === "feral" ? 1 : model === "vento" ? 2 : 3;
  const depth = metal === "pedra" ? 0 : ORES[metal].need;
  return depth <= 1 ? 0 : depth === 2 ? 1 : depth <= 4 ? 2 : 3;
}
export function rarity(w: Spec) {
  return RARITIES[w.relic ? 4 : baseTier(w)];
}

export function readDesign(w: Weapon, target: Weapon) {
  const model = w.model;
  if (model && Object.hasOwn(DESIGNS, model) && DESIGNS[model].metal === w.metal &&
      (!boundTo(model) || model === target.specialty)) target.model = model;
  if (typeof w.relic === "string" && Object.hasOwn(RELICS, w.relic) && baseTier(target) === 3)
    target.relic = w.relic;
}

export const HUNT_RECIPES: Recipe[] = [
  ...MATERIALS.map(({id, aspect}): Recipe => ({
    id: "preparar_" + id.slice(5), at: "bancada", tab: "caca",
    cost: [[id, 2]], make: { kind: "item", id: `liga:${aspect}`, n: 1 },
  })),
  { id: "caca_reparo", at: "bancada", tab: "caca", cost: [["liga:couro", 1], ["liga:placa", 1]],
    make: { kind: "item", id: "reparo", n: 2 } },
  { id: "caca_couro_reparo", at: "bancada", tab: "caca", cost: [["caca:pele", 3]],
    make: { kind: "item", id: "reparo", n: 1 } },
  { id: "caca_gosma_pocao", at: "bancada", tab: "caca", cost: [["caca:gel", 2], ["fruta", 1]],
    make: { kind: "item", id: "pocao", n: 1 } },
  { id: "caca_teia_lanterna", at: "bancada", tab: "caca", cost: [["caca:seda", 2], ["b:madeira", 1], ["carvao", 1]],
    make: { kind: "item", id: "b:lanterna", n: 1 } },
  { id: "caca_osso_reparo", at: "bancada", tab: "caca", cost: [["caca:osso", 2], ["b:madeira", 1]],
    make: { kind: "item", id: "reparo", n: 1 } },
  { id: "caca_veneno_pocao", at: "bancada", tab: "caca", cost: [["caca:veneno", 1], ["fruta", 1]],
    make: { kind: "item", id: "pocao", n: 1 } },
  { id: "caca_cristal_luz", at: "bancada", tab: "caca", cost: [["caca:cristal", 3]],
    make: { kind: "item", id: "b:cristal", n: 1 } },
  { id: "caca_brasa_lanterna", at: "bancada", tab: "caca", cost: [["caca:brasa", 1], ["b:madeira", 2]],
    make: { kind: "item", id: "b:lanterna", n: 1 } },
  { id: "caca_malha_reparo", at: "bancada", tab: "caca", cost: [["caca:malha", 1], ["barra_cobre", 1]],
    make: { kind: "item", id: "reparo", n: 2 } },
  { id: "caca_pocao", at: "bancada", tab: "caca", cost: [["liga:essencia", 1], ["fruta", 1]],
    make: { kind: "item", id: "pocao", n: 2 } },
  { id: "caca_lampiao", at: "bancada", tab: "caca", cost: [["liga:essencia", 1], ["b:vidro", 2], ["liga:placa", 1]],
    make: { kind: "item", id: "b:lampiao_solar", n: 2 } },
  { id: "caca_painel", at: "bancada", tab: "caca", cost: [["liga:presa", 1], ["b:madeira", 4], ["liga:couro", 1]],
    make: { kind: "item", id: "b:painel_escuro", n: 6 } },
  ...(Object.keys(DESIGNS) as Model[]).map((model): Recipe => {
    const d = DESIGNS[model];
    const exclusive = !!boundTo(model);
    return {
      id: "caca_" + model, at: "bigorna", tab: "armas",
      make: { kind: "weapon", metal: d.metal, model },
      cost: [[`barra_${d.metal}`, 4], [`liga:${d.first}`, exclusive ? 3 : 1],
        [`liga:${d.second}`, exclusive ? 2 : 1], ...(exclusive ? [["barra_ferro", 2] as [BarId, number]] : [])],
    };
  }),
];
