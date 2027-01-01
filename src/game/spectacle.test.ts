import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Scene, type InstancedBufferGeometry, type InterleavedBufferAttribute, type Mesh } from "three";

registerHooks({
  resolve: (spec, context, next) => {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, import.meta.url).href, context);
    try {
      return next(spec, context);
    } catch (e) {
      if (!spec.startsWith(".")) throw e;
      return next(`${spec}.ts`, context);
    }
  },
});
const { Spectacle, palette } = await import("./spectacle.ts");
const { STYLE, originOf, perform, ultCues, windup } = await import("./signatures.ts");
const { BossShow, bossLooks } = await import("./boss-show.ts");
const { CLASSES, legendOf } = await import("./classes.ts");
const { Stage } = await import("./legend-stage.ts");
const { LegendInk } = await import("./legend-ink.ts");
const { BOSS_BY_KIND } = await import("./bestiary.ts");
const { MONSTERS, hunts, regions } = await import("./hunts/rules.ts");

const at = { x: 0, y: 0, z: 0 };
const drawn = (scene: Scene) => scene.children.reduce((n, o) => {
  const mesh = o as Mesh;
  return n + (mesh.visible && mesh.isMesh ? (mesh.geometry as InstancedBufferGeometry).instanceCount || 0 : 0);
}, 0);

test("o quadro de impacto nunca pisca em sequência e some com movimento reduzido", () => {
  const s = new Spectacle(new Scene());
  const pal = palette(0xff5020);
  assert.equal(s.impact(at, pal), true);
  assert.ok(s.blow.t < 0.13);
  for (let t = 0; t < 1.1; t += 0.1) {
    s.update(0.1);
    assert.equal(s.impact(at, pal), false);
  }
  s.update(0.3);
  assert.equal(s.impact(at, pal), true);
  s.update(2);
  s.calm = true;
  assert.equal(s.impact(at, pal), false);
  s.dispose();
});

test("toda classe tem estilo e toda ult tem cena própria presa a um golpe que existe", () => {
  for (const c of CLASSES) {
    assert.ok(STYLE[c.id], c.id);
    const ult = c.skills[2];
    // A coreografia atual desenha o contato em dois lotes 3D. A tabela
    // ultCues só se aplica a poderes antigos, compostos de vários atos.
    if (ult.acts[0]?.k.startsWith("legend:")) {
      const effect = legendOf(c.id);
      const scene = new Scene(), ink = new LegendInk(scene);
      assert.equal(originOf(ult.acts[0])?.cls, c.id);
      assert.equal(originOf(ult.acts[0])?.ult, true);
      for (const low of [true, false]) {
        const stage = Stage.preview(effect, c.hue, .2);
        stage.advance(effect.discharge[0]);
        ink.render(stage, low);
        assert.ok(scene.children.some(m => m.visible && (m as Mesh).geometry.drawRange.count > 0), ult.id);
        stage.advance(effect.duration);
        ink.render(stage, low);
        assert.ok(scene.children.every(m => !m.visible), ult.id);
      }
      ink.dispose();
      assert.equal(scene.children.length, 0);
      continue;
    }
    const cues = ultCues[ult.id];
    assert.ok(cues, ult.id);
    const paths = new Set<string>();
    let falls = false;
    const walk = (acts: typeof ult.acts | undefined) => acts?.forEach((a) => {
      const o = originOf(a);
      assert.ok(o?.ult, ult.id);
      paths.add(o.path);
      falls ||= a.k === "meteor";
      walk(a.then);
      a.pick?.forEach((p) => walk(p.acts));
    });
    walk(ult.acts);
    ult.next?.forEach((n) => walk(n.acts));
    for (const key of Object.keys(cues)) if (key !== "land") assert.ok(paths.has(key), `${ult.id} aponta para o golpe ${key}, que não existe`);
    if (cues.land) assert.ok(falls, `${ult.id} espera algo cair`);
  }
});

test("todo dom desenha alguma coisa, e a cena se esvazia sozinha", () => {
  const scene = new Scene();
  const s = new Spectacle(scene);
  s.giants.titan = (() => undefined) as never;
  for (const c of CLASSES) for (const [i, dom] of c.skills.entries()) {
    s.clear();
    windup(s, c.id, i === 2, dom.dur, 0, 0, 0);
    for (const a of dom.acts) perform(s, a, { x: 0, y: 0, z: 0, cx: 0, cy: 0, cz: -5, r: a.r ?? 3, yaw: 0, hue: c.hue, hero: {} as never });
    s.update(0.02);
    assert.ok(drawn(scene) > 10, dom.id);
  }
  for (let t = 0; t < 12; t += 0.1) s.update(0.1);
  assert.equal(drawn(scene), 0);
  assert.equal(s.heat, 0);
  s.dispose();
  assert.equal(scene.children.length, 0);
});

test("nenhum chefe, secreto ou caçador ficou sem cena própria", () => {
  const kinds = Object.keys(BOSS_BY_KIND);
  for (const k of [...kinds, ...regions.map((r) => hunts[r].kind)]) assert.ok(bossLooks[k], k);
  assert.ok(MONSTERS[hunts[regions[0]].kind]);
});

test("chuva de vinte áreas não estoura vinte vezes inteira", () => {
  const load = (n: number) => {
    const scene = new Scene();
    const show = new BossShow(new Spectacle(scene));
    const m = { kind: "bossVulcao", boss: {}, def: { el: "fogo", biome: "vulcao" }, scale: 2.4, crown: 2, alt: 0, act: null } as never;
    for (let i = 0; i < n; i++) show.land(m, { shape: 0, x: i, y: 0, z: 0, yaw: 0, r: 2, arc: 1, w: 1, el: "fogo", show: 1, ahead: 0 } as never);
    show.s.update(0.01);
    return drawn(scene);
  };
  assert.ok(load(20) < load(1) * 10);
});

test("o que nasce durante o quadro de impacto ainda sobe para a placa", () => {
  const scene = new Scene();
  const s = new Spectacle(scene);
  const spikes = scene.children[0] as Mesh;
  const buf = (spikes.geometry.getAttribute("i0") as InterleavedBufferAttribute).data;
  s.spikes(0, 0, 0, palette(0xff0000), { n: 5, dur: 1 });
  s.update(0.01);
  // Nenhum envio aconteceu entre os dois quadros.
  s.spikes(0, 0, 0, palette(0xff0000), { n: 5, dur: 1 });
  s.update(0.01);
  assert.ok(buf.updateRanges.some((r) => r.start === 0));
  assert.equal(Math.max(...buf.updateRanges.map((r) => r.start + r.count)), 10 * 16);
});
