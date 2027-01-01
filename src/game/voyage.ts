import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { lunarHeight } from "./lunar.ts";

// Metros no referencial inercial. A origem do render fica perto do herói.
// A projeção do mapa de blocos tem sua própria escala, em blocos/radiano.
export const PLANET = 6100, MOON = 4100, CROSSING = 142800;
export const MAP_SCALE = 1080, SEA_Y = 144, ENTRY_Y = 248, EXIT_Y = 224;
const UP = new Vector3(0, 1, 0);
const clamp = MathUtils.clamp;
export type XYZ = { x:number; y:number; z:number };
export type SkyChart = { origin: [number, number]; moon: number[]; sun: number[] };
export type Passage = SkyChart & {
  pos: number[]; axes: number[];
  pitch: number; walking: boolean; hop: number;
};

export function heading(yaw: number, pitch: number, out = new Vector3()) {
  return out.set(-Math.sin(yaw)*Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch));
}

export function surfacePoint(n: XYZ, x: number, z: number) {
  return { x: x + MAP_SCALE * Math.atan2(n.x, n.y),
           z: z + MAP_SCALE * Math.asin(clamp(n.z,-1,1)) };
}

export class Voyage {
  readonly pos = new Vector3();
  readonly moon = new Vector3();
  readonly sun = new Vector3();
  readonly axes = new Quaternion();
  readonly inv = new Quaternion();
  readonly worldDir = new Vector3();
  readonly moonDir = new Vector3();
  readonly sunDir = new Vector3();
  readonly normal = new Vector3();
  readonly drift = new Vector3();
  readonly spin = new Quaternion();
  readonly origin: [number, number];
  planetGap = 0;
  moonGap = 0;
  onMoon = false;
  clearance = 0;
  walking = false;
  hop = 0;
  private jumpTime = 0;
  private leapHeld = false;
  private ray = new Vector3();
  private move = new Vector3();
  private before = new Vector3();
  private oldAxes = new Quaternion();
  private up = new Vector3();
  private delta = new Quaternion();

  constructor(p: XYZ, yaw: number) {
    this.origin = [clamp(p.x,-496500,496500),clamp(p.z,-498200,498200)];
    this.pos.set(0,PLANET+p.y-SEA_Y,0);
    // Sol e Lua independem da câmera após a saída da atmosfera.
    heading(yaw-.091,-.143,this.moon).multiplyScalar(CROSSING).add(this.pos);
    heading(yaw+.137,-.205,this.sun);
    this.measure();
  }

  chart():SkyChart {
    return {origin:[...this.origin],moon:this.moon.toArray(),sun:this.sun.toArray()};
  }

  // Ao decolar de um segundo ponto, recuperar a longitude e a latitude
  // da última reentrada. Não recentralizar o continente a cada voo.
  static launch(p:XYZ,yaw:number,chart?:SkyChart) {
    const v=new Voyage(p,yaw);
    if(!chart || !Array.isArray(chart.origin) || chart.origin.length!==2 ||
      !chart.origin.every(Number.isFinite) || Math.abs(chart.origin[0])>496500 || Math.abs(chart.origin[1])>498200 ||
      ![chart.moon,chart.sun].every(a=>Array.isArray(a) && a.length===3 && a.every(Number.isFinite)))return v;
    const lon=(p.x-chart.origin[0])/MAP_SCALE,lat=(p.z-chart.origin[1])/MAP_SCALE;
    if(Math.abs(lon)>Math.PI || Math.abs(lat)>Math.PI/2 ||
        Math.abs(new Vector3().fromArray(chart.moon).length()-CROSSING)>10000 ||
        Math.abs(new Vector3().fromArray(chart.sun).length()-1)>.001)return v;
    [v.origin[0],v.origin[1]]=chart.origin;
    const east=new Vector3(Math.cos(lon),-Math.sin(lon),0);
    const n=new Vector3(Math.sin(lon)*Math.cos(lat),Math.cos(lon)*Math.cos(lat),Math.sin(lat));
    v.axes.setFromRotationMatrix(new Matrix4().makeBasis(east,n,east.clone().cross(n)));
    v.pos.copy(n).multiplyScalar(PLANET+p.y-SEA_Y);
    v.moon.fromArray(chart.moon);
    v.sun.fromArray(chart.sun);
    v.measure();
    return v;
  }

  static restore(p: XYZ, yaw: number, data?: Passage) {
    const v = new Voyage(p,yaw);
    if (!data || ![data.origin,data.pos,data.moon,data.sun,data.axes].every((a,i) =>
      Array.isArray(a) && a.length === [2,3,3,3,4][i] && a.every(Number.isFinite))) return v;
    if (Math.abs(data.origin[0])>496500 || Math.abs(data.origin[1])>498200 ||
        Math.abs(new Vector3().fromArray(data.moon).length()-CROSSING)>10000 ||
        Math.abs(new Quaternion().fromArray(data.axes).length()-1)>.001 ||
        Math.abs(new Vector3().fromArray(data.sun).length()-1)>.001) return v;
    v.pos.fromArray(data.pos);
    v.moon.fromArray(data.moon);
    v.sun.fromArray(data.sun).normalize();
    v.axes.fromArray(data.axes).normalize();
    [v.origin[0],v.origin[1]]=data.origin;
    v.measure();
    if (!Number.isFinite(v.planetGap) || v.planetGap < EXIT_Y-SEA_Y-.01 || v.clearance < -.1) return new Voyage(p,yaw);
    v.walking = !!data.walking && v.onMoon && v.clearance<30;
    v.hop = v.walking && Number.isFinite(data.hop) ? clamp(data.hop,-25,12) : 0;
    return v;
  }

  snapshot(pitch:number):Passage {
    return {...this.chart(),pos:this.pos.toArray(),axes:this.axes.toArray(),pitch,walking:this.walking,hop:this.hop};
  }

  private measure() {
    this.inv.copy(this.axes).invert();
    this.planetGap=this.pos.length()-PLANET;
    this.moonGap=this.pos.distanceTo(this.moon)-MOON;
    this.onMoon=this.moonGap<this.planetGap;
    this.normal.copy(this.pos);
    if(this.onMoon) this.normal.sub(this.moon);
    this.normal.normalize();
    this.clearance=this.onMoon ? this.moonGap-(this.moonGap<720 ? lunarHeight(this.normal)*(1-MathUtils.smoothstep(this.moonGap,430,720)) : 0) : this.planetGap;
    this.worldDir.copy(this.pos).negate().normalize().applyQuaternion(this.inv);
    this.moonDir.subVectors(this.moon,this.pos).normalize().applyQuaternion(this.inv);
    this.sunDir.copy(this.sun).applyQuaternion(this.inv);
  }

  ground() {
    return surfacePoint(this.normal,this.origin[0],this.origin[1]);
  }

  // Roda os eixos tangentes pelo menor arco entre as normais. Cruzar um polo
  // não troca esquerda e direita nem altera a distância até a superfície.
  private level(dt:number) {
    this.up.copy(UP).applyQuaternion(this.axes);
    this.delta.setFromUnitVectors(this.up,this.normal);
    const angle=this.delta.angleTo(identity);
    if(angle>dt*1.6) this.delta.slerp(identity,1-dt*1.6/angle);
    this.axes.premultiply(this.delta).normalize();
  }

  advance(dt:number, yaw:number, pitch:number, x:number, forward:number, lift:number, speed:number) {
    this.before.copy(this.pos);
    this.oldAxes.copy(this.axes);
    const ray=heading(yaw,pitch,this.ray);
    const local=this.move.set(Math.cos(yaw)*x,0,-Math.sin(yaw)*x);
    const near=this.clearance<4800;
    const other=this.onMoon ? this.worldDir : this.moonDir;
    const farBody=this.onMoon ? this.moonDir : this.worldDir;
    const toward=forward>0 && !lift;
    // A assistência cobre apenas alvos pequenos no fundo da mira.
    // Com o disco perto e largo, o ponto atingido é o ponto escolhido.
    const aimOther=toward && ray.dot(other)>.995 && (!near || Math.abs(pitch)>=.11);
    const aimNear=toward && this.clearance>(this.onMoon ? 49000 : 60000) && ray.dot(farBody)>.995;
    let coast=near && farBody.y<-.9999 && !aimOther && !lift && (Math.abs(pitch)<.11 || !forward);
    const oldWalk=this.walking;
    if(this.walking) {
      if(lift>0 && !this.leapHeld && this.clearance<.18) this.hop=5.6;
      this.jumpTime=lift>0 ? this.jumpTime+dt : 0;
      this.leapHeld=lift>0;
      if(this.jumpTime>.4) {
        this.walking=false;
        this.hop=0;
        this.jumpTime=0;
      }
    }
    if(this.walking) {
      coast=true;
      speed=6.4;
      this.hop=Math.max(-23,this.hop-3.8*dt);
    }
    const horizontal=coast || this.walking || !!lift;
    if(horizontal) local.addScaledVector(heading(yaw,0,this.up),forward);
    else local.addScaledVector(aimOther ? other : aimNear ? farBody : ray,forward);
    if(lift && !this.walking) {
      // Subir/descer é radial. Funciona também no lado escuro, sem
      // exigir que o jogador ache o nadir com uma câmera de terceira pessoa.
      local.multiplyScalar(.55).addScaledVector(farBody,-lift);
    }
    if(local.lengthSq()>1) local.normalize();
    if(this.onMoon && !this.walking && this.clearance<320)
      speed=Math.min(speed,26+394*MathUtils.smoothstep(this.clearance,3,320));
    const gap=this.clearance;
    const radius=(this.onMoon?MOON:PLANET)+(this.onMoon?this.moonGap:this.planetGap);
    this.pos.addScaledVector(local.applyQuaternion(this.axes),speed*dt);
    if(!this.onMoon && this.pos.length()<PLANET+EXIT_Y-SEA_Y) {
      // Recorta o último passo no mesmo raio visível do planeta, sem
      // arredondar a posição de chegada para um quadro de 15 ou 60 Hz.
      this.up.subVectors(this.pos,this.before).normalize();
      const t=-this.up.dot(this.before);
      const gap2=this.before.lengthSq()-(PLANET+EXIT_Y-SEA_Y)**2;
      this.pos.copy(this.before).addScaledVector(this.up,t-Math.sqrt(Math.max(0,t*t-gap2)));
    }
    if(coast) {
      if(this.onMoon) this.pos.sub(this.moon);
      this.pos.setLength(radius+(this.walking ? this.hop*dt : 0));
      if(this.onMoon) this.pos.add(this.moon);
    }
    const wasLunar=this.onMoon;
    this.measure();
    if(this.onMoon && (this.clearance<0 || (this.clearance<.015 && lift<=0))) {
      this.pos.addScaledVector(this.normal,-this.clearance);
      this.walking=true;
      this.hop=0;
      this.measure();
    }
    if(this.clearance<4800) this.level(dt);
    this.measure();
    this.spin.copy(this.inv).multiply(this.oldAxes);
    this.drift.subVectors(this.pos,this.before).applyQuaternion(this.inv);
    // Em curso retilíneo a câmera conserva a direção das estrelas. Em órbita
    // horizontal acompanha a curvatura e mantém o horizonte nivelado.
    if(!horizontal && forward && !this.walking) {
      ray.applyQuaternion(this.spin);
      yaw=Math.atan2(-ray.x,-ray.z);
      pitch=-Math.asin(clamp(ray.y,-1,1));
    }
    if(this.walking && !oldWalk) pitch=.17;
    const vertical=wasLunar===this.onMoon ? (this.clearance-gap)/dt : this.drift.y/dt;
    return {yaw,pitch,vertical,landed:this.walking&&!oldWalk,launched:!this.walking&&oldWalk,
      reenter:!this.onMoon && this.planetGap<=EXIT_Y-SEA_Y+1e-6};
  }
}
const identity=new Quaternion();
