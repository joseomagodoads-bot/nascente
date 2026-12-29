import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { rollSoul } = await import("./content.ts");
const { countOf, give, stow } = await import("./gear.ts");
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

test("a mochila antiga cresce até 400 por pilha, 24 pilhas extras e 48 armas sem perder itens ao reabrir", () => {
  const storage = memory();
  const old = start();
  old.gear.reserve = Array.from({ length: 12 }, () => ({ id: "prata", n: 200 }));
  old.gear.weapons = Array.from({ length: 24 }, (_, i) => ({
    id: i + 1, metal: "ferro", family: "espada", quality: 2, plus: 1, wear: i + 1,
  }));
  old.gear.equipped = 24;
  old.gear.items.ferro = 200;
  old.bag[0] = 200;
  storage.data.set(SAVE_KEY, JSON.stringify(old));
  const save = loadSave()!;
  assert.deepEqual(save.gear.reserve, old.gear.reserve);
  assert.deepEqual(save.gear.weapons, old.gear.weapons);
  assert.equal(save.gear.equipped, 24);
  assert.equal(give(save, "ferro", 201), 200);
  assert.equal(give(save, "b:terra", 201), 200);
  assert.equal(stow(save.gear, "prata", 8_000), 24 * 400 - 12 * 200);
  assert.equal(stow(save.gear, "ferro", 1), 0);
  for (let i = 0; i < 24; i++) save.gear.weapons.push({ ...old.gear.weapons[i], id: save.gear.nextWeapon++ });
  save.gear.equipped = 48;
  assert.ok(writeSave(save, false));
  const reloaded = loadSave()!;
  assert.equal(countOf(reloaded, "ferro"), 400);
  assert.equal(countOf(reloaded, "b:terra"), 400);
  assert.equal(reloaded.gear.reserve.length, 24);
  assert.deepEqual(reloaded.gear.reserve, save.gear.reserve);
  assert.deepEqual(reloaded.gear.weapons, save.gear.weapons);
  assert.equal(reloaded.gear.equipped, 48);
  assert.equal(reloaded.gear.nextWeapon, 49);
});

test("atalhos de materiais mantêm as posições vazias e a ordem ao reabrir o mundo", () => {
  memory();
  const save = start();
  save.hotbar = [2, -1, 0, -1, -1, 1, -1, -1, -1];
  assert.ok(writeSave(save));
  const restored = loadSave()!;
  assert.deepEqual(restored.hotbar, save.hotbar);
  restored.hotbar![0] = 1;
  restored.hotbar![5] = 2;
  assert.ok(writeSave(restored, false));
  assert.deepEqual(loadSave()!.hotbar, restored.hotbar);
});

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

test("o jogo comum ganha ilhas sem receber a alma ou os poderes de desenvolvedor", async () => {
  const {OWNER_EDITION,isDeveloper}=await import("./developer.ts");
  const {loadDeveloperWorld}=await import("./save.ts");
  const {data}=memory();
  assert.equal(OWNER_EDITION,false);
  assert.equal(isDeveloper({developer:true}),false);
  assert.throws(()=>loadDeveloperWorld(11),/indisponível/);
  const save=start();
  assert.equal(save.skyIslands,true);
  assert.equal(save.frontiers,true);
  assert.ok(writeSave(save));
  const raw=JSON.parse(data.get(SAVE_KEY)!);
  raw.soul.developer=true;
  data.set(SAVE_KEY,JSON.stringify(raw));
  const again=loadSave()!;
  assert.equal(again.skyIslands,true);
  assert.equal(again.frontiers,true);
  assert.equal(again.soul.developer,undefined);
  assert.ok(![...data.keys()].some(k=>k.startsWith("nascente-dev-")));
  // Saves antigos permanecem na geração anterior inclusive ao salvar de novo.
  delete raw.frontiers;
  delete raw.skyIslands;
  data.set(SAVE_KEY,JSON.stringify(raw));
  const old=loadSave()!;
  assert.equal(old.skyIslands,undefined);
  assert.ok(writeSave(old));
  assert.equal(loadSave()!.skyIslands,undefined);
  assert.equal(loadSave()!.frontiers,undefined);
});
