import { useEffect, useRef, useState, type ReactNode } from "react";
import { Flame, Minus, Plus, Search, X } from "lucide-react";
import { normalizeTerm, MaterialBook } from "@/game/material-book";
import { kilnRecipe, kilnSeconds } from "@/game/homestead";
import { CraftGrid } from "@/game/craft-grid";
import { BlockIcon } from "@/game/block-icon";
import { blockIndex, type BlockId } from "@/game/content";
import type { NascenteEngine } from "@/game/engine";
import {
  batchLimit,
  canPay,
  CHARM_IDS,
  CHARM_MAX,
  CHARM_SHELVES,
  charmCost,
  CHARMS,
  countOf,
  EDGE,
  ARMS,
  itemDef,
  itemLimit,
  ITEMS,
  metalColor,
  metalName,
  PLUS_MAX,
  plusCost,
  QUALITY,
  qualityOf,
  RECIPES,
  RESERVE_CAP,
  ROMAN,
  mendCost,
  toolLeft,
  TOOL_LIFE,
  WEAPON_CAP,
  STATION_NAME,
  TOOL_KINDS,
  TOOL_METALS,
  TOOL_NAME,
  TOOL_TEXT,
  weaponName,
  weaponStats,
  type CharmId,
  type Cost,
  type Family,
  type ItemDef,
  type ItemId,
  type Recipe,
  type Metal,
  type ToolCharm,
  type ToolKind,
} from "@/game/gear";
import {
  armorFor, BREWS, guardPercent, INFUSIONS, isBrew, RUNES, SLOTS, SLOT_NAMES, weaponLife,
  type Armor, type ArmorId, type Rune, type Slot,
} from "@/game/kit";
import { PLOT_R } from "@/game/rules";

export type BagTab = "mochila" | "fabricar" | "terreno" | "atlas";

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
const chip = (on: boolean) => `h-11 shrink-0 border-b-2 px-1 text-[13px] font-medium sm:px-2 sm:text-sm ${on ? "border-[#dfaa61] text-[#ffdb9a]" : "border-transparent text-muted hover:text-fg"}`;
const act = "min-h-11 rounded-md border border-line px-3 text-sm font-medium text-fg enabled:hover:border-[#dfaa61] disabled:opacity-50";
const go = "h-11 shrink-0 rounded-md bg-[#e9b367] px-3 text-sm font-semibold text-bg enabled:hover:bg-[#ffda95] disabled:bg-line disabled:text-muted";

/** Mochila, fabricação e terreno. Tela cheia no celular, painel central no PC. */
export function BagPanel({ engine, start = "mochila", onClose }: { engine: NascenteEngine; start?: BagTab; onClose: () => void }) {
  const [tab, setTab] = useState<BagTab>(start);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [forging, setForging] = useState<Recipe | null>(null);

  function tell(res: { ok: boolean; text: string }) {
    setNote({ ...res });
  }

  return (
    <div className="absolute inset-0 z-40 flex sm:items-center sm:justify-center sm:bg-bg/55 sm:p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        inert={!!forging}
        aria-label="Mochila"
        className="safe-t safe-b flex h-full w-full flex-col bg-bg sm:h-[min(660px,100%)] sm:max-w-[920px] sm:rounded-md sm:border sm:border-[#80613f] sm:!pt-0 sm:!pb-0"
      >
        <div className="flex items-center gap-1 border-b border-line px-2 py-2">
          <div className="flex min-w-0 flex-1 gap-1" role="tablist">
            {(["mochila", "fabricar", "atlas", "terreno"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => {
                  setTab(t);
                  setNote(null);
                }}
                className={`h-11 min-w-0 flex-1 rounded-sm font-display text-sm capitalize sm:flex-none sm:px-5 sm:text-lg ${tab === t ? "bg-[#372b1b] text-[#ffdb9a]" : "text-muted hover:text-fg"}`}
              >
                {t}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex size-11 items-center justify-center rounded-lg border border-line text-fg">
            <X className="size-5" />
          </button>
        </div>
        <p role="status" className={`px-4 text-sm ${note ? "pt-2" : ""} ${note?.ok === false ? "text-[#ffa298]" : "text-[#e9b367]"}`}>
          {note?.text}
        </p>
        <div className="flex min-h-0 flex-1 flex-col">
          {tab === "mochila" && <Pack engine={engine} tell={tell} />}
          {tab === "fabricar" && <Craft engine={engine} tell={tell} onForge={setForging} />}
          {tab === "atlas" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><MaterialBook /></div>}
          {tab === "terreno" && <Land engine={engine} tell={tell} />}
        </div>
      </div>
      {forging && (
        <Anvil
          recipe={forging}
          engine={engine}
          onDone={(score) => {
            tell(engine.act((w) => w.craft(forging.id, score), "forge"));
            setForging(null);
          }}
          onCancel={() => setForging(null)}
        />
      )}
    </div>
  );
}

type Tell = (r: { ok: boolean; text: string }) => void;

/* ------------------------------- mochila ------------------------------- */

const GROUPS: { id: ItemDef["group"] | "tudo" | "arma" | "campo"; name: string }[] = [
  { id: "tudo", name: "Tudo" },
  { id: "arma", name: "Armas" },
  { id: "defesa", name: "Defesa" },
  { id: "uso", name: "Consumo" },
  { id: "campo", name: "Cultivo" },
  { id: "minerio", name: "Minérios" },
  { id: "barra", name: "Barras" },
  { id: "bloco", name: "Blocos" },
];

type Pick = { kind: "item"; id: ItemId } | { kind: "weapon"; id: number } | { kind: "tool"; id: ToolKind };

function Pack({ engine, tell }: { engine: NascenteEngine; tell: Tell }) {
  const { save, works } = engine;
  const { gear } = save;
  const [group, setGroup] = useState<(typeof GROUPS)[number]["id"]>("tudo");
  const [pick, setPick] = useState<Pick | null>(null);
  const [hover, setHover] = useState<Pick | null>(null);
  const [query,setQuery]=useState("");
  const [sort,setSort]=useState("type");
  const word=normalizeTerm(query);
  const harvest=["b:sementes","b:terra_arada","trigo","b:feno","b:grama","pao"];
  const items=ITEMS.filter(i=>(group==="tudo" || i.group===group || group==="campo"&&harvest.includes(i.id)) &&
    countOf(save,i.id)>0 && normalizeTerm(i.name).includes(word)).sort((a,b)=>
    (sort==="count"?countOf(save,b.id)-countOf(save,a.id):sort==="type"?a.group.localeCompare(b.group):0) || a.name.localeCompare(b.name,"pt-BR"));
  const selectTool=(tool:ToolKind|"auto")=>tell(engine.act(w=>{
    if(tool!=="auto"&&!w.gear.tools[tool])return {ok:false,text:"Fabrique a ferramenta primeiro."};
    w.gear.selectedTool=tool;
    return {ok:true,text:tool==="auto"?"Escolha automática ativada.":TOOL_NAME[tool]+" selecionada. Para trocar, volte à mochila."};
  }));
  const weapons = group === "tudo" || group === "arma" ? [...gear.weapons].filter(w=>normalizeTerm(weaponName(w,works.held())).includes(word)).sort((a, b) => weaponStats(b).dmg - weaponStats(a).dmg) : [];
  // Uma peça selecionada continua em foco enquanto o mouse atravessa a grade.
  const selected = pick?.kind === "weapon" && !weapons.some((w) => w.id === pick.id) ? null : pick;
  const shown = selected ?? hover;
  const equipped = works.equipped()?.id;
  const same = (p: Pick) => pick?.kind === p.kind && pick.id === p.id;

  const slot = (p: Pick, key: string, label: string, icon: ReactNode, corner: ReactNode, mark = false) => (
    <button
      key={key}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={same(p)}
      onClick={() => setPick(p)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(p)}
      onPointerLeave={() => setHover(null)}
      className={`relative flex aspect-square items-center justify-center rounded-lg border bg-line/30 ${same(p) ? "border-accent" : mark ? "border-stamina" : "border-line"}`}
    >
      {icon}
      <span className="absolute right-1.5 bottom-1 text-xs font-semibold text-fg tabular-nums">{corner}</span>
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-fg">Ferramentas</h3>
          <button type="button" aria-pressed={gear.selectedTool==="auto"} onClick={()=>selectTool("auto")} className="min-h-10 rounded-md border border-line px-3 text-xs text-muted aria-pressed:border-accent aria-pressed:text-accent">Automático</button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {TOOL_KINDS.map((t) => {
            const level = gear.tools[t];
            const m = TOOL_METALS[level];
            return (
              <button
                key={t}
                type="button"
                aria-pressed={gear.selectedTool===t}
                onClick={() => {setPick({ kind: "tool", id: t });if(m)selectTool(t);}}
                className={`flex min-h-14 min-w-0 flex-col items-center gap-1 rounded-md border px-1 py-2 text-center lg:flex-row lg:gap-2 lg:py-1 lg:text-left ${gear.selectedTool===t ? "border-[#e9b367] bg-[#372b1b]" : "border-line"}`}
              >
                <ToolIcon kind={t} color={m ? hex(metalColor(m)) : "#5a5044"} />
                <span className="w-full min-w-0">
                  <span className={`block truncate text-sm ${m ? "text-fg" : "text-muted"}`}>{TOOL_NAME[t]}</span>
                  <span className="block truncate text-xs text-muted">{m ? `${metalName(m)}, nv ${level}` : "Não tem"}</span>
                  {m && <Life part={toolLeft(gear, t)} />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex gap-2">
          <label className="nv-find min-w-0 flex-1"><Search size={16}/><input value={query} type="search" aria-label="Buscar na mochila" placeholder="Buscar na mochila" onChange={e=>{setQuery(e.target.value);setPick(null);setHover(null)}}/></label>
          <select value={sort} aria-label="Ordenar itens" className="rounded-md border border-line bg-bg px-2 text-sm text-fg" onChange={e=>setSort(e.target.value)}>
            <option value="type">Por tipo</option><option value="count">Qtd.</option><option value="name">A a Z</option>
          </select>
        </div>
        <div className="mt-1 flex gap-x-3 overflow-x-auto pb-1">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setPick(null); setHover(null); }} className={chip(group === g.id)}>
              {g.name}
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] gap-2">
          {weapons.map((w) =>
            slot(
              { kind: "weapon", id: w.id },
              `w${w.id}`,
              weaponName(w, works.held()),
              <WeaponIcon family={w.family} color={hex(metalColor(w.metal))} />,
              <span style={{ color: QUALITY[w.quality].color }}>{w.plus ? `+${w.plus}` : "◆"}</span>,
              equipped === w.id,
            ),
          )}
          {items.map((i) => slot({ kind: "item", id: i.id }, i.id, `${i.name}, ${countOf(save, i.id)}`, <ItemIcon item={i} />, countOf(save, i.id)))}
        </div>
        {!items.length && !weapons.length && <p className="mt-4 text-sm text-muted">Nenhum item neste filtro.</p>}
        <p className="my-3 text-xs text-muted">{items.length+weapons.length} tipos · {gear.reserve.length} pilhas no alforje</p>
        <Outfit engine={engine} select={setPick} />
        <details className="mt-3 rounded-md border border-line px-3">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-fg">
            Alforje · {gear.reserve.length} / {RESERVE_CAP}
          </summary>
          <p className="mb-2 text-xs text-muted">Guarda pilhas excedentes. Retire os itens para fabricar ou usar.</p>
          {gear.reserve.map(({ id, n }, i) => (
            <div key={i + id} className="mb-2 flex items-center gap-1">
              <ItemIcon item={itemDef(id)} />
              <span className="min-w-0 flex-1 text-sm text-fg">{itemDef(id).name} ×{n}</span>
              <button type="button" className={act} disabled={countOf(save, id) >= itemLimit(id)}
                onClick={() => tell(engine.act((w) => w.withdraw(i, id)))}>Retirar</button>
            </div>
          ))}
        </details>

      </div>
      <div key={shown ? shown.kind + shown.id : "none"} className="max-h-[47%] min-h-16 shrink-0 overflow-y-auto border-t border-line px-4 py-3 sm:h-full sm:max-h-none sm:w-[41%] sm:border-t-0 sm:border-l">
        <Detail engine={engine} pick={shown} tell={tell} />
      </div>
    </div>
  );
}

function Outfit({ engine, select }: { engine: NascenteEngine; select: (p: Pick) => void }) {
  const g = engine.save.gear;
  const { kit } = g;
  const active = BREWS.filter((b) => kit.left[b] > 0);
  return (
    <section aria-label="Equipamento" className="mt-4">
      <div className="flex items-center justify-between text-sm font-semibold">
        <h3 className="text-fg">Proteções</h3>
        <span className="tabular-nums text-[#ffdb9a]">{guardPercent(g)}% de defesa</span>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {SLOTS.map((slot) => {
          if (slot === "escudo" && kit.amulet) return (
            <button key={slot} type="button" aria-label="Amuleto em uso" onClick={() => select({ kind: "item", id: "amuleto" })}
              className="flex min-h-16 min-w-0 flex-col items-center justify-center rounded-md border border-accent px-1 py-1.5 text-xs text-fg">
              <ItemIcon item={itemDef("amuleto")} />
              <span className="max-w-full truncate">Amuleto</span>
            </button>
          );
          const id = kit.worn[slot];
          const a = id && armorFor(id);
          const piece = id && kit.pieces[id];
          return (
            <button
              key={slot} type="button" disabled={!id}
              aria-label={a ? a.name + " em uso" : SLOT_NAMES[slot] + " ausente"}
              onClick={() => id && select({ kind: "item", id })}
              className="flex min-h-16 min-w-0 flex-col items-center justify-center rounded-md border border-line px-1 py-1.5 text-xs text-fg enabled:hover:border-accent disabled:text-muted"
            >
              {a ? <ItemIcon item={itemDef(a.id)} /> : <ArmorIcon slot={slot} color="#58554f" />}
              <span className="max-w-full truncate">{SLOT_NAMES[slot]}</span>
              {a && piece && <Life part={1 - piece.wear / a.life} />}
            </button>
          );
        })}
      </div>
      {!kit.amulet && !SLOTS.some((s) => kit.worn[s]) && <p className="mt-2 text-xs text-muted">Na bigorna, abra Fabricar e escolha Defesa.</p>}
      {active.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
        {active.map((b) => <span key={b} className="rounded-md border border-line px-2 py-1 text-xs tabular-nums text-fg">
          {INFUSIONS[b].name} · {Math.ceil(kit.left[b])} s
        </span>)}
      </div>}
    </section>
  );
}

function PieceCare({ engine, id, life, wear, metal, tell }: {
  engine: NascenteEngine; id: number | ArmorId; life: number; wear: number; metal: Metal; tell: Tell;
}) {
  const at = metal === "pedra" ? "bancada" : "bigorna";
  const cost: Cost = metal === "pedra" ? [["b:pedra", 2]] : [[`barra_${metal}`, 1]];
  const canFix = engine.works.nearStations().includes(at) && canPay(engine.save, cost);
  const kits = countOf(engine.save, "reparo");
  return (
    <div className="mt-3 text-sm text-fg">
      <div className="flex justify-between gap-2 tabular-nums">
        <span>Durabilidade</span><span>{life - wear} / {life}</span>
      </div>
      <Life part={1 - wear / life} />
      {wear >= life && <p className="mt-2 text-[#ffa298]">Conserte a peça para equipá-la novamente.</p>}
      {wear > 0 && <>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={act} disabled={!canFix} onClick={() => tell(engine.act((w) => w.mendPiece(id, false), "forge"))}>
            Consertar na {at}
          </button>
          {kits > 0 && <button type="button" className={go} onClick={() => tell(engine.act((w) => w.mendPiece(id, true), "forge"))}>
            Usar kit (+{Math.min(wear, Math.ceil(life * 0.35))})
          </button>}
        </div>
        <CostLine engine={engine} cost={cost} />
      </>}
    </div>
  );
}

function ArmorDetail({ engine, a, tell }: { engine: NascenteEngine; a: Armor; tell: Tell }) {
  const { save, works } = engine;
  const { kit } = save.gear;
  const piece = kit.pieces[a.id];
  if (!piece) return <p className="text-sm text-muted">Peça recuperada na forja.</p>;
  const worn = kit.worn[a.slot];
  const held = worn === a.id;
  const table = works.nearStations().includes("mesa");
  const shelves = table ? works.shelves() : 0;
  return <>
    <h3 className="font-display text-lg text-fg">{a.name}</h3>
    <p className="mt-1 text-sm text-muted">{itemDef(a.id).text}</p>
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className={go} disabled={piece.wear >= a.life} onClick={() => tell(engine.act((w) => w.dress(a.id)))}>
        {held ? "Guardar" : worn ? "Trocar peça" : "Equipar"}
      </button>
      {!held && <button type="button" className={act} onClick={() => tell(engine.act((w) => w.recycle(a.id), "forge"))}>
        Derreter na forja
      </button>}
    </div>
    <PieceCare engine={engine} id={a.id} life={a.life} wear={piece.wear} metal={a.metal} tell={tell} />
    <h4 className="mt-4 text-sm font-semibold text-fg">Encantamento</h4>
    {!table && !piece.rune && <p className="mt-1 text-sm text-muted">Aproxime-se da mesa de encantar.</p>}
    {table && <p className="mt-1 text-sm text-muted">Há {shelves} estantes próximas. Trocar o encanto apaga o anterior.</p>}
    {(Object.keys(RUNES) as Rune[]).map((r) => {
      const now = piece.rune?.id === r ? piece.rune.level : 0;
      if (!table && !now) return null;
      const next = now + 1;
      const open = table && next <= CHARM_MAX;
      const short = shelves < CHARM_SHELVES[next];
      return <div key={r} className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-fg">{RUNES[r].name} {ROMAN[now]}</span>
          <span className="block text-xs text-muted">{RUNES[r].text}</span>
          {open && (short ? <span className="block text-xs text-danger">Pede {CHARM_SHELVES[next]} estantes.</span> : <CostLine engine={engine} cost={charmCost(next)} />)}
        </span>
        {open && <button type="button" className={act} disabled={short || !canPay(save, charmCost(next))} onClick={() => tell(engine.act((w) => w.inscribe(a.id, r)))}>
          {ROMAN[next]}
        </button>}
      </div>;
    })}
  </>;
}

function Detail({ engine, pick, tell }: { engine: NascenteEngine; pick: Pick | null; tell: Tell }) {
  const { save, works } = engine;
  if (!pick) return <>
    <h3 className="font-display text-lg text-fg">Coleta e construção</h3>
    <p className="mt-2 text-sm text-muted">Toque em uma ferramenta para fixá-la ou use Automático. Selecione um bloco na grade para construir.</p>
    <p className="mt-3 text-sm text-muted">Consulte o Atlas para ver texturas, ferramentas e a altura dos veios.</p>
    <div className="mt-3 border-t border-line pt-3 text-sm text-accent">{save.crops?.length??0} canteiros plantados · {save.burns?.length??0} lotes na fornalha</div>
    </>;
  if (pick.kind === "tool") {
    const m = TOOL_METALS[save.gear.tools[pick.id]];
    return (
      <>
        <p className="font-display text-lg text-fg">{m ? `${TOOL_NAME[pick.id]} de ${metalName(m).toLowerCase()}` : TOOL_NAME[pick.id]}</p>
        <p className="mt-1 text-sm text-muted">{TOOL_TEXT[pick.id]}</p>
        {m ? <ToolCare engine={engine} tool={pick.id} tell={tell} /> : <p className="mt-1 text-sm text-muted">Faça a primeira na bancada.</p>}
      </>
    );
  }
  if (pick.kind === "weapon") {
    const w = save.gear.weapons.find((q) => q.id === pick.id);
    if (!w) return <p className="text-sm text-muted">Escolha um item para ver o que ele faz.</p>;
    const held = works.equipped()?.id === w.id;
    const fits = works.family() === w.family;
    const s = weaponStats(w);
    const cost = plusCost(w);
    return (
      <>
        <p className="font-display text-lg leading-tight text-fg">{weaponName(w, works.held())}</p>
        <p className="text-sm" style={{ color: QUALITY[w.quality].color }}>
          Qualidade da forja · {QUALITY[w.quality].name} · ×{QUALITY[w.quality].mul.toLocaleString("pt-BR")}
        </p>
        <p className="mt-1 text-sm text-fg">
          Dano {s.dmg > 1 ? "+" : ""}{Math.round((s.dmg - 1) * 100)}% · ritmo {Math.round(s.speed * 100)}%
        </p>
        <p className="mt-1 text-sm text-muted">{EDGE[w.metal].text}</p>
        <PieceCare engine={engine} id={w.id} life={weaponLife(w)} wear={w.wear ?? 0} metal={w.metal} tell={tell} />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={go} disabled={!fits || (w.wear ?? 0) >= weaponLife(w)} onClick={() => tell(engine.act((k) => k.equip(w.id)))}>
            {!fits ? "Incompatível com a classe" : held ? "Guardar" : "Equipar"}
          </button>
          {w.plus < PLUS_MAX && (
            <button type="button" className={act} disabled={!canPay(save, cost)} onClick={() => tell(engine.act((k) => k.reinforce(w.id), "forge"))}>
              Reforçar +{w.plus + 1}
            </button>
          )}
          <button type="button" className={act} onClick={() => tell(engine.act((k) => k.melt(w.id), "forge"))}>
            Derreter
          </button>
        </div>
        {w.plus < PLUS_MAX && <CostLine engine={engine} cost={cost} />}
        <Charms engine={engine} on={w.id} tell={tell} />
      </>
    );
  }
  const armor = armorFor(pick.id);
  if (armor) return <ArmorDetail engine={engine} a={armor} tell={tell} />;
  const def = itemDef(pick.id);
  const n = countOf(save, def.id);
  if (def.id === "amuleto") return <>
    <p className="font-display text-lg text-fg">{def.name}</p>
    <p className="my-2 text-sm text-muted">{def.text}</p>
    <button type="button" className={go} disabled={n <= 0} onClick={() => tell(engine.act((w) => w.amulet()))}>
      {save.gear.kit.amulet ? "Guardar" : save.gear.kit.worn.escudo ? "Trocar escudo pelo amuleto" : "Equipar amuleto"}
    </button>
  </>;
  return (
    <>
      <p className="font-display text-lg text-fg">
        {def.name} <span className="text-sm text-muted">{n}</span>
      </p>
      <p className="mt-1 text-sm text-muted">{def.text}</p>
      {def.id === "reparo" && n > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {TOOL_KINDS.filter((tool) => save.gear.wear[tool] > 0).map((tool) => (
            <button key={tool} type="button" className={go} onClick={() => tell(engine.act((w) => w.patch(tool), "forge"))}>
              Reparar {TOOL_NAME[tool].toLowerCase()}
            </button>
          ))}
          {!TOOL_KINDS.some((tool) => save.gear.wear[tool] > 0) && <p className="text-xs text-muted">Nenhuma ferramenta com desgaste.</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {def.group === "bloco" && n > 0 && (
          <button type="button" className={go} onClick={() => {
            engine.equipBlock(blockIndex(def.id.slice(2) as BlockId));
            tell({ok: true, text: def.name + " selecionado para construir."});
          }}>
            Selecionar bloco
          </button>
        )}
        {isBrew(def.id) && <button type="button" className={go} disabled={n <= 0 || save.gear.kit.wait > 0}
          onClick={() => tell(engine.act((w) => w.drink(def.id)))}>
          {save.gear.kit.wait > 0 ? `Espere ${Math.ceil(save.gear.kit.wait)} s` : "Beber infusão"}
        </button>}
        {def.group === "uso" && !isBrew(def.id) && !["reparo", "frasco", "balde", "trigo"].includes(def.id) && (
          <button type="button" className={go} disabled={n <= 0} onClick={() => tell(engine.use(def.id))}>
            Usar
          </button>
        )}
        <button type="button" className={act} disabled={n <= 0}
          onClick={() => tell(engine.act((w) => w.deposit(def.id)))}>Guardar no alforje</button>
        {[...new Set([1, Math.min(n, 10)])].filter((amount) => amount > 0).map((amount) =>
          <button key={amount} type="button" className={act} onClick={() => tell(engine.act((w) => w.discard(def.id, amount), "place"))}>
            Jogar fora {amount}
          </button>)}

      </div>
    </>
  );
}

/** Quanto resta da ferramenta: verde, laranja, vermelho. */
function Life({ part }: { part: number }) {
  return (
    <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-line" role="img" aria-label={`Restam ${Math.round(part * 100)}%`}>
      <span
        className="block h-full rounded-full"
        style={{ width: `${part * 100}%`, background: part > 0.5 ? "var(--color-stamina)" : part > 0.15 ? "var(--color-accent)" : "var(--color-danger)" }}
      />
    </span>
  );
}

function ToolCare({ engine, tool, tell }: { engine: NascenteEngine; tool: ToolKind; tell: Tell }) {
  const { gear } = engine.save;
  const left = toolLeft(gear, tool);
  const total = TOOL_LIFE[gear.tools[tool]];
  const kits = countOf(engine.save, "reparo");
  const station = gear.tools[tool] <= 2 ? "bancada" : "bigorna";
  const near = engine.works.nearStations().includes(station);
  const cost = mendCost(gear, tool);
  return (
    <>
      <div className="mt-2 flex justify-between text-sm tabular-nums text-fg">
        <span>Durabilidade</span><span>{total - gear.wear[tool]} / {total}</span>
      </div>
      <Life part={left} />
      {!left && <p className="mt-2 text-xs text-[#ffa298]">Gasta. Trabalha no nível de pedra, sem encantamentos e com metade da velocidade.</p>}
      {cost.length > 0 && (
        <>
          <button type="button" className={`${go} mt-3`} disabled={!near || !canPay(engine.save, cost)} onClick={() => tell(engine.act((w) => w.mend(tool), "forge"))}>
            Consertar na {station}
          </button>
          <CostLine engine={engine} cost={cost} />
          {kits ? <button type="button" className={`${act} mt-2`} onClick={() => tell(engine.act((w) => w.patch(tool), "forge"))}>
            Usar kit (+{Math.min(gear.wear[tool], Math.ceil(total * 0.35))}) · {kits} na mochila
          </button> : <p className="mt-2 text-xs text-muted">Na bancada, faça um kit para consertar em viagem.</p>}
        </>
      )}
      <Charms engine={engine} on={tool} tell={tell} />
    </>
  );
}

/** Encantamentos que a peça já tem e, ao lado da mesa, os que dá para comprar. */
function Charms({ engine, on, tell }: { engine: NascenteEngine; on: ToolKind | number; tell: Tell }) {
  const { save, works } = engine;
  const weapon = typeof on === "number" ? save.gear.weapons.find((w) => w.id === on) : null;
  const levelOf = (id: CharmId) => (typeof on === "number" ? (weapon?.charm?.id === id ? weapon.charm.level : 0) : (save.gear.charms[on][id as ToolCharm] ?? 0));
  const fits = CHARM_IDS.filter((id) => (typeof on === "number" ? CHARMS[id].on === "arma" : CHARMS[id].on.includes(on)));
  const atTable = works.nearStations().includes("mesa");
  const shown = atTable ? fits : fits.filter((id) => levelOf(id) > 0);
  const books = atTable ? works.shelves() : 0;
  return (
    <div className="mt-3 border-t border-line pt-2">
      <p className="text-sm font-semibold text-fg">Encantamentos</p>
      {!shown.length && <p className="mt-1 text-xs text-muted">Nenhum. Monte uma mesa de encantar em Fabricar, Casa e poções.</p>}
      {atTable && <p className="mt-1 text-xs text-muted">{books} {books === 1 ? "estante" : "estantes"} em volta da mesa.{weapon ? " A arma guarda um só: trocar recomeça no nível I." : ""}</p>}
      {shown.map((id) => {
        const now = levelOf(id);
        const next = now + 1;
        const cost = charmCost(next);
        const open = atTable && now < CHARM_MAX;
        const short = open && books < CHARM_SHELVES[next];
        return (
          <div key={id} className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-fg">{CHARMS[id].name} {ROMAN[now]}</span>
              <span className="block text-xs leading-snug text-muted">{CHARMS[id].text}</span>
              {short ? <span className="block text-xs text-danger">Pede {CHARM_SHELVES[next]} estantes.</span> : open && <CostLine engine={engine} cost={cost} />}
            </span>
            {open && (
              <button type="button" className={act} disabled={short || !canPay(save, cost)} onClick={() => tell(engine.act((w) => w.enchant(id, on), "loot"))}>
                {ROMAN[next]}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ fabricação ----------------------------- */

const TABS: { id: Recipe["tab"]; name: string }[] = [
  { id: "ferramentas", name: "Ferramentas" },
  { id: "fundir", name: "Fundir" },
  { id: "blocos", name: "Blocos" },
  { id: "armas", name: "Armas" },
  { id: "defesa", name: "Defesa" },
  { id: "casa", name: "Casa e poções" },
];

function Oven({engine,tell}:{engine:NascenteEngine;tell:Tell}){
  const furnace=engine.works.kiln();
  const [time,tick]=useState(Date.now);
  const job=furnace?.burn;
  useEffect(()=>{
    if(!job)return;
    tick(Date.now());
    const timer=setInterval(()=>tick(Date.now()),250);
    return ()=>clearInterval(timer);
  },[job]);
  if(!furnace)return null;
  const m=job&&RECIPES.find(r=>r.id===job.recipe)?.make;
  const ready=job&&time>=job.end;
  return <div className="mx-4 my-2 flex items-center gap-3 rounded-md border border-[#996737] bg-[#2c211b] px-3 py-2 text-sm text-fg">
    <Flame className="size-5 shrink-0 text-accent" />
    <div className="min-w-0 flex-1">
      <strong>Fornalha</strong> <span className="text-xs text-muted"> {furnace.x}, {furnace.y}, {furnace.z}</span>
      {job && m?.kind==="item"?<>
        <p>{itemDef(m.id).name} ×{job.batches*m.n} · {ready?"Pronto":Math.ceil((job.end-time)/1000)+" s"}</p>
        <progress aria-label="Progresso da fornalha" className="block h-1.5 w-full accent-[#f0ac59]" value={Math.max(0,time-job.start)} max={job.end-job.start}/>
      </>:<p className="text-xs text-muted">Escolha o que fundir ou assar. O lote fica aqui até ser recolhido.</p>}
    </div>
    {job&&<button type="button" disabled={!ready} className={go} onClick={()=>tell(engine.act(w=>w.takeBatch()))}>Recolher</button>}
  </div>
}
function Craft({ engine, tell, onForge }: { engine: NascenteEngine; tell: Tell; onForge: (r: Recipe) => void }) {
  const { save, works } = engine;
  const near = works.nearStations();
  const furnace=works.kiln();
  const [query,setQuery]=useState("");
  const site = works.stationSite();
  const [tab, setTab] = useState<Recipe["tab"] | "agora">(() => {
    if(furnace)return "fundir";
    if (!near.length && works.mine()) return "casa";
    return near.includes("forja") && !near.includes("bancada") ? "fundir" : "ferramentas";
  });
  const [batch, setBatch] = useState<{ id: string; times: number } | null>(null);
  const available = RECIPES.filter((r) => !(r.make.kind === "tool" && save.gear.tools[r.make.tool] >= r.make.level));
  const ready = (r: Recipe) => !(furnace?.burn&&kilnRecipe(r)) && works.hasWorkshop(r, near) && batchLimit(save, r) > 0 &&
    (r.make.kind !== "weapon" || save.gear.weapons.length < WEAPON_CAP) &&
    (r.make.kind !== "station" || site.ok);
  const now = available.filter(ready);
  const q=normalizeTerm(query);
  const list=q?available.filter(r=>{
    const m=r.make;
    const label=m.kind==="tool"?TOOL_NAME[m.tool]+" "+metalName(TOOL_METALS[m.level]!):m.kind==="station"?STATION_NAME[m.station]:m.kind==="weapon"?ARMS[works.held()].name+" "+metalName(m.metal):itemDef(m.id).name;
    return normalizeTerm(label).includes(q);
  }):tab==="agora"?now:available.filter(r=>r.tab===tab).sort((a,b)=>Number(now.includes(b))-Number(now.includes(a)));
  const family = ARMS[works.held()].name;
  return (
    <>
      <div className="flex shrink-0 gap-x-3 overflow-x-auto px-3 sm:justify-between">
        {[{ id: "agora" as const, name: `Fazer agora (${now.length})` }, ...TABS].map((t) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { setTab(t.id); setBatch(null);setQuery(""); }} className={chip(tab === t.id)}>
            {t.name}
          </button>
        ))}
      </div>
      <label className="nv-find mx-4 my-2"><Search size={16}/><input type="search" aria-label="Buscar receita" placeholder="Buscar receita em todas as categorias" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <ul key={tab} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      {furnace?<li><Oven engine={engine} tell={tell}/></li>:<li className="pb-1 text-xs text-muted">
        {near.length ? `Ao alcance: ${near.map((s) => STATION_NAME[s].toLowerCase()).join(", ")}.` :
          works.mine() ? "Monte uma bancada à mão no seu terreno em Casa e poções." :
          "Há uma ferraria ao lado da fogueira e outra em Valdória."}
      </li>}
        {!q && <li><CraftGrid engine={engine} tell={tell} onForge={onForge} /></li>}
        {q&&!list.length&&<li className="my-2 text-sm text-muted">Nenhuma receita encontrada.</li>}
        {list.map((r) => {
          const m = r.make;
          const canMake = now.includes(r);
          const max = batchLimit(save, r);
          const open = canMake && max > 1 && batch?.id === r.id;
          const times = open ? Math.min(batch.times, max) : 1;
          const full = m.kind === "item" && countOf(save, m.id) + m.n > itemLimit(m.id);
          const adjust = (n: number) => setBatch({ id: r.id, times: Math.max(1, Math.min(max, n)) });
          const make = () => {
            if (m.kind === "weapon") return onForge(r);
            tell(engine.act((w) => w.craft(r.id, 0.5, times), r.at === "bancada" ? "place" : "forge"));
            setBatch(null);
          };
          let icon: ReactNode;
          let name: string;
          let text = "";
          if (m.kind === "tool") {
            const metal = TOOL_METALS[m.level]!;
            icon = <ToolIcon kind={m.tool} color={hex(metalColor(metal))} />;
            name = `${TOOL_NAME[m.tool]} de ${metalName(metal).toLowerCase()}`;
            text = `Nível ${m.level}. ${TOOL_TEXT[m.tool]}`;
          } else if (m.kind === "weapon") {
            icon = <WeaponIcon family={works.family()} color={hex(metalColor(m.metal))} />;
            name = `${family} de ${metalName(m.metal).toLowerCase()}`;
            text = `Dano +${Math.round((EDGE[m.metal].dmg - 1) * 100)}%. ${EDGE[m.metal].text}`;
          } else if (m.kind === "item") {
            icon = <ItemIcon item={itemDef(m.id)} />;
            name = `${itemDef(m.id).name}${m.n * times > 1 ? ` ×${m.n * times}` : ""}`;
            if (itemDef(m.id).group === "uso" || itemDef(m.id).group === "defesa") text = itemDef(m.id).text;
            if (r.id === "assar_pao") text = "Rende dois pães que recuperam 40% da vida cada.";
            if (r.id === "tonico") text = "Recupera 60% do fôlego.";
            if (r.id.startsWith("reciclar_")) text = "Recuperar metal do bloco.";
            if (r.id === "carvoaria") text = "Transformar madeira em combustível.";
          } else {
            icon = <StationIcon />;
            name = STATION_NAME[m.station];
            text = m.station === "bancada" ? "Monte à mão em um espaço livre à sua frente." : "Monta na sua frente, dentro do seu terreno.";
          }
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-2 border-b border-line py-3 sm:gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-line/40">{icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-fg">{name}</span>
                {text && <span className="block text-xs leading-snug text-muted">{text}</span>}
                {furnace&&kilnRecipe(r)&&<span className="block text-xs text-accent">{furnace.burn?"Fornalha ocupada":kilnSeconds(r,times)+" s na fornalha"}</span>}
                <CostLine engine={engine} cost={r.cost.map(([id,n]) => [id,n * times])} />
                {full && <span className="block text-xs text-[#ffa298]">{m.kind === "item" && itemLimit(m.id) === 1 ? "Você já possui esta peça." : "Libere espaço na pilha de destino."}</span>}
                {m.kind === "weapon" && save.gear.weapons.length >= WEAPON_CAP && <span className="block text-xs text-[#ffa298]">Mochila de armas cheia.</span>}
                {m.kind === "station" && !site.ok && <span className="block text-xs text-[#ffa298]">{site.why}</span>}
              </span>
              <span className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  className={go}
                  disabled={!canMake}
                  onClick={make}
                >
                  {r.id === "assar_pao"?"Assar":r.id === "carvoaria" ? "Queimar" : r.tab === "fundir" ? "Fundir" : m.kind === "weapon" ? "Forjar" : "Fazer"}
                </button>
                {!works.hasWorkshop(r, near) && <span className="text-xs text-muted">Na {STATION_NAME[r.at].toLowerCase()}</span>}
                {canMake && max > 1 && (
                  <button type="button" aria-expanded={open} className="h-11 px-2 text-sm text-[#e9b367]" onClick={() => open ? setBatch(null) : adjust(2)}>
                    {open ? "Cancelar" : "Em lote"}
                  </button>
                )}
              </span>
              {open && (
                <div className="flex w-full flex-wrap items-center justify-end gap-2 rounded-md bg-line/40 px-2 py-1 text-sm text-fg">
                  <span className="mr-auto text-xs text-muted">Lotes</span>
                  <button type="button" aria-label="Diminuir quantidade" className={act} disabled={times <= 1} onClick={() => adjust(times - 1)}><Minus className="size-4" /></button>
                  <output className="min-w-6 text-center tabular-nums">{times}</output>
                  <button type="button" aria-label="Aumentar quantidade" className={act} disabled={times >= max} onClick={() => adjust(times + 1)}><Plus className="size-4" /></button>
                  <button type="button" className={act} onClick={() => adjust(max)}>Máx. {max}</button>
                </div>
              )}
            </li>
          );
        })}
        {!list.length && <li className="py-4 text-sm text-muted">Veja nas outras abas quais materiais e oficinas você precisa.</li>}
      </ul>
    </>
  );
}

function CostLine({ engine, cost }: { engine: NascenteEngine; cost: Cost }) {
  return (
    <span className="mt-1 flex flex-wrap gap-x-3 text-xs">
      {cost.map(([id, n]) => {
        const had = countOf(engine.save, id);
        return (
          <span key={id} className={had >= n ? "text-[#a7cd83]" : "text-[#ffa298]"}>
            {itemDef(id).name} {had}/{n}
          </span>
        );
      })}
    </span>
  );
}

const BLOWS = 3;

/** Três marteladas: quanto mais perto do meio, melhor a peça. */
function Anvil({ recipe, engine, onDone, onCancel }: { recipe: Recipe; engine: NascenteEngine; onDone: (score: number) => void; onCancel: () => void }) {
  const bar = useRef<HTMLSpanElement>(null);
  const at = useRef(0);
  const ended = useRef(false);
  const [marks, setMarks] = useState<number[]>([]);

  useEffect(() => {
    let raf = 0;
    let u = 0;
    let last = performance.now();
    const spin = (now: number) => {
      u += Math.min(0.05, (now - last) / 1000) * (0.62 + marks.length * 0.2);
      last = now;
      // Vai e volta de 0 a 1.
      at.current = 1 - Math.abs((u % 2) - 1);
      if (bar.current) bar.current.style.left = `${at.current * 100}%`;
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(raf);
  }, [marks.length]);

  function blow() {
    if (marks.length >= BLOWS || ended.current) return;
    const score = Math.max(0, 1 - Math.abs(at.current - 0.5) * 2.4);
    const next = [...marks, score];
    engine.clang();
    setMarks(next);
    if (next.length === BLOWS) {
      ended.current = true;
      // A forja termina neste toque. Fechar o painel não deixa uma cobrança pendente.
      onDone(next.reduce((a, b) => a + b, 0) / BLOWS);
    }
  }

  const blowRef = useRef(blow);
  blowRef.current = blow;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "KeyF") return;
      e.preventDefault();
      if (!e.repeat) blowRef.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const metal = recipe.make.kind === "weapon" ? recipe.make.metal : "pedra";
  return (
    <div role="dialog" aria-modal="true" aria-label="Forjar arma" className="absolute inset-0 z-50 flex items-center justify-center bg-bg/85 p-3">
      <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-lg border border-line bg-bg px-5 py-5 text-center">
        <h3 className="font-display text-2xl text-fg">Bata no meio</h3>
        <p className="mt-1 text-sm text-muted">Três marteladas decidem a qualidade da peça de {metalName(metal).toLowerCase()}.</p>
        <div className="relative mt-6 h-12 overflow-hidden rounded-lg border border-line" style={{ background: "linear-gradient(90deg,#241d16,#5a2c14 30%,#d06a32 44%,#ffe2a8 50%,#d06a32 56%,#5a2c14 70%,#241d16)" }}>
          <span ref={bar} className="absolute inset-y-0 w-1 -translate-x-1/2 bg-fg shadow-[0_0_0_2px_#14120e]" />
        </div>
        <div className="mt-3 flex h-6 justify-center gap-4 text-sm">
          {marks.map((m, i) => (
            <span key={i} style={{ color: QUALITY[qualityOf(m)].color }}>
              {m > 0.9 ? "Perfeita" : m > 0.65 ? "Boa" : m > 0.35 ? "Torta" : "Fria"}
            </span>
          ))}
        </div>
        <button type="button" onPointerDown={blow} onClick={(e) => e.detail === 0 && blow()} className="mt-4 h-16 w-full touch-none rounded-lg bg-accent text-lg font-semibold text-bg active:scale-[0.98]">
          Martelar
        </button>
        <button type="button" onClick={onCancel} className="mt-2 h-11 w-full text-sm text-muted">
          Desistir
        </button>
      </div>
    </div>
  );
}

/* -------------------------------- terreno ------------------------------- */

function Land({ engine, tell }: { engine: NascenteEngine; tell: Tell }) {
  const [ask, setAsk] = useState(false);
  const { works } = engine;
  const plot = works.mine();
  const cost = works.growCost();
  const side = (r: number) => `${r * 2 + 1} por ${r * 2 + 1}`;
  const next = plot ? PLOT_R[PLOT_R.indexOf(plot.r) + 1] : undefined;
  const mine = works.gear.stations;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      {plot ? (
        <>
          <h3 className="font-display text-xl text-fg">Seu terreno</h3>
          <p className="mt-1 text-sm text-muted">{side(plot.r)} blocos em volta do marco. Só você cava e constrói aqui, e nenhum monstro nasce dentro.</p>
          {cost && next && (
            <div className="mt-4">
              <button type="button" className={go} disabled={!canPay(engine.save, cost)} onClick={() => tell(engine.act((w) => w.grow(), "place"))}>
                Aumentar para {side(next)}
              </button>
              <CostLine engine={engine} cost={cost} />
            </div>
          )}
          {mine.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-fg">Peças montadas</h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {[...new Set(mine.map((s) => s.kind))].map((k) => (
                  <button key={k} type="button" className={act} onClick={() => tell(engine.act((w) => w.takeStation(k), "place"))}>
                    Recolher {STATION_NAME[k].toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4">
            {ask ? (
              <div className="rounded-lg border border-line px-3 py-3">
                <p className="text-sm text-fg">Tudo o que você ergueu aqui é desmontado. Blocos e peças voltam para a mochila, mas o que foi gasto para aumentar o terreno se perde.</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-fg"
                    onClick={() => {
                      setAsk(false);
                      tell(engine.act((w) => w.abandon(), "place"));
                    }}
                  >
                    Desmontar e recolher
                  </button>
                  <button type="button" className={act} onClick={() => setAsk(false)}>
                    Manter
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className={act} onClick={() => setAsk(true)}>
                Recolher marco
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <h3 className="font-display text-xl text-fg">Você ainda não tem terreno</h3>
          <p className="mt-1 text-sm text-muted">Afaste-se da fogueira, escolha um lugar e finque o marco. Ele guarda um quadrado de {side(PLOT_R[0])} blocos só seu, onde dá para montar bancada e forja.</p>
          <button type="button" className={`${go} mt-3`} onClick={() => tell(engine.act((w) => w.claim(), "place"))}>
            Fincar marco aqui
          </button>
        </>
      )}
      <h4 className="mt-6 text-sm font-semibold text-fg">A lei do mundo</h4>
      <ul className="mt-2 flex flex-col gap-2 text-sm leading-snug text-muted">
        <li>No mundo aberto dá para cavar e construir em qualquer lugar, menos em cidade, covil, ruína e fogueira.</li>
        <li>No terreno de outra pessoa, só o dono mexe.</li>
        <li>Fogueira, ferraria e grandes construções não quebram.</li>
        <li>Veio e árvore são de todos e renascem depois de alguns minutos.</li>
      </ul>
    </div>
  );
}

/* -------------------------------- ícones -------------------------------- */

const INK = "rgba(20,18,14,.55)";

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
      {children}
    </svg>
  );
}

function ArmorIcon({ slot, color }: { slot: Slot; color: string }) {
  const shape = {
    elmo: "M5 24V14C5 1 27 1 27 14V24L21 28V18H11V28Z",
    peitoral: "M11 5L4 8L2 16L7 18L9 15V27H23V15L25 18L30 16L28 8L21 5Q16 15 11 5Z",
    grevas: "M6 6H26L25 28H18L16 16L14 28H7Z",
    botas: "M6 5H14V27H2V22L6 19ZM19 5H27V19L31 22V27H19Z",
    escudo: "M16 3L28 8V15Q28 23 16 30Q4 23 4 15V8Z",
  }[slot];
  return <Svg>
    <path d={shape} fill={color} stroke={INK} strokeWidth="1.4" />
    {slot === "escudo" && <path d="M16 6L25 10V15Q25 21 16 26Z" fill="#111a29" opacity=".4" />}
    {slot === "elmo" && <path d="M7 15H25M16 6V22" stroke="#e8c983" strokeWidth="2" />}
    {slot === "peitoral" && <path d="M10 21H22M12 14L16 17L20 14" fill="none" stroke="#e8c983" strokeWidth="2" />}
    {slot === "grevas" && <path d="M7 10H25" stroke="#694629" strokeWidth="3" />}
    {slot === "botas" && <path d="M6 11H14M19 11H27" stroke="#694629" strokeWidth="3" />}
  </Svg>;
}

function ItemIcon({ item }: { item: ItemDef }) {
  const c = hex(item.color);
  const a = armorFor(item.id);
  if (a) return <ArmorIcon slot={a.slot} color={c} />;
  if (item.id === "amuleto") return <Svg>
    <path d="M8 2L16 12L24 2" stroke="#c5a76c" strokeWidth="2" fill="none" />
    <path d="M16 8L26 19L16 30L6 19Z" fill={c} stroke={INK} />
    <path d="M16 12L22 19L16 26L10 19Z" fill="#219d9d" />
    <path d="M16 14L18 18L15 20L13 18Z" fill="#fdffde" />
  </Svg>;
  if (item.id === "balde" || item.id === "b:lava" || item.id === "b:agua") return <Svg>
    <path d="M6 14C6 0 26 0 26 14" fill="none" stroke="#ced1d5" strokeWidth="2" />
    <path d="M4 11L8 28H24L28 11Z" fill={c} stroke={INK} strokeWidth="1.5" />
    <path d="M7 14H25M10 16L12 25" stroke="#f1f5f7" strokeWidth="2" />
    {item.id === "b:agua" && <path d="M5 10Q10 7 16 10T27 10V14H5Z" fill="#82e5ff" />}
    {item.id === "b:lava" && <path d="M5 10L11 8L16 10L22 7L27 10V14H5Z" fill="#ffd054" />}
  </Svg>;
  if (item.id === "reparo") return (
    <Svg>
      <path d="M4 10h24v16H4z" fill="#8e4d2e" stroke={INK} />
      <path d="M11 10V6h10v4" fill="none" stroke="#d6a24a" strokeWidth="2" />
      <path d="M3 9h26v7H3z" fill={c} stroke={INK} />
      <path d="M8 10v16m16-16v16" stroke="#4c301c" strokeWidth="2" />
      <path d="M14 14h4v6h-4z" fill="#ffdb9a" stroke={INK} />
    </Svg>
  );
  if (item.group === "bloco")
    return <BlockIcon block={blockIndex(item.id.slice(2) as BlockId)} className="size-8" />;
  if (item.group === "barra")
    return (
      <Svg>
        <path d="M9 11h16l4 11H3z" fill={c} />
        <path d="M9 11h16l1 3H8z" fill="rgba(255,255,255,.4)" />
        <path d="M4 19h24l1 3H3z" fill="rgba(0,0,0,.28)" />
      </Svg>
    );
  if (item.id === "carvao")
    return (
      <Svg>
        <path d="m6 20 3-10 9-4 8 6 1 10-8 5-10-1z" fill="#3a3633" stroke="#6b6050" strokeWidth=".7" />
        <path d="m9 10 9-4 1 7-6 4z" fill="#5a5450" />
      </Svg>
    );
  if (item.group === "minerio")
    return (
      <Svg>
        <path d="m4 22 4-12 10-4 9 7 1 11-9 4-11-1z" fill="#6f6a63" />
        <path d="m10 12 4-2 2 4-4 3zM19 11l4 2-1 5-5-2zM13 20l5-1 1 5-5 1z" fill={c} />
      </Svg>
    );
  if (item.id === "pao")
    return (
      <Svg>
        <path d="M3 19C3 6 28 4 29 18Q29 25 22 25H9Q3 25 3 19" fill={c} />
        <path d="m11 12 3 5m2-7 3 5m2-5 3 4" stroke="#ffe5b6" strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  if (item.id === "pocao" || item.id === "tonico" || item.id === "frasco" || isBrew(item.id))
    return (
      <Svg>
        <path d="M13 4h6v7l6 10c1.5 4-1 7-4 7H11c-3 0-5.5-3-4-7l6-10z" fill="rgba(243,234,215,.22)" stroke="#a89880" />
        {item.id !== "frasco" && <path d="M10 18h12l3 5c.8 3-1 4-3 4H10c-2 0-3.8-1-3-4z" fill={c} />}
        <path d="M12 3h8v3h-8z" fill="#8a5a32" />
      </Svg>
    );
  return (
    <Svg>
      <path d="M16 10c6-4 12 0 11 8-1 6-5 10-8 10-1 0-2-.6-3-.6s-2 .6-3 .6c-3 0-7-4-8-10-1-8 5-12 11-8z" fill={c} />
      <path d="M16 10c0-3 1-5 4-7" stroke="#7a5230" strokeWidth="2" fill="none" />
      <path d="M10 14c1-1 2-2 4-2" stroke="rgba(255,255,255,.6)" strokeWidth="1.5" fill="none" />
    </Svg>
  );
}

function ToolIcon({ kind, color }: { kind: ToolKind; color: string }) {
  return (
    <Svg>
      <path d="M8 27 22 9" stroke="#8a5a32" strokeWidth="3" strokeLinecap="round" />
      {kind === "picareta" && <path d="M9 7c7-3 15 1 19 12-4-6-8-9-19-12z" fill={color} stroke={INK} />}
      {kind === "machado" && <path d="M16 6c4-3 9-2 12 3l-6 8-6-5z" fill={color} stroke={INK} />}
      {kind === "pa" && <path d="m18 10 5-6c4-1 6 1 5 5l-6 5z" fill={color} stroke={INK} />}
    </Svg>
  );
}

/** Desenho da arma por família: o cabo sobe da esquerda para a direita. */
function WeaponIcon({ color, family }: { color: string; family: Family }) {
  const pole = <path d="M5 27 22 10" stroke="#8a5a32" strokeWidth="2.6" strokeLinecap="round" />;
  const guard = (
    <>
      <path d="m7 17 8 8" stroke="#d6a24a" strokeWidth="3" strokeLinecap="round" />
      <path d="m10 22-5 5" stroke="#8a5a32" strokeWidth="3" strokeLinecap="round" />
    </>
  );
  return (
    <Svg>
      {family === "espada" && (
        <>
          <path d="M27 4 25 11 13 23l-4-4L21 7z" fill={color} stroke={INK} />
          <path d="M27 4 11 21" stroke="rgba(255,255,255,.5)" />
          {guard}
        </>
      )}
      {family === "adaga" && (
        <>
          <path d="M23 9 21 16l-8 7-4-4 7-8z" fill={color} stroke={INK} />
          {guard}
        </>
      )}
      {family === "machado" && (
        <>
          {pole}
          <path d="M13 9c2-5 7-7 12-5-2 3-2 4-2 6 2 0 3 0 6-2 2 5 0 10-5 12z" fill={color} stroke={INK} />
        </>
      )}
      {family === "martelo" && (
        <>
          {pole}
          <path d="m13 9 6-6 10 10-6 6z" fill={color} stroke={INK} />
        </>
      )}
      {family === "lanca" && (
        <>
          {pole}
          <path d="m28 4-2 9-4-1-2-2-1-4z" fill={color} stroke={INK} />
        </>
      )}
      {family === "foice" && (
        <>
          {pole}
          <path d="M23 11C18 4 10 3 3 8c7-1 12 1 17 6z" fill={color} stroke={INK} />
        </>
      )}
      {family === "arco" && (
        <>
          <path d="M6 5c13 0 21 8 21 21" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          <path d="m6 5 21 21" stroke="#e9dfc6" />
        </>
      )}
      {family === "cajado" && (
        <>
          {pole}
          <circle cx="23" cy="9" r="5" fill={color} stroke={INK} />
        </>
      )}
      {family === "oficio" && (
        <>
          <path d="M9 8h12l4 6v9l-5 5h-9l-5-6v-9z" fill={color} stroke={INK} />
          <path d="M11 9v7m5-7v7m5-6v6" stroke={INK} />
        </>
      )}
    </Svg>
  );
}

function StationIcon() {
  return (
    <Svg>
      <path d="M4 9h20c1 4 4 4 5 4-1 4-6 5-9 5l2 6H9l2-6c-4 0-7-4-7-9z" fill="#7d8088" />
      <path d="M8 24h15v4H8z" fill="#5a4030" />
    </Svg>
  );
}
