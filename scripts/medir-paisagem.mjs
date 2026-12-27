// Node 24. A mesma semente e os mesmos quadrantes em cada revisão.
// Conta apenas os atributos e índices da geometria. Não estima VRAM ou FPS.
import { registerHooks } from "node:module";
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL("../src/" + spec.slice(2) + ".ts", import.meta.url).href : spec, context);
  },
});
const { World } = await import("@/game/world");
const { meshChunk, meshFar } = await import("@/game/mesher");
const seed = 42;
const world = new World(seed, true);
const centers = [[8, 9], [10, 17], [11, 1], [8, 15]];
const far = [];
const near = [];
function count(meshes) {
  let triangles = 0;
  let geometryBytes = 0;
  for (const m of meshes) {
    if (!m) continue;
    triangles += m.idx.length / 3;
    for (const a of [m.pos, m.nrm, m.col, m.ext, m.idx]) geometryBytes += a.byteLength;
  }
  return { triangles, geometryBytes };
}
for (const [x, z] of centers) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) far.push(meshFar(world, x + dx, z + dz));
  }
  for (let dx = 0; dx < 4; dx++) {
    for (let dz = 0; dz < 4; dz++) near.push(meshChunk(world, world.chunk(x * 4 + dx, z * 4 + dz)));
  }
}
console.log(JSON.stringify({
  seed, centers, farTiles: far.length, far: count(far), chunks: near.length,
  near: count(near.flatMap(Object.values)), leaves: count(near.map(m => m.leaves)),
}, null, 2));
