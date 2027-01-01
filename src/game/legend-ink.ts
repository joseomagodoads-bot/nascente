import * as THREE from "three";
import type { Ink, Stage, V } from "./legend-stage";

// Faces coloridas num lote, luz e fitas em outro. A espessura é projetada
// no espaço da câmera para que um corte vertical não suma visto de lado.
const STRIDE = 13;
const vert = `
attribute vec4 tint;
attribute vec3 axis;
attribute vec3 offsetMode;
varying vec4 rgba;
varying vec3 style;
void main(){
  vec4 p = modelViewMatrix * vec4(position, 1.);
  vec3 d = mat3(modelViewMatrix) * axis;
  style = vec3(0.);
  if(offsetMode.z > .5){
    style = vec3(offsetMode.xy, 2.);
    p.xy += axis.x * offsetMode.xy;
  }else if(offsetMode.z < -.5){
    vec2 projected = d.xy * max(.01,-p.z) + p.xy*d.z;
    vec2 n = projected / max(.00001,length(projected));
    p.xy += (vec2(n.y,-n.x) * offsetMode.x + n * offsetMode.y) * abs(offsetMode.z+1.);
    style = vec3(offsetMode.x, 0., 1.);
  }
  rgba = vec4(pow(tint.rgb,vec3(2.2)),tint.a);
  gl_Position = projectionMatrix * p;
}`;
const frag = `
varying vec3 style;
varying vec4 rgba;
void main(){
  vec4 c = rgba;
  if(style.z > 1.5){
    float q=dot(style.xy,style.xy);
    c.a *= max(0., exp(-q*5.)-.00674);
  }else if(style.z > .5){
    float d=abs(style.x);
    c.rgb += vec3(.36)*(1.-smoothstep(.0,.24,d));
    c.a *= (1.-smoothstep(.0,1.,d))*(.33+.95*(1.-smoothstep(.02,.35,d)));
  }
  gl_FragColor = c;
  #include <colorspace_fragment>
}`;
class Batch {
  private readonly data: THREE.InterleavedBuffer;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  count = 0;
  readonly capacity: number;
  constructor(capacity: number, additive: boolean) {
    this.capacity = capacity;
    const geo = new THREE.BufferGeometry();
    this.data = new THREE.InterleavedBuffer(new Float32Array(capacity * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
    for (const [name, n, offset] of [["position", 3, 0], ["tint", 4, 3], ["axis", 3, 7], ["offsetMode", 3, 10]] as const)
      geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, n, offset));
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, transparent: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false, forceSinglePass: true, toneMapped: false,
    }));
    this.mesh.renderOrder = additive ? 9 : 8;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  vertex(p: V, col: number, alpha: number, dx=0, dy=0, dz=0, a=0, b=0, k=0) {
    const d=this.data.array;
    let i=this.count++ * STRIDE;
    d[i++]=p[0]; d[i++]=p[1]; d[i++]=p[2];
    d[i++]=(col>>16 & 255)/255; d[i++]=(col>>8 & 255)/255; d[i++]=(col & 255)/255; d[i++]=alpha;
    d[i++]=dx; d[i++]=dy; d[i++]=dz; d[i++]=a; d[i++]=b; d[i]=k;
  }
  flush() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.setDrawRange(0,this.count);
    if (this.count) {
      this.data.clearUpdateRanges();
      this.data.addUpdateRange(0,this.count*STRIDE);
      this.data.needsUpdate = true;
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
const QUAD = [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]] as const;
function ball(detail: number) {
  const g = new THREE.IcosahedronGeometry(1, detail), v = g.getAttribute("position");
  const pts = Array.from({length:v.count}, (_,i):V => [v.getX(i), v.getY(i), v.getZ(i)]);
  g.dispose();
  return pts;
}
const spheres = [ball(0),ball(1)];
export class LegendInk implements Ink {
  private faces = new Batch(18000, false);
  private light = new Batch(18000, true);
  low = false;
  constructor(scene: THREE.Scene) { scene.add(this.faces.mesh, this.light.mesh); }
  render(s: Stage, low: boolean) {
    this.low = low;
    this.faces.count = this.light.count = 0;
    s.paint(this);
    for (const batch of [this.faces, this.light]) {
      batch.mesh.position.set(...s.center);
      batch.mesh.rotation.y = Math.atan2(s.forward[0], s.forward[2]);
      batch.mesh.scale.x = -1;
      batch.flush();
    }
  }
  clear() { this.faces.mesh.visible = this.light.mesh.visible = false; }
  dispose() { this.faces.dispose(); this.light.dispose(); }
  line(a: V, b: V, width: number, color: number, alpha=1) {
    if (alpha<=0 || width<=0 || this.light.count+6>this.light.capacity) return;
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2];
    for (const [side,end] of QUAD) this.light.vertex(end<0?a:b,color,alpha,x,y,z,side,end*.1,-1-width*1.45);
  }
  path(points: V[], width: number, color: number, alpha=1) {
    for(let i=1;i<points.length;i++) this.line(points[i-1],points[i],width,color,alpha);
  }
  tri(a: V, b: V, c: V, color: number, alpha=1) {
    if (alpha<=0 || this.faces.count+3>this.faces.capacity) return;
    this.faces.vertex(a,color,alpha); this.faces.vertex(b,color,alpha); this.faces.vertex(c,color,alpha);
  }
  glow(p: V, radius: number, color: number, alpha=1) {
    if(alpha<=0 || radius<=0 || this.light.count+6>this.light.capacity) return;
    for (const [x,y] of QUAD) this.light.vertex(p,color,alpha,radius,0,0,x,y,1);
  }
  ring([x,y,z]: V, radius: number, width: number, color: number, alpha=1, plane:"xz"|"xy"|"yz"="xz") {
    const n = this.low ? 24 : 48;
    let last: V | undefined;
    for(let i=0;i<=n;i++) {
      const a=i*2*Math.PI/n, c=radius*Math.cos(a), s=radius*Math.sin(a);
      const p:V=plane==="xy"?[x+c,y+s,z]:plane==="yz"?[x,y+c,z+s]:[x+c,y,z+s];
      if(last) this.line(last,p,width,color,alpha);
      last=p;
    }
  }
  orb([x,y,z]:V, radius:number, color:number, alpha=1) {
    if(radius<=0 || alpha<=0) return;
    const pts = spheres[!this.low && radius>.59 ? 1 : 0];
    if(this.faces.count+pts.length>this.faces.capacity) return;
    for(const p of pts) this.faces.vertex([x+p[0]*radius,y+p[1]*radius,z+p[2]*radius],color,alpha);
  }
  shard(a:V,b:V,r:number,color:number,alpha=1) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], l=Math.hypot(dx,dy,dz);
    if (l<1e-5 || alpha<=0) return;
    const h=Math.hypot(dx,dz), u=h>1e-6?dz/h:1, v=h>1e-6?-dx/h:0;
    const px=dy*v/l, py=(dz*u-dx*v)/l, pz=-dy*u/l;
    let last: V | undefined;
    for(let i=0;i<=4;i++) {
      const s=Math.sin(i*Math.PI/2)*r,c=Math.cos(i*Math.PI/2)*r;
      const p:V=[a[0]+.32*dx+c*u+s*px,a[1]+.32*dy+s*py,a[2]+.32*dz+c*v+s*pz];
      if(last) {
        this.tri(last,p,b,color,alpha*(i%2?.72:1));
        this.tri(last,p,a,color,alpha*.54);
      }
      last=p;
    }
  }
}
