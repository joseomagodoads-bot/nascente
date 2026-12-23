# Nascente para Windows

O mesmo jogo de `src/game`, empacotado com Electron. Abre sem internet e guarda o save em `%APPDATA%\nascente`.

```bash
npm install            # na raiz do projeto
cd desktop
npm install
npm start              # abre o aplicativo
npm run windows        # cria saida/Nascente-Instalador.exe
```

No Linux, o instalador precisa do Wine. O fluxo `.github/workflows/windows.yml` monta o instalador numa máquina Windows, instala, abre e joga por alguns segundos (`smoke.cjs`).

- F11 ou Alt+Enter troca entre tela cheia e janela. A escolha fica guardada.
- Não mudar o endereço `app://nascente/` em `main.cjs` nem o `name` do `package.json`: o save de quem já joga mora neles.
- Para lançar versão nova, subir o `version` do `package.json`. O instalador atualiza por cima e mantém o save.
- O instalador não tem assinatura digital, então o Windows mostra um aviso na primeira vez.
