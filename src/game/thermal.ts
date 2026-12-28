import { M } from "@/game/blocks";
import { blockIndex } from "@/game/content";
import type { Flow } from "@/game/flow";
import type { World } from "@/game/world";

type Cell = { x: number; y: number; z: number };
const faces = [[0,0,0],[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]] as const;

/** Somente a parte já visível pode reagir. O produto entra no mesmo registro
 * das obras para que ele sobreviva ao descarregamento do terreno. */
export function coolLava(world: World, water: Flow, lava: Flow,
  permitted: (p: Cell) => boolean, cooled: (p: Cell, block: number) => void, near?: Cell) {
  let count = 0;
  for (const cell of lava.active(near)) {
    const { x, y, z } = cell;
    if (!faces.some(([a,b,c]) => water.look(x+a,y+b,z+c) ||
      (world.has(x+a,z+c) && world.isWater(x+a,y+b,z+c)))) continue;
    if (!permitted(cell)) continue;
    const block = blockIndex(lava.source(x,y,z) ? "obsidiana" : "basalto");
    if (!world.placeCell(x,y,z,block,true)) continue;
    cooled(cell, block);
    if (++count >= 8) break;
  }
  return count;
}

/** O material sobre o qual o personagem pisa só afeta quem está no chão. */
export function footing(material: number) {
  if (material === M.ICE) return { speed: 1, traction: 0.18 };
  if (material === M.MUD) return { speed: 0.64, traction: 1.1 };
  if (material === M.SAND || material === M.SNOW) return { speed: 0.87, traction: 0.9 };
  if (material === M.PATH) return { speed: 1.08, traction: 1 };
  return { speed: 1, traction: 1 };
}

export function contact(material: number, inLava: boolean, wet: boolean) {
  if (inLava || material === M.LAVA) return { loss: 0.12, name: "Lava", jet: false };
  if (material === M.MAGMA) return { loss: wet ? 0 : 0.05, name: "Magma", jet: wet };
  if (material === M.CACTUS) return { loss: 0.03, name: "Cacto", jet: false };
  return { loss: 0, name: "", jet: false };
}

/** Mede o contato na área dos pés. Um fio caindo na cabeça também queima.
 * As amostras repetidas na mesma célula custam uma consulta só. */
export function lavaDepth(flow: Flow, x: number, y: number, z: number, radius = 0.21, height = 1.76) {
  let depth = 0;
  for (let a = Math.floor(x-radius); a <= Math.floor(x+radius); a++) {
    for (let c = Math.floor(z-radius); c <= Math.floor(z+radius); c++) {
      for (let b = Math.floor(y); b <= Math.floor(y+height); b++) {
        if (!flow.look(a,b,c)) continue;
        const top = flow.surfaceAt(a,b,c);
        if (top !== null) depth = Math.max(depth, Math.min(top,y+height) - Math.max(y,b));
        if (depth >= height) return depth;
        if (top !== null) b = Math.max(b, Math.ceil(top)-1);
      }
    }
  }
  return depth;
}
