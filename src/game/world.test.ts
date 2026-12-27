import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// O atalho "@/" só existe no empacotador; aqui ele vira o caminho de verdade.
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, WORLD, MIN_Y, MAX_Y, WATER, CAVE_NAME, caveLayer, oreBands, cellAt, cellKey, chunkId, chunkX, chunkZ, rekey } = await import("./world.ts");
const { work } = await import("./forge.ts");

const FAR = [[-40, -7], [131, -52], [-3000, 4100], [21000, -21000]];

test("número de célula e de pedaço vai e volta, também no negativo", () => {
  for (const [x, y, z] of [[0, 0, 0], [-1, 5, -1], [-499_000, 143, 499_000], [1023, 60, 7]]) assert.deepEqual(cellAt(cellKey(x, y, z)), [x, y, z]);
  for (const [x, z] of [[0, 0], [-1, -1], [31_000, -31_000]]) assert.deepEqual([chunkX(chunkId(x, z)), chunkZ(chunkId(x, z))], [x, z]);
  const old = 700 + 300 * WORLD + 64 * WORLD * WORLD;
  assert.deepEqual(cellAt(rekey(old)), [700, 64, 300]);
});

test("o mundo é igual não importa a ordem em que se anda", () => {
  const a = new World(77);
  const b = new World(77);
  for (const [x, z] of FAR) a.chunk(x, z);
  for (const [x, z] of [...FAR].reverse()) {
    b.chunk(x + 1, z);
    assert.deepEqual(Buffer.from(b.chunk(x, z).vox), Buffer.from(a.chunk(x, z).vox), `${x},${z}`);
  }
});

test("fora do continente há chão, biomas variados e água funda", () => {
  const w = new World(1234);
  const seen = new Set<string>();
  let deep = 0;
  for (let i = 0; i < 1600; i++) {
    const x = -6000 + (i % 40) * 300;
    const z = -6000 + Math.floor(i / 40) * 300;
    const h = w.heightAt(x, z);
    assert.ok(h > 3 && h < MAX_Y - 20);
    if (h < WATER - 4) deep++;
    seen.add(w.biomeId(x, z));
  }
  assert.equal(seen.size, 7);
  assert.ok(deep > 40 && deep < 500, `água funda em ${deep} de 1600`);
});

test("obra longe do centro fica, some da memória e volta", () => {
  const w = new World(5);
  const [x, z] = [-2405, 3310];
  const y = w.standY(x, z);
  assert.ok(y !== null);
  assert.ok(w.placeCell(x, y, z, 2));
  assert.ok(w.breakCell(x, y - 1, z) !== null);
  w.forget(0, 0, 4);
  assert.equal(w.has(x, z), false);
  assert.equal(w.solid(x, y, z), true);
  assert.equal(w.solid(x, y - 1, z), false);
  const again = new World(5);
  const e = w.exportEdits();
  again.loadEdits(e.placed, e.carved);
  assert.equal(again.cell(x, y, z), w.cell(x, y, z));
  assert.deepEqual(w.restore(x, z, 3), [2]);
  assert.equal(w.solid(x, y, z), false);
  assert.equal(w.solid(x, y - 1, z), true);
});

test("a cópia do mundo que recebe as mudanças monta a mesma malha", () => {
  const main = new World(9);
  const twin = new World(9);
  const [cx, cz] = [-30, 12];
  twin.chunk(cx, cz);
  main.onEdit = (e) => twin.apply(e);
  const x = cx * 16 + 4;
  const z = cz * 16 + 4;
  const y = main.standY(x, z)!;
  main.placeCell(x, y, z, 1);
  main.breakCell(x + 1, main.groundColumn(x + 1, z) - 1, z);
  const job = { t: "near", x: cx, z: cz, lush: 1 } as const;
  const [a, b] = [work(main, job), work(twin, job)];
  assert.deepEqual(a.meshes!.solid, b.meshes!.solid);
  assert.ok(a.meshes!.solid!.pos.every((v) => v > -2 && v < 160), "posições contam a partir do pedaço");
});

const { DEFS, M, ORE_BLOCK } = await import("./blocks.ts");
const { caveBand } = await import("./mesher.ts");
const { ORE_IDS } = await import("./ores.ts");

test("subsolo sob demanda mantém chaves antigas e obras nos dois lados de Y zero", () => {
  const world = new World(9);
  const x = -319_293, z = 278_454;
  assert.equal(world.chunk(x >> 4, z >> 4).deep, undefined);
  const cells = [1, 0, -1, -75, MIN_Y];
  for (const y of cells) {
    const key = cellKey(x, y, z);
    assert(Number.isSafeInteger(key));
    assert.deepEqual(cellAt(key), [x, y, z]);
    if (world.cell(x, y, z)) assert.notEqual(world.breakCell(x, y, z), null);
    assert.equal(world.cell(x, y, z), M.AIR);
  }
  assert.equal(world.solid(x, MIN_Y - 1, z), false);
  assert.equal(world.wall(x, MIN_Y - 2, z), false);
  assert.equal(world.floorY(x, z, MIN_Y) < MIN_Y, true);
  assert.equal(world.placeCell(x, MIN_Y - 1, z, 2), false);
  assert.equal(world.breakCell(x, MIN_Y - 1, z), null);
  assert.equal(world.placeCell(x, MIN_Y, z, 2), true);
  const edited = world.exportEdits();
  world.forget(0, 0, 2);
  const copy = new World(9);
  copy.loadEdits(edited.placed, edited.carved);
  for (const w of [world, copy]) {
    for (const y of cells) assert.equal(w.cell(x, y, z), y === MIN_Y ? M.STONE : M.AIR);
    assert.equal(w.breakCell(x, MIN_Y, z), 2);
    assert.equal(w.cell(x, MIN_Y, z), M.AIR);
  }
});

test("as doze camadas têm veios acessíveis e cada bioma tem seu minério", () => {
  const world = new World(9);
  const areas = [
    [530, 616, "verdita"], [190, 770, "brejita"], [839, 811, "kheprita"],
    [750, 109, "gelaria"], [100, 461, "umbrita"], [873, 422, "solarita"], [275, 155, "infernita"],
  ] as const;
  const observed = new Set<string>();
  const levels = new Set<number>();
  for (const [x, z, ore] of areas) {
    const veins = world.veinsNear(x, z, 32);
    const v = veins.find((v) => v.ore === ore);
    assert.ok(v, ore);
    assert.equal(world.cell(v.x, v.y, v.z), M.AIR);
    assert.equal(world.cell(v.x, v.y + 1, v.z), M.AIR);
    assert(world.veinsNear(x, z, 32, v.y).some((match) => match.id === v.id));
    assert(world.veinsNear(x, z, 32, -200).every((match) => Math.abs(match.y + 200) <= 32));
    for (const vein of veins) {
      observed.add(vein.ore);
      levels.add(caveLayer(vein.y));
    }
  }
  assert.deepEqual(observed, new Set(ORE_IDS));
  for (const ore of ORE_IDS) assert(oreBands(ORE_BLOCK[ore]).length, ore);
  assert.equal(CAVE_NAME.length, 13);
  assert.equal(levels.size, 13);
});

test("o último poço dá para o vazio, sem rocha indestrutível ou piso invisível", () => {
  const w = new World(9);
  const x = 528, y = -207, z = 562;
  for (let i = y; i >= MIN_Y - 2; i--) {
    assert.equal(w.solid(x, i, z), false);
    assert.equal(w.wall(x, i, z), false);
  }
  assert(w.floorY(x, z, y) < MIN_Y);
  assert.equal(caveLayer(y), 12);
  const chunk = w.chunk(x >> 4, z >> 4);
  assert(!chunk.vox.includes(M.BEDROCK));
  assert(!w.deepCells(chunk).includes(M.BEDROCK));
});

test("a malha móvel cobre a mina de ponta a ponta e coincide após descarte de pedaços", () => {
  const w = new World(9);
  const copy = new World(9);
  const x = -173, z = -308;
  const cx = x >> 4, cz = z >> 4;
  w.onEdit = (e) => copy.apply(e);
  for (let y = 49; y >= MIN_Y; y--) {
    if (w.cell(x, y, z)) assert.notEqual(w.breakCell(x, y, z), null);
  }
  assert.equal(w.floorY(x, z, 49) < MIN_Y, true);
  const slices = [...new Set(Array.from({ length: 50 - MIN_Y }, (_, i) => caveBand(49 - i)))];
  const walls = new Set<number>();
  for (const band of slices) {
    const job = { t: "cave", x: cx, z: cz, band } as const;
    const mesh = work(w, job).meshes!.solid!;
    assert(mesh && mesh.pos.every(Number.isFinite));
    const lo = band, hi = Math.min(band + 80, 50);
    for (let j = 0; j < mesh.pos.length; j += 3) {
      const y = mesh.pos[j + 1];
      assert(y >= lo && y <= hi);
      walls.add(y);
    }
    if (band === MIN_Y) {
      copy.forget(0, 0, 2);
      assert.deepEqual(work(copy, job).meshes!.solid, mesh);
    }
  }
  assert(walls.has(MIN_Y));
  assert(walls.has(-1) && walls.has(0) && walls.has(1));
});

test("a árvore informa porte, espécie e raiz para o corte e preserva troncos colocados", () => {
  const w = new World(9);
  const tree = w.treeOf(532, 65, 623);
  assert(tree && tree.h === 11 && tree.kind === 3 && tree.log === M.LOG);
  assert.deepEqual([tree.x, tree.y, tree.z], [532, 65, 623]);
  const log = DEFS[M.LOG].drop;
  const { x, y, z } = tree;
  assert.equal(w.breakCell(x, y, z), log);
  assert.ok(w.placeCell(x, y, z, log));
  assert.equal(w.treeOf(x, y, z), null);
  w.fell(tree.id, true);
  assert.equal(w.cell(x, y, z), M.LOG);
  assert.equal(w.treeAt(x, z), null);
});

test("cavar sob os pés com X e Z negativos atravessa a cota zero de um em um", async () => {
  const { traceBlock } = await import("./block-target.ts");
  const w = new World(9), x = -335, z = -115;
  for (let y = 4; y >= 2; y--) if (w.solid(x, y, z)) w.breakCell(x, y, z);
  for (const y of [1, 0, -1]) {
    const feet = w.floorY(x + 0.5, z + 0.5, y + 1, true);
    assert.equal(feet, y + 1);
    const eye = { x: x + 0.5, y: feet + 1.6, z: z + 0.5 };
    const target = traceBlock(eye, { x: 0, y: -1, z: 0 }, 0.1, 4, (a,b,c) => w.solid(a,b,c));
    assert.deepEqual(target?.hit, { x, y, z });
    assert.deepEqual(target?.face, { x, y: y + 1, z });
    assert.notEqual(w.breakCell(x, y, z), null);
    assert.equal(w.floorY(x + 0.5, z + 0.5, y + 1, true), y);
  }
});

test("plantar em terra arada troca a espiga decorativa pelo cultivo sem criar uma colisão", () => {
  const w = new World(9), copy = new World(9);
  w.onEdit = (e) => copy.apply(e);
  const x = 325, y = 64, z = 409, key = cellKey(x, y, z);
  const job = { t: "near", x: x >> 4, z: z >> 4, lush: 1 } as const;
  const count = () => work(copy, job).meshes!.grass?.pos.length ?? 0;
  assert.equal(w.cell(x, y, z), M.SOIL);
  const before = count();
  w.setCrop(key, true);
  assert(!w.solid(x, y + 1, z));
  assert(count() < before);
  w.setCrop(key, false);
  assert.equal(count(), before);
});

test("os dez covis têm piso livre, seco e plano até a borda da névoa", () => {
  for (const seed of [77, 8945]) {
    const world = new World(seed, seed === 77);
    for (const l of [...world.lairs, ...world.secretLairs]) {
      const name = "biome" in l ? l.biome : l.kind;
      const y = world.standY(l.x, l.z);
      assert.ok(y && y >= WATER, name);
      assert.equal(l.r, "kind" in l ? 24 : name === "trevas" ? 16 : name === "sagrado" ? 18 : 22);
      for (let dz = -l.r; dz < l.r; dz++) for (let dx: number = -l.r; dx < l.r; dx++) {
        if (Math.hypot(dx + 0.5, dz + 0.5) > l.r) continue;
        const x: number = l.x + dx, z: number = l.z + dz;
        const where = name + " " + x + "," + z;
        assert.equal(world.standY(x, z), y, where);
        assert.notEqual(world.cell(x, y - 1, z), M.LAVA, where);
        assert.equal(world.isWater(x, y, z), false, where);
        assert.equal(world.solid(x, y + 2, z), false, where);
      }
      world.forget(l.x, l.z, 2);
    }
  }
});
