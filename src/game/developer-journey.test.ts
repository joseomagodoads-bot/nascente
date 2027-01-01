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
const { give, RECIPES, countOf, makeBatch } = await import("./gear.ts");
const { ROSTER } = await import("./roster.ts");
const { PerspectiveCamera, Vector3, Scene } = await import("three");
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
  const player = {skillCd:[0,0,0,0],x:2.5,y:60,z:2.5,grounded:true,air:0,vy:0,lift:0,yaw:0,phase:0,
    rollT:0,dashT:0,leapT:0,poseT:0,pushX:0,pushZ:0,hurt:0,dead:false,flips:0};
  const roof = {height: Infinity};
  const e = Object.assign(Object.create(NascenteEngine.prototype),{
    player,save:{soul},build:false,lock:-1,stick:{x:0,y:0},down:new Set<string>(),
    prefs:{follow:false},combat:{speed:1,jumpV:8.4,arts:{},cls:{id:"cavaleiroMorte"},basic:{shot:false}},horde:{drag:()=>1},
    turn:0,camYaw:0,velX:0,velZ:0,wingTime:0,lastJump:-1,liftAxis:0,liftUntil:0,holdJump:false,inFlight:false,req:{skill:-1},t:0,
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
    e.pressFlightAxis(-1); frame(2*hz,hz);
    assert.equal(player.y,60);
    assert.equal(e.flying,false);
    assert.equal(e.liftAxis,0);
  }
});

test("voo no teclado respeita tetos de blocos, ultrapassa o teto antigo e volta à água", () => {
  const {e,player,roof,frame} = rig();
  e.down.add("Space"); roof.height=64; frame(65);
  assert.ok(e.flying && player.y>61 && player.y+1.85 < 64);
  roof.height=Infinity; frame(800);
  const gap=e.voyage.planetGap;
  assert.ok(gap>SKY_CEILING && player.y>MAX_Y);
  e.down.delete("Space");e.down.add("ShiftLeft"); frame(30);
  assert.ok(e.voyage.planetGap<gap-4);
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
    e.orbitManual=true; e.camPitch=-1.2; frame(hz/2,hz);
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
    assert.ok(e.voyage.planetGap>SKY_CEILING);
    e.pressFlightAxis(-1);
    let reentry=false;
    for(let i=0;i<14*hz && e.flying;i++) {
      frame(1,hz);
      if (e.flight.frame.reentry > .5) reentry=true;
      assert.ok(player.y >= 115);
    }
    assert.ok(reentry);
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

test("as três acelerações funcionam sem comandos extras e soltar estabiliza o voo", () => {
  for (const hz of [20,30,60]) {
    const {e,player,frame} = rig();
    e.flight = new Flight();
    e.resumeFlight({inFlight:true,x:2.5,y:815,z:4000});
    player.z = 4000;
    e.down.add("KeyW");
    const pulses: number[] = [];
    for (let i=0;i<hz*5;i++) {
      frame(1,hz);
      if (e.flight.frame.boom) pulses.push(e.flight.frame.boom);
      assert.ok(e.flight.frame.speed <= 420.0001);
      e.flight.consumed();
    }
    assert.deepEqual(pulses,[1,2,3]);
    assert.ok(e.flight.frame.speed > 419 && e.voyage.pos.z < -900);
    e.down.clear();
    frame(hz,hz);
    const stop = e.voyage.pos.clone();
    assert.equal(e.flight.frame.stage,0);
    assert.equal(e.flight.frame.speed,0);
    Object.assign(player,{lunge:1.4,lungeX:0,lungeZ:-1,poseT:.4});
    frame(hz,hz);
    assert.ok(e.voyage.pos.distanceTo(stop)<1e-6);
    assert.ok(Math.abs(player.y-815)<1e-6);
    e.down.add("KeyW");
    player.poseT=0;
    frame(hz,hz);
    assert.ok(e.voyage.pos.z < stop.z-10 && e.flight.frame.speed < 35);
  }
});

test("todas as classes fabricam asas, salvam em voo e pousam sem a tempestade", () => {
  const recipe = RECIPES.find(r=>r.id === "asas")!;
  assert.equal(recipe.at,"bancada");
  assert.equal(recipe.tab,"ferramentas");
  assert.deepEqual(recipe.cost,[["caca:pena",4],["barra_ferro",2],["b:cristal",1]]);
  for (const soul of ROSTER) {
    storage();
    const {e,player,frame}=rig(false);
    e.save=freshSave(101,{...rollSoul(()=>.5),...soul},2.5,60,2.5);
    assert.equal(e.canFly,false);
    for(const [id,n] of recipe.cost) give(e.save,id,n*2);
    assert.equal(makeBatch(e.save,recipe,1),1);
    assert.equal(makeBatch(e.save,recipe,1),0);
    assert.equal(e.canFly,true);
    e.pressFlightAxis(1);
    e.pressFlightAxis(0);
    frame(24);
    assert.ok(player.y > 61.5 && e.flying);
    Object.assign(e.save,{inFlight:true,y:player.y});
    assert.ok(writeSave(e.save));
    const saved = loadSave()!;
    assert.equal(countOf(saved,"asas"),1);
    const second = rig(false);
    second.e.save = saved;
    second.e.flight = new Flight();
    second.e.resumeFlight(saved);
    second.frame(24);
    assert.equal(second.e.flying,true);
    assert.equal(second.player.y,player.y);
    second.e.pressFlightAxis(-1);
    second.frame(54);
    assert.ok(!second.e.flying && second.player.grounded);
  }
});

test("duplo toque com asas decola, curvas e ataques não ativam esquiva nem dons", () => {
  for (const key of ["KeyW","ArrowUp","Space","touch"]) {
    const {e,player,frame}=rig(false);
    e.save.gear={items:{asas:1}};
    player.z=240;
    const tap=()=> {
      if(key==="touch") {e.pressJump(true); e.pressJump(false);}
      else {e.pilotTap(key); e.pilotRelease(key);}
    };
    tap(); frame(6);
    assert.equal(e.flying,false);
    tap(); frame(26);
    assert.ok(e.flying && player.y>61);
    const height=player.y;
    frame(45);
    assert.equal(e.verticalInput(),0,key);
    assert.equal(player.y,height,key);
    assert.equal(player.vy,0,key);
    e.stick.x=-1; frame(30);
    assert.ok(player.x < 0);
    e.stick.x=1; frame(60);
    assert.ok(player.x>2.5);
    e.requestDodge(); e.requestSkill(3); e.requestAttack(); e.takeWish();
    assert.equal(e.wish,null);
    assert.equal(e.cast(3),false);
    assert.equal(e.basicAttack(),false);
    assert.equal(e.req.skill,-1);
    assert.ok(!e.req.dodge);
    e.resetPilot();
    assert.equal(e.verticalInput(),0);
  }
});

test("recuar ou voar de lado entre disparos mantém o corpo voltado para a mira", () => {
  for (const key of ["KeyA", "KeyS", "KeyD"]) {
    const {e,player,frame}=rig(false);
    e.save.gear={items:{asas:1}};
    e.flight=new Flight();
    e.resumeFlight({inFlight:true,x:player.x,y:145,z:player.z});
    e.down.add(key);
    e.req.attack=true;
    const initial=player.yaw;
    frame(30);
    assert.equal(player.yaw,initial);
    assert.ok(e.flight.frame.speed>3);
    e.req.attack=false;
    frame(10);
    assert.notEqual(player.yaw,initial);
  }
});

test("segurar ataque em voo dispara dez tiros por segundo e a construção interrompe a rajada", () => {
  const {e,player}=rig(false);
  const camera=new PerspectiveCamera();
  const scene=new Scene();
  const v=()=>new Vector3();
  let shots=0, impacts=0;
  Object.assign(player,{y:73,visual:1,level:4});
  Object.assign(e,{inFlight:true,flight:new Flight(),scene,camera,mobs:[],tempest:{hunting:false},
    barrel:v(),airReticle:v(),skyAim:v(),ray:v(),nextRound:0,
    hero:{muzzle:(out:InstanceType<typeof Vector3>)=>out.copy(player).add(new Vector3(0,1,0)),group:{position:v().copy(player)}},
    audio:{repeater:()=>shots++,shellImpact:()=>impacts++}});
  camera.position.set(player.x,player.y+1,player.z+5);
  e.flight.takeoff();
  for(let tick=0;tick<120;tick++) {
    e.t=tick/60;
    e.req.attack=tick<90;
    e.build=tick>=60 && tick<90;
    e.stepAirGun(1/60);
  }
  assert.equal(shots,10);
  assert.equal(impacts,10);
  assert.equal(e.flight.frame.recoil,0);
  e.airGun.dispose();
  assert.equal(scene.children.length,0);
});

test("A e D contornam Canglong com a mira travada, sem mergulho automático", () => {
  for(const side of [-1,1]) {
    const {e,player,frame}=rig();
    player.z=600;
    e.flight=new Flight();
    e.resumeFlight({inFlight:true,x:2.5,y:700,z:600});
    e.tempest={locked:true,hunting:true,head:{x:2.5,y:650,z:570}};
    e.camPitch=1.2;
    e.down.add(side<0?"KeyA":"KeyD");
    frame(30);
    assert.ok((player.x-2.5)*side>5);
    assert.ok(Math.abs(Math.hypot(player.x-2.5,player.z-570)-30)<.2);
    e.down.clear();
    e.down.add("KeyW");
    frame(180);
    assert.equal(player.y,700);
    assert.ok(e.flight.frame.speed<1);
    assert.ok(Math.hypot(player.x-2.5,player.z-570)>5);
  }
});

test("a trava aérea não busca nem conserva inimigos muito abaixo do jogador", () => {
  const {e,player}=rig();
  e.inFlight=true;
  player.y=1430;
  e.mobs=[{id:5,alive:true,team:"wild",x:2.5,y:60,z:1,alt:0,crown:2,scale:1}];
  e.inSight=()=>assert.fail("não deve varrer a coluna até a superfície");
  assert.equal(e.pickLock(18,0), null);
  e.lock=5;
  e.keepLock(1/60);
  assert.equal(e.lock,-1);
});

test("uma falha ao salvar interrompe a travessia sem gastar a queda nem mudar o mundo", () => {
  for (const at of [1, 2, 3]) {
    const { e } = rig(false);
    let saves = 0, crossed = 0, returned = false;
    Object.assign(e, {
      below: false, turning: .9, inward: true, crossed: false,
      persist: () => ++saves !== at, putPlayer: () => { returned = true; },
      pushHud() {}, onCross: () => { crossed++; },
    });
    e.save.under = { on: false, falls: 1, scenes: 0, wins: 0 };
    e.turnOver(10);
    const success = at === 3;
    assert.equal(e.save.under.on, success);
    assert.equal(e.save.under.falls, success ? 2 : 1);
    assert.equal(crossed, success ? 1 : 0);
    assert.equal(e.crossed, success);
    assert.equal(returned, !success);
    if (!success) assert.equal(e.turning, 0);
  }
});

test("duas pressões no teclado respeitam as mesmas prioridades das setas de toque", () => {
  const tap = (e: ReturnType<typeof rig>["e"], key: string, at: number) => {
    e.pilotTap(key, at);
    e.pilotRelease(key, at + .04);
  };
  for (const [key, x, y] of [
    ["KeyW",0,1], ["ArrowUp",0,1], ["KeyS",0,-1], ["ArrowDown",0,-1],
    ["KeyA",-1,0], ["ArrowLeft",-1,0], ["KeyD",1,0], ["ArrowRight",1,0],
  ] as const) {
    const {e}=rig(false);
    tap(e, key, 1);
    tap(e, key, 1.16);
    assert.deepEqual(e.dodgeAim, {x,y});
    e.build = true;
    e.save.gear = {items:{asas:1}};
    tap(e, key, 2);
    tap(e, key, 2.17);
    assert.equal(e.steadyStep(), true);
    assert.equal(e.verticalInput(), 0);
    tap(e, key, 3);
    tap(e, key, 3.21);
    assert.equal(e.steadyStep(), false);
    e.build=false;
    e.req.dodge=false;
    e.inFlight=true;
    tap(e, key, 4);
    tap(e, key, 4.12);
    assert.equal(e.verticalInput(),y);
    assert.equal(e.req.dodge,false);
  }
  const {e}=rig(false);
  tap(e, "KeyA", 1);
  tap(e, "KeyD", 1.1);
  tap(e, "KeyD", 1.6);
  assert.ok(!e.req.dodge);
});

test("teclado, numérico e toque passam os quatro dons das 30 classes ao mesmo combate", async () => {
  const {CLASSES, domsOf, SOUL_DOMS} = await import("./classes.ts");
  assert.equal(CLASSES.length,30);
  for (const cls of CLASSES) {
    const {e}=rig(false);
    e.prev=new Set();
    const soul=SOUL_DOMS[CLASSES.indexOf(cls)%SOUL_DOMS.length];
    const book=domsOf(cls.id,soul.id);
    const expected = [cls.skills[0], cls.skills[1], soul, cls.skills[2]];
    const hits: string[]=[];
    Object.assign(e.combat,{doms:book,begin:(i:number)=>{ hits.push(book[i].id);return true; }});
    e.facePrey=()=>({fx:0,fz:-1});
    for (const pad of ["Digit","Numpad","touch"]) {
      for (let i=0;i<4;i++) {
        e.req.skill=-1;
        e.down.clear();
        if (pad==="touch") e.requestSkill(i);
        else {e.down.add(pad+(i+1));e.numberKeys();}
        e.takeWish();
      }
      assert.deepEqual(hits.splice(0),expected.map(d=>d.id),cls.id+" "+pad);
    }
    e.inFlight=true;
    e.req.skill=-1;
    e.down=new Set(["Digit4","Numpad4"]);
    e.numberKeys();
    assert.equal(e.req.skill,-1);
  }
});

test("a campanha permite orbitar e reentrar com as asas comuns no teclado e no toque",()=>{
  for(const touch of [false,true]) {
    const {e,player,frame}=rig(false);
    e.save.gear={items:{asas:1}};
    player.x=player.z=700;
    e.pressFlightAxis(1);
    frame(300);
    e.pressFlightAxis(0);
    assert.ok(e.voyage);
    const r=e.voyage.planetGap;
    const start=e.voyage.normal.clone();
    e.camPitch=0;
    if(touch)e.stick.x=1;
    else e.down.add("KeyD");
    frame(285);
    const x=e.voyage.ground().x;
    assert.ok(x>800);
    assert.ok(Math.abs(e.voyage.planetGap-r)<1e-5);
    assert.ok(start.angleTo(e.voyage.normal)>.1);
    e.stick.x=0;
    e.down.clear();
    e.pressFlightAxis(-1);
    frame(420);
    assert.ok(!e.voyage && !e.flying && player.grounded);
    assert.ok(Math.abs(player.x-x)<.1);
  }
});

test("comando normal das asas percorre a rota lunar nos dois controles e volta ao chão",()=>{
  for(const touch of [false,true]){
    const {e,player,frame}=rig(false);
    e.save.gear={items:{asas:1}};
    e.save.kills=0;
    const found:number[]=[];
    e.gainXp=(xp:number)=>found.push(xp);
    e.flight=new Flight();
    player.x=player.z=2000;
    e.resumeFlight({inFlight:true,x:2000,y:880,z:2000});
    const aim=(d:InstanceType<typeof Vector3>)=>{
      e.camYaw=Math.atan2(-d.x,-d.z);
      e.camPitch=-Math.asin(d.y);
    };
    const forward=(n:number)=>{
      if(touch)e.stick.y=1;
      else e.down.add("KeyW");
      frame(n,30);
      e.stick.y=0;
      e.down.clear();
    };
    assert.ok(e.voyage);
    aim(e.voyage.moonDir);
    forward(30*340);
    assert.ok(e.voyage.walking);
    assert.equal(found.length,1);
    const first=e.voyage.pos.clone();
    forward(90);
    assert.ok(first.distanceTo(e.voyage.pos)>17);
    assert.equal(found.length,1);
    if(touch)e.pressFlightAxis(1);
    else e.down.add("Space");
    frame(60,30);
    e.down.clear();
    e.pressFlightAxis(0);
    assert.ok(!e.voyage.walking && e.voyage.clearance>20);
    aim(e.voyage.worldDir);
    for(let i=0;i<355 && e.voyage;i++)forward(30);
    assert.ok(!e.voyage);
    e.pressFlightAxis(-1);
    frame(240,30);
    assert.ok(!e.flying && player.grounded && player.y===60);
  }
});

test("subida contínua desde o chão inicia a travessia com asas da mochila ou de ultimate",()=>{
  for(const touch of [true,false]) for(const temporary of [true,false]) {
    const {e,player,frame}=rig(false);
    e.save.gear={items:temporary?{}:{asas:1}};
    e.combat.ults={flight:temporary, clear(){this.flight=false;}};
    e.gainXp=()=>{};
    player.x=player.z=1600;
    if(touch) {
      e.pressFlightAxis(1);
      e.stick.y=1;
    } else {
      e.pilotTap("Space",0);
      e.pilotTap("Space",.15);
      e.down.add("Space");
      e.down.add("KeyW");
    }
    frame(15*30,30);
    assert.equal(e.voyage?.course,"moon");
    assert.equal(e.combat.ults.flight,false);
    assert.ok(e.canFly);
    const from=e.voyage.planetGap, to=e.voyage.moonGap;
    frame(90*30,30);
    assert.ok(e.voyage.planetGap>from+29000 && e.voyage.moonGap<to-36000);
    frame(250*30,30);
    assert.equal(e.voyage.walking,true);
    assert.equal(e.save.gear.items.asas,temporary?undefined:1);
  }
});

test("com asas, manter o salto resgata um toque duplo fora da janela de tempo",()=>{
  for (const touch of [false,true]) {
    const {e,frame}=rig(false);
    e.save.gear={items:{asas:1}};
    if(touch)e.pressJump(true);
    else e.down.add("Space");
    frame(25);
    assert.ok(!e.flying);
    frame(60*14);
    assert.equal(e.voyage?.course,"moon");
  }
});

test("Espaço + W decolam da fogueira sem prender nas pedras sob o Arco do Vento",()=>{
  for(const hz of [20,60]) {
    const {e,player,frame}=rig(false);
    e.world=new World(860304646,true,true);
    e.save.gear={items:{asas:1}};
    Object.assign(player,{x:512.5,z:600.5,y:64});
    e.down.add("KeyW");
    e.down.add("Space");
    for(let t=0;t<15*hz && !e.voyage;t++){
      frame(1,hz);
      if(e.flying)assert.ok(e.flightRoom(player.x,player.y,player.z));
    }
    assert.equal(e.voyage?.course,"moon");
  }
});
