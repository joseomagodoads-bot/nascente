import { SAVE_KEY, EDITS_KEY, unpackSave, type Save } from "@/game/save";

// As três partes do save v1 precisam viajar juntas, inclusive ao repetir a mesma seed.
const KEYS = [SAVE_KEY, EDITS_KEY, "nascente-mapa-v1"];
const PREFIX = "nascente-copia-v1-";
type Snapshot = (string | null)[];
export type Archive = { key: string; seed: number; level: number; landmarks?: boolean; at: number };

export function parseSeed(value: string) {
  const clean = value.trim();
  return /^\d{1,9}$/.test(clean) ? Number(clean) : null;
}

export function randomSeed() {
  return String(Math.floor(Math.random() * 1_000_000_000));
}

function snapshot() {
  return KEYS.map((k) => localStorage.getItem(k));
}

function archive(key: string) {
  if (!key.startsWith(PREFIX)) throw new Error("Chave inválida.");
  const parts = JSON.parse(localStorage.getItem(key) ?? "null") as Snapshot;
  if (!Array.isArray(parts) || parts.length !== KEYS.length || !parts[0] ||
      !parts.every((p) => p === null || typeof p === "string")) throw new Error("Cópia incompleta.");
  const { seed, level, v, landmarks } = JSON.parse(parts[0]) as Save;
  if (![1,2].includes(v) || !Number.isInteger(seed) || !Number.isInteger(level)) throw new Error("Cópia inválida.");
  return { parts, info: { key, seed, level, landmarks: landmarks === true, at: Number(key.slice(PREFIX.length)) } };
}

export function worldShelf() {
  const copies: Archive[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      copies.push(archive(key).info);
    } catch {
      // Não sobrescreve nem apaga uma cópia de formato desconhecido.
    }
  }
  const current = snapshot();
  const save = unpackSave(current[0], current[1]);
  if (current[0] !== null && !save) throw new Error("Não foi possível ler o mundo atual.");
  return { save, current, copies: copies.sort((a, b) => b.at - a.at) };
}

// Libera espaço primeiro. Assim também podemos desfazer uma troca interrompida por falta de cota.
function write(parts: Snapshot) {
  const before = snapshot();
  const delta = (i: number) => (parts[i]?.length ?? 0) - (before[i]?.length ?? 0);
  for (const i of [0, 1, 2].sort((a, b) => delta(a) - delta(b))) {
    const part = parts[i];
    if (part === before[i]) continue;
    if (part === null) localStorage.removeItem(KEYS[i]);
    else localStorage.setItem(KEYS[i], part);
  }
}

export function switchWorld(current: Snapshot, next: Save | Archive, sameWorld = false): Save {
  const incoming: Snapshot = "key" in next
    ? archive(next.key).parts
    : [
        JSON.stringify({ ...next, unborn: undefined, apart: true, placed: [], carved: [], flooded: [] }),
        JSON.stringify({ seed: next.seed, placed: next.placed.flatMap((p) => [p.k, p.t]), carved: next.carved, flooded: next.flooded ?? [] }),
        sameWorld ? current[2] : null,
      ];
  if (snapshot().some((part, i) => part !== current[i])) {
    throw new Error("Outra aba mudou o mundo. Reabra o jogo para continuar.");
  }
  const save = unpackSave(incoming[0], incoming[1]);
  if (!save || save.seed !== next.seed) throw new Error("Não foi possível abrir este mundo.");
  let at = Date.now();
  while (localStorage.getItem(PREFIX + at) !== null) at++;
  const backup = PREFIX + at;
  if (current[0] !== null) localStorage.setItem(backup, JSON.stringify(current));
  try {
    write(incoming);
    if ("key" in next) localStorage.removeItem(next.key);
    return save;
  } catch (e) {
    write(current);
    if (current[0] !== null) localStorage.removeItem(backup);
    throw e;
  }
}
