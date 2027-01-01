import {test} from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { Voyage, heading, EXIT_Y, SEA_Y, PLANET, MAP_SCALE } from "./voyage.ts";
import { SpaceCombat } from "./space-combat.ts";
import { lunarRegion } from "./lunar.ts";

const start = {x:512.5,y:880,z:600.5};
const point=(d:Vector3)=>({yaw:Math.atan2(-d.x,-d.z),pitch:-Math.asin(d.y)});
const round=(v:Voyage)=>Voyage.restore(start,0,JSON.parse(JSON.stringify(v.snapshot(0))));

test("órbita em dois planos, inclusive sobre os polos, retorna ao mesmo bloco",()=>{
  for(const yaw of [0,Math.PI/2,.54,-1.8]) {
    const trip=new Voyage(start,.54);
    const origin=trip.pos.clone(), radius=trip.pos.length();
    const frames=6100, speed=radius*Math.tan(2*Math.PI/frames)*60;
    for(let i=0;i<frames;i++) {
      const s=trip.advance(1/60,yaw,0,0,1,0,speed);
      assert.ok(!s.reenter && Math.abs(trip.planetGap-736)<.001);
      if(i===frames/2)assert.ok(origin.distanceTo(trip.pos)>radius*1.99);
    }
    assert.ok(origin.distanceTo(trip.pos)<.001);
    assert.ok(Math.hypot(trip.ground().x-start.x,trip.ground().z-start.z)<.001);
  }
});

test("mergulho oblíquo chega à coordenada que a câmera vê na superfície",()=>{
  for(const hz of [15,30,60])for(const dx of [-280,30,176]){
    const v=new Voyage(start,.1);
    const u=dx/MAP_SCALE, b=123/MAP_SCALE;
    const goal=new Vector3(Math.sin(u)*Math.cos(b),Math.cos(u)*Math.cos(b),Math.sin(b))
      .multiplyScalar(PLANET+EXIT_Y-SEA_Y);
    let aim=point(goal.sub(v.pos).normalize());
    for(let i=0;i<hz*50;i++){
      const s=v.advance(1/hz,aim.yaw,aim.pitch,0,1,0,420);
      aim=s;
      if(s.reenter)break;
    }
    assert.ok(Math.abs(v.planetGap-80)<.001);
    assert.ok(Math.abs(v.ground().x-start.x-dx)<.001);
    assert.ok(Math.abs(v.ground().z-start.z-123)<.001);
  }
});

test("Lua a cinco minutos e meio, salvamento em trânsito e em solo, caminhada, salto e retorno",()=>{
  for(const hz of [15,60]){
    let trip=new Voyage(start,0);
    for(const lunar of [true,false]) {
      let aim=point(lunar ? trip.moonDir : trip.worldDir);
      let t=0;
      for(let i=0;i<hz*400;i++){
        const s=trip.advance(1/hz,aim.yaw,Math.max(-1.568,Math.min(1.568,aim.pitch)),0,1,0,420);
        aim=s;t+=1/hz;
        if(i===120*hz) {
          const before=trip.pos;
          trip=round(trip);
          assert.ok(before.distanceTo(trip.pos)<.001);
        }
        if(lunar?s.landed:s.reenter) break;
      }
      assert.ok(t>300 && t<345,'tempo '+t);
      if(lunar) {
        assert.ok(trip.walking && trip.onMoon);
        const place=lunarRegion(trip.normal);
        trip=round(trip);
        assert.ok(trip.walking && place===lunarRegion(trip.normal));
        const before=trip.pos.clone();
        for(let i=0;i<hz*4;i++)trip.advance(1/hz,0,.17,0,1,0,420);
        assert.ok(before.distanceTo(trip.pos)>24);
        for(let i=0;i<hz*4;i++)trip.advance(1/hz,0,0,0,0,i===0?1:0,420);
        assert.ok(trip.walking && trip.clearance<.1);
        for(let i=0;i<hz;i++)trip.advance(1/hz,0,0,0,0,1,420);
        assert.ok(!trip.walking && trip.clearance>5);
      } else assert.ok(trip.planetGap<80.01 && !trip.onMoon);
    }
  }
});

test("um disparo no meteorito detona uma nave próxima uma única vez",()=>{
  const hits:string[]=[];
  const combat=new SpaceCombat({hurt:()=>assert.fail(),impact:()=>{},destroyed:(a,c)=>{assert.ok(c);hits.push(a.kind)}},7);
  const d=heading(0,0), eye=new Vector3(0,1.2,0);
  combat.add("rock",new Vector3(0,1.2,-130),new Vector3(),13);
  combat.add("ship",new Vector3(23,1.2,-139),new Vector3(),7);
  combat.add("rock",new Vector3(80,1.2,-130),new Vector3(),11);
  combat.toggleLock(d);
  assert.equal(combat.locked?.kind,"rock");
  combat.fire(eye,eye,d,25);
  combat.fire(eye,eye,d,25);
  assert.deepEqual(hits,["rock","ship"]);
  assert.equal(combat.blasts.length,2);
  combat.step(1/60,new Voyage(start,0),d);
  assert.equal(combat.actors.length,1);
  assert.equal(combat.locked,undefined);
});

test("projéteis e rochas que atravessam o jogador entre quadros causam dano",()=>{
  const hits:number[]=[];
  const combat=new SpaceCombat({hurt:n=>hits.push(n),destroyed:()=>{},impact:()=>{}},10);
  const v=new Voyage(start,0), d=heading(0,0);
  for(const kind of ["bolt","rock"] as const) {
    combat.add(kind,new Vector3(0,1.2,-8),new Vector3(0,0,408),1);
    combat.step(1/15,v,d);
  }
  assert.deepEqual(hits,[5,9]);
});

test("patrulhas atacam em rota e a quantidade de objetos continua limitada",()=>{
  let shots=0,loss=0,ships=0,rocks=0;
  const combat=new SpaceCombat({hurt:n=>{loss+=n;},destroyed:()=>{},impact:()=>{}},124);
  const trip=new Voyage(start,0);
  let aim=point(trip.moonDir);
  for(let i=0;i<60*125;i++) {
    aim=trip.advance(1/60,aim.yaw,aim.pitch,0,1,0,420);
    combat.step(1/60,trip,heading(aim.yaw,aim.pitch));
    for(const a of combat.actors){
      if(a.kind==="ship")ships++;
      if(a.kind==="rock")rocks++;
      if(a.kind==="bolt")shots++;
    }
    assert.ok(combat.actors.length<=34 && combat.blasts.length<=18);
  }
  assert.ok(shots && ships && rocks && loss);
});

test("voltar a subir da região escolhida mantém o planeta, a Lua e o Sol nos mesmos eixos",()=>{
  const v=new Voyage(start,.32);
  for(let i=0;i<1300;i++)v.advance(1/60,0,0,1,0,0,420);
  const at={...v.ground(),y:start.y};
  const again=Voyage.launch(at,1.9,JSON.parse(JSON.stringify(v.chart())));
  assert.ok(again.pos.distanceTo(v.pos)<.001);
  assert.ok(again.moon.distanceTo(v.moon)<.001);
  assert.ok(again.sun.distanceTo(v.sun)<.001);
  assert.ok(Math.abs(again.ground().x-at.x)<.001);
});

test("subir e avançar chegam à Lua até com a câmera apontada para outra direção",()=>{
  for (const hz of [15,30,60]) for (const forward of [0,1]) {
    const trip=new Voyage({...start,y:248},.6);
    const aim=point(trip.moonDir);
    const dt=1/hz;
    trip.advance(dt,aim.yaw+.025,aim.pitch-.02,0,forward,1,420);
    assert.equal(trip.course,"moon");
    const range=trip.moonGap;
    let landed=0;
    for(let i=0;i<340*hz;i++) {
      const s=trip.advance(dt,-1.2,.3,0,forward,1,420);
      if (i===60*hz) {
        assert.ok(range-trip.moonGap>25000);
        assert.ok(trip.planetGap>19000);
      }
      if (s.landed) landed++;
    }
    assert.equal(landed,1);
    assert.equal(trip.walking,true);
    assert.equal(trip.course,undefined);
    trip.advance(dt,0,.1,0,0,0,0);
    for(let i=0;i<hz;i++)trip.advance(dt,0,.1,0,0,1,420);
    assert.equal(trip.walking,false);
  }
});

test("uma pausa, o movimento lateral ou um mergulho liberam o rumo da travessia",()=>{
  for(const [x,f,lift] of [[0,0,0],[1,1,0],[0,1,-1],[0,-1,0]]) {
    const trip=new Voyage(start,.31);
    let aim=point(trip.moonDir);
    aim=trip.advance(.03,aim.yaw,aim.pitch,0,1,0,420);
    assert.equal(trip.course,"moon");
    trip.advance(.03,aim.yaw,aim.pitch,x,f,lift,420);
    assert.equal(trip.course,undefined);
  }
});

test("os primeiros meteoritos e a patrulha entram no campo de visão em órbita baixa",()=>{
  for (const seed of [1,12,731,12490]) {
    const trip=new Voyage({...start,y:248},0);
    const combat=new SpaceCombat({hurt:()=>{},impact:()=>{},destroyed:()=>{}},seed);
    let aim=point(trip.moonDir);
    let rock=0, ship=0;
    for(let i=0;i<6*60;i++) {
      aim=trip.advance(1/60,aim.yaw,aim.pitch,0,1,0,420);
      const ray=heading(aim.yaw,aim.pitch);
      combat.step(1/60,trip,ray);
      const visible=combat.actors.filter(a=>ray.dot(a.at)>.887*a.at.length());
      if (visible.some(a=>a.kind==="rock")) rock++;
      if (visible.some(a=>a.kind==="ship")) ship++;
    }
    assert.ok(rock>120 && ship>35,JSON.stringify({seed,rock,ship}));
  }
});

test("a repetidora no nível 1 permite atravessar o cinturão e chegar vivo",()=>{
  const trip=new Voyage(start,0);
  let lost=0, ships=0, rocks=0;
  const combat=new SpaceCombat({hurt:n=>{lost+=n;},impact:()=>{},destroyed:(a,credit)=>{
    if(credit && a.kind==="ship")ships++;
    if(credit && a.kind==="rock")rocks++;
  }},235);
  let aim=point(trip.moonDir);
  const eye=new Vector3(0,1.4,0);
  for(let i=0;i<60*344 && !trip.walking;i++) {
    aim=trip.advance(1/60,aim.yaw,aim.pitch,0,1,0,420);
    const ray=heading(aim.yaw,aim.pitch);
    combat.step(1/60,trip,ray);
    if(i%6===0)combat.fire(eye,eye,ray,9.85);
    assert.ok(combat.actors.length<=34);
  }
  assert.ok(trip.walking && lost<100 && ships>0 && rocks>0,JSON.stringify({lost,ships,rocks}));
});

test("a chegada deixa Valdória visível acima do horizonte lunar em diferentes longitudes",()=>{
  for (const yaw of [0,1.5,3.3,5.8]) {
    const v=new Voyage({...start,y:248},yaw);
    let aim=point(v.moonDir);
    for(let n=0;n<350*20 && !v.walking;n++)
      aim=v.advance(.05,aim.yaw,aim.pitch,0,1,0,420);
    assert.ok(v.walking);
    assert.ok(v.planetGap>130000);
    assert.ok(v.worldDir.y>.15);
    assert.ok(heading(aim.yaw,aim.pitch).angleTo(v.worldDir)<.36);
  }
});
