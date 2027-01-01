import * as THREE from "three";
import { createBorealRig } from "./boreal-rig";
import { attackDuration, contactTime } from "./boreal-chain";
import { TempestDragon } from "./tempest-dragon";

type Giant = {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
  dispose: () => void;
};

const smooth = THREE.MathUtils.smoothstep;
const { sin, cos } = Math;

function pulse(t: number, from: number, peak: number, to: number) {
  return smooth(t, from, peak) * (1 - smooth(t, peak, to));
}

/** Aberturas têm seu próprio relógio. O bote é apenas uma pose, sem acionar o combate. */
export async function createGiant(kind: "tempest" | "orvath", low: boolean): Promise<Giant> {
  return kind === "tempest" ? tempest(low) : orvath(low);
}

async function tempest(low: boolean): Promise<Giant> {
  const group = new THREE.Group();
  const source = new THREE.Scene();
  const dragon = new TempestDragon(source);
  await dragon.ready;
  const mesh = source.children[0] as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  group.add(mesh);
  mesh.renderOrder = 0;
  mesh.material.transparent = false;
  const scale = 0.225;
  mesh.scale.setScalar(scale);
  const controls = Array.from({ length: 10 }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(controls);
  const path = Array.from({ length: 37 }, () => new THREE.Vector3());
  const v = new THREE.Vector3();
  const from = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const gaze = new THREE.Euler(0, 0, 0, "YXZ");

  function update(t: number) {
    const enter = 1 - smooth(t, 0, 1.48);
    const dive = pulse(t, 1.48, 2.05, 3.33);
    const coil = pulse(t, 4.35, 5.72, 6.15);
    const roar = pulse(t, 5.72, 6.15, 7.52);
    const charge = Math.max(pulse(t, 0.78, 1.93, 2.71), pulse(t, 4.65, 6.13, 7.43));
    const flash = Math.max(pulse(t, 1.96, 2.05, 2.32), pulse(t, 6, 6.15, 6.5));

    // O olhar muda primeiro. O arco do pescoço acompanha, a cauda chicoteia por último.
    const p = controls;
    gaze.set(
      0.08 + 0.31 * enter + 0.32 * dive - 0.23 * coil + 0.06 * sin(t * 2.2),
      0.7 * enter + 0.22 * sin(t * 1.42) - 0.31 * coil,
      0,
    );
    p[0].set(
      -2.86 * enter + 0.1 * sin(t * 1.87),
      2.68 + 1.06 * enter - 1.43 * dive + 0.13 * coil - 0.57 * roar + 0.06 * sin(t * 2.95),
      0.65 - 3.1 * enter + 0.53 * dive - 0.27 * coil + 0.91 * roar,
    );
    p[0].sub(v.set(0, 0.77, 1.51).applyEuler(gaze).multiplyScalar(scale));
    p[1].copy(p[0]).add(v.set(0, 0, -0.85).applyEuler(gaze));
    p[2].set(-1.38 - 2.9 * enter, 2.54 - 0.49 * dive + 0.22 * sin(t * 2), -1.33 - 3.8 * enter);
    p[3].set(
      -2.77 - 1.9 * enter + 0.28 * sin(t * 1.7),
      1.72 + 0.39 * cos(t * 1.78),
      -1.38 - 4 * enter,
    );
    p[4].set(-2.1, 1.21 + 0.34 * cos(t * 1.78 - 1.22), -0.53 - 4.8 * enter);
    p[5].set(-0.17, 1.13 + 0.37 * cos(t * 1.78 - 2.36), -0.26 - 4.9 * enter);
    p[6].set(1.9, 1.34 + 0.45 * cos(t * 1.78 - 3.65), -0.72 - 4.7 * enter);
    p[7].set(2.7 + 0.23 * sin(2.1 * t), 2.5 + 0.39 * cos(t * 1.78 - 4.7), -1.75);
    p[8].set(2.19 + 0.47 * sin(2.14 * t), 2.7 + 0.7 * sin(t * 2.06), -3.63);
    p[9].set(-2.7, 1.8, -7.9);

    // Reamostrar o caminho sem esticar os 36 elos, inclusive durante o mergulho.
    from.copy(p[0]);
    path[0].copy(from);
    const step = 1.6 * scale;
    const samples = low ? 80 : 144;
    let count = 1;
    for (let k = 1; k <= samples && count < path.length; k++) {
      curve.getPoint(k / samples, v);
      while (count < path.length && path[count - 1].distanceToSquared(v) >= step * step) {
        // Intersecção da aresta com a esfera do elo anterior. Assim a pele não
        // salta de uma direção para outra quando muda a amostra mais próxima.
        edge.subVectors(v, from);
        offset.subVectors(path[count - 1], from);
        const a = edge.lengthSq();
        const b = edge.dot(offset);
        const d = Math.max(0, b * b + a * (step * step - offset.lengthSq()));
        from.addScaledVector(edge, (b + Math.sqrt(d)) / a);
        path[count++].copy(from);
      }
      from.copy(v);
    }
    for (const pos of path) pos.multiplyScalar(1 / scale);
    dragon.update(path, t, flash * 0.63, charge, low);
    // O shader nativo lê matrizes no espaço do mundo, sem aplicar modelMatrix.
    mesh.updateWorldMatrix(true, false);
    for (const bone of mesh.skeleton.bones) bone.matrixWorld.premultiply(mesh.matrixWorld);
  }
  return {
    group,
    update,
    dispose() {
      group.removeFromParent();
      dragon.dispose();
    },
  };
}

async function orvath(low: boolean): Promise<Giant> {
  const group = new THREE.Group();
  const rig = createBorealRig(low);
  await rig.ready;
  group.add(rig.group);
  const scale = 0.112;
  rig.group.scale.setScalar(scale);
  const mesh = rig.group.children[0] as THREE.SkinnedMesh<
    THREE.BufferGeometry,
    THREE.ShaderMaterial
  >;
  // O shader do lago usa névoa linear e escala em blocos. Neste palco a água fica em Y=0.
  mesh.material.fog = false;
  mesh.material.fragmentShader = mesh.material.fragmentShader
    .replace(
      /float sub = smoothstep\([^;]+;/,
      "float sub = 1. - smoothstep(-.6,.18, cameraPosition.y-view.y);",
    )
    .replace("float h = relief", "float h = " + scale + " * relief");
  const look = new THREE.Euler(0, 0, 0, "YXZ");
  const head = new THREE.Quaternion();
  const eyes = new THREE.Vector3();

  function update(t: number) {
    const emerge = 1 - smooth(t, -0.26, 1.45);
    const bite = pulse(t, 1.56, 2.05, 3.34);
    const rise = pulse(t, 4.8, 5.74, 6.15);
    const roar = pulse(t, 5.74, 6.15, 7.6);
    const age =
      t < 4.05
        ? t < 2.05
          ? (t * contactTime) / 2.05
          : THREE.MathUtils.lerp(contactTime, attackDuration, (t - 2.05) / 2)
        : (t - 4.05) * 0.86;
    rig.update(t * 1.15, 0.66 - 0.4 * emerge + 0.05 * sin(t * 1.56), age, 0.52 * sin(t * 1.31));
    // O ponto de referência é o olho real da malha. O apoio submerso pode oscilar
    // sem tirar a boca do quadro quando a cadeia inteira se estende para morder.
    const j = rig.joints[0];
    head.setFromEuler(look.set(j.pitch, j.yaw, j.roll)).invert();
    look.set(
      0.14 + 0.26 * bite - 0.34 * emerge - 0.17 * rise + 0.055 * cos(t * 2.15),
      -0.68 * emerge + 0.18 * sin(t * 1.93) + 0.31 * rise,
      j.roll,
    );
    rig.group.quaternion.setFromEuler(look).multiply(head);
    eyes.copy(rig.eye).multiplyScalar(scale).applyQuaternion(rig.group.quaternion);
    rig.group.position
      .set(
        1.83 * emerge + 0.09 * sin(t * 2.65),
        2.68 - 2.8 * emerge - 1.09 * bite + 0.15 * rise - 0.42 * roar + 0.06 * cos(t * 2.34),
        0.65 - 2.25 * emerge + 0.42 * bite - 0.3 * rise + 0.9 * roar,
      )
      .sub(eyes);
  }
  return {
    group,
    update,
    dispose() {
      group.removeFromParent();
      rig.dispose();
    },
  };
}
