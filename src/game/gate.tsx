import { MaterialBook } from "@/game/material-book";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Box, BookOpen, ChevronLeft, Compass, Copy, Dices, Flame, Gamepad2, Map, MapPinned, Maximize2, Minimize2, ScrollText, Settings, Swords, Volume2, VolumeX, Waves, X } from "lucide-react";
import { gameAudio } from "./audio";
import { classById } from "./classes";
import { BUILD_KEYS, DESK_KEYS } from "./desk-keys";
import { KeyList } from "./desk-hud";
import { useDevice } from "./device";
import { applyOptions, Options } from "./options";
import { loadPrefs } from "./prefs";
import { raceById } from "./races";
import type { Save } from "./save";
import { parseSeed, randomSeed, type Archive } from "./seed";
import { SeedMap } from "./seed-map";
import { shell } from "./shell";
import { presetNumber } from "./hd-model";
import { Wordmark } from "./wordmark";

type Screen = "materials" | "new" | "library" | "same" | "options" | "guide" | Archive;
type Props = {
  existing: Save | null; copies: Archive[]; seed: string;
  onSeed: (seed: string) => void; onRestore: (copy: Archive) => void;
  onBorn: (keep: boolean) => void; onContinue: (hd: boolean) => void; onModels: () => void;
};

function Panel({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog className="nv-panel" ref={modal} aria-label={title}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => {
      if (e.target !== modal.current) return;
      const r = modal.current.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    }}>
    <header><h2>{title}</h2><button type="button" className="nv-icon" aria-label="Fechar" onClick={close}><X /></button></header>
    <div className="nv-inner">{children}</div>
  </dialog>;
}

export function Guide({ desk }: { desk: boolean }) {
  return <div className="nv-guide">
    <h3><Flame /> O primeiro caminho</h3>
    <p>Procure Lia na fogueira e pegue a carta. Cruze o portal para o Castelo de Valdória e entregue a carta a Dário, junto ao arco.</p>
    <h3><Gamepad2 /> Movimento</h3>
    <p>{desk ? "Ande com WASD e mova a câmera com o mouse. Pressione V para conversar e N para abrir o mapa." :
      "Use o manche esquerdo para andar e arraste o cenário para olhar em volta. Toque no minimapa para viajar. Para conversar, toque no nome que aparece ao se aproximar."}</p>
    <h3><Swords /> Combate</h3>
    <p>{desk ? "Clique para atacar. Segure e solte para um golpe pesado. Use Shift para rolar e o botão direito para travar a mira." :
      "Toque na espada para atacar. Segure e solte para um golpe pesado. Toque duas vezes no manche para rolar."} Esquive no instante do golpe para contra-atacar.</p>
    <h3><MapPinned /> Coleta e construção</h3>
    <p>Chegue perto de árvores ou veios e segure o ataque. Na ferraria da fogueira, use a bancada para fabricar ferramentas. A fogueira é protegida. Caminhe até uma área livre para começar a obra.</p>
    <p>{desk ? "Clique na rodinha do mouse ou pressione B para entrar ou sair da construção. Gire a rodinha ou use as teclas de 1 a 9 para escolher o material. PgUp e PgDn trocam de página. Segure Ctrl e clique na rodinha para selecionar o bloco da mira se ele estiver na mochila." : "Toque no martelo para construir. Escolha um material na barra e arraste no cenário para mirar."}</p>
    <p>{desk ? "Segure o botão esquerdo para quebrar os blocos na mira até soltar. O direito coloca um bloco na face marcada. Com um bloco sólido selecionado, olhe para os pés e segure o botão esquerdo para cavar para baixo ou o direito para subir. O salto é automático. Você também pode segurar J para cavar sob os pés ou R para subir." : "Segure Cavar para quebrar blocos em sequência. Use Colocar para construir. Com um bloco sólido selecionado, abra Mais e segure Cavar ↓ para descer ou Subir ↑ para saltar e colocar um bloco."}</p>
    <p>{desk ? "Use F para alternar a câmera. Segure Shift para andar devagar e parar na borda. Segure a rodinha para soltar o cursor e clicar na barra ou na mochila. Clique no cenário para voltar à mira." : "Toque na câmera para alternar a visão. Segure Borda para andar devagar e parar na beirada. Abra Mais e toque em Copiar para selecionar o bloco da mira se você já o tiver na mochila."}</p>
    <p>Os materiais caem no chão. Passe sobre eles para recolher e guardar na mochila.</p>
    <p>A mira livre segue a altura da câmera. Para acertar um alvo voando, olhe para cima. Desative a trava para escolher um ângulo livre.</p>
    <p>Em Mochila, fixe a pá, o machado ou a picareta. O modo automático troca de ferramenta conforme o alvo. Na construção, a barra de quebra mostra a duração do trabalho.</p>
    <h3><Flame /> Fornalha e plantação</h3>
    <p>Faça a fornalha na bancada e coloque o bloco. Abra Fabricar por perto, escolha Fundir e recolha o lote quando a brasa virar um ponto dourado. Faça carvão com madeira.</p>
    <p>Selecione as sementes e use Colocar sobre terra ou grama. Terra arada e água por perto aceleram a safra. Use Quebrar quando o trigo dourar. A colheita devolve sementes. Junte três trigos e um carvão para fazer pão.</p>
    <h3><Waves /> Água e canais</h3>
    <p>Faça um balde com três barras de ferro na bancada. Cada coleta exige um balde vazio. Despejar a água ou usá-la em uma receita devolve o balde. {desk ? "Gire a rodinha até Água. Clique com o botão direito no rio para encher o balde e em um lugar seco para despejar." : "Em Construir, escolha Água. Mire no rio e toque em Recolher água. Mire no chão e toque nas ondas para despejar."} Você pode recolher água de rios, lagos e nascentes. Em uma queda, procure a origem da correnteza.</p>
    <p>Para fazer um canal, cave até um rio abaixo da linha da água. Feche a passagem com blocos para secar o trecho sem outra entrada. Segure {desk ? "Espaço" : "Pular"} para subir pela cachoeira.</p>
    <h3><Flame /> Balde e lava</h3>
    <p>Na bancada, use três barras de ferro para fazer um balde. {desk ? "Gire a rodinha até Lava. Use o botão direito na fonte para encher o balde e em um lugar seco para despejar." : "Em Construir, selecione Lava. Toque em Recolher lava na fonte e na chama para despejar."} O balde volta vazio. Ao tocar a água, uma fonte despejada vira obsidiana e a corrente vira basalto.</p>
    <p>Procure lava nas encostas do vulcão. Se o gás amarelo começar a subir pelas cinzas, afaste-se. O enxofre causa náusea e o jato pode lançar você para cima. A água sobre um bloco de magma também gera um impulso.</p>
    <h3><BookOpen /> Oficina e defesa</h3>
    <p>{desk ? "Pressione E ou I para abrir a mochila." : "Toque na mochila ao lado do mapa."} Escolha uma arma ou uma peça e use Equipar. O cadeado indica incompatibilidade com a classe. Para mudar a barra rápida, escolha um bloco e toque numa posição de 1 a 9.</p>
    <p>Em Fabricar, abra Bancada 3 × 3. Escolha um modelo e use Preencher ou posicione os ingredientes. Só a fabricação consome material. Use a bigorna para produzir proteção. Na mochila, vista as peças ou equipe o amuleto no lugar do escudo para sobreviver a um golpe fatal.</p>
    <p>Se faltar espaço em uma pilha, confira o alforje. As infusões usam frascos de vidro e água. Beber devolve o frasco. Abra a pausa para ver a hora e a fase da Lua.</p>
    <p>Na mesa de encantamentos, Fogo incendeia o alvo por quatro segundos a cada nível. A água apaga as chamas. Para minerar debaixo d’água, apoie os pés no fundo e encante a picareta com Maré.</p>
    <h3><Compass /> Arcos de obsidiana</h3>
    <p>Feche uma moldura vertical com um vão de 2 a 21 blocos de largura e 3 a 21 de altura. Deixe a saída livre e seca. Dois arcos da mesma cor formam um par. Fique dentro do arco por 1,5 segundo. Um arco sozinho leva à fogueira.</p>
    {desk && <><h3>Teclas</h3><KeyList rows={DESK_KEYS} /><h3>Construção</h3><KeyList rows={BUILD_KEYS} /></>}
  </div>;
}

export function Gate({ existing, copies, seed, onSeed, onRestore, onBorn, onContinue, onModels }: Props) {
  const [screen, show] = useState<Screen | null>(null);
  useEffect(()=>{
    if(new URLSearchParams(location.search).get("materiais")==="1"){
      show("materials");
      const url=new URL(location.href);
      url.searchParams.delete("materiais");
      history.replaceState(history.state,"",url);
    }
  },[]);
  const [prefs] = useState(loadPrefs);
  const canUseHD = !!existing && !existing.unborn && !presetNumber(existing.soul);
  const [useHD, setUseHD] = useState(true);
  const [full, setFull] = useState(false);
  const [muted, setMuted] = useState(prefs.muted);
  const [copyMessage, setCopyMessage] = useState("");
  const code = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);
  const desk = useDevice() === "desk";
  const candidate = parseSeed(seed);
  const restore = screen && typeof screen === "object" ? screen : null;
  const app = shell();
  const close = () => {
    setMuted(prefs.muted);
    setCopyMessage("");
    show(null);
  };
  useEffect(() => {
    gameAudio.menu();
    if (app) return app.onFull(setFull);
    const sync = () => setFull(!!document.fullscreenElement);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [app]);
  useEffect(() => {
    const navigate = (e: KeyboardEvent) => {
      if (screen || e.ctrlKey || e.metaKey || e.altKey || !nav.current) return;
      const choices = Array.from(nav.current.querySelectorAll("button"));
      const i = choices.findIndex(b => b === document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const next = e.key === "ArrowDown" ? i + 1 : i < 0 ? choices.length - 1 : i - 1;
        choices[(next + choices.length) % choices.length]?.focus();
        gameAudio.ui("click");
      } else if (e.key === "Enter" && document.activeElement === document.body && !e.repeat) {
        choices[0]?.click();
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [screen]);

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

  const titles = { materials:"Atlas de materiais", new: "Novo mundo", library: "Meus mundos", same: "Nova alma", guide: "Como jogar", options: "Configurações" };
  return <main className={"nv-gate" + (prefs.steady ? " nv-steady" : "")}>
    <div className="nv-scenery" aria-hidden />
    <div className="nv-embers" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => <i key={i} style={{
        left: ((i * 41 + 9) % 97) + "%", bottom: ((i * 17 + 4) % 48) + "%",
        animationDelay: -(i % 12) + "s", animationDuration: 6 + (i % 8) + "s",
        "--drift": (i % 2 ? 1 : -1) * (15 + (i % 5) * 10) + "px",
      } as CSSProperties}/>)}
    </div>
    <div className="nv-tools">
      <button type="button" className="nv-models" onClick={onModels}>
        <Box aria-hidden="true" size={17}/><span>Testar modelos 3D</span><small>V2.3</small>
      </button>
      <button type="button" className="nv-models nv-materials" aria-label="Atlas de materiais" onClick={()=>show("materials")}><BookOpen size={17}/><span>Blocos</span></button>
      <button type="button" className="nv-icon" aria-label={muted ? "Ativar som" : "Silenciar"} onClick={() => {
        applyOptions(prefs, { muted: !muted }); setMuted(!muted);
        if (muted) gameAudio.ui("confirm");
      }}>{muted ? <VolumeX /> : <Volume2 />}</button>
      {(app || document.fullscreenEnabled) && <button type="button" className="nv-icon" aria-label={full ? "Sair da tela cheia" : "Tela cheia"} onClick={() => {
        if (app) return app.toggleFull();
        void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined);
      }}>{full ? <Minimize2 /> : <Maximize2 />}</button>}
    </div>
    <div className="nv-start">
      <Wordmark />
      <nav ref={nav} aria-label="Menu principal" className="nv-links">
        <button type="button" className="nv-primary" data-sound="confirm"
          onClick={() => existing ? onContinue(canUseHD && useHD) : candidate === null ? show("new") : onBorn(false)}>
          <span>{existing ? (canUseHD && useHD ? "Continuar em HD" : "Continuar") : "Entrar no mundo"}</span>
        </button>
        {existing && <p className="nv-current">{existing.unborn ? "Escolher classe" : classById(existing.soul.cls).name + " · " + raceById(existing.soul.race).name} · Nv. {existing.level}</p>}
        {canUseHD && <label className="nv-appearance">
          <input type="checkbox" checked={useHD} onChange={e => setUseHD(e.currentTarget.checked)} />
          <span>Usar visual HD da classe<small>Raça e progresso salvos ficam iguais</small></span>
        </label>}
        <button type="button" onClick={() => show("new")}><Compass />{existing ? "Novo mundo" : "Escolher semente"}</button>
        {(existing || copies.length > 0) && <button type="button" onClick={() => show("library")}><Map />Meus mundos</button>}
        <button type="button" onClick={() => show("options")}><Settings />Configurações</button>
        <button type="button" onClick={() => show("guide")}><BookOpen />Como jogar</button>
      </nav>
    </div>
    {screen && <Panel key={typeof screen === "string" ? screen : screen.key} title={typeof screen === "string" ? titles[screen] : "Ativar mundo salvo"} close={close}>
      {screen === "materials" && <MaterialBook/>}
      {screen === "options" && <Options prefs={prefs} />}
      {screen === "guide" && <Guide desk={desk}/>}
      {screen === "new" && <form onSubmit={e => { e.preventDefault(); if (candidate !== null) onBorn(false); }} className="nv-world">
        <label htmlFor="world-seed">Semente do mundo</label>
        <div className="nv-seed">
          <input id="world-seed" inputMode="numeric" autoComplete="off" value={seed} onChange={e => onSeed(e.target.value)}
            onFocus={e => e.currentTarget.select()} aria-invalid={candidate === null} aria-describedby="seed-help" />
          <button type="button" onClick={() => onSeed(randomSeed())}><Dices />Sortear</button>
        </div>
        <p id="seed-help" className="nv-sub">{candidate === null ? "Use de 1 a 9 algarismos." : "A mesma semente recria o terreno de Valdória."}</p>
        <SeedMap seed={candidate} landmarks />
        {existing && <p>Seu mundo atual ficará em Meus mundos, neste aparelho.</p>}
        <button className="nv-primary" type="submit" data-sound="confirm" disabled={candidate === null}><span>Criar personagem</span></button>
      </form>}
      {screen === "library" && <div className="nv-world">
        {existing && <>
          <label htmlFor="current-seed">Semente atual · Nível {existing.level}</label>
          <div className="nv-seed">
            <input id="current-seed" ref={code} readOnly value={existing.seed} onFocus={e => e.currentTarget.select()} />
            <button type="button" onClick={copySeed}><Copy />Copiar</button>
          </div>
          {copyMessage && <p role="status" className="nv-sub">{copyMessage}</p>}
          <SeedMap seed={existing.seed} landmarks={!!existing.landmarks}/>
          <button className="nv-line" type="button" onClick={() => show("same")}><Flame />Nova alma no mesmo mundo</button>
        </>}
        <p className="nv-caption">Mundos arquivados neste aparelho</p>
        {!copies.length && <p className="nv-sub">Quando você iniciar outro mundo, o atual ficará guardado aqui.</p>}
        {copies.map(copy => <button key={copy.key} type="button" className="nv-line" onClick={() => show(copy)}>
          <ScrollText /><span>Semente {copy.seed} · Nível {copy.level}<small>{new Date(copy.at).toLocaleString("pt-BR")}</small></span>
        </button>)}
      </div>}
      {(screen === "same" || restore) && <div className="nv-world">
        {restore ? <>
          <p>Voltar à semente {restore.seed} com o personagem de nível {restore.level}?</p>
          <SeedMap seed={restore.seed} landmarks={!!restore.landmarks}/>
        </> : <p>Você começa no nível 1 com outra alma. Suas construções, mochila e ameaça permanecem.</p>}
        {existing && <p className="nv-sub">O personagem atual e seu mundo ficarão arquivados neste aparelho.</p>}
        <button type="button" className="nv-primary" data-sound="confirm" onClick={() => restore ? onRestore(restore) : onBorn(true)}>
          <span>{restore ? "Ativar mundo salvo" : "Criar personagem"}</span>
        </button>
        <button className="nv-reset" type="button" onClick={() => show("library")}><ChevronLeft size={16} />Voltar</button>
      </div>}
    </Panel>}
  </main>;
}
