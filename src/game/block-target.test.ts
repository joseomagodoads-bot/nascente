import assert from "node:assert/strict";
import { test } from "node:test";
import { traceBlock } from "./block-target.ts";

test("um raio que raspa a quina encontra a primeira parede e sua face", () => {
  const hit = traceBlock({x:0.5,y:3.5,z:0.499},{x:0.7,y:0,z:0.7},0,7,
    (x,_y,z) => x === 1 && z === 0 || x === 3);
  assert.deepEqual(hit,{hit:{x:1,y:3,z:0},face:{x:0,y:3,z:0}});
});

test("a mira separa a película de líquido e o bloco por baixo, inclusive em coordenadas negativas", () => {
  const o = { x:-0.3,y:5.4,z:-5.5 }, d = { x:0,y:-1,z:0 };
  const wet = (_x:number,y:number) => y === 3 ? 3.04 : null;
  const floor = (_x:number,y:number) => y === 2;
  assert.equal(traceBlock(o,d,0,5,floor,wet)?.hit.y,3);
  assert.deepEqual(traceBlock(o,d,0,5,floor)?.face,{x:-1,y:3,z:-6});
  assert.equal(traceBlock(o,d,0,2,floor,wet),null);
  assert.equal(traceBlock({x:0,y:3.05,z:0},{x:1,y:0,z:0},0,1,floor,wet),null);
  assert.equal(traceBlock(o,{x:0,y:0,z:0},0,3,floor),null);
});
