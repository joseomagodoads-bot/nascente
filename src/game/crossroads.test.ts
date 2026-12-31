import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { World as Terrain } from "./world.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});

const { GATES, PEOPLE, CONTACTS, CityResidents, arrive, routes, conversation, transact, contactAt, landing } = await import("./crossroads.ts");
const { SITES } = await import("./structures.ts");
const { World, SPAWN_X, SPAWN_Y, SPAWN_Z, cellKey } = await import("./world.ts");
const { M } = await import("./blocks.ts");
const { freshSave } = await import("./save.ts");
const { blockIndex, rollSoul } = await import("./content.ts");
const { countOf, give, STACK } = await import("./gear.ts");

const atCamp = { x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z };
const start = () => freshSave(42, rollSoul(() => 0.42), SPAWN_X, SPAWN_Y, SPAWN_Z);
const person = (id: string) => {
  const resident = PEOPLE.find((p) => p.id === id);
  assert.ok(resident, id);
  return resident;
};

test("Lia só emite uma carta e Dário só premia uma entrega", () => {
  const lia = person("lia"), dario = person("dario");
  const save = start();
  assert.ok(conversation(lia, save).action);
  assert.equal(conversation(dario, save).action, undefined);
  assert.equal(transact(dario, save).ok, false);
  assert.equal(transact(lia, save).ok, true);
  assert.equal(save.dispatch, "levando");
  assert.equal(transact(lia, save).ok, false);
  assert.equal(conversation(lia, save).action, undefined);
  assert.ok(conversation(dario, save).action);
  assert.equal(transact(dario, save).ok, true);
  assert.equal(save.dispatch, "entregue");
  assert.equal(countOf(save, "pao"), 2);
  assert.equal(countOf(save, "tonico"), 1);
  const after = structuredClone(save);
  for (const c of [lia, dario]) {
    assert.equal(conversation(c, save).action, undefined);
    assert.equal(transact(c, save).ok, false);
  }
  assert.deepEqual(save, after);
});

test("sem espaço para toda a recompensa a carta continua com o jogador", () => {
  for (const id of ["pao", "tonico"] as const) {
    const save = start();
    transact(person("lia"), save);
    give(save, id, id === "pao" ? STACK - 1 : STACK);
    const before = structuredClone(save);
    assert.equal(transact(person("dario"), save).ok, false);
    assert.deepEqual(save, before);
    give(save, id, -1);
    assert.equal(transact(person("dario"), save).ok, true);
    assert.equal(countOf(save, id), STACK);
  }
});

test("cada oferta exige o preço e o espaço certos, sem descontar uma troca recusada", () => {
  const offers = PEOPLE.filter((c) => c.offer);
  assert.ok(offers.length >= 5);
  for (const c of offers) {
    const { price: [cost, n], goods: [item, amount] } = c.offer!;
    const save = start();
    assert.ok(conversation(c, save).action, c.name);
    give(save, cost, n - 1 - countOf(save, cost));
    const short = structuredClone(save);
    assert.equal(transact(c, save).ok, false, c.name);
    assert.deepEqual(save, short);
    give(save, cost, 1);
    give(save, item, STACK - amount + 1 - countOf(save, item));
    const full = structuredClone(save);
    assert.equal(transact(c, save).ok, false, c.name);
    assert.deepEqual(save, full);
    give(save, item, -1);
    assert.equal(transact(c, save).ok, true, c.name);
    assert.equal(countOf(save, item), STACK, c.name);
    assert.equal(countOf(save, cost), 0, c.name);
  }
});

test("a troca respeita material excedente devolvido ao recolher um terreno", () => {
  const save = start();
  save.bag[blockIndex("madeira")] = STACK + 50;
  assert.equal(transact(person("iris"), save).ok, true);
  assert.equal(countOf(save, "b:madeira"), STACK + 46);
  assert.equal(countOf(save, "tonico"), 1);
});

test("arcos e moradores sem oferta nunca alteram a mochila", () => {
  const save = start();
  const before = structuredClone(save);
  for (const c of CONTACTS) {
    if (c.kind !== "gate" && (c.offer || c.id === "lia")) continue;
    assert.equal(transact(c, save).ok, false);
  }
  assert.deepEqual(save, before);
});

function clearColumn(w: Terrain, x: number, y: number, z: number, height: number, name: string) {
  const col = `${name}, coluna ${x}, ${z}`;
  assert.ok(w.solid(x, y - 1, z), `falta piso em ${col}`);
  assert.notEqual(w.cell(x, y - 1, z), M.LAVA, col);
  assert.notEqual(w.cell(x, y - 1, z), M.FOUNT, col);
  for (let h = y; h < y + height; h++) {
    assert.ok(!w.solid(x, h, z), `bloco na altura ${h} de ${col}`);
    assert.ok(!w.isWater(x, h, z), `água na altura ${h} de ${col}`);
  }
}

test("Lia pode ser chamada na fogueira e cada morador tem uma aproximação livre", () => {
  assert.equal(new Set(CONTACTS.map((c) => c.id)).size, CONTACTS.length);
  for (const seed of [0, 42, 1234, 999_999_999]) {
    const w = new World(seed, seed !== 0);
    assert.equal(contactAt(w, atCamp)?.id, "lia");
    for (const c of PEOPLE) {
      for (const dx of [-0.35, 0.35]) for (const dz of [-0.35, 0.35]) {
        clearColumn(w, Math.floor(c.x + dx), c.y, Math.floor(c.z + dz), 2, c.name);
      }
      const approach = [0, 1, 2, 3].some((i) => {
        const x = c.x + Math.sin(i * Math.PI / 2) * 1.25;
        const z = c.z + Math.cos(i * Math.PI / 2) * 1.25;
        return w.standY(x, z) === c.y && contactAt(w, { x, y: c.y, z })?.id === c.id;
      });
      assert.ok(approach, c.name);
    }
  }
});

test("arcos assentados, com passagem seca e retorno imediato pelo mesmo portal", () => {
  assert.ok(GATES.length >= 5);
  for (const seed of [0, 42, 1234, 999_999_999]) {
    const w = new World(seed, seed !== 0);
    for (const gate of GATES) {
      // As sapatas avançam 2,08 blocos para os lados e 0,58 na frente e atrás.
      for (let x = Math.floor(gate.x - 2.08); x <= Math.floor(gate.x + 2.08); x++) {
        for (let z = Math.floor(gate.z - 0.58); z <= Math.floor(gate.z + 0.58); z++) {
          const height = z !== Math.floor(gate.z) ? 1 : x === Math.floor(gate.x) ? 5 : 4;
          clearColumn(w, x, gate.y, z, height, gate.name);
        }
      }
      const p = landing(w, gate);
      assert.ok(p, gate.name);
      clearColumn(w, Math.floor(p.x), gate.y, Math.floor(p.z), 2, gate.name);
      assert.equal(w.standY(p.x, p.z), gate.y);
      assert.equal(contactAt(w, { ...p, y: gate.y })?.id, gate.id);
    }
  }
});

test("uma parede bloqueia a conversa e um contato remoto não carrega o mundo", () => {
  const w = new World(7);
  assert.equal(contactAt(w, { x: -999, y: 64, z: -999 }), undefined);
  for (const c of CONTACTS) assert.equal(w.has(c.x, c.z), false);
  const c = person("rute");
  const x = Math.floor(c.x), z = Math.floor(c.z);
  w.fixed.set(cellKey(x, c.y + 1, z + 1), M.BRICK);
  assert.equal(contactAt(w, { ...c, z: c.z + 2 }), undefined);
  assert.equal(contactAt(w, { ...c, y: c.y - 2 }), undefined);
  assert.equal(contactAt(w, { ...c, z: c.z - 4 }), undefined);
});

test("uma saída obstruída tenta outra posição e recusa a viagem se todas falharem", () => {
  const w = new World(13);
  const gate = GATES[0];
  const first = landing(w, gate)!;
  w.blockers.add(cellKey(Math.floor(first.x), gate.y + 1, Math.floor(first.z)));
  const second = landing(w, gate);
  assert.ok(second);
  assert.notDeepEqual(second, first);
  for (let dx = -3; dx <= 3; dx++) for (let dz = -4; dz <= 4; dz++) {
    w.blockers.add(cellKey(Math.floor(gate.x) + dx, gate.y, Math.floor(gate.z) + dz));
  }
  assert.equal(landing(w, gate), null);
});

test("a saída desvia de lava ou do espelho de uma fonte mesmo que sejam blocos sólidos", () => {
  const gate = GATES[0];
  const first = landing(new World(13), gate)!;
  for (const m of [M.LAVA, M.FOUNT]) {
    const w = new World(13);
    w.fixed.set(cellKey(Math.floor(first.x), gate.y - 1, Math.floor(first.z)), m);
    const next = landing(w, gate);
    assert.ok(next);
    assert.notDeepEqual(next, first);
    clearColumn(w, Math.floor(next.x), gate.y, Math.floor(next.z), 2, gate.name);
  }
});

test("trilhas apontam para entradas secas e não repetem destinos nem criam terreno ao consultar", () => {
  const all = new Set<string>();
  let total = 0;
  for (const seed of [0, 1, 2, 42, 123, 678, 1234, 7894, 56_789, 999_999_999]) {
    const w = new World(seed, true);
    const itinerary = GATES.map((gate) => routes(w, gate));
    for (const list of itinerary) {
      assert.equal(list.length, new Set(list.map((r) => r.name)).size);
      for (const r of list) assert.equal(w.has(r.x, r.z), false);
    }
    for (const list of itinerary) for (const r of list) {
      const p = arrive(w, r);
      assert.ok(p, r.name + " na semente " + seed);
      const y = w.standY(p.x, p.z);
      assert.ok(y !== null);
      clearColumn(w, Math.floor(p.x), y, Math.floor(p.z), 2, r.name);
      all.add(r.name);
      total++;
    }
  }
  assert.equal(all.size, 7);
  assert.ok(total > 150);
  assert.deepEqual(routes(new World(42), GATES[0]), []);
});

test("se o acesso inteiro estiver bloqueado, o viajante fica no portal de origem", () => {
  const w = new World(42, true);
  const target = routes(w, GATES[0])[0];
  const z = target.z + target.r;
  for (let i = target.x - 3; i <= target.x + 3; i++) for (let k = z - 1; k <= z + 3; k++) {
    const ground = w.groundColumn(i, k);
    for (let y = ground; y < ground + 4; y++) w.blockers.add(cellKey(i, y, k));
  }
  assert.equal(arrive(w, target), null);
});

test("a cidade tem sentinelas nos quatro acessos, comerciantes e patrulhas com caminho livre", () => {
  const town = new CityResidents(), world = new World(42, true);
  const city = SITES[0];
  const people = town.contacts.filter(c => c.kind !== "gate" && Math.abs(c.x - city.x) < 110 && Math.abs(c.z - city.z) < 110);
  assert.equal(people.length, 40);
  assert.equal(people.filter(c => c.kind === "guard").length, 20);
  assert.equal(people.filter(c => c.kind !== "gate" && c.offer).length, 13);
  const walkers = people.filter(c => c.kind !== "gate" && c.route);
  assert.equal(walkers.length, 6);
  for (const actor of walkers) {
    if (actor.kind === "gate" || !actor.route) continue;
    const { dx, dz } = actor.route;
    const steps = Math.ceil(Math.hypot(dx, dz));
    for (let i = 0; i <= steps; i++) {
      const x = actor.x + dx * i / steps, z = actor.z + dz * i / steps;
      clearColumn(world, Math.floor(x), actor.y, Math.floor(z), 3, actor.name);
    }
  }
  // O aviso, a conversa e a posição do modelo acompanham a pessoa em movimento.
  for (let i = 0; i < 75; i++) {
    town.advance(1, atCamp);
    assert.equal(contactAt(world, {x: city.x+.5, y: city.y+1, z: city.z+51.5}, town.visits), undefined);
    for (const c of walkers) {
      assert.equal(contactAt(world, c, town.visits), c, c.name);
      assert.ok(Number.isFinite(c.yaw));
    }
  }
});

test("o visitante interrompe a ronda e as posições não vazam de uma partida para outra", () => {
  const town = new CityResidents();
  const c = town.contacts.find(p => p.id === "nara")!;
  const start = person("nara");
  town.advance(8, atCamp);
  assert.ok(Math.abs(c.z - start.z) > 8);
  const stopped = c.z;
  const visitor = {x: c.x + 1, y: c.y, z: stopped};
  for (let i = 0; i < 120; i++) town.advance(1 / 30, visitor);
  assert.equal(c.z, stopped);
  assert.equal(c.moving, 0);
  assert.equal(contactAt(new World(42), visitor, town.visits), c);
  assert.equal(new CityResidents().contacts.find(q => q.id === c.id)?.z, start.z);
  town.advance(.5, atCamp);
  assert.ok(c.z > stopped);
});
