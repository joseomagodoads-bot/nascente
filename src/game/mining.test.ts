import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(
      spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec,
      context,
    );
  },
});

const { M } = await import("./blocks.ts");
const { BLOCKS, blockIndex } = await import("./content.ts");
const { breakTicks, digPlan, digRate, followSeam, sameDig } = await import("./mining.ts");
const {
  batchLimit,
  countOf,
  emptyGear,
  give,
  makeBatch,
  patchTool,
  readGear,
  RECIPES,
  STACK,
  TOOL_LIFE,
} = await import("./gear.ts");
const pack = () => ({ bag: BLOCKS.map(() => 0), gear: emptyGear() });
const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;

test("quebra depende do material, da ferramenta e da origem do bloco", () => {
  const g = emptyGear();
  assert.equal(digPlan(g, M.STONE).seconds, Infinity);
  assert.equal(digPlan(g, M.STONE, blockIndex("pedra")).seconds, 0.16);
  assert.equal(digPlan(g, M.DIRT).label, "À mão");
  assert.equal(digPlan(g, M.LOG).tool, "machado");
  const bare = digPlan(g, M.SAND).seconds;
  g.tools.pa = 1;
  assert.ok(digPlan(g, M.SAND).seconds < bare);
  g.tools.picareta = 1;
  assert.equal(digPlan(g, M.IRON).seconds, Infinity);
  g.tools.picareta = 2;
  assert.equal(digPlan(g, M.IRON).seconds, 1.1);
  g.tools.picareta = 3;
  assert.ok(digPlan(g, M.IRON).seconds < 1.1);
  assert.equal(digPlan(g, M.BEDROCK).seconds, Infinity);
  g.wear.picareta = TOOL_LIFE[3];
  assert.equal(digPlan(g, M.IRON).seconds, Infinity);
});

test("Maré compensa a imersão mas não um salto, nem uma ferramenta gasta", () => {
  const g = emptyGear();
  g.tools.pa = 2;
  assert.equal(digRate(g, "pa", true, false), 0.2);
  g.charms.pa.mare = 3;
  assert.equal(digRate(g, "pa", true, false), 1);
  assert.equal(digRate(g, "pa", true, true), 0.2);
  g.wear.pa = TOOL_LIFE[2];
  assert.equal(digRate(g, "pa", true, false), 0.2);
});

test("rachadura só continua na mesma célula com material, origem e ferramenta iguais", () => {
  const g = emptyGear();
  g.tools.picareta = 2;
  const c = { x: 17, y: 12, z: 10 };
  const d = { ...c, plan: digPlan(g, M.STONE), beat: 0.1, progress: 0.54 };
  assert.ok(sameDig(d, c, M.STONE, undefined, g));
  assert.ok(!sameDig(d, { ...c, x: 18 }, M.STONE, undefined, g));
  assert.ok(!sameDig(d, c, M.IRON, undefined, g));
  assert.ok(!sameDig(d, c, M.STONE, 2, g));
  assert.ok(!sameDig(d, null, M.STONE, undefined, g));
  g.tools.picareta++;
  assert.ok(!sameDig(d, c, M.STONE, undefined, g));
});

test("Ressonância limita o veio e não atravessa células recusadas ou diagonais", () => {
  const first = { x: 0, y: 4, z: 0 };
  for (const level of [0, 1, 2, 3, 99]) {
    const found = new Set<string>();
    const cells = followSeam(first, level, (x, y, z) => {
      const key = [x, y, z].join(",");
      assert.ok(!found.has(key));
      found.add(key);
      return true;
    });
    assert.equal(cells.length, 1 + Math.min(3, level) * 2);
    assert.equal(found.size, cells.length - 1);
  }
  const short = followSeam(first, 3, (x, y, z) => y === 4 && z === 0 && x > 0 && x !== 2);
  assert.deepEqual(short, [first, { x: 1, y: 4, z: 0 }]);
});

test("kit recupera usos no campo sem desperdiçar o segundo nem apagar encantamentos", () => {
  const s = pack();
  const g = s.gear;
  g.tools.picareta = 3;
  g.charms.picareta.ressonancia = 1;
  give(s, "reparo", 2);
  assert.equal(patchTool(s, "picareta"), 0);
  g.wear.picareta = TOOL_LIFE[3];
  assert.equal(patchTool(s, "picareta"), 112);
  assert.equal(countOf(s, "reparo"), 1);
  const copy = readGear(JSON.parse(JSON.stringify(g)));
  assert.equal(copy.wear.picareta, 208);
  assert.equal(copy.charms.picareta.ressonancia, 1);
  assert.equal(copy.items.reparo, 1);
  g.wear.picareta = 9;
  assert.equal(patchTool(s, "picareta"), 9);
  assert.equal(g.wear.picareta, 0);
  assert.equal(countOf(s, "reparo"), 0);
});

test("fabrica o lote exato que cabe na pilha e recusa sobras sem cobrar", () => {
  const s = pack();
  const r = recipe("b_vidro");
  give(s, "b:areia", 40);
  give(s, "carvao", 7);
  assert.equal(batchLimit(s, r), 7);
  give(s, "b:vidro", STACK - 9);
  assert.equal(batchLimit(s, r), 2);
  for (const n of [-1, 0, 1.5, 3, Infinity]) assert.equal(makeBatch(s, r, n), 0);
  assert.equal(countOf(s, "carvao"), 7);
  assert.equal(makeBatch(s, r, 2), 8);
  assert.equal(countOf(s, "b:vidro"), STACK - 1);
  assert.equal(makeBatch(s, r, 1), 0);
  assert.equal(countOf(s, "carvao"), 5);
  assert.equal(countOf(s, "b:areia"), 32);
});

test("carvoaria, fundição e reciclagem conservam as quantidades e não duplicam metal", () => {
  const s = pack();
  give(s, "b:madeira", 8);
  give(s, "cobre", 4);
  assert.equal(makeBatch(s, recipe("carvoaria"), 2), 2);
  assert.equal(makeBatch(s, recipe("fundir_cobre"), 2), 2);
  assert.equal(makeBatch(s, recipe("b_bloco_cobre"), 1), 2);
  assert.equal(makeBatch(s, recipe("reciclar_cobre"), 2), 2);
  for (const id of ["b:madeira", "carvao", "cobre", "b:bloco_cobre"] as const)
    assert.equal(countOf(s, id), 0);
  assert.equal(countOf(s, "barra_cobre"), 2);
});

test("arma antiga sem reforço e contador de forja incompleto não invalidam as próximas armas", async () => {
  const { weaponStats } = await import("./gear.ts");
  const g = readGear(JSON.parse('{"weapons":[{"id":1,"family":"espada","metal":"ferro","quality":1}],"equipped":1}'));
  assert.ok(Number.isFinite(weaponStats(g.weapons[0]).dmg));
  assert.equal(g.equipped, 1);
  assert.equal(g.nextWeapon, 2);
});

test("o conserto ou encantamento durante a escavação atualiza a velocidade da ferramenta de pedra", () => {
  const g = emptyGear();
  g.tools.picareta = 1;
  g.wear.picareta = TOOL_LIFE[1];
  const c = {x: 1, y: 2, z: 3};
  const d = { ...c, plan: digPlan(g, M.STONE), beat: 0, progress: 0.5 };
  assert.ok(sameDig(d, c, M.STONE, undefined, g));
  g.wear.picareta = 0;
  assert.equal(sameDig(d, c, M.STONE, undefined, g), false);
  d.plan = digPlan(g, M.STONE);
  g.charms.picareta.presteza = 1;
  assert.equal(sameDig(d, c, M.STONE, undefined, g), false);
});

test("migrar o mapa devolve todos os componentes das estações, inclusive com barras acima da pilha", async () => {
  const { leaveWorld } = await import("./gear.ts");
  const s = pack();
  s.gear.stations.push({ kind: "bigorna", x: 0, y: 0, z: 0 });
  give(s, "barra_ferro", STACK - 1);
  leaveWorld(s);
  assert.equal(countOf(s, "barra_ferro"), STACK + 4);
  assert.equal(give(s, "barra_ferro", 1), 0);
  assert.equal(give(s, "barra_ferro", -5), -5);
});

test("passos de mineração respeitam dureza, ferramenta, eficiência, pressa e fadiga", () => {
  assert.equal(breakTicks(-1, true, 12), Infinity);
  assert.equal(breakTicks(0, false, 1), 1);
  assert.equal(breakTicks(1.5, false, 1), 150);
  assert.deepEqual([2,4,6,8,9,12].map(speed => breakTicks(1.5,true,speed)), [23,12,8,6,5,4]);
  const g = emptyGear();
  g.tools.picareta = 2;
  assert.equal(digPlan(g, M.STONE).seconds, 12/20);
  assert.equal(digPlan(g, M.LAVA).seconds, Infinity);
  g.charms.picareta.presteza = 1;
  assert.equal(digPlan(g, M.STONE).seconds, 8/20);
  assert.equal(digRate(g,"picareta",true,true), 1/25);
  assert.ok(Math.abs(digRate(g,"picareta",false,false,1.4,0.3) - 0.42) < 1e-6);
});
