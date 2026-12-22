/** O que o aparelho aguenta desenhar. Degrau 0 é tudo; os seguintes só baixam a resolução. */
export type Load = { step: number; lean: boolean };

/** Fração da resolução em cada degrau. */
export const SCALES = [1, 0.875, 0.75, 0.66];
const LAST = SCALES.length - 1;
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
  readonly load: Load = { step: 0, lean: false };
  private readonly times: number[] = [];
  private sum = 0;
  private settle = 3;
  private mode: "free" | "scale" | "lean" = "free";
  private before = 0;
  private from = 0;
  /** Só tenta de novo depois disto, e cada tentativa perdida dobra a espera. */
  private rest = 0;
  private patience = 60;
  private climb = 0;
  /** De onde subiu por último. */
  private high = -1;

  /** Um quadro de `dt` segundos. Devolve true quando `load` mudou. */
  feed(dt: number): boolean {
    if (dt <= 0 || dt > 0.25) return false;
    this.rest = Math.max(0, this.rest - dt);
    this.climb = Math.max(0, this.climb - dt);
    if (this.settle > 0) {
      this.settle -= dt;
      return false;
    }
    this.times.push(dt);
    this.sum += dt;
    if (this.sum < WINDOW) return false;
    // A mediana ignora a engasgada solta: só o ritmo de sempre decide.
    const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1];
    this.times.length = 0;
    this.sum = 0;
    return this.judge(mid);
  }

  /** Mudou de lugar ou voltou de uma pausa: os próximos quadros não contam. */
  hush(secs = 1.5) {
    this.settle = Math.max(this.settle, secs);
    this.times.length = 0;
    this.sum = 0;
  }

  private set(step: number, lean: boolean) {
    this.load.step = step;
    this.load.lean = lean;
    this.hush(0.6);
    return true;
  }

  private judge(mid: number): boolean {
    const { step, lean } = this.load;
    if (this.mode !== "free") {
      const won = mid < this.before * 0.88;
      const was = this.mode;
      this.mode = "free";
      if (won) {
        this.climb = 4;
        if (mid > SLOW && was === "scale" && !lean) return this.tryLean(mid);
        return false;
      }
      if (was === "scale" && !lean) {
        this.load.step = this.from;
        return this.tryLean(this.before);
      }
      // Nada ajudou: o limite não é a imagem. Devolve tudo.
      this.rest = this.patience;
      this.patience *= 2;
      return this.set(was === "scale" ? this.from : step, was === "lean" ? false : lean);
    }
    // O último degrau que subiu pesou: desce um e fica por ali.
    if (mid >= EASY && this.high === step + 1) {
      this.high = -1;
      this.climb = this.patience;
      this.patience *= 2;
      return this.set(step + 1, lean);
    }
    if (mid > SLOW && this.rest <= 0) {
      if (step < LAST) {
        this.mode = "scale";
        this.before = mid;
        this.from = step;
        return this.set(LAST, lean);
      }
      if (!lean) return this.tryLean(mid);
      return false;
    }
    if (mid < EASY && this.climb <= 0 && step > 0) {
      this.climb = 6;
      this.high = step;
      return this.set(step - 1, lean);
    }
    return false;
  }

  private tryLean(mid: number) {
    this.mode = "lean";
    this.before = mid;
    return this.set(this.load.step, true);
  }
}
