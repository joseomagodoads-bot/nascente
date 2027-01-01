import { ORE_IDS, ORES, type OreId } from "@/game/ores";

// IDs gravados na mochila. Os números da rocha são independentes da ordem
// em que cada bioma decide gerar seus veios.
export const WOODS = [
  ["betula", "bétula", 0xe9cd9c, "vidraca"],
  ["pinho", "pinho", 0xb77a43, "travessa"],
  ["mangue", "mangue", 0xb44b33, "arco"],
  ["escura", "madeira escura", 0x745170, "grade"],
  ["celestial", "madeira celestial", 0xffcb6b, "sol"],
  ["abissal", "madeira abissal", 0x8e3545, "presa"],
] as const;
export type Wood = typeof WOODS[number][0];
export type LeafStyle = "grade" | "arco" | "presa" | "travessa" | "sol" | "vidraca" | "gema" | "placa";
export type Inlay = "passo" | "folego" | "guarda" | "mina" | "brasa";
export const INLAY: Record<Inlay, { name: string; text: string }> = {
  passo: { name: "Passo", text: "Aumenta em 18% a velocidade a pé." },
  folego: { name: "Fôlego", text: "Acelera em 35% a recuperação de fôlego." },
  guarda: { name: "Guarda", text: "Reduz em 12% o dano de golpes diretos de criaturas." },
  mina: { name: "Escavação", text: "Acelera em 25% a quebra de blocos naturais no modo Construir." },
  brasa: { name: "Braseiro", text: "Reduz em 25% o dano contínuo de fogo e veneno." },
};
const design: Record<OreId, [Inlay, LeafStyle]> = {
  carvao: ["mina","grade"], cobre: ["passo","arco"], ferro: ["guarda","grade"],
  prata: ["folego","vidraca"], ouro: ["folego","sol"], mitril: ["passo","gema"],
  gelaria: ["brasa","vidraca"], umbrita: ["guarda","gema"], solarita: ["brasa","sol"],
  adamante: ["guarda","placa"], draconita: ["brasa","presa"], platina: ["passo","placa"],
  cobalto: ["mina","travessa"], nitrio: ["passo","vidraca"], oricalco: ["mina","sol"],
  magistrel: ["folego","gema"], verdita: ["folego","arco"], brejita: ["folego","travessa"],
  kheprita: ["brasa","arco"], infernita: ["brasa","presa"], estanho: ["mina","placa"],
  zinco: ["passo","grade"], titanio: ["guarda","placa"], tungstenio: ["guarda","presa"],
  niquel: ["mina","arco"],
};
export const MINERALS = ORE_IDS.map((ore, i) => ({
  ore, name: ore === "carvao" ? "coque" : ORES[ore].name.toLowerCase(),
  color: ore === "carvao" ? 0x716c80 : ORES[ore].color,
  inlay: design[ore][0], style: design[ore][1],
  tile: 197 + i, beacon: 222 + i,
}));
export const STONE_IDS = Object.fromEntries(MINERALS.flatMap(s => [
  ["PISO_" + s.ore, s.tile], ["BALIZA_" + s.ore, s.beacon],
])) as Record<`PISO_${OreId}` | `BALIZA_${OreId}`, number>;
export function floorPower(m: number): Inlay | undefined {
  return m >= 197 && m < 222 ? MINERALS[m - 197].inlay : undefined;
}
export type DoorStyle = { style: LeafStyle; color: number; metal: boolean; trim: number };
const styles = new Map<string, DoorStyle>();
for (const [id, , color, style] of WOODS) {
  styles.set("porta_" + id, { style, color, metal:false, trim: id === "abissal" ? 0xff794e : 0xffd185 });
}
for (const {ore, style, color} of MINERALS) {
  styles.set("porta_" + ore, { style, color, metal:true,
    trim: ore === "carvao" ? 0xff8f37 : ORES[ore].glow ? color : 0xffda8a });
}
export const doorStyle = (id: string) => styles.get(id);
export const mineralText = new Map<string, string>();
for (const {ore, inlay} of MINERALS) {
  mineralText.set("piso_" + ore, INLAY[inlay].name + ". " + INLAY[inlay].text + " Só funciona com os pés sobre este piso.");
  mineralText.set("baliza_" + ore, "Ilumina passagens e inibe o surgimento de criaturas comuns nas proximidades.");
}
export const sealItems = [
  { id: "selo_verdita", name: "Selo de verdita", color: 0xa5d852, group: "uso", text: "Quebre o selo para recuperar 65% da vida." },
  { id: "selo_gelaria", name: "Selo de gelária", color: 0x8fc8ff, group: "uso", text: "Quebre o selo para recuperar todo o fôlego." },
  { id: "selo_solarita", name: "Selo de solarita", color: 0xffd66f, group: "uso", text: "Quebre o selo para recuperar 55% da vida e 55% do fôlego." },
] as const;
export type Seal = typeof sealItems[number]["id"];
