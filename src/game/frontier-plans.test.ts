import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { FrontierId } from "./content.ts";
import type { Blueprint } from "./structures.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { FRONTIER_PLANS } = await import("./frontier-plans.ts");
const { CARVE, MINIS } = await import("./structures.ts");
const { rng } = await import("./noise.ts");
const { DEFS, M } = await import("./blocks.ts");

type Floor = [number, number, number];
const destinations: Record<FrontierId, [number, ...Floor[]]> = {
  mata: [M.MULCH, [0, 10, 0], [-17, 10, 0], [17, 10, 0], [0, 10, -17]],
  pedral: [M.BLUE_SLATE, [0, 0, 0], [26, 13, 0], [-26, 13, 0]],
  prisma: [M.PRISM, [0, 6, 0]],
  savana: [M.OCHRE, [0, 8, -16], [-22, 0, -8], [22, 0, 8]],
  brejoazul: [M.BLUE_PEAT, [0, 4, -7], [-14, 4, -7], [14, 4, -7]],
  salinas: [M.SALT, [0, 0, -9], [0, 7, -14]],
  outono: [M.AMBER, [0, 0, -6], [0, 8, -6], [0, 16, -6]],
};

/** A partir da entrada sul, só passos de um bloco com espaço para o corpo. */
function reachable(b: Blueprint) {
  const solid = (x: number, y: number, z: number) => {
    const m = b.at(x, y, z);
    return (m !== 0 || y === 0) && m !== CARVE;
  };
  const todo: Floor[] = [[0, 0, b.r]];
  const seen = new Set([todo[0].join()]);
  for (const [x, y, z] of todo) {
    for (const [a, c] of [[x-1,z], [x+1,z], [x,z-1], [x,z+1]]) {
      if (Math.hypot(a,c) > b.r) continue;
      for (let h = y-1; h <= y+1; h++) {
        if (!solid(a,h,c) || solid(a,h+1,c) || solid(a,h+2,c)) continue;
        if (h > y && solid(x,y+3,z) || h < y && solid(a,h+3,c)) continue;
        const next: Floor = [a,h,c];
        if (seen.has(next.join())) continue;
        seen.add(next.join());
        todo.push(next);
      }
    }
  }
  return seen;
}

for (const id of Object.keys(FRONTIER_PLANS) as FrontierId[]) {
  const { plan, name, r } = FRONTIER_PLANS[id];
  test(`${id} tem duas construções regionais menores e materiais locais`, () => {
    const pool = MINIS[id];
    assert.equal(new Set(pool.map(m => m.name)).size, 2);
    for (const m of pool) {
      const b = m.make()(rng(702));
      assert.ok(b.r < r && b.r <= 16 && b.high <= 32);
      assert.ok(b.v.includes(destinations[id][0]), m.name);
      assert.deepEqual(b.v, m.make()(rng(702)).v);
    }
  });
  test(`${name} cabe na clareira e tem acesso aos salões e andares`, () => {
    const b = plan();
    assert.equal(b.r, r);
    assert.ok(b.base && b.high <= 40);
    assert.deepEqual(b.v, plan().v);
    const [local, ...goals] = destinations[id];
    const types = new Set(b.v);
    assert.ok(types.has(local));
    for (const m of types) assert.ok(m === CARVE || DEFS[m]);
    const paths = reachable(b);
    for (const point of goals) assert.ok(paths.has(point.join()), `sem acesso ao piso ${point}`);
    for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
      if (Math.hypot(x+0.5,z+0.5) <= r+1) continue;
      for (let y = 0; y < b.high; y++) assert.equal(b.at(x,y,z), 0, `fora da clareira em ${x},${y},${z}`);
    }
  });
}
