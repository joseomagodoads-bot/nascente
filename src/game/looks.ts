import { raceById, type RaceId } from "@/game/races";

/** Aparência em números pequenos: cabe no save e, no futuro, em um pacote de rede. */
export type Look = {
  skin: number;
  eyes: number;
  hair: number;
  hairColor: number;
  beard: number;
  mark: number;
  markColor: number;
  /** 0 ombros largos, 1 cintura marcada. */
  frame: number;
  /** 0 a 4, com 2 no meio. */
  tall: number;
  bulk: number;
  dye: number;
  /** Cabeça da roupa: 0 descoberta, 1 a peça da classe, 2 faixa ou diadema. */
  head: number;
  cape: number;
};

export const HAIR_STYLES = [
  "Raspado", "Curto", "Espetado", "Longo solto", "Rabo de cavalo", "Moicano", "Tranças", "Coque",
  "Desgrenhado", "De lado", "Cacheado", "Trança longa",
] as const;
export const MANE_STYLES = ["Baixa", "Média", "Alta", "Dupla"] as const;
export const BEARDS = ["Sem barba", "Cavanhaque", "Cheia", "Longa", "Trançada", "Bigode"] as const;
export const MARKS = ["Nenhuma", "Cicatriz no olho", "Faixa de guerra", "Garras", "Runas", "Sardas", "Meia máscara"] as const;
export const MARK_COLORS = [0x8a2a22, 0x2a3a5a, 0xe8e0d0, 0x2a2422, 0x3f7a5a, 0xc88a2a, 0x6a3a7a];
export const FRAMES = ["Largo", "Esguio"] as const;
export const TALLS = ["Bem baixo", "Baixo", "Médio", "Alto", "Bem alto"] as const;
export const BULKS = ["Magro", "Seco", "Médio", "Forte", "Enorme"] as const;
export const HEADS = ["Descoberta", "Peça da classe", "Diadema"] as const;
export const CAPES = ["Sem capa", "Capa inteira", "Meia capa", "Rasgada", "Cachecol"] as const;
/** Cada tinta mistura a roupa da classe com outra cor. */
export const DYES: { name: string; main: number; mix: number }[] = [
  { name: "Da classe", main: 0xffffff, mix: 0 },
  { name: "Carvão", main: 0x26242a, mix: 0.75 },
  { name: "Osso", main: 0xd8ccb0, mix: 0.7 },
  { name: "Vinho", main: 0x5e1c2a, mix: 0.75 },
  { name: "Musgo", main: 0x3f5232, mix: 0.75 },
  { name: "Anil", main: 0x27406e, mix: 0.75 },
  { name: "Ferrugem", main: 0x93482a, mix: 0.75 },
  { name: "Ameixa", main: 0x4c2f62, mix: 0.75 },
  { name: "Mostarda", main: 0xa87e2c, mix: 0.72 },
  { name: "Petróleo", main: 0x1f5a5c, mix: 0.75 },
];

export function maneCount(race: RaceId) {
  const m = raceById(race).body.mane;
  return m === "hair" ? HAIR_STYLES.length : m === "none" ? 1 : MANE_STYLES.length;
}

/** Quantas opções cada campo tem nesta raça. Um campo com 1 opção some da tela. */
export function lookSizes(race: RaceId): Record<keyof Look, number> {
  const b = raceById(race).body;
  return {
    skin: b.skins.length,
    eyes: b.eyes.length,
    hair: maneCount(race),
    hairColor: b.mane === "none" ? 1 : b.hairs.length,
    beard: b.beard ? BEARDS.length : 1,
    mark: MARKS.length,
    markColor: MARK_COLORS.length,
    frame: FRAMES.length,
    tall: TALLS.length,
    bulk: BULKS.length,
    dye: DYES.length,
    head: HEADS.length,
    cape: CAPES.length,
  };
}

const pick = (rng: () => number, n: number) => Math.min(n - 1, Math.floor(rng() * n));

export function rollLook(race: RaceId, rng: () => number = Math.random): Look {
  const n = lookSizes(race);
  const bell = () => Math.round((rng() + rng()) * 2);
  return {
    skin: pick(rng, n.skin),
    eyes: pick(rng, n.eyes),
    hair: pick(rng, n.hair),
    hairColor: pick(rng, n.hairColor),
    beard: rng() < 0.45 ? 0 : pick(rng, n.beard),
    mark: rng() < 0.35 ? 0 : pick(rng, n.mark),
    markColor: pick(rng, n.markColor),
    frame: pick(rng, 2),
    tall: bell(),
    bulk: bell(),
    dye: pick(rng, n.dye),
    head: [0, 0, 1, 1, 2][pick(rng, 5)],
    cape: pick(rng, n.cape),
  };
}

/** Trocar de raça mantém o que ainda existe e corta o resto. */
export function fitLook(look: Look, race: RaceId): Look {
  const n = lookSizes(race);
  const out = { ...look };
  (Object.keys(n) as (keyof Look)[]).forEach((k) => {
    const v = Number(out[k]);
    out[k] = Number.isFinite(v) ? ((Math.floor(v) % n[k]) + n[k]) % n[k] : 0;
  });
  return out;
}
