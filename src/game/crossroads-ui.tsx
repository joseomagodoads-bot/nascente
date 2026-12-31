import { useMemo, useState } from "react";
import { ArrowRight, KeyRound, Landmark, Mail, MessagesSquare, Orbit, X } from "lucide-react";
import { VISITS, GATES, VAULTS, conversation } from "@/game/crossroads";
import type { NascenteEngine } from "@/game/engine";
import type { Done } from "@/game/works";

const ink = (n: number) => "#" + n.toString(16).padStart(6, "0");

export function VisitPrompt({ id, desk, station, onOpen }: {
  id: string; desk: boolean; station: boolean; onOpen: () => void;
}) {
  const who = VISITS.find((c) => c.id === id);
  if (!who) return null;
  const portal = who.kind === "gate";
  const vault = who.kind === "vault";
  const Icon = portal ? Orbit : vault ? KeyRound : MessagesSquare;
  return (
    <button type="button" onClick={onOpen}
      data-station={station} className={"nv-use absolute left-1/2 z-20 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-lg border border-[#ac9269] bg-bg/95 px-3 py-2 text-sm font-semibold whitespace-nowrap text-fg shadow-lg " +
        (station ? "bottom-[19rem] sm:bottom-56" : "bottom-60 sm:bottom-40")}>
      <Icon className="size-5" style={{ color: portal || vault ? ink(who.color) : "#ffd28f" }} />
      {portal ? "Abrir portal" : vault ? "Examinar relicário" : "Falar com " + who.name}
      {desk && <kbd className="rounded border border-line bg-[#332a20] px-2 py-0.5 font-sans text-xs">V</kbd>}
    </button>
  );
}

export function VisitPanel({ engine, onClose }: { engine: NascenteEngine; onClose: () => void }) {
  const [feedback, respond] = useState<Done>();
  const who = engine.nearby();
  const trails = useMemo(() => engine.excursions(), [engine]);
  if (!who) return <button type="button" className="absolute inset-0 z-50 bg-bg/90" onClick={onClose}>Fora de alcance · Voltar</button>;
  const dialog = who.kind === "gate" || who.kind === "vault" ? null : conversation(who, engine.save);
  const opened = engine.save.vaults ?? [];
  const title = who.kind === "gate" ? "Portal de viagem" : who.kind === "vault"
    ? `Selos da coroa · ${opened.length} de ${VAULTS.length}` : who.role;
  const message = engine.save.dispatch === "levando";
  const go = (id: string) => {
    const answer = engine.interact(who.id, id);
    if (answer.ok) onClose();
    else respond(answer);
  };
  const distance = (p: { x: number; z: number }) => Math.round(Math.hypot(p.x - who.x, p.z - who.z)) + " blocos";
  return (
    <div role="dialog" aria-modal="true" aria-label={who.name} className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
      onClick={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-lg border border-line bg-bg text-fg shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-line p-4">
          <div>
            <p className="mb-1 text-xs font-semibold tracking-widest text-[#e5bd81] uppercase">{title}</p>
            <h2 className="font-display text-2xl">{who.name}</h2>
          </div>
          <button type="button" aria-label="Voltar ao jogo" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line"><X className="size-5" /></button>
        </div>
        <div className="sheet-scroll min-h-0 space-y-3 overflow-y-auto p-4">
          {who.kind === "vault" ? (
            opened.includes(who.id) ? (
              <p className="leading-relaxed">{opened.length === VAULTS.length
                ? "Os três selos estão reunidos. Os lampiões solares já foram entregues."
                : "O relicário está vazio. Elsa, Ivo e Sira conhecem as passagens que levam aos três selos."}</p>
            ) : (
              <>
                <p className="leading-relaxed">{who.question}</p>
                {who.choices.map((choice) => (
                  <button key={choice} type="button" onClick={() => respond(engine.interact(who.id, choice))}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-line px-3 py-2 text-left hover:bg-[#2c251b]">
                    <KeyRound className="size-4 shrink-0" style={{ color: ink(who.color) }} />
                    {choice}
                  </button>
                ))}
              </>
            )
          ) : dialog ? (
            <>
              <p className="leading-relaxed">{dialog.line}</p>
              {dialog.price && <div className="rounded-lg border border-line p-3 text-sm"><p>{dialog.price}</p><p className="mt-1 text-muted">{dialog.detail}</p></div>}
              {dialog.action && <button type="button" className="min-h-12 w-full rounded-lg bg-[#e7b46e] px-3 py-2 font-semibold text-bg"
                onClick={() => respond(engine.interact(who.id))}>{dialog.action}</button>}
            </>
          ) : (
            <>
              {message && <p className="flex items-center gap-2 text-sm text-[#ffd28f]"><Mail className="size-4 shrink-0" />Entregue a carta a Dário, junto ao arco do castelo.</p>}
              <div className="space-y-2">
                {GATES.filter((g) => g !== who).map((g) => (
                  <button key={g.id} type="button" onClick={() => go(g.id)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-line px-3 py-2 text-left hover:bg-[#2c251b]">
                    <Orbit className="size-5 shrink-0" style={{ color: ink(g.color) }} />
                    <span className="flex-1"><span className="block text-sm font-semibold">{g.name}</span>
                      <span className="block text-xs text-muted">{g.line}</span></span>
                    <ArrowRight className="size-4 shrink-0 text-muted" />
                  </button>
                ))}
              </div>
              {!!trails.length && <div className="pt-1">
                <h3 className="font-display text-lg">Construções próximas</h3>
                <p className="mt-1 mb-2 text-xs text-muted">Viagem de ida. Para voltar, abra o mapa e escolha a Fogueira.</p>
                {trails.map((t) => (
                  <button key={t.id} type="button" onClick={() => go(t.id)} className="flex min-h-12 w-full items-center gap-2 border-t border-line py-2 text-left text-sm hover:text-[#ffd28f]">
                    <Landmark className="size-4 shrink-0 text-[#d3bc95]" /><span className="flex-1">{t.name}</span>
                    <span className="text-xs text-muted">{distance(t)}</span><ArrowRight className="size-4" />
                  </button>
                ))}
              </div>}
            </>
          )}
        </div>
        {feedback && <p role="status" className={"border-t border-line p-4 text-sm " + (feedback.ok ? "text-[#bada8e]" : "text-[#ff957a]")}>{feedback.text}</p>}
      </section>
    </div>
  );
}
