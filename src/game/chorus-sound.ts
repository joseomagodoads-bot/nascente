import { CRY } from "./chorus-voice";
import type { Place } from "./puppets";

/** O microfone virtual acompanha a câmera. O ponto da voz não acompanha o herói. */
export class DistantVoice {
  private track?: Promise<AudioBuffer>;
  private source?: AudioBufferSourceNode;
  private echo?: GainNode;
  private pan?: StereoPannerNode;
  private gain?: GainNode;
  private filter?: BiquadFilterNode;
  private at?: Place;
  private version = 0;
  async play(bus: GainNode | undefined, where: Place, part: number) {
    this.stop();
    if (!bus) return;
    const context = bus.context,
      token = this.version;
    try {
      this.track ??= context.decodeAudioData(
        Uint8Array.from(atob(CRY.split(",")[1]), (c) => c.charCodeAt(0)).buffer,
      );
      const audio = await this.track;
      if (this.version !== token || context.state === "closed") return;
      const source = (this.source = context.createBufferSource());
      source.buffer = audio;
      this.at = { ...where };
      const filter = (this.filter = context.createBiquadFilter());
      filter.type = "lowpass";
      filter.frequency.value = 3900;
      const pan = (this.pan = context.createStereoPanner());
      const gain = (this.gain = context.createGain());
      gain.gain.value = 0.001;
      source.connect(filter).connect(gain).connect(pan).connect(bus);
      const echo = (this.echo = context.createGain());
      echo.gain.value = 0.19;
      const delay = context.createDelay(0.5);
      delay.delayTime.value = 0.275;
      pan.connect(delay).connect(echo).connect(bus);
      source.playbackRate.value = [1, 0.956, 0.92][part] ?? 1;
      source.start(0, part === 2 ? 4.12 : 0, part === 1 ? 4.2 : audio.duration);
    } catch {
      this.track = undefined;
    }
  }
  update(p: Place, yaw: number, paused: boolean) {
    if (!this.at || !this.gain || !this.pan || !this.filter) return;
    const x = this.at.x - p.x,
      z = this.at.z - p.z,
      d = Math.hypot(x, z, this.at.y - p.y);
    const now = this.gain.context.currentTime;
    const side = (Math.cos(yaw) * x - Math.sin(yaw) * z) / Math.max(1, d);
    const back = (Math.sin(yaw) * x + Math.cos(yaw) * z) / Math.max(1, d);
    this.pan.pan.setTargetAtTime(0.96 * side, now, 0.04);
    this.filter.frequency.setTargetAtTime(5500 - 2300 * back, now, 0.07);
    this.gain.gain.setTargetAtTime(paused ? 0 : 0.87 / (1 + 0.031 * d), now, 0.06);
  }
  stop() {
    this.version++;
    this.source?.stop();
    this.source?.disconnect();
    this.gain?.disconnect();
    this.pan?.disconnect();
    this.echo?.disconnect();
    this.source = this.at = this.filter = this.pan = this.gain = this.echo = undefined;
  }
}
