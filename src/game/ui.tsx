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
  Menu as MenuIcon,
  Mouse,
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
  DoorOpen,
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
import { BorealPrompt } from "./boreal-prompt";
import { BannerView, Bestiary, BossBar, TargetBar } from "@/game/horde-ui";
import { BlockBar, Breath, BuildSight, BuildTarget, DeskHud, Sight, Key, Vitals } from "@/game/desk-hud";
import { CompactVitals } from "@/game/compact-hud";
import { onDeviceChange, useDevice } from "@/game/device";
import { DirectionPad } from "./direction-pad";
import { loadPrefs, type Prefs } from "@/game/prefs";
import { raceById } from "@/game/races";
import { gameAudio } from "@/game/audio";
import { Gate, Guide, FlightGuide } from "@/game/gate";
import { Options } from "@/game/options";
import { parseSeed, randomSeed, switchWorld, worldShelf, type Archive } from "@/game/seed";
import { PLUMAGE, safePlumage } from "./flight";
import { DEV_NAME, OWNER_EDITION, isDeveloper } from "./developer";
import { BOREAL_LANDING } from "./boreal-lake";
import { ChorusHud, Ejected } from "./chorus-ui";
import { isChorusTrial, chorusTrial, visitOpenSky, visitUnderFlight, isUnderFlight } from "@/game/save";
import { sparring, isSparring, corruptionTrial, isCorruptionTrial, chooseSoul, visitCity, isCityVisit, eclipseTrial, isEclipseTrial, freshSave, loadDeveloperWorld, type Save } from "@/game/save";
import { shell } from "@/game/shell";
import { SPAWN_X, SPAWN_Y, SPAWN_Z } from "@/game/world";
import { SITES } from "@/game/structures";
import { VisitPanel, VisitPrompt } from "@/game/crossroads-ui";
import { WorldMap } from "@/game/worldmap";
import { hunts, regions, MONSTERS as huntList } from "./hunts/rules";
import type { Mode } from "./hunts/encounters";

type Phase = "ejected" | "gate" | "birth" | "choose" | "world";

/** Painéis que pausam o jogo e soltam o mouse. */
type Panel = "chat" | "none" | "visit" | "menu" | "map" | "mochila" | "fabricar";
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

  const [stored, setStored] = useState(false);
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
      const restart = { ...existing, level: 1, xp: 0, hp: 9999, x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z, yaw: 0, cam: 0, inFlight: false, passage: undefined, under: undefined, underDrops: undefined };
      activate(chooseSoul(restart, soul), true);
      return;
    }
    const n = parseSeed(seed);
    if (n !== null) activate(freshSave(n, soul, SPAWN_X, SPAWN_Y, SPAWN_Z));
  }

  return (
    <div className="nv-game fixed inset-0 overflow-y-auto bg-bg text-fg">
      {phase === "ejected" ? <Ejected trial={OWNER_EDITION && isChorusTrial(saveRef.current!)} saved={stored}
        again={() => {
          const last=saveRef.current!;
          enter(OWNER_EDITION && isChorusTrial(last) ? chorusTrial(last.seed) : last);
        }}
        leave={() => {
          setShelf(worldShelf());setPhase("gate");setError("");
        }} /> : phase === "gate" ? (
        <>
          {error && <p role="alert" className="absolute inset-x-0 bottom-0 z-50 mx-auto max-w-xl bg-bg p-3 text-sm text-fg">{error}</p>}
          {shelf ? (
            <Gate
              existing={shelf.save}
              onChorus={OWNER_EDITION ? () => {
                setError("");
                enter(chorusTrial(existing?.seed ?? 860304646));
              } : undefined}
              onOpenSky={OWNER_EDITION ? () => {
                setError("");
                enter(visitOpenSky());
              } : undefined}
              onUnderFlight={OWNER_EDITION ? () => {
                setError("");
                enter(visitUnderFlight());
              } : undefined}
              onSpar={OWNER_EDITION ? band => { setError(""); enter(sparring(band)); } : undefined}
              onCorruption={OWNER_EDITION ? () => {
                setError("");
                enter(corruptionTrial());
              } : undefined}
              onVisit={OWNER_EDITION ? () => {
                setError("");
                enter(visitCity(existing?.seed ?? 860304646));
              } : undefined}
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
          onDisconnect={(saved) => {
            setTrip({n:0,inward:false});setStored(saved);setPhase("ejected");
          }}
          onCross={(inward) => {
            if(OWNER_EDITION && (isSparring(saveRef.current!) || isChorusTrial(saveRef.current!) || isUnderFlight(saveRef.current!) || isCorruptionTrial(saveRef.current!))) {setShelf(worldShelf());setPhase("gate");return;}
            setTrip((t) => ({ n: t.n + 1, inward }));
          }} onWorlds={() => {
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

      {!dead && under.omen && (
        <div key={under.omen} role="alert" className="nv-omen" data-omen={under.omen}>
          {under.omen === "olhe" ? "Isso não é um jogador." : <>{flying ? "Saia da mira!" : "Role!"}{desk && !flying && <Key>Shift</Key>}</>}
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

function World({ save, arrival, onCross, onWorlds, onDisconnect }: {
  onDisconnect: (saved:boolean)=>void;
  save: Save;
  /** Chegou agora do outro mundo: a tela abre do escuro em que a travessia terminou. */
  arrival: Arrival;
  onCross: (inward: boolean) => void;
  onWorlds: () => void;
}) {
  const outRef=useRef(onDisconnect);
  outRef.current=onDisconnect;
  const [intrusion,setIntrusion]=useState<"map"|"mochila"|null>(null);
  useEffect(()=>{
    if(!intrusion)return;
    const timer=window.setTimeout(()=>setIntrusion(null),1100);
    return ()=>window.clearTimeout(timer);
  },[intrusion]);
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
  const [learnedMouse, setLearnedMouse] = useState(false);
  const [look] = useState(() => lookFrom((dx, dy) => engineRef.current?.dragLook(dx, dy)));
  const device = useDevice();
  const desk = device === "desk";
  const deskRef = useRef(desk);
  deskRef.current = desk;

  const atStation = (hud?.stations.length ?? 0) > 0 || !!hud?.kiln;
  const dead = useRef(false);
  dead.current = hud?.dead ?? false;

  const openPanel = useCallback((next: Panel, showHunts = false) => {
    setIntrusion(null);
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
        engine.onBag = () => openPanel("mochila");
        engine.onCross = (inward) => crossRef.current(inward);
        engine.onDisconnect = (saved) => outRef.current(saved);
        engine.onIntrusion = which => { gameAudio.ui("open"); setIntrusion(which); };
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

  useEffect(() => onDeviceChange(next => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.letGo();
    engine.mouseControls = next === "desk";
    if (!engine.mouseControls) engine.releaseMouse();
  }), []);

  // A corrida some em voo. O salto continua no mesmo lugar e conserva
  // a pressão do dedo até o piloto soltar ou cancelar o gesto.
  useEffect(() => {
    const engine = engineRef.current;
    if (engine && !desk && hud?.flying) {
      if (hud.build) engine.pressJump(false);
      engine.holdRun = false;
    }
  }, [desk, hud?.flying, hud?.build]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!engineRef.current || fail || birth || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.code!=="Escape" && (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement))return;
      if (panel === "chat" && e.code !== "Escape") return;
      if ((e.code === "Enter" || e.code === "NumpadEnter") && panel==="none" && !sheet && !dead.current && hud?.under?.story?.chat) {
        e.preventDefault();openPanel("chat");return;
      }
      if (e.code === "Tab" && (panel !== "none" || sheet)) return;
      const bag = panel === "mochila" || panel === "fabricar";
      // Na água o C afunda, não abre a bancada.
      if (!bag && e.code === "KeyC" && engineRef.current.diveControl) return;
      if (e.code === "KeyV" && panel === "none" && engineRef.current?.below) {
        engineRef.current.relight();
        return;
      }
      const want = e.code === "Escape" ? (panel === "none" ? "menu" : panel) : PANEL_KEYS[e.code];
      if (!want) return;
      if (want === "visit" && panel === "none" && !sheet && engineRef.current.useNearbyDoor()) {
        e.preventDefault();
        return;
      }
      if (want === "visit" && panel !== "visit" && (panel !== "none" || !engineRef.current?.nearby())) return;
      e.preventDefault();
      // A mochila conhece a aba ativa, que pode ter mudado por clique.
      if (bag && e.code !== "Escape" && (want === "mochila" || want === "fabricar")) return;
      const same = panel === want;
      if (!same && want !== "menu" && (sheet || dead.current)) return;
      if (same) closePanel();
      else openPanel(want);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, sheet, birth, fail, openPanel, closePanel, hud?.under?.story?.chat]);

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
  const compact = engineRef.current?.prefs.compactHud ?? true;
  const canFullscreen = !!shell() || !!document.fullscreenEnabled;
  const warn = !!hud && (!!hud.warning || (!hud.flying && (hud.counter || hud.charge > 0)));
  const showWork = hud?.work && !hud.build && !hud.flying && !(compact && (warn || hud.reaction || hud.banner));
  const showPlace = !compact || hud?.build || !!hud?.flightStats || hud?.boss?.name === "Orvath" || hud?.biome.includes(" · Y ");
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
    <div className="game-lock nv-run absolute inset-0" data-mode={hud?.build ? "build" : "fight"} data-device={desk ? "desk" : "touch"}
      data-compact={compact} data-ultimate={hud?.ultimateForm} data-pad={desk ? undefined : engineRef.current?.prefs.padPosition}>
      <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full touch-none ${hud?.turning ? "nv-turning" : ""}`} />
      <div ref={floatRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
      <div className={`pointer-events-none absolute inset-0 ${vignette} ${hud && hud.hurt > 0 ? "hurt-flash" : ""}`} />

      <div className="hud-scrim pointer-events-none absolute inset-x-0 top-0 h-36" />

      <header className="safe-t pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-3 pt-3">
        <div className="nv-location min-w-0 flex-1">
          {showPlace && <p className="nv-region">
            {hud?.flightStats && !hud.build ? <FlightReadout stats={hud.flightStats} /> : <>{hud?.biome ?? "…"}<span>{hud?.build ? "Construção" : hud?.cls}</span></>}
          </p>}
          {hud?.flightStats?.other ? (
            <div className="nv-course">
              {hud.flightStats.eta && <><i aria-hidden />Em rota · {Math.floor(hud.flightStats.eta / 60)}min {String(hud.flightStats.eta % 60).padStart(2, "0")}s</>}
              <span>{hud.flightStats.other}</span>
            </div>
          ) : (!compact || hud?.boss?.name === "Orvath") && <p className="nv-zone">{hud?.boss?.name==="Orvath" ? (desk ? "C mergulha · Espaço sobe" : "↓ Mergulhar · ↑ Subir") : hud?.flying && !hud.build ? hud.biome : hud?.zone || (SITES.find((s) => s.name === hud?.biome)?.line ?? biome?.line ?? "Abrindo o mundo")}</p>}
          {hud && (!desk || hud.build) && (compact ? <CompactVitals hud={hud} touch={!desk}/> : <Vitals hud={hud}/>)}
          {hud && !hud.build && !hud.flying && hud.mech.max > 0 && (
            <p className="nv-class-meter mt-1.5 flex items-center gap-1.5 text-xs text-fg/90">
              {hud.mech.name}
              <span className="flex gap-1" aria-label={`${hud.mech.now} de ${hud.mech.max}`}>
                {Array.from({ length: hud.mech.max }, (_, i) => (
                  <span key={i} className="size-2 rotate-45 border" style={{ borderColor: hud.hue, background: i < hud.mech.now ? hud.hue : "transparent" }} />
                ))}
              </span>
            </p>
          )}
          {compact && !hud?.dead && hud?.zone?.startsWith("Piso ativo") && <p className="nv-buff mt-1 text-xs">{hud.zone}</p>}
          {hud?.buff && <p className="nv-buff mt-1 text-xs text-accent">{hud.buff}</p>}
          {compact && hud?.ail && !hud.dead && <p className="nv-buff mt-1 text-xs text-accent">{hud.ail}</p>}
          {hud && !showPlace && <p key={hud.biome} className="nv-arrival" data-busy={!!hud.target || !!hud.boss}>{hud.biome}</p>}
        </div>
        <div className="nv-nav flex flex-col items-end gap-2 [&_button]:pointer-events-auto [@media(max-height:440px)]:flex-row-reverse [@media(max-height:440px)]:items-start">
          <button type="button" hidden={!desk && hud?.build} aria-label="Abrir o mapa" aria-keyshortcuts="N"
            title={desk ? "Mapa (N)" : "Mapa"} onClick={() => openPanel("map")}>
            <canvas ref={mapRef} width={168} height={168} className="h-16 w-16 rounded-lg border border-line sm:h-28 sm:w-28" />
          </button>
          {compact ? (
            <div className="nv-shortcuts">
              {hud?.boss?.name !== "Orvath" && <>
                <Shortcut icon={Backpack} label="Mochila" hotkey="E" desk={desk} onClick={() => openPanel("mochila")} />
                {desk && !engineRef.current?.diveControl &&
                  <Shortcut icon={Anvil} label="Fabricar" hotkey="C" desk onClick={() => openPanel("fabricar")} />}
                {!hud?.flightStats?.range && <Shortcut icon={hud?.build ? Swords : Hammer} label={hud?.build ? "Sair da construção" : "Construir"}
                  hotkey="B" desk={desk} active={hud?.build} onClick={() => engineRef.current?.requestBuild()}/>}
              </>}
              <Shortcut icon={MenuIcon} label="Menu" hotkey="M" desk={desk} onClick={() => openPanel("menu")}/>
            </div>
          ) : desk ? (
            <div className="flex gap-1.5">
              {hud?.boss?.name !== "Orvath" && <>{!hud?.flightStats?.range && <DeskChip k={hud?.build ? "B" : "Clique na roda"} on={hud?.build} onClick={() => engineRef.current?.requestBuild()}>
                {hud?.build ? "Combate" : "Construir"}
              </DeskChip>}
              <DeskChip k="E" onClick={() => openPanel("mochila")}>
                Mochila
              </DeskChip>
              {!engineRef.current?.diveControl && <DeskChip k="C" onClick={() => openPanel("fabricar")}>
                Fabricar
              </DeskChip>}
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
          {!compact && desk && held && !hud?.build && !hud?.boss && <span className="rounded-md bg-bg/75 px-2 py-1 text-xs text-fg">Segure a roda do mouse para soltar o cursor</span>}
        </div>
      </header>

      {panel === "visit" && engineRef.current && <VisitPanel engine={engineRef.current} onClose={closePanel} />}
      {panel === "none" && !sheet && !birth && hud?.door && !hud.build && (
        <button type="button" onClick={() => engineRef.current?.useNearbyDoor()}
          data-station={atStation} className={"nv-use absolute left-1/2 z-20 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-lg border border-[#ac9269] bg-bg/95 px-3 py-2 text-sm font-semibold whitespace-nowrap text-fg shadow-lg " +
            (atStation ? "bottom-[19rem] sm:bottom-56" : "bottom-60 sm:bottom-40")}>
          <DoorOpen className="size-5 text-[#ffd28f]" />{hud.door} porta
          {desk && <kbd className="rounded border border-line bg-[#332a20] px-2 py-0.5 font-sans text-xs">V</kbd>}
        </button>
      )}
      {panel === "none" && !sheet && !birth && hud?.contact && !hud.door && !hud.build && !(hud.stormLift && hud.toast) && (
        <VisitPrompt id={hud.contact} station={atStation} desk={desk} onOpen={() => openPanel("visit")} />
      )}
      {panel === "map" && engineRef.current && <WorldMap engine={engineRef.current} onClose={closePanel} />}

      {hud?.boss ? <BossBar boss={hud.boss} desk={desk} /> : hud?.target && <TargetBar target={hud.target} desk={desk} />}
      {hud && panel==="none" && !hud.dead && !sheet && !birth && (
        <>
          {hud.reaction && <BorealPrompt reaction={hud.reaction} touch={!desk} onPress={() => engineRef.current?.reactEclipse()} />}
          {hud.refuge && !hud.build && !compact && <button type="button" onClick={()=>openPanel("menu", true)} className="hunt-button absolute bottom-48 left-3 z-20 rounded-lg border border-[#bc945f] bg-bg/90 px-3 py-2 text-sm text-[#ffd28f] sm:bottom-32">Caçadas</button>}
          {!!hud.hunt && <button type="button" className="hunt-button absolute bottom-48 left-3 z-20 rounded-lg border border-line bg-bg/90 px-3 py-2 text-sm text-fg sm:bottom-32" onClick={()=>engineRef.current?.leaveHunt()}>Sair · {hud.hunt}</button>}
          {warn && !(compact && (hud.reaction || hud.banner)) && <div className={`nv-warning pointer-events-none absolute top-[13.5rem] left-1/2 z-10 w-max max-w-[94%] -translate-x-1/2 rounded-lg border px-3 py-1.5 text-center text-xs font-semibold sm:top-24 ${hud.flash?"border-white bg-amber-200 text-black":"border-line bg-bg/90 text-[#ffd28f]"}`}>
            {[hud.warning, hud.flying ? "" : hud.counter ? "Estocar!" : hud.charge > 0 ? `Pesado ${Math.round(hud.charge*100)}%` : ""].filter(Boolean).join(" · ")}
          </div>}
        </>
      )}
      {hud?.banner && <BannerView banner={hud.banner} />}
      {!compact && hud?.ail && !hud.dead && <p className="pointer-events-none absolute top-52 left-3 text-xs font-semibold text-accent sm:top-28">{hud.ail}</p>}

      {hud?.toast && !hud.build && !(compact && (warn || hud.reaction || hud.banner || showWork || hud.toast === hud.biome)) && (
        <p className="nv-feedback pointer-events-none absolute top-64 left-1/2 max-w-xs -translate-x-1/2 rounded-lg bg-bg/90 px-3 py-2 text-center text-sm text-fg">
          {hud.toast}
        </p>
      )}

      {hud && !hud.dead && !hud.build && panel === "none" && atStation && (
        <button
          type="button"
          onClick={() => openPanel("fabricar")}
          className="nv-station absolute bottom-60 left-1/2 z-20 flex h-12 -translate-x-1/2 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-bg sm:bottom-40"
        >
          <Anvil className="size-5" />
          Fabricar
          {desk && <Key>C</Key>}
        </button>
      )}

      {showWork && hud?.work && (
        <div className="nv-work pointer-events-none absolute top-40 left-3 w-44 rounded-lg bg-bg/85 px-3 py-2 sm:top-20 sm:left-1/2 sm:-translate-x-1/2">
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
      {hud?.perf && panel === "none" && <p className={`pointer-events-none absolute bottom-1 z-10 rounded bg-bg/75 px-2 py-0.5 text-[0.6875rem] text-fg tabular-nums ${desk ? "right-2" : "left-1/2 -translate-x-1/2"}`}>{hud.perf}</p>}

      {compact && desk && !learnedMouse && panel === "none" && !sheet && !birth && hud && !hud.dead && !hud.build && !hud.boss && (
        <div className="nv-pointer-hint" onAnimationEnd={() => setLearnedMouse(true)}>
          <Mouse size={15} aria-hidden/>{held ? "Segure a roda para soltar o cursor" : "Clique no cenário para controlar a câmera"}
        </div>
      )}
      {desk && panel === "none" && !sheet && !birth && hud && !hud.dead && engineRef.current &&
        <DeskHud hud={hud} held={held} engine={engineRef.current} icons={doms.map(iconOf)} />}

      {!desk && panel === "none" && !sheet && !birth && !hud?.dead && (
      <div className="touch-bar safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <div className="relative h-44" {...look}>
          {engineRef.current && <DirectionPad key={hud?.build ? "build" : "fight"} engine={engineRef.current}
            flying={!!hud?.flying} canFly={!!hud?.canFly && !hud.swim && hud.ultimateForm !== "pistoleiro"}
            build={!!hud?.build} steady={!!hud?.precisionStep} />}

          {hud?.build ? (
            engineRef.current && <TouchBuilder hud={hud} engine={engineRef.current} />
          ) : <div className="nv-touch-actions">
          {/* O gatilho mantém a posição do ataque durante a decolagem e o pouso. */}
          <Pad x={46} y={46} size={68}>
            <button
              type="button"
              aria-label={hud?.flying && hud.classFlight
                ? (hud.ultimateForm === "necromante" ? "Rajadas de fogo" : hud.ultimateForm === "cavaleiroMorte" ? "Rajadas espectrais" : "Cortes de luz")
                : hud?.flying ? "Repetidora de Impacto. Segure para disparar" : hud?.work ? `Colher ${hud.work.name}. Segurar repete` : "Atacar"}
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
              {hud?.flying && hud.classFlight && hud.ultimateForm === "necromante" ? <Flame className="size-7" /> :
                hud?.flying && !hud.classFlight ? <svg width="36" height="36" viewBox="0 0 36 36" fill="currentColor" aria-hidden>
                <path d="M3 22 19 6l4 4L7 26ZM10 28l12-12 3 3-12 12ZM4 14l8-8 2 2-8 8Z"/>
                <path d="m28 1 1 6 6 2-6 2-2 6-1-6-6-2 6-2Z"/>
              </svg> : hud?.work && isDeveloper(save.soul) ? <Hand className="size-7" /> : hud?.work?.tool === "picareta" ? (
                <Pickaxe className="size-7" />
              ) : hud?.work ? (
                <Axe className="size-7" />
              ) : (
                <Sword className="size-7" />
              )}
            </button>
          </Pad>
          {!hud?.flying && <>
          {!hud?.swim && <Pad x={44} y={242} size={48}>
            <button type="button" aria-label="Defender. Toque no instante do corte para aparar"
              aria-pressed={!!hud?.duel?.guard}
              {...hold(()=>engineRef.current?.pressGuard(true),()=>engineRef.current?.pressGuard(false))}
              className="nv-parry flex size-full touch-none items-center justify-center rounded-full border border-line bg-bg/85 text-fg active:scale-95">
              <Shield className="size-6"/>
            </button>
          </Pad>}
          <Pad x={129} y={42} size={50}>
            <button
              type="button"
              aria-label={hud?.swim ? "Mergulhar. Um toque dá um arranco" : hud?.ultimateForm === "pistoleiro" ? "Avanço do Eclipse" : "Rolar. Segurar corre"}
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
          </>}
          <Pad x={180} y={52} size={46}>
            <button
              type="button"
              aria-label={hud?.flying ? "Subir" : hud?.swim ? "Subir. Na superfície, saltar" : hud?.canFly ? "Pular. Toque duas vezes para voar" : "Pular"}
              {...hold(
                () => engineRef.current?.pressJump(true),
                () => engineRef.current?.pressJump(false),
              )}
              className="flex size-full touch-none items-center justify-center rounded-full border border-line bg-bg/85 text-fg active:scale-95"
            >
              <ArrowUp className="size-5" />
            </button>
          </Pad>
          <Pad x={44} y={hud?.flying ? 129 : 186} size={46}>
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
          {hud?.food && !hud.build && !hud.flying && (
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
          {!hud?.flying && SLOTS.map((slot, i) => (
            <Pad key={i} {...slot}>
              <SkillButton slot={i} dom={doms[i]} skill={hud?.skills[i]} color={hud?.hue} onPress={() => engineRef.current?.requestSkill(i)} />
            </Pad>
          ))}
          </div>}
        </div>
      </div>
      )}

      {!desk && hud?.build && panel === "none" && !sheet && !birth && !hud.dead && engineRef.current &&
        <BlockBar hud={hud} engine={engineRef.current} touch />}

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

      {intrusion && panel==="none" && engineRef.current && !hud?.turning && !hud?.dead && (
        <div inert className="co-shift" aria-hidden>
          {intrusion==="mochila" ? <BagPanel engine={engineRef.current} onClose={()=>setIntrusion(null)}/> :
            <WorldMap engine={engineRef.current} onClose={()=>setIntrusion(null)}/>}
        </div>
      )}
      {hud?.under && !hud.turning && (panel==="none" || panel==="chat") && !sheet && !birth && !hud.dead &&
        <ChorusHud under={hud.under} desk={desk} writing={panel==="chat"} open={()=>openPanel("chat")}
          send={(s)=>{engineRef.current?.replyUnder(s);closePanel();}} close={closePanel}/>}
      {hud?.under && !hud.turning && panel === "none" && !sheet && !birth && (
        <UnderHud under={hud.under} flying={!!hud.flying} dead={hud.dead} desk={desk} onRelight={() => engineRef.current?.relight()} />
      )}
      {(hud?.turning || arrival) && <Crossing leaving={!!hud?.turning} down={hud?.turning ? hud.inward : arrival === "down"} ready={!!hud} />}

      {panel === "menu" && (
        <Menu
          fullscreen={compact && canFullscreen ? { full, toggle: toggleFull } : undefined}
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
  { x: 162, y: 118, size: 52 },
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
  if (dom.acts[0]?.k.startsWith("legend:")) return Sparkles;
  const order: ActKind[] = ["form", "dice", "guard", "tether", "corpse", "cage", "meteor", "familiar", "wall", "vortex", "bubble", "lure", "whirl", "flurry", "grab", "mark", "orbit", "trap", "breath", "ray", "leech", "spiral", "clash", "wave", "zip", "charm", "shove", "bloom", "toss", "haste", "freeze", "rewind", "summon", "command", "rain", "chain", "execute", "pillar", "shield", "pull", "leap", "dash", "blink", "vanish", "beam", "bolt", "spikes", "zone", "heal", "nova", "cut", "buff"];
  const k = order.find((o) => dom.acts.some((a) => a.k === o)) ?? "cut";
  return ICONS[k] ?? Sparkles;
}

function Shortcut({ icon: Icon, label, hotkey, desk, active, onClick }: {
  icon: LucideIcon; label: string; hotkey: string; desk: boolean; active?: boolean; onClick: () => void;
}) {
  return <button type="button" aria-label={label} aria-keyshortcuts={hotkey} data-active={active}
    title={desk ? label + " (" + hotkey + ")" : label} onClick={onClick}>
    <Icon size={19} aria-hidden/>{desk && <kbd>{hotkey}</kbd>}
  </button>;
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
 * direcional o celular não gera `click` para o segundo dedo, então `onClick` falha.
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
 * Arrastar um botão de ação também gira a câmera. No direcional cada dedo
 * controla apenas o movimento, mesmo durante uma diagonal com dois dedos.
 */
function lookFrom(turn: (dx: number, dy: number) => void) {
  const fingers = new Map<number, { x: number; y: number; moved: number }>();
  const drop = (e: PointerEvent) => void fingers.delete(e.pointerId);
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      if (e.pointerType === "mouse" || (e.target as Element).closest("[data-stick]")) return;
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
  const Icon = action === "Fechar" || (action === "Abrir" && hud.excavation?.name === "Porta de madeira")
    ? DoorOpen : bucket ? Droplets : action === "Abrir" ? Anvil : action === "Subir" ? ChevronsRight :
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
    {!hud.flying && <div className="nv-build-move">
      <button type="button" aria-label={hud.swim ? "Nadar" : hud.canFly ? "Pular. Toque duas vezes para voar" : "Pular"}
        {...hold(() => engine.pressJump(true), () => engine.pressJump(false))}>
        <ArrowUp size={23}/>
      </button>
      {hud.swim && <button type="button" aria-label="Mergulhar"
        {...hold(() => { engine.holdRun = true; }, () => { engine.holdRun = false; })}>
        <ArrowDown size={23} />
      </button>}
    </div>}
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
        <span data-paid={paid && !again} className={`nv-cost pointer-events-none absolute -bottom-1 whitespace-nowrap rounded-full bg-bg px-1.5 text-[0.6875rem] leading-tight tabular-nums ${paid ? "text-fg" : "text-danger"}`}>{again ? "de novo" : skill.cost}</span>
      )}
      {ult && <Sparkles className="pointer-events-none absolute top-0.5 right-0.5 size-3 text-accent" />}
    </button>
  );
}

function FlightReadout({ stats }: { stats: NonNullable<HudSnap["flightStats"]> }) {
  return <>
    <span role="meter" className="nv-flight-stage" aria-label="Aceleração"
      aria-valuenow={stats.stage} aria-valuemin={0} aria-valuemax={3}>
      {[1, 2, 3].map(n => <i key={n} data-on={stats.stage >= n}/>)}
    </span>
    {stats.state}<span className="nv-flight-readout">{stats.range ?? "Y " + stats.y} · {stats.speed} m/s</span>
  </>;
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
            ? "WASD movimenta o personagem. Ataques, pulos e esquivas gastam fôlego. Shift com direção rola. Segure para correr. O botão direito trava a mira. Segure T para bloquear ou aperte antes do corte para aparar com escudo leve ou médio."
            : "Segure uma seta à esquerda para andar. Deslize entre duas setas ou pressione ambas para andar na diagonal. Arraste o cenário para olhar em volta. Toque em Rolar para esquivar. Com asas, dois toques para frente fazem você decolar. Segure o botão de rolar enquanto avança para correr. Ataques e esquivas gastam fôlego. Segure o escudo para bloquear ou toque antes do corte para aparar com um escudo leve ou médio. Use a mira para travar no alvo e deslize para trocar."}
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

function Instructions({ compact, label, children }: { compact?: boolean; label: string; children: ReactNode }) {
  return compact ? <details className="nv-notes">
    <summary>{label}</summary>
    <div>{children}</div>
  </details> : <>{children}</>;
}

function Menu({
  fullscreen, huntFirst, save, engine,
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
  fullscreen?: { full: boolean; toggle: () => void };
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
            <h2>{OWNER_EDITION && isDeveloper(save.soul) ? DEV_NAME + " · Desenvolvedor" : cls.name} <small> Nv. {save.level}</small></h2>
            {hud?.clockLabel && <p className="mt-1 text-sm text-muted">{hud.clockLabel}</p>}
          </div>
          <span className="flex items-center gap-2">
            {fullscreen && <button type="button" className="nv-icon" onClick={fullscreen.toggle}
              aria-label={fullscreen.full ? "Sair da tela cheia" : "Tela cheia"} title={fullscreen.full ? "Sair da tela cheia" : "Tela cheia"}>
              {fullscreen.full ? <Minimize2 /> : <Maximize2 />}
            </button>}
            <button type="button" className="nv-icon" aria-label="Fechar" onClick={onClose}><X /></button>
          </span>
        </header>
        <div className="nv-tabs" role="group" aria-label="Menu de pausa">
          {pages.map(([id, name, Icon]) => <button type="button" key={id} title={name} aria-label={name}
            aria-pressed={page === id} onClick={() => setPage(id)}><Icon size={19}/><span>{name}</span></button>)}
        </div>
        <div key={page} className="nv-inner">
        {page === "soul" && <>
        <p className="text-sm text-muted">{race.name} · {save.kills} abates · {save.deaths} quedas</p>
        {hud && prefs?.compactHud && <section className="nv-summary" aria-label="Estado do personagem">
          <Vitals hud={hud}/>
          <p>{hud.weaponName}{hud.weaponLife !== null && " · " + Math.ceil(hud.weaponLife * 100) + "% de durabilidade"}</p>
          {hud.zone && <p>{hud.zone}</p>}
        </section>}
        {OWNER_EDITION && isDeveloper(save.soul) && <>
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
          <p className="text-sm text-muted">O Arco do Vento fica 35 blocos ao norte da fogueira, na altura Y 105. Siga as arraias celestes até as outras ilhas.</p>
        </>}
        {hud?.canFly && <Instructions label="Voo e combate aéreo" compact={prefs?.compactHud}>
          <div className="nv-wing-help"><FlightGuide desk={desk}/></div>
        </Instructions>}
        {hud?.stormLift && <div className="nv-wing-help">
          <p>Suba a céu aberto até Y 134. Mire na cabeça e segure o ataque. A mira trava ao se aproximar. Use o comando de alvo para soltá-la.</p>
          <p>Saia das marcas antes da descarga. Mergulhe abaixo de Y 112 para fugir.</p>
        </div>}
        {OWNER_EDITION && isEclipseTrial(save) && engine && !hud?.under && <section className="nv-building-options">
          <h3>Lago do Eclipse · Treino</h3>
          <button type="button" className="nv-line" disabled={!!hud?.hunt || hud?.dead}
            onClick={() => {engine.restartEclipse(); onClose();}}>Reiniciar batalha</button>
          <p className="text-sm text-muted">Sessão temporária, sem recompensas. Desvie da mordida, mergulhe sob a onda e suba no redemoinho.</p>
        </section>}
        {save.boreal && <Instructions label="Lago do Eclipse" compact={prefs?.compactHud && hud?.boss?.name !== "Orvath"}>
        <div className="nv-wing-help">
          <p>Na lua nova, siga as placas de gelo até o centro do Lago do Eclipse. Cada arma lança um arpão de luz durante a luta.</p>
          <p>Quando surgir o círculo, toque nele ou pressione J. Fincar o arpão detém a mordida. Romper o vórtice leva você à tona. Acerte a faixa dourada para prolongar o dano ×4.</p>
          <p>{desk ? "Segure C para mergulhar e Espaço para subir. Pressione R para alternar a mira." : "Segure ↓ para mergulhar e ↑ para subir. Toque na mira para soltá-la."} Cruze a onda por baixo para causar quatro vezes mais dano.</p>
          {!!save.eclipse?.wins && <p>Vitórias sobre Orvath · {save.eclipse.wins}</p>}
        </div>
        </Instructions>}
        {!!save.dragonKills && <p className="text-sm text-muted">Vitórias sobre Canglong · {save.dragonKills}</p>}
        {OWNER_EDITION && isChorusTrial(save) && engine && <section className="nv-building-options">
          <h3>Ensaio de O Coro</h3>
          <p>Escolha uma cena. As esperas são curtas e o ensaio não altera a sua campanha.</p>
          {hud?.under?.story?.hp===undefined && <div className="co-jump">
            {([["guest","Visitante"],["friend","Convite"],["voice","Socorro"],["haunt","Interferência"],["chorus","Aparição"]] as const).map(([id,label])=>
              <button type="button" className="nv-line" key={id} onClick={()=>{onClose();engine.skipChorus(id);}}>{label}</button>)}
          </div>}
          <p>{desk?"Use Enter para responder e aperte Espaço duas vezes para voar.":"Toque em Responder para escrever. Toque duas vezes em subir para voar."} Em voo, segure o ataque para atirar.</p>
          <p>Os feitiços deixam pelo menos 1 de vida no ensaio. Se seguir um visitante ou encostar no Coro, você morre.</p>
        </section>}
        {OWNER_EDITION && isSparring(save) && engine && <section className="nv-building-options">
          <h3>Duelo de treino</h3>
          <p>Use a mochila para trocar o peso do equipamento. Acerte durante a recuperação do adversário.</p>
          <button type="button" onClick={()=>{engine.resetSparring();onClose();}}>Reiniciar duelo</button>
        </section>}
        {OWNER_EDITION && isCorruptionTrial(save) && engine && <section className="nv-building-options">
          <h3>Treino do Mundo Invertido</h3>
          <button type="button" className="nv-line" onClick={() => {engine.restartCorruption(); onClose();}}>Reiniciar encontro</button>
          <p className="text-sm text-muted">Aproxime-se a pé e siga a criatura até a segunda construção. Role quando ele abrir os braços. A campanha fica intacta.</p>
        </section>}
        {OWNER_EDITION && !isCorruptionTrial(save) && !isChorusTrial(save) && isDeveloper(save.soul) && engine && !hud?.hunt && <section className="flex flex-col gap-2">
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
          <LogOut className="size-4" /> {!OWNER_EDITION ? "Salvar e voltar aos mundos" : isSparring(save) || isCorruptionTrial(save) ? "Sair do treino sem salvar" : isChorusTrial(save) ? "Sair do ensaio" : isCityVisit(save) || isUnderFlight(save) ? "Sair da visita sem salvar" : isEclipseTrial(save) ? "Sair do treino" : "Salvar e voltar aos mundos"}
        </button>
        {failed && <p role="alert" className="text-sm text-[#ff957a]">Falha ao salvar. A partida continua aberta. Verifique o espaço e o acesso ao armazenamento deste aparelho.</p>}


        <Instructions label="Classe e raça" compact={prefs?.compactHud}>
        <section>
          {!prefs?.compactHud && <h3 className="text-sm font-semibold text-fg">Mecânica</h3>}
          <p className="mt-1 text-sm leading-snug text-muted">
            <b className="text-fg">{cls.mech.name}.</b> {cls.mech.text}
          </p>
          <p className="mt-1 text-sm leading-snug text-muted">
            <b className="text-fg">{race.trait.name}.</b> {race.trait.text}
          </p>
        </section>
        </Instructions>
        <Instructions label="Dons e custos" compact={prefs?.compactHud}>
        <section>
          {!prefs?.compactHud && <h3 className="text-sm font-semibold text-fg">Dons</h3>}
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
                    {hud?.skills[i] && ` · ${hud.skills[i].cost} ${hud.res.name.toLowerCase()}`}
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
        </Instructions>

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
          {OWNER_EDITION && hud?.refuge && save.victories?.includes("sagrado") && <button className="mb-3 rounded-lg bg-accent p-3 font-semibold text-bg" onClick={()=>onHunt("sagrado","training")}>{save.bell?"Treinar com o Sacristão":"Instalar Badalo e treinar"}</button>}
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
