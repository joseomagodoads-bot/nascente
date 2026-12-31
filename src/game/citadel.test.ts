import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import * as THREE from "three";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value: true, configurable: true });
const { SITES, CITY_WALL } = await import("./structures.ts");
const { MAX_Y, World } = await import("./world.ts");
const { KEEP_WALL } = await import("./citadel.ts");
const { M } = await import("./blocks.ts");
const { CityTrim } = await import("./city-trim.ts");
const { saveSeen, loadSeen, visitCity, writeSave, isCityVisit, isEclipseTrial } = await import("./save.ts");
const { countOf } = await import("./gear.ts");
const city = SITES[0];

test("quatro pontes e portões com chão, passagem e folga para montar a guarda", () => {
  const w = new World(5, true, true, true);
  function passage(dx: number, dz: number) {
    const x = city.x + dx, z = city.z + dz;
    assert.ok(w.solid(x, city.y, z), "sem chão em " + [dx, dz]);
    for (let h = 1; h <= 4; h++) assert.ok(!w.solid(x, city.y + h, z), "vão bloqueado em " + [dx, h, dz]);
  }
  for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) {
    for (let d = CITY_WALL - 7; d <= CITY_WALL + 13; d++) {
      passage(s * d, i);
      passage(i, s * d);
    }
  }
  for (let i = -3; i <= 3; i++) for (let z = KEEP_WALL - 4; z <= KEEP_WALL + 7; z++) passage(i, z);
});

test("escadas para as muralhas e para a galeria com altura para subir e descer", () => {
  const w = new World(17);
  function walk(dx: number, dy: number, dz: number) {
    const x = city.x + dx, y = city.y + dy, z = city.z + dz;
    assert.ok(w.solid(x, y, z), "piso em " + [dx, dy, dz]);
    for (let i = 1; i <= 3; i++) assert.ok(!w.solid(x, y + i, z), "teto em " + [dx, dy + i, dz]);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 12; i++) for (const x of [21, 22]) walk(s * x, i, 14 - i);
    for (let z = -16; z <= 16; z++) walk(s * 23, 12, z);
  }
  for (let i = 0; i <= 14; i++) for (const x of [10, 11]) walk(x, i, 4 - i);
  for (let x = -11; x <= 11; x++) walk(x, 14, -13);
});

test("a bandeira e o pináculo ficam abaixo do teto do mundo e ligados à torre", () => {
  const w = new World(6, true, true, true);
  assert.ok(city.y + 78 < MAX_Y);
  for (let i = 25; i <= 78; i++) assert.ok(w.solid(city.x, city.y + i, city.z - 7), "falha na torre em " + i);
  assert.equal(w.cell(city.x, city.y + 78, city.z - 7), M.GOLD);
});

test("os cinco portões compartilham ferragens e liberam a malha ao sair", () => {
  const scene = new THREE.Scene();
  const trim = new CityTrim(scene);
  trim.update(-430, 500);
  assert.equal(scene.children.length, 0);
  trim.update(city.x, city.z);
  assert.equal(scene.children.length, 5);
  const meshes = scene.children as THREE.Mesh[];
  assert.equal(new Set(meshes.map(m => m.geometry)).size, 1);
  const geo = meshes[0].geometry;
  for (const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite));
  trim.update(city.x + 400, city.z);
  assert.ok(meshes.every(m => !m.visible));
  let disposed = 0;
  geo.addEventListener("dispose", () => disposed++);
  trim.dispose();
  assert.equal(disposed, 1);
  assert.equal(scene.children.length, 0);
});

test("o atalho de visita não escreve nas chaves da campanha, do treino ou do mapa", () => {
  const save = visitCity(42);
  assert.ok(isCityVisit(save));
  assert.ok(!isEclipseTrial(save));
  assert.ok(!isCityVisit({ ...save }));
  assert.equal(countOf(save, "b:porta"), 2);
  assert.equal(save.y, city.y + 1);
  assert.equal(new World(42).standY(save.x, save.z), save.y);
  assert.ok(writeSave(save));
  assert.ok(saveSeen(42, new Set([10]), save));
  assert.deepEqual(loadSeen(42, save), []);
});
