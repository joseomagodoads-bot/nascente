import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import {
  Apple,
  Anvil,
  ArrowUp,
  Axe,
  Backpack,
  Crosshair,
  Copy,
  Maximize2,
  Minimize2,
  RotateCw,
  BookOpen,
  Hammer,
  Mountain,
  Pickaxe,
  RotateCcw,
  Sparkles,
  ArrowDown,
  ChevronsRight,
  CloudHail,
  EyeOff,
  Flame,
  Ghost,
  Heart,
  Magnet,
  Minus,
  PawPrint,
  Send,
  Shield,
  Skull,
  Snowflake,
  Sun,
  Target,
  Wind,
  Zap,
  Anchor,
  Bird,
  Bomb,
  Bone,
  BrickWall,
  CircleDashed,
  Coins,
  Combine,
  Dices,
  Dna,
  Drama,
  Droplets,
  FastForward,
  Fence,
  Flower2,
  Grab,
  Hand,
  Link2,
  LogOut,
  Orbit,
  RefreshCw,
  Rocket,
  Shell,
  ShieldAlert,
  Slash,
  Tornado,
  Volume2,
  WandSparkles,
  Waves,
  type LucideIcon,
  Sword,
  Swords,
  Trees,
  X,
} from "lucide-react";
import {
  BIOMES,
  BLOCKS,
  shelf,
  type HudSnap,
  type Soul,
  SKILL_MUL,
  skillRankIndex,
} from "@/game/content";
import { BlockIcon } from "@/game/block-icon";
import { BagPanel } from "@/game/bag-ui";
import { Birth } from "@/game/birth";
import { CLASSES, classById, domsOf, type ActKind, type Dom } from "@/game/classes";
import { NascenteEngine } from "@/game/engine";
import { BannerView, Bestiary, BossBar, TargetBar } from "@/game/horde-ui";
import { Breath, DESK_KEYS, DeskHud, Sight, Key, KeyList } from "@/game/desk-hud";
import { forceDevice, useDevice } from "@/game/device";
import { TIERS, type QualityPref } from "@/game/quality";
import { LOOK_MAX, LOOK_MIN, savePrefs, type DevicePref, type Prefs } from "@/game/prefs";
import { RACES, raceById } from "@/game/races";
import { BOSS_BY_KIND, MONSTER_KINDS } from "@/game/bestiary";
import { parseSeed, randomSeed, switchWorld, worldShelf, type Archive } from "@/game/seed";
import { freshSave, type Save } from "@/game/save";
import { shell } from "@/game/shell";
import { SPAWN_X, SPAWN_Y, SPAWN_Z } from "@/game/world";
import { SITES } from "@/game/structures";
import { VisitPanel, VisitPrompt } from "@/game/crossroads-ui";
import { SeedMap } from "@/game/seed-map";
import { WorldMap } from "@/game/worldmap";
import { hunts, regions, MONSTERS as huntList } from "./hunts/rules";
import type { Mode } from "./hunts/encounters";

type Phase = "gate" | "birth" | "choose" | "world";

/** Painéis que pausam o jogo e soltam o mouse. */
type Panel = "none" | "visit" | "menu" | "map" | "mochila" | "fabricar";
const PANEL_KEYS: Record<string, Panel> = { KeyV: "visit", KeyM: "menu", KeyN: "map", KeyI: "mochila", Tab: "mochila", KeyC: "fabricar" };

export function NascenteApp() {
  const [phase, setPhase] = useState<Phase>("gate");
  const [shelf, setShelf] = useState<ReturnType<typeof worldShelf> | null>(null);
  const [error, setError] = useState("");
  const [seed, setSeed] = useState("");
  const [same, setSame] = useState(false);
  const saveRef = useRef<Save | null>(null);
  const existing = shelf?.save;

  useEffect(() => {
    try {
      setShelf(worldShelf());
      setSeed(randomSeed());
    } catch {
      setError("Não foi possível ler os dados locais. O progresso foi preservado. Verifique o armazenamento e recarregue o jogo.");
    }
  }, []);

  function enter(save: Save) {
    saveRef.current = save;
    setPhase("world");
  }

  function activate(next: Save | Archive, preserveMap = false) {
    if (!shelf) return;
    try {
      const save = switchWorld(shelf.current, next, preserveMap);
      if (save.unborn) {
        setShelf(worldShelf());
        setPhase("choose");
      } else enter(save);
    } catch (e) {
      setError(e instanceof DOMException
        ? "Sem acesso ou espaço para guardar a cópia. A troca foi cancelada."
        : e instanceof Error ? e.message : "Não foi possível trocar de mundo.");
      setPhase("gate");
    }
  }

  function born(soul: Soul) {
    if (same && existing) {
      activate({ ...existing, soul, level: 1, xp: 0, hp: 9999, x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z, yaw: 0, cam: 0 }, true);
      return;
    }
    const n = parseSeed(seed);
    if (n !== null) activate(freshSave(n, soul, SPAWN_X, SPAWN_Y, SPAWN_Z));
  }

  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg text-fg">
      {phase === "gate" ? (
        <>
          {error && <p role="alert" className="mx-auto max-w-xl px-5 pt-4 text-sm text-accent">{error}</p>}
          {shelf ? (
            <Gate
              existing={shelf.save}
              copies={shelf.copies}
              seed={seed}
              onSeed={setSeed}
              onRestore={activate}
              onContinue={() => existing && (existing.unborn ? setPhase("choose") : enter(existing))}
              onBorn={(keep) => { setError(""); setSame(keep); setPhase("birth"); }}
            />
          ) : !error && <p className="p-6 text-muted">Abrindo o mundo…</p>}
        </>
      ) : phase === "birth" ? (
        <Birth note={same ? "Nova alma na semente " + existing?.seed : "Semente " + parseSeed(seed)} onBorn={born} onBack={() => setPhase("gate")} />
      ) : phase === "choose" && existing ? (
        <Birth
          from={existing.soul}
          note={`Escolha uma classe. Você mantém o nível ${existing.level}.`}
          onBorn={(soul) => enter({ ...existing, soul, unborn: false })}
          onBack={() => setPhase("gate")}
        />
      ) : (
        <World save={saveRef.current!} onWorlds={() => {
          setShelf(worldShelf());
          setSeed(randomSeed());
          setError("");
          setPhase("gate");
        }} />
      )}
    </div>
  );
}

function Gate({ existing, copies, seed, onSeed, onRestore, onBorn, onContinue }: {
  existing: Save | null;
  copies: Archive[];
  seed: string;
  onSeed: (seed: string) => void;
  onRestore: (copy: Archive) => void;
  onBorn: (keep: boolean) => void;
  onContinue: () => void;
}) {
  const who = existing?.unborn ? "Escolher a classe" : existing ? `${classById(existing.soul.cls).name}, ${raceById(existing.soul.race).name}` : null;
  const desk = useDevice() === "desk";
  const [action, setAction] = useState<"new" | "same" | Archive | null>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const code = useRef<HTMLInputElement>(null);
  const create = action === "new" || (!existing && !action);
  const candidate = parseSeed(seed);
  const valid = candidate !== null;
  const restoring = action && typeof action === "object" ? action : null;
  const preview = create ? candidate : restoring?.seed ?? existing?.seed ?? null;
  const secondary = "flex min-h-12 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-fg";
  const primary = "min-h-14 rounded-lg bg-accent px-3 py-2 text-base font-semibold text-bg disabled:opacity-50";

  async function copySeed() {
    if (!existing) return;
    try {
      await navigator.clipboard.writeText(String(existing.seed));
      setCopyMessage("Semente copiada.");
    } catch {
      code.current?.focus();
      code.current?.select();
      setCopyMessage("Selecione o número e use Copiar no seu aparelho.");
    }
  }

  return (
    <main className={`safe-t safe-b mx-auto flex min-h-full w-full max-w-xl flex-col px-5 pt-6 pb-4 md:grid md:max-w-5xl md:grid-cols-[0.9fr_1.1fr] md:content-center md:gap-x-10 md:px-8 ${desk ? "justify-center" : ""}`}>
      <div>
        <p className="text-xs font-medium tracking-widest text-accent uppercase">Caminhos de Valdória</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-medium text-fg">Nascente</h1>
        <p className="mt-3 max-w-sm text-base leading-relaxed text-muted">
          Escolha sua raça, classe e aparência ou deixe a sorte decidir.
        </p>
      </div>

      <SeedMap seed={preview} landmarks={create || (restoring ?? existing)?.landmarks === true} />

      <div className="mt-4 flex min-w-0 flex-col gap-2 py-2 md:col-start-1 md:row-start-2">
        {existing && !action && (
          <>
            <button type="button" onClick={onContinue} className={primary}>
              Continuar
              <span className="mt-0.5 block text-xs font-medium opacity-80">{who} · nível {existing.level}</span>
            </button>
            <div className="flex items-center gap-2 py-1">
              <label htmlFor="current-seed" className="text-sm text-muted">Semente</label>
              <input id="current-seed" ref={code} readOnly value={existing.seed} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 select-all bg-transparent text-base font-semibold tabular-nums" />
              <button type="button" onClick={copySeed} className={secondary}><Copy className="size-4 text-accent" /> Copiar</button>
            </div>
            {copyMessage && <p role="status" className="text-xs text-accent">{copyMessage}</p>}
            <button type="button" onClick={() => setAction("new")} className={secondary}>Novo mundo</button>
            <button type="button" onClick={() => setAction("same")} className={secondary}>Nova alma no mesmo mundo</button>
          </>
        )}
        {create && (
          <>
            <label htmlFor="world-seed" className="text-sm font-semibold text-fg">Semente do mundo</label>
            <div className="flex gap-2">
              <input id="world-seed" inputMode="numeric" autoComplete="off" value={seed} onChange={(e) => onSeed(e.target.value)}
                onFocus={(e) => e.currentTarget.select()} aria-invalid={!valid} aria-describedby="seed-help"
                className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-base tabular-nums focus:border-accent focus:outline-none" />
              <button type="button" onClick={() => onSeed(randomSeed())} className={secondary}><Dices className="size-5 text-accent" /> Sortear</button>
            </div>
            <p id="seed-help" className={valid ? "text-sm text-muted" : "text-sm text-accent"}>
              {valid ? "A mesma semente recria o terreno. Sua alma e suas construções ficam no mundo original." : "Digite de 1 a 9 algarismos, de 0 a 999999999."}
            </p>
          </>
        )}
        {action && (
          <p className="rounded-lg border border-line p-3 text-sm leading-relaxed">
            {action === "same" ? "Você volta ao nível 1 com nova alma. Construções, mochila e ameaça continuam. " :
              action === "new" ? "Ao nascer, você começa outro mundo no nível 1. " :
              `Ativar a semente ${action.seed} com o personagem de nível ${action.level}? `}
            {existing && "O mundo e o personagem atuais ficam guardados em Mundos salvos neste aparelho."}
          </p>
        )}
        {action && typeof action === "object" ? (
          <button type="button" className={primary} onClick={() => onRestore(action)}>Ativar mundo salvo</button>
        ) : (create || action === "same") && (
          <button type="button" className={primary} disabled={create && !valid} onClick={() => onBorn(action === "same")}>
            {existing ? "Confirmar e criar personagem" : "Entrar no mundo"}
          </button>
        )}
        {action && <button type="button" onClick={() => setAction(null)} className={secondary}>Cancelar</button>}
        {!action && copies.length > 0 && (
          <details className="rounded-lg border border-line px-3 text-sm">
            <summary className="cursor-pointer py-4 font-medium text-accent">Mundos salvos neste aparelho ({copies.length})</summary>
            {copies.map((copy) => (
              <button key={copy.key} type="button" onClick={() => setAction(copy)}
                className="flex min-h-14 w-full flex-wrap items-center justify-between gap-1 border-t border-line py-2 text-left">
                <span>Semente {copy.seed} · nível {copy.level}</span>
                <span className="text-xs text-muted">{new Date(copy.at).toLocaleString("pt-BR")}</span>
              </button>
            ))}
          </details>
        )}
      </div>

      <ul className="mt-2 flex flex-col gap-3 md:col-span-2 md:mt-7 md:grid md:grid-cols-2">
        <Fact icon={<Trees className="size-5" />} title={`${RACES.length} raças, ${CLASSES.length} classes`} text="Cada uma com corpo, arma, golpes, fôlego, mana e mecânica próprios." />
        <Fact icon={<Swords className="size-5" />} title="Monstros de F a SSS+" text={`${MONSTER_KINDS.length-regions.length} espécies, ${Object.keys(BOSS_BY_KIND).length} chefes do mundo e ${regions.length} chefes de caçada.`} />
        <Fact icon={<Pickaxe className="size-5" />} title="Minerar e forjar" text="Onze minérios, ferramentas e armas feitas na bigorna." />
        <Fact icon={<Mountain className="size-5" />} title="Cavar e erguer" text={desk ? "Em quase todo lugar. A tecla B troca a espada pelo martelo." : "Em quase todo lugar. O martelo troca a luta pela construção."} />
      </ul>
    </main>
  );
}

function Fact({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <li className="flex gap-3 rounded-lg border border-line px-3 py-3">
      <span className="mt-0.5 text-accent">{icon}</span>
      <span>
        <span className="block text-sm font-semibold text-fg">{title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-muted">{text}</span>
      </span>
    </li>
  );
}

function World({ save, onWorlds }: { save: Save; onWorlds: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NascenteEngine | null>(null);
  const [hud, setHud] = useState<HudSnap | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [panel, setPanel] = useState<Panel>("none");
  const [asking, setAsking] = useState(false);
  const [birth, setBirth] = useState(false);
  const [full, setFull] = useState(false);
  const [held, setHeld] = useState(false);
  const [look] = useState(() => lookFrom((dx, dy) => engineRef.current?.dragLook(dx, dy)));
  const device = useDevice();
  const desk = device === "desk";
  const deskRef = useRef(desk);
  deskRef.current = desk;

  const atStation = (hud?.stations.length ?? 0) > 0;
  const near = useRef(false);
  near.current = atStation;
  const dead = useRef(false);
  dead.current = hud?.dead ?? false;

  const openPanel = useCallback((next: Panel) => {
    const engine = engineRef.current;
    if (engine) {
      engine.paused = true;
      engine.letGo();
      engine.releaseMouse();
    }
    setAsking(false);
    setPanel(next);
  }, []);

  const closePanel = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.paused = false;
      if (deskRef.current) engine.grabMouse();
    }
    setPanel("none");
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const floats = floatRef.current;
    const map = mapRef.current;
    if (!canvas || !floats || !map) return;
    try {
      const engine = new NascenteEngine(canvas, floats, map, save, setHud);
      engineRef.current = engine;
      engine.onMouse = (on, asked) => {
        setHeld(on);
        // Esc com o mouse preso só o solta: quem apertou queria parar.
        if (!on && !asked && deskRef.current) openPanel("menu");
      };
      if (deskRef.current) engine.grabMouse();
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setFail(err instanceof Error ? err.message : "Não foi possível abrir o mundo.");
    }
  }, [save, openPanel]);

  useEffect(() => {
    // Trocou de aparelho no meio do jogo: nada fica apertado do outro.
    engineRef.current?.letGo();
    if (!desk) engineRef.current?.releaseMouse();
  }, [desk]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (birth || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const bag = panel === "mochila" || panel === "fabricar";
      // Na água o C afunda, não abre a bancada.
      if (e.code === "KeyC" && engineRef.current?.swimming) return;
      const want = e.code === "Escape" ? (panel === "none" ? "menu" : panel) : PANEL_KEYS[e.code];
      if (!want) return;
      if (want === "visit" && panel !== "visit" && (panel !== "none" || !engineRef.current?.nearby())) return;
      e.preventDefault();
      // A mochila abre por duas teclas, e as duas fecham.
      const same = panel === want || (bag && (want === "mochila" || want === "fabricar"));
      if (!same && want === "fabricar" && !near.current) return;
      if (!same && want !== "menu" && (sheet || dead.current)) return;
      if (same) closePanel();
      else openPanel(want);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, sheet, birth, openPanel, closePanel]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.veiled = birth;
  }, [birth]);

  useEffect(() => {
    const app = shell();
    if (app) return app.onFull(setFull);
    const sync = () => setFull(document.fullscreenElement != null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggleFull() {
    const app = shell();
    if (app) {
      app.toggleFull();
      return;
    }
    const root = document.documentElement;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void root.requestFullscreen?.().catch(() => undefined);
  }

  const doms = domsOf(save.soul.cls, save.soul.dom);
  const biome = BIOMES.find((b) => b.id === hud?.biomeId);
  const vignette =
    hud?.biomeId === "trevas"
      ? "vignette-trevas"
      : hud?.biomeId === "sagrado"
        ? "vignette-sagrado"
        : hud?.biomeId === "vulcao"
          ? "vignette-vulcao"
          : "vignette";

  return (
    <div className="game-lock absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />
      <div ref={floatRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
      <div className={`pointer-events-none absolute inset-0 ${vignette} ${hud && hud.hurt > 0 ? "hurt-flash" : ""}`} />

      <div className="hud-scrim pointer-events-none absolute inset-x-0 top-0 h-36" />

      {fail && (
        <div className="absolute inset-0 flex items-center justify-center px-6">
          <p className="max-w-sm text-center text-sm text-fg">{fail}</p>
        </div>
      )}

      <header className="safe-t pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-3 pt-3">
        <div className="min-w-0 flex-1 sm:max-w-[34%]">
          <div className="relative h-2.5 overflow-hidden rounded-full bg-line" role="meter" aria-label="Vida" aria-valuenow={Math.round(hud?.hp ?? 0)}>
            <div
              className="h-full bg-danger"
              style={{ width: hud ? `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` : "0%" }}
            />
            {hud && hud.shield > 0 && <div className="absolute inset-y-0 left-0 border-r-2 border-fg bg-fg/45" style={{ width: `${hud.shield * 100}%` }} />}
          </div>
          <Pool name={hud?.res.name ?? "Mana"} now={hud?.res.amount ?? 0} max={hud?.res.max ?? 100} color={hud?.res.color ?? "var(--color-line)"} />
          <Pool name="Fôlego" now={Math.floor((hud?.stamina ?? 1) * (hud?.stamMax ?? 100))} max={hud?.stamMax ?? 100} color="var(--color-stamina)" />
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line" role="meter" aria-label="Experiência" aria-valuenow={hud?.xp ?? 0}>
            <div
              className="h-full bg-accent"
              style={{ width: hud ? `${Math.max(0, Math.min(100, (hud.xp / hud.xpNeed) * 100))}%` : "0%" }}
            />
          </div>
          <p className="mt-2 truncate font-display text-lg leading-none text-fg">
            {hud?.biome ?? "…"}
            <span className="ml-2 font-sans text-xs text-muted">nv {hud?.level ?? 1}</span>
          </p>
          <p className="truncate text-xs text-fg/80">{hud?.zone || (SITES.find((s) => s.name === hud?.biome)?.line ?? biome?.line ?? "Abrindo o mundo")}</p>
          {hud && hud.mech.max > 0 && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-fg/90">
              {hud.mech.name}
              <span className="flex gap-1" aria-label={`${hud.mech.now} de ${hud.mech.max}`}>
                {Array.from({ length: hud.mech.max }, (_, i) => (
                  <span key={i} className="size-2 rotate-45 border" style={{ borderColor: hud.hue, background: i < hud.mech.now ? hud.hue : "transparent" }} />
                ))}
              </span>
            </p>
          )}
          {hud?.buff && <p className="mt-1 text-xs text-accent">{hud.buff}</p>}
        </div>
        <div className="flex flex-col items-end gap-2 [&_button]:pointer-events-auto [@media(max-height:440px)]:flex-row-reverse [@media(max-height:440px)]:items-start">
          <button type="button" aria-label="Abrir o mapa" onClick={() => openPanel("map")}>
            <canvas ref={mapRef} width={168} height={168} className="h-16 w-16 rounded-lg border border-line sm:h-28 sm:w-28" />
          </button>
          {desk ? (
            <div className="flex gap-1.5">
              <DeskChip k="B" on={hud?.build} onClick={() => engineRef.current?.requestBuild()}>
                Construir
              </DeskChip>
              <DeskChip k="I" onClick={() => openPanel("mochila")}>
                Mochila
              </DeskChip>
              <DeskChip k="N" onClick={() => openPanel("map")}>
                Mapa
              </DeskChip>
              <DeskChip k="M" onClick={() => openPanel("menu")}>
                Menu
              </DeskChip>
              <button
                type="button"
                aria-label={full ? "Sair da tela cheia" : "Tela cheia"}
                onClick={toggleFull}
                className="flex size-8 items-center justify-center rounded-lg bg-bg/75 text-fg hover:bg-bg"
              >
                {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            </div>
          ) : (
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Mochila"
              onClick={() => openPanel("mochila")}
              className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg text-fg"
            >
              <Backpack className="size-5" />
            </button>
            <button
              type="button"
              aria-label={hud?.build ? "Sair da construção" : "Construir"}
              onClick={() => engineRef.current?.requestBuild()}
              className={`flex size-11 items-center justify-center rounded-lg border ${hud?.build ? "border-accent text-accent" : "border-line text-fg"} bg-bg`}
            >
              <Hammer className="size-5" />
            </button>
            <button
              type="button"
              aria-label={full ? "Sair da tela cheia" : "Tela cheia"}
              onClick={toggleFull}
              className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg text-fg"
            >
              {full ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
            </button>
            <button
              type="button"
              aria-label="Menu"
              onClick={() => openPanel("menu")}
              className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg text-fg"
            >
              <BookOpen className="size-5" />
            </button>
          </div>
          )}
          {hud?.build && !hud.hasPlot && (
            <button
              type="button"
              onClick={() => engineRef.current?.claimHere()}
              className="flex h-11 items-center gap-2 rounded-lg bg-accent px-3 text-sm font-semibold text-bg"
            >
              Fincar marco aqui
              {desk && <Key>T</Key>}
            </button>
          )}
          {!desk && hud?.build && (
            <button
              type="button"
              aria-label="Quebrar"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                if (!engineRef.current) return;
                engineRef.current.requestBreak();
                engineRef.current.holdDig = true;
              }}
              onPointerUp={() => engineRef.current && (engineRef.current.holdDig = false)}
              onPointerCancel={() => engineRef.current && (engineRef.current.holdDig = false)}
              onContextMenu={(e) => e.preventDefault()}
              onClick={(e) => e.detail === 0 && engineRef.current?.requestBreak()}
              className="touch-none h-10 rounded-lg border border-line bg-bg px-3 text-xs text-fg"
            >
              Tirar bloco
            </button>
          )}
        </div>
      </header>

      {panel === "visit" && engineRef.current && <VisitPanel engine={engineRef.current} onClose={closePanel} />}
      {panel === "none" && !sheet && !birth && hud?.contact && (
        <VisitPrompt id={hud.contact} station={atStation} desk={desk} onOpen={() => openPanel("visit")} />
      )}
      {panel === "map" && engineRef.current && <WorldMap engine={engineRef.current} onClose={closePanel} />}

      {hud?.boss ? <BossBar boss={hud.boss} desk={desk} /> : hud?.target && <TargetBar target={hud.target} desk={desk} />}
      {hud && panel==="none" && !hud.dead && !sheet && !birth && (
        <>
          {hud.refuge && !hud.build && <button type="button" onClick={()=>openPanel("menu")} className="absolute bottom-48 left-3 z-20 rounded-lg border border-[#bc945f] bg-bg/90 px-3 py-2 text-sm text-[#ffd28f] sm:bottom-32">Caçadas</button>}
          {!!hud.hunt && <button type="button" className="absolute bottom-48 left-3 z-20 rounded-lg border border-line bg-bg/90 px-3 py-2 text-sm text-fg sm:bottom-32" onClick={()=>engineRef.current?.leaveHunt()}>Sair · {hud.hunt}</button>}
          {(hud.warning || hud.counter || hud.charge>0) && <div className={`pointer-events-none absolute top-[13.5rem] left-1/2 z-10 w-max max-w-[94%] -translate-x-1/2 rounded-lg border px-3 py-1.5 text-center text-xs font-semibold sm:top-24 ${hud.flash?"border-white bg-amber-200 text-black":"border-line bg-bg/90 text-[#ffd28f]"}`}>
            {hud.warning}{hud.counter?" · Estocar!":hud.charge>0?` · Pesado ${Math.round(hud.charge*100)}%`:""}
          </div>}
          {hud.build&&<div className="absolute bottom-60 left-3 z-20 flex max-w-[85%] flex-wrap gap-1">
            {save.victories?.filter(b=>["gelo","pantano","vulcao","deserto"].includes(b)).map(b=><button key={b} className="rounded-lg border border-line bg-bg/90 p-2 text-xs text-fg" onClick={()=>engineRef.current?.useRelic(b)}>{hunts[b].reward}</button>)}
          </div>}
        </>
      )}
      {hud?.banner && <BannerView banner={hud.banner} />}
      {hud?.ail && !hud.dead && <p className="pointer-events-none absolute top-52 left-3 text-xs font-semibold text-accent sm:top-28">{hud.ail}</p>}

      {hud?.toast && (
        <p className="pointer-events-none absolute top-64 left-1/2 max-w-xs -translate-x-1/2 rounded-lg bg-bg/90 px-3 py-2 text-center text-sm text-fg">
          {hud.toast}
        </p>
      )}

      {hud && !hud.dead && !hud.build && panel === "none" && atStation && (
        <button
          type="button"
          onClick={() => openPanel("fabricar")}
          className="absolute bottom-60 left-1/2 z-20 flex h-12 -translate-x-1/2 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-bg sm:bottom-40"
        >
          <Anvil className="size-5" />
          Fabricar
          {desk && <Key>C</Key>}
        </button>
      )}

      {hud?.work && !hud.build && (
        <div className="pointer-events-none absolute top-40 left-3 w-44 rounded-lg bg-bg/85 px-3 py-2 sm:top-20 sm:left-1/2 sm:-translate-x-1/2">
          <p className="text-sm font-semibold text-fg">{hud.work.name}</p>
          {hud.work.why ? (
            <p className="text-xs leading-snug text-danger">{hud.work.why}</p>
          ) : (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-[width] duration-100" style={{ width: `${hud.work.left * 100}%` }} />
            </div>
          )}
        </div>
      )}

      {hud?.denied && !hud.toast && <p className="pointer-events-none absolute top-64 left-1/2 w-64 -translate-x-1/2 rounded-lg bg-bg/85 px-3 py-2 text-center text-sm text-fg">{hud.denied}</p>}

      {hud && !hud.dead && panel === "none" && !sheet && !birth && (
        <>
          <Sight on={hud.aimAt} />
          {hud.breath < 0.99 && <Breath value={hud.breath} />}
        </>
      )}
      {hud?.perf && panel === "none" && <p className={`pointer-events-none absolute bottom-1 z-10 rounded bg-bg/75 px-2 py-0.5 text-[0.6875rem] text-fg tabular-nums ${desk ? "right-2" : "left-1/2 -translate-x-1/2"}`}>{hud.perf}</p>}

      {desk && <DeskHud hud={hud} held={held} quiet={panel !== "none" || sheet || birth || hud?.dead === true} />}

      {!desk && (
      <div className="safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <div className="relative h-44" {...look}>
          <Stick
            onChange={(x, y) => {
              const engine = engineRef.current;
              if (!engine) return;
              engine.stick.x = x;
              engine.stick.y = y;
            }}
            onRoll={(x, y) => engineRef.current?.requestDodge(x, y)}
          />

          {/* Botões em dois arcos em volta do golpe, ao alcance do polegar direito. */}
          <Pad x={46} y={46} size={68}>
            <button
              type="button"
              aria-label={hud?.build ? "Colocar bloco" : hud?.work ? `Colher ${hud.work.name}. Segurar repete` : "Atacar"}
              {...hold(
                () => {
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.unlock();
                  if (hud?.build) engine.requestPlace();
                  else {
                    engine.beginAttack();
                    engine.holdWork = true;
                  }
                },
                () => {
                  if (engineRef.current) {engineRef.current.holdWork = false;engineRef.current.releaseAttack();}
                },
              )}
              onPointerCancel={()=>{const e=engineRef.current;if(e){e.holdWork=false;e.releaseAttack(true);}}}
              className="flex size-full touch-none items-center justify-center rounded-full bg-accent text-bg active:scale-95"
            >
              {hud?.build ? (
                <Hammer className="size-7" />
              ) : hud?.work?.tool === "picareta" ? (
                <Pickaxe className="size-7" />
              ) : hud?.work ? (
                <Axe className="size-7" />
              ) : (
                <Sword className="size-7" />
              )}
            </button>
          </Pad>
          <Pad x={129} y={42} size={50}>
            <button
              type="button"
              aria-label={hud?.swim ? "Mergulhar. Um toque dá um arranco" : "Rolar. Segurar corre"}
              {...hold(
                () => {
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.requestDodge();
                  engine.holdRun = true;
                },
                () => {
                  if (engineRef.current) engineRef.current.holdRun = false;
                },
              )}
              className="flex size-full touch-none items-center justify-center rounded-full border border-line bg-bg/85 text-fg active:scale-95"
            >
              {hud?.swim ? <ArrowDown className="size-6" /> : hud?.rollCd ? hud.rollCd.toFixed(1) : <RotateCw className="size-6" />}
            </button>
          </Pad>
          <Pad x={180} y={52} size={46}>
            <button
              type="button"
              aria-label={hud?.swim ? "Subir. Na superfície, saltar" : "Pular"}
              {...hold(
                () => engineRef.current?.pressJump(true),
                () => engineRef.current?.pressJump(false),
              )}
              className="flex size-full touch-none items-center justify-center rounded-full border border-line bg-bg/85 text-fg active:scale-95"
            >
              <ArrowUp className="size-5" />
            </button>
          </Pad>
          <Pad x={44} y={186} size={46}>
            <button
              type="button"
              aria-label={hud?.locked ? "Soltar o alvo" : "Travar no alvo"}
              aria-pressed={hud?.locked ?? false}
              {...press(() => engineRef.current?.requestLock())}
              className={`flex size-full touch-none items-center justify-center rounded-full border active:scale-95 ${
                hud?.locked ? "border-accent bg-accent text-bg" : "border-line bg-bg/85 text-fg"
              }`}
            >
              <Crosshair className="size-5" />
            </button>
          </Pad>
          {hud?.food && !hud.build && (
            <Pad x={176} y={182} size={44}>
              <button
                type="button"
                aria-label={`Usar ${hud.food.name.toLowerCase()}. Restam ${hud.food.n}`}
                {...press(() => engineRef.current?.snack())}
                className="relative flex size-full touch-none items-center justify-center rounded-full border border-line bg-bg/85 text-fg active:scale-95"
              >
                <Apple className="pointer-events-none size-5" />
                <Wait part={hud.food.wait} left={hud.food.left} />
                <span className="pointer-events-none absolute -bottom-1 rounded-full bg-bg px-1.5 text-[0.6875rem] leading-tight tabular-nums">{hud.food.n}</span>
              </button>
            </Pad>
          )}
          {SLOTS.map((slot, i) => (
            <Pad key={i} {...slot}>
              <SkillButton slot={i} dom={doms[i]} skill={hud?.skills[i]} color={hud?.hue} onPress={() => engineRef.current?.requestSkill(i)} />
            </Pad>
          ))}
        </div>
      </div>
      )}

      {!desk && hud?.build && (
        <div className="absolute top-48 right-2 left-2 flex gap-1 overflow-x-auto sm:justify-center [@media(max-height:440px)]:top-28 [@media(max-height:440px)]:right-60 [@media(max-height:440px)]:justify-start">
          {shelf(hud.bag, hud.block).map((i) => (
            <button
              key={BLOCKS[i].id}
              type="button"
              onClick={() => engineRef.current?.selectBlock(i)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-lg border px-2 text-xs ${
                hud.block === i ? "border-accent text-fg" : "border-line text-muted"
              } bg-bg`}
            >
              <BlockIcon block={i} className="size-6" />
              {BLOCKS[i].name}
              <span>{hud.bag[i] ?? 0}</span>
            </button>
          ))}
        </div>
      )}

      {(panel === "mochila" || panel === "fabricar") && engineRef.current && <BagPanel key={panel} engine={engineRef.current} start={panel} onClose={closePanel} />}

      {sheet && (
        <SoulSheet
          save={save}
          desk={desk}
          onClose={() => {
            setSheet(false);
            if (desk) engineRef.current?.grabMouse();
          }}
        />
      )}

      {hud?.dead && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/70 px-6">
          <div className="max-w-sm text-center">
            <p className="font-display text-3xl text-fg">Caiu</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{hud.deadText}</p>
            <p className="mt-3 text-xs text-accent">O sangue dessa cria subiu. Ela pode voltar mais alta.</p>
          </div>
        </div>
      )}

      {panel === "menu" && (
        <Menu
          save={save}
          hud={hud}
          onHunt={(region,mode)=>{closePanel();engineRef.current?.startHunt(region,mode);}}
          onExitHunt={()=>{closePanel();engineRef.current?.leaveHunt();}}
          prefs={engineRef.current?.prefs}
          noGpu={engineRef.current?.noGpu ?? false}
          onQuality={() => engineRef.current?.retune()}
          desk={desk}
          confirm={asking}
          onClose={closePanel}
          onAsk={() => setAsking(true)}
          onWorlds={() => {
            if (!engineRef.current?.persist()) return false;
            try { onWorlds(); return true; } catch { return false; }
          }}
          onReborn={() => {
            setPanel("none");
            setBirth(true);
          }}
        />
      )}
      {birth && (
        <div className="absolute inset-0 z-50">
          <Birth
            onBack={() => {
              closePanel();
              setBirth(false);
            }}
            onBorn={(soul) => {
              engineRef.current?.reborn(soul);
              if (engineRef.current) engineRef.current.paused = false;
              setBirth(false);
              setSheet(true);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Onde ficam os dons, em pixels a partir do canto de baixo à direita. */
const SLOTS = [
  { x: 104, y: 103, size: 52 },
  { x: 43, y: 130, size: 52 },
  { x: 157, y: 118, size: 52 },
  { x: 106, y: 166, size: 58 },
];

function Pad({ x, y, size, children }: { x: number; y: number; size: number; children: ReactNode }) {
  return (
    <div className="pointer-events-auto absolute" style={{ right: x - size / 2, bottom: y - size / 2, width: size, height: size }}>
      {children}
    </div>
  );
}

/** Barra que cresce com o total: cavaleiro tem fôlego comprido, mago tem mana comprida. */
function Pool({ name, now, max, color }: { name: string; now: number; max: number; color: string }) {
  return (
    <div className="mt-1.5 flex items-center gap-1.5">
      <div
        className="h-2 overflow-hidden rounded-full bg-line"
        style={{ width: `${Math.min(84, 22 + (max / 250) * 62)}%` }}
        role="meter"
        aria-label={name}
        aria-valuenow={now}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div className="h-full transition-[width] duration-100" style={{ width: `${Math.min(100, (now / max) * 100)}%`, background: color }} />
      </div>
      <span className="text-[0.6875rem] leading-none text-fg tabular-nums">{now}</span>
    </div>
  );
}

const ICONS: Partial<Record<ActKind, LucideIcon>> = {
  cut: Sword, nova: Sun, bolt: Send, beam: Minus, dash: ChevronsRight, blink: Wind, leap: ArrowUp, rain: CloudHail, zone: Target,
  buff: Flame, heal: Heart, shield: Shield, pull: Magnet, summon: Ghost, execute: Skull, chain: Zap, rewind: RotateCcw, freeze: Snowflake,
  vanish: EyeOff, pillar: ArrowDown, spikes: Mountain, command: PawPrint, reload: RotateCw,
  guard: ShieldAlert, wave: Waves, orbit: Orbit, trap: Bomb, mark: Crosshair, tether: Link2, wall: BrickWall, vortex: Tornado, breath: Volume2, ray: Slash,
  flurry: Swords, grab: Grab, lure: Drama, charm: WandSparkles, form: Dna, whirl: RefreshCw, spiral: Shell, shove: Hand, clash: Combine, bubble: CircleDashed,
  cage: Fence, corpse: Bone, meteor: Rocket, familiar: Bird, leech: Droplets, dice: Dices, zip: Anchor, anchor: Anchor, haste: FastForward, toss: Coins, bloom: Flower2,
};
/** O ícone vem do efeito que mais define o dom. */
function iconOf(dom: Dom): LucideIcon {
  const order: ActKind[] = ["form", "dice", "guard", "tether", "corpse", "cage", "meteor", "familiar", "wall", "vortex", "bubble", "lure", "whirl", "flurry", "grab", "mark", "orbit", "trap", "breath", "ray", "leech", "spiral", "clash", "wave", "zip", "charm", "shove", "bloom", "toss", "haste", "freeze", "rewind", "summon", "command", "rain", "chain", "execute", "pillar", "shield", "pull", "leap", "dash", "blink", "vanish", "beam", "bolt", "spikes", "zone", "heal", "nova", "cut", "buff"];
  const k = order.find((o) => dom.acts.some((a) => a.k === o)) ?? "cut";
  return ICONS[k] ?? Sparkles;
}

/** Atalho do PC no topo: ensina a tecla e ainda aceita clique com o mouse solto. */
function DeskChip({ k, on, onClick, children }: { k: string; on?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs hover:bg-bg ${on ? "bg-bg text-accent" : "bg-bg/75 text-fg"}`}
    >
      <Key>{k}</Key>
      {children}
    </button>
  );
}

/**
 * Botão de luta: responde no toque, não na soltura. Com o polegar esquerdo no
 * manche o celular não gera `click` para o segundo dedo, então `onClick` falha.
 * O `click` só vale quando veio do teclado (detail 0).
 */
function press(run: () => void) {
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.stopPropagation();
      run();
    },
    onClick: (e: MouseEvent) => {
      if (e.detail === 0) run();
    },
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
}

/**
 * Arrasto que começa em cima de um botão, ou ao lado do polegar que já segura o
 * manche: o botão continua valendo e o dedo também gira a câmera.
 */
function lookFrom(turn: (dx: number, dy: number) => void) {
  const fingers = new Map<number, { x: number; y: number; moved: number }>();
  const drop = (e: PointerEvent) => void fingers.delete(e.pointerId);
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      const stick = (e.target as Element).closest("[data-stick]");
      if (e.pointerType === "mouse" || (stick && !stick.hasAttribute("data-held"))) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
    },
    onPointerMoveCapture: (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      const dx = e.clientX - f.x;
      const dy = e.clientY - f.y;
      f.x = e.clientX;
      f.y = e.clientY;
      f.moved += Math.abs(dx) + Math.abs(dy);
      if (f.moved > 9) turn(dx, dy);
    },
    onPointerUpCapture: drop,
    onPointerCancelCapture: drop,
  };
}

/** Como `press`, mas avisa quando o dedo sai, onde quer que ele saia. */
function hold(down: () => void, up: () => void) {
  const base = press(down);
  return {
    ...base,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      base.onPointerDown(e);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* sem captura, o pointerup no botão ainda solta */
      }
    },
    onPointerUp: up,
    onPointerCancel: up,
    onLostPointerCapture: up,
    onClick: (e: MouseEvent) => {
      if (e.detail !== 0) return;
      down();
      up();
    },
  };
}

/** Recarga: a sombra gira até sumir. */
function Wait({ part, left }: { part: number; left: number }) {
  if (left <= 0) return null;
  return (
    <>
      <span
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{ background: `conic-gradient(rgba(20,18,14,0.78) ${part * 360}deg, transparent 0)` }}
      />
      <span className="pointer-events-none absolute font-display text-lg leading-none text-fg">{left}</span>
    </>
  );
}

function SkillButton({
  skill,
  dom,
  slot,
  color,
  onPress,
}: {
  skill: HudSnap["skills"][number] | undefined;
  dom: Dom;
  slot: number;
  color: string | undefined;
  onPress: () => void;
}) {
  const ult = slot === 3;
  const ready = !skill || skill.cd <= 0.05;
  const paid = skill?.paid ?? true;
  const again = skill?.again ?? false;
  const pct = skill && skill.maxCd > 0 ? Math.min(1, skill.cd / skill.maxCd) : 0;
  const Icon = iconOf(dom);
  return (
    <button
      type="button"
      disabled={!skill}
      aria-label={skill ? `${skill.name}, rank ${skill.rank}, custa ${skill.cost}` : "Dom"}
      {...press(onPress)}
      className={`relative flex size-full touch-none items-center justify-center rounded-full border-2 bg-bg/85 active:scale-95 ${ready && paid ? "text-fg" : "text-muted"} ${again ? "ring-4 ring-accent/60" : ""}`}
      style={{ borderColor: again ? "var(--color-accent)" : ready && paid ? (ult ? "var(--color-accent)" : color) : "var(--color-line)" }}
    >
      <Icon className={`pointer-events-none ${ult ? "size-7" : "size-6"} ${ready && !paid ? "opacity-50" : ""}`} />
      {!ready && (
        <Wait part={pct} left={Math.ceil(skill?.cd ?? 0)} />
      )}
      {skill && ready && (
        <span className={`pointer-events-none absolute -bottom-1 whitespace-nowrap rounded-full bg-bg px-1.5 text-[0.6875rem] leading-tight tabular-nums ${paid ? "text-fg" : "text-danger"}`}>{again ? "de novo" : skill.cost}</span>
      )}
      {ult && <Sparkles className="pointer-events-none absolute top-0.5 right-0.5 size-3 text-accent" />}
    </button>
  );
}

const STICK = 128;

/**
 * O polegar pode cair em qualquer ponto do canto: perto da base, usa a base;
 * longe dela, a base vai até o dedo.
 */
function Stick({ onChange, onRoll }: { onChange: (x: number, y: number) => void; onRoll: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [held, setHeld] = useState(false);
  const cur = useRef({ x: 0, y: 0 });
  const center = useRef({ x: 0, y: 0 });
  const press = useRef({ id: -1, at: 0 });
  const tap = useRef({ at: 0, x: 0, y: 0 });
  const change = useRef(onChange);
  change.current = onChange;

  function move(clientX: number, clientY: number) {
    let dx = clientX - center.current.x;
    let dy = clientY - center.current.y;
    const max = STICK * 0.34;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    cur.current = { x: dx / max, y: -dy / max };
    setKnob({ x: dx, y: dy });
    change.current(cur.current.x, cur.current.y);
  }

  function rest() {
    press.current.id = -1;
    setHeld(false);
    cur.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    setShift({ x: 0, y: 0 });
    change.current(0, 0);
  }

  // Trocar de app com o dedo no manche não pode deixar o herói andando sozinho.
  useEffect(() => {
    window.addEventListener("blur", rest);
    document.addEventListener("visibilitychange", rest);
    return () => {
      window.removeEventListener("blur", rest);
      document.removeEventListener("visibilitychange", rest);
    };
  }, []);

  function begin(e: PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    if (press.current.id !== -1 || !base.current) return;
    const now = performance.now();
    press.current = { id: e.pointerId, at: now };
    setHeld(true);
    const r = base.current.getBoundingClientRect();
    const home = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const off = { x: e.clientX - home.x, y: e.clientY - home.y };
    const far = Math.hypot(off.x, off.y);
    // No toque duplo a direção é sempre lida da base, mesmo que ela se mova.
    const aim = { x: off.x / Math.max(1, far), y: -off.y / Math.max(1, far) };
    const again = now - tap.current.at < 300;
    const floats = far > STICK * 0.62;
    center.current = floats ? { x: e.clientX, y: e.clientY } : home;
    setShift(floats ? off : { x: 0, y: 0 });
    move(e.clientX, e.clientY);
    if (again) {
      const dir = far > STICK * 0.12 ? aim : tap.current;
      onRoll(dir.x, dir.y);
      tap.current = { at: 0, x: 0, y: 0 };
    } else tap.current = { at: 0, x: aim.x, y: aim.y };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* o primeiro toque já vale */
    }
  }

  function end(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== press.current.id) return;
    const now = performance.now();
    // Só um toque curto conta como o primeiro do toque duplo.
    tap.current.at = now - press.current.at < 220 ? now : 0;
    rest();
  }

  return (
    <div
      data-stick
      data-held={held || undefined}
      className="pointer-events-auto absolute bottom-0 left-0 size-48 touch-none"
      onPointerDown={begin}
      onPointerMove={(e) => {
        if (e.pointerId === press.current.id) move(e.clientX, e.clientY);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* A base fica parada para medir; o desenho é que anda até o dedo. */}
      <div ref={base} className="pointer-events-none absolute bottom-2 left-2" style={{ width: STICK, height: STICK }}>
        <div
          className="absolute inset-0 rounded-full border border-line bg-bg/60"
          style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}
        >
          <span
            className="absolute top-1/2 left-1/2 size-12 rounded-full bg-accent"
            style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
          />
        </div>
      </div>
    </div>
  );
}

const DEVICES: [DevicePref, string][] = [
  ["auto", "Automático"],
  ["touch", "Toque"],
  ["desk", "Teclado"],
];

function ControlPrefs({ prefs }: { prefs: Prefs }) {
  const [look, setLook] = useState(prefs.look);
  const [invertY, setInvertY] = useState(prefs.invertY);
  const [follow, setFollow] = useState(prefs.follow);
  const [device, setDevice] = useState(prefs.device);
  function save(next: Partial<Prefs>) {
    Object.assign(prefs, next);
    savePrefs(prefs);
  }
  return (
    <section>
      <h3 className="text-sm font-semibold text-fg">Controles</h3>
      <div className="mt-2 flex h-11 items-center justify-between gap-4 text-sm text-fg">
        <span id="aparelho">Jogar com</span>
        <div role="radiogroup" aria-labelledby="aparelho" className="flex rounded-lg border border-line p-0.5">
          {DEVICES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={device === id}
              onClick={() => {
                setDevice(id);
                save({ device: id });
                forceDevice(id);
              }}
              className={`h-9 rounded-md px-3 text-xs font-medium ${device === id ? "bg-accent text-bg" : "text-fg"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="mt-2 flex h-11 items-center justify-between gap-4 text-sm text-fg">
        Sensibilidade da câmera
        <input
          type="range"
          min={LOOK_MIN}
          max={LOOK_MAX}
          step={0.1}
          value={look}
          onChange={(e) => {
            const v = Number(e.target.value);
            setLook(v);
            save({ look: v });
          }}
          className="w-44 accent-accent"
        />
      </label>
      <Toggle
        label="Inverter para cima e para baixo"
        on={invertY}
        onChange={(v) => {
          setInvertY(v);
          save({ invertY: v });
        }}
      />
      <Toggle
        label="Girar junto ao correr de lado"
        on={follow}
        onChange={(v) => {
          setFollow(v);
          save({ follow: v });
        }}
      />
    </section>
  );
}

const QUALITIES: [QualityPref, string][] = [["auto", "Auto"], ...TIERS.map((t): [QualityPref, string] => [t.id, t.name])];

/** Qualidade da imagem. No automático o jogo procura o melhor que o aparelho aguenta. */
function ScreenPrefs({ prefs, noGpu, onChange }: { prefs: Prefs; noGpu: boolean; onChange: () => void }) {
  const [quality, setQuality] = useState(prefs.quality);
  const [meter, setMeter] = useState(prefs.meter);
  return (
    <section>
      <h3 id="qualidade" className="text-sm font-semibold text-fg">
        Qualidade da imagem
      </h3>
      <div role="radiogroup" aria-labelledby="qualidade" className="mt-2 flex rounded-lg border border-line p-0.5">
        {QUALITIES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={quality === id}
            onClick={() => {
              setQuality(id);
              prefs.quality = id;
              savePrefs(prefs);
              onChange();
            }}
            className={`h-10 flex-1 rounded-md px-1 text-xs font-medium ${quality === id ? "bg-accent text-bg" : "text-fg"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-snug text-muted">
        {quality === "auto" ? "O jogo ajusta sozinho para rodar liso neste aparelho." : "Se travar, escolha uma opção mais leve ou volte para Auto."}
      </p>
      {noGpu && (
        <p className="mt-2 text-xs leading-snug text-danger">
          Este navegador está sem a placa de vídeo. Ligue a aceleração de hardware nas configurações dele para o jogo ficar muito mais rápido.
        </p>
      )}
      <Toggle
        label="Mostrar FPS e chunks ativos"
        on={meter}
        onChange={(v) => {
          setMeter(v);
          prefs.meter = v;
          savePrefs(prefs);
        }}
      />
    </section>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex h-11 items-center justify-between gap-4 text-sm text-fg">
      {label}
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-accent" />
    </label>
  );
}

function SoulSheet({ save, desk, onClose }: { save: Save; desk: boolean; onClose: () => void }) {
  const race = raceById(save.soul.race);
  const cls = classById(save.soul.cls);
  const doms = domsOf(save.soul.cls, save.soul.dom);
  return (
    <div className="safe-t absolute inset-0 z-30 flex flex-col bg-bg/90 px-3 pt-4 pb-3">
      <div className="sheet-scroll w-full max-w-md flex-1 self-center overflow-y-auto rounded-lg border border-line bg-bg px-4 py-4">
        <p className="text-xs tracking-widest text-accent uppercase">Sua alma</p>
        <h2 className="mt-1 font-display text-2xl text-fg">
          {cls.name}, {race.name}
        </h2>
        <p className="mt-1 text-sm leading-snug text-muted">{cls.blurb}</p>
        <p className="mt-2 text-sm leading-snug text-fg">
          <b className="text-accent">{cls.mech.name}.</b> {cls.mech.text}
        </p>
        <p className="mt-2 text-sm leading-snug text-fg">
          <b className="text-accent">{race.trait.name}.</b> {race.trait.text}
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {doms.map((def, i) => {
            return (
              <li key={i} className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-sm font-semibold text-fg">
                    {def.name}
                    {i === 3 ? " · ult" : i === 2 ? " · da alma" : ""}
                  </span>
                  <span className="block text-xs leading-snug text-muted">{def.blurb}</span>
                </span>
                <span className="font-display text-lg text-accent">{save.soul.ranks[i]}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm leading-snug text-muted">
          {desk
            ? "WASD anda e o mouse olha em volta. Bater com arma gasta fôlego; dons e golpes de mago gastam mana. Shift rola, gasta fôlego e te deixa intocável por um instante; segurar corre. O botão direito trava a câmera na cria à frente."
            : "O manche anda pra qualquer lado. O corpo vira junto. Arrastar qualquer ponto da tela gira a câmera, até o céu. Bater com arma gasta fôlego; dons e golpes de mago gastam mana. Rolar gasta fôlego e te deixa intocável por um instante. Segurar o botão de rolar corre. A mira trava a câmera na cria à frente; deslizar o dedo troca de alvo."}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mx-auto mt-3 h-14 w-full max-w-md shrink-0 rounded-lg bg-accent text-base font-semibold text-bg"
      >
        Entrar na luta
      </button>
    </div>
  );
}

function Menu({
  save,
  hud, onHunt, onExitHunt,
  prefs,
  noGpu,
  onQuality,
  desk,
  confirm,
  onClose,
  onAsk,
  onWorlds,
  onReborn,
}: {
  save: Save;
  hud: HudSnap | null;
  onHunt: (region: HudSnap["biomeId"],mode: Mode)=>void;
  onExitHunt: ()=>void;
  prefs: Prefs | undefined;
  noGpu: boolean;
  onQuality: () => void;
  desk: boolean;
  confirm: boolean;
  onClose: () => void;
  onAsk: () => void;
  onWorlds: () => boolean;
  onReborn: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const race = raceById(save.soul.race);
  const cls = classById(save.soul.cls);
  const doms = domsOf(save.soul.cls, save.soul.dom);
  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-bg px-4 py-5">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs tracking-widest text-accent uppercase">Nascente</p>
            <h2 className="font-display text-3xl text-fg">{cls.name}</h2>
            <p className="text-sm text-fg">{race.name}</p>
            <p className="text-sm text-muted">
              Nível {save.level} · {save.kills} abates · {save.deaths} quedas
            </p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex size-11 items-center justify-center rounded-lg border border-line">
            <X className="size-5" />
          </button>
        </div>

        <button type="button" onClick={() => setFailed(!onWorlds())}
          className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-line text-sm text-fg">
          <LogOut className="size-4" /> Salvar e voltar aos mundos
        </button>
        {failed && <p role="alert" className="text-sm text-[#ff957a]">Falha ao salvar. A partida continua aberta. Verifique o espaço e o acesso ao armazenamento deste aparelho.</p>}

        <details className="rounded-lg border border-line bg-[#1d1913] px-3" open={!!hud?.hunt}>
          <summary className="cursor-pointer py-3 font-semibold text-[#ffd28f]">Caçadas · {save.victories?.length??0}/7 · {save.trophies??0} troféus</summary>
          <p className="pb-3 text-sm text-muted">Na fogueira, escolha um duelo, chefe ou revanche. Segure a espada, o clique ou F por 0,38 s e solte. Esquive no instante do golpe para contra-atacar.</p>
          {hud?.hunt && <button className="mb-3 rounded-lg bg-accent p-3 font-semibold text-bg" onClick={onExitHunt}>Voltar à fogueira</button>}
          {hud?.refuge && save.victories?.includes("sagrado") && <button className="mb-3 rounded-lg bg-accent p-3 font-semibold text-bg" onClick={()=>onHunt("sagrado","training")}>{save.bell?"Treinar com o Sacristão":"Instalar Badalo e treinar"}</button>}
          {regions.map(region=>{
            const h=hunts[region],r=save.rivals?.[region];
            return <div key={region} className="border-t border-line py-3">
              <p className="text-xs font-semibold text-accent">{BIOMES.find(b=>b.id===region)?.name}</p>
              <p className="text-sm font-semibold">{huntList[h.kind].name}</p>
              <p className="mt-1 text-xs text-muted">{save.victories?.includes(region)?"✓ ":""}{h.reward} · {h.effect}</p>
              {r&&<p className="text-xs text-[#e0baff]">{r.name} {r.rank} · nv {r.level} · {Math.floor(r.x)}, {Math.floor(r.z)}</p>}
              {hud?.refuge&&!hud.dead&&!hud.hunt&&<div className="mt-2 flex flex-wrap gap-2 text-sm">
                <button className="rounded-lg border border-line px-3 py-2" onClick={()=>onHunt(region,"lesson")}>{huntList[h.lesson].name}{save.lessons?.[region]===1?" · dupla":""}</button>
                <button className="rounded-lg border border-[#bc945f] px-3 py-2 text-[#ffd28f]" onClick={()=>onHunt(region,"boss")}>Chefe</button>
                {r&&<button className="rounded-lg border border-line px-3 py-2" onClick={()=>onHunt(region,"rival")}>Revanche</button>}
              </div>}
            </div>;
          })}
        </details>
        <section>
          <h3 className="text-sm font-semibold text-fg">Mecânica</h3>
          <p className="mt-1 text-sm leading-snug text-muted">
            <b className="text-fg">{cls.mech.name}.</b> {cls.mech.text}
          </p>
          <p className="mt-1 text-sm leading-snug text-muted">
            <b className="text-fg">{race.trait.name}.</b> {race.trait.text}
          </p>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-fg">Dons</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            O grau de cada dom vai de F a S e afeta potência e recarga. As letras dos inimigos indicam outra escala, descrita no bestiário.
          </p>
          <ul className="mt-2 flex flex-col gap-2">
            {doms.map((def, i) => {
              return (
                <li key={i} className="rounded-lg border border-line px-3 py-2">
                  <p className="text-sm font-semibold text-fg">
                    {def.name} <span className="text-[#ffbd8d]"> · grau {save.soul.ranks[i]}</span>
                    {i === 3 ? " · ult" : i === 2 ? " · da alma" : ""}
                  </p>
                  <p className="my-1 text-xs text-fg/80">
                    Potência ×{SKILL_MUL[save.soul.ranks[i]].toLocaleString("pt-BR")} · recarga do grau {((1 - skillRankIndex(save.soul.ranks[i]) * 0.025) * 100).toLocaleString("pt-BR")}% da base
                  </p>
                  <p className="text-xs leading-snug text-muted">{def.blurb}</p>
                </li>
              );
            })}
          </ul>
        </section>

        {prefs && <ScreenPrefs prefs={prefs} noGpu={noGpu} onChange={onQuality} />}
        {prefs && <ControlPrefs prefs={prefs} />}

        {desk && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-fg">Teclas</h3>
            <KeyList rows={DESK_KEYS} />
          </section>
        )}

        <Bestiary save={save} />

        {confirm ? (
          <div className="rounded-lg border border-line px-3 py-3">
            <p className="text-sm text-fg">Renascer zera o nível. Você sorteia ou escolhe a alma nova. O mundo e o sangue ficam.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={onReborn} className="h-11 flex-1 rounded-lg bg-accent text-sm font-semibold text-bg">
                Renascer
              </button>
              <button type="button" onClick={onClose} className="h-11 flex-1 rounded-lg border border-line text-sm text-fg">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={onAsk} className="flex h-12 items-center justify-center gap-2 rounded-lg border border-line text-sm text-fg">
            <RotateCcw className="size-4" />
            Renascer alma
          </button>
        )}
        {shell() && (
          <button
            type="button"
            onClick={() => shell()?.quit()}
            className="flex h-12 items-center justify-center gap-2 rounded-lg border border-line text-sm text-fg"
          >
            <LogOut className="size-4" />
            Salvar e sair
          </button>
        )}
      </div>
    </div>
  );
}
