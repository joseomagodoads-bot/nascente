# Nascente

Mundo aberto 3D para celular e PC. Você nasce com raça, classe, rosto e quatro dons sorteados. Sete biomas, monstros com rank de F até SSS+, construção no chão e câmera atrás do personagem.

## Jogar no computador

```bash
npm install
npm run dev
```

Abre em `http://127.0.0.1:8080`. No telefone, use o manche para andar e o botão laranja para atacar.

Controles no celular: manche até a metade anda, cheio corre. Toque duplo no manche (ou Shift) rola na direção; sem direção, dá um salto para trás. Rolar e bater gastam fôlego. Segurar o botão de rolar com o manche apontado corre. A mira (ou R) trava a câmera na cria à frente, e deslizar o dedo troca de alvo; sem ninguém por perto, ela põe a câmera atrás do herói. Arrastar a tela gira e inclina a câmera. Sensibilidade e inversão ficam no menu.

No PC os botões de toque somem e entram teclado e mouse: WASD anda, o mouse olha em volta, clique bate, Shift rola (segurar corre), Espaço pula, 1 a 3 soltam os dons, 4 solta a ult, botão direito trava no alvo, roda aproxima a câmera, B constrói, M abre o menu e H esconde a lista de teclas. Quando a página não deixa prender o mouse, a câmera segue o cursor solto e continua girando na borda. Na construção, o clique tira o bloco, o botão direito coloca e a roda troca de bloco. O jogo descobre sozinho qual aparelho está em uso e muda na hora se você tocar na tela ou pegar o mouse; em Menu, Controles, dá para fixar um dos dois.

## Personagem

São 20 raças e 30 classes. A tela de nascimento sorteia tudo, mostra o personagem em 3D e deixa sortear de novo ou escolher. Cada classe tem arma, sequência de golpes, recurso (mana, fúria, energia, fé, almas e outros), uma mecânica própria, dois dons e uma ult. O quarto dom é da alma e só vem no sorteio. Cada dom tem rank de F a S.

Onde mexer, em `src/game/`:

- `races.ts`, `classes.ts`, `looks.ts`: dados. Um dom é uma animação mais uma lista de efeitos (`acts`) com o momento de cada um; dom novo com efeitos que já existem não precisa de código.
- `clips.ts`: animações por quadros-chave. `hero.ts` mistura com andar, rolar, capa, cabelo e cauda.
- `hero-body.ts`, `weapons.ts`, `sculpt.ts`: corpo, roupa e armas, gerados por código em uma malha só.
- `combat.ts`: regras (recurso, mecânica de classe, traço de raça, dano, aliados). `vfx.ts`: só o desenho dos efeitos.
- `stage.ts`, `birth.tsx`: tela de nascimento.
