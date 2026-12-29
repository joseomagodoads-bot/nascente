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
type KilnJob = { start: number; end: number; recipe: string; batches: number; fuel?: KilnFuel };
// O primeiro lote fica na posição antiga do save. Os demais têm horário próprio
// para continuar queimando mesmo se ninguém recolher o anterior ou o jogo fechar.
export type Burn = KilnJob & { key: number; queue?: KilnJob[] };
export const KILN_CAPACITY = 4;
export const kilnQueueSize = (burn?: Burn) => burn ? 1 + (burn.queue?.length ?? 0) : 0;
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

// Unidades consumidas por carga, calor de uma carga e tempo por carga.
export const KILN_FUELS = {
  carvao: { units: 1, power: 1, seconds: 2 },
  coque: { units: 1, power: 2, seconds: 1 },
  "b:madeira": { units: 4, power: 1, seconds: 5 },
  "b:madeira_seca": { units: 1, power: 1, seconds: 4 },
  "b:turfa": { units: 3, power: 1, seconds: 5 },
  "b:lava": { units: 1, power: 1, seconds: 1 },
} as const;
export type KilnFuel = keyof typeof KILN_FUELS;
export const FUEL_IDS = Object.keys(KILN_FUELS) as KilnFuel[];

/** O carvão da receita padrão pode ser matéria-prima. Só a parte destinada
 * ao calor pode ser trocada por outro combustível. */
export function kilnHeat(r: Recipe) {
  if (!kilnRecipe(r)) return 0;
  const coal = r.cost.reduce((sum, [id, n]) => sum + (id === "carvao" ? n : 0), 0);
  return Math.min(coal, Math.max(0, r.heat ?? coal));
}

export function withFuel(r: Recipe, fuel: KilnFuel): Recipe {
  const heat = kilnHeat(r);
  if (!heat || fuel === "carvao") return r;
  const { units, power } = KILN_FUELS[fuel];
  const cost = new Map<ItemId, number>();
  for (const [id, n] of r.cost) cost.set(id, (cost.get(id) ?? 0) + n);
  const solid = cost.get("carvao")! - heat;
  if (solid) cost.set("carvao", solid);
  else cost.delete("carvao");
  cost.set(fuel, (cost.get(fuel) ?? 0) + Math.ceil(heat / power) * units);
  return { ...r, heat: 0, cost: [...cost] };
}
export function kilnSeconds(r: Recipe, times: number, fuel: KilnFuel = "carvao") {
  const { power, seconds } = KILN_FUELS[fuel];
  const charges = Math.ceil(kilnHeat(r) / power);
  const carbon = r.make.kind === "item" && (r.make.id === "carvao" || r.make.id === "coque");
  return (carbon && !charges ? 5 : 4 + seconds * charges) * times;
}
export function ignite(
  s: Save, key: number, r: Recipe, batches: number, now = Date.now(),
  fuel: KilnFuel = "carvao", enqueue = false,
): Result {
  const recipe = cooking(r.id);
  if (!recipe || !FUEL_IDS.includes(fuel) || !Number.isSafeInteger(batches) || batches < 1 ||
      !Number.isSafeInteger(key) || !Number.isSafeInteger(now))
    return fail("Escolha uma receita de fornalha.");
  const burn = s.burns?.find((b) => b.key === key);
  if (burn && !enqueue) return fail("A fornalha já está em uso. Adicione o lote à fila.");
  if (kilnQueueSize(burn) >= KILN_CAPACITY) return fail("Fila cheia. Recolha o primeiro lote.");
  const start = Math.max(now, burn?.queue?.at(-1)?.end ?? burn?.end ?? now);
  const end = start + 1000 * kilnSeconds(recipe, batches, fuel);
  if (!Number.isSafeInteger(end) || !payBatch(s, withFuel(recipe, fuel), batches))
    return fail("Confira os ingredientes, o combustível e a mochila.");
  const job: KilnJob = { recipe: recipe.id, batches, start, end };
  if (kilnHeat(recipe)) job.fuel = fuel;
  if (burn) (burn.queue ??= []).push(job);
  else (s.burns ??= []).push({ key, ...job });
  const wait = Math.ceil((end - now) / 1000);
  return success((burn ? "Lote na fila" : "Fornalha acesa") + " · pronto em " + wait + " s.");
}
export function collect(s: Save, key: number, now = Date.now()): Result {
  const burn = s.burns?.find((b) => b.key === key);
  if (!burn) return fail("A fornalha está vazia.");
  if (!Number.isFinite(now)) return fail("Horário inválido.");
  if (now < burn.end) return fail("Faltam " + Math.ceil((burn.end - now) / 1000) + " s.");
  const m = cooking(burn.recipe)?.make;
  if (m?.kind !== "item") return fail("Receita indisponível.");
  const n = burn.batches * m.n;
  if (countOf(s, m.id) + n > itemLimit(m.id))
    return fail("Abra espaço na mochila para o lote inteiro.");
  give(s, m.id, n);
  const [next, ...queue] = burn.queue ?? [];
  if (next) s.burns![s.burns!.indexOf(burn)] = { key, ...next, queue };
  else s.burns = s.burns!.filter((b) => b !== burn);
  return success(itemDef(m.id).name + " ×" + n + " na mochila.");
}
export function nearbyKilns(placed: Map<number, number>, p: Point): number[] {
  if (!placed.size) return [];
  const id = blockIndex("fornalha");
  const found: { key: number; d: number }[] = [];
  // Limite fixo por consulta mesmo em uma cidade com dezenas de milhares de obras.
  for (let y = Math.floor(p.y) - 4; y <= Math.floor(p.y) + 4; y++)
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

function readJob(raw: KilnJob): KilnJob | undefined {
  const made = raw && cooking(raw.recipe)?.make;
  if (made?.kind !== "item" || !Number.isSafeInteger(raw.start) || !Number.isSafeInteger(raw.end) ||
      raw.end <= raw.start || !Number.isSafeInteger(raw.batches) || raw.batches < 1 ||
      raw.batches * made.n > itemLimit(made.id)) return;
  const { recipe, batches, start, end, fuel } = raw;
  const job: KilnJob = { recipe, batches, start, end };
  if (fuel && FUEL_IDS.includes(fuel)) job.fuel = fuel;
  return job;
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
      ? s.burns.flatMap((b): Burn[] => {
          if (!b || !ovens.has(b.key) || !valid(b.key)) return [];
          const head = readJob(b);
          if (!head) return [];
          ovens.delete(b.key);
          const burn: Burn = { key: b.key, ...head };
          if (Array.isArray(b.queue)) {
            let end = head.end;
            for (const raw of b.queue.slice(0, KILN_CAPACITY - 1)) {
              const job = readJob(raw);
              if (!job || job.start < end) continue;
              (burn.queue ??= []).push(job);
              end = job.end;
            }
          }
          return [burn];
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
