import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { DirectionInput, UP, DOWN, LEFT, RIGHT, keysAt, direction, directionMode } from "./dpad";
import { Feather, Shield } from "lucide-react";
import type { NascenteEngine } from "./engine";
import "./direction-pad.css";

const tiles = [
  [UP | LEFT, "Frente à esquerda", -45],
  [UP, "Avançar", 0],
  [UP | RIGHT, "Frente à direita", 45],
  [LEFT, "Mover à esquerda", -90],
  [0, "Passo seguro", 0],
  [RIGHT, "Mover à direita", 90],
  [DOWN | LEFT, "Trás à esquerda", -135],
  [DOWN, "Recuar", 180],
  [DOWN | RIGHT, "Trás à direita", 135],
] as const;

type Props = {
  engine: NascenteEngine;
  flying: boolean;
  canFly: boolean;
  build: boolean;
  steady: boolean;
};

export function DirectionPad({ engine, flying, canFly, build, steady }: Props) {
  const mode = directionMode(flying, canFly, build);
  const wings = mode !== "ground";
  const precision = build && !flying;
  const vertical = useRef(0);
  const [input] = useState(() => new DirectionInput());
  const [keys, setKeys] = useState(0);

  const update = useCallback(() => {
    const mask = input.keys;
    const { x, y } = direction(mask);
    setKeys(mask);
    engine.stick.x = x;
    engine.stick.y = y;
    if (vertical.current !== input.axis) {
      vertical.current = input.axis;
      engine.pressFlightAxis(input.axis);
    }
  }, [input, engine]);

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
      engine.stick.x = engine.stick.y = 0;
      if (vertical.current) engine.pressFlightAxis(0);
      vertical.current = 0;
    };
  }, [input, update, engine]);

  function press(id: number, key: number, time: number) {
    const twice = input.press(id, key, time, mode);
    update();
    if (precision && (!key || twice)) engine.pressSteady(!steady);
    else if (twice) {
      const { x, y } = direction(key);
      engine.requestDodge(x, y);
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
      data-stick
      className={wings ? "nv-dpad nv-directions" : "nv-dpad"}
      data-precision={precision || undefined}
      role="group"
      aria-label={wings ? "Direcional de oito posições" : "Movimento"}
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
      {tiles.map(([key, name, angle], i) => {
        const diagonal = i % 2 === 0 && i !== 4;
        if (diagonal && !wings) return null;
        if (!key && !precision)
          return wings ? (
            <span key={key} className="nv-pad-center" aria-hidden>
              <Feather size={19} />
            </span>
          ) : null;
        const lift = key === UP && wings;
        const dive = key === DOWN && flying;
        const label = lift
          ? "Frente. Toque duas vezes para subir"
          : dive
            ? "Trás. Toque duas vezes para descer"
            : name;
        return (
          <button
            style={{ gridRow: Math.floor(i / 3) + 1, gridColumn: (i % 3) + 1 }}
            data-diagonal={diagonal || undefined}
            key={key}
            type="button"
            aria-label={label}
            aria-pressed={!key ? steady : wings ? keys === key : !!(keys & key)}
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
            {!key ? (
              <Shield size={18} />
            ) : (
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                style={{ transform: `rotate(${angle}deg)` }}
              >
                <path fill="currentColor" d="M12 2 23 17 12 13 1 17Z" />
                {(!wings || lift || dive) && (
                  <path fill="currentColor" opacity=".65" d="M4 20 12 16 20 20 12 19Z" />
                )}
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}
