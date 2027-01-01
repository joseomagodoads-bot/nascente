import type { ItemDef } from "@/game/gear";
import { huntRarity, RARITY_COLOR } from "@/game/hunt-look";

// As três camadas usam a mesma escala dos ícones de equipamento da mochila.
type Glyph = [contorno: string, reflexo: string, gravura: string];
const glyphs: Record<string, Glyph> = {
  "caca:presa": [
    "M5 4L19 6C23 10 18 18 28 28C13 26 5 16 5 4Z",
    "M7 6L11 7Q12 16 20 23Q10 19 7 6Z",
    "M7 10L18 12M13 12L14 16",
  ],
  "caca:garra": [
    "M3 21Q4 4 29 4Q16 10 14 25L9 28Z",
    "M6 19Q8 10 21 7Q11 13 10 20Z",
    "M5 17L14 21M8 22L10 24",
  ],
  "caca:chifre": [
    "M3 21L5 12L14 4L25 6Q32 15 20 20L16 16Q23 12 16 12Q10 16 16 24L10 29Z",
    "M6 18L7 13L15 6L22 8L15 9L10 14L9 20Z",
    "M5 18L12 21M7 11L11 14M16 5L16 10M24 8L21 12",
  ],
  "caca:osso": [
    "M3 22Q3 17 9 18L18 9Q17 3 22 3Q26 3 25 7Q30 6 29 11Q29 15 23 14L14 23Q15 29 10 29Q6 29 7 25Q3 26 3 22Z",
    "M5 21L9 19L20 8L21 5L22 9L10 21Z",
    "M12 23L21 14M23 10L25 8",
  ],
  "caca:ferrao": [
    "M4 29L10 16H6L15 10L19 4L27 5L29 13L23 17L17 26V21Z",
    "M10 21L16 13L23 8L18 15Z",
    "M16 10L23 17M20 6L27 13",
  ],
  "caca:pele": [
    "M3 8L8 3Q16 9 24 3L29 8Q21 16 29 24L24 29L16 25L8 29L3 24Q11 16 3 8Z",
    "M7 8L9 6Q14 10 21 7L19 10L11 11L12 18L9 21Q11 14 7 8Z",
    "M23 8L20 14L23 22L16 20L10 23",
  ],
  "caca:seda": [
    "M4 14Q4 7 13 5Q22 2 27 12Q32 22 22 27Q11 31 5 22L2 28Z",
    "M6 15Q7 6 18 6L12 9L17 9Q10 11 6 15Z",
    "M5 19Q11 9 23 9M8 23Q13 14 26 13M14 25Q19 18 27 18M14 7L16 10M18 16L22 19M23 22L24 24",
  ],
  "caca:membrana": [
    "M3 24L9 6L21 3L18 8Q25 8 30 20Q22 15 19 24Q13 19 9 27L8 21Z",
    "M7 16L10 7L17 5L13 9L10 10Z",
    "M8 19L12 9L18 8M12 9L12 21M12 9L19 20M12 9L23 14",
  ],
  "caca:tecido": [
    "M4 8L22 4L29 19L26 27L8 29L3 16Z",
    "M6 9L20 6L24 14L9 17Z",
    "M4 16L10 23L28 19M10 23L9 27M11 9L16 19M17 8L22 17M9 14L23 11",
  ],
  "caca:pena": [
    "M3 28L9 20L10 11L13 14L14 7L28 3L26 13L19 17H23L18 21L11 22L5 30Z",
    "M13 18L17 9L25 5Z",
    "M5 28L23 9M12 20L16 19",
  ],
  "caca:seiva": [
    "M16 2Q16 8 23 14C36 31 1 36 6 17L10 21Q9 12 16 2Z",
    "M15 10Q11 21 16 25Q9 24 15 10Z",
    "M17 25Q24 23 21 17",
  ],
  "caca:gel": [
    "M3 21C3 15 10 14 10 8C15 0 26 9 25 14C26 17 31 18 29 24Q25 29 10 27Q3 26 3 21Z",
    "M12 13Q14 4 20 10L18 12L15 11L14 14ZM6 20L9 17L11 19L8 22Z",
    "M12 20Q16 15 19 20T26 20M17 24H21",
  ],
  "caca:veneno": [
    "M10 3L16 6L22 3L20 11C32 16 27 29 16 29C5 29 1 17 12 11Z",
    "M9 21Q7 16 14 14L13 17L11 21Z",
    "M11 10H21M14 19L16 24L19 18M22 17L23 21",
  ],
  "caca:espectro": [
    "M5 26C16 20 4 16 10 9Q14 3 28 3C15 12 31 12 22 23L23 29L17 25L13 28L11 25Z",
    "M11 16Q9 9 20 6L15 11L16 15Z",
    "M13 18L15 20M21 16L19 19",
  ],
  "caca:brasa": [
    "M4 24L6 14L10 19Q15 11 13 3L22 11L24 7L29 19L23 27L12 29Z",
    "M11 24L17 14L18 21L23 18L20 25L15 27Z",
    "M6 22L10 26M23 23L26 18L24 13",
  ],
  "caca:luz": [
    "M14 3L17 12L26 16L17 19L14 29L11 19L2 16L11 12ZM25 2L27 6L31 8L27 9L25 13L23 9L19 8L23 6Z",
    "M14 8V16H6L12 13Z",
    "M14 23V16L20 16",
  ],
  "caca:raio": [
    "M16 2L27 3L19 13H26L6 30L12 18L5 19Z",
    "M17 4L22 4L13 15H9Z",
    "M14 16L20 15L13 22",
  ],
  "caca:casca": [
    "M4 25L7 8L14 3L17 6L24 4L28 14L23 28L15 26L12 29Z",
    "M8 23L9 10L14 6L12 18Z",
    "M17 7L14 16L16 20L14 25M23 9L21 13L22 18L19 24M6 21L10 25",
  ],
  "caca:quitina": [
    "M3 16Q4 5 16 3Q28 5 29 16L27 22L16 29L5 22Z",
    "M6 15Q7 8 14 6L13 11Z",
    "M16 5V27M5 17L16 12L27 17M6 22L16 18L26 22",
  ],
  "caca:escama": [
    "M16 2L28 9L26 20L16 30L6 20L4 9Z",
    "M16 5V26L9 18L7 10Z",
    "M8 13L16 20L24 13M11 10L16 14L21 10",
  ],
  "caca:malha": [
    "M13 5Q25 3 29 15L19 26L12 28L3 19L5 13ZM12 13L9 18L14 22L18 20L23 14L19 10Z",
    "M6 17L7 14L14 7L19 7L14 9Z",
    "M5 9L12 15M20 17L27 24M6 22L13 26",
  ],
  "caca:cristal": [
    "M3 23L4 12L10 14L15 2L22 9L22 16L29 13L27 23L15 30Z",
    "M15 5L18 10L13 22L12 14ZM5 15L9 18L10 23Z",
    "M10 15L14 27M15 27L22 16M12 11L17 12L21 9M22 23L26 18",
  ],

  "liga:presa": [
    "M3 24L8 17L11 18L12 13L15 14L16 9L19 10L21 5L29 3L26 12L10 28Z",
    "M8 23L25 7L22 13L11 24Z",
    "M12 25L24 13M6 22L11 27",
  ],
  "liga:couro": [
    "M3 13L16 4Q26 2 29 13L28 21L18 28H10Q3 26 3 18Z",
    "M5 14L17 6L22 7L11 15Z",
    "M4 16Q17 10 18 21L17 27M12 24Q4 20 11 18L14 20V24M15 14L25 7M17 18L27 12M20 23L27 18",
  ],
  "liga:essencia": [
    "M12 3H20V11L26 17L24 26L16 30L8 26L6 17L12 11Z",
    "M9 17L14 12L11 22L13 26L10 24Z",
    "M12 7H20M10 16H23M17 19L20 22L17 25L14 22Z",
  ],
  "liga:placa": [
    "M3 10L20 4L29 11V22L12 28L3 21Z",
    "M5 11L20 6L26 11L12 16Z",
    "M4 12L12 19L28 13M12 19V26M6 17L9 20M16 22L24 19",
  ],

  "reliquia:bossFloresta": [
    "M3 8L10 14L8 7L13 11L16 3L19 11L24 7L22 14L29 8L25 22L28 27L20 24L16 29L12 24L4 27L7 22Z",
    "M7 14L15 20L10 20ZM16 7L18 13L16 17L14 13Z",
    "M8 22L13 20L16 23L19 20L24 22M16 17L12 13M16 17L20 13",
  ],
  "reliquia:bossPantano": [
    "M25 29C7 30 20 10 3 5L12 6L16 2L16 9C16 15 25 10 29 21L23 18Q18 19 25 29Z",
    "M14 11Q20 16 23 15Q14 17 19 24Q15 22 14 11Z",
    "M10 7L13 9L13 5M22 26Q14 14 23 16",
  ],
  "reliquia:bossDeserto": [
    "M2 14L10 6L21 5L30 13L23 19L19 20L21 26L14 29L10 20Z",
    "M5 14L11 9L9 16ZM17 8L21 8L26 13L22 14Z",
    "M11 12A5 5 0 1 0 21 12A5 5 0 1 0 11 12M16 10V14M12 20L16 22L15 25",
  ],
  "reliquia:bossGelo": [
    "M4 5L12 3L22 5L25 10L21 14L27 12L21 21L8 29L12 18L8 12Z",
    "M8 6L13 5L17 10L13 22L14 12Z",
    "M9 10L15 12L22 9M14 23L19 15",
  ],
  "reliquia:bossTrevas": [
    "M16 29C5 29 1 18 7 10L11 17Q19 13 12 3Q20 4 22 14L26 11Q33 25 16 29Z",
    "M8 15Q8 24 13 26Q6 24 8 15ZM17 6L20 13L17 16Z",
    "M13 24L17 17L21 23L17 26ZM24 21L25 17",
  ],
  "reliquia:bossSagrado": [
    "M4 28L9 20L5 16L9 14L7 9L13 11L14 6L26 3L23 9L29 8L25 14L21 15L25 17L18 21L11 22L7 29Z",
    "M12 19L15 8L23 5ZM15 18L23 12L20 16Z",
    "M7 26L20 9M12 18V13M12 19L17 18",
  ],
  "reliquia:bossVulcao": [
    "M3 17L5 8L11 5L16 10L21 5L27 8L29 17L16 29Z",
    "M6 16L8 9L11 8L13 11L10 11L10 17L14 23Z",
    "M16 10L13 16L19 14L16 25M21 22L22 17L26 13",
  ],
  "reliquia:secretoDragao": [
    "M16 2L20 10L28 7L24 16L30 21L20 22L16 30L12 22L2 21L8 16L4 7L12 10ZM12 16A4 4 0 1 0 20 16A4 4 0 1 0 12 16Z",
    "M16 5L18 10L14 10ZM7 10L12 12L10 15Z",
    "M21 13Q24 20 16 22M6 19L10 18",
  ],
  "reliquia:secretoDemonio": [
    "M3 4L11 11L9 16L13 13L16 18L19 13L23 16L21 11L29 4L27 21L20 28H12L5 21Z",
    "M5 9L8 12L7 18L12 25L7 21ZM15 23H20L17 26H15Z",
    "M8 19L14 22L16 20L18 22L24 19M16 21V26",
  ],
  "reliquia:secretoGelo": [
    "M16 2L26 10L23 23L16 30L9 23L6 10Z",
    "M16 5V14L9 11ZM10 14L14 17L16 27L11 22Z",
    "M8 11L16 16L24 11M16 16V27M16 6L19 11M20 21L22 16",
  ],
  "reliquia:galhardo": [
    "M6 29L11 19L4 13L3 6L9 12L13 13L10 6L12 2L16 9L19 6L18 14L25 11L29 6L28 14L23 18L17 19L12 29Z",
    "M9 26L13 17L20 15L16 18L12 26Z",
    "M8 14L13 17L15 12M10 23L13 24M21 16L25 14",
  ],
  "reliquia:avo": [
    "M3 10L11 8L9 4L16 9L23 4L21 10L29 9L25 16L29 21L21 27L17 19L12 28L4 24L7 17Z",
    "M8 19L14 18L10 25L6 23ZM6 12L13 14L9 15Z",
    "M7 16L16 18L24 16M16 17V11M16 17L10 10M16 17L23 12M20 19L25 22",
  ],
  "reliquia:oleiro": [
    "M4 7L16 3L28 7L25 22L16 29L7 22Z",
    "M7 9L14 6L12 10ZM8 16L13 18L14 23L10 20Z",
    "M9 12L14 14M23 12L18 14M16 11V18L19 19M13 22L16 21L19 22",
  ],
  "reliquia:viuvaLago": [
    "M16 2C14 9 5 13 5 19A11 11 0 1 0 27 19C27 13 18 9 16 2Z",
    "M15 9Q6 17 11 23L14 20Q11 18 15 9Z",
    "M11 25Q21 30 24 19M17 13L20 18L17 22L15 18Z",
  ],
  "reliquia:colecionador": [
    "M3 6L9 4L15 11L18 9L19 15L27 13L24 20L29 25L21 24L17 30L14 23L6 24L11 17Z",
    "M6 7L9 6L15 14L12 15ZM15 17L22 16L17 19Z",
    "M14 19A4 4 0 1 0 22 19A4 4 0 1 0 14 19M18 19H18.5M10 12L13 10",
  ],
  "reliquia:sacristao": [
    "M4 24L8 19Q6 10 13 7L14 3L18 3L19 7Q26 10 24 19L28 24H20Q16 32 12 24Z",
    "M11 18Q9 11 15 10L14 18Z",
    "M9 19H23M13 7H19M12 24H20M20 12L21 16",
  ],
  "reliquia:fornalha": [
    "M14 3H18V12L23 7L28 15L29 25L25 28L18 23L16 17L14 23L7 28L3 25L4 15L9 7L14 12Z",
    "M6 22L6 15L9 10L10 13ZM21 12L23 10L26 17Z",
    "M16 6V14L9 18L7 23M16 14L23 18L25 23M9 18L11 20M23 18L21 20",
  ],
  "reliquia:orvath": [
    "M2 16Q6 10 10 10L12 4L16 8L20 4L22 10Q27 10 30 16Q25 24 20 23L16 29L12 23Q6 23 2 16ZM16 11L13 16L16 21L19 16Z",
    "M5 16L11 12L8 17ZM14 9L17 10L18 7Z",
    "M8 16Q16 5 24 16Q16 27 8 16M16 23V26",
  ],
  "reliquia:canglong": [
    "M4 16A12 12 0 1 0 28 16A12 12 0 1 0 4 16Z",
    "M7 15Q8 7 16 7L12 12L11 15ZM12 20L11 17L8 18L9 21Z",
    "M19 8L14 17L20 15L15 24M21 23L24 18",
  ],
};

export function huntGlyph(id: string) {
  return glyphs[id];
}

export function HuntIcon({ item }: { item: ItemDef }) {
  const rarity = huntRarity(item.id);
  const relic = item.id.startsWith("reliquia:");
  if (rarity) {
    const key=item.id.replace(":", "_");
    const local=(globalThis as {nascenteIcons?:Record<string,string>}).nascenteIcons;
    const assets=globalThis.location?.protocol==="file:" ? "./public" : "";
    return (
      <span className="hunt-mark relative inline-flex size-9 shrink-0 items-center justify-center" aria-hidden="true">
        <img src={local?.[key] ?? (assets+"/caca/icones/" + key + ".png")} alt="" className="h-full w-full object-contain" draggable={false} />
        <svg viewBox="0 0 32 32" className="pointer-events-none absolute inset-0 h-full w-full">
          <rect x="1.2" y="1.2" width="29.6" height="29.6" rx="6" fill="none" stroke={RARITY_COLOR[rarity]} strokeWidth={rarity === "reliquia" ? 2.2 : 1.5} />
          {relic && <path d="M26 1L27.5 5L31 6L27.5 7L26 11L24.5 7L21 6L24.5 5Z" fill="#fff9db" stroke="#a46b2f" strokeWidth=".6" />}
        </svg>
      </span>
    );
  }
  const [shape, light, engraving] = glyphs[item.id] ?? glyphs["caca:cristal"];
  const color = "#" + item.color.toString(16).padStart(6, "0");
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true" strokeLinejoin="round">
      <path d={shape} fillRule="evenodd" fill={color} stroke="#211610b0" strokeWidth="1.35" />
      <path d={light} fill="#fff" opacity=".52" />
      <path d={engraving} fill="none" stroke="#201222" opacity=".62" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
