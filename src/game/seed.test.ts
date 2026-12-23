import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { parseSeed, switchWorld, worldShelf } = await import("./seed.ts");
const { rollSoul } = await import("./content.ts");
const { freshSave, loadSeen, saveSeen, writeSave } = await import("./save.ts");

function store() {
  const entries = new Map<string, string>();
  const storage = {
    get length() { return entries.size; },
    key(i: number) { return [...entries.keys()][i] ?? null; },
    getItem(k: string) { return entries.get(k) ?? null; },
    removeItem(k: string) { entries.delete(k); },
    setItem(k: string, v: string) { entries.set(k, v); },
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  return storage;
}
const start = (seed: number) => freshSave(seed, rollSoul(), 8, 8, 8);

test("semente aceita zero e até nove algarismos sem truncar valores inválidos", () => {
  assert.equal(parseSeed("0"), 0);
  assert.equal(parseSeed(" 00025 "), 25);
  assert.equal(parseSeed("999999999"), 999999999);
  for (const s of ["", " ", "-1", "1.5", "1e4", "0x12", "1000000000"]) assert.equal(parseSeed(s), null);
});

test("novo mundo com a mesma semente nasce limpo e a troca nos dois sentidos preserva as partidas", () => {
  store();
  const a = start(0);
  a.level = 8;
  a.placed = [{ k: 320, t: 2 }];
  a.carved = [1001];
  a.flooded = [1001];
  writeSave(a);
  saveSeen(0, new Set([654]));
  const before = worldShelf();
  const b = switchWorld(before.current, start(0));
  assert.deepEqual(b.placed, []);
  assert.deepEqual(loadSeen(0), []);
  const fresh = worldShelf();
  assert.equal(fresh.copies.length, 1);
  assert.equal(fresh.copies[0].landmarks, true);
  switchWorld(fresh.current, fresh.copies[0]);
  assert.deepEqual(worldShelf().current, before.current);
  assert.deepEqual(loadSeen(0), [654]);
  const back = worldShelf();
  assert.equal(back.copies.length, 1);
  switchWorld(back.current, back.copies[0]);
  assert.deepEqual(worldShelf().current, fresh.current);
});

test("outra aba e falha de gravação não sobrescrevem a partida", () => {
  const storage = store();
  const initial = worldShelf();
  switchWorld(initial.current, start(52));
  assert.throws(() => switchWorld(initial.current, start(53)), /Outra aba/);
  const before = worldShelf();
  const old = storage.setItem;
  let count = 0;
  storage.setItem = (k, v) => {
    if (++count === 3) throw new Error("Sem espaço");
    old(k, v);
  };
  assert.throws(() => switchWorld(before.current, start(5432)), /Sem espaço/);
  assert.deepEqual(worldShelf().current, before.current);
  assert.deepEqual(worldShelf().copies, []);
});
