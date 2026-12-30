import * as THREE from "three";
import { hash01 } from "@/game/noise";
import type { SkyUniforms } from "@/game/atmosphere";
import { WATER, type World } from "@/game/world";

// Bancos de cinza se desfazem nas bordas e nunca cobrem a área de combate.
// As duas camadas de ruído usam o mapa de nuvens já carregado pelo terreno.
function fogSheets(sky: SkyUniforms) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: sky.uTime, clouds: sky.uNoise, reach: { value: 60 } },
    vertexShader: `
      uniform float clock;
      uniform float reach;
      varying vec2 at;
      varying vec2 field;
      varying float weight;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix[3];
        vec2 offset = position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        float t = clock * .13 + instanceMatrix[3].x;
        center.xy += offset + vec2(1.7*sin(t), .1*cos(t*1.2));
        float d = length(center.xyz);
        weight = smoothstep(3.,12.,d) * (1. - smoothstep(reach*.64,reach,d));
        at = uv * 2. - 1.;
        field = (instanceMatrix[3].xz + offset*vec2(1.,2.)) * .038;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform float clock;
      uniform sampler2D clouds;
      varying vec2 at;
      varying vec2 field;
      varying float weight;
      void main() {
        float n = texture2D(clouds, field - vec2(clock*.009,0.)).r;
        float w = texture2D(clouds, field*1.93 + vec2(clock*.003,clock*.006)).g;
        float a = (1.-smoothstep(.05,1.,dot(at,at))) * smoothstep(.22,.86,n*.72+w*.28);
        gl_FragColor = vec4(.39,.36,.43,.34 * a * weight);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(), mat, 81);
}

/** O que caiu da cidade agora sobe, preso pelos mesmos fios do fantoche. */
export class UnderEffects {
  private readonly fog: ReturnType<typeof fogSheets>;
  private readonly shards = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    192,
  );
  private readonly world: World;
  private readonly matrix = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private readonly anchors: { x: number; y: number; z: number; phase: number }[] = [];
  private gx = Infinity;
  private gz = Infinity;
  private light = false;
  private next = 0;

  constructor(scene: THREE.Scene, world: World, sky: SkyUniforms) {
    this.world = world;
    this.fog = fogSheets(sky);
    this.fog.name = "Névoa de cinzas";
    this.shards.name = "Escombros nos fios";
    for (const batch of [this.fog, this.shards]) {
      batch.frustumCulled = false;
      batch.count = 0;
      scene.add(batch);
    }
  }

  private rebuild(gx: number, gz: number, low: boolean) {
    this.gx = gx;
    this.gz = gz;
    this.light = low;
    this.anchors.length = 0;
    const world = this.world;
    const radius = low ? 2 : 4;
    let k = 0;
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        const u = i + gx,
          v = j + gz;
        const a = hash01(u, v, world.seed + 692),
          b = hash01(u, v, world.seed + 693);
        const x = u * 12 + Math.floor(a * 8),
          z = v * 12 + Math.floor(b * 8);
        const y = Math.max(WATER + 1, world.heightAt(x, z));
        this.matrix.makeScale(13 + 12 * a, 2.5 + b * 2, 1).setPosition(x, y + 0.8, z);
        this.fog.setMatrixAt(k++, this.matrix);
      }
    this.fog.count = k;
    this.fog.instanceMatrix.needsUpdate = true;
    for (const site of world.ruinsNear(gx * 12, gz * 12, low ? 63 : 85).slice(0, low ? 4 : 9)) {
      const count = low ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const a = hash01(site.x, site.z + i, world.seed + 713) * Math.PI * 2;
        const r = site.r + 2 + 4 * Math.sin(3 * a);
        this.anchors.push({
          x: site.x + r * Math.cos(a),
          z: site.z + r * Math.sin(a),
          y: site.y + 10 + 9 * hash01(site.x + i, site.z, world.seed + 714),
          phase: a,
        });
      }
    }
  }

  update(
    x: number,
    z: number,
    t: number,
    low: boolean,
    steady: boolean,
    sight: number,
    hidden: boolean,
  ) {
    this.fog.visible = this.shards.visible = !hidden;
    if (hidden) return;
    this.fog.material.uniforms.reach.value = Math.min(sight, low ? 28 : 48);
    const gx = Math.floor(x / 12),
      gz = Math.floor(z / 12);
    if (gx !== this.gx || gz !== this.gz || low !== this.light) this.rebuild(gx, gz, low);
    else if (t < this.next) return;
    this.next = t + (low ? 1 / 15 : 1 / 30);
    const batch = this.shards,
      m = this.matrix;
    let k = 0;
    const part = (
      w: number,
      h: number,
      d: number,
      px: number,
      py: number,
      pz: number,
      roll: number,
      color: number,
    ) => {
      m.makeRotationZ(roll)
        .scale(this.size.set(w, h, d))
        .setPosition(px, py, pz);
      batch.setMatrixAt(k, m);
      batch.setColorAt(k++, this.color.setHex(color));
    };
    for (const q of this.anchors) {
      const a = q.phase,
        motion = steady ? 0 : Math.sin(t * 0.48 + a * 7);
      const y = q.y + motion * 0.58,
        bx = q.x + motion * 0.28;
      const size = 0.36 + 0.15 * Math.sin(a * 3);
      part(0.045, 129 - y, 0.045, bx, (129 + y) * 0.5, q.z, 0, 0x281d27);
      part(size * 2, size * 1.5, size * 2, bx, y, q.z, a + motion * 0.08, 0x251e26);
      part(0.1, 0.52, 0.12, bx, y + 0.62, q.z, 0, 0xbc5437);
      part(size, size * 0.67, size, bx + 0.5, y - 1.3 - motion * 0.18, q.z + 0.21, -a, 0x41343a);
      part(0.21, 0.18, 0.23, bx - 0.32, y - 2.2 + motion * 0.3, q.z - 0.3, a, 0x514049);
    }
    batch.count = k;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  }

  dispose() {
    for (const batch of [this.shards, this.fog]) {
      batch.removeFromParent();
      batch.geometry.dispose();
      batch.material.dispose();
      batch.dispose();
    }
  }
}
