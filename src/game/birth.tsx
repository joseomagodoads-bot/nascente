import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Dices, Play, Swords, ScanFace, Scan, Check } from "lucide-react";
import { CLASSES, classById, domsOf, type ClassDef } from "@/game/classes";
import { rollSoul, type Soul } from "@/game/content";
import { BEARDS, BULKS, CAPES, DYES, FRAMES, HAIR_STYLES, HEADS, MANE_STYLES, MARKS, MARK_COLORS, TALLS, fitLook, lookSizes, rollLook, type Look } from "@/game/looks";
import { RACES, raceById } from "@/game/races";
import { ROSTER } from "@/game/roster";
import { presetNumber } from "./hd-model";
import { Stage } from "@/game/stage";

type Tab = "elenco" | "raca" | "classe" | "visual";
const TABS: { id: Tab; name: string }[] = [
  { id: "elenco", name: "Elenco" },
  { id: "raca", name: "Raça" },
  { id: "classe", name: "Classe" },
  { id: "visual", name: "Aparência" },
];
const ROLES: ClassDef["role"][] = ["Linha de frente", "Lâmina", "Distância", "Magia", "Apoio"];
const ORDERED = ROLES.flatMap((role) => CLASSES.filter((c) => c.role === role));

/** Nascimento: a sorte escolhe tudo, e a pessoa pode sortear de novo ou ajustar. */
export function Birth({ onBorn, onBack, from, note }: { onBorn: (soul: Soul) => void; onBack: () => void; from?: Soul; note?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [soul, setSoul] = useState<Soul>(() => from ?? { ...rollSoul(), ...ROSTER[0], look: { ...ROSTER[0].look } });
  const [tab, setTab] = useState<Tab>(from ? "classe" : "elenco");
  const [portrait, setPortrait] = useState(false);
  const [keepCustom, setKeepCustom] = useState(false);
  function focusHead(on: boolean) {
    setPortrait(on);
    stage.current?.face(on);
  }
  const [fail, setFail] = useState(false);
  const [detail, setDetail] = useState<"loading"|"ready"|"base"|"failed">("loading");
  const race = raceById(soul.race);
  const cls = classById(soul.cls);

  useEffect(() => {
    if (!canvasRef.current) return;
    try {
      const s = new Stage(canvasRef.current);
      stage.current = s;
      return () => {
        s.dispose();
        stage.current = null;
      };
    } catch {
      setFail(true);
    }
  }, []);
  useEffect(() => stage.current?.set(soul, setDetail), [soul]);

  const blocked = fail || detail === "loading" || detail === "failed";
  function put(next: Partial<Soul>) {
    setSoul((s) => ({ ...s, ...next }));
  }
  function chooseClass(id: Soul["cls"]) {
    const preset = ROSTER.find(p => p.cls === id);
    if (preset && (!keepCustom || presetNumber(soul))) {
      put({ ...preset, look: { ...preset.look } });
      setKeepCustom(false);
    } else put({ cls: id });
    focusHead(false);
  }
  function open(next: Tab) {
    setTab(next);
    focusHead(false);
  }

  return (
    <main className="game-lock nv-birth absolute inset-0 flex flex-col bg-bg landscape:flex-row">
      <div className="relative min-h-0 flex-[1.05] landscape:flex-1">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />
        {fail && <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted">Este aparelho não abriu o 3D.</p>}
        <header className="safe-t pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-4">
          <div>
            <h1 className="font-display text-2xl leading-tight text-fg">{race.name}</h1>
            <p className="text-sm text-accent">{cls.name}</p>
            {!fail && detail === "base" && <p className="mt-1 text-xs text-accent">Edição livre · modelo básico</p>}
            {!fail && detail !== "base" && <p role="status" className="mt-1 text-xs font-medium text-accent">
              {detail === "ready" ? "Modelo HD" : detail === "loading" ? "Carregando modelo HD…" : "Falha ao carregar o personagem."}
            </p>}
            {note && <p className="mt-1 max-w-56 text-xs leading-snug text-muted">{note}</p>}
          </div>
          <button type="button" onClick={onBack} className="pointer-events-auto h-11 px-2 text-sm text-muted">
            Voltar
          </button>
        </header>
        {!fail && (detail === "loading" || detail === "failed") && (
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            {detail === "loading" ? <span aria-hidden="true" className="size-8 rounded-full border-2 border-line border-t-accent motion-safe:animate-spin" /> :
              <button type="button" className="pointer-events-auto rounded-full border border-accent px-5 py-3 text-accent" onClick={() => stage.current?.set(soul, setDetail)}>Tentar novamente</button>}
          </div>
        )}
        <button type="button" aria-label={portrait ? "Ver corpo inteiro" : "Ver rosto"}
          onClick={() => focusHead(!portrait)}
          className="absolute bottom-3 left-3 grid size-12 place-items-center rounded-full border border-line bg-bg/85 text-accent active:scale-95">
          {portrait ? <Scan className="size-5" /> : <ScanFace className="size-5" />}
        </button>
        <button
          type="button"
          onClick={() => {
            const next = ROSTER[Math.floor(Math.random() * ROSTER.length)];
            const rolled = rollSoul();
            setSoul(tab === "elenco" || tab === "classe" ? { ...rolled, ...next, look: { ...next.look } } : rolled);
            focusHead(false);
          }}
          className="absolute right-3 bottom-3 flex size-12 items-center justify-center gap-2 rounded-full border border-line bg-bg/85 text-sm font-medium text-fg active:scale-95 lg:w-auto lg:px-4"
        >
          <Dices className="size-5 text-accent" />
          <span className="sr-only lg:not-sr-only">{tab === "elenco" || tab === "classe" ? "Sortear elenco" : "Sortear"}</span>
        </button>
      </div>

      <section className="flex min-h-0 flex-1 flex-col border-t border-line landscape:max-w-md landscape:border-t-0 landscape:border-l">
        <div role="tablist" className="flex shrink-0 border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => open(t.id)}
              className={`h-12 flex-1 border-b-2 text-sm font-medium ${tab === t.id ? "border-accent text-fg" : "border-transparent text-muted"}`}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div key={tab} className="sheet-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === "elenco" && (
            <>
              <p className="mb-2 text-sm text-muted">Escolha um dos 30 modelos HD ou personalize um herói nas outras abas.</p>
              <div className="flex flex-col">
                {ROSTER.map((preset, index) => {
                  const selected = presetNumber(soul) === index + 1;
                  return <button type="button" key={preset.cls} aria-pressed={selected}
                    onClick={() => { setKeepCustom(false); put({ ...preset, look: { ...preset.look } }); focusHead(false); }}
                    className={`flex min-h-14 items-center gap-3 border-b border-line px-2 text-left hover:bg-white/5 ${selected ? "bg-accent/10" : ""}`}>
                    <span className="font-mono text-xs text-accent">{String(index + 1).padStart(2, "0")}</span>
                    <span className="flex-1">
                      <span className="block text-base font-medium leading-5">{classById(preset.cls).name}</span>
                      <span className="block text-xs text-muted">{raceById(preset.race).name}</span>
                    </span>
                    {selected ? <Check className="size-5 text-accent" /> : <ChevronRight className="size-4 text-muted" />}
                  </button>;
                })}
              </div>
            </>
          )}
          {tab === "raca" && (
            <>
              <p className="mb-2 text-sm text-muted">Cada modelo HD tem uma raça de origem. Escolher outra raça ativa a edição livre com o modelo básico.</p>
              <Chips items={RACES} value={soul.race} onPick={(id) => put({ race: id, look: fitLook(soul.look, id) })} />
              <p className="mt-3 text-sm leading-snug text-muted">{race.blurb}</p>
              <p className="mt-2 text-sm leading-snug text-fg">
                <b className="text-accent">{race.trait.name}.</b> {race.trait.text}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2">
                <Stat name="Vida" v={race.hp} />
                <Stat name="Força" v={race.force} />
                <Stat name="Magia" v={race.magic} />
                <Stat name="Passo" v={race.spd} />
                <Stat name="Mana" v={race.mana} />
                <Stat name="Fôlego" v={race.stam} />
                <Stat name="Recarga" v={2 - race.cdr} />
              </dl>
            </>
          )}
          {tab === "classe" && (
            <>
              {detail === "base" ? <>
                <label className="flex min-h-11 items-center gap-2 text-sm text-fg">
                  <input type="checkbox" checked={keepCustom} onChange={e => setKeepCustom(e.currentTarget.checked)} />
                  Manter raça e edição livre ao trocar de classe
                </label>
                <button type="button" className="mb-3 rounded-full border border-accent px-4 py-2 text-sm text-accent" onClick={() => {
                  const preset = ROSTER.find(p => p.cls === soul.cls)!;
                  put({ ...preset, look: { ...preset.look } });
                  setKeepCustom(false);
                  focusHead(false);
                }}>Usar modelo HD e raça da classe</button>
              </> :
                <p className="mb-2 text-sm text-muted">Cada classe do elenco usa sua própria raça e aparência. Você pode personalizar depois.</p>}
              <Chips items={ORDERED} value={soul.cls} onPick={chooseClass} />
              <Kit key={cls.id} soul={soul} onPlay={(i) => { focusHead(false); if (i < 0) stage.current?.combo(); else stage.current?.play(i); }} />
            </>
          )}
          {tab === "visual" && <>
            <p className="mb-2 text-sm text-muted">Altura, porte, corpo e cores mantêm o modelo HD. Outros cortes de cabelo, barbas, marcas, capacetes ou capas usam o modelo básico.</p>
            <button className="mb-2 min-h-11 w-full rounded-lg border border-accent px-3 text-sm text-accent" type="button" onClick={() => {
              const preset = ROSTER.find(p => p.cls === soul.cls)!;
              put({ ...preset, look: { ...preset.look } });
              setKeepCustom(false);
              focusHead(false);
            }}>Restaurar modelo HD e raça da classe</button>
            <Looks soul={soul} onLook={(look) => put({ look })} onFace={focusHead} /></>}
        </div>
        <div className="safe-b shrink-0 border-t border-line px-4 pt-3">
          <button type="button" disabled={blocked} onClick={() => onBorn(soul)} className="disabled:opacity-50 mb-3 h-14 w-full rounded-lg bg-accent text-lg font-semibold text-bg active:scale-[0.99]">
            {detail === "loading" ? "Preparando…" : from ? "Continuar" : "Nascer"}
          </button>
        </div>
      </section>
    </main>
  );
}

function Chips<T extends string>({ items, value, onPick }: { items: { id: T; name: string }[]; value: T; onPick: (id: T) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2, behavior: "smooth" });
  }, [value]);
  return (
    <div ref={row} className="sheet-scroll relative -mx-4 grid snap-x auto-cols-max grid-flow-col grid-rows-2 gap-1.5 overflow-x-auto px-4 pb-1">
      {items.map((r) => (
        <button
          key={r.id}
          type="button"
          aria-pressed={value === r.id}
          onClick={() => onPick(r.id)}
          className={`h-11 rounded-full border px-3.5 text-sm ${value === r.id ? "border-accent bg-accent font-semibold text-bg" : "border-line text-fg"}`}
        >
          {r.name}
        </button>
      ))}
    </div>
  );
}

/** Barra em torno de 1: metade é o valor comum. */
function Stat({ name, v }: { name: string; v: number }) {
  return (
    <div>
      <dt className="flex justify-between text-xs text-muted">
        {name}
        <span className="text-fg">{Math.round(v * 100)}</span>
      </dt>
      <dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(6, Math.min(100, (v - 0.5) * 100))}%` }} />
      </dd>
    </div>
  );
}

/** Mecânica e dons da classe. Tocar num deles mostra no palco. */
function Kit({ soul, onPlay }: { soul: Soul; onPlay: (i: number) => void }) {
  const cls = classById(soul.cls);
  const race = raceById(soul.race);
  const doms = domsOf(soul.cls, soul.dom);
  const [open, setOpen] = useState(-1);
  const at = open >= 0 ? doms[open] : null;
  return (
    <div className="mt-3">
      <div className="grid grid-cols-5 gap-1.5">
        <KitButton
          name="Golpes"
          icon={<Swords className="size-4" />}
          on={open === -1}
          onClick={() => {
            setOpen(-1);
            onPlay(-1);
          }}
        />
        {doms.map((d, i) => (
          <KitButton
            key={i}
            name={i === 3 ? "Ult" : i === 2 ? "Alma" : `Dom ${i + 1}`}
            icon={<Play className="size-4" />}
            on={open === i}
            onClick={() => {
              setOpen(i);
              onPlay(i);
            }}
          />
        ))}
      </div>
      <p className="mt-2 min-h-14 text-sm leading-snug text-muted">
        {at ? (
          <>
            <b className="text-fg">{at.name}</b> <span className="font-display text-accent">{soul.ranks[open]}</span>
            <span className="text-xs">
              {" "}
              · {at.cost} {cls.res.name.toLowerCase()} · {at.cd} s{open === 2 ? " · da alma" : ""}
            </span>
            <br />
            {at.blurb}
          </>
        ) : (
          <>
            {cls.role}. {cls.blurb}
            <br />
            <b className="text-fg">{cls.mech.name}.</b> {cls.mech.text}
            <br />
            Fôlego {Math.round(cls.stam * race.stam)}
            {cls.res.blood ? ", paga os dons com a própria vida" : `, mana ${Math.round(cls.res.pool * race.mana)}`}. O golpe comum gasta {cls.basic.mana ? "mana" : cls.basic.stam[0] ? "fôlego" : "nada"}.
          </>
        )}
      </p>
    </div>
  );
}

function KitButton({ name, icon, on, onClick }: { name: string; icon: ReactNode; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg border text-xs active:scale-95 ${on ? "border-accent text-fg" : "border-line text-muted"}`}>
      {icon}
      {name}
    </button>
  );
}

const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

function Looks({ soul, onLook, onFace }: { soul: Soul; onLook: (l: Look) => void; onFace: (on: boolean) => void }) {
  const { look } = soul;
  const race = raceById(soul.race);
  const b = race.body;
  const n = lookSizes(soul.race);
  const put = (k: keyof Look, v: number, face: boolean) => {
    onFace(face);
    onLook({ ...look, [k]: ((v % n[k]) + n[k]) % n[k] });
  };
  const mane = { hair: "Cabelo", leaf: "Folhagem", feather: "Penacho", fin: "Crista", spikes: "Espinhos", none: "" }[b.mane];
  const words: [keyof Look, string, readonly string[], boolean][] = [
    ["hair", mane, b.mane === "hair" ? HAIR_STYLES : MANE_STYLES, true],
    ["beard", "Barba", BEARDS, true],
    ["mark", "Marca", MARKS, true],
    ["head", "Cabeça", HEADS, true],
    ["frame", "Corpo", FRAMES, false],
    ["tall", "Altura", TALLS, false],
    ["bulk", "Porte", BULKS, false],
    ["cape", "Capa", CAPES, false],
    ["dye", "Tinta da roupa", DYES.map((d) => d.name), false],
  ];
  const colors: [keyof Look, string, number[], boolean][] = [
    ["skin", "Pele", b.skins, false],
    ["hairColor", `Cor: ${mane.toLowerCase()}`, b.hairs, true],
    ["eyes", "Olhos", b.eyes, true],
    ["markColor", "Cor da marca", MARK_COLORS, true],
  ];
  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => {
          onFace(false);
          const rolled = rollLook(soul.race);
          if (presetNumber(soul)) {
            const { tall, bulk, frame, skin, eyes, hairColor, dye } = rolled;
            onLook({ ...look, tall, bulk, frame, skin, eyes, hairColor, dye });
          } else onLook(rolled);
        }}
        className="mb-1 flex h-11 items-center justify-center gap-2 rounded-lg border border-line text-sm text-fg active:scale-[0.99]"
      >
        <Dices className="size-4 text-accent" /> {presetNumber(soul) ? "Sortear aparência em HD" : "Sortear só a aparência"}
      </button>
      {colors
        .filter(([k]) => n[k] > 1 && (k !== "markColor" || look.mark > 0))
        .map(([k, name, list, face]) => (
          <div key={k} className="flex items-center gap-3 border-b border-line py-2">
            <span className="w-24 shrink-0 text-sm text-muted">{name}</span>
            <div className="flex flex-wrap gap-1.5">
              {list.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`${name} ${i + 1}`}
                  aria-pressed={look[k] === i}
                  onClick={() => put(k, i, face)}
                  className={`size-8 rounded-full border-2 ${look[k] === i ? "border-fg" : "border-line"}`}
                  style={{ background: css(c) }}
                />
              ))}
            </div>
          </div>
        ))}
      {words
        .filter(([k]) => n[k] > 1)
        .map(([k, name, list, face]) => (
          <div key={k} className="flex h-12 items-center justify-between border-b border-line">
            <span className="text-sm text-muted">{name}</span>
            <div className="flex items-center">
              <button type="button" aria-label={`${name}: anterior`} onClick={() => put(k, look[k] - 1, face)} className="flex size-11 items-center justify-center text-fg">
                <ChevronLeft className="size-5" />
              </button>
              <span className="w-32 text-center text-sm text-fg">{list[look[k]]}</span>
              <button type="button" aria-label={`${name}: próximo`} onClick={() => put(k, look[k] + 1, face)} className="flex size-11 items-center justify-center text-fg">
                <ChevronRight className="size-5" />
              </button>
            </div>
          </div>
        ))}
    </div>
  );
}
