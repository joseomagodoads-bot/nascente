/** Hora de Valdória. A noite anda três vezes mais rápido entre 18h48 e 05h12. */
const DAWN = 5.2;
const DUSK = 18.8;
const MORNING = 104;
const EVENING = 920;
const CYCLE = 1024;
const LIGHT = [1, 0.75, 0.5, 0.25, 0, 0.25, 0.5, 0.75] as const;
const PHASE = [
  "Lua cheia", "Lua gibosa minguante", "Quarto minguante", "Lua minguante",
  "Lua nova", "Lua crescente", "Quarto crescente", "Lua gibosa crescente",
] as const;

/** Mudar a fase ao meio-dia mantém a mesma Lua dos dois lados da meia-noite. */
export function moonIndex(day: number, hour: number) {
  return (Math.floor(day) + (hour < 12 ? 7 : 0)) & 7;
}

export function moonlight(day: number, hour: number) {
  return LIGHT[moonIndex(day, hour)];
}

export function skyLabel(day: number, hour: number) {
  const validDay = Number.isFinite(day) ? Math.max(0, Math.floor(day)) : 0;
  const validHour = Number.isFinite(hour) ? Math.max(0, hour) : 0;
  const total = Math.floor(validHour * 60 + 1e-8);
  const d = validDay + Math.floor(total / 1440);
  const h = Math.floor(total / 60) % 24;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `Dia ${d + 1} · ${pad(h)}h${pad(total % 60)} · ${PHASE[moonIndex(d, h)]}`;
}

/** Integra até mesmo um quadro que atravessa o amanhecer ou a meia-noite.
 * Converte para segundos reais por ciclo para dispensar iterações em saltos longos. */
export function advanceSky(day: number, hour: number, dt: number) {
  const h = Number.isFinite(hour) ? Math.max(0, hour) : 0;
  const d = (Number.isFinite(day) ? Math.max(0, Math.floor(day)) : 0) + Math.floor(h / 24);
  const start = h % 24;
  if (!(dt > 0) || !Number.isFinite(dt)) return { day: d, hour: start };
  const clock = start < DAWN ? start * 20 : start < DUSK ? MORNING + (start - DAWN) * 60 : EVENING + (start - DUSK) * 20;
  // Ao somar milhares de quadros, um resíduo de nanossegundos não deve
  // atrasar a virada do dia, nem adiantar a fase em relação ao relógio.
  const raw = clock + dt;
  const second = Math.round(raw);
  const elapsed = Math.abs(raw - second) < 1e-8 ? second : raw;
  const r = elapsed % CYCLE;
  return {
    day: d + Math.floor(elapsed / CYCLE),
    hour: r < MORNING ? r / 20 : r < EVENING ? DAWN + (r - MORNING) / 60 : DUSK + (r - EVENING) / 20,
  };
}

/** O céu e o nascimento de criaturas usam a mesma claridade entre 0 e 1.
 * Nas Trevas, o véu deixa passar no máximo três níveis de luz solar em quinze. */
export function skyDaylight(hour: number, veil: number) {
  const lift = Math.sin(((hour - 6) / 12) * Math.PI);
  const f = Math.max(0, Math.min(1, (lift + 0.12) / 0.34));
  return f * f * (3 - 2 * f) * (1 - veil * 0.8);
}
