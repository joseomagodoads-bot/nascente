import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, DataTexture, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import type { SkyUniforms } from "./atmosphere";
import { Flight, SKY_CEILING, skyHeight } from "./flight.ts";
import { FlightSky } from "./flight-sky.ts";

function setup() {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9, .12, 760);
  const { frame } = new Flight();
  const air: SkyUniforms = {
    uLow: { value: new Color() }, uHigh: { value: new Color() }, uAirLow: { value: new Color() },
    uAirHigh: { value: new Color() }, uDeep: { value: 0 }, uFineSky: { value: 1 }, uTime: { value: 0 },
    uDay: { value: 1 }, uCover: { value: .4 }, uSunDir: { value: new Vector3(.4, .8, .3) },
    uSunGlow: { value: new Color() }, uMoon: { value: -1 }, uLamp: { value: .8 },
    uTwilight: { value: new Vector4() }, uFirmament: { value: new Vector2() }, uRidge: { value: new Vector2() },
    uNoise: { value: new DataTexture() },
  };
  const sky = new FlightSky(scene, air);
  const mesh = scene.children[0];
  assert.ok(mesh instanceof Mesh && mesh.material instanceof ShaderMaterial);
  function move(y: number) {
    camera.position.set(512, y + 4, 600);
    frame.altitude = skyHeight(y);
    sky.update(camera, frame, 1 / 60);
  }
  return { scene, sky, frame, air, camera, mesh, move };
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
