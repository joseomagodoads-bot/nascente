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
  { id: "leve", name: "Leve", detail: { near: 3, far: 220, lush: 0.45 }, rich: false, carved: false, shadow: 1024, every: 2, dpr: 1.5 },
  { id: "minima", name: "Mínima", detail: { near: 2, far: 160, lush: 0.22 }, rich: false, carved: false, shadow: 768, every: 3, dpr: 1 },
];

/** Degrau de partida de quem nunca jogou neste aparelho. O ajuste sobe ou desce dali. */
export function firstRung(touch: boolean, soft: boolean): number {
  if (soft) return LADDER.length - 2;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = (nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 2;
  if (weak) return 4;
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
