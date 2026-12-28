export type TempestSound = {
  rain: number; storm: number; blood: number; flash: number; charge: number;
  distance: number; pan: number; roof: boolean; low: boolean;
  event: "" | "roar" | "strike" | "death" | "shot";
};

const seconds = { rain: 3.73, blood: 2.47, charge: 1.09, thunder: 3.68, roar: 2.59, shot: .47 };
type Sound = keyof typeof seconds;
const tau = 2 * Math.PI;
const noise = () => Math.random() * 2 - 1;
const samples = new WeakMap<BaseAudioContext, Partial<Record<Sound, AudioBuffer>>>();

// Um canal por som, sintetizado uma vez quando necessário (~655 KiB ao todo).
// As ressonâncias e as reflexões curtas já ficam na amostra para poupar o celular.
function sample(ctx: BaseAudioContext, key: Sound) {
  let bank = samples.get(ctx);
  if (!bank) samples.set(ctx, bank = {});
  const ready = bank[key];
  if (ready) return ready;
  // Ruído local evita consumir milhares de números aleatórios da partida.
  let seed = key.charCodeAt(0) * 104729;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const rate = key === "rain" || key === "charge" ? 16000 : key === "thunder" || key === "shot" ? 12000 : 8000;
  const reflection = Math.round(rate * .109), distant = Math.round(rate * .209);
  const echo = key === "roar" || key === "shot" || key === "thunder";
  const buffer = ctx.createBuffer(1, Math.round(seconds[key] * rate), rate);
  const data = buffer.getChannelData(0);
  let body = 0, bass = 0, phase = 0, pitch = 0, ring = 0, crack = 0, peak = .001;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate, n = random() * 2 - 1;
    body += (n - body) * .18;
    bass += (body - bass) * .045;
    let value: number;
    switch (key) {
      case "rain":
        // Gotas de tamanhos diferentes sobre o ruído contínuo da água.
        if (random() < .012) {
          pitch = .58 + random() * 1.35;
          ring = .14 + random() * .53;
          phase = 0;
        }
        phase += pitch;
        ring *= .964;
        value = .22 * n + .75 * body + .38 * bass + ring * Math.sin(phase);
        break;
      case "blood": {
        // Pulso duplo, abafado, entre rajadas de vento grave.
        const beat = t % 1.235;
        const second = beat > .256;
        const age = second ? beat - .256 : beat;
        const pulse = Math.min(1, age * 76) * Math.exp(-age * 14);
        value = bass * (.41 + pulse) + pulse * (second ? .5 : .9) *
          Math.sin(tau * (age * (second ? 94 : 72) + .8 * (1 - Math.exp(-age * 70))));
        break;
      }
      case "charge":
        if (random() < .006) crack = random();
        crack *= .94;
        phase += .079 + body * .016;
        value = (n - body) * (.05 + .64 * crack) + Math.sin(phase) * (.12 + body * .26);
        break;
      case "thunder":
        // O estalo percorre o canal do raio, seguido pela cauda subgrave.
        if (i === 0 || t === .049 || t === .184 || t === .53 || t === 1.07) crack = 1 / (1 + t * 8);
        crack *= .996;
        value = (.91 * n + body) * crack +
          (bass * 2.4 + .36 * body) * (1 + .33 * Math.sin(t * 19) + .19 * Math.sin(t * 41)) *
          Math.exp(-t * 1.18);
        break;
      case "roar": {
        // A garganta abre de repente, vibra em dois registros e desce até um rosnado.
        const open = Math.min(1, t * 4.7) * Math.max(0, 1 - t * .4);
        phase += tau / rate * (34 + 67 * open + 6 * Math.sin(t * 33) + bass * 59 + 27 * Math.sin(t * 4) * open);
        const throat = Math.sin(phase) + .45 * Math.sin(phase * .51);
        const rasp = Math.sin(phase * 5.08 + 2.7 * throat) + .72 * Math.sin(phase * 10.7 + body * 2);
        value = ((.47 * throat + .35 * rasp + body * .79) * (.77 + .25 * Math.sin(phase * .47) + .14 * Math.sin(t * 23))
          + bass * .82) * Math.min(1, t * 14) * Math.min(1, open * 2.3);
        break;
      }
      case "shot":
        phase += tau / rate * (76 + 990 * Math.exp(-t * 34));
        value = (.43 * Math.sin(phase) + body + .3 * n) * Math.exp(-t * 12);
        break;
    }
    if (echo) {
      if (i >= reflection) value += .28 * data[i - reflection];
      if (i >= distant) value += .17 * data[i - distant];
    }
    data[i] = value * Math.min(1, i / 24, (data.length - i - 1) / 140);
    peak = Math.max(peak, Math.abs(data[i]));
  }
  for (let i = 0; i < data.length; i++) data[i] /= peak;
  bank[key] = buffer;
  return buffer;
}

function voice(bus: GainNode, key: Sound, loop: boolean, stereo: boolean, delay = 0) {
  const ctx = bus.context, source = ctx.createBufferSource(), gain = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  const panner = stereo && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  source.buffer = sample(ctx, key);
  source.loop = loop;
  tone.type = "lowpass";
  tone.Q.value = -2;
  gain.gain.value = 0;
  source.connect(tone).connect(gain);
  if (panner) gain.connect(panner).connect(bus);
  else gain.connect(bus);
  const start = ctx.currentTime + delay;
  source.start(start, key === "rain" ? Math.random() * 3 : 0);
  let first = true;
  return {
    bus, key, source,
    tune(level: number, hz: number, pitch = 1, pan = 0) {
      const now = ctx.currentTime;
      if (first) {
        tone.frequency.value = hz;
        source.playbackRate.value = pitch;
        if (panner) panner.pan.value = pan;
        if (!loop) gain.gain.value = level;
        first = false;
      } else {
        tone.frequency.setTargetAtTime(hz, now, .09);
        source.playbackRate.setTargetAtTime(pitch, now, .06);
        panner?.pan.setTargetAtTime(pan, now, .05);
      }
      if (loop) gain.gain.setTargetAtTime(level, now, key === "charge" ? .032 : .21);
    },
    fade(fast: boolean) {
      const now = ctx.currentTime;
      const tau = fast ? .009 : .08;
      gain.gain.setTargetAtTime(0, now, tau);
      source.stop(now < start ? now : now + tau * 6);
    },
    release() {
      source.disconnect();
      tone.disconnect();
      gain.disconnect();
      panner?.disconnect();
    },
  };
}

export function createTempestAudio() {
  const playing = new Set<ReturnType<typeof voice>>();
  let flashing = false, next = 0;
  function stop(bus?: GainNode) {
    for (const v of playing) {
      if (bus && bus !== v.bus) continue;
      v.fade(true);
      playing.delete(v);
    }
    next = 0;
  }
  function play(bus: GainNode, key: Sound, loop: boolean, stereo: boolean, delay = 0) {
    const v = voice(bus, key, loop, stereo, delay);
    playing.add(v);
    v.source.onended = () => {
      playing.delete(v);
      v.release();
    };
    return v;
  }
  function layer(bus: GainNode, key: "rain" | "blood" | "charge", power: number, hz: number, pitch = 1, pan = 0, stereo = false) {
    for (const v of playing) {
      if (v.key !== key) continue;
      if (power > .001) v.tune(power, hz, pitch, pan);
      else {
        v.fade(key === "charge");
        playing.delete(v);
      }
      return;
    }
    if (power > .001) play(bus, key, true, stereo).tune(power, hz, pitch, pan);
  }
  function step(ambience: GainNode | undefined, effects: GainNode | undefined, f: TempestSound, dt: number) {
    const flash = f.flash > .01 && !flashing;
    flashing = f.flash > .01;
    const ctx = (ambience ?? effects)?.context;
    if (!ctx || dt <= 0) return stop();
    for (const v of playing) if (v.bus !== ambience && v.bus !== effects) stop(v.bus);
    // Ao morrer, Canglong já teve o corpo retirado da cena.
    const near = f.event === "death" ? .83 : 1 / (1 + f.distance / 105);
    const outside = f.roof ? .38 : 1;
    // Leitura dos controles a 20 Hz. Eventos de um quadro passam sempre.
    if (ctx.currentTime >= next) {
      next = ctx.currentTime + .049;
      if (ambience) {
        layer(ambience, "rain", outside * f.rain * (.20 + .15 * f.storm), f.roof ? 980 : 4700, .95 + .14 * f.storm);
        layer(ambience, "blood", .28 * f.blood, 390);
      }
      if (effects) layer(effects, "charge", .64 * outside * f.charge * near, f.roof ? 770 : 5800,
        .63 + f.charge * 1.44, f.pan, !f.low);
    }
    if (ambience && flash) {
      // Sem dragão, o raio vem de outro ponto da tempestade. O som viaja a 343 m/s.
      const distance = f.distance < 999 ? Math.max(70, f.distance) : 240 + Math.random() * 530;
      play(ambience, "thunder", false, !f.low, distance / 343)
        .tune((.57 + .29 * f.storm + .14 * f.blood) * outside, f.roof ? 450 : 1950, .92 + noise() * .11,
          f.distance < 999 ? f.pan : noise() * .76);
    }
    if (!effects || !f.event) return;
    // Limita disparos superpostos sem cortar o golpe fatal.
    if (f.event === "shot") {
      let shots = 0;
      for (const v of playing) if (v.key === "shot") shots++;
      if (shots < (f.low ? 2 : 4)) play(effects, "shot", false, false).tune(.39, 4900, 1 + noise() * .12);
      return;
    }
    const power = (.32 + .68 * near) * outside;
    const hz = f.roof ? 520 : 1300 + near * 5100;
    if (f.event !== "strike") {
      play(effects, "roar", false, !f.low).tune(.96 * power, hz, f.event === "death" ? .68 : 1 + noise() * .08, f.pan);
    }
    if (f.event !== "roar") {
      const death = f.event === "death";
      play(effects, "thunder", false, !f.low, death ? .35 : 0).tune(power, hz, death ? .82 : 1.47, f.pan);
    }
  }
  return { step, stop };
}
