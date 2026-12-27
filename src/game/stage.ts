import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { domsOf, type Dom } from "@/game/classes";
import { classById } from "@/game/classes";
import type { Soul } from "@/game/content";
import { prepareHD, presetNumber } from "./hd-model";
import { Hero } from "@/game/hero";
import { Vfx } from "@/game/vfx";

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
  private show: { dom: Dom; t: number; next: number } | null = null;
  private queue: Dom[] = [];
  private zoom = 0;
  private near = 0;
  private modelTop = 0;
  private readonly bounds = new THREE.Box3();
  private readonly rigidParts: THREE.Mesh[] = [];
  private z = 0;
  private y = 0;
  private hop: { v: number; y: number } | null = null;
  private dash: { v: number; left: number } | null = null;
  private readonly empty = new THREE.Object3D();
  private readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private readonly lighting?: THREE.WebGLRenderTarget;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Luz indireta pré-filtrada uma vez por palco. Mantém o reflexo do metal durante o giro.
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    if (this.renderer.extensions.has("EXT_color_buffer_float") || this.renderer.extensions.has("EXT_color_buffer_half_float")) {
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
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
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
    this.scene.add(this.floor);
    this.vfx = new Vfx(this.scene);
    this.timer.connect(document);
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.renderer.setAnimationLoop(() => {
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
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  set(soul: Soul, detail?: (state: "loading"|"ready"|"base"|"failed") => void) {
    const same = this.soul && this.soul.race === soul.race && this.soul.cls === soul.cls && JSON.stringify(this.soul.look) === JSON.stringify(soul.look);
    if (same && this.hero) return;
    this.cancel?.();
    this.hero?.dispose();
    this.hero = null;
    this.rigidParts.length = 0;
    this.soul = soul;
    this.show = null;
    this.queue = [];
    const id = presetNumber(soul);
    if (id) detail?.("loading");
    this.cancel = prepareHD(id, () => {
      this.place(new Hero(soul));
      detail?.(id ? "ready" : "base");
    }, () => detail?.("failed"));
  }

  private place(next: Hero) {
    this.hero = next;
    this.rigidParts.length = 0;
    next.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.receiveShadow = true;
      if (o === next.mesh || !o.frustumCulled) return;
      o.geometry.computeBoundingBox();
      this.rigidParts.push(o);
    });
    this.modelTop = next.mesh.geometry.boundingBox!.max.y * next.height;
    for (const child of next.mesh.children) {
      if (child instanceof THREE.SkinnedMesh && child.name === "Insígnias") {
        child.geometry.computeBoundingBox();
        this.modelTop = Math.max(this.modelTop, child.geometry.boundingBox!.max.y * next.height);
      }
    }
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
    this.near = on ? 1 : 0;
    // A arma na mão taparia o rosto.
    this.hero?.hold(on ? this.empty : null);
    for (const part of this.rigidParts) part.visible = !on;
    if (on) {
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
    this.queue = (dom.next ?? []).map((n) => ({ ...dom, ...n, next: undefined }));
    this.show = { dom, t: 0, next: 0 };
    this.face(false);
    this.yaw = Math.max(-0.7, Math.min(1, Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw))));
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
        // O alcance encolhe para caber no palco.
        const fit = { ...a, r: a.r ? Math.min(2.6, a.r) : undefined, d: a.d ? Math.sign(a.d) * Math.min(1.9, Math.abs(a.d)) : undefined };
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
    hero.pose({ t: this.t, dt, phase: 0, speed: 0, grounded: true, vy: 0, roll: "none", rollU: 0, clip });
    this.vfx.update(dt);

    this.zoom += (this.near - this.zoom) * (1 - Math.exp(-dt * 7));
    const tall = hero.height;
    const aspect = this.camera.aspect;
    const d = hero.dims;
    const eye = (d.thigh + d.shin + d.sole + d.headY + 0.1 * d.headR) * tall;
    // Um chifre ou a ponta de um cajado não deve sair da tela ao girar.
    // Medir as caixas das peças rígidas evita percorrer a pele animada a cada quadro.
    let high = Math.max(eye + 0.2 * tall, this.modelTop);
    if (!this.show && !this.near) {
      for (const part of this.rigidParts) {
        if (!part.visible || !part.geometry.boundingBox) continue;
        part.updateWorldMatrix(true, false);
        this.bounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld);
        high = Math.max(high, this.bounds.max.y + Math.max(0, this.bounds.max.z) * 0.14);
      }
    }
    high = Math.min(high, 2.57 * tall);
    const full = Math.max(2.29, 1.69 / aspect) * high + (this.show ? 0.9 : 0);
    const portrait = Math.max(0.81, 0.81 / aspect) * d.headR * tall;
    const dist = full + (portrait - full) * this.zoom;
    const look = high * 0.54 + (eye - 0.084 * tall - high * 0.54) * this.zoom;
    const cam = this.camera.position;
    const k = 1 - Math.exp(-dt * 8);
    cam.x = 0;
    cam.y += (look + 0.25 - cam.y) * (cam.z ? k : 1);
    cam.z += (dist - cam.z) * (cam.z ? k : 1);
    this.camera.lookAt(0, cam.y - 0.25 * (1 - this.zoom * 0.6), 0);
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
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.scene.traverse(o => { if (o instanceof THREE.DirectionalLight) o.shadow.dispose(); });
    this.scene.environment = null;
    this.lighting?.dispose();
    this.renderer.dispose();
  }
}
