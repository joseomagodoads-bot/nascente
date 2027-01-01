import { cellKey } from "@/game/world";
import { blockIndex, type BlockId } from "@/game/content";
import { give } from "@/game/gear";
import { doorMaterial } from "@/game/door";
import { MINERALS, WOODS, sealItems } from "@/game/masonry";
import { refinedId, type OreId } from "@/game/ores";
import type { Save } from "@/game/save";

export const YARD = {x:745,y:76,z:650};

/** Mostruário em uma cópia descartável. A campanha não recebe materiais nem terreno. */
export function prepareYard(save:Save) {
  const {x,y,z} = YARD;
  const slots = new Map<number,number>();
  const put = (a:number,h:number,b:number,id:BlockId) => {
    const slot = blockIndex(id);
    if(slot<0) throw Error("Peça desconhecida "+id);
    slots.set(cellKey(x+a,y+h,z+b),slot);
  };
  save.doors=[];
  save.clock={day:1,hour:15.6};
  save.level=16;
  save.gear.tools={picareta:7, machado:6, pa:5};
  for (const id of ["madeira","pedra","vidro","pedra_lavrada","pedra_esculpida","telha_vermelha","telha_marrom","fornalha","cristal","porta"] as const)
    give(save,"b:"+id as `b:${BlockId}`,id==="fornalha" ? 8 : 160);
  for(const {ore} of MINERALS) {
    give(save,ore,ore==="carvao" ? 96 : 6);
    give(save,refinedId(ore),12);
    give(save,`b:porta_${ore}`,4);
    give(save,`b:baliza_${ore}`,8);
    give(save,`b:piso_${ore}`,32);
  }
  for(const [wood] of WOODS) {
    give(save,`b:tabua_${wood}`,18);
    give(save,`b:porta_${wood}`,4);
  }
  for (const item of sealItems) give(save,item.id,3);
  save.hotbar=(["porta_ferro","porta_mitril","porta_draconita","porta_celestial","piso_cobre","baliza_mitril","pedra_lavrada","vidro","madeira"] as const).map(blockIndex);
  for(let a=-18;a<=18;a++) for(let b=-12;b<=12;b++) {
    const rim = Math.abs(a)===18 || Math.abs(b)===12;
    put(a,-1,b,rim ? "ardosia_lavrada" : Math.abs(a)===4 || Math.abs(b)===7 ? "madeira" : "pedra_lavrada");
    if(rim && (b!==0 || Math.abs(a)!==18)) {
      put(a,0,b,"ardosia_lavrada");
      if(!(a%6) && !(b%6)) put(a,1,b,"lanterna");
    }
  }
  for(let j=0;j<8;j++) for(let a=-1;a<=1;a++) put(18+j,-1-j,a,"pedra_lavrada");
  const showcase:OreId[] = ["ouro","gelaria","ferro","mitril","draconita","umbrita","cobre"];
  // Portas de frente para o visitante e passarela com os cinco efeitos.
  showcase.forEach((ore,index)=>{
    const a=(index-3)*5;
    for(let i=-2;i<=2;i++) {
      const post=Math.abs(i)===2;
      put(a+i,-1,-8,`piso_${ore}`);
      if(i===0) {
        put(a,0,-8,`porta_${ore}`);
        save.doors!.push([cellKey(x+a,y,z-8),doorMaterial(false)]);
      } else {
        put(a+i,0,-8,post?"ardosia_lavrada":"madeira");
        put(a+i,1,-8,post?"pedra_esculpida":"vidro");
      }
      put(a+i,2,-8,i===0?`baliza_${ore}`:post?"ardosia_lavrada":"madeira");
      put(a+i,3,-8,post?"telha_marrom":"telha_vermelha");
      if (!post) put(a+i,4,-8,"telha_marrom");
    }
    put(a,-1,-7,`piso_${ore}`);
  });
  MINERALS.forEach(({ore},i)=>{
    const a=i-12;
    put(a,-1,8,`piso_${ore}`);
    put(a,0,9,`baliza_${ore}`);
  });
  put(3,0,-1,"fornalha");
  save.gear.stations.push({kind:"bancada",x:x-3,y,z:z-1},{kind:"bigorna",x:x+3,y,z:z+1});
  save.placed=[...slots].map(([k,t])=>({k,t}));
  return save;
}
