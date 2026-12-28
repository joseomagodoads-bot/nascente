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


// Simula a definição da edição privada do Vite neste processo de teste.
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value: true, configurable: true });
const { developerSoul, isDeveloper, OWNER_EDITION } = await import("./developer.ts");
const { loadDeveloperWorld, freshSave, writeSave, loadSave, loadSeen, saveSeen, SAVE_KEY, EDITS_KEY } = await import("./save.ts");
const { worldShelf } = await import("./seed.ts");
const { NascenteEngine } = await import("./engine.ts");
const { World, MAX_Y } = await import("./world.ts");
const { Flight, SKY_CEILING } = await import("./flight.ts");
const { rollSoul } = await import("./content.ts");

function storage() {
  const values = new Map<string,string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    get length(){return values.size;}, key:(i:number)=>Array.from(values.keys())[i] ?? null,
    getItem:(k:string)=>values.get(k) ?? null, setItem:(k:string,v:string)=>values.set(k,v), removeItem:(k:string)=>values.delete(k)
  }});
  return values;
}

test("a sessão privada tem inventário, obras, mapa e progresso próprios, mesmo na mesma semente", () => {
  assert.ok(OWNER_EDITION);
  const values = storage();
  const common = freshSave(101, rollSoul(() => .5), 2, 61, 2);
  common.kills = 4;
  common.carved = [200];
  assert.ok(writeSave(common));
  assert.ok(saveSeen(101,new Set([2]),common));
  const before = [...values.entries()];
  const dev = loadDeveloperWorld(101);
  assert.equal(dev.kills, 0);
  assert.ok(isDeveloper(dev.soul));
  assert.equal(dev.soul.look.cape, 0);
  dev.kills = 21;
  dev.plumage = 2;
  dev.inFlight = true;
  dev.y = 217;
  dev.bag[0] = 78;
  dev.carved = [226];
  assert.ok(writeSave(dev));
  assert.ok(saveSeen(101, new Set([5]), dev));
  for (const [key,v] of before) assert.equal(values.get(key),v);
  const again = loadDeveloperWorld(409);
  assert.equal(again.seed, 101);
  assert.ok(isDeveloper(again.soul));
  assert.equal(again.kills,21);
  assert.equal(again.plumage,2);
  assert.equal(again.inFlight,true);
  const { e, player, frame } = rig();
  e.flight = new Flight();
  e.resumeFlight(again);
  frame(60);
  assert.equal(e.flying,true);
  assert.equal(player.y,217);
  assert.equal(e.flight.frame.launch,false);
  assert.equal(again.bag[0],78);
  assert.deepEqual(again.carved,[226]);
  assert.deepEqual(loadSeen(101,again),[5]);
  assert.deepEqual(loadSeen(101,common),[2]);
  assert.equal(worldShelf().copies.length,0);
  assert.equal(worldShelf().save?.kills,4);
  assert.ok(!isDeveloper(loadSave()?.soul));
  // O poder não viaja em cópias comuns, e marcá-lo por engano não sobrescreve a campanha.
  assert.equal(writeSave({...dev}), false);
  const fake = JSON.parse(values.get(SAVE_KEY)!);
  fake.soul = developerSoul();
  values.set(SAVE_KEY,JSON.stringify(fake));
  assert.equal(isDeveloper(loadSave()?.soul),false);
  assert.ok(values.has(EDITS_KEY));
});

test("uma falha na obra privada não apaga o personagem nem a campanha", () => {
  const values = storage();
  const d = loadDeveloperWorld(400);
  const old = loadDeveloperWorld(400);
  d.xp = 51; assert.ok(writeSave(d)); assert.equal(writeSave(old),false);
  values.set("nascente-dev-obras-v1","{");
  const snapshot = [...values.entries()];
  assert.throws(()=>loadDeveloperWorld(500),/incompleto/);
  assert.deepEqual([...values.entries()],snapshot);
  assert.equal(loadSave(),null);
});

function rig(developer=true) {
  const noop = () => {};
  const soul = developerSoul();
  if (!developer) delete soul.developer;
  const player = {x:2.5,y:60,z:2.5,grounded:true,air:0,vy:0,lift:0,yaw:0,phase:0,
    rollT:0,dashT:0,leapT:0,poseT:0,pushX:0,pushZ:0,hurt:0,dead:false,flips:0};
  const roof = {height: Infinity};
  const e = Object.assign(Object.create(NascenteEngine.prototype),{
    player,save:{soul},build:false,lock:-1,stick:{x:0,y:0},down:new Set<string>(),
    prefs:{follow:false},combat:{speed:1,jumpV:8.4},horde:{drag:()=>1},
    turn:0,camYaw:0,velX:0,velZ:0,wingTime:0,descending:false,holdJump:false,inFlight:false,req:{skill:-1},t:0,
    swim:{afloat:false,sub:0,step:()=>false,immersed:()=>false,current:()=>null},
    world:{solid:(x:number,y:number,z:number)=>y<60 || y===roof.height || z<0,
      floorY:()=>60,cell:()=>0,biomeId:()=>"floresta"},
    bursts:{emit:noop},audio:{step:noop,land:noop,jump:noop},say:noop,
  });
  function frame(count:number, rate=60) {
    for(let i=0;i<count;++i) {
      e.t+=1/rate;
      e.takeWish(); e.req.jump=false; e.movePlayer(1/rate);
    }
  }
  return { e, player, roof, frame };
}

test("toque curto continua sendo um salto, só o desenvolvedor decola ao segurar", () => {
  for (const [dev, duration] of [[true,6],[false,90]] as const) {
    const {e,player,frame} = rig(dev);
    e.pressJump(true); frame(duration); e.pressJump(false); frame(90);
    assert.equal(e.flying,false);
    assert.equal(player.grounded,true);
    assert.equal(player.y,60);
  }
});

test("voo no toque permite subir, pairar, avançar sem atravessar parede e pousar na construção", () => {
  for (const hz of [30,60]) {
    const {e,player,frame} = rig();
    e.pressJump(true); frame(hz,hz); e.pressJump(false);
    assert.ok(e.flying && player.y>66 && player.y<70);
    const level=player.y;
    e.stick.y=1; frame(hz,hz);
    assert.ok(player.z<1 && player.z>0);
    assert.equal(player.y,level);
    e.stick.y=0; e.build=true; frame(hz,hz);
    assert.equal(player.y,level);
    e.pressDescent(true); frame(2*hz,hz);
    assert.equal(player.y,60);
    assert.equal(e.flying,false);
    assert.equal(e.descending,false);
  }
});

test("voo no teclado respeita teto, limite do mundo, descida e água", () => {
  const {e,player,roof,frame} = rig();
  e.down.add("Space"); roof.height=64; frame(65);
  assert.ok(e.flying && player.y>61 && player.y+1.85 < 64);
  roof.height=Infinity; frame(800);
  assert.equal(player.y,SKY_CEILING);
  assert.ok(player.y>MAX_Y);
  e.down.delete("Space");e.down.add("ShiftLeft"); frame(30);
  assert.ok(player.y<SKY_CEILING-4);
  e.swim.afloat=true; e.swim.step=()=>true; frame(1);
  assert.equal(e.flying,false);
});

test("turbo segue a mira, soltar faz pairar e a construção preserva a altura", () => {
  for (const hz of [30,60]) {
    const {e,player,frame} = rig();
    player.z = 240;
    e.pressJump(true); frame(hz,hz); e.pressJump(false);
    e.stick.y=1; frame(hz*2,hz);
    assert.ok(e.flight.frame.speed > 32 && e.flight.frame.boost > .93);
    const start=player.y;
    e.camPitch=-1.2; frame(hz/2,hz);
    assert.ok(player.y>start+10);
    e.stick.y=0; frame(hz/2,hz);
    const hover=player.y;
    e.build=true; e.stick.y=1; frame(hz*2,hz);
    assert.equal(player.y,hover);
    assert.ok(e.flight.frame.speed <= 6.01 && e.flight.frame.boost < .01);
  }
});

test("o mergulho não atravessa um piso de um bloco e dispara só um impacto", () => {
  for (const hz of [20,30,60]) {
    const {e,player,frame,roof}=rig();
    e.pressJump(true); frame(hz*10,hz); e.pressJump(false);
    roof.height=114;
    e.world.floorY=()=>115;
    e.pressDescent(true); frame(hz*5,hz);
    assert.equal(player.y,115);
    assert.equal(e.flying,false);
    assert.equal(e.flight.frame.land,true);
    assert.ok(e.flight.frame.impact>.96);
    e.flight.consumed(); frame(hz,hz);
    assert.equal(e.flight.frame.land,false);
    assert.equal(player.y,115);
  }
});

test("??? consegue cruzar o arco entre as duas colunas", () => {
  const {e,player,frame}=rig();
  e.world=new World(860304646,true,true);
  Object.assign(player,{x:512.5,z:573.5,y:105});
  e.pressJump(true); frame(31); e.pressJump(false);
  e.stick.y=1; frame(76);
  assert.ok(e.flying && player.z<559.9 && player.y>106 && player.y<112);
});

test("os três pousos são blocos editáveis e persistentes sem alterar a superfície comum", async () => {
  const { SKY_ISLANDS }=await import("./sky-islands.ts");
  const { M }=await import("./blocks.ts");
  const { work }=await import("./forge.ts");
  const sky=new World(860304646,true,true);
  const normal=new World(sky.seed,true);
  for (const {x,y,z} of SKY_ISLANDS) {
    assert.equal(normal.cell(x,y,z),M.AIR);
    assert.equal(sky.groundColumn(x,z),normal.groundColumn(x,z));
    assert.equal(sky.cell(x,y,z),M.RUNE);
    assert.ok(!sky.solid(x,y+1,z) && !sky.solid(x,y+2,z));
    assert.ok(sky.placeCell(x,y+1,z,0));
    assert.notEqual(sky.breakCell(x+1,y,z),null);
  }
  const {placed,carved}=sky.exportEdits();
  const copy=new World(sky.seed,true,true);
  copy.loadEdits(placed,carved);
  for (const {x,y,z} of SKY_ISLANDS) {
    const {chunk,meshes}=work(copy,{t:"near",x:x>>4,z:z>>4,lush:.12});
    assert.ok(chunk && meshes);
    const block=chunk.vox[(x&15)+(z&15)*16+(y+1)*256];
    assert.ok(block!==M.AIR && block===sky.cell(x,y+1,z));
    assert.equal(copy.cell(x+1,y,z),M.AIR);
  }
});
