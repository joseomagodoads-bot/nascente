import type { Matter } from "./blocks";
import { createMixer } from "./sound/mixer";
import { clamp, surfaces, type Cue, type Footing } from "./sound/scene";

// O título, os mundos e a pausa compartilham o contexto autorizado pelo
// primeiro toque. Trocar de partida não interrompe o som nem carrega tudo de novo.
const mixer = createMixer();
const { play, ...controls } = mixer;
const vary = (base = 1) => base * (0.93 + Math.random() * 0.14);
const uiSounds = { click: "click", open: "open", back: "back", confirm: "chime" } as const;

function contact(material: Footing, strength: number, pace = 1) {
  if (material === "agua") {
    play("glug", strength * 0.73, vary(1.54), 0.19);
    return;
  }
  const sample = surfaces[material][0];
  play(sample, strength, vary(pace), 0.11);
  if (sample !== "boot") play("boot", strength * 0.52, vary(0.96), 0.11);
  else play("rustle", strength * 0.32, vary(1.46), 0.11);
}

export const gameAudio = {
  ...controls,
  ui(action: keyof typeof uiSounds) {
    controls.unlock();
    play(uiSounds[action], action === "confirm" ? 0.26 : 0.29);
  },
  step(material: Footing, sprint = false) {
    contact(material, sprint ? 0.26 : 0.18, sprint ? 1.08 : 0.97);
  },
  jump() {
    play("rustle", 0.22, vary(1.14));
  },
  land(material: Footing) {
    play("land", 0.43, vary(0.87));
    contact(material, 0.21);
  },
  roll() {
    play("roll", 0.44, vary(1.13));
  },
  splash(power: number) {
    play("splash", 0.24 + clamp(power) * 0.32, vary(1.35 - 0.5 * clamp(power)), 0.15);
  },
  hit() {
    play("hit", 0.62, vary());
  },
  swing(heavy: boolean) {
    play("swing", heavy ? 0.54 : 0.38, vary(heavy ? 0.7 : 1.2));
    if (heavy) play("rush", 0.19, 1.74, 0.37);
  },
  lock() {
    play("click", 0.32, 1.47);
  },
  hurt() {
    play("thud", 0.66, vary(0.84));
    play("splinter", 0.23, vary(0.86));
  },
  cast(ult: boolean) {
    play("spark", 0.4, vary(1.28));
    play(ult ? "portal" : "rush", ult ? 0.51 : 0.29, ult ? 1.37 : 1.82);
  },
  signal(kind: "bell" | "hoof" | "howl" | "crack") {
    play(kind === "crack" ? "splinter" : kind, 0.42, vary(), 0.19);
  },
  alert() {
    play("growl", 0.3, vary(1.3), 1.1);
  },
  warn() {
    play("parry", 0.38, 0.69, 0.28);
  },
  repeater() {
    play("splinter", .24, vary(1.8), .075);
    play("thud", .32, vary(1.52), .075);
  },
  shellImpact(distance: number) {
    play("blast", .44 / (1 + distance * .025), vary(1.31), .085);
  },
  shot() {
    play("bow", 0.4, vary(1.23), 0.11);
    play("swing", 0.19, vary(1.7), 0.11);
  },
  boom(pitch: number) {
    play("blast", 0.55, vary(pitch), 0.2);
  },
  blink() {
    play("rush", 0.4, 1.8, 0.24);
  },
  breath(dur: number) {
    play("fireball", 0.5, Math.min(1.55, 1.86 / Math.max(0.1, dur)), 0.26);
  },
  roar(pitch: number) {
    play("roar", 0.4, 0.42 + pitch * 0.66, 0.86);
  },
  stagger() {
    play("parry", 0.62, vary(1.06));
  },
  drum(fast: boolean) {
    play("drum", 0.3, fast ? 1.32 : 0.89, 0.2);
  },
  triumph() {
    play("shine", 0.45, 0.88);
    play("bell", 0.3, 1.4);
  },
  die() {
    play("drum", 0.42, 0.64);
    play("rush", 0.39, 0.58);
  },
  level() {
    play("shine", 0.47, 1.19);
  },
  place() {
    play("land", 0.31, vary(1.23));
  },
  chip(metal: boolean) {
    play(metal ? "pick" : "thud", 0.44, vary(1.12));
    if (!metal) play("splinter", 0.19, vary(1.3));
  },
  block(what: Matter, hard: number) {
    const [touch, strike, fracture] = surfaces[what];
    const sample: Cue = hard >= 0.9 ? fracture : hard < 0.4 ? strike : touch;
    play(sample, 0.19 + clamp(hard) * 0.31, vary(hard < 0.4 ? 1.25 : 1));
    if (hard >= 0.9 && what === "metal") play("anvil", 0.32, vary(0.78));
    if (hard >= 0.4 && hard < 0.9) play("land", 0.22, vary(1.08));
  },
  snap() {
    play("splinter", 0.58, vary(0.84));
  },
  portal() {
    play("portal", 0.46, 1, 0.5);
  },
  loot() {
    play("coin", 0.22, vary(1.08), 0.12);
    play("chime", 0.08, 1.7);
  },
  forge() {
    play("anvil", 0.52, vary(0.84));
  },
  deny() {
    play("back", 0.41, 0.56, 0.15);
  },
  consume() {
    play("glug", 0.31, vary(1.23));
    play("chime", 0.16, 1.59);
  },
  talk() {
    play("open", 0.24, 0.92);
  },
  trade() {
    play("coin", 0.38, 1.39);
    play("chime", 0.17, 1.15);
  },
};

export function createAudio() {
  return gameAudio;
}
export type AudioBus = typeof gameAudio;
