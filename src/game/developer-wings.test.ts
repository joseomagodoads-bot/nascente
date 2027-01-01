import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Mesh, Scene, SkinnedMesh, Vector3 } from "three";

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
const { Hero } = await import("./hero.ts");
const { developerSoul } = await import("./developer.ts");

test("as asas com coroa pertencem apenas a ???, abrem em voo, batem e recolhem após o pouso", () => {
  const common = developerSoul();
  delete common.developer;
  const knight = new Hero(common);
  assert.equal(knight.group.getObjectByName("Asas e coroa de ???"), undefined);
  const owner = new Hero(developerSoul());
  const mesh = owner.group.getObjectByName("Asas e coroa de ???");
  assert.ok(mesh instanceof SkinnedMesh);
  assert.equal(mesh.geometry.groups.length, 0);
  assert.ok(mesh.geometry.index!.count / 3 < 11000);
  const point = new Vector3();
  const span = (t: number, flying: boolean) => {
    owner.pose({ t, dt: .5, phase: 0, speed: 0, grounded: !flying, flying, vy: 0, roll: "none", rollU: 0 });
    owner.group.updateMatrixWorld(true);
    let left = 0, right = 0, top = 0;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      left = Math.min(left, point.x);
      right = Math.max(right, point.x);
      top = Math.max(top, point.y);
    }
    assert.ok(Number.isFinite(top + right - left));
    return { width: right - left, top };
  };
  const idle = span(0, false);
  const rise = span(1.6, true);
  const fall = span(2.3, true);
  assert.ok(rise.width > idle.width * 1.65);
  assert.ok(rise.top - fall.top > .25);
  assert.ok(Math.abs(span(4, false).width - idle.width) < .15);
  let removed = 0;
  mesh.geometry.addEventListener("dispose", () => removed++);
  mesh.material.addEventListener("dispose", () => removed++);
  mesh.skeleton.computeBoneTexture();
  owner.dispose();
  assert.equal(removed, 2);
  assert.equal(mesh.skeleton.boneTexture, null);
  assert.equal(owner.group.getObjectByName("Asa esquerda"), undefined);
  assert.equal(owner.group.getObjectByName("Órbita"), undefined);
  knight.dispose();
});

test("o rastro prende a ponta à pena, guarda a curva no mundo e apaga em pouso, teleporte ou câmera oculta", () => {
  const owner = new Hero(developerSoul());
  const scene = new Scene();
  scene.add(owner.group);
  const f = { active: true, launch: false, land: false, impact: 0, vy: 0, bank: 0,
    altitude: .5, low: false, steady: false, speed: 12, boost: 0, dive: 0 };
  const dt = 1 / 30;
  let t = 0;
  const tick = () => {
    t += dt;
    owner.pose({ t, dt, phase: 0, speed: f.speed, grounded: !f.active, flying: f.active,
      vy: f.vy, roll: "none", rollU: 0 });
    owner.group.updateMatrixWorld(true);
    owner.flightFX(scene, dt, f);
  };
  const position = owner.group.position;
  position.set(300, 17, 502);
  f.launch = true;
  tick();
  const wake = scene.getObjectByName("Esteiras e ondas de pressão");
  assert.ok(wake instanceof Mesh);
  assert.ok(wake.visible && wake.geometry.drawRange.count > 0);
  assert.ok(wake.material.forceSinglePass);
  assert.equal(wake.parent, scene);
  assert.equal(wake.material.depthWrite, false);
  f.launch = false;
  const pos = wake.geometry.getAttribute("position");
  const light = wake.geometry.getAttribute("lightData");
  for (let i = 0; i < 32; i++) {
    position.z += f.speed * dt;
    tick();
  }
  const tip = owner.group.getObjectByName("Asa direita · 1")!;
  const source = new Vector3(-1.17, -1.17 * .138, -1.17 * .09).applyMatrix4(tip.matrixWorld);
  const knot = (index: number) => new Vector3().fromBufferAttribute(pos, index * 2);
  assert.ok(source.distanceTo(knot(0)) < .001);
  assert.equal(light.getZ(0), 0);
  const old = knot(0);
  owner.group.rotation.y = .9;
  position.x += .45;
  tick();
  assert.ok(old.distanceTo(knot(1)) < .001);
  assert.ok(knot(0).distanceTo(old) > .2);
  f.boost = 1;
  f.dive = 1;
  f.bank = .8;
  f.speed = 38;
  for (let i = 0; i < 15; i++) {
    position.x += f.speed * dt;
    tick();
  }
  assert.ok(light.getZ(0) > .95);
  for (const name of ["position", "direction", "lightData"]) {
    assert.ok(wake.geometry.attributes[name].array.every(Number.isFinite));
  }
  assert.ok(wake.geometry.drawRange.count <= wake.geometry.getIndex().count);
  assert.equal(wake.geometry.getAttribute("position"), pos);
  position.z += 450;
  f.boost = f.dive = f.bank = 0;
  tick();
  assert.equal(wake.visible, false);
  position.y -= .3;
  tick();
  assert.equal(wake.visible, true);
  owner.group.visible = false;
  tick();
  assert.equal(wake.visible, false);
  owner.group.visible = true;
  f.active = false;
  f.land = true;
  f.impact = 1;
  f.speed = 0;
  tick();
  assert.ok(wake.visible);
  f.land = false;
  for (let i = 0; i < 24; i++) tick();
  assert.equal(wake.visible, false);
  assert.equal(wake.geometry.drawRange.count, 0);
  let releases = 0;
  wake.geometry.addEventListener("dispose", () => ++releases);
  wake.material.addEventListener("dispose", () => ++releases);
  owner.dispose();
  assert.equal(releases, 2);
  assert.equal(scene.children.length, 0);
});

test("perfil econômico reduz a esteira e movimento reduzido silencia ondas e linhas", () => {
  const scene = new Scene();
  const owner = new Hero(developerSoul());
  const f = { active: true, launch: false, land: false, impact: 0, vy: 0, bank: 0,
    altitude: .5, low: false, steady: true, speed: 32, boost: 1, dive: 0 };
  const dt = 1 / 60;
  let t = 0;
  const simulate = () => {
    for (let i = 0; i < 42; i++) {
      t += dt;
      owner.group.position.z += f.speed * dt;
      owner.pose({ t, dt, phase: 0, speed: f.speed, grounded: false, flying: true, vy: 0, roll: "none", rollU: 0 });
      owner.group.updateMatrixWorld(true);
      owner.flightFX(scene, dt, f);
    }
  };
  simulate();
  assert.equal(scene.children.length, 0);
  f.steady = false;
  simulate();
  const mesh = scene.children[0];
  assert.ok(mesh instanceof Mesh);
  const full = mesh.geometry.drawRange.count;
  f.low = true;
  simulate();
  assert.ok(mesh.geometry.drawRange.count > 0 && mesh.geometry.drawRange.count < .55 * full);
  f.steady = true;
  simulate();
  assert.equal(mesh.visible, false);
  owner.dispose();
});

test("voo vertical alinha a cabeça com a subida e o mergulho e volta à postura em pé", () => {
  const actor = new Hero(developerSoul());
  const scene = new Scene();
  scene.add(actor.group);
  const a = new Vector3(), b = new Vector3();
  const aim = (vy: number) => {
    const f = { active: true, launch: false, land: false, impact: 0, vy, bank: 0,
      altitude: .5, low: false, steady: false, speed: Math.abs(vy), boost: vy ? 1 : 0, dive: vy < 0 ? 1 : 0 };
    const dt = 1 / 30;
    for (let i = 0; i < 21; i++) {
      actor.group.position.y += vy * dt;
      actor.pose({ t: i * dt, dt, phase: 0, speed: 0, grounded: false, flying: true, vy, roll: "none", rollU: 0 });
      actor.group.updateMatrixWorld(true);
      actor.flightFX(scene, dt, f);
    }
    return actor.bones.head.getWorldPosition(a).y - actor.bones.ankleR.getWorldPosition(b).y;
  };
  assert.ok(aim(32) > 1);
  assert.ok(aim(-50) < -1);
  assert.ok(aim(0) > 1);
  actor.dispose();
});

test("as cinco cores mudam na mesma esteira e uma cor antiga volta à Aurora", async () => {
  const {Flight, PLUMAGE}=await import("./flight.ts");
  const owner=new Hero(developerSoul()), scene=new Scene();
  scene.add(owner.group);
  const air=new Flight();
  air.takeoff();
  const shades=new Set();
  let wake:Mesh|undefined;
  for(const id of [0,1,2,3,4,-1,9]) {
    air.frame.plumage=id;
    owner.flightFX(scene,1/30,air.frame);
    air.consumed();
    const now=scene.getObjectByName("Esteiras e ondas de pressão");
    assert.ok(now instanceof Mesh);
    if(wake) assert.equal(wake,now);
    wake=now;
    const v=now.material.uniforms.uPlume.value;
    assert.equal(v.w, id>0 && id<PLUMAGE.length ? 1 : 0);
    shades.add(v.toArray().join(","));
  }
  assert.equal(shades.size,5);
  owner.dispose();
});

test("a frente de pressão acompanha o turbo, aquece na reentrada e desaparece ao soltar", async () => {
  const { Flight, MAX_AIRSPEED } = await import("./flight.ts");
  for (const low of [true, false]) {
    const hero = new Hero(developerSoul()), scene = new Scene(), flight = new Flight();
    scene.add(hero.group);
    const dt = 1/30;
    flight.takeoff();
    flight.frame.low = low;
    let t = 0;
    const step = (speed: number, vy = 0) => {
      t += dt;
      hero.group.position.y += vy * dt;
      hero.group.position.z += speed * dt;
      flight.motion(dt, speed, vy, 0, 0, hero.group.position.y);
      hero.pose({ t, dt, phase: 0, speed, grounded: false, flying: true, vy, roll: "none", rollU: 0 });
      hero.group.updateMatrixWorld(true);
      hero.flightFX(scene, dt, flight.frame);
      flight.consumed();
    };
    hero.group.position.y = 500;
    for (let i = 0; i < 25; i++) step(85);
    const wake = scene.getObjectByName("Esteiras e ondas de pressão");
    assert.ok(wake instanceof Mesh);
    const geo = wake.geometry;
    const trail = geo.getAttribute("position");
    const light = geo.getAttribute("lightData");
    const cruise = geo.drawRange.count;
    flight.frame.boom = 3;
    step(MAX_AIRSPEED);
    assert.ok(geo.drawRange.count > cruise);
    assert.ok(light.getZ(0) < .02);
    for (let i = 0; i < 18; i++) step(MAX_AIRSPEED);
    // À velocidade máxima, não confundir um quadro de 14 metros com teleporte.
    assert.ok(Math.abs(trail.getZ(0) - trail.getZ(2)) > 12);
    // O histórico de cada fita pode oscilar em um segmento entre amostras.
    assert.ok(Math.abs(geo.drawRange.count - cruise) <= 4 * 6);
    for (let i = 0; i < 16; i++) step(0, -360);
    assert.ok(light.getZ(0) > 1.95);
    assert.ok(geo.drawRange.count > cruise && geo.drawRange.count <= geo.index.count);
    assert.ok(trail.array.every(Number.isFinite) && light.array.every(Number.isFinite));
    step(0);
    assert.ok(wake.visible);
    for (let i = 0; i < 21; i++) step(0);
    assert.equal(wake.visible, false);
    assert.equal(geo.drawRange.count, 0);
    hero.dispose();
    assert.equal(scene.children.length, 0);
  }
});

test("a corrente de tempestade usa os pulsos sem equipar as asas exclusivas", async () => {
  const { Flight } = await import("./flight.ts");
  const common = developerSoul();
  delete common.developer;
  const hero = new Hero(common), scene = new Scene(), flight = new Flight();
  scene.add(hero.group);
  hero.flightFX(scene, 1/60, flight.frame);
  assert.equal(scene.children.length, 1);
  flight.takeoff();
  for (let i = 0; i < 10; i++) {
    hero.group.position.y += .5;
    hero.pose({ t: i/60, dt: 1/60, phase: 0, speed: 0, grounded: false, flying: true, vy: 30, roll: "none", rollU: 0 });
    hero.group.updateMatrixWorld(true);
    flight.motion(1/60, 0, 30, 0, 0, 180);
    hero.flightFX(scene, 1/60, flight.frame);
    flight.consumed();
  }
  const wake = scene.getObjectByName("Esteiras e ondas de pressão");
  assert.ok(wake instanceof Mesh && wake.visible);
  assert.equal(hero.group.getObjectByName("Asas e coroa de ???"), undefined);
  const tip = new Vector3().fromBufferAttribute(wake.geometry.getAttribute("position"), 0);
  const feather = hero.group.getObjectByName("Asa direita · 1")!;
  const source = new Vector3(-1.17, -1.17 * .138, -1.17 * .09).applyMatrix4(feather.matrixWorld);
  assert.ok(source.distanceTo(tip) < .001);
  flight.frame.steady = true;
  hero.flightFX(scene, 1/60, flight.frame);
  assert.equal(wake.visible, false);
  hero.dispose();
  assert.equal(scene.children.length, 0);
});


test("todos os personagens usam a mesma Repetidora no ar e recuperam o equipamento ao pousar", async () => {
  const { ROSTER } = await import("./roster.ts");
  const { Flight } = await import("./flight.ts");
  for (const soul of ROSTER) {
    const actor = new Hero(soul), scene = new Scene(), air = new Flight();
    scene.add(actor.group);
    actor.group.rotation.y = .64;
    const pose = (t: number, dt = 1/30) => {
      actor.pose({ t, dt, phase: 0, speed: 12, grounded: !air.frame.active, flying: air.frame.active,
        flight: air.frame, vy: 0, roll: "none", rollU: 0 });
      actor.group.updateMatrixWorld(true);
      actor.flightFX(scene, dt, air.frame);
      air.consumed();
    };
    assert.equal(actor.group.getObjectByName("Asas do Vendaval"), undefined);
    air.takeoff();
    Object.assign(air.frame, { armed: true, aimPitch: .49, bank: .61, speed: 24 });
    for (let i = 0; i < 12; i++) pose(i / 30);
    const wings = actor.group.getObjectByName("Asas do Vendaval");
    const gun = actor.group.getObjectByName("Repetidora de Impacto");
    const nozzle = actor.group.getObjectByName("Bocal da Repetidora");
    const flare = actor.group.getObjectByName("Clarão da Repetidora");
    assert.ok(wings instanceof SkinnedMesh && wings.visible);
    assert.equal(actor.group.getObjectByName("Órbita"), undefined);
    assert.ok(gun instanceof Mesh && gun.visible);
    assert.equal(gun.parent, actor.bones.wristR);
    assert.ok(flare instanceof Mesh && !flare.visible && nozzle);
    assert.ok(nozzle.getWorldPosition(new Vector3()).distanceTo(actor.muzzle(new Vector3())) < .0001);
    const expected = new Vector3(0, Math.sin(.49), Math.cos(.49)).applyQuaternion(actor.group.quaternion);
    assert.ok(gun.getWorldDirection(new Vector3()).distanceTo(expected) < .0001, soul.cls);
    const elbow = actor.bones.elbowR.rotation.x;
    air.frame.recoil = 1;
    pose(.42);
    assert.ok(flare.visible && actor.bones.elbowR.rotation.x < elbow);
    air.frame.steady = true;
    pose(.45);
    assert.ok(!flare.visible);
    air.frame.armed = false;
    pose(.48);
    assert.ok(!gun.visible && wings.visible);
    air.frame.armed = true;
    pose(.51);
    assert.equal(actor.group.getObjectByName("Repetidora de Impacto"), gun);
    air.land(-6);
    pose(1, .5);
    assert.ok(!gun.visible && !wings.visible);
    const grip = actor.weapon.hold === "left" ? actor.tipL.parent : actor.tipR.parent;
    assert.ok(grip?.visible, soul.cls);
    let released = 0;
    for (const m of [gun, flare, wings]) m.geometry.addEventListener("dispose", () => released++);
    actor.dispose();
    assert.equal(released, 3);
    assert.equal(scene.children.length, 0);
  }
});

test("os três impulsos projetam frentes diferentes dentro do mesmo limite de vértices", async () => {
  const { Flight } = await import("./flight.ts");
  for (const low of [true, false]) {
    const actor = new Hero(developerSoul()), scene = new Scene(), air = new Flight();
    scene.add(actor.group);
    const counts: number[] = [];
    for (const stage of [1, 2, 3]) {
      air.takeoff();
      Object.assign(air.frame, { boom: stage, stage, low, speed: 14, boost: .1 });
      actor.group.position.z += 100;
      actor.group.updateMatrixWorld(true);
      actor.flightFX(scene, 1/60, air.frame);
      const fx = scene.getObjectByName("Esteiras e ondas de pressão");
      assert.ok(fx instanceof Mesh && fx.visible);
      counts.push(fx.geometry.drawRange.count);
      assert.ok(fx.geometry.drawRange.count <= fx.geometry.index.count);
    }
    assert.ok(counts[0] < counts[1] && counts[1] < counts[2]);
    actor.dispose();
  }
});

test("Gata do Brasil usa a malha pessoal com orelhas, cauda e saudação só na prévia", async () => {
  const { decodeHD } = await import("./hd-model.ts");
  const { MeshStandardMaterial } = await import("three");
  const bytes = readFileSync(new URL("./developer/gata-do-brasil.n3d", base));
  const { body, jpeg } = decodeHD(Uint8Array.from(bytes).buffer);
  assert.ok(jpeg.length > 0 && body.index!.count / 3 < 80000);
  const { skinIndex, skinWeight, position } = body.attributes;
  const used = new Set<number>();
  for (let i = 0; i < position.count; i++) {
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const weight = skinWeight.getComponent(i, j);
      if (weight) used.add(skinIndex.getComponent(i, j));
      sum += weight;
    }
    assert.ok(Math.abs(1 - sum) < 1e-6);
  }
  for (const joint of [4, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30, 31])
    assert.ok(used.has(joint), "junta sem peso " + joint);

  const material = new MeshStandardMaterial();
  const model = { body, material };
  const person = developerSoul();
  const knight = { ...person };
  delete knight.developer;
  const regular = new Hero(knight);
  const poses: Vector3[] = [];
  for (const fps of [15, 30, 60]) {
    const actor = new Hero(person, { model });
    const b = actor.bones;
    assert.equal(actor.mesh.name, "Gata do Brasil");
    assert.equal(b.cape0.parent, b.head);
    assert.equal(b.cape1.parent, b.head);
    assert.equal(b.cape2.parent, b.tail3);
    assert.equal(actor.group.getObjectByName("Insígnias"), undefined);
    assert.equal(regular.bones.cape0.parent, regular.bones.spine);
    assert.equal(regular.group.getObjectByName("Orelha esquerda"), undefined);
    const idle = { dt: 1/fps, phase: 0, speed: 0, grounded: true, vy: 0, roll: "none" as const, rollU: 0 };
    const at = (bone: typeof b.head) => bone.getWorldPosition(new Vector3());
    actor.pose({ ...idle, t: 1, portraitAge: 1 });
    assert.ok(at(b.wristL).y > at(b.shoulderL).y);
    actor.pose({ ...idle, t: 1, portraitAge: 1, steady: true });
    assert.ok(at(b.wristL).y < at(b.shoulderL).y);
    for (let i = 1; i <= 2 * fps; i++) actor.pose({ ...idle, t: i / fps });
    assert.ok(at(b.wristL).y < at(b.shoulderL).y);
    const tip = at(b.cape3);
    poses.push(tip);
    for (let i = 1; i <= fps; i++) actor.pose({ ...idle, t: 2 + i / fps });
    assert.ok(at(b.cape3).distanceTo(tip) > .05);
    for (let i = 1; i <= fps; i++) actor.pose({
      ...idle, t: 3 + i / fps, speed: 36, grounded: false, flying: true, vy: 6,
    });
    assert.ok(b.cape0.rotation.x < -.35 && b.cape1.rotation.x < -.35);
    actor.group.updateMatrixWorld(true);
    for (let i = 0; i < position.count; i += 29)
      assert.ok(Number.isFinite(actor.mesh.getVertexPosition(i, new Vector3()).length()));
    actor.dispose();
  }
  assert.ok(poses[0].distanceTo(poses[2]) < .06);
  regular.dispose();
  material.dispose();
  body.dispose();
});
