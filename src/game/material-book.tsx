import { useEffect, useState } from "react";
import { Search, Hammer, Pickaxe, Sprout, Layers, Flame, ArrowRight } from "lucide-react";
import { BLOCKS, BIOMES, blockIndex } from "@/game/content";
import { M, DEFS, MATTER, ORE_BLOCK, PLACED } from "@/game/blocks";
import { ORES, ORE_IDS, refinedId, type OreId } from "@/game/ores";
import { bindBlockPixels, blockImage } from "@/game/block-image";
import { OreIcon } from "@/game/ore-icon";
import { kilnHeat, kilnSeconds } from "@/game/homestead";
import { BlockIcon } from "@/game/block-icon";
import { makeBlockTextures } from "@/game/textures";
import { CAVE_NAME, MIN_Y, oreBands } from "@/game/world";
import {
  itemDef,
  metalName,
  RECIPES,
  STATION_NAME,
  TOOL_METALS,
  TOOL_NAME,
  toolForMaterial,
  type ItemId,
} from "@/game/gear";

export function normalizeTerm(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const tabs = ["Minérios", "Portas", "Pisos", "Balizas", "Construção", "Madeiras", "Solos", "Cultivo"] as const;
type Group = (typeof tabs)[number];
type RecordEntry = { i: number; name: string; id: ItemId; m: number; category: Group };
const entries: RecordEntry[] = [
  ...ORE_IDS.map((id) => ({
    i: -1,
    name: ORES[id].name,
    id,
    m: ORE_BLOCK[id],
    category: "Minérios" as const,
  })),
  ...BLOCKS.map((b, i): RecordEntry => {
    const m = PLACED[i];
    const category =
      m === M.DOOR ? "Portas" : b.id.startsWith("piso_") ? "Pisos" : b.id.startsWith("baliza_") ? "Balizas" :
      m === M.SEED || m === M.SOIL || m === M.HAY || m === M.GRASS
        ? "Cultivo"
        : MATTER[m] === "madeira" || MATTER[m] === "folha"
          ? "Madeiras"
          : MATTER[m] === "terra" || MATTER[m] === "areia"
            ? "Solos"
            : "Construção";
    return { i, id: `b:${b.id}`, m, name: b.name, category };
  }),
];

function sample(e: RecordEntry) {
  if (e.i >= 0) return <BlockIcon block={e.i} className="nv-glyph" />;
  const url = blockImage(-1 - e.m);
  return url ? (
    <img className="nv-glyph" src={url} alt="" />
  ) : (
    <span
      className="nv-glyph"
      style={{ background: "#" + itemDef(e.id).color.toString(16).padStart(6, "0") }}
    />
  );
}

function OreProcess({ id }: { id: OreId }) {
  const recipe = RECIPES.find(r => r.id === "fundir_" + id)!;
  const fuel = kilnHeat(recipe);
  const product = itemDef(refinedId(id));
  const block = blockIndex(id === "carvao" ? "bloco_coque" : `bloco_${id}`);
  const coal = id === "carvao";
  return (
    <div className="nv-ore-process">
      <div className="nv-ore-line">
        <span><OreIcon item={itemDef(id)} />Bruto</span>
        <ArrowRight size={15} aria-hidden />
        <span><OreIcon item={product} />{coal ? "Coque" : "Barra"}</span>
        <ArrowRight size={15} aria-hidden />
        <span><BlockIcon block={block} className="size-9" />Bloco</span>
      </div>
      <p><Flame size={16} />Fornalha · {kilnSeconds(recipe, 1)} s{fuel > 0 && " com carvão"}</p>
      <div>{coal ? "1 carvão bruto rende 1 coque. Ele substitui até dois carvões em uma fundição." :
        `1 minério bruto + ${fuel === 1 ? "1 carvão" : "2 carvões"} rende 1 ${product.name.toLowerCase()}.`}</div>
      <div>Na bancada, junte 4 unidades brutas em um bloco ou desmonte o bloco para recuperar as 4.</div>
      <div>Na bigorna, use {coal ? "2 unidades de coque" : "2 barras"} para fazer 2 blocos. Recicle cada bloco na fornalha para recuperar {coal ? "1 coque" : "1 barra"}.</div>
    </div>
  );
}

function searchName(entry: RecordEntry) {
  if (entry.category !== "Minérios") return normalizeTerm(entry.name);
  const id = entry.id as OreId;
  return normalizeTerm([entry.name, itemDef(id).name, itemDef(refinedId(id)).name, "fundir"].join(" "));
}

export function MaterialBook({ initialItem = "ferro" }: { initialItem?: ItemId }) {
  const [choice, pick] = useState(() => entries.find(e => e.id === initialItem) ?? entries[0]);
  const [category, choose] = useState<Group>(choice.category);
  const [search, filter] = useState("");
  const [ready, paint] = useState(false);
  useEffect(() => {
    const tick = requestAnimationFrame(() => {
      if (!blockImage(0)) {
        const atlas = makeBlockTextures(1, false, false);
        bindBlockPixels(atlas.pixels);
        atlas.dispose();
      }
      paint(true);
    });
    return () => cancelAnimationFrame(tick);
  }, []);
  useEffect(() => {
    if (ready) document.querySelector(".nv-bag .nv-cubes [aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
  }, [ready]);
  const term = normalizeTerm(search);
  const list = entries.filter((e) =>
    term ? searchName(e).includes(term) : e.category === category,
  );
  const e = list.includes(choice) ? choice : list[0];
  const def = e && DEFS[e.m];
  const ore = e?.category === "Minérios" && def?.ore ? ORES[def.ore] : undefined;
  const tool = e ? toolForMaterial(e.m) : "picareta";
  const level = ore?.need ?? def?.need ?? (tool === "picareta" ? 1 : 0);
  const source = e && !e.id.startsWith("b:bruto_") ? oreBands(e.m) : [];
  const recipe = e && !ore && RECIPES.find((r) => r.make.kind === "item" && r.make.id === e.id);
  const desc = e && itemDef(e.id).text;
  return (
    <section className="nv-atlas">
      <label className="nv-find">
        <Search size={17} />
        <input
          type="search"
          placeholder="Buscar entre todos os materiais"
          aria-label="Buscar materiais"
          value={search}
          onChange={(ev) => filter(ev.target.value)}
        />
      </label>
      <div className="nv-types">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            aria-pressed={!term && category === tab}
            onClick={() => {
              choose(tab);
              filter("");
              pick(entries.find((e) => e.category === tab)!);
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      {!ready ? (
        <p role="status">Preparando texturas…</p>
      ) : e ? (
        <div className="nv-atlas-split">
          <div className="nv-cubes" key={category + "/" + term}>
            {list.map((row) => (
              <button type="button" key={row.id} aria-pressed={row === e} onClick={() => pick(row)}>
                {sample(row)}
                <span>{row.name}</span>
              </button>
            ))}
          </div>
          <div className="nv-swatch" key={e.id}>
            <div className="nv-swatch-title">
              {sample(e)}
              <div>
                <small>
                  {e.category} · {list.indexOf(e) + 1} de {list.length}
                </small>
                <h3>{e.name}</h3>
              </div>
            </div>
            {e.category!=="Portas" && e.category!=="Pisos" && e.category!=="Balizas" && e.m !== M.AIR && e.m !== M.SEED && !e.id.startsWith("b:bruto_") && !e.id.startsWith("b:bloco_") && (
              <p>
                <Pickaxe size={16} />
                {TOOL_NAME[tool]}
                {level
                  ? " · nv. " + level + " · " + metalName(TOOL_METALS[level]!)
                  : " ou mão livre"}
              </p>
            )}
            {source.length > 0 && (
              <p>
                <Layers size={16} />
                Bolsões ·{" "}
                {source
                  .map(
                    (row) =>
                      (row.biome === undefined ? "" : BIOMES[row.biome].name + " · ") +
                      "Y " +
                      row.lo +
                      " a " +
                      row.hi,
                  )
                  .join(" / ")}
              </p>
            )}
            {recipe && (
              <p>
                <Hammer size={16} />
                {recipe.at === "forja" ? "Fornalha ou forja" : STATION_NAME[recipe.at]}
                {recipe.make.kind === "item" && recipe.make.n > 1 ? " ×" + recipe.make.n : ""} ·{" "}
                {recipe.cost.map(([id, n]) => n + " " + itemDef(id).name.toLowerCase()).join(" + ")}
              </p>
            )}
            {ore ? <>
              <OreProcess id={ore.id} />
              <div className="ore-uses">{["porta","piso","baliza"].map(key => {
                const target = entries.find(entry => entry.id === "b:"+key+"_"+ore.id)!;
                return <button type="button" key={key} onClick={() => {filter("");choose(target.category);pick(target)}}>
                  {sample(target)}{target.name}
                </button>;
              })}</div>
            </> : <div>{desc}</div>}
            {e.category === "Cultivo" && (
              <p>
                <Sprout size={16} />
                Terra arada leva 60 s. Com água a até dois blocos no plantio, leva 36 s. Use Quebrar
                nas espigas douradas.
              </p>
            )}
          </div>
        </div>
      ) : (
        <p role="status">Nenhum material com esse nome.</p>
      )}
      <details>
        <summary>As {CAVE_NAME.length - 1} camadas do subsolo</summary>
        <ol>
          {CAVE_NAME.slice(1).map((name, i) => (
            <li key={i}>
              {i + 1}. {name}
            </li>
          ))}
        </ol>
        <p>
          Cair pelo vão do Limiar Dourado, abaixo de Y {MIN_Y}, leva ao Mundo Invertido. Para voltar, reacenda a fogueira.
        </p>
      </details>
    </section>
  );
}
