import * as THREE from "three";
import { hash01, clamp } from "@/game/noise";
import { MIN_Y, WATER, cellAt, type World } from "@/game/world";
import { growth, MAX_FIELDS } from "@/game/homestead";
import type { Save } from "@/game/save";

export const VOID_LIMIT = MIN_Y - 11;
export const lostInVoid = (y: number) => y < VOID_LIMIT;
type Batch = THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
function cubes(cap: number, name: string, fog: boolean) {
  const batch = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ fog, toneMapped: false }),
    cap,
  );
  batch.name = name;
  batch.count = 0;
  batch.frustumCulled = false;
  return batch;
}
function release(b: Batch) {
  b.removeFromParent();
  b.geometry.dispose();
  b.material.dispose();
  b.dispose();
}
const m = new THREE.Matrix4(),
  c = new THREE.Color();
function add(
  b: Batch,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  col: number,
  light = 1,
  bend = 0,
) {
  if (b.count >= b.instanceMatrix.count) return;
  m.makeRotationZ(bend);
  m.scale(size.set(w, h, d));
  m.setPosition(x, y, z);
  b.setMatrixAt(b.count, m);
  b.setColorAt(b.count++, c.setHex(col).multiplyScalar(light));
}
const size = new THREE.Vector3();
function finish(b: Batch) {
  b.instanceMatrix.needsUpdate = true;
  if (b.instanceColor) b.instanceColor.needsUpdate = true;
  b.visible = b.count > 0;
}

/** Um reflexo distante da topografia da semente. Não chama placeCell, chunk, nem escreve
 * no mundo. A diferença de altura tem sinal invertido e o norte se espelha em Z.
 * A visão ganha paralaxe no movimento e só aloca a floresta perto do limiar. */
export class GoldenDepths {
  private field?: Batch;
  private dust?: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private ox = Infinity;
  private oz = Infinity;
  constructor(
    private scene: THREE.Scene,
    private world: Pick<World, "seed" | "heightAt">,
  ) {}
  update(x: number, y: number, z: number, t: number) {
    if (y > MIN_Y + 56) {
      if (this.field) this.dispose();
      return;
    }
    if (!this.field) {
      this.field = cubes(10500, "Valdória invertida", false);
      this.scene.add(this.field);
      const p = new Float32Array(600 * 3);
      for (let i = 0; i < p.length; i++)
        p[i] = (hash01(i, 0, this.world.seed) - 0.5) * (i % 3 === 1 ? 50 : 105);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute("position", new THREE.BufferAttribute(p, 3));
      this.dust = new THREE.Points(
        geom,
        new THREE.PointsMaterial({
          color: 0xffdb83,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          size: 0.16,
          toneMapped: false,
        }),
      );
      this.scene.add(this.dust);
    }
    if (Math.abs(x - this.ox) > 29 || Math.abs(z - this.oz) > 29) {
      this.ox = 4 * Math.floor(x / 4);
      this.oz = 4 * Math.floor(z / 4);
      this.reflect(this.field);
    }
    this.dust!.position.set(this.ox, MIN_Y - 22 + Math.sin(t * 0.35) * 1.8, this.oz);
    this.dust!.rotation.y = t * 0.017;
    this.dust!.material.opacity = 0.72 + 0.22 * Math.sin(t * 1.4);
  }
  private reflect(b: Batch) {
    const { seed } = this.world;
    b.count = 0;
    b.position.set(this.ox, MIN_Y - 52, this.oz);
    add(b, 0, -26, 0, 840, 1, 840, 0xfde1a0);
    for (let i = -27; i <= 27; i++)
      for (let j = -27; j <= 27; j++) {
        const x = i * 4,
          z = j * 4,
          wx = x + this.ox,
          wz = this.oz - z;
        const h = this.world.heightAt(wx, wz);
        const a = hash01(wx, wz, seed + 200),
          roll = hash01(wx, wz, seed + 315);
        const river = h < WATER;
        const base = river ? -5 : clamp(-Math.round((h - 66) * 0.48), -10, 7);
        const glow = 0.74 + a * 0.38;
        const foot = river ? (a < 0.36 ? 0xfff1ae : 0xffde82) : a < 0.5 ? 0xb87a31 : 0xd29a40;
        add(b, x, (base - 22) * 0.5, z, 4.004, 22 + base, 4.004, foot, glow);
        if (river || roll > 0.29) continue;
        const u = x + (a - 0.5) * 3,
          v = z + hash01(wx, wz, seed) * 2 - 1;
        const height = 4 + Math.floor(a * 7);
        add(b, u, base + height / 2, v, 0.8, height, 0.8, 0x744022);
        const tint = roll < 0.08 ? 0xffe992 : roll < 0.19 ? 0xfebd36 : 0xffd36b;
        for (let k = 0; k < 3; k++) {
          const w = (k === 0 ? 4.8 : k === 1 ? 3.9 : 2.3) * (0.8 + 0.32 * a);
          add(b, u, base + height - 1.7 + k * 1.6, v, w, 1.75, w, tint, (0.64 + k * 0.22) * glow);
        }
        // Sombra da copa projetada no prado. Nenhuma luz/sombra real extra por árvore.
        add(b, x + 0.25, base + 0.014, z - 0.25, 3.2, 0.025, 3.2, 0x986124, 0.83);
      }
    finish(b);
  }
  dispose() {
    if (this.field) release(this.field);
    if (this.dust) {
      this.dust.removeFromParent();
      this.dust.geometry.dispose();
      this.dust.material.dispose();
    }
    this.field = undefined;
    this.dust = undefined;
    this.ox = Infinity;
    this.oz = Infinity;
  }
}

/** Duas hastes laterais e espigas por touceira, uma única chamada de desenho. */
export class FarmView {
  private shoots?: Batch;
  private at = 0;
  private lastCount = -1;
  constructor(private scene: THREE.Scene) {}
  update(save: Save, x: number, y: number, z: number, t: number, now = Date.now()) {
    const count = (save.crops?.length ?? 0) + (save.burns?.length ?? 0);
    if (!count) {
      if (this.shoots) this.shoots.visible = false;
      this.lastCount = 0;
      return;
    }
    if (t < this.at && count === this.lastCount) return;
    this.lastCount = count;
    this.at = t + 0.14;
    if (!this.shoots) {
      this.shoots = cubes(MAX_FIELDS * 25 + 128, "Trigo e brasas", true);
      this.scene.add(this.shoots);
    }
    const b = this.shoots;
    b.count = 0;
    for (const plant of save.crops ?? []) {
      const [px, py, pz] = cellAt(plant.key);
      if (Math.hypot(px - x, py - y, pz - z) > 37) continue;
      const g = growth(plant, now),
        ripe = g === 1;
      const tone = ripe ? 0xd99a36 : g > 0.72 ? 0xa7ab42 : 0x74a839;
      for (let k = 0; k < 5; k++) {
        const dx = px + 0.5 + Math.cos(k * 2.4) * 0.29,
          dz = pz + 0.5 + Math.sin(k * 2.4) * 0.32;
        const h = (0.115 + 0.65 * g) * (0.83 + 0.23 * hash01(px + k, pz, 7)),
          bend = Math.sin(t * 2 + px + k * 0.25) * 0.06;
        add(b, dx, py + 1 + h * 0.5, dz, 0.047, h, 0.046, tone, 0.82 + 0.04 * k, bend);
        for (const side of [-1, 1])
          add(
            b,
            dx + side * h * 0.142,
            py + 1 + h * 0.53,
            dz,
            0.055,
            h * 0.55,
            0.073,
            tone,
            1,
            -side * 0.72,
          );
        if (g > 0.66)
          add(
            b,
            dx - h * bend * 0.5,
            py + 1 + h + 0.04,
            dz,
            0.1,
            0.21,
            0.106,
            ripe ? 0xffdc72 : 0xc3c857,
            1,
            bend,
          );
      }
    }
    for (const b0 of save.burns ?? []) {
      const [px, py, pz] = cellAt(b0.key);
      if (Math.hypot(px - x, py - y, pz - z) > 25) continue;
      if (now >= b0.end) {
        add(
          b,
          px + 0.5,
          py + 1.25 + 0.045 * Math.sin(t * 3),
          pz + 0.5,
          0.18,
          0.18,
          0.18,
          0xffeaa3,
          1,
          0.785,
        );
      }
      // Um lote pronto pode aguardar coleta enquanto o próximo ainda queima.
      if (now >= b0.end && !b0.queue?.some(job => job.start <= now && now < job.end)) continue;
      for (let i = 0; i < 6; i++) {
        const f = (t * 0.86 + 0.19 * i) % 1;
        add(
          b,
          px + 0.5 + 0.18 * Math.cos(i * 7 + f),
          py + 1 + f * 0.87,
          pz + 0.5 + 0.21 * Math.sin(i * 4 + f),
          0.052,
          0.08,
          0.052,
          i % 2 ? 0xff8233 : 0xffce58,
          1 - f * 0.5,
          f * 4,
        );
      }
    }
    finish(b);
  }
  dispose() {
    if (this.shoots) release(this.shoots);
    this.shoots = undefined;
  }
}
