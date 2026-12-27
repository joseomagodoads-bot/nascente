import { DESK_KEYS } from "@/game/desk-keys";
import { useEffect, useState } from "react";
import { BlockIcon } from "@/game/block-icon";
import { BLOCKS, LAVA_BLOCK, WATER_BLOCK, shelfPage, type HudSnap } from "@/game/content";

/** Tecla desenhada, para ler o atalho sem abrir o menu. */
export function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-bg px-1 font-sans text-[0.6875rem] leading-none font-semibold text-fg">
      {children}
    </kbd>
  );
}

/** Identifica o botão pelo próprio desenho, inclusive com o ponteiro preso. */
function MouseHint({ button, label, action }: {
  button: "left" | "right" | "middle" | "wheel";
  label: string;
  action: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <svg width="21" height="29" viewBox="0 0 22 30" fill="none" aria-hidden="true" className="shrink-0 text-[#f5c278]">
        {button === "left" && <path d="M2 13V10A9 9 0 0 1 10 1V13Z" fill="currentColor" />}
        {button === "right" && <path d="M20 13V10A9 9 0 0 0 12 1V13Z" fill="currentColor" />}
        <rect x="1.8" y="1" width="18.4" height="28" rx="9.2" stroke="#f2eee1" strokeWidth="1.4" />
        <path d="M11 1V13M2 13H20" stroke="#f2eee1" strokeWidth="1.2"/>
        {button === "wheel" ? <path d="m8 7 3-3 3 3m-6 9 3 3 3-3M11 5V18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/> :
          <rect x="8.7" y="4" width="4.6" height="8" rx="2.3" fill={button === "middle" ? "currentColor" : "#15212c"} stroke="#15212c" />}
      </svg>
      <span className="flex flex-col text-left leading-tight">
        <span className="text-[11px] text-[#cebfa9]">{label}</span>
        <strong className="text-[13px] font-semibold text-[#fff6e0]">{action}</strong>
      </span>
    </div>
  );
}

function MouseGuide({ hud }: { hud: HudSnap }) {
  const liquid = hud.block === WATER_BLOCK || hud.block === LAVA_BLOCK;
  const breaking = liquid ? "Recolher" : hud.atFeet ? "Cavar abaixo" : "Quebrar";
  const placing = liquid ? hud.facingLiquid ? "Encher balde" : "Despejar"
    : BLOCKS[hud.block].id === "sementes" ? "Plantar" : hud.atFeet ? "Subir um bloco" : "Colocar";
  return (
    <div className="grid grid-cols-2 divide-x divide-[#c4a675]/25 whitespace-nowrap rounded-xl border border-[#a88853]/60 bg-[#08131dec] sm:grid-cols-4">
      <MouseHint button="left" label="Esquerdo" action={breaking} />
      <MouseHint button="right" label="Direito" action={placing} />
      <MouseHint button="wheel" label="Girar a roda" action="Trocar item" />
      <MouseHint button="middle" label="Clicar na roda" action="Sair do modo" />
    </div>
  );
}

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
  selectBlock,
  quiet,
}: {
  hud: HudSnap | null;
  held: boolean;
  selectBlock: (i: number) => void;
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
      {!hud.build && <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-lg bg-bg/75 px-3 py-2.5">
        {hints === null ? (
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
      </div>}

      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-3">
        {!held && (
          <p className="rounded-lg bg-bg/85 px-3 py-1.5 text-sm text-fg">
            Clique na tela para olhar com o mouse
          </p>
        )}
        {hud.build ? (
          <>
            <MouseGuide hud={hud} />
            <BlockBar hud={hud} selectBlock={selectBlock} />
          </>
        ) : <SkillBar hud={hud} />}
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

function BlockBar({ hud, selectBlock }: { hud: HudSnap; selectBlock: (i: number) => void }) {
  return (
    <ul className="flex max-w-[96vw] gap-1.5" aria-label="Blocos">
      {shelfPage(hud.bag, hud.block).map((i) => (
        <li key={BLOCKS[i].id} className="min-w-0">
          <button type="button" aria-pressed={hud.block === i} aria-label={BLOCKS[i].name}
            title={BLOCKS[i].name} onClick={() => selectBlock(i)}
            className={`pointer-events-auto relative flex h-[68px] w-[72px] max-w-full flex-col items-center justify-end gap-0.5 rounded-lg border pb-1.5 text-fg hover:border-accent ${hud.block === i ? "-translate-y-1 border-[#ffd38a] bg-[#372818f5] ring-1 ring-[#ffd38a]" : "border-line bg-bg/90"}`}
          >
            <span className="absolute top-1 right-1.5 text-xs tabular-nums">{hud.bag[i] ?? 0}</span>
            <BlockIcon block={i} className="size-8" />
            <span className="w-full truncate px-1 text-center text-[0.6875rem] leading-tight">
              {BLOCKS[i].name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
