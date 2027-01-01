import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Object3D, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";

// As mesmas regras de importação do teste de coleta, sem uma tela ou um Worker.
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

// Exercita a compilação do desenvolvedor somente neste processo de teste.
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value:true, configurable:true });
const { NascenteEngine } = await import("./engine.ts");
const { World, cellKey } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { freshSave } = await import("./save.ts");
const { WATER_BLOCK, LAVA_BLOCK, blockIndex, rollSoul } = await import("./content.ts");

const dirt = blockIndex("terra");
const x = -607,
  y = -1,
  z = -700;
const noop = () => {};

// Poço de uma célula, fora do centro da mira de ombro, com três blocos
// recuperáveis no fundo. A subida atravessa Y = 0.
function shaft(jumpV = 8.4) {
  const world = new World(9);
  for (let h = y - 3; h < y + 10; h++) world.breakCell(x, h, z);
  for (let h = y - 3; h < y; h++) assert.ok(world.placeCell(x, h, z, dirt));
  const save = freshSave(
    9,
    rollSoul(() => 0.5),
    x + 0.42,
    y,
    z + 0.56,
  );
  save.bag[dirt] = 4;
  const player = {
    x: save.x,
    y,
    z: save.z,
    grounded: true,
    air: 0,
    vy: 0,
    lift: 0,
    yaw: 0,
    phase: 0,
    rollT: 0,
    dashT: 0,
    leapT: 0,
    poseT: 0,
    pushX: 0,
    pushZ: 0,
    hurt: 0,
    dead: false,
  };
  const works = Object.assign(Object.create(Works.prototype), {
    host: { world, save, player, say: noop, float: noop },
    gear: save.gear,
    publicStations: [],
  });
  const req = { build: false, lock: false, place: false, brk: false, jump: false, skill: -1 };
  let jumps = 0;
  const engine = Object.assign(Object.create(NascenteEngine.prototype), {
    world,
    works,
    save,
    player,
    req,
    block: dirt,
    build: true,
    t: 0,
    camPitch: 0.27,
    camYaw: 0,
    velX: 0,
    velZ: 0,
    turn: 0,
    lock: -1,
    verticalHeld: null,
    verticalTap: null,
    tower: null,
    towerWait: 0,
    aimBreak: null,
    aimPlace: null,
    dig: null,
    digWait: 0,
    placeWait: 0,
    holdPlace: false,
    holdMain: false,
    down: new Set(),
    prev: new Set(),
    stick: { x: 0, y: 0 },
    prefs: { follow: false },
    combat: { jumpV, speed: 1 },
    horde: { drag: () => 1 },
    swim: {
      afloat: false,
      sub: 0,
      below: false,
      step: () => false,
      current: () => null,
      immersed: () => false,
    },
    flow: { look: () => null, surfaceAt: () => undefined },
    lava: { look: () => null, surfaceAt: () => undefined },
    terrain: { touch: noop },
    bursts: { emit: noop },
    portals: { changed: noop },
    audio: { block: noop, jump: () => jumps++, land: noop, deny: noop, step: noop },
    say: noop,
  });
  function tick(n = 1) {
    for (let i = 0; i < n; i++) {
      engine.t += 1 / 60;
      engine.takeWish();
      engine.movePlayer(1 / 60);
      engine.stepConstruction(1 / 60);
      works.stepDrops(1 / 60);
      req.place = req.brk = req.jump = false;
      const cx = Math.floor(player.x),
        cz = Math.floor(player.z);
      assert.ok(!world.solid(cx, Math.floor(player.y), cz), "bloco nos pés");
      assert.ok(!world.solid(cx, Math.floor(player.y + 1.85), cz), "bloco na cabeça");
    }
  }
  function tap(action: "up" | "down") {
    engine.pressVertical(action, true);
    engine.pressVertical(action, false);
  }
  return { world, player, engine, save, tick, tap, jumps: () => jumps };
}

// A mira usa a câmera e o raio reais do centro da tela. Só a renderização fica de fora.
function mouseShaft(jumpV = 8.4) {
  const game = shaft(jumpV);
  const { engine } = game;
  const camera = new PerspectiveCamera(70, 16 / 9, 0.05, 300);
  const raycaster = new Raycaster();
  Object.assign(engine, {
    mouseControls: true,
    camera,
    raycaster,
    ndc: new Vector2(),
    ghost: new Object3D(),
  });
  engine.prefs.look = 1;
  function turn(dx: number, dy: number) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 160));
    for (let i = 0; i < steps; i++) engine.lookBy(dx / steps, dy / steps, 0.0024, 110);
  }
  function look(dx: number, dy: number) {
    turn(dx, dy);
    engine.buildView();
    engine.aim();
  }
  return { ...game, look, turn, camera, ray: raycaster.ray };
}

// Uma só mira aponta para quatro blocos, sem depender de renderização entre
// os passos da física. As paredes ficam fora do alcance da coleta automática.
function tunnel() {
  const game = mouseShaft();
  const { world, look } = game;
  for (let i = 1; i <= 8; i++) {
    world.breakCell(x, y + 1, z - i);
    if (i >= 2 && i <= 5) assert.ok(world.placeCell(x, y + 1, z - i, dirt));
  }
  look(0, -74);
  return game;
}

for (const input of ["mouse", "teclado", "toque"]) {
  test(`segurar uma vez abre um túnel com ${input} e soltar cancela o bloco em andamento`, () => {
    const { engine, world, save, tick } = tunnel();
    if (input === "mouse") engine.beginMouseDig();
    if (input === "teclado") engine.down.add("KeyX");
    if (input === "toque") {
      engine.mouseControls = false;
      engine.pressDig(true);
    }
    for (let i = 0; i < 150 && engine.dig?.z !== z - 5; i++) tick();
    assert.equal(engine.dig?.z, z - 5);
    assert.ok(engine.dig.progress > 0);
    for (let i = 2; i <= 4; i++) assert.ok(!world.solid(x, y + 1, z - i));
    if (input === "mouse") engine.holdMain = false;
    if (input === "teclado") engine.down.delete("KeyX");
    if (input === "toque") engine.pressDig(false);
    tick();
    assert.equal(engine.dig, null);
    tick(90);
    assert.ok(world.solid(x, y + 1, z - 5));
    assert.equal(save.bag[dirt], 4, "blocos distantes continuam no chão");
    assert.equal(save.groundDrops?.reduce((n, item) => n + item.count, 0), 3);
  });
}

test("arrastar a mira segurando reinicia a quebra no alvo novo e o cancelamento a interrompe", () => {
  const { engine, world, tick, turn } = tunnel();
  world.breakCell(x + 1, y + 1, z);
  world.breakCell(x + 2, y + 1, z);
  assert.ok(world.placeCell(x + 2, y + 1, z, dirt));
  engine.beginMouseDig();
  tick(4);
  const progress = engine.dig.progress;
  turn(655, 0);
  tick();
  assert.ok(world.solid(x, y + 1, z - 2));
  assert.equal(engine.dig.x, x + 2);
  assert.ok(engine.dig.progress < progress);
  engine.resetConstruction();
  tick(60);
  assert.ok(world.solid(x + 2, y + 1, z));
  assert.equal(engine.dig, null);
});

test("a mira vazia pode encontrar outro bloco sem novo toque e pointercancel não deixa golpe pendente", () => {
  const { engine, world, tick, turn } = tunnel();
  for (let i = 1; i <= 8; i++) world.breakCell(x + i, y + 1, z);
  turn(655, 0);
  engine.mouseControls = false;
  engine.pressDig(true);
  tick(12);
  assert.equal(engine.aimBreak, null);
  engine.camYaw = 0;
  tick(3);
  assert.equal(engine.dig?.z, z - 2);
  engine.pressDig(false, true);
  engine.pressDig(true);
  engine.pressDig(false, true);
  tick(90);
  assert.equal(engine.dig, null);
  assert.ok(world.solid(x, y + 1, z - 2));
});

test("sair da área negada com o botão pressionado permite quebrar imediatamente outro alvo", () => {
  const { engine, world, save, tick, turn } = tunnel();
  world.breakCell(x + 1, y + 1, z);
  world.breakCell(x + 2, y + 1, z);
  assert.ok(world.placeCell(x + 2, y + 1, z, dirt));
  save.gear.plots.push({
    id: "lote", owner: "outro", ownerName: "Lia", x, y, z: z - 9, r: 7, friends: [],
  });
  engine.beginMouseDig();
  tick(2);
  assert.equal(engine.dig, null);
  turn(655, 0);
  tick();
  assert.equal(engine.dig?.x, x + 2);
  tick(25);
  assert.ok(!world.solid(x + 2, y + 1, z));
  assert.ok(world.solid(x, y + 1, z - 2));
});

test("um toque curto cava só o piso e o próximo salto repõe um único bloco", () => {
  const { engine, player, world, save, tick, tap } = shaft();
  player.x = x + 0.02;
  player.z = z + 0.98;
  engine.aimBreak = { x: x + 1, y, z };
  tap("down");
  tick(90);
  assert.equal(player.y, y - 1);
  assert.equal(save.bag[dirt], 5);
  assert.ok(world.solid(x + 1, y, z));
  tap("up");
  tick(3);
  assert.ok(player.y > y - 1 && player.y < y);
  assert.equal(save.bag[dirt], 5, "espera os pés saírem do espaço do bloco");
  tick(90);
  assert.equal(player.y, y);
  assert.equal(world.placed.get(cellKey(x, y - 1, z)), dirt);
  assert.equal(save.bag[dirt], 4);
});

test("segurar cava em sequência e soltar impede a próxima escavação", () => {
  const { engine, player, save, tick } = shaft();
  engine.pressVertical("down", true);
  for (let i = 0; i < 180 && player.y > y - 2; i++) tick();
  engine.pressVertical("down", false);
  tick(90);
  assert.equal(player.y, y - 2);
  assert.equal(save.bag[dirt], 6);
});

for (const jumpV of [8.4, 10.6]) {
  test(`segurar sobe um bloco por salto até acabar a terra com impulso ${jumpV}`, () => {
    const { engine, player, world, save, tick, jumps } = shaft(jumpV);
    engine.pressVertical("up", true);
    tick(300);
    engine.pressVertical("up", false);
    assert.equal(jumps(), 4);
    assert.equal(player.y, y + 4);
    assert.ok(player.grounded);
    for (let h = y; h < y + 4; h++) assert.equal(world.placed.get(cellKey(x, h, z)), dirt);
    assert.equal(save.bag[dirt], 0);
  });
}

test("teto baixo, terreno alheio e troca de coluna não gastam blocos", () => {
  for (const reason of ["teto", "terreno", "coluna"]) {
    const { world, save, player, tick, tap } = shaft();
    if (reason === "teto") assert.ok(world.placeCell(x, y + 2, z, dirt));
    if (reason === "terreno") {
      save.gear.plots.push({
        id: "lote",
        owner: "outro",
        ownerName: "Lia",
        x,
        y,
        z,
        r: 7,
        friends: [],
      });
      tap("down");
      tick(60);
      assert.ok(world.solid(x, y - 1, z));
    }
    tap("up");
    tick(3);
    if (reason === "coluna") {
      for (let h = y; h < y + 6; h++) world.breakCell(x + 1, h, z);
      player.x += 1;
    }
    tick(90);
    assert.equal(save.bag[dirt], 4, reason);
    assert.equal(player.y, y, reason);
    assert.ok(!world.solid(x, y, z), reason);
  }
});

test("a subida não despeja líquidos nem planta sementes", () => {
  for (const block of [WATER_BLOCK, LAVA_BLOCK, blockIndex("sementes")]) {
    const { engine, save, player, tick, tap } = shaft();
    engine.block = block;
    save.bag[block] = 1;
    tap("up");
    tick(60);
    assert.equal(save.bag[block], 1);
    assert.equal(player.y, y);
    assert.equal(save.crops?.length ?? 0, 0);
  }
});

test("trocar de material durante o salto cancela a colocação e a repetição", () => {
  const { engine, player, save, tick } = shaft();
  const stone = blockIndex("pedra");
  save.bag[stone] = 2;
  engine.pressVertical("up", true);
  tick(3);
  assert.ok(player.y > y);
  engine.selectBlock(stone);
  tick(90);
  assert.equal(player.y, y);
  assert.equal(save.bag[dirt], 4);
  assert.equal(save.bag[stone], 2);
});

test("olhar nos pés e apertar pulo e colocar juntos aproveita o salto", () => {
  const { engine, player, save, tick } = shaft();
  engine.camPitch = 1.3;
  engine.req.jump = engine.req.place = true;
  tick(90);
  assert.equal(player.y, y + 1);
  assert.equal(save.bag[dirt], 3);
});

test("com a mira normal, colocar continua usando a face do bloco ao lado", () => {
  const { engine, player, world, save, tick, jumps } = shaft();
  world.breakCell(x + 1, y, z);
  engine.aimPlace = { x: x + 1, y, z };
  engine.requestPlace();
  tick(60);
  assert.equal(jumps(), 0);
  assert.equal(player.y, y);
  assert.equal(world.placed.get(cellKey(x + 1, y, z)), dirt);
  assert.equal(save.bag[dirt], 3);
});

test("o clique da roda pede para entrar e sair da construção sem travar o alvo", () => {
  const { engine } = shaft();
  for (const building of [false, true]) {
    engine.build = building;
    engine.req.build = false;
    engine.mouseAct(1);
    assert.equal(engine.req.build, true);
    assert.equal(engine.req.lock, false);
    assert.equal(engine.req.brk, false);
    assert.equal(engine.req.place, false);
  }
});

test("só com o mouse, segurar o esquerdo cava dois níveis e o direito reconstrói a coluna", () => {
  const { engine, world, player, save, jumps, tick, look, camera } = mouseShaft();
  look(0, 400);
  assert.ok(camera.getWorldDirection(new Vector3()).y < -0.999);
  assert.deepEqual(engine.aimBreak, { x, y: y - 1, z });
  engine.holdMain = true;
  engine.mouseAct(0);
  for (let i = 0; i < 180 && player.y > y - 2; i++) tick();
  engine.holdMain = false;
  tick(60);
  assert.equal(player.y, y - 2);
  assert.equal(jumps(), 0);
  assert.equal(save.bag[dirt], 6);

  engine.holdPlace = true;
  engine.mouseAct(2);
  for (let i = 0; i < 180 && save.bag[dirt] > 4; i++) tick();
  engine.holdPlace = false;
  tick(90);
  assert.equal(player.y, y);
  assert.ok(player.grounded);
  assert.equal(jumps(), 2);
  assert.equal(save.bag[dirt], 4);
  for (let h = y - 2; h < y; h++) assert.equal(world.placed.get(cellKey(x, h, z)), dirt);
});

test("um clique direito rápido mirando nos pés sobe um bloco sem apertar pulo", () => {
  const { engine, player, tick, save, jumps, look, ray } = mouseShaft();
  // Antes do encaixe a 90°, o raio já atinge a face superior do próprio apoio.
  look(0, 230);
  assert.ok(ray.direction.y < -0.9 && ray.direction.y > -1);
  assert.deepEqual(engine.aimBreak, { x, y: y - 1, z });
  assert.deepEqual(engine.aimPlace, { x, y, z });
  engine.mouseAct(2);
  tick(3);
  assert.equal(jumps(), 1);
  assert.equal(save.bag[dirt], 4);
  tick(90);
  assert.ok(player.grounded);
  assert.equal(player.y, y + 1);
  assert.equal(save.bag[dirt], 3);
  assert.equal(jumps(), 1);
});

test("erguer a mira alcança o teto diretamente acima dos olhos e o clique o remove", () => {
  const { engine, world, player, save, tick, look, ray } = mouseShaft();
  assert.ok(world.placeCell(x, y + 2, z, dirt));
  look(0, -600);
  assert.deepEqual(ray.origin.toArray(), [player.x, player.y + 1.55, player.z]);
  assert.ok(ray.direction.y > 0.999);
  assert.deepEqual(engine.aimBreak, { x, y: y + 2, z });
  assert.deepEqual(engine.aimPlace, { x, y: y + 1, z });
  engine.mouseAct(0);
  tick(60);
  assert.ok(!world.solid(x, y + 2, z));
  assert.equal(save.bag[dirt], 5);
  assert.equal(player.y, y);
});

test("girar à direita e manter o botão de colocar estende a parede na direção da câmera", () => {
  const { engine, world, save, tick, jumps, look, ray } = mouseShaft();
  for (let i = 1; i <= 4; i++) world.breakCell(x + i, y + 1, z);
  look(655, -74);
  assert.ok(ray.direction.x > 0.999);
  assert.deepEqual(engine.aimBreak, { x: x + 5, y: y + 1, z });
  assert.deepEqual(engine.aimPlace, { x: x + 4, y: y + 1, z });
  engine.holdPlace = true;
  engine.mouseAct(2);
  tick(3);
  assert.equal(save.bag[dirt], 3);
  for (let i = 0; i < 60 && save.bag[dirt] > 1; i++) tick();
  engine.holdPlace = false;
  tick(60);
  assert.equal(save.bag[dirt], 1);
  assert.equal(jumps(), 0);
  for (let i = 2; i <= 4; i++) assert.equal(world.placed.get(cellKey(x + i, y + 1, z)), dirt);
  assert.ok(!world.solid(x + 1, y + 1, z));
});

test("mirar no vazio perde o alvo anterior e não escolhe o chão à frente do herói", () => {
  const { engine, world, save, tick, jumps, look, turn } = mouseShaft();
  for (let i = 1; i <= 8; i++) world.breakCell(x + i, y + 1, z);
  look(0, -74);
  assert.deepEqual(engine.aimBreak, { x, y: y + 1, z: z - 1 });
  // Mover e clicar no mesmo quadro não pode acertar a parede da mira anterior.
  turn(655, 0);
  engine.mouseAct(0);
  tick();
  assert.equal(engine.aimBreak, null);
  assert.equal(engine.aimPlace, null);
  assert.equal(engine.ghost.visible, false);
  tick(60);
  engine.mouseAct(2);
  tick(60);
  assert.ok(world.solid(x, y + 1, z - 1));
  assert.equal(jumps(), 0);
  assert.equal(save.bag[dirt], 4);
});

test("o salto alto não gasta um segundo bloco na lateral quando a mira se afasta no ar", () => {
  const { engine, player, world, tick, jumps, look } = mouseShaft(10.6);
  // Uma área livre permite que a mira raspe a borda do apoio no topo do salto.
  for (let i = 1; i <= 3; i++) {
    for (let h = y; h < y + 8; h++) world.breakCell(x, h, z - i);
  }
  look(0, 230);
  assert.deepEqual(engine.aimBreak, { x, y: y - 1, z });
  engine.holdPlace = true;
  engine.mouseAct(2);
  tick(240);
  engine.holdPlace = false;
  assert.equal(jumps(), 4);
  assert.equal(player.y, y + 4);
  for (let h = y; h < y + 4; h++) assert.equal(world.placed.get(cellKey(x, h, z)), dirt);
});

test("soltar a direção e o passo seguro juntos não deixa a inércia derrubar o herói", () => {
  for (const input of ["teclado", "toque"]) {
    const { engine, player, world, tick, tap } = shaft();
    for (let h = y; h < y + 8; h++) world.breakCell(x, h, z - 1);
    for (let i = 0; i < 3; i++) {
      tap("up");
      tick(60);
    }
    assert.equal(player.y, y + 3);
    if (input === "teclado") {
      engine.down.add("ShiftLeft");
      engine.down.add("KeyW");
    } else {
      engine.pressSteady(true);
      engine.stick.y = 1;
    }
    tick(75);
    const edge = player.z;
    assert.ok(edge >= z && edge < z + 0.1, input + " em " + edge);
    engine.down.clear();
    engine.pressSteady(false);
    engine.stick.y = 0;
    tick(36);
    assert.equal(player.y, y + 3, input);
    assert.ok(player.z >= z && player.z <= edge, input);
    engine.down.add("KeyW");
    tick(15);
    assert.ok(player.z < z, "voltar a andar sem Shift permite sair da borda");
  }
});

const { startStroke, moveStroke, isPlaceTap, BREAK_HOLD_MS, triggerBreak } = await import("./build-gesture.ts");

// Origem diferente de (0,0) para descobrir regressões com insets/barras no telefone.
const screen = { left: 27, top: 14, width: 800, height: 450 };
const touch = (at: number) => startStroke(4, at, 427, 239, screen);

test("toque curto, segurar e olhar são exclusivos até em quadros muito lentos", () => {
  const a = touch(400);
  assert.equal(moveStroke(a, 2, -1), null);
  assert.equal(isPlaceTap(a, 400 + BREAK_HOLD_MS - 1), true);
  assert.equal(isPlaceTap(a, 400 + BREAK_HOLD_MS), false);
  assert.equal(triggerBreak(a, 400 + BREAK_HOLD_MS), true);
  assert.equal(triggerBreak(a, 1200), false, "um único início por gesto");
  const b = touch(200);
  assert.deepEqual(moveStroke(b, 15, -20), { x: 15, y: -20 });
  moveStroke(b, -15, 20);
  assert.equal(isPlaceTap(b, 300), false, "voltar ao ponto de partida ainda é arrasto");
  assert.equal(triggerBreak(b, 1200), false);
});

test("toque lateral usa a face debaixo do dedo, sem colocar no bloco central", () => {
  const { world, engine, tick, camera, save, look } = mouseShaft();
  engine.mouseControls = false;
  for (let i = 1; i <= 6; i++) {
    for (let j = 0; j <= 3; j++) world.breakCell(x + j, y + 1, z - i);
  }
  for (const j of [0, 2]) assert.ok(world.placeCell(x + j, y + 1, z - 4, dirt));
  look(0, -74);
  assert.deepEqual(engine.aimBreak, { x, y: y + 1, z: z - 4 });
  const face = new Vector3(x + 2.5, y + 1.5, z - 3).project(camera);
  const offCenter = startStroke(7, 100, screen.left + (face.x + 1) * screen.width / 2,
    screen.top + (1 - face.y) * screen.height / 2, screen);
  engine.startBuildStroke(offCenter);
  engine.aim();
  assert.equal(engine.aimBreak.x, x + 2);
  engine.endBuildStroke(false, 180);
  tick(10);
  assert.equal(world.placed.get(cellKey(x + 2, y + 1, z - 3)), dirt);
  assert.equal(world.placed.get(cellKey(x, y + 1, z - 3)), undefined);
  assert.equal(save.bag[dirt], 3);
  engine.aim();
  assert.equal(engine.aimBreak.x, x, "sem dedo, a mira volta ao centro");
  engine.startBuildStroke({ ...offCenter, since: -1000 });
  tick(12);
  engine.endBuildStroke(false);
  assert.equal(world.placed.get(cellKey(x + 2, y + 1, z - 3)), undefined);
  assert.ok(world.solid(x, y + 1, z - 4));
});

for (const mouse of [false, true]) {
  const input = mouse ? "mouse" : "toque";
  const stroke = (at: number) => mouse ? startStroke(1, at) : touch(at);

  test(input + " mantém colocação e escavação separadas", () => {
    const { world, engine, tick, save } = tunnel();
    engine.mouseControls = mouse;
    if (mouse) {
      const left = stroke(200);
      assert.equal(isPlaceTap(left, 201), false);
      engine.startBuildStroke(left);
      assert.equal(engine.req.brk, true, "o esquerdo começa sem esperar pelo gesto de toque");
      engine.endBuildStroke(false, 290);
      tick(30);
      assert.ok(!world.solid(x, y + 1, z - 1));
      assert.equal(save.bag[dirt], 4);
      engine.pressBuildMouse(2, 1, 300);
      engine.pressPlace(false);
    } else {
      engine.startBuildStroke(stroke(200));
      engine.endBuildStroke(false, 290);
    }
    tick(30);
    assert.equal(world.placed.get(cellKey(x, y + 1, z - 1)), dirt);
    assert.equal(save.bag[dirt], 3);
    engine.startBuildStroke(stroke(-1000));
    for (let i = 0; i < 120 && engine.dig?.z !== z - 4; i++) tick();
    assert.equal(engine.dig.z, z - 4);
    engine.endBuildStroke(false);
    tick(60);
    assert.equal(engine.dig, null);
    for (let i = 1; i <= 3; i++) assert.ok(!world.solid(x, y + 1, z - i));
    assert.ok(world.solid(x, y + 1, z - 4), "ao soltar, para inclusive no primeiro golpe");
  });

  test(input + " arrasta a câmera sem gastar material e pausa ou cancelamento impedem ação", () => {
    const { world, engine, tick, save } = tunnel();
    engine.mouseControls = mouse;
    engine.startBuildStroke(stroke(100));
    engine.strokeLook(32, 0, mouse);
    assert.ok(engine.camYaw < 0);
    engine.strokeLook(-32, 0, mouse);
    engine.endBuildStroke(false, 160);
    tick(50);
    engine.startBuildStroke(stroke(-1000));
    tick(3);
    assert.ok(engine.dig.progress > 0);
    engine.endBuildStroke(true);
    tick(50);
    engine.startBuildStroke(stroke(500));
    engine.paused = true;
    engine.endBuildStroke(false, 550);
    tick();
    engine.paused = false;
    engine.startBuildStroke(stroke(700));
    engine.endBuildStroke(false, 800);
    engine.resetConstruction();
    tick(50);
    assert.ok(world.solid(x, y + 1, z - 2));
    assert.ok(!world.solid(x, y + 1, z - 1));
    assert.equal(save.bag[dirt], 4);
  });
}

test("mouse ignora a segunda pressão e não coloca ao soltar o esquerdo nem diante da oficina", () => {
  const { engine, tick, save, world } = tunnel();
  let opened = 0;
  engine.onCraft = () => opened++;
  world.breakCell(x, y + 1, z - 2);
  assert.ok(world.placeCell(x, y + 1, z - 2, blockIndex("fornalha")));
  engine.pressBuildMouse(0, 1, 10);
  engine.pressBuildMouse(0, -1, 10); // mousedown posterior ao pointerdown
  engine.pressBuildMouse(2, -1, 16);
  assert.equal(engine.stroke.id, 1);
  assert.equal(engine.req.place, false);
  tick(2);
  engine.endBuildStroke(false, 75);
  tick(90);
  assert.equal(opened, 0);
  assert.equal(save.bag[dirt], 4);
  assert.ok(world.solid(x, y + 1, z - 2));
  engine.pressBuildMouse(2, 1, 90);
  engine.pressBuildMouse(0, -1, 92);
  assert.equal(engine.req.brk, false);
  tick(2);
  assert.equal(opened, 1);
  assert.equal(save.bag[dirt], 4);
});

test("esquerdo nunca planta, usa o balde ou ergue uma coluna", () => {
  for (const material of [WATER_BLOCK, LAVA_BLOCK, blockIndex("sementes"), dirt]) {
    const { engine, tick, save, jumps, look } = mouseShaft();
    engine.block = material;
    save.bag[material] = 3;
    look(0, 400);
    engine.pressBuildMouse(0, 1, 10);
    if (material === WATER_BLOCK || material === LAVA_BLOCK) assert.equal(engine.req.brk, false);
    engine.endBuildStroke(false, 80);
    tick(60);
    assert.equal(jumps(), 0);
    assert.equal(save.bag[material], 3);
    assert.equal(save.crops?.length ?? 0, 0);
  }
});

test("no toque, olhar para os pés e segurar desce, tocar no apoio sobe e erguer a mira alcança o teto", () => {
  const { world, engine, tick, player, save, camera } = mouseShaft();
  engine.mouseControls = false;
  engine.strokeLook(0, 210, false);
  engine.startBuildStroke(touch(-1000));
  for (let i = 0; i < 100 && world.solid(x, y - 1, z); i++) tick();
  engine.endBuildStroke(false);
  tick(45);
  assert.equal(player.y, y - 1);
  assert.equal(save.bag[dirt], 5);
  engine.startBuildStroke(touch(100));
  engine.endBuildStroke(false, 200);
  tick(60);
  assert.equal(player.y, y);
  assert.equal(save.bag[dirt], 4);
  assert.ok(world.placeCell(x, y + 2, z, dirt));
  engine.strokeLook(0, -460, false);
  engine.startBuildStroke(touch(-1000));
  tick(12);
  engine.endBuildStroke(false);
  assert.ok(camera.getWorldDirection(new Vector3()).y > .999);
  assert.ok(!world.solid(x, y + 2, z));
});

test("tocar em uma bancada ou fornalha próxima abre a oficina em vez de gastar o bloco", () => {
  for (const furnace of [false, true]) {
    const { world, engine, tick, save } = tunnel();
    engine.mouseControls = false;
    let calls = 0;
    engine.onCraft = () => calls++;
    world.breakCell(x, y + 1, z - 2);
    if (furnace) assert.ok(world.placeCell(x, y + 1, z - 2, blockIndex("fornalha")));
    else save.gear.stations.push({ kind: "bancada", x, y: y + 1, z: z - 2 });
    engine.startBuildStroke(touch(300));
    engine.endBuildStroke(false, 420);
    tick(5);
    assert.equal(calls, 1);
    assert.equal(engine.works.workshopFocus, furnace ? cellKey(x, y + 1, z - 2) : "bancada");
    assert.equal(save.bag[dirt], 4);
    assert.ok(!world.solid(x, y + 1, z - 1));
  }
});

test("o toque escolhe a fornalha sob a mira, mesmo quando há outra mais perto", () => {
  const { world, engine, tick, save } = tunnel();
  engine.mouseControls = false;
  const near = cellKey(x + 1, y, z);
  const far = cellKey(x, y + 1, z - 2);
  world.breakCell(x + 1, y, z);
  world.breakCell(x, y + 1, z - 2);
  assert(world.placeCell(x + 1, y, z, blockIndex("fornalha")));
  assert(world.placeCell(x, y + 1, z - 2, blockIndex("fornalha")));
  assert.equal(engine.works.kiln()?.key, near);
  let focus: number | undefined;
  engine.onCraft = () => { focus = engine.works.workshopFocus; };
  engine.startBuildStroke(touch(300));
  engine.endBuildStroke(false, 420);
  tick(5);
  assert.equal(focus, far);
  assert.equal(save.bag[dirt], 4);
});

test("??? abre o túnel à mão no primeiro passo, avança enquanto segura e para ao soltar", async () => {
  const { developerSoul } = await import("./developer.ts");
  const { engine, world, save, tick } = tunnel();
  save.soul = developerSoul();
  save.gear.selectedTool = "pa";
  const before = { ...save.gear.wear };
  engine.mouseControls = false;
  engine.pressDig(true);
  tick();
  assert.equal(world.solid(x, y + 1, z - 2), false);
  assert.equal(world.solid(x, y + 1, z - 3), true);
  tick(12);
  engine.pressDig(false);
  tick(60);
  assert.equal(world.solid(x, y + 1, z - 3), false);
  assert.equal(world.solid(x, y + 1, z - 4), true);
  assert.equal(save.groundDrops?.reduce((n, item) => n + item.count, 0), 2);
  assert.deepEqual(save.gear.wear, before);
});

test("segurar pular sobe pela lava sem criar piso nem atravessar o teto", () => {
  const { world, engine, player, tick } = shaft();
  const ceiling = y + 4;
  assert.ok(world.placeCell(x,ceiling,z,dirt));
  engine.build = false;
  engine.moltenDepth = 1.6;
  engine.holdJump = true;
  tick(55);
  assert.ok(player.y > y+2 && player.y+1.85 < ceiling);
  engine.holdJump = false;
  tick(18);
  assert.ok(player.vy < 0 && player.vy >= -2.15 && !player.grounded);
  tick(60);
  assert.equal(player.y,y);
  assert.ok(player.grounded);
});

const { BuildFace } = await import("./build-face.ts");
const { Color } = await import("three");

// Exercita o desenho com a câmera e os blocos reais, sem criar um contexto WebGL.
function sightTunnel() {
  const t = tunnel();
  const { engine } = t;
  Object.assign(engine, {
    mouseControls: false,
    faceMarker: new BuildFace(),
    blockOutline: Object.assign(new Object3D(), { material: { color: new Color() } }),
    buildSight: { dataset: {}, style: {} },
  });
  engine.drawBuildAim();
  return t;
}

test("a mira do celular mostra o destino antes do toque e o botão coloca exatamente ali", () => {
  const { engine, world, tick, save } = sightTunnel();
  assert.equal(engine.buildSight.dataset.state, "place");
  assert.equal(engine.ghost.visible, true);
  assert.equal(engine.faceMarker.root.visible, true);
  const dest = engine.aimPlace;
  assert.deepEqual(engine.ghost.position.toArray(), [dest.x+.5, dest.y+.5, dest.z+.5]);
  engine.pressBuildButton("place", true);
  engine.pressBuildButton("place", false);
  tick(2);
  assert.equal(world.placed.get(cellKey(dest.x, dest.y, dest.z)), dirt);
  assert.equal(save.bag[dirt], 3);
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "blocked", "o cubo seguinte ocuparia o personagem");
  assert.equal(engine.ghost.visible, false);
  engine.pressBuildButton("dig", true);
  tick(2);
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "dig");
  assert.equal(engine.ghost.visible, false);
  engine.pressBuildButton("dig", false);
  tick(60);
  assert.equal(engine.dig, null);
  assert.equal(world.placed.get(cellKey(dest.x, dest.y, dest.z)), dirt);
});

test("o toque direto move a mira, mas o botão lateral cancela esse toque e conserva o centro", () => {
  const { engine, tick, save } = sightTunnel();
  engine.startBuildStroke(startStroke(8, 200, 627, 239, screen));
  engine.drawBuildAim();
  assert.equal(engine.buildSight.style.left, "75%");
  engine.pressBuildButton("dig", true);
  engine.endBuildStroke(false, 250);
  engine.startBuildStroke(touch(300));
  engine.drawBuildAim();
  assert.equal(engine.buildSight.style.left, "");
  assert.equal(engine.stroke, undefined);
  tick(2);
  assert.equal(engine.dig.z, z-2);
  assert.equal(save.bag[dirt], 4);
  engine.resetConstruction();
  tick(45);
  assert.equal(engine.centerButton, null);
  assert.equal(engine.dig, null);
});

test("a divisa permite pôr um bloco fora do terreno, mas impede cavar dentro dele", () => {
  const { engine, save } = sightTunnel();
  save.gear.plots.push({id:"p",owner:"outro",ownerName:"Lia",x,y,z:z-9,r:7,friends:[]});
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "place");
  engine.pressBuildButton("dig", true);
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "blocked");
  assert.match(engine.denied, /Lia/);
  assert.equal(engine.ghost.visible, false);
  engine.pressBuildButton("dig", false);
  engine.drawBuildAim();
  assert.equal(engine.denied, "");
});

test("sem alvo ou sem estoque nunca sobra um cubo verde, e a cruz permanece no vazio", () => {
  const { engine, world, save, look } = sightTunnel();
  save.bag[dirt] = 0;
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "blocked");
  assert.equal(engine.ghost.visible, false);
  for (let i = 1; i <= 8; i++) world.breakCell(x + i, y + 1, z);
  look(655, 0);
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "idle");
  assert.equal(engine.ghost.visible || engine.blockOutline.visible || engine.faceMarker.root.visible, false);
  assert.equal(engine.denied, "");
});

test("a prévia da bancada e do apoio sob os pés nunca promete pôr um cubo na frente", () => {
  const { engine, world, save, look } = sightTunnel();
  engine.onCraft = noop;
  world.breakCell(x, y+1, z-2);
  save.gear.stations.push({ kind:"bancada", x, y:y+1, z:z-2 });
  engine.drawBuildAim();
  assert.equal(engine.aimBreak.z, z-2);
  assert.equal(engine.buildAction, "Abrir");
  assert.equal(engine.ghost.visible, false);
  assert.equal(engine.excavation().name, "Bancada");
  look(0, 990);
  engine.drawBuildAim();
  assert.equal(engine.buildAction, "Subir");
  assert.equal(engine.ghost.visible, false);
  assert.equal(engine.buildSight.dataset.state, "use");
  assert.ok(world.placeCell(x,y+2,z,dirt));
  engine.drawBuildAim();
  assert.equal(engine.buildSight.dataset.state, "blocked");
  assert.match(engine.denied,/cabeça/);
});

for (const name of ["porta","porta_ferro","porta_abissal"] as const) for (const mouse of [true, false]) test(`${name} por ${mouse ? "mouse" : "toque"} ocupa dois blocos e responde sem gastar outra unidade`, () => {
  const { world, engine, tick, save, player, look } = mouseShaft();
  const id = blockIndex(name);
  save.bag[id] = 2;
  engine.block = id;
  engine.mouseControls = mouse;
  for (let i = 1; i <= 4; i++) for (let h = y; h <= y + 1; h++) world.breakCell(x, h, z - i);
  const use = () => {
    if (mouse) engine.pressBuildMouse(2, 3, 20);
    else {
      engine.startBuildStroke(touch(300));
      engine.endBuildStroke(false, 420);
    }
    tick(5);
    if (mouse) engine.pressPlace(false);
  };
  engine.camPitch = Math.atan(1.55 / 2);
  look(0, 0);
  assert.deepEqual(engine.aimPlace, { x, y, z: z - 2 });
  use();
  assert.equal(save.bag[id], 1);
  assert.ok(world.solid(x, y, z-2) && world.solid(x, y+1, z-2));
  engine.camPitch = 0;
  look(0, 0);
  assert.equal(engine.actionAtAim, "Abrir");
  use();
  assert.ok(!world.solid(x, y, z-2) && !world.solid(x, y+1, z-2));
  assert.equal(engine.actionAtAim, "Fechar");
  use();
  assert.ok(world.solid(x, y, z-2));
  assert.equal(save.bag[id], 1);
  engine.build = false;
  engine.horde.rival = () => undefined;
  assert.equal(engine.doorAtHand()?.action, "Abrir");
  assert.ok(engine.useNearbyDoor());
  player.z = z - 1.5;
  assert.equal(engine.doorAtHand()?.action, "Fechar");
  assert.ok(engine.useNearbyDoor());
  assert.ok(!world.solid(x, y, z-2), "não fecha em cima do herói");
  player.z = z - 3.5;
  assert.ok(engine.useNearbyDoor());
  assert.ok(world.solid(x, y, z-2));
});

test("selos respeitam o tempo de uso, barras cheias e recuperação parcial", () => {
  const {engine,save,player:actor}=shaft();
  const player=Object.assign(actor,{hp:100,maxHp:100,stamina:100});
  Object.assign(engine,{drinkCd:0,persist:()=>true,pushHud:noop});
  engine.audio.consume=noop;
  engine.combat.stamMax=100;
  engine.combat.mend=(n:number)=>{player.hp=Math.min(player.maxHp,player.hp+n)};
  Object.assign(save.gear.items,{selo_verdita:2,selo_gelaria:2,selo_solarita:2});
  assert.ok(!engine.use("selo_verdita").ok);assert.ok(!engine.use("selo_gelaria").ok);
  assert.ok(!engine.use("selo_solarita").ok);assert.equal(save.gear.items.selo_solarita,2);
  player.hp=20;player.stamina=0;
  assert.ok(engine.use("selo_verdita").ok);assert.equal(player.hp,85);
  assert.ok(!engine.use("selo_gelaria").ok);assert.equal(save.gear.items.selo_gelaria,2);
  engine.drinkCd=0;
  assert.ok(engine.use("selo_gelaria").ok);assert.equal(player.stamina,100);
  engine.drinkCd=0;
  assert.ok(engine.use("selo_solarita").ok);assert.equal(player.hp,100);
  assert.equal(save.gear.items.selo_solarita,1);
});
test("o piso só concede poder ao pisar, sem empilhar bônus de blocos vizinhos",()=>{
  const {engine,world,player}=shaft();
  for(const [name,kind] of [["cobre","passo"],["ferro","guarda"],["verdita","folego"],["gelaria","brasa"],["cobalto","mina"]] as const){
    world.breakCell(x,y-1,z);
    assert.ok(world.placeCell(x,y-1,z,blockIndex(`piso_${name}`)));
    player.grounded=true; assert.equal(engine.underfoot(),kind);
    player.grounded=false;assert.equal(engine.underfoot(),undefined);
  }
});

test("dá para abrir o portão do projeto do lado de fora, antes de subir um bloco",()=>{
  const {world,engine}=mouseShaft();
  engine.build=false;
  engine.horde.rival=()=>undefined;
  for(let a=x-1;a<=x;a++) {
    for(let h=y;h<=y+2;h++) for(let j=1;j<=2;j++)world.breakCell(a,h,z-j);
    assert.ok(world.placeCell(a,y,z-2,blockIndex("piso_ferro")));
    assert.ok(world.placeCell(a,y+1,z-2,blockIndex("porta_ferro")));
  }
  assert.equal(engine.doorAtHand()?.action,"Abrir");
  assert.ok(engine.useNearbyDoor());
  assert.ok(!world.solid(x,y+1,z-2) && !world.solid(x-1,y+1,z-2));
  assert.equal(engine.doorAtHand()?.action,"Fechar");
  assert.ok(engine.useNearbyDoor());
  assert.ok(world.placeCell(x,y,z-1,blockIndex("pedra")));
  assert.ok(world.placeCell(x,y+1,z-1,blockIndex("pedra")));
  assert.equal(engine.doorAtHand(),undefined);
});
