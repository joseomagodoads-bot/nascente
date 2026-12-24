import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { M } = await import("./blocks.ts");
const { frameAt, stands } = await import("./portals.ts");
const { TOOL_LIFE, diggerFor, emptyGear, mendCost, readGear, toolLeft, toolLevel, wearTool, weaponStats } = await import("./gear.ts");
const { World, cellKey } = await import("./world.ts");
const { blockIndex } = await import("./content.ts");

/** Moldura de obsidiana com vão de w por h, em pé no eixo x. */
function frame(w: number, h: number) {
  const cells = new Map<string, number>();
  for (let i = 0; i < w; i++) for (const j of [-1, h]) cells.set(`${i},${j},0`, M.OBSIDIAN);
  for (let j = 0; j < h; j++) for (const i of [-1, w]) cells.set(`${i},${j},0`, M.OBSIDIAN);
  return { cells, cell: (x: number, y: number, z: number) => cells.get(`${x},${y},${z}`) ?? 0 };
}

test("portal abre em moldura fechada, sem precisar das quinas", () => {
  for (const [w, h] of [[2, 3], [5, 6], [6, 4], [3, 7], [21, 21]]) {
    const { cell } = frame(w, h);
    assert.deepEqual(frameAt(cell, w - 1, h - 1, 0, "x"), { x: 0, y: 0, z: 0, w, h, along: "x" });
    assert.equal(frameAt(cell, 0, 0, 0, "z"), null);
  }
});

test("portal não abre pequeno, grande, furado ou entupido", () => {
  for (const [w, h] of [[1, 3], [2, 2], [22, 4], [3, 22]]) assert.equal(frameAt(frame(w, h).cell, 0, 0, 0, "x"), null, `${w}x${h}`);
  const { cells, cell } = frame(3, 4);
  const p = frameAt(cell, 1, 1, 0, "x")!;
  cells.set("1,2,0", M.STONE);
  assert.equal(stands(cell, p), false);
  cells.delete("1,2,0");
  assert.equal(stands(cell, p), true);
  cells.set("3,1,0", M.STONE);
  assert.equal(stands(cell, p), false);
});

test("ferramenta gasta avisa uma vez, vale como a de pedra e volta com o conserto", () => {
  const g = emptyGear();
  g.tools.picareta = 3;
  const said: string[] = [];
  for (let i = 0; i < TOOL_LIFE[3] + 20; i++) {
    const w = wearTool(g, "picareta");
    if (w) said.push(w);
  }
  assert.deepEqual(said, ["fraca", "gasta"]);
  assert.equal(toolLeft(g, "picareta"), 0);
  assert.equal(toolLevel(g, "picareta"), 1);
  assert.deepEqual(mendCost(g, "picareta"), [["barra_ferro", 2]]);
  g.wear.picareta = 0;
  assert.equal(toolLevel(g, "picareta"), 3);
  assert.deepEqual(mendCost(g, "picareta"), []);
});

test("mão vazia não gasta, e Firmeza poupa a ferramenta", () => {
  const g = emptyGear();
  assert.equal(wearTool(g, "pa"), null);
  g.tools.pa = 1;
  g.charms.pa.firmeza = 1;
  wearTool(g, "pa", 0.7);
  assert.equal(g.wear.pa, 0);
  wearTool(g, "pa", 0.3);
  assert.equal(g.wear.pa, 1);
});

test("save antigo ganha ferramentas inteiras e sem encantamento", () => {
  const old = JSON.parse(JSON.stringify(emptyGear()));
  delete old.wear;
  delete old.charms;
  old.tools.machado = 2;
  const g = readGear(old);
  assert.equal(toolLeft(g, "machado"), 1);
  assert.deepEqual(g.charms.machado, {});
});

test("encantamento muda a arma, e madeira se corta com machado", () => {
  const w = { id: 1, family: "espada" as const, metal: "ferro" as const, quality: 1, plus: 0 };
  const base = weaponStats(w);
  assert.ok(weaponStats({ ...w, charm: { id: "fio", level: 2 } }).dmg > base.dmg * 1.09);
  assert.equal(weaponStats({ ...w, charm: { id: "sede", level: 3 } }).thirst, 0.06);
  assert.equal(base.thirst, 0);
  assert.equal(diggerFor(blockIndex("madeira")), "machado");
  assert.equal(diggerFor(blockIndex("terra")), "pa");
  assert.equal(diggerFor(blockIndex("granito")), "picareta");
});

test("só a luz posta pelo jogador acalma o lugar", () => {
  const w = new World(9);
  const [x, y, z] = [700, 80, 700];
  assert.equal(w.lampNear(x, y, z, 14), false);
  w.loadEdits([{ k: cellKey(x + 5, y, z), t: blockIndex("lanterna") }, { k: cellKey(x, y, z + 40), t: blockIndex("pedra") }], []);
  assert.equal(w.lampNear(x, y, z, 14), true);
  assert.equal(w.lampNear(x, y, z + 40, 14), false);
});
