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
