import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import {
  ArrowUp,
  Maximize2,
  Minimize2,
  RotateCw,
  BookOpen,
  Hammer,
  Mountain,
  RotateCcw,
  Sparkles,
  Sword,
  Swords,
  Trees,
  X,
} from "lucide-react";
import {
  BIOMES,
  BLOCKS,
  MONSTER_KINDS,
  MONSTERS,
  RANK_COLOR,
  raceById,
  rollSoul,
  skillById,
  type HudSnap,
} from "@/game/content";
import { NascenteEngine } from "@/game/engine";
import { freshSave, loadSave, type Save } from "@/game/save";
import { SPAWN_X, SPAWN_Z } from "@/game/world";

type Phase = "gate" | "world";

export function NascenteApp() {
  const [phase, setPhase] = useState<Phase>("gate");
  const [existing, setExisting] = useState<Save | null>(null);
  const saveRef = useRef<Save | null>(null);

  useEffect(() => {
    setExisting(loadSave());
  }, []);

  function enter(save: Save) {
    saveRef.current = save;
    setPhase("world");
  }

  function bornFresh() {
    const soul = rollSoul();
    enter(freshSave(Math.floor(Math.random() * 1_000_000_000), soul, SPAWN_X, 6, SPAWN_Z));
  }

  function bornAgain() {
    const prev = loadSave();
    const soul = rollSoul();
    if (!prev) {
      enter(freshSave(Math.floor(Math.random() * 1_000_000_000), soul, SPAWN_X, 6, SPAWN_Z));
      return;
    }
    prev.soul = soul;
    prev.level = 1;
    prev.xp = 0;
    prev.hp = 9999;
    prev.x = SPAWN_X;
    prev.y = 6;
    prev.z = SPAWN_Z;
    prev.yaw = 0;
    prev.cam = 0;
    enter(prev);
  }

  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg text-fg">
      {phase === "gate" ? (
        <Gate existing={existing} onBorn={bornFresh} onContinue={() => existing && enter(existing)} onAgain={bornAgain} />
      ) : (
        <World save={saveRef.current!} />
      )}
    </div>
  );
}

function Gate({
  existing,
  onBorn,
  onContinue,
  onAgain,
}: {
  existing: Save | null;
  onBorn: () => void;
  onContinue: () => void;
  onAgain: () => void;
}) {
  const race = existing ? raceById(existing.soul.race).name : null;
  return (
    <main className="safe-t safe-b flex min-h-full flex-col px-5 pt-6 pb-4">
      <div>
        <p className="text-xs font-medium tracking-widest text-accent uppercase">Mundo aberto</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-medium text-fg">Nascente</h1>
        <p className="mt-3 max-w-sm text-base leading-relaxed text-muted">
          Você nasce com uma raça e três dons. Um deles é a ult. Ninguém recebe a mesma alma.
        </p>
      </div>

      <div className="sticky bottom-3 z-10 mt-5 flex flex-col gap-2 bg-bg/95 py-2">
        {existing ? (
          <>
            <button
              type="button"
              onClick={onContinue}
              className="h-14 rounded-lg bg-accent px-5 text-base font-semibold text-bg"
            >
              Continuar
              <span className="mt-0.5 block text-xs font-medium opacity-80">
                {race} · nível {existing.level}
              </span>
            </button>
            <button
              type="button"
              onClick={onAgain}
              className="h-12 rounded-lg border border-line px-5 text-sm font-medium text-fg"
            >
              Nova alma no mesmo mundo
            </button>
          </>
        ) : (
          <button type="button" onClick={onBorn} className="h-14 w-full rounded-lg bg-accent px-5 text-lg font-semibold text-bg">
            Entrar no mundo
          </button>
        )}
      </div>

      <ul className="mt-2 flex flex-col gap-3">
        <Fact icon={<Trees className="size-5" />} title="Sete biomas" text="Floresta, pântano, deserto, gelo, trevas, sagrado e vulcão." />
        <Fact icon={<Swords className="size-5" />} title="Ranks até SSS+" text="Matar aventureiros deixa a cria mais forte — ou a promove na hora." />
        <Fact icon={<Mountain className="size-5" />} title="Cavar e erguer" text="A luta é de perto. O martelo, lá em cima, é só para o chão." />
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

function World({ save }: { save: Save }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NascenteEngine | null>(null);
  const [hud, setHud] = useState<HudSnap | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState<"off" | "open" | "confirm">("off");
  const [full, setFull] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const floats = floatRef.current;
    const map = mapRef.current;
    if (!canvas || !floats || !map) return;
    try {
      const engine = new NascenteEngine(canvas, floats, map, save, setHud);
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setFail(err instanceof Error ? err.message : "Não foi possível abrir o mundo.");
    }
  }, [save]);

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement != null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggleFull() {
    const root = document.documentElement;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void root.requestFullscreen?.().catch(() => undefined);
  }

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
        <div className="min-w-0 flex-1">
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-danger"
              style={{ width: hud ? `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` : "0%" }}
            />
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-accent"
              style={{ width: hud ? `${Math.max(0, Math.min(100, (hud.xp / hud.xpNeed) * 100))}%` : "0%" }}
            />
          </div>
          <div className="mt-1.5 h-1.5 w-4/5 overflow-hidden rounded-full bg-line" role="meter" aria-label="Fôlego" aria-valuenow={Math.round((hud?.stamina ?? 1) * 100)}>
            <div className="h-full bg-stamina transition-[width] duration-100" style={{ width: `${(hud?.stamina ?? 1) * 100}%` }} />
          </div>
          <p className="mt-2 truncate font-display text-lg leading-none text-fg">
            {hud?.biome ?? "…"}
            <span className="ml-2 font-sans text-xs text-muted">nv {hud?.level ?? 1}</span>
          </p>
          <p className="truncate text-xs text-fg/80">{biome?.line ?? "Abrindo o mundo"}</p>
          {hud?.buff && <p className="mt-1 text-xs text-accent">{hud.buff}</p>}
        </div>
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <canvas ref={mapRef} width={112} height={112} className="h-16 w-16 rounded-lg border border-line sm:h-24 sm:w-24" />
          <div className="pointer-events-auto flex gap-2">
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
              onClick={() => {
                if (engineRef.current) engineRef.current.paused = true;
                setMenu("open");
              }}
              className="flex size-11 items-center justify-center rounded-lg border border-line bg-bg text-fg"
            >
              <BookOpen className="size-5" />
            </button>
          </div>
          {hud?.build && (
            <button
              type="button"
              aria-label="Quebrar"
              onClick={() => engineRef.current?.requestBreak()}
              className="h-10 rounded-lg border border-line bg-bg px-3 text-xs text-fg"
            >
              Tirar bloco
            </button>
          )}
        </div>
      </header>

      {hud?.target && (
        <div className="pointer-events-none absolute top-28 left-1/2 w-44 -translate-x-1/2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-semibold text-fg">{hud.target.name}</p>
            <p className="font-display text-sm" style={{ color: RANK_COLOR[hud.target.rank] }}>
              {hud.target.rank}
            </p>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full"
              style={{
                width: `${Math.max(0, (hud.target.hp / hud.target.max) * 100)}%`,
                background: RANK_COLOR[hud.target.rank],
              }}
            />
          </div>
        </div>
      )}

      {hud?.toast && (
        <p className="pointer-events-none absolute top-44 left-1/2 max-w-xs -translate-x-1/2 rounded-lg bg-bg/90 px-3 py-2 text-center text-sm text-fg">
          {hud.toast}
        </p>
      )}

      <div className="safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <div className="relative h-44">
          <Stick
            onChange={(x, y) => {
              const engine = engineRef.current;
              if (!engine) return;
              engine.stick.x = x;
              engine.stick.y = y;
            }}
            onRoll={(x, y) => engineRef.current?.requestDodge(x, y)}
          />

          <div className="pointer-events-auto absolute right-3 bottom-3 flex items-end gap-4">
            <div className="flex flex-col gap-4">
              <button
                type="button"
                aria-label="Rolar"
                {...press(() => engineRef.current?.requestDodge())}
                className="flex size-14 items-center justify-center touch-none rounded-full border border-line bg-bg/85 text-fg active:scale-95"
              >
                <RotateCw className="size-6" />
              </button>
              <button
                type="button"
                aria-label="Pular"
                {...press(() => engineRef.current?.requestJump())}
                className="flex size-12 items-center justify-center touch-none rounded-full border border-line bg-bg/85 text-fg active:scale-95"
              >
                <ArrowUp className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
            <SkillButton slot="1" skill={hud?.skills[0]} onPress={() => engineRef.current?.requestSkill(0)} />
            <SkillButton slot="ult" skill={hud?.skills[2]} ult onPress={() => engineRef.current?.requestSkill(2)} />
            <SkillButton slot="2" skill={hud?.skills[1]} onPress={() => engineRef.current?.requestSkill(1)} />
            <button
              type="button"
              aria-label={hud?.build ? "Colocar bloco" : "Atacar"}
              {...press(() => {
                engineRef.current?.unlock();
                if (hud?.build) engineRef.current?.requestPlace();
                else engineRef.current?.requestAttack();
              })}
              className="flex size-16 items-center justify-center touch-none rounded-full bg-accent text-bg active:scale-95"
            >
              {hud?.build ? <Hammer className="size-7" /> : <Sword className="size-7" />}
            </button>
            </div>
          </div>
        </div>
      </div>

      {hud?.build && (
        <div className="absolute top-36 right-2 left-2 flex gap-1 overflow-x-auto">
          {BLOCKS.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => engineRef.current?.selectBlock(i)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-lg border px-2 text-xs ${
                hud.block === i ? "border-accent text-fg" : "border-line text-muted"
              } bg-bg`}
            >
              <span className="size-3 rounded-sm" style={{ background: `#${b.color.toString(16).padStart(6, "0")}` }} />
              {b.name}
              <span>{hud.bag[i] ?? 0}</span>
            </button>
          ))}
        </div>
      )}

      <p className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 text-xs text-muted lg:block">
        WASD anda na câmera · toque duplo no manche rola na direção · Shift rola · Q/E gira · 1 2 3 dons · F golpe · espaço pula
      </p>

      {sheet && <SoulSheet save={save} onClose={() => setSheet(false)} />}

      {hud?.dead && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/70 px-6">
          <div className="max-w-sm text-center">
            <p className="font-display text-3xl text-fg">Caiu</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{hud.deadText}</p>
            <p className="mt-3 text-xs text-accent">O sangue dessa cria subiu. Ela pode voltar mais alta.</p>
          </div>
        </div>
      )}

      {menu !== "off" && (
        <Menu
          save={save}
          confirm={menu === "confirm"}
          onClose={() => {
            if (engineRef.current) engineRef.current.paused = false;
            setMenu("off");
          }}
          onAsk={() => setMenu("confirm")}
          onReborn={() => {
            const soul = rollSoul();
            engineRef.current?.reborn(soul);
            if (engineRef.current) engineRef.current.paused = false;
            setMenu("off");
            setSheet(true);
          }}
        />
      )}
    </div>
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

function SkillButton({
  skill,
  slot,
  ult,
  onPress,
}: {
  skill: HudSnap["skills"][number] | undefined;
  slot: "1" | "2" | "ult";
  ult?: boolean;
  onPress: () => void;
}) {
  const ready = !skill || skill.cd <= 0.05;
  const pct = skill && skill.maxCd > 0 ? Math.min(1, skill.cd / skill.maxCd) : 0;
  const short = skill?.name.split(" ")[0] ?? "";
  return (
    <button
      type="button"
      disabled={!skill}
      aria-label={skill ? `${skill.name} ${skill.rank}` : "Dom"}
      {...press(onPress)}
      className={`relative flex size-14 flex-col items-center justify-center touch-none rounded-full border bg-bg/85 px-1 active:scale-95 ${
        ult ? "border-accent" : "border-line"
      } ${ready ? "text-fg" : "text-muted"}`}
    >
      {!ready && (
        <span
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ background: `conic-gradient(rgba(20,18,14,0.72) ${pct * 360}deg, transparent 0)` }}
        />
      )}
      <span className="pointer-events-none font-display text-base leading-none">{slot === "ult" ? "Ult" : slot}</span>
      <span className="pointer-events-none mt-0.5 w-full truncate text-center text-xs leading-none">{short}</span>
      {ult && <Sparkles className="pointer-events-none absolute top-1 right-1 size-3 text-accent" />}
    </button>
  );
}

function Stick({ onChange, onRoll }: { onChange: (x: number, y: number) => void; onRoll: (x: number, y: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const cur = useRef({ x: 0, y: 0 });
  const press = useRef({ id: -1, at: 0 });
  const tap = useRef({ at: 0, x: 0, y: 0 });

  function move(clientX: number, clientY: number) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = r.width * 0.34;
    const len = Math.hypot(dx, dy) || 1;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    const x = dx / max;
    const y = -dy / max;
    cur.current = { x, y };
    setKnob({ x: dx, y: dy });
    onChange(x, y);
  }

  function release() {
    const now = performance.now();
    // Só um toque curto conta como o primeiro do toque duplo.
    tap.current = now - press.current.at < 220 ? { at: now, ...cur.current } : { at: 0, x: 0, y: 0 };
    press.current.id = -1;
    cur.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  }

  return (
    <div
      ref={ref}
      className="pointer-events-auto absolute bottom-2 left-2 size-32 touch-none rounded-full border border-line bg-bg/60"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (press.current.id !== -1) return;
        press.current = { id: e.pointerId, at: performance.now() };
        move(e.clientX, e.clientY);
        if (performance.now() - tap.current.at < 300) {
          const now = cur.current;
          const aim = Math.hypot(now.x, now.y) > 0.35 ? now : tap.current;
          onRoll(aim.x, aim.y);
          tap.current = { at: 0, x: 0, y: 0 };
        }
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* o primeiro toque já vale */
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerId === press.current.id) move(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerId === press.current.id) release();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === press.current.id) release();
      }}
    >
      <span
        className="absolute top-1/2 left-1/2 size-12 rounded-full bg-accent"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

function SoulSheet({ save, onClose }: { save: Save; onClose: () => void }) {
  const race = raceById(save.soul.race);
  return (
    <div className="safe-t absolute inset-0 z-30 flex flex-col bg-bg/90 px-3 pt-4 pb-3">
      <div className="sheet-scroll w-full max-w-md flex-1 self-center overflow-y-auto rounded-lg border border-line bg-bg px-4 py-4">
        <p className="text-xs tracking-widest text-accent uppercase">Sua alma</p>
        <h2 className="mt-1 font-display text-2xl text-fg">{race.name}</h2>
        <p className="mt-1 text-sm leading-snug text-muted">{race.blurb}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {save.soul.skills.map((s) => {
            const def = skillById(s.id);
            return (
              <li key={s.id} className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-sm font-semibold text-fg">
                    {def.name}
                    {def.ult ? " · ult" : ""}
                  </span>
                  <span className="block text-xs leading-snug text-muted">{def.blurb}</span>
                </span>
                <span className="font-display text-lg text-accent">{s.rank}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm leading-snug text-muted">
          O manche anda pra qualquer lado. O corpo vira junto. Arrastar o chão gira a câmera. Rolar gasta fôlego e te deixa intocável por um instante.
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
  confirm,
  onClose,
  onAsk,
  onReborn,
}: {
  save: Save;
  confirm: boolean;
  onClose: () => void;
  onAsk: () => void;
  onReborn: () => void;
}) {
  const race = raceById(save.soul.race);
  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-bg px-4 py-5">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs tracking-widest text-accent uppercase">Nascente</p>
            <h2 className="font-display text-3xl text-fg">{race.name}</h2>
            <p className="text-sm text-muted">
              Nível {save.level} · {save.kills} abates · {save.deaths} quedas
            </p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex size-11 items-center justify-center rounded-lg border border-line">
            <X className="size-5" />
          </button>
        </div>

        <section>
          <h3 className="text-sm font-semibold text-fg">Dons</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {save.soul.skills.map((s) => {
              const def = skillById(s.id);
              return (
                <li key={s.id} className="rounded-lg border border-line px-3 py-2">
                  <p className="text-sm font-semibold text-fg">
                    {def.name} <span className="text-accent">{s.rank}</span>
                    {def.ult ? " · ult" : ""}
                  </p>
                  <p className="text-xs leading-snug text-muted">{def.blurb}</p>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-fg">Sangue do mundo</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Cada queda sua conta. Quanto mais uma cria mata, mais alto ela nasce — e às vezes sobe de rank na hora.
          </p>
          <ul className="mt-2 flex flex-col">
            {MONSTER_KINDS.map((kind, i) => (
              <li key={kind} className="flex items-center justify-between border-b border-line py-1.5 text-sm">
                <span className="text-fg">{MONSTERS[kind].name}</span>
                <span className="text-muted">{bloodWord(save.threat[i] ?? 0)}</span>
              </li>
            ))}
          </ul>
        </section>

        {confirm ? (
          <div className="rounded-lg border border-line px-3 py-3">
            <p className="text-sm text-fg">Renascer zera o nível e troca raça e dons. O mundo e o sangue ficam.</p>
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
      </div>
    </div>
  );
}

function bloodWord(n: number): string {
  if (n <= 0) return "quieto";
  if (n < 4) return "inquieto";
  if (n < 9) return "faminto";
  if (n < 16) return "sanguinário";
  return "lenda viva";
}
