import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward, X } from "lucide-react";
import { WebGLRenderer } from "three";
import { gameAudio } from "./audio";
import { entrances } from "./entrance-list";
import { screenEntrance } from "./entrance-player";
import { loadPrefs } from "./prefs";
import "./entrance.css";

export function EntranceGallery({ close }: { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    meter = useRef<HTMLSpanElement>(null);
  const renderer = useRef<WebGLRenderer | null>(null);
  const active = useRef<ReturnType<typeof screenEntrance> | null>(null);
  const [prefs] = useState(loadPrefs);
  const [index, setIndex] = useState(0),
    [attempt, retry] = useState(0),
    [paused, setPause] = useState(false);
  const [status, setStatus] = useState<"preparing" | "playing" | "end" | "error">("preparing");
  const low =
    ["leve", "minima"].includes(prefs.quality) ||
    (prefs.quality === "auto" && matchMedia("(pointer: coarse)").matches);
  const change = (i: number) => {
    setIndex((i + entrances.length) % entrances.length);
    setPause(false);
    setStatus("preparing");
    retry((n) => n + 1);
  };
  function toggle() {
    if (status === "end") {
      change(0);
      return;
    }
    if (status === "error") {
      change(index);
      return;
    }
    active.current?.pause(!paused);
    setPause(!paused);
  }

  useEffect(() => {
    const dialog = modal.current!,
      target = canvas.current!;
    dialog.showModal();
    gameAudio.unlock();
    let gl: WebGLRenderer;
    try {
      gl = new WebGLRenderer({
        canvas: target,
        powerPreference: low ? "low-power" : "high-performance",
        alpha: false,
      });
    } catch {
      setStatus("error");
      return () => dialog.close();
    }
    renderer.current = gl;
    const resize = () => {
      const w = target.clientWidth || 1,
        h = target.clientHeight || 1;
      gl.setDrawingBufferSize(
        w,
        h,
        Math.min(window.devicePixelRatio || 1, Math.sqrt((low ? 510000 : 2300000) / (w * h))),
      );
    };
    const ro = new ResizeObserver(resize);
    ro.observe(target);
    resize();
    return () => {
      active.current?.dispose();
      ro.disconnect();
      gl.dispose();
      gl.forceContextLoss();
      renderer.current = null;
      dialog.close();
      gameAudio.menu();
    };
  }, [low]);

  useEffect(() => {
    if (!renderer.current) {
      setStatus("error");
      return;
    }
    if (meter.current) meter.current.style.transform = "scaleX(0)";
    const handle = screenEntrance(renderer.current, entrances[index], {
      low,
      steady: prefs.steady,
      ready: () => setStatus("playing"),
      frame: (v) => {
        if (meter.current) meter.current.style.transform = "scaleX(" + v + ")";
      },
      complete: (failed) => {
        if (failed) setStatus("error");
        else if (index + 1 < entrances.length) change(index + 1);
        else setStatus("end");
      },
    });
    active.current = handle;
    return () => handle.dispose();
  }, [attempt, index, low, prefs.steady]);

  return (
    <dialog
      className="nv-theater"
      ref={modal}
      aria-label="Aberturas dos chefes"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLSelectElement) return;
        if (e.key === "ArrowLeft") change(index - 1);
        else if (e.key === "ArrowRight") change(index + 1);
        else if (e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) toggle();
        }
      }}
    >
      <canvas ref={canvas} aria-label={"Abertura de " + entrances[index].name} />
      <header>
        <span>
          {String(index + 1).padStart(2, "0")} / {entrances.length}
        </span>
        <select aria-label="Escolher chefe" value={index} onChange={(e) => change(+e.target.value)}>
          {entrances.map((s, i) => (
            <option key={s.id} value={i}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="button" aria-label="Voltar ao menu" onClick={close}>
          <X />
        </button>
      </header>
      {status !== "playing" && (
        <div className="nv-theater-status" role="status">
          {status === "error"
            ? "Não foi possível abrir esta cena."
            : status === "end"
              ? "Fim das aberturas"
              : entrances[index].name}
          {status !== "preparing" && (
            <button onClick={toggle}>
              {status === "end" ? "Assistir novamente" : "Tentar de novo"}
            </button>
          )}
        </div>
      )}
      <footer>
        <button aria-label="Chefe anterior" onClick={() => change(index - 1)}>
          <SkipBack />
        </button>
        <button
          aria-label={paused ? "Continuar" : "Pausar"}
          disabled={status === "preparing"}
          onClick={toggle}
        >
          {paused || status === "end" ? <Play /> : <Pause />}
        </button>
        <button aria-label="Repetir abertura" onClick={() => change(index)}>
          <RotateCcw />
        </button>
        <button aria-label="Próximo chefe" onClick={() => change(index + 1)}>
          <SkipForward />
        </button>
      </footer>
      <div className="nv-time">
        <span ref={meter} />
      </div>
    </dialog>
  );
}
