import assert from "node:assert/strict";
import { test } from "node:test";
import { LADDER, Pace } from "./pace.ts";
import { autoQuality, drawsOnCpu, sceneDensity, tierOf } from "./quality.ts";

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

test("perdas frequentes de quadro acionam o ajuste, picos isolados não", () => {
  function skips(every: number) {
    const pace = new Pace(4);
    pace.feed(NaN);
    for (let i = 0; i < 360; i++) {
      if (pace.feed(i % every === 0 ? 1 / 20 : 1 / 60)) break;
    }
    return pace.rung;
  }
  assert.ok(skips(3) > 4);
  assert.equal(skips(60), 3);
});

test("celular de poucos recursos evita atlas pesado mesmo com qualidade automática antiga", () => {
  for (const nav of [{ deviceMemory: 4, hardwareConcurrency: 8 }, { hardwareConcurrency: 4 }]) {
    assert.equal(autoQuality(true, -1, nav).rung, 6);
    const { rung, ceiling } = autoQuality(true, 0, nav);
    const pace = new Pace(rung, ceiling);
    assert.equal(ceiling, 4);
    assert.equal(pace.rung, 4);
    for (let i = 0; i < 3600; i++) pace.feed(1 / 60);
    assert.equal(pace.rung, 4);
    assert.equal(autoQuality(true, 7, nav).rung, 7);
  }
});

test("sem dados de memória o toque começa leve, PC e preferências continuam livres", () => {
  assert.deepEqual(autoQuality(true, -1, {}), { rung: 4, ceiling: 0 });
  assert.deepEqual(autoQuality(false, -1, { hardwareConcurrency: 4 }), { rung: 0, ceiling: 0 });
  assert.equal(autoQuality(true, 1, { hardwareConcurrency: 8 }).rung, 1);
  assert.equal(sceneDensity(0, "auto", 2, 1920, 1080, 1), 2);
  for (const pref of ["ultra", "alta", "media", "leve", "minima"] as const) {
    const tier = tierOf(pref);
    assert.equal(sceneDensity(tier, pref, 3, 1366, 1024, 0.6, true),
      sceneDensity(tier, pref, 3, 1366, 1024, 1, false));
  }
});

test("cada redução de escala diminui os pixels mesmo em tablets de alta densidade", () => {
  for (const [w, h] of [[360, 780], [844, 390], [1366, 1024]]) {
    const pixels = LADDER.map(({ tier, scale }) => {
      const ratio = sceneDensity(tier, "auto", 3, w, h, scale, true);
      assert.equal(sceneDensity(tier, "auto", 3, h, w, scale, true), ratio);
      return Math.floor(ratio * w) * Math.floor(ratio * h);
    });
    assert.ok(pixels[0] <= 1600000);
    assert.ok(pixels[7] <= 163200);
    for (let i = 0; i < pixels.length; i += 2) assert.ok(pixels[i + 1] < pixels[i]);
  }
});

test("consulta de GPU mantém o contexto do jogo mesmo com a identificação protegida", () => {
  const context = {
    getExtension() { return null; },
    getParameter() { return "ANGLE (SwiftShader)"; },
  };
  assert.equal(drawsOnCpu(context as unknown as WebGLRenderingContext), true);
  context.getExtension = () => { throw new Error("Extensão indisponível"); };
  assert.equal(drawsOnCpu(context as unknown as WebGLRenderingContext), false);
});
