import { safeMillis } from "./duel";
import { SOLO, SOLO_VERSION } from "./solo";
import { EntranceGallery } from "./entrance-gallery";
import { Film, Hammer } from "lucide-react";
import { version } from "../../desktop/package.json";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Eye, BookOpen, Castle, ChevronLeft, Compass, Copy, Dices, Feather, Flame, Gamepad2, Map, MapPinned, Maximize2, Minimize2, ScrollText, Settings, Swords, Volume2, VolumeX, Waves, X } from "lucide-react";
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
import { DEV_NAME, developerSoul, OWNER_EDITION } from "./developer";
import { Stage } from "./stage";
import { Wordmark } from "./wordmark";

type Screen = "practice" | "developer" | "new" | "library" | "same" | "options" | "guide" | Archive;
type Props = {
  onChorus?: () => void;
  onOpenSky?: () => void;
  onUnderFlight?: () => void;
  onSpar?: (band: "leve" | "média" | "pesada") => void;
  onCorruption?: () => void;
  onVisit?: () => void;
  onEclipseTrial?: () => void;
  onDeveloper?: () => string | void;
  existing: Save | null; copies: Archive[]; seed: string;
  onSeed: (seed: string) => void; onRestore: (copy: Archive) => void;
  onBorn: (keep: boolean) => void; onContinue: () => void;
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

export function FlightGuide({ desk }: { desk: boolean }) {
  return <>
    <p>{desk
      ? "Aperte W, ↑ ou Espaço duas vezes para decolar. Em voo, segure Espaço para subir ou Shift para descer e pousar. Você também pode pressionar W ou S duas vezes e segurar a segunda."
      : "Toque duas vezes em ↑ ou em Pular para decolar. Para subir, toque duas vezes em ↑ e segure no segundo toque. Faça o mesmo em ↓ para descer e pousar."}</p>
    <p>Segure uma direção para acelerar. Cada estrondo marca um dos três níveis. Solte para estabilizar o voo.</p>
    <p>Com asas, também dá para decolar segurando {desk ? "Espaço" : "Pular"}. No primeiro voo, mantenha a subida sem girar a câmera para seguir até a Lua. Para escolher o rumo manualmente, centralize o disco na mira e {desk ? "segure W" : "segure ↑"}. Quando aparecer “Em rota”, mantenha o avanço. Você pode mirar e disparar contra patrulhas sem sair da rota. Solte para parar ou mova-se de lado para mudar de rumo.</p>
    <p>O pouso é automático. Na Lua, solte o comando de subida. Depois, {desk ? "segure Espaço" : "toque duas vezes em ↑ e segure o segundo toque"} para decolar. Mire no planeta azul e avance para voltar. Voe paralelo ao horizonte para contorná-lo.</p>
    <p>{desk
      ? "Segure o botão esquerdo do mouse para disparar e use o direito para fixar o alvo."
      : "Segure o ataque para disparar. Arraste o dedo para mirar ou toque na mira para fixar o alvo."} No ar, a Repetidora de Impacto substitui sua arma e seus dons. Os tiros explodem ao atingir o alvo ou o cenário.</p>
  </>;
}

export function Guide({ desk }: { desk: boolean }) {
  return <div className="nv-guide">
    {SOLO && <><h3><Map /> Sua campanha solo</h3><p>O progresso fica neste navegador. Abra o mesmo endereço no mesmo aparelho para continuar. Os visitantes no chat são personagens do jogo.</p></>}
    <h3><Flame /> O primeiro caminho</h3>
    <p>Procure Lia na fogueira e pegue a carta. Cruze o portal para o Castelo de Valdória e entregue a carta a Dário, junto ao arco.</p>
    <h3><Gamepad2 /> Movimento</h3>
    <p>{desk ? "Ande com WASD e mova a câmera com o mouse. Pressione V para conversar e N para abrir o mapa." :
      "Segure uma seta para andar. Para andar na diagonal, combine duas setas vizinhas ou deslize entre elas. Arraste o cenário para olhar em volta. Toque no minimapa para viajar. Para conversar, toque no nome que aparece ao se aproximar."}</p>
    <h3><Swords /> Combate</h3>
    <p>{desk ? "Clique para atacar. Segure e solte para um golpe pesado. Use Shift para rolar e o botão direito para travar a mira." :
      "Toque na espada para atacar. Segure e solte para um golpe pesado. Toque na seta circular para rolar ou segure para correr."} Esquive no instante do golpe para contra-atacar. Contra inimigos voadores, espere o rasante e ataque enquanto eles estão baixos.</p>
    <p>{desk ? "Segure T" : "Segure o escudo"} de frente para bloquear. Com o broquel de cobre ou o escudo médio, aperte pouco antes de um corte e ataque de perto para dar uma riposta. O ferro aguenta mais pancadas, mas não apara. Saia das áreas marcadas no chão.</p>
    <p>O peso da arma e das peças equipadas muda a rolagem. Abaixo de 30 ela é leve. De 30 até 69 é média e a partir de 70 é pesada. Sem direção você recua. Sem fôlego, solte a defesa e aguarde a barra voltar a 18%. O número depois de “Exausto” mostra quanto falta. A barra dourada indica a postura.</p>
    <p>Aproxime-se por trás para um crítico. Se a postura se esgotar, o golpe é interrompido. A parte central do golpe pesado resiste à interrupção. Acerte durante a recuperação do inimigo para causar mais dano.</p>
    <h3><Feather /> Voo e combate aéreo</h3>
    <p>Na bancada, abra Fabricar → Ferramentas. Combine 4 penas de voo, 2 barras de ferro e 1 cristal de luz para fazer as Asas do Vendaval. Elas funcionam na mochila de qualquer classe.</p>
    <FlightGuide desk={desk} />
    <h3><MapPinned /> Coleta e construção</h3>
    <p>Chegue perto de árvores ou veios e segure o ataque. {desk ? "Pressione C fora da água" : "Abra Mochila e toque em Fabricar"} para ver as receitas. Faça ferramentas de pedra à mão. A fogueira é protegida. Caminhe até uma área livre para começar a obra.</p>
    <p>{desk ? "Pressione B ou clique na roda do mouse para construir. Gire a roda ou use 1 a 9 para escolher o material. Segure o botão esquerdo para quebrar. Use o direito para colocar um bloco, plantar, usar o balde ou abrir uma oficina. Segure o direito para colocar vários blocos." : "Toque no martelo e escolha o material na barra. Arraste para mirar. Toque em Colocar ou segure Quebrar. Você também pode tocar ou segurar diretamente no bloco. Toque duas vezes na mesma seta para andar sem cair da borda. Na construção, use dois toques em Pular para decolar."}</p>
    <p>Os cantos marcam a face atingida. O cubo verde mostra onde o bloco vai ficar. Um X vermelho indica uma ação bloqueada. Olhe para os pés para cavar o chão ou colocar um bloco sob você. Abra a mochila, selecione um material e toque na posição que quiser na barra de baixo. No celular, deslize a barra para ver os demais blocos.</p>
    <p>Os materiais caem no chão. Passe sobre eles para recolher e guardar na mochila.</p>
    <p>A mira livre segue a altura da câmera. Para acertar um alvo voando, olhe para cima. Desative a trava para escolher um ângulo livre.</p>
    <p>Em Mochila, fixe a pá, o machado ou a picareta. O modo automático troca de ferramenta conforme o alvo. Na construção, a barra de quebra mostra a duração do trabalho.</p>
    <h3><Flame /> Fornalha e plantação</h3>
    <p>Em Fabricar → Oficinas, monte a bancada no seu terreno ou use a da fogueira. Junte oito pedras e uma madeira para fazer a fornalha. Toque em Equipar e depois no chão.</p>
    <p>Toque na fornalha e escolha a receita e o combustível em Fundir. Use carvão, madeira, madeira seca, turfa ou lava. O balde volta vazio. Cada fornalha prepara um lote por vez, mesmo com o jogo fechado. Quando a brasa ficar dourada, toque em Recolher.</p>
    <p>Selecione as sementes e plante na terra ou na grama. Terra arada e água por perto aceleram a safra. Segure sobre o trigo dourado para colher. A colheita devolve sementes. Junte três trigos e um carvão para fazer pão.</p>
    <h3><Hammer/>Projetos e minérios</h3>
    <p>Durante a partida, abra Fabricar → Projetos. Escolha o minério e monte um pórtico, uma guarita ou um abrigo. Toque em uma peça para ver a receita. O projeto usa o estoque da mochila e precisa de chão seco e nivelado. Consulte Atlas → Materiais para encontrar o minério.</p>
    <p>Na bancada, seis tábuas iguais formam uma porta. Também vale combinar quatro madeiras com duas barras ou dois coques. Junte duas portas iguais, fechadas e na mesma direção para fazer um portão. Os pisos dão bônus enquanto você estiver sobre eles. As balizas iluminam a área.</p>
    <h3><Waves /> Água e canais</h3>
    <p>Faça um balde com três barras de ferro na bancada. Cada coleta exige um balde vazio. Despejar a água ou usá-la em uma receita devolve o balde. {desk ? "Gire a rodinha até Água. Clique com o botão direito no rio para encher o balde e em um lugar seco para despejar." : "Em Construir, escolha Água. Toque no rio para encher o balde e no chão para despejar."} Você pode recolher água de rios, lagos e nascentes. Em uma queda, procure a origem da correnteza.</p>
    <p>Para fazer um canal, cave até um rio abaixo da linha da água. Feche a passagem com blocos para secar o trecho sem outra entrada. Segure {desk ? "Espaço" : "Pular"} para subir pela cachoeira.</p>
    <h3><Flame /> Balde e lava</h3>
    <p>Na bancada, use três barras de ferro para fazer um balde. {desk ? "Gire a rodinha até Lava. Use o botão direito na fonte para encher o balde e em um lugar seco para despejar." : "Em Construir, selecione Lava. Toque na fonte para encher o balde e no chão para despejar."} O balde volta vazio. Ao tocar a água, uma fonte de lava vira obsidiana e a corrente vira basalto.</p>
    <p>Nas encostas do vulcão, a lava escorre pelas aberturas. Segure {desk ? "Espaço" : "Pular"} para subir e entre na água para apagar as chamas.</p>
    <p>Se o gás amarelo começar a subir pelas cinzas, afaste-se. O enxofre causa náusea e o jato pode lançar você para cima. A água sobre um bloco de magma também gera um impulso.</p>
    <h3><BookOpen /> Oficina e defesa</h3>
    <p>{desk ? "Pressione E ou I para abrir a mochila." : "Toque no ícone da mochila."} Escolha uma arma ou uma peça e use Equipar. O cadeado indica incompatibilidade com a classe. Para mudar a barra rápida, escolha um bloco e toque numa posição de 1 a 9.</p>
    <p>Em Fabricar, abra Bancada 3 × 3. Escolha um modelo e use Preencher ou posicione os ingredientes. Só a fabricação consome material. Use a bigorna para produzir proteção. Na mochila, vista as peças ou equipe o amuleto no lugar do escudo para sobreviver a um golpe fatal.</p>
    <p>Se faltar espaço em uma pilha, confira o alforje. As infusões usam frascos de vidro e água. Beber devolve o frasco. Abra a pausa para ver a hora e a fase da Lua.</p>
    <p>Na mesa de encantamentos, Fogo incendeia o alvo por quatro segundos a cada nível. A água apaga as chamas. Para minerar debaixo d’água, apoie os pés no fundo e encante a picareta com Maré.</p>
    <h3><Compass /> Arcos de obsidiana</h3>
    <p>Feche uma moldura vertical com um vão de 2 a 21 blocos de largura e 3 a 21 de altura. Deixe a saída livre e seca. Dois arcos da mesma cor formam um par. Fique dentro do arco por 1,5 segundo. Um arco sozinho leva à fogueira.</p>
    {desk && <><h3>Teclas</h3><KeyList rows={DESK_KEYS} /><h3>Construção</h3><KeyList rows={BUILD_KEYS} /></>}
  </div>;
}

function PrivateHero({ enter, desk }: { enter: () => string | void; desk: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [preview, setPreview] = useState<"loading"|"ready"|"failed">("loading");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!canvas.current) return;
    let stage: Stage | undefined;
    try {
      stage = new Stage(canvas.current);
      stage.set(developerSoul(), state => setPreview(state === "base" ? "failed" : state));
    } catch { setPreview("failed"); }
    return () => stage?.dispose();
  }, []);
  return <div className="nv-private-hero">
    <div className="nv-wing-portrait">
      <canvas ref={canvas} aria-label="Gata do Brasil com as Asas da Aurora. Arraste para girar." />
      {preview !== "ready" && <p className="nv-sub" role="status">{preview === "loading" ? "Preparando as asas…" : "Prévia 3D indisponível neste navegador."}</p>}
    </div>
    <section>
      <p className="nv-caption">Gata do Brasil · Asas da Aurora</p>
      <p>{desk ? "Aperte W duas vezes e segure para subir. Faça o mesmo com S para pousar. Segure o clique esquerdo para atirar." :
        "Toque duas vezes em ↑ e segure para subir. Faça o mesmo em ↓ para pousar. Segure o ataque para atirar."}</p>
      <p>Um golpe derrota até chefes. Quebre blocos à mão e construa nas ilhas do céu.</p>
      <p className="nv-sub">Progresso separado neste aparelho. Enfrente o dragão em Menu → Personagem → Invocar Canglong.</p>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="nv-primary" data-sound="confirm" onClick={() => { const msg = enter(); if (msg) setError(msg); }}>
        <span>Jogar com {DEV_NAME}</span>
      </button>
    </section>
  </div>;
}

export function Gate({ onSpar, onCorruption, onOpenSky, onUnderFlight, onChorus, onVisit, onEclipseTrial, onDeveloper, existing, copies, seed, onSeed, onRestore, onBorn, onContinue }: Props) {
  const [cinema, setCinema] = useState(() => OWNER_EDITION && new URLSearchParams(location.search).get("aberturas") === "1");
  const [screen, show] = useState<Screen | null>(null);
  useEffect(()=>{
    if (OWNER_EDITION && new URLSearchParams(location.search).get("treinos") === "1" && !cinema) {
      show("practice");
    }
  },[]);
  useEffect(() => {
    if (!OWNER_EDITION) return;
    const url = new URL(location.href);
    if (url.searchParams.has("aberturas") || url.searchParams.has("treinos")) {
      url.searchParams.delete("aberturas");
      url.searchParams.delete("treinos");
      history.replaceState(history.state,"",url);
    }
  },[]);
  const [prefs] = useState(loadPrefs);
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
      if (cinema || screen || e.ctrlKey || e.metaKey || e.altKey || !nav.current) return;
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
  }, [screen, cinema]);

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

  const titles = { practice: OWNER_EDITION ? "Treinos e visitas" : "", developer: OWNER_EDITION ? "Desenvolvedor" : "", new: "Novo mundo", library: "Meus mundos", same: "Nova alma", guide: "Como jogar", options: "Configurações" };
  return <main className={"nv-gate" + (prefs.steady ? " nv-steady" : "")}>
    <div className="nv-scenery" aria-hidden />
    <div className="nv-embers" aria-hidden>
      {Array.from({ length: 24 }, (_, i) => <i key={i} style={{
        left: ((i * 41 + 9) % 97) + "%", bottom: ((i * 17 + 4) % 48) + "%",
        animationDelay: -(i % 12) + "s", animationDuration: 6 + (i % 8) + "s",
        "--drift": (i % 2 ? 1 : -1) * (15 + (i % 5) * 10) + "px",
      } as CSSProperties}/>)}
    </div>
    <small className="nv-revision">{SOLO ? "Solo · " + SOLO_VERSION.split("-")[0] : "v" + version}</small>
    <div className="nv-tools">
      {OWNER_EDITION && onDeveloper && <button type="button" className="nv-owner" aria-label="??? · Desenvolvedor" onClick={() => show("developer")}>
        <svg viewBox="0 0 28 24" width="26" height="23" fill="currentColor" aria-hidden>
          <path d="M1 2Q3 10 11 13L14 19 17 13Q25 10 27 2L17 7 14 13 11 7Z"/>
          <path d="M3 11Q5 17 12 18L9 14ZM25 11Q23 17 16 18L19 14ZM14 20l1.5 1.5L14 23l-1.5-1.5Z"/>
        </svg>{DEV_NAME}
      </button>}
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
          onClick={() => existing ? onContinue() : candidate === null ? show("new") : onBorn(false)}>
          <span>{existing ? "Continuar" : "Entrar no mundo"}</span>
        </button>
        {existing && <p className="nv-current">{existing.unborn ? "Escolher classe" : classById(existing.soul.cls).name + " · " + raceById(existing.soul.race).name} · Nv. {existing.level}</p>}
        <button type="button" onClick={() => show("new")}><Compass />{existing ? "Novo mundo" : "Escolher semente"}</button>
        {(existing || copies.length > 0) && <button type="button" onClick={() => show("library")}><Map />Meus mundos</button>}
        <button type="button" onClick={() => show("options")}><Settings />Configurações</button>
        <button type="button" onClick={() => show("guide")}><BookOpen />Como jogar</button>
      </nav>
    </div>
    {OWNER_EDITION && cinema && <EntranceGallery close={()=>setCinema(false)}/>}
    {screen && <Panel key={typeof screen === "string" ? screen : screen.key} title={typeof screen === "string" ? titles[screen] : "Ativar mundo salvo"} close={close}>
      {OWNER_EDITION && screen === "developer" && onDeveloper && <>
        <div className="nv-trials">
          <button type="button" className="nv-line" onClick={() => show("practice")}><Swords /><span>Treinos e visitas</span></button>
          <button type="button" className="nv-line" onClick={()=>{close();setCinema(true)}}><Film/><span>Aberturas dos chefes</span></button>
        </div>
        <PrivateHero enter={onDeveloper} desk={desk}/>
      </>}
      {OWNER_EDITION && screen === "practice" && <section className="nv-trials">
        <p>Ao sair do treino, a campanha continua de onde parou.</p>
        {onSpar && <div className="nv-spar">
          <h3><Swords/> Duelo de treino</h3>
          <p>Enfrente o Bandido da Estrada. {desk ? "Segure T para bloquear. Aperte T" : "Segure o escudo para bloquear. Toque nele"} antes do corte e ataque de perto para dar uma riposta.</p>
          <div>{(["leve","média","pesada"] as const).map((band,i)=>
            <button key={band} type="button" onClick={()=>onSpar(band)}><strong>{["Leve","Média","Pesada"][i]}</strong><small>{["Broquel","Escudo","Torre"][i]}</small><small>{safeMillis(band)} ms</small></button>)}</div>
          <small>Os tempos indicam a proteção ao rolar. A torre bloqueia sem aparar. Troque as peças na mochila.</small>
        </div>}
        <button className="nv-line" type="button" onClick={onEclipseTrial}><Waves /><span>Orvath<small>Enfrente o leviatã no Lago do Eclipse.</small></span></button>
        <button className="nv-line" type="button" onClick={onChorus}><Eye /><span>O Coro<small>Responda ao visitante no Mundo Invertido.</small></span></button>
        <button className="nv-line" type="button" onClick={onCorruption}><Flame /><span>Corrompidos<small>Chegue perto da casa e siga o Mímico até a torre.</small></span></button>
        {onOpenSky && <button className="nv-line" type="button" onClick={onOpenSky}><Feather /><span>Treinar voo livre<small>Comece no ar sobre Valdória e pratique as manobras com asas.</small></span></button>}
        <button className="nv-line" type="button" onClick={onUnderFlight}><Feather /><span>Voo no Mundo Invertido<small>Atravesse o cânion por cima do rio.</small></span></button>
        <button className="nv-line" type="button" onClick={onVisit}><Castle /><span>Castelo de Valdória<small>Explore a cidade, as casas e as muralhas.</small></span></button>
      </section>}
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
