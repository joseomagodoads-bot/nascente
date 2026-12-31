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
  route?: {dx: number; dz: number; speed: number};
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

// As rotas ficam no calçamento das quatro avenidas, dentro da área protegida.
// Coordenadas relativas à cidade. Os postos nos portões ficam fora do vão livre.
function patrol(c: Person, dx: number, dz: number, speed: number): Person {
  return { ...c, yaw: Math.atan2(dx, dz), route: { dx, dz, speed } };
}
const soldiers = [
  person("dante", town, -3, 105, 0.2, "guard", 0x163887, "Dante", "Guarda da ponte de Valdória",
    "Bem-vindo a Valdória! Do outro lado do portão, procure o arco verde para viajar até o pátio do castelo."),
  person("yara", town, 3, 105, -0.2, "guard", 0x163887, "Yara", "Guarda da ponte de Valdória",
    "Se a travessia foi longa, pare na feira. A primeira barraca à direita tem um tônico que devolve o fôlego."),
  person("caio", town, -3, 33, 0.26, "guard", 0x264c89, "Caio", "Lanceiro da Coroa",
    "Entregas para o capitão? Passe pelo portão e vire à esquerda. Dário fica de olho no arco azul."),
  person("talia", town, 3, 33, -0.26, "guard", 0x30528b, "Tália", "Lanceira da Coroa",
    "Quando me escalaram aqui, achei que ia guardar ouro. A coisa mais valiosa lá dentro é o livro de Elsa."),
  person("omar", town, -4, -1, 0.45, "guard", 0x203360, "Omar", "Guarda de honra",
    "Já vi a escriba passar atrás da estante com uma lamparina. Depois disso, fiquei ouvindo passos debaixo do mármore."),
  person("maia", town, 4, -1, -0.45, "guard", 0x243d75, "Maia", "Guarda de honra",
    "O rei mandou lavar o tapete três vezes antes de partir. Ninguém ousou tirar os estandartes do lugar."),
  person("breno", town, -3, 85, 0.51, "guard", 0x345a86, "Breno", "Soldado da ponte sul",
    "O pessoal da feira monta as barracas logo depois do arco verde. Os pães da Rute costumam acabar primeiro."),
  person("salma", town, -3, -85, 2.63, "guard", 0x375780, "Salma", "Sentinela do norte",
    "Veio pela ponte norte? Contorne a muralha do castelo. A entrada principal dá para a feira, do outro lado."),
  person("rui", town, 3, -85, -2.63, "guard", 0x2f517e, "Rui", "Vigia da ponte norte",
    "Volte com provisões se for subir a serra. Uma torta de frutas me sustenta mais que um pão."),
  person("agnes", town, 85, -3, 1.12, "guard", 0x365484, "Agnes", "Sentinela do leste",
    "Quem entra com a ferramenta lascada segue para a ferraria, ao sul. Fica na altura da praça da fonte."),
  person("nero", town, 85, 3, 2.04, "guard", 0x2d457d, "Nero", "Soldado da ponte leste",
    "Bento me ensinou a escolher a ferramenta certa. Pedra pede picareta, tronco pede machado e terra pede pá."),
  person("bela", town, -85, 3, -2.04, "guard", 0x2f5576, "Bela", "Sentinela do oeste",
    "À noite eu procuro a luz no alto das torres. Quando vejo as bandeiras azuis, sei que cheguei em casa."),
  person("saul", town, -85, -3, -1.12, "guard", 0x2b4870, "Saul", "Soldado da ponte oeste",
    "Se vier de longe, abra o mapa e marque a cidade. Na volta, use um dos arcos para chegar à fogueira."),
  patrol(person("nara", town, -2, 36, 0, "guard", 0x335c88, "Nara", "Ronda da feira",
    "Faço a ronda na avenida da feira. Se ouvir uma martelada mais alta que as outras, é o aprendiz do Bento."), 0, 9.5, 1.15),
  patrol(person("gil", town, 1, -77, 0, "guard", 0x315274, "Gil", "Ronda do norte",
    "Os guardas nos avisam de cima. Daqui de baixo a gente só vê as pontas dos telhados."), 0, 39, 1.28),
  patrol(person("levi", town, 40, -1, 0, "guard", 0x294f80, "Levi", "Ronda do leste",
    "Levo recados da ponte até o castelo. Hoje pediram mais lanternas para a troca de guarda."), 37, 0, 1.34),
  patrol(person("zelia", town, -73, 1, 0, "guard", 0x31557c, "Zélia", "Ronda do oeste",
    "Ontem um recruta passou por mim com a carta da Lia. Foi parar na muralha errada. Dário atende no pátio do castelo."), 35, 0, 1.19),
];
const neighbors = [
  person("cora", town, -10, 59, 0.55, "merchant", 0x8a3c35, "Cora", "Fruteira",
    "Essas vieram do pomar hoje cedo. Troco uma cesta por trigo para a massa da minha irmã.", { price: ["trigo", 3], goods: ["fruta", 2] }),
  person("tomas", town, 10, 59, -0.48, "smith", 0x976238, "Tomás", "Carpinteiro da feira",
    "Quer fazer uma porta? Na bancada, alinhe seis tábuas de madeira em duas colunas de três. Tenho um feixe já cortado.", { price: ["carvao", 3], goods: ["b:madeira", 6] }),
  person("luzia", town, -6, 64, 2.28, "keeper", 0xc4792a, "Luzia", "Acendedora de lampiões",
    "Sempre levo uma lanterna de reserva. Se tiver carvão para a próxima ronda, pode ficar com ela.", { price: ["carvao", 2], goods: ["b:lanterna", 1] }),
  person("noe", town, 6, 63, -1.31, "scribe", 0x536f80, "Noé", "Cartógrafo",
    "Risquei a rota até o castelo neste mapa. Fique de costas para o portal da feira, contorne a fonte e siga em frente."),
  person("dalva", town, -3, 78, 1.76, "merchant", 0xb0592e, "Dalva", "Confeiteira",
    "Cortei a primeira torta para o pessoal da ponte. Ainda tenho uma inteira se você trouxer fruta para o recheio.", { price: ["fruta", 4], goods: ["torta", 1] }),
  person("dimas", town, 3, 45, -1.31, "smith", 0x89634f, "Dimas", "Telheiro",
    "A argila do fundo do rio dá uma telha vermelha que dura gerações. Traga um pouco e eu lhe dou parte da fornada.", { price: ["b:argila", 5], goods: ["b:telha_vermelha", 4] }),
  person("elis", town, 3, 41, -1.61, "merchant", 0x357673, "Elis", "Vidraceira",
    "Deixe um vão para a janela antes de subir o telhado. Eu tenho duas prontas, mas falta vidro para a próxima encomenda.", { price: ["b:vidro", 3], goods: ["b:janela", 2] }),
  person("teo", town, 19, 62, -0.81, "smith", 0x845742, "Teo", "Aprendiz de ferreiro",
    "Ainda estou aprendendo a dar fio às lâminas. Um kit meu já dá para recuperar uma ferramenta gasta.", { price: ["barra_ferro", 1], goods: ["reparo", 1] }),
  person("elias", town, -47, -3, 0.21, "merchant", 0x627843, "Elias", "Hortelão",
    "Plante em terra arada. Quando as espigas ficarem douradas, guarde umas sementes para o próximo plantio.", { price: ["fruta", 2], goods: ["b:sementes", 3] }),
  person("luan", town, -66, -3, 0.41, "ranger", 0x4d703f, "Luan", "Rastreador do bosque",
    "Na bancada, um tronco de carvalho rende quatro tábuas. Levo dois para cada porta e ainda sobra madeira."),
  person("ines", town, 55, 3, -2.78, "scribe", 0x744976, "Inês", "Arquivista",
    "Eu copio os livros e Elsa guarda os originais. Ela ainda procura quem consiga ler os três selos da coroa."),
  person("filipe", town, 71, 3, 3.12, "smith", 0x975c3c, "Filipe", "Canteiro",
    "As quinas desta muralha são todas lavradas à mão. Quer um acabamento assim na sua casa?", { price: ["b:pedra", 6], goods: ["b:pedra_lavrada", 4] }),
  person("ira", town, -3, -51, 1.54, "keeper", 0x6c4d82, "Ira", "Zeladora das lanternas",
    "Os lampiões solares afastam as criaturas. Procure Elsa no castelo para saber por que a coroa os guardou."),
  person("bina", town, -3, -71, 1.28, "merchant", 0x916427, "Bina", "Moleira",
    "Deixo o trigo descansando antes de moer. Separei um pouco para o viajante que me trouxer lenha.", { price: ["b:madeira", 5], goods: ["trigo", 2] }),
  patrol(person("aline", town, 1, 44, 0, "scribe", 0x954540, "Aline", "Mensageira da corte",
    "A cada viagem levo a lista de pedidos da feira até os guardas. O capitão cuida pessoalmente das cartas de Lia."), 0, -8, 1.08),
  patrol(person("raoni", town, -42, -1, 0, "ranger", 0x517454, "Raoni", "Guia da estrada",
    "Se o caminho de volta sumir no meio da mata, procure a fogueira no mapa. É lá que a Lia espera as notícias da cidade."), -34, 0, 1.23),
];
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
  ...soldiers, ...neighbors,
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

// A simulação pertence à partida. O minimapa, a conversa e a cena leem as
// mesmas posições sem alterar os pontos iniciais nem gerar terreno à distância.
export class CityResidents {
  private readonly walkers: {actor: Person; start: Person; time: number}[] = [];
  readonly contacts = CONTACTS.map(c => {
    if (c.kind === "gate" || !c.route) return c;
    const actor = { ...c, stride: 0, moving: 0 };
    this.walkers.push({ actor, start: c, time: 0 });
    return actor;
  });
  readonly visits = [...this.contacts, ...VAULTS];

  advance(dt: number, p: Base) {
    for (const w of this.walkers) {
      const { actor, start } = w;
      const { dx, dz, speed } = start.route!;
      const duration = Math.hypot(dx, dz) / speed;
      // A cada ponta, parar, virar e só depois seguir no sentido oposto.
      const leg = duration + 2;
      const close = Math.abs(p.y - actor.y) <= 1.6 && (actor.x - p.x) ** 2 + (actor.z - p.z) ** 2 <= 3.4 ** 2;
      if (!close) w.time = (w.time + dt) % (leg * 2);
      const back = w.time >= leg, t = w.time % leg;
      const u = Math.min(t / duration, 1);
      const distance = back ? 1 - u : u;
      actor.x = start.x + dx * distance;
      actor.z = start.z + dz * distance;
      actor.stride = t * speed * Math.PI / 0.49;
      const moving = !close && t < duration;
      actor.moving = Math.max(0, Math.min(1, (actor.moving ?? 0) + (moving ? 1 : -1) * dt * 8));
      const turn = Math.min(1, Math.max(0, (t - duration - 0.5) / 0.9));
      const yaw = close ? Math.atan2(p.x - actor.x, p.z - actor.z)
        : start.yaw + Math.PI * ((back ? 1 : 0) + turn * turn * (3 - 2 * turn));
      const delta = yaw - actor.yaw;
      actor.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 10);
    }
  }
}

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
export function contactAt(world: World, p: Base, visits = VISITS): Contact | Vault | undefined {
  let best: Contact | Vault | undefined, distance = Infinity;
  for (const c of visits) {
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
