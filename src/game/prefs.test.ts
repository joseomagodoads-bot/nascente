import assert from "node:assert/strict";
import { test } from "node:test";
import { initialPrefs, loadPrefs, savePrefs } from "./prefs.ts";

test("preferências anteriores mantêm controles e recebem o novo mixer", () => {
  let value = JSON.stringify({ look: 1.4, device: "touch", quality: "leve", meter: true, rung: 4 });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: () => value,
    setItem: (key: string, data: string) => { assert.equal(key, "nascente-prefs-v1"); value = data; },
  } });
  const prefs = loadPrefs();
  assert.deepEqual(prefs, { ...initialPrefs(), ...JSON.parse(value) });
  assert.equal(prefs.compactHud, true);
  assert.equal(prefs.fluid, true);
  const custom = { ...prefs, fluid: false, compactHud: false, padPosition: "side" as const, muted: true, effects: 0, music: 0.36, ambience: 0.7, steady: true, fov: 12 };
  savePrefs(custom);
  assert.deepEqual(loadPrefs(), custom);
  value = '{"compactHud":"false","padPosition":"invalid","effects":-0.3,"music":1.2,"ambience":"0","muted":1,"fov":222,"rung":2.1}';
  assert.deepEqual(loadPrefs(), { ...initialPrefs(), effects: 0, music: 1, fov: 15 });
  value = "null";
  assert.deepEqual(loadPrefs(), initialPrefs());
});
