import * as THREE from "three";
import type { SkyUniforms } from "./atmosphere";
import type { FlightFrame } from "./flight";

import { MOON, PLANET, MAP_SCALE, SEA_Y, EXIT_Y, type Voyage } from "./voyage.ts";
import type { World } from "./world";

const landColors: Record<string,number> = {
  floresta:0x419951,pantano:0x538153,deserto:0xc89b60,gelo:0xb8dcea,
  sagrado:0x92b957,trevas:0x53496d,vulcao:0x935649,
};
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
  uniform sampler2D uNoise, uMap;
  uniform float uVoyage, uMoonNear, uMoonRadius;
  uniform mat3 uAxes;
  uniform vec3 uPlanet;
  uniform vec3 uSunDir, uSunGlow, uLow, uHigh, uSolar, uLunar;
  uniform float uHour, uCover, uHeight, uLite, uMoon, uBlood, uRadius, uLight, uPhase;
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
      float filament = texture2D(uNoise, ray.xy * 2.8 + ray.z * .75 + dust.bg * .28).g;
      vec3 tint = mix(vec3(.023,.046,.102), vec3(.091,.029,.074), smoothstep(.34,.67,dust.b));
      color += tint * belt * belt * dust.r * dust.g * (.4 + filament);
    }
    return color + mix(vec3(.56, .74, 1.), vec3(1., .85, .56), p.z - floor(p.z)) * intensity;
  }

  // Os discos têm tamanho angular fixo. Só os poucos pixels da Lua amostram
  // o relevo, e os dois astros ficam atrás da silhueta do planeta.
  vec3 celestial(vec3 c, vec3 d, float space) {
    float nightSide = step(0., uMoon);
    float sun = clamp(dot(d, uSolar), 0., 1.);
    float moon = clamp(dot(d, uLunar), 0., 1.);
    float pixel = max(.0001, length(fwidth(d)) * .48);
    if (sun > .85) {
      float r = length(d - uSolar);
      float disc = 1. - smoothstep(.032 - pixel, .032 + pixel, r);
      float corona = exp(-max(0.,r - .032) * 58.);
      vec3 gold = mix(uSunGlow, vec3(1.,.64,.285), space);
      float halo = .13 * pow(sun,28.) * smoothstep(.85,.955,sun);
      c += (gold * (halo + .39 * pow(sun,190.) + .77 * corona)
         + vec3(1.8,1.5,1.14) * disc) * mix((1. - nightSide) * uLight, 1., space);
    }
    if (moon > .95) {
      float visible = mix(nightSide * uLight, 1., space);
      vec3 right = abs(uLunar.y) > .99999 ? vec3(1.,0.,0.) : normalize(cross(uLunar, vec3(0.,1.,0.)));
      float radius = mix(.042, .081, uBlood);
      vec2 uv = vec2(dot(d, right), dot(d, cross(right, uLunar))) / radius;
      float r = length(uv);
      c += visible * mix(vec3(.017,.024,.045), vec3(.58,.042,.009), uBlood)
        * exp(-2.35 * abs(r - 1.)) * smoothstep(.95,.98,moon);
      if (r < 1. + pixel / radius) {
        float z = sqrt(max(0., 1. - r*r));
        vec3 n = right * uv.x + cross(right, uLunar) * uv.y - uLunar * z;
        // Perto das nuvens acompanha a fase exibida na superfície. Já no
        // espaço o próprio Sol ilumina a esfera e aponta o lado crescente.
        float lit = mix(uv.x * sin(uPhase) + z * cos(uPhase), dot(n, uSolar), space);
        vec3 regolith = texture2D(uNoise, uv * .11 + .3).rgb;
        float sea = smoothstep(.42,.62,regolith.r);
        float albedo = 1. - .4 * sea + .45 * (regolith.g - .5);
        if (uLite < .5) {
          vec2 ground = texture2D(uNoise, uv * .72 + regolith.gb * .21).rg;
          albedo += (ground.y - .5) * .52;
          lit += (ground.x - .5) * .25;
        }
        vec3 reflected = vec3(.016,.026,.048) * (.54 + .46 * z)
          + vec3(.072,.099,.145) * smoothstep(.85,1.,r) * space;
        vec3 ice = reflected + vec3(.91,.94,1.) * smoothstep(-.055,.18,lit) * (.41 + .59 * max(0.,lit));
        vec3 copper = mix(vec3(.42,.018,.012),vec3(1.,.13,.037),smoothstep(-.6,1.2,uv.y + .6*r*r));
        copper += vec3(.76,.21,.06) * smoothstep(.7,.98,r*r);
        c = mix(c, mix(ice,copper,uBlood) * albedo,
          visible * (1. - smoothstep(1. - pixel / radius, 1. + pixel / radius, r)));
      }
    }
    return c;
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

  // Intersecção do raio com as duas esferas. As normais do atlas e a
  // posição de reentrada são projetadas no mesmo referencial.
  float crater(vec2 p) {
    vec2 tile=floor(p);
    float h=fract(sin(dot(tile,vec2(23.7,41.19)))*5174.15);
    if(h<.42)return 0.;
    vec2 v=fract(p)-.32-vec2(fract(h*8.1),fract(h*17.8))*.36;
    float r=length(v)/(.075+.22*h);
    return (smoothstep(.58,.97,r)-smoothstep(.97,1.29,r))*.33
         - (1.-smoothstep(.44,.98,r))*.29;
  }

  vec3 dustyMoon(vec3 n, vec3 d, float mu) {
    vec3 s = uAxes*n;
    vec2 p = s.xy + vec2(.53,-.38)*s.z;
    vec3 mottling = texture2D(uNoise,p*.62).rgb;
    vec3 rock = texture2D(uNoise,p*3.4+mottling.gb*.22).rgb;
    float seas = smoothstep(.45,.65,mottling.r*.73 + rock.b*.27);
    vec2 q=p+(.5-mottling.rg)*.038;
    float pit=crater(q*5.7)+crater(q*13.6+vec2(.7,.41))*.72;
    if(uLite<.5) pit+=.4*crater(p*47.)+.18*crater(p*121.);
    float albedo = (1.02-.57*seas+(.5-rock.g)*.68+pit);
    float sun=dot(n,uSolar)+.29*pit+.15*(mottling.b-.5);
    float terminator = smoothstep(-.06,.08,sun);
    vec3 ash = mix(vec3(.75,.81,.94),vec3(.49,.6,.79),seas);
    vec3 light = vec3(.24,.31,.46)*(.66+.34*mu) + terminator*(.33+.78*max(0.,sun))*vec3(1.,.94,.83);
    vec3 color=ash*light*albedo + vec3(.17,.23,.38)*pow(1.-mu,3.);
    return mix(color,color*vec3(2.5,.36,.19),uBlood);
  }

  vec3 worldSurface(vec3 n, vec3 d, float mu) {
    vec3 a=uAxes*n;
    vec2 uv=vec2(.5+atan(a.x,a.y)/6.2831853,.5+asin(clamp(a.z,-1.,1.))/3.14159265);
    vec4 atlas=texture2D(uMap,uv);
    vec2 st=a.xz*.94+a.y*vec2(.33,.52);
    vec3 warp=texture2D(uNoise,st*1.7).rgb;
    vec3 detail=texture2D(uNoise,st*11.6+warp.rg*.5).rgb;
    float land=smoothstep(.25,.75,atlas.a+.1*(detail.g-.5));
    float grain=texture2D(uNoise,st*91.+detail.rg).g;
    vec3 ground=atlas.rgb*(.43+.46*warp.g+.47*detail.r+.36*grain);
    ground=mix(ground,vec3(.003,.036,.13)*(.47+.62*grain+.62*detail.g),.78*(1.-land));
    ground+=vec3(.015,.052,.036)*4.*land*(1.-land);
    float light=max(0.,dot(n,uSolar));
    float day=smoothstep(-.20,.31,dot(n,uSolar));
    vec2 stream=st*vec2(1.75,3.6)+warp.rb*.52+uHour*vec2(.00074,.00034);
    float cloud=texture2D(uNoise,stream).g;
    if(uLite<.5) cloud+=(texture2D(uNoise,stream*4.5+detail.gb*.31).r-.5)*.42;
    float veil=smoothstep(.53,.77,cloud);
    float glint=pow(max(0.,dot(reflect(d,n),uSolar)),94.);
    ground+=vec3(.68,.64,.46)*glint*(1.-land);
    ground=mix(ground,vec3(.9,.935,1.),veil*.87);
    vec3 result=ground*(.28+day*(.18+.65*light));
    return result+vec3(.016,.125,.415)*pow(1.-mu,2.4)*(.34+.66*day);
  }

  vec3 sphere(vec3 color, vec3 d, vec3 axis, float radius, bool isMoon) {
    float mu=dot(d,axis);
    float r=length(cross(d,axis));
    float pixel=max(.00005,.65*length(fwidth(d)));
    // A distância angular continua suave também quando o horizonte se
    // aproxima dos 90 graus. O seno sozinho cria um segundo halo atrás.
    float edge=acos(clamp(mu,-1.,1.))-asin(clamp(radius,0.,1.));
    if(!isMoon && abs(edge)<radius*.45) {
      vec3 tangent=(d*mu-axis)/max(.0001,r);
      float strength=.28+.72*smoothstep(-.5,.52,dot(tangent,uSolar));
      float limb=abs(edge)/max(.0009,radius*.020);
      color+=strength*(vec3(.02,.25,1.)*exp(-limb*.53)+vec3(.65,.94,.98)*exp(-limb*2.5));
    }
    if(isMoon) {
      float halo=exp(-abs(edge)/min(.018,.001+radius*.29));
      color+=vec3(.055,.073,.12)*halo;
    }
    if(edge<pixel) {
      float h=sqrt(max(0.,radius*radius-r*r));
      vec3 n=normalize(d*(mu-h)-axis);
      float facing=clamp(-dot(n,d),0.,1.);
      vec3 surface=isMoon?dustyMoon(n,d,facing):worldSurface(n,d,facing);
      if(!isMoon) surface+=vec3(.26,.59,.94)*pow(1.-facing,6.);
      color=mix(color,surface,1.-smoothstep(-pixel,pixel,edge));
    }
    return color;
  }

  vec3 travelSky(vec3 d) {
    vec3 color=night(uAxes*d);
    float r=length(d-uSolar);
    float pixel=max(.0001,length(fwidth(d))*.51);
    float corona=exp(-max(0.,r-.028)*74.);
    float sunlight=.108*exp(-r*5.)+.38*exp(-r*24.)+.94*corona;
    color+=vec3(1.,.58,.205)*sunlight+vec3(2.,1.75,1.28)*(1.-smoothstep(.028-pixel,.028+pixel,r));
    if(uMoonNear>.5) {
      color=sphere(color,d,uPlanet,uRadius,false);
      return sphere(color,d,uLunar,uMoonRadius,true);
    }
    color=sphere(color,d,uLunar,uMoonRadius,true);
    return sphere(color,d,uPlanet,uRadius,false);
  }

  void main() {
    vec3 d = normalize(vRay);
    if (uVoyage>.999) {
      gl_FragColor=vec4(travelSky(d),1.);
      #include <colorspace_fragment>
      return;
    }
    float orbit = smoothstep(.49, .98, uHeight);
    float nightSky = smoothstep(.44, .735, uHeight);
    float t = mix(.016, sqrt(max(0.,1. - uRadius*uRadius)), orbit);
    float mu = -d.y;
    float gap = mu - t;
    float alpha = smoothstep(.30, .635, uHeight);
    float s = max(.0, dot(d, uSunDir));
    float shine = pow(s, 15.);
    vec3 air = mix(uLow, uHigh * (.95 - .68 * nightSky), 1. - exp(-3.7 * max(.0, d.y)));
    vec3 c = air;
    if (nightSky > .0) c = mix(c, night(d), nightSky * (1. - smoothstep(.0, .024, gap)));
    c = celestial(c, d, nightSky);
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
      vec3 light = uSolar;
      float blend = smoothstep(.005, .54, orbit);
      float width = max(.00006, .6 * fwidth(gap));
      if (gap > -width) {
        float depth = sqrt(max(.0, mu * mu - t * t));
        vec3 n = normalize(vec3(0., 1., 0.) + (mu - depth) * d);
        vec3 surface = globe(n, d, light, max(.0, dot(n, -d)));
        c = mix(c, surface, blend * smoothstep(-width, width, gap));
      }
      // A espessura angular diminui à medida que a curvatura se fecha.
      float rim = abs(gap) * (19. + 12.2 * orbit / (uRadius * uRadius));
      vec3 tangent = normalize(vec3(0., 1., 0.) + t * d);
      float strength = .16 + .84 * smoothstep(-.5, .55, dot(tangent, light));
      vec3 halo = vec3(.017, .29, .97) * exp(-rim * .93) + vec3(.77, 1., .78) * exp(-rim * 3.8);
      c += halo * strength * blend;
    }
    if(uVoyage>0.) c=mix(c,travelSky(d),uVoyage);
    gl_FragColor = vec4(c, alpha);
    #include <colorspace_fragment>
  }
`;

/** Camada de alta atmosfera. Usa a textura de céu já mantida pelo terreno. */
export class FlightSky {
  private readonly plane: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly clock?: { day: number; hour: number };
  private readonly solar = new THREE.Vector3();
  private readonly lunar = new THREE.Vector3();
  private readonly horizon = new THREE.Vector3();
  private readonly arc = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();

  private readonly map = new THREE.DataTexture(new Uint8Array(256*128*4),256,128);
  private readonly axes = new THREE.Matrix4();
  private nextRow = 128;
  private atlasX = NaN;
  private atlasZ = NaN;

  // O atlas é amostrado sem criar chunks nem alterar o mapa descoberto.
  // Dividir as linhas mantém o custo da primeira decolagem fora de um único quadro.
  private paint(world: World, ox:number, oz:number) {
    if(ox!==this.atlasX || oz!==this.atlasZ) {
      this.atlasX=ox; this.atlasZ=oz;
      this.nextRow=0;
    }
    if(this.nextRow>=128) return;
    const data=this.map.image.data!;
    const stop=Math.min(128,this.nextRow+(this.nextRow===0 ? 16 : 8));
    for(let line=this.nextRow;line<stop;line++) for(let col=0;col<256;col++) {
      // Primeiro o equador e a faixa de lançamento. Depois os polos.
      const row=line%2===0 ? 64+(line>>1) : 63-(line>>1);
      const x=Math.floor(ox+(col-127.5)*Math.PI*MAP_SCALE/128);
      const z=Math.floor(oz+(row-63.5)*Math.PI*MAP_SCALE/128);
      const h=world.heightAt(x,z), i=(row*256+col)*4;
      const biome=world.biomeId(x,z);
      const water=h<60 && biome!=="gelo";
      const color=water ? 0x053166 : landColors[biome] ?? 0x297642;
      const k=water ? Math.max(.24,1-(60-h)*.065) : Math.min(1.28,.83+(h-60)*.028);
      for(let ch=0;ch<3;ch++) data[i+ch]=Math.min(255,k*(((color>>(16-ch*8))&255)/255)**2*255);
      data[i+3]=water?0:255;
    }
    this.nextRow=stop;
    this.map.needsUpdate=true;
  }

  constructor(scene: THREE.Scene, sky: SkyUniforms, clock?: { day: number; hour: number }) {
    this.clock = clock;
    this.map.wrapS=THREE.RepeatWrapping;
    this.map.minFilter=this.map.magFilter=THREE.LinearFilter;
    this.map.needsUpdate=true;
    const material = new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false,
      uniforms: {
        uMap:{value:this.map}, uAxes:{value:new THREE.Matrix3()}, uPlanet:{value:new THREE.Vector3(0,-1,0)},
        uVoyage:{value:0},uMoonNear:{value:0},uMoonRadius:{value:.03},
        uSunDir: sky.uSunDir, uSunGlow: sky.uSunGlow, uLow: sky.uLow, uHigh: sky.uHigh,
        uCover: sky.uCover, uNoise: sky.uNoise, uMoon: sky.uMoon, uBlood: sky.uBlood ?? { value: 0 },
        uSolar: { value: this.solar }, uLunar: { value: this.lunar }, uRadius: { value: .3584 },
        uLight: { value: 1 }, uPhase: { value: 0 },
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

  update(camera: THREE.PerspectiveCamera, frame: FlightFrame, _dt: number, trip?: Voyage, world?: World, here?: {x:number;z:number}) {
    const sky = this.plane;
    const h = THREE.MathUtils.clamp(frame.altitude, 0, 1);
    sky.visible = h > .3;
    if (!sky.visible) return;
    sky.position.copy(camera.position);
    const u = sky.material.uniforms;
    u.uHeight.value = h;
    u.uLite.value = frame.low ? 1 : 0;
    const y = camera.position.y;
    // Mantém o combate no primeiro plano sem revelar os blocos além da névoa.
    u.uDepth.value = Math.min(camera.far * .95, Math.max(78, y - 158));
    u.uRadius.value = .3584 / (1 + Math.max(0, y - 288) / 640);
    u.uVoyage.value=trip ? 1 : 0;
    if(world && here && h>.31 && !trip && !Number.isFinite(this.atlasX)) {
      this.atlasX=here.x; this.atlasZ=here.z; this.nextRow=0;
    }
    if(world && !trip && Number.isFinite(this.atlasX)) this.paint(world,this.atlasX,this.atlasZ);
    if(!trip) { this.orbits(h); return; }
    if(world) this.paint(world,...trip.origin);
    this.solar.copy(trip.sunDir);
    this.lunar.copy(trip.moonDir);
    u.uPlanet.value.copy(trip.worldDir);
    u.uAxes.value.setFromMatrix4(this.axes.makeRotationFromQuaternion(trip.axes));
    u.uRadius.value=(PLANET+EXIT_Y-SEA_Y)/(PLANET+trip.planetGap);
    u.uMoonRadius.value=MOON/(MOON+Math.max(.01,trip.moonGap));
    u.uMoonNear.value=trip.onMoon?1:0;
    u.uDepth.value=Math.min(camera.far*.96,Math.max(78,y-150));
    // Na borda da atmosfera a cobertura de nuvens encobre a passagem
    // entre a malha dos blocos e a representação de todo o continente.
    u.uVoyage.value=THREE.MathUtils.smoothstep(trip.planetGap,EXIT_Y-SEA_Y,104);
  }

  private orbits(h: number) {
    const u = this.plane.material.uniforms;
    const source: THREE.Vector3 = u.uSunDir.value;
    const moon = u.uMoon.value as number;
    if (!this.clock) {
      this.solar.copy(source).normalize().multiplyScalar(moon < 0 ? 1 : -1);
      this.lunar.copy(this.solar).negate();
      u.uPhase.value = moon * 2 * Math.PI;
      return;
    }
    const { day, hour } = this.clock;
    const a = (hour - 6) * Math.PI / 12;
    // A fase muda ao meio-dia na superfície. Interpolamos durante as horas
    // diurnas para que a Lua avance sem saltos mesmo vista do espaço.
    const phase = ((day % 8) - 1 + THREE.MathUtils.smoothstep(hour, 6, 18)) * Math.PI / 4;
    u.uPhase.value = phase;
    const b = a + Math.PI - phase;
    const space = THREE.MathUtils.smoothstep(h, .44, .735);
    // Mesmo plano oblíquo do Sol de superfície. A inclinação da órbita da
    // Lua separa os discos até na fase nova, inclusive na Lua de Sangue.
    const sy = Math.sin(a), my = Math.sin(b);
    u.uLight.value = THREE.MathUtils.smoothstep(Math.abs(sy + .03), 0, .1);
    this.solar.set(Math.cos(a), .65 * sy, .52 * sy).normalize();
    this.lunar.set(Math.cos(b), .65 * my - .104, .52 * my + .13).normalize();
    if (space < 1) {
      // No crepúsculo a luz do terreno muda de astro e troca o sinal de X.
      // Alinhar também o outro disco evita que ele salte entre horizontes.
      this.align(moon < 0 ? this.solar : this.lunar, source, 1 - space);
      if (u.uLight.value < 1) {
        this.horizon.set(-source.x, source.y, source.z);
        this.align(moon < 0 ? this.lunar : this.solar, this.horizon, (1 - space) * (1 - u.uLight.value));
      }
    }
  }

  // No radar da travessia, mostre o mundo deixado para trás mesmo se
  // estiver fora da câmera. A projeção é do próprio atlas da reentrada.
  private globe?: HTMLCanvasElement;
  private pixels?: ImageData;
  drawDeparture(ctx: CanvasRenderingContext2D, v: Voyage, radius: number) {
    const size = 96;
    const canvas = this.globe ??= document.createElement("canvas");
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const surface = canvas.getContext("2d");
    if (!surface) return;
    const image = this.pixels ??= surface.createImageData(size, size);
    const out = image.data, atlas = this.map.image.data!;
    const planet = v.course === "moon";
    const ratio = planet ? PLANET / (PLANET + v.planetGap) : MOON / (MOON + v.moonGap);
    const front = (planet ? v.worldDir : v.moonDir).clone().negate().applyQuaternion(v.axes);
    const light = v.sun.clone();
    const right = new THREE.Vector3(0, 0, 1);
    if (Math.abs(front.z) > .99) right.set(0, 1, 0);
    right.cross(front).normalize();
    const up = front.clone().cross(right), n = new THREE.Vector3();
    // A raiz mantém o disco distante legível na tela pequena.
    const r = radius * .91 * Math.sqrt(ratio);
    for (let j=0, k=0; j<size; j++) for (let i=0; i<size; i++, k+=4) {
      const x=(i+.5)*2/size-1, y=1-(j+.5)*2/size;
      const z2=1-x*x-y*y;
      if(z2<=0) { out[k+3]=0; continue; }
      const z=Math.sqrt(z2);
      n.copy(front).multiplyScalar(z).addScaledVector(right,x).addScaledVector(up,y);
      const col=Math.min(255, Math.floor(128+Math.atan2(n.x,n.y)*128/Math.PI));
      const row=Math.min(127, Math.floor(64+Math.asin(Math.max(-1,Math.min(1,n.z)))*128/Math.PI));
      const p=(row*256+col)*4;
      const lit=.48+.66*Math.max(0,n.dot(light)), rim=(1-z)**3;
      const band=Math.sin(35*n.z+6*Math.sin(8*n.x+5*n.y))+.58*Math.sin(28*n.y-17*n.x);
      const cloud=planet ? 156*Math.max(0,band-.64) : 0;
      for(let c=0;c<3;c++) {
        const base=planet ? Math.sqrt(atlas[p+c]*255) + c*19 : 161+25*band+c*10;
        out[k+c]=(base+cloud)*lit+rim*(110+c*80);
      }
      out[k+3]=255;
    }
    surface.putImageData(image,0,0);
    ctx.save();
    ctx.shadowColor=planet?"#248dfa":"#bfdaff";
    ctx.shadowBlur=radius*.13;
    ctx.drawImage(canvas,-r,-r,r*2,r*2);
    ctx.restore();
  }

  private align(body: THREE.Vector3, target: THREE.Vector3, amount: number) {
    this.arc.setFromUnitVectors(body, target);
    body.applyQuaternion(this.turn.identity().slerp(this.arc, amount));
  }

  dispose() {
    this.map.dispose();
    this.plane.removeFromParent();
    this.plane.material.dispose();
    this.plane.geometry.dispose();
  }
}
