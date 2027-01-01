// As esculturas 18 e 19 vêm enroladas. Para manter os acertos, cada anel
// precisa voltar ao eixo reto que o jogo deforma ao longo da trajetória.
import { Vector3 as V, Matrix4 as M, Euler, MathUtils } from "three";
const axis = new V(0, 0, 1);
const clamp = MathUtils.clamp;
function ringFrames(src, name, count, dist) {
  const layer = src.doc.meshes.find((m) => m.name === name + "__Hide");
  const v = src.read(layer.primitives[0].attributes.POSITION);
  const rings = [];
  for (let i = 0; i <= count * 2; i++) {
    // Os primeiros anéis de cada trecho da pele têm 24 amostras em torno do eixo.
    const sample = (k) => new V().fromArray(v, (i * 24 + k) * 3),
      center = new V();
    for (let k = 0; k < 24; k++) center.add(sample(k));
    center.multiplyScalar(1 / 24);
    const up = sample(0).sub(center).normalize(),
      right = sample(6).sub(center).normalize();
    const front = right.clone().cross(up).normalize();
    if (i) dist += center.distanceTo(rings[i - 1].center);
    rings.push({ center, right, up, front, dist });
  }
  return rings;
}
function project(p, rings) {
  let k = 0,
    best = Infinity;
  for (let j = 0; j < rings.length; j++) {
    const d = rings[j].center.distanceToSquared(p);
    if (d < best) {
      best = d;
      k = j;
    }
  }
  const a = rings[k],
    b =
      rings[
        clamp(
          k + (p.clone().sub(a.center).dot(a.front) > 0 ? -1 : 1),
          0,
          rings.length - 1,
        )
      ];
  const step = b.center.clone().sub(a.center),
    u = clamp(p.clone().sub(a.center).dot(step) / (step.lengthSq() || 1), 0, 1);
  const blend = (key) => a[key].clone().lerp(b[key], u);
  const rot = new M()
    .makeBasis(
      blend("right").normalize(),
      blend("up").normalize(),
      blend("front").normalize(),
    )
    .transpose();
  return { center: blend("center"), rot, dist: a.dist * (1 - u) + b.dist * u };
}
export function prepareSpine(i, src) {
  const storm = i === 18,
    step = storm ? 1.6 : 3,
    last = storm ? 36 : 48,
    jaw = last + 1;
  const sections = storm ? [30, 31, 31, 25] : [37, 23, 22],
    byBone = new Map();
  let length = 0;
  for (const [j, n] of sections.entries()) {
    const name = (storm ? "Vertebra" : "Sweep") + j;
    const rings = ringFrames(src, name, n, length);
    byBone.set(name, rings);
    length = rings.at(-1).dist;
  }
  const scale = (last * step) / length,
    radius = storm ? 6.7 : 10.6;
  const inv = src.read(src.doc.skins[0].inverseBindMatrices);
  const origin = (name) =>
    new V()
      .fromArray(inv, src.doc.nodes.findIndex((n) => n.name === name) * 16 + 12)
      .negate();
  const headCenter = origin(storm ? "Storm" : "Skull");
  const headRot = new M()
    .makeRotationFromEuler(
      new Euler(storm ? 0.1 : 0.04, storm ? 0.467 : -0.55, 0, "YXZ"),
    )
    .transpose();
  const tail = Array.from(byBone.values()).at(-1);
  return function adapt(g, bone, mat) {
    delete g.TEXCOORD_0;
    const count = g.POSITION.length / 3,
      pb = mat.pbrMetallicRoughness,
      scaleSkin = mat.name === "Hide" || mat.name.startsWith("Plate");
    g._SURF = new Float32Array(count * 4);
    const limb = bone.startsWith("Leg") ? +bone.at(-1) : -1;
    const limbBase = limb >= 0 ? origin(bone) : undefined;
    const limbRot =
      limb >= 0
        ? project(limbBase, byBone.get(limb < 2 ? "Vertebra0" : "Vertebra2"))
            .rot
        : undefined;
    const rings = byBone.get(bone);
    const p = new V(),
      n = new V();
    for (let k = 0; k < count; k++) {
      p.fromArray(g.POSITION, k * 3);
      n.fromArray(g.NORMAL, k * 3);
      let joint = 0,
        aux = 0,
        mix = 0;
      if (rings || bone === "Fluke") {
        const f =
          bone === "Fluke"
            ? project(tail.at(-1).center, tail)
            : project(p, rings);
        p.sub(f.center).applyMatrix4(f.rot).multiplyScalar(radius);
        p.z -= f.dist * scale;
        n.transformDirection(f.rot);
        const at = clamp(-p.z / step, 0, last);
        joint = Math.floor(at);
        aux = Math.min(joint + 1, last);
        mix = at - joint;
      } else if (limb >= 0) {
        joint = 40 + limb;
        p.sub(limbBase).applyMatrix4(limbRot).multiplyScalar(8.6);
        p.x += limb % 2 ? -0.8 : 0.8;
        p.y -= 0.42;
        p.z -= step * (limb < 2 ? 6 : 20);
        n.transformDirection(limbRot);
      } else {
        // O focinho olha para +Z. A boca coincide com o alvo do sopro ou da mordida.
        p.sub(headCenter)
          .applyMatrix4(headRot)
          .multiplyScalar(storm ? 6.2 : 10.6);
        n.transformDirection(headRot);
        if (bone === "Storm_jaw" || bone === "Mandible") joint = jaw;
        if (!storm && bone === "Skull") {
          // A boca do leviatã é uma superfície contínua: os lábios devem seguir os dentes.
          aux = jaw;
          mix =
            MathUtils.smoothstep(-p.y, 1.55, 4.3) *
            MathUtils.smoothstep(p.z, 1, 6);
        }
        if (bone.startsWith("Frill")) joint = bone === "Frill-1" ? 50 : 51;
      }
      p.toArray(g.POSITION, k * 3);
      n.toArray(g.NORMAL, k * 3);
      g.JOINTS_0.set([joint, aux, 0, 0], k * 4);
      g.WEIGHTS_0.set([1 - mix, mix, 0, 0], k * 4);
      for (let a = 0; a < 3; a++) g.COLOR_0[k * 3 + a] *= pb.baseColorFactor[a];
      g._SURF.set(
        [
          pb.roughnessFactor,
          pb.metallicFactor,
          Math.max(...mat.emissiveFactor) * 2,
          scaleSkin ? 1 : 0,
        ],
        k * 4,
      );
    }
  };
}
