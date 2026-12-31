import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { Blueprint } from "./structures.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { CARVE, MINIS, SITES, SMITHY, ruinedHouse } = await import("./structures.ts");
const { M } = await import("./blocks.ts");
const { doorAlongZ, doorRight, isDoor } = await import("./door.ts");
const { rng } = await import("./noise.ts");
const { wornPlan } = await import("./ruins.ts");
const city = SITES[0].build();

/** Caminho desde a feira, abrindo portas, com dois blocos livres e degraus de até um. */
function accessible(plan: Blueprint, originZ: number, limit: number) {
  const solid = (x: number, y: number, z: number) => {
    const m = plan.at(x, y, z);
    return (m !== 0 || y === 0) && m !== CARVE && !isDoor(m);
  };
  const todo = [[0, 0, originZ]];
  const seen = new Set([todo[0].join()]);
  for (const [x, y, z] of todo) {
    for (const [a, c] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
      if (Math.max(Math.abs(a), Math.abs(c)) > limit) continue;
      for (let h = y - 1; h <= y + 1; h++) {
        if (h < 0 || h > 8 || !solid(a, h, c) || solid(a, h + 1, c) || solid(a, h + 2, c)) continue;
        if ((h > y && solid(x, y + 3, z)) || (h < y && solid(a, h + 3, c))) continue;
        const point = [a, h, c];
        if (seen.has(point.join())) continue;
        seen.add(point.join());
        todo.push(point);
      }
    }
  }
  return (x: number, y: number, z: number) => assert.ok(seen.has([x, y, z].join()), `sem caminho até ${x},${y},${z}`);
}

test("as 52 casas de Valdória têm portas duplas e escadas transitáveis até o último piso", () => {
  const reach = accessible(city, 76, 82);
  const lot = (q: number) => Math.sign(q) * (11 + 15 * Math.round((Math.abs(q) - 11) / 15));
  const homes = new Set<string>();
  let floors = 0;
  for (let z = -80; z <= 80; z++) for (let x = -80; x <= 80; x++) {
    const m = city.at(x, 1, z);
    if (!isDoor(m) || doorRight(m) || Math.max(Math.abs(x), Math.abs(z)) < 35) continue;
    const alongZ = doorAlongZ(m);
    for (const [a, c] of [[x, z], [x + Number(!alongZ), z + Number(alongZ)]]) {
      assert.ok(isDoor(city.at(a, 1, c)));
      assert.equal(city.at(a, 2, c), city.at(a, 1, c) + 1);
      assert.ok(city.at(a, 3, c) && !isDoor(city.at(a, 3, c)));
      reach(a, 0, c);
      for (const side of [-1, 1]) reach(a + side * Number(alongZ), 0, c + side * Number(!alongZ));
    }
    const cx = lot(x), cz = lot(z);
    homes.add([cx, cz].join());
    assert.equal(city.at(cx, 0, cz), M.PLANK);
    for (let h = 0; h <= 8 && city.at(cx, h + 1, cz) === CARVE; h += 4) {
      reach(cx, h, cz);
      floors++;
    }
  }
  assert.equal(homes.size, 52);
  assert.equal(floors, 106);
});

test("bancas e estações públicas têm frente livre e pé-direito para o visitante", () => {
  for (const [x, z] of [[-10, 59], [10, 59], [-10, 70], [10, 70], [23, 59],
    [SMITHY.dx - 1, SMITHY.dz - 1], [SMITHY.dx, SMITHY.dz], [SMITHY.dx + 1, SMITHY.dz - 1]]) {
    for (let y = 1; y <= 2; y++) {
      assert.equal(city.at(x, y, z), 0);
      assert.equal(city.at(x, y, z + 1), 0);
    }
  }
  for (const id of [M.FRUITBOX, M.BREADBOX, M.FLOWERBOX]) assert.ok(city.v.includes(id));
});

test("o poço tem passagem às cinco casas da floresta e as ruínas conservam vãos abertos", () => {
  const plan = MINIS.floresta.find((m) => m.name === "Vila")!.make()(rng(10));
  const reach = accessible(plan, 4, plan.r);
  for (let k = 0; k < 5; k++) {
    const angle = (k / 5) * Math.PI * 2 + 0.3;
    const x = Math.round(Math.cos(angle) * 14), z = Math.round(Math.sin(angle) * 14);
    reach(x, 0, z);
    if (k % 2) reach(x, 4, z);
  }
  assert.equal(plan.v.filter(isDoor).length, 20);
  assert.ok(!wornPlan(city, 512, 400, 42).v.some(isDoor));
  for (let d = 0; d < 4; d++) assert.ok(!ruinedHouse(d, rng(d)).v.some(isDoor));
});
