import { makeSurfaceField } from "@/game/surface-field";
const port = self as unknown as { onmessage: (e: MessageEvent<number>) => void; postMessage(data: Uint8Array, transfer: Transferable[]): void };
port.onmessage = ({data: size}) => {
  const pixels = makeSurfaceField(size);
  port.postMessage(pixels, [pixels.buffer]);
};
