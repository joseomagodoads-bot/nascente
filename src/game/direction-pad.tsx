import { useCallback, useEffect, useState, type PointerEvent } from "react";
import { DirectionInput, UP, DOWN, LEFT, RIGHT, keysAt, direction } from "./dpad";
import "./direction-pad.css";

const arrows = [
  { key: UP, label: "Avançar", angle: 0 },
  { key: LEFT, label: "Mover à esquerda", angle: -90 },
  { key: RIGHT, label: "Mover à direita", angle: 90 },
  { key: DOWN, label: "Recuar", angle: 180 },
];

type Move = (x: number, y: number) => void;

export function DirectionPad({ onChange, onDoubleTap }: { onChange: Move; onDoubleTap: Move }) {
  const [input] = useState(() => new DirectionInput());
  const [keys, setKeys] = useState(0);

  const update = useCallback(() => {
    const mask = input.keys;
    const { x, y } = direction(mask);
    setKeys(mask);
    onChange(x, y);
  }, [input, onChange]);

  useEffect(() => {
    function reset() {
      input.reset();
      update();
    }
    // Soltar também ao abrir um painel, girar a tela ou trocar de aplicativo.
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", reset);
      document.removeEventListener("visibilitychange", reset);
      input.reset();
      onChange(0, 0);
    };
  }, [input, update, onChange]);

  function press(id: number, key: number, time: number) {
    const twice = input.press(id, key, time);
    update();
    if (twice) {
      const { x, y } = direction(key);
      onDoubleTap(x, y);
    }
  }

  function read(e: PointerEvent<HTMLDivElement>) {
    return keysAt(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
  }

  function cancel(e: PointerEvent<HTMLDivElement>) {
    if (input.release(e.pointerId, e.timeStamp, true)) update();
  }

  return (
    <div
      className="nv-dpad"
      role="group"
      aria-label="Movimento"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Sem captura, a saída do direcional encerra o movimento.
        }
        press(e.pointerId, read(e), e.timeStamp);
      }}
      onPointerMove={(e) => {
        if (input.move(e.pointerId, read(e))) update();
      }}
      onPointerUp={(e) => {
        if (input.release(e.pointerId, e.timeStamp)) update();
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerLeave={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) cancel(e);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {arrows.map(({ key, label, angle }) => (
        <button
          key={key}
          type="button"
          aria-label={label}
          aria-pressed={!!(keys & key)}
          onKeyDown={(e) => {
            if (e.key !== " " && e.key !== "Enter") return;
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) press(-1, key, e.timeStamp);
          }}
          onKeyUp={(e) => {
            if ((e.key === " " || e.key === "Enter") && input.release(-1, e.timeStamp)) update();
          }}
          onBlur={(e) => {
            if (input.release(-1, e.timeStamp, true)) update();
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${angle}deg)` }}>
            <path fill="currentColor" d="M12 2 23 17 12 13 1 17Z" />
            <path fill="currentColor" opacity=".65" d="M4 20 12 16 20 20 12 19Z" />
          </svg>
        </button>
      ))}
    </div>
  );
}
