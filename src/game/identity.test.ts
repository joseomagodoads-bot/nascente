import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith("?url&inline") || spec.endsWith("?worker&inline"))
      return { shortCircuit: true, url: "data:text/javascript,export default null" };
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, base).href, context);
    if (context.parentURL?.startsWith(base.href) && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), {
      mode: "transform",
      sourceUrl: url,
    });
    return { shortCircuit: true, format: "module", source };
  },
});

const { selectClass, selectRace } = await import("./identity.ts");
const { rollSoul, mendSoul } = await import("./content.ts");
const { ROSTER } = await import("./roster.ts");
const { sceneDensity, tierOf, TIERS } = await import("./quality.ts");

test("escolher raça mantém a classe e a próxima classe respeita a raça escolhida", () => {
  const knight = selectClass(rollSoul(() => .5), "cavaleiroMorte", false);
  assert.equal(knight.race, "renascido");
  const dragon = selectRace(knight, "draconato", false);
  assert.equal(dragon.cls, "cavaleiroMorte");
  assert.equal(dragon.look.cape, knight.look.cape);
  const archer = selectClass(dragon, "arqueiro", true);
  assert.equal(archer.race, "draconato");
  assert.equal(archer.cls, "arqueiro");
  assert.equal(mendSoul(archer)?.race, "draconato");
});

test("todas as combinações mantêm a identidade e sobrevivem à leitura da ficha", () => {
  const soul = rollSoul(() => .5);
  const races = new Set(ROSTER.map(r => r.race));
  assert.equal(races.size, 20);
  assert.equal(ROSTER.length, 30);
  for (const {cls} of ROSTER) {
    for (const race of races) {
      const made = selectRace(selectClass(soul, cls, false), race, false);
      const read = mendSoul(JSON.parse(JSON.stringify(made)));
      assert.equal(read?.race, race);
      assert.equal(read?.cls, cls);
      assert.deepEqual(read?.look, made.look);
    }
  }
});

test("perfil mínimo desativa as sombras e limita o custo da cena em telas densas", () => {
  const tier = tierOf("minima");
  assert.equal(TIERS[tier].shadow, 0);
  assert.equal(sceneDensity(tier, "minima", 3, 800, 360, 1), .86);
  for (const [w,h] of [[360,800],[1024,768],[2560,1440]]) {
    for (const pref of ["auto","minima"] as const) {
      const scale = sceneDensity(tier, pref, 3, w, h, 1);
      assert.ok(Math.round(w*h*scale*scale) <= 255000);
    }
  }
});
