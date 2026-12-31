import { useRef, type CSSProperties } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import type { HudSnap } from "./content";
import { CHORUS_HP } from "./chorus-fight";
import "./chorus.css";

type Below = NonNullable<HudSnap["under"]>;

export function ChorusHud({
  under,
  desk,
  writing,
  open,
  send,
  close,
}: {
  under: Below;
  desk: boolean;
  writing: boolean;
  open: () => void;
  send: (s: string) => void;
  close: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const story = under.story;
  if (!story) return null;
  return (
    <>
      <div className="co-talk" data-writing={writing}>
        <ul aria-live="polite" className="co-lines">
          {under.feed.map(({ id, text, kind }) => (
            <li key={id} data-kind={kind}>
              {text}
            </li>
          ))}
          {story.typing && <li className="co-typing">{story.typing} está digitando…</li>}
        </ul>
        {writing ? (
          <form
            role="dialog"
            aria-label="Chat do Mundo Invertido"
            onSubmit={(e) => {
              e.preventDefault();
              const text = input.current?.value.trim();
              if (text) send(text);
            }}
          >
            <input
              autoFocus
              ref={input}
              type="text"
              maxLength={120}
              enterKeyHint="send"
              autoComplete="off"
              placeholder={"Responder a " + story.name}
              aria-label="Sua mensagem"
            />
            <button aria-label="Enviar mensagem" type="submit">
              <Send size={19} />
            </button>
            <button aria-label="Fechar chat" type="button" onClick={close}>
              <X size={19} />
            </button>
          </form>
        ) : (
          story.chat && (
            <button type="button" className="co-reply" onClick={open}>
              <MessageCircle size={16} />
              {desk ? "Enter · Responder" : "Responder"}
            </button>
          )
        )}
      </div>
      {!!story.voice && <p className="co-caption">{story.voice}</p>}
      {story.hp !== undefined && (
        <div className="co-boss">
          <div>
            <strong>O Coro</strong>
            <span>{Math.ceil(story.hp).toLocaleString("pt-BR")}</span>
          </div>
          <progress aria-label="Vida de O Coro" max={CHORUS_HP} value={story.hp} />
          {story.hint && <em>{story.hint}</em>}
        </div>
      )}
      {story.chaos > 0 && (
        <div
          className="co-tear"
          data-steady={story.steady}
          style={{ "--tear": story.chaos, "--end": story.final } as CSSProperties}
        >
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
    </>
  );
}

export function Ejected({
  trial,
  saved,
  again,
  leave,
}: {
  trial: boolean;
  saved: boolean;
  again: () => void;
  leave: () => void;
}) {
  return (
    <div className="co-out">
      <section role="alertdialog" aria-labelledby="co-title">
        <svg viewBox="0 0 180 96" width={144} fill="none" stroke="currentColor" aria-hidden>
          <path d="M5 48Q88 -22 175 48Q90 118 5 48ZM21 48Q87 -4 159 48Q87 100 21 48Z" />
          <circle cx="90" cy="48" r="29" />
          <circle cx="90" cy="48" r="23" strokeDasharray="1 4" strokeWidth="5" />
          <path d="M90 24Q74 52 90 72Q106 46 90 24" fill="currentColor" />
          <path d="M46 35L38 8M134 35L143 8M37 58L23 79M143 58L157 79M63 67L54 94M117 67L126 94" />
        </svg>
        <small>Mundo Invertido</small>
        <h1 id="co-title">Desconectado do mundo</h1>
        <p>O Coro encerrou sua sessão.</p>
        <p className="co-muted">
          {trial
            ? "Fim do ensaio. A campanha ficou intacta."
            : saved
              ? "Você continua vivo. Seu progresso foi salvo."
              : "Não foi possível salvar a saída. Seu último salvamento foi mantido."}
        </p>
        <button type="button" onClick={again}>
          {trial ? "Repetir ensaio" : "Voltar ao mundo"}
        </button>
        <button type="button" onClick={leave}>
          Menu principal
        </button>
      </section>
    </div>
  );
}
