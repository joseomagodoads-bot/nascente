import { work, type Made, type Order, type Reply } from "@/game/forge";
import { World, type Chunk } from "@/game/world";

/** A linha à parte que gera o mundo. Tem uma cópia do mundo e repete nela as obras do jogador. */
const port = self as unknown as { onmessage: ((e: MessageEvent<Order>) => void) | null; postMessage(r: Reply, move: Transferable[]): void };
let world: World | null = null;
let n = 0;

port.onmessage = (e) => {
  const o = e.data;
  if (o.t === "start") {
    world = new World(o.seed, o.useLandmarks, o.useSky, o.useFrontiers, o.ruined, o.useBoreal);
    world.loadEdits(o.placed, o.carved, [], o.doors);
    for (const id of o.felled) world.felled.add(id);
    for (const k of o.crops) world.crops.add(k);
    return;
  }
  if (!world) return;
  if (o.t === "edit") {
    for (const it of o.edits) world.apply(it);
    n = o.n;
  } else if (o.t === "forget") world.forget(o.x, o.z, o.keep);
  else {
    const made = work(world, o.job);
    // A cópia daqui continua viva: o que viaja é outra.
    if (made.chunk) made.chunk = copy(made.chunk);
    port.postMessage({ made, n }, buffers(made));
  }
};

function copy(c: Chunk): Chunk {
  return { ...c, vox: c.vox.slice(), deep: c.deep?.slice(), col: c.col.slice(), bio: c.bio.slice() };
}

function buffers(m: Made): Transferable[] {
  const out: Transferable[] = [];
  if (m.chunk) out.push(m.chunk.vox.buffer as ArrayBuffer, m.chunk.col.buffer as ArrayBuffer, m.chunk.bio.buffer as ArrayBuffer);
  if (m.chunk?.deep) out.push(m.chunk.deep.buffer as ArrayBuffer);
  if (m.paint) out.push(m.paint.buffer as ArrayBuffer);
  if (m.mesh?.skyline) out.push(m.mesh.skyline.buffer as ArrayBuffer);
  for (const g of [...Object.values(m.meshes ?? {}), m.mesh]) {
    if (g) for (const a of [g.pos, g.nrm, g.col, g.ext, g.idx]) out.push(a.buffer as ArrayBuffer);
  }
  return out;
}
