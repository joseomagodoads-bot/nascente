import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});

const { CONTACTS, VAULTS, contactAt, transact } = await import("./crossroads.ts");
const { SITES } = await import("./structures.ts");
const { World, cellKey } = await import("./world.ts");
const { M } = await import("./blocks.ts");
const { countOf, give, STACK } = await import("./gear.ts");
const { freshSave, unpackSave } = await import("./save.ts");
const { rollSoul } = await import("./content.ts");
const start = () => freshSave(42, rollSoul(() => 0.42), 0, 0, 0);

// Do desembarque do portal até o pedestal, sem teleporte, salto ou mineração.
const paths: Record<string, [number, number][]> = {
  cidade: [[-6, 16], [0, 16], [0, -5], [-8, -5], [-8, -7], [-10, -7], [-10, -20], [-4, -20]],
  bastilha: [[0, 62], [0, -20], [6, -20], [6, -37], [0, -37]],
  santuario: [[-27, 57], [0, 57], [0, 44], [-10, 44], [-10, 42], [-17, 42], [-17, 39], [-22, 39], [-22, 37], [-25, 37], [-25, 26]],
};
test("os três relicários têm caminho de ida e volta, inclusive em mundos anteriores aos marcos", () => {
  for (const w of [new World(0), new World(42, true)]) {
    for (const vault of VAULTS) {
      const s = SITES.find((site) => site.id === vault.id)!;
      const path = paths[s.id];
      const p = { x: s.x + path[0][0] + 0.5, y: s.y + 1, z: s.z + path[0][1] + 0.5 };
      const walk = (stops: [number, number][]) => {
        for (const [dx, dz] of stops) {
          const x = s.x + dx + 0.5, z = s.z + dz + 0.5;
          while (p.x !== x || p.z !== z) {
            p.x += Math.sign(x - p.x);
            p.z += Math.sign(z - p.z);
            const i = Math.floor(p.x), k = Math.floor(p.z);
            const y = w.floorY(p.x, p.z, p.y + 1.05, true);
            const where = `${s.name} (${i - s.x}, ${y - s.y}, ${k - s.z})`;
            assert.ok(Math.abs(y - p.y) <= 1, where);
            assert.ok(!w.solid(i, Math.max(y, p.y) + 1, k), where);
            assert.ok(!w.isWater(i, y, k), where);
            assert.notEqual(w.cell(i, y - 1, k), M.LAVA, where);
            p.y = y;
          }
        }
      };
      walk(path);
      assert.equal(contactAt(w, p), vault);
      assert.ok(w.guarded(p.x, p.z, p.y));
      walk(path.slice().reverse());
      assert.equal(p.y, s.y + 1);
    }
  }
});

test("os selos ficam fora do minimapa e não podem ser abertos por cima da laje ou através da parede", () => {
  const w = new World(42);
  for (const v of VAULTS) {
    assert.ok(!CONTACTS.some((p) => p.id === v.id));
    assert.equal(contactAt(w, { ...v, y: v.y + 6 }), undefined);
    assert.ok(!w.has(v.x, v.z));
    const p = { ...v, z: v.z + 2 };
    assert.equal(contactAt(w, p), v);
    w.blockers.add(cellKey(Math.floor(v.x), v.y + 1, Math.floor(v.z) + 1));
    assert.equal(contactAt(w, p), undefined);
  }
});

test("resposta errada ou pilha cheia preservam o selo e toda a recompensa", () => {
  for (const vault of VAULTS) {
    const save = start();
    const before = structuredClone(save);
    assert.equal(transact(vault, save).ok, false);
    for (const choice of vault.choices.filter((c) => c !== vault.answer)) {
      assert.equal(transact(vault, save, choice).ok, false);
      assert.deepEqual(save, before);
    }
    for (const [id] of vault.loot) {
      const full = structuredClone(save);
      give(full, id, STACK);
      const old = structuredClone(full);
      assert.equal(transact(vault, full, vault.answer).ok, false);
      assert.deepEqual(full, old);
    }
  }
});

test("cada selo rende itens uma vez por partida e a coleção pode terminar em qualquer câmara", () => {
  for (const last of VAULTS) {
    const save = start();
    for (const v of VAULTS.filter((v) => v !== last)) {
      // A classe escolhida pode trazer parte desses itens no kit inicial.
      const beforeVault = structuredClone(save);
      assert.ok(transact(v, save, v.answer).ok);
      for (const [id, n] of v.loot) assert.equal(countOf(save, id), countOf(beforeVault, id) + n);
    }
    const bonus = "b:lampiao_solar";
    assert.equal(countOf(save, bonus), 0);
    give(save, bonus, STACK);
    const before = structuredClone(save);
    assert.equal(transact(last, save, last.answer).ok, false);
    assert.deepEqual(save, before);
    give(save, bonus, -STACK);
    assert.ok(transact(last, save, last.answer).ok);
    const loaded = unpackSave(JSON.stringify(save), null)!;
    assert.equal(countOf(loaded, bonus), 4);
    assert.equal(loaded.vaults?.length, 3);
    const after = structuredClone(loaded);
    for (const v of VAULTS) assert.equal(transact(v, loaded, v.answer).ok, false);
    assert.deepEqual(loaded, after);
  }
});
