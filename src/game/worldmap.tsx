import { useEffect, useMemo, useRef } from "react";
import { LocateFixed, Minus, Plus, X } from "lucide-react";
import { FRONTIERS } from "@/game/content";
import { RANK_COLOR } from "@/game/bestiary";
import { SITE_COLOR, type NascenteEngine } from "@/game/engine";
import { isEclipseTrial } from "./save";
import { BOREAL_LAKE, BOREAL_LANDING } from "./boreal-lake";
import { GATES } from "@/game/crossroads";
import { drawSkyMarker } from "./sky-islands";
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
    <button type="button" onClick={onGo} className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg border border-line bg-bg px-3 py-2 text-left">
      <span className="size-3 shrink-0 rotate-45" style={{ background: stop.color }} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-fg">{stop.name}</span>
        <span className="block text-xs text-muted">{stop.line}</span>
      </span>
    </button>
  );
}

function home(v: { x: number; z: number }) {
  const inside = v.x > 0 && v.z > 0 && v.x < WORLD && v.z < WORLD;
  return inside ? { x: 0, z: 0, side: WORLD } : { x: v.x - WORLD / 2, z: v.z - WORLD / 2, side: WORLD };
}

/** Mapa do mundo inteiro, com a posição do herói e os lugares conhecidos. */
export function WorldMap({ engine, onClose }: { engine: NascenteEngine; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Canto e lado do trecho à mostra. Abre no continente, ou em volta do herói se ele está fora.
  const view = useRef<{ x: number; z: number; side: number } | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const redraw = useRef(() => {});
  const frontiers = useMemo(() => engine.frontierStops().map(({ id, name, x, z, r }) => {
    const biome = FRONTIERS[id];
    return {
      name: biome.name, line: biome.rarity + " · " + name, color: biome.color, x, z,
      tx: x + 0.5, tz: z + r + 3.5, yaw: 0, weight: biome.weight,
    };
  }).sort((a, b) => b.weight - a.weight), [engine]);
  const eclipse = useMemo(() => engine.below || !engine.save.boreal ? [] : [{
    name: "Lago do Eclipse", color: "#72eadb", x: BOREAL_LAKE.x, z: BOREAL_LAKE.z,
    tx: BOREAL_LANDING.x + .5, tz: BOREAL_LANDING.z + .5, yaw: 0,
    line: engine.eclipseHint(),
  }], [engine]);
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
      const at = (view.current ??= home(v));
      const k = SIZE / at.side;
      const X = (x: number) => (x - at.x) * k;
      const Z = (z: number) => (z - at.z) * k;
      // Onde ninguém andou ainda fica escuro.
      ctx.fillStyle = "#1a1712";
      ctx.fillRect(0, 0, SIZE, SIZE);
      v.paint(ctx, at.x, at.z, at.side, SIZE);
      // Bocas de caverna: arco escuro com contorno claro.
      for (const c of v.caves) {
        ctx.beginPath();
        ctx.arc(X(c.x), Z(c.z), 6.5, Math.PI, 0);
        ctx.lineTo(X(c.x) + 6.5, Z(c.z) + 6);
        ctx.lineTo(X(c.x) - 6.5, Z(c.z) + 6);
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
        ctx.arc(X(b.x), Z(b.z), 10, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.strokeStyle = "#14100c";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(X(b.x), Z(b.z), 4, 0, Math.PI * 2);
        ctx.fillStyle = "#14100c";
        ctx.fill();
      }
      for (const s of [...STOPS, ...frontiers, ...eclipse]) {
        if (X(s.x) < -16 || X(s.x) > SIZE+16 || Z(s.z) < -16 || Z(s.z) > SIZE+16) continue;
        ctx.save();
        ctx.translate(X(s.x), Z(s.z));
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#14100c";
        ctx.fillRect(-13, -13, 26, 26);
        ctx.fillStyle = s.color;
        ctx.fillRect(-9, -9, 18, 18);
        ctx.restore();
        if (at.side > 2400 && STOPS.includes(s)) continue;
        if (at.side > 5200) continue;
        ctx.strokeStyle = "rgba(12,9,6,0.85)";
        ctx.lineWidth = 6;
        const half = ctx.measureText(s.name).width / 2 + 8;
        const x = X(s.x) < 0 || X(s.x) > SIZE ? X(s.x) : Math.max(half, Math.min(SIZE - half, X(s.x)));
        ctx.strokeText(s.name, x, Z(s.z) + 44);
        ctx.fillStyle = "#fff";
        ctx.fillText(s.name, x, Z(s.z) + 44);
      }
      ctx.save();
      if (!engine.below) for (const gate of GATES) {
        ctx.beginPath();
        ctx.arc(X(gate.x), Z(gate.z), 8, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#" + gate.color.toString(16).padStart(6, "0");
        ctx.fillStyle = "#161211";
        ctx.fill();
        ctx.stroke();
      }
      for (const s of v.islands) {
        const x=X(s.x+.5), z=Z(s.z+.5);
        drawSkyMarker(ctx,x,z,Math.min(16,Math.max(6,13*k)));
        if (at.side<=480) {
          const height="Y "+(s.y+1);
          ctx.font="bold 21px sans-serif";
          ctx.lineWidth=5;
          ctx.strokeStyle="#082233";
          ctx.strokeText(height,x,z-17);
          ctx.fillStyle="#c4fff4";
          ctx.fillText(height,x,z-17);
        }
      }
      ctx.translate(X(v.x), Z(v.z));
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
    redraw.current = draw;
    draw();
    // O mapa ainda pode estar sendo desenhado nos primeiros segundos.
    id = window.setInterval(draw, 400);
    return () => {
      window.clearInterval(id);
      engine.closeAtlas();
    };
  }, [engine, bosses, frontiers, eclipse]);

  const zoom = (f: number) => {
    const v = view.current;
    if (!v) return;
    const side = Math.min(8192, Math.max(256, v.side * f));
    view.current = { x: v.x + (v.side - side) / 2, z: v.z + (v.side - side) / 2, side };
    redraw.current();
  };
  const locate = () => {
    const v = engine.mapView();
    const side = Math.min(view.current?.side ?? WORLD, WORLD);
    view.current = { x: v.x - side / 2, z: v.z - side / 2, side };
    redraw.current();
  };
  const slide = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const v = view.current;
    if (!drag.current || !v) return;
    const k = v.side / e.currentTarget.clientWidth;
    v.x -= (e.clientX - drag.current.x) * k;
    v.z -= (e.clientY - drag.current.y) * k;
    drag.current = { x: e.clientX, y: e.clientY };
    redraw.current();
  };

  const go = (s: Stop) => () => {
    if (s === eclipse[0] && isEclipseTrial(engine.save)) engine.restartEclipse();
    else engine.travel(s.tx, s.tz, s.yaw);
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-bg/95 p-4" role="dialog" aria-label="Mapa do mundo">
      <div className="flex max-h-full w-full max-w-md flex-col gap-3 landscape:max-w-5xl landscape:flex-row">
        <div className="relative shrink-0 landscape:max-w-[54vw]">
          <canvas
            ref={ref}
            width={SIZE}
            height={SIZE}
            aria-label="Mapa. Arraste para ver outros lugares."
            className="mx-auto aspect-square w-full max-w-[54vh] cursor-grab landscape:max-w-[54vw] touch-none rounded-lg border border-line landscape:h-[min(54vw,80vh)] landscape:w-auto"
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={slide}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onWheel={(e) => zoom(e.deltaY > 0 ? 1.25 : 0.8)}
          />
          <div className="absolute right-2 bottom-2 flex flex-col gap-2">
            {([["Aproximar", Plus, () => zoom(0.67)], ["Afastar", Minus, () => zoom(1.5)], ["Onde estou", LocateFixed, locate]] as const).map(([label, Icon, run]) => (
              <button key={label} type="button" aria-label={label} onClick={run} className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg/90 text-fg">
                <Icon className="size-5" />
              </button>
            ))}
          </div>
        </div>
        <div className="sheet-scroll flex min-h-32 min-w-0 flex-1 flex-col gap-2 overflow-y-auto landscape:max-h-[80vh]">
          <div className="flex items-center justify-between">
            <div><h2 className="font-display text-xl text-fg">Viajar</h2><p className="text-xs text-muted">Semente {engine.save.seed}</p></div>
            <button type="button" aria-label="Fechar o mapa" onClick={onClose} className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg text-fg">
              <X className="size-5" />
            </button>
          </div>
          {!engine.below && engine.save.dispatch === "levando" && <p className="text-sm text-[#ffd28f]">Leve a carta a Dário no castelo. Use o portal ao lado da fogueira.</p>}
          <p className="text-xs text-muted">{engine.below
            ? "Mundo Invertido · Viaje até a fogueira e reacenda a chama para voltar a Valdória."
            : "Anéis finos marcam portais, círculos grossos indicam chefes e arcos escuros são cavernas. No minimapa, os pontos claros são moradores."}</p>
          {engine.mapView().islands.length > 0 && <p className="text-xs text-[#92f8e3]">As asas marcam as ilhas. Aproxime o mapa para ver a altura de pouso.</p>}
          {eclipse.map(s => <Row key={s.name} stop={s} onGo={go(s)} />)}
          {STOPS.map((s) => (
            <Row key={s.name} stop={s} onGo={go(s)} />
          ))}
          {frontiers.length > 0 && (
            <>
              <h3 className="mt-2 text-sm font-semibold text-fg">Além do continente</h3>
              {frontiers.map(s => <Row key={s.name} stop={s} onGo={go(s)} />)}
            </>
          )}
          {bosses.length > 0 && <h3 className="mt-2 text-sm font-semibold text-fg">Bosses</h3>}
          {bosses.map((s) => (
            <Row key={s.name} stop={s} onGo={go(s)} />
          ))}
        </div>
      </div>
    </div>
  );
}
