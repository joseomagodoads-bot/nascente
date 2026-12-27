import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Scene, Vector3 } from "three";

// O motor usa enums e propriedades de construtor. Transformar os módulos do jogo
// mantém a suíte executável pelo mesmo "node --test" usado nas regras puras.
const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, base).href, context);
    if (context.parentURL?.startsWith(base.href) && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), { mode: "transform", sourceUrl: url });
    return { shortCircuit: true, format: "module", source };
  },
});

const { advanceSky, moonlight, moonIndex, skyDaylight, skyLabel } = await import("./sky-clock.ts");
const { Atmosphere } = await import("./atmosphere.ts");
const { daylight, habitatWeight } = await import("./mob-habitat.ts");
const { defOf } = await import("./bestiary.ts");
const { M } = await import("./blocks.ts");

test("o relógio começa pelo dia 1, usa minutos inteiros e mantém a noite depois da meia-noite", () => {
  assert.equal(skyLabel(0, 9.2), "Dia 1 · 09h12 · Lua gibosa crescente");
  assert.equal(skyLabel(3, 19 + 35 / 60), "Dia 4 · 19h35 · Lua minguante");
  assert.equal(skyLabel(4, 24), "Dia 6 · 00h00 · Lua nova");
  assert.equal(skyLabel(5, 0), skyLabel(4, 24));
  assert.equal(skyLabel(4, 23.99), "Dia 5 · 23h59 · Lua nova");
  assert.equal(skyLabel(5, 18), "Dia 6 · 18h00 · Lua crescente");
  for (let day = 0; day < 8; day++) {
    assert.equal(moonIndex(day, 23.999), moonIndex(day + 1, 0.001));
    assert.equal(moonIndex(day, 22), moonIndex(day + 8, 22));
  }
  assert.deepEqual(Array.from({length: 8}, (_, day) => moonlight(day, 21)), [1, 0.75, 0.5, 0.25, 0, 0.25, 0.5, 0.75]);
});

test("mesma hora após uma pausa, um intervalo longo ou centenas de passos curtos", () => {
  assert.deepEqual(advanceSky(3, 18.71, 0), { day: 3, hour: 18.71 });
  assert.deepEqual(advanceSky(0, 0, 1024 * 8), { day: 8, hour: 0 });
  assert.deepEqual(advanceSky(0, 5, 64), { day: 0, hour: 6.2 });
  const long = advanceSky(5, 18.5, 310);
  let short = {day: 5, hour: 18.5};
  for (let i = 0; i < 3100; i++) short = advanceSky(short.day, short.hour, 0.1);
  assert.equal(long.day, short.day);
  assert.ok(Math.abs(long.hour - short.hour) < 1e-8);
  assert.equal(skyLabel(long.day, long.hour), skyLabel(short.day, short.hour));
});

test("dia e fase viram juntos mesmo a 90 quadros por segundo", () => {
  for (const fps of [30, 60, 90, 120]) {
    let at = { day: 0, hour: 0 };
    for (let frame = 0; frame < 1024 * fps; frame++) at = advanceSky(at.day, at.hour, 1 / fps);
    assert.deepEqual(at, { day: 1, hour: 0 });
    assert.equal(skyLabel(at.day, at.hour), "Dia 2 · 00h00 · Lua cheia");
  }
});

test("a aurora apaga o disco, conserva o horário e deixa Trevas habitável para morcegos", (t) => {
  const air = new Atmosphere(new Scene(), 0);
  t.after(() => air.dispose());
  const at = new Vector3(500, 62, 700);
  air.hour = 12;
  const outside = { cell: () => M.AIR, biomeId: () => "floresta" as const };
  const shadow = { ...outside, biomeId: () => "trevas" as const };
  air.update(0, 0, "floresta", at, at.x, at.y, at.z, true);
  assert.equal(air.sky.uDay.value, 1);
  assert.equal(air.sky.uFirmament.value.x, 0);
  const sun = air.sun.intensity;
  air.update(0.2, 0.2, "trevas", at, at.x, at.y, at.z);
  assert.ok(air.sky.uFirmament.value.x > 0 && air.sky.uFirmament.value.x < 1);
  air.hour = 12;
  air.update(0, 0.2, "trevas", at, at.x, at.y, at.z, true);
  assert.equal(air.hour, 12);
  assert.equal(air.sky.uFirmament.value.x, 1);
  assert.equal(air.sky.uDay.value, skyDaylight(12, 1));
  assert.equal(air.sky.uSunGlow.value.r, 0);
  assert.equal(air.sky.uTwilight.value.y, 0);
  assert.ok(air.sun.intensity < sun && air.sun.intensity > 0);
  assert.equal(daylight(outside, at, 12), 15);
  assert.equal(daylight(shadow, at, 12), 3);
  const site = { floor: M.GLOOM, room: 8, moon: 0, glow: 0, water: false, pool: false, shore: false, deep: 0, slime: false };
  assert.ok(habitatWeight(defOf("morcego"), { ...site, sun: daylight(shadow, at, 12) }));
  assert.equal(habitatWeight(defOf("morcego"), { ...site, sun: daylight(outside, at, 12) }), 0);
  air.update(0, 0.2, "trevas", at, at.x, at.y, at.z, true, 1);
  assert.equal(air.sky.uFirmament.value.y, 0);
  air.update(0, 0.2, "trevas", at, at.x, at.y, at.z, true, 0, 1000, true);
  assert.equal(air.sky.uFirmament.value.y, 0);
  air.update(0, 0.2, "floresta", at, at.x, at.y, at.z, true);
  assert.equal(air.sky.uFirmament.value.y, 1);
  assert.equal(air.sky.uFirmament.value.x, 0);
});

test("serra e iluminação acompanham o bioma, o mergulho e a qualidade", (t) => {
  const air = new Atmosphere(new Scene(), 0);
  t.after(() => air.dispose());
  const at = new Vector3(512, 66, 600);
  const set = (id: "floresta" | "gelo" | "trevas", depth = 0, sunk = false) =>
    air.update(0, 0, id, at, at.x, at.y, at.z, true, depth, 300, sunk);
  set("floresta");
  assert.equal(air.sky.uRidge.value.x, 1);
  const morning = air.sky.uSunDir.value.clone();
  assert.ok(morning.x > 0);
  air.hour = 15;
  set("gelo");
  assert.ok(air.sky.uSunDir.value.x < 0);
  assert.equal(air.sky.uRidge.value.y, 1);
  set("floresta", 1);
  assert.equal(air.sky.uRidge.value.x, 0);
  set("floresta", 0, true);
  assert.equal(air.sky.uRidge.value.x, 0);
  set("trevas");
  assert.equal(air.sky.uRidge.value.x, 0);
  for (const size of [768, 1024, 1536, 2048, 768]) {
    air.setShadow(size);
    assert.equal(air.sky.uFineSky.value, size <= 1024 ? 0 : 1);
    assert.equal(air.sun.shadow.mapSize.x, size);
    assert.ok(air.sun.shadow.needsUpdate);
  }
});
