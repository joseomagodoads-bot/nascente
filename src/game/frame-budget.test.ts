import { test } from "node:test";
import assert from "node:assert/strict";
import { FrameBudget as Budget } from "./frame-budget.ts";
const adapt = (quality = "ultra", fluid = true, touch = false, software = false) => {
  const b = new Budget();
  b.configure(quality, fluid, touch, software);
  return b;
};
function play(b: Budget, seconds: number, dt: number) {
  let count = 0;
  for (let i = 0; i < Math.round(seconds / dt); i++) count += +b.sample(dt);
  return count;
}
test("a 1080p o Ultra não força 1,5x por eixo. A interface é independente", () => {
  const b = adapt();
  assert.equal(b.density(1.5, 1920, 1080, 1), 1);
  assert.equal(b.shadowSize(4096), 3072);
  assert.equal(b.shadowSize(2048), 2048);
});
test("a qualidade original pode ser reativada e o modo Auto não sofre ajuste duplo", () => {
  for (const mode of ["auto", "leve", "media", "minima", "alta", "ultra"]) {
    const b = adapt(mode, !["alta", "ultra"].includes(mode));
    assert.equal(b.density(1.5, 2160, 3840, 2), 1.5);
    assert.equal(play(b, 20, 0.064), 0);
    assert.equal(b.shadowSize(4096), 4096);
    assert.equal(b.shadow(true, 1, 0, false, false, { x: 0, y: 0, z: 0 }), true);
    assert.equal(b.shadow(false, 1, 0, false, false, { x: 0, y: 0, z: 0 }), false);
  }
});
test("rotação e alta densidade no celular respeitam o limite da cena", () => {
  for (const q of ["alta", "ultra"]) {
    const b = adapt(q, true, true),
      x = b.density(2, 1280, 720, 3),
      y = b.density(2, 720, 1280, 3);
    assert.equal(x, y);
    assert.ok(1280 * 720 * x * y <= (q === "alta" ? 1280000 : 1620000) + 0.01);
    assert.equal(b.shadowSize(4096), q === "alta" ? 1536 : 2048);
  }
});
test("queda persistente reduz resolução, recuperação gradual a restaura", () => {
  const b = adapt("alta");
  assert.equal(play(b, 20, 1 / 16), 2);
  assert.equal(b.level, 3);
  assert.equal(b.density(1, 1920, 1080, 1), 0.72);
  assert.equal(play(b, 3, 1 / 60), 0);
  assert.equal(play(b, 50, 1 / 60), 3);
  assert.equal(b.level, 0);
});
test("30 Hz estáveis e travadas avulsas não encadeiam cortes", () => {
  const b = adapt();
  assert.equal(play(b, 25, 1 / 30), 0);
  for (let i = 0; i < 900; i++) assert.equal(b.sample(i % 55 === 0 ? 0.12 : 1 / 60), false);
  for (const dt of [0, -1, NaN, Infinity, 2]) assert.equal(b.sample(dt), false);
  assert.equal(b.level, 0);
});
test("pausar ou trocar a preferência elimina amostras antigas", () => {
  const b = adapt();
  play(b, 2.6, 1 / 20);
  b.pause();
  assert.equal(play(b, 1 / 2, 0.09), 0);
  play(b, 15, 0.09);
  assert.equal(b.level, 3);
  b.configure("alta", true, false, false);
  assert.equal(b.level, 0);
});
test("sem alternância contínua perto do limite", () => {
  const b = adapt();
  let swaps = 0;
  for (let t = 0; t < 60;) {
    const dt = b.level ? 1 / 60 : 1 / 36;
    swaps += +b.sample(dt);
    t += dt;
  }
  assert.ok(swaps <= 5);
});
test("uma construção atualiza a sombra antes do próximo intervalo", () => {
  const b = adapt();
  const sun = { x: 0, y: 0, z: 0 };
  assert.ok(b.shadow(true, 1, 0, false, false, sun));
  assert.ok(!b.shadow(true, 2, 0, false, false, sun));
  assert.ok(b.shadow(true, 3, 0, true, false, sun));
  assert.ok(b.shadow(true, 4, 1, true, false, sun));
  sun.x = 5;
  assert.ok(b.shadow(true, 5, 1, false, false, sun));
  assert.ok(b.shadow(true, 6, 1, false, true, sun));
  assert.equal(b.mirrorInterval, 48);
  b.configure("auto", true, false, false);
  assert.equal(b.mirrorInterval, 0);
});
test("medidor usa quadros por tempo decorrido, sem superestimar intervalos irregulares", () => {
  const b = adapt();
  let fps = 60;
  for (let i = 0; i < 14; i++) fps = b.measure(i % 2 ? 0.08 : 0.02, fps);
  assert.ok(Math.abs(fps - 20) < 0.01);
  b.pause();
  assert.equal(b.frameTime, 0);
});
