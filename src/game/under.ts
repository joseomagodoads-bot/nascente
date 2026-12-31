import { countOf, give } from "@/game/gear";
import type { Rank } from "@/game/bestiary";
import type { Save } from "@/game/save";

/** O que a partida guarda do Mundo Invertido. A posição no mundo vivo continua em `save.x/y/z`. */
export type Under = {
  /** O jogador está lá embaixo agora. */
  on: boolean;
  /** Quantas vezes já caiu. */
  falls: number;
  /** Cenas de fantoche que já aconteceram, e quantos Titereiros caíram. */
  scenes: number;
  wins: number;
  /** O jogador morreu numa cena: o próximo fantoche usa o corpo dele. */
  husk?: boolean;
  /** Tempo jogado e elenco do encontro. Nunca inclui mensagens do jogador. */
  chorus?: { seconds?: number; cast?: number };
};

export function under(save: Save): Under {
  return (save.under ??= { on: false, falls: 0, scenes: 0, wins: 0 });
}

const whole = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n > 0 ? n : 0);

export function readUnder(raw: unknown): Under | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const u = raw as Partial<Under>;
  const state = u.chorus;
  const chorus = state && typeof state.seconds === "number" && Number.isFinite(state.seconds)
    && Number.isInteger(state.cast) && state.cast! >= 0 && state.cast! < 16
    ? { seconds: Math.max(0, Math.min(4500, state.seconds)), cast: state.cast } : undefined;
  return { ...(chorus ? { chorus } : {}), on: u.on === true, falls: whole(u.falls), scenes: whole(u.scenes), wins: whole(u.wins), ...(u.husk === true ? { husk: true } : {}) };
}

/** Quantos fios cabem: cada um é uma morte a menos. */
export const THREAD_MAX = 3;

/** Um Titereiro vencido solta um fio, até o limite. Devolve se o fio entrou. */
export function earnThread(save: Save): boolean {
  if (countOf(save, "fio") >= THREAD_MAX) return false;
  give(save, "fio", 1);
  return true;
}

/** O fio puxa um boneco para o lugar do dono na hora do golpe fatal. */
export function spendThread(save: Save): boolean {
  if (countOf(save, "fio") < 1) return false;
  give(save, "fio", -1);
  return true;
}

/** A força do Titereiro acompanha quem caiu lá. */
export function puppeteerRank(level: number): Rank {
  return level < 6 ? "D" : level < 12 ? "C" : level < 20 ? "B" : level < 32 ? "A" : "S";
}
