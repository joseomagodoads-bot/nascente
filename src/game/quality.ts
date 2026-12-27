import { LADDER } from "@/game/pace";
import type { Detail } from "@/game/terrain";

export type QualityPref = "auto" | "ultra" | "alta" | "media" | "leve" | "minima";

/** Tudo o que muda entre um aparelho forte e um fraco. */
export type Tier = {
  id: Exclude<QualityPref, "auto">;
  name: string;
  detail: Detail;
  /** Relevo, brilho e reflexo nas superfícies e na água. */
  rich: boolean;
  /** Relevo fundo nas texturas perto da câmera. */
  carved: boolean;
  shadow: number;
  /** De quantos em quantos quadros a sombra é refeita. */
  every: number;
  /** Pontos por ponto da tela, no máximo. */
  dpr: number;
};

export const TIERS: Tier[] = [
  { id: "alta", name: "Alta", detail: { near: 5, far: 336, lush: 1 }, rich: true, carved: true, shadow: 2048, every: 1, dpr: 2 },
  { id: "media", name: "Média", detail: { near: 4, far: 290, lush: 0.75 }, rich: true, carved: false, shadow: 1536, every: 2, dpr: 1.75 },
  { id: "leve", name: "Leve", detail: { near: 3, far: 196, lush: 0.4 }, rich: false, carved: false, shadow: 768, every: 3, dpr: 1.25 },
  { id: "minima", name: "Mínima", detail: { near: 2, far: 116, lush: 0.12 }, rich: false, carved: false, shadow: 0, every: 1, dpr: 1 },
];

/** Degrau de partida de quem nunca jogou neste aparelho. O ajuste sobe ou desce dali. */
export function firstRung(touch: boolean, soft: boolean): number {
  if (soft) return LADDER.length - 2;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = (nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 2;
  if (weak || (touch && (nav.deviceMemory ?? 8) <= 4)) return 6;
  // Telas de alta densidade pedem mais memória na primeira carga, antes da amostragem de FPS.
  return touch ? ((window.devicePixelRatio || 1) >= 2.5 ? 4 : 2) : 0;
}

/** Computador sem placa de vídeo ativa: o navegador desenha tudo no processador. */
export function drawsOnCpu(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

export function tierOf(pref: QualityPref): number {
  if (pref === "ultra") return 0;
  return TIERS.findIndex((t) => t.id === pref);
}

/** Limita apenas a cena. HUD e menus ainda usam a resolução nativa. */
export function sceneDensity(tier: number, pref: QualityPref, density: number,
                             w: number, h: number, autoScale: number) {
  const area = Math.max(1, w * h);
  if (pref === "ultra") return Math.min(Math.max(1.5, density), 2.5, Math.sqrt(8294400 / area));
  const dpr = Math.min(density, TIERS[tier].dpr);
  const least = [0.85, 0.8, 0.7, 0.6][tier];
  const scale = pref === "auto" ? autoScale : tier === 3 ? 0.86 : 1;
  const cap = tier === 3 ? 255000 : tier === 2 ? 640000 : Infinity;
  return Math.min(Math.max(dpr * scale, Math.min(least, dpr)), Math.sqrt(cap / area));
}
