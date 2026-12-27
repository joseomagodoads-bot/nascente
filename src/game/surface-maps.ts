import * as THREE from "three";
import SurfaceThread from "@/game/surface.worker?worker&inline";
import { FIELD_COUNT, makeSurfaceField } from "@/game/surface-field";

function detailMap(pixels: Uint8Array<ArrayBuffer>, side: number, anisotropy: number) {
  const texture = new THREE.DataArrayTexture(pixels, side, side, FIELD_COUNT);
  texture.name = "Valdória • relevo das superfícies";
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(8, anisotropy);
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** O mundo pode abrir antes de a segunda escala ficar pronta. Cada troca
 * cancela a preparação anterior, inclusive ao sair para a tela inicial. */
export class SurfaceMaps {
  readonly sampler: { value: THREE.DataArrayTexture };
  private aniso: number;
  private job?: Worker;
  private pending = 0;
  private finish?: () => void;
  ready: Promise<void> = Promise.resolve();

  constructor(aniso: number) {
    this.aniso = aniso;
    this.sampler = { value: detailMap(makeSurfaceField(128), 128, aniso) };
  }
  private cancel() {
    this.job?.terminate();
    this.job = undefined;
    this.pending = 0;
    this.finish?.();
    this.finish = undefined;
  }
  resize(target: number, aniso = this.aniso) {
    if (aniso !== this.aniso) {
      this.aniso = aniso;
      this.sampler.value.anisotropy = Math.min(8, aniso);
      this.sampler.value.needsUpdate = true;
    }
    if (this.pending === target) return;
    this.cancel();
    if (this.sampler.value.image.width === target || typeof Worker === "undefined") return;
    const accept = (data: Uint8Array<ArrayBuffer>) => {
      const old = this.sampler.value;
      this.sampler.value = detailMap(data, target, this.aniso);
      old.dispose();
      this.cancel();
    };
    try {
      const worker = this.job = new SurfaceThread();
      this.ready = new Promise<void>(resolve => { this.finish = resolve; });
      this.pending = target;
      worker.onmessage = (e: MessageEvent<Uint8Array<ArrayBuffer>>) => {
        if (this.job === worker) accept(e.data);
      };
      worker.onerror = e => {
        if (this.job === worker) {
          e.preventDefault();
          this.cancel();
        }
      };
      worker.onmessageerror = () => { if (this.job === worker) this.cancel(); };
      worker.postMessage(target);
    } catch {
      // O mapa base segue ativo em navegadores que bloqueiam workers inline.
      this.cancel();
    }
  }
  dispose() {
    this.cancel();
    this.sampler.value.dispose();
  }
}
