import type { ClassId } from "./classes";
import { fitLook, type Look } from "@/game/looks";
import type { RaceId } from "./races";

/** Ordem das pranchas de Valdória. Os dons e o progresso nunca fazem parte de uma aparência. */
const CAST: Record<ClassId, [RaceId, Partial<Look>]> = {
  guerreiro: ["acolito", { frame: 1, hair: 3, hairColor: 3, eyes: 1 }],
  berserker: ["orc", { skin: 3, bulk: 4, hair: 6, beard: 4, head: 1 }],
  paladino: ["anao", { hairColor: 5, beard: 4, bulk: 3, head: 1 }],
  cavaleiroMorte: ["renascido", { hair: 0, head: 1, cape: 3, eyes: 1 }],
  samurai: ["humano", { hair: 7, beard: 1, head: 1, hairColor: 0 }],
  ninja: ["sombrio", { skin: 2, frame: 1, hair: 7, hairColor: 0, head: 1, bulk: 1 }],
  ladino: ["felinar", { skin: 0, hair: 0, head: 1, frame: 1, bulk: 1, cape: 2 }],
  monge: ["espirito", { skin: 3, hair: 7, hairColor: 2, eyes: 2 }],
  lanceiro: ["draconato", { skin: 0, hair: 2, hairColor: 2, bulk: 3 }],
  duelista: ["humano", { frame: 1, hair: 3, head: 1, bulk: 1, skin: 2 }],
  gladiador: ["minotauro", { skin: 0, bulk: 4, hairColor: 0 }],
  arqueiro: ["elfo", { frame: 1, hair: 11, hairColor: 6, bulk: 1 }],
  pistoleiro: ["goblin", { skin: 2, head: 1, hairColor: 3 }],
  engenheiro: ["anao", { frame: 1, hair: 6, hairColor: 1, head: 1 }],
  domador: ["licano", { skin: 0, head: 1, hairColor: 2 }],
  piromante: ["infernal", { skin: 3, hair: 3, hairColor: 0, head: 1, frame: 1 }],
  criomante: ["gelo", { skin: 0, hair: 11, hairColor: 0, beard: 2, bulk: 3, cape: 1 }],
  eletromante: ["aviano", { skin: 1, hair: 0, hairColor: 1, head: 1 }],
  arcanista: ["elfo", { frame: 1, hair: 4, hairColor: 1, head: 1 }],
  necromante: ["renascido", { skin: 0, hair: 0, bulk: 0, cape: 3 }],
  bruxo: ["sombrio", { skin: 2, eyes: 1, hair: 3, hairColor: 0, beard: 1, head: 1 }],
  hemomante: ["infernal", { skin: 3, frame: 1, hair: 11, hairColor: 2, head: 1 }],
  druida: ["silvano", { skin: 0, hair: 2, hairColor: 1, beard: 3 }],
  xama: ["pantano", { skin: 2, hair: 2, hairColor: 2, head: 1 }],
  sacerdote: ["acolito", { skin: 2, head: 1, hairColor: 1, beard: 2 }],
  bardo: ["tritao", { skin: 1, hair: 1, hairColor: 0, head: 1, frame: 1 }],
  ceifador: ["licano", { skin: 2, head: 1, hairColor: 0, cape: 3 }],
  runico: ["forjado", { skin: 0, hair: 0, eyes: 0 }],
  alquimista: ["goblin", { skin: 0, hair: 7, head: 1, frame: 1 }],
  cronomante: ["espirito", { skin: 1, hair: 4, hairColor: 1, head: 1, frame: 1 }],
};

export const ROSTER = (Object.keys(CAST) as ClassId[]).map((cls) => {
  const [race, detail] = CAST[cls];
  const look = fitLook({
    skin: 1, eyes: 0, hair: 1, hairColor: 1, beard: 0, mark: 0, markColor: 0,
    frame: 0, tall: 2, bulk: 2, dye: 0, head: 0, cape: 0, ...detail,
  }, race);
  return { race, cls, look };
});
