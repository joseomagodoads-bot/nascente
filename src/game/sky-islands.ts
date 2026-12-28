import { M } from "@/game/blocks";
import { Blueprint } from "@/game/structures";

/** Posições relativas à fogueira. Cada ponto de pouso é chão real da malha
 * de blocos, sujeito às mesmas edições e à mesma persistência do continente. */
export const SKY_ISLANDS = [
  { id:"arco", name:"Arco do Vento", x:512, y:104, z:565, r:11 },
  { id:"jardim", name:"Jardim Suspenso", x:467, y:119, z:544, r:13 },
  { id:"farol", name:"Farol da Aurora", x:553, y:128, z:534, r:12 },
] as const;
type Isle = typeof SKY_ISLANDS[number];
const plans = new Map<Isle, Blueprint>();

export function islandHere({x,y,z}:{x:number;y:number;z:number}) {
  return SKY_ISLANDS.find(s => Math.abs(y - s.y) <= 14 && Math.hypot(x-s.x, z-s.z) <= s.r + 2);
}

export function skyPlan(s: Isle) {
  const cached = plans.get(s);
  if (cached) return cached;
  const b = new Blueprint(s.r, -15, 16);
  // Costas assimétricas, uma ponta de rocha escura e veios de quartzo expostos.
  for (let x=-s.r; x<=s.r; x++) for (let z=-s.r; z<=s.r; z++) {
    const a = Math.atan2(z, x);
    const edge = s.r - 1.45 + .6*Math.sin(3*a+s.x) + .52*Math.cos(5*a) + .48*Math.sin(7*a+s.z);
    const radial = Math.hypot(x,z*1.06) / edge;
    if (radial > 1) continue;
    const ridge = Math.cos(z*.95+x*.49) + Math.sin(x*.86-z*.42);
    const depth = Math.max(1,Math.floor(1.6+11*(1-radial)**1.44+ridge));
    b.set(x,0,z,radial < .85 ? M.HOLY : M.LIME);
    for (let y=-1; y>=-depth; y--)
      b.set(x,y,z,y===-1 ? M.DIRT : ridge > 1.49 ? M.QUARTZITE : y<-6 ? M.SLATE : M.ANDESITE);
    if (depth>5 && ridge>1.6) b.set(x,-depth-1,z,M.CRYSTAL);
  }
  // Rosa dos ventos. O centro tem espaço livre para um pouso vertical.
  b.ring(0,0,0,4,0,0,M.MBRICK);
  b.ring(0,0,3.25,4,0,0,M.GOLD);
  b.box(-3,0,0,3,0,0,M.CARVED);
  b.box(0,0,-3,0,0,3,M.CARVED);
  b.set(0,0,0,M.RUNE);
  if (s.id === "arco") {
    // As duas nervuras formam um vão por onde o jogador pode voar.
    for (const a of [-1,1]) {
      for (let h=1;h<=9;h++) {
        const r = h<5 ? 6 : Math.round(6*Math.sqrt(1-((h-4)/6)**2));
        b.box(a*r-1,h,-5,a*r+1,h,-4,h===5 || h===9 ? M.GOLD : M.QUARTZBRICK);
        b.set(a*r,h,-3,h===5 ? M.HOLYLAMP : M.CARVED);
      }
      b.box(a*6,0,-5,a*6,0,2,M.MBRICK);
      b.lampPost(a*6,2,M.HOLYBEAM,M.HOLYLAMP);
    }
    b.box(-4,10,-5,4,10,-4,M.MBRICK);
    b.box(-2,11,-5,2,11,-4,M.GOLD);
    b.set(0,10,-3,M.HOLYLAMP);
    b.box(-1,0,4,1,0,10,M.HOLYPLANK);
  } else if (s.id === "jardim") {
    for (const a of [-1,1]) for (const k of [-1,1]) {
      b.tree(a*6,k*6,1,a===k?6:4,M.HOLYBEAM,M.GOLDLEAF);
      b.lampPost(a*4,k*4,M.QUARTZBRICK,M.HOLYLAMP);
      b.box(a*7,1,k*2,a*7,1,k*2,M.ROSE);
    }
    b.box(-10,0,-1,11,0,1,M.HOLYPLANK);
    b.box(-1,0,-10,1,0,10,M.HOLYPLANK);
    b.set(0,0,0,M.RUNE);
  } else {
    b.ring(0,-5,0,3,1,2,M.ONYXBRICK);
    b.ring(0,-5,0,2,3,9,M.MBRICK);
    for(const h of [3,8,10,13]) b.ring(0,-5,0,h===10?3:2,h,h,M.GOLD);
    b.ring(0,-5,0,1.8,11,12,M.HOLYLAMP);
    b.set(0,14,-5,M.CRYSTAL);
    for (const side of [-1,1]) {
      b.box(side*5,1,2,side*5,5,2,M.ONYXBRICK);
      b.set(side*5,6,2,M.GOLD);
      b.set(side*5,7,2,M.HOLYLAMP);
    }
    b.box(-2,0,4,2,0,11,M.HOLYPLANK);
  }
  plans.set(s,b);
  return b;
}

/** Silhueta alada compartilhada pelo atlas e pelo minimapa. */
export function drawSkyMarker(ctx:CanvasRenderingContext2D, x:number, z:number, size:number) {
  ctx.save();
  ctx.translate(x,z);
  ctx.scale(size/10,size/10);
  ctx.beginPath();
  ctx.moveTo(-10,-5);
  ctx.lineTo(-3,-3);
  ctx.lineTo(0,0);
  ctx.lineTo(3,-3);
  ctx.lineTo(10,-5);
  ctx.lineTo(6,2);
  ctx.lineTo(0,6);
  ctx.lineTo(-6,2);
  ctx.closePath();
  ctx.lineJoin="round";
  ctx.strokeStyle="#082233";
  ctx.lineWidth=4;
  ctx.stroke();
  ctx.fillStyle="#5afce4";
  ctx.fill();
  ctx.fillStyle="#fff1a9";
  ctx.fillRect(-2,0,4,4);
  ctx.restore();
}
