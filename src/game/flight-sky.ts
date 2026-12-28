import * as THREE from "three";
import type { SkyUniforms } from "./atmosphere";
import type { FlightFrame } from "./flight";

// Perspectiva de Valdória vista do alto. A câmara observa uma esfera com
// distância ao centro unitária. O ângulo do limbo diminui de 89° a 21°.
// Só o fundo usa esta escala, nunca as colisões, a altitude nem a velocidade.
const VERT = /* glsl */ `
  uniform float uDepth;
  varying vec3 vRay;
  void main() {
    vec3 ray = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.);
    vRay = ray * mat3(viewMatrix);
    gl_Position = projectionMatrix * vec4(ray * uDepth, 1.);
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uSunDir, uSunGlow, uLow, uHigh;
  uniform float uHour, uDay, uCover, uHeight, uLite, uMoon, uBlood;
  varying vec3 vRay;

  // Campo de estrelas em coordenadas celestes, sem cintilar ao bater as asas.
  vec3 night(vec3 ray) {
    vec3 cell = ray * 147.;
    vec3 p = fract(floor(cell) * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    float seed = fract((p.x + p.y) * p.z);
    vec3 v = fract(cell) - .5;
    float intensity = smoothstep(.984, 1., seed) * (1. - smoothstep(.003, .153, dot(v, v)));
    float belt = 1. - smoothstep(.0, .42, abs(dot(ray, vec3(.43, .33, .839)) + .24));
    vec3 color = vec3(.00065, .0012, .0036);
    if (uLite < .5) {
      vec3 dust = texture2D(uNoise, ray.xy * .85 + ray.z * .27).rgb;
      color += vec3(.009, .013, .033) * belt * belt * dust.r * dust.g;
    }
    return color + mix(vec3(.56, .74, 1.), vec3(1., .85, .56), p.z - floor(p.z)) * intensity;
  }

  // Uma camada de nuvens cruza o jogador antes de a curvatura aparecer.
  // A posição, o vento e o ruído vêm do mesmo referencial do céu de superfície.
  vec3 deck(vec3 d, float travel, float shine) {
    vec2 uv = (cameraPosition.xz + d.xz * travel) * .00132 + uHour * vec2(.00125, .00055);
    vec3 field = texture2D(uNoise, uv).rgb;
    vec3 curls = texture2D(uNoise, uv * 3.14 + field.bg * .088).rgb - .5;
    float level = .624 - uCover * .32;
    float density = dot(field, vec3(.66, .22, .12)) + dot(curls, vec3(.23, .14, .08));
    float shadow = texture2D(uNoise, uv + uSunDir.xz * .026).r;
    float bright = clamp(.62 + (density - shadow) * 3.6, .0, 1.);
    vec3 top = uLow * .65 + uSunGlow * (.51 + .45 * shine);
    vec3 bed = mix(uLow, uHigh, .42) * .8;
    return mix(bed, mix(bed, top, bright), smoothstep(level - .05, level + .14, density));
  }

  // Projeção contínua no hemisfério visível, sem emenda de longitude.
  vec3 globe(vec3 n, vec3 d, vec3 light, float mu) {
    vec2 pos = n.xz * .87 + n.y * vec2(-.14, .22) + cameraPosition.xz * .00024;
    vec3 warp = texture2D(uNoise, pos * 1.4).rgb;
    vec3 detail = texture2D(uNoise, pos * 6.2 + warp.rg * .36).rgb;
    float height = warp.b * .71 + detail.r * .29;
    float land = smoothstep(.528, .539, height);
    vec3 water = mix(vec3(.002, .018, .069), vec3(.007, .159, .236), smoothstep(.43, .536, height));
    vec3 coast = mix(vec3(.015, .065, .041), vec3(.213, .186, .116), smoothstep(.37, .67, warp.r));
    vec3 base = mix(water, coast * (.6 + detail.b), land);
    vec2 cloudUV = pos * vec2(1.6, 3.2) + warp.gr * .43 + uHour * vec2(.00065, .00042);
    float clouds = texture2D(uNoise, cloudUV).g;
    if (uLite < .5) {
      vec3 flecks = texture2D(uNoise, cloudUV * 3.8 + detail.gb * .31).rgb;
      clouds += dot(flecks - .5, vec3(.30, .18, .13));
    }
    float bloom = smoothstep(.50, .785, clouds);
    float sun = dot(n, light);
    float day = smoothstep(-.14, .16, sun);
    float spec = pow(max(.0, dot(reflect(d, n), light)), 88.);
    base += vec3(.53, .5, .36) * spec * (1. - land);
    vec3 ground = mix(base, vec3(.87, .91, 1.), bloom) * (.04 + day * (.085 + .82 * max(sun, .0)));
    float edge = 1. - mu;
    return ground + vec3(.016, .088, .245) * edge * edge * (.10 + day * .68);
  }

  void main() {
    vec3 d = normalize(vRay);
    float orbit = smoothstep(.49, .98, uHeight);
    float nightSky = smoothstep(.44, .735, uHeight);
    float t = mix(.016, .93358, orbit);
    float mu = -d.y;
    float gap = mu - t;
    float alpha = smoothstep(.30, .635, uHeight);
    float s = max(.0, dot(d, uSunDir));
    float shine = pow(s, 15.);
    vec3 air = mix(uLow, uHigh * (.95 - .68 * nightSky), 1. - exp(-3.7 * max(.0, d.y)));
    vec3 c = air;
    if (nightSky > .0) c = mix(c, night(d), nightSky * (1. - smoothstep(.0, .024, gap)));
    // Sol ou lua na mesma posição usada na superfície.
    c += uSunGlow * (shine * .13 + pow(s, 380.) * .76 + 3. * smoothstep(.99948, .99968, s) * (1. - uBlood));
    if (uBlood > .0 && s > .94) {
      float limb = (1. - s) / mix(.00088, .00328, uBlood);
      c += vec3(.42,.019,.006) * uBlood * pow(s, 97.);
      vec3 copper = vec3(.60,.052,.021) + vec3(.6,.21,.06) * smoothstep(.58,.97,limb);
      c = mix(c, copper, uBlood * (1. - smoothstep(.88,1.,limb)));
    }
    if (orbit < 1.) {
      float path = max(12., cameraPosition.y - 155.) / max(.06, mu + .06);
      float edge = smoothstep(-.01, .23, mu);
      float crossing = 1. - smoothstep(0., 34., abs(cameraPosition.y - 174.));
      vec3 vapor = deck(d, path, shine);
      vec3 haze = mix(uLow, vapor, edge);
      float sheet = 1. - smoothstep(.0, .23, -gap);
      c = mix(c, haze, max(edge, crossing * .58) * sheet * (1. - orbit));
    }
    if (orbit > .0) {
      vec2 azimuth = uSunDir.xz * (1. - step(.0, uMoon) * 2.);
      vec3 light = normalize(vec3(azimuth.x, .72 * (uDay - .44), azimuth.y));
      float blend = smoothstep(.005, .54, orbit);
      float width = max(.00075, .6 * fwidth(gap));
      if (gap > -width) {
        float depth = sqrt(max(.0, mu * mu - t * t));
        vec3 n = normalize(vec3(0., 1., 0.) + (mu - depth) * d);
        vec3 surface = globe(n, d, light, max(.0, dot(n, -d)));
        c = mix(c, surface, blend * smoothstep(-width, width, gap));
      }
      // A espessura angular diminui à medida que a curvatura se fecha.
      float rim = abs(gap) * (19. + 95. * orbit);
      vec3 tangent = normalize(vec3(0., 1., 0.) + t * d);
      float strength = .16 + .84 * smoothstep(-.5, .55, dot(tangent, light));
      vec3 halo = vec3(.017, .29, .97) * exp(-rim * .93) + vec3(.77, 1., .78) * exp(-rim * 3.8);
      c += halo * strength * blend;
    }
    gl_FragColor = vec4(c, alpha);
    #include <colorspace_fragment>
  }
`;

/** Camada de alta atmosfera. Usa a textura de céu já mantida pelo terreno. */
export class FlightSky {
  private readonly plane: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene, sky: SkyUniforms) {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false,
      uniforms: {
        uSunDir: sky.uSunDir, uSunGlow: sky.uSunGlow, uLow: sky.uLow, uHigh: sky.uHigh,
        uDay: sky.uDay, uCover: sky.uCover, uNoise: sky.uNoise, uMoon: sky.uMoon, uBlood: sky.uBlood ?? { value: 0 },
        uHour: sky.uTime, uHeight: { value: 0 }, uDepth: { value: 78 }, uLite: { value: 0 },
      },
      vertexShader: VERT, fragmentShader: FRAG,
    });
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.plane.name = "Alta atmosfera de Valdória";
    // A água transparente usa a ordem 8. O teste de profundidade preserva as
    // ilhas, blocos e habitantes próximos, o herói e o par de asas no primeiro plano.
    this.plane.renderOrder = 9.5;
    this.plane.frustumCulled = false;
    this.plane.visible = false;
    scene.add(this.plane);
  }

  update(camera: THREE.PerspectiveCamera, frame: FlightFrame, _dt: number) {
    const sky = this.plane;
    const h = THREE.MathUtils.clamp(frame.altitude, 0, 1);
    sky.visible = h > .3;
    if (!sky.visible) return;
    sky.position.copy(camera.position);
    const u = sky.material.uniforms;
    u.uHeight.value = h;
    u.uLite.value = frame.low ? 1 : 0;
    u.uDepth.value = Math.min(camera.far * .95, 78);
  }

  dispose() {
    this.plane.removeFromParent();
    this.plane.material.dispose();
    this.plane.geometry.dispose();
  }
}
