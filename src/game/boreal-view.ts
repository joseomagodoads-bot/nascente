import * as THREE from "three";
import { borealAim, type EclipseFight } from "./boreal";
import { createBorealRig } from "./boreal-rig";
import { BorealCounter } from "./boreal-counter";
import { BorealFX } from "./boreal-fx";
import type { Atmosphere } from "./atmosphere";
import type { Point } from "./tempest";

const HAZE = new THREE.Color(0x7995ad);
const NIGHT = new THREE.Color(0x142441);
const DEPTH = new THREE.Color(0x083356);
const SKY = new THREE.Color(0x244e78);

export class EclipseView {
  private rig?: ReturnType<typeof createBorealRig>;
  private readonly scene: THREE.Scene;
  readonly fx: BorealFX;
  private counter?: BorealCounter;
  readonly joints: THREE.Vector3[] = [];
  readonly eye = new THREE.Vector3();
  readonly mouth = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  private readonly ray = new THREE.Vector3();
  private readonly mist = new THREE.Color();
  private readonly beam: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private readonly up = new THREE.Vector3(0, 1, 0);
  private ttl = 0;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.fx = new BorealFX(scene);
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.035, 1, 6),
      new THREE.MeshBasicMaterial({
        color: 0x9dfaff,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.beam.visible = false;
    scene.add(this.beam);
  }
  pose(fight: EclipseFight | undefined, low: boolean) {
    if (!fight) {
      if (this.rig) {
        this.rig.dispose();
        this.rig = undefined;
        this.joints.length = 0;
        this.ttl = 0;
      }
      return;
    }
    if (!this.rig) {
      this.rig = createBorealRig(low);
      this.scene.add(this.rig.group);
      this.joints.push(...this.rig.joints.map(() => new THREE.Vector3()));
    }
    const r = this.rig;
    const recoil = fight.recoil;
    r.group.position.copy(fight.origin);
    r.group.position.x -= Math.sin(fight.yaw) * recoil;
    r.group.position.z -= Math.cos(fight.yaw) * recoil;
    r.group.position.y += recoil * 0.32;
    r.group.rotation.y = fight.yaw;
    r.group.updateMatrix();
    r.update(fight.swimTime, fight.exposure, fight.biteAge, fight.turn);
    for (let i = 0; i < this.joints.length; i++)
      this.joints[i].copy(r.joints[i]).applyMatrix4(r.group.matrix);
    this.eye.copy(r.eye).applyMatrix4(r.group.matrix);
    this.mouth.copy(r.mouth).applyMatrix4(r.group.matrix);
    // Na primeira passagem, enquadrar o dorso e depois seguir o crânio.
    this.target
      .copy(this.eye)
      .lerp(this.joints[19], 0.85 * (1 - THREE.MathUtils.smoothstep(fight.time, 3, 8)));
  }
  aim(camera: THREE.PerspectiveCamera, locked: boolean) {
    if (!this.rig) return;
    const dir = locked
      ? this.ray.subVectors(this.eye, camera.position).normalize()
      : camera.getWorldDirection(this.ray);
    return borealAim(this.joints, this.eye, this.mouth, camera.position, dir);
  }
  beamTo(from: Point, to: Point, critical: boolean) {
    const v = this.ray.subVectors(to, from);
    this.beam.position.copy(from).addScaledVector(v, 0.5);
    this.beam.scale.y = v.length();
    this.beam.quaternion.setFromUnitVectors(this.up, v.normalize());
    this.beam.material.color.setHex(critical ? 0xffedaf : 0x6deeff);
    this.ttl = 0.22;
  }
  update(
    air: Atmosphere,
    dt: number,
    time: number,
    player: Point,
    fight: EclipseFight | undefined,
    low: boolean,
    steady: boolean,
  ) {
    this.ttl = Math.max(0, this.ttl - dt);
    this.beam.visible = this.ttl > 0;
    this.beam.material.opacity = this.ttl / 0.22;
    const c = fight?.response;
    if (c && !this.counter) this.counter = new BorealCounter(this.scene);
    this.counter?.update(fight, player, this.mouth, low, steady);
    this.fx.update(
      dt,
      time,
      player,
      this.joints,
      c ? null : (fight?.warning ?? null),
      air.deep > 0.52,
      low,
      steady,
    );
    // O céu-base é refeito pelo motor a cada quadro. Só este lago tem
    // visibilidade suficiente para ler uma silhueta de 144 blocos submersa.
    const u = air.sky,
      deep = air.deep,
      daylight = u.uDay.value;
    const mist = this.mist
      .copy(NIGHT)
      .lerp(HAZE, 0.23 + 0.77 * daylight)
      .lerp(DEPTH, deep);
    air.fog.color.lerp(mist, 0.77);
    air.fog.near = THREE.MathUtils.lerp(14, 1, deep);
    air.fog.far = Math.max(air.fog.far, THREE.MathUtils.lerp(151, 90, deep));
    u.uAirLow.value.copy(air.fog.color);
    u.uHigh.value.lerp(SKY, 0.31 * (1 - deep)).lerp(DEPTH, deep * 0.52);
    u.uAirHigh.value.lerp(SKY, 0.31);
  }
  dispose() {
    this.rig?.dispose();
    this.counter?.dispose();
    this.fx.dispose();
    this.beam.removeFromParent();
    this.beam.geometry.dispose();
    this.beam.material.dispose();
  }
}
