import { useEffect, useState } from "react";
import { BlockIcon } from "@/game/block-icon";
import { BLOCKS, WATER_BLOCK, shelfPage, type HudSnap } from "@/game/content";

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
  [["Clique"], "Atacar ou segurar para minerar e cortar"],
  [["Shift"], "Rolar ou segurar para correr"],
  [["Espaço"], "Pular ou segurar para subir na água"],
  [["1", "2", "3"], "Dons"],
  [["4"], "Ult"],
  [["Botão direito"], "Travar no alvo"],
  [["Roda"], "Aproximar a câmera"],
  [["Z"], "Comer ou beber para curar"],
  [["V"], "Conversar ou usar portal"],
  [["I"], "Mochila"],
  [["C"], "Fabricar na bancada ou mergulhar na água"],
  [["B"], "Construir"],
  [["U"], "Selecionar água na construção"],
  [["N"], "Mapa"],
  [["M"], "Menu"],
];

const BUILD_KEYS: [string[], string][] = [
  [["Segurar clique"], "Tirar bloco"],
  [["Botão direito"], "Colocar bloco"],
  [["U"], "Selecionar água"],
  [["Roda"], "Trocar de bloco"],
  [["T"], "Fincar o marco"],
  [["B"], "Voltar à luta"],
];

const WATER_KEYS: [string[], string][] = [
  [["Clique"], "Recolher água"],
  [["Botão direito"], "Despejar água"],
  [["Roda"], "Trocar de bloco"],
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

const AIM_COLOR = { "": "#ffffff", bloco: "#ffffff", cria: "#ff6a4d", nao: "#ff6a4d" } as const;

/** Mira no centro exato da tela. Abre um pouco e muda de cor quando pega em algo. */
export function Sight({ on }: { on: HudSnap["aimAt"] }) {
  const gap = on ? 3 : 2;
  const arm = on ? 6 : 5;
  const bars = [
    { width: arm, height: 2, left: gap, top: -1 },
    { width: arm, height: 2, left: -gap - arm, top: -1 },
    { width: 2, height: arm, left: -1, top: gap },
    { width: 2, height: arm, left: -1, top: -gap - arm },
  ];
  return (
    <span className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-0" aria-hidden>
      {bars.map((b, i) => (
        <span key={i} className="absolute" style={{ ...b, background: AIM_COLOR[on], opacity: on ? 1 : 0.8, boxShadow: "0 0 0 1px rgba(10,12,14,0.55)" }} />
      ))}
    </span>
  );
}

/** Ar que resta no mergulho. Some quando o peito está cheio. */
export function Breath({ value }: { value: number }) {
  const low = value < 0.3;
  return (
    <div className="pointer-events-none absolute top-[62%] left-1/2 z-10 w-36 -translate-x-1/2" role="meter" aria-label="Ar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <p className={`mb-1 text-center text-xs font-semibold ${low ? "text-danger" : "text-fg"}`}>{value <= 0 ? "Sem ar" : "Ar"}</p>
      <div className="h-1.5 overflow-hidden rounded-full bg-bg/80">
        <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${value * 100}%`, background: low ? "var(--color-danger)" : "#9fe0ee" }} />
      </div>
    </div>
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
  const [hints, setHints] = useState<boolean | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setHints((v) => v ?? false), 12_000);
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
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-lg bg-bg/75 px-3 py-2.5">
        {hud.build ? (
          <KeyList rows={hud.block === WATER_BLOCK ? WATER_KEYS : BUILD_KEYS} />
        ) : hints === null ? (
          <>
            <KeyList rows={DESK_KEYS.slice(0, 4)} />
            <p className="mt-2 flex items-center gap-2 text-xs text-muted"><Key>H</Key> Todas as teclas</p>
          </>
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
      {hud.food && (
        <li className="relative flex h-16 w-20 flex-col justify-end overflow-hidden rounded-lg border border-line bg-bg/85 px-2 pb-1.5">
          <span className="absolute inset-x-0 bottom-0 bg-fg/15" style={{ height: `${hud.food.wait * 100}%` }} />
          <span className="absolute top-1.5 left-1.5">
            <Key>Z</Key>
          </span>
          <span className="absolute top-1.5 right-2 font-display text-sm text-accent">{hud.food.left > 0 ? hud.food.left : hud.food.n}</span>
          <span className="relative truncate text-xs text-fg">{hud.food.name}</span>
        </li>
      )}
    </ul>
  );
}

function BlockBar({ hud }: { hud: HudSnap }) {
  return (
    <ul className="flex gap-1.5" aria-label="Blocos">
      {shelfPage(hud.bag, hud.block).map((i, n) => (
        <li
          key={BLOCKS[i].id}
          className={`relative flex h-16 w-16 flex-col items-center justify-end rounded-lg border bg-bg/85 pb-1 ${hud.block === i ? "border-accent" : "border-line"}`}
        >
          <span className="absolute top-1 left-1">
            <Key>{String(n + 1)}</Key>
          </span>
          <span className="absolute top-1.5 right-1.5 text-xs text-fg">{hud.bag[i] ?? 0}</span>
          <BlockIcon block={i} />
          <span className="w-full truncate px-0.5 text-center text-[0.6875rem] leading-none text-fg">
            {BLOCKS[i].name}
          </span>
        </li>
      ))}
    </ul>
  );
}
