import type { BiomeId } from "../content";
import type { Matter } from "../blocks";
import type { CUES } from "./cues";

export type Cue = keyof typeof CUES;
export type Footing = Matter | "agua";
export type Mix = { ambience: number; effects: number; music: number; muted: boolean };
export const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

// O mesmo bloco tem contatos diferentes ao andar, bater e concluir a quebra.
export const surfaces: Record<Matter, [Cue, Cue, Cue]> = {
  terra: ["boot", "dig", "gravel"],
  areia: ["sand", "sand", "gravel"],
  pedra: ["stone", "pick", "rubble"],
  madeira: ["hoofSingle", "thud", "splinter"],
  folha: ["rustle", "leaves", "rustle"],
  vidro: ["parry", "chime", "glass"],
  metal: ["anvil", "anvil", "rubble"],
};

// Ordem das oito faixas na gravação de ambientes. Pequenas diferenças de
// velocidade evitam que a ondulação de uma camada coincida sempre com a outra.
export const loops = {
  birds: [0, 1],
  crickets: [1, 0.89],
  wind: [2, 0.81],
  fire: [3, 0.73],
  cave: [4, 0.78],
  water: [5, 1.03],
  deep: [6, 0.85],
  falls: [7, 0.94],
} as const;
export type Layer = keyof typeof loops | "theme";
export type Levels = Partial<Record<Layer, number>>;
export const menuLevels: Levels = { birds: 0.24, water: 0.09, theme: 0.72 };

export function soundscape(
  biome: BiomeId,
  hour: number,
  depth: number,
  submerged: boolean,
  paused: boolean,
  fire: number,
  falls: number,
): Levels {
  const night = hour < 5.2 || hour > 18.8;
  // Nas configurações todas as categorias continuam audíveis.
  const theme = paused ? 0.54 : submerged || depth ? 0.065 : 0.16;
  if (submerged) return { theme, deep: 0.46 };
  const scene: Levels = { theme, fire: 0.35 * clamp(fire), falls: 0.53 * clamp(falls) ** 2 };
  if (depth > 0) {
    scene.cave = 0.31 + Math.min(3, depth) * 0.045;
  } else {
    switch (biome) {
      case "floresta":
        if (night) scene.crickets = 0.18;
        else scene.birds = 0.38;
        break;
      case "sagrado":
        scene.wind = 0.13;
        if (!night) scene.birds = 0.31;
        break;
      case "pantano":
        scene.crickets = night ? 0.22 : 0.1;
        scene.water = 0.19;
        break;
      case "gelo":
        scene.wind = 0.39;
        scene.cave = 0.12;
        break;
      case "deserto":
        scene.wind = 0.29;
        break;
      case "trevas":
        scene.cave = 0.27;
        scene.crickets = 0.08;
        break;
      case "vulcao":
        scene.cave = 0.32;
        scene.fire = Math.max(0.14, scene.fire ?? 0);
        break;
    }
  }
  if (falls > 0) scene.water = Math.max(scene.water ?? 0, 0.23 * clamp(falls));
  return scene;
}
