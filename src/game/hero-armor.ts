import * as THREE from "three";
import { BONES, type BoneId, type Dims } from "@/game/hero-body";
import { armorFor, SLOTS, type Kit, type Slot } from "@/game/kit";
import { PAT } from "@/game/races";
import { Sculpt, type Surf, type Vec3 } from "@/game/sculpt";

// A cor é aplicada aos vértices da própria proteção, sem repintar a pele ou a arma.
const METAL: Surf = [0.32, 0.4, 0, PAT.metal];
const JEWEL: Surf = [0.25, 0.15, 0.75, 0];
const HUE = { cobre: 0xe2884c, ferro: 0xbdc6d1, mitril: 0x57dbcf };
const SEAM = 0x3f3029;
const GOLD = 0xf1c574;

function color(kit: Kit, slot: Slot) {
  const id = kit.worn[slot];
  const a = id && armorFor(id);
  return a && a.slot === slot ? HUE[a.metal] : 0;
}

/** Todas as placas dividem a pose do corpo. Cada segmento rígido acompanha um
 * único osso para não esticar o metal ao dobrar o joelho ou erguer o braço. */
function build(d: Dims, rest: Record<BoneId, Vec3>, kit: Kit, nativeShield: boolean) {
  const sc = new Sculpt();
  const r = d.headR;
  const b = 0.45 + 0.55 * d.bulk;
  const helm = color(kit, "elmo");
  if (helm) {
    const head = BONES.indexOf("head");
    const y = rest.head[1];
    const at = rest.head;
    // Calota aberta à frente para preservar o rosto, o focinho e os olhos.
    sc.loft([[0.255*r, 0.02*r, 0.028*r], [0.224*r, 0.093*r, 0.11*r], [0.16*r, 0.123*r, 0.139*r], [0.137*r, 0.122*r, 0.139*r]],
      helm, METAL, head, { at, segs: 20, steps: 2 });
    sc.loft([[0.151*r, 0.125*r, 0.142*r], [0.136*r, 0.125*r, 0.142*r]], GOLD, METAL, head, { at, segs: 20 });
    sc.tube([[0, y+0.144*r, -0.142*r], [0, y+0.227*r, -0.097*r], [0, y+0.255*r, 0], [0, y+0.227*r, 0.097*r], [0, y+0.144*r, 0.142*r]],
      [0.009*r, 0.013*r, 0.009*r], GOLD, METAL, head, { segs: 6, steps: 3 });
    for (const sign of [-1, 1]) sc.ball([sign*0.109*r, y+0.09*r, 0], [0.017*r, 0.067*r, 0.056*r], helm, METAL, head);
  }

  const chest = color(kit, "peitoral");
  const spine = BONES.indexOf("spine");
  if (chest) {
    sc.loft([[0.435, 0.107*b, 0.098*b], [0.38, 0.173*b, 0.132*b], [0.31, 0.186*b, 0.153*b], [0.212, 0.153*b, 0.122*b]],
      chest, METAL, spine, { at: rest.hips, segs: 18, steps: 2 });
    sc.loft([[0.229, 0.161*b, 0.131*b],[0.212, 0.157*b, 0.125*b]], SEAM, METAL, spine, { at: rest.hips });
    for (const s of [-1, 1]) {
      const shoulder = s > 0 ? "shoulderL" : "shoulderR";
      const [x,y] = rest[shoulder];
      sc.ball([x+s*0.018*b, y, 0], [0.109*b, 0.086*b, 0.121*b], chest, METAL, BONES.indexOf(shoulder));
      sc.ball([x+s*0.10*b, y, -0.065*b], 0.017*b, GOLD, METAL, BONES.indexOf(shoulder));
    }
  }
  if (kit.amulet) {
    const y = rest.hips[1] + 0.33;
    const z = (chest ? 0.156 : 0.146) * b;
    sc.tube([[-0.073*b, y+0.12, 0.06*b], [0, y, z], [0.073*b, y+0.12, 0.06*b]], [0.005], GOLD, METAL, spine);
    sc.box([0, y, z], [0.055, 0.055, 0.013], GOLD, METAL, spine, [0, 0, Math.PI/4]);
    sc.box([0, y, z+0.008], [0.035, 0.035, 0.014], 0x38cfc8, JEWEL, spine, [0, 0, Math.PI/4]);
  }

  const leg = color(kit, "grevas");
  const boot = color(kit, "botas");
  for (const s of ["L","R"] as const) {
    const knee = rest[`shin${s}`];
    const shin = BONES.indexOf(`shin${s}`);
    const ankle = BONES.indexOf(`ankle${s}`);
    const h = d.shin;
    const k = 0.48 + d.bulk*0.52;
    if (leg) {
      sc.ball([knee[0], knee[1], 0.045*k], [0.071*k, 0.069, 0.049*k], leg, METAL, shin);
      sc.loft([[-0.08*h, 0.068*k, 0.078*k], [-0.3*h, 0.081*k, 0.088*k, 0, -0.008], [-0.58*h, 0.068*k, 0.076*k, 0, -0.008]],
        leg, METAL, shin, { at: knee, segs: 14 });
    }
    if (boot) {
      sc.loft([[-0.57*h, 0.072*k, 0.08*k, 0, -0.008], [-0.66*h, 0.066*k, 0.074*k], [-0.96*h, 0.053*k, 0.062*k]],
        boot, METAL, shin, { at: knee, segs: 14 });
      sc.loft([[-0.57*h, 0.074*k, 0.082*k, 0, -0.008], [-0.615*h, 0.073*k, 0.081*k, 0, -0.005]],
        GOLD, METAL, shin, { at: knee, segs: 14 });
      sc.ball([knee[0], rest[`ankle${s}`][1]-0.013, 0.046], [0.055*k, 0.043, 0.104], boot, METAL, ankle);
    }
  }
  const shield = color(kit, "escudo");
  if (shield && !nativeShield) {
    // Broquel no antebraço, deixando as mãos livres para arco e armas duplas.
    const [x,y] = rest.elbowL;
    const at = y - d.fore*0.6;
    const bone = BONES.indexOf("elbowL");
    const turn: Vec3 = [0, 0, -Math.PI/2];
    sc.cyl([x+0.075*b, at, 0], 0.158, 0.028, GOLD, METAL, bone, turn);
    sc.cyl([x+0.09*b, at, 0], 0.144, 0.017, shield, METAL, bone, turn);
    sc.ball([x+0.102*b, at, 0], [0.032, 0.053, 0.053], GOLD, METAL, bone);
  }
  return sc.size ? sc.build(true) : null;
}

export class ArmorView {
  private signature = "";
  private layer?: THREE.SkinnedMesh;
  private original?: { geo: THREE.BufferGeometry; material: THREE.Mesh["material"] };

  constructor(private body: THREE.SkinnedMesh, private shield: THREE.Mesh | null, private dims: Dims, private rest: Record<BoneId, Vec3>, private paintMaterial: THREE.Material) {}

  dress(kit: Kit) {
    const key = SLOTS.map(s => kit.worn[s]).join("|") + (kit.amulet ? "*" : "");
    if (key === this.signature) return;
    this.dispose();
    this.signature = key;
    const paint = color(kit, "escudo");
    if (this.shield && paint) {
      // Clona só o escudo da classe que já o traz, sem tocar na geometria em cache.
      this.original = { geo: this.shield.geometry, material: this.shield.material };
      const g = this.shield.geometry.clone();
      const attr = g.getAttribute("color");
      const tint = new THREE.Color(paint);
      const temp = new THREE.Color();
      for (let i = 0; i < attr.count; i++) {
        temp.fromBufferAttribute(attr, i).lerp(tint, 0.66);
        attr.setXYZ(i, temp.r, temp.g, temp.b);
      }
      this.shield.geometry = g;
      this.shield.material = this.paintMaterial;
    }
    const g = build(this.dims, this.rest, kit, !!this.shield);
    if (!g) return;
    const m = new THREE.SkinnedMesh(g, this.paintMaterial);
    m.name = "Armadura";
    m.castShadow = this.body.castShadow;
    m.frustumCulled = false;
    m.customDepthMaterial = this.body.customDepthMaterial;
    m.bind(this.body.skeleton, this.body.bindMatrix);
    this.body.add(m);
    this.layer = m;
  }

  dispose() {
    if (this.shield && this.original) {
      this.shield.geometry.dispose();
      this.shield.geometry = this.original.geo;
      this.shield.material = this.original.material;
      this.original = undefined;
    }
    if (this.layer) {
      this.layer.removeFromParent();
      this.layer.geometry.dispose();
      this.layer = undefined;
    }
    this.signature = "";
  }
}
