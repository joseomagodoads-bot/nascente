/** Serra além do alcance dos blocos. As duas silhuetas usam o mesmo ruído das nuvens. */
export const RIDGES = /* glsl */ `
vec3 ridges(vec3 skyColor, vec3 d) {
  float aa = max(0.0007, fwidth(d.y) * 0.77);
  if (uRidge.x < 0.001 || d.y <= -0.19 || d.y > 0.36) return skyColor;

  // Percorrer um círculo evita uma emenda no horizonte ao girar a câmera.
  vec2 az = normalize(d.xz);
  vec2 side = vec2(-az.y, az.x);
  vec3 range = texture2D(uNoise, az * 0.81 + vec2(0.2, 0.68) + cameraPosition.xz * 0.00029).rgb - 0.5;
  vec3 crest = texture2D(uNoise, az * 3.8).rgb - 0.5;
  float mass = 0.145 + dot(range, vec3(0.299, 0.098, 0.08)) - 0.12 * abs(range.g + 0.23 * range.b);
  float mountain = max(0.0, dot(az, normalize(vec2(0.56,-0.84))));
  mass += 0.116 * pow(mountain,17.0) - 0.018 - 0.00034 * (cameraPosition.y - 70.0);
  float peak = mass + dot(crest.rg, vec2(0.051, 0.028));
  float spur = 0.082 + dot(range, vec3(0.05, -0.074, 0.112)) + crest.b * 0.064;

  // As dobras descem em leque a partir da crista, com rocha mais fina no alto.
  float depth = 0.215 - d.y;
  vec2 wall = az * (3.8 + depth * 2.05) + side * (range.g * depth * 4.6 + 0.054 * crest.b);
  vec3 flutes = texture2D(uNoise, wall).rgb - 0.5;
  vec2 grain = az * (36.4 - d.y * 19.8) + side * (range.g * depth * 37.0) + 0.14 * flutes.gb;
  vec3 chips = texture2D(uNoise, grain).rgb - 0.5;
  float slope = flutes.g * 4.1 + range.g * 2.1 + chips.r * 1.42;
  float stone = flutes.r + flutes.b * 0.42 + chips.g * 0.86;
  if (uFineSky > 0.5) {
    vec2 rockEdge = texture2D(uNoise, az * 13.75).gb - 0.5;
    peak += 0.018 * rockEdge.x;
    spur += 0.017 * rockEdge.y;
    float adjacent = texture2D(uNoise, wall + side * 0.035).r - 0.5;
    slope += (flutes.r - adjacent) * 7.0;
  }

  // A luz nas encostas acompanha o sol, inclusive no crepúsculo.
  vec3 normal = normalize(vec3(side.x * slope - az.x, 0.68 + stone * 1.3, side.y * slope - az.y));
  float direct = smoothstep(0.08, 0.96, dot(normal, uSunDir));
  float snow = uRidge.y * smoothstep(0.165, 0.225, d.y + stone * 0.19 - abs(slope) * 0.054);
  float crag = 0.59 + 0.41 * abs(2.0*texture2D(uNoise,wall * vec2(7.1,5.3) + chips.rr * 0.12).b-1.0);
  stone += 0.32 * chips.r + 0.37 * chips.b;
  vec3 shade = uLow * 0.049 + uHigh * 0.363;
  vec3 sun = uSunGlow * direct * (0.25 + 0.75 * uDay);
  vec3 rock = shade * max(0.0, 1.0 + stone * 1.45) + sun * vec3(0.67, 0.86, 1.18) * max(0.0, 0.17 + stone * 0.42);
  vec3 ice = uLow * 0.54 + uHigh * 0.4 + sun * 0.67;
  vec3 summit = mix(rock*crag, ice, snow);
  vec3 foothill = shade * max(0.0, 0.65 + stone * 1.29 + chips.b * 0.39) + sun * vec3(0.019, 0.033, 0.049);
  float high = 1.0 - smoothstep(-aa, aa, d.y - peak);
  float low = 1.0 - smoothstep(-aa, aa, d.y - spur);
  vec3 valley = uLow * vec3(0.31,0.43,0.61);
  vec3 farColor = mix(valley, summit, 0.93 * smoothstep(-0.152, 0.135, d.y));
  vec3 nearColor = mix(valley, foothill, 0.81 * smoothstep(-0.092, 0.06, d.y));
  vec3 panorama = mix(mix(skyColor, farColor, high), nearColor, low);
  return mix(skyColor, panorama, uRidge.x * smoothstep(-0.19, -0.09, d.y));
}
`;
