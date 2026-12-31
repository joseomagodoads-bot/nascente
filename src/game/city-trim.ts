import * as THREE from "three";
import { ARCH_R, archHeight, GATE_FRONT, KEEP_WALL, TOWER_X } from "@/game/citadel";
import { CITY_WALL, SITES } from "@/game/structures";
import { Sculpt, makeHeroMaterial, type Surf, type Vec3 } from "@/game/sculpt";

const velvet: Surf = [.94, 0, .025, 4];
const brass: Surf = [.34, .47, .16, 6];
const iron: Surf = [.57, .43, 0, 6];
const gold = 0xf9b742;
const wrought = 0x372f31;

/** Cada estandarte acompanha as dobras da trama, inclusive a estrela e a bainha. */
function standard(b: Sculpt, cx: number) {
  const depth = GATE_FRONT + .74;
  const cloth = (x: number, y: number, extra = 0): Vec3 => [
    cx + x, y, depth + .092 * Math.cos(x * 5.9 + .08 * y) + .035 * Math.sin(y * 2 + x) + extra,
  ];
  b.cyl([cx, 16.38, depth], .087, 4.62, wrought, iron, 0, [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    b.ball([cx + s * 2.31, 16.38, depth], .17, gold, brass);
    b.box([cx + s * 2.1, 16.3, depth - .2], [.18, .5, .5], wrought, iron);
  }
  for (const edge of [true, false]) {
    b.grid(17, 41, (r, i) => {
      const t = i / 20 - 1;
      const end = 6.1 + Math.abs(t) * 1.35 + (edge ? 0 : .24);
      return cloth(t * (edge ? 1.78 : 1.65), 16.33 - (16.33 - end) * r / 16, edge ? 0 : .045);
    }, false, edge ? gold : 0x183b8b, edge ? brass : velvet, 0, true);
  }
  for (const s of [-1, 1]) {
    b.grid(17, 11, (r, i) => {
      const f = r / 8 - 1, w = (1 - Math.sqrt(Math.abs(f))) * 1.22;
      return cloth(s * i * w / 10, 12.15 - f * 1.83, .105);
    }, false, s > 0 ? gold : 0xffda78, brass, 0, true);
  }
  b.crystal([cx, 11.66, depth + .22], .26, .95, 0xffdd72, brass);
}

/** Uma malha compartilhada pelos cinco portões. O vão inferior permanece livre. */
export function gateTrim() {
  const b = new Sculpt();
  for (const s of [-1, 1]) {
    standard(b, s * TOWER_X);
    const x = s * 5;
    for (const side of [-1, 1]) {
      b.box([x + side * .45, 3.51, 4.53], [.07, .99, .09], wrought, iron);
    }
    for (const y of [3.08, 3.93]) b.box([x, y, 4.54], [1.08, .1, .1], wrought, iron);
    // Florão esculpido nos cantos do arco.
    b.box([x * .81, 11.95, 1.56], [1.22, 1.22, .12], 0x75665c, iron, 0, [0, 0, Math.PI / 4]);
    b.box([x * .81, 11.95, 1.64], [.8, .8, .12], 0xe0c798, brass, 0, [0, 0, Math.PI / 4]);
    b.ball([x * .81, 11.95, 1.74], .22, wrought, iron);
  }
  const bottom = 5.1;
  for (let i = -7; i <= 7; i++) {
    const x = i * .59, upper = archHeight(Math.round(x)) + .32;
    b.box([x, (upper + bottom) / 2, .44], [.14, upper - bottom, .15], wrought, iron);
    b.cone([x, bottom + .03, .44], .16, .53, 0x42393a, iron, 0, [0, 0, Math.PI]);
    for (let y = bottom + .22; y < upper; y += .85) b.box([x, y, .58], [.097, .097, .065], 0xbf8645, brass);
  }
  for (let i = 0; i <= 5; i++) {
    const y = bottom + .22 + i * .85;
    const r = Math.min(ARCH_R, archHeight(0) - Math.floor(y));
    b.box([0, y, .5], [2 * r + 1.14, .14, .12], wrought, iron);
  }
  return b.build(false);
}

/** As peças finas não fazem parte do horizonte nem das ruínas da outra dimensão. */
export class CityTrim {
  private meshes: THREE.Mesh<THREE.BufferGeometry, ReturnType<typeof makeHeroMaterial>>[] = [];
  private readonly scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  update(x: number, z: number) {
    const site = SITES[0], cx = site.x + .5, cz = site.z + .5;
    if (!this.meshes.length && Math.hypot(x - cx, z - cz) < CITY_WALL + 85) {
      const geo = gateTrim(), surface = makeHeroMaterial();
      for (const [dx, dz] of [[0, KEEP_WALL], [0, CITY_WALL], [0, -CITY_WALL], [CITY_WALL, 0], [-CITY_WALL, 0]]) {
        const mesh = new THREE.Mesh(geo, surface);
        mesh.name = "Valdória · Estandartes e grade";
        mesh.rotation.y = Math.atan2(dx, dz);
        mesh.position.set(cx + dx, site.y + 1, cz + dz);
        mesh.receiveShadow = true;
        this.meshes.push(mesh);
        this.scene.add(mesh);
      }
    }
    for (const mesh of this.meshes) {
      mesh.visible = (mesh.position.x - x) ** 2 + (mesh.position.z - z) ** 2 < 110 ** 2;
    }
  }

  dispose() {
    this.meshes[0]?.geometry.dispose();
    this.meshes[0]?.material.dispose();
    for (const mesh of this.meshes) this.scene.remove(mesh);
    this.meshes.length = 0;
  }
}
