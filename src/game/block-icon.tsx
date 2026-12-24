import { BLOCKS } from "@/game/content";
import { blockImage } from "@/game/block-image";

export function BlockIcon({ block, className = "size-7" }: { block: number; className?: string }) {
  const url = blockImage(block);
  if (!url) return <span className={`rounded-sm ${className}`} style={{ background: `#${BLOCKS[block].color.toString(16).padStart(6, "0")}` }} />;
  return <img src={url} alt="" draggable={false} className={className} />;
}
