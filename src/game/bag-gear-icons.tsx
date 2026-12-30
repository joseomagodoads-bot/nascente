import type { ReactNode } from "react";
import type { Weapon } from "./classes";
import type { Family, ToolKind } from "./gear";
import type { Slot } from "./kit";

const ink = "#161821";
const brass = "#d2a565";
const edge = "#ffe2a0";
const hide = "#9c5934";
const dark = "#14192970";
const light = "#fff9e39c";

// A cor herdada vem do metal ou da classe. As facetas seguem uma luz no alto à esquerda.
function Art({ color, children }: { color: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" className="size-9 shrink-0" color={color} fill={color} strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function Plate({ d, lit, shade, fill }: { d: string; lit: string; shade: string; fill?: string }) {
  return <>
    <path d={d} fill={fill} stroke={ink} strokeWidth="2.8" paintOrder="stroke" />
    <path d={shade} fill={dark} />
    <path d={lit} fill={light} />
  </>;
}

const armor: Record<Slot, ReactNode> = {
  elmo: <>
    <Plate d="M6 20 11 9 24 3 37 9 42 20 40 36 29 44 28 29 20 29 19 44 8 36Z"
      lit="M6 20 11 9 24 3 18 9 14 17ZM9 27 14 30 12 37 9 35Z"
      shade="M24 3 37 9 42 20 40 36 29 44 37 33 35 18 28 8 24 18Z M15 27 20 29 19 44 15 39Z" />
    <path d="M7 20 24 23 41 20 38 27 29 31 27 39 21 39 19 31 10 27Z" fill={ink} />
    <path d="M5 17 21 20 21 6 24 2 27 6 27 20 43 17 43 21 27 25 26 35 24 39 22 35 21 25 5 21Z" fill={brass} stroke={ink} />
    <path d="M24 3V36L22 24 6 19 22 21 22 7Z" fill={edge} />
  </>,
  peitoral: <>
    <path d="M9 13 15 5H33L39 13 35 42 24 45 13 42Z" fill="#51322a" stroke={ink} strokeWidth="2" />
    <Plate d="M3 19 6 9 15 5 20 12 28 12 33 5 42 9 45 19 36 22 35 37 24 43 13 37 12 22Z"
      lit="M3 19 6 9 15 5 9 11 7 18ZM13 20 19 14 24 17 15 26ZM13 32 24 36 15 35Z"
      shade="M24 16 32 9 36 22 35 37 24 43ZM37 16 42 9 45 19 36 22ZM12 25 24 29 36 25 35 29 24 34 13 29Z" />
    <path d="M14 6 24 14 34 6 32 14 24 20 16 14ZM3 16 13 12 12 18 3 21ZM45 16 35 12 36 18 45 21ZM12 34 24 39 36 34 36 39 24 45 12 39Z" fill={brass} stroke={ink} />
    <path d="M16 10 24 15 32 10 24 18ZM24 20 27 25 24 29 21 25Z" fill={edge} />
  </>,
  grevas: <>
    <Plate d="M7 5H41L39 24 42 29 38 43 27 45 24 21 21 45 10 43 6 29 9 24Z"
      lit="M8 13 14 13 12 24 9 24ZM6 29 13 24 20 27 12 28 9 34ZM27 27 34 24 40 29 34 27ZM29 34 33 36 28 44Z"
      shade="M7 6 41 6 40 20 34 23 28 16 25 29 20 24 16 16 8 17ZM15 23 21 27 21 45 14 43ZM34 23 42 29 38 43 32 44Z" />
    <path d="M7 5H41V13H7Z" fill={hide} stroke={ink} strokeWidth="2" />
    <path d="M19 4H29V14H19Z M7 29 14 32 22 29 21 34 14 37 8 34ZM26 29 34 32 41 29 40 34 34 37 27 34Z" fill={brass} stroke={ink} />
    <path d="M22 7H26V11H22Z" fill={ink} />
  </>,
  botas: <>
    <Plate d="M6 6H20L18 27 22 39 19 43H2V35L8 28ZM28 6H42L40 28 46 35V43H29L26 39 30 27Z"
      lit="M7 10 11 12 10 26 8 28ZM2 35 8 28 17 30 9 32 4 38ZM29 12 34 14 33 25 30 28ZM30 28 40 29 43 32 32 31 28 37Z"
      shade="M15 13 20 10 18 27 22 39 18 43 13 40 16 32 11 27ZM37 14 42 10 40 28 46 35 46 43 42 42 38 33 34 28Z" />
    <path d="M5 5H21V12L13 15 5 12ZM27 5H43V12L35 15 27 12ZM7 22 19 20 19 25 7 27ZM29 20 41 22 41 27 29 25Z" fill={brass} stroke={ink} />
    <path d="M2 39H22L20 44H2ZM26 39H46V44H28Z" fill="#593529" stroke={ink} />
  </>,
  escudo: <>
    <Plate d="M24 2 43 9 41 27 34 38 24 46 14 38 7 27 5 9Z" fill={brass}
      lit="M5 9 24 2 19 7 9 11 7 26ZM14 38 24 44 24 46Z"
      shade="M24 2 43 9 41 27 34 38 24 46 24 41 38 25 40 11Z" />
    <Plate d="M24 7 38 12 36 26 31 34 24 40 17 34 12 26 10 12Z"
      lit="M10 12 24 7 14 14 13 25Z" shade="M24 7 38 12 36 26 31 34 24 40Z" />
    <path d="M24 10 28 19 36 17 29 24 24 35 19 24 12 17 20 19Z" fill={brass} stroke={ink} strokeWidth="1.5" />
    <path d="M24 12 24 32 21 22 16 19 21 20Z" fill={edge} />
  </>,
};

export function ArmorIcon({ slot, color }: { slot: Slot; color: string }) {
  return <Art color={color}>{armor[slot]}</Art>;
}

const shaft = <>
  <Plate d="M3 40 32 11 37 16 8 45Z" fill={hide}
    lit="M4 40 32 12 33 13 5 41Z" shade="M6 43 35 14 37 16 8 45Z" />
  <path d="M2 40 6 36 12 42 8 46ZM21 21 25 17 31 23 27 27Z" fill={brass} stroke={ink} strokeWidth="1.4" />
  <path d="M9 35 15 38M12 32 18 35M15 29 21 32" stroke="#4b2a22" strokeWidth="2" />
</>;

const tools: Record<ToolKind, ReactNode> = {
  picareta: <>
    <Plate d="M4 8 15 4 26 5 34 11 42 21 45 33 42 43 37 31 30 21 19 13Z"
      lit="M4 8 15 4 26 5 33 11 22 8 15 6ZM34 12 42 21 45 33 42 29Z"
      shade="M4 8 19 10 32 17 40 28 42 43 37 31 30 21 19 13Z" />
    <path d="M21 12 29 5 39 15 32 23Z" fill={brass} stroke={ink} strokeWidth="2" />
    <path d="M27 12 30 9 35 14 32 17Z" fill={ink} />
  </>,
  machado: <>
    <Plate d="M15 11 23 3 34 11 45 14Q44 28 32 33L21 21 24 18Z"
      lit="M15 11 23 3 34 11 23 7ZM33 30Q41 24 42 14H45Q44 28 32 33Z"
      shade="M15 11 24 10 37 17 28 24 32 33 21 21 24 18Z" />
    <path d="M20 17 30 7 34 11 24 21Z" fill={brass} stroke={ink} />
  </>,
  pa: <>
    <Plate d="M9 34 20 23 25 28 14 39Z" fill={hide}
      lit="M9 34 20 23 22 25 11 36Z" shade="M12 37 23 26 25 28 14 39Z" />
    <Plate d="M17 18 26 8Q32 3 44 4Q45 16 40 22L30 31 20 28Z"
      lit="M17 18 26 8Q32 3 44 4L30 10 20 22Z" shade="M20 28 44 4Q45 16 40 22L30 31Z" />
    <path d="M15 28 36 12 20 33Z" fill={brass} stroke={ink} />
    <path d="M3 34 10 33 15 38 14 45Z" fill="none" stroke={brass} strokeWidth="3" />
  </>,
};

export function ToolIcon({ kind, color }: { kind: ToolKind; color: string }) {
  return <Art color={color}>{kind !== "pa" && shaft}{tools[kind]}</Art>;
}

const grip = <>
  <path d="M3 40 14 29 19 34 8 45Z" fill={hide} stroke={ink} strokeWidth="2" />
  <path d="M7 37 13 40M10 34 16 37" stroke="#482836" strokeWidth="2" />
  <path d="M2 39 7 38 10 41 9 46 4 45 3 44Z" fill={brass} stroke={ink} />
</>;
const guard = <>
  {grip}
  <Plate d="M4 25 12 26 22 36 23 44 15 39 9 33Z" fill={brass}
    lit="M4 25 12 26 22 36 17 34Z" shade="M4 25 14 34 23 44 15 39 9 33Z" />
  <path d="M11 33 12 28 18 30 20 36 15 37Z" stroke={ink} strokeWidth="1.5" />
</>;

const weapons: Record<Weapon, ReactNode> = {
  sword: <>
    <Plate d="M10 29 31 8 46 2 40 17 19 38Z" lit="M10 29 31 8 46 2 34 11 13 32Z" shade="M14 33 46 2 40 17 19 38Z" />
    <path d="M15 32 34 13" stroke={ink} strokeWidth="1.4" />
    {guard}
  </>,
  greatsword: <>
    <Plate d="M7 27 14 20 18 20 18 16 32 2 45 3 46 16 32 30 28 30 28 34 21 41Z"
      lit="M7 27 14 20 18 20 18 16 32 2 45 3 32 7 11 31Z"
      shade="M14 34 45 3 46 16 32 30 28 30 28 34 21 41Z" />
    <path d="M15 33 34 11 37 14Z" fill={ink} />
    {guard}
  </>,
  katana: <>
    <Plate d="M12 30Q32 14 41 2 42 15 17 36Z" lit="M12 30Q32 14 41 2 36 13 14 33Z" shade="M15 34 39 9Q36 20 17 36Z" />
    {grip}
    <ellipse cx="15" cy="33" rx="12" ry="3.5" transform="rotate(45 15 33)" fill={brass} stroke={ink} strokeWidth="2" />
  </>,
  ninjato: <>
    <Plate d="M10 29 36 3 45 3 16 36Z" lit="M10 29 36 3 45 3 37 6 13 32Z" shade="M15 34 45 3 16 36Z" />
    {grip}
    <path d="M8 29 12 25 23 36 19 40Z" fill="#393447" stroke={ink} strokeWidth="2" />
    <path d="M9 28 20 39" stroke={brass} strokeWidth="2" />
    <path d="M6 39Q1 26 8 16L6 29 10 35Z" />
  </>,
  rapier: <>
    <Plate d="M12 29 46 2 19 36Z" lit="M12 29 46 2 15 33Z" shade="M15 33 46 2 19 36Z" />
    {grip}
    <path d="M6 40C-2 25 8 22 20 26Q31 30 20 41" stroke={brass} strokeWidth="3.5" fill="none" />
    <path d="M8 22 26 40Q10 40 8 22Z" fill={brass} stroke={ink} strokeWidth="1.6" />
    <path d="M8 22 26 40" stroke={edge} strokeWidth="2" />
  </>,
  runeblade: <>
    <Plate d="M9 28 21 16 20 11 34 8 45 3 40 14 37 28 32 27 20 39Z"
      lit="M9 28 21 16 20 11 34 8 45 3 24 14 24 17 12 31Z" shade="M15 33 45 3 40 14 37 28 32 27 20 39Z" />
    <path d="M18 30 32 16 34 22M20 22H26V28" stroke={ink} strokeWidth="2.5" fill="none" />
    {guard}
  </>,
  hexblade: <>
    <Plate d="M11 30 13 17 16 20 21 14 20 10 31 11 45 2 40 18 34 17 33 24 25 27 26 34 18 37Z"
      lit="M11 30 13 17 16 20 21 14 20 10 31 11 45 2 30 15 24 14 15 26Z"
      shade="M15 33 45 2 40 18 34 17 33 24 25 27 26 34 18 37Z" />
    <path d="M17 31 21 19 27 21 36 13 26 26 23 23Z" fill={ink} />
    {guard}
  </>,
  dagger: <>
    <Plate d="M8 26 19 15 41 7 33 29 22 40Z" lit="M8 26 19 15 41 7 22 19 12 30Z" shade="M16 32 41 7 33 29 22 40Z" />
    {guard}
  </>,
  ritual: <>
    <Plate d="M12 31Q9 21 22 18L26 8 29 13 43 3Q42 21 32 24L31 31 27 28 18 36Z"
      lit="M12 31Q9 21 22 18L26 8 29 13 43 3 27 20 19 23Z" shade="M16 33 43 3Q42 21 32 24L31 31 27 28 18 36Z" />
    {guard}
    <path d="M5 28 8 16 11 27ZM20 39 32 40 22 44Z" fill={brass} />
  </>,
  greataxe: <>
    {shaft}
    <Plate d="M4 12Q13 1 26 3L28 12 36 20 45 22Q47 35 36 44L28 31 17 20Z"
      lit="M4 12Q13 1 26 3L24 7Q14 8 8 15ZM31 33 39 37 36 44Z"
      shade="M11 16 21 12 28 12 36 20 33 31 36 44 28 31 17 20Z" />
    <path d="M15 20 29 11 39 8 36 19 27 33Z" fill={brass} stroke={ink} strokeWidth="2" />
    <path d="M24 21 33 14 27 25Z" fill={ink} />
  </>,
  hammer: <>
    {shaft}
    <Plate d="M8 15 20 3 28 5 43 20 45 28 33 40 25 37 11 23Z"
      lit="M8 15 20 3 28 5 16 17ZM16 17 28 5 37 14 27 10Z" shade="M8 15 16 17 31 32 43 20 45 28 33 40 25 37 11 23Z" />
    <path d="M11 22 28 5 32 9 15 26ZM22 33 39 16 43 20 26 37Z" fill={brass} stroke={ink} />
  </>,
  wrench: <>
    {shaft}
    <Plate d="M15 26 23 18Q19 2 37 3L29 12 35 18 45 10Q45 28 30 25L22 33Z"
      lit="M15 26 23 18Q19 2 37 3L31 6 25 11 26 18 18 29Z" shade="M20 31 30 21 37 22 45 10Q45 28 30 25L22 33Z" />
    <circle cx="24" cy="24" r="3.5" fill={brass} stroke={ink} />
  </>,
  totem: <>
    {shaft}
    <g transform="translate(3 2) scale(.9) rotate(45 30 18)">
      <Plate d="M17 4 25 8 30 4 35 8 43 4 41 22 35 33 25 33 19 22Z"
        lit="M17 4 25 8 30 4 35 8 21 12 19 22Z" shade="M30 4 35 8 43 4 41 22 35 33 30 33Z" />
      <path d="M20 13 29 16 24 21ZM40 13 31 16 36 21ZM24 25H36L33 29H27Z" fill={ink} />
      <path d="M30 13 34 22 30 26 26 22Z" fill={brass} />
    </g>
  </>,
  lance: <>
    {shaft}
    <Plate d="M19 19 45 3 29 29 22 26Z" lit="M19 19 45 3 22 26Z" shade="M22 26 45 3 29 29Z" />
    <path d="M18 22 26 30 20 32 16 41 14 29 6 31 11 26Z" stroke={ink} strokeWidth="1.5" />
  </>,
  trident: <>
    <Plate d="M3 40 19 24 24 29 8 45Z" fill={hide}
      lit="M3 40 19 24 21 26 5 42Z" shade="M6 43 22 27 24 29 8 45Z" />
    <path d="M2 40 6 36 12 42 8 46Z" fill={brass} stroke={ink} />
    <Plate d="M11 19 14 11 24 4 21 13 17 17 21 21 35 5 43 3 41 11 25 25 29 29 33 25 42 22 35 32 27 35Z"
      lit="M11 19 14 11 24 4 17 13 14 19ZM21 21 35 5 43 3 23 23Z" shade="M11 19 27 31 35 32 27 35ZM23 23 43 3 41 11 25 25Z" />
    <path d="M18 23 26 31 22 35 14 27Z" fill={brass} stroke={ink} />
  </>,
  scythe: <>
    {shaft}
    <Plate d="M2 26Q8 -2 34 7L44 16 33 20Q20 7 2 26Z"
      lit="M2 26Q8 -2 34 7L28 9Q13 6 2 26Z" shade="M2 26Q20 2 38 18L33 20Q20 7 2 26Z" />
    <path d="M24 13 32 6 40 14 31 21Z" fill={brass} stroke={ink} />
  </>,
  bow: <>
    <path d="M5 6 42 43" stroke="#ffebbd" strokeWidth="2" />
    <Plate d="M3 4 18 5 32 12 43 27 45 45 38 36 34 25 23 14 13 10Z"
      lit="M3 4 18 5 32 12 43 27 29 14 16 8Z" shade="M3 4 13 10 23 14 34 25 38 36 45 45 38 28 24 11Z" />
    <path d="M6 42 39 9" stroke={brass} strokeWidth="3" />
    <path d="M4 36 14 32 11 44 4 44ZM30 10 45 3 38 18 36 12Z" fill={edge} stroke={ink} />
  </>,
  staffFire: <>
    {shaft}
    <Plate d="M19 19Q16 10 25 4L26 12 39 2 36 14 44 11Q42 31 26 29Z"
      lit="M19 19Q16 10 25 4L22 15 26 16 39 2 28 20Z" shade="M26 29 44 11Q42 31 26 29Z" />
    <path d="M22 23 30 15 29 20 37 17 31 26 26 27Z" fill={edge} />
  </>,
  staffIce: <>
    {shaft}
    <Plate d="M11 12 23 15 25 8 44 3 40 21 33 23 36 36 23 27Z"
      lit="M11 12 23 15 25 8 44 3 30 12 23 24Z" shade="M23 27 44 3 40 21 33 23 36 36Z" />
    <path d="M24 23 38 9 31 21 33 26Z" fill="#effdff" />
  </>,
  staffBolt: <>
    {shaft}
    <Plate d="M11 26 30 3H45L32 14 43 16 21 34 26 22Z"
      lit="M11 26 30 3H45L32 6Z" shade="M21 34 36 17 26 16 45 3 32 14 43 16Z" />
    <path d="M19 20 34 8 26 18 32 19 25 26 27 20Z" fill="#fffde8" />
  </>,
  staffBone: <>
    {shaft}
    <Plate d="M16 13 25 4 36 4 44 12 43 23 37 29 31 29 26 34 14 22 18 18Z"
      lit="M16 13 25 4 36 4 41 10 29 7 19 15Z" shade="M24 30 39 15 44 12 43 23 37 29 31 29 26 34Z" />
    <path d="M21 16 23 11 30 13 25 19ZM29 22 35 17 37 24 32 26ZM20 24 25 21 23 26Z" fill={ink} />
    <path d="M18 23 15 26M22 27 19 30M26 31 23 34" stroke={edge} strokeWidth="2.5" />
  </>,
  staffRoot: <>
    {shaft}
    <path d="M15 32 23 15 20 8 26 14 36 10 29 18 26 24 42 21 21 31Z" fill={hide} stroke={ink} strokeWidth="2" />
    <Plate d="M12 3Q27 5 22 20Q11 19 12 3ZM27 17Q27 1 45 3Q42 18 27 17ZM25 27Q37 20 43 33Q27 37 25 27Z"
      lit="M12 3Q27 5 22 20ZM27 17Q27 1 45 3ZM25 27Q37 20 43 33Z" shade="M27 17 45 3Q42 18 27 17Z" />
  </>,
  staffClock: <>
    {shaft}
    <circle cx="30" cy="17" r="15" fill={brass} stroke={ink} strokeWidth="2" />
    <circle cx="30" cy="17" r="11" stroke={ink} strokeWidth="2" />
    <path d="M30 6A11 11 0 0 0 19 17H30Z" fill={light} />
    <path d="M30 8V17L37 21" stroke={ink} strokeWidth="3" fill="none" />
    <circle cx="30" cy="17" r="2" fill={edge} />
  </>,
  wand: <>
    {shaft}
    <Plate d="M30 3 35 11 45 9 40 19 45 27 35 25 27 33 26 22 15 18 27 14Z"
      lit="M30 3 33 18 15 18 27 14ZM33 18 45 9 40 19Z" shade="M33 18 45 27 35 25 27 33Z" />
    <path d="M12 4 14 9 19 11 14 13 12 18 10 13 5 11 10 9Z" fill={edge} />
  </>,
  scepter: <>
    {shaft}
    <path d="M13 9 25 15 32 23 44 25 39 31 30 32 16 24Z" fill={brass} stroke={ink} strokeWidth="2" />
    <Plate d="M22 14 27 5 43 4 42 20 33 25 22 23Z"
      lit="M22 14 27 5 43 4 31 10 22 23Z" shade="M22 23 43 4 42 20 33 25Z" />
    <path d="M26 18 32 11 37 13 31 19Z" fill="#fff5ce" />
  </>,
  fist: <>
    <Plate d="M6 21 4 10 10 6 15 8 18 4 25 4 30 7 37 7 42 12 43 26 36 34 36 44 11 44 11 33Z"
      lit="M4 10 10 6 15 8 18 4 25 4 30 7 37 7 42 12 35 10 18 10 7 14ZM11 33 17 36 14 42Z"
      shade="M6 21 30 24 42 12 43 26 36 34 36 44 27 44 30 34 11 33Z" />
    <path d="M14 8 16 19M24 5 25 17M33 8 34 16M6 20 23 15 31 22 17 27 13 33" stroke={ink} strokeWidth="2.5" fill="none" />
    <path d="M10 33H37V41H10Z" fill={brass} stroke={ink} strokeWidth="2" />
    <path d="M17 37H30" stroke={edge} strokeWidth="3" />
  </>,
  pistol: <>
    <path d="M7 17 12 19 20 25 13 42 5 44 2 39 8 28Z" fill={hide} stroke={ink} strokeWidth="2" />
    <path d="M15 31Q27 36 27 22" fill="none" stroke={brass} strokeWidth="3" />
    <Plate d="M3 17 9 15 11 8 17 13 43 5 46 15 27 22 23 28 14 28Z"
      lit="M3 17 9 15 11 8 17 13 43 5 44 8 11 19Z" shade="M6 21 45 11 46 15 27 22 23 28 14 28Z" />
    <path d="M37 6 42 4 46 16 41 18ZM3 38 14 40 13 44 5 45Z" fill={brass} stroke={ink} />
    <circle cx="18" cy="20" r="4" fill={brass} stroke={ink} />
  </>,
  whip: <>
    <path d="M16 29C-13 5 40 -9 42 21 43 44 15 44 20 23 26 5 44 20 29 29L36 44" fill="none" stroke={ink} strokeWidth="8" />
    <path d="M16 29C-13 5 40 -9 42 21 43 44 15 44 20 23 26 5 44 20 29 29L36 44" fill="none" stroke="currentColor" strokeWidth="4" />
    <path d="M3 39 15 26 21 32 9 45Z" fill={hide} stroke={ink} strokeWidth="2" />
    <path d="M10 27 20 37M3 38 10 45M32 41 38 38" stroke={brass} strokeWidth="4" />
  </>,
  lute: <>
    <path d="M15 27 33 8 34 4 40 2 46 8 44 14 40 15 21 33Z" fill={hide} stroke={ink} strokeWidth="2" />
    <Plate d="M4 24Q18 7 28 20T21 44Q0 49 4 24Z"
      lit="M4 24Q18 7 28 20 17 12 8 26L7 38Z" shade="M28 20Q38 33 21 44 11 47 6 40 24 43 28 20Z" />
    <circle cx="20" cy="28" r="6" fill={ink} stroke={brass} strokeWidth="2" />
    <path d="M10 36 37 6M13 39 42 10" stroke={edge} strokeWidth="1.4" />
    <path d="M7 33 16 42" stroke={ink} strokeWidth="3" />
  </>,
  flask: <>
    <Plate d="M17 7H31V16Q52 28 34 44H14Q-4 28 17 16Z" fill="#799497"
      lit="M17 16 20 15Q9 26 10 32L7 30Q6 24 17 16Z" shade="M27 8H31V16Q52 28 34 44H23Q43 34 27 19Z" />
    <path d="M10 27Q16 23 23 26T38 25Q42 34 32 41H16Q8 35 10 27Z" />
    <path d="M17 2H31V10H17Z" stroke={ink} fill={hide} strokeWidth="2" />
    <path d="M14 9H34V15H14Z" stroke={ink} fill={brass} strokeWidth="2" />
    <path d="M14 25Q9 31 17 37" stroke={light} fill="none" strokeWidth="4" />
    <circle cx="26" cy="32" r="3" fill={light} />
    <circle cx="22" cy="21" r="2" fill={edge} />
  </>,
};

// Armas sem especialidade usam a silhueta da família, inclusive as de outras classes.
const standard: Record<Family, Weapon> = {
  espada: "sword", adaga: "dagger", machado: "greataxe", martelo: "hammer", lanca: "lance",
  foice: "scythe", arco: "bow", cajado: "scepter", oficio: "fist",
};

export function WeaponIcon({ color, family, kind }: { color: string; family: Family; kind?: Weapon }) {
  return <Art color={color}>{weapons[kind ?? standard[family]]}</Art>;
}
