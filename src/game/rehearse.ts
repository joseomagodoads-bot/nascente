import * as THREE from "three";
import { makeMonster, type Look } from "@/game/monster-kit";
import { makeFalling, makeFence } from "@/game/props";
import { BONE_SHADOW, makeHeroMaterial } from "@/game/sculpt";

/**
 * Ensaio: desenha uma vez, escondido na abertura, tudo o que a luta vai usar.
 * O aparelho prepara cada tipo de material no primeiro uso, e isso trava o quadro.
 * As amostras ficam vivas depois disso: material sem ninguém usando é esquecido.
 */
export class Rehearsal {
  private readonly group = new THREE.Group();
  private readonly drop: { dispose(): void }[] = [];

  constructor(private readonly scene: THREE.Scene, looks: Look[]) {
    const add = (o: THREE.Object3D) => {
      this.group.add(o);
      return o;
    };
    for (const [i, look] of looks.entries()) {
      const rig = makeMonster(`ensaio${i}`, look);
      rig.aura.visible = true;
      for (const c of rig.crest) c.visible = true;
      add(rig.group);
      this.drop.push(rig);
    }

    const tri = sample();
    const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    map.needsUpdate = true;
    this.drop.push(tri, map);
    const own = <T extends THREE.Material>(m: T) => {
      this.drop.push(m);
      return m;
    };
    const mesh = (m: THREE.Material, casts = false) => {
      const it = add(new THREE.Mesh(tri, own(m))) as THREE.Mesh;
      it.castShadow = casts;
    };
    mesh(makeHeroMaterial(), true);
    mesh(new THREE.MeshLambertMaterial({ flatShading: true }), true);
    mesh(new THREE.MeshLambertMaterial(), true);
    mesh(new THREE.MeshBasicMaterial());
    mesh(new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
    mesh(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 }));
    mesh(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, side: THREE.DoubleSide, forceSinglePass: true }));
    mesh(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, fog: false }));
    add(new THREE.Sprite(own(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
    add(new THREE.Line(tri, own(new THREE.LineBasicMaterial())));
    add(new THREE.LineSegments(tri, own(new THREE.LineBasicMaterial({ transparent: true }))));

    // Vulto do herói e corpo dele: o mesmo desenho com ossos.
    const bone = new THREE.Bone();
    const skeleton = new THREE.Skeleton([bone]);
    this.drop.push(skeleton);
    add(bone);
    for (const m of [new THREE.MeshBasicMaterial({ transparent: true }), makeHeroMaterial()]) {
      const it = new THREE.SkinnedMesh(tri, own(m));
      it.bind(skeleton);
      it.customDepthMaterial = BONE_SHADOW;
      it.castShadow = true;
      add(it);
    }

    const tree = makeFalling([[0, 0, 0, 1]]);
    const fence = makeFence();
    for (const o of [tree, fence]) {
      add(o);
      o.traverse((c) => {
        const it = c as THREE.Mesh;
        if (it.isMesh) this.drop.push(it.geometry, it.material as THREE.Material);
      });
    }
    this.group.traverse((o) => (o.frustumCulled = false));
    this.group.scale.setScalar(0.001);
    scene.add(this.group);
  }

  /** Desenha as amostras no pé do herói, pequenas demais para ver, e as guarda. */
  play(renderer: THREE.WebGLRenderer, camera: THREE.Camera, x: number, y: number, z: number) {
    this.group.position.set(x, y + 0.5, z);
    // Uma peça de cada material que já está em cena, mesmo escondida ou fora da vista.
    const seen = new Set<THREE.Material>();
    const undo: (() => void)[] = [];
    const show = (o: THREE.Object3D) => {
      const { visible, frustumCulled } = o;
      undo.push(() => {
        o.visible = visible;
        o.frustumCulled = frustumCulled;
      });
      o.visible = true;
      o.frustumCulled = false;
    };
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!m || Array.isArray(m) || seen.has(m)) return;
      seen.add(m);
      show(o);
      o.traverseAncestors((up) => {
        if (!up.visible) show(up);
      });
    });
    // A compilação dos materiais só precisa de uma área pequena.
    const vp = renderer.getViewport(new THREE.Vector4());
    const shadow = renderer.shadowMap;
    const { autoUpdate, needsUpdate } = shadow;
    try {
      shadow.autoUpdate = shadow.needsUpdate = false;
      renderer.setViewport(0, 0, 24, 24);
      renderer.render(this.scene, camera);
    } finally {
      renderer.setViewport(vp);
      shadow.autoUpdate = autoUpdate;
      shadow.needsUpdate = needsUpdate;
      for (const back of undo.reverse()) back();
      this.group.removeFromParent();
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const d of this.drop) d.dispose();
  }
}

/** Um triângulo com todos os atributos que os materiais do jogo pedem. */
function sample() {
  const g = new THREE.BufferGeometry();
  const f = (name: string, size: number, v: number[]) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(v), size));
  f("position", 3, [0, 0, 0, 1, 0, 0, 0, 1, 0]);
  f("normal", 3, [0, 0, 1, 0, 0, 1, 0, 0, 1]);
  f("uv", 2, [0, 0, 1, 0, 0, 1]);
  f("color", 3, [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  f("surf", 4, Array(12).fill(0.5));
  f("skinWeight", 4, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(12), 4));
  return g;
}
