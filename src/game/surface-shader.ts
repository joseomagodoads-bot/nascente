import { TEX as T } from "@/game/blocks";
import { FIELD } from "@/game/surface-field";

const is = (...layers: number[]) => "(" + layers.map(l => "vLayer == " + l + ".0").join(" || ") + ")";

// A orientação é definida pela normal do bloco. Nas laterais as fibras seguem
// a altura do mundo, no topo e no fundo os eixos do terreno. Acima de uma face
// contínua, o mesmo veio atravessa o limite dos cubos e dos pedaços do mapa.
export const SURFACE_HEAD = /* glsl */ `
uniform highp sampler2DArray uSurface;
uniform float uUltra;
`;

export const SURFACE_UV = /* glsl */ `
  bool paving = ${is(T.path, T.cobble)};
  bool masonry = ${is(T.brick, T.darkBrick, T.stoneBrick, T.sandBrick, T.mossBrick, T.slateBrick, T.marbleBrick)};
  bool sod = ${is(T.grass, T.moss)};
  bool bank = ${is(T.grassSide, T.holySide)};
  bool soil = bank || ${is(T.dirt, T.mud, T.podzol, T.peat, T.loam, T.gravel, T.riverClay, T.redDirt, T.gloom, T.soil, T.mulch, T.bluePeat, T.ochre, T.blight)};
  bool dune = ${is(T.sand, T.whiteSand, T.redSand, T.blackSand, T.snow, T.hail, T.ice, T.ash, T.salt)};
  bool bark = ${is(T.bark,T.pineBark,T.barkPale,T.darkBark,T.holyBark,T.abyssBark,T.mangrove)};
  bool timber = bark || ${is(T.boards, T.plank, T.timber, T.panel, T.cinderLog)};
  bool steel = ${is(T.metal, T.royalMetal, T.gilt, T.gold)};
  bool natural = soil || sod || dune || ${is(T.stone,T.basalt,T.gloomRock,T.granite,T.andesite,T.gneiss,T.diorite,T.lime,T.schist,T.slate,T.sandstone,T.pumice,T.quartzite,T.snowSide,T.blueSlate)};
  bool special = ${is(T.leaf,T.needle,T.glass,T.window,T.darkWindow,T.stained,T.rose,T.water,T.lava,T.lamp,T.crystal,T.rune,T.seeds,T.plain)};
  float fieldId = sod ? ${FIELD.turf}.0 : soil ? ${FIELD.earth}.0 : timber ? ${FIELD.grain}.0 :
    paving ? ${FIELD.road}.0 : masonry ? ${FIELD.wall}.0 : dune ? ${FIELD.sand}.0 : ${FIELD.rock}.0;
  float fineWeight = special ? 0.0 : 1.0 - smoothstep(18.0, 53.0, eyeFar);
  #ifdef NASCENTE_FRACTURE
  if (damaged) fineWeight = 0.;
  #endif
  vec2 surfaceUV = vec2(dot(vWp,tu), dot(vWp,tv));
  vec2 phase = an.y > 0.6 ? vec2(0.0) : vec2(0.31,0.16);
  vec2 density = paving ? vec2(0.355) : masonry ? vec2(0.385) :
    timber ? vec2(0.89,0.53) : sod ? vec2(0.695) : soil ? vec2(0.62) : vec2(0.46);
  vec2 siteUV = surfaceUV * density + phase;
  vec2 localUV = siteUV;
  vec2 fdx = dFdx(surfaceUV) * density, fdy = dFdy(surfaceUV) * density;
  float cavity = 1.0;
  vec4 reliefField = vec4(0.5);
  float specular = 0.0;
  vec2 localBump = vec2(0.0);
  float blockMix = 1.0;
  bool cutStone = paving || masonry;
  bool macroRelief = cutStone || natural || bark;
  if (fineWeight > 0.0) {
    vec2 focusX = fdx * 0.84, focusY = fdy * 0.84;
    // Interseção do raio com a altura do material em coordenadas do mundo.
    // Compara alturas no mesmo sistema ao olhar para o piso ou para uma parede.
    if (uDepthTex > 0.5 && eyeFar < 14.0 && macroRelief) {
      vec3 eyeLine = toEye / max(eyeFar,0.01);
      float scale = cutStone ? 0.085 : sod ? 0.022 : dune ? 0.031 : 0.046;
      vec2 shift = vec2(dot(eyeLine,tu),dot(eyeLine,tv)) * density *
        (scale * (1.0 - smoothstep(8.0,14.0,eyeFar)) / max(0.29,dot(eyeLine,normalize(vWn))));
      float pixelSpan = max(0.00001, max(length(focusX), length(focusY)));
      float reliefPixels = length(shift) / pixelSpan;
      float steps = ceil(mix(3.0, mix(7.0,14.0,uUltra),smoothstep(0.25,6.0,reliefPixels)));
      float delta = 1.0 / steps;
      float previous = -1.0;
      for (int j = 0; j < 15; ++j) {
        if (float(j) > steps) break;
        float depth = float(j) * delta;
        localUV = siteUV - shift * depth;
        float gap = textureGrad(uSurface,vec3(localUV,fieldId),focusX,focusY).a + depth - 1.0;
        if (gap >= 0.0) {
          localUV += shift * delta * gap / max(0.0001, gap - previous);
          break;
        }
        previous = gap;
      }
    }
    reliefField = textureGrad(uSurface,vec3(localUV, fieldId),focusX,focusY);
    // Uma segunda escala de sedimento rompe a repetição e acompanha a luz.
    if (uRich > 0.5 && eyeFar < 16.0 && !sod) {
      vec4 grain = textureGrad(uSurface,vec3(localUV * 3.71, ${FIELD.earth}.0),fdx * 3.71,fdy * 3.71);
      reliefField.rgb += (grain.rgb - 0.5) * (0.32 * (1.0 - smoothstep(7.0,16.0,eyeFar)));
    }
    if (macroRelief && uDepthTex > 0.5 && eyeFar < 12.0) {
      vec2 sun2 = vec2(dot(uSunDir,tu),dot(uSunDir,tv));
      float beamSlope = max(0.06, dot(normalize(vWn),uSunDir));
      float blocker = 0.0;
      for(int j=1;j<=3;j++){
        float s = float(j) * 0.012;
        float other = textureGrad(uSurface,vec3(localUV + s * sun2,fieldId),focusX,focusY).a;
        blocker = max(blocker,other - reliefField.a - s * 18.0 * beamSlope);
      }
      cavity = 1.0 - smoothstep(0.035,0.28,blocker) * 0.69 * (1.0 - smoothstep(7.0,12.0,eyeFar));
    }
  }
`;

export const SURFACE_COLOR = /* glsl */ `
  if (fineWeight > 0.0) {
    float grit = reliefField.b;
    float highSpot = reliefField.a;
    vec3 base = diffuseColor.rgb;
    vec3 mineral = texture2D(uNoise, surfaceUV * 0.081 + vWp.yz * 0.007).rgb;
    float moisture = smoothstep(0.32,0.69,mineral.g);
    if (cutStone) {
      // Tons por junta. O calçamento ocupa vários blocos, sem contorno quadrado.
      float face = smoothstep(0.23,0.49,highSpot);
      vec3 limestone = mix(vec3(0.137,0.153,0.166),vec3(0.34,0.29,0.226),smoothstep(0.26,0.72,grit));
      vec3 patina = mix(vec3(0.053,0.042,0.021),vec3(0.046,0.068,0.021),moisture);
      vec3 stone = paving ? limestone : mix(base,vec3(0.232,0.218,0.192),vLayer == ${T.brick}.0 ? 0.83 : 0.13);
      vec3 placed = mix(patina,stone,face) * (0.39 + grit * 1.2);
      float weather = smoothstep(0.52,0.74,mineral.r) * (1.0 - smoothstep(0.34,0.65,highSpot));
      placed *= mix(vec3(1.0),vec3(0.49,0.67,0.30),weather);
      diffuseColor.rgb = mix(base,placed,fineWeight * (paving ? 1.0 : 0.92));
      blockMix = 1.0 - fineWeight * 0.94;
      specular = (0.10 + 0.16 * moisture) * face;
    } else if(sod) {
      vec3 grassTone = base * mix(vec3(0.52,0.74,0.62),vec3(1.06,0.96,0.65),mineral.r);
      vec3 turf = mix(vec3(0.064,0.043,0.014), grassTone, smoothstep(0.19,0.41,highSpot));
      diffuseColor.rgb = mix(base,turf * (0.13 + grit * 1.69),fineWeight);
      blockMix = 0.40;
    } else {
      float amount = natural ? 1.68 : timber ? 1.38 : steel ? 0.52 : 0.91;
      float shade = clamp(1.0 + (grit - 0.5) * amount,0.24,1.74);
      if (soil) {
        vec3 color = mix(vec3(0.077,0.044,0.021),vec3(0.268,0.188,0.111),smoothstep(0.22,0.77,grit));
        if (vLayer == ${T.dirt}.0 || bank) base = mix(base,color,0.47 * (bank ? 1.0 - tex.a : 1.0));
        base *= mix(vec3(1.06,0.97,0.86),vec3(0.59,0.54,0.51),moisture * 0.85);
      } else if (natural && !dune) {
        base *= mix(vec3(0.70,0.81,0.94),vec3(1.12,0.97,0.82),mineral.r);
        base *= mix(vec3(1.0),vec3(0.38,0.56,0.26),smoothstep(0.62,0.76,mineral.b) * moisture * 0.81);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb,base * shade,fineWeight);
      specular = steel ? 0.70 : timber ? 0.09 : soil ? 0.04 + 0.075 * moisture : 0.10;
      blockMix = natural ? 0.58 : 0.83;
    }
    localBump = (reliefField.rg * 2.0 - 1.0) * fineWeight * (steel ? 0.22 : cutStone ? 1.18 : 0.84);
    specular *= fineWeight;
  }
`;
