import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, DataTexture, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import type { SkyUniforms } from "./atmosphere";
import { Flight, ORBIT_Y, SKY_CEILING, skyHeight } from "./flight.ts";
import { FlightSky } from "./flight-sky.ts";

function setup() {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9, .12, 760);
  const { frame } = new Flight();
  const air: SkyUniforms = {
    uLow: { value: new Color() }, uHigh: { value: new Color() }, uAirLow: { value: new Color() },
    uAirHigh: { value: new Color() }, uDeep: { value: 0 }, uFineSky: { value: 1 }, uTime: { value: 0 },
    uDay: { value: 1 }, uCover: { value: .4 }, uSunDir: { value: new Vector3(.4, .8, .3).normalize() },
    uSunGlow: { value: new Color() }, uMoon: { value: -1 }, uLamp: { value: .8 }, uBlood: { value: 0 },
    uTwilight: { value: new Vector4() }, uFirmament: { value: new Vector2() }, uRidge: { value: new Vector2() },
    uNoise: { value: new DataTexture() },
  };
  const clock = { day: 0, hour: 12 };
  const sky = new FlightSky(scene, air, clock);
  const mesh = scene.children[0];
  assert.ok(mesh instanceof Mesh && mesh.material instanceof ShaderMaterial);
  function move(y: number) {
    camera.position.set(512, y + 4, 600);
    frame.altitude = skyHeight(y);
    sky.update(camera, frame, 1 / 60);
  }
  return { scene, sky, frame, air, camera, mesh, move, clock };
}

test("a alta atmosfera usa uma única malha, preserva a visão das ilhas e recolhe no retorno ao chão", () => {
  const { mesh, camera, sky, scene, move, frame } = setup();
  const { uniforms } = mesh.material;
  assert.equal(mesh.visible, false);
  for (const y of [64, 102, 125]) {
    move(y);
    assert.equal(mesh.visible, false);
  }
  assert.equal(mesh.geometry.index.count, 6);
  assert.equal(mesh.material.depthTest, true);
  assert.equal(mesh.material.depthWrite, false);
  assert.ok(mesh.renderOrder > 8);
  frame.active = true;
  for (let y = 141; y <= SKY_CEILING; y++) {
    move(y);
    assert.equal(mesh.visible, true);
    assert.ok(mesh.position.equals(camera.position));
    assert.ok(uniforms.uDepth.value > 70 && uniforms.uDepth.value < camera.far);
    assert.equal(uniforms.uHeight.value, skyHeight(y));
  }
  assert.equal(uniforms.uHeight.value, 1);
  frame.active = false;
  move(64);
  assert.equal(mesh.visible, false);
  assert.equal(scene.children.length, 1);
  sky.dispose();
  assert.equal(scene.children.length, 0);
});

test("o planeta encolhe depois da órbita e volta na reentrada, sem arrastar o Sol e a Lua", t => {
  const { move, mesh, camera, frame, sky, air } = setup();
  t.after(() => sky.dispose());
  const u = mesh.material.uniforms;
  move(284);
  const radius = u.uRadius.value;
  const sun = u.uSolar.value.clone(), moon = u.uLunar.value.clone();
  assert.ok(radius > .35 && radius < .37);
  assert.ok(sun.y > .7 && moon.y < -.7);
  assert.equal(air.uMoon.value, -1, "a Lua também aparece em órbita durante o dia");
  frame.low = true;
  move(1536);
  camera.position.x += 500;
  camera.position.z -= 300;
  camera.rotateY(2.7);
  sky.update(camera, frame, 1/30);
  assert.ok(u.uRadius.value > .11 && u.uRadius.value < .13);
  assert.ok(u.uDepth.value > 600 && u.uDepth.value < camera.far);
  assert.ok(sun.equals(u.uSolar.value) && moon.equals(u.uLunar.value));
  move(284);
  assert.equal(u.uRadius.value, radius);
  move(142);
  assert.ok(u.uSolar.value.distanceTo(air.uSunDir.value) < 1e-6);
});

test("a Lua conserva o ciclo de oito noites, sem saltar à meia-noite ou ao meio-dia", t => {
  const { move, mesh, sky, clock, air } = setup();
  t.after(() => sky.dispose());
  const u = mesh.material.uniforms;
  assert.equal(u.uBlood, air.uBlood);
  clock.hour = 23.999;
  for (let day = 0; day < 8; day++) {
    clock.day = day;
    air.uMoon.value = day / 8;
    move(142);
    assert.ok(u.uLunar.value.distanceTo(air.uSunDir.value) < 1e-6);
    move(512);
    const sun = u.uSolar.value as Vector3, moon = u.uLunar.value as Vector3;
    assert.ok(Math.abs(sun.length() - 1) < 1e-6 && Math.abs(moon.length() - 1) < 1e-6);
    assert.ok(sun.angleTo(moon) > .15, "os discos não se sobrepõem na lua nova");
    const lit = (1 - sun.dot(moon)) / 2;
    assert.ok(Math.abs(lit - (.5 + .5 * Math.cos(day * Math.PI / 4))) < .05);
  }
  for (const hour of [0, 12]) {
    clock.day = 3;
    clock.hour = hour ? 11.999 : 23.999;
    air.uMoon.value = hour ? -1 : .375;
    move(900);
    const before = u.uLunar.value.clone();
    if (!hour) clock.day++;
    clock.hour = hour + .001;
    move(900);
    assert.ok(before.angleTo(u.uLunar.value) < .001);
  }
});

test("trocar a luz da superfície no amanhecer não desloca os astros entre as nuvens", t => {
  const { move, mesh, sky, clock, air } = setup();
  t.after(() => sky.dispose());
  const u = mesh.material.uniforms;
  clock.day = 5;
  const sunrise = 6 + Math.asin(-.03) * 12 / Math.PI;
  clock.hour = sunrise - .0001;
  air.uMoon.value = .5;
  air.uSunDir.value.set(-1, .09, .156).normalize();
  move(200);
  const moon = u.uLunar.value.clone(), sun = u.uSolar.value.clone();
  clock.hour = sunrise + .0001;
  air.uMoon.value = -1;
  air.uSunDir.value.set(1, .09, .156).normalize();
  move(200);
  assert.ok(moon.angleTo(u.uLunar.value) < .001 && sun.angleTo(u.uSolar.value) < .001);
});

test("céu em voo compartilha o sol, o vento e o ruído do terreno, inclusive no modo leve", () => {
  const { mesh, frame, air, move, sky } = setup();
  const { uniforms } = mesh.material;
  assert.equal(uniforms.uNoise, air.uNoise);
  assert.equal(uniforms.uSunDir, air.uSunDir);
  assert.equal(uniforms.uHour, air.uTime);
  assert.equal(uniforms.uMoon, air.uMoon);
  frame.low = true;
  move(280);
  assert.equal(uniforms.uLite.value, 1);
  frame.low = false;
  move(280);
  assert.equal(uniforms.uLite.value, 0);
  let releases = 0;
  mesh.material.addEventListener("dispose", () => releases++);
  mesh.geometry.addEventListener("dispose", () => releases++);
  air.uNoise.value!.addEventListener("dispose", () => assert.fail("A textura pertence ao terreno."));
  sky.dispose();
  assert.equal(releases, 2);
});

test("as arraias passam pelas ilhas em uma malha, com menos companheiras no modo leve", async () => {
  const {SkyRays}=await import("./sky-rays.ts");
  const scene=new Scene();
  const guide=new SkyRays(scene);
  assert.equal(scene.children.length,1);
  const fish=scene.children[0];
  assert.ok(fish instanceof Mesh);
  guide.update(512,64,600,0,false);
  const {geometry}=fish;
  assert.equal(fish.visible,true);
  const high=geometry.drawRange.count;
  assert.ok(high===geometry.index.count && high<6000);
  const attr=geometry.getAttribute("position");
  const places=[[512,565,115],[467,544,127],[553,534,142]];
  const near=new Set();
  for(let t=0;t<44;t+=.15){
    guide.update(512,120,560,t,true);
    assert.equal(geometry.drawRange.count,high/2);
    for(let i=0;i<attr.count/2;i++){
      const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      for(const [px,pz,ceiling] of places) {
        if (Math.hypot(x-px,z-pz)<11) {
          near.add(px);
          assert.ok(y>ceiling,"a rota deve contornar as construções");
        }
      }
    }
  }
  assert.equal(near.size,3);
  guide.update(512,240,600,45,false);
  assert.equal(fish.visible,false);
  guide.update(963,64,900,46,false);
  assert.equal(fish.visible,false);
  guide.dispose();
  assert.equal(scene.children.length,0);
});

test("Sol e Lua ficam no campo de visão do PC e do celular durante as oito fases", t => {
  const { move, camera, sky, clock, frame, mesh } = setup();
  t.after(() => sky.dispose());
  for (const [aspect, fov] of [[16/9,36], [16/9,42], [844/390,42], [390/844,50]]) {
    camera.aspect=aspect;
    camera.fov=fov;
    camera.updateProjectionMatrix();
    for (let day=0;day<8;day++) for (let hour=0;hour<24;hour+=.5) {
      Object.assign(clock,{day,hour});
      frame.low = day%2===1;
      move(day%2===1 ? ORBIT_Y : SKY_CEILING);
      for (const body of ["solar","lunar"] as const) {
        const {yaw,pitch} = sky.view(body,.785);
        camera.rotation.set(-pitch,yaw,0,"YXZ");
        camera.updateMatrixWorld();
        const d = mesh.material.uniforms[body==="solar"?"uSolar":"uLunar"].value as Vector3;
        const p = d.clone().multiplyScalar(110).add(camera.position).project(camera);
        assert.ok(Math.abs(p.x)<.01 && p.y>0 && p.y<.65 && p.z<1);
        // O disco inteiro precisa ficar acima do limbo, até na Lua de Sangue.
        const radius = body === "solar" ? .032 : .081;
        assert.ok(Math.acos(-d.y) > Math.asin(mesh.material.uniforms.uRadius.value) + Math.asin(radius));
      }
    }
  }
});
