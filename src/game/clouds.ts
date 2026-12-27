/** Uma camada de nuvens em coordenadas do mundo. O céu, o reflexo no rio e
 * a sombra no chão usam o mesmo vento, altura, escala e cobertura. */
export const CLOUD_FIELD = `
vec2 cloudsAt(vec3 origin, vec3 ray) {
  float path = max(8.0, 172.0 - origin.y) / max(0.065, ray.y + 0.065);
  return (origin.xz + ray.xz * path) * 0.00132 + uTime * vec2(0.00125, 0.00055);
}
float cloudLevel() {
  return 0.70 - 0.34 * uCover;
}
float cloudMass(vec2 uv) {
  vec3 field = texture2D(uNoise, uv).rgb;
  return dot(field, vec3(0.66, 0.22, 0.12));
}
`;

/** A nuvem começa acima do mundo e tem 32 blocos de altura. Integra a luz
 * por dentro da camada em Média, Alta e Ultra. Os outros modos usam uma projeção. */
export const CLOUD_SKY = /* glsl */ `
vec3 paintClouds(vec3 air, vec3 d, float sun, vec3 twilight) {
  vec2 uv = cloudsAt(cameraPosition, d);
  float level = cloudLevel();
  vec2 light = uSunDir.xz * 0.026;
  float mass = cloudMass(uv);
  float ahead = cloudMass(uv + light);
  float rim = pow(sun, 14.0);
  vec3 base = mix(uHigh, uLow, 0.62) * 0.61;
  vec3 top = uLow * 0.49 + uSunGlow * 0.89 + twilight * 0.84;
  if (uFineSky < 0.5) {
    float edge = smoothstep(level - 0.044, level + 0.108, mass);
    return mix(air, mix(base, top, clamp(0.74 + (mass-ahead)*3.8,0.0,1.0)), edge * 0.94);
  }
  vec2 plane = d.xz * (0.042 / (d.y + 0.065));
  float jitter = (texture2D(uNoise,uv * 3.2).b - 0.5) * 0.86;
  float cirrus = texture2D(uNoise, uv * vec2(0.52, 2.7) + vec2(uTime*0.00018,0.0)).b;
  vec3 distant = mix(air, uLow + uSunGlow * 0.24, 0.19 * smoothstep(0.57,0.83,cirrus));
  float through = 1.0;
  vec3 scatter = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float h = (float(i) + 0.5 + jitter) / 8.0;
    vec2 p = uv + plane * h;
    vec3 n = textureLod(uNoise,p,0.0).rgb;
    vec3 curls = textureLod(uNoise,p * 3.14 + n.bg * 0.088 + uTime * vec2(0.0004,0.0),0.0).rgb - 0.5;
    float fine = textureLod(uNoise,p * 11.5 + curls.gb * 0.12,0.0).g - 0.5;
    float shape = dot(n,vec3(0.67,0.21,0.12)) + dot(curls,vec3(0.18,0.12,0.08)) + fine * 0.066;
    float density = shape - level - 0.015 - pow(abs(h-0.35),2.0) * 0.52;
    float a = smoothstep(-0.039,0.15,density) * (0.72 - h*0.22);
    vec3 lit = textureLod(uNoise,p + light * (0.85 + h),0.0).rgb;
    float shade = clamp(0.42 + h * 0.83 + (shape - dot(lit,vec3(0.67,0.21,0.12))) * 3.5 - max(0.0,density)*1.35,0.0,1.0);
    vec3 radiant = mix(base,top,shade) + uSunGlow * rim * (0.09 + 0.54 * (1.0-a));
    scatter += through * a * radiant;
    through *= 1.0 - a;
    if (through < 0.02) break;
  }
  return distant * through + scatter;
}
`;
