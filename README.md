# Nascente

Mundo aberto 3D para celular e PC. Você nasce com uma raça e três dons, um deles é a ult. Sete biomas, monstros com rank de F até SSS+, construção no chão e câmera atrás do personagem.

## Jogar no computador

```bash
npm install
npm run dev
```

Abre em `http://127.0.0.1:8080`. No telefone, use o manche para andar e o botão laranja para atacar.

Controles no celular: manche até a metade anda, cheio corre. Toque duplo no manche (ou Shift) rola na direção; sem direção, dá um salto para trás. Rolar e bater gastam fôlego. Segurar o botão de rolar com o manche apontado corre. A mira (ou R) trava a câmera na cria à frente, e deslizar o dedo troca de alvo; sem ninguém por perto, ela põe a câmera atrás do herói. Arrastar a tela gira e inclina a câmera. Sensibilidade e inversão ficam no menu.

No PC os botões de toque somem e entram teclado e mouse: WASD anda, o mouse olha em volta, clique bate, Shift rola (segurar corre), Espaço pula, 1 a 3 soltam os dons, botão direito trava no alvo, roda aproxima a câmera, B constrói, M abre o menu e H esconde a lista de teclas. Quando a página não deixa prender o mouse, a câmera segue o cursor solto e continua girando na borda. Na construção, o clique tira o bloco, o botão direito coloca e a roda troca de bloco. O jogo descobre sozinho qual aparelho está em uso e muda na hora se você tocar na tela ou pegar o mouse; em Menu, Controles, dá para fixar um dos dois.

Mineração e forja: perto de um veio ou de uma árvore, o botão laranja (ou F) vira picareta ou machado, e segurar repete. A ferraria ao lado da fogueira tem bancada, forja e bigorna para fazer ferramentas, fundir minério e forjar armas. A mochila abre no botão do topo (ou I), e C abre a fabricação perto de uma bancada.

Construção: só dentro do próprio terreno. O martelo (ou B) entra no modo de construção, e "Fincar marco aqui" abre o terreno. Fogueira, ferraria e terreno alheio não quebram; veios e árvores renascem. As regras ficam em `src/game/rules.ts`, sem depender da tela, para um servidor de multiplayer aplicar as mesmas.
