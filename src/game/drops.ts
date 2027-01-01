/** Identificador de material de caça. Relíquias ficam fora desta tabela. */
export type DropId = `caca:${string}`;

/** Um possível espólio. A chance é independente das outras entradas da mesma criatura. */
export type Drop = {
  id: DropId;
  /** Entre 0 e 1, exclusivo. 0,8 = 80%. */
  chance: number;
  /** Quantidade quando o item cai. Sempre pequena. */
  n: number;
};

export type DropTable = readonly [Drop] | readonly [Drop, Drop];

const drop = (id: DropId, chance: number, n = 1): Drop => ({ id, chance, n });
const one = (id: DropId, chance: number, n = 1): DropTable => [drop(id, chance, n)];
const two = (a: DropId, ca: number, b: DropId, cb: number, na = 1, nb = 1): DropTable =>
  [drop(a, ca, na), drop(b, cb, nb)];

/**
 * Tabela de caça. Cada criatura tem no máximo dois itens.
 * O primeiro é o comum; o segundo, quando existe, é o raro.
 * Chefes de caçada, covil e céu deixam um material; a relíquia continua no sorteio próprio.
 */
export const DROPS: Record<string, DropTable> = {
  // Floresta
  lobo: two("caca:pele", 0.82, "caca:osso", 0.22),
  slime: one("caca:gel", 0.86),
  bandido: two("caca:tecido", 0.78, "caca:malha", 0.12),
  arvore: two("caca:casca", 0.84, "caca:seiva", 0.28),
  javali: two("caca:pele", 0.76, "caca:presa", 0.32),
  aranha: two("caca:seda", 0.8, "caca:veneno", 0.18),
  urso: two("caca:pele", 0.88, "caca:garra", 0.3),
  duende: two("caca:tecido", 0.74, "caca:pena", 0.16),

  // Pântano
  zumbi: two("caca:osso", 0.7, "caca:tecido", 0.24),
  slimeLodo: two("caca:gel", 0.84, "caca:osso", 0.16),
  sapo: two("caca:veneno", 0.72, "caca:pele", 0.2),
  serpente: two("caca:veneno", 0.8, "caca:presa", 0.22),
  bruxa: two("caca:tecido", 0.76, "caca:veneno", 0.28),
  fantasma: one("caca:espectro", 0.78),
  mosquito: two("caca:ferrao", 0.74, "caca:membrana", 0.18),
  planta: two("caca:seiva", 0.82, "caca:presa", 0.14),

  // Deserto
  esqueleto: one("caca:osso", 0.8),
  escorpiao: two("caca:ferrao", 0.78, "caca:quitina", 0.26),
  mumia: two("caca:tecido", 0.8, "caca:espectro", 0.18),
  verme: two("caca:quitina", 0.76, "caca:presa", 0.2),
  abutre: two("caca:pena", 0.78, "caca:garra", 0.16),
  saqueador: two("caca:malha", 0.7, "caca:tecido", 0.3),
  escaravelho: two("caca:quitina", 0.84, "caca:luz", 0.12),
  djinn: two("caca:raio", 0.8, "caca:espectro", 0.22),

  // Gelo
  loboGelo: two("caca:pele", 0.8, "caca:presa", 0.26),
  yeti: two("caca:garra", 0.76, "caca:pele", 0.34),
  armadura: two("caca:malha", 0.82, "caca:cristal", 0.2),
  viuva: two("caca:seda", 0.74, "caca:cristal", 0.18),
  golemGelo: one("caca:cristal", 0.86),
  draugr: two("caca:osso", 0.78, "caca:malha", 0.24),
  harpia: two("caca:pena", 0.8, "caca:garra", 0.22),
  geada: two("caca:espectro", 0.76, "caca:cristal", 0.2),

  // Trevas
  loboDemon: two("caca:presa", 0.78, "caca:brasa", 0.24),
  demonio: two("caca:chifre", 0.8, "caca:brasa", 0.3),
  ceifador: two("caca:espectro", 0.76, "caca:osso", 0.22),
  morcego: two("caca:membrana", 0.78, "caca:presa", 0.16),
  aranhaSombra: two("caca:seda", 0.8, "caca:espectro", 0.26),
  cavaleiro: two("caca:malha", 0.82, "caca:espectro", 0.18),
  olho: two("caca:espectro", 0.74, "caca:gel", 0.14),
  cultista: two("caca:tecido", 0.76, "caca:osso", 0.2),

  // Sagrado
  celestial: two("caca:pena", 0.78, "caca:luz", 0.28),
  armaduraSacra: two("caca:malha", 0.8, "caca:luz", 0.26),
  querubim: two("caca:luz", 0.72, "caca:pena", 0.18),
  leao: two("caca:presa", 0.8, "caca:luz", 0.22),
  grifo: two("caca:garra", 0.78, "caca:pena", 0.3),
  guardiao: two("caca:cristal", 0.84, "caca:luz", 0.24),
  luzErrante: one("caca:luz", 0.82),
  inquisidor: two("caca:tecido", 0.74, "caca:malha", 0.26),

  // Vulcão
  dragao: two("caca:escama", 0.86, "caca:chifre", 0.32),
  slimeMagma: two("caca:brasa", 0.84, "caca:gel", 0.2),
  salamandra: two("caca:pele", 0.76, "caca:brasa", 0.28),
  golemMagma: two("caca:cristal", 0.8, "caca:brasa", 0.3),
  diabrete: two("caca:chifre", 0.74, "caca:membrana", 0.18),
  caoBrasa: two("caca:presa", 0.78, "caca:brasa", 0.26),
  fenix: two("caca:pena", 0.8, "caca:brasa", 0.32),
  forjado: two("caca:malha", 0.82, "caca:brasa", 0.24),

  // Cavernas
  morcegoGruta: one("caca:membrana", 0.8),
  kobold: two("caca:tecido", 0.74, "caca:malha", 0.16),
  toupeira: two("caca:garra", 0.82, "caca:pele", 0.2),
  slimeCristal: two("caca:gel", 0.8, "caca:cristal", 0.22),
  fungo: two("caca:seiva", 0.78, "caca:veneno", 0.24),
  veio: two("caca:presa", 0.7, "caca:cristal", 0.28),
  lacraia: two("caca:quitina", 0.8, "caca:ferrao", 0.26),
  golemMinerio: two("caca:malha", 0.76, "caca:cristal", 0.32),
  mineiro: two("caca:espectro", 0.74, "caca:brasa", 0.22),
  rastejante: two("caca:garra", 0.78, "caca:osso", 0.26),
  geodo: two("caca:cristal", 0.84, "caca:raio", 0.28),
  vermeMitril: two("caca:quitina", 0.8, "caca:raio", 0.26),
  dracoCego: two("caca:escama", 0.82, "caca:membrana", 0.24),

  // Fronteiras. O minério regional continua sendo o segundo sorteio, fora desta tabela.
  oncaLiquen: one("caca:garra", 0.8),
  bocaCipo: one("caca:seiva", 0.82),
  tatuLaje: one("caca:quitina", 0.84),
  quebraFalha: one("caca:cristal", 0.8),
  vespaVidro: one("caca:ferrao", 0.78),
  espelhoVivo: one("caca:luz", 0.8),

  // Mundo Invertido
  mimico: two("caca:espectro", 0.8, "caca:garra", 0.28),
  saltadorBrasa: two("caca:brasa", 0.82, "caca:gel", 0.22),
  saltadorGelo: two("caca:cristal", 0.8, "caca:gel", 0.22),
  saltadorMinerio: two("caca:malha", 0.78, "caca:cristal", 0.24),
  saltadorCristal: two("caca:cristal", 0.82, "caca:raio", 0.26),
  titereiro: two("caca:espectro", 0.76, "caca:seda", 0.2),
  caoOssario: two("caca:osso", 0.82, "caca:presa", 0.24),
  sineiroOco: two("caca:malha", 0.78, "caca:espectro", 0.2),
  mariposaLuto: two("caca:membrana", 0.8, "caca:seda", 0.26),

  // Lições e chefes de caçada
  besouro: two("caca:quitina", 0.8, "caca:casca", 0.18),
  ra: two("caca:gel", 0.78, "caca:veneno", 0.22),
  arraia: two("caca:ferrao", 0.76, "caca:pele", 0.2),
  cabra: two("caca:chifre", 0.8, "caca:pele", 0.26),
  vigia: two("caca:espectro", 0.74, "caca:tecido", 0.18),
  novico: two("caca:tecido", 0.76, "caca:luz", 0.16),
  caramujo: two("caca:quitina", 0.8, "caca:brasa", 0.24),
  galhardo: one("caca:chifre", 0.88),
  avo: one("caca:seiva", 0.88),
  oleiro: one("caca:cristal", 0.88),
  viuvaLago: one("caca:cristal", 0.88),
  colecionador: one("caca:espectro", 0.88),
  sacristao: one("caca:luz", 0.88),
  fornalha: one("caca:escama", 0.88),

  // Covil, céu e lago
  bossFloresta: one("caca:casca", 0.92),
  bossPantano: one("caca:veneno", 0.92),
  bossDeserto: one("caca:quitina", 0.92),
  bossGelo: one("caca:malha", 0.92),
  bossTrevas: one("caca:chifre", 0.92),
  bossSagrado: one("caca:pena", 0.92),
  bossVulcao: one("caca:escama", 0.92),
  secretoDragao: one("caca:raio", 0.94),
  secretoDemonio: one("caca:presa", 0.94),
  secretoGelo: one("caca:cristal", 0.94),
  canglong: one("caca:escama", 0.94),
  orvath: one("caca:cristal", 0.94),
};

export function dropsOf(kind: string): DropTable | undefined {
  return Object.hasOwn(DROPS, kind) ? DROPS[kind] : undefined;
}

/** Sorteia cada item à parte. Pode devolver lista vazia, um item ou os dois. */
export function rollDrops(kind: string, rng: () => number = Math.random): { id: DropId; n: number }[] {
  const table = dropsOf(kind);
  if (!table) return [];
  const out: { id: DropId; n: number }[] = [];
  for (const entry of table) {
    if (rng() < entry.chance) out.push({ id: entry.id, n: entry.n });
  }
  return out;
}
