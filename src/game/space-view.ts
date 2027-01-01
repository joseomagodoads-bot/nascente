import * as T from "three";
import { MOON, type Voyage } from "./voyage.ts";
import type { SpaceCombat } from "./space-combat.ts";
import { lunarHeight, lunarRegion } from "./lunar.ts";

const TAU=2*Math.PI;
const axis=new T.Vector3(0,0,1);
const up=new T.Vector3(0,1,0);
const scratch=new T.Object3D(), shade=new T.Color();
const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
const hash=(v:number)=>{ const n= Math.sin(v*23.921+137.1)*43758.545; return n-Math.floor(n); };

function batch(group:T.Group,geometry:T.BufferGeometry,count:number) {
  const m=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:geometry.hasAttribute("color"),
    side:T.DoubleSide,toneMapped:false,fog:false}),count);
  m.count=0;
  m.frustumCulled=false;
  m.setColorAt(0,shade.set(0xffffff));
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.instanceColor!.setUsage(T.DynamicDrawUsage);
  group.add(m);
  return m;
}

function put(mesh:T.InstancedMesh,at:T.Vector3,q:T.Quaternion,x:number,y:number,z:number,color:number|T.Color) {
  if(mesh.count>=mesh.instanceMatrix.count)return;
  scratch.position.copy(at);
  if(q!==scratch.quaternion)scratch.quaternion.copy(q);
  scratch.scale.set(x,y,z);
  scratch.updateMatrix();
  mesh.setMatrixAt(mesh.count,scratch.matrix);
  mesh.setColorAt(mesh.count++,typeof color==="number"?shade.set(color):color);
}
function finish(m:T.InstancedMesh) {
  m.visible=m.count>0;
  if(m.visible) m.instanceMatrix.needsUpdate=m.instanceColor!.needsUpdate=true;
}

// A base quente acompanha a rocha. O rastro se afina e perde brilho
// na direção oposta ao movimento relativo observado pelo piloto.
function wake() {
  const cone=new T.ConeGeometry(1,1,10,4,true).translate(0,.5,0).rotateX(Math.PI/2);
  const positions=cone.getAttribute("position");
  const color=new T.BufferAttribute(new Float32Array(positions.count*3),3);
  for(let i=0;i<positions.count;i++) {
    const heat=(1-positions.getZ(i))**3;
    color.setXYZ(i,heat,heat*heat,heat**3);
  }
  return cone.setAttribute("color",color);
}

function stone(detail:number) {
  const g=new T.IcosahedronGeometry(1,detail);
  const p=g.getAttribute("position");
  const color=new T.BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const h=1+.15*Math.sin(8*x+z*4)*Math.sin(7*y+z*7)+.12*Math.cos(5*z-3*x);
    p.setXYZ(i,x*h,y*h,z*h);
  }
  g.computeVertexNormals();
  const normal=g.getAttribute("normal");
  for(let i=0;i<p.count;i++) {
    const lit=.25+.57*Math.max(0,normal.getY(i)*.8-normal.getX(i)*.53+normal.getZ(i)*.3)+hash(Math.floor(i/3))*.18;
    color.setXYZ(i,lit,lit*.98,lit*1.03);
  }
  return g.setAttribute("color",color);
}

// Interceptador com duas quilhas inclinadas, cabine em cunha, placas de
// cerâmica e dois motores externos. Uma geometria compartilhada pela patrulha.
function interceptor() {
  const vertices:number[]=[],colors:number[]=[];
  function face(color:number,...points:number[][]) {
    for(let i=1;i<points.length-1;i++) {
      vertices.push(...points[0],...points[i],...points[i+1]);
      for(let k=0;k<3;k++) colors.push(...shade.set(color).toArray());
    }
  }
  for(const sign of [-1,1]) {
    const p=(x:number,y:number,z:number)=>[sign*x,y,z];
    const tip=p(0,-.04,1.22),back=p(0,0,-.92),root=p(.28,.015,-.42);
    const canopy=p(0,.235,.06),bay=p(.18,.1,.41),jaw=p(.23,-.15,.12);
    face(0xb6c3ca,tip,bay,root);
    face(0x435579,tip,jaw,root);
    face(0x1d2948,tip,p(0,-.22,-.44),jaw);
    face(0x253550,root,back,canopy,bay);
    face(0xf39250,canopy,bay,p(0,.09,.71));
    face(0xf4d9a7,tip,p(0,.09,.71),bay);
    face(0x8194a9,root,back,p(.16,.42,-.84));
    const wing=p(1.32,.16,-.48), hinge=p(.41,0,.3);
    face(0x465276,p(.17,-.04,.46),hinge,wing,root);
    face(0xc1cdd2,root,wing,p(.63,.04,-.72),back);
    face(0xb74a33,hinge,p(.63,.15,.94),p(.73,.12,.81),p(.77,.01,-.71),p(.49,.01,-.77));
    face(0xffae62,p(.64,.08,.83),p(.68,.09,.62),p(.68,.08,-.53),p(.64,.08,-.65));
    face(0x657695,p(.44,-.06,.28),p(.62,-.37,.73),p(.7,-.18,-.6));
    face(0xfd5932,wing,p(1.11,.18,-.46),p(1.17,.18,.06));
    for(let j=0;j<8;j++) {
      const nozzle=(k:number,z:number,r:number)=>p(.608+.13*r*Math.cos(k*TAU/8),.13*r*Math.sin(k*TAU/8),z);
      face(j<4?0x92a2ba:0x36415b,nozzle(j,.56,.71),nozzle(j+1,.56,.71),nozzle(j+1,-.67,1),nozzle(j,-.67,1));
      face(0xff7434,p(.608,0,.59),nozzle(j,.565,.62),nozzle(j+1,.565,.62));
      face(0x73eaff,p(.608,0,-1.34),nozzle(j,-.68,.9),nozzle(j+1,-.68,.9));
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  return geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
}

const lunarPalette = {
  "Coroa de Gelo":      [0xe6ecff,0x70d5f9,0x4b88bb],
  "Montes de Vidro":    [0xc0c1de,0xb6a2fc,0x805ac0],
  "Mar de Basalto":     [0x85899e,0xffb573,0xbb5733],
  "Vale dos Ecos":      [0xcdbeb8,0x9dede2,0x49727f],
  "Planície das Cinzas":[0xc5c5ca,0xe0c78c,0x8a734c],
} as const;

class MoonPatch {
  root=new T.Group();
  anchor=new T.Vector3(0,0,0);
  axes=new T.Quaternion();
  inverse=new T.Quaternion();
  floor=new T.BufferGeometry();
  terrain:T.Mesh;
  rocks=batch(this.root,stone(0),1200);
  spires=batch(this.root,new T.OctahedronGeometry(1),400);
  shadow:T.Mesh;
  private width=0;

  constructor(parent:T.Group) {
    parent.add(this.root);
    // Recorta apenas os afloramentos entre a lente e o jogador. As
    // posições dos objetos permanecem fixas na superfície em qualquer rumo.
    for(const mesh of [this.rocks,this.spires]) {
      mesh.material.onBeforeCompile=shader=>{
        shader.uniforms.playerAt={value:parent.position};
        shader.vertexShader="uniform vec3 playerAt;\n"+shader.vertexShader.replace("#include <project_vertex>", `
          #include <project_vertex>
          vec3 center=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
          vec3 viewLine=cameraPosition-playerAt;
          float f=clamp(dot(center-playerAt,viewLine)/max(.01,dot(viewLine,viewLine)),0.,1.);
          float radius=max(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
          if(distance(center,playerAt+viewLine*f)<1.1+radius*1.25) gl_Position=vec4(0.,0.,2.,1.);
        `);
      };
    }
    this.terrain=new T.Mesh(this.floor,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}));
    this.terrain.frustumCulled=false;
    this.shadow=new T.Mesh(new T.CircleGeometry(1,22),new T.MeshBasicMaterial({color:0x192340,transparent:true,
      opacity:.53,depthWrite:false,fog:false}));
    this.shadow.renderOrder=11;
    parent.add(this.shadow);
    this.root.add(this.terrain);
  }

  private grid(width:number) {
    this.width=width;
    const count=(width+1)*(width+1);
    const faces:number[]=[];
    for(let j=0;j<width;j++)for(let i=0;i<width;i++) {
      const k=j*(width+1)+i;
      faces.push(k,k+width+1,k+1,k+1,k+width+1,k+width+2);
    }
    this.floor.setIndex(faces);
    for(const key of ["position","color"])
      this.floor.setAttribute(key,new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
  }

  private rebuild(v:Voyage,low:boolean) {
    this.anchor.copy(v.normal).multiplyScalar(MOON);
    this.axes.copy(v.axes);
    this.inverse.copy(this.axes).invert();
    if(!this.width)this.grid(low?80:128);
    const size=this.width;
    const pos=this.floor.getAttribute("position"),color=this.floor.getAttribute("color");
    const coord=(i:number)=>{
      const t=i*2/size-1;
      return t*(51+541*Math.pow(Math.abs(t),4));
    };
    for(let j=0,k=0;j<=size;j++)for(let i=0;i<=size;i++,k++) {
      a.set(coord(i),0,coord(j)).applyQuaternion(this.axes).add(this.anchor).normalize();
      const h=lunarHeight(a);
      const rock=.69+.15*Math.sin(149*a.z+73*a.y)+.12*Math.sin(410*a.x-266*a.y)
        +.062*Math.sin(3200*a.z+4030*a.x)+.14*hash(Math.floor(a.x*3400)+Math.floor(a.y*3400)*1387+Math.floor(a.z*3400)*883);
      a.multiplyScalar(MOON+h).sub(this.anchor).applyQuaternion(this.inverse);
      pos.setXYZ(k,a.x,a.y,a.z);
      color.setXYZ(k,rock,rock,rock);
    }
    this.floor.computeVertexNormals();
    const normals=this.floor.getAttribute("normal");
    const light=b.set(-.57,.61,-.55).normalize().applyQuaternion(this.inverse);
    light.y=Math.abs(light.y)*.64+.25;
    light.normalize();
    const tint=shade.set(lunarPalette[lunarRegion(v.normal)][0]);
    for(let i=0;i<pos.count;i++) {
      const dot=a.fromBufferAttribute(normals,i).dot(light);
      const tone=(.105+.62*Math.max(0,dot))*color.getX(i);
      color.setXYZ(i,tone*tint.r+.012,tone*tint.g+.022,tone*tint.b+.046);
    }
    pos.needsUpdate=color.needsUpdate=true;
    this.scatter(v,low);
  }

  private scatter(v:Voyage,low:boolean) {
    // A mesma célula do cubo sempre produz as mesmas pedras e afloramentos,
    // mesmo depois de outra volta completa à Lua.
    this.rocks.count=this.spires.count=0;
    const n=v.normal, ax=Math.abs(n.x), ay=Math.abs(n.y), az=Math.abs(n.z);
    const face=ax>ay && ax>az ? 0 : ay>az?1:2;
    const s=Math.sign(n.getComponent(face)), u=(face+1)%3,w=(face+2)%3;
    const factor=MOON/(Math.max(ax,ay,az)*8);
    const i0=Math.round(n.getComponent(u)*factor), j0=Math.round(n.getComponent(w)*factor);
    const reach=low?13:19;
    const [,core,edge]=lunarPalette[lunarRegion(v.normal)];
    for(let j=j0-reach;j<=j0+reach;j++)for(let i=i0-reach;i<=i0+reach;i++) {
      const seed=(i*8123+j*3913+face*81)*s;
      const r=hash(seed);
      if(r<.31) continue;
      a.setComponent(face,MOON*s).setComponent(u,(i+hash(seed+1))*8).setComponent(w,(j+hash(seed+2))*8).normalize();
      a.multiplyScalar(MOON+lunarHeight(a)).sub(this.anchor).applyQuaternion(this.inverse);
      if(a.length()>reach*8)continue;
      const scale=.12+Math.pow(hash(seed+4),5)*2.42;
      scratch.rotation.set(r*2,r*TAU,r*4);
      put(this.rocks,a,scratch.quaternion,scale*1.25,scale*.9,scale,r>.6?0x808796:0x565567);
      if(r<.955)continue;
      const length=1.5+4.3*hash(seed+6);
      for(let k=-1;k<=1;k++) {
        const h=(k===0?1:.55)*length;
        scratch.rotation.set(.15,r*3,k*.43);
        b.set(a.x-k*.61,a.y+h*.49,a.z);
        put(this.spires,b,scratch.quaternion,.21*h,h,.16*h, k===0 ? core : edge);
        b.y+=h*.38;
        put(this.spires,b,scratch.quaternion,.091*h,h*.7,.12*h,0xdcf9ff);
      }
    }
    finish(this.rocks);finish(this.spires);
  }

  update(v:Voyage, low:boolean) {
    const distance=this.anchor.distanceTo(a.copy(v.normal).multiplyScalar(MOON));
    if(distance>(v.clearance<52?10:45) || !this.width) this.rebuild(v,low);
    this.root.quaternion.copy(v.inv).multiply(this.axes);
    this.root.position.copy(this.anchor).add(v.moon).sub(v.pos).applyQuaternion(v.inv);
    this.shadow.visible=v.clearance<6;
    if(this.shadow.visible) {
      this.shadow.position.set(0,.065-v.clearance,0);
      this.shadow.rotation.x=-Math.PI/2;
      this.shadow.scale.set(.58+.17*v.clearance,.37+.12*v.clearance,1);
    }
  }
}

export class SpaceView {
  readonly group=new T.Group();
  private rocks=batch(this.group,stone(2),36);
  private ships=batch(this.group,interceptor(),6);
  private trails=batch(this.group,wake(),64);
  private embers=batch(this.group,new T.OctahedronGeometry(1),1152);
  private rings=batch(this.group,new T.TorusGeometry(1,.026,4,40),24);
  private q=new T.Quaternion();
  private moon?:MoonPatch;
  private drift=new T.Vector3();
  private lastTime=0;
  private particles=Array.from({length:340},(_,i)=>new T.Vector3(hash(i),hash(i+177),hash(i+870)).multiplyScalar(168).subScalar(84));

  constructor(scene:T.Scene) {
    this.group.name="Entre Valdória e a Lua";
    // A atmosfera é desenhada no passe transparente. As rochas, os
    // disparos e as patrulhas precisam aparecer também na órbita baixa.
    for (const mesh of [this.rocks,this.ships,this.embers,this.rings,this.trails]) {
      mesh.renderOrder=10;
      mesh.material.transparent=true;
      mesh.material.side=T.FrontSide;
    }
    this.ships.material.side=T.DoubleSide;
    this.ships.material.forceSinglePass=true;
    this.trails.renderOrder=11;
    this.trails.material.depthWrite=false;
    this.trails.material.side=T.DoubleSide;
    this.trails.material.forceSinglePass=true;
    this.trails.material.blending=T.AdditiveBlending;
    this.trails.material.opacity=.32;
    scene.add(this.group);
  }

  groundAt(v:Voyage,x:number,z:number) {
    a.set(x,0,z).applyQuaternion(v.axes).addScaledVector(v.normal,MOON).normalize();
    return lunarHeight(a)-v.moonGap;
  }

  update(v:Voyage, combat:SpaceCombat,x:number,y:number,z:number,t:number,low:boolean,steady:boolean) {
    this.group.position.set(x,y,z);
    this.rocks.count=this.ships.count=this.trails.count=this.embers.count=this.rings.count=0;
    const surface=v.onMoon && v.clearance<417;
    if(surface) this.moon??=new MoonPatch(this.group);
    if(this.moon) {
      this.moon.root.visible=surface;
      this.moon.shadow.visible=false;
      if(surface)this.moon.update(v,low);
    }
    // Fragmentos próximos dão paralaxe mesmo nos trechos sem combate.
    const dt=Math.max(0,Math.min(.1,t-this.lastTime));
    this.lastTime=t;
    this.drift.copy(v.drift).multiplyScalar(dt*60);
    if(!surface && v.clearance>95) {
      const speed=this.drift.length()/(dt||1);
      const streak=steady?.11:Math.min(3.1,.08+speed*.0072);
      const dir=speed>0 ? a.copy(this.drift).normalize() : up;
      this.q.setFromUnitVectors(axis,dir);
      for(let i=0;i<(low?204:this.particles.length);i++) {
        const p=this.particles[i].sub(this.drift);
        for(let j=0;j<3;j++)p.setComponent(j,T.MathUtils.euclideanModulo(p.getComponent(j)+84,168)-84);
        if(p.lengthSq()<65 || p.lengthSq()>7000)continue;
        const width=i%5?.073:.13;
        put(this.embers,p,this.q,width,width,streak*(.4+.6*hash(i)), i%4?0x98bce3:0xffd4af);
      }
    }
    for(const actor of combat.actors) {
      if(actor.hp<=0)continue;
      const {at,radius:r,age,id,flash}=actor;
      if(actor.kind==="rock") {
        scratch.rotation.set(age*.27+id,id*2.17+age*.41,.36*age);
        put(this.rocks,at,scratch.quaternion,r,r*.91,r*1.1,flash>0?0xffdf8f:0xc4a296);
        const tail=c.copy(v.drift).multiplyScalar(60).sub(actor.velocity);
        if(tail.lengthSq()>1) {
          this.q.setFromUnitVectors(axis,tail.normalize());
          const length=(4.4+hash(id+502)*2+Math.sin(age*9+id)*.32)*r;
          put(this.trails,at,this.q,r*1.14,r*1.14,length,0xff7515);
          for(let i=0;i<(low?12:18);i++) {
            const h=hash(id*19+i), k=(h+age*(.68+.3*h))%1;
            const angle=TAU*hash(id*11+i);
            b.set(Math.cos(angle),Math.sin(angle),0).multiplyScalar(r*(1.1-k*.27))
              .applyQuaternion(this.q).addScaledVector(tail,length*k).add(at);
            const s=r*(1-k)*(.043+.07*h);
            put(this.embers,b,this.q,s,s,s*(5+hash(i)*8),i%3?0xff6719:0xffca66);
          }
        }
        for(let i=0;i<(low?5:10);i++) {
          const angle=TAU*hash(id+i);
          a.set(Math.sin(angle)*r*.92,Math.cos(angle)*r*.92,.42*r*Math.sin(i*3)).applyQuaternion(scratch.quaternion).add(at);
          put(this.embers,a,scratch.quaternion,.08*r,.096*r,.21*r,i%2?0xff9034:0xff4513);
        }
      } else if(actor.kind==="ship") {
        const target=b.copy(at).negate().normalize();
        this.q.setFromUnitVectors(axis,target).multiply(scratch.quaternion.setFromAxisAngle(axis,Math.sin(id+age*1.15)*.52));
        put(this.ships,at,this.q,r*.88,r*.88,r*.88,flash>0?0xffae69:0xffffff);
        const charge=T.MathUtils.clamp(1-actor.reload/.95,0,1);
        for(const sign of [-1,1]) {
          a.set(.54*r*sign,.022*r,.58*r).applyQuaternion(this.q).add(at);
          put(this.embers,a,this.q,.51+charge,.51+charge,1+charge*2,charge>.63?0xffefbd:0xff4211);
        }
        if(charge>0 && age<14) {
          a.copy(at).addScaledVector(target,r*.82);
          const width=r*(1.4-charge);
          put(this.rings,a,this.q,width,width,width,0xff6932);
        }
      } else {
        this.q.setFromUnitVectors(axis,a.copy(at).normalize());
        put(this.embers,at,this.q,1.09,1.09,4.8,0xff3317);
        put(this.embers,at,this.q,.5,.5,6,0xffef96);
      }
    }
    for(const beam of combat.beams) {
      const len=a.subVectors(beam.to,beam.from).length();
      this.q.setFromUnitVectors(axis,a.normalize());
      b.lerpVectors(beam.to,beam.from,.5);
      const width=(.058+len*.0016)*(1-beam.time/.1);
      put(this.embers,b,this.q,width,width,len*.5,0xffe696);
    }
    for(const e of combat.blasts) {
      const u=e.time/.9, size=e.size;
      const heat=1-u, width=(.35+2.9*u)*size;
      if(u<.38) {
        this.q.identity();
        const ball=size*(1.37+u)*(1-u/.38)*(steady?.65:1);
        put(this.embers,e.at,this.q,ball,ball,ball,u<.19?0xffffcf:0xff8424);
      }
      this.q.setFromUnitVectors(axis,c.copy(e.at).normalize());
      if(u<.72) put(this.rings,e.at,this.q,width,width,width,e.ship?0x72dcff:0xffad42);
      for(let i=0;i<(low?16:36);i++){
        const k=i+e.seed*51;
        const scale=size*heat*(.043+hash(k+9)*.105);
        a.set(hash(k)-.5,hash(k+30)-.5,hash(k+80)-.5).normalize();
        this.q.setFromUnitVectors(axis,a);
        a.multiplyScalar(size*(.42+u*(1.4+hash(k+5)*2.7))).add(e.at);
        put(this.embers,a,this.q,scale,scale,scale*3.7,u>.55?0xa34723:i%3?0xff801c:0xfffca5);
      }
    }
    for(const m of [this.rocks,this.ships,this.trails,this.embers,this.rings])finish(m);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse(o=>{
      if(o instanceof T.InstancedMesh)o.dispose();
      if(o instanceof T.Mesh) {o.geometry.dispose();o.material.dispose();}
    });
  }
}
