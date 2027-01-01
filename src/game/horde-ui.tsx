import { CAVE_LAYERS, CAVE_SPAWNS, CLASSES, BOSSES, MONSTERS, MONSTER_KINDS, RANKS, RANK_COLOR, SECRET_BOSSES, SPAWNS, STAGES, type SpawnRow } from "@/game/bestiary";
import { ORES } from "@/game/ores";
import { BIOMES, CORE_BIOMES, isFrontier, type HudTarget } from "@/game/content";
import type { Banner, HudBoss } from "@/game/horde";
import type { Save } from "@/game/save";
import { BOSS_ULTIMATES, ultimateOf } from "./boss-ultimates";
import { hunts } from "./hunts/rules";

export function TargetBar({ target, desk }: { target: HudTarget; desk: boolean }) {
  const color = RANK_COLOR[target.rank];
  return (
    <div className={`nv-enemy pointer-events-none absolute top-40 left-3 w-44 sm:top-4 ${desk ? "sm:left-1/2 sm:-translate-x-1/2" : "sm:left-[19.5rem]"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-sm font-semibold text-fg">{target.name}</p>
        <p className="font-display text-base leading-none" style={{ color }}>
          {target.rank}
        </p>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full" style={{ width: `${Math.max(0, (target.hp / target.max) * 100)}%`, background: color }} />
      </div>
      {target.posture !== undefined && <div className="nv-balance" aria-label="Postura do inimigo" role="meter"
        aria-valuenow={Math.round(100 * target.posture)} aria-valuemin={0} aria-valuemax={100}>
        <i style={{width:target.posture * 100 + "%"}}/></div>}
      <div className="mt-1 flex items-center justify-between text-[0.7rem] leading-none text-fg/80">
        <span>
          {target.stage} · nv {target.level}
        </span>
        <span className="flex gap-1" aria-label={`${target.skills} habilidades`}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="size-1.5 rotate-45" style={{ background: i < target.skills ? color : "var(--color-line)" }} />
          ))}
        </span>
      </div>
    </div>
  );
}

export function BossBar({ boss, desk }: { boss: HudBoss; desk: boolean }) {
  if (boss.charging) return (
    <div className="nv-skybar" data-lake={boss.name==="Orvath"} role="group" aria-label={boss.name}>
      <div><strong>{boss.name} <span>· {boss.title}</span></strong><em>{boss.rank}</em></div>
      <div className="nv-sky-health" role="meter" aria-label={"Vida de " + boss.name} aria-valuemin={0}
        aria-valuemax={boss.max} aria-valuenow={boss.hp}><i style={{width:100*boss.hp/boss.max+"%"}} /></div>
      <div className="nv-sky-charge" role="meter" aria-label={boss.name === "Canglong" ? "Carga elétrica" : "Tempo até o golpe"} aria-valuemin={0}
        aria-valuemax={100} aria-valuenow={Math.round(boss.strain*100)}><i style={{width:100*boss.strain+"%"}} /></div>
      <p data-danger={!!boss.cue}>{boss.cue || boss.form}</p>
    </div>
  );
  // No celular deitado o topo é dos botões: a barra desce para o vão entre o manche e os golpes.
  const place = desk ? "sm:top-4 sm:right-[23rem] sm:left-[20rem]" : "sm:top-auto sm:bottom-3 sm:right-[14rem] sm:left-[9.5rem]";
  return (
    <div className={`nv-boss pointer-events-none absolute top-40 right-3 left-3 max-w-xl sm:mx-auto ${place}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate font-display text-base leading-none text-fg drop-shadow">
          {boss.name}, {boss.title}
        </p>
        <p className="font-display text-base leading-none" style={{ color: RANK_COLOR[boss.rank] }}>
          {boss.rank}
        </p>
      </div>
      <div className="relative mt-1.5 h-2.5 overflow-hidden rounded-sm border border-line bg-bg/80">
        <div className="h-full bg-danger transition-[width] duration-150" style={{ width: `${(boss.hp / boss.max) * 100}%` }} />
        <span className="absolute inset-y-0 left-1/2 w-px bg-fg/40" />
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-sm bg-bg/70" role="meter" aria-label="Postura" aria-valuenow={Math.round(boss.strain * 100)}>
        <div className="h-full" style={{ width: `${(boss.dazed ? 1 : boss.strain) * 100}%`, background: boss.dazed ? "#ffe7a3" : "#d9a441" }} />
      </div>
      {boss.impactIn !== undefined ? (
        <div className="mt-1 flex items-center gap-2 rounded-sm bg-bg/90 px-2 py-1 text-xs text-fg" aria-label={boss.cue}>
          <span className="shrink-0">Impacto</span>
          <div className="h-1.5 flex-1 bg-line">
            <div className="h-full" style={{ width: Math.min(100, 100 * boss.impactIn / 1.3) + "%", background: boss.impactIn < 0.42 ? "#ff6944" : "#ffe7a3" }} />
          </div>
          <strong className="tabular-nums">{(Math.ceil(boss.impactIn * 10) / 10).toFixed(1).replace(".", ",")} s</strong>
        </div>
      ) : (boss.dazed || boss.form) && <p className="mt-1 text-xs leading-none text-fg/85">{boss.dazed ? "Postura quebrada · ataque agora" : boss.form}</p>}
    </div>
  );
}

export function BannerView({ banner }: { banner: Banner }) {
  return (
    <div key={banner.title} className="boss-banner pointer-events-none absolute inset-x-0 top-[26%] px-4 py-3 sm:top-[24%] text-center">
      <p className={`font-display text-2xl leading-tight sm:text-4xl lg:text-5xl ${banner.kind === "vitoria" ? "text-[#ffe7a3]" : "text-fg"}`}>{banner.title}</p>
      <p className="mt-1 text-sm text-fg/85 italic">{banner.sub}</p>
    </div>
  );
}

function bloodWord(n: number): string {
  if (n <= 0) return "quieto";
  if (n < 4) return "inquieto";
  if (n < 9) return "faminto";
  if (n < 16) return "sanguinário";
  return "lenda viva";
}

function Species({ row, save }: { row: SpawnRow; save: Save }) {
  const m = MONSTERS[row.kind];
  const threat = save.threat[MONSTER_KINDS.indexOf(row.kind)] ?? 0;
  const ceiling = Math.min(RANKS.length-1,RANKS.indexOf(row.max)+Math.min(3,Math.floor(threat/6)));
  const next = [6,8,12,18].find(n=>n>threat && ceiling < RANKS.length-1);
  return (
    <li className="border-t border-line py-2">
      <p className="flex justify-between gap-2 text-sm text-fg">
        <span>{m.name}</span>
        <span className="shrink-0 font-display text-xs">
          <span style={{ color: RANK_COLOR[row.min] }}>{row.min}</span>
          <span className="text-muted"> a </span>
          <span style={{ color: RANK_COLOR[row.max] }}>{row.max}</span>
        </span>
      </p>
      <p className="text-xs leading-snug text-muted">{m.line}</p>
      {m.ore && <p className="mt-0.5 text-xs text-fg/85">Espécie local · Pode deixar {ORES[m.ore].name.toLocaleLowerCase("pt-BR")}.</p>}
      <p className="mt-0.5 text-xs leading-snug text-fg/75">{m.skills.map((s) => s.name).join(" · ")}</p>
      {m.blind && <p className="mt-0.5 text-xs text-muted">Cego: caça só pelo barulho. Pare e ele perde você.</p>}
      <p className="mt-0.5 text-xs text-accent">Ameaça {threat} · {bloodWord(threat)} · até {RANKS[ceiling]}{next ? ` · ${next===8?"bônus":"teto"} em ${next}` : ""}</p>
    </li>
  );
}

function Finisher({ kind }: { kind: string }) {
  const id = ultimateOf(kind);
  if (!id) return null;
  const move = BOSS_ULTIMATES[id];
  return (
    <p className="mt-1 text-xs leading-snug text-muted">
      <strong className="text-fg">{move.name}</strong> · {move.guide}.
    </p>
  );
}

export function Bestiary({ save }: { save: Save }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-fg">Bestiário</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        A classe do monstro define quais golpes e vantagens ele tem. O nível vai de 1 a 10 dentro de cada classe.
        Os losangos cheios na barra do alvo indicam quantas habilidades estão disponíveis. Chefes têm fases próprias.
      </p>

      <details className="mt-2 rounded-lg border border-line px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm text-fg">Mundo Invertido</summary>
        <div className="grid gap-2 border-t border-line py-2 text-xs leading-relaxed text-muted">
          <p><strong className="text-fg">Mímico Corrompido.</strong> A construção se desfaz e sai correndo. Se encontrar o mesmo bicho de novo, role para o lado quando ele abrir os braços.</p>
          <p><strong className="text-fg">Saltadores.</strong> A casca pode ser de brasa, gelo, minério ou cristal. Quando o núcleo acender, saia do círculo ou destrua a criatura para recuperar o material.</p>
        </div>
      </details>
      <details className="mt-2 rounded-lg border border-line px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm text-fg">Classes dos monstros · F a SSS+</summary>
        <ul className="mt-1 flex flex-col">
          {RANKS.map((r) => (
            <li key={r} className="flex gap-3 border-t border-line py-1.5 text-xs leading-snug">
              <span className="w-10 shrink-0 font-display text-base leading-none" style={{ color: RANK_COLOR[r] }}>
                {r}
              </span>
              <span className="text-muted">
                <span className="font-semibold text-fg">{CLASSES[r].title}.</span> {CLASSES[r].line}
                <span className="mt-0.5 block text-fg/80">
                  {CLASSES[r].skills} {CLASSES[r].skills === 1 ? "habilidade" : "habilidades"}
                  {CLASSES[r].aura && " · aura"}
                  {CLASSES[r].fury && " · fúria abaixo de 40% de vida"}
                  {CLASSES[r].second && " · uma segunda vida"}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="border-t border-line pt-2 text-xs text-muted">{STAGES.map((s) => `${s.name} (nv ${s.from})`).join(" → ")}</p>
      </details>

      <details className="mt-2 rounded-lg border border-line px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm text-fg">
          Céu de Valdória <span className="text-xs text-muted">· Canglong, Senhor do Trovão</span>
        </summary>
        <div className="grid gap-2 border-t border-line py-2 text-xs leading-relaxed text-muted">
          <p>Um clarão revela escamas azuis entre as nuvens. Canglong não guarda um covil. Na Lua de Sangue, ele aparece com mais frequência e ataca mais rápido.</p>
          <p>Toque duas vezes para frente e segure para subir. Sem asas, use a corrente a céu aberto quando ele passar. A partir de Y 134, aproxime-se e segure o ataque para disparar a Repetidora de Impacto. Acerte a cabeça durante a carga para causar mais dano.</p>
          <p>Saia da marca da Presa Celeste. Suba ou mergulhe para escapar da Coroa de Raios. Contra o Sopro do Trovão, desvie para o lado. Abaixo de meia vida, ele entra em fúria.</p>
          <p><strong className="text-fg">Firmamento Partido</strong> · No quarto ataque, suba ou mergulhe pelo menos cinco blocos para sair da camada de raios.</p>
          <p className="text-accent">Mergulhe abaixo de Y 112 para encerrar a perseguição. Vitórias · {save.dragonKills ?? 0}</p>
        </div>
      </details>
      {save.boreal && <details className="mt-2 rounded-lg border border-line px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm text-fg">
          Lago do Eclipse · Orvath, Leviatã do Eclipse
        </summary>
        <p className="border-t border-line py-2 text-xs leading-relaxed text-muted">
          <strong className="text-fg">Maré de Estilhaços</strong> · Saia do centro e siga a faixa turquesa.
          No segundo pulso, as fendas giram. Nade para a faixa vizinha. As lâminas atravessam a água até o fundo.
        </p>
      </details>}
      {(save.frontiers ? BIOMES : CORE_BIOMES).map((b) => {
        const boss = isFrontier(b.id) ? undefined : BOSSES[b.id];
        const won = boss && save.bosses?.[boss.kind]?.n;
        return (
          <details key={b.id} className="mt-2 rounded-lg border border-line px-3 py-2">
            <summary className="cursor-pointer py-1 text-sm text-fg">
              {b.name} <span className="text-xs text-muted">· {SPAWNS[b.id].length} monstros{boss && " e 1 boss"}</span>
            </summary>
            {boss && <div className="mt-1 border-t border-line py-2">
              <p className="flex justify-between gap-2 text-sm font-semibold text-fg">
                <span>
                  {boss.name}, {boss.title}
                </span>
                <span className="font-display" style={{ color: RANK_COLOR[boss.rank] }}>
                  {boss.rank}
                </span>
              </p>
              <p className="text-xs leading-snug text-muted">{boss.line}</p>
              <Finisher kind={boss.kind} />
              <p className="mt-0.5 text-xs text-accent">{won ? `Vencido ${won}×` : `Recomendado: nível ${boss.heroLevel}`}</p>
              <p className="mt-2 text-xs font-semibold text-fg">Caçada · {MONSTERS[hunts[boss.biome].kind].name}</p>
              <Finisher kind={hunts[boss.biome].kind} />
            </div>}
            <ul className="flex flex-col">
              {SPAWNS[b.id].map((row) => (
                <Species key={row.kind} row={row} save={save} />
              ))}
            </ul>
          </details>
        );
      })}

      {([1, 2, 3] as const).map((n) => (
        <details key={n} className="mt-2 rounded-lg border border-line px-3 py-2">
          <summary className="cursor-pointer py-1 text-sm text-fg">
            Cavernas: {CAVE_LAYERS[n]} <span className="text-xs text-muted">· {CAVE_SPAWNS[n].length} monstros</span>
          </summary>
          <ul className="mt-1 flex flex-col">
            {CAVE_SPAWNS[n].map((row) => (
              <Species key={row.kind} row={row} save={save} />
            ))}
          </ul>
        </details>
      ))}

      <details className="mt-2 rounded-lg border border-line px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm text-fg">
          Os que ninguém anuncia <span className="text-xs text-muted">· 3 bosses secretos</span>
        </summary>
        <ul className="mt-1 flex flex-col">
          {Object.values(SECRET_BOSSES).map((boss) => {
            const met = save.bosses?.[boss.kind];
            return (
              <li key={boss.kind} className="border-t border-line py-2">
                <p className="flex justify-between gap-2 text-sm font-semibold text-fg">
                  <span>{met ? `${boss.name}, ${boss.title}` : "???"}</span>
                  <span className="font-display" style={{ color: RANK_COLOR[boss.rank] }}>
                    {boss.rank}
                  </span>
                </p>
                <p className="text-xs leading-snug text-muted">{met ? boss.line : boss.secret!.hint}</p>
                {met && <Finisher kind={boss.kind} />}
                {met && <p className="mt-0.5 text-xs text-accent">{met.n ? `Vencido ${met.n}×` : `Recomendado: nível ${boss.heroLevel}`}</p>}
              </li>
            );
          })}
        </ul>
      </details>
    </section>
  );
}
