import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import test from "node:test";

// O motor usa enums e propriedades de construtor. Transformar os módulos do jogo
// mantém a suíte executável pelo mesmo "node --test" usado nas regras puras.
const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith("?url&inline") || spec.endsWith("?worker&inline"))
      return { shortCircuit: true, url: "data:text/javascript,export default null" };
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, base).href, context);
    if (context.parentURL?.startsWith(base.href) && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), {
      mode: "transform",
      sourceUrl: url,
    });
    return { shortCircuit: true, format: "module", source };
  },
});
const { CLASSES } = await import("./classes.ts");
const { BEARDS, CAPES, HAIR_STYLES, MANE_STYLES } = await import("./looks.ts");
const { RACES } = await import("./races.ts");
const { decodePiece } = await import("./regalia.ts");

const dir = new URL("./regalia/", import.meta.url);
const names = readdirSync(dir).filter((f) => f.endsWith(".nrg")).map((f) => f.slice(0, -4));
const load = (name: string) => {
  const b = readFileSync(new URL(name + ".nrg", dir));
  return decodePiece(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};

test("toda escolha da criação tem peça modelada", () => {
  const want = [
    ...CLASSES.map((c) => "classe-" + c.id),
    ...RACES.map((r) => "raca-" + r.id),
    ...HAIR_STYLES.map((_, i) => "cabelo-" + i),
    ...["leaf", "feather", "fin", "spikes"].flatMap((m) => MANE_STYLES.map((_, i) => `crina-${m}-${i}`)),
    ...BEARDS.slice(1).map((_, i) => "barba-" + (i + 1)),
    ...CAPES.slice(1).map((_, i) => "capa-" + (i + 1)),
    "diadema",
  ];
  assert.deepEqual([...names].sort(), want.sort());
});

test("as peças têm malha válida, pesos completos e tamanho de celular", () => {
  const shapes = new Set<string>();
  for (const name of names) {
    const p = load(name);
    const n = p.slot.length;
    assert(p.position.every((v) => Number.isFinite(v) && Math.abs(v) < 3), name);
    assert(p.index.every((i) => i < n), name);
    assert(p.joint.every((b) => b < 32), name);
    for (let i = 0; i < n; i++) {
      const w = p.weight[i * 4] + p.weight[i * 4 + 1] + p.weight[i * 4 + 2] + p.weight[i * 4 + 3];
      assert(Math.abs(w - 255) <= 4, `${name}: peso ${w}`);
    }
    const tris = p.index.length / 3;
    assert(tris < 36000, `${name}: ${tris} triângulos`);
    shapes.add(n + ":" + tris + ":" + p.position[0]);
  }
  assert.equal(shapes.size, names.length, "peça repetida entre escolhas");
});
