import type { Weapon } from "@/game/classes";
import { ARMS, type ItemId } from "@/game/gear";

// Cada classe já tem uma arma nativa indestrutível. O nome acompanha essa
// arma sem criar uma segunda peça que possa ser derretida ou descartada.
type Supply = readonly [ItemId, number];
type Gift = { title: string; supplies: readonly [Supply, Supply] };

function gift(title: string, first: Supply, second: Supply): Gift {
  return { title, supplies: [first, second] };
}

export const CLASS_GIFTS: Record<Weapon, Gift> = {
  sword: gift("da Vigília", ["casca", 1], ["reparo", 1]),
  greataxe: gift("do Urso", ["tonico", 1], ["pocao", 1]),
  hammer: gift("da Aurora", ["casca", 1], ["b:lanterna", 2]),
  greatsword: gift("do Último Voto", ["casca", 1], ["b:cogumelo", 2]),
  katana: gift("da Flor de Inverno", ["tonico", 1], ["reparo", 1]),
  ninjato: gift("da Lua Nova", ["tonico", 1], ["b:folhas", 4]),
  dagger: gift("do Beco", ["fortuna", 1], ["tonico", 1]),
  fist: gift("do Sino", ["casca", 1], ["tonico", 1]),
  lance: gift("da Asa Azul", ["tonico", 1], ["b:pinho", 2]),
  rapier: gift("do Terceiro Toque", ["reparo", 1], ["pao", 1]),
  trident: gift("da Arena", ["casca", 1], ["pao", 1]),
  bow: gift("da Mata Alta", ["pao", 1], ["b:carvalho", 2]),
  pistol: gift("do Poente", ["reparo", 1], ["cobre", 2]),
  wrench: gift("da Caldeira", ["reparo", 1], ["pressa", 1]),
  whip: gift("do Matagal", ["pao", 1], ["fruta", 2]),
  staffFire: gift("do Ocaso", ["pocao", 1], ["b:madeira_seca", 2]),
  staffIce: gift("da Geada", ["casca", 1], ["b:cristal", 1]),
  staffBolt: gift("do Temporal", ["pressa", 1], ["cobre", 2]),
  wand: gift("da Torre", ["fortuna", 1], ["b:estante", 1]),
  staffBone: gift("da Cripta", ["pocao", 1], ["b:cogumelo", 2]),
  hexblade: gift("do Pacto", ["pocao", 1], ["fortuna", 1]),
  ritual: gift("da Veia Rubra", ["pocao", 1], ["fruta", 2]),
  staffRoot: gift("do Bosque", ["casca", 1], ["b:folhas", 4]),
  totem: gift("dos Ecos", ["fortuna", 1], ["b:tronco", 2]),
  scepter: gift("do Alvorecer", ["pocao", 1], ["b:lanterna", 2]),
  lute: gift("da Estrada", ["pao", 1], ["tonico", 1]),
  scythe: gift("da Última Lua", ["tonico", 1], ["b:cogumelo", 2]),
  runeblade: gift("do Norte", ["reparo", 1], ["b:cristal", 1]),
  flask: gift("da Transmutação", ["pressa", 1], ["frasco", 2]),
  staffClock: gift("das Areias", ["pressa", 1], ["b:areia", 4]),
};

export function birthWeapon(held: Weapon): string {
  return `${ARMS[held].name} ${CLASS_GIFTS[held].title}`;
}
