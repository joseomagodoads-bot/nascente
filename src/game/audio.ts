export function createAudio() {
  let ctx: AudioContext | null = null;

  function ac(): AudioContext | null {
    try {
      if (!ctx) ctx = new AudioContext();
      if (ctx.state === "suspended") void ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    unlock() {
      ac();
    },
    hit() {
      tone(210, 0.07, "square", 0.035);
    },
    swing(heavy: boolean) {
      tone(heavy ? 240 : 330, heavy ? 0.16 : 0.1, "sine", 0.03, heavy ? -160 : -200);
    },
    roll() {
      tone(130, 0.18, "sine", 0.05, -70);
    },
    lock() {
      tone(660, 0.05, "triangle", 0.03, 180);
    },
    hurt() {
      tone(110, 0.14, "sawtooth", 0.04, -60);
    },
    cast(ult: boolean) {
      tone(ult ? 180 : 320, ult ? 0.28 : 0.12, "triangle", 0.04, ult ? 220 : 80);
    },
    level() {
      tone(392, 0.12, "triangle", 0.04);
      setTimeout(() => tone(523, 0.16, "triangle", 0.04), 90);
    },
    place() {
      tone(480, 0.05, "square", 0.025);
    },
    /** Picareta na rocha ou machado no tronco. */
    chip(metal: boolean) {
      tone(metal ? 940 : 190, metal ? 0.07 : 0.09, metal ? "triangle" : "square", 0.035, metal ? -380 : -90);
    },
    loot() {
      tone(620, 0.07, "triangle", 0.035);
      setTimeout(() => tone(930, 0.1, "triangle", 0.03), 60);
    },
    forge() {
      tone(1250, 0.22, "triangle", 0.04, -300);
    },
    deny() {
      tone(150, 0.1, "square", 0.022, -30);
    },
    die() {
      tone(180, 0.35, "sawtooth", 0.045, -120);
    },
  };
}

export type AudioBus = ReturnType<typeof createAudio>;
