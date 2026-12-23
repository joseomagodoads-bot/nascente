/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, Menu, ipcMain, net, protocol, session } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const GAME = path.join(__dirname, "game");
// O save mora no endereço da página. Mudar este nome apaga o progresso de quem já joga.
const HOME = "app://nascente/";
const CSP = [
  "default-src 'self'",
  "script-src 'self' blob:",
  "worker-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' blob: data:",
].join("; ");

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
// Notebook com duas placas de vídeo: usa a forte.
app.commandLine.appendSwitch("force_high_performance_gpu");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

const screenFile = () => path.join(app.getPath("userData"), "tela.json");

function wantsFull() {
  try {
    return JSON.parse(fs.readFileSync(screenFile(), "utf8")).full !== false;
  } catch {
    return true;
  }
}

function keepFull(full) {
  try {
    fs.writeFileSync(screenFile(), JSON.stringify({ full }));
  } catch {
    /* sem disco: na próxima vez abre em tela cheia */
  }
}

let win = null;

function open() {
  win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 500,
    show: false,
    fullscreen: wantsFull(),
    backgroundColor: "#14120e",
    title: "Nascente",
    webPreferences: { preload: path.join(__dirname, "preload.cjs") },
  });
  const tell = (full) => {
    keepFull(full);
    win?.webContents.send("full", full);
  };
  win.on("enter-full-screen", () => tell(true));
  win.on("leave-full-screen", () => tell(false));
  win.once("ready-to-show", () => win?.show());
  win.on("closed", () => (win = null));

  const page = win.webContents;
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (e) => e.preventDefault());
  page.on("before-input-event", (e, key) => {
    if (key.type !== "keyDown" || key.isAutoRepeat) return;
    if (key.key === "F11" || (key.alt && key.key === "Enter")) {
      e.preventDefault();
      win?.setFullScreen(!win.isFullScreen());
    }
  });
  void win.loadURL(HOME);
}

// Duas janelas gravariam uma por cima da outra: a segunda só traz a primeira para a frente.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on("window-all-closed", () => {
    session.defaultSession.flushStorageData();
    app.quit();
  });

  ipcMain.handle("is-full", () => win?.isFullScreen() ?? false);
  ipcMain.on("toggle-full", () => win?.setFullScreen(!win.isFullScreen()));
  ipcMain.on("quit", () => win?.close());

  void app.whenReady().then(() => {
    // Sem o menu do Electron, atalhos como Ctrl+W e Ctrl+R não fecham o jogo no meio da luta.
    Menu.setApplicationMenu(null);
    protocol.handle("app", async (req) => {
      const { host, pathname } = new URL(req.url);
      const file = path.join(GAME, pathname === "/" ? "index.html" : decodeURIComponent(pathname));
      if (host !== "nascente" || !file.startsWith(GAME + path.sep) || !fs.existsSync(file)) {
        return new Response("Não encontrado", { status: 404 });
      }
      const res = await net.fetch(pathToFileURL(file).toString());
      const headers = new Headers(res.headers);
      headers.set("Content-Security-Policy", CSP);
      return new Response(res.body, { status: res.status, headers });
    });
    open();
  });
}
