import * as THREE from "three";
import { PAT } from "./races";
import { Sculpt, type Surf, type Vec3 } from "./sculpt";

const iron: Surf = [.35, .47, 0, PAT.metal];
const brass: Surf = [.29, .54, .08, PAT.metal];
const glow: Surf = [.26, .08, 1.7, PAT.none];
const flash: Surf = [.25, 0, 3.7, PAT.none];
const forward: Vec3 = [Math.PI / 2, 0, 0];
const across: Vec3 = [0, 0, Math.PI / 2];
const ink = 0x132338, blue = 0x35516a, gold = 0xf5b254, cyan = 0x57fff2;
const muzzleY = .086, muzzleZ = .448;

/** A origem é a palma direita, +Z é o eixo do tiro. A bobina e o tambor
 * acompanham o punho como uma peça. Só a chama é desenhada à parte. */
function receiver() {
  const s = new Sculpt();
  s.box([0, -.012, 0], [.052, .18, .074], ink, iron, 0, [.19, 0, 0]);
  s.box([0, -.096, -.018], [.067, .025, .091], gold, brass, 0, [.19, 0, 0]);
  s.box([0, .079, .07], [.097, .093, .29], ink, iron);
  s.box([0, .13, .054], [.075, .018, .255], blue, iron);
  s.box([0, .145, -.047], [.054, .023, .038], gold, brass);
  s.box([0, .145, -.067], [.031, .01, .003], cyan, glow);
  s.box([0, .071, -.076], [.071, .043, .012], gold, brass);
  s.tube([[0, -.014, .038], [0, -.029, .094], [0, .046, .105]], [.009], gold, brass, 0, { segs: 6, steps: 3 });
  s.cyl([0, .026, .153], .071, .119, blue, iron, 0, across);
  for (const side of [-1, 1]) {
    s.cyl([.059*side, .026, .153], .062, .019, gold, brass, 0, across);
    s.cyl([.071*side, .026, .153], .048, .009, ink, iron, 0, across);
    s.cyl([.078*side, .026, .153], .027, .008, cyan, glow, 0, across);
    s.box([.051*side, .08, .008], [.011, .042, .117], blue, iron);
    for (let i = 0; i < 3; i++)
      s.box([.058*side, .083, .043 - .028*i], [.005, .03, .009], cyan, glow, 0, [.38, 0, 0]);
    s.box([side*.037, .129, .29], [.021, .021, .199], gold, brass);
    s.crystal([side*.037, .129, .388], .015, .045, gold, brass, 0, forward);
  }
  s.cyl([0, muzzleY, .316], .039, .236, cyan, glow, 0, forward);
  for (let i = 0; i < 5; i++)
    s.cyl([0, muzzleY, .226 + i*.033], .055 - i*.002, .022, i === 0 ? gold : blue, iron, 0, forward);
  s.cyl([0, muzzleY, .405], .054, .063, ink, iron, 0, forward);
  s.cyl([0, muzzleY, .431], .057, .017, gold, brass, 0, forward);
  s.cyl([0, muzzleY, .441], .039, .011, cyan, glow, 0, forward);
  s.cyl([0, muzzleY, .445], .025, .006, ink, iron, 0, forward);
  return s.build(false);
}

function bloom() {
  const s = new Sculpt();
  s.crystal([0, 0, 0], .087, .36, 0xfff5ce, flash, 0, forward);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 2 * i / 5;
    s.crystal([0, 0, .036], .038, .18 + i*.017, 0xff9426, glow, 0,
      [Math.PI/2 + .6*Math.cos(a), 0, .6*Math.sin(a)]);
  }
  return s.build(false);
}

const desired = new THREE.Quaternion();
const axis = new THREE.Vector3(1, 0, 0);

export class HeroRepeater {
  readonly body: THREE.Mesh;
  readonly flare: THREE.Mesh;
  readonly muzzle = new THREE.Object3D();

  constructor(hand: THREE.Bone, material: THREE.Material, fit: number) {
    this.body = new THREE.Mesh(receiver(), material);
    this.body.name = "Repetidora de Impacto";
    this.body.position.set(0, -.045, .004);
    this.body.scale.setScalar(fit);
    this.muzzle.name = "Bocal da Repetidora";
    this.muzzle.position.set(0, muzzleY, muzzleZ);
    this.flare = new THREE.Mesh(bloom(), material);
    this.flare.name = "Clarão da Repetidora";
    this.flare.visible = false;
    this.muzzle.add(this.flare);
    this.body.add(this.muzzle);
    hand.add(this.body);
  }

  aim(actor: THREE.Group, pitch: number, kick: number, steady: boolean) {
    // Compensa toda a cadeia até a mão. Assim a curva, a inclinação do
    // mergulho e as proporções de cada raça não desviam o eixo da arma.
    this.body.parent!.getWorldQuaternion(this.body.quaternion).invert();
    this.body.quaternion.multiply(actor.getWorldQuaternion(desired));
    this.body.quaternion.multiply(desired.setFromAxisAngle(axis, -pitch - .066 * kick));
    this.flare.visible = !steady && kick > .39;
    if (this.flare.visible) {
      this.flare.scale.setScalar(.32 + .87 * kick);
      this.flare.rotation.z = 2.1 * kick;
    }
  }

  dispose() {
    this.body.removeFromParent();
    this.body.geometry.dispose();
    this.flare.geometry.dispose();
  }
}
