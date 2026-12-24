import * as THREE from "three";
import type { Position } from "./rules.ts";

// Reuse the meshes for all warning zones, including the recorded echo and tracks.
export class Warnings {
  private pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private shapes = new Map<string, THREE.BufferGeometry>();
  private count = 0;
  private scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }
  clear() {
    for (let i = 0; i < this.count; i++) this.pool[i].visible = false;
    this.count = 0;
  }
  draw(
    p: Position,
    color: number,
    radius: number,
    shape: "ring" | "line" | "disk" | "arc" | "orb" = "ring",
    yaw = 0,
    width = 1,
    opacity = 0.68,
  ) {
    const key = shape === "arc" ? shape + width : shape;
    let geo = this.shapes.get(key);
    if (!geo) {
      const theta = (width * Math.PI) / 180;
      geo =
        shape === "line"
          ? new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5)
          : shape === "orb"
            ? new THREE.SphereGeometry(1, 8, 6)
            : shape === "arc"
              ? new THREE.RingGeometry(0.025, 1, 36, 1, Math.PI / 2 - theta / 2, theta).rotateX(
                  -Math.PI / 2,
                )
              : new THREE.RingGeometry(shape === "disk" ? 0 : 0.948, 1, 56).rotateX(-Math.PI / 2);
      this.shapes.set(key, geo);
    }
    let m = this.pool[this.count++];
    if (!m) {
      m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      this.scene.add(m);
      this.pool.push(m);
    }
    m.visible = true;
    m.geometry = geo;
    m.material.color.setHex(color);
    m.material.opacity = opacity;
    m.position.set(p.x, p.y + 0.066, p.z);
    m.rotation.y = yaw;
    m.scale.set(shape === "line" ? width * 2 : radius, radius, radius);
  }
  dispose() {
    this.shapes.forEach((g) => g.dispose());
    this.shapes.clear();
    for (const m of this.pool) {
      m.removeFromParent();
      m.material.dispose();
    }
    this.pool.length = this.count = 0;
  }
}
