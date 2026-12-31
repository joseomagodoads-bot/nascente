import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import * as THREE from "three";
import { brokenCell, eventTime, fractureData, FractureClock } from "./fracture.ts";
import { makeInterference } from "./sound/interference.ts";

registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, import.meta.url).href, context);
    if (spec === "./blocks" || spec === "./fracture-shader") return next(spec + ".ts", context);
    return next(spec, context);
  },
});
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value: true, configurable: true });
const { World } = await import("./world.ts");
const { meshChunk } = await import("./mesher.ts");
const { looseTriangles, peelMaterial } = await import("./fracture-peel.ts");
const { visitUnderFlight, isUnderFlight, isCityVisit, writeSave, saveSeen, loadSeen } = await import("./save.ts");

test("metade das células em cada região, inclusive em cavernas e coordenadas negativas", () => {
  for (const seed of [0, 234567, 2147483647, -72]) {
    for (let gx = -4; gx < 4; gx++)
      for (let gy = -2; gy < 5; gy++)
        for (let gz = -4; gz < 4; gz++) {
          let n = 0;
          for (let dx = 0; dx < 8; dx++)
            for (let dy = 0; dy < 4; dy++)
              for (let dz = 0; dz < 8; dz++) if (brokenCell(gx * 8 + dx, gy * 4 + dy, gz * 8 + dz, seed)) n++;
          assert.equal(n, 128);
        }
  }
});

test("cânion da visita conserva as faces, as diagonais e os índices da colisão", () => {
  const w = new World(234567, true, true, true, true);
  let total = 0,
    broken = 0,
    reused = 0;
  const tiles = new Map<string, number>();
  for (let cx = 51; cx <= 53; cx++)
    for (let cz = 3; cz <= 4; cz++) {
      const m = meshChunk(w, w.chunk(cx, cz)).solid!;
      assert.ok(m);
      const idx = m.idx.slice(),
        pos = m.pos.slice();
      const data = fractureData(m, w.seed);
      assert.deepEqual(data, fractureData(m, w.seed));
      for (let v = 0; v < data.length; v += 16) {
        const p = (v / 4) * 3;
        const center = [0, 1, 2].map((k) => Math.floor((pos[p + k] + pos[p + 6 + k] - m.nrm[v + k] / 127) / 2));
        const key = [m.at[0] + center[0], center[1], m.at[1] + center[2]].join(",");
        if (tiles.has(key)) {
          assert.equal(tiles.get(key), data[v]);
          reused++;
        }
        tiles.set(key, data[v]);
        total++;
        if (data[v]) {
          broken++;
          assert.equal(data[v + 3] === 0, idx[(v / 16) * 6] === v / 4);
        }
        for (let j = 1; j < 4; j++) for (let k = 0; k < 4; k++) assert.equal(data[v + k], data[v + j * 4 + k]);
      }
      const terrain = new THREE.Mesh(new THREE.BufferGeometry());
      terrain.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      terrain.geometry.setAttribute("normal", new THREE.BufferAttribute(m.nrm, 4, true));
      terrain.geometry.setAttribute("aFault", new THREE.BufferAttribute(data, 4, true));
      const mat = peelMaterial({ value: new THREE.Vector4() });
      looseTriangles(terrain, m, data, mat);
      assert.equal(terrain.children.length, 1);
      const peel = (terrain.children[0] as THREE.Mesh).geometry;
      assert.equal(peel.getAttribute("position"), terrain.geometry.getAttribute("position"));
      for (const i of peel.index!.array) assert.ok(data[i * 4] && i < pos.length / 3);
      let disposed = false;
      peel.addEventListener("dispose", () => {
        disposed = true;
      });
      terrain.geometry.dispose();
      mat.dispose();
      assert.ok(disposed);
      assert.deepEqual(idx, m.idx);
      assert.deepEqual(pos, m.pos);
    }
  assert.ok(reused > 500);
  assert.ok(broken / total > 0.4 && broken / total < 0.6);
  console.log(`Cânion: ${broken} de ${total} faces na máscara, ${tiles.size} blocos expostos`);
});

test("cada estalo sincroniza uma única vez e para com a redução de movimento", () => {
  const clock = new FractureClock(),
    out = new THREE.Vector4(),
    seed = 234567;
  for (let i = 0; i < 150; i++) {
    const t = eventTime(i, seed);
    assert.ok(eventTime(i + 1, seed) - t > 3);
    assert.equal(clock.sample(t - 0.01, seed, false, out), undefined);
    assert.equal(out.y, 0);
    assert.equal(typeof clock.sample(t + 0.01, seed, false, out), "number");
    assert.ok(out.y > 0.9);
    assert.equal(clock.sample(t + 0.01, seed, false, out), undefined);
    assert.equal(clock.sample(t + 0.05, seed, true, out), undefined);
    assert.equal(out.x + out.y + out.w, 0);
    assert.equal(clock.sample(t + 0.61, seed, false, out), undefined);
    assert.equal(out.y, 0);
  }
  assert.equal(new FractureClock().sample(eventTime(0, seed), seed, true, out), undefined);
  const wave = makeInterference();
  assert.equal(wave.length, 5520);
  assert.deepEqual(makeInterference(), wave);
  assert.ok(Math.max(...wave) > 0.04 && Math.max(...wave.map(Math.abs)) < 0.13);
  assert.ok(wave.slice(1100, 1650).every((n) => n === 0));
});

test("voo de teste inicia no ar, é temporário e preserva a campanha", () => {
  const s = visitUnderFlight();
  assert.ok(isUnderFlight(s) && !isCityVisit(s) && s.inFlight && s.under?.on);
  assert.equal(isUnderFlight(structuredClone(s)), false);
  const w = new World(s.seed, true, true, true, true);
  for (let i = -9; i <= 33; i++)
    assert.ok(w.heightAt(Math.floor(s.x - i * Math.sin(s.cam)), Math.floor(s.z - i * Math.cos(s.cam))) < s.y);
  assert.equal(writeSave(s), true);
  assert.equal(saveSeen(s.seed, new Set([123]), s), true);
  assert.deepEqual(loadSeen(s.seed, s), []);
});
