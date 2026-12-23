import { useEffect, useRef, useState } from "react";
import { Castle, Church, Flame, TowerControl } from "lucide-react";
import { M } from "@/game/blocks";
import { SITES } from "@/game/structures";
import { SPAWN_X, SPAWN_Z, WATER, WORLD, World } from "@/game/world";

// Faixa central do continente. Cada amostra corresponde ao topo real de uma coluna.
const WIDTH = 160;
const HEIGHT = WIDTH / 2;
const NORTH = 240;
const STEP = WORLD / WIDTH;
const COLORS: Record<number, number> = {
  [M.GRASS]: 0x6e904e, [M.DIRT]: 0x89704a, [M.STONE]: 0x847b6f,
  [M.SAND]: 0xd8ad67, [M.SANDSTONE]: 0xc68b55, [M.SNOW]: 0xc8d7df,
  [M.MUD]: 0x556841, [M.GLOOM]: 0x59486a, [M.GLOOMROCK]: 0x42394f,
  [M.HOLY]: 0xd3bd80, [M.LIME]: 0xded0a8, [M.ASH]: 0x874b3c,
  [M.BASALT]: 0x54413d, [M.LAVA]: 0xe26638, [M.PATH]: 0xe6c486, [M.SOIL]: 0x956e41,
};
const SITES_ON_MAP = [
  { x: SPAWN_X, z: SPAWN_Z, title: "Fogueira", icon: Flame, color: "#ff9a4a" },
  { ...SITES[0], title: SITES[0].name, icon: Castle, color: "#afdcff" },
  { ...SITES[1], title: "Bastilha", icon: TowerControl, color: "#ffaca2" },
  { ...SITES[2], title: "Santuário", icon: Church, color: "#fff3b4" },
];
const at = (x: number, z: number) => ({ left: (100 * x) / WORLD + "%", top: (200 * (z - NORTH)) / WORLD + "%" });
type Mark = { x: number; z: number; name: string };

export function SeedMap({ seed, landmarks }: { seed: number | null; landmarks: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [result, setResult] = useState<{ seed: number; landmarks: boolean; marks: Mark[] } | null>(null);
  const ready = result && result.seed === seed && result.landmarks === landmarks;

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || seed === null) return;
    let frame = 0;
    const timer = window.setTimeout(() => {
      const world = new World(seed, landmarks);
      const image = ctx.createImageData(WIDTH, HEIGHT);
      const heights = new Uint8Array(WIDTH * HEIGHT);
      let row = 0;
      // Fatias curtas deixam o campo disponível durante o desenho.
      const draw = () => {
        const end = performance.now() + 4;
        do {
          for (let i = 0; i < WIDTH; i++) {
            const n = row * WIDTH + i;
            const { h, top } = world.farTop(Math.floor((i + 0.5) * STEP), NORTH + Math.floor((row + 0.5) * STEP), 0);
            heights[n] = h;
            const slope = (i ? heights[n - 1] - h : 0) + (row ? heights[n - WIDTH] - h : 0);
            const shade = h < WATER ? 1 : 0.96 + Math.max(-0.28, Math.min(0.24, slope * 0.038));
            const c = h < WATER ? (h >= WATER - 2 ? 0x43838a : 0x295667) : COLORS[top] ?? 0x88a7a4;
            image.data[n * 4] = (c >> 16) * shade;
            image.data[n * 4 + 1] = ((c >> 8) & 255) * shade;
            image.data[n * 4 + 2] = (c & 255) * shade;
            image.data[n * 4 + 3] = 255;
          }
          row++;
        } while (row < HEIGHT && performance.now() < end);
        if (row < HEIGHT) {
          frame = requestAnimationFrame(draw);
          return;
        }
        const marks = world.minisIn(0, NORTH, WORLD, NORTH + WORLD / 2)
          .filter((m) => m.landmark && m.x >= 0 && m.x < WORLD && m.z >= NORTH && m.z < NORTH + WORLD / 2)
          .map(({ x, z, name }) => ({ x, z, name }));
        ctx.putImageData(image, 0, 0);
        setResult({ seed, landmarks, marks });
      };
      frame = requestAnimationFrame(draw);
    }, 150);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [seed, landmarks]);

  return (
    <figure className="mt-4 min-w-0 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:self-center">
      <div className="relative aspect-[2/1] overflow-hidden rounded-lg border border-line bg-[#211e17]">
        <canvas ref={ref} width={WIDTH} height={HEIGHT} aria-label="Relevo ao redor da fogueira"
          className="absolute inset-0 size-full transition-opacity" style={{ imageRendering: "pixelated", opacity: ready ? 1 : 0 }} />
        {ready ? (
          <>
            {result.marks.map((mark) => (
              <span key={mark.x + "/" + mark.z} title={mark.name} aria-label={mark.name} role="img"
                className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-bg bg-[#ffe1a1]" style={at(mark.x, mark.z)} />
            ))}
            {SITES_ON_MAP.map(({ x, z, title, icon: Icon, color }) => (
              <div key={title} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(x, z)}>
                <span className="flex size-6 items-center justify-center rounded-full border bg-bg md:size-7" style={{ color }}>
                  <Icon className="size-4" strokeWidth={2.2} />
                </span>
                <span className="absolute top-full left-1/2 mt-0.5 -translate-x-1/2 rounded bg-bg/90 px-1.5 text-[11px] leading-4 font-semibold text-fg md:text-xs">{title}</span>
              </div>
            ))}
          </>
        ) : <p className="absolute inset-0 grid place-items-center text-sm text-muted">{seed === null ? "Aguardando a semente" : "Traçando o mapa…"}</p>}
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-1 text-xs text-muted">
        <span>Região inicial</span>
        {ready && result.marks.length > 0 && <span className="flex items-center gap-2"><span className="size-1.5 rotate-45 bg-[#ffe1a1]" />{result.marks.length} {result.marks.length === 1 ? "marco regional" : "marcos regionais"}</span>}
      </figcaption>
    </figure>
  );
}
