declare const __NASCENTE_SOLO__: boolean;
declare const __SOLO_VERSION__: string;
export const SOLO = typeof __NASCENTE_SOLO__ !== "undefined" && __NASCENTE_SOLO__;
export const SOLO_VERSION = typeof __SOLO_VERSION__ !== "undefined" ? __SOLO_VERSION__ : "";
