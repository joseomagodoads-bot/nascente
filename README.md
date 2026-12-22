# Nascente

Mundo aberto 3D para celular. Você nasce com uma raça e três dons, um deles é a ult. Sete biomas, monstros com rank de F até SSS+, construção no chão e câmera atrás do personagem.

## Jogar no computador

```bash
npm install
npm run dev
```

Abre em `http://127.0.0.1:8080`. No telefone, use o manche para andar e o botão laranja para atacar.

Controles: manche até a metade anda, cheio corre. Toque duplo no manche (ou Shift) rola na direção; sem direção, dá um salto para trás. Rolar e bater gastam fôlego. Segurar o botão de rolar com o manche apontado corre. A mira (ou R) trava a câmera na cria à frente, e deslizar o dedo troca de alvo; sem ninguém por perto, ela põe a câmera atrás do herói. Arrastar a tela gira e inclina a câmera. Sensibilidade e inversão ficam no menu.

## Mundo

- `src/game/world.ts`: relevo, biomas, estradas, árvores e consultas de colisão. O mapa tem 1024×1024 blocos e é gerado em pedaços de 16×16 conforme o jogador anda.
- `src/game/structures.ts`: as três grandes construções (`SITES`) e as mini construções sorteadas (`MINIS`). Mudar `x`/`z` em `SITES` leva junto terreno, bioma e marcador do mapa.
- `src/game/blocks.ts` e `src/game/textures.ts`: materiais e texturas, pintadas por código.
- `src/game/mesher.ts` e `src/game/terrain.ts`: malha detalhada por perto, horizonte simplificado ao longe.
- `src/game/atmosphere.ts`: céu, hora do dia, nuvens e neblina.
- Ao mudar o mapa de forma incompatível, aumente `WORLD_VERSION`: saves antigos mantêm a alma e recebem os blocos de volta na mochila.
