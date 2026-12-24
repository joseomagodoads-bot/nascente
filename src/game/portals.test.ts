import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { portalExit, stands, frameAt } = await import("./portals.ts");
const { M } = await import("./blocks.ts");
const a = { x: -3, y: 30, z: 100, w: 5, h: 5, along: "x" as const };
const b = { x: 40, y: 20, z: 9, w: 2, h: 3, along: "z" as const };
const player = { x: -0.5, y: 30, z: 100.35, yaw: 0.4 };
const free = () => false;

test("trocar o eixo do portal conserva o ângulo e a posição relativa na ida e na volta", () => {
  const q = portalExit(a, b, { ...player, x: -1.55, y: 31.2 }, free)!;
  assert.equal(q.x, 40.5);
  assert.ok(q.z > 9.31 && q.z < 10 && q.y > 20 && q.y < 21.14);
  assert.equal(q.yaw, 0.4 - Math.PI / 2);
  const back = portalExit(b, a, q, free)!;
  assert.ok(Math.abs(back.x + 1.55) < 0.0001 && Math.abs(back.y - 31.2) < 0.0001);
  assert.ok(Math.abs(back.yaw - 0.4) < 0.0001);
});
test("a saída respeita a largura do herói e procura espaço para a cabeça", () => {
  const q = portalExit(a, b, player, (_, y, z) => y === 21 && z === 9);
  assert.equal(q?.z, 10.5);
  assert.equal(portalExit(a, b, player, () => true), null);
  const side = portalExit(a, a, { ...player, x: -3 }, free)!;
  assert.ok(side.x > -2.7 && side.yaw === player.yaw);
});
test("uma moldura distante obstruída é identificada antes da viagem", () => {
  const cell = (x: number, y: number, z: number) => x === 40 && (z === 8 || z === 11 || y === 19 || y === 23) ? M.OBSIDIAN : M.AIR;
  assert.ok(stands(cell, b));
  assert.deepEqual(frameAt(cell, 40, 21, 10, "z"), b);
  assert.equal(stands((x,y,z) => y === 21 && z === 9 ? M.STONE : cell(x,y,z), b), false);
});

test("recolher o marco remove o portal desfeito sem carregar regiões distantes", async () => {
  const { Portals } = await import("./portals.ts");
  const { Scene } = await import("three");
  const broken = { ...b, x: b.x + 3 };
  let farReads = 0;
  const cell = (x: number, y: number, z: number) => {
    if (x < 0) farReads++;
    return x === 40 && (z === 8 || z === 11 || y === 19 || y === 23) ? M.OBSIDIAN : M.AIR;
  };
  const portals = new Portals({ cell } as ConstructorParameters<typeof Portals>[0], new Scene(),
    {} as ConstructorParameters<typeof Portals>[2], [a, broken, b]);
  portals.recheck({ x: 43, z: 9, r: 6 });
  assert.deepEqual(portals.list, [a, b]);
  assert.equal(portals.inside(43, 20, 9), null);
  assert.equal(portals.after(a), b);
  assert.equal(farReads, 0);
  portals.dispose();
});
