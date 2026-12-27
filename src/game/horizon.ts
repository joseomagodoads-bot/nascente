/**
 * Os blocos distantes estão agrupados por quadro, mas cada triângulo pertence
 * a um pedaço de 16×16. Retirar só os índices desse pedaço mantém as divisas
 * e permite voltar à malha original sem refazer o relevo ou os vértices.
 */
type Indices = Uint16Array | Uint32Array;

export class HorizonIndex {
  private original?: Indices;
  private readonly runs: number[] = [];
  private readonly owners: Uint16Array;
  private readonly hidden = new Set<number>();
  private readonly buffer: Indices;

  constructor(indices: Indices, ext: Uint8Array, stride: number) {
    this.buffer = indices;
    // Mesma ordem que Terrain.mark, incluindo coordenadas negativas e torres
    // que se estendem para além do quadro que as contém.
    const owners = new Set<number>();
    let last = -1;
    for (let i = 0; i < indices.length; i += 3) {
      const p = indices[i] * 4;
      const owner = ext[p] + ext[p + 1] * stride;
      if (owner === last) continue;
      owners.add(owner);
      this.runs.push(i, owner);
      last = owner;
    }
    this.runs.push(indices.length);
    this.owners = Uint16Array.from(owners);
  }

  /** null se a placa já tem os índices certos. Só copia o original quando
   * um pedaço detalhado de fato encobre parte desta malha. */
  sync(loaded: Uint8Array): number | null {
    let changed = false;
    const runs = this.runs;
    for (const owner of this.owners) {
      const hide = loaded[owner] !== 0;
      if (this.hidden.has(owner) === hide) continue;
      if (hide) this.hidden.add(owner);
      else this.hidden.delete(owner);
      changed = true;
    }
    if (!changed) return null;
    if (!this.hidden.size) {
      this.buffer.set(this.original!);
      this.original = undefined;
      return this.buffer.length;
    }
    const original = (this.original ??= this.buffer.slice());
    let count = 0;
    for (let i = 1; i < runs.length; i += 2) {
      if (loaded[runs[i]]) continue;
      for (let k = runs[i - 1]; k < runs[i + 1]; k++) this.buffer[count++] = original[k];
    }
    return count;
  }
}
