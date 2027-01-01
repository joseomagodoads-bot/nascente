import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) spec = new URL(`../${spec.slice(2)}.ts`, import.meta.url).href;
    if (context.parentURL?.includes("/src/game/") && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
});

const { HUNT_MODEL_IDS, huntGeometry, huntLookText, huntRarity, huntSources } = await import("./hunt-look.ts");
const { HUNT_ITEMS } = await import("./hunt-loot.ts");
const iconSource = readFileSync(new URL("./hunt-icon.tsx", import.meta.url), "utf8");
const asset = (id: string) => id.replace(":", "_");
const { GroundItems } = await import("./ground-drops.ts");

test("todo material de caça e toda relíquia tem modelo, ícone, raridade e origem", () => {
  assert.equal(HUNT_MODEL_IDS.length, HUNT_ITEMS.length);
  for (const item of HUNT_ITEMS) {
    assert.ok(HUNT_MODEL_IDS.includes(item.id as typeof HUNT_MODEL_IDS[number]), item.id);
    const geo = huntGeometry(item.id);
    assert.ok(geo.getAttribute("position").count > 0, item.id);
    const model = readFileSync(new URL(`../../public/caca/${asset(item.id)}.glb`, import.meta.url));
    const icon = readFileSync(new URL(`../../public/caca/icones/${asset(item.id)}.png`, import.meta.url));
    assert.ok(model.byteLength > 800, item.id);
    assert.equal(model.subarray(0, 4).toString(), "glTF", item.id);
    assert.ok(icon.byteLength > 400, item.id);
    assert.ok(iconSource.includes("/caca/icones/"), item.id);
    assert.ok(huntRarity(item.id), item.id);
    assert.ok(huntSources(item.id).length > 0, item.id);
    assert.ok(huntLookText(item.id).includes(huntSources(item.id)[0]), item.id);
  }
  assert.equal(huntRarity("reliquia:bossFloresta"), "reliquia");
  assert.equal(huntRarity("caca:osso"), "comum");
  assert.equal(huntRarity("caca:pele"), "comum");
  assert.equal(huntRarity("caca:gel"), "raro");
  assert.equal(huntRarity("caca:cristal"), "raro");
});

test("material de caça esquecido no chão some, e o minério continua", () => {
  const save = { groundDrops: [] as { id: string; count: number; x: number; y: number; z: number; yaw: number; wait: number; age?: number }[] };
  const items = new GroundItems(save as never);
  const floor = { solid: (_x: number, y: number) => y < 0, changes: 0 };
  const player = { x: 8, y: 0, z: 8, dead: false };
  items.spawn("caca:pele", 1, 0.5, 0.4, 0.5);
  items.spawn("ferro", 1, 1.5, 0.4, 0.5);
  for (let i = 0; i < 30; i++) items.step(1 / 60, floor, player, () => 0);
  const hide = save.groundDrops.find((d) => d.id === "caca:pele");
  assert.ok(hide);
  hide!.age = 119.5;
  for (let i = 0; i < 40; i++) items.step(1 / 60, floor, player, () => 0);
  assert.equal(save.groundDrops.some((d) => d.id === "caca:pele"), false);
  assert.equal(save.groundDrops.some((d) => d.id === "ferro"), true);
});
