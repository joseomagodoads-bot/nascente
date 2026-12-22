import assert from "node:assert/strict";
import { test } from "node:test";
import { judge, judgeClaim, PLOT_GAP, PLOT_R, type Actor, type Land, type Plot } from "./rules.ts";

const plot = (owner: string, x: number, z: number, friends: string[] = []): Plot => ({ id: owner, owner, ownerName: owner, x, y: 6, z, r: 7, friends });
const land = (...plots: Plot[]): Land => ({ plots, guard: (x, z) => (x < 10 && z < 10 ? "Fogueira" : null) });
const at = (id: string, x: number, z: number): Actor => ({ id, x: x + 0.5, y: 6, z: z + 0.5 });

test("fora de terreno ninguém cava nem ergue", () => {
  const who = at("ana", 50, 50);
  assert.equal(judge("dig", 51, 5, 50, who, land()).ok, false);
  assert.equal(judge("place", 51, 6, 50, who, land()).ok, false);
});

test("bloco próprio de antes do terreno pode ser recolhido", () => {
  assert.equal(judge("dig", 51, 6, 50, at("ana", 50, 50), land(), true).ok, true);
});

test("só o dono e os amigos mexem no terreno", () => {
  const l = land(plot("ana", 50, 50, ["bia"]));
  for (const act of ["dig", "place", "station"] as const) {
    assert.equal(judge(act, 51, 6, 50, at("ana", 50, 50), l).ok, true);
    assert.equal(judge(act, 51, 6, 50, at("bia", 50, 50), l).ok, true);
    assert.equal(judge(act, 51, 6, 50, at("caio", 50, 50), l).ok, false);
  }
  assert.equal(judge("dig", 51, 6, 50, at("caio", 50, 50), l, true).ok, false);
});

test("o terreno termina na borda", () => {
  const l = land(plot("ana", 50, 50));
  assert.equal(judge("dig", 57, 5, 50, at("ana", 55, 50), l).ok, true);
  assert.equal(judge("dig", 58, 5, 50, at("ana", 55, 50), l).ok, false);
});

test("lugar protegido vence até o dono do terreno, e a mão tem alcance", () => {
  const l = land(plot("ana", 12, 12));
  assert.equal(judge("dig", 9, 6, 9, at("ana", 10, 10), l).ok, false);
  assert.equal(judge("dig", 18, 6, 18, at("ana", 6, 6), l).ok, false);
});

test("marco: um por jogador, longe do vizinho, do lugar protegido e da borda", () => {
  const r = PLOT_R[0];
  const l = land(plot("ana", 50, 50));
  const near = 50 + 7 + r + PLOT_GAP;
  assert.equal(judgeClaim(80, 80, r, "ana", l, 112).ok, false);
  assert.equal(judgeClaim(near, 50, r, "bia", l, 112).ok, false);
  assert.equal(judgeClaim(near + 1, 50, r, "bia", l, 112).ok, true);
  assert.equal(judgeClaim(16, 16, r, "bia", l, 112).ok, false);
  assert.equal(judgeClaim(5, 60, r, "bia", l, 112).ok, false);
  assert.equal(judgeClaim(50, 50, PLOT_R[1], "ana", l, 112, true).ok, true);
});
