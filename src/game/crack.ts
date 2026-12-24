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
            vec2 q = vU * 0.21 + vN.xy * 0.37 + vN.z * 0.19;
            float a = texture2D(uNoise, q).r - texture2D(uNoise, q * 1.3 + 0.41).r;
            float b = texture2D(uNoise, q * 1.7 + 0.13).r - texture2D(uNoise, q * 0.9 + 0.77).r;
            float wide = 0.008 + uPart * 0.03;
            float line = max(1.0 - smoothstep(wide, wide * 2.2, abs(a)), 1.0 - smoothstep(wide, wide * 2.0, abs(b)));
            float reach = 1.0 - smoothstep(uPart * 0.72, uPart * 0.72 + 0.16, length(vU - 0.5));
            gl_FragColor = vec4(0.02, 0.015, 0.01, line * reach * 0.82);
          }`,
      }),
    );
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** `part` de 0 a 1: quanto falta para o bloco soltar. */
  show(x: number, y: number, z: number, part: number) {
    this.mesh.visible = true;
    this.mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.part.value = 0.12 + part * 0.88;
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
