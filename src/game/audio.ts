import type { Matter } from "@/game/blocks";
/** Por material: centro e largura do ruído, duração, nota do corpo e quanto ela soa. */
const GRAIN: Record<Matter, [number, number, number, number, number]> = {
  terra: [520, 0.8, 0.13, 95, 0.07],
  areia: [2600, 0.6, 0.16, 0, 0],
  pedra: [1500, 1.1, 0.1, 190, 0.06],
  madeira: [820, 1.6, 0.11, 240, 0.08],
  folha: [3800, 0.5, 0.14, 0, 0],
  vidro: [5200, 1.4, 0.12, 1900, 0.16],
  metal: [2900, 2.2, 0.09, 880, 0.2],
};

export function createAudio() {
  let ctx: AudioContext | null = null;
  let hiss: AudioBuffer | null = null;
  let falls: GainNode | null = null;

  function noise(c: AudioContext) {
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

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
    signal(kind: "bell" | "hoof" | "howl" | "crack") {
      if (kind === "bell") {
        tone(586, 0.58, "sine", 0.09);
        tone(1181, 0.39, "sine", 0.034);
      } else if (kind === "howl") tone(234, 0.54, "triangle", 0.06, 247);
      else if (kind === "hoof") tone(134, 0.13, "square", 0.038, -74);
      else tone(185, 0.22, "sawtooth", 0.044, -126);
    },
    swing(heavy: boolean) {
      tone(heavy ? 240 : 330, heavy ? 0.16 : 0.1, "sine", 0.03, heavy ? -160 : -200);
    },
    roll() {
      tone(130, 0.18, "sine", 0.05, -70);
    },
    /** Água batendo: chiado que abre e fecha, mais grave quanto maior a queda. */
    splash(power: number) {
      const c = ac();
      if (!c) return;
      const t = c.currentTime;
      const dur = 0.22 + power * 0.22;
      hiss ??= noise(c);
      const s = c.createBufferSource();
      s.buffer = hiss;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.setValueAtTime(2400 - power * 600, t);
      f.frequency.exponentialRampToValueAtTime(420, t + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 + power * 0.05, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f);
      f.connect(g);
      g.connect(c.destination);
      s.start(t);
      s.stop(t + dur);
    },
    /** Cachoeira por perto: chiado contínuo. `near` de 0 a 1. Não abre o som sozinho. */
    falls(near: number) {
      const c = ctx;
      if (!c || c.state !== "running" || (!falls && near <= 0)) return;
      if (!falls) {
        hiss ??= noise(c);
        const s = c.createBufferSource();
        s.buffer = hiss;
        s.loop = true;
        const f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 900;
        falls = c.createGain();
        falls.gain.value = 0;
        s.connect(f);
        f.connect(falls);
        falls.connect(c.destination);
        s.start();
      }
      falls.gain.setTargetAtTime(near * near * 0.07, c.currentTime, 0.25);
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
    alert() {
      tone(620, 0.07, "square", 0.016, 160);
    },
    warn() {
      tone(190, 0.22, "triangle", 0.035, 130);
    },
    shot() {
      tone(520, 0.12, "triangle", 0.022, -260);
    },
    boom(pitch: number) {
      tone(95 * pitch, 0.26, "sine", 0.09, -50);
      tone(60 * pitch, 0.2, "sawtooth", 0.02, -15);
    },
    blink() {
      tone(900, 0.16, "sine", 0.025, -700);
    },
    breath(dur: number) {
      tone(85, dur, "sawtooth", 0.028, 45);
    },
    roar(pitch: number) {
      tone(210 * pitch, 0.75, "sawtooth", 0.05, -120 * pitch);
      tone(138 * pitch, 0.95, "square", 0.028, -70 * pitch);
    },
    stagger() {
      tone(760, 0.3, "triangle", 0.05, -420);
    },
    drum(fast: boolean) {
      tone(fast ? 74 : 62, 0.2, "sine", 0.07, -20);
    },
    triumph() {
      [262, 330, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.5, "triangle", 0.045), i * 170));
    },
    /** Picareta na rocha ou machado no tronco. */
    chip(metal: boolean) {
      tone(metal ? 940 : 190, metal ? 0.07 : 0.09, metal ? "triangle" : "square", 0.035, metal ? -380 : -90);
    },
    /** Bloco batido (`hard` baixo), quebrado ou posto. Cada material tem seu ruído e sua nota. */
    block(what: Matter, hard: number) {
      const c = ac();
      if (!c) return;
      const [pitch, wide, dur, note, ring] = GRAIN[what];
      const t = c.currentTime;
      const long = dur * (0.7 + hard * 0.8);
      const sway = 0.92 + Math.random() * 0.16;
      hiss ??= noise(c);
      const s = c.createBufferSource();
      s.buffer = hiss;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = wide;
      f.frequency.setValueAtTime(pitch * sway, t);
      f.frequency.exponentialRampToValueAtTime(pitch * sway * 0.55, t + long);
      const g = c.createGain();
      g.gain.setValueAtTime(0.05 + hard * 0.09, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      s.connect(f);
      f.connect(g);
      g.connect(c.destination);
      s.start(t, Math.random() * 0.2);
      s.stop(t + long);
      if (note) tone(note * sway, ring * (0.6 + hard), what === "metal" || what === "vidro" ? "triangle" : "sine", 0.018 + hard * 0.02, -note * 0.3);
    },
    /** A ferramenta acabou. */
    snap() {
      tone(1400, 0.05, "square", 0.03, -900);
      tone(240, 0.2, "sawtooth", 0.035, -140);
    },
    portal() {
      tone(110, 0.7, "sine", 0.05, 240);
      tone(330, 0.55, "triangle", 0.02, 330);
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
