import { useState } from "react";
import { Hammer, Search } from "lucide-react";
import { BOSS_BY_KIND, CAVE_LAYERS, CAVE_SPAWNS, defOf, surfaceOreChance } from "@/game/bestiary";
import { hunts } from "@/game/hunts/rules";
import { BIOMES, coreBiome } from "@/game/content";
import type { NascenteEngine } from "@/game/engine";
import { countOf, itemDef, weaponName, type ItemId, type Weapon } from "@/game/gear";
import { baseTier, rarity } from "@/game/hunting-forge";
import { HUNT_TABLE, RELICS, MATERIALS, COMPONENT_NAMES, relicEffect } from "@/game/hunt-loot";
import { DROPS } from "@/game/drops";
import { huntLookText } from "@/game/hunt-look";
import { OreIcon } from "@/game/ore-icon";
import { HuntIcon } from "@/game/hunt-icon";
import { MaterialBook, normalizeTerm } from "@/game/material-book";
import type { Done } from "@/game/works";
import "./hunt.css";

const percentage = (n: number) => Math.round(100 * n) + "%";
const names = ["Materiais", "Criaturas", "Chefes"] as const;
const journal = Object.entries(HUNT_TABLE).map(([kind, { extra }]) => {
  const relic = RELICS[kind];
  const mob = defOf(kind);
  const name = relic?.boss ?? mob.name;
  const region = BIOMES.find(b => b.id === mob.biome)?.name ?? "";
  const caves = ([1,2,3] as const).filter(i => CAVE_SPAWNS[i].some(row => row.kind === kind));
  const site = kind === "orvath" ? "Lago do Eclipse · Lua nova" : kind === "canglong" ? "Céu · Tempestade" :
    caves.length ? caves.map(i => CAVE_LAYERS[i]).join(" / ") :
    BOSS_BY_KIND[kind] ? (BOSS_BY_KIND[kind].secret ? "Covil secreto" : "Covil") + " · " + region :
    hunts[coreBiome(mob.biome)].kind === kind ? "Caçada · " + region :
    hunts[coreBiome(mob.biome)].lesson === kind ? "Lição · " + region : region;
  const table = DROPS[kind] ?? [];
  const drops: {id: ItemId; chance: number}[] = table.map(({ id, chance }) => ({ id, chance }));
  if (extra?.id.startsWith("reliquia:")) drops.push(extra);
  else if (mob.ore && drops.length < 2) drops.push({ id: mob.ore, chance: surfaceOreChance("F") });
  const keywords = normalizeTerm([name, site, ...drops.map(({ id }) => {
    const raw = MATERIALS.find(m => m.id === id);
    return itemDef(id).name + (raw ? " " + COMPONENT_NAMES[raw.aspect] : "");
  })].join(" "));
  return { kind, name, site, drops, relic, keywords };
});

/** O índice usa as chances que o combate sorteia, inclusive nas caçadas. */
export function FieldGuide({engine, initialItem, showUses, showWeapons}: {
  initialItem?: ItemId;
  engine: NascenteEngine;
  showUses: (id: ItemId) => void;
  showWeapons: () => void;
}) {
  const [tab, setTab] = useState<typeof names[number]>("Materiais");
  const [term, filter] = useState("");
  const [picked, select] = useState("");
  const query = normalizeTerm(term);
  const list = journal.filter(e => !!e.relic === (tab === "Chefes") && e.keywords.includes(query));
  const entry = list.find(e => e.kind === picked) ?? list[0];
  return <div className="hunt-guide">
    <div className="hunt-tabs" role="group" aria-label="Seções do atlas">
      {names.map(name => <button key={name} type="button" aria-pressed={tab === name}
        onClick={() => {setTab(name); filter(""); select("");}}>{name}</button>)}
    </div>
    {tab === "Materiais" ? <MaterialBook initialItem={initialItem} /> :
      <div className="hunt-index">
        <label className="nv-find"><Search size={17} aria-hidden />
          <input type="search" placeholder="Nome, região, material ou relíquia" aria-label="Buscar no guia de caça"
            value={term} onChange={e => {filter(e.target.value);select("");}} />
          <span>{list.length}</span>
        </label>
        {!entry ? <p>Nenhum resultado nessa seção.</p> :
          <div className="hunt-split">
            <div className="hunt-names" key={tab + query}>
              {list.map(e => <button key={e.kind} type="button" aria-pressed={e === entry} onClick={() => select(e.kind)}>
                <HuntIcon item={itemDef(e.relic?.id ?? e.drops[0].id)} />
                <span>{e.name}<small>{e.site}</small></span>
              </button>)}
            </div>
            <section className="hunt-sheet" aria-live="polite">
              <span className="bag-caption">{entry.site}</span>
              <h3>{entry.name}</h3>
              {entry.drops.map(({id, chance}) => {
                const item = itemDef(id);
                const raw = MATERIALS.find(m => m.id === id);
                return <div key={id} className="hunt-prize">
                  {item.group === "minerio" ? <OreIcon item={item} /> : <HuntIcon item={item} />}
                  <div>
                    <strong>{item.name}</strong>
                    <p>{huntLookText(id)}</p>
                    <p>{raw ? "2 unidades na bancada rendem 1 " + COMPONENT_NAMES[raw.aspect].toLowerCase() + "." :
                      item.group === "minerio" ? "A chance cresce com a classe da criatura. A partir de S, são duas unidades." :
                      relicEffect(entry.relic)}</p>
                    <button type="button" onClick={() => raw || item.group === "minerio" ? showUses(id) : showWeapons()}>
                      {item.group === "minerio" ? "Ver fundição" : raw ? "Ver receita" : "Ver armas épicas"}
                    </button>
                  </div>
                  <div><b>{percentage(chance)}{item.group === "minerio" && " a " + percentage(surfaceOreChance("SSS+"))}</b><small>Tenho {countOf(engine.save,id)}</small></div>
                </div>;
              })}
              <p>{entry.relic ? "Na bigorna, incruste a relíquia em uma arma épica para torná-la lendária. Você pode retirar a relíquia e usá-la em outra arma." :
                "Passe sobre os materiais para recolhê-los. Em duelos, o prêmio vai direto para a mochila."}</p>
            </section>
          </div>}
      </div>}
  </div>;
}

type Props = { engine: NascenteEngine; tell: (res: Done) => void };

export function RelicSocket({engine, weapon, tell}: Props & {weapon: Weapon}) {
  const {works, save} = engine;
  if (baseTier(weapon) !== 3 || (!weapon.relic && !works.canEquipWeapon(weapon))) return null;
  const current = weapon.relic ? RELICS[weapon.relic] : null;
  const near = works.nearStations().includes("bigorna");
  const gems = Object.entries(RELICS).filter(([,r]) => countOf(save,r.id) > 0);
  const apply = (kind: string | null) => tell(engine.act(w => w.inlay(weapon.id, kind), "forge"));
  return <section className="hunt-socket">
    <strong><Hammer size={15} aria-hidden />{current ? "Relíquia incrustada" : "Encaixe lendário"}</strong>
    {current ? <>
      <div><HuntIcon item={itemDef(current.id)} /><span>{current.name}<small>{relicEffect(current)}</small></span></div>
      <button type="button" disabled={!near} onClick={() => apply(null)}>Retirar relíquia</button>
    </> : gems.length ? gems.map(([kind,r]) =>
      <button type="button" key={kind} disabled={!near} onClick={() => apply(kind)}>
        <HuntIcon item={itemDef(r.id)} /><span>Incrustar {r.name}<small>{relicEffect(r)}</small></span>
      </button>) : <p>Derrote chefes para obter uma relíquia. Consulte o Atlas para ver as chances.</p>}
    {!near && (current || gems.length > 0) && <p>Chegue perto da bigorna.</p>}
  </section>;
}

export function RelicTargets({engine, id, tell, showWeapons}: Props & { id: ItemId; showWeapons: () => void }) {
  const {works, save} = engine;
  const targets = save.gear.weapons.filter(w => baseTier(w) === 3 && !w.relic && works.canEquipWeapon(w));
  const near = works.nearStations().includes("bigorna");
  const kind = id.slice("reliquia:".length);
  return <section className="hunt-socket">
    <strong>Armas épicas compatíveis</strong>
    {targets.map(w => <button key={w.id} type="button" disabled={!near}
      onClick={() => tell(engine.act(k => k.inlay(w.id, kind), "forge"))}>
      Incrustar em {weaponName(w,works.held())} · #{w.id}
    </button>)}
    {targets.length === 0 ? <button type="button" onClick={showWeapons}>Ver receitas épicas</button> :
      !near && <p>Chegue perto da bigorna.</p>}
  </section>;
}

export function RarityLabel({ weapon }: {weapon: Weapon}) {
  const tier = rarity(weapon);
  return <span className="hunt-rarity" style={{color:tier.color}}>{tier.name}</span>;
}
