import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { Group } from "three";
import { ENTRANCE_TIME, entrances, soundEvents } from "./entrance-list.ts";
import { createRelics } from "./entrance-relics.ts";
import { createSigns } from "./entrance-signs.ts";
import { hunts, MONSTERS } from "./hunts/rules.ts";
import { CUES } from "./sound/cues.ts";

registerHooks({
  resolve(spec, context, next) {
    if (
      spec.startsWith(".") &&
      !spec.endsWith(".ts") &&
      !spec.endsWith(".js") &&
      context.parentURL?.startsWith(new URL("./", import.meta.url).href)
    )
      spec += ".ts";
    return next(
      spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec,
      context,
    );
  },
});
const { BOSS_BY_KIND } = await import("./bestiary.ts");

test("Uma abertura por chefe, sem duplicar a segunda forma de Seraphel", () => {
  const expected = [
    ...Object.keys(BOSS_BY_KIND),
    ...Object.values(hunts).map((h) => h.kind),
    "orvath",
    "tempest",
  ];
  assert.deepEqual(entrances.map((e) => e.id).sort(), expected.sort());
  for (const e of entrances) {
    if (BOSS_BY_KIND[e.id]) assert.equal(e.name, BOSS_BY_KIND[e.id].name);
    if (MONSTERS[e.id]) assert.equal(e.name, MONSTERS[e.id].name.split(",")[0]);
  }
});
test("Sons de cada cena usam o banco do jogo, inclusive em quadros demorados", () => {
  for (const s of entrances) {
    const cues = soundEvents(s);
    let prev = 0;
    for (const [t, k, g, p] of cues) {
      assert.ok(t > prev && t < ENTRANCE_TIME && CUES[k] && g > 0 && g <= 1 && p >= 0.45 && p <= 2);
      prev = t;
    }
    for (const fps of [15, 30, 60]) {
      let next = 0;
      for (let n = 0; n < ENTRANCE_TIME * fps; n++)
        while (next < cues.length && cues[next][0] <= n / fps) next++;
      assert.equal(next, cues.length);
    }
  }
});
test("Os 19 presságios têm geometria própria e movimentos finitos nas duas qualidades", () => {
  for (const low of [true, false])
    for (const s of entrances) {
      const group = new Group();
      const animate = (BOSS_BY_KIND[s.id] ? createSigns : createRelics)(group, s.id, s.sun, low);
      assert.ok(group.children.length > 0, s.id);
      for (const time of [0, 1.2, 1.8, 2.05, 2.5, 3.33, 4.5, 5.76, 6.15, 7.9, 9.97]) {
        animate(time);
        group.updateMatrixWorld(true);
        group.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite), s.id));
      }
    }
});
