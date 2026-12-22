import assert from "node:assert/strict";
import { test } from "node:test";
import { Pace, SCALES } from "./pace.ts";

/** Roda `secs` segundos de um aparelho cujo quadro custa `cost(step, lean)`. */
function play(cost: (step: number, lean: boolean) => number, secs = 60) {
  const p = new Pace();
  for (let t = 0; t < secs; ) {
    // Tela de 60 Hz: o quadro espera o próximo sinal.
    const dt = Math.max(1, Math.ceil(cost(p.load.step, p.load.lean) * 60 - 1e-6)) / 60;
    p.feed(dt);
    t += dt;
  }
  return p.load;
}

test("aparelho folgado fica com tudo", () => {
  assert.deepEqual(play(() => 0.01), { step: 0, lean: false });
});

test("navegador preso em 30 quadros não perde qualidade", () => {
  assert.deepEqual(play(() => 1 / 30), { step: 0, lean: false });
});

test("lento por resolução: baixa só o necessário", () => {
  const load = play((step) => 0.021 * SCALES[step] ** 2, 60);
  assert.equal(load.lean, false);
  assert.ok(load.step >= 1 && load.step <= 2, `degrau ${load.step}`);
});

test("lento por alcance: devolve a resolução e corta o alcance", () => {
  assert.deepEqual(play((_, lean) => (lean ? 0.015 : 0.03), 30), { step: 0, lean: true });
});
