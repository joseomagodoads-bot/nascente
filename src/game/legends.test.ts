import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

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
import type { Host } from "./combat.ts";
import type { ClassId } from "./classes.ts";
import type { Mob } from "./horde.ts";
import type { Stage as Show } from "./legend-stage.ts";
import { Scene } from "three";
const { CLASSES, legendOf } = await import("./classes.ts");
const { Combat } = await import("./combat.ts");
const { Stage } = await import("./legend-stage.ts");
const { LegendInk } = await import("./legend-ink.ts");
const { rollSoul } = await import("./content.ts");

const aim = { x: 0, y: 1, z: 1.6, dist: 1.6, fx: 0, fz: 1, pitch: 0, target: 1 };
const noop = () => {};
const actor = (id: number, x = 0) => ({
  id, x, y: 0, z: aim.z, alt: 0, scale: 1, crown: 2, hp: 1e8, max: 1e8,
  kind: "bandido", alive: true, poise: 0, team: "wild", stun: 0, daze: 0, yaw: 0,
}) as Mob;

function simulate(id: ClassId, dt: number, level = 1, weapon = 1, rank: "C" | "F" = "C", stop = false) {
  const soul = rollSoul(() => 0);
  soul.cls = id;
  soul.race = "humano";
  soul.ranks = [rank,rank,rank,rank];
  const p = { x:0, y:0, z:0, yaw:Math.PI, hp:100, maxHp:100, level, invuln:0,
    grounded:true, skillCd:[0,0,0,0], poseT:.001, poseDur:0 } as Host["p"];
  const m = actor(1), ally = actor(2), hidden = actor(3);
  ally.team = "ally";
  let conduct = 0, painted = 0, ended = 0, t = 0;
  const hits: [number,number][] = [];
  const vfx = {
    show:{now:0,wide:noop,titans:{prepare:noop},legions:{prepare:noop}}, bursts:{emit:noop}, windup:noop, sigil:noop, flash:noop,
    act:noop, field:()=>({}), spikes:noop, pillar:noop, hit:noop, ring:noop, dome:noop, stop:noop, cue:noop, glyph:noop,
    paintLegend(s: Show){ painted++; t = s.time; }, endLegend(){ ended++; },
  };
  const h = {
    p, mobs:[m, ally, hidden], vfx, soul:() => soul, arm:() => ({dmg:weapon,speed:1}), hero:() => ({}),
    playClip:(_: string, dur: number) => {p.poseDur=dur;}, audio:{cast:noop,boom:noop,hit:noop},
    conduct:(_:number,k:string)=>{assert.equal(k,"ult");conduct++;},
    floor:()=>0, canReach:(who: Mob)=>who!==hidden, shake:noop, pushMob:noop, floatAt:noop,
    say:noop,freezeFrame:noop, eachShot:noop, pace:()=>0, immersed:()=>false, solid:()=>false,
    hurtMob(who:Mob,dmg:number) {
      assert.equal(who,m);
      assert.ok(Number.isFinite(dmg) && dmg>0);
      hits.push([t,dmg]); who.hp -= dmg; return dmg;
    },
  } as unknown as Host;
  const combat = new Combat(h);
  const powers = combat as unknown as {basePower():number;domPower(i:number):number};
  const basic = powers.basePower()*combat.basic.mul[0];
  assert.ok(powers.domPower(0) > powers.basePower()*1.5);
  const resource = combat.res;
  assert.ok(combat.begin(3,aim));
  assert.ok(p.skillCd[3] > 0 && (combat.res < resource || p.hp < p.maxHp));
  // Isole os acertos da coreografia de veneno, sangramento e ataques autônomos.
  if (stop) combat.clear();
  for (let time=0;time<legendOf(id).duration+.2;time+=dt) {
    t = Math.min(time+dt,legendOf(id).duration);
    vfx.show.now = t;
    combat.ults.step(dt);
  }
  assert.equal(ended,1);
  assert.equal(conduct,stop ? 0 : 1);
  assert.ok(painted>0);
  combat.dispose();
  return { basic, hits, ratio:hits.reduce((n,h)=>n+h[1],0)/basic };
}
test("as 30 ultimates superam o primeiro ataque e conservam sua força com nível, arma e FPS", () => {
  const ratios: number[] = [];
  const moves = new Set<string>();
  for (const c of CLASSES) {
    const a=simulate(c.id,1/60), b=simulate(c.id,1/15), late=simulate(c.id,1/30,75,2), low=simulate(c.id,1/20,1,1,"F");
    ratios.push(a.ratio);
    assert.ok(low.ratio>8, c.id+" "+low.ratio);
    assert.ok(a.ratio>10, c.id+" "+a.ratio);
    assert.ok(Math.abs(a.ratio-b.ratio)<.0001, c.id);
    // O Ceifador recebe dano extra pela vida perdida antes do golpe final.
    if (c.id === "ceifador") assert.ok(late.ratio >= a.ratio);
    else assert.ok(Math.abs(a.ratio-late.ratio)<.0001, c.id);
    assert.equal(a.hits.length,b.hits.length);
    moves.add(JSON.stringify(a.hits.map(([t,n])=>[Math.round(t*60),Math.round(n)])));
    assert.equal(simulate(c.id,.2,1,1,"C",true).hits.length,0);
  }
  assert.equal(CLASSES.length,30);
  assert.equal(moves.size,30);
  console.log("Rank C, dano direto sobre o primeiro golpe",Math.min(...ratios),Math.max(...ratios));
});

test("a seleção usa os mesmos efeitos em dois lotes, sem sobras ao voltar de classe", () => {
  const scene = new Scene(), ink = new LegendInk(scene), shapes = new Set<string>();
  assert.equal(scene.children.length,2);
  for (const cls of CLASSES) {
    const stage=Stage.preview(legendOf(cls.id),cls.hue,.15);
    let pattern="";
    while(!stage.finished) {
      stage.advance(1/15);
      ink.render(stage,false);
      for(const object of scene.children) {
        const g = (object as import("three").Mesh).geometry;
        const n = g.drawRange.count;
        assert.ok(n < 18000,cls.id);
        pattern+=n+",";
        const pos=g.getAttribute("position");
        for(let i=0;i<n;i+=7) assert.ok(Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)),cls.id);
      }
      ink.render(stage,true);
    }
    shapes.add(pattern);
    assert.ok(scene.children.every(o=>!o.visible));
  }
  assert.equal(shapes.size,30);
  ink.dispose();
  assert.equal(scene.children.length,0);
});
