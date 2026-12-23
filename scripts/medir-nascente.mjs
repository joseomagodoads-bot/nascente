// Node 24. Execute da raiz do jogo. Só simula o terreno e não lê o save do navegador.
import { registerHooks } from "node:module";
import { createHash } from "node:crypto";
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL("../src/" + spec.slice(2) + ".ts", import.meta.url).href : spec, context);
  },
});
const { World, CHUNK, SPAWN_X, SPAWN_Z } = await import("../src/game/world.ts");
const { LANDMARKS } = await import("../src/game/structures.ts");

function snapshot(w) {
  // Apenas os dois conjuntos de arrays da simulação. Exclui malhas, texturas, worker e heap.
  let plantas = 0, voxels = 0;
  for (const p of w.plans.values()) plantas += p.v.byteLength;
  for (const c of w.chunks.values()) voxels += c.vox.byteLength;
  return { chunks: w.chunks.size, bytesDosVoxels: voxels, bytesDasPlantas: plantas };
}

function probe(regional) {
  const w = new World(42, regional);
  const hash = createHash("sha256");
  const visit = (x, z) => hash.update(w.chunk(x, z).vox);
  const x0 = Math.floor(SPAWN_X / CHUNK), z0 = Math.floor(SPAWN_Z / CHUNK);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) visit(x0 + i, z0 + j);
  const inicio = snapshot(w);
  // Um ponto a cada 128 blocos. Percurso de 21 x 21 pontos, com descarte real após cada passo.
  for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
    const x = x0 + i * 8, z = z0 + j * 8;
    visit(x, z);
    w.forget(x * CHUNK + 8, z * CHUNK + 8, 11);
  }
  const fim = snapshot(w);
  const retorno = w.chunk(x0, z0);
  const ref = new World(42, regional).chunk(x0, z0);
  const minis = w.minisIn(0, 0, 1023, 1023);
  const marcos = minis.filter((m) => m.landmark).length;
  const walk = new World(42, regional);
  let pico = 0;
  const visits = new Set();
  for (let step = 0; step <= 160; step++) {
    const x = x0 + step;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      walk.chunk(x + i, z0 + j);
      visits.add([x + i, z0 + j].join("/"));
    }
    walk.forget(x * CHUNK + 8, SPAWN_Z, 11);
    pico = Math.max(pico, walk.chunks.size);
  }
  return { inicio, fim, sha256_466_terrenos: hash.digest("hex"),
    mesmoTerrenoAoVoltar: Buffer.from(retorno.vox).equals(Buffer.from(ref.vox)),
    pequenas: minis.length - marcos, marcos,
    caminhada: { distancia: 160 * CHUNK, chunksVisitados: visits.size, picoAposDescarte: pico, final: snapshot(walk) } };
}
console.log(JSON.stringify({ seed: 42, compativel: probe(false), ...(LANDMARKS ? { novo: probe(true) } : {}) }, null, 2));
if (LANDMARKS) {
  const { GATES, routes, arrive } = await import("../src/game/crossroads.ts");
  let n = 0, dry = 0;
  for (const seed of [0, 1, 2, 42, 123, 678, 1234, 7894, 56_789, 999_999_999]) {
    const w = new World(seed, true);
    for (const g of GATES) for (const t of routes(w, g)) {
      n++;
      if (arrive(w, t)) dry++;
    }
  }
  console.log("Chegadas disponíveis nas dez sementes", dry, "/", n);
}
