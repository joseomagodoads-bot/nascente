import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import {
  Apple,
  Anvil,
  ArrowUp,
  Axe,
  Backpack,
  Crosshair,
  Settings,
  BookMarked,
  UserRound,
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
  Box,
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
  X,
} from "lucide-react";
import {
  BIOMES,
  type CoreBiomeId,
  type HudSnap,
  type Soul,
  SKILL_MUL,
  skillRankIndex,
} from "@/game/content";
import { BagPanel } from "@/game/bag-ui";
import { prepareHD } from "./hd-model";
import { Birth } from "@/game/birth";
import { classById, domsOf, type ActKind, type Dom } from "@/game/classes";
import { NascenteEngine } from "@/game/engine";
import { BannerView, Bestiary, BossBar, TargetBar } from "@/game/horde-ui";
import { BlockBar, Breath, BuildSight, BuildTarget, DeskHud, Sight, Key, Vitals } from "@/game/desk-hud";
import { useDevice } from "@/game/device";
import { loadPrefs, type Prefs } from "@/game/prefs";
import { raceById } from "@/game/races";
import { gameAudio } from "@/game/audio";
import { Gate, Guide } from "@/game/gate";
import { Options } from "@/game/options";
import { parseSeed, randomSeed, switchWorld, worldShelf, type Archive } from "@/game/seed";
import { PLUMAGE, safePlumage } from "./flight";
import { DEV_NAME, OWNER_EDITION, isDeveloper } from "./developer";
import { BOREAL_LANDING } from "./boreal-lake";
import { chooseSoul, eclipseTrial, isEclipseTrial, freshSave, loadDeveloperWorld, type Save } from "@/game/save";
import { shell } from "@/game/shell";
import { SPAWN_X, SPAWN_Y, SPAWN_Z } from "@/game/world";
import { SITES } from "@/game/structures";
import { VisitPanel, VisitPrompt } from "@/game/crossroads-ui";
import { WorldMap } from "@/game/worldmap";
import { hunts, regions, MONSTERS as huntList } from "./hunts/rules";
import type { Mode } from "./hunts/encounters";

type Phase = "gate" | "birth" | "choose" | "world";

/** Painéis que pausam o jogo e soltam o mouse. */
type Panel = "none" | "visit" | "menu" | "map" | "mochila" | "fabricar";
const PANEL_KEYS: Record<string, Panel> = { KeyV: "visit", KeyM: "menu", KeyN: "map", KeyE: "mochila", KeyI: "mochila", Tab: "mochila", KeyC: "fabricar" };

export function NascenteApp() {
  const [phase, setPhase] = useState<Phase>("gate");
  const [shelf, setShelf] = useState<ReturnType<typeof worldShelf> | null>(null);
  const [error, setError] = useState("");
  const [seed, setSeed] = useState("");
  const [same, setSame] = useState(false);
  const saveRef = useRef<Save | null>(null);
  const existing = shelf?.save;
  useEffect(() => {
    if (phase !== "gate" || !shelf) return;
    const saved = existing?.soul;
    // O modelo inicial fica pronto durante a permanência na tela de entrada.
    return prepareHD(saved || 1, () => {}, () => {});
  }, [phase, existing, shelf]);

  useEffect(() => {
    try {
      gameAudio.mix(loadPrefs());
      setShelf(worldShelf());
      setSeed(randomSeed());
    } catch {
      setError("Não foi possível ler os dados locais. O progresso foi preservado. Verifique o armazenamento e recarregue o jogo.");
    }
  }, []);

  useEffect(() => {
    const unlock = () => gameAudio.unlock();
    const sound = (e: Event) => {
      if (!(e.target instanceof Element)) return;
      const control = e.target.closest<HTMLElement>("button,summary");
      if (!control || control.closest(".touch-bar, .nv-tools")) return;
      if (phase === "world" && !control.closest(".nv-pause, .nv-birth, [role=dialog]")) return;
      const label = control.getAttribute("aria-label") || control.innerText;
      const effect = control.dataset.sound;
      if (effect === "preview") return;
      gameAudio.ui(effect === "confirm" || /^(Nascer|Continuar)$/.test(label) ? "confirm"
        : /^(Voltar|Fechar|Cancelar)/.test(label) ? "back"
        : control.closest(".nv-links") ? "open" : "click");
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("touchend", unlock, true);
    window.addEventListener("keydown", unlock, true);
    window.addEventListener("click", sound, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("touchend", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      window.removeEventListener("click", sound, true);
    };
  }, [phase]);

  const [trip, setTrip] = useState({ n: 0, inward: false });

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
      const restart = { ...existing, level: 1, xp: 0, hp: 9999, x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z, yaw: 0, cam: 0, inFlight: false, under: undefined, underDrops: undefined };
      activate(chooseSoul(restart, soul), true);
      return;
    }
    const n = parseSeed(seed);
    if (n !== null) activate(freshSave(n, soul, SPAWN_X, SPAWN_Y, SPAWN_Z));
  }

  return (
    <div className="nv-game fixed inset-0 overflow-y-auto bg-bg text-fg">
      {phase === "gate" ? (
        <>
          {error && <p role="alert" className="absolute inset-x-0 bottom-0 z-50 mx-auto max-w-xl bg-bg p-3 text-sm text-fg">{error}</p>}
          {shelf ? (
            <Gate
              existing={shelf.save}
              onEclipseTrial={OWNER_EDITION ? () => {
                setError("");
                enter(eclipseTrial(existing?.seed ?? 860304646, BOREAL_LANDING.x + .5, BOREAL_LANDING.z + .5));
              } : undefined}
              onDeveloper={OWNER_EDITION ? () => {
                try {
                  const world = loadDeveloperWorld(existing?.seed ?? parseSeed(seed) ?? 860304646);
                  setError("");
                  enter(world);
                } catch (error) {
                  return error instanceof DOMException ? "Sem acesso ao armazenamento local." :
                    error instanceof Error ? error.message : "Não foi possível abrir o mundo privado.";
                }
              } : undefined}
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
        <Birth starter={!same || existing?.unborn} note={same ? "Nova alma na semente " + existing?.seed : "Semente " + parseSeed(seed)} onBorn={born} onBack={() => setPhase("gate")} />
      ) : phase === "choose" && existing ? (
        <Birth
          starter
          from={existing.soul}
          note={`Escolha uma classe. Você mantém o nível ${existing.level}.`}
          onBorn={(soul) => enter(chooseSoul(existing, soul))}
          onBack={() => setPhase("gate")}
        />
      ) : (
        <World key={trip.n} save={saveRef.current!} arrival={trip.n ? trip.inward ? "down" : "up" : null}
          onCross={(inward) => setTrip((t) => ({ n: t.n + 1, inward }))} onWorlds={() => {
          setTrip({ n: 0, inward: false });
          setShelf(worldShelf());
          setSeed(randomSeed());
          setError("");
          setPhase("gate");
        }} />
      )}
    </div>
  );
}

type Arrival = "down" | "up" | null;

/** O falso bate-papo, o aviso da cena e a fogueira apagada. */
function UnderHud({ under, dead, desk, flying, onRelight }: { flying: boolean; under: NonNullable<HudSnap["under"]>; dead: boolean; desk: boolean; onRelight: () => void }) {
  return (
    <>
      <ul className="nv-feed" aria-live="polite">
        {under.feed.map(({ id, text, kind }) => <li key={id} data-kind={kind}>{text}</li>)}
      </ul>
      {!dead && under.omen && (
        <div key={under.omen} role="alert" className="nv-omen" data-omen={under.omen}>
          {under.omen === "olhe" ? "Isso não é um jogador." : <>{flying ? "Esquive!" : "Role!"}{desk && <Key>{flying ? "X" : "Shift"}</Key>}</>}
        </div>
      )}
      {!dead && under.near && !under.omen && (
        <button type="button" onClick={onRelight}
          className="absolute bottom-60 left-1/2 z-20 flex h-12 -translate-x-1/2 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold whitespace-nowrap text-bg sm:bottom-40">
          <Flame className="size-5" />
          Reacender a fogueira
          {desk && <Key>V</Key>}
        </button>
      )}
      {!dead && under.fire > 0 && (
        <div className="nv-dig">
          <strong>Reacendendo a fogueira</strong>
          <span>Fique parado para voltar</span>
          <progress aria-label="Fogueira" max={1} value={under.fire} />
        </div>
      )}
    </>
  );
}

/** A tela fecha num mundo e abre no outro. */
function Crossing({ leaving, down, ready }: { leaving: boolean; down: boolean; ready: boolean }) {
  return (
    <div className="nv-crossing" data-step={leaving ? "fecha" : ready ? "abre" : "espera"}>
      <p>{down ? "O mundo vira do avesso" : "A fogueira chama você de volta"}</p>
    </div>
  );
}

function World({ save, arrival, onCross, onWorlds }: {
  save: Save;
  /** Chegou agora do outro mundo: a tela abre do escuro em que a travessia terminou. */
  arrival: Arrival;
  onCross: (inward: boolean) => void;
  onWorlds: () => void;
}) {
  const crossRef = useRef(onCross);
  crossRef.current = onCross;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NascenteEngine | null>(null);
  const [hud, setHud] = useState<HudSnap | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [panel, setPanel] = useState<Panel>("none");
  const [asking, setAsking] = useState(false);
  const [huntFirst, setHuntFirst] = useState(false);
  const [birth, setBirth] = useState(false);
  const [full, setFull] = useState(false);
  const [held, setHeld] = useState(false);
  const [look] = useState(() => lookFrom((dx, dy) => engineRef.current?.dragLook(dx, dy)));
  const device = useDevice();
  const desk = device === "desk";
  const deskRef = useRef(desk);
  deskRef.current = desk;

  const atStation = (hud?.stations.length ?? 0) > 0 || !!hud?.kiln;
  const near = useRef(false);
  near.current = atStation || !!hud?.hasPlot;
  const dead = useRef(false);
  dead.current = hud?.dead ?? false;

  const openPanel = useCallback((next: Panel, showHunts = false) => {
    setHuntFirst(showHunts);
    if (next === "visit" && engineRef.current?.nearby()?.kind !== "gate") gameAudio.talk();
    else gameAudio.ui("open");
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
    gameAudio.ui("back");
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
    const visual = save.soul;
    let live: NascenteEngine | undefined;
    const start = () => {
      try {
        const engine = new NascenteEngine(canvas, floats, map, save, setHud, visual);
        live = engine;
        engineRef.current = engine;
        engine.onCraft = () => openPanel("fabricar");
        engine.onCross = (inward) => crossRef.current(inward);
        engine.mouseControls = deskRef.current;
        engine.onMouse = (on, asked) => {
          setHeld(on);
          if (!on && !asked && deskRef.current) openPanel("menu");
        };
        if (deskRef.current) engine.grabMouse();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Não foi possível abrir o mundo.";
        setFail(/webgl/i.test(message)
          ? "O navegador não conseguiu iniciar o 3D. Feche outras abas e tente de novo em um navegador com WebGL 2. No iPhone, abra o jogo no Safari."
          : message);
      }
    };
    const cancel = prepareHD(visual, start, () =>
      setFail("Falhou o carregamento do personagem. Verifique a conexão e abra o mundo novamente."));
    return () => {
      cancel();
      live?.dispose();
      engineRef.current = null;
    };
  }, [save, openPanel]);

  useEffect(() => {
    // Trocou de aparelho no meio do jogo: nada fica apertado do outro.
    engineRef.current?.letGo();
    if (engineRef.current) engineRef.current.mouseControls = desk;
    if (!desk) engineRef.current?.releaseMouse();
  }, [desk]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!engineRef.current || fail || birth || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.code!=="Escape" && (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement))return;
      if (e.code === "Tab" && (panel !== "none" || sheet)) return;
      const bag = panel === "mochila" || panel === "fabricar";
      // Na água o C afunda, não abre a bancada.
      if (e.code === "KeyC" && engineRef.current?.swimming) return;
      if (e.code === "KeyV" && panel === "none" && engineRef.current?.below) {
        engineRef.current.relight();
        return;
      }
      const want = e.code === "Escape" ? (panel === "none" ? "menu" : panel) : PANEL_KEYS[e.code];
      if (!want) return;
      if (want === "visit" && panel !== "visit" && (panel !== "none" || !engineRef.current?.nearby())) return;
      e.preventDefault();
      // Tab abre a mochila. Dentro dela, Tab navega entre os botões.
      const same = panel === want || (bag && (want === "mochila" || want === "fabricar"));
      if (!same && want === "fabricar" && !near.current) return;
      if (!same && want !== "menu" && (sheet || dead.current)) return;
      if (same) closePanel();
      else openPanel(want);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, sheet, birth, fail, openPanel, closePanel]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.veiled = birth;
  }, [birth]);

  useEffect(() => {
    const app = shell();
    if (app) return app.onFull(setFull);
    const sync = () => setFull(document.fullscreenElement != null);
    sync();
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
  const vignette = hud?.under ? "vignette-under" :
    hud?.biomeId === "trevas"
      ? "vignette-trevas"
      : hud?.biomeId === "sagrado"
        ? "vignette-sagrado"
        : hud?.biomeId === "vulcao"
          ? "vignette-vulcao"
          : "vignette";

  if (fail) return (
        <div role="alert" className="nv-gate absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
          <h2 className="font-display text-2xl">Não foi possível abrir o mundo</h2>
          <p className="max-w-sm text-center text-sm text-fg">{fail}</p>
          <button className="nv-line" onClick={onWorlds}>Voltar ao início</button>
        </div>
  );

  return (
    <div className="game-lock nv-run absolute inset-0" data-mode={hud?.build ? "build" : "fight"} data-device={desk ? "desk" : "touch"}>
      <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full touch-none ${hud?.turning ? "nv-turning" : ""}`} />
      <div ref={floatRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
      <div className={`pointer-events-none absolute inset-0 ${vignette} ${hud && hud.hurt > 0 ? "hurt-flash" : ""}`} />

      <div className="hud-scrim pointer-events-none absolute inset-x-0 top-0 h-36" />

      <header className="safe-t pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-3 pt-3">
        <div className="nv-location min-w-0 flex-1">
          <p className="nv-region">
            {hud?.flightStats && !hud.build ? <>
              {hud.flightStats.state}<span className="nv-flight-readout">Y {hud.flightStats.y} · {hud.flightStats.speed} m/s</span>
            </> : <>{hud?.biome ?? "…"}<span>{hud?.build ? "Construção" : hud?.cls}</span></>}
          </p>
          <p className="nv-zone">{hud?.boss?.name==="Orvath" ? (desk ? "C mergulha · Espaço sobe" : "↓ Mergulhar · ↑ Subir") : hud?.flying && !hud.build ? hud.biome : hud?.zone || (SITES.find((s) => s.name === hud?.biome)?.line ?? biome?.line ?? "Abrindo o mundo")}</p>
          {hud && (!desk || hud.build) && <Vitals hud={hud}/>}
          {hud && !hud.build && hud.mech.max > 0 && (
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
        <div className="nv-nav flex flex-col items-end gap-2 [&_button]:pointer-events-auto [@media(max-height:440px)]:flex-row-reverse [@media(max-height:440px)]:items-start">
          <button type="button" hidden={!desk && hud?.build} aria-label="Abrir o mapa" onClick={() => openPanel("map")}>
            <canvas ref={mapRef} width={168} height={168} className="h-16 w-16 rounded-lg border border-line sm:h-28 sm:w-28" />
          </button>
          {desk ? (
            <div className="flex gap-1.5">
              {hud?.boss?.name !== "Orvath" && <><DeskChip k={hud?.build ? "B" : "Clique na roda"} on={hud?.build} onClick={() => engineRef.current?.requestBuild()}>
                {hud?.build ? "Combate" : "Construir"}
              </DeskChip>
              <DeskChip k="E" onClick={() => openPanel("mochila")}>
                Mochila
              </DeskChip>
              {!hud?.build && <DeskChip k="N" onClick={() => openPanel("map")}>
                Mapa
              </DeskChip>}
              </>}
              <DeskChip k="M" onClick={() => openPanel("menu")}>
                Menu
              </DeskChip>
              <button
                type="button"
                aria-label={full ? "Sair da tela cheia" : "Tela cheia"}
                hidden={(!desk && hud?.build) || (!shell() && !document.fullscreenEnabled)}
              onClick={toggleFull}
                className="flex size-8 items-center justify-center rounded-lg bg-bg/75 text-fg hover:bg-bg"
              >
                {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            </div>
          ) : (
          <div className="nv-touch-nav flex gap-2">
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
              {hud?.build ? <Swords className="size-5" /> : <Hammer className="size-5" />}
            </button>
            <button
              type="button"
              aria-label={full ? "Sair da tela cheia" : "Tela cheia"}
              hidden={(!desk && hud?.build) || (!shell() && !document.fullscreenEnabled)}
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
          {desk && held && !hud?.build && !hud?.boss && <span className="rounded-md bg-bg/75 px-2 py-1 text-xs text-fg">Segure a roda do mouse para soltar o cursor</span>}
        </div>
      </header>

      {panel === "visit" && engineRef.current && <VisitPanel engine={engineRef.current} onClose={closePanel} />}
      {panel === "none" && !sheet && !birth && hud?.contact && !hud.build && !(hud.stormLift && hud.toast) && (
        <VisitPrompt id={hud.contact} station={atStation} desk={desk} onOpen={() => openPanel("visit")} />
      )}
      {panel === "map" && engineRef.current && <WorldMap engine={engineRef.current} onClose={closePanel} />}

      {hud?.boss ? <BossBar boss={hud.boss} desk={desk} /> : hud?.target && <TargetBar target={hud.target} desk={desk} />}
      {hud && panel==="none" && !hud.dead && !sheet && !birth && (
        <>
          {hud.refuge && !hud.build && <button type="button" onClick={()=>openPanel("menu", true)} className="hunt-button absolute bottom-48 left-3 z-20 rounded-lg border border-[#bc945f] bg-bg/90 px-3 py-2 text-sm text-[#ffd28f] sm:bottom-32">Caçadas</button>}
          {!!hud.hunt && <button type="button" className="hunt-button absolute bottom-48 left-3 z-20 rounded-lg border border-line bg-bg/90 px-3 py-2 text-sm text-fg sm:bottom-32" onClick={()=>engineRef.current?.leaveHunt()}>Sair · {hud.hunt}</button>}
          {(hud.warning || hud.counter || hud.charge>0) && <div className={`pointer-events-none absolute top-[13.5rem] left-1/2 z-10 w-max max-w-[94%] -translate-x-1/2 rounded-lg border px-3 py-1.5 text-center text-xs font-semibold sm:top-24 ${hud.flash?"border-white bg-amber-200 text-black":"border-line bg-bg/90 text-[#ffd28f]"}`}>
            {hud.warning}{hud.counter?" · Estocar!":hud.charge>0?` · Pesado ${Math.round(hud.charge*100)}%`:""}
          </div>}
        </>
      )}
      {hud?.banner && <BannerView banner={hud.banner} />}
      {hud?.ail && !hud.dead && <p className="pointer-events-none absolute top-52 left-3 text-xs font-semibold text-accent sm:top-28">{hud.ail}</p>}

      {hud?.toast && !hud.build && (
        <p className="nv-feedback pointer-events-none absolute top-64 left-1/2 max-w-xs -translate-x-1/2 rounded-lg bg-bg/90 px-3 py-2 text-center text-sm text-fg">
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
          {!hud.work.why && <p className="text-xs text-[#f1cc85]">{hud.work.detail}</p>}
          {hud.work.why ? (
            <p className="text-xs leading-snug text-danger">{hud.work.why}</p>
          ) : (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-[width] duration-100" style={{ width: `${(1-hud.work.left) * 100}%` }} />
            </div>
          )}
        </div>
      )}

      {!!hud?.rift && panel === "none" && (
        <div className="nv-dig">
          <strong>Atravessando o portal</strong>
          <span>Saia do arco para cancelar</span>
          <progress aria-label="Travessia" max={1} value={hud.rift} />
        </div>
      )}
      {hud && !hud.dead && panel === "none" && !sheet && !birth && (
        <>
          {hud.build ? !hud.rift && engineRef.current && <>
            <BuildSight engine={engineRef.current} hud={hud} />
            <BuildTarget hud={hud} />
          </> : !(hud.locked && hud.boss?.name==="Orvath") && <Sight on={hud.aimAt} />}
          {hud.breath < 0.99 && <Breath value={hud.breath} />}
          {!!hud.burn && <div className="nv-burn pointer-events-none absolute inset-0">
            <span><Flame size={15} fill="currentColor" />{hud.burn < 0 ? "Lava" : `Em chamas · ${hud.burn}s`}</span>
          </div>}
        </>
      )}
      {hud?.flightStats && !hud.build && !hud.dead && panel === "none" && !sheet && !birth &&
        <div className="nv-pilot" role="group" aria-label="Manobras aéreas">
          <button type="button" aria-pressed={hud.flightStats.hover} aria-label={hud.flightStats.hover ? "Soltar freio aéreo" : "Frear e ficar suspenso"}
            {...press(() => engineRef.current?.toggleAirBrake())}>
            {desk ? <Key>T</Key> : <Anchor size={16}/>}
            {hud.flightStats.hover ? "Soltar" : "Frear"}
          </button>
          <button type="button" aria-label="Esquiva aérea" disabled={hud.flightStats.cooldown > 0}
            {...press(() => engineRef.current?.airDodge())}>
            {desk ? <Key>X</Key> : <ChevronsRight size={17}/>}
            {hud.flightStats.cooldown > 0 ? hud.flightStats.cooldown.toFixed(1) + " s" : "Esquiva"}
          </button>
        </div>}
      {hud?.perf && panel === "none" && <p className={`pointer-events-none absolute bottom-1 z-10 rounded bg-bg/75 px-2 py-0.5 text-[0.6875rem] text-fg tabular-nums ${desk ? "right-2" : "left-1/2 -translate-x-1/2"}`}>{hud.perf}</p>}

      {desk && panel === "none" && !sheet && !birth && hud && !hud.dead && engineRef.current &&
        <DeskHud hud={hud} held={held} engine={engineRef.current} icons={doms.map(iconOf)} />}

      {!desk && panel === "none" && !sheet && !birth && !hud?.dead && (
      <div className="touch-bar safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <div className="relative h-44" {...look}>
          <Stick
            onChange={(x, y) => {
              const engine = engineRef.current;
              if (!engine) return;
              engine.stick.x = x;
              engine.stick.y = y;
            }}
            onRoll={(x, y) => {
              if (hud?.build) engineRef.current?.pressSteady(!hud.precisionStep);
              else engineRef.current?.requestDodge(x, y);
            }}
          />

          {hud?.build ? (
            engineRef.current && <TouchBuilder hud={hud} engine={engineRef.current} />
          ) : <>
          {/* Botões em dois arcos em volta do golpe, ao alcance do polegar direito. */}
          <Pad x={46} y={46} size={68}>
            <button
              type="button"
              aria-label={hud?.work ? `Colher ${hud.work.name}. Segurar repete` : "Atacar"}
              {...hold(
                () => {
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.unlock();
                  engine.beginAttack();
                  engine.holdWork = true;
                },
                () => {
                  if (engineRef.current) {engineRef.current.holdWork = false;engineRef.current.releaseAttack();}
                },
              )}
              onPointerCancel={()=>{const e=engineRef.current;if(e){e.holdWork=false;e.releaseAttack(true);}}}
              className="flex size-full touch-none items-center justify-center rounded-full bg-accent text-bg active:scale-95"
            >
              {hud?.work && isDeveloper(save.soul) ? <Hand className="size-7" /> : hud?.work?.tool === "picareta" ? (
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
              aria-label={hud?.flying ? "Descer e pousar" : hud?.swim ? "Mergulhar. Um toque dá um arranco" : "Rolar. Segurar corre"}
              {...hold(
                () => {
                  const engine = engineRef.current;
                  if (!engine) return;
                  if (engine.flying) { engine.pressDescent(true); return; }
                  engine.requestDodge();
                  engine.holdRun = true;
                },
                () => {
                  if (engineRef.current) { engineRef.current.pressDescent(false); engineRef.current.holdRun = false; }
                },
              )}
              className="flex size-full touch-none items-center justify-center rounded-full border border-line bg-bg/85 text-fg active:scale-95"
            >
              {hud?.flying || hud?.swim ? <ArrowDown className="size-6" /> : hud?.rollCd ? hud.rollCd.toFixed(1) : <RotateCw className="size-6" />}
            </button>
          </Pad>
          <Pad x={180} y={52} size={46}>
            <button
              type="button"
              aria-label={hud?.swim ? "Subir. Na superfície, saltar" : hud?.flying ? "Subir em voo" : (isDeveloper(save.soul) || hud?.stormLift) ? "Pular. Segure para voar" : "Pular"}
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
          </>}
        </div>
      </div>
      )}

      {!desk && hud?.build && panel === "none" && !sheet && !birth && !hud.dead && engineRef.current &&
        <BlockBar hud={hud} engine={engineRef.current} touch onEmpty={() => openPanel("mochila")} />}

      {(panel === "mochila" || panel === "fabricar") && engineRef.current && <BagPanel key={panel} engine={engineRef.current} start={panel} building={!!hud?.build} activeBlock={hud?.block} onClose={closePanel} />}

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
            <p className="font-display text-3xl text-fg">{hud.under ? "Puf." : "Caiu"}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{hud.deadText}</p>
            <p className="mt-3 text-xs text-accent">{hud.under ? "Você acorda na fogueira, com tudo o que levava." : "O sangue dessa cria subiu. Ela pode voltar mais alta."}</p>
          </div>
        </div>
      )}

      {hud?.under && !hud.turning && panel === "none" && !sheet && !birth && (
        <UnderHud under={hud.under} flying={!!hud.flying} dead={hud.dead} desk={desk} onRelight={() => engineRef.current?.relight()} />
      )}
      {(hud?.turning || arrival) && <Crossing leaving={!!hud?.turning} down={hud?.turning ? hud.inward : arrival === "down"} ready={!!hud} />}

      {panel === "menu" && (
        <Menu
          huntFirst={huntFirst}
          engine={engineRef.current}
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

/** A mão direita usa a mira sem cobrir o ponto de encaixe. */
function TouchBuilder({ hud, engine }: { hud: HudSnap; engine: NascenteEngine }) {
  const action = hud.buildAction;
  const bucket = action === "Encher" || action === "Despejar";
  const Icon = bucket ? Droplets : action === "Abrir" ? Anvil : action === "Subir" ? ChevronsRight :
    action === "Plantar" ? Flower2 : Box;
  const buildButton = (kind: "place" | "dig") => hold(
    () => engine.pressBuildButton(kind, true),
    () => engine.pressBuildButton(kind, false),
  );
  return <div className="nv-touch-build">
    <div className="nv-build-tools">
      {!bucket && <button type="button" aria-label="Segurar para quebrar na mira" {...buildButton("dig")}>
        <Pickaxe size={21} /><span>Quebrar</span>
      </button>}
      <button type="button" className="nv-place" aria-label={action + " na mira"} {...buildButton("place")}>
        <Icon size={22} style={action === "Subir" ? { transform: "rotate(-90deg)" } : undefined}/><span>{action}</span>
      </button>
    </div>
    <div className="nv-build-move">
      <button type="button" aria-label={hud.swim ? "Nadar" : hud.flying ? "Subir em voo" : (isDeveloper(engine.save.soul) || hud.stormLift) ? "Pular. Segure para voar" : "Pular"}
        {...hold(() => engine.pressJump(true), () => engine.pressJump(false))}>
        <ArrowUp size={23}/>
      </button>
      {(hud.swim || hud.flying) && <button type="button" aria-label={hud.flying ? "Descer e pousar" : "Mergulhar"}
        {...hold(() => { if (engine.flying) engine.pressDescent(true); else engine.holdRun = true; },
          () => { engine.pressDescent(false); engine.holdRun = false; })}>
        <ArrowDown size={23} />
      </button>}
    </div>
  </div>;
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
    const again = tap.current.at > 0 && now - tap.current.at < 300;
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

function SoulSheet({ save, desk, onClose }: { save: Save; desk: boolean; onClose: () => void }) {
  const race = raceById(save.soul.race);
  const cls = classById(save.soul.cls);
  const doms = domsOf(save.soul.cls, save.soul.dom);
  return (
    <div className="safe-t absolute inset-0 z-30 flex flex-col bg-bg/90 px-3 pt-4 pb-3">
      <div className="sheet-scroll w-full max-w-md flex-1 self-center overflow-y-auto rounded-lg border border-line bg-bg px-4 py-4">
        <p className="text-xs tracking-widest text-accent uppercase">Sua alma</p>
        <h2 className="mt-1 font-display text-2xl text-fg">
          {isDeveloper(save.soul) ? DEV_NAME : cls.name}, {race.name}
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
  huntFirst, save, engine,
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
  huntFirst: boolean;
  engine: NascenteEngine | null;
  hud: HudSnap | null;
  onHunt: (region: CoreBiomeId,mode: Mode)=>void;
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
  const [plume,setPlume] = useState(()=>safePlumage(save.plumage));
  const pause = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = pause.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const pages = [
    ["soul", "Personagem", UserRound], ["hunts", "Caçadas", Swords],
    ["book", "Guia", BookMarked], ["options", "Configurações", Settings],
  ] as const;
  const [page, setPage] = useState<typeof pages[number][0]>(huntFirst || hud?.hunt ? "hunts" : "soul");
  const race = raceById(save.soul.race);
  const cls = classById(save.soul.cls);
  const doms = domsOf(save.soul.cls, save.soul.dom);
  return (
    <dialog ref={pause} className="nv-pause" aria-label="Jogo pausado" onCancel={event => { event.preventDefault(); onClose(); }}>
      <div className="nv-panel">
        <header>
          <div>
            <p className="nv-caption">Jogo pausado · {hud?.biome}</p>
            <h2>{isDeveloper(save.soul) ? DEV_NAME + " · Desenvolvedor" : cls.name} <small> Nv. {save.level}</small></h2>
            {hud?.clockLabel && <p className="mt-1 text-sm text-muted">{hud.clockLabel}</p>}
          </div>
          <button type="button" className="nv-icon" aria-label="Fechar" onClick={onClose}><X /></button>
        </header>
        <div className="nv-tabs" role="group" aria-label="Menu de pausa">
          {pages.map(([id, name, Icon]) => <button type="button" key={id} title={name} aria-label={name}
            aria-pressed={page === id} onClick={() => setPage(id)}><Icon size={19}/><span>{name}</span></button>)}
        </div>
        <div key={page} className="nv-inner">
        {page === "soul" && <>
        <p className="text-sm text-muted">{race.name} · {save.kills} abates · {save.deaths} quedas</p>
        {isDeveloper(save.soul) && <>
          {engine && !hud?.under && <section className="nv-building-options">
            <h3>Lua de Sangue</h3>
            <button type="button" className="nv-line" disabled={!!hud?.hunt || hud?.dead}
              onClick={() => { engine.summonTempest(); onClose(); }}>Invocar Canglong</button>
            <p className="text-sm text-muted">Avança até a noite e chama a tempestade. Treino sem golpe fatal contra o dragão e sem recompensas.</p>
          </section>}
          <section className="nv-feathers" aria-label="Cor das asas">
            <h3>Cor das asas <span>{PLUMAGE[plume].name}</span></h3>
            <div>{PLUMAGE.map(({name,color},i) => <button key={name} type="button" aria-label={name}
              aria-pressed={plume === i} title={name} onClick={() => {
                save.plumage = i;
                setPlume(i);
                if (engine) setFailed(!engine.persist());
              }}><i style={{backgroundColor:"#"+color.toString(16).padStart(6,"0")}}/></button>)}</div>
          </section>
          <div className="nv-wing-help">
            <p>{desk ? "Segure Espaço para subir e Shift para mergulhar. Mantenha W para ganhar velocidade." : "Segure ↑ para subir e ↓ para mergulhar. Leve o manche ao máximo para acelerar."}</p>
            <p>Solte para pairar. Mantenha a subida para sair da atmosfera. Acima das nuvens o impulso chega a 420 m/s. Olhe para cima ou para baixo ao avançar para mudar de altitude.</p>
            <p>O Arco do Vento fica 35 blocos ao norte da fogueira, na altura Y 105. Siga as arraias celestes até as outras ilhas.</p>
          </div>
        </>}
        {(isDeveloper(save.soul) || hud?.stormLift) && <div className="nv-wing-help">
          <p>{desk ? "T suspende ou libera o voo. Use X com uma direção para desviar." : "Toque em Frear para parar no ar e em Soltar para voltar a se mover. Toque em Esquiva com o manche ou as setas para desviar."} Você pode atacar enquanto paira.</p>
          <p>Com a mira travada, mova-se de lado para circular o alvo. Solte a mira para voltar à velocidade máxima.</p>
        </div>}
        {hud?.stormLift && <div className="nv-wing-help">
          <p>Segure o pulo a céu aberto e suba até Y 134. Mire na cabeça e segure o ataque. A mira trava ao se aproximar. Use o comando de alvo para soltá-la.</p>
          <p>Saia das marcas antes da descarga. Mergulhe abaixo de Y 112 para fugir.</p>
        </div>}
        {isEclipseTrial(save) && engine && !hud?.under && <section className="nv-building-options">
          <h3>Lago do Eclipse · Treino</h3>
          <button type="button" className="nv-line" disabled={!!hud?.hunt || hud?.dead}
            onClick={() => {engine.restartEclipse(); onClose();}}>Reiniciar batalha</button>
          <p className="text-sm text-muted">Sessão temporária, sem recompensas. Desvie da mordida, mergulhe sob a onda e suba no redemoinho.</p>
        </section>}
        {save.boreal && <div className="nv-wing-help">
          <p>Na lua nova, siga as placas de gelo até o centro do Lago do Eclipse. Cada arma lança um arpão de luz durante a luta.</p>
          <p>{desk ? "Segure C para mergulhar e Espaço para subir. Pressione R para alternar a mira." : "Segure ↓ para mergulhar e ↑ para subir. Toque na mira para soltá-la."} Cruze a onda por baixo para causar quatro vezes mais dano.</p>
          {!!save.eclipse?.wins && <p>Vitórias sobre Orvath · {save.eclipse.wins}</p>}
        </div>}
        {!!save.dragonKills && <p className="text-sm text-muted">Vitórias sobre Canglong · {save.dragonKills}</p>}
        {isDeveloper(save.soul) && engine && !hud?.hunt && <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-fg">Teste do Mundo Invertido</h3>
          <button type="button" className="nv-line" onClick={() => { onClose(); engine.testUnder("atravessar"); }}>
            {hud?.under ? "Voltar ao mundo vivo" : "Ir ao Mundo Invertido"}
          </button>
          {hud?.under && <button type="button" className="nv-line" onClick={() => { onClose(); engine.testUnder("fantoche"); }}>Chamar o fantoche agora</button>}
        </section>}
        {hud?.build && engine && <section className="nv-building-options">
          <h3>Construção</h3>
          <button type="button" className="nv-line" onClick={() => { onClose(); engine.toggleBuildView(); }}>
            {hud.firstPerson ? "Jogar em terceira pessoa" : "Jogar em primeira pessoa"}
          </button>
          {!hud.hasPlot && !hud.refuge && <button type="button" className="nv-line" onClick={() => { onClose(); engine.claimHere(); }}>Fincar marco aqui</button>}
          {save.victories?.filter(b => ["gelo","pantano","vulcao","deserto"].includes(b)).map(b =>
            <button type="button" key={b} className="nv-line" onClick={() => { onClose(); engine.useRelic(b); }}>{hunts[b].reward}</button>)}
        </section>}
        <button type="button" onClick={() => setFailed(!onWorlds())}
          className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-line text-sm text-fg">
          <LogOut className="size-4" /> {isEclipseTrial(save) ? "Sair do treino" : "Salvar e voltar aos mundos"}
        </button>
        {failed && <p role="alert" className="text-sm text-[#ff957a]">Falha ao salvar. A partida continua aberta. Verifique o espaço e o acesso ao armazenamento deste aparelho.</p>}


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

        {!isDeveloper(save.soul) && (confirm ? (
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
        ))}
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
        </>}
        {page === "hunts" && <>
        <details className="rounded-lg border border-line bg-[#1d1913] px-3" open>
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
          <Bestiary save={save} />
        </>}
        {page === "book" && <Guide desk={desk} />}
        {page === "options" && prefs && <Options prefs={prefs} noGpu={noGpu} refresh={onQuality} />}
        </div>
        <footer><button type="button" className="nv-primary" onClick={onClose}><span>Voltar ao jogo</span></button></footer>
      </div>
    </dialog>
  );
}
