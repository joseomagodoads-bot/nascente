import type { XYZ } from "./voyage.ts";

function hash(i:number,j:number) {
  let h = Math.imul(i,374761393) + Math.imul(j,668265263);
  h = Math.imul(h ^ (h >>> 13),1274126177);
  return ((h ^ (h >>> 16))>>>0)/4294967296;
}

// Bacias circulares com piso rebaixado, borda erguida e rocha ejetada.
// Projeção periódica do equador. O ruído 3D mantém os polos contínuos.
function bowls(x:number,z:number,size:number,count:number) {
  const a=x*count, b=z*count;
  const i=Math.floor(a),j=Math.floor(b), k=((i%count)+count)%count;
  const h=hash(k,j);
  const r=Math.hypot(a-i-.36-.28*h,b-j-.36-.28*hash(k,j+1))/(.14+.19*hash(k+1,j));
  if(r>1.24) return 0;
  const wall=Math.max(0,1-Math.abs(r-.94)/.3);
  return size*((.28+.6*h)*wall*wall-.82*Math.max(0,1-r*r));
}

export function lunarHeight(n:XYZ) {
  const x=n.x,y=n.y,z=n.z;
  const u=Math.atan2(x,y)/(2*Math.PI),v=Math.asin(Math.max(-1,Math.min(1,z)))/(2*Math.PI);
  const w=Math.min(1,6*(1-Math.abs(z)));
  return 22+11*Math.sin(21*x+16*z)*Math.cos(15*y-10*x)+4*Math.sin(126*z+71*y)*Math.sin(77*x-84*z)
    +.9*Math.sin(x*567+z*298)*Math.cos(y*468-z*242)
    +w*(bowls(u,v,28,29)+bowls(u,v,6.5,137)+bowls(u,v,.82,720));
}

export function lunarRegion(n: XYZ) {
  return n.z>.55 ? "Coroa de Gelo" : n.z<-.55 ? "Montes de Vidro" :
    n.x<-.42 ? "Vale dos Ecos" : n.y<-.25 ? "Mar de Basalto" : "Planície das Cinzas";
}
