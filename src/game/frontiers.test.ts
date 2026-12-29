import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, MAX_Y, WATER } = await import("./world.ts");
const { BIOMES, FRONTIERS, FRONTIER_IDS, blockIndex } = await import("./content.ts");
const { REGION_SPAN, Frontiers } = await import("./frontiers.ts");
const { FRONTIER_PLANS } = await import("./frontier-plans.ts");
const { M, PLACED } = await import("./blocks.ts");
const { MINIS } = await import("./structures.ts");
const { work } = await import("./forge.ts");

test("sete territórios enormes por semente, com os mesmos sete covis e três secretos", () => {
  for (const seed of [0, 42, 71, -98, 2684487, 2147483647]) {
    const w = new World(seed, true, true, true);
    const legacy = new World(seed, true, true);
    assert.deepEqual(legacy.frontierStops(), []);
    assert.deepEqual(w.lairs, legacy.lairs);
    assert.deepEqual(w.secretLairs, legacy.secretLairs);
    const stops = w.frontierStops();
    assert.equal(stops.length, 7);
    assert.deepEqual(new Set(stops.map(s => s.id)), new Set(FRONTIER_IDS));
    for (const {x,z,id,r,name} of stops) {
      assert.equal(w.has(x,z), false);
      assert.equal(legacy.frontierStops().length, 0);
      assert.equal(FRONTIER_PLANS[id].name, name);
      assert.equal(w.guard(x,z), name);
      assert.equal(w.mouths(x,z,r+24).length, 0);
      assert.ok(w.heightAt(x,z) + FRONTIER_PLANS[id].plan().high < MAX_Y);
      for (let a = 0; a < 16; a++) {
        assert.equal(w.biomeId(x+Math.cos(a*Math.PI/8)*220, z+Math.sin(a*Math.PI/8)*220), id);
      }
    }
  }
  assert.equal(BIOMES.length, 14);
  const w = new World(71,true,true,true), old = new World(71,true,true);
  for (const [x,z] of [[512,600],[0,0],[990,592],[318,214],[512,400],[-6,46]])
    assert.deepEqual(w.chunk(x>>4,z>>4).vox, old.chunk(x>>4,z>>4).vox);
});

test("raridade por região e distribuição persistem ao descartar o cache", () => {
  const f = new Frontiers(237);
  const counts = new Map<string,number>();
  const home = f.first.map(c => ({...c}));
  for (let i = -50; i < 50; i++) for (let j = -50; j < 50; j++) {
    const c = f.nearby(i * REGION_SPAN + 512, j * REGION_SPAN + 512);
    if (c.id) counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
    if (j % 10 === 0) f.blend(c.x,c.z,1000,new Float32Array(14));
  }
  for (const id of FRONTIER_IDS) assert.ok(Math.abs((counts.get(id) ?? 0)/100 - FRONTIERS[id].weight) < 1.5, id);
  for (const c of home) assert.deepEqual(f.nearby(c.x,c.z),c);
});

test("chegadas secas e livres, edifícios contínuos, materiais locais extraíveis e recolocáveis", () => {
  const w = new World(42,true,true,true);
  for (const {x,z,r,id,name} of w.frontierStops()) {
    const y = w.heightAt(x,z);
    assert.ok(y > WATER);
    for (let j=r+1; j<=r+4; j++) {
      assert.equal(w.standY(x+0.5,z+j+0.5), y, name);
      assert.equal(w.solid(x,y,z+j), false);
      assert.equal(w.solid(x,y+1,z+j), false);
    }
    const around = w.minisIn(x-360,z-360,x+360,z+360);
    assert.ok(around.some(m => m.monument && m.name === name));
    for (const kind of MINIS[id]) assert.ok(around.some(m => m.name === kind.name), kind.name);
    const plan = FRONTIER_PLANS[id].plan();
    for (let dx=-r; dx<=r; dx++) {
      const top = plan.at(dx,0,0);
      if (top && top !== 255) assert.equal(w.cell(x+dx,y-1,z), top, name);
    }
    const block = blockIndex(FRONTIERS[id].block);
    let mined = false;
    for (let d=46; d<=280 && !mined; d+=3) for (const [a,b] of [[x+d,z],[x,z-d],[x-d,z],[x,z+d]]) {
      const {h, top} = w.farTop(a,b,0);
      if (top !== PLACED[block] || w.guarded(a,b) || w.cell(a,h-1,b) !== top) continue;
      assert.equal(w.breakCell(a,h-1,b),block);
      assert.ok(w.placeCell(a,h-1,b,block));
      w.forget(0,0,3);
      assert.equal(w.cell(a,h-1,b),top);
      mined = true;
      break;
    }
    assert.ok(mined, id);
  }
});

test("geração local, horizonte e oficina reproduzem a mesma semente em qualquer ordem", () => {
  const a = new World(399,true,true,true), b = new World(399,true,true,true);
  for (const {x,z,id} of a.frontierStops()) {
    const near = {t:"near",x:x>>4,z:z>>4,lush:0.5} as const;
    const far = {t:"far",x:x>>6,z:z>>6} as const;
    const surface = work(a, near);
    const horizon = work(b, far);
    assert.deepEqual(surface.chunk?.vox,work(b,near).chunk?.vox,id);
    assert.deepEqual(work(a,far).paint,horizon.paint,id);
    assert.ok(horizon.mesh?.pos.every(Number.isFinite));
    assert.equal(a.biomeId(x,z),id);
    assert.notEqual(a.cell(x, a.heightAt(x,z)-1,z), M.LAVA);
  }
});
