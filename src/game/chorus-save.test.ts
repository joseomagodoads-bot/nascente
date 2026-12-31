import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(
      spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec,
      context,
    );
  },
});
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value: true, configurable: true });
const { rollSoul } = await import("./content.ts");
const {
  chorusTrial,
  isChorusTrial,
  freshSave,
  loadSave,
  loadDeveloperWorld,
  writeSave,
  saveSeen,
  loadSeen,
} = await import("./save.ts");

function memory() {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem(k: string) {
        return data.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        data.set(k, v);
      },
      removeItem(k: string) {
        data.delete(k);
      },
    },
  });
  return data;
}

test("O Coro • o ensaio não substitui a campanha, o personagem privado ou seus mapas", () => {
  const store = memory();
  const main = freshSave(17, rollSoul(), 8, 8, 8),
    dev = loadDeveloperWorld(17);
  assert.ok(writeSave(main) && writeSave(dev));
  assert.ok(saveSeen(17, new Set([8]), main) && saveSeen(17, new Set([9]), dev));
  const before = [...store];
  const trial = chorusTrial(17);
  assert.ok(isChorusTrial(trial));
  assert.equal(isChorusTrial({ ...trial }), false);
  trial.hp = 1;
  assert.ok(writeSave(trial) && saveSeen(17, new Set([123]), trial));
  assert.deepEqual([...store], before);
  assert.deepEqual(loadSeen(17, trial), []);
  assert.deepEqual(loadSeen(17, main), [8]);
  assert.deepEqual(loadSeen(17, dev), [9]);
});

test("O Coro • a saída reinicia apenas o encontro e conserva o progresso no avesso", () => {
  memory();
  const save = freshSave(12, rollSoul(), 21, 65, 83);
  save.under = { on: true, falls: 4, wins: 2, scenes: 7, chorus: { seconds: 2775.5, cast: 15 } };
  save.hp = 17;
  save.carved = [239];
  assert.ok(writeSave(save));
  const kept = loadSave()!;
  assert.deepEqual(kept.under, save.under);
  delete kept.under!.chorus;
  assert.ok(writeSave(kept, false));
  const next = loadSave()!;
  assert.deepEqual(next.under, { on: true, falls: 4, wins: 2, scenes: 7 });
  assert.deepEqual([next.hp, next.x, next.y, next.z], [17, 21, 65, 83]);
  assert.deepEqual(next.carved, [239]);
  assert.deepEqual(next.gear, kept.gear);
});
