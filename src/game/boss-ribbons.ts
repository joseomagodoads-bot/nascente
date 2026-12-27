import * as THREE from "three";

// Two vertices per centerline sample. Adjacent segments share the same tangent
// so even a broad stroke stays closed as the camera turns or rolls.
const MAX = 2048;
const STRIDE = 11;

export class BossRibbons {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly points = new THREE.InterleavedBuffer(new Float32Array(MAX * 2 * STRIDE), STRIDE);
  private readonly triangles = new THREE.BufferAttribute(new Uint16Array(MAX * 6), 1);
  private readonly color = new THREE.Color();
  private count = 0;
  private indices = 0;
  private start = 0;
  private alpha = 0;

  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    this.points.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", new THREE.InterleavedBufferAttribute(this.points, 3, 0));
    g.setAttribute("dirWidth", new THREE.InterleavedBufferAttribute(this.points, 4, 3));
    g.setAttribute("tint", new THREE.InterleavedBufferAttribute(this.points, 4, 7));
    g.setIndex(this.triangles.setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      // A colored penumbra reads against snow as well as against the night sky.
      // Never disable depth testing. A wall can hide a stroke.
      vertexShader: `
        attribute vec4 dirWidth, tint;
        varying float edge;
        varying vec4 light;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          vec3 d = mat3(modelViewMatrix) * dirWidth.xyz;
          vec3 side = cross(d, p.xyz);
          side *= inversesqrt(max(0.0000001, dot(side, side)));
          p.xyz += side * dirWidth.w;
          edge = sign(dirWidth.w);
          light = vec4(tint.rgb, tint.a * smoothstep(0.25, 1.4, -p.z));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying float edge;
        varying vec4 light;
        void main() {
          float d = abs(edge);
          float glow = 1. - smoothstep(0., 1., d);
          float core = 1. - smoothstep(0., 0.24, d);
          vec3 color = mix(light.rgb * (0.4 + glow), vec3(1.5), core * 0.8);
          gl_FragColor = vec4(color, light.a * (glow * 0.7 + core * 0.3));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 12;
    this.mesh.name = "Nascente · trilhas de chefes";
    scene.add(this.mesh);
  }

  begin() {
    this.count = this.indices = 0;
  }

  stroke(hex: number, alpha: number) {
    this.start = this.count;
    this.color.setHex(hex);
    this.alpha = alpha;
  }

  point(x: number, y: number, z: number, radius: number) {
    if (this.count === MAX) return;
    const data = this.points.array;
    const at = this.count * 2 * STRIDE;
    const prev = at - 2 * STRIDE;
    const first = this.count === this.start;
    const dx = first ? 0 : x - data[prev];
    const dy = first ? 0 : y - data[prev + 1];
    const dz = first ? 0 : z - data[prev + 2];
    for (let i = at; i <= at + STRIDE; i += STRIDE) {
      data[i] = x;
      data[i + 1] = y;
      data[i + 2] = z;
      data[i + 3] = dx;
      data[i + 4] = dy;
      data[i + 5] = dz;
      data[i + 6] = (i === at ? -1 : 1) * Math.max(0.0001, radius);
      data[i + 7] = this.color.r;
      data[i + 8] = this.color.g;
      data[i + 9] = this.color.b;
      data[i + 10] = this.alpha;
      if (!first) {
        const k = i - 2 * STRIDE;
        data[k + 3] += dx;
        data[k + 4] += dy;
        data[k + 5] += dz;
      }
    }
    if (!first) {
      const v = this.count * 2;
      const a = this.triangles.array;
      a[this.indices++] = v - 2;
      a[this.indices++] = v - 1;
      a[this.indices++] = v;
      a[this.indices++] = v;
      a[this.indices++] = v - 1;
      a[this.indices++] = v + 1;
    }
    this.count++;
  }

  end() {
    this.mesh.geometry.setDrawRange(0, this.indices);
    this.mesh.visible = this.indices > 0;
    if (!this.indices) return;
    this.points.clearUpdateRanges();
    this.points.addUpdateRange(0, this.count * STRIDE * 2);
    this.triangles.clearUpdateRanges();
    this.triangles.addUpdateRange(0, this.indices);
    this.points.needsUpdate = this.triangles.needsUpdate = true;
  }

  rehearse(on: boolean) {
    this.begin();
    if (on) {
      this.stroke(0, 0);
      this.point(0, 0, 0, 0);
      this.point(0, 1, 0, 0);
    }
    this.end();
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
