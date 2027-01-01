import { Vector3 } from "three";
import type { Voyage } from "./voyage.ts";

export type Actor = {
  kind:"rock"|"ship"|"bolt"; at:Vector3; velocity:Vector3; radius:number;
  hp:number; age:number; id:number; reload:number; flash:number;
};
export type Blast = { at:Vector3; size:number; time:number; seed:number; ship:boolean };
type Events = {
  hurt:(amount:number,source:string)=>void;
  destroyed:(a:Actor,credit:boolean)=>void;
  impact:()=>void;
};

const MAX_RANGE=690;
const up=new Vector3(0,1,0);
const side=new Vector3(), rise=new Vector3(), segment=new Vector3(), closest=new Vector3();

// O intervalo inclui os dois extremos, mesmo a 420 m/s ou em quadros longos.
function crossed(before:Vector3, after:Vector3, center:Vector3, radius:number) {
  segment.subVectors(after,before);
  const t=Math.max(0,Math.min(1,closest.subVectors(center,before).dot(segment)/(segment.lengthSq()||1)));
  return closest.copy(before).addScaledVector(segment,t).distanceToSquared(center)<=radius*radius;
}

export class SpaceCombat {
  readonly actors:Actor[]=[];
  locked?:Actor;

  toggleLock(view:Vector3) {
    if(this.locked) {this.locked=undefined; return;}
    let score=.65;
    for(const a of this.actors) {
      if(a.kind==="bolt" || a.hp<=0)continue;
      const match=view.dot(a.at)/Math.max(1,a.at.length());
      if(match>score){this.locked=a;score=match;}
    }
  }
  readonly blasts:Blast[]=[];
  readonly beams:{from:Vector3;to:Vector3;time:number}[]=[];
  private timer=0;
  private swarm=1.2;
  private raid=6.2;
  private seq=0;
  private wave=0;
  private last=new Vector3();
  private center=new Vector3(0,1.2,0);
  private track=new Vector3();
  private facing=new Vector3();
  private events:Events;
  private rng:number;

  constructor(events:Events,seed:number) {
    this.events=events;
    this.rng=(seed|0)||1;
  }

  private rand() {
    this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;
    return this.rng/4294967296;
  }

  add(kind:Actor["kind"],at:Vector3,velocity:Vector3,radius:number) {
    const hp=kind==="ship"?58:kind==="bolt"?1:Math.round(6+radius*.68);
    const a:Actor={kind,at,velocity,radius,hp,age:0,id:++this.seq,reload:2.75,flash:0};
    this.actors.push(a);
    return a;
  }

  private burst(a:Actor,credit:boolean) {
    if(a.hp<=0)return;
    a.hp=0;
    if(a.kind==="bolt")return;
    if(this.blasts.length>=18)this.blasts.shift();
    this.blasts.push({at:a.at.clone(),size:a.radius,time:0,seed:a.id,ship:a.kind==="ship"});
    this.events.destroyed(a,credit);
    // Fragmentação em cadeia. Cada objeto é retirado antes da propagação.
    for(const b of this.actors) {
      if(b.hp<=0) continue;
      const d=a.at.distanceTo(b.at)-b.radius;
      if(d>a.radius*3.7)continue;
      if(b.kind==="rock" || b.kind==="bolt" || d<a.radius*2) this.burst(b,credit);
      else { b.hp=Math.max(1,b.hp-32); b.flash=.17; }
    }
  }

  target(eye:Vector3,ray:Vector3) {
    let best:Actor|undefined,range=MAX_RANGE;
    for(const a of this.actors) {
      if(a.hp<=0 || a.kind==="bolt")continue;
      const rel=segment.subVectors(a.at,eye);
      const along=rel.dot(ray);
      if(along<=0)continue;
      const dist2=rel.lengthSq()-along*along;
      const r=a.radius+Math.min(3.8,along*.012);
      if(dist2>r*r)continue;
      const hit=along-Math.sqrt(Math.max(0,r*r-dist2));
      if(hit<range) {range=hit;best=a;}
    }
    return best;
  }

  fire(from:Vector3,eye:Vector3,ray:Vector3,power:number) {
    const a=this.target(eye,ray);
    const to=a?a.at.clone():eye.clone().addScaledVector(ray,MAX_RANGE);
    if(this.beams.length>=6)this.beams.shift();
    this.beams.push({from:from.clone(),to,time:0});
    if(!a)return;
    a.flash=.12;
    if(power>=a.hp)this.burst(a,true);
    else {a.hp-=power;this.events.impact();}
  }

  private populate(dt:number, v:Voyage) {
    if(v.clearance<820 || v.walking) return;
    this.timer+=dt;
    this.swarm-=dt;
    this.raid-=dt;
    const f=this.facing, speed=this.track.length();
    if(speed>24) f.copy(this.track).normalize();
    side.crossVectors(f,Math.abs(f.y)>.98 ? zAxis : up).normalize();
    rise.crossVectors(side,f).normalize();
    if(this.swarm<=0 && this.actors.length<24) {
      // Os cinturões ficam mais densos no meio da travessia.
      const belt=v.clearance>39000;
      this.swarm=(belt?3.8:6.5)+this.rand()*3.1;
      const contact=(++this.wave%3)===1;
      for(let i=0;i<(belt?7:4);i++) {
        const centered=i===0 && contact;
        const gap=centered?590:290+this.rand()*350;
        const at=f.clone().multiplyScalar(gap).add(this.center);
        const offset=centered?0:(30+this.rand()*165);
        const angle=this.rand()*Math.PI*2;
        at.addScaledVector(side,Math.cos(angle)*offset).addScaledVector(rise,Math.sin(angle)*offset*.7);
        const velocity=centered ? this.track.clone().addScaledVector(f,-128)
          : f.clone().multiplyScalar(-32-this.rand()*55).addScaledVector(side,(this.rand()-.5)*31);
        this.add("rock",at,velocity,centered?12+this.rand()*7:5+this.rand()*13);
      }
    }
    if(this.raid<=0 && this.actors.length<24) {
      this.raid=23+this.rand()*12;
      const sign=this.rand()<.5?-1:1;
      for(let j=0;j<(this.timer>50 && this.rand()>.65?2:1);j++) {
        const at=f.clone().multiplyScalar(245+50*j).addScaledVector(side,(j?-1:1)*sign*59)
          .addScaledVector(rise,17-26*j);
        this.add("ship",at,this.track.clone(),8.2);
      }
    }
  }

  step(dt:number,v:Voyage,view:Vector3) {
    this.track.copy(v.drift).divideScalar(dt);
    this.facing.copy(view);
    if(v.clearance<560) this.actors.length=0;
    this.populate(dt,v);
    for(let i=this.blasts.length-1;i>=0;i--) {
      const b=this.blasts[i];
      b.at.applyQuaternion(v.spin).sub(v.drift);
      if((b.time+=dt)>.89) this.blasts.splice(i,1);
    }
    for(let i=this.beams.length-1;i>=0;i--) {
      const b=this.beams[i];
      b.to.applyQuaternion(v.spin).sub(v.drift);
      if((b.time+=dt)>.092)this.beams.splice(i,1);
    }
    const n=this.actors.length;
    for(let i=0;i<n;i++) {
      const a=this.actors[i];
      if(a.hp<=0)continue;
      a.age+=dt;
      a.flash=Math.max(0,a.flash-dt);
      a.velocity.applyQuaternion(v.spin);
      a.at.applyQuaternion(v.spin);
      this.last.copy(a.at);
      if(a.kind==="ship") {
        const dir=segment.subVectors(this.center,a.at).normalize();
        const range=a.at.distanceTo(this.center);
        side.crossVectors(dir,Math.abs(dir.y)>.96?zAxis:up).normalize();
        const lateral=a.reload<.92 ? 0 : Math.sin(a.age*1.13+a.id)*20;
        const speed=a.age>14 ? -115 : Math.max(-50,Math.min(74,(range-94)*1.6));
        a.velocity.lerp(closest.copy(this.track).addScaledVector(dir,speed).addScaledVector(side,lateral),1-Math.exp(-3.4*dt));
        a.reload-=dt;
        if(a.reload<=0 && range<240 && a.age<14 && this.actors.length<34) {
          a.reload=3.65;
          this.add("bolt",a.at.clone(),dir.clone().multiplyScalar(65).add(this.track),1.14);
        }
      }
      a.at.addScaledVector(a.velocity,dt).sub(v.drift);
      if(a.kind!=="rock") {
        for(const b of this.actors) {
          if(b.kind!=="rock" || b.hp<=0 || !crossed(this.last,a.at,b.at,b.radius+a.radius))continue;
          this.burst(b,false);
          this.burst(a,false);
          break;
        }
      }
      if(a.hp<=0)continue;
      if(crossed(this.last,a.at,this.center,a.radius+.88)) {
        this.events.hurt(a.kind==="bolt"?5:a.kind==="rock"?9:12,
          a.kind==="rock"?"Um meteorito":"Uma patrulha espacial");
        this.burst(a,false);
      }
      if(a.at.lengthSq()>710*710 || a.age>(a.kind==="bolt"?4:a.kind==="ship"?19:14))a.hp=0;
    }
    for(let i=this.actors.length-1;i>=0;i--)if(this.actors[i].hp<=0)this.actors.splice(i,1);
    if(this.locked && (!this.actors.includes(this.locked) || this.locked.at.dot(view)<0))this.locked=undefined;
  }
}
const zAxis=new Vector3(0,0,1);
