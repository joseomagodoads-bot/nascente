import test from "node:test";
import assert from "node:assert/strict";
import { createTempestAudio, type TempestSound } from "./tempest-audio.ts";

function device() {
  const sound = createTempestAudio();
  const f: TempestSound = { rain: 0, storm: 0, blood: 0, flash: 0, charge: 0,
    distance: 999, pan: 0, roof: false, low: false, event: "" };
  const node = () => ({
    released: false,
    connect<T>(dest: T) { return dest; },
    disconnect() { this.released = true; },
  });
  const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; } });
  function source() {
    return {
      ...node(), loop: false, playbackRate: param(), buffer: null,
      begin: Infinity, end: Infinity, onended: () => {},
      start(at: number) { this.begin = at; },
      stop(at: number) { this.end = at; },
    };
  }
  const voices: ReturnType<typeof source>[] = [];
  const levels: ReturnType<typeof param>[] = [], pans: typeof levels = [], tones: typeof levels = [];
  const samples: Float32Array[] = [];
  const ctx = {
    currentTime: 0,
    createGain() { const gain = param(); levels.push(gain); return { ...node(), gain }; },
    createStereoPanner() { const pan = param(); pans.push(pan); return { ...node(), pan }; },
    createBiquadFilter() {
      const frequency = param();
      tones.push(frequency);
      return { ...node(), frequency, Q: param() };
    },
    createBufferSource() {
      const v = source();
      voices.push(v);
      return v;
    },
    createBuffer(_: number, size: number) {
      const data = new Float32Array(size);
      samples.push(data);
      return { getChannelData: () => data };
    },
  };
  const ambience = { context: ctx } as unknown as GainNode;
  const effects = { context: ctx } as unknown as GainNode;
  function tick(now: number, dt = 1 / 30, ambient = true, fx = true) {
    ctx.currentTime = now;
    sound.step(ambient ? ambience : undefined, fx ? effects : undefined, f, dt);
    f.event = "";
  }
  return { sound, f, voices, levels, tones, pans, samples, tick, ambience, effects };
}

test("tempo seco não aloca som, o telhado abafa a chuva e a lua tem pulso próprio", () => {
  const { f, tick, voices, samples, levels, tones } = device();
  tick(0);
  assert.equal(samples.length, 0);
  f.rain = 1;
  tick(1);
  const rain = levels[0].value, hz = tones[0].value;
  f.storm = 1;
  tick(2);
  assert.ok(levels[0].value > rain);
  f.roof = true;
  f.blood = 1;
  tick(3);
  assert.ok(levels[0].value < rain && tones[0].value < hz);
  assert.equal(voices.length, 2);
  assert.ok(voices.every(v => v.loop));
  f.rain = 0;
  tick(4);
  assert.ok(voices[0].end < 5 && voices[1].end === Infinity);
  f.blood = 0;
  tick(5);
  assert.ok(voices[1].end < 6);
  f.rain = 1;
  tick(7);
  assert.equal(voices[2].buffer, voices[0].buffer);
  assert.equal(samples.length, 2);
});

test("cada relâmpago agenda um trovão e a pausa cancela até o som que ainda não chegou", () => {
  const { f, voices, tick, levels, pans } = device();
  Object.assign(f, { flash: 1, distance: 343, storm: 1, pan: -.9 });
  tick(0);
  assert.equal(voices[0].begin, 1);
  assert.equal(pans[0].value, -.9);
  const regular = levels[0].value;
  f.flash = .4;
  tick(.2);
  assert.equal(voices.length, 1);
  tick(.3, 0);
  assert.ok(voices[0].end < voices[0].begin);
  tick(.35);
  assert.equal(voices.length, 1);
  f.flash = 0;
  tick(.5);
  f.flash = 1;
  f.blood = 1;
  tick(6);
  assert.equal(voices.length, 3);
  assert.equal(voices[2].begin, 7);
  assert.ok(levels[2].value > regular);
  tick(6.1, 1 / 30, false);
  tick(6.15);
  assert.equal(voices.filter(v => !v.loop).length, 2);
});

test("o canal de efeitos acompanha a carga, a direção e a distância sem cortar o ambiente", () => {
  const { f, tick, voices, levels, pans, sound, effects } = device();
  Object.assign(f, { rain: 1, charge: .2, pan: .7, distance: 100 });
  tick(0);
  const initial = levels[1].value, speed = voices[1].playbackRate.value;
  assert.equal(pans[0].value, .7);
  f.charge = .9;
  f.pan = -.55;
  tick(.3);
  assert.ok(levels[1].value > initial && voices[1].playbackRate.value > speed);
  assert.equal(pans[0].value, -.55);
  const far = levels[1].value;
  f.distance = 25;
  tick(.6);
  assert.ok(levels[1].value > far);
  f.event = "strike";
  f.charge = 0;
  tick(.7);
  assert.equal(voices[2].begin, .7);
  assert.ok(voices[1].end < .8);
  sound.stop(effects);
  assert.ok(voices[2].end < .8 && voices[0].end === Infinity);
  tick(.9, 1 / 30, false, false);
  assert.ok(voices.every(v => v.end < 1));
  for (const v of voices) v.onended();
  assert.ok(voices.every(v => v.released));
});

test("no modo leve os tiros são limitados sem suprimir o último rugido e a descarga final", () => {
  const { f, voices, pans, samples, levels, tick } = device();
  f.low = true;
  f.event = "roar";
  f.distance = 40;
  tick(0);
  for (let i = 1; i <= 10; i++) {
    f.event = "shot";
    tick(i * .01);
  }
  assert.equal(voices.length, 3);
  voices[1].onended();
  f.event = "shot";
  tick(.2);
  assert.equal(voices.length, 4);
  f.event = "death";
  f.distance = 999;
  tick(.21);
  assert.equal(voices.length, 6);
  assert.equal(voices[4].buffer, voices[0].buffer);
  assert.ok(voices[4].playbackRate.value < voices[0].playbackRate.value);
  assert.ok(levels[4].value > .7 && voices[5].begin > voices[4].begin);
  assert.equal(pans.length, 0);
  assert.equal(samples.length, 3);
  for (const data of samples) {
    assert.ok(data.every(v => Math.abs(v) <= 1.001));
    assert.ok(data.some(v => Math.abs(v) > .8));
    assert.equal(Math.abs(data[0]) + Math.abs(data[data.length - 1]), 0);
  }
});
