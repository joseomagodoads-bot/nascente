/**
 * A lei do mundo: quem pode mexer em quê. São funções puras, sem tela e sem
 * relógio, para um servidor de multiplayer rodar o mesmo julgamento e recusar
 * o que o navegador do jogador pedir fora da regra.
 *
 *  - O mundo aberto é livre: qualquer um cava e ergue blocos.
 *  - Cada jogador pode fincar um marco: naquele terreno só ele mexe.
 *  - No terreno alheio só mexe quem o dono pôs na lista de amigos.
 *  - Fogueira, cidade, castelo e covis são intocáveis.
 *  - Veio e árvore qualquer um colhe com a ferramenta certa; eles renascem.
 */

export type Plot = {
  id: string;
  owner: string;
  ownerName: string;
  /** Coluna do marco. O terreno é o quadrado de raio `r` em volta. */
  x: number;
  y: number;
  z: number;
  r: number;
  friends: string[];
};

export type Act = "dig" | "place" | "station" | "water";

export type Actor = { id: string; x: number; y: number; z: number };

export type Land = {
  plots: Plot[];
  /** Nome do lugar protegido naquela coluna, ou null. */
  guard: (x: number, z: number) => string | null;
};

export type Verdict = { ok: true } | { ok: false; why: string };

const OK: Verdict = { ok: true };
const no = (why: string): Verdict => ({ ok: false, why });

/** Alcance da mão, em blocos. Barra quem tentar editar o mapa de longe. */
export const REACH = 9;
/** Raio do terreno em cada nível do marco. */
export const PLOT_R = [7, 10, 13];
/** Faixa livre entre dois terrenos, para sempre sobrar passagem. */
export const PLOT_GAP = 3;
/** Blocos erguidos e cavados por jogador. Segura o tamanho do save e do servidor. */
export const MAX_PLACED = 20000;
export const MAX_CARVED = 40000;

export function inPlot(p: Plot, x: number, z: number): boolean {
  return Math.abs(Math.floor(x) - p.x) <= p.r && Math.abs(Math.floor(z) - p.z) <= p.r;
}

export function plotAt(plots: Plot[], x: number, z: number): Plot | null {
  return plots.find((p) => inPlot(p, x, z)) ?? null;
}

export function plotOf(plots: Plot[], owner: string): Plot | null {
  return plots.find((p) => p.owner === owner) ?? null;
}

export function mayUse(p: Plot, who: string): boolean {
  return p.owner === who || p.friends.includes(who);
}

export function judge(act: Act, x: number, y: number, z: number, who: Actor, land: Land): Verdict {
  if (Math.hypot(x + 0.5 - who.x, y + 0.5 - (who.y + 1), z + 0.5 - who.z) > REACH) return no("Longe demais.");
  const place = land.guard(x, z);
  if (place) return no(`${place}: lugar protegido.`);
  const plot = plotAt(land.plots, x, z);
  if (plot) return mayUse(plot, who.id) ? OK : no(`Terreno de ${plot.ownerName}. Só o dono mexe aqui.`);
  // Bancada e baú valem muito: só onde ninguém mais mexe.
  if (act === "station") return no(plotOf(land.plots, who.id) ? "Fora do seu terreno." : "Finque seu marco antes: bancada só em terreno próprio.");
  return OK;
}

/** Pode abrir (ou crescer) um terreno de raio `r` nesta coluna? */
export function judgeClaim(x: number, z: number, r: number, who: string, land: Land, growing = false): Verdict {
  if (!growing && plotOf(land.plots, who)) return no("Você já tem um terreno. Recolha o marco antes.");
  for (const p of land.plots) {
    if (p.owner === who) continue;
    const gap = p.r + r + PLOT_GAP;
    if (Math.abs(p.x - x) <= gap && Math.abs(p.z - z) <= gap) return no(`Perto demais do terreno de ${p.ownerName}.`);
  }
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const place = land.guard(x + dx, z + dz);
      if (place) return no(`Perto demais. ${place} é um lugar protegido.`);
    }
  }
  return OK;
}
