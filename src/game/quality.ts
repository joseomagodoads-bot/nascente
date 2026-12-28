import { LADDER } from "./pace.ts";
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

type Resources = { deviceMemory?: number; hardwareConcurrency?: number };

/** Sem dados de memória, começa leve e mede o aparelho em jogo. A preferência
 * manual continua independente deste limite, inclusive na tela de criação. */
export function autoQuality(touch: boolean, saved: number, nav: Resources = navigator) {
  const ram = nav.deviceMemory;
  const cores = nav.hardwareConcurrency;
  const weak = (ram ?? Infinity) <= 3 || (cores ?? Infinity) <= 2;
  const limited = touch && ((ram ?? Infinity) <= 4 || (cores ?? Infinity) <= 4);
  const start = weak || limited ? 6 : touch ? 4 : 0;
  // FPS alto numa área vazia não significa que cabe o atlas de texturas de Alta.
  const ceiling = limited ? 4 : 0;
  const rung = saved < 0 ? start : Math.max(saved, ceiling);
  return { rung, ceiling };
}

/** Consulta o contexto em uso, sem reservar uma segunda superfície WebGL. */
export function drawsOnCpu(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    // Alguns navegadores bloqueiam a identificação da GPU.
    return false;
  }
}

export function tierOf(pref: QualityPref): number {
  if (pref === "ultra") return 0;
  return TIERS.findIndex((t) => t.id === pref);
}

/** Limita apenas a cena. HUD e menus ainda usam a resolução nativa. */
export function sceneDensity(tier: number, pref: QualityPref, density: number,
                             w: number, h: number, autoScale: number, touch = false) {
  const area = Math.max(1, w * h);
  if (pref === "ultra") return Math.min(Math.max(1.5, density), 2.5, Math.sqrt(8294400 / area));
  const dpr = Math.min(density, TIERS[tier].dpr);
  const least = [0.85, 0.8, 0.7, 0.6][tier];
  const scale = pref === "auto" ? autoScale : tier === 3 ? 0.86 : 1;
  let cap = tier === 3 ? 255000 : tier === 2 ? 640000 : Infinity;
  if (touch && pref === "auto") {
    // Mesmo com o teto de pixels ativo (tablets), cada redução de escala
    // precisa aliviar a GPU. O primeiro degrau de cada nível usa o teto todo.
    const base = [1600000, 1050000, 640000, 255000][tier];
    cap = base * Math.min(1, scale / LADDER[tier * 2].scale) ** 2;
  }
  return Math.min(Math.max(dpr * scale, Math.min(least, dpr)), Math.sqrt(cap / area));
}
