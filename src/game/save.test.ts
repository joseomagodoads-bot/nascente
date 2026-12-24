import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { rollSoul } = await import("./content.ts");
const { SAVE_KEY, EDITS_KEY, freshSave, loadSave, writeSave } = await import("./save.ts");
const { worldShelf, switchWorld } = await import("./seed.ts");

function memory() {
  const data = new Map<string, string>();
  let quota = Infinity;
  const attempts: string[] = [];
  const storage = {
    get length() { return data.size; },
    key(i: number) { return [...data.keys()][i] ?? null; },
    getItem(k: string) { return data.get(k) ?? null; },
    removeItem(k: string) { data.delete(k); },
    setItem(k: string, value: string) {
      attempts.push(k);
      const size = [...data.values()].reduce((n, v) => n + v.length, 0);
      if (size + value.length - (data.get(k)?.length ?? 0) > quota) {
        throw new DOMException("Sem espaço", "QuotaExceededError");
      }
      data.set(k, value);
    },
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  return {
    data, attempts,
    limit(extra: number) {
      attempts.length = 0;
      quota = [...data.values()].reduce((n, v) => n + v.length, extra);
    },
  };
}
const start = () => freshSave(17, rollSoul(), 8, 8, 8);

test("sem espaço na segunda escrita, obras e mochila voltam juntas e é possível tentar de novo", () => {
  for (const mainFirst of [false, true]) {
    const storage = memory();
    const save = start();
    assert.ok(writeSave(save));
    const before = new Map(storage.data);
    save.placed.push({ k: 111, t: 0 });
    save.bag[0]--;
    save.level = mainFirst ? 2 : 15;
    if (!mainFirst) save.clock = { hour: 20, day: 2 };
    storage.limit(mainFirst ? 0 : 7);
    assert.equal(writeSave(save), false);
    const first = mainFirst ? SAVE_KEY : EDITS_KEY;
    assert.deepEqual(storage.attempts, [first, mainFirst ? EDITS_KEY : SAVE_KEY, first]);
    assert.deepEqual(storage.data, before);
    const old = loadSave()!;
    assert.equal(old.bag[0], 24);
    assert.equal(old.level, 1);
    assert.deepEqual(old.placed, []);
    storage.limit(Infinity);
    assert.ok(writeSave(save));
    const current = loadSave()!;
    assert.equal(current.bag[0], 23);
    assert.deepEqual(current.placed, save.placed);
  }
});

test("falha na primeira partida não deixa obras órfãs", () => {
  const storage = memory();
  storage.limit(100);
  assert.equal(writeSave(start()), false);
  assert.deepEqual(storage.attempts, [EDITS_KEY, SAVE_KEY]);
  assert.equal(storage.data.size, 0);
});

test("salvar sem construir migra as obras antigas e depois só grava o personagem", () => {
  const storage = memory();
  const inline = start();
  inline.placed = [{ k: 110, t: 0 }];
  inline.carved = [351];
  storage.data.set(SAVE_KEY, JSON.stringify(inline));
  const save = loadSave()!;
  assert.ok(writeSave(save, false));
  const part = storage.data.get(EDITS_KEY)!;
  assert.deepEqual(loadSave()!.placed, inline.placed);
  storage.limit(Infinity);
  save.level++;
  assert.ok(writeSave(save, false));
  assert.deepEqual(storage.attempts, [SAVE_KEY]);
  assert.equal(storage.data.get(EDITS_KEY), part);
});

test("outra aba não pode sobrescrever o progresso de uma partida com a mesma semente", () => {
  const storage = memory();
  assert.ok(writeSave(start()));
  const first = loadSave()!;
  const second = loadSave()!;
  first.placed.push({ k: 10, t: 1 });
  first.bag[1]--;
  assert.ok(writeSave(first));
  storage.limit(Infinity);
  second.xp = 30;
  assert.equal(writeSave(second, false), false);
  assert.equal(writeSave(second, true), false);
  assert.deepEqual(storage.attempts, []);
  assert.deepEqual(loadSave()!.placed, first.placed);
});

test("obras ausentes, truncadas ou de outra semente não viram um mapa vazio", () => {
  const storage = memory();
  assert.ok(writeSave(start()));
  const before = worldShelf().current;
  const key = "nascente-copia-v1-123456";
  for (const edits of [null, '{"seed":17,"placed":[1],"carved":[]}', '{"seed":18,"placed":[],"carved":[]}']) {
    storage.data.set(key, JSON.stringify([before[0], edits, null]));
    const snapshot = new Map(storage.data);
    storage.limit(Infinity);
    const shelf = worldShelf();
    assert.throws(() => switchWorld(shelf.current, shelf.copies[0]), /Não foi possível abrir/);
    assert.deepEqual(storage.attempts, []);
    assert.deepEqual(storage.data, snapshot);
    if (edits === null) storage.data.delete(EDITS_KEY);
    else storage.data.set(EDITS_KEY, edits);
    assert.equal(loadSave(), null);
    assert.throws(worldShelf, /Não foi possível ler/);
    storage.data.set(EDITS_KEY, before[1]!);
  }
});
