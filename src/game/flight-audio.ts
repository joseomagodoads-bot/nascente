import type { FlightFrame } from "./flight";

// O vento e os golpes de ar vêm de um único banco de ruído, criado no
// primeiro voo. Cada golpe usa uma janela diferente do banco, sem downloads.
const noise = new WeakMap<BaseAudioContext, AudioBuffer>();
function air(ctx: BaseAudioContext) {
  let buffer = noise.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, 71603, 22050);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.set(ctx, buffer);
  }
  return buffer;
}

function wind(ctx: BaseAudioContext, out: AudioNode, hz: number, q: number, ended: () => void) {
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  filter.type = "bandpass";
  filter.frequency.value = hz;
  filter.Q.value = q;
  gain.gain.value = 0;
  source.buffer = air(ctx);
  source.loop = true;
  source.connect(filter).connect(gain).connect(out);
  source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); ended(); };
  source.start(ctx.currentTime, Math.random() * 2);
  return { source, hz: filter.frequency, volume: gain.gain };
}

function start(bus: GainNode, low: boolean) {
  const ctx = bus.context;
  const master = ctx.createGain();
  const pan = !low && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) master.connect(pan).connect(bus);
  else master.connect(bus);
  const voices = new Set<AudioScheduledSourceNode>();
  let tracks = low ? 2 : 3;
  function release() {
    if (!tracks && !voices.size) {
      master.disconnect();
      pan?.disconnect();
    }
  }
  function ended() { tracks--; release(); }
  const stream = wind(ctx, master, 330, .84, ended);
  const whistle = wind(ctx, master, 1250, 46, ended);
  const turbulence = low ? null : wind(ctx, master, 185, 1.8, ended);
  let next = 0;

  // As penas abrem em cascata, com um segundo deslocamento de ar curto.
  function burst(delay: number, rise: number, tail: number, from: number, to: number, power: number, bass = false) {
    const at = ctx.currentTime + delay;
    const src = bass ? ctx.createOscillator() : ctx.createBufferSource();
    const band = ctx.createBiquadFilter(), gain = ctx.createGain();
    band.type = "bandpass";
    band.Q.value = bass ? .35 : .9;
    if ("buffer" in src) {
      src.buffer = air(ctx);
      src.start(at, Math.random() * 1.5);
    } else {
      src.frequency.setValueAtTime(from, at);
      src.frequency.exponentialRampToValueAtTime(to, at + rise + tail * .29);
      src.start(at);
    }
    band.frequency.setValueAtTime(from, at);
    band.frequency.exponentialRampToValueAtTime(to, at + rise + tail * .29);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(power, at + rise);
    gain.gain.exponentialRampToValueAtTime(.0001, at + rise + tail);
    src.connect(band).connect(gain).connect(master);
    voices.add(src);
    src.onended = () => { voices.delete(src); src.disconnect(); band.disconnect(); gain.disconnect(); release(); };
    src.stop(at + rise + tail + .005);
  }
  function flap(strength: number, opening: boolean) {
    const pitch = .93 + .14 * Math.random();
    burst(0, opening ? .025 : .081, .46, 800 * pitch, 125, .49 * strength);
    burst(.022, .086, .31, 1900, 470 * pitch, .095 * strength);
    if (opening || !low) burst(.112, .012, .25, 3500 * pitch, 640, .087 * strength);
    if (opening) burst(.013, .016, .41, 155, 55, .21, true);
  }
  function shock(strength: number, ground: boolean) {
    burst(0, .005, .28, ground ? 1300 : 2800, 230, strength * .52);
    burst(.018, .026, 1.45, 370, 83, strength * .91);
    burst(.011, .009, .82, 166, 42, strength * .49, true);
    if (!low) burst(.152, .031, .89, 930, 93, strength * .43);
  }
  function quiet() {
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(0, now, .009);
    for (const voice of voices) voice.stop(now + .06);
  }
  return {
    bus, flap, shock, quiet,
    steer(f: FlightFrame, t: number) {
      const now = ctx.currentTime;
      // O Web Audio interpola os controles entre estes pontos a 20 Hz.
      if (next > now) return;
      next = now + .049;
      const speed = Math.min(1, f.speed / 36);
      const flow = (.014 + .214 * speed + .039 * f.boost) * (1 - .8 * f.altitude);
      stream.volume.setTargetAtTime(flow * (1 + .107 * Math.sin(t * 5.2) + .079 * Math.sin(t * 13.7)), now, .085);
      stream.hz.setTargetAtTime((275 + 628 * speed + 246 * f.dive + 84 * Math.sin(t * 6.5)) * (1 - .65 * f.altitude), now, .107);
      whistle.hz.setTargetAtTime(610 + 490 * speed + 1034 * f.dive, now, .073);
      whistle.volume.setTargetAtTime(.73 * f.dive * (1 - f.altitude), now, .092);
      if (turbulence) {
        turbulence.volume.setTargetAtTime(flow * (1.69 + .54 * Math.sin(t * 17.4)), now, .036);
        turbulence.hz.setTargetAtTime(92 + 129 * speed + Math.sin(t * 4.16) * 49, now, .052);
      }
      pan?.pan.setTargetAtTime(.38 * f.bank, now, .08);
    },
    close(impact = 0) {
      if (impact) shock(impact, true);
      const now = ctx.currentTime;
      for (const track of [stream, whistle, turbulence]) {
        if (!track) continue;
        track.volume.setTargetAtTime(0, now, .016);
        track.source.stop(now + .11);
      }
      if (!impact) quiet();
      // A cauda termina por conta própria e desconecta seus nós em onended.
    },
  };
}

/** O relógio é o da animação. A queda da asa começa em 1,9 radianos. */
export function createFlightAudio() {
  let sound: ReturnType<typeof start> | undefined;
  let tail: (() => void) | undefined;
  let cycle = 0, sonic = false, elapsed = 0;
  let lastFlap = -1, lastShock = -1;
  function stop() {
    sound?.close();
    tail?.();
    tail = sound = undefined;
  }
  function step(bus: GainNode | undefined, f: FlightFrame, dt: number, worldTime?: number) {
    if (!bus || dt <= 0 || (sound && sound.bus !== bus)) stop();
    if (!bus || dt <= 0) return;
    if (!f.active) {
      if (sound) {
        sound.close(f.land ? .22 + .78 * f.impact : 0);
        if (f.land) tail = sound.quiet;
      }
      sound = undefined;
      return;
    }
    elapsed = worldTime ?? elapsed + dt;
    const beat = Math.floor((elapsed * 4.8 - 1.9) / (2 * Math.PI));
    const airPressure = 1 - .78 * f.altitude;
    if (!sound) {
      tail?.();
      tail = undefined;
      sound = start(bus, f.low);
      cycle = beat;
      sonic = !f.launch && f.boost > .62;
      lastFlap = elapsed;
      lastShock = elapsed - 1;
    }
    if (f.launch) {
      sound.flap(1.22 * airPressure, true);
      lastFlap = elapsed;
    } else if (cycle !== beat && elapsed - lastFlap > .24) {
      sound.flap(airPressure * Math.max(.1, 1 - .65 * f.boost - .26 * f.dive), false);
      lastFlap = elapsed;
    }
    cycle = beat;
    if (f.boost > .62 && !sonic) {
      sonic = true;
      if (elapsed - lastShock > .65) {
        sound.shock(.97 * airPressure, false);
        lastShock = elapsed;
      }
    } else if (f.boost < .28) sonic = false;
    sound.steer(f, elapsed);
  }
  return { stop, step };
}
