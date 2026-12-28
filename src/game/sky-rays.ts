import * as THREE from "three";

// Um circuito fechado. A primeira passagem conduz da fogueira ao Arco.
// O banco sobe antes de contornar as torres e passa ao lado das pistas de pouso.
const ROUTE = new THREE.CatmullRomCurve3([
  [512,92,602],[512,113,584],[512,123,566],[493,129,548],
  [468,132,546],[451,135,530],[487,144,506],[532,149,509],
  [559,151,531],[573,139,554],[550,118,574],[535,99,604],[519,91,613],
].map(p=>new THREE.Vector3(...p)),true);

const PERIOD=43;
const GROUPS=[[0,1],[.33,.95],[.66,1.1],[-.013,.59],[.316,.67],[.644,.63]];
type Vertex = { x:number; y:number; z:number; bend:number; wave:number };

/** Fauna decorativa. As faces de cima e de baixo, as caudas e todas as
 * nadadeiras são enviadas de uma vez. Sem sombra, luz ou textura extra. */
export class SkyRays {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
  private readonly vertices:Vertex[]=[];
  private readonly pos:THREE.BufferAttribute;
  private readonly count:number;
  private readonly loc=new THREE.Vector3();
  private readonly ahead=new THREE.Vector3();
  private readonly side=new THREE.Vector3();
  private readonly up=new THREE.Vector3();
  private readonly work=new THREE.Vector3();
  private last=-1;

  constructor(scene: THREE.Scene) {
    const indices:number[]=[], colors:number[]=[];
    const teal=0x20c3be, deep=0x103154, white=0xb6fffa, gold=0xffcb65;
    const point=(x:number,y:number,z:number,col:number,wave=0)=>{
      colors.push(...new THREE.Color(col).toArray());
      return this.vertices.push({x,y,z,bend:Math.abs(x)**1.42*.32,wave})-1;
    };
    const bridge=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,b,d,c);
    // A frente é arredondada e as pontas ficam para trás. As manchas
    // douradas acompanham a borda, mesmo quando a nadadeira se curva.
    for (const sign of [1,-1]) {
      let prev:number[]=[];
      for (const [x,front,back,h] of [[0,1.27,-1.09,.33],[.28,1.2,-1,.26],[.52,1,-.71,.18],
           [.96,.81,-.62,.113],[1.63,.49,-.79,.073],[2.23,.02,-.96,.041],[2.9,-.98,-1.08,.014]]) {
        const row=[
          point(x*sign,0,front,x<.5?white:gold),
          point(x*sign,h*.88,front*.84+back*.16,teal),
          point(x*sign,h,front*.54+back*.46,x>2?teal:deep),
          point(x*sign,h*.43,front*.13+back*.87,deep),
          point(x*sign,0,back,teal),
          point(x*sign,-h*.81,front*.6+back*.4,white)
        ];
        if(prev.length) for(let i=0;i<row.length;i++) {
          const next=(i+1)%row.length;
          bridge(prev[i],prev[next],row[i],row[next]);
        }
        prev=row;
      }
      const tip=point(sign*.47,-.05,1.84,gold);
      indices.push(tip,point(sign*.21,0,1.13,white),point(sign*.55,.13,.88,teal));
      indices.push(point(.29*sign,.226,.76,deep),point(.45*sign,.179,.73,deep),
        point(.32*sign,.22,.94,gold));
    }
    let last=0;
    for(let j=0;j<=12;j++){
      const s=j/12, z=-.82-s*3.7, width=(1-s)*.108+.022+(j===11?.09:0);
      const shade=j>9?gold:teal;
      const at=point(-width,0,z,shade,s);
      point(width,0,z,shade,s); point(0,width,z,white,s);
      if(j) {
        bridge(last,last+1,at,at+1);
        bridge(last,last+2,at,at+2);
        bridge(last+1,last+2,at+1,at+2);
      }
      last=at;
    }
    const g=new THREE.BufferGeometry();
    const n=this.vertices.length;
    this.count=indices.length;
    this.pos=new THREE.BufferAttribute(new Float32Array(n*GROUPS.length*3),3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position",this.pos);
    g.setAttribute("color",new THREE.Float32BufferAttribute(GROUPS.flatMap(()=>colors),3));
    g.setIndex(GROUPS.flatMap((_,i)=>indices.map(k=>k+i*n)));
    this.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
    this.mesh.name="Arraias da Aurora";
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    scene.add(this.mesh);
  }

  update(x:number,y:number,z:number,t:number,low:boolean) {
    const show=y>28 && y<208 && (x-512)**2+(z-560)**2<(low?167:230)**2;
    const count=low?3:GROUPS.length;
    if(!show){ this.mesh.visible=false; return; }
    const geo=this.mesh.geometry;
    if(this.mesh.visible && geo.drawRange.count===count*this.count && t>=this.last &&
        t-this.last<(low?1/24:1/65)) return;
    this.last=t;
    this.mesh.visible=true;
    let i=0;
    for(let j=0;j<count;j++) {
      const [offset,size]=GROUPS[j];
      const u=(t/PERIOD+offset+1)%1;
      ROUTE.getPointAt(u,this.loc);
      ROUTE.getTangentAt(u,this.ahead);
      this.side.crossVectors(this.ahead,THREE.Object3D.DEFAULT_UP).normalize();
      this.side.applyAxisAngle(this.ahead,.16*Math.sin(u*Math.PI*8));
      this.up.crossVectors(this.side,this.ahead);
      if(j>=3) this.loc.addScaledVector(this.side,3.75).addScaledVector(this.up,1.6);
      const phase=2.4*t+j*1.7;
      this.loc.y+=.57*Math.sin(phase-.76);
      for(const v of this.vertices) {
        const lag=phase-.44*Math.abs(v.x)+.6*v.z;
        const a=v.x+.36*v.wave*Math.cos(lag);
        const b=v.y+v.bend*Math.sin(lag)+.44*v.wave*Math.sin(lag);
        this.work.copy(this.loc).addScaledVector(this.side,a*size)
          .addScaledVector(this.up,b*size).addScaledVector(this.ahead,v.z*size);
        this.pos.setXYZ(i++,this.work.x,this.work.y,this.work.z);
      }
    }
    geo.setDrawRange(0,count*this.count);
    this.pos.needsUpdate=true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
