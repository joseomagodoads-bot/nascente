import * as THREE from "three";

// Pontos de emissão medidos no espaço de repouso dos 18 GLBs. Cada ponto é
// convertido uma vez para o espaço do osso e se move junto com a pele animada.
type Style =
  | "plume"
  | "flame"
  | "acid"
  | "petal"
  | "arc"
  | "blade"
  | "frost"
  | "ray"
  | "ember";
type Socket = [Style, string, number, number, number, number];
type Palette = [number, number, ...Socket[]];
const recipes: Record<string, Palette> = {
  bossFloresta: [
    0x66efa7,
    0xeaff86,
    ["petal", "Cabeca", -0.83, 3.93, 0.68, 0.44],
    ["petal", "Cabeca", 0.83, 3.93, 0.68, 0.44],
  ],
  bossPantano: [
    0x8afa34,
    0xf3ff8b,
    ["acid", "skull0_jaw", 0, 3.13, 1.81, 0.19],
    ["acid", "skull1_jaw", 0.9, 3.05, 1.7, 0.16],
    ["acid", "skull-1_jaw", -0.9, 3.05, 1.7, 0.16],
  ],
  bossDeserto: [
    0x15b4ff,
    0xb9feff,
    ["arc", "Ferrao", 0, 3.53, 0.37, 0.25],
    ["arc", "Pinca1", 1, 1.01, 2.12, 0.16],
    ["arc", "Pinca-1", -1, 1.01, 2.12, 0.16],
  ],
  bossGelo: [0x1cbcff, 0xc5faff, ["blade", "Espada", 0, 0, 0, 0.082]],
  bossTrevas: [
    0xef063b,
    0xff9256,
    ["blade", "Espada", 0, 0, 0, 0.09],
    ["ember", "PontaD", 0, 0, 0, 0.13],
    ["ember", "PontaE", 0, 0, 0, 0.13],
  ],
  bossSagrado: [
    0xffb13b,
    0xfffbd4,
    ["ray", "Aureola", 0, 1.794, -0.14, 0.305],
    ["frost", "Braco-1", -0.398, 1.915, 0.24, 0.08],
  ],
  bossVulcao: [
    0xff4510,
    0xffdf54,
    ["flame", "crater_jaw", 0, 2.54, 2.08, 0.19],
    ["flame", "furnace_jaw", 0, 1.89, 2.04, 0.156],
    ["plume", "crater", 0, 2.966, 1.58, 0.134],
    ["plume", "wing_1", 0.466, 1.63, 0.446, 0.213],
    ["plume", "wing_-1", -0.466, 1.63, 0.446, 0.213],
  ],
  secretoDragao: [
    0xff740b,
    0xffed79,
    ["flame", "skull_jaw", 0, 2.51, 0.52, 0.155],
    ["ember", "fan_wing_1", 0, 0, 0, 0.22],
    ["ember", "fan_wing_-1", 0, 0, 0, 0.22],
  ],
  secretoDemonio: [
    0xff2822,
    0xffc344,
    ["flame", "Alma", 0, 2.13, 0.58, 0.27],
    ["ember", "GarraBraco-1_0", 0, 0, 0, 0.17],
    ["ember", "GarraBraco1_0", 0, 0, 0, 0.17],
    ["ember", "GarraBraco-1_1", 0, 0, 0, 0.13],
    ["ember", "GarraBraco1_1", 0, 0, 0, 0.13],
  ],
  secretoGelo: [
    0x299fff,
    0xc2ffff,
    ["frost", "Olho", 0, 2.82, 0.65, 0.205],
    ["frost", "Mao-1", -1.46, 1.55, 0.89, 0.15],
    ["frost", "Mao1", 1.46, 1.55, 0.89, 0.15],
  ],
  galhardo: [
    0xffa440,
    0xfff8a2,
    ["petal", "Cabeca", -0.44, 3.5, 0.84, 0.24],
    ["petal", "Cabeca", 0.44, 3.5, 0.84, 0.24],
  ],
  avo: [
    0x81d81e,
    0xfcff74,
    ["acid", "Palpo-1", -0.39, 1.71, 1.85, 0.16],
    ["acid", "Palpo1", 0.39, 1.71, 1.85, 0.16],
  ],
  oleiro: [0xfc6017, 0xffde8d, ["blade", "Espada", 0, 0, 0, 0.08]],
  viuvaLago: [0x18adcf, 0xa9ffef, ["blade", "Espada", 0, 0, 0, 0.09]],
  colecionador: [0x8f46f8, 0xffacf4, ["blade", "Espada", 0, 0, 0, 0.075]],
  sacristao: [
    0xfcae32,
    0xfffcc3,
    ["ray", "Aureola", 0, 2.16, 0, 0.228],
    ["blade", "Espada", 0, 0, 0, 0.083],
  ],
  fornalha: [0xf5300a, 0xffb738, ["flame", "skull_jaw", 0, 2.35, 1.87, 0.18]],
};
// Coordenadas de emissão nas esculturas de teste, medidas na pose de repouso.
// A forma Véu usa os pontos antigos. Armas recebem a ponta da própria geometria.
const sculptSockets: Record<string, Socket[]> = {
  bossFloresta: [
    ["petal", "Cabeca", -0.89, 2.39, 1.02, 0.28],
    ["petal", "Cabeca", 0.89, 2.39, 1.02, 0.28],
  ],
  bossPantano: [
    ["acid", "skull0_jaw", 0.21, 1.86, 1.52, 0.13],
    ["acid", "skull1_jaw", 1.32, 1.58, 1.02, 0.11],
    ["acid", "skull-1_jaw", -1.22, 1.4, 1.11, 0.11],
  ],
  bossDeserto: [
    ["arc", "Ferrao", -0.17, 1.56, 0.04, 0.15],
    ["arc", "Pinca1", 0.75, 0.54, 2.03, 0.12],
    ["arc", "Pinca-1", -0.75, 0.54, 2.03, 0.12],
  ],
  bossTrevas: [
    ["blade", "Espada", 0, 0, 0, 0.08],
    ["ember", "AsaD", -0.68, 0.46, -0.23, 0.1],
    ["ember", "AsaE", 0.68, 0.46, -0.23, 0.1],
  ],
  bossSagrado: [
    ["ray", "Aureola", 0, 1.89, -0.15, 0.33],
    ["frost", "Braco-1", -0.4, 1.05, 0.24, 0.07],
  ],
  bossVulcao: [
    ["flame", "crater_jaw", -0.56, 1.78, 1.16, 0.12],
    ["flame", "furnace_jaw", 0.56, 1.66, 1.1, 0.12],
    ["plume", "crater", -0.56, 2.2, 0.8, 0.09],
    ["plume", "wing_1", 0.56, 1.57, 0.2, 0.13],
    ["plume", "wing_-1", -0.56, 1.57, 0.2, 0.13],
  ],
  secretoDragao: [
    ["flame", "skull_jaw", -0.05, 2.46, 0.37, 0.09],
    ["ember", "wing_1", 0.72, 0.63, -0.12, 0.12],
    ["ember", "wing_-1", -0.72, 0.63, -0.12, 0.12],
  ],
  secretoDemonio: [
    ["flame", "Alma", 0, 1.47, 0.43, 0.21],
    ["ember", "GarraBraco-1_0", 0, 0, 0, 0.13],
    ["ember", "GarraBraco1_0", 0, 0, 0, 0.13],
    ["ember", "GarraBraco-1_1", 0, 0, 0, 0.11],
    ["ember", "GarraBraco1_1", 0, 0, 0, 0.11],
  ],
  secretoGelo: [
    ["frost", "Olho", 0.02, 1.39, 0.5, 0.14],
    ["frost", "Mao-1", -1.09, 0.89, 0.47, 0.12],
    ["frost", "Mao1", 1.09, 0.89, 0.47, 0.12],
  ],
  galhardo: [
    ["petal", "Cabeca", -0.84, 2.45, 1.12, 0.21],
    ["petal", "Cabeca", 0.84, 2.45, 1.12, 0.21],
  ],
  avo: [
    ["acid", "Palpo-1", -0.78, 0.24, 1.58, 0.09],
    ["acid", "Palpo1", 0.78, 0.24, 1.58, 0.09],
  ],
  sacristao: [
    ["ray", "Aureola", 0, 1.96, -0.12, 0.24],
    ["blade", "Espada", 0, 0, 0, 0.08],
  ],
  fornalha: [["flame", "skull_jaw", -0.04, 0.58, 1.78, 0.15]],
};
const V = THREE.Vector3;
const { sin, cos, PI } = Math;
const phase = (x: number) => x - Math.floor(x);
function modelMatrix(
  bone: THREE.Object3D,
  body: THREE.Object3D,
  result: THREE.Matrix4,
) {
  result.identity();
  for (
    let node: THREE.Object3D | null = bone;
    node && node !== body;
    node = node.parent
  ) {
    node.updateMatrix();
    result.premultiply(node.matrix);
  }
  return result;
}

export function bossEffects(
  body: THREE.Object3D,
  kind: string,
  veil: boolean,
  parts: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[],
) {
  const [base, light, ...prior] = recipes[kind];
  const sculpt = body.userData.remodelado === true;
  const sources = (sculpt && sculptSockets[kind]) || prior;
  const hue = new THREE.Color(veil ? 0xffd782 : base),
    hot = new THREE.Color(light);
  const nodes = sources.map(([style, name, x, y, z, size]) => {
    const bone = body.getObjectByName(name);
    if (!(bone instanceof THREE.Bone))
      throw new Error("Articulação ausente em " + kind + " / " + name);
    const mat = modelMatrix(bone, body, new THREE.Matrix4());
    const pivot = new V().setFromMatrixPosition(mat);
    const local = new V(x, y, z);
    if (style === "blade") {
      // Extrair a ponta real do gume em vez de assumir uma espada vertical.
      let far = 0;
      const point = new V();
      for (const part of parts) {
        if (part.material.name !== "edge" && !(sculpt && kind === "oleiro"))
          continue;
        const { position, skinIndex } = part.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          if (part.skeleton.bones[skinIndex.getX(i)] !== bone) continue;
          point.fromBufferAttribute(position, i);
          const dist = point.distanceToSquared(pivot);
          if (dist > far) {
            far = dist;
            local.copy(point);
          }
        }
      }
      if (!far) throw Error("Gume ausente em " + kind);
    }
    if (style !== "ember") local.applyMatrix4(mat.invert());
    return { style, bone, mat, local, size, center: new V(), pivot };
  });
  // A hidra sopra pela cabeça central. No vulcão, o jato parte da boca
  // superior. Os demais usam a mandíbula única, quando houver.
  const mouth =
    nodes.find(
      (n) => n.bone.name === "skull0_jaw" || n.bone.name === "crater_jaw",
    ) ?? nodes.find((n) => n.bone.name.endsWith("_jaw"));
  const glow = parts.filter((p) =>
    /^(light|luz|brasa|heart|lueur|chama|raio|core|iris|espírito|glow|pulse|heat|sol|brilho|aqua|jade|ambar|acido)$/i.test(
      p.material.name,
    ),
  );
  const original = glow.map((p) => p.material.emissiveIntensity);
  // Dois lotes por chefe. As partículas têm teste de profundidade e o
  // comprimento da esteira depende do deslocamento real da espada.
  const fade = { value: 1 },
    viewport = { value: 1 };
  function batch(points: boolean, count: number) {
    const geo = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(
      new Float32Array(count * 3),
      3,
    ).setUsage(THREE.DynamicDrawUsage);
    const shade = new THREE.BufferAttribute(
      new Float32Array(count * 3),
      3,
    ).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", position);
    geo.setAttribute("shade", shade);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      forceSinglePass: true,
      uniforms: { hue: { value: hue }, hot: { value: hot }, fade, viewport },
      vertexShader: `attribute vec3 shade; varying vec2 v; uniform float viewport;
        void main(){v=shade.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          ${points ? "gl_PointSize=clamp(viewport*shade.z*length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]/max(.01,gl_Position.w),1.,160.);" : ""}
        }`,
      fragmentShader: `varying vec2 v;uniform vec3 hue,hot;uniform float fade;
        void main(){
          float falloff=1.;
          ${points ? "vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);falloff=max(0.,1.-r);falloff*=falloff*falloff;" : ""}
          gl_FragColor=vec4(mix(hue,hot,v.x),v.y*fade*falloff);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = points
      ? new THREE.Points(geo, material)
      : new THREE.Mesh(geo, material);
    mesh.name = points ? "Fagulhas" : "Rastros";
    mesh.frustumCulled = false;
    mesh.renderOrder = 11;
    body.add(mesh);
    geo.setDrawRange(0, 0);
    let cursor = 0;
    return {
      mesh,
      add(p: THREE.Vector3, heat: number, alpha: number, radius = 0) {
        position.setXYZ(cursor, p.x, p.y, p.z);
        shade.setXYZ(cursor++, heat, alpha, radius);
      },
      flush() {
        geo.setDrawRange(0, cursor);
        mesh.visible = cursor !== 0;
        if (cursor)
          for (const a of [position, shade]) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, cursor * 3);
            a.needsUpdate = true;
          }
        cursor = 0;
      },
      dispose() {
        mesh.removeFromParent();
        geo.dispose();
        material.dispose();
      },
    };
  }
  const dust = batch(true, 144),
    ribbon = batch(false, 1248);
  const dims = new THREE.Vector2();
  dust.mesh.onBeforeRender = (renderer) => {
    viewport.value = renderer.getDrawingBufferSize(dims).y * 0.5;
  };
  const a = new V(),
    b = new V(),
    c = new V(),
    d = new V(),
    p = new V(),
    dir = new V(),
    offset = new V();
  function strip(
    start: THREE.Vector3,
    end: THREE.Vector3,
    side: THREE.Vector3,
    w: number,
    w2: number,
    alpha: number,
    endAlpha: number,
  ) {
    a.copy(start).addScaledVector(side, w);
    b.copy(start).addScaledVector(side, -w);
    c.copy(end).addScaledVector(side, w2);
    d.copy(end).addScaledVector(side, -w2);
    ribbon.add(a, 1, alpha);
    ribbon.add(b, 0.1, alpha);
    ribbon.add(c, 0.36, endAlpha);
    ribbon.add(b, 0.1, alpha);
    ribbon.add(d, 0, endAlpha);
    ribbon.add(c, 0.36, endAlpha);
  }
  const start = new V(),
    end = new V(),
    side = new V(),
    right = new V(1, 0, 0);
  const history = Array.from({ length: 12 }, () => ({
    base: new V(),
    tip: new V(),
    time: -10,
  }));
  let elapsed = 0,
    tPrev = -1,
    index = 0;
  function animate(dt: number, t: number | null) {
    elapsed += dt;
    const u = t ?? 0;
    const charge =
      Math.min(1, u * 3.2) * Math.max(0, Math.min(1, (0.82 - u) * 3.2));
    const hit = Math.exp(-((u - 0.47) ** 2) / 0.012);
    if (!dt || !t || u < tPrev) for (const v of history) v.time = -10;
    tPrev = u;
    for (let i = 0; i < glow.length; i++)
      glow[i].material.emissiveIntensity =
        original[i] *
        (1 +
          fade.value *
            (0.23 + 0.14 * sin(elapsed * 3 + i) + charge * 0.9 + hit * 0.9));
    if (fade.value <= 0) {
      for (const v of history) v.time = -10;
      dust.flush();
      ribbon.flush();
      return;
    }
    for (const [j, node] of nodes.entries()) {
      const { style, bone, mat, center, pivot, local, size: s } = node;
      modelMatrix(bone, body, mat);
      center.copy(local).applyMatrix4(mat);
      pivot.setFromMatrixPosition(mat);
      const time = elapsed + j * 4.133,
        beat = 0.88 + 0.12 * sin(time * 6);
      if (style !== "petal" && style !== "ray") {
        dust.add(
          center,
          0,
          (style === "ember" ? 0.24 : 0.49) * beat + 0.28 * charge,
          s * (3.6 + hit * 2.2),
        );
        dust.add(center, 0.95, 0.68 + hit * 0.3, s * (0.96 + charge * 0.65));
      }
      if (style === "blade") {
        // Faces de gelo no gume, respingos no aço e cinzas no cobre.
        if (
          kind === "bossGelo" ||
          kind === "colecionador" ||
          kind === "viuvaLago" ||
          kind === "oleiro"
        ) {
          for (let n = 0; n < 9; n++) {
            const f = phase(n * 0.618 + time * 0.62);
            const sign = n % 2 ? 1 : -1;
            start.copy(pivot).lerp(center, 0.34 + 0.64 * f);
            side.set(0.33, 0.89, 0.06).transformDirection(mat);
            dir.set(sign * 0.86, 0.44, 0.31).transformDirection(mat);
            if (kind === "viuvaLago" || kind === "oleiro") {
              dir.set(
                0.22 * sin(n * 84 + time * 2),
                kind === "oleiro" ? 1 : -1,
                0.41 * cos(n * 13 + time),
              );
              start.addScaledVector(dir, s * f * f * 1.6);
              side.copy(right);
            }
            if (kind === "colecionador") {
              dir.set(cos(time * 8 + f * 8), 0.45, sin(time * 8 + f * 8));
              start.addScaledVector(dir, s);
            }
            end
              .copy(start)
              .addScaledVector(dir, s * (0.59 + charge * 0.78) * sin(f * PI));
            strip(
              start,
              end,
              side,
              s * 0.085,
              0,
              sin(PI * f) * (0.65 + charge * 0.26),
              0.1,
            );
          }
        }
        if (u > 0.14 && u < 0.86 && dt > 0) {
          const now = history[index];
          now.time = elapsed;
          now.tip.copy(center);
          now.base.copy(pivot).lerp(center, 0.22);
          let last = now;
          for (let n = 1; n < history.length; n++) {
            const prev = history[(index + history.length - n) % history.length];
            const f = 1 - (elapsed - prev.time) / 0.16;
            if (f <= 0) break;
            const alpha = (0.23 * charge + 0.54 * hit) * f * f;
            ribbon.add(last.tip, 0.85, alpha);
            ribbon.add(last.base, 0, 0.03 * alpha);
            ribbon.add(prev.tip, 0.5, alpha * f);
            ribbon.add(last.base, 0, 0.03 * alpha);
            ribbon.add(prev.base, 0, 0);
            ribbon.add(prev.tip, 0.5, alpha * f);
            last = prev;
          }
          index = (index + 1) % history.length;
        }
        for (let n = 0; n < 17; n++) {
          const q = phase(time * 0.84 + n * 0.618);
          p.copy(pivot).lerp(center, 0.25 + 0.75 * q);
          offset.set(
            sin(n * 41 + time * 4),
            kind === "viuvaLago" ? -1.7 : 1,
            cos(n * 24 + time * 4),
          );
          p.addScaledVector(offset, s * (0.15 + q * q * (0.48 + charge)));
          dust.add(
            p,
            phase(n * 0.43),
            (0.47 + 0.52 * charge) * sin(q * PI),
            s * (0.3 + 0.68 * charge),
          );
        }
        continue;
      }
      if (style === "flame" || style === "plume") {
        const plume = style === "plume";
        const soul = kind === "secretoDemonio" || plume;
        for (let n = 0; n < (plume ? 5 : 9); n++) {
          const theta = n * 2.4 + 0.63 * time;
          const length =
            s *
            (0.6 + phase(0.618 * n) * 1.4 + 0.42 * sin(time * 11 + n)) *
            (1 + charge * 0.6 + hit * (soul ? 0.3 : 2.25));
          start.copy(center);
          for (let m = 1; m <= 6; m++) {
            const f = m / 6;
            dir.set(
              0.48 * f * cos(theta) + 0.17 * sin(time * 12 + n + f * 5) * f,
              0.36 * f * sin(theta) + f * f * 0.63,
              f * (soul ? 0.33 : 1),
            );
            if (soul) dir.y += f * 0.79;
            else {
              const reach = dir.length();
              dir.transformDirection(mat).multiplyScalar(reach);
              dir.y += f * f * 0.19;
            }
            end.copy(dir).multiplyScalar(length).add(center);
            side.set(cos(theta + f), sin(theta + f), 0.15);
            strip(
              start,
              end,
              side,
              s * (1.17 - f) * 0.33,
              s * (1 - f) * 0.33,
              (1.17 - f) * 0.52,
              (1 - f) * 0.42,
            );
            start.copy(end);
          }
        }
      }
      if (style === "arc") {
        for (let n = 0; n < 3; n++) {
          start.copy(center);
          const tick = Math.floor(time * 16);
          const theta = (2 * PI * n) / 3 + tick * 0.432;
          for (let m = 1; m <= 8; m++) {
            const f = m * 0.125;
            const wobble = 0.36 * sin(43.6 * tick + m * 131.7 + n);
            end
              .set(
                f * cos(theta) + wobble * 0.26,
                f * sin(theta) + wobble * 0.42,
                f * 0.42 + wobble * 0.48,
              )
              .multiplyScalar(s * (1.2 + charge + hit))
              .add(center);
            side.set(-sin(theta), cos(theta), 0);
            strip(start, end, side, s * 0.044, s * 0.022, 1 - f * 0.7, 1 - f);
            start.copy(end);
          }
        }
      }
      const rays = style === "ray",
        crystal = style === "frost",
        leaf = style === "petal",
        poison = style === "acid";
      for (let n = 0; n < (rays ? 24 : 16); n++) {
        const q = phase(
          time * (poison ? 0.92 : leaf ? 0.27 : 0.67) + n * 0.618034,
        );
        const theta = n * (rays ? PI / 12 : 2.4) + time * (rays ? 0.175 : 1.1);
        const twinkle = sin(PI * q);
        const scale = s * (1 + charge * 0.46 + hit * 0.55);
        if (rays || crystal) {
          const flat = kind === "sacristao";
          dir.set(cos(theta), flat ? 0 : sin(theta), flat ? sin(theta) : 0);
          side.set(-sin(theta), flat ? 0 : cos(theta), flat ? cos(theta) : 0);
          dir.transformDirection(mat);
          side.transformDirection(mat);
          start
            .copy(center)
            .addScaledVector(dir, s * (rays ? 1.01 : 1.08 + 0.29 * twinkle));
          end
            .copy(start)
            .addScaledVector(
              dir,
              scale *
                (rays ? 0.05 + 0.29 * twinkle * twinkle : 0.54) *
                (0.83 + 0.14 * sin(n * 4)),
            );
          strip(
            start,
            end,
            side,
            s * (rays ? 0.028 : 0.094),
            0,
            twinkle * (0.57 + charge * 0.32),
            0.02,
          );
          dust.add(start, 0.74, twinkle * 0.52, s * (rays ? 0.23 : 0.48));
        } else if (leaf) {
          p.set(cos(theta) * 0.74, 1.6 - 3.2 * q, sin(theta) * 0.94)
            .multiplyScalar(scale)
            .add(center);
          end.copy(p).addScaledVector(right, scale * 0.145);
          end.y += s * (0.076 + 0.096 * cos(theta));
          side.set(0.35, sin(theta * 3), cos(theta * 3));
          strip(p, end, side, s * 0.056, 0, twinkle * 0.79, twinkle * 0.08);
          dust.add(p, 0.73, twinkle * 0.55, scale * 0.23);
        } else if (poison) {
          p.set(
            cos(theta) * q * 1.3,
            -2.45 * q * q + 0.6 * hit * q,
            sin(theta) * q * 0.72 + q * (0.8 + hit * 2.65),
          )
            .multiplyScalar(scale)
            .add(center);
          // Filete que afina ao longo da trajetória da gota.
          dir.set(
            cos(theta) * 1.3,
            -4.9 * q + 0.6 * hit,
            sin(theta) * 0.72 + 0.8 + hit * 2.65,
          );
          end
            .copy(p)
            .addScaledVector(dir, -scale * Math.min(q, 0.055 + hit * 0.146));
          strip(p, end, right, s * 0.033, 0, twinkle * 0.62, 0);
          dust.add(p, 0.11, twinkle * 0.71, scale * (0.25 + 0.54 * q));
          dust.add(p, 0.93, twinkle, scale * 0.21);
        } else {
          p.set(
            cos(theta) * q * 1.41,
            q * (1.37 + phase(n * 0.75) * 1.45),
            sin(theta) * q + (style === "flame" ? q * (1.3 + hit * 2) : 0),
          )
            .multiplyScalar(scale)
            .add(center);
          dust.add(
            p,
            phase(n * 0.254),
            twinkle * 0.86,
            scale * (0.12 + 0.33 * (1 - q)),
          );
        }
      }
    }
    dust.flush();
    ribbon.flush();
  }
  return {
    animate,
    mouthWorld(out: THREE.Vector3) {
      return mouth?.bone.localToWorld(out.copy(mouth.local));
    },
    visibility(alpha: number) {
      fade.value = alpha;
    },
    dispose() {
      ribbon.dispose();
      dust.dispose();
    },
  };
}
