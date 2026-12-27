import * as THREE from "three";
import type { Spectacle } from "@/game/spectacle";

/**
 * O que os poderes fazem com a tela toda: escurecer o mundo em volta, o brilho
 * que vaza da luz e o quadro de impacto. Nada disso custa enquanto ninguém luta:
 * o jogo é desenhado como sempre, e o brilho só copia a imagem pronta quando há
 * efeito em cena.
 */

const FULL = `varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** Camada só de quem aparece recortado no quadro de impacto. */
const CUT = 11;

const CUTOUT = {
  vertexShader: `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vP; uniform float uFat;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vec3 n = normalize(normalMatrix * objectNormal);
      mv.xyz += n * uFat * -mv.z; vP = mv.xyz; gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying vec3 vP; uniform vec3 uInk; uniform vec3 uLit; uniform float uFat;
    void main() {
      vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float lit = uFat > 0.0 ? 1.0 : step(0.72, n.y * 0.9 + n.x * 0.45);
      gl_FragColor = vec4(mix(uInk, uLit, lit), 1.0);
      #include <colorspace_fragment>
    }`,
};

export class SpectacleScreen {
  private readonly shade: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly stage = new THREE.Scene();
  private readonly page: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly rays: THREE.ShaderMaterial;
  private readonly ink: THREE.ShaderMaterial;
  private readonly line: THREE.ShaderMaterial;
  private readonly pick: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly mix: THREE.ShaderMaterial;
  private readonly rts: THREE.WebGLRenderTarget[] = [];
  private shot: THREE.FramebufferTexture | null = null;
  private readonly size = new THREE.Vector2();
  private readonly at = new THREE.Vector3();
  /** Brilho ligado: só nos aparelhos que aguentam. */
  bloom = true;

  constructor(private readonly scene: THREE.Scene, private readonly show: Spectacle) {
    this.shade = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({
      vertexShader: FULL,
      fragmentShader: `
        varying vec2 v; uniform vec3 uTint; uniform float uK; uniform vec2 uAt; uniform float uAspect;
        void main() {
          // Mais escuro nas bordas; perto do golpe a cena continua legível.
          vec2 d = (v - uAt) * vec2(uAspect, 1.0); float a = min(0.93, uK * 1.15) * mix(0.78, 1.0, smoothstep(0.08, 0.75, length(d)));
          gl_FragColor = vec4(uTint, a);
          #include <colorspace_fragment>
        }`,
      uniforms: { uTint: { value: new THREE.Color() }, uK: { value: 0 }, uAt: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 } },
      transparent: true, depthTest: false, depthWrite: false,
    }));
    this.shade.frustumCulled = false;
    // Depois da água e das folhas, antes de qualquer efeito.
    this.shade.renderOrder = 9.6;
    this.shade.visible = false;
    this.shade.name = "Espetáculo · penumbra";
    scene.add(this.shade);

    const post = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, add = false) =>
      new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...(add ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor } : { blending: THREE.NoBlending }) });
    this.rays = post(`
      varying vec2 v; uniform vec3 uBg; uniform vec3 uRay; uniform vec3 uHot; uniform vec2 uAt; uniform float uAspect; uniform float uSeed;
      float h(float n) { return fract(sin(n * 91.3458 + uSeed) * 47453.5453); }
      void main() {
        vec2 d = (v - uAt) * vec2(uAspect, 1.0); float r = length(d); float th = atan(d.y, d.x) / 6.2832 + 0.5; vec3 c = uBg;
        // Três leques de raios, do mais largo ao mais fino, todos saindo do golpe.
        for (int i = 0; i < 3; i++) {
          float n = 26.0 + float(i) * 34.0; float k = floor(th * n); float f = abs(fract(th * n) - 0.5) * 2.0; float g = h(k + float(i) * 57.0);
          float from = h(k * 3.1 + float(i)) * (0.06 + float(i) * 0.16); float open = (0.25 + 0.75 * g) * smoothstep(from, from + 0.5, r + 0.12);
          float on = step(0.38 + float(i) * 0.08, g) * step(f, open) * step(from, r); c = mix(c, i == 1 ? uHot : uRay, on);
        }
        float star = 0.10 + 0.07 * h(floor(th * 40.0)) * (1.0 - abs(fract(th * 40.0) - 0.5) * 2.0); c = mix(c, uHot, step(r, star));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`, { uBg: { value: show.blow.bg }, uRay: { value: show.blow.ray }, uHot: { value: show.blow.hot }, uAt: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uSeed: { value: 0 } });
    const cut = (fat: number, side: THREE.Side) => new THREE.ShaderMaterial({ ...CUTOUT, side, uniforms: { uInk: { value: show.blow.bg }, uLit: { value: fat ? show.blow.hot : show.blow.ray }, uFat: { value: fat } } });
    this.ink = cut(0, THREE.DoubleSide);
    this.line = cut(0.0055, THREE.BackSide);

    this.pick = post(`varying vec2 v; uniform sampler2D uMap; uniform float uLow;
      void main() { vec3 c = texture2D(uMap, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uLow, 1.0, l) , 1.0); }`, { uMap: { value: null }, uLow: { value: 0.72 } });
    this.blur = post(`varying vec2 v; uniform sampler2D uMap; uniform vec2 uStep;
      void main() { vec3 c = texture2D(uMap, v).rgb * 0.227; c += (texture2D(uMap, v + uStep * 1.385).rgb + texture2D(uMap, v - uStep * 1.385).rgb) * 0.316; c += (texture2D(uMap, v + uStep * 3.231).rgb + texture2D(uMap, v - uStep * 3.231).rgb) * 0.0702; gl_FragColor = vec4(c, 1.0); }`, { uMap: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.mix = post(`varying vec2 v; uniform sampler2D uNear; uniform sampler2D uFar; uniform float uK;
      void main() { gl_FragColor = vec4((texture2D(uNear, v).rgb * 0.55 + texture2D(uFar, v).rgb * 0.8) * uK, 1.0); }`, { uNear: { value: null }, uFar: { value: null }, uK: { value: 0 } }, true);
    this.page = new THREE.Mesh(this.quad, this.rays);
    this.page.frustumCulled = false;
    this.stage.add(this.page);
  }

  private project(p: THREE.Vector3, camera: THREE.Camera, out: THREE.Vector2) {
    this.at.copy(p).project(camera);
    if (this.at.z > 1) out.set(0.5, 0.5);
    else out.set(THREE.MathUtils.clamp(this.at.x * 0.5 + 0.5, -0.2, 1.2), THREE.MathUtils.clamp(this.at.y * 0.5 + 0.5, -0.2, 1.2));
  }

  private paint(renderer: THREE.WebGLRenderer, mat: THREE.Material, to: THREE.WebGLRenderTarget | null) {
    this.page.material = mat;
    renderer.setRenderTarget(to);
    renderer.render(this.stage, this.flat);
  }

  /** Desenha o quadro. `cast` é quem aparece em silhueta no impacto. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, dt: number, cast: () => THREE.Object3D[]) {
    const { mood, blow } = this.show;
    // Com o jogo pausado (dt 0) nunca: o quadro de impacto ficaria preso na tela.
    if (blow.t > 0 && dt > 0) {
      blow.t -= dt;
      this.impact(renderer, camera, cast());
      return;
    }
    const s = this.shade;
    s.visible = mood.dim > 0;
    if (s.visible) {
      const u = s.material.uniforms;
      (u.uTint.value as THREE.Color).copy(mood.tint);
      u.uK.value = mood.dim;
      u.uAspect.value = camera.aspect;
      this.project(mood.focus, camera, u.uAt.value);
    }
    renderer.render(this.scene, camera);
    if (this.bloom && this.show.heat > 0.03) this.glow(renderer);
  }

  private impact(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, cast: THREE.Object3D[]) {
    const { scene } = this;
    const { blow } = this.show;
    this.rays.uniforms.uAspect.value = camera.aspect;
    this.rays.uniforms.uSeed.value = blow.seed + Math.floor(blow.t / 0.034) * 3.7;
    this.project(blow.at, camera, this.rays.uniforms.uAt.value);
    const was = { bg: scene.background, over: scene.overrideMaterial, mask: camera.layers.mask, clear: renderer.autoClear, shadow: renderer.shadowMap.autoUpdate };
    this.paint(renderer, this.rays, null);
    const marked: THREE.Object3D[] = [];
    for (const o of cast) o.traverse((c) => {
      const m = c as THREE.Mesh;
      // Brilho, aura e fio não têm silhueta: só corpo.
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.geometry.attributes.normal) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat.blending === THREE.AdditiveBlending || (mat.transparent && !mat.depthWrite)) return;
      c.layers.enable(CUT);
      marked.push(c);
    });
    camera.layers.set(CUT);
    scene.background = null;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.clearDepth();
    scene.overrideMaterial = this.line;
    renderer.render(scene, camera);
    renderer.clearDepth();
    scene.overrideMaterial = this.ink;
    renderer.render(scene, camera);
    for (const o of marked) o.layers.disable(CUT);
    scene.background = was.bg;
    scene.overrideMaterial = was.over;
    camera.layers.mask = was.mask;
    renderer.autoClear = was.clear;
    renderer.shadowMap.autoUpdate = was.shadow;
  }

  private glow(renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (w < 8 || h < 8) return;
    if (!this.shot || this.shot.image.width !== w || this.shot.image.height !== h) {
      this.shot?.dispose();
      this.shot = new THREE.FramebufferTexture(w, h);
      this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter;
      for (const rt of this.rts) rt.dispose();
      this.rts.length = 0;
      // Um quarto da tela para o brilho justo, um doze avos para o largo.
      for (const k of [4, 4, 12, 12]) this.rts.push(new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k)), { depthBuffer: false }));
    }
    const auto = renderer.autoClear;
    const shadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.copyFramebufferToTexture(this.shot);
    renderer.autoClear = false;
    const [a, b, c, d] = this.rts;
    this.pick.uniforms.uMap.value = this.shot;
    this.paint(renderer, this.pick, a);
    const pass = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, sx: number, sy: number) => {
      this.blur.uniforms.uMap.value = from.texture;
      (this.blur.uniforms.uStep.value as THREE.Vector2).set(sx / to.width, sy / to.height);
      this.paint(renderer, this.blur, to);
    };
    pass(a, b, 1, 0);
    pass(b, a, 0, 1);
    pass(a, c, 1, 0);
    pass(c, d, 0, 1.4);
    pass(d, c, 1.8, 0);
    pass(c, d, 0, 1.8);
    this.mix.uniforms.uNear.value = a.texture;
    this.mix.uniforms.uFar.value = d.texture;
    this.mix.uniforms.uK.value = Math.min(1, this.show.heat * 1.3) * 0.5;
    this.paint(renderer, this.mix, null);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = shadow;
  }

  /** Prepara os desenhos na abertura, junto do ensaio. */
  rehearse(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, hero: THREE.Object3D) {
    this.shade.visible = false;
    if (this.bloom) this.glow(renderer);
    this.impact(renderer, camera, [hero]);
  }

  dispose() {
    this.shade.removeFromParent();
    this.quad.dispose();
    this.shot?.dispose();
    for (const rt of this.rts) rt.dispose();
    for (const m of [this.shade.material, this.rays, this.ink, this.line, this.pick, this.blur, this.mix]) m.dispose();
  }
}
