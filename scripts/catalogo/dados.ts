import {makeBlockTextures} from "@/game/textures";
import {blockImage,bindBlockPixels} from "@/game/block-image";
import {MINERALS, WOODS, INLAY, sealItems} from "@/game/masonry";
import {ORES,refinedId} from "@/game/ores";
import {RECIPES, itemDef, metalName, TOOL_METALS} from "@/game/gear";
import {BLOCKS,blockIndex} from "@/game/content";
import {PLANS,layout} from "@/game/building-plans";
import {kilnHeat,kilnSeconds} from "@/game/homestead";
const get=key=>RECIPES.find(r=>r.id===key);
const style=key=>key.startsWith("b:")?BLOCKS[blockIndex(key.slice(2))].name:itemDef(key).name;
const recipe=id=>{
 const r=get(id);return {label:itemDef(r.make.id).name, n:r.make.n, cost:r.cost.map(([k,n])=>[style(k),n])};
};
const obj={};
bindBlockPixels(makeBlockTextures(1,false,false).pixels);
const icon=id=>{
 if(!obj[id]) obj[id]={img:blockImage(blockIndex(id)),name:BLOCKS[blockIndex(id)].name};
 return id;
};
const rows=MINERALS.map(({ore,name,style,inlay,color})=>{
 const o=ORES[ore], r=get("fundir_"+ore);
 const plans=Object.entries(PLANS).map(([k,def])=>{
  const p=layout(k,ore);
  const cells=p.cells.map(({x,y,z,slot})=>[x,y,z,icon(BLOCKS[slot].id)]);
  return {...def,cells,cost:p.cost.map(([k,n])=>[icon(k.slice(2)),n])};
 });
 const parts=["porta","piso","baliza"].map(type=>({icon:icon(type+"_"+ore),...recipe("b_"+type+"_"+ore)}));
 const seal=sealItems.find(i=>i.id==="selo_"+ore);
 return {ore,oreName:o.name,refined:itemDef(refinedId(ore)).name,color,name,style,inlay:INLAY[inlay],plans,parts,
   seal:seal&&{...recipe(seal.id),text:seal.text},heat:kilnHeat(r),time:kilnSeconds(r,1),need:o.need,tool:metalName(TOOL_METALS[o.need])};
});
const wood=["porta",...WOODS.map(([id])=>"porta_"+id)].map(id=>({icon:icon(id),...recipe("b_"+id)}));
globalThis.catalog={blocks:obj,rows,wood};
