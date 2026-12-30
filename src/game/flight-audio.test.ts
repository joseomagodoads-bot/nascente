import test from "node:test";
import assert from "node:assert/strict";
import { Flight } from "./flight.ts";
import { createFlightAudio } from "./flight-audio.ts";

function device() {
  const count = { loops: 0, stops: 0, noise: 0, pulses: 0, air: 0, whistle: 0, pan: 0 };
  const pitches: number[] = [];
  const node = { connect<T>(to: T) { return to; }, disconnect() {} };
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
    setTargetAtTime(n: number) { this.value = n; },
  });
  let gains = 0;
  const ctx = {
    currentTime: 0,
    createGain() {
      const i = gains++, gain = param();
      gain.setTargetAtTime = (v: number) => {
        if (i === 1) count.air = v;
        if (i === 2) count.whistle = v;
      };
      return { ...node, gain };
    },
    createBuffer(_: number, n: number) {
      count.noise++;
      return { getChannelData: () => new Float32Array(n) };
    },
    createBiquadFilter() { return { ...node, frequency: param(), Q: param() }; },
    createStereoPanner() {
      return { ...node, pan: { setTargetAtTime(n: number) { count.pan = n; } } };
    },
    createBufferSource() {
      return {
        ...node, loop: false, buffer: null,
        start() { if (this.loop) count.loops++; },
        stop() { if (this.loop) count.stops++; },
      };
    },
    createOscillator() {
      const frequency = { ...param(), setValueAtTime(n: number) { pitches.push(n); } };
      return { ...node, frequency, start() { count.pulses++; }, stop() {} };
    },
  };
  const bus = { context: ctx } as unknown as GainNode;
  const audio = createFlightAudio();
  const fly = new Flight();
  function tick(t: number, frame = 1 / 30, muted = false) {
    ctx.currentTime = t;
    audio.step(muted ? undefined : bus, fly.frame, frame, t);
    fly.consumed();
  }
  return { count, tick, fly, audio, pitches };
}

test("voo no celular reutiliza o ruído, solta o vento ao pausar e não repete impactos", () => {
  const { count, tick, fly, audio } = device();
  tick(0);
  assert.equal(count.noise, 0);
  fly.takeoff();
  fly.frame.low = true;
  tick(.1);
  assert.equal(count.loops, 2);
  assert.equal(count.pulses, 1);
  Object.assign(fly.frame, { speed: 35, boost: .9, stage: 1, boom: 1 });
  for (let i = 2; i <= 40; i++) tick(i * .1);
  assert.equal(count.pulses, 2);
  tick(4.1, 0);
  assert.equal(count.stops, 2);
  tick(4.2);
  assert.equal(count.pulses, 2);
  tick(4.3, .1, true);
  assert.equal(count.stops, 4);
  tick(4.4);
  assert.equal(count.noise, 1);
  fly.land(-48);
  tick(4.5);
  tick(4.6);
  assert.equal(count.pulses, 3);
  assert.equal(count.stops, count.loops);
  audio.stop();
});

test("o vento acompanha velocidade, altitude, curva e mergulho", () => {
  const { count, tick, fly, audio } = device();
  fly.takeoff();
  tick(0);
  const hover = count.air;
  Object.assign(fly.frame, { speed: 34, boost: 1, bank: -.8 });
  tick(.6);
  const rush = count.air;
  assert.ok(rush > hover * 8 && count.pan < 0);
  fly.frame.altitude = 1;
  tick(.9);
  assert.ok(count.air < rush * .3);
  assert.equal(count.whistle, 0);
  Object.assign(fly.frame, { altitude: .1, dive: .8, bank: .6 });
  tick(1.1);
  assert.ok(count.whistle > .25 && count.pan > 0);
  audio.stop();
  assert.equal(count.stops, count.loops);
});

test("cada aceleração emite um único estrondo distinto, sem repetir na velocidade máxima", () => {
  for (const low of [true, false]) {
    const { count, tick, fly, audio, pitches } = device();
    fly.takeoff();
    fly.frame.low = low;
    tick(0);
    for (let i = 1; i <= 240; i++) {
      fly.steer(1/60, 1, 0, false, false, false, 410);
      fly.motion(1/60, fly.horizontal, 0, 0, 0, 410);
      tick(i/60);
    }
    // A abertura das asas usa o primeiro grave. Os três seguintes
    // aprofundam a pressão nas mesmas transições da simulação.
    assert.deepEqual(pitches, [155, 199, 166, 131]);
    const high = count.air;
    assert.ok(high > 0 && count.whistle > 0);
    fly.steer(.1, 0, 0, false, false, false, 410);
    fly.motion(.1, 0, 0, 0, 0, 410);
    tick(4.1);
    assert.equal(count.pulses, 4);
    assert.ok(count.air < high * .25);
    assert.equal(count.whistle, 0);
    fly.motion(.3, 0, -241, 0, 0, 305);
    tick(4.4);
    assert.ok(count.whistle >= .5 && count.air > 2 * high);
    assert.equal(count.noise, 1);
    audio.stop();
    assert.equal(count.stops, count.loops);
  }
});
