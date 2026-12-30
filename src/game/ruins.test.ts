import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, cellKey, SPAWN_X, SPAWN_Y, SPAWN_Z, MIN_Y } = await import("./world.ts");
const { DEFS, M, PLACED } = await import("./blocks.ts");

const SEED = 860304646;
const wood = PLACED.indexOf(M.PLANK);
/** Uma torre maciça de tábua, longe da vila, para ver o que sobra. */
function tower(w: InstanceType<typeof World>, x: number, z: number) {
  const y0 = w.heightAt(x, z);
  const placed: { k: number; t: number }[] = [];
  for (let y = y0; y < y0 + 24; y++) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) placed.push({ k: cellKey(x + a, y, z + b), t: wood });
  return { y0, placed };
}

test("o relevo é o mesmo nos dois mundos, fora da vila", () => {
  const live = new World(SEED), dead = new World(SEED, false, false, false, true);
  for (const [x, z] of [[700, 700], [300, 400], [-900, 1500], [5000, -3000]]) assert.equal(dead.heightAt(x, z), live.heightAt(x, z));
});

test("duas cópias chegam às mesmas ruínas em qualquer ordem", () => {
  const a = new World(SEED, true, true, false, true), b = new World(SEED, true, true, false, true);
  const at = [[32, 37], [30, 38], [33, 35], [27, 20]];
  for (const [x, z] of at) a.chunk(x, z);
  b.heightAt(-4000, 900);
  for (const [x, z] of [...at].reverse()) assert.deepEqual(Buffer.from(b.chunk(x, z).vox), Buffer.from(a.chunk(x, z).vox), `${x},${z}`);
});

test("a obra do jogador aparece em ruínas, e a original fica intacta", () => {
  const live = new World(SEED), dead = new World(SEED, false, false, false, true);
  const { y0, placed } = tower(live, 660, 700);
  live.loadEdits(placed, []);
  dead.loadEdits(placed, []);
  const count = (w: InstanceType<typeof World>, from: number, to: number) => {
    let n = 0;
    for (let y = from; y < to; y++) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (w.cell(660 + a, y0 + y, 700 + b)) n++;
    return n;
  };
  assert.equal(count(live, 0, 24), 600);
  assert.ok(count(dead, 0, 1) > 12, "sobrou o pé da obra");
  assert.ok(count(dead, 0, 24) < 420, "o alto caiu");
  assert.deepEqual(dead.exportEdits().placed, placed);
});

test("nada ilumina e nada se constrói no Mundo Invertido", () => {
  const w = new World(SEED, true, false, false, true);
  const lamp = new Set<number>([M.LAMP, M.WINDOW, M.HOLYLAMP, M.GLOWSTONE]);
  // Cidade, vila e bastilha.
  for (const [cx, cz] of [[32, 37], [34, 38], [32, 25], [31, 24]]) for (const m of w.chunk(cx, cz).vox) assert.ok(!lamp.has(m));
  const x = 700, z = 700, y = w.heightAt(x, z);
  assert.equal(w.guard(x, z, y), "Mundo Invertido");
  assert.equal(w.placeCell(x, y, z, wood), false);
  assert.equal(w.breakCell(x, y - 1, z), null);
  assert.equal(w.breakCell(x, MIN_Y + 3, z), null);
});

test("a vila tem casas com chão, e a fogueira continua num terreiro plano", () => {
  for (const seed of [1, 77, 1234, SEED]) {
    const w = new World(seed, false, false, false, true);
    assert.ok(w.hamlet.length >= 4, `${seed}: ${w.hamlet.length} casas`);
    assert.equal(w.standY(SPAWN_X, SPAWN_Z), SPAWN_Y);
    for (const h of w.hamlet) assert.ok(DEFS[w.cell(h.x, h.y - 1, h.z)], "piso da casa");
  }
  assert.equal(new World(SEED).hamlet.length, 0);
});

test("as fronteiras e as ruínas são independentes na geração do mapa", () => {
  const live = new World(SEED, true, true, true);
  const dead = new World(SEED, true, true, true, true);
  const stops = live.frontierStops();
  assert.equal(stops.length, 7);
  assert.deepEqual(dead.frontierStops(), stops);
  assert.equal(live.hamlet.length, 0);
  assert.ok(dead.hamlet.length >= 4);
  for (const { x, z } of stops) {
    assert.equal(dead.biomeId(x, z), live.biomeId(x, z));
    assert.equal(dead.heightAt(x, z), live.heightAt(x, z));
    assert.equal(dead.guard(x, z), "Mundo Invertido");
    assert.notEqual(live.guard(x, z), "Mundo Invertido");
  }
});
