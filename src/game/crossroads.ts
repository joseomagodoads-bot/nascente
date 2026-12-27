import { M } from "@/game/blocks";
import { countOf, give, itemDef, itemLimit, STACK, type ItemId } from "@/game/gear";
import type { Save } from "@/game/save";
import { RELIQUARIES, SITES } from "@/game/structures";
import type { TravelActor } from "@/game/travelers-view";
import { SPAWN_X, SPAWN_Y, SPAWN_Z, type World } from "@/game/world";
import type { Done } from "@/game/works";

export type Dispatch = "levando" | "entregue";
type Offer = { price: [ItemId, number]; goods: [ItemId, number] };
type Person = TravelActor & {
  kind: Exclude<TravelActor["kind"], "gate">;
  name: string;
  role: string;
  line: string;
  offer?: Offer;
};
export type Gate = TravelActor & { kind: "gate"; name: string; line: string };
export type Contact = Person | Gate;

const [city, keep, shrine] = SITES;
type Base = Pick<TravelActor, "x" | "y" | "z">;
const base = (s: Base) => ({ x: s.x + 0.5, z: s.z + 0.5, y: s.y + 1 });
const camp = { x: SPAWN_X, z: SPAWN_Z, y: SPAWN_Y };
const town = base(city), dark = base(keep), light = base(shrine);
function gate(id: string, at: Base, x: number, z: number, color: number, name: string, line: string): Gate {
  return { id, kind: "gate", name, line, x: at.x + x, y: at.y, z: at.z + z, color, yaw: 0 };
}
export const GATES = [
  gate("fogo", camp, 2, -6, 0xffab60, "Fogueira", "Acampamento e bancada inicial"),
  gate("feira", town, 0, 76, 0x74d6bc, "Feira de Valdória", "Barracas, fonte e ferraria"),
  gate("castelo", town, -6, 13, 0x8db9ff, "Castelo de Valdória", "Pátio da guarda e salão do trono"),
  gate("abismo", dark, 0, 59, 0xff694d, keep.name, "Ponte de obsidiana · zona de perigo"),
  gate("elisia", light, -27, 54, 0xffda78, shrine.name, "Jardim oeste · zona de perigo"),
];
function person(id: string, at: Base, x: number, z: number, yaw: number, kind: Person["kind"],
  color: number, name: string, role: string, line: string, offer?: Offer): Person {
  return { id, x: at.x + x, y: at.y, z: at.z + z, yaw, kind, color, name, role, line, offer };
}
export const PEOPLE: Person[] = [
  person("lia", camp, -2, -2.7, 0.52, "ranger", 0x698953, "Lia", "Patrulha da floresta",
    "O selo da guarda chegou pela estrada. Leve a carta a Dário no pátio do castelo. O arco aceso ao lado da fogueira encurta a viagem."),
  person("nilo", camp, 5.5, -5, -1.05, "keeper", 0xba6738, "Nilo", "Guardião da fogueira",
    "Aproxime-se do arco para escolher aonde ir. Na feira de Valdória, a estrada em volta da fonte leva até as barracas."),
  person("rute", town, -10, 70, 0.38, "merchant", 0xca713b, "Rute", "Padeira da feira",
    "Eu seco as frutas no forno depois da última fornada. O pão aguenta a viagem até a serra.", { price: ["fruta", 2], goods: ["pao", 1] }),
  person("iris", town, 10, 70, -0.5, "merchant", 0x558d80, "Íris", "Boticária da feira",
    "A hortelã cresce entre as pedras da ponte. Traga madeira para o fogão e eu preparo um tônico.", { price: ["b:madeira", 4], goods: ["tonico", 1] }),
  person("bento", town, 23, 59, -0.7, "smith", 0x98624a, "Bento", "Ferreiro de Valdória",
    "Funda o minério na forja e leve a barra à bigorna. Aceito pedra para manter o forno aceso.", { price: ["b:pedra", 6], goods: ["carvao", 2] }),
  person("mara", town, 3, 83, -0.8, "guard", 0x426397, "Mara", "Guarda do portão sul",
    "Siga a avenida até a fonte. A ferraria fica a leste da praça e o castelo fica ao norte."),
  person("dario", town, -2, 14, -0.5, "guard", 0x456fba, "Dário", "Capitão da guarda",
    "A patrulha de Lia vigia a estrada da fogueira. Ela costuma mandar notícias pelo arco."),
  person("elsa", town, 3, -10, -0.25, "scribe", 0x885e98, "Elsa", "Escriba da corte",
    "O livro da coroa fala de três selos. Ivo, na Bastilha, e Sira, em Elísia, conhecem dois deles. Para achar o do castelo, olhe atrás da estante à esquerda de quem encara o trono."),
  person("joca", town, 4, 19, -1.5, "guard", 0x426397, "Joca", "Vigia do castelo",
    "O salão do trono fica atrás da porta de mármore. O capitão recebe as cartas perto do arco azul."),
  person("ivo", dark, -3, 57, 1.2, "ranger", 0x854749, "Ivo", "Batedor da Bastilha",
    "Atravesse a ponte entre as tochas. No fundo do salão, à direita do trono de ossos, uma runa vermelha marca o caminho dos mortos.", { price: ["b:obsidiana", 2], goods: ["pocao", 1] }),
  person("sira", light, -23, 55, -1.2, "keeper", 0xd1a24f, "Sira", "Guardiã de Elísia",
    "Suba ao primeiro terraço. A oeste da escadaria sul há dois vitrais azuis. Entre eles, os degraus de ouro descem para debaixo da fonte.", { price: ["b:marmore", 3], goods: ["tonico", 2] }),
];
export const CONTACTS: Contact[] = [...GATES, ...PEOPLE];

type Seal = keyof typeof RELIQUARIES;
type Vault = Base & {
  id: Seal;
  kind: "vault";
  name: string;
  color: number;
  question: string;
  choices: string[];
  answer: string;
  hint: string;
  loot: [ItemId, number][];
};
function vault(id: Seal, details: Omit<Vault, keyof Base | "kind" | "id">): Vault {
  const site = SITES.find((s) => s.id === id)!;
  const p = RELIQUARIES[id];
  return { id, kind: "vault", ...details, x: site.x + p.x + 0.5, y: site.y + p.y, z: site.z + p.z + 0.5 };
}
export const VAULTS = [
  vault("cidade", {
    name: "Arquivo da Coroa", color: 0xe9b553,
    question: "O rei se foi. De que cor são os dois estandartes que ainda guardam seu trono?",
    choices: ["Vermelhos", "Azuis", "Brancos"], answer: "Azuis",
    hint: "Olhe para o alto, atrás do trono. O tapete tem outra cor.",
    loot: [["b:estante", 6], ["reparo", 2]],
  }),
  vault("bastilha", {
    name: "Ossário do Príncipe", color: 0xf7898e,
    question: "O príncipe mandou abrir rios de lava no piso do salão do trono. Quantos correm ao lado do tapete?",
    choices: ["Dois", "Quatro", "Seis"], answer: "Dois",
    hint: "Siga o tapete vermelho e conte os canais, de um lado e do outro.",
    loot: [["b:vitral_rubro", 6], ["pocao", 2]],
  }),
  vault("santuario", {
    name: "Cripta do Espelho", color: 0xa0d8ff,
    question: "O que repousa sobre o teto desta sala, entre as árvores douradas do segundo terraço?",
    choices: ["Uma torre", "Um altar", "Um espelho d’água"], answer: "Um espelho d’água",
    hint: "Acima dos vitrais azuis, a superfície reflete o céu.",
    loot: [["b:vitral_celeste", 6], ["tonico", 2]],
  }),
];
// As câmaras só recebem um aviso de perto. Não aparecem como habitantes no minimapa.
export const VISITS = [...CONTACTS, ...VAULTS];

function unlock(c: Vault, save: Save, answer?: string): Done {
  const opened = save.vaults ?? [];
  if (opened.includes(c.id)) return { ok: false, text: "Este relicário já foi aberto." };
  if (answer !== c.answer) return { ok: false, text: c.hint };
  const loot = c.loot.slice();
  const complete = opened.length + 1 === VAULTS.length;
  if (complete) loot.push(["b:lampiao_solar", 4]);
  // O selo e todos os itens são uma só recompensa, inclusive a conclusão da coleção.
  for (const [id, n] of loot) {
    if (countOf(save, id) + n > itemLimit(id)) {
      return { ok: false, text: "Abra espaço para " + n + " × " + itemDef(id).name + ". O selo continua intacto." };
    }
  }
  for (const [id, n] of loot) give(save, id, n);
  save.vaults = [...opened, c.id];
  const items = loot.map(([id, n]) => n + " × " + itemDef(id).name).join(" · ");
  return { ok: true, text: (complete ? "Três selos reunidos! " : "Selo recuperado! ") + items };
}

// A busca só consulta colisões ao alcance da conversa. Um ponto distante nunca gera terreno.
export function contactAt(world: World, p: Base): Contact | Vault | undefined {
  let best: Contact | Vault | undefined, distance = Infinity;
  for (const c of VISITS) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    const reach = c.kind === "gate" ? 3.75 : c.kind === "vault" ? 2.6 : 3.4;
    if (Math.abs(c.y - p.y) > 1.6 || d > reach || d >= distance) continue;
    if (c.kind === "vault" && world.cell(Math.floor(c.x), c.y, Math.floor(c.z)) !== RELIQUARIES[c.id].stone) continue;
    if (world.sees(p.x, p.y + 1.25, p.z, c.x, c.y + 1.25, c.z)) {
      best = c;
      distance = d;
    }
  }
  return best;
}

// Não cair na lava, em um telhado ou em obra que já ocupava a chegada.
export function landing(world: World, gate: Gate) {
  for (const [dx, dz] of [[0, 3], [0, 2], [-1, 2], [1, 2], [0, -2]]) {
    const x = gate.x + dx, z = gate.z + dz;
    if (world.standY(x, z) !== gate.y) continue;
    const i = Math.floor(x), k = Math.floor(z);
    if (!world.solid(i, gate.y - 1, k) || world.cell(i, gate.y - 1, k) === M.LAVA || world.cell(i, gate.y - 1, k) === M.FOUNT || world.isWater(i, gate.y, k)) continue;
    if (world.solid(i, gate.y, k) || world.solid(i, gate.y + 1, k)) continue;
    return { x, z, yaw: dz < 0 ? Math.PI : gate.id === "castelo" ? -0.76 : 0 };
  }
  return null;
}

export function conversation(c: Person, s: Save) {
  if (c.id === "elsa" && s.vaults?.length === VAULTS.length) {
    return { line: "Os três selos voltaram ao livro da coroa. Acenda os lampiões solares onde erguer sua casa. A luz manterá as criaturas longe." };
  }
  if (c.id === "lia") {
    if (s.dispatch === "entregue") return { line: "Dário já enviou reforços. Guarde um pouco de pão para a próxima trilha." };
    if (s.dispatch === "levando") return { line: "Você está com a carta. Escolha Castelo de Valdória no arco e procure Dário ao lado do portal azul." };
    return { line: c.line, action: "Levar a carta a Dário" };
  }
  if (c.id === "dario") {
    if (s.dispatch === "entregue") return { line: "A estrada está sob a proteção da guarda. Elsa procura alguém de confiança. Fale com ela no salão do trono." };
    if (s.dispatch === "levando") return { line: "Reconheço o selo de Lia. Vou enviar uma patrulha antes do anoitecer. Leve comida e um tônico para o caminho.", action: "Entregar por 2 pães e 1 tônico" };
  }
  if (!c.offer) return { line: c.line };
  const { price: [id, n], goods: [goods, amount] } = c.offer;
  return { line: c.line, action: "Trocar por " + amount + " × " + itemDef(goods).name,
    price: n + " × " + itemDef(id).name + " · Na mochila, " + countOf(s, id), detail: itemDef(goods).text };
}
export function transact(c: Contact | Vault, save: Save, answer?: string): Done {
  if (c.kind === "vault") return unlock(c, save, answer);
  if (c.id === "lia" && !save.dispatch) {
    save.dispatch = "levando";
    return { ok: true, text: "Carta recebida. Encontre Dário no castelo." };
  }
  if (c.id === "dario" && save.dispatch === "levando") {
    if (countOf(save, "pao") + 2 > STACK || countOf(save, "tonico") >= STACK) return { ok: false, text: "Abra espaço para 2 pães e 1 tônico." };
    save.dispatch = "entregue";
    give(save, "pao", 2);
    give(save, "tonico", 1);
    return { ok: true, text: "Carta entregue. Você recebeu 2 pães e 1 tônico." };
  }
  if (c.kind === "gate" || !c.offer) return { ok: false, text: "Nenhuma troca disponível." };
  const { price: [id, n], goods: [item, q] } = c.offer;
  if (countOf(save, id) < n) return { ok: false, text: "Falta material para a troca." };
  if (countOf(save, item) + q > STACK) return { ok: false, text: "A pilha está cheia." };
  give(save, id, -n);
  give(save, item, q);
  return { ok: true, text: "Você recebeu " + q + " × " + itemDef(item).name + "." };
}

type Excursion = { name: string; x: number; z: number; r: number; id: string };
/** Um destino de cada tipo, escolhido pela proximidade ao arco, sem gerar terreno. */
export function routes(world: World, origin: Gate): Excursion[] {
  const names = new Set<string>();
  const list = [];
  for (const m of world.landmarksNear(origin.x, origin.z)) {
    if (names.has(m.name)) continue;
    names.add(m.name);
    list.push({ ...m, id: "trilha/" + m.x + "/" + m.z });
  }
  return list;
}

/** As entradas das construções regionais ficam ao sul. Testar também a margem
 * da estrada, caso alguém já tenha construído exatamente no eixo de chegada. */
export function arrive(world: World, target: Excursion) {
  for (const offset of [2, 1, 3, 0, -1]) {
    for (const dx of [0, -1, 1, -2, 2, -3, 3]) {
      const i = target.x + dx, k = target.z + target.r + offset;
      const x = i + 0.5, z = k + 0.5;
      const y = world.standY(x, z);
      if (y === null || y < world.groundColumn(i, k) - 1 || world.isWater(i, y, k)) continue;
      const ground = world.cell(i, y - 1, k);
      if (!ground || ground === M.LAVA || ground === M.FOUNT || world.solid(i, y, k) || world.solid(i, y + 1, k)) continue;
      return { x, z, yaw: 0 };
    }
  }
  return null;
}
