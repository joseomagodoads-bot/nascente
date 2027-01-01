import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Hammer, RotateCw } from "lucide-react";
import { compass, layout, PLANS, type PlanId, type Layout } from "@/game/building-plans";
import { INLAY, MINERALS } from "@/game/masonry";
import { ORES, type OreId } from "@/game/ores";
import { BlockIcon } from "@/game/block-icon";
import { blockImage } from "@/game/block-image";
import { BLOCKS, blockIndex, type BlockId } from "@/game/content";
import { isDoorSlot } from "@/game/blocks";
import { canPay, countOf, itemDef, RECIPES } from "@/game/gear";
import type { NascenteEngine } from "@/game/engine";
import type { Done } from "@/game/works";
import "./building-panel.css";

function Model({plan}: {plan: Layout}) {
  const {width,length,height} = PLANS[plan.id];
  const depth = (p:Layout["cells"][number])=> p.x-p.z+p.y;
  const order = [...plan.cells].sort((a,b)=>depth(a)-depth(b));
  const size = (width+length)*14 + 12, tall = height*14 + size/2 + 8;
  const base = height*14 + length*7 - 8;
  return <svg viewBox={`0 0 ${size} ${tall}`} role="img" aria-label={"Prévia de "+PLANS[plan.id].name}>
    {order.map(({x,y,z,slot})=>{
      const px=(x+z)*14+6, py=base+(x-z)*7-y*14;
      const href=blockImage(slot) ?? undefined;
      return isDoorSlot(slot)
        ? <image key={[x,y,z].join()} href={href} transform={`translate(${px+1} ${py-9}) matrix(1 .5 0 1 0 0)`} width="24" height="30" preserveAspectRatio="none"/>
        : <image key={[x,y,z].join()} href={href} x={px-2} y={py-1} width="32" height="32"/>;
    })}
  </svg>;
}

export type PlanChoice = {id:PlanId;ore:OreId;angle:number};
export function BuildingPanel({engine,back,tell,close,find,previous}:{
  engine:NascenteEngine; back:()=>void; tell:(result:Done)=>void; close:()=>void; find:(name:string)=>void;
  previous:{current:PlanChoice|null};
}) {
  const [id,choose] = useState<PlanId>(previous.current?.id ?? "portico");
  const [ore,pick] = useState<OreId>(()=>previous.current?.ore ??
    (canPay(engine.save,layout(id,"ferro").cost) ? "ferro" : MINERALS.find(s=>canPay(engine.save,layout(id,s.ore).cost))?.ore ?? "ferro"));
  const [angle,turn] = useState(previous.current?.angle ?? 0);
  const plan = useMemo(()=>layout(id,ore),[id,ore]), spec = PLANS[id], style=MINERALS.find(s=>s.ore===ore)!;
  function recipes(name?:string) {
    previous.current={id,ore,angle};
    if (name) find(name);
    else back();
  }
  const site = engine.inspectPlan(plan,angle);
  const ok = canPay(engine.save,plan.cost);
  function build() {
    const result = engine.erect(id,ore,angle);
    if (result.ok && result.text===spec.name+" concluído.") close();
    else tell(result);
  }
  return <div className="bp-sheet">
    <header>
      <button type="button" onClick={()=>recipes()}><ArrowLeft size={16}/> Receitas</button>
      <strong>Projetos</strong>
      <select aria-label="Minério do projeto" value={ore} onChange={e=>pick(e.target.value as OreId)}>
        {MINERALS.map(s=><option key={s.ore} value={s.ore}>{s.ore==="carvao" ? "Carvão · coque" : ORES[s.ore].name}</option>)}
      </select>
    </header>
    <section className="bp-content">
      <div className="bp-view">
        <div className="bp-tabs">
          {(Object.keys(PLANS) as PlanId[]).map(key=><button type="button" key={key}
            aria-pressed={key===id} onClick={()=>choose(key)}>{PLANS[key].name}</button>)}
        </div>
        <div className="bp-model"><Model plan={plan}/></div>
        <div className="bp-caption">
          <b>{spec.width} × {spec.length} no chão · {spec.height} de altura</b>
          <p>{spec.note}</p>
          <p><strong>Piso de {style.name}</strong> · {INLAY[style.inlay].text}</p>
        </div>
      </div>
      <div className="bp-stock">
        <h3>Peças da mochila</h3>
        <p>Disponível / necessário. Toque na peça para ver a receita.</p>
        <ul>{plan.cost.map(([key,amount])=>{
          const slot=blockIndex(key.slice(2) as BlockId), have=countOf(engine.save,key);
          const available=RECIPES.some(r=>r.make.kind==="item" && r.make.id===key);
          return <li key={key}><button type="button" disabled={!available} onClick={()=>recipes(itemDef(key).name)}>
            <BlockIcon block={slot}/><span>{BLOCKS[slot].name}</span>
            <b data-enough={have>=amount}>{have} / {amount}</b><ChevronRight size={14}/>
          </button></li>;
        })}</ul>
      </div>
    </section>
    <footer>
      <button type="button" onClick={()=>turn((angle+1)%4)}><RotateCw size={16}/>Girar</button>
      <div><b>2 blocos ao {compass[site.angle]}</b> · X {site.at.x} Y {site.at.y} Z {site.at.z}
        <p role="status" data-bad={!!site.issue}>{site.issue || (ok ? "Área livre. A entrada fica voltada para você." : "Faltam peças na mochila.")}</p>
      </div>
      <button type="button" aria-label={"Construir "+spec.name.toLowerCase()} className="bp-build" disabled={!!site.issue || !ok} onClick={build}><Hammer size={17}/>Construir</button>
    </footer>
  </div>;
}
