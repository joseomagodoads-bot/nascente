import { useEffect, useState } from "react";
import { BLOCKS, type HudSnap } from "@/game/content";

/** Tecla desenhada, para ler o atalho sem abrir o menu. */
export function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-bg px-1 font-sans text-[0.6875rem] leading-none font-semibold text-fg">
      {children}
    </kbd>
  );
}

/** Tudo que o PC faz, na ordem em que se aprende. Também aparece no menu. */
export const DESK_KEYS: [string[], string][] = [
  [["W", "A", "S", "D"], "Andar"],
  [["Mouse"], "Olhar em volta"],
  [["Clique"], "Golpe; segurar minera e corta"],
  [["Shift"], "Rolar; segurar corre"],
  [["Espaço"], "Pular"],
  [["1", "2", "3"], "Dons"],
  [["4"], "Ult"],
  [["Botão direito"], "Travar no alvo"],
  [["Roda"], "Aproximar a câmera"],
  [["I"], "Mochila"],
  [["C"], "Fabricar perto da bancada"],
  [["B"], "Construir"],
  [["N"], "Mapa"],
  [["M"], "Menu"],
];

const BUILD_KEYS: [string[], string][] = [
  [["Clique"], "Tirar bloco"],
  [["Botão direito"], "Colocar bloco"],
  [["Roda"], "Trocar de bloco"],
  [["T"], "Fincar o marco"],
  [["B"], "Voltar à luta"],
];

export function KeyList({ rows }: { rows: [string[], string][] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map(([keys, what]) => (
        <li key={what} className="flex items-center gap-2 text-xs text-fg">
          <span className="flex gap-1">
            {keys.map((k) => (
              <Key key={k}>{k}</Key>
            ))}
          </span>
          {what}
        </li>
      ))}
    </ul>
  );
}

/** Rodapé do PC: dons com tecla e recarga, ou a fileira de blocos na construção. */
export function DeskHud({
  hud,
  held,
  quiet,
}: {
  hud: HudSnap | null;
  held: boolean;
  quiet: boolean;
}) {
  const [hints, setHints] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setHints(false), 20_000);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyH" && !e.repeat) setHints((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!hud || quiet) return null;
  return (
    <>
      {hud.build && (
        <span
          className="pointer-events-none absolute top-[46%] left-1/2 size-4 -translate-x-1/2 -translate-y-1/2"
          aria-hidden
        >
          <span className="absolute top-1/2 left-0 h-px w-full bg-fg" />
          <span className="absolute top-0 left-1/2 h-full w-px bg-fg" />
        </span>
      )}

      <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-lg bg-bg/75 px-3 py-2.5">
        {hud.build ? (
          <KeyList rows={BUILD_KEYS} />
        ) : hints ? (
          <>
            <KeyList rows={DESK_KEYS} />
            <p className="mt-2 flex items-center gap-2 text-xs text-muted">
              <Key>H</Key> Esconder
            </p>
          </>
        ) : (
          <p className="flex items-center gap-2 text-xs text-fg">
            <Key>H</Key> Teclas
          </p>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-3">
        {!held && (
          <p className="rounded-lg bg-bg/85 px-3 py-1.5 text-sm text-fg">
            Clique na tela para olhar com o mouse
          </p>
        )}
        {hud.build ? <BlockBar hud={hud} /> : <SkillBar hud={hud} />}
      </div>
    </>
  );
}

function SkillBar({ hud }: { hud: HudSnap }) {
  return (
    <ul className="flex gap-2" aria-label="Dons">
      {hud.skills.map((s, i) => {
        const left = s.maxCd > 0 ? Math.min(1, s.cd / s.maxCd) : 0;
        const ready = s.cd <= 0.05;
        const free = ready && s.paid;
        return (
          <li
            key={`${i}-${s.name}`}
            className={`relative flex h-16 w-24 flex-col justify-end overflow-hidden rounded-lg border bg-bg/85 px-2 pb-1.5 ${s.ult || s.again ? "border-accent" : "border-line"}`}
          >
            <span
              className="absolute inset-x-0 bottom-0 bg-fg/15"
              style={{ height: `${left * 100}%` }}
            />
            <span className="absolute top-1.5 left-1.5">
              <Key>{String(i + 1)}</Key>
            </span>
            <span className="absolute top-1.5 right-2 font-display text-sm text-accent">
              {ready ? s.rank : Math.ceil(s.cd)}
            </span>
            <span className="relative text-[0.6875rem] leading-tight" style={{ color: s.again ? "var(--color-accent)" : s.paid ? hud.res.color : "var(--color-danger)" }}>
              {s.again ? "de novo" : s.cost}
            </span>
            <span className={`relative truncate text-xs ${free ? "text-fg" : "text-muted"}`}>
              {s.name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function BlockBar({ hud }: { hud: HudSnap }) {
  return (
    <ul className="flex gap-1.5" aria-label="Blocos">
      {BLOCKS.map((b, i) => (
        <li
          key={b.id}
          className={`relative flex h-16 w-16 flex-col items-center justify-end rounded-lg border bg-bg/85 pb-1 ${hud.block === i ? "border-accent" : "border-line"}`}
        >
          <span className="absolute top-1 left-1">
            <Key>{String(i + 1)}</Key>
          </span>
          <span className="absolute top-1.5 right-1.5 text-xs text-fg">{hud.bag[i] ?? 0}</span>
          <span
            className="mb-1 size-4 rounded-sm"
            style={{ background: `#${b.color.toString(16).padStart(6, "0")}` }}
          />
          <span className="w-full truncate px-0.5 text-center text-[0.6875rem] leading-none text-fg">
            {b.name}
          </span>
        </li>
      ))}
    </ul>
  );
}
