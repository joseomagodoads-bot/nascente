/** Ponte com o aplicativo de computador (desktop/preload.cjs). No navegador não existe. */
export type Shell = {
  quit: () => void;
  toggleFull: () => void;
  /** Avisa agora e a cada mudança. Devolve como parar de ouvir. */
  onFull: (fn: (full: boolean) => void) => () => void;
};

export function shell(): Shell | undefined {
  return typeof window === "undefined" ? undefined : (window as { nascenteApp?: Shell }).nascenteApp;
}
