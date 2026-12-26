import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Scan, ScanFace, Swords, X } from "lucide-react";
import * as THREE from "three";
import { Stage } from "./stage";
import { acquireHD, prepareHD } from "./hd-model";
import { portrait } from "./portrait-rig";
import { ROSTER } from "./roster";
import { classById, SOUL_DOMS } from "./classes";
import { raceById } from "./races";

type Status = "loading" | "ready" | "failed" | "webgl";
type Inspector = {
  select(id: number): void;
  focus(close: boolean): void;
  action(): void;
  dispose(): void;
};
const heroes = ROSTER.map((p) => classById(p.cls).name);

function heroInspector(canvas: HTMLCanvasElement, status: (value: Status) => void): Inspector {
  const stage = new Stage(canvas);
  return {
    select(id) {
      stage.face(false);
      stage.set({ ...ROSTER[id - 1], dom: SOUL_DOMS[0].id, ranks: ["C", "C", "C", "C"] }, (s) =>
        status(s === "base" ? "failed" : s),
      );
    },
    action: () => stage.combo(),
    focus: (on) => stage.face(on),
    dispose: () => stage.dispose(),
  };
}

// Lia e a Celestial usam as articulações e os arquivos do mundo. Não há
// personagem provisório e nenhuma entidade é criada na partida salva.
function guestInspector(canvas: HTMLCanvasElement, status: (value: Status) => void): Inspector {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.91;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.03, 60);
  const key = new THREE.DirectionalLight(0xffe3c4, 1.85);
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight(0xb1d3ff, 2.25);
  rim.position.set(2, 3, -3);
  scene.add(key, rim, new THREE.HemisphereLight(0xdceaff, 0x8b6f57, 1.62));
  const resize = () => {
    const w = Math.max(canvas.clientWidth, 1),
      h = Math.max(canvas.clientHeight, 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let actor: ReturnType<typeof portrait> | undefined;
  let cancel: (() => void) | undefined, release: (() => void) | undefined;
  let drag: { id: number; x: number } | undefined;
  let yaw = 0,
    winged = false,
    zoom = 0,
    close = false,
    turn = 0;
  let last = performance.now(),
    seconds = 0;
  const down = (e: PointerEvent) => {
    drag = { id: e.pointerId, x: e.clientX };
    canvas.setPointerCapture(e.pointerId);
    turn = 0;
  };
  const move = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    yaw += (e.clientX - drag.x) * 0.012;
    drag.x = e.clientX;
  };
  const up = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) drag = undefined;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  function remove() {
    cancel?.();
    actor?.dispose();
    release?.();
    actor = release = cancel = undefined;
  }
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!actor) return;
    seconds += dt;
    if (turn > 0) {
      const step = Math.min(turn, dt * 1.75);
      yaw += step;
      turn -= step;
    }
    actor.mesh.rotation.y = yaw;
    const beat = Math.sin(2.1 * seconds);
    if (winged) {
      actor.mesh.position.y = 0.04 + 0.024 * beat;
      actor.joint.head.rotation.y = 0.05 * Math.sin(seconds * 0.68);
      actor.joint.spine.rotation.x = 0.012 * beat;
      for (const [side, sign] of [
        ["L", 1],
        ["R", -1],
      ] as const) {
        actor.joint["wing" + side].rotation.set(
          0.055 + 0.035 * beat,
          sign * (0.06 + 0.08 * beat),
          sign * (0.065 + 0.065 * beat),
        );
      }
    } else actor.lookAtVisitor(seconds, 0.08 * Math.sin(seconds * 0.6));
    zoom += ((close ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 9));
    const distance = winged
      ? Math.max(4.3, 3.75 / camera.aspect)
      : Math.max(3.78, 1.48 / camera.aspect);
    const near = Math.max(1.05, 0.81 / camera.aspect);
    const center = (winged ? 0.93 : 0.85) * (1 - zoom) + (winged ? 1.61 : 1.535) * zoom;
    camera.position.set(0, center + 0.075, distance * (1 - zoom) + near * zoom);
    camera.lookAt(0, center, 0);
    renderer.render(scene, camera);
  });
  return {
    select(id) {
      if (id !== 31 && id !== 42) throw Error("Personagem desconhecido");
      remove();
      winged = id === 42;
      yaw = 0.15;
      zoom = turn = seconds = 0;
      close = false;
      renderer.clear();
      cancel = prepareHD(
        id,
        () => {
          const hd = acquireHD(id, {
            tint: { flash: { value: new THREE.Color(0) }, fade: { value: 1 } },
          });
          release = hd.release;
          actor = portrait(id, hd.body, hd.material);
          scene.add(actor.mesh);
          status("ready");
        },
        () => status("failed"),
      );
    },
    focus: (on) => {
      close = on;
    },
    action: () => {
      turn = 2 * Math.PI;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      remove();
      renderer.dispose();
    },
  };
}

export function CastViewer({ onBack }: { onBack: () => void }) {
  const [hero, setHero] = useState(1);
  const [guest, setGuest] = useState<0 | 31 | 42>(0);
  const [status, setStatus] = useState<Status>("loading");
  const [close, setClose] = useState(false);
  const [attempt, retry] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const inspector = useRef<Inspector | null>(null);
  const visiting = guest !== 0;
  const selected = guest || hero;
  useEffect(() => {
    const element = canvas.current!;
    const lost = () => setStatus("webgl");
    element.addEventListener("webglcontextlost", lost);
    try {
      inspector.current = (visiting ? guestInspector : heroInspector)(element, setStatus);
    } catch {
      setStatus("webgl");
    }
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      const initialized = inspector.current !== null;
      inspector.current?.dispose();
      inspector.current = null;
      // Não invalidar o canvas quando o React apenas repete o efeito em desenvolvimento.
      if (initialized && !element.isConnected)
        element.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [visiting, attempt]);

  useEffect(() => {
    if (!inspector.current) return;
    setClose(false);
    setStatus("loading");
    try {
      inspector.current.select(selected);
    } catch {
      setStatus("failed");
    }
  }, [selected, attempt]);

  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", back);
    return () => window.removeEventListener("keydown", back);
  }, [onBack]);

  const ready = status === "ready";
  const title = guest === 31 ? "Lia" : guest === 42 ? "Celestial" : heroes[hero - 1];
  const subtitle =
    guest === 31
      ? "Aldeã do acampamento"
      : guest === 42
        ? "Inimiga do bioma Sagrado"
        : raceById(ROSTER[hero - 1].race).name;
  const tab =
    "h-11 rounded-full px-3 text-sm font-medium aria-pressed:bg-[#f6c475] aria-pressed:text-[#20180d]";
  const button =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-fg disabled:opacity-50";
  return (
    <main className="nv-birth game-lock absolute inset-0 flex flex-col bg-bg">
      <header className="safe-t relative flex shrink-0 items-center justify-center border-b border-line px-2 pb-2">
        <nav aria-label="Modelos 3D" className="mr-10 flex items-center gap-1 sm:mr-0">
          <button
            type="button"
            className={tab}
            aria-pressed={!visiting}
            onClick={() => setGuest(0)}
          >
            Heróis
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={guest === 31}
            onClick={() => setGuest(31)}
          >
            Lia
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={guest === 42}
            onClick={() => setGuest(42)}
          >
            Celestial
          </button>
        </nav>
        <button
          type="button"
          className="nv-icon absolute right-2"
          onClick={onBack}
          aria-label="Voltar ao menu"
        >
          <X />
        </button>
      </header>
      <div className="relative min-h-0 flex-1 bg-[#07131f]">
        <canvas
          key={Number(visiting) + "-" + attempt}
          ref={canvas}
          aria-label={title + " em 3D"}
          className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />
        {!ready && (
          <div
            role="status"
            className="absolute inset-0 grid place-content-center gap-3 bg-[#07131f] px-5 text-center"
          >
            {status === "loading" ? (
              <p className="text-accent">Preparando {title}…</p>
            ) : (
              <>
                <p className="max-w-sm text-sm text-fg">
                  {status === "webgl"
                    ? "O 3D precisa de WebGL 2. No iPhone, abra o jogo no Safari."
                    : "Não foi possível carregar o modelo. Confira a conexão."}
                </p>
                <button type="button" onClick={() => retry((v) => v + 1)} className={button}>
                  Tentar novamente
                </button>
              </>
            )}
          </div>
        )}
        {!visiting && (
          <>
            <button
              type="button"
              aria-label="Classe anterior"
              className="nv-icon absolute left-2 top-1/2 -translate-y-1/2"
              onClick={() => setHero(hero === 1 ? heroes.length : hero - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Próxima classe"
              className="nv-icon absolute right-2 top-1/2 -translate-y-1/2"
              onClick={() => setHero((hero % heroes.length) + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <footer className="safe-b flex shrink-0 flex-col items-center justify-center gap-2 border-t border-line px-3 pt-2 landscape:flex-row landscape:gap-6">
        <div className="min-w-0 text-center">
          {visiting ? (
            <h1 className="font-display text-xl text-accent">{title}</h1>
          ) : (
            <select
              value={hero}
              onChange={(e) => setHero(Number(e.target.value))}
              aria-label="Escolher classe"
              className="h-10 max-w-full rounded-md border border-line bg-bg px-3 font-display text-lg text-accent"
            >
              {heroes.map((name, i) => (
                <option key={i} value={i + 1}>
                  {String(i + 1).padStart(2, "0")} · {name}
                </option>
              ))}
            </select>
          )}
          <p className="mt-1 text-xs text-muted">{subtitle}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={button}
            disabled={!ready}
            onClick={() => {
              inspector.current?.focus(!close);
              setClose(!close);
            }}
          >
            {close ? <Scan size={17} /> : <ScanFace size={17} />}{" "}
            {close ? "Corpo inteiro" : "Ver rosto"}
          </button>
          <button
            type="button"
            className={button}
            disabled={!ready}
            onClick={() => {
              if (!visiting) {
                inspector.current?.focus(false);
                setClose(false);
              }
              inspector.current?.action();
            }}
          >
            {!visiting && <Swords size={17} />} {visiting ? "Girar 360°" : "Golpes"}
          </button>
        </div>
        <p className="text-xs text-muted landscape:hidden">Arraste para girar o modelo</p>
      </footer>
    </main>
  );
}
