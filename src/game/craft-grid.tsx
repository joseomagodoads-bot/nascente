import { useState, type ComponentType } from "react";
import { ChevronDown, Eraser, Grid3X3 } from "lucide-react";
import type { NascenteEngine } from "@/game/engine";
import {
  ARMS, batchLimit, canPay, countOf, itemDef, metalName, STATION_NAME, TOOL_METALS, TOOL_NAME, WEAPON_CAP,
  type ItemDef, type ItemId, type Recipe,
} from "@/game/gear";
import { benchRecipes, blankGrid, matches, materials, put, sample, shaped } from "@/game/patterns";

type Props = {
  engine: NascenteEngine;
  tell: (result: { ok: boolean; text: string }) => void;
  onForge: (r: Recipe) => void;
  ItemIcon: ComponentType<{ item: ItemDef }>;
};

function title(r: Recipe, engine: NascenteEngine, times = 1) {
  const m = r.make;
  if (m.kind === "item") return itemDef(m.id).name + (m.n * times > 1 ? " ×" + m.n * times : "") +
    (r.tab === "caca" ? " · " + itemDef(r.cost[0][0]).name : "");
  if (m.kind === "station") return STATION_NAME[m.station];
  if (m.kind === "weapon") return ARMS[engine.works.held()].name + " de " + metalName(m.metal).toLowerCase();
  return TOOL_NAME[m.tool] + " de " + metalName(TOOL_METALS[m.level]!).toLowerCase();
}

const field = "h-11 w-full min-w-0 rounded-md border border-line bg-bg px-2 text-sm text-fg";
const button = "min-h-11 rounded-md border border-line px-2 text-sm font-medium text-fg enabled:hover:border-[#dfaa61] disabled:opacity-50";

export function CraftGrid({ engine, tell, onForge, ItemIcon }: Props) {
  const { works, save } = engine;
  const [cells, setCells] = useState(blankGrid);
  const [material, pick] = useState<ItemId | null>("b:pedra");
  const [guide, select] = useState<Recipe | null>(() => benchRecipes.find(r => r.id === "b_fornalha") ?? null);
  const [amount, setAmount] = useState(1);
  const ghosts = guide ? sample(guide) : blankGrid();
  const options = matches(cells);
  const recipe = options.find(r => r === guide) ?? options[0];
  const shown = recipe ?? guide;
  const near = works.nearStations().includes("bancada");
  const max = recipe ? batchLimit(save, recipe) : 0;
  const times = Math.max(1, Math.min(amount, max));
  const reason = () => {
    if (!near && !(shown && works.hasWorkshop(shown))) return "Chegue perto da bancada para fabricar.";
    if (!recipe) return cells.some(Boolean) ? "Ainda não há uma receita completa." : "Monte uma receita para ver o resultado.";
    const m = recipe.make;
    if (m.kind === "tool" && save.gear.tools[m.tool] >= m.level) return "A sua ferramenta já é igual ou melhor.";
    if (m.kind === "weapon" && save.gear.weapons.length >= WEAPON_CAP) return "Mochila de armas cheia.";
    if (!canPay(save, recipe.cost)) return "Faltam materiais na mochila.";
    if (!max) return "Libere espaço para o resultado e os recipientes vazios.";
    if (m.kind === "station") {
      const site = works.stationSite();
      if (!site.ok) return site.why;
    }
    return "";
  };
  const why = reason();
  const make = () => {
    if (!recipe || why || !works.hasWorkshop(recipe)) return;
    if (recipe.make.kind === "weapon") return onForge(recipe);
    tell(engine.act(w => w.craft(recipe.id, 0.5, times), "place"));
    setAmount(1);
  };

  return (
    <details className="group my-2 rounded-lg border border-[#80613f] bg-line/10 text-sm text-fg">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3">
        <Grid3X3 className="size-4 text-[#e9b367]" />
        <span className="font-semibold">Bancada 3 × 3</span>
        <span className="ml-auto text-xs text-muted">{near ? "Ao alcance" : "Ver receitas"}</span>
        <ChevronDown className="size-4 group-open:rotate-180" />
      </summary>
      <div className="px-2 pb-3 sm:px-3">
        <div className="mb-2 flex min-w-0 items-center gap-2">
          <select aria-label="Modelo de receita" className={field + " flex-1"} value={guide?.id ?? ""} onChange={e => {
            const next = benchRecipes.find(r => r.id === e.target.value) ?? null;
            select(next);
            setCells(blankGrid());
            setAmount(1);
            pick(next?.cost[0][0] ?? "b:pedra");
          }}>
            <option value="">Montagem livre</option>
            {benchRecipes.map(r => <option key={r.id} value={r.id}>{title(r, engine)}</option>)}
          </select>
          <button type="button" className={button} disabled={!guide} onClick={() => {
            if (guide) setCells(sample(guide));
            setAmount(1);
          }}>Preencher</button>
        </div>
        <p className="mb-2 text-sm text-muted">Escolha um material e toque nas casas. Toque de novo para somar. A mochila só muda ao fabricar.</p>
        <div className="flex min-w-0 flex-wrap items-start gap-3">
          <div role="group" aria-label="Grade da bancada" className="grid grid-cols-3 gap-1">
            {cells.map((cell,i) => {
              const c = cell ?? ghosts[i];
              const name = c ? (cell ? "" : "modelo de ") + itemDef(c.id).name + " ×" + c.n : "vazia";
              return (
                <button key={i} type="button" title={name} aria-label={`Linha ${Math.floor(i/3)+1}, coluna ${i%3+1}, ${name}`}
                  className={`relative flex size-11 items-center justify-center rounded border bg-bg hover:border-[#dfaa61] sm:size-12 ${cell ? "border-[#b38b53]" : "border-line"}`}
                  onClick={() => { setCells(old => put(old, i, material)); setAmount(1); }}>
                  {c ? <span className={cell ? "" : "opacity-35"}>
                    <ItemIcon item={itemDef(c.id)} />
                    {c.n > 1 && <span className="absolute bottom-0.5 right-0.5 rounded-sm bg-bg px-0.5 text-xs font-bold text-fg">×{c.n}</span>}
                  </span> : <span className="text-muted">+</span>}
                </button>
              );
            })}
          </div>
          <div className="min-w-[7rem] flex-1">
            <select aria-label="Material da bancada" className={field} value={material ?? ""} onChange={e => pick(e.target.value ? e.target.value as ItemId : null)}>
              <option value="">Apagar casa</option>
              {materials.map(id => <option key={id} value={id}>{itemDef(id).name} ({countOf(save,id)})</option>)}
            </select>
            <div className="mt-1 flex flex-wrap gap-1">
              <button type="button" aria-pressed={material === null} aria-label="Apagar casa" title="Apagar casa"
                className={button + " flex min-w-11 items-center justify-center aria-pressed:bg-[#80613f]"}
                onClick={() => pick(material ? null : guide?.cost[0][0] ?? "b:pedra")}><Eraser className="size-4" /></button>
              <button type="button" className={button} onClick={() => { setCells(blankGrid()); setAmount(1); }}>Limpar</button>
            </div>
            {shown && <p className="mt-1 text-xs text-muted">{shaped(shown) ? "Pode deslocar ou espelhar o desenho." : "Em qualquer posição."}</p>}
          </div>
        </div>
        {options.length > 1 && <select aria-label="Escolha o resultado" className={field + " mt-2"}
          value={recipe.id} onChange={e => {
            select(options.find(r => r.id === e.target.value) ?? null);
            setAmount(1);
          }}>
          {options.map(r => <option key={r.id} value={r.id}>{title(r, engine)}</option>)}
        </select>}
        {shown && <div className="mt-2 flex flex-wrap gap-1">
          {shown.cost.map(([id, n]) => {
            const have = countOf(save,id);
            return <button key={id} type="button" aria-pressed={material === id} onClick={() => pick(id)}
              className={button + " aria-pressed:border-[#dfaa61]"}>
              {itemDef(id).name} <span className={have < n * times ? "text-[#ffa298]" : "text-[#ffdb9a]"}>{have}/{n * times}</span>
            </button>;
          })}
        </div>}
        {!why && max > 1 && <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="mr-auto text-xs text-muted">Lotes</span>
          <button type="button" aria-label="Diminuir lote" className={button + " min-w-11"} disabled={times === 1}
            onClick={() => setAmount(times - 1)}>−</button>
          <span className="min-w-8 text-center tabular-nums">{times}</span>
          <button type="button" aria-label="Aumentar lote" className={button + " min-w-11"} disabled={times === max}
            onClick={() => setAmount(times + 1)}>+</button>
          <button type="button" className={button} disabled={times === max} onClick={() => setAmount(max)}>Máx.</button>
        </div>}
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
          <div className="min-w-[7rem] flex-1" aria-live="polite">
            <strong>{recipe ? title(recipe, engine, times) : "Resultado"}</strong>
            {why && <p className="text-sm text-muted">{why}</p>}
          </div>
          <button type="button" className="h-11 rounded-md bg-[#e9b367] px-3 font-semibold text-bg disabled:bg-line disabled:text-muted"
            disabled={!!why} onClick={make}>{recipe?.make.kind === "weapon" ? "Forjar" : "Fabricar"}</button>
        </div>
      </div>
    </details>
  );
}
