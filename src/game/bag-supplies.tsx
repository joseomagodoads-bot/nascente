import type { ItemDef } from "@/game/gear";
import { isBrew, type Infusion } from "@/game/kit";

// Os selos distinguem os frascos mesmo quando a cor do líquido é parecida.
const seals: Record<Infusion | "pocao" | "tonico", string> = {
  pocao: "M18 19h4v4h4v4h-4v4h-4v-4h-4v-4h4z",
  tonico: "M15 29Q12 20 26 19Q26 32 17 30L23 23Z",
  pressa: "M20 19h6l-5 5h4l-10 8 3-6h-4z",
  pressa_forte: "M16 19h5l-4 5h3l-8 8 2-6h-3zM24 19h5l-4 5h3l-8 8 2-6h-3z",
  casca: "M20 19l6 2v4q-1 4-6 7-5-3-6-7v-4z",
  fortuna: "M20 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z",
};

const edge = { stroke: "#241b18", strokeWidth: 1.5 };

function supplyArt({ id }: ItemDef) {
  if (id.startsWith("selo_")) return <g {...edge}>
    <path d="M20 2 34 10 37 25 27 36 13 36 3 25 6 10Z" fill="#594233" stroke="#fcd38a"/>
    <path d="M20 6 30 12 33 24 25 32 15 32 7 24 10 12Z"/>
    <path d={id==="selo_verdita" ? "M17 12h6v5h5v6h-5v5h-6v-5h-5v-6h5Z" :
      id==="selo_gelaria" ? "M21 10 13 22h6l-1 8 10-13h-7Z" : "M20 9 23 16 31 20 23 23 20 31 17 23 9 20 17 16Z"} fill="#fffbdc"/>
  </g>;
  if (id === "asas") return <>
    {[0, 1].map(side => <g key={side} transform={side ? "translate(40 0) scale(-1 1)" : undefined}>
      <path d="M20 17L16 12L2 5L4 15L7 16L6 19L9 24L11 24L11 28L18 34L20 26Z" fill="#3088a3" {...edge}/>
      <path d="M3 7L15 13L19 18L17 22L6 14Z" fill="#d9fffa"/>
      <path d="M6 16L16 22L17 26L9 22ZM11 25L17 28L18 32Z" fill="#71e5e8"/>
      <path d="M4 10L18 19L17 21L6 14Z" fill="#9bebec"/>
    </g>)}
    <path d="M20 14L25 22L20 31L15 22Z" fill="#f6b94d" {...edge}/>
    <path d="M20 18L22 22L20 27L18 22Z" fill="#fff4c6"/>
  </>;
  if (id === "fio") return <>
    <g transform="translate(4 4) rotate(29 16 16)" {...edge}>
      <path d="M10 6h12v20H10Z" fill="#5d4041" />
      <path d="M7 5Q16 2 25 5v3H7ZM7 24H25v3q-9 3-18 0Z" fill="#cd9867" />
      <rect x="8" y="8" width="16" height="16" rx="3" />
      <path d="M9 12l14 3M9 19l14-4M9 18l14 3" stroke="#847492" />
      <path d="M10 10l12 2M10 17l12-5M10 21l12 2" stroke="#fffcfa" />
    </g>
    <path d="M26 23C36 26 33 34 27 31S28 24 34 28" fill="none" stroke="#d8d2e6" strokeWidth="1.6" />
  </>;
  if (id === "balde" || id === "b:agua" || id === "b:lava") {
    const highlight = id === "b:lava" ? "#ffea76" : "#a2f7ff";
    return <>
      <path d="M7 18C7 -2 33 -2 33 18" stroke="#bac4cd" strokeWidth="2.6" fill="none" />
      <path d="M14 5Q20 2 26 5" fill="none" stroke="#986138" strokeWidth="4" />
      <path d="M3 13H37L32 34Q20 39 8 34Z" fill="#9daab6" {...edge} />
      <path d="M5 15L8 33L14 35L10 15ZM22 17L21 36L31 33L36 14Z" fill="#535d69" />
      <path d="M10 18L13 31L17 32L16 19Z" fill="#e0e5e2" />
      <path d="M7 30Q20 35 33 30" stroke="#343844" strokeWidth="2" fill="none" />
      <ellipse cx="20" cy="14" rx="17" ry="5.5" fill="#343844" stroke="#e1e4da" strokeWidth="2" />
      {id !== "balde" && <>
        <path d="M4 15Q9 10 18 12T36 14L33 17L31 27L28 29L26 19Q10 19 4 15Z" />
        <path d="M6 14L15 12L21 14L11 16ZM23 14L31 12L34 14L29 17L28 23L27 16Z" fill={highlight} />
      </>}
    </>;
  }
  if (id === "amuleto") return <>
    <path d="M6 2L20 16L34 2" fill="none" stroke="#9b602a" strokeWidth="4" />
    <path d="M6 2L20 16L34 2" fill="none" stroke="#ffdb7f" strokeWidth="1.5" strokeDasharray="4 2" />
    <path d="M20 7L34 21L29 23L30 28L25 29L20 38L15 29L10 28L11 23L6 21Z" {...edge} />
    <path d="M20 7L20 15L6 21Z" fill="#fff7b1" />
    <path d="M20 38L20 24L34 21L29 23L30 28L25 29Z" fill="#a75a25" />
    <path d="M20 12L29 21L20 33L11 21Z" fill="#176f72" stroke="#583e23" strokeWidth="2" />
    <path d="M20 13L28 21L20 24L12 21Z" fill="#3cead6" />
    <path d="M20 13L17 21H12Z" fill="#fffce4" />
    <path d="M28 21L20 24V32Z" fill="#0f444b" />
  </>;
  if (id === "reparo") return <>
    <path d="M13 13V6H27V13" fill="none" stroke="#ad7c46" strokeWidth="4" />
    <path d="M14 12V5H26" fill="none" stroke="#f4ce82" strokeWidth="1.5" />
    <path d="M3 13L7 10H33L37 13L35 34H5Z" fill="#80482d" {...edge} />
    <path d="M5 27H35V33H5Z" fill="#492c25" />
    <path d="M3 13H37V20L30 23H10L3 20Z" {...edge} />
    <path d="M4 14H35" stroke="#facd8b" strokeWidth="2" />
    <path d="M8 11H12V34H8ZM28 11H32V34H28Z" fill="#48271f" />
    <path d="M16 18H24V27H16Z" fill="#edb14c" {...edge} />
    <path d="M18 21H22V24H18Z" fill="#4f3320" />
    <path d="M9 18H11M29 18H31M9 30H11M29 30H31" stroke="#f9d899" strokeWidth="2" />
  </>;
  if (id === "pocao" || id === "tonico" || id === "frasco" || isBrew(id)) return <>
    <path d="M14 8H26V13L33 20L34 29L28 36H12L6 29L7 20L14 13Z" fill="#435157" stroke="#b1ced2" strokeWidth="2" />
    {id !== "frasco" && <>
      <path d="M9 20L16 17L24 20L31 18L32 29L27 34H13L8 28Z" />
      <path d="M8 26L16 31L26 30L32 22V29L27 34H13L8 28Z" fill="#25102d" opacity=".32" />
      <path d="M9 20L16 17L24 20L31 18L24 23L15 20Z" fill="#fff" opacity=".4" />
      <path d={seals[id]} fill="#fffbd8" stroke="#442c21" strokeWidth="1" />
    </>}
    <path d="M14 2H26L24 9H16Z" fill="#b17b46" {...edge} />
    <path d="M12 8H28V12H12Z" fill="#e5b365" {...edge} />
    <path d="M14 8H22L17 10H14ZM9 21L15 15L12 22V26H9ZM27 33L31 28L30 33Z" fill="#f1ffff" />
  </>;
  if (id === "trigo") return <>
    <path d="M6 36L30 9M12 36L23 23M5 29L14 18" stroke="#bd7e36" strokeWidth="3" />
    <path d="M28 12Q25 4 37 2Q37 12 28 12ZM23 17Q14 11 21 4Q27 9 23 17ZM24 18Q31 11 38 16Q32 23 24 18ZM17 23Q7 19 12 10Q19 12 17 23ZM18 24Q24 18 33 23Q28 30 18 24ZM11 29Q1 27 4 17Q12 20 11 29ZM12 30Q18 24 26 30Q21 36 12 30Z" stroke="#71451c" strokeWidth="1.2" />
    <path d="M28 12L30 6L36 3ZM20 7L23 16L19 12ZM26 17L35 15L31 18ZM12 12L16 21L12 18ZM20 23L30 22L24 24ZM5 20L10 27L6 26ZM14 30L22 29L17 31Z" fill="#fff1a2" />
  </>;
  if (id === "torta") return <>
    <path d="M3 17H37L32 30L24 33H15L7 30Z" fill="#914b26" {...edge} />
    <path d="M6 21L9 29L14 31L12 23ZM17 25L18 32H22L23 25ZM28 23L26 31L31 29L34 22Z" />
    <ellipse cx="20" cy="17" rx="18" ry="9.5" {...edge} />
    <ellipse cx="20" cy="17" rx="14.5" ry="6.5" fill="#a3243b" />
    <path d="M8 13L20 24M17 10L30 22M25 10L34 18M6 18L15 10M10 22L24 10M20 24L32 13" stroke="#ffd584" strokeWidth="2.6" />
    <path d="M3 16Q9 6 26 9" fill="none" stroke="#fff2bf" strokeWidth="2" />
  </>;
  if (id === "pao") return <>
    <path d="M3 27C1 17 18 4 28 6Q38 8 37 18L34 24L17 34L8 33Z" {...edge} />
    <path d="M3 27L10 30L19 28L33 19L36 12L37 18L34 24L17 34L8 33Z" fill="#9e5228" />
    <path d="M5 22Q9 13 26 7L32 10L21 11Z" fill="#fff2b0" />
    <path d="M9 17L15 18L19 25L12 22ZM15 12L22 13L26 20L19 17ZM23 8L29 9L32 15L26 13Z" fill="#a45429" />
    <path d="M9 17L16 22L12 21ZM15 12L23 17L19 16ZM23 8L30 13L26 12Z" fill="#ffe7a9" />
  </>;
  if (id === "fruta") return <>
    <path d="M20 12C3 3 -1 23 11 35L17 37L21 35L26 37C37 31 41 5 20 12Z" {...edge} />
    <path d="M5 21L10 27L17 31L25 28L33 14Q38 23 26 37L21 35L17 37L11 35Z" fill="#851e2f" />
    <path d="M6 19L10 12L15 11L20 14L12 16L9 23Z" fill="#fd8863" />
    <path d="M10 15L14 14L10 20L8 19Z" fill="#fff4ce" />
    <path d="M20 14L17 4" stroke="#935937" strokeWidth="3" />
    <path d="M20 11Q21 1 35 3Q31 12 20 11Z" fill="#6a9635" stroke="#344621" />
    <path d="M20 11L24 5L33 4Z" fill="#c7db68" />
  </>;
  // Materiais novos ficam embrulhados até receberem seu desenho próprio.
  return <>
    <path d="M4 12L20 5L36 12V29L20 36L4 29Z" {...edge} />
    <path d="M4 12L20 19L36 12V29L20 36V19Z" fill="#1d1721" opacity=".4" />
    <path d="M12 33V16L28 9M28 33V16L12 9" stroke="#eac886" strokeWidth="3" fill="none" />
  </>;
}

export function SupplyIcon({ item }: { item: ItemDef }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className="size-9 shrink-0"
      aria-hidden="true"
      fill={`#${item.color.toString(16).padStart(6, "0")}`}
      strokeLinejoin="round"
    >
      {supplyArt(item)}
    </svg>
  );
}
