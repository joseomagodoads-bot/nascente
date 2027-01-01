import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import test from "node:test";
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  }
});
Object.assign(globalThis, { __NASCENTE_SOLO__: true, __NASCENTE_OWNER__: false });
const {isDeveloper,OWNER_EDITION} = await import("./developer.ts");
const save = await import("./save.ts");
test("Solo • sessões de treino usam um guerreiro comum e preservam o mundo e o mapa", () => {
  assert.equal(OWNER_EDITION,false);
  assert.throws(() => save.loadDeveloperWorld(42),/indisponível/);
  const writes:string[]=[];
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    setItem:(key:string)=>writes.push(key),removeItem:(key:string)=>writes.push(key),
    getItem:()=>null
  }});
  const worlds = [save.eclipseTrial(12,60,60),save.chorusTrial(12),save.corruptionTrial(),save.visitUnderFlight(),save.visitCity(12)];
  for (const w of worlds) {
    assert.equal(w.soul.cls,"guerreiro");
    assert.equal(w.soul.developer,undefined);
    assert.equal(isDeveloper(w.soul),false);
    assert.equal(w.gear.items.asas,1);
    assert.ok(save.writeSave(w));
    assert.ok(save.saveSeen(w.seed,new Set([1]),w));
    assert.deepEqual(save.loadSeen(w.seed,w),[]);
  }
  assert.deepEqual(writes,[]);
  assert.equal(worlds[3].inFlight,true);
  assert.ok(save.isUnderFlight(worlds[3]));
  assert.ok(save.isCityVisit(worlds[4]));
});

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
