import { doorStyle } from "@/game/masonry";
import { TEX, type Rgb } from "@/game/blocks";

// Mesmo relevo no mundo e no ícone. Cada metade usa coordenadas locais
// inteiras de 0 a 32, começando pela base. Nada é alocado por quadro.
type Part = { x:number; y:number; w:number; h:number; depth:number; tex:number; tint:Rgb; paint:string };
const cache = new Map<string, Part[][]>();
function shade(hex: number, factor: number) {
  const c = [16,8,0].map(shift => Math.round(Math.min(255, ((hex >> shift) & 255) * factor)));
  return { tint: c.map(v => (v / 255) ** 2) as Rgb, paint: "rgb(" + c.join(",") + ")" };
}
export function doorArt(id:string | undefined) {
  if (!id) return;
  if (cache.has(id)) return cache.get(id);
  const info = doorStyle(id);
  if (!info) return;
  const {style, color, trim, metal} = info;
  const body = metal ? TEX.metal : TEX.boards;
  const halves: Part[][] = [[], []];
  const ink = 0x332933, steel = 0x454657, rim = metal ? color : trim;
  function add(x:number, y:number, w:number, h:number, d:number, c:number, tex:number = TEX.plain, f = 1) {
    for (let a=0; a<2; a++) {
      const start = Math.max(y, 32*a), end = Math.min(y+h, 32*a+32);
      if (end > start) halves[a].push({ x:x/32, y:(start-32*a)/32, w:w/32, h:(end-start)/32,
        depth:d/32, tex, ...shade(c, f) });
    }
  }
  const bolt = (x:number, y:number) => add(x,y,1.5,1.5,5.9,trim);
  const framed = style === "grade" || style === "vidraca" || style === "arco";
  const panel = framed ? 30 : 64;
  add(.2,0,31.6,panel,2,ink);
  for (let j=0; j<4; j++) add(1 + j*7.5,1,7.15,panel-2,2.8,color,body,j%2 ? 1.15 : .94);
  for (const x of [.25,28.25]) {
    add(x,0,3.5,64,4,color,body,1.16);
    add(x+.5,0,.6,64,4.08,trim,TEX.plain,.82);
  }
  for (const y of [0,29,60]) {
    add(.25,y,31.5,4,4.5,metal ? steel : color,body,.9);
    add(.25,y+3,31.5,.7,4.6,rim,TEX.plain,1.35);
    bolt(1.2,y+1); bolt(29,y+1);
  }
  if (framed) {
    if (style === "grade") {
      for (let x=6; x<=26; x+=5) add(x-1,33,2,27,3.3,color,TEX.metal,1.25);
      for (const y of [38,51]) add(3,y,26,1.6,4.2,rim,TEX.metal,1.5);
    } else if (style === "vidraca") {
      for (const x of [10,20]) add(x,33,1.8,27,3.4,color,body);
      add(3,45,26,2,3.6,trim,TEX.plain,.95);
      for(const x of [5,13,21]) add(x,34,5,2,3,color,TEX.plain,1.4);
    } else {
      for (let i=0;i<4;i++) for (const x of [3,26-i*1.8]) {
        add(x,50+i*2.5,3+i*1.8,2.5,3.5,color,body,1.1);
      }
      add(14.5,33,3,27,3,color,body);
      add(3,41,26,2,3.2,trim);
    }
    for (const y of [6,22]) add(3,y,26,2,4.2,rim,TEX.metal,1.3);
  } else if (style === "sol" || style === "gema") {
    add(5,5,22,22,3.2,ink);
    add(7,7,18,18,3.4,color,body);
    add(5,35,22,23,3.2,ink);
    for (let i=0;i<5;i++) {
      const w=2+i*4;
      for (const y of i===4 ? [45] : [37+2*i,53-2*i]) {
        add(16-w/2,y,w,2,3.8,trim,TEX.plain,1.2);
      }
    }
    add(12,43,8,6,4.2,color,body);
    add(15,45,2,3,4.5,0xfffae4);
    if (style==="sol") {
      for(const x of [7,23]) for(const y of [37,51]) add(x,y,2,4,4.1,trim);
      add(15,7,2,18,4.1,trim); add(9,15,14,2,4.2,trim);
    } else {
      for (const x of [10,15,20]) add(x,10,2,12,4.2,trim,TEX.plain,x===15?1.35:.72);
    }
  } else if (style === "presa") {
    for(const base of [5,35]) {
      add(4,base,24,23,3,ink);
      for(let j=0;j<5;j++) {
        const len = 9 - Math.abs(2-j)*3;
        for(const y of [base,base+23-len]) add(6+j*4,y,3.6,len,4,trim,TEX.plain,1.25);
      }
      add(6,base+10,20,2.4,4.1,color,TEX.plain,1.4);
    }
  } else if (style === "travessa") {
    for (const base of [5,35]) for(let j=0;j<6;j++)
      add(4 + 3.6*(base===5 ? j : 5-j),base+3.6*j,6,4,3.9,rim,body,1.2);
  } else {
    for (const base of [5,35]) {
      add(5,base,22,23,3.4,ink); add(6,base+1,20,21,3.8,color,TEX.metal,1.1);
      for (const x of [7.5,23]) for(const y of [base+2,base+19]) bolt(x,y);
      for (let j=0; j<3; j++) add(10,base+7+j*4,12,2,4.3,steel);
    }
  }
  for (const y of [8,50]) add(.1,y,3.2,7,5.7,steel,TEX.metal);
  add(22,26,6,11,5,ink); add(23,30,4,3.5,6.3,0xffdb82); add(24,27,1.7,2,5.4,trim);
  cache.set(id, halves);
  return halves;
}
