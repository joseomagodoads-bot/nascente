import { meshChunk, meshFar, meshSite, paintTile, type ChunkMeshes, type Mesh } from "@/game/mesher";
import type { Chunk, Edit, World } from "@/game/world";

/**
 * A oficina do mundo: gera e monta os pedaços. Roda numa linha à parte
 * (`forge.worker.ts`) para o jogo não engasgar enquanto o jogador anda; onde o
 * navegador não deixa, o mesmo trabalho é feito aqui, aos poucos.
 */
export type Job =
  /** Pedaço detalhado. `lush`: fração do capim. */
  | { t: "near"; x: number; z: number; lush: number }
  /** Só os blocos do pedaço, para quem anda por ali sem ser visto de perto. */
  | { t: "data"; x: number; z: number }
  | { t: "cave"; x: number; z: number; band?: number }
  /** Quadro do horizonte, com o retrato do mapa. */
  | { t: "far"; x: number; z: number }
  | { t: "map"; x: number; z: number }
  | { t: "site"; x: number; z: number };

export type Made = { job: Job; chunk?: Chunk; meshes?: ChunkMeshes; mesh?: Mesh | null; paint?: Uint8Array };

/** O que o lado de lá recebe. `n` conta as mudanças já enviadas. */
export type Order =
  | { t: "start"; seed: number; useLandmarks: boolean; useSky?: boolean; useFrontiers?: boolean; useBoreal?: boolean; ruined?: boolean; placed: { k: number; t: number }[]; doors: [number, number][]; carved: number[]; felled: number[]; crops: number[] }
  | { t: "edit"; edits: Edit[]; n: number }
  | { t: "forget"; x: number; z: number; keep: number }
  | { t: "job"; job: Job };
export type Reply = { made: Made; n: number };

export function work(world: World, job: Job): Made {
  const { x, z } = job;
  if (job.t === "near") {
    const chunk = world.chunk(x, z);
    return { job, chunk, meshes: meshChunk(world, chunk, false, job.lush) };
  }
  if (job.t === "data") return { job, chunk: world.chunk(x, z) };
  if (job.t === "cave") {
    const chunk = world.chunk(x, z);
    return { job, chunk, meshes: meshChunk(world, chunk, true, 1, job.band) };
  }
  if (job.t === "site") return { job, mesh: meshSite(world, x) };
  const paint = paintTile(world, x, z);
  return job.t === "map" ? { job, paint } : { job, paint, mesh: meshFar(world, x, z) };
}

export const jobId = (j: Job) => `${j.t}${j.x},${j.z}${j.t === "cave" ? ":" + (j.band ?? 1) : ""}`;

/** Manda trabalho e recolhe o que ficou pronto. */
export class Forge {
  private crew: Worker | null = null;
  private readonly done: Reply[] = [];
  private readonly queue: Job[] = [];
  readonly busy = new Set<string>();
  private edits: Edit[] = [];
  private sent = 0;
  /** Número da última mudança que mexeu em cada lugar. */
  private readonly touched = new Map<string, number>();

  private readonly world: World;
  private readonly onSolo: () => void;

  /** `onSolo`: a outra linha caiu e o que estava com ela precisa ser pedido de novo. */
  constructor(world: World, make: (() => Worker) | null, onSolo: () => void) {
    this.world = world;
    this.onSolo = onSolo;
    if (!make) return;
    try {
      const crew = make();
      crew.onmessage = (e: MessageEvent<Reply>) => this.done.push(e.data);
      crew.onerror = () => this.solo();
      const { placed, carved, doors } = world.exportEdits();
      this.crew = crew;
      this.send({ t: "start", seed: world.seed, useLandmarks: world.useLandmarks, useSky: world.useSky, useFrontiers: world.useFrontiers, useBoreal: world.useBoreal, ruined: world.ruined, placed, carved, doors, felled: [...world.felled], crops: [...world.crops] });
      world.onEdit = (e) => this.edits.push(e);
    } catch {
      this.solo();
    }
  }

  get apart() {
    return this.crew !== null;
  }

  /** A outra linha não abriu ou caiu: o trabalho pendente volta para cá. */
  private solo() {
    this.crew?.terminate();
    this.crew = null;
    this.world.onEdit = null;
    this.edits = [];
    this.busy.clear();
    this.done.length = 0;
    this.onSolo();
  }

  private send(o: Order) {
    this.crew?.postMessage(o);
  }

  /** Quantos trabalhos ainda cabem na fila sem perder a vez para algo mais urgente. */
  get room() {
    return (this.crew ? 3 : 1) - this.busy.size;
  }

  give(job: Job) {
    this.busy.add(jobId(job));
    if (!this.crew) this.queue.push(job);
    else {
      this.flush();
      this.send({ t: "job", job });
    }
  }

  private flush() {
    if (!this.edits.length) return;
    this.sent++;
    this.send({ t: "edit", edits: this.edits, n: this.sent });
    this.edits = [];
  }

  /** O pedaço mudou: o que foi feito antes disto não serve mais. */
  outdate(x: number, z: number) {
    if (this.crew) this.touched.set(`${x},${z}`, this.sent + (this.edits.length ? 1 : 0));
  }

  forget(x: number, z: number, keep: number) {
    this.send({ t: "forget", x, z, keep });
    if (this.touched.size > 600) this.touched.clear();
  }

  /** O próximo trabalho pronto. Sem a outra linha, faz um agora. */
  take(): Made | null {
    if (!this.crew) {
      const job = this.queue.shift();
      if (!job) return null;
      this.busy.delete(jobId(job));
      return work(this.world, job);
    }
    for (;;) {
      const r = this.done.shift();
      if (!r) return null;
      const { job } = r.made;
      this.busy.delete(jobId(job));
      const byChunk = job.t === "near" || job.t === "data" || job.t === "cave";
      if (byChunk && r.n < (this.touched.get(`${job.x},${job.z}`) ?? 0)) return { job };
      return r.made;
    }
  }

  dispose() {
    this.crew?.terminate();
    this.crew = null;
    this.world.onEdit = null;
  }
}
