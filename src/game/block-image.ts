import { BASE_TEX_COUNT, DEFS, M, PLACED, TEX_COUNT } from "@/game/blocks";
import { doorArt } from "@/game/door-art";
import { BLOCKS, LAVA_BLOCK, WATER_BLOCK } from "@/game/content";
import { MASKED, TEX_SIZE } from "@/game/textures";

/** Cubinho desenhado com a mesma textura do mundo, para a barra de blocos e a mochila. */
const SIDE = 32;
let pixels: Uint8Array | null = null;
const made = new Map<number, string>();

/** Guarda apenas as amostras dos ícones, para a mochila não reter o atlas
 * inteiro quando o jogador fecha o mundo ou troca de qualidade. */
export function bindBlockPixels(p: Uint8Array, size: number = TEX_SIZE) {
  const step = size / SIDE;
  const layers = p.length / (size * size * 4);
  if (step < 1 || !Number.isInteger(step) || (layers !== TEX_COUNT && layers !== BASE_TEX_COUNT))
    throw new Error("Resolução incompatível com o atlas de blocos");
  pixels ??= new Uint8Array(SIDE * SIDE * BASE_TEX_COUNT * 4);
  // Quatro amostras por texel mantêm os filetes e os chanfros finos
  // legíveis sem reter as texturas completas para cada face do ícone.
  const inset = Math.floor(step / 4);
  const dx = (step - 1 - 2 * inset) * 4;
  const dy = dx * size;
  for (let layer = 0; layer < BASE_TEX_COUNT; layer++) {
    for (let y = 0; y < SIDE; y++) {
      const row = ((layer + 1) * size - 1 - y * step - inset) * size;
      for (let x = 0; x < SIDE; x++) {
        const from = (row + x * step + inset) * 4;
        const to = ((layer * SIDE + y) * SIDE + x) * 4;
        for (let k = 0; k < 4; k++) {
          const i = from + k;
          pixels[to + k] = (p[i] + p[i + dx] + p[i - dy] + p[i - dy + dx] + 2) >> 2;
        }
      }
    }
  }
  made.clear();
}

function face(i: number, side: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = SIDE;
  const g = c.getContext("2d")!;
  if (i === WATER_BLOCK || i === LAVA_BLOCK) {
    g.fillStyle = i === LAVA_BLOCK ? "#c43d0f" : "#3f9fc4";
    g.fillRect(0, 0, SIDE, SIDE);
    g.fillStyle = i === LAVA_BLOCK ? "#ffbd3c" : "rgba(215,244,250,.45)";
    for (const [x, y, w] of [[3, 7, 11], [17, 13, 10], [6, 21, 8], [19, 26, 9]]) g.fillRect(x, y, w, 2);
    return c;
  }
  // Índices negativos são amostras de rocha bruta para o catálogo.
  const def = DEFS[i < 0 ? -1 - i : PLACED[i]];
  const layer = side ? def.side : def.top;
  const tint = def.tint === "biome" ? [0.36, 0.62, 0.22] : def.tint;
  const masked = MASKED.includes(layer);
  const img = g.createImageData(SIDE, SIDE);
  const from = layer * SIDE * SIDE * 4;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const o = (y * SIDE + x) * 4;
      const s = from + o;
      const m = masked ? pixels![s + 3] / 255 : 1;
      // A tinta multiplica luz; aqui os bytes já são da tela.
      for (let k = 0; k < 3; k++) img.data[o + k] = pixels![s + k] * Math.sqrt(1 + (tint[k] - 1) * m);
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
  if (PLACED[i] === M.DOOR) {
    const parts = doorArt(BLOCKS[i].id);
    if (parts) {
      for (const [half, list] of parts.entries()) {
        for (const part of [...list].sort((a,b) => a.depth-b.depth)) {
          const x = 12 + 40*part.x, y = 62 - (half + part.y + part.h)*30;
          g.fillStyle = part.paint;
          g.fillRect(x,y,40*part.w,Math.max(1,30*part.h));
          if (part.h>.08) {
            g.fillStyle = "#ffffff40"; g.fillRect(x,y,40*part.w,1);
            g.fillStyle = "#120c1970"; g.fillRect(x,y+30*part.h-1,40*part.w,1);
          }
        }
      }
      return c.toDataURL();
    }
    // Tábuas verticais, cintas de ferro, rebites e puxador de latão.
    g.fillStyle = "#382218";
    g.fillRect(12, 2, 40, 60);
    for (let j = 0; j < 5; j++) {
      const x = 15 + j * 7;
      g.fillStyle = j % 2 ? "#ad6030" : "#c17a40";
      g.fillRect(x, 5, 6, 54);
      g.fillStyle = "#e3a35b";
      g.fillRect(x, 5, 1, 54);
    }
    for (const y of [10, 46]) {
      g.fillStyle = "#2c2a2a";
      g.fillRect(10, y, 33, 8);
      g.fillStyle = "#807768";
      g.fillRect(10, y, 33, 2);
      g.fillStyle = "#e5bc80";
      for (const x of [17, 27, 37]) g.fillRect(x, y + 3, 3, 3);
    }
    g.fillStyle = "#382218"; g.fillRect(35, 25, 12, 14);
    g.fillStyle = "#eba93e"; g.fillRect(37, 28, 9, 8);
    g.fillStyle = "#ffea9c"; g.fillRect(37, 28, 8, 3);
    return c.toDataURL();
  }
  if (PLACED[i] === M.SEED) {
    // Estas sementes cabem na barra de construção, mas são plantadas, não empilhadas.
    for (const [x, y, angle] of [[20, 20, -0.55], [39, 28, 0.75], [22, 45, 0.94], [46, 48, -0.3]]) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.lineWidth = 2.5;
      g.strokeStyle = "#4b2918";
      g.fillStyle = "#edb34d";
      g.beginPath();
      g.ellipse(0, 0, 7, 12, 0, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
      g.fillStyle = "#fff0ac";
      g.beginPath();
      g.ellipse(-2, 0, 1.8, 8, 0, 0, 2 * Math.PI);
      g.fill();
      g.restore();
    }
    return c.toDataURL();
  }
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

export function blockImage(block: number): string | null {
  if (!pixels || typeof document === "undefined") return null;
  if (!DEFS[block < 0 ? -1 - block : PLACED[block]]) return null;
  let url = made.get(block);
  if (!url) made.set(block, (url = draw(block)));
  return url;
}
