/* eslint-disable @typescript-eslint/no-require-imports */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nascenteApp", {
  quit: () => ipcRenderer.send("quit"),
  toggleFull: () => ipcRenderer.send("toggle-full"),
  onFull: (fn) => {
    const hear = (_e, full) => fn(full);
    ipcRenderer.on("full", hear);
    void ipcRenderer.invoke("is-full").then(fn);
    return () => ipcRenderer.removeListener("full", hear);
  },
});
