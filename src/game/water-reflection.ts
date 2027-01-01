import * as THREE from "three";
import { CHUNK, WORLD } from "@/game/world";

/** Espelho dos rios e lagos. Só existe um alvo, compartilhado por toda a superfície. */
export class WaterReflection {
  private readonly scene: THREE.Scene;
  private readonly mat: THREE.ShaderMaterial;
  private readonly level: number;
  private readonly mirror = new THREE.PerspectiveCamera();
  private readonly direction = new THREE.Vector3();
  private readonly clip = new THREE.Plane();
  private readonly corner = new THREE.Vector4();
  private readonly equation = new THREE.Vector4();
  private target: THREE.WebGLRenderTarget | null = null;
  private next = 0;
  private frames = 4;

  constructor(scene: THREE.Scene, material: THREE.ShaderMaterial, level: number) {
    this.scene = scene;
    this.mat = material;
    this.level = level;
  }

  /** Testa os raios de uma grade na tela contra os dados que já foram enviados à GPU.
   * Ignora o mar distante, onde o céu e as nuvens bastam, e não gera nenhum bloco. */
  private inView(camera: THREE.PerspectiveCamera, reach: number) {
    const u = this.mat.uniforms;
    const loaded = (u.uLoaded.value as THREE.DataTexture).image;
    const cells = (u.uWaterCells.value as THREE.DataTexture).image;
    const survey = (u.uDepth.value as THREE.DataTexture).image;
    if (!loaded.data || !cells.data || !survey.data) return false;
    const step = WORLD / survey.width;
    const eye = camera.position;
    const dir = this.direction;
    for (let j = 0; j < 6; j++) {
      for (let i = -4; i <= 4; i++) {
        dir.set(i * 0.225, j * 0.36 - 0.9, 0).applyMatrix4(camera.projectionMatrixInverse).transformDirection(camera.matrixWorld);
        if (dir.y > -0.001) continue;
        const distance = (this.level - eye.y) / dir.y;
        if (distance < camera.near || distance > reach) continue;
        const x = Math.floor(eye.x + distance * dir.x);
        const z = Math.floor(eye.z + distance * dir.z);
        const tx = Math.floor(x / CHUNK) & (loaded.width - 1);
        const tz = Math.floor(z / CHUNK) & (loaded.width - 1);
        if (!loaded.data[tx + tz * loaded.width]) continue;
        if (!cells.data[(x & (cells.width - 1)) + (z & (cells.width - 1)) * cells.width]) continue;
        // Uma serra entre a câmera e o rio dispensa o segundo desenho da cena.
        if (distance > 18) {
          const mx = Math.floor((eye.x + x) / (2 * step)) & (survey.width - 1);
          const mz = Math.floor((eye.z + z) / (2 * step)) & (survey.width - 1);
          if (survey.data[2 * (mx + mz * survey.width) + 1] > (eye.y + this.level) * 0.5 + 3) continue;
        }
        return true;
      }
    }
    return false;
  }

  /** Reflete a pose (inclusive a inclinação lateral). O plano oblíquo da câmera
   * virtual corta o chão submerso antes que ele possa encobrir o reflexo. */
  private pose(camera: THREE.PerspectiveCamera, far: number) {
    const m = this.mirror;
    m.position.copy(camera.position);
    m.position.y = this.level * 2 - m.position.y;
    const q = camera.quaternion;
    m.quaternion.set(-q.x, q.y, -q.z, q.w);
    m.fov = camera.fov;
    m.aspect = camera.aspect;
    m.zoom = camera.zoom * 0.91;
    m.near = camera.near;
    m.far = Math.min(far, camera.far);
    m.layers.mask = camera.layers.mask;
    m.updateMatrixWorld();
    m.updateProjectionMatrix();

    const plane = this.clip;
    plane.normal.set(0, 1, 0);
    plane.constant = -this.level;
    plane.applyMatrix4(m.matrixWorldInverse);
    const edge = this.equation.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const opposite = this.corner.set(Math.sign(edge.x), Math.sign(edge.y), 1, 1).applyMatrix4(m.projectionMatrixInverse);
    const span = edge.dot(opposite);
    if (span <= 0.001) return false;
    edge.multiplyScalar(2 / span);
    const p = m.projectionMatrix.elements;
    p[2] = edge.x;
    p[6] = edge.y;
    p[10] = edge.z + 1;
    p[14] = edge.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    return true;
  }

  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, tier: number, ultra = false, interval = 0, shadow = false) {
    const u = this.mat.uniforms;
    if (tier >= 2 || u.uRich.value < 0.5) {
      if (this.target) this.dispose();
      return;
    }
    const high = tier === 0;
    const reach = ultra ? 84 : high ? 70 : 44;
    const height = camera.position.y - this.level;
    if (height < 0.07 || height > reach || u.uFirmament.value.y < 0.15 || !this.mat.visible) {
      u.uMirrorReach.value = 0;
      return;
    }
    // Entre capturas a projeção antiga continua presa ao mundo, mesmo em movimento.
    const now = performance.now();
    if (++this.frames < (high ? 2 : 4) || now < this.next || (interval && shadow && this.frames < 5)) return;
    this.frames = 0;
    this.next = now + (interval || (ultra ? 32 : high ? 48 : 95));
    if (!this.inView(camera, reach) || !this.pose(camera, ultra ? 196 : high ? 165 : 108)) {
      u.uMirrorReach.value = 0;
      return;
    }

    const side = Math.min(ultra ? 768 : high ? 512 : 320, Math.max(renderer.domElement.width, renderer.domElement.height));
    const w = Math.max(1, Math.round(side * Math.min(1, camera.aspect)));
    const h = Math.max(1, Math.round(side * Math.min(1, 1 / camera.aspect)));
    if (!this.target) this.target = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: false });
    else this.target.setSize(w, h);

    const prev = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const mip = renderer.getActiveMipmapLevel();
    const shadows = renderer.shadowMap;
    const auto = shadows.autoUpdate;
    const refresh = shadows.needsUpdate;
    const visible = this.mat.visible;
    try {
      // O rio e os canais usam o mesmo material. Nunca leem o alvo enquanto é gravado.
      this.mat.visible = false;
      shadows.autoUpdate = false;
      shadows.needsUpdate = false;
      renderer.setRenderTarget(this.target);
      if (!renderer.autoClear) renderer.clear();
      renderer.render(this.scene, this.mirror);
      u.uMirrorPV.value.multiplyMatrices(this.mirror.projectionMatrix, this.mirror.matrixWorldInverse);
      u.uMirrorMap.value = this.target.texture;
      u.uMirrorReach.value = reach;
    } finally {
      renderer.setRenderTarget(prev, face, mip);
      shadows.autoUpdate = auto;
      shadows.needsUpdate = refresh;
      this.mat.visible = visible;
    }
  }

  dispose() {
    this.mat.uniforms.uMirrorMap.value = null;
    this.mat.uniforms.uMirrorReach.value = 0;
    this.target?.dispose();
    this.target = null;
  }
}
