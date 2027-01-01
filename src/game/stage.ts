import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Stage as LegendStage } from "./legend-stage";
import { classById, domsOf, legendOf, type Act, type Dom } from "@/game/classes";
import type { Soul } from "@/game/content";
import { prepareHD } from "./hd-model";
import { loadPrefs } from "./prefs";
import { autoQuality } from "./quality";
import { Hero } from "@/game/hero";
import { Vfx } from "@/game/vfx";

const point = new THREE.Vector3();
const eye = new THREE.Vector3();

// Guardar os vértices extremos de cada junta só na troca de modelo. Medir
// esses pontos já articulados custa bem menos que varrer a pele a cada giro.
function outline(mesh: THREE.Mesh) {
  const { position, skinIndex } = mesh.geometry.attributes;
  // O chicote tem poucos pontos e muda de forma a cada quadro.
  if (!skinIndex && !mesh.frustumCulled)
    return { mesh, indices: Array.from({ length: position.count }, (_, i) => i) };
  const indices: number[] = [];
  const limits: number[] = [];
  function record(j: number, value: number, i: number) {
    if (value < (limits[j] ?? Infinity)) {
      limits[j] = value;
      indices[j] = i;
    }
    if (value > (limits[j + 1] ?? -Infinity)) {
      limits[j + 1] = value;
      indices[j + 1] = i;
    }
  }
  for (let i = 0; i < position.count; i++) {
    const offset = skinIndex ? 6 * skinIndex.getX(i) : 0;
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    record(offset, x, i);
    record(offset + 2, y, i);
    record(offset + 4, z, i);
    if (!skinIndex) {
      // Diagonais para as quinas de livros, martelos e escudos.
      record(6, x + y + z, i);
      record(8, x + y - z, i);
      record(10, x - y + z, i);
      record(12, x - y - z, i);
    }
  }
  return { mesh, indices: indices.filter(Number.isInteger) };
}

/** Palco da tela de nascimento: o herói de perto, girando no dedo e mostrando os dons. */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  private readonly vfx: Vfx;
  private readonly timer = new THREE.Timer();
  private readonly ro: ResizeObserver;
  private hero: Hero | null = null;
  private cancel?: () => void;
  private soul: Soul | null = null;
  private yaw = 0.19;
  private grab: { id: number; x: number } | null = null;
  private t = 0;
  private shownAt = 0;
  private legend?: LegendStage;
  private show: { dom: Dom; t: number; next: number } | null = null;
  private queue: Dom[] = [];
  private zoom = 0;
  private near = 0;
  private outlines: ReturnType<typeof outline>[] = [];
  private readonly rigidParts: THREE.Mesh[] = [];
  private z = 0;
  private y = 0;
  private hop: { v: number; y: number } | null = null;
  private dash: { v: number; left: number } | null = null;
  private readonly empty = new THREE.Object3D();
  private readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private readonly lighting?: THREE.WebGLRenderTarget;

  private readonly steady: boolean;
  private readonly minimal: boolean;
  private readonly light: boolean;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const { quality, rung: saved, steady } = loadPrefs();
    this.steady = steady;
    const mobile = window.matchMedia("(pointer: coarse)").matches;
    const { rung } = autoQuality(mobile, saved);
    this.minimal = quality === "minima" || (quality === "auto" && rung >= 6);
    this.light = this.minimal || quality === "leve" || (quality === "auto" && (mobile || rung >= 4));
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.light, alpha: true });
    this.renderer.shadowMap.enabled = !this.minimal;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Luz indireta pré-filtrada uma vez por palco. Mantém o reflexo do metal durante o giro.
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    if (!this.minimal && (this.renderer.extensions.has("EXT_color_buffer_float") || this.renderer.extensions.has("EXT_color_buffer_half_float"))) {
      const room = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.lighting = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 });
      this.scene.environment = this.lighting.texture;
      this.scene.environmentIntensity = 0.28;
      room.dispose();
      pmrem.dispose();
    }
    this.scene.add(new THREE.HemisphereLight(0xd5e3ff, 0x765c53, this.lighting ? 0.36 : 1.55));
    const key = new THREE.DirectionalLight(0xffe2c4, 1.92);
    key.position.set(-3.8, 5.2, 4.1);
    key.castShadow = !this.minimal;
    key.shadow.mapSize.setScalar(this.light ? 512 : 1024);
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 2.7, bottom: -0.85, near: 1, far: 12 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.00028;
    key.shadow.normalBias = 0.005;
    const back = new THREE.DirectionalLight(0xb1ceff, 2.42);
    back.position.set(2, 2.7, -3.5);
    const fill = new THREE.DirectionalLight(0xf7e1cf, 0.33);
    fill.position.set(3.5, 1.3, 3.1);
    this.scene.add(key, back, fill);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.26 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.003;
    this.floor.receiveShadow = true;
    if (!this.minimal) this.scene.add(this.floor);
    this.vfx = new Vfx(this.scene);
    this.timer.connect(document);
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    let last = -Infinity;
    this.renderer.setAnimationLoop((now) => {
      if (this.light && now - last < 1000/30 - 1 && !this.grab) return;
      last = now;
      this.timer.update();
      this.step(Math.min(0.05, this.timer.getDelta()));
      this.renderer.render(this.scene, this.camera);
    });
  }

  private down = (e: PointerEvent) => {
    this.grab = { id: e.pointerId, x: e.clientX };
    this.canvas.setPointerCapture(e.pointerId);
  };
  private move = (e: PointerEvent) => {
    if (this.grab?.id !== e.pointerId) return;
    this.yaw += (e.clientX - this.grab.x) * 0.012;
    this.grab.x = e.clientX;
  };
  private up = (e: PointerEvent) => {
    if (this.grab?.id === e.pointerId) this.grab = null;
  };

  private resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const budget = this.minimal ? 360000 : this.light ? 680000 : 2400000;
    const ratio = Math.min(window.devicePixelRatio || 1, this.minimal ? 1 : this.light ? 1.35 : 2, Math.sqrt(budget / (w*h)));
    this.renderer.setDrawingBufferSize(w, h, ratio);
    this.camera.aspect = w / h;
    this.camera.position.z = 0;
    this.camera.updateProjectionMatrix();
  }

  set(soul: Soul, detail?: (state: "loading"|"ready"|"base"|"failed") => void) {
    const same = this.soul && this.soul.developer === soul.developer && this.soul.race === soul.race && this.soul.cls === soul.cls && JSON.stringify(this.soul.look) === JSON.stringify(soul.look);
    if (same && this.hero) {
      this.soul = soul;
      detail?.("ready");
      return;
    }
    if (this.soul?.cls !== soul.cls || this.soul.race !== soul.race) {
      // A guarda lateral da duelista já aponta o florete à direita.
      this.yaw = soul.cls === "duelista" ? -0.04 : 0.19;
      this.grab = null;
    }
    this.cancel?.();
    this.legend = undefined;
    this.vfx.clearPreview();
    this.hero?.dispose();
    this.hero = null;
    this.outlines = [];
    this.rigidParts.length = 0;
    this.soul = soul;
    this.show = null;
    this.queue = [];
    detail?.("loading");
    this.cancel = prepareHD(soul, () => {
      this.place(new Hero(soul));
      detail?.("ready");
    }, () => detail?.("failed"));
  }

  private place(next: Hero) {
    this.hero = next;
    this.shownAt = this.t;
    this.rigidParts.length = 0;
    next.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.receiveShadow = true;
      this.outlines.push(outline(o));
      if (o.frustumCulled) this.rigidParts.push(o);
    });
    this.zoom = this.near;
    this.camera.position.z = 0;
    this.scene.add(next.group);
    this.show = null;
    this.hop = this.dash = null;
    this.y = this.z = 0;
    this.face(this.near === 1);
  }

  /** De perto para rosto e cabelo; de longe para o resto. */
  face(on: boolean) {
    if (on && !this.near) this.vfx.clearPreview();
    this.near = on ? 1 : 0;
    // A arma na mão taparia o rosto.
    this.hero?.hold(on ? this.empty : null);
    for (const part of this.rigidParts) part.visible = !on;
    if (on) {
      this.legend = undefined;
      this.show = null;
      this.queue = [];
      this.hop = this.dash = null;
      this.z = this.y = 0;
    }
  }

  play(index: number) {
    if (!this.soul || !this.hero) return;
    this.start(domsOf(this.soul.cls, this.soul.dom)[index]);
  }

  /** A sequência de golpes da classe, um atrás do outro. */
  combo() {
    if (!this.soul || !this.hero) return;
    const c = classById(this.soul.cls);
    const b = c.basic;
    const doms = b.clips.map((clip, i): Dom => ({
      id: clip, name: "", blurb: "", cost: 0, cd: 0, clip, dur: b.durs[i % b.durs.length] * 1.15,
      acts: b.shot
        ? [c.id === "eletromante" ? { at: 0.42, k: "chain", n: 2 } : { at: 0.42, k: "bolt", shape: b.shot.shape, v: Math.min(18, b.shot.speed), n: b.shot.n, s: b.shot.s }]
        : [{ at: 0.42, k: "cut", r: b.range * 0.8, s: b.arc, look: b.look }],
    }));
    this.start(doms[0]);
    this.queue = doms.slice(1);
  }

  private start(dom: Dom) {
    this.legend = undefined;
    this.vfx.endLegend();
    this.queue = (dom.next ?? []).map((n) => ({ ...dom, ...n, next: undefined }));
    this.show = { dom, t: 0, next: 0 };
    if (dom.name && this.soul && !dom.acts[0]?.k.startsWith("legend:")) this.vfx.windup(this.soul.cls, dom.id.endsWith("U"), dom.dur, 0, this.y, 0);
    this.face(false);
    this.yaw = Math.max(-0.7, Math.min(1, Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw))));
    if (this.soul && dom.acts[0]?.k.startsWith("legend:")) {
      const id = this.soul.cls;
      this.legend = LegendStage.preview(legendOf(id), classById(id).hue, this.yaw);
    }
  }

  private step(dt: number) {
    this.t += dt;
    const hero = this.hero;
    if (!hero) return;
    const g = hero.group;
    let clip: { id: string; u: number } | null = null;
    const s = this.show;
    if (s) {
      s.t += dt;
      const u = s.t / s.dom.dur;
      while (s.next < s.dom.acts.length && s.dom.acts[s.next].at <= u) {
        const a = s.dom.acts[s.next++];
        if (a.k.startsWith("legend:")) continue;
        // O alcance encolhe para caber no palco.
        const fit: Act = { ...a, of: a, r: a.r ? Math.min(2.6, a.r) : undefined, d: a.d ? Math.sign(a.d) * Math.min(1.9, Math.abs(a.d)) : undefined };
        this.vfx.act(fit, { x: g.position.x, y: this.y, z: g.position.z, yaw: this.yaw + Math.PI, hue: classById(this.soul!.cls).hue, hero, solo: true });
        if (a.k === "leap") this.hop = { v: (a.v ?? 7) * 0.62, y: 0 };
        if (a.k === "dash" || a.k === "blink") this.dash = { v: 9 * Math.sign(a.d ?? 1), left: 0.14 };
      }
      clip = { id: s.dom.clip, u: Math.min(1, u) };
      if (u >= 1) {
        const next = this.queue.shift();
        this.show = next ? { dom: next, t: 0, next: 0 } : null;
      }
    }
    if (this.hop) {
      this.hop.v -= 16 * dt;
      this.y += this.hop.v * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.hop = null;
      }
    }
    if (this.dash && this.dash.left > 0) {
      this.dash.left -= dt;
      this.z += this.dash.v * dt;
    } else this.z *= Math.exp(-dt * (this.show ? 0.5 : 5));
    g.position.set(Math.sin(this.yaw) * this.z, this.y, Math.cos(this.yaw) * this.z);
    g.rotation.y = this.yaw;
    hero.charge(classById(this.soul!.cls).hue, clip && s && s.dom.name ? Math.min(1, clip.u * 2.4) * 0.5 : 0);
    hero.pose({ t: this.t, dt, legend:this.legend, steady: this.steady, portraitAge: this.t - this.shownAt, phase: 0, speed: 0, grounded: true, vy: 0, roll: "none", rollU: 0, clip });
    if (this.legend) {
      this.legend.advance(dt);
      if (this.legend.finished) {
        this.vfx.endLegend();
        this.legend = undefined;
      } else this.vfx.paintLegend(this.legend);
    }
    this.vfx.update(dt);

    this.zoom += (this.near - this.zoom) * (1 - Math.exp(-dt * 7));
    this.frame(hero, dt);
  }

  private frame(hero: Hero, dt: number) {
    hero.group.updateMatrixWorld(true);
    const { aspect, fov } = this.camera;
    const fy = 1 / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 0.86);
    const fx = fy / aspect;
    const tilt = 0.055, c = Math.cos(tilt), s = Math.sin(tilt);
    const p = point;
    eye.setFromMatrixPosition(hero.bones.lids.matrixWorld);
    const head = hero.height * hero.dims.headR;
    const faceX = eye.x, faceY = c * eye.y - s * eye.z - head * 0.025;
    let portrait = s * eye.y + c * eye.z + head * 0.98;
    let right = -Infinity, left = -Infinity, top = -Infinity, bottom = -Infinity;
    for (const { mesh, indices } of this.outlines) {
      if (!mesh.visible) continue;
      for (const i of indices) {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
        const y = c * p.y - s * p.z;
        const z = s * p.y + c * p.z;
        // Os quatro planos laterais da câmera levam em conta a profundidade
        // da arma. Uma ponta na direção do observador ocupa mais espaço.
        right = Math.max(right, z + p.x * fx);
        left = Math.max(left, z - p.x * fx);
        top = Math.max(top, z + y * fy);
        bottom = Math.max(bottom, z - y * fy);
        if (mesh === hero.mesh && hero.mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(i)] === hero.bones.head) {
          // No retrato, incluir chifres, orelhas e focinho. Cabelos compridos
          // abaixo do ombro não devem afastar a câmera do rosto.
          portrait = Math.max(portrait, z + Math.max(Math.abs(p.x - faceX) * fx, (y - faceY) * fy));
        }
      }
    }
    const full = Math.max(top + bottom, right + left) * 0.5;
    const x = THREE.MathUtils.clamp(hero.group.position.x, (right - full) / fx, (full - left) / fx);
    const y = (top - bottom) * 0.5 / fy;
    // Abra o enquadramento até conter a técnica inteira, inclusive no retrato.
    const panorama = this.legend && !this.legend.move.mobile ? Math.min(1, this.legend.time * 3.6,
      (this.legend.move.duration - this.legend.time) * 2.8) : 0;
    const targetX = THREE.MathUtils.lerp(x, faceX, this.zoom) + panorama * (this.legend?.center[0] ?? 0);
    const targetY = THREE.MathUtils.lerp(y, faceY, this.zoom) + panorama * 2.35;
    const close = THREE.MathUtils.lerp(full + (this.show ? 0.6 : 0), portrait, this.zoom);
    const dist = THREE.MathUtils.lerp(close, Math.min(49, Math.max(7 * fx, 5.5 * fy) + 5), panorama);
    const cam = this.camera.position;
    const k = cam.z && !this.grab ? 1 - Math.exp(-dt * (this.show ? 6 : 12)) : 1;
    cam.lerp(p.set(targetX, c * targetY + s * dist, c * dist - s * targetY), k);
    this.camera.rotation.x = -tilt;
  }

  dispose() {
    this.cancel?.();
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.timer.disconnect();
    this.canvas.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.up);
    this.vfx.dispose();
    this.hero?.dispose();
    this.rigidParts.length = 0;
    this.outlines = [];
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.scene.traverse(o => { if (o instanceof THREE.DirectionalLight) o.shadow.dispose(); });
    this.scene.environment = null;
    this.lighting?.dispose();
    this.renderer.dispose();
  }
}
