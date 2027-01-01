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
  private staging?: { texture:THREE.DataArrayTexture; index:number; cache?:THREE.WebGLRenderer["properties"] };
  private finish?: () => void;
  ready: Promise<void> = Promise.resolve();

  constructor(aniso: number) {
    this.aniso = aniso;
    this.sampler = { value: detailMap(makeSurfaceField(128), 128, aniso) };
  }
  private cancel() {
    this.staging?.texture.dispose();
    this.staging = undefined;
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
    if (this.pending === target) {
      if (this.staging && this.staging.texture.anisotropy !== Math.min(8, aniso)) {
        this.staging.texture.anisotropy = Math.min(8, aniso);
        this.staging.index = 0;
      }
      return;
    }
    this.cancel();
    if (this.sampler.value.image.width === target || typeof Worker === "undefined") return;
    const accept = (data: Uint8Array<ArrayBuffer>) => {
      const texture = detailMap(data, target, this.aniso);
      if (target >= 1024) {
        this.job?.terminate();
        this.job = undefined;
        this.staging = {texture, index:0};
        return;
      }
      const old = this.sampler.value;
      this.sampler.value = texture;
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
  /** Uma ou duas camadas por quadro. O jogo continua desenhando o mapa
   * anterior até o relevo completo estar disponível, inclusive após restauração. */
  upload(renderer: THREE.WebGLRenderer) {
    const stage = this.staging;
    if (!stage) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost()) return;
    const tex = stage.texture;
    if (renderer.properties !== stage.cache) {
      stage.index = 0;
      stage.cache = renderer.properties;
      tex.clearLayerUpdates();
    }
    const count = tex.image.depth;
    const end = Math.min(count, stage.index + (tex.image.width >= 2048 ? 1 : 2));
    // A opção de mipmaps integra a chave de cache do Three. Mantenha-a
    // estável durante o envio. O callback roda com a textura ainda ligada.
    tex.mipmapsAutoUpdate = false;
    tex.onUpdate = end === count ? () => gl.generateMipmap(gl.TEXTURE_2D_ARRAY) : null;
    for (; stage.index < end; stage.index++) tex.addLayerUpdate(stage.index);
    tex.needsUpdate = true;
    renderer.initTexture(tex);
    if (gl.isContextLost() || end < count) return;
    const old = this.sampler.value;
    this.sampler.value = tex;
    this.staging = undefined;
    old.dispose();
    this.cancel();
  }
  dispose() {
    this.cancel();
    this.sampler.value.dispose();
  }
}
