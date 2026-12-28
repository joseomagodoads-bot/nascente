/** Um jeito de desenhar: qualidade (0 = alta, 3 = mínima) e fração da resolução. */
export type Rung = { tier: number; scale: number };

/** Do mais bonito ao mais leve. Alterna: um pouco menos de pontos, depois menos detalhe. */
export const LADDER: Rung[] = [
  { tier: 0, scale: 1 },
  { tier: 0, scale: 0.85 },
  { tier: 1, scale: 1 },
  { tier: 1, scale: 0.8 },
  { tier: 2, scale: 0.85 },
  { tier: 2, scale: 0.7 },
  { tier: 3, scale: 0.75 },
  { tier: 3, scale: 0.6 },
];
const LAST = LADDER.length - 1;
/** Acima disto o jogo parece preso; abaixo, sobra folga. */
const SLOW = 1 / 40;
const EASY = 1 / 52;
const WINDOW = 1.6;

/**
 * Ajuste de qualidade que também sabe voltar atrás. O navegador do celular pode
 * travar em 30 quadros por conta própria (economia de energia, moldura), e aí
 * piorar a imagem não compra nada: cada corte só fica se o quadro ficou mais rápido.
 */
export class Pace {
  private readonly times: number[] = [];
  private sum = 0;
  private settle = 3;
  /** Corte em prova: de onde saiu e quanto custava o quadro lá. */
  private trial: { from: number; before: number } | null = null;
  /** Só tenta de novo depois disto, e cada tentativa perdida dobra a espera. */
  private rest = 0;
  private patience = 60;
  private climb = 0;
  /** De onde subiu por último. */
  private high = -1;

  /** Começa no degrau que serviu da última vez, ou no que o aparelho promete. */
  rung: number;
  private readonly ceiling: number;
  constructor(rung = 0, ceiling = 0) {
    this.ceiling = Math.max(0, Math.min(LAST, Math.round(ceiling)));
    this.rung = Math.max(this.ceiling, Math.min(LAST, Math.round(rung)));
  }

  get load(): Rung {
    return LADDER[this.rung];
  }

  /** Um quadro de `dt` segundos. Devolve true quando o degrau mudou. */
  feed(dt: number): boolean {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.6) return false;
    this.rest = Math.max(0, this.rest - dt);
    this.climb = Math.max(0, this.climb - dt);
    if (this.settle > 0) {
      this.settle -= dt;
      return false;
    }
    this.times.push(dt);
    this.sum += dt;
    if (this.sum < WINDOW) return false;
    // O percentil 80 ignora picos isolados, mas detecta o aparelho que perde
    // um quadro a cada três mesmo quando a mediana ainda indica 60 FPS.
    const frame = this.times.sort((a, b) => a - b)[Math.ceil(this.times.length * 0.8) - 1];
    this.times.length = 0;
    this.sum = 0;
    return this.judge(frame);
  }

  /** Mudou de lugar ou voltou de uma pausa: os próximos quadros não contam. */
  hush(secs = 1.5) {
    this.settle = Math.max(this.settle, secs);
    this.times.length = 0;
    this.sum = 0;
  }

  private go(rung: number) {
    this.rung = Math.max(this.ceiling, Math.min(LAST, rung));
    this.hush(0.8);
    return true;
  }

  private judge(mid: number): boolean {
    const trial = this.trial;
    if (trial) {
      if (mid < trial.before * 0.9) {
        // Ajudou. Continua descendo só se ainda está preso.
        this.trial = null;
        this.climb = 8;
        if (mid <= SLOW || this.rung === LAST) return false;
        this.trial = { from: this.rung, before: mid };
        return this.go(this.rung + this.leap(mid));
      }
      if (this.rung < LAST) return this.go(this.rung + 2);
      // Nem o mais leve ajudou: o limite não é a imagem. Devolve tudo.
      this.trial = null;
      this.rest = this.patience;
      this.patience *= 2;
      return this.go(trial.from);
    }
    // O último degrau que subiu pesou: desce um e fica por ali.
    if (mid >= EASY && this.high === this.rung + 1) {
      this.high = -1;
      this.climb = this.patience;
      this.patience *= 2;
      return this.go(this.rung + 1);
    }
    if (mid > SLOW && this.rest <= 0 && this.rung < LAST) {
      this.trial = { from: this.rung, before: mid };
      return this.go(this.rung + this.leap(mid));
    }
    if (mid < EASY && this.climb <= 0 && this.rung > this.ceiling) {
      this.climb = 8;
      this.high = this.rung;
      return this.go(this.rung - 1);
    }
    return false;
  }

  /** Muito lento desce vários degraus de uma vez: ninguém espera um minuto travado. */
  private leap(mid: number) {
    return mid > 1 / 14 ? 4 : mid > 1 / 24 ? 2 : 1;
  }
}
