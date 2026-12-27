import assert from "node:assert/strict";
import { test } from "node:test";
import { CLASSES, SOUL_DOMS, type Act, type Dom } from "./classes.ts";
import { hasClip } from "./clips.ts";

const doms = [...CLASSES.flatMap((c) => c.skills), ...SOUL_DOMS];

/** Tudo que um dom solta, com o que vem depois de cada golpe. */
function flat(acts: Act[]): Act[] {
  return acts.flatMap((a) => [a, ...flat(a.then ?? []), ...(a.pick ?? []).flatMap((p) => flat(p.acts))]);
}
const shape = (d: Dom) =>
  [d.acts, ...(d.next ?? []).map((n) => n.acts)]
    .map((list) => flat(list).map((a) => [a.k, a.shape, a.back && "volta", a.fuse && "pavio", a.jump && "pula", a.up && "sobe", a.home && "caça"].filter(Boolean).join(":")).join("+"))
    .join(" > ");

function repeated(items: [string, string][]) {
  const seen = new Map<string, string>();
  const out: string[] = [];
  for (const [who, what] of items) {
    if (seen.has(what)) out.push(`${seen.get(what)} = ${who}: ${what}`);
    seen.set(what, who);
  }
  return out;
}

test("toda animação citada existe", () => {
  const ids = [
    ...CLASSES.flatMap((c) => c.basic.clips),
    ...doms.flatMap((d) => [d.clip, ...(d.next ?? []).map((n) => n.clip), ...flat(d.acts).flatMap((a) => (a.clip ? [a.clip] : []))]),
  ];
  assert.deepEqual(ids.filter((id) => !hasClip(id)), []);
});

test("nenhum dom repete a mecânica de outro", () => {
  // A ult é um roteiro inteiro por classe: quem confere se ela é única é `ultimates.test.ts`.
  assert.deepEqual(repeated(doms.filter((d) => !flat(d.acts).some((a) => a.k === "rite")).map((d) => [d.id, shape(d)])), []);
});

test("nenhum dom de classe repete a animação de outro", () => {
  assert.deepEqual(repeated(doms.map((d) => [d.id, d.clip])), []);
});

test("arma gasta fôlego, magia gasta mana", () => {
  for (const c of CLASSES) {
    const stam = Math.max(...c.basic.stam);
    // Um ou outro, nunca os dois. O hemomante paga com sangue, só nos dons.
    assert.ok(!(stam > 0 && c.basic.mana), `${c.id} paga duas vezes`);
    if (c.school === "force") assert.ok(stam > 0, `${c.id} bate de graça`);
    if (c.role === "Magia") assert.equal(stam, 0, `${c.id} gasta fôlego para conjurar`);
    for (const d of c.skills) assert.ok(d.cost > 0, `${d.id} sai de graça`);
  }
  const of = (id: string) => CLASSES.find((c) => c.id === id)!;
  assert.ok(of("guerreiro").stam > of("arcanista").stam * 2);
  assert.ok(of("arcanista").res.pool > of("guerreiro").res.pool * 2);
});

test("golpe contínuo cabe na animação", () => {
  const late = doms.flatMap((d) =>
    [{ dur: d.dur, acts: d.acts }, ...(d.next ?? [])].flatMap((s) =>
      s.acts.filter((a) => ["breath", "ray", "whirl", "leech"].includes(a.k) && a.at * s.dur + (a.t ?? 1) > s.dur + 0.05).map(() => d.id),
    ),
  );
  assert.deepEqual(late, []);
});
