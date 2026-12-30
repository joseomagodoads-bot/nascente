/**
 * Renderizar menos quadros não deve fazer um arrasto virar um toque, nem
 * deixar uma ferramenta ligada depois de uma pausa. O relógio é monotônico
 * e só o passo de simulação dispara a quebra, sem temporizadores pendentes.
 */
export const BREAK_HOLD_MS = 230;

type Bounds = { left: number; top: number; width: number; height: number };
export type BuildPoint = { x: number; y: number };
export type BuildStroke = {
  id: number;
  since: number;
  phase: "waiting" | "look" | "break";
  dx: number;
  dy: number;
  // Ausente para o mouse, que mira pelo centro da tela.
  direct: { bounds: Bounds; point: BuildPoint; x: number; y: number } | null;
};

function normalize(value: number, start: number, extent: number) {
  return Math.max(-1, Math.min(1, 2 * (value - start) / Math.max(1, extent) - 1));
}

export function startStroke(id: number, since: number, x = 0, y = 0, bounds?: Bounds): BuildStroke {
  const point = bounds && { x: normalize(x, bounds.left, bounds.width), y: -normalize(y, bounds.top, bounds.height) };
  return {
    // Só o toque precisa decidir entre mirar, colocar e quebrar.
    // O esquerdo já entra em mineração, inclusive enquanto move a mira.
    id, since, phase: point ? "waiting" : "break", dx: 0, dy: 0,
    direct: bounds && point ? { bounds, point, x, y } : null,
  };
}

/** Retorna os pixels de rotação da câmera. Uma vez que o arrasto começa,
 * voltar ao ponto inicial não pode mais colocar nem quebrar um bloco. */
export function moveStroke(stroke: BuildStroke, dx: number, dy: number): BuildPoint | null {
  if (stroke.phase === "look") return { x: dx, y: dy };
  stroke.dx += dx;
  stroke.dy += dy;
  const target = stroke.direct;
  const slop = target ? 11 : 8;
  if (stroke.phase === "waiting") {
    if (stroke.dx ** 2 + stroke.dy ** 2 < slop ** 2) return null;
    stroke.phase = "look";
    return { x: stroke.dx, y: stroke.dy };
  }
  // Ao minerar, deslizar o dedo troca o bloco sob ele sem girar o mundo.
  if (!target) return { x: dx, y: dy };
  const { x, y, bounds, point } = target;
  if (stroke.dx ** 2 + stroke.dy ** 2 >= slop ** 2) {
    point.x = normalize(x + stroke.dx, bounds.left, bounds.width);
    point.y = -normalize(y + stroke.dy, bounds.top, bounds.height);
  } else {
    point.x = normalize(x, bounds.left, bounds.width);
    point.y = -normalize(y, bounds.top, bounds.height);
  }
  return null;
}

export function triggerBreak(stroke: BuildStroke, now: number): boolean {
  if (stroke.phase !== "waiting" || now - stroke.since < BREAK_HOLD_MS) return false;
  stroke.phase = "break";
  return true;
}

export function isPlaceTap(stroke: BuildStroke, now: number): boolean {
  return !!stroke.direct && stroke.phase === "waiting" && now - stroke.since < BREAK_HOLD_MS;
}
