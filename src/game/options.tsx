import { SOLO_VERSION } from "./solo";
import { version } from "../../desktop/package.json";
import { useEffect, useRef, useState } from "react";
import { AudioLines, Gamepad2, Monitor, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { gameAudio } from "@/game/audio";
import { forceDevice } from "@/game/device";
import { initialPrefs, LOOK_MAX, LOOK_MIN, savePrefs, type Prefs } from "@/game/prefs";
import { TIERS, type QualityPref } from "@/game/quality";

const modes = [
  ["audio", "Som", AudioLines],
  ["screen", "Imagem", Monitor],
  ["input", "Controles", Gamepad2],
] as const;
const quality: Record<QualityPref, string> = {
  auto: "O alcance e a resolução se ajustam ao desempenho do aparelho.",
  ultra: "Relevo 2K, reflexos do cenário e sombras de alta resolução. Requer mais memória de vídeo.",
  alta: "Relevo 1K, vegetação densa, reflexos do cenário e sombras detalhadas.",
  media: "Mantém reflexos e iluminação com menos vegetação ao longe.",
  leve: "Reduz a distância visível e simplifica a água para ganhar fluidez.",
  minima: "Reduz o alcance e a resolução do cenário e desliga sombras dinâmicas. Os controles continuam nítidos.",
};

function Switch({ label, on, change }: { label: string; on: boolean; change: (next: boolean) => void }) {
  return <button type="button" className="nv-toggle" role="switch" aria-checked={on} onClick={() => change(!on)}>
    {label}<i aria-hidden />
  </button>;
}
function Slider({ name, value, min = 0, max = 100, display, change, sample }: {
  name: string; value: number; min?: number; max?: number; display?: string;
  change: (v: number) => void; sample?: () => void;
}) {
  const reading = display ?? value + "%";
  return <label className="nv-slider">
    <span>{name}</span><output>{reading}</output>
    <input aria-label={name} type="range" min={min} max={max} value={value} aria-valuetext={reading}
      onChange={e => change(e.currentTarget.valueAsNumber)} onPointerUp={sample} onKeyUp={sample} />
  </label>;
}

function Choices<T extends string>({ title, value, choices, change }: {
  title: string; value: T; choices: [T, string][]; change: (v: T) => void;
}) {
  return <div>
    <p className="nv-caption">{title}</p>
    <div className="nv-choice" role="group" aria-label={title}>
      {choices.map(([id, label]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => change(id)}>{label}</button>)}
    </div>
  </div>;
}

/** A mesma instância do motor recebe os ajustes, sem recarregar o mundo. */
export function applyOptions(prefs: Prefs, delta: Partial<Prefs>) {
  Object.assign(prefs, delta);
  if (delta.device !== undefined) forceDevice(prefs.device);
  gameAudio.mix(prefs);
  savePrefs(prefs);
}

export function Options({ prefs, refresh, noGpu }: { prefs: Prefs; refresh?: () => void; noGpu?: boolean }) {
  const [tab, setTab] = useState<typeof modes[number][0]>("audio");
  const [v, render] = useState({ ...prefs });
  const [sample, setSample] = useState("");
  const preview = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const set = (delta: Partial<Prefs>) => {
    applyOptions(prefs, delta);
    render({ ...prefs });
    if (delta.quality !== undefined || delta.fluid !== undefined) refresh?.();
  };
  function testSound() {
    window.clearTimeout(timer.current);
    if (v.muted || !v.effects) set({ muted: false, effects: v.effects || initialPrefs().effects });
    gameAudio.unlock();
    const sounds = [
      ["Espada", () => gameAudio.swing(false)],
      ["Picareta", () => gameAudio.chip(true)],
      ["Portal", () => gameAudio.portal()],
    ] as const;
    const [label, play] = sounds[preview.current++ % sounds.length];
    setSample(label);
    play();
    timer.current = window.setTimeout(() => {
      if (!gameAudio.effectsReady()) setSample("Toque para tentar de novo");
      else setSample("");
    }, 1500);
  }
  const reset = () => {
    const d = initialPrefs();
    if (tab === "audio") set({ effects: d.effects, ambience: d.ambience, music: d.music, muted: d.muted });
    if (tab === "input") set({ device: d.device, padPosition: d.padPosition, look: d.look, follow: d.follow, invertY: d.invertY });
    if (tab === "screen") set({ quality: d.quality, fluid: d.fluid, steady: d.steady, meter: d.meter, compactHud: d.compactHud, fov: d.fov });
  };
  return <div className="nv-options">
    <div className="nv-tabs" role="group" aria-label="Configurações">
      {modes.map(([id, name, Icon]) => <button type="button" aria-pressed={tab === id} key={id} onClick={() => setTab(id)}>
        <Icon size={19} />{name}
      </button>)}
    </div>
    <div className="nv-options-body" key={tab}>
      {tab === "audio" && <>
        <div className="nv-master">
          {v.muted ? <VolumeX /> : <Volume2 />}
          <Switch label="Som do jogo" on={!v.muted} change={on => set({ muted: !on })} />
        </div>
        {([["effects", "Efeitos"], ["ambience", "Ambiente"], ["music", "Música"]] as const).map(([key, name]) =>
          <Slider key={key} name={name} value={Math.round(v[key] * 100)}
            change={n => set({ [key]: n / 100, muted: false })}
            sample={key === "effects" ? () => gameAudio.ui("confirm") : undefined} />)}
        <button type="button" className="nv-line nv-sample" data-sound="preview" onClick={testSound}>
          <AudioLines aria-hidden />{v.muted || !v.effects ? "Ativar e testar som" : "Testar som"}
          <small role="status">{v.muted || !v.effects ? "" : sample}</small>
        </button>
      </>}
      {tab === "screen" && <>
        <Choices<QualityPref> title="Qualidade da imagem" value={v.quality}
          choices={[["auto", "Auto"], ["ultra", "Ultra"], ...TIERS.map((t): [QualityPref, string] => [t.id, t.name])]}
          change={quality => set({ quality })} />
        <p className="nv-sub">{quality[v.quality]}</p>
        {(v.quality === "alta" || v.quality === "ultra") && <>
          <Switch label="Priorizar fluidez" on={v.fluid} change={fluid => set({fluid})} />
          <p className="nv-sub">Ajusta a resolução 3D, as sombras e os reflexos conforme o desempenho. A interface mantém a resolução da tela.</p>
        </>}
        {noGpu && <p className="nv-sub">Aceleração gráfica indisponível. A qualidade mínima pode ajudar.</p>}
        <Slider name="Campo de visão" value={v.fov} min={-6} max={15}
          display={v.fov === 0 ? "Padrão" : (v.fov > 0 ? "+" : "") + v.fov + "°"} change={fov => set({ fov })} />
        <Switch label="Interface compacta" on={v.compactHud} change={compactHud => set({ compactHud })} />
        <Switch label="Reduzir movimento e tremores" on={v.steady} change={steady => set({ steady })} />
        <Switch label="Mostrar FPS e trechos ativos" on={v.meter} change={meter => set({ meter })} />
      </>}
      {tab === "input" && <>
        <Choices<Prefs["device"]> title="Jogar com" value={v.device} choices={[["auto","Auto"],["touch","Toque"],["desk","Teclado e mouse"]]} change={device => set({ device })}/>
        {v.device !== "desk" && <Choices<Prefs["padPosition"]> title="Posição do direcional" value={v.padPosition}
          choices={[["bottom","Embaixo"],["side","Lateral"]]} change={padPosition => set({ padPosition })} />}
        <Slider name="Sensibilidade da câmera" value={Math.round(v.look * 100)} min={LOOK_MIN * 100} max={LOOK_MAX * 100} change={n => set({ look: n / 100 })} />
        <Switch label="Inverter eixo vertical" on={v.invertY} change={invertY => set({ invertY })} />
        <Switch label="Acompanhar o giro ao correr" on={v.follow} change={follow => set({ follow })} />
      </>}
    </div>
    <button className="nv-reset" type="button" onClick={reset}><RotateCcw size={16}/> Restaurar padrão desta aba</button>
    <p className="text-center text-xs text-muted">Nascente · {SOLO_VERSION || version}</p>
  </div>;
}
