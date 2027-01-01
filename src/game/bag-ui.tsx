import { equipment, safeMillis } from "./duel";
import { BuildingPanel, type PlanChoice } from "@/game/building-panel";
import { DEV_NAME, isDeveloper } from "./developer";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type DragEvent, type ReactNode } from "react";
import { Anvil as AnvilIcon, Grid3X3, List, Backpack, BookOpen, Check, Flame, Hammer, House, LockKeyhole, Minus, Plus, Search, Shield, X, ArrowDownAZ, Box, ChevronDown, Trash2, PackageOpen } from "lucide-react";
import { ArmorIcon, ToolIcon, WeaponIcon } from "./bag-gear-icons";
import { SupplyIcon } from "./bag-supplies";
import { Compass, DawnSeal, Ridge } from "./bag-ornaments";
import { classById } from "@/game/classes";
import "./bag.css";
import { normalizeTerm } from "@/game/material-book";
import { birthWeapon } from "@/game/class-gifts";
import { FieldGuide, RarityLabel, RelicSocket, RelicTargets } from "@/game/hunt-ui";
import { HuntIcon } from "@/game/hunt-icon";
import { huntLookText } from "@/game/hunt-look";
import { boundTo, rarity, RARITIES } from "@/game/hunting-forge";
import { FUEL_IDS, KILN_FUELS, KILN_CAPACITY, kilnHeat, kilnRecipe, kilnQueueSize, kilnSeconds, withFuel, type KilnFuel } from "@/game/homestead";
import { OreIcon } from "@/game/ore-icon";
import { CraftGrid } from "@/game/craft-grid";
import { BlockIcon } from "@/game/block-icon";
import { bindSlot, clearSlot } from "@/game/hotbar";
import { BLOCKS, blockIndex, WATER_BLOCK, LAVA_BLOCK, type BlockId } from "@/game/content";
import type { NascenteEngine } from "@/game/engine";
import {
  availableTo,
  batchLimit,
  forgedWeapon,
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
  STACK,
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
  type EquipmentId,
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
const PAGES = [
  ["mochila", "Mochila", Backpack],
  ["fabricar", "Fabricar", Hammer],
  ["atlas", "Atlas", BookOpen],
  ["terreno", "Terreno", House],
] as const;
type RecipeTarget = { tab: Recipe["tab"]; term: string; ingredient?: ItemId };
type Browse = (tab: Recipe["tab"], term?: string, ingredient?: ItemId) => void;

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
const chip = (on: boolean) => `h-11 shrink-0 border-b-2 px-1 text-[13px] font-medium sm:px-2 sm:text-sm ${on ? "border-[#dfaa61] text-[#ffdb9a]" : "border-transparent text-muted hover:text-fg"}`;
const act = "min-h-11 rounded-md border border-line px-3 text-sm font-medium text-fg enabled:hover:border-[#dfaa61] disabled:opacity-50";
const go = "h-11 shrink-0 rounded-md bg-[#e9b367] px-3 text-sm font-semibold text-bg enabled:hover:bg-[#ffda95] disabled:bg-line disabled:text-muted";

/** Mochila, fabricação e terreno. Tela cheia no celular, painel central no PC. */
export function BagPanel({ engine, start = "mochila", onClose, building = false, activeBlock }: {
  engine: NascenteEngine; start?: BagTab; onClose: () => void; building?: boolean; activeBlock?: number;
}) {
  const [tab, setTab] = useState<BagTab>(start);
  const dialog = useRef<HTMLDivElement>(null);
  const [atlasItem, setAtlasItem] = useState<ItemId | null>(null);
  const seeInAtlas = (id: ItemId) => {
    setAtlasItem(id);
    setNote(null);
    setTab("atlas");
  };
  useEffect(() => {
    dialog.current?.querySelector<HTMLButtonElement>('[role=tab][aria-selected=true]')?.focus({ preventScroll: true });
  }, [tab]);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [forging, setForging] = useState<Recipe | null>(null);
  const [crafted, setCrafted] = useState<EquipmentId | null>(null);
  const [target, setTarget] = useState<RecipeTarget | null>(null);
  const browse: Browse = (tab, term = "", ingredient) => {
    setCrafted(null);
    setTarget({ tab, term, ingredient });
    setNote(null);
    setTab("fabricar");
  };

  useEffect(() => {
    if (!note || crafted !== null || (tab !== "mochila" && tab !== "fabricar")) return;
    const timer = setTimeout(() => setNote(null), 2600);
    return () => clearTimeout(timer);
  }, [note, tab, crafted]);

  useEffect(() => {
    const switchPage = (e: KeyboardEvent) => {
      if (forging || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
          e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement) return;
      const next = e.code === "KeyC" ? "fabricar" : e.code === "KeyE" || e.code === "KeyI" ? "mochila" : null;
      if (!next) return;
      e.preventDefault();
      if (next === tab) return onClose();
      if (next !== "mochila" || tab !== "fabricar") setCrafted(null);
      setTarget(null);
      setNote(null);
      setAtlasItem(null);
      setTab(next);
    };
    window.addEventListener("keydown", switchPage);
    return () => window.removeEventListener("keydown", switchPage);
  }, [tab, forging, onClose]);

  function tell(res: { ok: boolean; text: string }) {
    setCrafted(null);
    setNote({ ...res });
  }

  function seeCrafted() {
    setTarget(null);
    setTab("mochila");
    setNote(null);
  }

  const ready = tab === "fabricar" && crafted !== null && !!note;
  const inUse = ready && engine.works.wearing(crafted);
  const canWear = ready && !(typeof crafted === "string" && armorFor(crafted)?.slot === "escudo" && !engine.works.canShield());

  return (
    <div className="nv-bag-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        inert={!!forging}
        aria-label="Mochila"
        aria-modal="true"
        className="nv-bag" data-page={tab}
      >
        <div className="bag-pages">
          <DawnSeal />
          <div role="tablist" aria-label="Inventário e oficinas">
            {PAGES.map(([t, label, Icon]) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => {
                  setTarget(null);
                  if (t !== "mochila" || tab !== "fabricar") setCrafted(null);
                  if (t !== "atlas") setAtlasItem(null);
                  setTab(t);
                  setNote(null);
                }}
              >
                <Icon size={18} aria-hidden />{label}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="bag-close">
            <kbd>Esc</kbd><X className="size-5" />
          </button>
        </div>
        <p role="status" className={`px-4 text-sm ${ready ? "bag-made" : ""} ${note ? "pt-2" : ""} ${note?.ok === false ? "text-[#ffa298]" : "text-[#e9b367]"}`}>
          {ready ? <>
            <span>{note?.text}</span>
            {canWear && (!inUse || (building && typeof crafted === "number")) &&
              <button type="button" className={go} onClick={() => {
                const result = wearGear(engine, crafted, true);
                tell(result);
              }}>{inUse ? "Empunhar" : "Equipar"}</button>}
            <button type="button" className={act} onClick={seeCrafted}>Ver na mochila</button>
          </> : note?.text}
        </p>
        <div className="flex min-h-0 flex-1 flex-col">
          {(tab === "mochila" || (tab === "atlas" && atlasItem)) &&
            <div className="bag-pack" hidden={tab !== "mochila"}>
              <Pack initial={crafted} engine={engine} tell={tell} browse={browse} onClose={onClose} building={building}
                activeBlock={activeBlock} seeInAtlas={seeInAtlas} />
            </div>}
          {tab === "fabricar" && <Craft onEquipment={setCrafted} engine={engine} tell={tell} target={target} onForge={setForging} onClose={onClose} />}
          {tab === "atlas" && <div className="bag-atlas">
            {atlasItem && <button type="button" className="bag-return" onClick={() => {
              setTab("mochila");
              setAtlasItem(null);
            }}><Backpack size={16} aria-hidden />Voltar à mochila</button>}
            <FieldGuide engine={engine} initialItem={atlasItem ?? undefined}
              showUses={id => browse(itemDef(id).group === "minerio" ? "fundir" : "caca", "", id)}
              showWeapons={() => browse("armas", "épica")} />
          </div>}
          {tab === "terreno" && <Land engine={engine} tell={tell} />}
        </div>
      </div>
      {forging && (
        <Anvil
          recipe={forging}
          engine={engine}
          onDone={(score) => {
            const result = engine.act((w) => w.craft(forging.id, score), "forge");
            tell(result);
            if (result.ok) setCrafted(engine.save.gear.weapons.at(-1)?.id ?? null);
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

const GROUPS = [
  ["tudo", "Tudo"], ["bloco", "Blocos"], ["arma", "Armas"], ["defesa", "Armadura"],
  ["caca", "Caça"], ["uso", "Uso"], ["campo", "Cultivo"], ["minerio", "Minérios"], ["barra", "Refinados"],
] as const;
type Group = (typeof GROUPS)[number][0];
type Pick = { kind: "item"; id: ItemId } | { kind: "weapon"; id: number } | { kind: "tool"; id: ToolKind };
// O nome completo continua na busca, nos detalhes e no rótulo acessível.
// Na grade estreita, deixe o nome do metal visível mesmo em duas linhas.
function gridItemName(name: string) {
  return name.replace(/^Minério bruto de /, "Minério · ").replace(/^Bloco bruto de /, "Bloco bruto · ");
}
type Entry = {
  pick: Pick;
  name: string;
  icon: ReactNode;
  group: Group;
  count?: number;
  mark?: ReactNode;
  tags?: string;
  tier?: ReturnType<typeof rarity>;
  active?: boolean;
  locked?: boolean;
  life?: number;
};
const HARVEST = new Set(["b:sementes", "b:terra_arada", "trigo", "b:feno", "b:grama", "pao", "torta"]);
const samePick = (a: Pick | null, b: Pick) => a?.kind === b.kind && a.id === b.id;
const byName = (a: Entry, b: Entry) => a.name.localeCompare(b.name, "pt-BR", { numeric: true });

function equipmentId(p?: Pick): EquipmentId | null {
  if (p?.kind === "weapon") return p.id;
  if (p?.kind !== "item") return null;
  return p.id === "amuleto" ? p.id : armorFor(p.id)?.id ?? null;
}

function wearGear(engine: NascenteEngine, id: EquipmentId, wear: boolean) {
  const result = engine.act(w => w.setEquipment(id, wear));
  if (result.ok && typeof id === "number") engine.enterCombat();
  return result;
}

function Pack({ initial, engine, tell, browse, onClose, building, activeBlock, seeInAtlas }: {
  initial: EquipmentId | null;
  seeInAtlas: (id: ItemId) => void;
  building: boolean; activeBlock?: number;
  engine: NascenteEngine; tell: Tell; browse: Browse; onClose: () => void;
}) {
  const { save, works } = engine;
  const { gear } = save;
  const { kit } = gear;
  const [group, setGroup] = useState<Group>(initial !== null ?
    typeof initial === "number" ? "arma" : "defesa" : building ? "bloco" : "tudo");
  const [source, setSource] = useState<number | null>(null);
  const [detail, setDetail] = useState(false);
  const detailButton = useRef<HTMLButtonElement>(null);
  const detailClose = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [dense, setDense] = useState(false);
  const dragged = useRef<{ pick: Pick; from?: number } | null>(null);
  const slots = engine.quickSlots();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [pick, setPick] = useState<Pick | null>(initial === null ? null :
    typeof initial === "number" ? { kind: "weapon", id: initial } : { kind: "item", id: initial });
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("type");
  const list = useRef<HTMLDivElement>(null);

  const word = normalizeTerm(query);
  const arm = works.equipped();
  const base = ARMS[works.held()];
  const shield = works.canShield();
  const cls = classById(save.soul.cls);
  const offhand = shield ? "Escudo ou amuleto" : "Amuleto";
  const slotName = slot === "escudo" ? offhand : slot && SLOT_NAMES[slot];

  const basic: Entry = {
    pick: { kind: "weapon", id: -1 }, group: "arma", name: birthWeapon(works.held()),
    icon: <WeaponIcon family={works.family()} kind={works.held()} color={hex(cls.hue)} />,
    active: !arm,
  };
  const forged: Entry[] = [...gear.weapons]
    .sort((a, b) => weaponStats(b).dmg - weaponStats(a).dmg)
    .map((w) => ({
      pick: { kind: "weapon", id: w.id }, group: "arma", name: weaponName(w, works.held()),
      icon: <WeaponIcon family={w.family} kind={w.specialty ?? (works.canEquipWeapon(w) ? works.held() : undefined)} color={hex(weaponStats(w).color)} />,
      active: arm?.id === w.id, locked: !works.canEquipWeapon(w), life: 1 - (w.wear ?? 0) / weaponLife(w),
      tags: [rarity(w).name, metalName(w.metal), w.relic && itemDef(`reliquia:${w.relic}`).name].join(" "),
      tier: rarity(w),
    }));
  const buckets = countOf(save, "balde");
  const items: Entry[] = ITEMS.filter((i) => countOf(save, i.id) > 0 ||
    (buckets > 0 && (i.id === "b:agua" || i.id === "b:lava"))).map((i) => {
    const a = armorFor(i.id);
    return {
      pick: { kind: "item", id: i.id }, group: i.group, name: i.name,
      icon: <ItemIcon item={i} />, count: countOf(save, i.id),
      mark: countOf(save, i.id) === 0 ? "Coletar" : undefined,
      tags: i.id.startsWith("reliquia:") ? "relíquia" : i.id.startsWith("liga:") ? "componente" : undefined,
      active: a ? kit.worn[a.slot] === i.id : i.id === "asas" || (i.id === "amuleto" && kit.amulet),
      locked: a?.slot === "escudo" && !shield,
      life: a ? 1 - (kit.pieces[a.id]?.wear ?? 0) / a.life : undefined,
    };
  });
  const tools: Entry[] = TOOL_KINDS.map((tool) => {
    const level = gear.tools[tool];
    const metal = TOOL_METALS[level];
    return {
      pick: { kind: "tool", id: tool }, group: "uso",
      name: TOOL_NAME[tool] + (metal ? " de " + metalName(metal).toLowerCase() : ""),
      icon: <ToolIcon kind={tool} color={metal ? hex(metalColor(metal)) : "#887c6a"} />,
      life: metal ? toolLeft(gear, tool) : undefined,
      active: gear.selectedTool === tool,
    };
  });
  const equipped = forged.find((entry) => entry.active) ?? basic;
  const owned = [basic, ...forged, ...items];
  // Apenas um clique fixa a seleção. O ponteiro não muda a ação de um botão no painel lateral.
  const chosen = pick && [...owned, ...tools].find((entry) => samePick(pick, entry.pick));
  // Um atalho ainda identifica o material depois que a última unidade foi usada.
  const pinned = source !== null ? BLOCKS[slots[source]] : null;
  const depleted: Entry | null = !chosen && pinned ? {
    pick: { kind: "item", id: `b:${pinned.id}` }, name: pinned.name, group: "bloco",
    count: 0, icon: <ItemIcon item={itemDef(`b:${pinned.id}`)} />,
  } : null;
  const material = chosen?.pick.kind === "item" && chosen.group === "bloco"
    ? blockIndex(chosen.pick.id.slice(2) as BlockId) : null;
  const pending = source === null ? material : slots[source];
  const isLiquid = pending === WATER_BLOCK || pending === LAVA_BLOCK;
  const selected = pending !== null ? BLOCKS[pending] : undefined;
  const canEquip = chosen && !chosen.locked && !chosen.active && (chosen.life ?? 1) > 0;
  function fitsSlot(entry: Entry, part: Slot) {
    if (entry.pick.kind !== "item" || entry.locked) return false;
    return (part === "escudo" && entry.pick.id === "amuleto") || armorFor(entry.pick.id)?.slot === part;
  }
  const tier = RARITIES.find(t => normalizeTerm(t.name) === word);
  const entries = (word ? [...owned, ...tools.filter((t) => t.life != null)] : owned).filter((entry) => {
    const { pick: p } = entry;
    if (slot && !fitsSlot(entry, slot)) return false;
    const tags = entry.group === "defesa" ? "defesa armadura" : p.kind === "tool" ? "ferramenta" : entry.group;
    if (tier && entry.tier !== tier) return false;
    if (word && !normalizeTerm(entry.name + " " + tags + " " + (entry.tags ?? "")).includes(word)) return false;
    if (group === "campo") return p.kind === "item" && HARVEST.has(p.id);
    return group === "tudo" || entry.group === group;
  }).sort((a, b) => {
    if (sort === "count") return (b.count ?? 1) - (a.count ?? 1) || byName(a, b);
    if (sort === "name") return byName(a, b);
    if (a.group === "arma" && b.group === "arma") return Number(!!b.active) - Number(!!a.active);
    if (a.group !== b.group) return Number(b.group === "bloco") - Number(a.group === "bloco") || a.group.localeCompare(b.group);
    return byName(a, b);
  });

  // Mostrar uma prévia nunca deve armar a troca de atalhos.
  const inHand = activeBlock === undefined ? undefined : BLOCKS[activeBlock];
  const preview = group === "tudo" && !word ? equipped :
    entries.find(e => inHand && e.pick.id === `b:${inHand.id}`) ?? entries[0];
  const shown = chosen ?? depleted ?? preview;
  const showDetail = detail && !!(chosen || depleted);
  const placement = new Map(slots.flatMap((id, index) =>
    BLOCKS[id] ? [[`b:${BLOCKS[id].id}`, index + 1] as const] : []));
  const shortcut = (p: Pick) => p.kind === "item" && p.id.startsWith("b:")
    ? placement.get(p.id as `b:${BlockId}`) : undefined;

  useEffect(() => {
    if (showDetail) detailClose.current?.focus({ preventScroll: true });
  }, [showDetail]);

  function dismissDetail() {
    setDetail(false);
    detailButton.current?.focus({ preventScroll: true });
  }

  function choose(p: Pick | null, from: number | null = null) {
    setPick(p);
    setSource(from);
    setDetail(false);
  }

  function filter(next: Group, focus: Slot | null = null, selection: Pick | null = null, search = "") {
    setGroup(next);
    setSlot(focus);
    choose(selection);
    setQuery(search);
    if (list.current) list.current.scrollTop = 0;
  }

  function inspectSlot(part: Slot, worn?: Pick) {
    if (canEquip && fitsSlot(chosen, part)) {
      quickAction(chosen.pick);
      return;
    }
    const options = items.filter((i) => fitsSlot(i, part));
    // Se a peça for a única opção, já ofereça o botão de equipar no primeiro toque.
    filter("defesa", part, worn ?? (options.length === 1 ? options[0].pick : null));
  }

  function selectTool(id: ToolKind | "auto") {
    tell(engine.act((w) => {
      if (id !== "auto" && !w.gear.tools[id]) return { ok: false, text: "Fabrique a ferramenta primeiro." };
      w.gear.selectedTool = id;
      return { ok: true, text: id === "auto" ? "Ferramenta automática ativada." : TOOL_NAME[id] + " selecionada." };
    }));
  }

  function build(id: ItemId) {
    if (!id.startsWith("b:")) return;
    if (!countOf(save, id) && !((id === "b:agua" || id === "b:lava") && buckets)) return;
    engine.equipBlock(blockIndex(id.slice(2) as BlockId));
    onClose();
  }

  function quickAction(p: Pick) {
    const id = equipmentId(p);
    if (id !== null) return tell(wearGear(engine, id, true));
    if (p.kind === "tool") return selectTool(p.id);
    if (p.kind === "item" && p.id.startsWith("b:")) build(p.id);
  }

  function recipes() {
    if (group === "arma") browse("armas");
    else if (group === "caca") browse("caca");
    else if (group === "defesa") browse("defesa", slot === "escudo" && shield ? "" : slotName ?? "");
    else if (group === "bloco") browse("blocos");
  }

  // Os atalhos apontam para a pilha da mochila. Mover ou substituir não consome material.
  function moveTo(position: number, block: number, from?: number) {
    if (!BLOCKS[block]) return;
    if (from !== undefined && slots[from] !== block) return;
    const result = from === undefined ? engine.pinBlock(block, position) : engine.act(() => {
      save.hotbar = bindSlot(slots, block, position);
      return { ok: true, text: BLOCKS[block].name + " na posição " + (position + 1) + "." };
    });
    tell(result);
    if (result.ok) {
      if (save.bag[block] || block === WATER_BLOCK || block === LAVA_BLOCK) engine.equipBlock(block);
      choose(null);
    }
  }

  function remove(position: number) {
    const id = slots[position];
    if (!BLOCKS[id]) return;
    tell(engine.act(() => {
      save.hotbar = clearSlot(slots, position);
      const next = save.hotbar.find(i => i >= 0 && save.bag[i]);
      if (activeBlock === id && next !== undefined) engine.selectBlock(next);
      return { ok: true, text: "Atalho removido. A pilha continua na mochila." };
    }));
    choose(null);
  }

  function pressSlot(position: number) {
    if (source === position) return choose(null);
    if (pending !== null) return moveTo(position, pending, source ?? undefined);
    const id = slots[position];
    if (!BLOCKS[id]) {
      filter("bloco");
      tell({ ok: true, text: "Escolha um bloco e depois toque na posição desejada." });
      return;
    }
    choose({ kind: "item", id: `b:${BLOCKS[id].id}` }, position);
  }

  function startDrag(e: DragEvent<HTMLButtonElement>, p: Pick, from?: number) {
    dragged.current = { pick: p, from };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(p.id));
  }

  function drop(e: DragEvent<HTMLButtonElement>, target: number | Slot | "arma") {
    e.preventDefault();
    const drag = dragged.current;
    dragged.current = null;
    if (!drag) return;
    const p = drag.pick;
    if (typeof target === "number" && p.kind === "item" && p.id.startsWith("b:")) {
      moveTo(target, blockIndex(p.id.slice(2) as BlockId), drag.from);
      return;
    }
    const entry = owned.find(i => samePick(i.pick, p));
    if (entry && typeof target === "string" && (target === "arma" ? p.kind === "weapon" && !entry.locked : fitsSlot(entry, target))) {
      choose(p);
      if (!entry.active || (building && p.kind === "weapon")) quickAction(p);
      return;
    }
    tell({ ok: false, text: typeof target === "number" ? "Só blocos vão na barra de construção." : "Esta peça não cabe nesse espaço." });
  }

  const dropProps = (target: number | Slot | "arma") => ({
    onDragOver: (e: DragEvent<HTMLButtonElement>) => { if (dragged.current) e.preventDefault(); },
    onDrop: (e: DragEvent<HTMLButtonElement>) => drop(e, target),
  });

  function onKey(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === "Escape" && (showDetail || (e.target === searchInput.current && query))) {
      e.preventDefault();
      e.stopPropagation();
      if (showDetail) dismissDetail();
      else filter(group, slot);
      return;
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || showDetail) return;
    if (pending !== null && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      pressSlot(Number(e.key) - 1);
    }
  }

  const targetPart = chosen?.pick.kind === "item"
    ? chosen.pick.id === "amuleto" ? "escudo" : armorFor(chosen.pick.id)?.slot
    : undefined;
  const current = equipmentId(chosen?.pick);
  const gearView = current !== null || group === "arma" || group === "defesa";
  const selectingWeapon = typeof current === "number";
  const canDraw = selectingWeapon && chosen?.active && building;
  const occupied = selectingWeapon ? !!arm :
    targetPart && (kit.worn[targetPart] || (targetPart === "escudo" && kit.amulet));
  const wearLabel = canDraw ? "Empunhar" : chosen?.active ? "Desequipar" : occupied ? "Trocar" : "Equipar";
  const activeStats = works.arm();
  const load = equipment(gear,cls);
  let future = load;
  const currentDefense = guardPercent(gear);
  const chosenWeapon = selectingWeapon ? gear.weapons.find(w => w.id === current) : null;
  const afterStats = chosenWeapon ? weaponStats(chosenWeapon) : null;
  let afterDefense = currentDefense;
  if (canEquip && targetPart && typeof current === "string") {
    const worn = { ...kit.worn };
    if (current === "amuleto") delete worn.escudo;
    else worn[targetPart] = current;
    afterDefense = guardPercent({ ...gear, kit: { ...kit, worn } });
    if (chosen?.active) delete worn[targetPart];
    future = equipment({...gear, kit:{...kit,worn,amulet:current==="amuleto" ? !chosen?.active : targetPart === "escudo" ? false : kit.amulet}},cls);
  }
  if (typeof current === "number" && canEquip) future = equipment({...gear,equipped:chosen?.active ? -1 : current},cls);
  const compare = (now: number, next: number) => now === next ? now + "%" : now + "% → " + next + "%";
  const stat = (key: "dmg" | "speed") => {
    const now = Math.round((activeStats?.[key] ?? 1) * 100);
    return compare(now, selectingWeapon && canEquip ? Math.round((afterStats?.[key] ?? 1) * 100) : now);
  };
  const usable = chosen?.pick.kind === "item" &&
    (isBrew(chosen.pick.id) || ["fruta", "pao", "torta", "pocao", "tonico"].includes(chosen.pick.id))
    ? chosen.pick.id : null;
  const showTransfer = pending !== null && !!selected;
  const qtySelected = pending === null ? 0 : save.bag[pending] ?? 0;
  const collect = !qtySelected && isLiquid && buckets > 0;
  const hint = source !== null ? "Escolha outra posição para trocar" :
    showTransfer ? "Escolha uma posição na barra" :
    chosen?.locked ? "Incompatível com sua classe" :
    chosen?.life === 0 ? "Precisa de reparo" :
    canDraw ? "Voltar ao combate" : chosen?.active ? "Em uso" : selectingWeapon ? "Arma da classe" : targetPart ? (targetPart === "escudo" ? offhand : SLOT_NAMES[targetPart]) :
    chosen ? "Na mochila" : gearView ? (entries.length ? "Escolha uma peça para equipar" : "Veja os materiais para fabricar") :
    "Selecione um bloco e escolha um atalho";
  const detailCaption = shown?.active ? "Em uso" : shown?.locked ? "Classe incompatível" :
    depleted ? "Sem estoque" : shown && shortcut(shown.pick) ? "Na barra · " + shortcut(shown.pick) :
    shown ? GROUPS.find(([id]) => id === shown.group)?.[1] : "Detalhes";
  const allowDetails = chosen || depleted;
  const clear = () => filter("tudo");
  return (
    <div className="bag-view" data-info={showDetail} onKeyDown={onKey} onDragEnd={() => { dragged.current = null; }}>
      <section className="bag-outfit" aria-label="Arma e armadura">
        <div className="bag-hero">
          <Ridge />
          <span className="bag-level">Nível {save.level}</span>
          <h3>{isDeveloper(save.soul) ? DEV_NAME : cls.name}</h3>
        </div>
        <div className="bag-heading">
          <h4>Equipamento</h4>
          <span className="bag-defense"><Shield size={14} aria-hidden />{guardPercent(gear)}% <span>defesa</span></span>
        </div>
        <div className="bag-load">
          <strong>Carga {load.weight} · {load.band}</strong>
          {future.weight !== load.weight ? <b> → {future.weight} · {future.band}</b> : <span> · Postura {load.poise}</span>}
          <div>Rolar · {String(load.roll.cost * engine.combat.rollCost).replace(".",",")} de fôlego · {safeMillis(load.band)} ms · {load.shield}</div>
        </div>
        <div className="bag-rack">
          <button type="button" aria-label={canEquip && chosen.pick.kind === "weapon" ?
              "Equipar " + chosen.name : "Arma · " + equipped.name + " em uso"} title={equipped.name}
            {...dropProps("arma")} data-ready={canEquip && chosen.pick.kind === "weapon"}
            aria-pressed={group === "arma"} onClick={() =>
              canEquip && chosen.pick.kind === "weapon" ? quickAction(chosen.pick) : filter("arma", null, equipped.pick)}>
            {equipped.icon}
            <span>Arma</span>
            <small>{canEquip && chosen.pick.kind === "weapon" ? "Equipar" : arm ? metalName(arm.metal) : base.name}</small>
            {equipped.life != null && <Life part={equipped.life} />}
          </button>
          {SLOTS.map((part) => {
            const amulet = part === "escudo" && (kit.amulet || !shield);
            const id = part === "escudo" && kit.amulet ? "amuleto" : kit.worn[part];
            const worn = items.find((i) => i.pick.id === id);
            const label = amulet ? "Amuleto" : SLOT_NAMES[part];
            const ready = canEquip && fitsSlot(chosen, part);
            const title = ready ? "Equipar " + chosen.name : worn ? worn.name + " em uso" : "Ver opções · " + (part === "escudo" ? offhand : label);
            return (
              <button type="button" key={part} aria-label={title} title={title} data-empty={!worn}
                {...dropProps(part)} data-ready={ready} aria-pressed={slot === part}
                onClick={() => inspectSlot(part, worn?.pick)}>
                {worn?.icon ?? (amulet ? <ItemIcon item={itemDef("amuleto")} /> : <ArmorIcon slot={part} color="#bcb29a" />)}
                <span>{label}</span>
                {(ready || worn) && <small>{ready ? "Equipar" : "Em uso"}</small>}
                {worn?.life != null && <Life part={worn.life} />}
              </button>
            );
          })}
        </div>
        <p className="bag-hand">{shield ? "Escudo e amuleto usam o mesmo espaço." : "Sua classe usa amuleto no lugar do escudo."}</p>
        <div className="bag-tools">
          <div className="bag-heading">
            <h4>Ferramentas</h4>
            <button type="button" className="bag-auto" aria-pressed={gear.selectedTool === "auto"} onClick={() => selectTool("auto")}>
              <span className="bag-switch" aria-hidden />Auto
            </button>
          </div>
          <div className="bag-tool-list">
            {tools.map(({ pick: p, name, icon, active, life }) => p.kind === "tool" && (
              <button key={p.id} type="button" aria-pressed={active} title={name}
                onClick={() => { choose(p); if (life != null) selectTool(p.id); else browse("ferramentas", TOOL_NAME[p.id]); }}>
                {icon}
                <span>{TOOL_NAME[p.id]}<small>{life == null ? "Fabricar" : "Nv. " + gear.tools[p.id]}</small>
                  {life != null && <Life part={life} />}</span>
              </button>
            ))}
          </div>
        </div>
        {BREWS.filter((b) => kit.left[b] > 0).map((b) => (
          <p className="mt-2 text-xs tabular-nums text-fg" key={b}>{INFUSIONS[b].name} · {Math.ceil(kit.left[b])} s</p>
        ))}
      </section>
      <section className="bag-store" aria-label="Inventário">
        <div className="bag-filters">
          <label className="nv-find min-w-0 flex-1">
            <Search size={17} aria-hidden />
            <input ref={searchInput} value={query} type="search" aria-label="Buscar na mochila" placeholder="Buscar itens"
              onChange={(e) => filter(group, slot, null, e.target.value)} />
          </label>
          <label className="bag-order">
            <ArrowDownAZ size={17} aria-hidden />
            <select value={sort} aria-label="Ordenar itens" onChange={(e) => {
              setSort(e.target.value);
              if (list.current) list.current.scrollTop = 0;
            }}>
              <option value="type">Por tipo</option><option value="count">Quantidade</option><option value="name">A a Z</option>
            </select>
            <ChevronDown size={14} aria-hidden />
          </label>
          <button type="button" className="bag-density" aria-label="Grade compacta" title="Grade compacta"
            aria-pressed={dense} onClick={() => setDense(!dense)}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
              {Array.from({ length: 9 }, (_, n) => <rect key={n} x={2 + n % 3 * 7.5} y={2 + Math.floor(n / 3) * 7.5} width="5" height="5" />)}
            </svg>
          </button>
        </div>
        <div className="bag-groups" role="group" aria-label="Filtrar itens">
          {GROUPS.map(([id, label]) => (
            <button type="button" key={id} aria-pressed={group === id && !slot} onClick={(e) => {
              filter(id, null, null, query);
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}>{id === "bloco" && <Box size={15} aria-hidden />}{label}</button>
          ))}
        </div>
        <div className="bag-summary">
          {slot || word ? <button type="button" onClick={clear}>{slot ? slotName : "Limpar filtros"} <X size={14} aria-label="Limpar filtro" /></button>
            : <span>{entries.length === 1 ? "1 item" : entries.length + " itens"}</span>}
          {(group === "arma" || group === "defesa" || group === "bloco" || group === "caca") && entries.length ?
            <button type="button" onClick={recipes}><AnvilIcon size={15} aria-hidden />Ver receitas</button> :
            <span>Até {STACK} por pilha</span>}
        </div>
        <div className="bag-stock" ref={list}>
          {group === "campo" && <p className="mb-2 text-xs text-muted">
            {save.crops?.length ?? 0} canteiros plantados · {save.burns?.reduce((n, oven) => n + kilnQueueSize(oven), 0) ?? 0} lotes na fornalha
          </p>}
          <div className="bag-grid" data-dense={dense}>
            {entries.map((entry) => {
              const p = entry.pick;
              const position = shortcut(p);
              const label = entry.name + (entry.count != null ? ", " + entry.count : "") +
                (entry.tier ? ", " + entry.tier.name : "") +
                (position ? ", atalho " + position : "") +
                (entry.locked ? ", incompatível com a classe" : entry.active ? ", em uso" : "");
              return (
                <button key={p.kind + p.id} type="button" aria-label={label} title={label}
                  aria-pressed={samePick(pick, p)} data-active={entry.active} data-preview={!pick && entry === shown}
                  data-collect={entry.mark === "Coletar"}
                  draggable={entry.group === "bloco" || entry.group === "arma" || entry.group === "defesa"}
                  onDragStart={(e) => startDrag(e, p)} onClick={() => choose(p)}
                  onDoubleClick={() => quickAction(p)}>
                  {position && <kbd className="bag-key">{position}</kbd>}
                  {entry.mark !== "Coletar" && (entry.mark || (entry.count != null && entry.group !== "defesa")) &&
                    <span className="bag-mark">{entry.mark ?? entry.count}</span>}
                  {entry.tier && <span className="bag-mark bag-rarity" style={{ color: entry.tier.color }}>
                    {dense ? entry.tier.name[0] : entry.tier.name}
                  </span>}
                  {entry.active && <Check className="bag-state" size={15} aria-hidden />}
                  {entry.locked && <LockKeyhole className="bag-state" size={14} aria-hidden />}
                  <span className="bag-item-icon">{entry.icon}</span>
                  <span className="bag-item-name">{gridItemName(entry.name)}</span>
                  {entry.mark === "Coletar" && <span className="bag-collect">Coletar</span>}
                  {entry.life != null && <Life part={entry.life} />}
                </button>
              );
            })}
          </div>
          {!entries.length && <div className="bag-empty">
            <PackageOpen size={30} strokeWidth={1.3} aria-hidden />
            <p>{word ? "Nenhum resultado para “" + query.trim() + "”." : slot ? "Você ainda não tem essa peça." : "Nenhum item nesta categoria."}</p>
            {!word && slot && <p>{slot === "escudo" ?
              shield ? "Faça um escudo na bigorna ou um amuleto na mesa de encantar." : "Sua classe usa amuleto. Faça um na mesa de encantar." :
              "Use madeira e barras de cobre, ferro ou mitril na bigorna."}</p>}
            {!word && group === "caca" && <p>Veja no Atlas o que cada criatura deixa. Prepare os componentes na bancada.</p>}
            {word && (group !== "tudo" || slot) ?
              <button className={act} type="button" onClick={() => filter("tudo", null, null, query)}>Buscar em tudo</button> :
              !word && (group === "defesa" || group === "bloco" || group === "arma" || group === "caca") ?
              <button className={go} type="button" onClick={recipes}>Ver como fabricar</button> :
              <button className={act} type="button" onClick={() => filter("tudo")}>Mostrar tudo</button>}
          </div>}
          {!!gear.reserve.length && <details className="bag-reserve">
            <summary>Alforje · {gear.reserve.length} / {RESERVE_CAP}</summary>
            <p className="mb-2 text-xs text-muted">Retire as pilhas extras para fabricar ou usar.</p>
            {gear.reserve.map(({ id, n }, i) => (
              <div key={i + id} className="mb-2 flex items-center gap-1">
                <ItemIcon item={itemDef(id)} />
                <span className="min-w-0 flex-1 text-sm text-fg">{itemDef(id).name} ×{n}</span>
                <button type="button" className={act} disabled={countOf(save, id) >= itemLimit(id)}
                  onClick={() => tell(engine.act((w) => w.withdraw(i, id)))}>Retirar</button>
              </div>
            ))}
          </details>}
        </div>
      </section>

      {showDetail && <button type="button" className="bag-shade" tabIndex={-1} aria-label="Voltar aos itens" onClick={dismissDetail} />}
      <section className="bag-detail" aria-label="Detalhes do item" key={shown ? shown.pick.kind + shown.pick.id : "empty"}>
        <div className="bag-heading">
          <span className="bag-caption">{detailCaption}</span>
          {allowDetails && <button type="button" ref={detailClose} aria-label="Fechar detalhes" className="bag-close"
            onClick={() => showDetail ? dismissDetail() : choose(null)}><X size={18} /></button>}
        </div>
        <div className="bag-emblem" aria-hidden>
          <Compass />
          <div className="bag-art">{shown?.icon ?? <PackageOpen />}</div>
        </div>
        {shown ? <>
          <Detail engine={engine} pick={shown.pick} tell={tell} browse={browse} build={build}
            selectTool={selectTool} seeInAtlas={seeInAtlas} />
          {shown.group === "arma" && <p className="bag-footnote">Armas forjadas · {gear.weapons.length} / {WEAPON_CAP}</p>}
        </> : <p className="bag-footnote">Selecione outra categoria para ver os detalhes de um item.</p>}
      </section>

      <section className="bag-dock" aria-label={gearView ? "Equipamento selecionado" : "Barra de construção"}
        data-equipment={gearView} data-moving={pending !== null}>
        <div className="bag-transfer">
          <div aria-live="polite" className="bag-guide">
            {selected ? <b>{selected.name}{collect ? " · Coletar" : " × " + qtySelected}</b> : chosen ? <b>{chosen.name}</b> : <b>{gearView ? slotName || (group === "arma" ? "Armas" : "Armadura") : "Barra de construção"}</b>}
            <span>{hint}</span>
          </div>
          {source !== null && <button type="button" className="bag-unpin" onClick={() => remove(source)}>Retirar</button>}
          {showTransfer && pending !== null && (qtySelected > 0 || collect) && (
            <button type="button" className="bag-confirm" onClick={() => { engine.equipBlock(pending); onClose(); }}>{collect ? "Usar balde" : "Construir"}</button>
          )}
          {chosen && current !== null && !chosen.locked && (chosen.life ?? 1) > 0 && (current !== -1 || !chosen.active || building) && (
            <button type="button" className="bag-confirm" onClick={() => tell(wearGear(engine, current, !!canDraw || !chosen.active))}>
              {wearLabel}
            </button>
          )}
          {gearView && (!chosen || chosen.locked || (current === -1 && chosen.active && !building)) &&
            <button type="button" className="bag-confirm" onClick={() => current === null ? recipes() :
              browse(selectingWeapon ? "armas" : "defesa", selectingWeapon ? "" : "Amuleto")}>
              {selectingWeapon ? "Forjar arma" : "Fabricar"}
            </button>}
          {usable && <button type="button" className="bag-confirm" data-compact=""
            onClick={() => tell(isBrew(usable) ? engine.act(w => w.drink(usable)) : engine.use(usable))}>
            {usable === "fruta" || usable === "pao" || usable === "torta" ? "Comer" : "Beber"}
          </button>}
          {allowDetails && <button type="button" ref={detailButton} className="bag-info" onClick={() => setDetail(true)}>Detalhes</button>}
        </div>
        {gearView ? <div className="bag-stats" aria-label="Atributos do equipamento">
          <span>Dano <b>{stat("dmg")}</b></span>
          <span>Ritmo <b>{stat("speed")}</b></span>
          <span>Defesa <b>{compare(currentDefense, afterDefense)}</b></span>
        </div> : <div className="bag-pins">
          {slots.map((id, i) => {
            const block = BLOCKS[id];
            const qty = save.bag[id] ?? 0;
            const filling = !qty && buckets > 0 && (id === WATER_BLOCK || id === LAVA_BLOCK);
            const title = "Posição " + (i + 1) + (block ? " · " + block.name + (filling ? " · Coletar" : " × " + qty) : " · Vazia");
            return <button type="button" key={i} title={title} aria-label={title} {...dropProps(i)}
              draggable={!!block} onDragStart={e => { if (block) startDrag(e, { kind: "item", id: `b:${block.id}` }, i); }}
              aria-pressed={!!block && (pending ?? activeBlock) === id} data-empty={!qty && !filling} onClick={() => pressSlot(i)}>
              <kbd>{i + 1}</kbd>
              {block ? <>
                <span className="bag-cube"><ItemIcon item={itemDef(`b:${block.id}`)} /></span>
                {filling ? <Plus size={14} className="bag-fill" aria-hidden /> : <b>{qty}</b>}
              </> : <Plus size={14} className="bag-vacant" aria-hidden />}
            </button>;
          })}
        </div>}
      </section>
    </div>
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
  const blocked = a.slot === "escudo" && !works.canShield();
  const table = works.nearStations().includes("mesa");
  const shelves = table ? works.shelves() : 0;
  return <>
    <h3 className="font-display text-lg text-fg">{a.name}</h3>
    <p className="mt-1 text-sm text-muted">{itemDef(a.id).text}</p>
    {blocked && <p className="mt-2 text-sm text-[#ffcf98]">{classById(save.soul.cls).name} usa amuleto no lugar do escudo.</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className={go} disabled={blocked || piece.wear >= a.life} onClick={() => tell(wearGear(engine, a.id, !held))}>
        {held ? "Desequipar" : worn ? "Trocar peça" : a.slot === "escudo" && kit.amulet ? "Trocar amuleto pelo escudo" : "Equipar"}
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

function Detail({ engine, pick, tell, browse, build, selectTool, seeInAtlas }: {
  seeInAtlas: (id: ItemId) => void;
  engine: NascenteEngine; pick: Pick; tell: Tell; browse: Browse; build: (id: ItemId) => void;
  selectTool: (id: ToolKind | "auto") => void;
}) {
  const { save, works } = engine;
  const cls = classById(save.soul.cls);
  const arm = ARMS[works.held()].name;
  if (pick.kind === "tool") {
    const m = TOOL_METALS[save.gear.tools[pick.id]];
    return (
      <>
        <p className="font-display text-lg text-fg">{m ? `${TOOL_NAME[pick.id]} de ${metalName(m).toLowerCase()}` : TOOL_NAME[pick.id]}</p>
        <p className="mt-1 text-sm text-muted">{TOOL_TEXT[pick.id]}</p>
        {m && <button type="button" className={go + " mt-3"} onClick={() => selectTool(save.gear.selectedTool === pick.id ? "auto" : pick.id)}>
          {save.gear.selectedTool === pick.id ? "Voltar ao automático" : "Fixar ferramenta"}
        </button>}
        {m && <ToolCare engine={engine} tool={pick.id} tell={tell} />}
        <button type="button" className={act + " mt-3"} onClick={() => browse("ferramentas", TOOL_NAME[pick.id])}>Ver receitas</button>
      </>
    );
  }
  if (pick.kind === "weapon") {
    if (pick.id === -1) return (
      <>
        <h3 className="font-display text-xl text-fg">{birthWeapon(works.held())}</h3>
        <p className="mt-1 text-sm text-[#efcc92]">Arma de classe · {cls.name}</p>
        <p className="mt-2 text-sm text-muted">Esta arma não se desgasta. Ela volta à sua mão quando você guarda uma arma forjada.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {works.equipped() && <button type="button" className={go} onClick={() => tell(wearGear(engine, -1, true))}>Equipar</button>}
          <button type="button" className={works.equipped() ? act : go} onClick={() => browse("armas")}>Forjar arma da classe</button>
          <button type="button" className={act} onClick={() => browse("defesa")}>Fabricar armadura</button>
        </div>
      </>
    );
    const w = save.gear.weapons.find((q) => q.id === pick.id);
    if (!w) return <p className="text-sm text-muted">Escolha um item para ver o que ele faz.</p>;
    const held = works.equipped()?.id === w.id;
    const fits = works.canEquipWeapon(w);
    const s = weaponStats(w);
    const cost = plusCost(w);
    return (
      <>
        <p className="font-display text-lg leading-tight text-fg">{weaponName(w, works.held())}</p>
        <p className="mt-1 text-xs text-muted"><RarityLabel weapon={w} />{w.specialty ? ARMS[w.specialty].name : arm} · {metalName(w.metal)} · #{w.id}</p>
        <p className="text-sm" style={{ color: QUALITY[w.quality].color }}>
          Qualidade da forja · {QUALITY[w.quality].name} · ×{QUALITY[w.quality].mul.toLocaleString("pt-BR")}
        </p>
        <p className="mt-1 text-sm text-fg">
          Dano {s.dmg > 1 ? "+" : ""}{Math.round((s.dmg - 1) * 100)}% · ritmo {Math.round(s.speed * 100)}%
        </p>
        <p className="mt-1 text-sm text-muted">{EDGE[w.metal].text}</p>
        {!fits && <p className="mt-2 text-sm text-[#ffcf98]">{cls.name} usa {arm.toLowerCase()}. Esta arma pertence a outra classe.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={go} disabled={!fits || (w.wear ?? 0) >= weaponLife(w)} onClick={() => tell(wearGear(engine, w.id, !held))}>
            {!fits ? "Incompatível com a classe" : held ? "Desequipar" : works.equipped() ? "Trocar arma" : "Equipar"}
          </button>
          {!fits && <button type="button" className={act} onClick={() => browse("armas")}>Ver armas da classe</button>}
        </div>
        <RelicSocket engine={engine} weapon={w} tell={tell} />
        <PieceCare engine={engine} id={w.id} life={weaponLife(w)} wear={w.wear ?? 0} metal={w.metal} tell={tell} />
        <div className="mt-3 flex flex-wrap gap-2">
          {!held && !w.relic && <button type="button" className={act} onClick={() => tell(engine.act((k) => k.melt(w.id), "forge"))}>
            Derreter na forja
          </button>}
          {w.plus < PLUS_MAX && (
            <button type="button" className={act} disabled={!canPay(save, cost)} onClick={() => tell(engine.act((k) => k.reinforce(w.id), "forge"))}>
              Reforçar +{w.plus + 1}
            </button>
          )}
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
  if (def.id === "asas") return <>
    <p className="font-display text-lg text-fg">{def.name}</p>
    <p className="my-2 text-sm text-muted">{def.text}</p>
    <p className="text-sm text-accent">Equipadas automaticamente. Segure o ataque para disparar. Os tiros explodem ao atingir o alvo.</p>
  </>;
  if (def.id === "fio") return <>
    <p className="font-display text-lg text-fg">{def.name} <span className="text-sm text-muted">{n} / {itemLimit(def.id)}</span></p>
    <p className="my-2 text-sm text-muted">{def.text}</p>
    <p className="text-sm text-accent">Ativa sozinho. Na cena do fantoche, saia da mira antes do golpe.</p>
  </>;
  if (def.id === "amuleto") return <>
    <p className="font-display text-lg text-fg">{def.name}</p>
    <p className="my-2 text-sm text-muted">{def.text}</p>
    <button type="button" className={go} disabled={n <= 0} onClick={() => tell(wearGear(engine, "amuleto", !save.gear.kit.amulet))}>
      {save.gear.kit.amulet ? "Desequipar" : save.gear.kit.worn.escudo ? "Trocar escudo pelo amuleto" : "Equipar amuleto"}
    </button>
  </>;
  const inAtlas = def.group === "bloco" || def.group === "minerio";
  const bucket = def.id === "b:agua" || def.id === "b:lava";
  const collect = bucket && !n && countOf(save, "balde") > 0;
  const hasRecipes = RECIPES.some(r => r.cost.some(([id]) => id === def.id)) || FUEL_IDS.some(id => id === def.id);
  return (
    <>
      <h3 className="bag-name">{def.name}</h3>
      <p className="bag-stock-count">{collect ? "Balde vazio disponível" :
        n ? <><strong>{n}</strong> de {itemLimit(def.id)} na pilha</> : "Sem unidades na mochila"}</p>
      <p className="bag-description">{def.text}</p>
      {huntLookText(def.id) && <p className="bag-description">{huntLookText(def.id)}</p>}
      {def.id.startsWith("reliquia:") && <RelicTargets engine={engine} id={def.id} tell={tell} showWeapons={() => browse("armas", "épica")} />}
      {def.group === "bloco" && (n > 0 || collect) &&
        <button type="button" className={go + " bag-primary"} onClick={() => build(def.id)}>
          {bucket ? "Usar balde" : def.id === "b:sementes" ? "Selecionar sementes" : "Construir com este bloco"}
        </button>}
      {(inAtlas || hasRecipes) && <div className="bag-links">
        {hasRecipes && <button type="button" onClick={() => browse(def.group === "caca" ? "caca" : def.group === "minerio" ? "fundir" : "blocos", "", def.id)}>
          <AnvilIcon size={16} aria-hidden />Receitas com este item</button>}
        {inAtlas && <button type="button" onClick={() => seeInAtlas(def.id)}><BookOpen size={16} aria-hidden />Ver no Atlas</button>}
      </div>}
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
        {isBrew(def.id) && <button type="button" className={go} disabled={n <= 0 || save.gear.kit.wait > 0}
          onClick={() => tell(engine.act((w) => w.drink(def.id)))}>
          {save.gear.kit.wait > 0 ? `Espere ${Math.ceil(save.gear.kit.wait)} s` : "Beber infusão"}
        </button>}
        {def.group === "uso" && !isBrew(def.id) && !["reparo", "frasco", "balde", "trigo"].includes(def.id) && (
          <button type="button" className={go} disabled={n <= 0} onClick={() => tell(engine.use(def.id))}>
            Usar
          </button>
        )}
        {n > 0 && <button type="button" className={act + " bag-deposit"}
          onClick={() => tell(engine.act((w) => w.deposit(def.id)))}><Backpack size={16} aria-hidden />Guardar no alforje</button>}
      </div>
      {n > 0 && !def.id.startsWith("reliquia:") && <details className="bag-discard">
        <summary><Trash2 size={15} aria-hidden />Descartar<ChevronDown size={15} aria-hidden /></summary>
        <div>
          {[...new Set([1, Math.min(n, 10)])].map((amount) =>
            <button key={amount} type="button" className={act} onClick={() => tell(engine.act((w) => w.discard(def.id, amount), "place"))}>
              Jogar fora {amount}
            </button>)}
        </div>
      </details>}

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

type CraftTab = Recipe["tab"] | "oficinas" | "agora";
const TABS: { id: Exclude<CraftTab, "agora">; name: string }[] = [
  { id: "oficinas", name: "Oficinas" },
  { id: "fundir", name: "Fundir" },
  { id: "ferramentas", name: "Ferramentas" },
  { id: "portas", name: "Portas" },
  { id: "pisos", name: "Pisos" },
  { id: "balizas", name: "Balizas" },
  { id: "blocos", name: "Blocos" },
  { id: "armas", name: "Armas" },
  { id: "caca", name: "Caça" },
  { id: "defesa", name: "Defesa" },
  { id: "casa", name: "Casa e poções" },
];

type Furnace = ReturnType<NascenteEngine["works"]["kilns"]>[number];
function Oven({ engine, tell, furnace }: { engine: NascenteEngine; tell: Tell; furnace: Furnace }) {
  const [time, tick] = useState(Date.now);
  const job = furnace.burn;
  const finish = job?.queue?.at(-1)?.end ?? job?.end;
  const complete = !finish || time >= finish;
  useEffect(() => {
    if (complete) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [complete, finish]);
  if (!job) return <p className="work-oven">Escolha uma receita. A fornalha continua funcionando com o jogo fechado.</p>;
  const orders = [job, ...(job.queue ?? [])];
  const ready = time >= job.end;
  return <div className="work-queue">
    <div className="work-oven">
      <Flame className="size-5 shrink-0 text-accent" aria-hidden />
      <strong className="flex-1">Lotes · {orders.length}/{KILN_CAPACITY}</strong>
      <button type="button" disabled={!ready} className={go} onClick={() => tell(engine.act(w => w.takeBatch(furnace.key)))}>
        Recolher
      </button>
    </div>
    <ol aria-label="Lotes da fornalha">
      {orders.map((order, i) => {
        const m = RECIPES.find(r => r.id === order.recipe)?.make;
        if (m?.kind !== "item") return null;
        const done = time >= order.end;
        const active = !done && time >= order.start;
        return <li key={order.start} className="work-oven">
          <ItemIcon item={itemDef(m.id)} />
          <div className="min-w-0 flex-1">
            <span>{itemDef(m.id).name} ×{order.batches * m.n}</span>
            {active && <progress aria-label="Progresso da fornalha" value={time - order.start} max={order.end - order.start} />}
          </div>
          <span data-ready={done}>{done ? (i === 0 ? "Pronto" : "Concluído") :
            (active ? "" : "Fila · ") + Math.ceil((order.end - time) / 1000) + " s"}</span>
        </li>;
      })}
    </ol>
  </div>;
}

const HEAT_TABS = ["Tudo", "Minérios", "Combustível", "Cozinha", "Blocos", "Reciclar"] as const;
type HeatTab = (typeof HEAT_TABS)[number];
function heatGroup(r: Recipe): HeatTab {
  if (r.id.startsWith("reciclar_")) return "Reciclar";
  if (r.id.startsWith("assar_")) return "Cozinha";
  if (r.make.kind === "item" && (r.make.id === "carvao" || r.make.id === "coque")) return "Combustível";
  if (r.id.startsWith("fundir_")) return "Minérios";
  return "Blocos";
}

function Craft({ engine, tell, onForge, onEquipment, target, onClose }: {
  engine: NascenteEngine;
  tell: Tell;
  onForge: (r: Recipe) => void;
  onEquipment?: (id: ArmorId | "amuleto") => void;
  target: RecipeTarget | null;
  onClose: () => void;
}) {
  const { save, works } = engine;
  const near = works.nearStations();
  const ovens = works.kilns();
  const [focus] = useState(() => works.workshopFocus);
  useEffect(() => { works.workshopFocus = undefined; }, [works]);
  const [device, setDevice] = useState<number | "forja">(() =>
    focus === "forja" || typeof focus === "number" ? focus : ovens[0]?.key ?? "forja");
  const furnace = ovens.find(f => f.key === device);
  const forge = near.includes("forja");
  const queued = kilnQueueSize(furnace?.burn);
  const [heatTab, selectHeat] = useState<HeatTab>("Tudo");
  const [fuel, setFuel] = useState<KilnFuel>(() =>
    FUEL_IDS.find(id => id === target?.ingredient) ??
    FUEL_IDS.find(id => id !== "b:lava" && countOf(save, id) >= KILN_FUELS[id].units) ?? "carvao");
  const [query, setQuery] = useState(target?.term ?? "");
  const [ingredient, setIngredient] = useState(target?.ingredient);
  const site = works.stationSite();
  const [tab, setTab] = useState<CraftTab>(() => {
    if (target) return target.tab;
    if (focus === "bigorna") return "armas";
    if (focus === "mesa") return "defesa";
    if (focus === "bancada") return "agora";
    return furnace || (forge && !near.includes("bancada")) || focus === "forja" ? "fundir" : "agora";
  });
  const [projects, showProjects] = useState(false);
  const previousProject = useRef<PlanChoice|null>(null);
  const [grid, setGrid] = useState<{ guide?: Recipe } | null>(null);
  const [madeBlock, setMadeBlock] = useState<ItemId | null>(null);
  const [batch, setBatch] = useState<{ id: string; times: number } | null>(null);
  const scroll = useRef<HTMLUListElement>(null);
  const change = (id: CraftTab) => {
    setGrid(null);
    setMadeBlock(null);
    setTab(id);
    selectHeat("Tudo");
    setBatch(null);
    setQuery("");
    setIngredient(undefined);
    scroll.current?.scrollTo(0, 0);
  };
  const useBlock = (id: ItemId) => {
    if (!id.startsWith("b:") || !countOf(save, id)) return;
    engine.equipBlock(blockIndex(id.slice(2) as BlockId));
    onClose();
  };
  // A lista e a grade concluem a mesma transação. Só o motor consome itens.
  const makeRecipe = (r: Recipe, times: number) => {
    setMadeBlock(null);
    const m = r.make;
    if (m.kind === "weapon") {
      onForge(r);
      return;
    }
    const result = engine.act(w => w.craft(r.id, 0.5, times, { at: device, fuel, enqueue: !!furnace?.burn }),
      r.at === "bancada" ? "place" : "forge");
    tell(result);
    setBatch(null);
    if (!result.ok) return;
    if (m.kind === "item") {
      const armor = armorFor(m.id);
      if (armor || m.id === "amuleto") onEquipment?.(armor?.id ?? "amuleto");
      if (furnace && kilnRecipe(r)) {
        if (tab === "fundir") scroll.current?.scrollTo(0, 0);
        else change("fundir");
      } else if (m.id.startsWith("b:")) setMadeBlock(m.id);
    }
  };
  if (projects) return <BuildingPanel previous={previousProject} engine={engine} tell={tell} close={onClose} back={()=>showProjects(false)}
    find={name=>{ change("blocos"); setQuery(name); showProjects(false); }}/>;
  const family = ARMS[works.held()].name;
  const q = normalizeTerm(query);
  const tier = RARITIES.find(t => normalizeTerm(t.name) === q);
  const entries = RECIPES.filter(r => availableTo(r, works.held()) && !(r.make.kind === "tool" && save.gear.tools[r.make.tool] >= r.make.level)).map(r => {
    const recipe = withFuel(r, fuel);
    const max = batchLimit(save, recipe);
    const reachable = works.hasWorkshop(r, near, !!furnace);
    const canMake = reachable && max > 0 && !(queued >= KILN_CAPACITY && kilnRecipe(r)) &&
      (r.make.kind !== "weapon" || save.gear.weapons.length < WEAPON_CAP) &&
      (r.make.kind !== "station" || site.ok);
    return { r, max, cost: recipe.cost, reachable, canMake };
  });
  // A picareta vem antes de gastar a pedra inicial em decoração ou armas.
  const rank = (r: Recipe) => r.id === "picareta_pedra" ? 0 : r.make.kind === "tool" ? 1 :
    r.make.kind === "weapon" && r.make.metal === "pedra" ? 2 : r.id === "b_fornalha" ? 3 : 4;
  const now = entries.filter(entry => entry.canMake);
  const gridOptions = entries.filter(({ r }) => r.at === "bancada")
    .sort((a,b) => Number(b.canMake) - Number(a.canMake) || rank(a.r) - rank(b.r));
  const showGrid = (guide?: Recipe) => {
    setMadeBlock(null);
    setBatch(null);
    setGrid({ guide });
    scroll.current?.scrollTo(0, 0);
  };
  const list = entries.filter(({ r, cost, canMake }) => {
    if (ingredient) return cost.some(([id]) => id === ingredient);
    const m = r.make;
    if (tier) return m.kind === "weapon" && rarity(m) === tier;
    if (q) {
      const label = m.kind === "tool" ? TOOL_NAME[m.tool] + " de " + metalName(TOOL_METALS[m.level]!) :
        m.kind === "station" ? STATION_NAME[m.station] :
        m.kind === "weapon" ? [family, weaponName(forgedWeapon(m, works.held()), works.held()), metalName(m.metal), rarity(m).name].join(" ") : itemDef(m.id).name;
      return normalizeTerm(label).includes(q) || cost.some(([id]) => normalizeTerm(itemDef(id).name).includes(q));
    }
    if (tab === "oficinas") return m.kind === "station" || r.id === "b_fornalha";
    if (tab === "agora") return canMake;
    if (tab === "fundir") return kilnRecipe(r) && (heatTab === "Tudo" || heatGroup(r) === heatTab);
    return r.tab === tab;
  });
  if (tab === "oficinas" && !q && !ingredient) {
    const first = near.includes("bancada") || countOf(save, "b:fornalha") ? "b_fornalha" : "c_bancada";
    list.sort((a,b) => Number(b.r.id === first) - Number(a.r.id === first));
  } else {
    list.sort((a,b) => Number(b.canMake) - Number(a.canMake) || rank(a.r) - rank(b.r) ||
      Number(a.r.id.startsWith("reciclar_")) - Number(b.r.id.startsWith("reciclar_")));
  }
  const tabs = [{ id: "agora" as const, name: "Fazer agora (" + now.length + ")" }, ...TABS];
  const heating = tab === "fundir" || list.some(({ r }) => kilnRecipe(r));
  const workshop = tab === "oficinas" && !q && !ingredient;
  return (
    <>
      <div className="work-toolbar">
        {!grid && <button type="button" className="work-grid-toggle plan-entry" onClick={()=>showProjects(true)}>
          <House size={17} aria-hidden/>Projetos
        </button>}
        <button type="button" className="work-grid-toggle" aria-pressed={!!grid} aria-label={grid ? "Receitas" : "Grade 3 × 3"}
          onClick={() => grid ? setGrid(null) : showGrid(list.find(({ r }) => r.at === "bancada")?.r ?? gridOptions[0]?.r)}>
          {grid ? <><List size={17} aria-hidden />Receitas</> : <><Grid3X3 size={17} aria-hidden />3 × 3</>}
        </button>
        {grid ? <span className="work-mode">Grade de fabricação</span> : <>
        <div className="work-tabs" role="group" aria-label="Categorias de receitas">
          {tabs.map(t => (
            <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => change(t.id)} className={chip(tab === t.id)}>
              {t.name}
            </button>
          ))}
        </div>
        <select className="work-category" aria-label="Categoria de receitas" value={tab} onChange={e => change(e.target.value as CraftTab)}>
          {tabs.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        {ingredient ? <button type="button" className="work-tag" onClick={() => change(tab)}>
          Com {itemDef(ingredient).name.toLowerCase()} <X size={16} aria-label="Limpar filtro" />
        </button> : <label className="nv-find"><Search size={16} aria-hidden />
          <input type="search" aria-label="Buscar receita" placeholder="Buscar" value={query}
            onChange={e => { setQuery(e.target.value); setBatch(null); scroll.current?.scrollTo(0, 0); }} />
        </label>}
        </>}
      </div>
      {madeBlock && countOf(save, madeBlock) > 0 && <div className="work-made">
        <ItemIcon item={itemDef(madeBlock)} />
        <span className="work-made-name">{itemDef(madeBlock).name} ×{countOf(save, madeBlock)}</span>
        <button type="button" className={go} onClick={() => useBlock(madeBlock)}>Construir</button>
        <button type="button" className={act} aria-label="Ocultar resultado" onClick={() => setMadeBlock(null)}><X size={16} /></button>
      </div>}
      {grid ? <div className="work-list">
        <CraftGrid ItemIcon={ItemIcon} engine={engine} onMake={makeRecipe} initial={grid.guide} options={gridOptions} />
      </div> : <ul ref={scroll} className="work-list">
        {heating && (ovens.length || forge) ? <li className="work-heat">
          <div className="work-select">
            <label>Estação
              <select value={device} onChange={e => {
                setDevice(e.target.value === "forja" ? "forja" : Number(e.target.value));
                setBatch(null);
              }}>
                {ovens.map((f,i) => <option key={f.key} value={f.key}>
                  Fornalha{ovens.length > 1 ? ` ${i + 1} · ${f.x}, ${f.y}, ${f.z}` : ""}{f.burn ? " · " + kilnQueueSize(f.burn) + "/" + KILN_CAPACITY : ""}
                </option>)}
                {forge && <option value="forja">Forja · imediata</option>}
              </select>
            </label>
            <label>Combustível
              <select value={fuel} onChange={e => {
                setFuel(e.target.value as KilnFuel);
                setBatch(null);
                if (FUEL_IDS.some(id => id === ingredient)) setIngredient(undefined);
              }}>
                {FUEL_IDS.map(id => <option key={id} value={id}>{itemDef(id).name} ({countOf(save,id)})</option>)}
              </select>
            </label>
          </div>
          {furnace && <Oven key={furnace.key + "/" + furnace.burn?.start} engine={engine} tell={tell} furnace={furnace} />}
          {fuel === "coque" && <p className="text-xs text-accent">Um coque substitui até dois carvões por fundição.</p>}
          {fuel === "b:lava" && <p className="text-xs text-accent">O balde volta vazio ao acender. Reserve espaço na pilha de baldes.</p>}
        </li> : heating ? <li className="work-help">
          {countOf(save, "b:fornalha") ?
            <><span>Equipe a fornalha e coloque-a no chão. Use o botão direito ou toque nela para abrir.</span><button className={go} type="button" onClick={() => useBlock("b:fornalha")}>Equipar</button></> :
            <><span>Faça uma fornalha na bancada ou use a forja perto da fogueira.</span><button type="button" className={act} onClick={() => change("oficinas")}>Oficinas</button></>}
        </li> : !q && !ingredient && <li className="work-help">
          {workshop && !near.includes("bancada") && !works.mine() ?
            <><span>Use a bancada pública perto da fogueira ou finque um marco em terreno livre para montar a sua.</span>
              <button type="button" className={act} onClick={() => tell(engine.act(w => w.claim(), "place"))}>Fincar marco</button></> :
            <span>{near.length ? "Ao alcance · " + near.map(s => STATION_NAME[s]).join(", ") :
              tab === "agora" ? "À mão · Para mais receitas, vá à bancada perto da fogueira." :
              works.mine() ? "Monte a bancada no seu terreno, de frente para um espaço livre." : "Há uma ferraria perto da fogueira e outra em Valdória."}</span>}
          {!workshop && !near.includes("bancada") && <button type="button" className={act + " work-to-stations"} onClick={() => change("oficinas")}>Oficinas</button>}
          {workshop && (ovens.length > 0 || forge) && <button type="button" className={act} onClick={() => change("fundir")}>Fundir</button>}
        </li>}
        {tab === "fundir" && !q && !ingredient && <li className="work-filters">
          <div role="group" aria-label="Receitas de fornalha">
            {HEAT_TABS.map(group => <button key={group} type="button" className={chip(heatTab === group)}
              aria-pressed={heatTab === group} onClick={() => { selectHeat(group); setBatch(null); }}>{group}</button>)}
          </div>
        </li>}
        {!q && !ingredient && tab === "armas" && <li className="hunt-help">
          <span><strong className="text-accent">{classById(save.soul.cls).name} · {family}</strong><br />
            Na bigorna, use barras e componentes de caça. Uma relíquia de chefe torna sua arma épica lendária.</span>
          <button type="button" onClick={() => change("caca")}>Preparar peças</button>
        </li>}
        {!q && !ingredient && tab === "caca" && <li className="hunt-help">
          <span>Combine dois materiais iguais na bancada. Consulte o Atlas para encontrar as criaturas.</span>
          <button type="button" onClick={() => change("armas")}>Ver armas</button>
        </li>}
        {list.map(({ r, cost, max, reachable, canMake }) => {
          const m = r.make;
          const open = canMake && max > 1 && batch?.id === r.id;
          const times = open ? Math.min(batch.times, max) : 1;
          const full = m.kind === "item" && countOf(save, m.id) + m.n > itemLimit(m.id);
          const adjust = (n: number) => setBatch({ id: r.id, times: Math.max(1, Math.min(max, n)) });
          const needsHand = m.kind === "item" && armorFor(m.id)?.slot === "escudo" && !works.canShield();
          let icon: ReactNode;
          let name: string;
          let text = "";
          if (m.kind === "tool") {
            const metal = TOOL_METALS[m.level]!;
            icon = <ToolIcon kind={m.tool} color={hex(metalColor(metal))} />;
            name = `${TOOL_NAME[m.tool]} de ${metalName(metal).toLowerCase()}`;
            text = `Nível ${m.level}. ${TOOL_TEXT[m.tool]}`;
          } else if (m.kind === "weapon") {
            const sample = forgedWeapon(m, works.held());
            const stats = weaponStats(sample);
            icon = <WeaponIcon family={works.family()} kind={works.held()} color={hex(stats.color)} />;
            name = weaponName(sample, works.held());
            text = (boundTo(m.model) ? "Exclusiva · " + classById(save.soul.cls).name + ". " : "") +
              `Dano +${Math.round((stats.dmg - 1) * 100)}% · ritmo ${Math.round(stats.speed * 100)}%. ${EDGE[m.metal].text}`;
          } else if (m.kind === "item") {
            icon = <ItemIcon item={itemDef(m.id)} />;
            name = `${itemDef(m.id).name}${m.n * times > 1 ? ` ×${m.n * times}` : ""}`;
            if (itemDef(m.id).group === "uso" || itemDef(m.id).group === "defesa") text = itemDef(m.id).text;
            if (r.tab==="portas" || r.tab==="pisos" || r.tab==="balizas") text = itemDef(m.id).text;
            if (m.id.startsWith("liga:")) text = itemDef(cost[0][0]).text.split(". ")[0] + ".";
            if (r.id === "assar_pao") text = "Recupera 40% da vida por pão.";
            if (r.id === "b_fornalha") text = "Coloque no chão para cozinhar, fundir ou queimar blocos.";
            if (r.id === "tonico") text = "Recupera 60% do fôlego.";
            if (r.id.startsWith("reciclar_")) text = "Recuperar metal do bloco.";
            if (r.id === "reciclar_coque") text = "Recuperar coque do bloco.";
            if (r.id === "fundir_carvao") text = "Transforme carvão bruto em combustível de maior rendimento.";
            if (r.id.startsWith("descompactar_")) text = "Recupere as quatro unidades do bloco bruto.";
            if (r.id.startsWith("b_bruto_")) text = "Bloco para construir ou desmontar na bancada.";
            if (m.id === "carvao" && kilnRecipe(r)) text = "Produz combustível sem gastar carvão.";
            if (kilnRecipe(r) && !kilnHeat(r)) text += " Sem combustível extra.";
          } else {
            icon = <StationIcon station={m.station} />;
            name = STATION_NAME[m.station];
            text = m.station === "bancada" ? "Monte à mão em um espaço livre à sua frente." : "Monta na sua frente, dentro do seu terreno.";
          }
          return (
            <li key={r.id} data-ready={canMake} className="work-recipe flex flex-wrap items-center gap-2 border-b border-line py-3 sm:gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-line/40">{icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-fg">{m.kind === "weapon" && <RarityLabel weapon={forgedWeapon(m, works.held())} />}{name}</span>
                {text && <span className="block text-xs leading-snug text-muted">{text}</span>}
                {furnace && kilnRecipe(r) && <span className="block text-xs text-accent">{queued >= KILN_CAPACITY ? "Fila cheia. Recolha o primeiro lote." : kilnSeconds(r, times, fuel) + " s na fornalha"}</span>}
                <CostLine engine={engine} cost={cost.map(([id,n]) => [id,n * times])} icons />
                {!reachable && <span className="block text-xs text-accent">Requer {kilnRecipe(r) ? "fornalha ou forja" : STATION_NAME[r.at].toLowerCase()}.</span>}
                {!max && !full && canPay(save, cost) && cost.some(([id]) => id === "b:agua" || id === "b:lava") && <span className="block text-xs text-[#ffa298]">Libere espaço para os baldes vazios.</span>}
                {needsHand && <span className="block text-xs text-[#ffcd8d]">Sua classe pode usar amuleto, mas não escudo.</span>}
                {full && <span className="block text-xs text-[#ffa298]">{m.kind === "item" && itemLimit(m.id) === 1 ? "Você já possui esta peça." : "Libere espaço na pilha de destino."}</span>}
                {m.kind === "weapon" && save.gear.weapons.length >= WEAPON_CAP && <span className="block text-xs text-[#ffa298]">Mochila de armas cheia.</span>}
                {m.kind === "station" && !site.ok && <span className="block text-xs text-[#ffa298]">{site.why}</span>}
              </span>
              <span className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  className={go}
                  disabled={!canMake}
                  onClick={() => makeRecipe(r, times)}
                >
                  {queued && kilnRecipe(r) ? "Enfileirar" : r.id.startsWith("descompactar_") ? "Desmontar" : r.id.startsWith("assar_") ? "Assar" : m.kind === "item" && m.id === "carvao" ? "Queimar" : r.id.startsWith("reciclar_") ? "Reciclar" : kilnRecipe(r) ? "Fundir" : m.kind === "weapon" ? "Forjar" : m.kind === "station" ? "Montar" : "Fazer"}
                </button>
                {r.at === "bancada" && <button type="button" className="work-show-grid" aria-label={"Abrir na grade · " + name}
                  onClick={() => showGrid(r)}><Grid3X3 size={15} aria-hidden />Grade</button>}
                {r.id === "b_fornalha" && madeBlock !== "b:fornalha" && countOf(save, "b:fornalha") > 0 &&
                  <button type="button" className={act} onClick={() => useBlock("b:fornalha")}>Equipar ({countOf(save, "b:fornalha")})</button>}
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
        {!list.length && <li className="py-4 text-sm text-muted">{q || ingredient ? "Nenhuma receita encontrada." : "Veja nas outras abas quais materiais e oficinas você precisa."}</li>}
      </ul>}
    </>
  );
}

function CostLine({ engine, cost, icons }: { engine: NascenteEngine; cost: Cost; icons?: boolean }) {
  return (
    <span className="mt-1 flex flex-wrap gap-x-3 text-xs">
      {cost.map(([id, n]) => {
        const had = countOf(engine.save, id);
        return (
          <span key={id} title={huntLookText(id) || itemDef(id).name} className={had >= n ? "text-[#a7cd83]" : "text-[#ffa298]"}>
            {icons && <span className="work-ingredient"><ItemIcon item={itemDef(id)} /></span>}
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
        <h3 className="font-display text-2xl text-fg">{recipe.make.kind === "weapon" && weaponName(forgedWeapon(recipe.make, engine.works.held()), engine.works.held())}</h3>
        <p className="mt-1 text-sm text-muted">Acerte o centro três vezes para melhorar a qualidade da peça de {metalName(metal).toLowerCase()}.</p>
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
        <button type="button" onPointerDown={e => { if (e.button === 0 && e.isPrimary) blow(); }} onClick={(e) => e.detail === 0 && blow()} className="mt-4 h-16 w-full touch-none rounded-lg bg-accent text-lg font-semibold text-bg active:scale-[0.98]">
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


function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
      {children}
    </svg>
  );
}

function ItemIcon({ item }: { item: ItemDef }) {
  if (item.group === "caca") return <HuntIcon item={item} />;
  const armor = armorFor(item.id);
  if (armor) return <ArmorIcon slot={armor.slot} color={hex(item.color)} />;
  if (item.group === "bloco" && item.id !== "b:agua" && item.id !== "b:lava") {
    return <BlockIcon block={blockIndex(item.id.slice(2) as BlockId)} className="size-8" />;
  }
  if (item.group === "barra" || item.group === "minerio") return <OreIcon item={item} />;
  return <SupplyIcon item={item} />;
}

const INK = "rgba(20,18,14,.55)";

function StationIcon({ station }: { station: keyof typeof STATION_NAME }) {
  if (station === "bancada") return <Svg>
    <path d="M5 12h5v16H5zm17 0h5v16h-5zM9 20h14v4H9z" fill="#996140" stroke={INK} />
    <path d="M2 8h28v6H2z" fill="#d6975e" stroke={INK} />
    <path d="M3 9h26M6 17h3m14 0h3" stroke="#ffe4b3" />
    <path d="M10 6L7 2m11 5 6-4" stroke="#d8b577" strokeWidth="3" strokeLinecap="round" />
    <path d="M7 5l6-4 3 4-6 4z" fill="#96a2ae" stroke={INK} />
  </Svg>;
  if (station === "forja") return <Svg>
    <path d="M13 3h13v10l3 5v10H3V16l10-6z" fill="#97745a" stroke={INK} />
    <path d="M12 7h14M4 16h24M6 24v-4h18v4" fill="none" stroke="#513827" />
    <path d="M8 27V22a8 8 0 0116 0v5" fill="#2f2524" />
    <path d="M12 27q-3-5 2-9l1 3 3-6q5 7 2 12" fill="#f17225" />
    <path d="M15 27l2-6 2 6" fill="#ffdd78" />
  </Svg>;
  if (station === "mesa") return <Svg>
    <path d="M7 16h18v12H7z" fill="#65508d" stroke={INK} />
    <path d="M4 14h24v5H4zM5 26h22v3H5z" fill="#cba658" />
    <path d="M6 5q6-1 10 3 4-4 10-3v8l-10 2-10-2z" fill="#fae3bb" stroke={INK} />
    <path d="M16 8v7" stroke="#926443" />
    <path d="M16 17l4 5-4 5-4-5z" fill="#57ebd9" stroke={INK} />
  </Svg>;
  return (
    <Svg>
      <path d="M4 9h20c1 4 4 4 5 4-1 4-6 5-9 5l2 6H9l2-6c-4 0-7-4-7-9z" fill="#7d8088" />
      <path d="M8 24h15v4H8z" fill="#5a4030" />
    </Svg>
  );
}
