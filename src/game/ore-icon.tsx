import type { ItemDef } from "@/game/gear";

/** Mesmas peças na mochila, na grade de fabricação e na sequência do Atlas. */
export function OreIcon({ item }: { item: ItemDef }) {
  const color = "#" + item.color.toString(16).padStart(6, "0");
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
      {item.id === "coque" ? (
        <g strokeLinejoin="round">
          <path d="M3 20 6 9 17 4 27 9 30 21 22 28 11 27Z" fill="#242332" stroke="#afabbb" />
          <path d="M6 9 17 4 27 9 21 15 13 12 7 16Z" fill="#767586"/>
          <path d="M4 20 7 16 13 12 16 20 11 27Z" fill="#4f4c5b"/>
          <path d="m21 15 6-6 3 12-6-1Z" fill="#484859"/>
          <path d="m7 16 6-4 3 8-2 4m2-4 5-5 3 5 3 1" fill="none" stroke="#ff8f41" strokeWidth="1.5" />
          <path d="m12 13 1-1 2 5m2 2 3-3" stroke="#ffe9a2" fill="none" />
        </g>
      ) : item.group === "barra" ? (
        <g strokeLinejoin="round">
          <path d="M2 20 5 12 21 6 28 9 31 18 12 26Z" fill={color} stroke="#1a1512" strokeWidth="1.2"/>
          <path d="M5 12 21 6 28 9 12 16Z" fill="#fff" opacity=".43"/>
          <path d="M12 16 28 9 31 18 12 26Z" fill="#1b1311" opacity=".32"/>
          <path d="M5 12 12 16 28 9M12 16v9" fill="none" stroke="#fff" strokeWidth="1.1" opacity=".72"/>
          <path d="m17 9 5 2M8 12l4 2" stroke="#fff" opacity=".7" />
          <path d="m3 19 9 5 18-7" stroke="#221717" opacity=".38" fill="none" />
        </g>
      ) : (
        <g strokeLinejoin="round">
          <path d="M2 22 5 12 12 6 20 4 28 11 30 21 22 28 10 27Z" fill="#524c49" stroke="#1c1717"/>
          <path d="M5 12 12 6 20 4 28 11 19 14 11 12 7 18Z" fill="#9c9386"/>
          <path d="m2 22 5-4 4-6 5 6-6 9Z" fill="#79736b"/>
          <path d="M10 27 16 18 20 19 22 28Z" fill="#373437" />
          <path d="m5 17 3-6 5-1 2 6-5 4Zm9-10 6-3 5 5-3 5-6-1Zm6 11 5-4 4 4-2 5-6 1Zm-9 5 5-4 3 5-4 3Z" fill={color} stroke="#272020" strokeWidth=".65"/>
          <path d="m5 17 3-6 5-1-4 4Zm9-10 6-3 5 5-6-1Zm6 11 5-4 4 4-6-1Z" fill="#fff" opacity=".5"/>
          <path d="m10 20 5-4-2-6-1 5Zm5 7 4-3-3-5Zm6-3 6-1 2-5-5 3Z" fill="#000" opacity=".3"/>
        </g>
      )}
    </svg>
  );
}
