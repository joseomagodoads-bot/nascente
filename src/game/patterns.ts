import { itemLimit, RECIPES, type ItemId, type Recipe } from "@/game/gear";

/** A grade é um rascunho. Os materiais só saem da mochila em Works.craft. */
export type Ingredient = { id: ItemId; n: number };
export type Grid = (Ingredient | null)[];

/** As letras apontam para as linhas do custo da receita. Por exemplo, o
 * arco do balde usa as três barras de ferro de sua única linha. Uma pilha
 * pode ocupar uma casa quando o custo excede a área útil da grade. */
const shapes: Record<string, string[]> = {
  picareta_cobre: ["AAA", ".B.", ".B."],
  machado_cobre: ["AA", "AB", ".B"],
  pa_cobre: ["AA", "B.", "B."],
  picareta_pedra: ["ABA", ".B."],
  machado_pedra: ["AA", "B.", "B."],
  pa_pedra: ["A", "B", "B"],
  arma_pedra: ["AAA", ".A.", ".B."],
  balde: ["A.A", ".A."],
  frasco: ["AA"],
  reparo: [".A.", "B.B"],
  b_painel_carvalho: ["A.A", "...", "A.A"],
  b_painel_escuro: ["A.A", "...", "A.A"],
  b_porta: ["AA", "AA", "AA"],
  b_fornalha: ["AAA", "ABA", "AAA"],
  b_terra_arada: ["AAA"],
  b_arenito_rubro: ["AA", "AA"],
  b_lanterna: ["A", "B", "A"],
  b_pedra_lavrada: ["AA", "AA"],
  b_pedra_esculpida: ["A", "A"],
  b_ardosia_lavrada: ["AA", "AA"],
  b_arenito_lavrado: ["AA", "AA"],
  b_tronco: ["AA", "AA"],
  b_feno: ["AA", "AA"],
  b_estante: ["AAA", "...", "AAA"],
  b_enxaimel: ["AAA", ".B."],
  c_bancada: ["AAA", "A.A"],
  c_forja: ["AAA", "ABA", "AAA"],
  c_bigorna: ["AAA", ".A.", ".A."],
  c_mesa: ["B.B", ".C.", "A.A"],
};

for (const recipe of RECIPES) {
  if (recipe.tab === "portas") shapes[recipe.id] = recipe.cost.length === 1 ? ["AA","AA","AA"] : ["AB","BB","AB"];
  if (recipe.tab === "pisos") shapes[recipe.id] = [".B.", "BAB", ".B."];
  if (recipe.tab === "balizas") shapes[recipe.id] = [".A.", "BCB"];
}

// Uma mistura pode ocupar nove pilhas, mesmo que use mais de nove unidades.
// Receitas maiores continuam disponíveis na lista de fabricação.
export const benchRecipes = RECIPES.filter(r =>
  r.at === "bancada" && new Set(r.cost.map(([id]) => id)).size <= 9);
export const materials = [...new Set(benchRecipes.flatMap(r => r.cost.map(([id]) => id)))];
export const blankGrid = (): Grid => Array.from({ length: 9 }, () => null);
export const shaped = (r: Recipe) => !!shapes[r.id];

export function sample(r: Recipe): Grid {
  const cells = blankGrid();
  const rows = shapes[r.id];
  if (!rows) {
    let i = 0;
    if (r.cost.reduce((total, [, n]) => total + n, 0) <= cells.length) {
      for (const [id, n] of r.cost) for (let j = 0; j < n; j++) cells[i++] = { id, n: 1 };
    } else {
      const stacks = new Map<ItemId, number>();
      for (const [id, n] of r.cost) stacks.set(id, (stacks.get(id) ?? 0) + n);
      if (stacks.size <= cells.length) for (const [id, n] of stacks) cells[i++] = { id, n };
    }
    return cells;
  }
  const form = rows.join("");
  const used = new Map<string, number>();
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === ".") return;
    const [id, count] = r.cost[letter.charCodeAt(0) - 65];
    const slots = form.split(letter).length - 1;
    const position = used.get(letter) ?? 0;
    const n = Math.floor(count / slots) + Number(position < count % slots);
    used.set(letter, position + 1);
    if (n) cells[y * 3 + x] = { id, n };
  }));
  return cells;
}

/** Recorta as margens, preserva buracos internos e compara as duas orientações. */
function silhouette(cells: Grid) {
  let left = 3, right = -1, top = 3, bottom = -1;
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i]) continue;
    const x = i % 3, y = Math.floor(i / 3);
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const normal: string[] = [], mirror: string[] = [];
  for (let y = top; y <= bottom; y++) {
    const row: string[] = [];
    for (let x = left; x <= right; x++) {
      const c = cells[3*y+x];
      row.push(c ? c.id + "*" + c.n : "");
    }
    normal.push(row.join("|"));
    mirror.push(row.reverse().join("|"));
  }
  return [normal.join("/"), mirror.join("/")].sort()[0];
}

function materialsKey(cells: Grid) {
  const amounts = new Map<ItemId, number>();
  for (const c of cells) if (c) amounts.set(c.id, (amounts.get(c.id) ?? 0) + c.n);
  return [...amounts].map(([id,n]) => id + "*" + n).sort().join("|");
}

const forms = new Map<string, Recipe[]>();
const mixes = new Map<string, Recipe[]>();
for (const recipe of benchRecipes) {
  const template = sample(recipe);
  const index = shaped(recipe) ? forms : mixes;
  const key = shaped(recipe) ? silhouette(template) : materialsKey(template);
  index.set(key, [...(index.get(key) ?? []), recipe]);
}

/** Receitas novas podem compartilhar materiais. Nunca sobrescreva a anterior. */
export function matches(cells: Grid): Recipe[] {
  if (cells.length !== 9 || Array.from(cells).some(c => c !== null && (!c || !Number.isSafeInteger(c.n) ||
      c.n < 1 || !materials.includes(c.id) || c.n > itemLimit(c.id)))) return [];
  return [...(forms.get(silhouette(cells)) ?? []), ...(mixes.get(materialsKey(cells)) ?? [])];
}
export function recognize(cells: Grid): Recipe | null {
  return matches(cells)[0] ?? null;
}

export function put(cells: Grid, index: number, id: ItemId | null): Grid {
  if (!Number.isInteger(index) || index < 0 || index >= 9) return cells;
  const result = cells.slice();
  const previous = cells[index];
  if (id && previous?.id === id && previous.n >= itemLimit(id)) return cells;
  result[index] = id ? { id, n: previous?.id === id ? previous.n + 1 : 1 } : null;
  return result;
}
