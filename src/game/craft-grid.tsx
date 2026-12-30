import { useState, type ComponentType } from "react";
import { Eraser, Hammer, RotateCcw } from "lucide-react";
import type { NascenteEngine } from "@/game/engine";
import { ToolIcon, WeaponIcon } from "@/game/bag-gear-icons";
import {
  ARMS, countOf, itemDef, metalColor, metalName, STATION_NAME, TOOL_METALS, TOOL_NAME, WEAPON_CAP,
  type ItemDef, type ItemId, type Recipe,
} from "@/game/gear";
import { blankGrid, matches, materials, put, sample, shaped } from "@/game/patterns";
import "./craft-grid.css";

type Props = {
  engine: NascenteEngine;
  initial?: Recipe;
  options: { r: Recipe; max: number; reachable: boolean; canMake: boolean }[];
  onMake: (recipe: Recipe, times: number) => void;
  ItemIcon: ComponentType<{ item: ItemDef }>;
};

function title(r: Recipe, engine: NascenteEngine, times = 1) {
  const m = r.make;
  if (m.kind === "item") return itemDef(m.id).name + (m.n * times > 1 ? " ×" + m.n * times : "");
  if (m.kind === "station") return STATION_NAME[m.station];
  if (m.kind === "weapon") return ARMS[engine.works.held()].name + " de " + metalName(m.metal).toLowerCase();
  return TOOL_NAME[m.tool] + " de " + metalName(TOOL_METALS[m.level]!).toLowerCase();
}

/** O preenchimento é uma prévia. Tanto um modelo quanto o desenho manual
 * passam pelo reconhecimento e pelos mesmos limites da lista de receitas. */
export function CraftGrid({ engine, initial, options, onMake, ItemIcon }: Props) {
  const { works, save } = engine;
  const held = materials.filter(id => countOf(save, id) > 0);
  const [cells, setCells] = useState(() => initial ? sample(initial) : blankGrid());
  const [selected, pick] = useState<ItemId | null>(initial?.cost[0][0] ?? held[0] ?? null);
  const material = selected && !held.includes(selected) ? held[0] ?? null : selected;
  const [guide, select] = useState<Recipe | null>(initial ?? null);
  const [amount, setAmount] = useState(1);
  const possible = matches(cells);
  const recipe = possible.find(r => r === guide) ?? possible[0];
  const shown = recipe ?? guide;
  const entry = options.find(e => e.r === recipe);
  const max = entry?.max ?? 0;
  const times = Math.max(1, Math.min(amount, max));
  const missing = shown?.cost.some(([id, n]) => countOf(save, id) < n * times);
  const m = shown?.make;
  const color = m && (m.kind === "tool" || m.kind === "weapon") ?
    "#" + metalColor(m.kind === "tool" ? TOOL_METALS[m.level]! : m.metal).toString(16).padStart(6, "0") : "";
  const reason = () => {
    if (!recipe) return cells.some(Boolean) ? "O desenho ainda não forma uma receita." : "Escolha um modelo ou monte uma receita.";
    if (m?.kind === "tool" && save.gear.tools[m.tool] >= m.level) return "Você já tem uma ferramenta igual ou melhor.";
    if (m?.kind === "weapon" && save.gear.weapons.length >= WEAPON_CAP) return "Mochila de armas cheia.";
    if (!entry?.reachable) return "Aproxime-se da bancada para fabricar.";
    if (m?.kind === "station") {
      const site = works.stationSite();
      if (!site.ok) return site.why;
    }
    if (missing) return "Faltam os materiais em vermelho.";
    if (!max) return "Libere espaço para o resultado e os recipientes vazios.";
    return "";
  };
  const why = reason();

  function fill(next: Recipe | null) {
    select(next);
    setCells(next ? sample(next) : blankGrid());
    pick(next?.cost[0][0] ?? held[0] ?? null);
    setAmount(1);
  }
  function edit(index: number, id: ItemId | null) {
    setCells(old => put(old, index, id));
    setAmount(1);
    // A edição livre mostra somente o que foi montado nas casas.
    select(null);
  }
  function make() {
    if (!recipe || why || !entry?.canMake) return;
    onMake(recipe, times);
    setAmount(1);
  }

  return <div className="craft-board">
    <div className="craft-head">
      <select aria-label="Modelo de receita" value={guide?.id ?? ""} onChange={e =>
        fill(options.find(o => o.r.id === e.target.value)?.r ?? null)}>
        <option value="">Montagem livre</option>
        {guide && !options.some(o => o.r === guide) && <option disabled value={guide.id}>{title(guide, engine)}</option>}
        {options.map(({r, canMake}) => <option key={r.id} value={r.id}>
          {canMake ? "✓ " : ""}{title(r, engine)}{r.make.kind === "item" ? " · " + itemDef(r.cost[0][0]).name : ""}
        </option>)}
      </select>
      <button type="button" onClick={() => fill(null)}><RotateCcw size={15} aria-hidden />Limpar</button>
    </div>
    <section className="craft-assembly" aria-label="Montagem">
      <div role="group" aria-label="Grade da bancada" className="craft-cells">
        {cells.map((cell,i) => {
          const name = cell ? itemDef(cell.id).name + " ×" + cell.n : "vazia";
          const short = cell && cells.reduce((n, c) => c?.id === cell.id ? n + c.n : n, 0) > countOf(save, cell.id);
          return <button key={i} type="button" title={name} aria-label={`Linha ${Math.floor(i/3)+1}, coluna ${i%3+1}, ${name}`}
            data-short={!!short} onClick={() => edit(i, material)}
            onContextMenu={e => { e.preventDefault(); edit(i, null); }}>
            {cell ? <><ItemIcon item={itemDef(cell.id)} />
              {cell.n > 1 && <b>×{cell.n}</b>}</> : "+"}
          </button>;
        })}
      </div>
      <div className="craft-product" aria-live="polite">
        <div className="craft-title">
          {m?.kind === "item" ? <ItemIcon item={itemDef(m.id)} /> :
            m?.kind === "tool" ? <ToolIcon kind={m.tool} color={color} /> :
            m?.kind === "weapon" ? <WeaponIcon family={works.family()} kind={works.held()} color={color} /> :
            <Hammer size={24} aria-hidden />}
          <strong>{shown ? title(shown, engine, times) : "Resultado"}</strong>
        </div>
        {possible.length > 1 && <select aria-label="Escolha o resultado" value={recipe.id}
          onChange={e => { select(possible.find(r => r.id === e.target.value) ?? null); setAmount(1); }}>
          {possible.map(r => <option key={r.id} value={r.id}>{title(r, engine)}</option>)}
        </select>}
        {shown && <small>{works.byHand(shown) ? "À mão" : "Bancada"} · {shaped(shown) ? "Molde espelhável" : "Ordem livre"}</small>}
        {shown?.cost.map(([id,n]) => {
          const have = countOf(save,id);
          return <span key={id} data-short={have < n * times}>{itemDef(id).name} {have}/{n * times}</span>;
        })}
        {why && <p>{why}</p>}
        <button type="button" className="craft-make" disabled={!!why || !entry?.canMake} onClick={make}>
          {m?.kind === "weapon" ? "Forjar" : m?.kind === "station" ? "Montar" : "Fabricar"}
        </button>
      </div>
    </section>
    {!why && max > 1 && <div className="craft-batches">
      <span>Lotes</span>
      <button type="button" aria-label="Diminuir lote" disabled={times === 1} onClick={() => setAmount(times - 1)}>−</button>
      <output>{times}</output>
      <button type="button" aria-label="Aumentar lote" disabled={times === max} onClick={() => setAmount(times + 1)}>+</button>
      <button type="button" disabled={times === max} onClick={() => setAmount(max)}>Máx. {max}</button>
    </div>}
    <div className="craft-supplies">
      <h3>Materiais da mochila</h3>
      <button type="button" aria-pressed={material === null} onClick={() => pick(null)}>
        <Eraser size={16} aria-hidden />Apagar casa
      </button>
      <p>Escolha um material e toque em uma casa. Repita para somar. Os itens só são gastos ao fabricar.</p>
      <div role="group" aria-label="Materiais da mochila">
        {held.map(id => <button key={id} type="button" aria-pressed={material === id} onClick={() => pick(id)}>
          <ItemIcon item={itemDef(id)} />
          <span>{itemDef(id).name}</span>
          <b>{countOf(save,id)}</b>
        </button>)}
        {!held.length && <p>Recolha madeira, pedra ou outros ingredientes.</p>}
      </div>
    </div>
  </div>;
}
