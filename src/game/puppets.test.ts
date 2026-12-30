import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { PuppetHost, Tally } from "./puppets.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { rollSoul } = await import("./content.ts");
const { countOf } = await import("./gear.ts");
const { LUNGE, NEAR, Puppets, REVEAL } = await import("./puppets.ts");
const { freshSave, unpackSave } = await import("./save.ts");
const { earnThread, puppeteerRank, readUnder, spendThread, THREAD_MAX, under } = await import("./under.ts");

const soul = rollSoul(() => 0.4);

function rig(over: Partial<PuppetHost> = {}, record: Tally = { scenes: 0, wins: 0 }) {
  let n = 7;
  const log: string[] = [];
  const hero = { x: 0, y: 5, z: 0, dead: false };
  const state = { rolled: 99, alive: false, husk: false };
  const p = new Puppets({
    random: () => (n = (n * 16807) % 2147483647) / 2147483647,
    hero: () => hero,
    sinceRoll: () => state.rolled,
    houses: () => [{ x: 20, y: 5, z: 4, r: 4 }, { x: -18, y: 5, z: 12, r: 4 }, { x: 6, y: 5, z: -24, r: 4 }],
    ground: () => 5,
    move: (b, dx, dz) => { b.x += dx; b.z += dz; },
    seen: () => false,
    cast: (husk) => { state.husk = husk; return soul; },
    dress: () => {},
    dressed: () => true,
    line: (what, name) => log.push(`${what}:${name}`),
    on: (e) => log.push(e),
    loose: () => { state.alive = true; log.push("solto"); },
    fighting: () => state.alive,
    ...over,
  }, record);
  const until = (stop: () => boolean, most = 200) => {
    for (let t = 0; t < most; t += 1 / 60) {
      if (stop()) return t;
      p.step(1 / 60);
    }
    assert.fail(`parado em "${p.stage}" depois de ${most} s: ${log.join(", ")}`);
  };
  return { p, hero, state, log, record, until };
}

test("A cena chega ao jogador parado, na ordem certa, e mata quem não rola", () => {
  const { p, hero, log, record, until } = rig();
  until(() => p.stage === "passeia");
  assert.ok(Math.hypot(p.body.x - hero.x, p.body.z - hero.z) > 30, "Aparece longe.");
  until(() => p.bare);
  assert.ok(Math.hypot(p.body.x - hero.x, p.body.z - hero.z) <= NEAR);
  const took = until(() => log.includes("mata"));
  assert.ok(Math.abs(took - REVEAL - LUNGE) < 0.1, `O tempo de reação é ${took} s.`);
  assert.deepEqual(log.filter((l) => l !== "vira").map((l) => l.split(":")[0]), ["entrou", "vulto", "revela", "arma", "mata"]);
  assert.equal(record.husk, true);
  assert.equal(p.shown, false);
});

test("Rolar na hora solta o Titereiro, e vencer encerra a cena", () => {
  const { p, state, log, record, until } = rig();
  until(() => p.stage === "bote" && p.t > LUNGE - 0.2);
  state.rolled = 0.1;
  until(() => p.stage === "luta");
  assert.ok(log.includes("erra") && log.includes("solto") && !log.includes("mata"));
  state.alive = false;
  until(() => p.stage === "espera");
  assert.deepEqual([record.wins, log.at(-1)], [1, "vence"]);
});

test("Rolagem cedo demais não salva, e correr para longe salva", () => {
  const early = rig();
  early.until(() => early.p.stage === "bote");
  early.state.rolled = 0.9;
  early.until(() => early.log.includes("mata"));
  const far = rig();
  far.until(() => far.p.stage === "bote");
  far.hero.x += 40;
  far.until(() => far.p.stage === "luta");
});

test("Depois de matar, o próximo fantoche usa o corpo do jogador e nunca só some", () => {
  const { p, state, log, until } = rig({}, { scenes: 4, wins: 0, husk: true });
  until(() => p.stage === "entrou");
  assert.equal(state.husk, true);
  assert.equal(log[0], "entrou:Você");
  assert.equal(p.fades, false);
});

test("Às vezes ele só desaparece, mas nunca na primeira vez", () => {
  assert.equal(rig({ random: () => 0.1 }).p.fades, false);
  const { p, log, record, until } = rig({ random: () => 0.1 }, { scenes: 1, wins: 0 });
  until(() => log.includes("some"));
  assert.equal(p.stage, "espera");
  assert.equal(record.scenes, 2);
  assert.ok(!log.includes("revela"));
});

test("Sem chão para nascer ou longe demais, a cena espera ou desiste", () => {
  const nowhere = rig({ ground: () => null });
  for (let i = 0; i < 60 * 40; i++) nowhere.p.step(1 / 60);
  assert.equal(nowhere.p.stage, "entrou");
  const away = rig();
  away.until(() => away.p.stage === "passeia");
  away.hero.x += 400;
  away.until(() => away.p.stage === "espera");
  assert.match(away.log.at(-1)!, /^saiu/);
});

test("O fio tem limite, gasta um por morte e atravessa o save", () => {
  const save = freshSave(12, soul, 0, 5, 0);
  assert.equal(spendThread(save), false);
  for (let i = 0; i < THREAD_MAX; i++) assert.equal(earnThread(save), true);
  assert.equal(earnThread(save), false);
  assert.equal(countOf(save, "fio"), THREAD_MAX);
  Object.assign(under(save), { on: true, falls: 2, husk: true });
  const back = unpackSave(JSON.stringify(save), null)!;
  assert.deepEqual(back.under, { on: true, falls: 2, scenes: 0, wins: 0, husk: true });
  assert.equal(countOf(back, "fio"), THREAD_MAX);
  assert.equal(spendThread(back), true);
  assert.equal(countOf(back, "fio"), THREAD_MAX - 1);
});

test("Dado estranho no save não quebra a volta", () => {
  assert.equal(readUnder("sim"), undefined);
  assert.deepEqual(readUnder({ on: 1, falls: -3, scenes: "x" }), { on: false, falls: 0, scenes: 0, wins: 0 });
  assert.deepEqual([1, 8, 15, 25, 60].map(puppeteerRank), ["D", "C", "B", "A", "S"]);
});

test("sair do alcance do Titereiro não dá vitória nem fio", () => {
  const {p, record, log} = rig({ fighting: () => "fugiu" });
  p.stage = "luta";
  p.step(1/60);
  assert.equal(p.stage, "espera");
  assert.equal(record.wins, 0);
  assert.equal(log.includes("vence"), false);
});

test("no ar, sair da marca durante o bote evita o golpe sem botão de esquiva", () => {
  for (const rise of [0, 2.5]) {
    const { hero, p, log, until } = rig({ flying: () => true });
    until(() => p.stage === "bote" && p.t > LUNGE - .18);
    hero.y += rise;
    until(() => log.includes(rise ? "erra" : "mata"));
    assert.equal(log.includes("mata"), !rise);
  }
});
