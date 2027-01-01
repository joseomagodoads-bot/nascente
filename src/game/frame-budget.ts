/**
 * Escala de renderização para Alta e Ultra. O jogo continua simulando a
 * 60 Hz. Só a cena 3D tem escala dinâmica, sem recriar materiais, sem
 * alterar o alcance dos blocos e sem gravar ajustes transitórios no save.
 */
export class FrameBudget {
  private profile = "";
  private cooldown = 0;
  private recover = 0;
  private probe = 0;
  private locked = 0;
  private backoff = 0;
  private frameCount = 0;
  private lightX = Infinity;
  private lightY = 0;
  private lightZ = 0;
  private lastShadow = -100;
  private edits = -1;
  private active = false;
  private touch = false;
  private software = false;
  private ultra = false;
  private time = 0;
  private slow = 0;
  private late = 0;
  private frames = 0;
  private at30 = 0;
  level = 0;
  frameTime = 0;

  private resetWindow() {
    this.time = this.slow = this.late = this.frames = this.at30 = 0;
  }

  configure(quality: string, optimize: boolean, touch: boolean, software: boolean) {
    const next = [quality, optimize, touch, software].join("/");
    if (this.profile === next) return;
    this.profile = next;
    this.active = optimize !== false && (quality === "alta" || quality === "ultra");
    this.ultra = quality === "ultra";
    this.touch = touch;
    this.software = software;
    this.level = 0;
    this.recover = this.backoff = this.probe = this.locked = 0;
    this.lastShadow = -100;
    this.cooldown = 1.6;
    this.resetWindow();
  }

  measure(dt: number, fps: number) {
    if (!(dt > 0) || !Number.isFinite(dt)) return fps;
    this.frameTime += dt;
    this.frameCount++;
    if (this.frameTime < 0.65) return fps;
    const result = this.frameCount / this.frameTime;
    this.frameCount = this.frameTime = 0;
    return result;
  }

  pause() {
    this.frameCount = this.frameTime = 0;
    if (!this.active) return;
    this.cooldown = Math.max(this.cooldown, 0.65);
    this.recover = 0;
    this.resetWindow();
  }

  // Limites por área, independentes da orientação. Nunca força supersampling.
  density(original: number, width: number, height: number, dpr: number) {
    if (!this.active) return original;
    const cap = this.software
      ? 920000
      : this.touch
        ? this.ultra
          ? 1620000
          : 1280000
        : this.ultra
          ? 3686400
          : 2560000;
    const native = Math.min(original, dpr, Math.sqrt(cap / Math.max(1, width * height)));
    const scale = this.level === 0 ? 1 : this.level === 1 ? 0.91 : this.level === 2 ? 0.81 : 0.72;
    return native * scale;
  }

  // Não recoloca a tela em um ciclo de realocações quando o navegador impõe
  // 30 Hz. Quedas avulsas de compilação ou troca de aba não entram no ajuste.
  sample(dt: number) {
    if (!this.active || !(dt > 0) || dt > 0.5) return false;
    if (this.cooldown > 0) {
      this.cooldown -= dt;
      return false;
    }
    this.time += dt;
    ++this.frames;
    if (dt > 0.022) this.slow++;
    if (dt > 0.042) this.late++;
    if (dt >= 0.032 && dt <= 0.0348) this.at30++;
    if (this.time < 1.2 || this.frames < 10) return false;
    const length = this.time;
    const capped = this.at30 >= 0.94 * this.frames;
    // Ao sair de uma trava a 30 Hz, a janela pode conter tanto quadros de
    // 33 ms quanto de 16 ms. Não diminua a imagem durante essa recuperação.
    const unlocking = this.locked >= 2 && this.slow - this.at30 <= 0.07 * this.frames && !capped;
    const slow = this.slow >= 0.28 * this.frames;
    const heavy = this.late >= 0.4 * this.frames;
    const clear = this.slow <= 0.055 * this.frames && length / this.frames < 0.0186;
    this.resetWindow();
    this.probe = Math.max(0, this.probe - length);
    this.backoff = Math.max(0, this.backoff - length);
    this.locked = capped ? this.locked + 1 : 0;
    if (slow && !capped && !unlocking && this.level < 3) {
      if (this.probe > 0) this.backoff = 26;
      this.level = Math.min(3, this.level + (heavy ? 2 : 1));
      this.recover = this.probe = 0;
      this.cooldown = 1.2;
      return true;
    }
    this.recover = clear || this.locked >= 3 ? this.recover + length : 0;
    if (this.level && !this.backoff && this.recover >= 7) {
      --this.level;
      this.recover = 0;
      this.probe = 5;
      this.cooldown = 1;
      return true;
    }
    return false;
  }

  shadowSize(original: number) {
    if (!this.active) return original;
    const cap = this.software
      ? 1536
      : this.touch
        ? this.ultra
          ? 2048
          : 1536
        : this.ultra
          ? 3072
          : 2048;
    return Math.min(original, cap);
  }

  // Reaproveita o mapa entre quadros. Movimento rápido, novas construções
  // e teletransportes invalidam a sombra mesmo antes do próximo intervalo.
  shadow(
    original: boolean,
    beat: number,
    edits: number,
    playing: boolean,
    dirty: boolean,
    target: { x: number; y: number; z: number },
  ) {
    if (!this.active) return original;
    const moved =
      Math.abs(target.x - this.lightX) +
      Math.abs(target.y - this.lightY) +
      Math.abs(target.z - this.lightZ);
    const period = playing ? 2 : this.level > 1 || this.software ? 4 : 3;
    const refresh =
      dirty || this.edits !== edits || moved > 2.5 || beat - this.lastShadow >= period;
    if (refresh) {
      this.lastShadow = beat;
      this.lightX = target.x;
      this.lightY = target.y;
      this.lightZ = target.z;
      this.edits = edits;
    }
    return refresh;
  }

  get mirrorInterval() {
    return this.active ? (this.level >= 2 ? 86 : this.ultra ? 48 : 64) : 0;
  }
}
