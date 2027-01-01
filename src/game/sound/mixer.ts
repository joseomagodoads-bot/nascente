import { createFlightAudio } from "../flight-audio.ts";
import { createTempestAudio, type TempestSound } from "../tempest-audio.ts";
import { createInterference } from "./interference.ts";
import type { FlightFrame } from "../flight";
import effectsFile from "./effects.mp3?url&inline";
import ambienceFile from "./ambience.mp3?url&inline";
import musicFile from "./valdoria.mp3?url&inline";
import { CUES } from "./cues";
import { clamp, loops, menuLevels, soundscape } from "./scene";
import type { Cue, Layer, Levels, Mix } from "./scene";
import type { BiomeId } from "../content";

type Loop = { gain: GainNode; source: AudioBufferSourceNode; level: number };
type Bank = "effects" | "ambience" | "music";
type Graph = Record<Bank, GainNode> & { ctx: AudioContext; master: GainNode };
const channels: Bank[] = ["effects", "ambience", "music"];

// Os MP3 embutidos funcionam no HTML offline e no aplicativo de computador,
// inclusive quando o navegador não permite fetch() em endereços file:.
async function decode(ctx: AudioContext, url: string) {
  const raw = atob(url.slice(url.indexOf(",") + 1));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return ctx.decodeAudioData(bytes.buffer);
}

function connect(ctx: AudioContext): Graph {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 8;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.19;
  master.connect(limiter).connect(ctx.destination);
  function channel() {
    const node = ctx.createGain();
    node.connect(master);
    return node;
  }
  return { ctx, master, effects: channel(), ambience: channel(), music: channel() };
}

export function createMixer() {
  let graph: Graph | undefined;
  const wingAudio = createFlightAudio();
  const tempestAudio = createTempestAudio();
  const staticAudio = createInterference();
  let sheltered = false;
  let mix: Mix = { effects: 0.85, ambience: 0.62, music: 0.5, muted: false };
  let levels = menuLevels;
  const buffers: Partial<Record<Bank, AudioBuffer>> = {};
  const playing = new Map<Layer, Loop>();
  const last = new Map<Cue, number>();
  let voices = 0;
  let pending: (() => void) | undefined;
  let nextUpdate = 0;
  let falls = 0;

  function volumes() {
    if (!graph) return;
    const now = graph.ctx.currentTime;
    for (const channel of channels)
      graph[channel].gain.setTargetAtTime(clamp(mix[channel]), now, 0.012);
    graph.master.gain.setTargetAtTime(mix.muted ? 0 : 0.87, now, 0.012);
  }

  function blend(next: Levels) {
    levels = next;
    if (!graph) return;
    const { ctx } = graph;
    const now = ctx.currentTime;
    for (const [name, track] of playing) {
      if (next[name]) continue;
      // Deixa a gravação anterior sumir suavemente antes de soltar os nós.
      track.gain.gain.setTargetAtTime(0, now, 0.24);
      track.source.stop(now + 1.6);
      playing.delete(name);
    }
    for (const name of Object.keys(next) as Layer[]) {
      const level = next[name];
      if (!level) continue;
      let track = playing.get(name);
      if (!track) {
        const bus = name === "theme" ? "music" : "ambience";
        const buffer = buffers[bus];
        if (!buffer) continue;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const [index, speed] = name === "theme" ? [0, 1] : loops[name];
        source.buffer = buffer;
        source.playbackRate.value = speed;
        source.loop = true;
        // Cada pista contém cópias de 100 ms das pontas para proteger a emenda.
        source.loopStart = index * 7.7 + 0.1;
        source.loopEnd = source.loopStart + (name === "theme" ? 52.5 : 7.5);
        gain.gain.value = 0;
        source.connect(gain).connect(graph[bus]);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        source.start(now, source.loopStart);
        track = { gain, source, level: 0 };
        playing.set(name, track);
      }
      if (Math.abs(track.level - level) < 0.003) continue;
      track.level = level;
      track.gain.gain.setTargetAtTime(level, now, name === "theme" ? 0.55 : 0.25);
    }
  }

  function visibility() {
    if (!graph) return;
    const { ctx } = graph;
    if (ctx.state === "closed") return;
    if (document.hidden) {
      wingAudio.stop();
      tempestAudio.stop();
      staticAudio.stop();
      void ctx.suspend().catch(() => {});
    }
    else if (ctx.state !== "running") void ctx.resume().catch(() => {});
  }

  const loading = new Map<Bank, AudioContext>();
  async function load(ctx: AudioContext, bank: Bank, url: string) {
    if (buffers[bank] || loading.get(bank) === ctx) return;
    loading.set(bank, ctx);
    try {
      const decoded = await decode(ctx, url);
      if (ctx !== graph?.ctx || ctx.state === "closed") return;
      buffers[bank] = decoded;
      if (bank === "effects") {
        pending?.();
        pending = undefined;
      } else blend(levels);
    } catch {
      // Falha transitória: o próximo gesto tenta somente o canal que faltou.
    } finally {
      if (loading.get(bank) === ctx) loading.delete(bank);
    }
  }

  function ensureBuffers(ctx: AudioContext) {
    if (!buffers.effects) void load(ctx, "effects", effectsFile);
    if (!buffers.ambience) void load(ctx, "ambience", ambienceFile);
    if (!buffers.music) void load(ctx, "music", musicFile);
  }

  // A ativação precisa acontecer dentro do toque/tecla, antes de qualquer await.
  function unlock() {
    if (typeof window === "undefined" || document.hidden) return;
    if (graph?.ctx.state === "closed") {
      tempestAudio.stop();
      staticAudio.stop();
      graph = undefined;
      playing.clear();
      last.clear();
      voices = 0;
      pending = undefined;
    }
    if (graph) {
      if (graph.ctx.state !== "running") visibility();
      ensureBuffers(graph.ctx);
      return;
    }
    try {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      graph = connect(ctx);
      void ctx.resume().catch(() => {});
      volumes();
      document.addEventListener("visibilitychange", visibility);
      window.addEventListener("pageshow", visibility);
      // Reaproveita os áudios já decodificados ao retomar a sessão no celular.
      ensureBuffers(ctx);
      blend(levels);
    } catch {
      // Web Audio pode estar bloqueado pelo aparelho.
    }
  }

  function play(cue: Cue, volume: number, pitch = 1, gap = 0.055) {
    if (!graph || graph.ctx.state === "closed" || mix.muted || mix.effects === 0 || document.hidden || voices >= 18) return;
    const buffer = buffers.effects;
    if (!buffer) {
      const when = performance.now();
      pending = () => {
        if (performance.now() - when < 650) play(cue, volume, pitch, gap);
      };
      return;
    }
    const { ctx } = graph;
    const now = ctx.currentTime;
    if (now - (last.get(cue) ?? -Infinity) < gap) return;
    last.set(cue, now);
    const [start, duration] = CUES[cue];
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = Math.min(2, Math.max(0.45, pitch));
    gain.gain.value = clamp(volume);
    source.connect(gain).connect(graph.effects);
    source.onended = () => {
      if (graph?.ctx === ctx) voices--;
      source.disconnect();
      gain.disconnect();
    };
    voices++;
    source.start(now, start, duration);
    return () => {
      const t = ctx.currentTime;
      gain.gain.setTargetAtTime(0, t, 0.013);
      source.stop(t + 0.07);
    };
  }

  return {
    unlock,
    effectBus: () => graph?.effects,
    play,
    interference(pan: number) {
      if (graph?.ctx.state === "running" && !sheltered && !mix.muted && mix.effects > 0 && !document.hidden && voices < 18)
        staticAudio.play(graph.effects, pan);
    },
    flight(frame: FlightFrame, dt: number, worldTime?: number) {
      const bus = graph?.ctx.state === "running" && !mix.muted && mix.effects > 0 && !document.hidden
        ? graph.effects : undefined;
      wingAudio.step(bus, frame, dt, worldTime);
    },
    tempest(frame: TempestSound, dt: number) {
      const active = graph?.ctx.state === "running" && !mix.muted && !document.hidden && !sheltered;
      tempestAudio.step(active && mix.ambience > 0 ? graph?.ambience : undefined,
        active && mix.effects > 0 ? graph?.effects : undefined, frame, dt);
    },
    // Keep the game mixer and the player's volume controls for cutscenes.
    cinematic() {
      wingAudio.stop();
      tempestAudio.stop();
      nextUpdate = 0;
      blend({});
      return play;
    },
    effectsReady() {
      return graph?.ctx.state === "running" && !!buffers.effects;
    },
    mix(values: Mix) {
      mix = {
        effects: values.effects,
        music: values.music,
        ambience: values.ambience,
        muted: values.muted,
      };
      if (mix.muted || mix.effects <= 0) {
        wingAudio.stop();
        staticAudio.stop();
      }
      if (mix.muted) tempestAudio.stop();
      else if (graph) {
        if (mix.effects <= 0) tempestAudio.stop(graph.effects);
        if (mix.ambience <= 0) tempestAudio.stop(graph.ambience);
      }
      volumes();
    },
    menu() {
      wingAudio.stop();
      tempestAudio.stop();
      staticAudio.stop();
      sheltered = false;
      falls = 0;
      nextUpdate = 0;
      blend(menuLevels);
    },
    falls(near: number) {
      falls = near;
    },
    scene(
      biome: BiomeId,
      hour: number,
      depth: number,
      submerged: boolean,
      paused: boolean,
      fireNear = 0,
    ) {
      sheltered = paused || submerged;
      if (sheltered) {
        wingAudio.stop();
        tempestAudio.stop();
        staticAudio.stop();
      }
      const now = performance.now();
      if (now < nextUpdate) return;
      nextUpdate = now + 110;
      blend(soundscape(biome, hour, depth, submerged, paused, fireNear, falls));
    },
  };
}
