import { bakeBlockPixels, type BlockPixels } from "@/game/textures";

const port = self as unknown as {
  onmessage: (event: MessageEvent<boolean>) => void;
  postMessage(data: BlockPixels, transfer: Transferable[]): void;
};

port.onmessage = (event) => {
  const data = bakeBlockPixels(true, event.data);
  port.postMessage(data, [data.color.buffer, data.relief.buffer]);
};
