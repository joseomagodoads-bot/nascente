import { useEffect, useState } from "react";
import { Search, Hammer, Pickaxe, Sprout, Layers } from "lucide-react";
import { BLOCKS, BIOMES } from "@/game/content";
import { M, DEFS, MATTER, ORE_BLOCK, PLACED } from "@/game/blocks";
import { ORES, ORE_IDS } from "@/game/ores";
import { bindBlockPixels, blockImage } from "@/game/block-image";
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

const tabs = ["Minérios", "Construção", "Madeiras", "Solos", "Cultivo"] as const;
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

export function MaterialBook() {
  const [category, choose] = useState<Group>("Minérios");
  const [search, filter] = useState("");
  const [choice, pick] = useState(entries.find((e) => e.id === "ferro")!);
  const [ready, paint] = useState(false);
  useEffect(() => {
    const tick = requestAnimationFrame(() => {
      if (!blockImage(0)) {
        const atlas = makeBlockTextures(1);
        bindBlockPixels(atlas.pixels);
        atlas.dispose();
      }
      paint(true);
    });
    return () => cancelAnimationFrame(tick);
  }, []);
  const term = normalizeTerm(search);
  const list = entries.filter((e) =>
    term ? normalizeTerm(e.name).includes(term) : e.category === category,
  );
  const e = list.includes(choice) ? choice : list[0];
  const def = e && DEFS[e.m];
  const ore = def?.ore && ORES[def.ore];
  const tool = e ? toolForMaterial(e.m) : "picareta";
  const level = ore?.need ?? def?.need ?? (tool === "picareta" ? 1 : 0);
  const source = e ? oreBands(e.m) : [];
  const recipe = e && RECIPES.find((r) => r.make.kind === "item" && r.make.id === e.id);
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
          <div className="nv-cubes" key={category}>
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
            {e.m !== M.AIR && e.m !== M.SEED && (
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
                {STATION_NAME[recipe.at]} ·{" "}
                {recipe.cost.map(([id, n]) => n + " " + itemDef(id).name.toLowerCase()).join(" + ")}
              </p>
            )}
            <div>{desc}</div>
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
          Abaixo de Y {MIN_Y} começa o vazio. A floresta dourada é um reflexo. Cair ali é fatal.
        </p>
      </details>
    </section>
  );
}
