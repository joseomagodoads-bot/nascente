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
test("a campanha Solo bloqueia todos os modos de teste, mesmo com parâmetros e dados privados", () => {
  assert.equal(OWNER_EDITION, false);
  assert.equal(isDeveloper({developer:true}),false);
  const calls = [()=>save.loadDeveloperWorld(1),()=>save.eclipseTrial(12,60,60),
    ()=>save.chorusTrial(12),()=>save.corruptionTrial(),()=>save.visitUnderFlight(),
    ()=>save.visitCity(12),()=>save.visitOpenSky(),()=>save.builderTrial(),...(["leve","média","pesada"] as const).map(band=>()=>save.sparring(band))];
  const io:string[]=[];
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    setItem:(key:string)=>io.push(key),removeItem:(key:string)=>io.push(key),getItem:(key:string)=>io.push(key)
  }});
  for(const call of calls) assert.throws(call,/indisponível/);
  const fake = {developer:true,soul:{developer:true},trial:true,training:true,owner:true} as unknown as import("./save.ts").Save;
  for(const check of [save.isSparring,save.isYard,save.isUnderFlight,save.isCityVisit,save.isChorusTrial,save.isCorruptionTrial,save.isEclipseTrial]) assert.equal(check(fake),false);
  assert.deepEqual(io,[]);
});

test("o app do Windows abre o mesmo catálogo de esculturas da web e o HTML usa as suas cópias",async () => {
  const {hasModelFiles}=await import("./bytes.ts");
  const {esculturas}=await import("./esculturas.ts");
  const {readFileSync}=await import("node:fs");
  assert.ok(hasModelFiles(new URL("app://nascente/")));
  assert.ok(hasModelFiles(new URL("https://nascente-solo.vercel.app/")));
  assert.ok(!hasModelFiles(new URL("file:///Nascente.html")));
  assert.ok(!hasModelFiles(new URL("app://outro/")));
  assert.equal(Object.keys(esculturas).length,19);
  for(const file of Object.values(esculturas)) {
    const data=readFileSync(new URL("../../public/modelos/"+file,import.meta.url));
    assert.ok(data.length>1000 && data[0]===31 && data[1]===139,file);
  }
});
