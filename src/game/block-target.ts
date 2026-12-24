type Point = { x: number; y: number; z: number };
type Target = { hit: Point; face: Point | null };

/** Percorre as faces em ordem de distância. Um ponto de amostragem fixo pode
 * saltar uma quina ou atravessar a película de uma correnteza rasa. */
export function traceBlock(o: Point, d: Point, start: number, end: number,
  solid: (x: number, y: number, z: number) => boolean,
  liquid?: (x: number, y: number, z: number) => number | null): Target | null {
  if (!(end > start) || !Number.isFinite(end) || !Number.isFinite(start)) return null;
  let x = Math.floor(o.x + d.x * start);
  let y = Math.floor(o.y + d.y * start);
  let z = Math.floor(o.z + d.z * start);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const dx = d.x ? 1 / Math.abs(d.x) : Infinity;
  const dy = d.y ? 1 / Math.abs(d.y) : Infinity;
  const dz = d.z ? 1 / Math.abs(d.z) : Infinity;
  let tx = sx ? (x + (sx > 0 ? 1 : 0) - o.x) / d.x : Infinity;
  let ty = sy ? (y + (sy > 0 ? 1 : 0) - o.y) / d.y : Infinity;
  let tz = sz ? (z + (sz > 0 ? 1 : 0) - o.z) / d.z : Infinity;
  let enter = start;
  let face: Point | null = null;
  while (enter < end) {
    const exit = Math.min(tx,ty,tz,end);
    if (solid(x,y,z)) return { hit: {x,y,z}, face };
    if (liquid && exit > enter) {
      const level = liquid(x,y,z);
      const first = o.y + d.y * enter;
      const last = o.y + d.y * exit;
      if (level !== null && Math.min(first,last) < level && (face || first >= level)) {
        // Ao tocar a superfície por cima, a próxima célula livre é a de cima.
        if (first >= level && d.y < 0) face = solid(x,y+1,z) ? null : { x, y: y+1, z };
        return { hit: {x,y,z}, face };
      }
    }
    if (exit >= end) break;
    face = { x, y, z };
    enter = exit;
    if (tx <= ty && tx <= tz) { x += sx; tx += dx; }
    else if (ty <= tz) { y += sy; ty += dy; }
    else { z += sz; tz += dz; }
  }
  return null;
}
