import { isDoorSlot, M } from "@/game/blocks";
import { BLOCKS, blockIndex, type BlockId } from "@/game/content";
import { isDoor } from "@/game/door";
import { canPay, pay, type Cost, type ItemId } from "@/game/gear";
import type { OreId } from "@/game/ores";
import { MAX_PLACED, type Verdict } from "@/game/rules";
import type { Save } from "@/game/save";
import { cellKey, type World } from "@/game/world";

export const PLANS = {
  portico: {name:"Pórtico duplo", width:4, length:1, height:5, note:"Duas folhas no centro e balizas sobre os pilares."},
  guarita: {name:"Guarita", width:3, length:3, height:5, note:"Vigie a trilha pelas seteiras. As ameias protegem o terraço."},
  abrigo: {name:"Abrigo de mina", width:5, length:5, height:6, note:"Telhado de duas águas, janelas de vidro e fornalha pronta para fundir."},
} as const;
export type PlanId = keyof typeof PLANS;
type Point = {x:number; y:number; z:number};
type Piece = Point & {slot:number};
export type Layout = {id:PlanId; ore:OreId; cells:Piece[]; cost:Cost; volume:number};
export function layout(id:PlanId, ore:OreId): Layout {
  const cells:Piece[] = [];
  const bill = new Map<ItemId,number>();
  const add = (x:number,y:number,z:number,b:BlockId) => {
    const key: ItemId = `b:${b}`;
    bill.set(key,(bill.get(key)??0)+1);
    cells.push({x,y,z,slot:blockIndex(b)});
  };
  const door = `porta_${ore}` as const, tile = `piso_${ore}` as const, light = `baliza_${ore}` as const;
  const {width:w, length:l} = PLANS[id], mid = Math.floor(w/2);
  for(let z=0;z<l;z++) for(let x=0;x<w;x++) {
    const central = id==="portico" ? x===1 || x===2 : x===mid || (x>0 && x<w-1 && z>0 && z<l-1);
    add(x,0,z,central ? tile : "pedra_lavrada");
  }
  if (id==="portico") {
    for(const x of [0,3]) {
      add(x,1,0,"pedra_lavrada"); add(x,2,0,"pedra_esculpida");
      add(x,3,0,"pedra_lavrada"); add(x,4,0,light);
    }
    for(const x of [1,2]) { add(x,1,0,door); add(x,3,0,"madeira"); }
  } else {
    for(let y=1;y<=3;y++) for(let z=0;z<l;z++) for(let x=0;x<w;x++) {
      const end = z===0 || z===l-1, side = x===0 || x===w-1;
      if (!end && !side) continue;
      if (z===0 && x===mid && y<=2) {
        if (y===1) add(x,y,z,door);
        continue;
      }
      const post = side && end;
      if (id==="guarita" && !post && y===2) continue;
      const glazing = y===2 && (side && z===mid || z===l-1 && x===mid);
      add(x,y,z, y===3 && z===0 && x===mid ? light : post ? "pedra_lavrada" :
        glazing ? "vidro" : y===1 ? "pedra" : "madeira");
    }
    if(id==="guarita") {
      // Teto no terceiro nível. A abertura frontal mede dois blocos.
      add(1,3,1,"madeira");
      for(const x of [0,2]) for(const z of [0,2]) add(x,4,z,"pedra_esculpida");
    } else {
      add(1,1,3,"fornalha");
      for (let z=0;z<5;z++) {
        for(const x of [0,4]) add(x,4,z,"telha_vermelha");
        for(const x of [1,3]) add(x,4,z,"telha_marrom");
        add(2,4,z,z===4 ? light : "madeira");
        for(const x of [1,2,3]) add(x,5,z,x===2 ? "telha_marrom":"telha_vermelha");
      }
    }
  }
  // A ordem interna segue os apoios. Assenta paredes antes das travessas
  // e só então fecha o telhado, independentemente da rotação escolhida.
  const ordered: Piece[] = [], existing = new Set<string>();
  const key = (x:number,y:number,z:number) => [x,y,z].join("/");
  while(cells.length) {
    const i=cells.findIndex(({x,y,z,slot})=> y===0 || existing.has(key(x,y-1,z)) ||
      (!isDoorSlot(slot) && [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>existing.has(key(x+dx,y,z+dz)))));
    if(i<0) throw Error("Peça sem apoio em "+id);
    const [piece]=cells.splice(i,1);
    const {x,y,z,slot}=piece;
    if (slot<0 || existing.has(key(x,y,z))) throw Error("Planta inválida em "+id);
    ordered.push(piece);
    existing.add(key(x,y,z));
    if(isDoorSlot(slot)) existing.add(key(x,y+1,z));
  }
  return {id,ore,cells:ordered,cost:[...bill],volume:existing.size};
}
export type BuildSite = {
  world: World; save: Save; origin:Point; facing:number;
  may:(x:number,y:number,z:number)=>Verdict;
  wet:(x:number,y:number,z:number)=>boolean;
  busy:(x:number,y:number,z:number)=>boolean;
};
export const compass=["norte","oeste","sul","leste"];
export function siteFor(plan:Layout, ctx:BuildSite) {
  const {world:w,origin,save} = ctx;
  const angle = (Math.round(ctx.facing/(Math.PI/2))%4+4)%4;
  const dx=[0,-1,0,1][angle], dz=[-1,0,1,0][angle];
  const spec=PLANS[plan.id];
  const pos=(u:number,h:number,v:number) => {
    const side=u-Math.floor(spec.width/2);
    return {x:Math.floor(origin.x)+(v+2)*dx-side*dz,y:Math.floor(origin.y+.05)+h,z:Math.floor(origin.z)+(v+2)*dz+side*dx};
  };
  const at=pos(Math.floor(spec.width/2),0,0);
  const cells=plan.cells.map(p=>({...pos(p.x,p.y,p.z), slot:p.slot}));
  const base={at,angle,cells,alongZ:dx!==0};
  const stop=(issue:string)=>({...base,issue});
  if (w.placed.size+plan.volume>MAX_PLACED) return stop("O projeto ultrapassa o limite de blocos do mundo.");
  for (let z=0;z<spec.length;z++) for(let x=0;x<spec.width;x++) {
    for(let y=0;y<spec.height;y++) {
      const p=pos(x,y,z), {x:a,y:b,z:c}=p;
      const law=ctx.may(a,b,c);
      if(!law.ok) return stop(law.why);
      if(!w.inBounds(a,b,c)) return stop("A obra passaria do limite do mundo.");
      if (y===0) {
        const support = w.cell(a,b-1,c);
        if (!support || support===M.LAVA || isDoor(support) || !w.solid(a,b-1,c))
          return stop("Nivele o chão em frente antes de construir.");
        if(save.crops?.some(row=>row.key===cellKey(a,b-1,c))) return stop("Colha o trigo antes de construir.");
      }
      if(w.isWater(a,b,c) || ctx.wet(a,b,c) || w.moltenAt(a,b,c)) return stop("Escolha um terreno seco, sem água ou lava.");
      if(w.cell(a,b,c) || w.solid(a,b,c)) return stop("Há um obstáculo em frente. Gire o projeto ou libere a área.");
      if(ctx.busy(a,b,c)) return stop("Há uma criatura na área do projeto.");
    }
  }
  return stop("");
}

/** Refaz toda a validação no instante da compra. As células só podem
 * substituir ar seco. Em caso de recusa, desmonta apenas a obra deste lote. */
export function buildPlan(id:PlanId, ore:OreId, ctx:BuildSite): {ok:boolean; text:string; built?:Piece[]} {
  const plan = layout(id,ore);
  const {world,save}=ctx;
  const site=siteFor(plan,ctx);
  if(site.issue) return {ok:false,text:site.issue};
  if(!canPay(save,plan.cost)) return {ok:false,text:"Faltam peças na mochila."};
  return world.batchEdits(()=>{
    const built:Piece[]=[];
    const cancel=()=>{
      for(const {x,y,z} of built.reverse()) world.breakCell(x,y,z);
      return {ok:false,text:"A área mudou. As peças ficaram na mochila."};
    };
    for (const p of site.cells) {
      if(!BLOCKS[p.slot] || !world.placeCell(p.x,p.y,p.z,p.slot,false,site.alongZ)) return cancel();
      built.push(p);
    }
    if(!pay(save,plan.cost)) return cancel();
    return {ok:true,text:PLANS[id].name+" concluído.",built};
  });
}
