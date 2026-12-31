const RATE = 24000;

/** Três falhas breves. O ruído tem semente própria e não altera o sorteio da partida. */
export function makeInterference() {
  const data = new Float32Array(RATE * 0.23);
  let seed = 374191;
  const hiss = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed / 2147483648;
  };
  function pulse(start: number, duration: number, hold: number, level: number) {
    const at = Math.round(RATE * start),
      count = Math.round(RATE * duration);
    let bits = 0,
      body = 0,
      bass = 0;
    for (let i = 0; i < count; i++) {
      // Amostragem em degraus com um resto de chiado de banda larga.
      if (i % hold === 0) bits = Math.round(hiss() * 3) / 3;
      body += (bits * 0.68 + hiss() * 0.32 - body) * 0.72;
      bass += (body - bass) * 0.16;
      const edge = Math.min(1, i / 42, (count - 1 - i) / 140);
      data[at + i] = (body - bass) * edge * level * (1 - (0.66 * i) / count);
    }
  }
  pulse(0, 0.044, 5, 0.126);
  pulse(0.071, 0.022, 3, 0.081);
  pulse(0.164, 0.066, 8, 0.068);
  return data;
}

/** Uma única voz por vez, inclusive quando várias faces falham juntas. */
export function createInterference() {
  let clip: AudioBuffer | undefined;
  let active: AudioBufferSourceNode | undefined;
  function stop() {
    active?.stop();
    active = undefined;
  }
  function play(bus: GainNode, pan: number) {
    if (active) return;
    const ctx = bus.context;
    if (!clip) {
      const data = makeInterference();
      clip = ctx.createBuffer(1, data.length, RATE);
      clip.getChannelData(0).set(data);
    }
    const source = ctx.createBufferSource();
    source.buffer = clip;
    const panner = ctx.createStereoPanner?.();
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(panner).connect(bus);
    } else source.connect(bus);
    source.onended = () => {
      if (active === source) active = undefined;
      source.disconnect();
      panner?.disconnect();
    };
    active = source;
    source.start();
  }
  return { play, stop };
}
