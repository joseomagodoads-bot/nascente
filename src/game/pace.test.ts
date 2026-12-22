import assert from "node:assert/strict";
import { test } from "node:test";
import { LADDER, Pace } from "./pace.ts";

/** Roda `secs` segundos de um aparelho cujo quadro custa `cost(degrau)`. */
function play(cost: (rung: number) => number, secs = 60, start = 0) {
  const p = new Pace(start);
  for (let t = 0; t < secs; ) {
    // Tela de 60 Hz: o quadro espera o próximo sinal.
    const dt = Math.max(1, Math.ceil(cost(p.rung) * 60 - 1e-6)) / 60;
    p.feed(dt);
    t += dt;
  }
  return p.rung;
}

test("aparelho folgado fica com tudo", () => {
  assert.equal(play(() => 0.01), 0);
});

test("quem começou por baixo e tem folga sobe até o topo", () => {
  assert.equal(play(() => 0.01, 150, 6), 0);
});

test("navegador preso em 30 quadros não perde qualidade", () => {
  assert.equal(play(() => 1 / 30, 40), 0);
});

test("lento por imagem: baixa só o necessário", () => {
  const load = (r: number) => 0.022 * LADDER[r].scale ** 2 * (1 - LADDER[r].tier * 0.25);
  const r = play(load, 90);
  assert.ok(load(r) <= 1 / 40 && r <= 3, `degrau ${r}`);
});

test("aparelho muito fraco chega ao degrau jogável em poucos segundos", () => {
  const load = (r: number) => 0.13 * LADDER[r].scale ** 2 * (1 - LADDER[r].tier * 0.27);
  const r = play(load, 14);
  assert.ok(r >= 5, `degrau ${r}`);
});
