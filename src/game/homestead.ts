import { M } from "@/game/blocks";
import { blockIndex } from "@/game/content";
import {
  countOf,
  give,
  itemDef,
  itemLimit,
  payBatch,
  RECIPES,
  type ItemId,
  type Recipe,
} from "@/game/gear";
import type { Save } from "@/game/save";
import { cellAt, cellKey, LIMIT, MAX_Y, MIN_Y } from "@/game/world";

// O endereço de uma plantação é o da TERRA, não do espaço pelo qual se caminha.
// O relógio continua correndo na mochila e enquanto o navegador está fechado.
export type Crop = { key: number; planted: number; ripe: number; irrigated: boolean };
export type Burn = { key: number; start: number; end: number; recipe: string; batches: number };
export type Result = { ok: boolean; text: string };
type Point = { x: number; y: number; z: number };
export const MAX_FIELDS = 256;
const success = (text: string) => ({ ok: true, text });
const fail = (text: string) => ({ ok: false, text });
const cooking = (id: string) => RECIPES.find((r) => r.id === id && kilnRecipe(r));
export const kilnRecipe = (r: Recipe) => r.make.kind === "item" && r.at === "forja";
export function soilForWheat(m: number) {
  return (
    m === M.SOIL ||
    m === M.GRASS ||
    m === M.DIRT ||
    m === M.MUD ||
    m === M.HOLY ||
    m === M.LOAM ||
    m === M.REDDIRT ||
    m === M.PODZOL
  );
}
export function growth(c: Crop, now = Date.now()) {
  return Math.max(0, Math.min(1, (now - c.planted) / (c.ripe - c.planted)));
}
export function plant(
  s: Save,
  key: number,
  soil: number,
  irrigated: boolean,
  now = Date.now(),
): Result {
  if (!soilForWheat(soil)) return fail("Plante em terra, grama, barro ou terra arada.");
  if (s.crops?.some((c) => c.key === key)) return fail("Já há trigo aqui.");
  if ((s.crops?.length ?? 0) >= MAX_FIELDS) return fail("Colha uma das plantações primeiro.");
  if (!countOf(s, "b:sementes")) return fail("Consiga sementes colhendo grama.");
  const seconds = Math.round((soil === M.SOIL ? 60 : 120) * (irrigated ? 0.6 : 1));
  give(s, "b:sementes", -1);
  (s.crops ??= []).push({ key, planted: now, ripe: now + 1000 * seconds, irrigated });
  return success("Trigo plantado · " + seconds + " s" + (irrigated ? " · irrigado" : ""));
}
export function harvest(s: Save, key: number, now = Date.now()): Result {
  const c = s.crops?.find((row) => row.key === key);
  if (!c) return fail("Não há trigo aqui.");
  const ripe = now >= c.ripe;
  const n = ripe ? 2 : 1;
  if (
    countOf(s, "b:sementes") + n > itemLimit("b:sementes") ||
    (ripe && countOf(s, "trigo") + 2 > itemLimit("trigo"))
  )
    return fail("Libere espaço para trigo e sementes.");
  if (ripe) give(s, "trigo", 2);
  give(s, "b:sementes", n);
  s.crops = s.crops!.filter((row) => row !== c);
  return success(ripe ? "+2 trigo · +2 sementes" : "Semente recuperada antes da colheita.");
}

// Uma unidade de calor corresponde à receita de um carvão. Só se troca o
// combustível da fundição, nunca o carvão usado para fabricar uma lanterna.
export const KILN_FUELS = {
  carvao: { units: 1, seconds: 2 },
  "b:madeira": { units: 4, seconds: 5 },
  "b:madeira_seca": { units: 1, seconds: 4 },
  "b:turfa": { units: 3, seconds: 5 },
  "b:lava": { units: 1, seconds: 1 },
} as const;
export type KilnFuel = keyof typeof KILN_FUELS;
export const FUEL_IDS = Object.keys(KILN_FUELS) as KilnFuel[];
export function withFuel(r: Recipe, fuel: KilnFuel): Recipe {
  if (!kilnRecipe(r) || fuel === "carvao" || !r.cost.some(([id]) => id === "carvao")) return r;
  const cost = new Map<ItemId, number>();
  for (const [id, amount] of r.cost) {
    const item = id === "carvao" ? fuel : id;
    const n = id === "carvao" ? amount * KILN_FUELS[fuel].units : amount;
    cost.set(item, (cost.get(item) ?? 0) + n);
  }
  return { ...r, cost: [...cost] };
}
export function kilnSeconds(r: Recipe, times: number, fuel: KilnFuel = "carvao") {
  const heat = r.cost.find(([id]) => id === "carvao")?.[1] ?? 0;
  return (r.make.kind === "item" && r.make.id === "carvao" ? 5 : 4 + KILN_FUELS[fuel].seconds * heat) * times;
}
export function ignite(s: Save, key: number, r: Recipe, batches: number, now = Date.now(), fuel: KilnFuel = "carvao"): Result {
  if (!kilnRecipe(r) || !FUEL_IDS.includes(fuel) || !Number.isSafeInteger(batches) || batches < 1)
    return fail("Escolha uma receita de fornalha.");
  if (s.burns?.some((b) => b.key === key)) return fail("Recolha o lote anterior na fornalha.");
  if (!payBatch(s, withFuel(r, fuel), batches))
    return fail("Confira os ingredientes, o combustível e a mochila.");
  const seconds = kilnSeconds(r, batches, fuel);
  (s.burns ??= []).push({ key, recipe: r.id, batches, start: now, end: now + 1000 * seconds });
  return success("Fornalha acesa · lote pronto em " + seconds + " s.");
}
export function collect(s: Save, key: number, now = Date.now()): Result {
  const burn = s.burns?.find((b) => b.key === key);
  if (!burn) return fail("A fornalha está vazia.");
  if (now < burn.end) return fail("Faltam " + Math.ceil((burn.end - now) / 1000) + " s.");
  const m = cooking(burn.recipe)?.make;
  if (m?.kind !== "item") return fail("Receita indisponível.");
  const n = burn.batches * m.n;
  if (countOf(s, m.id) + n > itemLimit(m.id))
    return fail("Abra espaço na mochila para o lote inteiro.");
  give(s, m.id, n);
  s.burns = s.burns!.filter((b) => b !== burn);
  return success(itemDef(m.id).name + " ×" + n + " na mochila.");
}
export function nearbyKilns(placed: Map<number, number>, p: Point): number[] {
  if (!placed.size) return [];
  const id = blockIndex("fornalha");
  const found: { key: number; d: number }[] = [];
  // Limite fixo por consulta mesmo em uma cidade com dezenas de milhares de obras.
  for (let y = Math.floor(p.y) - 2; y <= Math.floor(p.y) + 2; y++)
    for (let x = Math.floor(p.x) - 4; x <= Math.floor(p.x) + 4; x++)
      for (let z = Math.floor(p.z) - 4; z <= Math.floor(p.z) + 4; z++) {
        const key = cellKey(x, y, z);
        if (placed.get(key) !== id) continue;
        const d = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z, y + 0.5 - p.y);
        if (d < 3.75) found.push({ key, d });
      }
  return found.sort((a,b) => a.d - b.d).map(f => f.key);
}
export function nearestKiln(placed: Map<number, number>, p: Point): number | undefined {
  return nearbyKilns(placed, p)[0];
}
export function readHomestead(s: Save) {
  const fields = new Set<number>(),
    ovens = new Set((s.placed ?? []).filter((p) => p.t === blockIndex("fornalha")).map((p) => p.k));
  const valid = (k: number) => {
    if (!Number.isSafeInteger(k)) return false;
    const [x, y, z] = cellAt(k);
    return (
      Math.abs(x) < LIMIT &&
      Math.abs(z) < LIMIT &&
      y >= MIN_Y &&
      y < MAX_Y &&
      cellKey(x, y, z) === k
    );
  };
  if (s.crops !== undefined)
    s.crops = Array.isArray(s.crops)
      ? s.crops
          .filter((c) => {
            if (
              !c ||
              !valid(c.key) ||
              fields.has(c.key) ||
              !Number.isFinite(c.ripe) ||
              !Number.isFinite(c.planted) ||
              c.ripe <= c.planted
            )
              return false;
            fields.add(c.key);
            return true;
          })
          .slice(0, MAX_FIELDS)
      : [];
  if (s.burns !== undefined)
    s.burns = Array.isArray(s.burns)
      ? s.burns.filter((b) => {
          if (
            !b ||
            !ovens.has(b.key) ||
            !valid(b.key) ||
            !cooking(b.recipe) ||
            !Number.isFinite(b.end) ||
            !Number.isFinite(b.start) ||
            b.end <= b.start ||
            !Number.isSafeInteger(b.batches) ||
            b.batches < 1 ||
            b.batches > itemLimit("trigo")
          )
            return false;
          ovens.delete(b.key);
          return true;
        })
      : [];
}

export function trunkWeight(h: number, kind: number) {
  return Math.max(1, h) * (kind === 3 ? 4 : 1);
}
export function fellSeconds(h: number, kind: number, axe: number, hardness: number) {
  // A base 2x2 tem quatro vezes a seção. A copa entra apenas no tempo da queda.
  return Math.max(
    0.8,
    ((1.25 + trunkWeight(h, kind) * 0.38) * Math.max(0.8, hardness)) / (1 + axe * 0.32),
  );
}
