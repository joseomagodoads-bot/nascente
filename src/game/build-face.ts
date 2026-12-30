import * as THREE from "three";

type Cell = { x: number; y: number; z: number };
const ink = { place: 0x91ffcf, dig: 0xffc25e, blocked: 0xff7867, use: 0xfff1cb };
const forward = new THREE.Vector3(0, 0, 1);

// Uma malha para as quatro quinas. O centro da face não gera fragmentos,
// mesmo quando o jogador encosta a câmera na parede.
function corners() {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const x of [-0.5, 0.19]) {
    for (const y of [-0.5, 0.19]) {
      const i = positions.length / 3;
      positions.push(x, y, 0, x + 0.31, y, 0, x + 0.31, y + 0.31, 0, x, y + 0.31, 0);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

export class BuildFace {
  readonly root = new THREE.Group();
  private readonly normal = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private readonly mesh = new THREE.Mesh(
    corners(),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      toneMapped: false,
      uniforms: { ink: { value: this.color } },
      vertexShader: `
        varying vec2 local;
        void main() {
          local = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 local;
        uniform vec3 ink;
        void main() {
          vec2 p = abs(local);
          // Distância ao L mais próximo. Ajuste da largura em pixels para
          // que o traço e o contorno escuro resistam à redução de resolução.
          float edge = max(p.x, p.y) - 0.43;
          float d = length(vec2(edge, min(0.0, min(p.x, p.y) - 0.26)));
          float pixel = clamp(fwidth(edge), 0.003, 0.031);
          float fill = 1.0 - smoothstep(0.55 * pixel, 1.45 * pixel, d);
          float alpha = 1.0 - smoothstep(1.4 * pixel, 2.2 * pixel, d);
          gl_FragColor = vec4(mix(vec3(0.006, 0.011, 0.015), ink, fill), alpha);
          #include <colorspace_fragment>
        }`,
    }),
  );

  constructor() {
    this.mesh.renderOrder = 4;
    this.root.add(this.mesh);
    this.hide();
  }

  show(hit: Cell, face: Cell | null, state: keyof typeof ink) {
    if (!face || this.normal.subVectors(face, hit).lengthSq() !== 1) return this.hide();
    this.root.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5).addScaledVector(this.normal, 0.5);
    this.root.quaternion.setFromUnitVectors(forward, this.normal);
    this.color.setHex(ink[state]);
    this.root.visible = true;
  }

  hide() {
    this.root.visible = false;
  }

  dispose() {
    this.hide();
    this.root.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
