import AtlasThread from "@/game/texture.worker?worker&inline";
import { blockTexturesFromPixels, makeBlockTextures, type BlockPixels, type BlockTextures } from "@/game/textures";

/** O jogo continua usando o atlas leve até ambas as matrizes ficarem prontas.
 * O cancelamento encerra o trabalho ao sair do mundo, mesmo no modo offline. */
export function upgradeBlockTextures(aniso: number, ready: (atlas: BlockTextures) => void, ruins: boolean): () => void {
  let job: Worker | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finished = false;
  const cancel = () => {
    finished = true;
    clearTimeout(timer);
    job?.terminate();
    job = null;
  };
  const fallback = () => {
    if (finished || timer !== undefined) return;
    job?.terminate();
    job = null;
    // Alguns navegadores bloqueiam workers de um arquivo HTML local.
    timer = setTimeout(() => {
      if (finished) return;
      cancel();
      ready(makeBlockTextures(aniso, true, ruins));
    }, 0);
  };
  try {
    const worker = new AtlasThread();
    job = worker;
    worker.onmessage = (e: MessageEvent<BlockPixels>) => {
      if (job !== worker) return;
      cancel();
      ready(blockTexturesFromPixels(aniso, e.data));
    };
    worker.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
    worker.onmessageerror = fallback;
    worker.postMessage(ruins);
  } catch {
    fallback();
  }
  return cancel;
}
