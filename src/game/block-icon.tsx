import { DEFS, PLACED } from "@/game/blocks";
import { BLOCKS, WATER_BLOCK } from "@/game/content";
import { MASKED, TEX_SIZE } from "@/game/textures";

/** Cubinho desenhado com a mesma textura do mundo, para a barra de blocos e a mochila. */
const SIDE = 32;
let pixels: Uint8Array | null = null;
const made = new Map<number, string>();

/** O motor entrega as texturas assim que termina de pintar. */
export function bindBlockPixels(p: Uint8Array) {
  if (pixels === p) return;
  pixels = p;
  made.clear();
}

function face(i: number, side: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = SIDE;
  const g = c.getContext("2d")!;
  if (i === WATER_BLOCK) {
    g.fillStyle = "#3f9fc4";
    g.fillRect(0, 0, SIDE, SIDE);
    g.fillStyle = "rgba(215,244,250,.45)";
    for (const [x, y, w] of [[3, 7, 11], [17, 13, 10], [6, 21, 8], [19, 26, 9]]) g.fillRect(x, y, w, 2);
    return c;
  }
  const def = DEFS[PLACED[i]];
  const layer = side ? def.side : def.top;
  const tint = def.tint === "biome" ? [0.36, 0.62, 0.22] : def.tint;
  const masked = MASKED.includes(layer);
  const img = g.createImageData(SIDE, SIDE);
  const step = TEX_SIZE / SIDE;
  const from = layer * TEX_SIZE * TEX_SIZE * 4;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const s = from + ((TEX_SIZE - 1 - y * step) * TEX_SIZE + x * step) * 4;
      const o = (y * SIDE + x) * 4;
      const m = masked ? pixels![s + 3] / 255 : 1;
      // A tinta multiplica luz; aqui os bytes já são da tela.
      for (let k = 0; k < 3; k++) img.data[o + k] = pixels![s + k] * (1 + (Math.sqrt(tint[k]) - 1) * m);
      img.data[o + 3] = def.clear && m < 0.5 ? 90 : 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}

function draw(i: number): string {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const wall = face(i, 1);
  const put = (img: HTMLCanvasElement, m: [number, number, number, number, number, number], shade: number) => {
    g.setTransform(...m);
    g.drawImage(img, 0, 0);
    if (shade) {
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = `rgba(0,0,0,${shade})`;
      g.fillRect(0, 0, SIDE, SIDE);
      g.globalCompositeOperation = "source-over";
    }
  };
  const k = 28 / SIDE;
  put(face(i, 0), [k, k / 2, -k, k / 2, 32, 3], 0);
  put(wall, [k, k / 2, 0, k * 1.08, 4, 17], 0.22);
  put(wall, [k, -k / 2, 0, k * 1.08, 32, 31], 0.42);
  return c.toDataURL();
}

export function BlockIcon({ block, className = "size-7" }: { block: number; className?: string }) {
  if (!pixels) return <span className={`rounded-sm ${className}`} style={{ background: `#${BLOCKS[block].color.toString(16).padStart(6, "0")}` }} />;
  let url = made.get(block);
  if (!url) made.set(block, (url = draw(block)));
  return <img src={url} alt="" draggable={false} className={className} />;
}
