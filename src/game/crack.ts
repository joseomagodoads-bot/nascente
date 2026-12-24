import * as THREE from "three";

/** Rachaduras em volta do bloco que está sendo cavado. Crescem do meio de cada face para as quinas. */
export class Crack {
  private readonly mesh: THREE.Mesh;
  private readonly part = { value: 0 };

  constructor(private readonly scene: THREE.Scene, noise: THREE.Texture) {
    this.mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.006, 1.006, 1.006),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uNoise: { value: noise }, uPart: this.part },
        vertexShader: "varying vec2 vU; varying vec3 vN; void main() { vU = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `varying vec2 vU; varying vec3 vN; uniform sampler2D uNoise; uniform float uPart;
          void main() {
            vec2 uv = vU - 0.5;
            float r = length(uv);
            vec2 q = vU * 0.91 + vN.xy * 0.37 + vN.z * 0.19;
            vec2 offset = texture2D(uNoise, q).rg - 0.5;
            vec2 p = uv + offset * min(r, 0.22) * 1.3;
            float mainLine = min(abs(p.x + p.y * 0.41), abs(p.y - p.x * 0.64));
            float split = min(abs(p.x - p.y * 0.8 - 0.1), abs(p.y + p.x * 0.93 + 0.16));
            float dist = min(mainLine, split + max(0.0, 0.42 - uPart));
            float width = 0.004 + uPart * 0.009;
            float aa = clamp(fwidth(dist), 0.002, 0.024);
            float line = 1.0 - smoothstep(width, width + aa, dist);
            float bevel = 1.0 - smoothstep(width + 0.005, width + aa + 0.005, dist);
            float reach = 1.0 - smoothstep(uPart * 0.7, uPart * 0.7 + 0.08, r);
            vec3 color = mix(vec3(0.98, 0.83, 0.59), vec3(0.025, 0.018, 0.012), line);
            gl_FragColor = vec4(color, max(line * 0.92, bevel * 0.5) * reach);
          }`,
      }),
    );
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Dez estágios de fratura. O desenho muda de alcance sem deslizar sobre a face. */
  show(x: number, y: number, z: number, part: number) {
    this.mesh.visible = true;
    this.mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.part.value = Math.min(10, Math.max(1, Math.floor(part * 10) + 1)) / 10;
  }

  hide() {
    this.mesh.visible = false;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
