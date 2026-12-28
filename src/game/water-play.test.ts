import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Object3D, PerspectiveCamera, Raycaster, Scene, Vector2 } from "three";

// O motor usa enums e propriedades de construtor. Transformar os módulos do jogo
// mantém a suíte executável pelo mesmo "node --test" usado nas regras puras.
const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith("?url&inline") || spec.endsWith("?worker&inline")) return { shortCircuit: true, url: "data:text/javascript,export default null" };
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, base).href, context);
    if (context.parentURL?.startsWith(base.href) && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), { mode: "transform", sourceUrl: url });
    return { shortCircuit: true, format: "module", source };
  },
});
const { NascenteEngine } = await import("./engine.ts");
const { World, WATER } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { Flow } = await import("./flow.ts");
const { freshSave, unpackSave } = await import("./save.ts");
const { LAVA_BLOCK, WATER_BLOCK, rollSoul, blockIndex } = await import("./content.ts");
const { STACK, give, countOf } = await import("./gear.ts");
const { Swimmer, BREATH } = await import("./swim.ts");

const noop = () => {};
const idle = { x: 0, z: 0, push: 0, up: false, down: false, leap: false, pitch: 0, speed: 5, fast: false };

function actor(x: number, y: number, z: number) {
  return { x, y, z, yaw: 0, vy: 0, visual: 1.08, grounded: true, air: 0, dead: false, invuln: 0, stamina: 10, rollT: 0, dashT: 0 };
}

// Exercita os comandos reais sem inicializar uma tela ou um dispositivo de som.
function game(seed: number, x: number, z: number) {
  const world = new World(seed, true);
  const y = world.groundColumn(x, z);
  const player = actor(x + 2.5, y, z + 0.5);
  const scene = new Scene();
  const save = freshSave(seed, rollSoul(() => 0.5), player.x, y, player.z);
  const works = new Works({
    world, save, player, scene, mark: noop, say: noop, float: noop, chips: noop,
    gainXp: noop, worn: noop, held: () => "sword", busy: () => false,
  });
  const flow = new Flow(world, scene, {} as import("./atmosphere").SkyUniforms, {});
  const lava = new Flow(world, scene, {} as import("./atmosphere").SkyUniforms, {}, [], true);
  lava.update(x,z,0,0);
  flow.update(x, z, 0, 0);
  const target = { x, y, z };
  const req = { brk: false, place: false };
  const setup = {
    world, save, player, works, build: true, flow, lava, req, block: WATER_BLOCK, holdDig: true,
    aimBreak: target, aimPlace: target, digWait: 0, dig: null, down: new Set<string>(),
    audio: { deny: noop, splash: noop, block: noop }, say: noop,
  };
  const engine = Object.assign(Object.create(NascenteEngine.prototype), setup) as typeof setup & {
    stepDig(dt: number): void; doPlace(): void;
    mouseAct(button: number): void; stepConstruction(dt: number): void;
    startBuildStroke(stroke: import("./build-gesture.ts").BuildStroke): void;
    endBuildStroke(cancel: boolean, now: number): void;
  };
  const click = () => {
    req.brk = true;
    engine.stepDig(1 / 60);
    req.brk = false;
  };
  return { engine, click, y, flow, world, bag: save.bag, dispose() { lava.dispose(); flow.dispose(); works.dispose(); } };
}

test("recolher em um rio exige um balde vazio por gesto, mesmo com o botão segurado", (t) => {
  const g = game(339, 335, -116);
  t.after(g.dispose);
  const { save } = g.engine;
  g.engine.aimBreak = { x: 334, y: WATER - 1, z: -116 };
  g.click();
  assert.equal(g.bag[WATER_BLOCK], 0);
  give(save, "balde", 2);
  g.click();
  for (let i = 0; i < 120; i++) g.engine.stepDig(1 / 60);
  assert.equal(g.bag[WATER_BLOCK], 1);
  assert.equal(countOf(save, "balde"), 1);
  g.click();
  g.click();
  assert.equal(g.bag[WATER_BLOCK], 2);
  assert.equal(countOf(save, "balde"), 0);
  const reloaded = unpackSave(JSON.stringify(save), null)!;
  assert.equal(countOf(reloaded, "b:agua"), 2);
  assert.equal(countOf(reloaded, "balde"), 0);
  give(save, "balde", 1);
  g.engine.player.x += 16;
  g.click();
  assert.equal(g.bag[WATER_BLOCK], 2, "nem o clique em uma mira antiga ultrapassa o alcance");
  assert.equal(countOf(save, "balde"), 1);
});

test("segurar o botão direito enche só um balde e um novo clique na margem devolve o balde", (t) => {
  const { engine, flow, dispose } = game(339, 335, -116);
  t.after(dispose);
  const { save, player } = engine;
  give(save, "balde", 2);
  player.x = 335.55;
  const mouse = Object.assign(engine, {
    mouseControls: true, holdDig: false, holdPlace: false, placeWait: 0, towerWait: 0,
    camera: new PerspectiveCamera(70, 16 / 9, 0.05, 300), raycaster: new Raycaster(),
    ndc: new Vector2(), ghost: new Object3D(), camYaw: Math.PI / 2, camPitch: 1,
  });
  let time = 0;
  const holdRight = (filled: number) => {
    mouse.holdPlace = true;
    mouse.mouseAct(2);
    for (let i = 0; i < 120; i++) {
      mouse.stepConstruction(1 / 60);
      mouse.req.place = mouse.req.brk = false;
      flow.update(player.x, player.z, time += 1 / 60, 1 / 60);
      assert.equal(countOf(save, "b:agua"), filled);
      assert.equal(countOf(save, "balde"), 2 - filled);
    }
    mouse.holdPlace = false;
  };
  holdRight(1);
  assert.deepEqual(mouse.aimBreak, { x: 334, y: WATER - 1, z: -116 });
  mouse.camYaw = -Math.PI / 2;
  mouse.camPitch = 0.5;
  holdRight(0);
  assert.equal(flow.source(336, WATER + 1, -116), "player");
});

test("a mochila só gasta água em lugar válido e só recupera a nascente uma vez", (t) => {
  const x = 607, z = 700;
  const { engine, click, flow, y, bag, dispose } = game(9, x, z);
  t.after(dispose);
  const { save } = engine;
  bag[WATER_BLOCK] = 2;
  give(save, "balde", STACK);
  engine.doPlace();
  assert.equal(bag[WATER_BLOCK], 2);
  assert.equal(flow.source(x, y, z), null);
  give(save, "balde", -STACK);
  engine.doPlace();
  engine.doPlace();
  assert.equal(bag[WATER_BLOCK], 1);
  assert.equal(countOf(save, "balde"), 1);
  assert.equal(flow.source(x, y, z), "player");
  bag[WATER_BLOCK] = STACK;
  click();
  assert.equal(flow.source(x, y, z), "player");
  assert.equal(countOf(save, "balde"), 1);
  bag[WATER_BLOCK] = 1;
  give(save, "balde", -1);
  click();
  assert.equal(flow.source(x, y, z), "player", "sem balde, a nascente continua no lugar");
  give(save, "balde", 2);
  click();
  click();
  assert.equal(bag[WATER_BLOCK], 2);
  assert.equal(countOf(save, "balde"), 1);
  assert.equal(flow.source(x, y, z), null);
  engine.aimBreak = { x, y: y - 1, z };
  click();
  assert.equal(engine.dig, null);
  assert.equal(bag[WATER_BLOCK], 2);
  assert.equal(countOf(save, "balde"), 1);
});

test("a cachoeira cobre os olhos e empurra sem catapultar o herói ou virar item", (t) => {
  const x = 607, z = 700;
  const { engine, click, flow, y, world, bag, dispose } = game(9, x, z);
  t.after(dispose);
  assert.ok(flow.add(x, y + 4, z));
  flow.update(x, z, 0.01, 0.01);
  flow.update(x, z, 2, 1.99);
  engine.aimBreak = { x, y: y + 1, z };
  assert.ok(flow.look(x, y + 1, z)?.fall);
  give(engine.save, "balde", 1);
  click();
  assert.equal(bag[WATER_BLOCK], 0);
  assert.equal(countOf(engine.save, "balde"), 1);
  const p = actor(x + 0.5, y, z + 0.5);
  let damage = 0;
  const swim = new Swimmer(world, p, { slide: noop, splash: noop, bubbles: noop, choke: n => damage += n }, flow);
  for (let i = 0; i < 60 * (BREATH + 2); i++) assert.equal(swim.step(1 / 60, idle), false);
  assert.ok(swim.below && swim.current()?.fall);
  assert.equal(p.y, y);
  assert.ok(damage > 0);
  assert.ok(flow.take(x, y + 4, z));
  flow.update(x, z, 2.1, 0.1);
  flow.update(x, z, 9, 6.9);
  swim.step(1 / 60, idle);
  assert.ok(!swim.below && !swim.current() && swim.breath > 0);
});

test("uma poça fina não empurra quem já saiu dela", () => {
  const p = actor(1.5, 10, 1.5);
  const swim = new Swimmer({ waterSurface: () => null, solid: () => false, floorY: () => 10 }, p,
    { slide: noop, splash: noop, bubbles: noop, choke: noop },
    { look: () => ({ level: 1, fall: false, dx: 1, dz: 0 }), surfaceAt: () => 10.1075 });
  assert.equal(swim.step(1 / 60, idle), false);
  assert.ok(swim.current()!.dx > 0 && swim.current()!.dx < 0.2);
  p.y += 0.15;
  swim.step(1 / 60, idle);
  assert.equal(swim.current(), null);
  assert.equal(swim.sub, 0);
  assert.equal(swim.below, false);
});

test("uma galeria inundada usa sua própria altura e o teto impede subir pela margem", () => {
  const p = actor(0.5, 4, 0.5);
  let wet = true;
  const swim = new Swimmer({
    waterSurface: (_x, y) => wet && y >= 4 && y < 7 ? 6.86 : null,
    floorY: x => x > 1 ? 7 : 4,
    solid: (x, y) => x === 0 && y === 7,
  }, p, { slide: noop, splash: noop, bubbles: noop, choke: noop }, { look: () => null, surfaceAt: () => null });
  for (let i = 0; i < 75; i++) swim.step(1 / 60, { ...idle, up: true });
  assert.equal(swim.surface, 6.86);
  assert.ok(swim.afloat && p.y < 5.26 && swim.below);
  swim.step(1 / 60, { ...idle, x: 1, push: 1, leap: true });
  assert.notEqual(swim.mode, "subida");
  wet = false;
  assert.equal(swim.step(1 / 60, idle), false);
  assert.equal(swim.sub, 0);
  assert.ok(!swim.afloat && !swim.below);
});

const { coolLava, footing, contact } = await import("./thermal.ts");
const { M } = await import("./blocks.ts");

test("um balde de lava não duplica na coleta, ao despejar ou ao reabrir o mundo", (t) => {
  const x = 607, z = 700;
  const { engine, click, y, world, bag, dispose } = game(9, x, z);
  t.after(dispose);
  const { lava, save } = engine;
  engine.block = LAVA_BLOCK;
  assert.ok(lava.add(x,y,z));
  click();
  assert.equal(bag[LAVA_BLOCK], 0);
  assert.equal(lava.source(x,y,z), "player");
  give(save, "balde", 1);
  click();
  click();
  assert.equal(bag[LAVA_BLOCK], 1);
  assert.equal(countOf(save, "balde"), 0);
  const full = unpackSave(JSON.stringify(save), null)!;
  assert.equal(countOf(full, "b:lava"), 1);
  assert.equal(countOf(full, "balde"), 0);
  give(save, "balde", STACK);
  engine.doPlace();
  assert.equal(lava.source(x,y,z), null);
  assert.equal(bag[LAVA_BLOCK], 1);
  give(save, "balde", -STACK);
  engine.doPlace();
  engine.doPlace();
  assert.equal(countOf(save, "balde"), 1);
  assert.equal(bag[LAVA_BLOCK], 0);
  assert.equal(lava.source(x,y,z), "player");
  save.vents = [...lava.mine];
  const loaded = unpackSave(JSON.stringify(save), null)!;
  assert.equal(countOf(loaded, "balde"), 1);
  assert.equal(countOf(loaded, "b:lava"), 0);
  const copy = new Flow(world, new Scene(), {} as import("./atmosphere").SkyUniforms, {}, loaded.vents, true);
  t.after(() => copy.dispose());
  copy.update(x,z,10,0.1);
  assert.equal(copy.source(x,y,z), "player");
});

test("água e lava formam obsidiana na fonte, sem produzir bloco em área vetada", (t) => {
  const x = 607, z = 700;
  const { engine, flow, y, world, dispose } = game(9, x, z);
  t.after(dispose);
  const { lava } = engine;
  assert.ok(lava.add(x,y,z));
  assert.ok(flow.add(x,y+1,z));
  lava.update(x,z,0.01,0.01);
  flow.update(x,z,0.01,0.01);
  assert.equal(coolLava(world, flow, lava, () => false, noop),0);
  assert.equal(lava.source(x,y,z),"player");
  assert.equal(coolLava(world, flow, lava, () => true, noop),1);
  lava.update(x,z,0.02,0.01);
  assert.equal(lava.source(x,y,z),null);
  assert.equal(world.cell(x,y,z),M.OBSIDIAN);
  assert.equal(world.breakCell(x,y,z),blockIndex("obsidiana"));
  assert.equal(lava.source(x,y,z),null);
});

test("a lava avança três células e reage à água só quando chega à margem", (t) => {
  const cubes = new Map<number,number>();
  const world = {
    solid: (x:number, y:number,z:number) => z !== 0 || y < 6 || x < 0 || cubes.has(x),
    has: () => true, isWater: () => false, changes: 0, springsNear: () => [],
    placeCell: (x:number, _y:number,_z:number,b:number) => { cubes.set(x,b); return true; },
  } as unknown as import("./world").World;
  const lava = new Flow(world, new Scene(), {} as import("./atmosphere").SkyUniforms, {}, [], true);
  t.after(() => lava.dispose());
  const bank = { look: (x:number) => x === 4 } as unknown as import("./flow").Flow;
  assert.ok(lava.add(0,6,0));
  lava.update(0,0,0,0);
  lava.update(0,0,0.3,0.3);
  assert.equal(lava.look(1,6,0),null);
  assert.equal(coolLava(world,bank,lava,() => true,noop),0);
  lava.update(0,0,2,1.7);
  assert.equal(lava.look(3,6,0)?.level,2);
  assert.equal(lava.look(4,6,0),null);
  assert.equal(coolLava(world,bank,lava,() => true,noop),1);
  assert.equal(cubes.get(3),blockIndex("basalto"));
});

test("gelo desliza, lama freia e a água transforma o magma em jato", () => {
  assert.ok(footing(M.ICE).traction < footing(M.STONE).traction);
  assert.ok(footing(M.MUD).speed < footing(M.PATH).speed);
  assert.ok(contact(M.MAGMA,false,false).loss > 0);
  assert.equal(contact(M.MAGMA,false,true).loss,0);
  assert.ok(contact(M.MAGMA,false,true).jet);
  assert.ok(contact(M.STONE,true,false).loss > 0);
});

test("retirar lava do vulcão consome um balde e a fonte não reaparece ao carregar o terreno", (t) => {
  const x = 278, z = 76;
  const { engine, click, y, world, dispose } = game(9, x, z);
  t.after(dispose);
  const { save } = engine;
  const base = y - 1;
  assert.equal(world.cell(x, base, z), M.LAVA);
  Object.assign(engine, { terrain: { touch: noop }, settle: noop });
  engine.aimBreak = { x, y: base, z };
  engine.block = LAVA_BLOCK;
  click();
  assert.equal(world.cell(x, base, z), M.LAVA);
  give(save, "balde", 2);
  click();
  click();
  assert.equal(world.cell(x, base, z), M.AIR);
  assert.equal(countOf(save, "balde"), 1);
  assert.equal(countOf(save, "b:lava"), 1);
  Object.assign(save, world.exportEdits());
  const loaded = unpackSave(JSON.stringify(save), null)!;
  const copy = new World(loaded.seed, true);
  copy.loadEdits(loaded.placed, loaded.carved, loaded.flooded);
  assert.equal(copy.cell(x, base, z), M.AIR);
  assert.equal(countOf(loaded, "balde"), 1);
  assert.equal(countOf(loaded, "b:lava"), 1);
});

test("um toque direto enche o balde na água e o próximo despeja na face seca", async t => {
  const { startStroke } = await import("./build-gesture.ts");
  const { engine, flow, dispose } = game(339, 335, -116);
  t.after(dispose);
  const { save, player } = engine;
  give(save, "balde", 1);
  player.x = 335.55;
  const tapEngine = Object.assign(engine, {
    mouseControls: false, holdDig: false, holdPlace: false, placeWait: 0, towerWait: 0,
    camera: new PerspectiveCamera(70, 16 / 9, 0.05, 300), raycaster: new Raycaster(),
    ndc: new Vector2(), ghost: new Object3D(), camYaw: Math.PI / 2, camPitch: 1,
  });
  let time = 0;
  function tap() {
    tapEngine.startBuildStroke(startStroke(14, 100, 400, 180, { width: 800, height: 360, left: 0, top: 0 }));
    tapEngine.endBuildStroke(false, 210);
    for (let i = 0; i < 30; i++) {
      tapEngine.stepConstruction(1 / 60);
      tapEngine.req.place = tapEngine.req.brk = false;
      flow.update(player.x, player.z, time += 1 / 60, 1 / 60);
    }
  }
  tap();
  assert.equal(countOf(save, "b:agua"), 1);
  assert.equal(countOf(save, "balde"), 0);
  tap();
  assert.equal(countOf(save, "b:agua"), 1);
  assert.equal(countOf(save, "balde"), 0);
  tapEngine.camYaw = -Math.PI / 2;
  tapEngine.camPitch = .5;
  tap();
  assert.equal(countOf(save, "b:agua"), 0);
  assert.equal(countOf(save, "balde"), 1);
  assert.equal(flow.source(336, WATER + 1, -116), "player");
});

test("a lava do vulcão deixa passar o corpo, a câmera e a mira, mas não aceita outro balde", t => {
  const x = 278, z = 76;
  const {engine, world, y, dispose, flow} = game(9,x,z);
  t.after(dispose);
  const {lava} = engine;
  const b = y-1;
  assert.equal(world.cell(x,b,z),M.LAVA);
  assert.equal(world.solid(x,b,z),false);
  assert.equal(world.wall(x,b,z),false);
  assert.equal(world.floorY(x,z,y,true),b);
  assert.equal(world.solid(x,b-1,z),true);
  assert.equal(lava.source(x,b,z),"natural");
  assert.equal(lava.add(x,b,z),false);
  assert.equal(flow.add(x,b,z),false);
  assert.equal(lava.take(x,b,z),false);
  assert.equal(world.placeCell(x,b,z,blockIndex("pedra")),false);
  const other = new World(9,true);
  other.adopt(world.chunk(x>>4,z>>4));
  assert.equal(other.moltenAt(x,b,z),true);
  assert.ok([...other.lavaNear(x,z,3,b)].some(q=>q.x===x&&q.y===b&&q.z===z));
});

test("romper o leito do lago inicia uma queda gradual e uma barragem fecha o fluxo", t => {
  const x=278,z=76;
  const {engine,world,y,dispose} = game(9,x,z);
  t.after(dispose);
  const b=y-2;
  assert.ok(world.solid(x,b,z));
  assert.notEqual(world.breakCell(x,b,z),null);
  const {lava}=engine;
  lava.update(x,z,1,1,y);
  assert.equal(lava.look(x,b,z),null);
  lava.update(x,z,1.31,0.31,y);
  assert.equal(lava.look(x,b,z)?.fall,true);
  assert.equal(lava.source(x,b,z),null);
  assert.equal(world.placeCell(x,b,z,blockIndex("pedra")),true);
  lava.update(x,z,1.32,0.01,y);
  assert.equal(lava.look(x,b,z),null);
  assert.equal(lava.source(x,b+1,z),"natural");
});

test("água solidifica uma fonte do mapa, e minerar a obsidiana não restaura a fonte ao reabrir", t => {
  const x=278,z=76;
  const {engine,world,y,dispose,flow} = game(9,x,z);
  t.after(dispose);
  const {lava,save}=engine;
  assert.ok(flow.add(x,y,z));
  flow.update(x,z,0.05,0.05);
  const exact = (s: {x:number;y:number;z:number}) => s.x===x && s.y===y-1 && s.z===z;
  assert.equal(coolLava(world,flow,lava,()=>false,noop),0);
  assert.equal(lava.source(x,y-1,z),"natural");
  assert.equal(coolLava(world,flow,lava,exact,noop),1);
  assert.equal(world.cell(x,y-1,z),M.OBSIDIAN);
  assert.equal(lava.source(x,y-1,z),null);
  assert.equal(world.breakCell(x,y-1,z),blockIndex("obsidiana"));
  Object.assign(save,world.exportEdits());
  const data=unpackSave(JSON.stringify(save),null)!;
  const restored=new World(data.seed,true);
  restored.loadEdits(data.placed,data.carved,data.flooded);
  assert.equal(restored.cell(x,y-1,z),M.AIR);
});

test("contato, queimadura, extinção na água e imunidade de quem está acima do líquido", t => {
  const x=607,z=700;
  const {engine, y, dispose}=game(9,x,z);
  t.after(dispose);
  const {lava}=engine;
  assert.ok(lava.add(x,y,z));
  lava.update(x,z,0.1,0.1);
  let sparks=0, steam=0, hurts=0;
  const p=Object.assign(engine.player,{x:x+0.5,y:y+0.9,z:z+0.5,hp:100,maxHp:100,hurt:0,grounded:false});
  const e=Object.assign(engine,{
    prefs:{steady:false},heatWait:0,jetWait:0,moltenDepth:0,burning:0,sparkWait:0,swim:{sub:0,immersed:()=>false},
    horde:{hunts:{}},combat:{absorb:(a:number)=>a},floatAt:noop,
    bursts:{emit:()=>sparks++},audio:{...engine.audio,hurt:()=>hurts++,splash:()=>steam++},
  }) as unknown as {heatContact(dt:number):void;burning:number;swim:{sub:number}};
  e.heatContact(1/60);
  assert.equal(p.hp,100);
  p.y=y+0.25;
  e.heatContact(1/60);
  assert.equal(p.hp,88);
  assert.ok(sparks>0 && p.hurt>0);
  e.heatContact(0.2);
  assert.equal(p.hp,88);
  p.y=y+1.5;
  e.heatContact(0.41);
  assert.equal(p.hp,85.5);
  assert.equal(hurts,2);
  e.swim.sub=0.7;
  e.heatContact(0.1);
  assert.equal(steam,1);
  assert.equal(e.burning,0);
  e.heatContact(0.6);
  assert.equal(p.hp,85.5);
  e.swim.sub=0;
  p.y=y;
  e.heatContact(0.1);
  p.y=y+2;
  for(let i=0;i<135;i++) e.heatContact(1/60);
  assert.equal(e.burning,0);
  const hp=p.hp;
  e.heatContact(0.6);
  assert.equal(p.hp,hp);
});

test("lava queima a fauna terrestre e poupa o voador que está acima, o chefe e a criatura de fogo", t => {
  const x=607,z=700;
  const {engine,y,dispose}=game(9,x,z);
  t.after(dispose);
  assert.ok(engine.lava.add(x,y,z));
  engine.lava.update(x,z,0.1,0.1);
  const critter={x:x+0.5,y,z:z+0.5,alt:0,alive:true,team:"wild",def:{el:"vento"},crown:1,scale:1,hp:100,max:100};
  const mobs=[{...critter},{...critter,y:y+2},{...critter,boss:true},{...critter,def:{el:"fogo"}}];
  const e=Object.assign(engine,{mobHeatWait:0,mobs,horde:{hunts:{custom:()=>false},gone:()=>false},bursts:{emit:noop}}) as unknown as {scorchMobs(dt:number):void};
  e.scorchMobs(1/60);
  e.scorchMobs(1/60);
  assert.deepEqual(mobs.map(m=>m.hp),[88,100,100,100]);
});
