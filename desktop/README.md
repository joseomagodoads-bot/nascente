# Nascente for Windows

The Electron shell runs the same offline game from `src/game`. Its local data lives in `%APPDATA%\nascente`.

```bash
npm install            # from the repository root
cd desktop
npm install
npm start              # open the app
npm run windows        # produce saida/Nascente-Instalador.exe
```

On Linux, building the installer requires Wine. The Windows workflow builds, installs and runs a short smoke test on a Windows runner.

- Press F11 or Alt+Enter to toggle fullscreen. The preference persists.
- Preserve `app://nascente/` in `main.cjs` and the package name: changing them can disconnect existing saves.
- Bump the desktop package version before releasing a new installer.
- The installer is unsigned. Windows may warn users on first launch.

The Windows game and the public web campaign both build through `scripts/solo.mjs`. The installer runs `npm run test:parity` before packaging. This rebuilds both editions and compares their files, boss assets and release versions. The installer keeps the plain app version in the HTML metadata. Run `npm run offline:repo` to update the portable edition and `npm run test:public` to check keyboard, touch and offline entry.
