import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";

// Mesmo formato de dados do build offline. O dispositivo simulado permite
// testar interrupções do áudio sem depender da placa de som do computador.
registerHooks({
  resolve(spec, context, next) {
    if (spec === "./cues" || spec === "./scene") return next(spec + ".ts", context);
    if (!spec.endsWith(".mp3?url&inline")) return next(spec, context);
    const data = readFileSync(new URL(spec, context.parentURL), "base64");
    return { shortCircuit: true, url: "data:text/javascript,export default 'data:audio/mpeg;base64," + data + "'" };
  },
});
const { createMixer } = await import("./sound/mixer.ts");

test("som no primeiro toque, silêncio, retomada da aba e troca do contexto fechado", async () => {
  const previous = ["window", "document", "AudioContext"].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const);
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  const contexts: Device[] = [];
  let decoded = 0;
  let failNext = false;
  let played = 0;
  let loops = 0;
  const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; } });
  class AudioNodeStub {
    connect<T>(to: T) { return to; }
    disconnect() {}
  }
  class Device {
    state = "suspended";
    currentTime = 1;
    destination = new AudioNodeStub();
    constructor() { contexts.push(this); }
    async resume() { this.state = "running"; }
    async suspend() { this.state = "suspended"; }
    createGain() { return Object.assign(new AudioNodeStub(), { gain: param() }); }
    createDynamicsCompressor() {
      return Object.assign(new AudioNodeStub(), { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
    }
    async decodeAudioData(bytes: ArrayBuffer) {
      assert.ok(bytes.byteLength > 0);
      decoded++;
      if (failNext) {
        failNext = false;
        throw new Error("Interrupção do decodificador");
      }
      return {};
    }
    createBufferSource() {
      return Object.assign(new AudioNodeStub(), {
        playbackRate: param(), loop: false,
        start() { if (this.loop) loops++; else played++; },
        stop() {},
      });
    }
  }
  try {
    Object.assign(globalThis, { window: win, document: doc, AudioContext: Device });
    const mix = createMixer();
    assert.equal(contexts.length, 0);
    mix.unlock();
    mix.play("pick", 1);
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.ok(mix.effectsReady());
    assert.deepEqual([contexts.length, decoded, played, loops], [1, 3, 1, 3]);
    mix.mix({ muted: true, effects: 1, music: 1, ambience: 1 });
    mix.play("coin", 1);
    assert.equal(played, 1);
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(contexts[0].state, "suspended");
    doc.hidden = false;
    win.dispatchEvent(new Event("pageshow"));
    assert.ok(mix.effectsReady());
    contexts[0].state = "closed";
    mix.unlock();
    mix.mix({ muted: false, effects: 1, music: 1, ambience: 1 });
    mix.play("pick", 1);
    assert.deepEqual([contexts.length, decoded, played, loops], [2, 3, 2, 6]);

    // Um único canal falhou e o contexto continua aberto. Dois toques rápidos
    // não devem duplicar a decodificação nem reiniciar a música e a ambiência.
    const retry = createMixer();
    failNext = true;
    retry.unlock();
    retry.play("pick", 1);
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(retry.effectsReady(), false);
    assert.deepEqual([decoded, played, loops], [6, 2, 9]);
    retry.unlock();
    retry.unlock();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(retry.effectsReady(), true);
    assert.deepEqual([decoded, played, loops], [7, 3, 9]);
  } finally {
    for (const [key, desc] of previous) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
