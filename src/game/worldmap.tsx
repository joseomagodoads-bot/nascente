import { useEffect, useMemo, useRef } from "react";
import { X } from "lucide-react";
import { RANK_COLOR } from "@/game/bestiary";
import { SITE_COLOR, type NascenteEngine } from "@/game/engine";
import { SITES } from "@/game/structures";
import { SPAWN_X, SPAWN_Z, WORLD } from "@/game/world";

const SIZE = 768;

type Stop = { name: string; line: string; color: string; x: number; z: number; tx: number; tz: number; yaw: number };

/** Onde se chega em cada lugar: sempre do lado de fora, olhando para ele. */
const STOPS: Stop[] = [
  { name: "Fogueira", line: "Onde toda alma nasce.", color: "#ff9a4a", x: SPAWN_X, z: SPAWN_Z, tx: SPAWN_X, tz: SPAWN_Z, yaw: 0 },
  ...SITES.map((s) => ({ name: s.name, line: s.line, color: SITE_COLOR[s.id], x: s.x, z: s.z, tx: s.x + 0.5, tz: s.z + s.r + 12.5, yaw: 0 })),
];

function Row({ stop, onGo }: { stop: Stop; onGo: () => void }) {
  return (
    <button type="button" onClick={onGo} className="flex min-h-11 items-center gap-3 rounded-lg border border-line bg-bg px-3 py-2 text-left">
      <span className="size-3 shrink-0 rotate-45" style={{ background: stop.color }} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-fg">{stop.name}</span>
        <span className="block text-xs text-muted">{stop.line}</span>
      </span>
    </button>
  );
}

/** Mapa do mundo inteiro, com a posição do herói e os lugares conhecidos. */
export function WorldMap({ engine, onClose }: { engine: NascenteEngine; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bosses = useMemo(
    () =>
      engine.lairs().map(({ x, z, r, boss, wins, awake }) => ({
        name: `${boss.name}, ${boss.title}`,
        line: wins ? `Vencido ${wins}×${awake ? "" : ", ainda não voltou"}` : `Classe ${boss.rank}, para nível ${boss.heroLevel}`,
        color: RANK_COLOR[boss.rank],
        x, z, tx: x, tz: boss.secret ? z + r - 1 : z + r + 3, yaw: 0,
      })),
    [engine],
  );

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    let id = 0;
    const draw = () => {
      const v = engine.mapView();
      const k = SIZE / WORLD;
      ctx.fillStyle = "#2c6076";
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.drawImage(v.image, 0, 0, SIZE, SIZE);
      // Bocas de caverna: arco escuro com contorno claro.
      for (const c of v.caves) {
        ctx.beginPath();
        ctx.arc(c.x * k, c.z * k, 6.5, Math.PI, 0);
        ctx.lineTo(c.x * k + 6.5, c.z * k + 6);
        ctx.lineTo(c.x * k - 6.5, c.z * k + 6);
        ctx.closePath();
        ctx.fillStyle = "#120d0a";
        ctx.strokeStyle = "#ffe6b8";
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = "600 27px sans-serif";
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      for (const b of bosses) {
        ctx.beginPath();
        ctx.arc(b.x * k, b.z * k, 10, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.strokeStyle = "#14100c";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(b.x * k, b.z * k, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#14100c";
        ctx.fill();
      }
      for (const s of STOPS) {
        ctx.save();
        ctx.translate(s.x * k, s.z * k);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#14100c";
        ctx.fillRect(-13, -13, 26, 26);
        ctx.fillStyle = s.color;
        ctx.fillRect(-9, -9, 18, 18);
        ctx.restore();
        ctx.strokeStyle = "rgba(12,9,6,0.85)";
        ctx.lineWidth = 6;
        const half = ctx.measureText(s.name).width / 2 + 8;
        const x = Math.max(half, Math.min(SIZE - half, s.x * k));
        ctx.strokeText(s.name, x, s.z * k + 44);
        ctx.fillStyle = "#fff";
        ctx.fillText(s.name, x, s.z * k + 44);
      }
      ctx.save();
      ctx.translate(v.x * k, v.z * k);
      ctx.rotate(-v.yaw);
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#14100c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(13, 15);
      ctx.lineTo(0, 7);
      ctx.lineTo(-13, 15);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    };
    draw();
    // O mapa ainda pode estar sendo desenhado nos primeiros segundos.
    id = window.setInterval(draw, 400);
    return () => window.clearInterval(id);
  }, [engine, bosses]);

  const go = (s: Stop) => () => {
    engine.travel(s.tx, s.tz, s.yaw);
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-bg/95 p-4" role="dialog" aria-label="Mapa do mundo">
      <div className="flex max-h-full w-full max-w-md flex-col gap-3 landscape:max-w-3xl landscape:flex-row">
        <canvas ref={ref} width={SIZE} height={SIZE} className="aspect-square w-full rounded-lg border border-line landscape:h-[80vh] landscape:w-auto" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 landscape:max-h-[80vh] landscape:overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-fg">Viajar</h2>
            <button type="button" aria-label="Fechar o mapa" onClick={onClose} className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg text-fg">
              <X className="size-5" />
            </button>
          </div>
          <p className="text-xs text-muted">Os arcos escuros são bocas de caverna e os círculos são covis de boss. A mais perto fica a poucos passos da fogueira.</p>
          {STOPS.map((s) => (
            <Row key={s.name} stop={s} onGo={go(s)} />
          ))}
          <h3 className="mt-2 text-sm font-semibold text-fg">Bosses</h3>
          {bosses.map((s) => (
            <Row key={s.name} stop={s} onGo={go(s)} />
          ))}
        </div>
      </div>
    </div>
  );
}
