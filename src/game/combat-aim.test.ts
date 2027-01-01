import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";

// O motor usa enums e propriedades de construtor. Transformar os módulos do jogo
// mantém a suíte executável pelo mesmo "node --test" usado nas regras puras.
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
import type { AttackAim } from "./combat-aim.ts";
const { NascenteEngine } = await import("./engine.ts");
const { Combat } = await import("./combat.ts");
const { classById } = await import("./classes.ts");
const { aimAt, facing } = await import("./combat-aim.ts");
const { Hero } = await import("./hero.ts");
const { ROSTER } = await import("./roster.ts");

const mob = (id: number, z: number, alt = 0, x = 0, y = 0) => ({
  id,
  x,
  y,
  z,
  alt,
  crown: 1.8,
  scale: 1,
  team: "wild",
  asleep: 0,
  alive: true,
});

const noop = () => {};
type Bolt = { x: number; y: number; z: number; vx: number; vy: number; vz: number; home: boolean };
type Src = { fx: number; fz: number; pitch: number; hue: number };
type Action = {
  k: string;
  r?: number;
  boom?: number;
  m: number;
  n?: number;
  shape?: string;
  v?: number;
};
function setup(
  id: "arqueiro" | "guerreiro" | "piromante" | "eletromante" = "arqueiro",
  touch = false,
) {
  const camera = new PerspectiveCamera();
  camera.position.set(0.55, 1.7, 5.5);
  const p = {
    x: 0,
    y: 0,
    z: 0,
    yaw: Math.PI,
    visual: 1.08,
    level: 1,
    poseT: 0,
    stamina: 100,
    comboT: 0,
  };
  const muzzle = new Vector3(0, 1.1, 0);
  const hits: number[] = [];
  const effects = { pitch: 0, length: 0 };
  const mobs: ReturnType<typeof mob>[] = [];
  const vfx = {
    slash(...args: number[]) {
      effects.pitch = args[9];
    },
    beam(_: Vector3, dir: Vector3, len: number) {
      effects.pitch = Math.asin(dir.y);
      effects.length = len;
    },
    bolt(_: Vector3, to: Vector3) {
      effects.pitch = to.y - muzzle.y;
    },
    shot: () => ({}),
    spark: noop,
    moveShot: noop,
    endShot: noop,
    ring: noop,
    flash: noop,
    hit: noop,
    cue: noop,
    show: { now: 0, blast: noop },
    bursts: { emit: noop },
  };
  const h = {
    p,
    mobs,
    vfx,
    floor: () => 0,
    hero: () => ({ muzzle: () => muzzle.clone() }),
    arm: () => null,
    canReach: () => true,
    solid: (_x: number, _y: number, _z: number) => false,
    audio: { hit: noop },
    portalShot: noop,
    freezeFrame: noop,
    shake: noop,
  };
  const bolts: Bolt[] = [];
  const combat = Object.assign(Object.create(Combat.prototype), {
    h,
    cls: classById(id),
    race: { force: 1, magic: 1 },
    bolts,
    arts: { form: null, busy: false },
    run: null,
    basePower: () => 10,
    swing: () => ({ clip: "shot", i: 0, stam: 0, dur: 0.5 }),
    strike: (m: { id: number }) => hits.push(m.id),
  }) as {
    land(i: number, a: AttackAim): void;
    stepBolts(dt: number): void;
    doAct(a: Action, s: Src): void;
    shoot(a: Action, s: Src, b: boolean): void;
  };
  const state = {
    player: p,
    mobs,
    camera,
    ray: new Vector3(),
    combat,
    horde: { gone: () => false },
    camYaw: 0,
    world: { solid: () => false },
    lock: -1,
    touch,
    works: { target: null as null | object },
    t: 10,
    trail: [],
    audio: { swing: noop },
    precision: 0,
    swingPitch: 0,
  };
  const game = Object.assign(Object.create(NascenteEngine.prototype), state) as typeof state & {
    placeCamera(dt: number, x: number, y: number, z: number): void;
    facePrey(range: number): AttackAim;
    workInView(): boolean;
    basicAttack(charged?: boolean): boolean;
    landStrike(): void;
  };
  return { game, camera, mobs, p, combat, h, hits, bolts, effects, muzzle };
}
for (const touch of [false, true]) {
  test(
    "mira livre vertical na câmera de " +
      (touch ? "toque" : "mouse") +
      " rege o disparo, mesmo ao lado de árvore ou monstro",
    () => {
      for (const elevation of [1.42, -1.2]) {
        const { game, mobs, camera, bolts } = setup("arqueiro", touch);
        mobs.push(mob(1, -2));
        camera.rotation.set(elevation, 0.3, 0, "YXZ");
        if (elevation > 0) {
          game.works.target = {};
          assert.equal(game.workInView(), false);
        }
        assert.equal(game.facePrey(13).target, undefined);
        assert(game.basicAttack());
        game.landStrike();
        assert(Math.abs(game.swingPitch - elevation) < 1e-6);
        const shot = bolts[0];
        const velocity = new Vector3(shot.vx, shot.vy, shot.vz);
        assert(Math.abs(velocity.length() - 24) < 1e-6);
        assert(velocity.normalize().distanceTo(camera.getWorldDirection(new Vector3())) < 1e-6);
      }
    },
  );
}
test("o raio central prioriza o alvo correto e a trava manual mantém a escolha", () => {
  const { game, camera, mobs } = setup();
  camera.position.set(0, 1, 5);
  camera.rotation.set(0, 0, 0);
  mobs.push(mob(1, -2, 0, 0.73), mob(2, -8), mob(3, 2));
  assert.equal(game.facePrey(12).target, 2);
  game.lock = 1;
  assert.equal(game.facePrey(12).target, 1);
  game.lock = -1;
  game.world.solid = () => true;
  assert.equal(game.facePrey(12).target, undefined);
});
test("criaturas na mesma coluna não roubam o disparo uma da outra", () => {
  const { game, camera, mobs, combat, bolts, hits } = setup();
  mobs.push(mob(1, -5), mob(2, -5, 4));
  camera.lookAt(0, 4.9, -5);
  const a = game.facePrey(13);
  assert.equal(a.target, 2);
  assert.equal(game.facePrey(3).target, undefined);
  combat.land(0, a);
  assert(bolts[0].vy > 0);
  for (let i = 0; i < 40; i++) combat.stepBolts(1 / 60);
  assert.deepEqual(hits, [2]);
});
test("uma flecha horizontal cruza o espaço sob as asas sem acertar a criatura acima", () => {
  const { game, camera, mobs, combat, hits } = setup();
  camera.rotation.set(0, 0, 0);
  mobs.push(mob(1, -2, 4), mob(2, -8));
  combat.land(0, game.facePrey(13));
  for (let i = 0; i < 40; i++) combat.stepBolts(1 / 60);
  assert.deepEqual(hits, [2]);
});
test("o arco da espada e o dano sobem juntos, sem atingir quem está no chão nem fora do alcance", () => {
  const { mobs, p, combat, hits, effects } = setup("guerreiro");
  mobs.push(mob(1, -1.5), mob(2, -1.5, 2.7), mob(3, -6, 8));
  const a = aimAt(p, new Vector3(), 0, mobs[1]);
  combat.land(0, a);
  assert.equal(effects.pitch, a.pitch);
  assert.deepEqual(hits, [2]);
});
test("um ataque para baixo pega o alvo no degrau inferior", () => {
  const { mobs, p, combat, hits } = setup("guerreiro");
  mobs.push(mob(1, -1.8, 0, 0, -2), mob(2, -1.8));
  combat.land(0, aimAt(p, new Vector3(), 0, mobs[0]));
  assert.deepEqual(hits, [1]);
});
test("o raio inclinado respeita o teto e tem a mesma direção na malha e na colisão", () => {
  const { mobs, combat, hits, h, effects } = setup();
  const src = { fx: 0, fz: -1, pitch: Math.PI / 4, hue: 123 };
  mobs.push(mob(1, -4, 4), mob(2, -4));
  h.solid = (_x, y) => y >= 3;
  combat.doAct({ k: "beam", r: 10, m: 1 }, src);
  assert(Math.abs(effects.length - 1.9 * Math.SQRT2) < 0.001);
  assert(Math.abs(effects.pitch - src.pitch) < 0.001);
  assert.deepEqual(hits, []);
  h.solid = () => false;
  combat.doAct({ k: "beam", r: 10, m: 1 }, src);
  assert.deepEqual(hits, [1]);
});
test("a descarga sem alvo vai para o céu e ignora o mob no chão", () => {
  const { mobs, combat, hits, p, effects } = setup("eletromante");
  mobs.push(mob(1, -3));
  combat.land(0, aimAt(p, new Vector3(0, 1, 0), 0, null));
  assert.deepEqual(hits, []);
  assert(effects.pitch > 4);
});
test("a explosão no ar não causa dano no chão", () => {
  const { mobs, combat, hits, p } = setup();
  mobs.push(mob(1, -4), mob(2, -4, 6));
  combat.shoot(
    { k: "bolt", v: 16, m: 1, shape: "orb", boom: 1.75 },
    { ...aimAt(p, new Vector3(), 0, mobs[1]), hue: 1 },
    false,
  );
  for (let i = 0; i < 45; i++) combat.stepBolts(1 / 60);
  assert.deepEqual(hits, [2]);
});
test("um leque vertical mantém velocidade, dispersão e elevação", () => {
  const a = { fx: 0, fz: -1, pitch: Math.PI / 2 };
  const left = facing(a, -0.2),
    right = facing(a, 0.2);
  assert(Math.abs(Math.hypot(left.x, left.y, left.z) - 1) < 1e-8);
  assert(left.x === -right.x && left.y === right.y && left.y > 0.97);
});
test("a pose inclina o braço e a arma sem deslocar o pé", () => {
  const pose = (pitch: number) => {
    const hero = new Hero({
      ...ROSTER[0],
      look: { ...ROSTER[0].look, mark: 1 }, // edição livre, sem carregar textura no teste de mira
      dom: "x",
      ranks: ["C", "C", "C", "C"],
    } as ConstructorParameters<typeof Hero>[0]);
    hero.pose({
      t: 0,
      dt: 1,
      phase: 0,
      speed: 0,
      grounded: true,
      vy: 0,
      roll: "none",
      rollU: 0,
      clip: { id: "slash", u: 0.4 },
      attackPitch: pitch,
    });
    hero.group.updateMatrixWorld(true);
    const tip = hero.tipR.getWorldPosition(new Vector3());
    const ankle = hero.mesh.skeleton.bones
      .find((b) => b.name === "ankleR")!
      .getWorldPosition(new Vector3());
    hero.dispose();
    return { tip, ankle };
  };
  const up = pose(0.9),
    level = pose(0);
  assert(up.tip.y > level.tip.y);
  assert(up.ankle.distanceTo(level.ankle) < 1e-6);
});
test("erguer a câmera até o limite da órbita aponta o tiro para o céu durante o golpe", () => {
  const { game, p, bolts, camera } = setup("arqueiro");
  const engine = Object.assign(game, {
    camPitch: 0.27,
    owedPitch: -4,
    owedYaw: 0,
    camSnap: true,
    camFree: 0,
    camDist: 5.1,
    camSlope: 0,
    camSide: 0,
    camFar: 0,
    camLift: 0,
    camReal: 0,
    camDip: 0,
    punch: 0,
    awe: 0,
    spectacle: { takeKick: () => 0, lens: { want: 0, hold: 0 } },
    lockBlend: 0,
    baseFov: 48,
    prefs: { fov: 0, follow: true },
    focus: new Vector3(),
    look: new Vector3(),
    eye: new Vector3(),
    horde: { gone: () => false, hunts: { active: false } },
    swim: { sub: 0, afloat: false },
    hero: { group: { visible: true } },
    heroView: { value: new Vector3() },
    lockMark: { visible: false },
    world: { solid: () => false, wall: (_x: number, y: number) => y < 0 },
  });
  engine.placeCamera(1 / 60, 0, 0, 0);
  assert(camera.position.y > 0);
  const sight = camera.getWorldDirection(new Vector3());
  assert(sight.y > 0.98);
  assert(engine.basicAttack());
  p.poseT = 0.4;
  engine.placeCamera(1 / 60, 0, 0, 0);
  engine.landStrike();
  assert(Math.abs(bolts[0].vy / 24 - sight.y) < 1e-5);
});

test("voo e técnica suprema usam o maior enquadramento sem somar o afastamento", () => {
  const {game,camera}=setup("arqueiro");
  const engine=Object.assign(game,{
    inFlight:true, flight:{frame:{boost:1,altitude:0,bank:.4}},
    orbitPitch:0,orbitManual:false, camPitch:.27,camFree:0,owedPitch:0,owedYaw:0,
    camSnap:true,camDist:5.1,camSlope:0,camSide:0,camFar:0,camLift:0,camReal:0,camDip:0,
    punch:0,awe:0,spectacle:{takeKick:()=>0,lens:{want:1,hold:0}},
    lockBlend:0,baseFov:48,rival:-1,prefs:{fov:0,follow:true,steady:false},
    focus:new Vector3(),look:new Vector3(),eye:new Vector3(),
    horde:{gone:()=>false,hunts:{active:false}},swim:{sub:0,afloat:false},
    hero:{group:{visible:true}}, heroView:{value:new Vector3()},lockMark:{visible:false},
    world:{solid:()=>false,wall:()=>false},
  });
  camera.aspect=16/9;
  engine.placeCamera(1/60,512,107,565);
  // A lente dos domínios abre 5 blocos, mais que o espaço das asas nas duas orientações.
  assert.ok(Math.abs(engine.camFar-10.1)<1e-6);
  assert.equal(camera.fov,62);
  camera.aspect=9/16;
  engine.placeCamera(1/60,512,107,565);
  assert.ok(Math.abs(engine.camFar-10.1)<1e-6);
  assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
  // Com a tela estreita, as penas cabem no quadro e o torso fica abaixo da mira livre.
  camera.aspect=390/844;
  engine.spectacle.lens.want=0;
  engine.flight.frame.boost=0;
  engine.placeCamera(1/60,512,107,565);
  assert.ok(engine.camFar>12);
  const torso=new Vector3(512,108.2,565).project(camera);
  assert.ok(torso.y<-.1 && torso.y>-.6);
});

test("a câmera não redireciona o corte e quem entra no arco depois só é atingido uma vez", () => {
  const {game,p,mobs,camera,hits}=setup("guerreiro");
  camera.rotation.set(0,0,0);
  mobs.push(mob(11,-1.6),mob(12,1.5));
  assert.ok(game.basicAttack());
  assert.deepEqual(hits,[]);
  camera.rotation.set(0,Math.PI,0);
  mobs[0].x=8;
  game.landStrike();
  assert.deepEqual(hits,[]);
  mobs[0].x=0;
  const swing=(game as unknown as {swing:{repeat:()=>void}}).swing;
  swing.repeat();
  swing.repeat();
  assert.deepEqual(hits,[11]);
  p.poseT=.75;
  assert.equal(game.basicAttack(),false);
});

test("um ponto de fôlego não aciona ataque, mana, combo nem disparo", () => {
  for (const cls of ["piromante","guerreiro","arqueiro"] as const) {
    const {game,p,combat,bolts}=setup(cls);
    Object.assign(combat,{swing:()=>assert.fail("gastou o ataque sem saldo")});
    p.stamina=1;
    assert.equal(game.basicAttack(),false);
    assert.equal(game.basicAttack(true),false);
    assert.equal(p.poseT,0);
    assert.equal(p.stamina,1);
    assert.equal(bolts.length,0);
  }
});
