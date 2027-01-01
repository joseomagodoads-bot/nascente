import { Keyboard, Ban, Scan, Pickaxe, Apple, ChevronLeft, ChevronRight, Droplet, Heart, Mouse, Shield, Swords, Wind, type LucideIcon } from "lucide-react";
import type { NascenteEngine } from "@/game/engine";
import "./play-hud.css";
import { CombatReadout, CompactVitals, Experience } from "./compact-hud";
import { DESK_KEYS, BUILD_KEYS, FLIGHT_KEYS } from "@/game/desk-keys";
import { useEffect, useRef, useState } from "react";
import { countOf } from "@/game/gear";
import { BlockIcon } from "@/game/block-icon";
import { BLOCKS, LAVA_BLOCK, WATER_BLOCK, type HudSnap } from "@/game/content";

/** Tecla desenhada, para ler o atalho sem abrir o menu. */
export function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-bg px-1 font-sans text-[0.6875rem] leading-none font-semibold text-fg">
      {children}
    </kbd>
  );
}

/** Identifica o botão pelo próprio desenho, inclusive com o ponteiro preso. */
function MouseHint({ button, children }: { button: "left" | "right" | "wheel"; children: string }) {
  return (
    <span className="nv-click">
      <svg width="15" height="20" viewBox="0 0 22 30" fill="none" aria-hidden="true">
        {button === "left" && <path d="M2 13V10A9 9 0 0 1 10 1V13Z" fill="currentColor" />}
        {button === "right" && <path d="M20 13V10A9 9 0 0 0 12 1V13Z" fill="currentColor" />}
        <rect x="1.8" y="1" width="18.4" height="28" rx="9.2" stroke="#f2eee1" strokeWidth="1.4" />
        <path d="M11 1V13M2 13H20" stroke="#f2eee1" strokeWidth="1.2"/>
        {button === "wheel" ? <path d="m8 7 3-3 3 3m-6 9 3 3 3-3M11 5V18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/> :
          <rect x="8.7" y="4" width="4.6" height="8" rx="2.3" fill="#15212c" stroke="#15212c" />}
      </svg>
      {children}
    </span>
  );
}

function MouseGuide({ hud }: { hud: HudSnap }) {
  const liquid = hud.block === WATER_BLOCK || hud.block === LAVA_BLOCK;
  return (
    <div className="nv-build-help" role="group" aria-label="Controles de construção">
      {!liquid && <MouseHint button="left">Segure para quebrar</MouseHint>}
      <MouseHint button="right">{hud.buildAction === "Subir" ? "Subir um bloco" : hud.buildAction}</MouseHint>
      <MouseHint button="wheel">Trocar bloco</MouseHint>
    </div>
  );
}

/** A mira e o arco ficam sobre o ponto de impacto. Os textos ficam fora da obra. */
export function BuildSight({ hud, engine }: { hud: HudSnap; engine: NascenteEngine }) {
  const progress = hud.digging && hud.excavation?.progress;
  const arms = "M-12 0H-5 M5 0H12 M0 -12V-5 M0 5V12";
  return <svg ref={node => { engine.buildSight = node; }} className="nv-build-sight"
    viewBox="-22 -22 44 44" width="44" height="44" aria-hidden="true" fill="none">
    <g strokeLinecap="round">
      <path d={arms} stroke="#071014" strokeWidth="4.5" />
      <path d={arms} stroke="#fffdf3" strokeWidth="2.25" />
      <circle className="nv-aim-point" r="2" fill="currentColor" stroke="#071014" strokeWidth="1.2" />
      <path className="nv-aim-cross" d="M-3 -3L3 3 M-3 3L3 -3" stroke="#071014" strokeWidth="4.5" />
      <path className="nv-aim-cross" d="M-3 -3L3 3 M-3 3L3 -3" stroke="currentColor" strokeWidth="2.5" />
    </g>
    {!!progress && <g transform="rotate(-90)">
      <circle r="17" stroke="#071014" strokeOpacity=".84" strokeWidth="4" />
      <circle r="17" pathLength="1" stroke="#ffc25e" strokeWidth="2.5" strokeLinecap="round"
        strokeDasharray={Math.min(1, progress) + " 1"} />
    </g>}
  </svg>;
}

export function BuildTarget({ hud }: { hud: HudSnap }) {
  const target = hud.excavation;
  const working = hud.digging && target && !hud.denied;
  const notice = !working && (hud.toast || hud.denied);
  if (!target && !notice) return null;
  const Icon = notice && hud.denied && !hud.toast ? Ban : working ? Pickaxe : Scan;
  const extra = working || hud.buildAction === "Encher" || hud.buildAction === "Despejar" ||
    target?.name.startsWith("Trigo") || hud.buildAction === "Plantar";
  return <div className="nv-build-target" data-blocked={!!hud.denied && !hud.toast}>
    <Icon size={16} aria-hidden="true"/>
    {notice ? <span>{notice}</span> : target && <div>
      <strong>{target.name}</strong>
      {extra && <span>{target.tool}</span>}
      {working && <progress aria-label="Escavação" max={1} value={target.progress}/>}
    </div>}
  </div>;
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

const percentage = (n: number, max: number) => Math.max(0, Math.min(100, 100 * n / Math.max(1, max)));

function Gauge({ name, amount, max, color, icon: Icon }: {
  name: string; amount: number; max: number; color: string; icon: LucideIcon;
}) {
  return <div className="nv-gauge" role="meter" aria-label={name} aria-valuenow={Math.ceil(amount)} aria-valuemin={0} aria-valuemax={max}>
    <div><Icon size={14} color={color} fill={Icon === Heart ? color : "none"}/><span>{name}</span>
      <strong>{Math.ceil(amount)}<small>/{max}</small></strong>
    </div>
    <div className="nv-track"><i style={{ width: percentage(amount, max) + "%", backgroundColor: color }} /></div>
  </div>;
}

/** Os mesmos valores em ambos os aparelhos. Defesa é redução de dano, barreira é temporária. */
export function Vitals({ hud }: { hud: HudSnap }) {
  return <section className="nv-vitals" aria-label="Estado do personagem">
    <div className="nv-pools">
      <Gauge name="Vida" amount={hud.hp} max={hud.maxHp} color={hud.hp < .25 * hud.maxHp ? "#ff4545" : "#ff776c"} icon={Heart}/>
      {!hud.build && <Gauge name={hud.res.name} amount={hud.res.amount} max={hud.res.max} color={hud.res.color} icon={Droplet}/>}
      <Gauge name="Fôlego" amount={Math.floor(hud.stamina * hud.stamMax)} max={hud.stamMax} color={hud.duel?.tired ? "#ff9d70" : "#a3d688"} icon={Wind}/>
    </div>
    <CombatReadout hud={hud}/>
    {!hud.build && <div className="nv-vitals-foot">
      <span><Shield size={13}/> Defesa {hud.defense}%</span>
      {hud.shield > 0 && <span className="nv-shield">+{Math.ceil(hud.shield * hud.maxHp)} barreira</span>}
      <div className="nv-track nv-xp" role="meter" aria-label="Experiência" aria-valuenow={hud.xp} aria-valuemin={0} aria-valuemax={hud.xpNeed}>
        <i style={{ width: percentage(hud.xp,hud.xpNeed) + "%" }} />
      </div>
      <span>Nv. {hud.level} <small>{hud.xp}/{hud.xpNeed} XP</small></span>
    </div>}
  </section>;
}

export function DeskHud({ hud, held, engine, icons }: {
  hud: HudSnap; held: boolean; engine: NascenteEngine; icons: LucideIcon[];
}) {
  const [hints, setHints] = useState(false);
  const compact = engine.prefs.compactHud;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyH" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) setHints(v => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return <>
    <aside className="nv-hintbox" data-held={held}>
      {hints && <KeyList rows={hud.build ? BUILD_KEYS : hud.flying ? FLIGHT_KEYS : DESK_KEYS} />}
      <button type="button" aria-expanded={hints} aria-label={hints ? "Ocultar controles" : "Controles"}
        title="Controles (H)" onClick={() => setHints(!hints)}>
        {compact && !hints && <Keyboard size={18} aria-hidden/>}<Key>H</Key>{hints ? "Ocultar" : !compact && "Controles"}
      </button>
    </aside>
    <div className="nv-dock" data-flight={hud.flying}>
      {hud.build ? <>
        <BlockBar hud={hud} engine={engine}/>
        {(!compact || hints) && <MouseGuide hud={hud}/>}
      </> : <>
        {!compact && !held && <div className="nv-mouse"><Mouse size={14}/> Clique no cenário para controlar a câmera</div>}
        {compact ? <CompactVitals hud={hud}/> : <Vitals hud={hud} />}
        {hud.flying ? (!compact || hints) &&
          <div className="nv-build-help" role="group" aria-label="Combate aéreo">
            <MouseHint button="left">Repetidora de Impacto · segure para disparar</MouseHint>
            <MouseHint button="right">{hud.locked ? "Soltar alvo" : "Fixar alvo"}</MouseHint>
          </div> : <SkillBar hud={hud} engine={engine} icons={icons}/>}
        {compact && <Experience hud={hud}/>}
      </>}
    </div>
  </>;
}

function SkillBar({ hud, engine, icons }: { hud: HudSnap; engine: NascenteEngine; icons: LucideIcon[] }) {
  const compact = engine.prefs.compactHud;
  const food = hud.food;
  const foodLabel = food && `${food.name} · ${food.n} restantes${food.left ? " · " + food.left + "s" : ""}`;
  return <div className={compact ? "nv-skills" : "nv-actionbar"} role="group" aria-label="Combate">
    {!compact && <div className="nv-weapon-slot">
      <span><Swords size={15}/> Ataque</span>
      <strong title={hud.weaponName}>{hud.weaponName}</strong>
      {hud.weaponLife !== null && <span className="nv-durability" aria-label="Durabilidade da arma">{Math.ceil(hud.weaponLife * 100)}%</span>}
    </div>}
    {hud.skills.map((s,i) => {
      const Icon = icons[i];
      const ready = s.cd <= .05;
      const state = !ready ? Math.ceil(s.cd) + "s" : s.again ? "Ativar de novo" : s.cost + " " + hud.res.name.toLowerCase();
      const label = `${s.name} · ${s.rank} · ${state}${ready && !s.paid ? " insuficiente" : ""}`;
      return <button key={i} type="button" title={compact ? undefined : label} aria-label={label}
        aria-keyshortcuts={String(i + 1)} className={s.ult ? "nv-ult" : ""}
        disabled={!ready || !s.paid} data-again={s.again} onClick={() => engine.requestSkill(i)}>
        <i className="nv-cd" style={{height: percentage(s.cd,s.maxCd) + "%"}}/>
        {compact ? <>
          <kbd>{i + 1}</kbd><Icon size={25} aria-hidden/>
          {!ready ? <b>{Math.ceil(s.cd)}s</b> : s.again ? <b>↻</b> : <small className="nv-skill-price" data-paid={s.paid}>{s.cost}</small>}
          <span className="nv-skill-tip">{label}</span>
        </> : <>
          <span><kbd>{i + 1}</kbd><Icon size={16}/><em style={{color: ready && !s.paid ? "#ff917d" : hud.res.color}}>{!ready ? Math.ceil(s.cd)+"s" : s.again ? "↻" : s.cost}</em></span>
          <strong>{s.name}</strong>
        </>}
      </button>;
    })}
    {food && <button type="button" title={compact ? undefined : food.name} aria-label={foodLabel ?? undefined}
      aria-keyshortcuts="Z" className="nv-food" disabled={food.left > 0} onClick={() => engine.snack()}>
      <i className="nv-cd" style={{height: food.wait * 100 + "%"}}/>
      {compact ? <>
        <kbd>Z</kbd><Apple size={23} aria-hidden/><b>{food.left ? food.left+"s" : food.n}</b>
        <span className="nv-skill-tip">{foodLabel}</span>
      </> : <>
        <span><kbd>Z</kbd><Apple size={15}/>{food.left ? food.left+"s" : food.n}</span>
        <strong>{food.name}</strong>
      </>}
    </button>}
  </div>;
}

export function BlockBar({ hud, engine, touch = false }: { hud: HudSnap; engine: NascenteEngine; touch?: boolean }) {
  const onEmpty = engine.onBag;
  const { page, pages, visible } = hud.bar;
  const swipe = useRef<{ id: number; x: number; y: number; index: number } | null>(null);
  const consumed = useRef(false);
  const active = BLOCKS[hud.block];
  const qty = hud.bag[hud.block] || 0;
  const canFill = countOf(engine.save, "balde") > 0;
  const bucket = hud.block === WATER_BLOCK || hud.block === LAVA_BLOCK;
  return <section className={"nv-quick" + (touch ? " nv-quick-touch" : "")} aria-label="Materiais de construção">
    <div className="nv-bar-title">
      <div className="nv-selected-item" aria-live="polite">
        <strong>{active.name}</strong>
        <span data-empty={!qty && !(bucket && canFill)}>{qty ? "× " + qty : bucket ? canFill ? "Encher balde" : "Precisa de balde" : "Sem estoque"}</span>
      </div>
      {hud.precisionStep && <span className="is-steady"><Shield size={13}/> Passo seguro</span>}
      {pages > 1 && (touch ? <button type="button" className="nv-turn-page"
        aria-label={`Página ${page + 1} de ${pages}. Próximos materiais`}
        onClick={() => engine.cycleBlocks(1,true)}>{page + 1} / {pages}<ChevronRight size={15}/></button> : <div className="nv-page">
        <button aria-label="Página anterior de blocos" title="Página anterior (PgUp)" type="button" onClick={() => engine.cycleBlocks(-1,true)}><ChevronLeft size={17}/></button>
        <span>{page+1}/{pages}</span>
        <button aria-label="Próxima página de blocos" title="Próxima página (PgDn)" type="button" onClick={() => engine.cycleBlocks(1,true)}><ChevronRight size={17}/></button>
      </div>)}
    </div>
    <div className="nv-blocks"
      onPointerDown={e => {
        if (swipe.current) return;
        consumed.current = false;
        if (!touch || e.pointerType === "mouse") return;
        const button = (e.target as Element).closest("button");
        if (!button) return;
        button.setPointerCapture(e.pointerId);
        swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, index: Number(button.dataset.position) };
      }}
      onPointerCancel={e => {
        if (swipe.current?.id === e.pointerId) { swipe.current = null; consumed.current = true; }
      }}
      onPointerUp={e => {
        const start = swipe.current;
        if (!start || start.id !== e.pointerId) return;
        swipe.current = null;
        const dx = e.clientX - start.x;
        // O segundo dedo não gera click quando o primeiro move o personagem.
        consumed.current = true;
        const dy = Math.abs(e.clientY - start.y);
        if (Math.abs(dx) > 26 || dy > 26) {
          if (pages > 1 && Math.abs(dx) > dy) engine.cycleBlocks(dx < 0 ? 1 : -1, true);
          return;
        }
        const i = visible[start.index];
        if (BLOCKS[i]) engine.selectBlock(i);
        else onEmpty?.();
      }}
      onClickCapture={e => { if (consumed.current && e.detail) e.stopPropagation(); }}>

      {visible.map((i,n) => {
        const block = BLOCKS[i];
        const count = hud.bag[i] ?? 0;
        const filling = canFill && !count && (i === WATER_BLOCK || i === LAVA_BLOCK);
        return <button type="button" key={n} data-position={n} aria-pressed={i === hud.block} title={block?.name || "Escolha um bloco na mochila"}
          aria-label={block ? block.name + (filling ? " · Coletar" : ", " + count) : "Espaço livre " + (n+1)}
          disabled={!block && !onEmpty} data-empty={!count && !filling} onClick={() => block ? engine.selectBlock(i) : onEmpty?.()}>
          {!touch && <kbd>{n+1}</kbd>}
          {block && <><BlockIcon block={i} className="nv-cube"/>{!filling && <b>{count}</b>}</>}
        </button>;
      })}
    </div>
  </section>;
}
