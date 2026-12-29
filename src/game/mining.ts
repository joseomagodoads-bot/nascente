import { DEFS, M, ORE_BLOCK } from "@/game/blocks";
import { BLOCKS } from "@/game/content";
import { toolForMaterial, toolLeft, toolLevel, TOOL_NAME, type Gear, type ToolKind } from "@/game/gear";
import { ORES, type Vein } from "@/game/ores";

/** O motor e a mira consultam a mesma regra. Uma obra é sempre devolvida por inteiro. */
export type DigPlan = {
  /** O veio solto tem batidas próprias e renasce sem alterar o terreno. */
  vein?: { source: Vein; hits: number; done: number };
  material: number;
  placed: number | undefined;
  tool: ToolKind;
  level: number;
  selected: Gear["selectedTool"];
  rate: number;
  seconds: number;
  name: string;
  label: string;
  why: string;
};

type Cell = { x: number; y: number; z: number };
export type Dig = Cell & { plan: DigPlan; progress: number; beat: number };

/** Fração removida em um passo de 1/20 s. A quebra sem a ferramenta
 * apropriada só vale para materiais comuns. Veios raros ficam protegidos. */
export function breakTicks(hardness: number, harvest: boolean, speed: number) {
  if (hardness < 0 || speed <= 0) return Infinity;
  if (hardness === 0) return 1;
  const progress = Math.fround(Math.fround(Math.fround(speed) / Math.fround(hardness)) / (harvest ? 30 : 100));
  return Math.ceil(Math.fround(1 / progress));
}

export function toolRate(g: Gear, tool: ToolKind): number {
  if (!g.tools[tool]) return 1;
  if (toolLeft(g, tool) === 0) return 0.5;
  return 1 + (g.charms[tool].presteza ?? 0) * 0.35;
}

/** O primeiro nível de picareta que extrai cada minério é o ponto de partida da velocidade. */
export function digPlan(g: Gear, material: number, placed?: number, bareHand = false): DigPlan {
  const def = DEFS[material];
  const ore = def?.ore && ORES[def.ore];
  const drop = placed ?? def?.drop;
  const tool = toolForMaterial(material);
  const selected = g.selectedTool ?? "auto";
  const need = def?.need ?? (tool === "picareta" && def?.hard > 0.2 ? 1 : 0);
  const level = toolLevel(g, tool);
  const rate = toolRate(g, tool);
  const name = (placed === undefined ? ore?.name : undefined) ?? BLOCKS[drop]?.name ?? "Bloco";
  const worn = !!g.tools[tool] && !toolLeft(g, tool);
  let label = level ? TOOL_NAME[tool] + (worn ? " gasta" : " · nv. " + level) : "À mão";
  let why = "";
  let seconds = def?.hard ?? 0;
  if (!def || material === M.AIR) {
    why = "Saia da construção para interagir.";
  } else if (material === M.LAVA) {
    why = "Recolha com um balde de ferro.";
  } else if (material === M.BEDROCK) {
    why = "Rocha-mãe indestrutível.";
  } else if (bareHand) {
    // O poder dispensa ferramenta. Líquidos, vazio e limites físicos continuam intactos.
    return { material, placed, tool, selected, level: 0, rate: 1, seconds: 0, name, label: "À mão · instantâneo", why: "" };
  } else if (placed !== undefined) {
    // Desmontar a própria obra não gasta a ferramenta nem duplica materiais.
    seconds = Math.max(0.12, Math.min(0.55, 0.16 + (def.hard - 0.7) * 0.15));
    label = "Desmontar";
  } else if (selected !== "auto" && selected !== tool) {
    label = TOOL_NAME[selected];
    why = `Use ${TOOL_NAME[tool].toLowerCase()}${need ? " de nível " + need : ""} ou escolha o modo automático.`;
  } else if (level < need || (ore && worn)) {
    const name = TOOL_NAME[tool].toLowerCase();
    why = worn
      ? `Conserte ${tool === "machado" ? "o" : "a"} ${name} na mochila.`
      : `Requer ${name} de nível ${need}.`;
    if (!level && need === 1) why = "Faça uma picareta na bancada.";
  } else if (material === M.STONE) {
    const speed = [1, 2, 4, 6, 8, 12, 16, 20, 24][level] ?? 1;
    const efficiency = toolLeft(g, tool) ? g.charms[tool].presteza ?? 0 : 0;
    const bonus = speed > 1 && efficiency ? efficiency * efficiency + 1 : 0;
    seconds = breakTicks(1.5, true, worn ? 1 : speed + bonus) / 20;
  } else if (!level) {
    seconds = def.hard > 0.2 ? breakTicks(def.hard * 1.5, true, 1) / 20 : seconds;
  } else {
    const bonus = Math.max(0, level - Math.max(1, need));
    seconds /= (1 + 0.45 * bonus) * rate;
  }
  return {
    material,
    placed,
    tool,
    selected,
    level,
    rate,
    seconds: why ? Infinity : Math.max(0.09, seconds),
    name,
    label,
    why,
  };
}

/** Trocar de alvo, de material na mesma posição ou de ferramenta reinicia as rachaduras. */
export function sameDig(
  dig: Dig,
  cell: Cell | null,
  material: number,
  placed: number | undefined,
  g: Gear,
  vein?: Vein,
): boolean {
  const plan = dig.plan;
  return (
    !!cell &&
    dig.x === cell.x &&
    dig.y === cell.y &&
    dig.z === cell.z &&
    plan.vein?.source.id === vein?.id &&
    plan.material === (vein && material === M.AIR ? ORE_BLOCK[vein.ore] : material) &&
    plan.placed === placed &&
    plan.selected === (g.selectedTool ?? "auto") &&
    plan.level === toolLevel(g, plan.tool) &&
    plan.rate === toolRate(g, plan.tool)
  );
}

/** A fração conquistada antes de pular ou mergulhar não muda retroativamente. */
export function digRate(g: Gear, tool: ToolKind, submerged: boolean, airborne: boolean, haste = 1, fatigue = 1): number {
  const tide = toolLeft(g, tool) > 0 ? (g.charms[tool].mare ?? 0) : 0;
  let speed = Math.fround(Math.fround(haste) * Math.fround(fatigue));
  if (submerged) speed *= 0.2 + 0.8 * (tide / 3);
  return airborne ? speed / 5 : speed;
}

const FACES = [
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, -1, 0],
];

/**
 * Ressonância. Só segue faces efetivamente quebradas. O chamador confere o veio,
 * a permissão, a mochila e a ferramenta a cada bloco antes de removê-lo.
 */
export function followSeam(
  first: Cell,
  level: number,
  extract: (x: number, y: number, z: number) => boolean,
): Cell[] {
  const cells = [first];
  const limit = 1 + Math.min(3, Math.max(0, Math.floor(level))) * 2;
  for (let i = 0; i < cells.length && cells.length < limit; i++) {
    for (const [dx, dy, dz] of FACES) {
      const x = cells[i].x + dx;
      const y = cells[i].y + dy;
      const z = cells[i].z + dz;
      if (cells.some((c) => c.x === x && c.y === y && c.z === z) || !extract(x, y, z)) continue;
      cells.push({ x, y, z });
      if (cells.length === limit) break;
    }
  }
  return cells;
}
