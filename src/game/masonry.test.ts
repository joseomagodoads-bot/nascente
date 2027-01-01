import {registerHooks} from "node:module";
import {test} from "node:test";
import assert from "node:assert/strict";
import type {BuildSite,PlanId} from './building-plans.ts';
registerHooks({ resolve(spec,ctx,next) {
  return next(spec.startsWith("@/")? new URL("../"+spec.slice(2)+".ts",import.meta.url).href:spec,ctx);
}});
Object.assign(globalThis,{__NASCENTE_OWNER__:false,__NASCENTE_SOLO__:true});
const {World,cellKey}=await import("./world.ts");
const {doorOpen,doorRight,doorTop}=await import("./door.ts");
const {doorArt}=await import("./door-art.ts");
const {DEFS,PLACED,isDoorSlot}=await import("./blocks.ts");
const {BLOCKS,blockIndex,rollSoul}=await import("./content.ts");
const {RECIPES,countOf,give,makeBatch}=await import("./gear.ts");
const {refinedId}=await import("./ores.ts");
const {MINERALS,WOODS,floorPower,sealItems}=await import("./masonry.ts");
const {sample,recognize}=await import("./patterns.ts");
const {ignite,collect}=await import("./homestead.ts");
const {freshSave,writeSave,loadSave}=await import("./save.ts");
const {repeatable}=await import("./hotbar.ts");
const {buildPlan,layout,siteFor,PLANS}=await import("./building-plans.ts");
const YARD={x:745,y:76,z:650};
const recipe=(id:string)=>RECIPES.find(r=>r.id===id)!;
const normal=()=>freshSave(9,rollSoul(),-609,-1,-705);
const slots=BLOCKS.flatMap((b,i)=>isDoorSlot(i)?[i]:[]);
function yard():BuildSite {
  // Plataforma reservada ao teste. A campanha inicia com o inventário normal.
  const save=freshSave(860304646,rollSoul(),YARD.x+.5,YARD.y,YARD.z+.5);
  const world=new World(save.seed,true,true,true,false,true);
  for(let a=-18;a<=18;a++) for(let b=-10;b<=10;b++)
    save.placed.push({k:cellKey(YARD.x+a,YARD.y-1,YARD.z+b),t:blockIndex("pedra_lavrada")});
  for(const id of Object.keys(PLANS) as PlanId[]) for(const {ore} of MINERALS)
    for (const [key,n] of layout(id,ore).cost) if (countOf(save,key)<n) give(save,key,n-countOf(save,key));
  world.loadEdits(save.placed,save.carved,[],save.doors);
  return {world,save,origin:save,facing:0,may:()=>({ok:true}),wet:()=>false,busy:()=>false};
}

test("todos os minérios passam pela fornalha e viram porta, piso e baliza na grade",()=>{
  for(const {ore,tile,beacon,inlay} of MINERALS) {
    const save=normal();
    give(save,ore,4);give(save,"carvao",12);give(save,"b:vidro",2);
    const initial=countOf(save,refinedId(ore));
    assert.ok(ignite(save,333,recipe("fundir_"+ore),4,1000).ok);
    assert.ok(!collect(save,333,1000).ok);
    assert.ok(collect(save,333,save.burns![0].end).ok);
    assert.equal(countOf(save,refinedId(ore)),initial+4);
    for(const [prefix,n] of [["porta",1],["piso",4],["baliza",2]] as const){
      const r=recipe("b_"+prefix+"_"+ore);
      assert.equal(recognize(sample(r))?.id,r.id);
      assert.equal(makeBatch(save,r,1),n);
    }
    assert.equal(countOf(save,refinedId(ore)),initial);
    assert.equal(floorPower(tile),inlay);assert.ok(DEFS[beacon].light);
  }
  for(const seal of sealItems) assert.equal(recognize(sample(recipe(seal.id)))?.id,seal.id);
  for(const [wood] of WOODS) assert.equal(recognize(sample(recipe("b_porta_"+wood)))?.id,"b_porta_"+wood);
});

test("todas as portas preservam a variante na dobradiça, no worker e no save, inclusive se montadas da direita para a esquerda",()=>{
  const x=-609, y=-1,z=-705;
  const w=new World(9), worker=new World(9);
  w.onEdit=e=>worker.apply(e);
  for(const a of [x,x+1]) for(let h=y;h<=y+2;h++) w.breakCell(a,h,z);
  assert.equal(slots.length,32);
  const art=new Set<string>();
  for(const slot of slots) {
    const id=BLOCKS[slot].id;
    assert.ok(!repeatable(slot));
    if(id!=="porta") {
      const shape=doorArt(id)!;
      assert.ok(shape.every(half=>half.length>5));
      art.add(JSON.stringify(shape));
    }
    for(const a of [x+1,x]) assert.ok(w.placeCell(a,y,z,slot));
    assert.ok(doorRight(w.cell(x+1,y,z)));
    assert.equal(w.toggleDoor(x,y+1,z).length,2);
    const snap=w.exportEdits();
    assert.equal(snap.placed.length,2);
    const copy=new World(9);copy.loadEdits(snap.placed,snap.carved,[],snap.doors);
    for(const a of [x,x+1]) for (const world of [w,worker,copy]) {
      assert.ok(doorOpen(world.cell(a,y,z)) && doorTop(world.cell(a,y+1,z)));
      assert.equal(world.dropAt(a,y+1,z),slot,id);
    }
    assert.equal(w.toggleDoor(x,y,z,c=>c.x===x+1).length,0);
    for(const a of [x,x+1]) {
      assert.equal(w.breakCell(a,y+1,z),slot);
      assert.equal(w.breakCell(a,y,z),null);
    }
  }
  assert.equal(art.size,31);
  assert.equal(w.placed.size,0);
  for(const [i,id] of (["porta_ferro","porta_cobre"] as const).entries()) assert.ok(w.placeCell(x+i,y,z,blockIndex(id)));
  assert.equal(w.toggleDoor(x,y,z).length,1);
  assert.ok(w.solid(x+1,y,z));
});

test("75 combinações de projeto usam o custo exato, apoiam todos os blocos e desmontam sem duplicar",()=>{
  const ctx=yard(),w=ctx.world;
  ctx.origin={...YARD,x:YARD.x-9.5,z:YARD.z+.5};
  const size=w.placed.size;
  for (const id of Object.keys(PLANS) as PlanId[]) for(const [i,{ore}] of MINERALS.entries()) {
    ctx.facing=(i%4)*Math.PI/2;
    const plan=layout(id,ore);
    const before=ctx.save.bag.slice();
    const result=buildPlan(id,ore,ctx);
    assert.ok(result.ok,result.text+" / "+id+" / "+ore);
    assert.equal(w.placed.size,size+plan.volume);
    for (const [key,n] of plan.cost) {
      const slot=BLOCKS.findIndex(b=>"b:"+b.id===key);
      assert.equal(countOf(ctx.save,key),before[slot]-n);
    }
    const copy=ctx.save.bag.slice();
    assert.equal(buildPlan(id,ore,ctx).ok,false);assert.deepEqual(ctx.save.bag,copy);
    for (const p of result.built!.reverse()){
      const refund=w.breakCell(p.x,p.y,p.z);
      assert.equal(refund,p.slot);ctx.save.bag[p.slot]++;
    }
    assert.equal(w.placed.size,size);
    assert.deepEqual(ctx.save.bag,before);
  }
});

test("obra bloqueada, água, criatura, lavoura, estoque insuficiente ou falha durante a montagem preservam os materiais",()=>{
  const ctx=yard(), w=ctx.world;
  const snapshot=w.exportEdits(), stock=ctx.save.bag.slice();
  const run=(overrides:Partial<BuildSite>)=>{
    assert.ok(!buildPlan("abrigo","cobre",{...ctx,...overrides}).ok);
    assert.deepEqual(w.exportEdits(),snapshot);
  };
  run({wet:()=>true});run({busy:()=>true});run({may:()=>({ok:false,why:"Covil"})});
  const a=siteFor(layout("abrigo","cobre"),ctx).at;
  ctx.save.crops=[{key:cellKey(a.x,a.y-1,a.z),planted:1,ripe:9,irrigated:false}];run({});ctx.save.crops=[];
  const normalPlace=w.placeCell.bind(w);
  let count=0;
  w.placeCell=(...args)=>++count===36 ? false : normalPlace(...args);
  run({});assert.equal(count,36);assert.deepEqual(ctx.save.bag,stock);
  w.placeCell=normalPlace;
  ctx.save.bag[blockIndex("porta_cobre")]=0;run({});assert.equal(w.placed.size,snapshot.placed.length+snapshot.doors.length);
});
test("baliza ilumina a borda da região, impede o surgimento local e sai do índice ao desmontar",()=>{
  const w=new World(9);
  const x=-16,y=96,z=-1;
  w.loadEdits([{k:cellKey(x,y-1,z),t:2}],[]);
  for(const {ore} of MINERALS){
    const slot=blockIndex(`baliza_${ore}`);
    assert.equal(w.lampNear(x-1,y,z+1,3),false);
    assert.ok(w.placeCell(x,y,z,slot));
    assert.ok(w.lampNear(x-1,y,z+1,3));
    assert.ok(!w.lampNear(x,y+8,z,3));
    assert.ok(w.chunk(x>>4,z>>4).lights.some((v,i,a)=>i%6===0&&v===x+.5&&a[i+1]===y+.5));
    assert.equal(w.breakCell(x,y,z),slot);
  }
  assert.ok(!w.lampNear(x,y,z,3));
});
test("a campanha preserva a porta antiga e salva o projeto e o estoque real ao reabrir",()=>{
  const data=new Map<string,string>();
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)}});
  const s=normal(), index=blockIndex("porta");
  s.bag=s.bag.slice(0,index+1);s.bag[index]=3;
  assert.ok(writeSave(s));
  const prev=loadSave()!;assert.equal(prev.bag.length,BLOCKS.length);
  assert.equal(prev.bag[index],3);assert.equal(prev.bag[blockIndex("porta_ferro")],0);
  assert.equal(PLACED.length,BLOCKS.length);
  const ctx=yard();
  const before=countOf(ctx.save,"b:porta_ferro");
  const built=buildPlan("portico","ferro",ctx);
  assert.ok(built.ok);
  const door=built.built!.find(cell=>isDoorSlot(cell.slot))!;
  assert.equal(ctx.world.toggleDoor(door.x,door.y,door.z).length,2);
  Object.assign(ctx.save,ctx.world.exportEdits());
  assert.ok(writeSave(ctx.save));
  const loaded=loadSave()!;
  assert.equal(countOf(loaded,"b:porta_ferro"),before-2);
  const w=new World(loaded.seed,true,true,true,false,true);
  w.loadEdits(loaded.placed,loaded.carved,[],loaded.doors);
  assert.equal(w.dropAt(door.x,door.y+1,door.z),blockIndex("porta_ferro"));
  assert.ok(doorOpen(w.cell(door.x,door.y,door.z)));
  assert.equal(w.toggleDoor(door.x,door.y,door.z).length,2);
});

test("altura e luz são recalculadas uma vez por região da obra, e abrir a porta não repete o cálculo",()=>{
  const ctx=yard(), w=ctx.world;
  const plan=layout("abrigo","ferro"), site=siteFor(plan,ctx);
  assert.equal(site.issue,"");
  const regions=new Set(site.cells.map(({x,z})=>[x>>4,z>>4].join("/")));
  const world=w as unknown as {survey:(c:unknown)=>void};
  let passes=0;
  const survey=world.survey.bind(w);
  world.survey=(c)=>{passes++;survey(c)};
  const result=buildPlan("abrigo","ferro",ctx);
  assert.ok(result.ok);
  assert.equal(passes,regions.size);
  assert.ok(passes<plan.volume/20);
  const door=result.built!.find(p=>isDoorSlot(p.slot))!;
  assert.equal(w.toggleDoor(door.x,door.y,door.z).length,1);
  assert.equal(passes,regions.size);
  assert.equal(w.toggleDoor(door.x,door.y,door.z).length,1);
  assert.equal(passes,regions.size);
});
