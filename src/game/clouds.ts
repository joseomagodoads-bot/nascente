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

/** A luz rasante atravessa as bordas e a base fica azulada. No modo leve,
 * duas consultas bastam para dar volume. A sombra usa só a primeira. */
export const CLOUD_SKY = `
vec3 paintClouds(vec3 air, vec3 d, float sun, vec3 twilight) {
  vec2 uv = cloudsAt(cameraPosition, d);
  float level = cloudLevel();
  float n = cloudMass(uv);
  vec2 light = uSunDir.xz * 0.037;
  float ahead = cloudMass(uv + light);
  if (uFineSky > 0.5) {
    vec3 fine = texture2D(uNoise, uv * 3.1 + uTime * 0.0004).rgb;
    float detail = (fine.g - 0.5) * 0.13 + (fine.r - 0.5) * 0.18;
    n += detail + (texture2D(uNoise, uv * 9.4).g - 0.5) * 0.054;
    ahead = mix(ahead, cloudMass(uv + light * 2.1), 0.36);
    // Fiapos altos, estirados pelo vento acima da camada mais densa.
    float cirrus = texture2D(uNoise, uv * vec2(0.54, 2.9) + vec2(0.17, 0.0)).b;
    air = mix(air, uLow + uSunGlow * 0.12, 0.22 * smoothstep(0.54, 0.82, cirrus));
  }
  float edge = smoothstep(level - 0.064, level + 0.08, n);
  float depth = smoothstep(level - 0.018, level + 0.21, n);
  float illumination = clamp(0.7 + (n - ahead) * 3.65 - 0.52 * depth, 0.0, 1.0);
  vec3 base = mix(uHigh, uLow, 0.69) * 0.68;
  vec3 top = uLow * 0.52 + uSunGlow * 0.74 + twilight * 0.84;
  vec3 cloud = mix(base, top, illumination);
  cloud += uSunGlow * (1.0 - depth) * (0.1 + pow(sun, 12.0) * 1.6);
  return mix(air, cloud, edge * 0.97);
}
`;
