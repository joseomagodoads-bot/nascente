/** Momento do clipe (0 a 1) em que o golpe de espada acerta. */
export const STRIKE_AT = 0.42;
/** A partir daqui o golpe já pode ser cancelado no próximo golpe ou numa rolagem. */
export const CANCEL_AT = 0.62;

export const ROLL = {
  /** Rolagem: 0,62 s, cerca de 4,6 blocos, intocável na primeira parte. */
  dur: 0.62,
  dist: 4.6,
  safeFrom: 0.03,
  safeTo: 0.4,
  cost: 24,
};

export const BACKSTEP = { dur: 0.42, dist: 2.3, safeFrom: 0.02, safeTo: 0.22, cost: 14 };

/** No ar: mais curta, uma por salto. */
export const AIR_DODGE = { dur: 0.46, dist: 3, safeFrom: 0.02, safeTo: 0.26, cost: 20 };

const LIGHT = new Set(["ninja", "monge", "ladino", "duelista", "samurai", "ceifador"]);

/**
 * Qual esquiva sai. `ahead` e `right` são o rumo em relação ao corpo quando há
 * alvo travado; sem alvo, o corpo vira para o rumo e `ahead` é 1.
 */
export function dodgeMove(o: { cls: { id: string; school: string }; aloft: boolean; still: boolean; fast: boolean; ahead: number; right: number; n: number }): { clip: string; left: boolean; turn: boolean } {
  const light = LIGHT.has(o.cls.id);
  const mage = o.cls.school === "magic";
  const odd = o.n % 2 === 1;
  if (o.aloft) return { clip: "parafuso", left: odd, turn: true };
  if (o.still) return { clip: light && odd ? "ponte" : "", left: false, turn: false };
  if (o.ahead < -0.7) return { clip: light ? "ponte" : mage ? "deslize" : "rolTras", left: odd, turn: false };
  // Giro positivo tomba para a direita do corpo.
  if (Math.abs(o.right) > 0.7) return { clip: light ? "estrela" : mage ? "deslize" : "rolLado", left: o.right < 0, turn: false };
  if (o.fast) return { clip: light && odd ? "mortal" : "mergulho", left: false, turn: true };
  if (light) return { clip: ["mortal", "", "rolOmbro"][o.n % 3], left: false, turn: true };
  if (mage) return { clip: odd ? "deslize" : "", left: o.n % 4 > 1, turn: true };
  return { clip: ["", "rolOmbro", "", "rolOmbro"][o.n % 4], left: o.n % 4 === 3, turn: true };
}

/** Quanto do caminho já foi feito em `u` (0 a 1): arranca forte e assenta no fim. */
export function rollTravel(u: number) {
  const v = Math.min(1, Math.max(0, u));
  return 1 - (1 - v) ** 1.9;
}

/** Giro do corpo: a cambalhota termina antes do fim, o resto é levantar. */
export function rollSpin(u: number) {
  const v = Math.min(1, Math.max(0, (u - 0.04) / 0.74));
  return v * v * (3 - 2 * v) * Math.PI * 2;
}

/** 0 em pé, 1 encolhido como bola. */
export function rollTuck(u: number) {
  const up = Math.min(1, u / 0.16);
  const out = Math.min(1, Math.max(0, (1 - u) / 0.34));
  return Math.min(up, out * out * (3 - 2 * out));
}
