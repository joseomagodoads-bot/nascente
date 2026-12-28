import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { DataTexture, Mesh, PerspectiveCamera, Scene, ShaderMaterial } from "three";
import { TempestWeather } from "./tempest-weather.ts";
import { FlightSky } from "./flight-sky.ts";

const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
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

const { Atmosphere } = await import("./atmosphere.ts");
const dry = { rain: 0, storm: 0, blood: 0, flash: 0 };
const storm = { ...dry, rain: 1, storm: 1 };
const lightning = { ...storm, flash: 1 };

function setup() {
  const scene = new Scene();
  const air = new Atmosphere(scene, 0);
  const noise = new DataTexture();
  air.sky.uNoise.value = noise;
  const baseSize = scene.children.length;
  const weather = new TempestWeather(scene, air);
  const camera = new PerspectiveCamera(52, 16 / 9, .12, 760);
  camera.position.set(512, 64, 615);
  let probes = 0;
  const roof = (x: number) => { probes++; return x < 512; };
  const mesh = (name: string) => {
    const m = scene.getObjectByName(name);
    assert.ok(m instanceof Mesh && m.material instanceof ShaderMaterial);
    return m;
  };
  const rain = mesh("Chuva"), banks = mesh("Bancos de tempestade"), arc = mesh("Relâmpago");
  function draw(t: number, sky = dry, low = false, steady = false, cave = 0, sea = false) {
    const p = camera.position;
    air.update(0, t, "floresta", p, p.x, p.y, p.z, !!cave || sea, cave, 400, sea);
    weather.update(camera, .016, t, sky, low, steady, roof);
  }
  function dispose() {
    weather.dispose();
    assert.equal(scene.children.length, baseSize);
    air.dispose();
    noise.dispose();
  }
  return { scene, air, rain, banks, arc, camera, weather, noise, draw, dispose, probes: () => probes };
}

test("chuva consulta a cobertura ao cruzar uma célula e economiza consultas se o herói está parado", t => {
  const { rain, banks, arc, camera, probes, draw, dispose } = setup();
  t.after(dispose);
  draw(0);
  assert.ok(!rain.visible && !banks.visible && !arc.visible);
  assert.equal(probes(), 0);
  draw(1, storm);
  assert.ok(rain.visible && banks.visible && !arc.visible);
  for (let i = 1; i <= 10; i++) draw(1 + i / 60, storm);
  assert.equal(probes(), 1);
  camera.position.x = 511.9;
  draw(1.18, storm);
  assert.ok(!rain.visible && banks.visible);
  assert.equal(probes(), 2);
  camera.position.set(521, 174, 620);
  draw(2, storm);
  assert.ok(!rain.visible && banks.visible);
  camera.position.y = 285;
  draw(3, lightning);
  assert.ok(!rain.visible && !banks.visible && !arc.visible);
  assert.equal(probes(), 2);
});

test("a névoa e a intensidade solar não acumulam cor e o clarão é opcional", t => {
  const { draw, dispose, air, arc } = setup();
  t.after(dispose);
  draw(0);
  const day = air.sun.intensity, cover = air.sky.uCover.value, fog = air.fog.color.clone();
  draw(1, storm);
  const dark = air.sun.intensity;
  assert.ok(day > dark && cover < air.sky.uCover.value);
  draw(2, lightning, false, true);
  assert.ok(!arc.visible);
  assert.equal(dark, air.sun.intensity);
  draw(3, lightning);
  assert.ok(arc.visible && air.sun.intensity > dark);
  const strike = arc.position.clone();
  const positions = arc.geometry.getAttribute("position");
  assert.ok(positions.array.every(Number.isFinite));
  draw(3.15, { ...storm, flash: .35 });
  assert.ok(strike.equals(arc.position));
  for (let n = 0; n < 50; n++) draw(4 + n / 60, storm);
  draw(5);
  assert.ok(!arc.visible && fog.equals(air.fog.color));
  assert.equal(cover, air.sky.uCover.value);
  assert.equal(day, air.sun.intensity);
});

test("Lua de Sangue cobre a fase nova, tinge o reflexo e acompanha o voo sem mudar o calendário", t => {
  const { draw, dispose, air, scene } = setup();
  const flight = new FlightSky(scene, air.sky);
  t.after(() => { flight.dispose(); dispose(); });
  air.day = 4;
  air.hour = 19.5;
  draw(5, { ...storm, blood: 1 });
  assert.equal(air.sky.uMoon.value, .5);
  assert.equal(air.sky.uBlood?.value, 1);
  assert.ok(air.sky.uAirLow.value.r > air.sky.uAirLow.value.b);
  assert.ok(air.sky.uSunGlow.value.r > 2 * air.sky.uSunGlow.value.b);
  const orbit = scene.getObjectByName("Alta atmosfera de Valdória");
  assert.ok(orbit instanceof Mesh);
  assert.equal(orbit.material.uniforms.uBlood, air.sky.uBlood);
  draw(6);
  assert.equal(air.sky.uMoon.value, .5);
  assert.equal(air.sky.uBlood?.value, 0);
  air.hour = 12;
  draw(7, { ...dry, blood: 1 });
  assert.equal(air.sky.uBlood?.value, 0);
});

test("sem raios, chuva ou névoa de tempestade em cavernas e sob a água", t => {
  const { draw, air, arc, banks, rain, dispose } = setup();
  t.after(dispose);
  for (const depth of [0, 1, 3]) {
    draw(1, dry, false, false, depth, !depth);
    const dark = air.sun.intensity;
    draw(2, lightning, false, false, depth, !depth);
    assert.ok(!arc.visible && !banks.visible && !rain.visible);
    assert.equal(air.sun.intensity, dark);
  }
});

test("modo leve usa menos gotas e bancos, reutiliza malhas e preserva o ruído do terreno", () => {
  const { draw, scene, rain, banks, arc, weather, air, noise } = setup();
  const count = scene.children.length;
  assert.equal(banks.material.uniforms.uNoise, air.sky.uNoise);
  draw(0, lightning);
  const drops = rain.geometry.drawRange.count, clouds = banks.geometry.drawRange.count;
  draw(1, lightning, true);
  assert.ok(rain.geometry.drawRange.count < drops / 2 && banks.geometry.drawRange.count < clouds);
  assert.equal(scene.children.length, count);
  let disposed = 0;
  for (const obj of [rain, banks, arc]) {
    assert.equal(obj.material.depthWrite, false);
    assert.equal(obj.material.depthTest, true);
    assert.equal(obj.material.forceSinglePass, true);
    obj.geometry.addEventListener("dispose", () => disposed++);
    obj.material.addEventListener("dispose", () => disposed++);
  }
  const fail = () => assert.fail("a textura de nuvens é do terreno");
  noise.addEventListener("dispose", fail);
  weather.dispose();
  assert.equal(scene.children.length, count - 3);
  assert.equal(disposed, 6);
  noise.removeEventListener("dispose", fail);
  noise.dispose();
  air.dispose();
});
