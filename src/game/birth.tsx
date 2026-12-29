import { useEffect, useRef, useState, type ReactNode } from "react";
import { Backpack, ChevronLeft, ChevronRight, Dices, Play, Swords, ScanFace, Scan } from "lucide-react";
import { CLASSES, classById, domsOf, type ClassDef } from "@/game/classes";
import { birthWeapon, CLASS_GIFTS } from "@/game/class-gifts";
import { itemDef } from "@/game/gear";
import { rollSoul, type Soul } from "@/game/content";
import { nativeBeard } from "@/game/regalia";
import { BEARDS, BULKS, CAPES, DYES, FRAMES, HAIR_STYLES, HEADS, MANE_STYLES, MARKS, MARK_COLORS, TALLS, fitLook, lookSizes, rollLook, type Look } from "@/game/looks";
import { RACES, raceById } from "@/game/races";
import { ROSTER } from "@/game/roster";
import { selectClass, selectRace } from "./identity";
import { Stage } from "@/game/stage";

type Tab = "raca" | "classe" | "visual";
const TABS: { id: Tab; name: string }[] = [
  { id: "classe", name: "Classe" },
  { id: "raca", name: "Raça" },
  { id: "visual", name: "Aparência" },
];
const ROLES: ClassDef["role"][] = ["Linha de frente", "Lâmina", "Distância", "Magia", "Apoio"];
const ORDERED = ROLES.flatMap((role) => CLASSES.filter((c) => c.role === role));

/** Nascimento: a sorte escolhe tudo, e a pessoa pode sortear de novo ou ajustar. */
export function Birth({ onBorn, onBack, from, note, starter }: {
  onBorn: (soul: Soul) => void; onBack: () => void; from?: Soul; note?: string; starter?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [soul, setSoul] = useState<Soul>(() => from ?? { ...rollSoul(), ...ROSTER[0], look: { ...ROSTER[0].look } });
  const [tab, setTab] = useState<Tab>("classe");
  const [portrait, setPortrait] = useState(false);
  const [raceChosen, setRaceChosen] = useState(!!from);
  const [customized, setCustomized] = useState(!!from);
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

  const blocked = fail || detail !== "ready";
  function update(next: Soul) {
    if (next === soul) return;
    setDetail("loading");
    setSoul(next);
  }
  function chooseClass(id: Soul["cls"]) {
    if (soul.cls !== id) update(selectClass(soul, id, raceChosen || customized, customized));
    focusHead(false);
  }
  function chooseRace(id: Soul["race"]) {
    setRaceChosen(true);
    update(selectRace(soul, id, customized));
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
        {fail && <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted">Não foi possível iniciar o 3D. Abra o jogo em um navegador com WebGL 2.</p>}
        <header className="safe-t pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-4">
          <div>
            <h1 className="font-display text-2xl leading-tight text-fg">{race.name}</h1>
            <p className="text-sm text-accent">{cls.name}</p>
            {!fail && detail !== "ready" && <p role="status" className="mt-1 text-xs font-medium text-accent">
              {detail === "loading" ? "Preparando personagem…" : "Falha ao carregar o personagem."}
            </p>}
            {note && <p className="mt-1 max-w-56 text-xs leading-snug text-muted">{note}</p>}
          </div>
          <button type="button" onClick={onBack} className="pointer-events-auto h-11 px-2 text-sm text-muted">
            Voltar
          </button>
        </header>
        {!fail && detail !== "ready" && (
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
            setRaceChosen(true);
            setCustomized(true);
            update(rollSoul());
            focusHead(false);
          }}
          className="absolute right-3 bottom-3 flex size-12 items-center justify-center gap-2 rounded-full border border-line bg-bg/85 text-sm font-medium text-fg active:scale-95 lg:w-auto lg:px-4"
        >
          <Dices className="size-5 text-accent" />
          <span className="sr-only lg:not-sr-only">Sortear personagem</span>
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
          {tab === "raca" && (
            <>
              <Picker label="Raça" items={RACES} value={soul.race} onPick={chooseRace} />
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
              <Picker label="Classe" items={ORDERED} value={soul.cls} onPick={chooseClass} />
              <div className="mt-3 flex items-center gap-3" aria-live="polite" aria-atomic="true">
                <Backpack className="size-5 shrink-0 text-accent" aria-hidden />
                <p className="text-xs leading-relaxed text-muted">
                  <span className="block text-sm font-medium text-accent">{birthWeapon(cls.weapon)}</span>
                  {starter
                    ? CLASS_GIFTS[cls.weapon].supplies.map(([id, n]) => `${itemDef(id).name} ×${n}`).join(" · ")
                    : "Os itens da sua mochila ficam com você."}
                </p>
              </div>
              <Kit key={cls.id} soul={soul} onPlay={(i) => { focusHead(false); if (i < 0) stage.current?.combo(); else stage.current?.play(i); }} />
            </>
          )}
          {tab === "visual" && <>
            <Looks soul={soul} onLook={(look) => {
              setCustomized(true);
              update({ ...soul, look });
            }} onFace={focusHead} />
          </>}
        </div>
        <div className="safe-b shrink-0 border-t border-line px-4 pt-3">
          <button type="button" disabled={blocked} onClick={() => onBorn(soul)} className="disabled:opacity-50 mb-3 h-14 w-full rounded-lg bg-accent text-lg font-semibold text-bg active:scale-[0.99]">
            {fail || detail === "failed" ? "3D indisponível" : detail === "loading" ? "Preparando…" : from ? "Continuar" : "Nascer"}
          </button>
        </div>
      </section>
    </main>
  );
}

function Picker<T extends string>({ label, items, value, onPick }: {
  label: string; items: { id: T; name: string }[]; value: T; onPick: (id: T) => void;
}) {
  const index = items.findIndex(item => item.id === value);
  const cycle = (n: number) => onPick(items[(index + n + items.length) % items.length].id);
  return <div className="nv-select-hero">
    <button type="button" aria-label={label + " anterior"} onClick={() => cycle(-1)}><ChevronLeft size={18}/></button>
    <select aria-label={label} value={value} onChange={e => onPick(e.currentTarget.value as T)}>
      {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <button type="button" aria-label={label + " seguinte"} onClick={() => cycle(1)}><ChevronRight size={18}/></button>
  </div>;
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
  // A capa que veio com a classe é a dela; as outras trocam essa peça.
  const worn = ROSTER.find((r) => r.cls === soul.cls)?.look.cape;
  const capes = CAPES.map((name, i) => (i === worn ? "Da classe" : name));
  const words: [keyof Look, string, readonly string[], boolean][] = [
    ["hair", b.mane === "hair" ? "Penteado" : mane, b.mane === "hair" ? HAIR_STYLES : MANE_STYLES, true],
    ["beard", "Barba", nativeBeard(soul) ? ["Natural", ...BEARDS.slice(1)] : BEARDS, true],
    ["head", "Cabeça", HEADS, true],
    ["mark", "Marca", MARKS, true],
    ["frame", "Corpo", FRAMES, false],
    ["tall", "Altura", TALLS, false],
    ["bulk", "Porte", BULKS, false],
    ["cape", "Capa", capes, false],
    ["dye", "Tinta da roupa", DYES.map((d) => d.name), false],
  ];
  const colors: [keyof Look, string, number[], boolean][] = [
    ["skin", "Pele", b.skins, false],
    ["hairColor", b.mane === "hair" ? "Cabelo" : `Cor: ${mane.toLowerCase()}`, b.hairs, true],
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
          onLook(rolled);
        }}
        className="mb-1 flex h-11 items-center justify-center gap-2 rounded-lg border border-line text-sm text-fg active:scale-[0.99]"
      >
        <Dices className="size-4 text-accent" /> Sortear aparência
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
