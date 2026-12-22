import * as THREE from "three";
import { domsOf, type Dom } from "@/game/classes";
import { classById } from "@/game/classes";
import type { Soul } from "@/game/content";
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
  private soul: Soul | null = null;
  private yaw = 0.35;
  private grab: { id: number; x: number } | null = null;
  private t = 0;
  private show: { dom: Dom; t: number; next: number } | null = null;
  private queue: Dom[] = [];
  private zoom = 0;
  private near = 0;
  private z = 0;
  private y = 0;
  private hop: { v: number; y: number } | null = null;
  private dash: { v: number; left: number } | null = null;
  private readonly empty = new THREE.Object3D();
  private readonly disc: THREE.Mesh;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.add(new THREE.HemisphereLight(0xe8e2d4, 0x4a3a2c, 1.5));
    const key = new THREE.DirectionalLight(0xffe6c4, 2.6);
    key.position.set(2.4, 4.6, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.8, bottom: -1.2, near: 1, far: 12 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    const back = new THREE.DirectionalLight(0xd06a32, 1.6);
    back.position.set(-3, 2.4, -3.5);
    this.scene.add(key, back);
    this.disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.12, 48), new THREE.MeshStandardMaterial({ color: 0x4a4036, roughness: 0.95 }));
    this.disc.position.y = -0.06;
    this.disc.receiveShadow = true;
    this.scene.add(this.disc);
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

  set(soul: Soul) {
    const same = this.soul && this.soul.race === soul.race && this.soul.cls === soul.cls && JSON.stringify(this.soul.look) === JSON.stringify(soul.look);
    this.soul = soul;
    if (same) return;
    const next = new Hero(soul);
    this.hero?.dispose();
    this.hero = next;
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
  }

  play(index: number) {
    if (!this.soul) return;
    this.start(domsOf(this.soul.cls, this.soul.dom)[index]);
  }

  /** A sequência de golpes da classe, um atrás do outro. */
  combo() {
    if (!this.soul) return;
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
    const full = Math.max(4.1, aspect < 0.8 ? 3.4 / aspect : 4.1) * (0.35 + tall * 0.65) + (this.show ? 0.9 : 0);
    const dist = full + (1.75 - full) * this.zoom;
    const look = tall * 0.92 + (tall * 1.36 - tall * 0.92) * this.zoom;
    const cam = this.camera.position;
    const k = 1 - Math.exp(-dt * 8);
    cam.x = 0;
    cam.y += (look + 0.25 - cam.y) * (cam.z ? k : 1);
    cam.z += (dist - cam.z) * (cam.z ? k : 1);
    this.camera.lookAt(0, cam.y - 0.25 * (1 - this.zoom * 0.6), 0);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.timer.disconnect();
    this.canvas.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.up);
    this.vfx.dispose();
    this.hero?.dispose();
    this.disc.geometry.dispose();
    (this.disc.material as THREE.Material).dispose();
    this.renderer.dispose();
  }
}
