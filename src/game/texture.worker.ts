import { bakeBlockPixels, type BlockPixels } from "@/game/textures";

const port = self as unknown as {
  onmessage: () => void;
  postMessage(data: BlockPixels, transfer: Transferable[]): void;
};

port.onmessage = () => {
  const data = bakeBlockPixels(true);
  port.postMessage(data, [data.color.buffer, data.relief.buffer]);
};
