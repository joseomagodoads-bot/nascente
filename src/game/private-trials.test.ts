import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import test from "node:test";
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  }
});
Object.assign(globalThis, { __NASCENTE_SOLO__: true, __NASCENTE_OWNER__: true });
const {isDeveloper,OWNER_EDITION} = await import("./developer.ts");
const save = await import("./save.ts");
test("o duelo tem três cargas reais e nunca grava sobre a campanha", async () => {
  const {equipment}=await import("./duel.ts");
  const writes:string[]=[];
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    setItem:(key:string)=>writes.push(key),removeItem:(key:string)=>writes.push(key),getItem:()=>null
  }});
  for (const [band,kind] of [["leve","broquel"],["média","escudo"],["pesada","torre"]] as const) {
    const w=save.sparring(band);
    assert.ok(save.isSparring(w));
    assert.equal(w.soul.cls,"guerreiro");
    assert.equal(isDeveloper(w.soul),false);
    const kit=equipment(w.gear,{weapon:"sword",off:"shield"});
    assert.equal(kit.band,band);
    assert.equal(kit.shield,kind);
    assert.ok(save.writeSave(w));
    assert.ok(save.saveSeen(w.seed,new Set([5]),w));
    assert.deepEqual(save.loadSeen(w.seed,w),[]);
  }
  assert.deepEqual(writes,[]);
});
