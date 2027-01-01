import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, Scene } from "three";
import type { Mesh as Data } from "./mesher.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});

const { FalseRuin } = await import("./false-ruin.ts");
const { World, cellKey, cellAt, SPAWN_X, SPAWN_Z } = await import("./world.ts");
const { TEX } = await import("./blocks.ts");

function setup(ruined = true) {
  const world = new World(860304646, true, true, true, ruined);
  const scene = new Scene();
  const material = new MeshLambertMaterial();
  const tiles: Data[] = [];
  const view = new FalseRuin(scene, world, {
    temporaryMasonry(data) {
      tiles.push(data);
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(data.pos, 3));
      return new Mesh(g, material);
    },
  });
  return { world, scene, view, tiles, material };
}

function clearing({ world, view }: ReturnType<typeof setup>) {
  for (let cx = 30; cx <= 35; cx++) for (let cz = 35; cz <= 40; cz++) world.chunk(cx, cz);
  for (let i = 481; i < 570; i += 2) for (let j = 561; j < 650; j += 2) {
    if (Math.hypot(i - SPAWN_X, j - SPAWN_Z) < 15) continue;
    const x = i + 0.5, z = j + 0.5, y = world.standY(x, z);
    if (y !== null && view.canPlace(x, y, z)) return [x, y, z] as const;
  }
  assert.fail("Nenhuma clareira encontrada ao redor da aldeia");
}

test("a casa, o campanário e o arco usam blocos reais, sem editar o mundo ao se desfazer", () => {
  const setupData = setup();
  const { world, scene, view, tiles, material } = setupData;
  const [x, y, z] = clearing(setupData);
  const previous = world.exportEdits(), count = world.activeChunks;
  const other = cellKey(512, 100, 600);
  world.blockers.add(other);
  let freed = 0, dropped = 0;
  material.addEventListener("dispose", () => dropped++);
  const signatures = new Set<string>();
  for (let variant = 0; variant < 3; variant++) {
    assert.equal(view.show(x, y, z, variant), true);
    assert.equal(scene.children.length, 1);
    const mesh = scene.children[0] as Mesh;
    mesh.geometry.addEventListener("dispose", () => freed++);
    const data = tiles[variant];
    const layers = new Set(data.ext.filter((_, i) => i % 4 === 3));
    assert.ok(layers.has(TEX.charBrick));
    assert.ok(layers.has(variant ? TEX.rift : TEX.cinderLog));
    assert.ok(data.pos.every(Number.isInteger));
    assert.ok(data.pos.length > 900);
    assert.equal(data.pos.length, data.idx.length * 2);
    const vertices = data.pos.slice(), solid = new Set(world.blockers);
    signatures.add(`${layers.size}.${solid.size}.${data.pos.length}`);
    assert.ok(solid.size > 80);
    for (const key of solid) {
      const point = cellAt(key);
      assert.equal(world.wall(...point), true);
      assert.equal(world.cell(...point), 0);
    }
    view.unfold(0.6);
    assert.deepEqual(world.blockers, new Set([other]));
    assert.ok(data.pos.every(Number.isFinite));
    assert.ok(data.pos.some((v, i) => Math.abs(v - vertices[i]) >= 0.7));
    const halfway = data.pos.slice();
    view.unfold(1);
    assert.equal(mesh.visible, false);
    view.unfold(0.6);
    assert.deepEqual(halfway, data.pos);
    view.unfold(0);
    assert.equal(mesh.visible, true);
    assert.deepEqual(world.blockers, solid);
    assert.deepEqual(vertices, data.pos);
    view.hide();
    assert.equal(scene.children.length, 0);
    assert.deepEqual(world.blockers, new Set([other]));
  }
  view.dispose();
  assert.equal(signatures.size, 3);
  assert.equal(freed, 3);
  assert.equal(dropped, 0);
  assert.deepEqual(world.exportEdits(), previous);
  assert.equal(world.activeChunks, count);
});

test("não cria disfarce em pedaço ausente, ruína existente, obra do jogador ou fora do avesso", () => {
  const data = setup(), { view, world } = data;
  assert.equal(view.show(502.5, 64, 605.5, 0), false);
  assert.equal(world.activeChunks, 0);
  const [x, y, z] = clearing(data);
  const site = world.ruinsNear(SPAWN_X, SPAWN_Z, 100)[0];
  assert.equal(view.show(site.x + 0.5, site.y, site.z + 0.5, 1), false);
  const key = cellKey(Math.floor(x), y, Math.floor(z));
  world.blockers.add(key);
  assert.equal(view.show(x, y, z, 2), false);
  world.blockers.delete(key);
  world.placed.set(key, 1);
  assert.equal(view.show(x, y, z, 2), false);
  assert.equal(data.tiles.length, 0);
  const surface = setup(false);
  surface.world.standY(x, z);
  assert.equal(surface.view.show(x, y, z, 0), false);
});

test("há local para o disfarce nos sete biomas originais e nas sete regiões de fronteira", () => {
  const { view, world } = setup();
  const regions = [...world.frontierStops(), ...world.lairs.map(l => ({ ...l, id: l.biome }))];
  assert.equal(new Set(regions.map(r => r.id)).size, 14);
  for (const { x, z, id } of regions) {
    let placed = false;
    // Fora da cidade ou do covil, procure um trecho livre da mesma região.
    search: for (const [dx, dz] of [[0, -64], [64, 0], [0, 64], [-64, 0]]) {
      for (let cx = (x + dx - 20) >> 4; cx <= (x + dx + 20) >> 4; cx++)
        for (let cz = (z + dz - 20) >> 4; cz <= (z + dz + 20) >> 4; cz++) world.chunk(cx, cz);
      for (let i = -17; i <= 17; i += 2) for (let j = -17; j <= 17; j += 2) {
        const a = x + dx + i + 0.5, b = z + dz + j + 0.5;
        if (world.biomeId(a, b) !== id) continue;
        const y = world.standY(a, b);
        if (y === null || !view.show(a, y, b, 0)) continue;
        placed = true;
        view.hide();
        break search;
      }
    }
    assert.equal(placed, true, id);
    assert.equal(world.blockers.size, 0);
  }
});
