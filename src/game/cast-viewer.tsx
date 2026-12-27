import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Scan, ScanFace, Swords, X, ZoomIn } from "lucide-react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createMobPreview, mobList } from "./mob-gallery";
import { Stage } from "./stage";
import { acquireHD, prepareHD } from "./hd-model";
import { portrait } from "./portrait-rig";
import { ROSTER } from "./roster";
import { classById, SOUL_DOMS } from "./classes";
import { raceById } from "./races";
import { bossList, loadBoss, type BossActor } from "./boss-model";

type Status = "loading" | "ready" | "failed" | "webgl";
type Creature = BossActor | ReturnType<typeof createMobPreview>;
type Inspector = {
  select(id: number, boss?: (typeof bossList)[number], mob?: (typeof mobList)[number]): void;
  focus(close: boolean): void;
  effects?(on: boolean): void;
  action(): void;
  dispose(): void;
};
const heroes = ROSTER.map((p) => classById(p.cls).name);

function heroInspector(canvas: HTMLCanvasElement, status: (value: Status) => void): Inspector {
  const stage = new Stage(canvas);
  return {
    select(id) {
      stage.face(false);
      stage.set({ ...ROSTER[id - 1], dom: SOUL_DOMS[0].id, ranks: ["C", "C", "C", "C"] }, (s) =>
        status(s === "base" ? "failed" : s),
      );
    },
    action: () => stage.combo(),
    focus: (on) => stage.face(on),
    dispose: () => stage.dispose(),
  };
}

// A caixa de repouso não inclui a espada estendida ou a órbita de Ysmir.
// Amostre a malha articulada só na entrada e recalcule a distância apenas
// quando o jogador girar o modelo ou redimensionar a janela.
function bossFraming(actor: Creature, camera: THREE.PerspectiveCamera) {
  const points: number[] = [];
  const point = new THREE.Vector3();
  for (const progress of [null, null, null, null, 0.25, 0.47]) {
    actor.animate(progress === null ? 3.8 / 4 : 0, progress);
    actor.group.updateMatrixWorld(true);
    actor.group.traverse((part) => {
      if (!(part instanceof THREE.SkinnedMesh)) return;
      for (let i = 0; i < part.geometry.attributes.position.count; i += 7) {
        part.getVertexPosition(i, point).applyMatrix4(part.matrixWorld);
        points.push(point.x, Math.abs(point.y - actor.height * 0.5), point.z);
      }
    });
  }
  const focal = 1.15 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let angle = NaN,
    aspect = 0,
    distance = 0;
  return (yaw: number) => {
    if (yaw === angle && aspect === camera.aspect) return distance;
    angle = yaw;
    aspect = camera.aspect;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    distance = actor.height;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i] * c + points[i + 2] * s;
      const z = points[i + 2] * c - points[i] * s;
      distance = Math.max(distance, Math.max(Math.abs(x) / aspect, points[i + 1]) * focal + z);
    }
    return distance;
  };
}

// O estúdio usa os modelos do mundo sem criar entidades na partida salva.
function guestInspector(canvas: HTMLCanvasElement, status: (value: Status) => void): Inspector {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.91;
  const scene = new THREE.Scene();
  let lighting: THREE.WebGLRenderTarget | undefined;
  if (
    renderer.extensions.has("EXT_color_buffer_float") ||
    renderer.extensions.has("EXT_color_buffer_half_float")
  ) {
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    lighting = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 });
    scene.environment = lighting.texture;
    scene.environmentIntensity = 0.32;
    room.dispose();
    pmrem.dispose();
  }
  const camera = new THREE.PerspectiveCamera(30, 1, 0.03, 200);
  const key = new THREE.DirectionalLight(0xffe3c4, 1.97);
  // Sombra projetada pela geometria real, inclusive os espaços entre as asas.
  const shadows = window.matchMedia("(pointer:fine)").matches;
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      left: -3.3,
      right: 3.3,
      top: 3.55,
      bottom: -3.05,
      near: 0.1,
      far: 14,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.006;
    key.shadow.bias = -0.00037;
  }
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight(0xb1d3ff, 2.25);
  rim.position.set(2, 3, -3);
  scene.add(key, rim, new THREE.HemisphereLight(0xdceaff, 0x8b6f57, lighting ? 0.73 : 1.62));
  const resize = () => {
    const w = Math.max(canvas.clientWidth, 1),
      h = Math.max(canvas.clientHeight, 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let actor: ReturnType<typeof portrait> | undefined;
  let creature: Creature | undefined;
  let effectsOn = true;
  let framing: ReturnType<typeof bossFraming> | undefined;
  let request = 0;
  let attack: number | null = null;
  let cancel: (() => void) | undefined, release: (() => void) | undefined;
  let drag: { id: number; x: number } | undefined;
  let yaw = 0,
    winged = false,
    zoom = 0,
    close = false,
    turn = 0;
  let last = performance.now(),
    seconds = 0;
  const down = (e: PointerEvent) => {
    drag = { id: e.pointerId, x: e.clientX };
    canvas.setPointerCapture(e.pointerId);
    turn = 0;
  };
  const move = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    yaw += (e.clientX - drag.x) * 0.012;
    drag.x = e.clientX;
  };
  const up = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) drag = undefined;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  function remove() {
    request++;
    creature?.dispose();
    creature = undefined;
    framing = undefined;
    attack = null;
    cancel?.();
    actor?.dispose();
    release?.();
    actor = release = cancel = undefined;
  }
  function drawBoss(dt: number) {
    if (!creature || !framing) return;
    if (attack !== null) attack = attack >= 1 ? null : Math.min(1, attack + dt / 1.3);
    creature.animate(dt, attack);
    creature.group.rotation.y = yaw;

    const { height } = creature;
    const center = height * (0.5 + 0.12 * zoom);
    camera.position.set(0, center + 0.09 * height, framing(yaw) * (1 - 0.45 * zoom));
    camera.lookAt(0, center, 0);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    zoom += ((close ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 9));
    if (creature) return drawBoss(dt);
    if (!actor) return;
    seconds += dt;
    if (turn > 0) {
      const step = Math.min(turn, dt * 1.75);
      yaw += step;
      turn -= step;
    }
    actor.mesh.rotation.y = yaw;
    const beat = Math.sin(2.1 * seconds);
    if (winged) {
      actor.mesh.position.y = 0.04 + 0.024 * beat;
      actor.joint.head.rotation.y = 0.05 * Math.sin(seconds * 0.68);
      actor.joint.spine.rotation.x = 0.012 * beat;
      for (const [side, sign] of [
        ["L", 1],
        ["R", -1],
      ] as const) {
        actor.joint["wing" + side].rotation.set(
          0.055 + 0.035 * beat,
          sign * (0.06 + 0.08 * beat),
          sign * (0.065 + 0.065 * beat),
        );
      }
    } else actor.lookAtVisitor(seconds, 0.08 * Math.sin(seconds * 0.6));
    const distance = winged
      ? Math.max(4.3, 3.75 / camera.aspect)
      : Math.max(3.78, 1.48 / camera.aspect);
    const near = Math.max(1.05, 0.81 / camera.aspect);
    const center = (winged ? 0.93 : 0.85) * (1 - zoom) + (winged ? 1.61 : 1.535) * zoom;
    camera.position.set(0, center + 0.075, distance * (1 - zoom) + near * zoom);
    camera.lookAt(0, center, 0);
    renderer.render(scene, camera);
  });
  return {
    select(id, boss, mob) {
      remove();
      winged = id === 42;
      yaw = 0.15;
      zoom = turn = seconds = 0;
      close = false;
      renderer.clear();
      if (mob) {
        const model = createMobPreview(mob.kind);
        creature = model;
        framing = bossFraming(model, camera);
        yaw = model.depth > model.width ? 0.59 : 0.29;
        scene.add(model.group);
        drawBoss(0);
        status("ready");
        return;
      }
      if (boss) {
        const ticket = request;
        loadBoss(boss.kind, boss.veil)
          .then((model) => {
            if (ticket !== request) {
              model.dispose();
              return;
            }
            creature = model;
            model.effectsVisible(effectsOn ? 1 : 0);
            framing = bossFraming(model, camera);
            // De frente dá para ver os dois pares de asas de Vharoth e as duas bocas de Ignarok.
            const frontal = [
              "bossVulcao",
              "secretoDragao",
              "fornalha",
              "bossSagrado",
              "avo",
            ].includes(boss.kind);
            yaw = frontal ? 0.065 : model.depth > model.width ? 0.307 : 0.1;
            scene.add(model.group);
            drawBoss(0);
            status("ready");
          })
          .catch(() => {
            if (ticket !== request) return;
            remove();
            status("failed");
          });
        return;
      }
      if (id !== 31 && id !== 42) throw Error("Personagem desconhecido");
      cancel = prepareHD(
        id,
        () => {
          const hd = acquireHD(id, {
            tint: { flash: { value: new THREE.Color(0) }, fade: { value: 1 } },
          });
          release = hd.release;
          actor = portrait(id, hd.body, hd.material);
          scene.add(actor.mesh);
          status("ready");
        },
        () => status("failed"),
      );
    },
    effects(on) {
      effectsOn = on;
      if (creature && "effectsVisible" in creature) creature.effectsVisible(on ? 1 : 0);
    },
    focus: (on) => {
      close = on;
    },
    action: () => {
      if (creature) attack = 0;
      else turn = 2 * Math.PI;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      remove();
      key.shadow.dispose();
      lighting?.dispose();
      renderer.dispose();
    },
  };
}

export function CastViewer({ onBack }: { onBack: () => void }) {
  const [hero, setHero] = useState(1);
  const section = new URLSearchParams(window.location.search).get("aba");
  const [guest, setGuest] = useState<0 | 31 | 42 | "boss" | "mob">(
    section === "chefes" ? "boss" : section === "criaturas" ? "mob" : 0,
  );
  const [vfx, setVfx] = useState(true);
  const [mobIndex, setMobIndex] = useState(0);
  const [bossIndex, setBossIndex] = useState(0);
  const [status, setStatus] = useState<Status>("loading");
  const [close, setClose] = useState(false);
  const [attempt, retry] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const inspector = useRef<Inspector | null>(null);
  const studio = guest !== 0;
  const visiting = guest === 31 || guest === 42;
  const boss = guest === "boss" ? bossList[bossIndex] : undefined;
  const mob = guest === "mob" ? mobList[mobIndex] : undefined;
  const list = mob ? mobList : bossList;
  const select = mob ? setMobIndex : setBossIndex;
  const selected = guest === "boss" ? bossIndex : guest === "mob" ? mobIndex : guest || hero;
  useEffect(() => {
    const element = canvas.current!;
    const lost = () => setStatus("webgl");
    element.addEventListener("webglcontextlost", lost);
    try {
      inspector.current = (studio ? guestInspector : heroInspector)(element, setStatus);
    } catch {
      setStatus("webgl");
    }
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      const initialized = inspector.current !== null;
      inspector.current?.dispose();
      inspector.current = null;
      // Não invalidar o canvas quando o React apenas repete o efeito em desenvolvimento.
      if (initialized && !element.isConnected)
        element.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [studio, attempt]);

  useEffect(() => {
    if (!inspector.current) return;
    setClose(false);
    setStatus("loading");
    try {
      inspector.current.select(selected, boss, mob);
    } catch {
      setStatus("failed");
    }
  }, [selected, boss, mob, attempt, studio]);
  useEffect(() => {
    inspector.current?.effects?.(vfx);
  }, [vfx, studio, attempt]);

  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", back);
    return () => window.removeEventListener("keydown", back);
  }, [onBack]);

  const ready = status === "ready";
  const title =
    mob?.name ??
    boss?.name ??
    (guest === 31 ? "Lia" : guest === 42 ? "Celestial" : heroes[hero - 1]);
  const subtitle = mob
    ? "Criatura do bestiário"
    : (boss?.category ??
      (guest === 31
        ? "Aldeã do acampamento"
        : guest === 42
          ? "Inimiga do bioma Sagrado"
          : raceById(ROSTER[hero - 1].race).name));
  const tab =
    "h-11 min-w-9 rounded-full px-1 min-[390px]:px-2 sm:px-3 text-xs min-[390px]:text-sm font-medium aria-pressed:bg-[#f6c475] aria-pressed:text-[#20180d]";
  const button =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-fg disabled:opacity-50";
  return (
    <main className="nv-birth game-lock absolute inset-0 flex flex-col bg-bg">
      <header className="safe-t relative flex shrink-0 items-center justify-center border-b border-line px-2 pb-2">
        <nav
          aria-label="Modelos 3D"
          className="mr-10 flex flex-wrap items-center justify-center gap-0 sm:mr-0 sm:gap-1"
        >
          <button type="button" className={tab} aria-pressed={!studio} onClick={() => setGuest(0)}>
            Heróis
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={guest === "boss"}
            onClick={() => setGuest("boss")}
          >
            Chefes
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={guest === "mob"}
            onClick={() => setGuest("mob")}
          >
            Criaturas
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={guest === 31}
            onClick={() => setGuest(31)}
          >
            Lia
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={guest === 42}
            onClick={() => setGuest(42)}
          >
            Celestial
          </button>
        </nav>
        <button
          type="button"
          className="nv-icon absolute right-2"
          onClick={onBack}
          aria-label="Voltar ao menu"
        >
          <X />
        </button>
      </header>
      <div className="relative min-h-0 flex-1 bg-[#07131f]">
        <canvas
          key={Number(studio) + "-" + attempt}
          ref={canvas}
          aria-label={title + " em 3D"}
          className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />
        {ready && boss && (
          <button
            className="absolute right-3 top-3 min-h-11 rounded-full border border-line bg-bg/90 px-4 text-sm text-fg aria-pressed:text-accent"
            aria-pressed={vfx}
            type="button"
            onClick={() => setVfx((v) => !v)}
          >
            {vfx ? "Ocultar efeitos" : "Mostrar efeitos"}
          </button>
        )}
        {!ready && (
          <div
            role="status"
            className="absolute inset-0 grid place-content-center gap-3 bg-[#07131f] px-5 text-center"
          >
            {status === "loading" ? (
              <p className="text-accent">Preparando {title}…</p>
            ) : (
              <>
                <p className="max-w-sm text-sm text-fg">
                  {status === "webgl"
                    ? "O 3D precisa de WebGL 2. No iPhone, abra o jogo no Safari."
                    : "Não foi possível carregar o modelo. Confira a conexão."}
                </p>
                <button type="button" onClick={() => retry((v) => v + 1)} className={button}>
                  Tentar novamente
                </button>
              </>
            )}
          </div>
        )}
        {!studio && (
          <>
            <button
              type="button"
              aria-label="Classe anterior"
              className="nv-icon absolute left-2 top-1/2 -translate-y-1/2"
              onClick={() => setHero(hero === 1 ? heroes.length : hero - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Próxima classe"
              className="nv-icon absolute right-2 top-1/2 -translate-y-1/2"
              onClick={() => setHero((hero % heroes.length) + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <footer className="safe-b flex shrink-0 flex-col items-center justify-center gap-2 border-t border-line px-3 pt-2 landscape:flex-row landscape:gap-6">
        <div className="min-w-0 max-w-full text-center">
          {boss || mob ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={mob ? "Criatura anterior" : "Chefe anterior"}
                className="nv-icon shrink-0"
                onClick={() => select((selected + list.length - 1) % list.length)}
              >
                <ChevronLeft />
              </button>
              <select
                value={selected}
                onChange={(e) => select(Number(e.target.value))}
                aria-label={mob ? "Escolher criatura" : "Escolher chefe"}
                className="h-11 min-w-0 rounded-md border border-line bg-bg px-2 font-display text-base text-accent sm:text-lg"
              >
                {list.map(({ name }, i) => (
                  <option key={i} value={i}>
                    {String(i + 1).padStart(2, "0")} · {name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={mob ? "Próxima criatura" : "Próximo chefe"}
                className="nv-icon shrink-0"
                onClick={() => select((selected + 1) % list.length)}
              >
                <ChevronRight />
              </button>
            </div>
          ) : visiting ? (
            <h1 className="font-display text-xl text-accent">{title}</h1>
          ) : (
            <select
              value={hero}
              onChange={(e) => setHero(Number(e.target.value))}
              aria-label="Escolher classe"
              className="h-10 max-w-full rounded-md border border-line bg-bg px-3 font-display text-lg text-accent"
            >
              {heroes.map((name, i) => (
                <option key={i} value={i + 1}>
                  {String(i + 1).padStart(2, "0")} · {name}
                </option>
              ))}
            </select>
          )}
          <p className="mt-1 text-xs text-muted">{subtitle}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className={button}
            disabled={!ready}
            onClick={() => {
              inspector.current?.focus(!close);
              setClose(!close);
            }}
          >
            {close ? (
              <Scan size={17} />
            ) : boss || mob ? (
              <ZoomIn size={17} />
            ) : (
              <ScanFace size={17} />
            )}{" "}
            {close ? "Corpo inteiro" : boss || mob ? "Ampliar" : "Ver rosto"}
          </button>
          <button
            type="button"
            className={button}
            disabled={!ready}
            onClick={() => {
              if (!visiting) {
                inspector.current?.focus(false);
                setClose(false);
              }
              inspector.current?.action();
            }}
          >
            {!visiting && <Swords size={17} />}{" "}
            {visiting ? "Girar 360°" : boss || mob ? "Atacar" : "Golpes"}
          </button>
        </div>
        <p className="text-xs text-muted landscape:hidden">Arraste para girar o modelo</p>
      </footer>
    </main>
  );
}
