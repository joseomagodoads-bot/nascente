import * as THREE from "three";
import type { Soul } from "./content";
import { Hero } from "./hero";
import { prepareHD } from "./hd-model";
import { ROSTER } from "./roster";
import { ChorusBody } from "./chorus-body";
import { ChorusSpells } from "./chorus-spells";
import { DistantVoice } from "./chorus-sound";
import type { Chorus } from "./chorus";

export class ChorusView {
  readonly voice = new DistantVoice();
  private scene: THREE.Scene;
  private hero?: Hero;
  private tag?: THREE.Sprite;
  private cancel?: () => void;
  private body?: ChorusBody;
  private spells?: ChorusSpells;
  private pos = new THREE.Vector3();
  private origin = new THREE.Vector3();
  private target = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }
  get ready() {
    return !!this.hero;
  }
  dress(owner: Soul, index: number, name: string) {
    this.strip();
    const options = ROSTER.filter((s) => s.cls !== owner.cls);
    const look = options[(index * 7 + name.charCodeAt(0)) % options.length];
    const soul: Soul = {
      ...owner,
      ...look,
      developer: undefined,
      look: { ...look.look, dye: (index + 1) % 4 },
    };
    const put = (hero: Hero) => {
      this.hero = hero;
      hero.group.visible = false;
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 72;
      const ctx = c.getContext("2d")!;
      ctx.font = "600 38px Outfit, sans-serif";
      ctx.textAlign = "center";
      const w = Math.min(318, ctx.measureText(name).width + 34);
      ctx.fillStyle = "#08080bc4";
      ctx.fillRect((320 - w) / 2, 6, w, 60);
      ctx.fillStyle = "#fff8ea";
      ctx.fillText(name, 160, 49, 300);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const tag = (this.tag = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false }),
      ));
      tag.visible = false;
      this.scene.add(hero.group, tag);
    };
    this.cancel = prepareHD(
      soul,
      () => put(new Hero(soul)),
      () => put(new Hero(soul, { summoned: true })),
    );
  }
  update(c: Chorus, dt: number, a: number, time: number, low: boolean, paused: boolean) {
    const p = c.host.hero;
    this.voice.update(p, c.host.yaw(), paused);
    if (this.hero && this.tag) {
      const b = c.actor,
        hero = this.hero;
      this.tag.visible = hero.group.visible = c.visible && !c.ended;
      if (c.visible) {
        const fly = c.host.airborne();
        hero.group.position.set(
          b.ox + (b.x - b.ox) * a,
          b.oy + (b.y - b.oy) * a + c.jump,
          b.oz + (b.z - b.oz) * a,
        );
        hero.group.rotation.y = b.yaw + Math.PI;
        hero.group.scale.setScalar(hero.height * 1.08);
        hero.pose({
          t: time,
          dt,
          phase: b.phase,
          speed: b.speed,
          grounded: !fly && c.jump < 0.01,
          vy: c.jump > 0 ? 2.1 : 0,
          flying: fly,
          roll: "none",
          rollU: 0,
          alert: 0,
          clip: c.typing
            ? null
            : b.speed < 0.1 && time % 7 < 1.5
              ? { id: "wave", u: (time % 7) / 1.5 }
              : null,
        });
        this.tag.position.copy(hero.group.position);
        this.tag.position.y += 2.61 * hero.height;
        const size = Math.max(
          1.7,
          Math.min(5, this.tag.position.distanceTo(this.pos.copy(p)) * 0.22),
        );
        this.tag.scale.set(size, (size * 72) / 320, 1);
      }
    }
    const f = c.fight;
    if (!f && c.seconds < c.times[10] - 8) return;
    if (!this.body) {
      this.strip();
      this.body = new ChorusBody(c.names, low);
      this.body.root.visible = false;
      this.scene.add(this.body.root);
      this.spells = new ChorusSpells(this.scene, low);
    }
    if (!f) return;
    const r = this.body.root;
    r.visible = true;
    r.position.copy(f.center);
    r.rotation.y = f.yaw;
    r.scale.setScalar(Math.max(0.001, f.scale));
    r.position.y -= (1 - f.scale) * 20;
    this.body.update(f.age, f.charge, f.anger, f.hit * 0.43);
    this.spells!.update(
      f.age,
      this.origin.copy(f.origin),
      this.target.copy(f.target),
      this.pos.set(p.x, p.y + 1, p.z),
      f.spell,
      f.spellAge,
      f.chaos,
      f.reached,
    );
  }
  private strip() {
    this.cancel?.();
    this.cancel = undefined;
    this.hero?.dispose();
    this.hero = undefined;
    if (this.tag) {
      this.tag.removeFromParent();
      this.tag.material.map?.dispose();
      this.tag.material.dispose();
      this.tag = undefined;
    }
  }
  dispose() {
    this.strip();
    this.voice.stop();
    this.body?.dispose();
    this.spells?.dispose();
  }
}
