# Nascente — Caminhos de Valdória

[Read in English](README.md)

[Baixe o ZIP do jogo](https://github.com/joseomagodoads-bot/nascente/archive/refs/heads/main.zip), extraia os arquivos e mantenha a pasta `offline` ao lado de `Nascente.html`. Abra o HTML no Chrome ou Edge com WebGL 2. Esta edição une o continente, a missão da carta e as caçadas na mesma partida. Na fogueira, abra **M → Caçadas**. Segure o ataque por 0,38 s e solte para um golpe pesado. Uma esquiva precisa libera o contra-ataque. A vitória sobre o Sacristão libera o treino com o Badalo Oco.

[O que mudou e o que falta nas 262 páginas](docs/sistemas-262.md) · [Índice página por página](docs/paginas-262.md)

## Três selos e dez covis, versão 2.3

**Onde começar.** Fale com Elsa no salão do Castelo de Valdória. Ivo conhece o segredo da Bastilha e Sira, o de Elísia. As três passagens são acessíveis a pé. Observe a arquitetura e use **V** ou **Examinar relicário**. Uma resposta errada dá uma pista. Se a pilha estiver cheia, libere espaço e tente de novo. Cada selo rende materiais uma vez por mundo. Os três juntos dão quatro lampiões solares.

**Como lutar.** O centro dos pés define se uma marca atingiu o herói. Espere a investida ser anunciada e saia para o lado. Os projéteis dos chefes seguem a direção de lançamento. O aviso dos feixes indica onde começa a varredura. No Eclipse, procure o círculo dourado. Ao ouvir Ysmir, pare ou saia da marca de gelo. A corrente de Azhgorath só puxa depois de causar dano. Uma esquiva rompe o vínculo.

**Espaço para recuar.** O raio é de 22 blocos nas cinco clareiras, 16 na Bastilha, 18 em Elísia e 24 nos covis secretos. A névoa marca o limite. Em uma caçada, use **Sair** para voltar à fogueira. O início da segunda fase traz dez novos padrões no mundo e sete nas caçadas. Para testar na fogueira, selecione **Caçadas** e escolha um chefe regional.

A edição mantém a versão dos saves e atualiza o relevo perto dos covis. Blocos já colocados nas novas faixas protegidas dos covis podem ser recolhidos. Mantenha o HTML no mesmo caminho e use o mesmo perfil de navegador para acessar os mundos anteriores.

## Galeria de combate

Use **Testar modelos 3D** para inspecionar as peças de cada modelo. Arraste para girar a câmera. A galeria usa os mesmos modelos e animações da partida.

- **Heróis** mostra as 30 poses com armas e acessórios de cada classe. Selecione **Golpes** para testar a transição para o combate.
- **Chefes** abre com `?modelos=1&aba=chefes`. Use **Ocultar efeitos** para ver as peças em movimento. Selecione **Mostrar efeitos** para conferir os rastros de espada, as descargas do ferrão e o fogo nas mandíbulas.
- **Criaturas** abre com `?modelos=1&aba=criaturas`. Escolha uma das 68 espécies e use **Atacar** mais de uma vez para alternar os golpes disponíveis.

As malhas dos chefes separam o corpo dos componentes articulados de cada espécie, como penas, caudas, tecido, armas e placas. O comando `node scripts/test-chefes.mjs` verifica as malhas, os pesos das articulações, os efeitos e o descarte de cada instância. O teste usa 33 amostras por animação. Confira a iluminação e as texturas na galeria com WebGL 2.

## Os 17 chefes

Abra **Testar modelos 3D → Chefes**. Escolha pelo nome, arraste para girar, use **Ampliar** ou **Atacar**. A galeria não modifica seu mundo. Em uma partida, há sete chefes de bioma, três secretos e sete de caçada. Para entrar em uma caçada, vá à fogueira e escolha **M → Caçadas → Chefe**.

Os 18 modelos em `src/game/bosses` têm esqueleto, texturas, repouso e ataque. Seraphel troca a máscara pelo véu na segunda fase. O jogo prepara as duas formas antes do confronto. O instante de impacto segue o tempo de cada golpe e de suas repetições.

## Construção pelo mouse e baldes, versão 2.2.2

No PC, clique na rodinha para construir em primeira pessoa. Gire a rodinha para escolher um bloco sólido, como terra. Saia da área protegida da fogueira e use a mira no centro da tela. O valor **Y** ao lado do bioma indica sua altura.

| Ação | Mouse e teclado | Celular |
| --- | --- | --- |
| Entrar ou sair da construção | Clique na rodinha ou pressione **B** | Martelo no topo da tela |
| Trocar material | Gire a rodinha ou use **1 a 9** | Toque no material |
| Quebrar em sequência | Segure o botão esquerdo ou **X** | Segure **Cavar** |
| Colocar na face selecionada | Botão direito | **Colocar** |
| Cavar sob os pés | Mire nos pés e segure o esquerdo ou use **J** | **Cavar ↓** |
| Subir colocando blocos | Mire nos pés e segure o direito ou use **R** | **Subir ↑** |
| Escolher o bloco da mira | **Ctrl** + clique na rodinha | **Copiar** |
| Alternar a câmera | **F** | Botão de câmera |
| Parar na borda ao andar | Segure **Shift** | Segure **Borda** |
| Encher um balde | Selecione Água e clique com o direito na água | **Recolher água** |
| Despejar | Clique com o direito em um lugar seco | Botão de ondas |

Um clique rápido quebra um bloco. Para abrir um túnel, mantenha o botão pressionado. A mira mostra o material e o progresso. Ao mudar de alvo, a quebra começa do zero no novo bloco. Solte para parar. No celular, toque em **Mais** para ver **Cavar ↓**, **Subir ↑** e **Copiar**.

**Passe sobre os itens para recolher.** Os blocos soltos, a madeira das árvores e os minérios caem e ficam no chão. O que não couber na mochila vai para o alforje. Se os dois estiverem cheios, o restante fica no mundo, inclusive ao salvar e voltar.

A subida inclui o salto. Segure para repetir. O jogo só desconta o material quando o bloco entra no mundo. Se o teto estiver baixo, abra espaço antes de subir.

Segure a rodinha para soltar o cursor e clicar na barra ou na mochila. Clique no cenário para voltar à mira. Pressione **H** para ver os comandos do modo atual.

Use **PgUp** e **PgDn** para mudar de página. Para selecionar o bloco da mira, você precisa ter esse material na mochila.

Cada coleta de água exige um **balde vazio**. Faça um na bancada com três barras de ferro. Despejar a água ou usá-la em uma receita devolve o balde. A água que já estava na mochila continua disponível como balde cheio.

## Mochila e equipamento

- **E** ou **I** abre a mochila. Selecione um bloco e escolha uma posição de 1 a 9 para fixá-lo na primeira página. Os atalhos ficam salvos mesmo quando o material acaba.
- Na mochila, selecione uma arma ou peça de defesa e escolha **Equipar**. As 30 classes podem usar elmo, peitoral, grevas, botas e amuleto. A arma depende da classe. Guerreiro, Paladino, Duelista, Engenheiro, Domador, Xamã e Alquimista podem trocar o amuleto por um escudo. Ao mudar de classe, o equipamento incompatível volta à mochila com a durabilidade preservada.
- No PC, a vida, o recurso da classe, o fôlego e a defesa aparecem acima dos atalhos. No celular, ficam no alto à esquerda. Em construção, use **Cavar**, **Colocar** e **Borda**. Arraste no cenário para mirar.

## Construção e Limiar Dourado, versão 2.2

Abra **Blocos** no menu inicial ou acrescente `?materiais=1` ao endereço do jogo. No Atlas, procure **ferro** para ver a profundidade e a picareta exigida. Procure **fornalha** para ver a receita. O Atlas também fica na mochila.

1. **Teste a mira.** Solte a trava de alvo, aponte para cima e dispare uma flecha. Repita mirando para baixo. A assistência dá prioridade à criatura na mira. Golpes de alcance curto continuam dependendo da distância até o corpo do alvo.
2. **Escolha a ferramenta.** Na bancada junto à fogueira, faça uma picareta de pedra com duas pedras e duas madeiras. Extraia cobre e faça uma picareta de cobre para conseguir ferro. Na mochila, toque na pá para fixá-la e tente cavar terra e depois pedra. Selecione a picareta para continuar ou escolha **Automático** para trocar de ferramenta conforme o bloco.
3. **Corte uma árvore.** Compare um tronco fino com um tronco de seção 2 × 2. A altura, a espessura, a dureza e o machado alteram o tempo até a queda. Serre os troncos para obter tábuas.
4. **Acenda a fornalha.** Na bancada, use oito pedras e uma madeira. Selecione a fornalha na mochila e coloque-a em terreno livre fora da área protegida. Perto dela, abra **Fabricar → Fundir**, escolha uma receita e recolha o lote quando ficar pronto. Recolha o conteúdo antes de desmontar a fornalha.
5. **Plante trigo.** Selecione sementes e plante sobre terra ou grama. Sem água, o trigo amadurece em 120 segundos na terra comum e em 60 segundos na terra arada. Com água próxima no plantio, a terra arada leva 36 segundos. Use a ação de quebrar na base do trigo dourado para receber dois trigos e duas sementes. Asse três trigos com um carvão para obter dois pães. Tanto o cultivo como a fornalha continuam contando o tempo com a partida fechada.
6. **Explore em segurança.** As 12 camadas de cavernas chegam a Y −224. O Limiar Dourado reflete o relevo e exibe uma floresta ao fundo. O reflexo não tem colisão. Cair pelo vão mata o personagem.

O catálogo tem 20 minérios e oito níveis de ferramentas. Os índices do inventário antigo foram mantidos. O jogo dá três sementes e três blocos de terra arada ao criar um mundo ou abrir pela primeira vez uma mochila anterior a esta versão.

Referências técnicas consultadas para trabalhar com regiões de terreno e o tempo da fornalha incluem [Godot Voxel](https://github.com/Zylann/godot_voxel) e [a fornalha do Luanti](https://github.com/luanti-org/minetest_game/blob/master/mods/default/furnace.lua). A implementação de Nascente usa TypeScript e Three.js.

## As 30 classes em HD

Abra **Testar modelos 3D** no menu ou use `?modelos=1` para girar os 30 heróis, a Lia e a Celestial sem abrir uma partida. A Lia aparece no acampamento e a Celestial é uma inimiga do bioma Sagrado.

Em partidas personalizadas, **Continuar em HD** usa a aparência do herói da classe durante a sessão. A raça exibida pode mudar. Os atributos, a raça e os itens salvos continuam iguais. Desmarque **Usar visual HD da classe** para jogar com a aparência personalizada.

O palco só cria o personagem quando os dados do corpo e a textura estão prontos. O jogo reaproveita a geometria com um esqueleto independente. Se a leitura falhar, escolha **Tentar novamente**. Em **Elenco** e **Classe**, o sorteio usa as 30 opções. Trocar de classe traz a raça e o equipamento do herói correspondente. Marque **Manter raça e edição livre ao trocar de classe** se quiser preservar a personalização atual. Em **Aparência**, o sorteio de um modelo HD fica restrito aos ajustes compatíveis.

O comando `node scripts/test-elenco.mjs` atrasa a leitura das imagens, simula falha e troca rápida e verifica quantas vezes o gerador de anatomia foi chamado. O teste cobre os 30 heróis, os 11 moradores e a Celestial. Também confere a arma, o voo e as articulações da Celestial. O teste usa as classes reais do jogo sem criar um contexto gráfico.

A tela de criação abre com a guerreira. **Modelo HD** confirma que a malha e a textura foram carregadas. Se houver uma partida, escolha **Novo mundo → Criar personagem → Elenco**. Cada uma das 30 opções tem um modelo próprio. Os 11 moradores recebem os modelos detalhados automaticamente. As armas, a armadura equipada e os acessórios de classe continuam articulados no jogo.

Em **Aparência**, é possível ajustar altura, porte, corpo e cores sem perder o modelo HD. Outra raça, corte de cabelo, barba, marca, capacete ou capa ativa o modelo básico. Para voltar, use **Restaurar modelo HD e raça da classe**. A aparência de uma partida salva é preservada. A edição offline inclui os 42 modelos do elenco e os 18 dos chefes.

Os arquivos em `src/game/hd` guardam posição, normais, coordenadas UV, pesos de articulação, materiais por vértice ou por articulação, índices e uma textura JPEG de cada personagem. O decodificador fica em `src/game/hd-model.ts`. A edição GLB mantém as animações, a textura e os acessórios, mas a iluminação e os efeitos de jogo variam de acordo com o visualizador.

Para gerar o HTML com as texturas originais, rode `npm run offline`. Para reproduzir a versão compacta do repositório com Node.js 24, instale os pacotes opcionais com `npm install --no-save --package-lock=false sharp fzstd@0.1.1` e execute `npm run offline -- --compact --parts`. Omita `--parts` para reunir tudo em um único HTML. A compactação conjunta das malhas mantém os vértices e as animações. As texturas JPEG são recodificadas na mesma resolução. As duas versões funcionam offline.

### Controles e exportação

Em **Entrar no mundo → Elenco**, selecione um dos 30 heróis. O primeiro é a guerreira Acólito Sagrado. Arraste para girar, toque no ícone de rosto para aproximar e use **Classe → Golpes** para testar o movimento. As abas Raça, Classe e Aparência continuam livres. Escolher um herói muda raça, classe e visual, mantendo os dons sorteados da alma e seus graus. Os personagens salvos com a aparência de um dos 30 heróis recebem a nova malha ao carregar.

Na fogueira, procure Lia e Nilo. Outros nove moradores estão na feira, no castelo, na Bastilha e em Elísia.

Com as dependências instaladas, `node scripts/modelos.mjs` gera 41 arquivos GLB na pasta `Personagens/`. Os heróis incluem repouso e corrida. Os moradores têm animação de repouso. A exportação usa materiais PBR e cores por vértice. Os efeitos de superfície, a física do chicote e as habilidades completas são calculados pelo jogo em tempo real. Para validar as 600 combinações de raça e classe e os moradores sem gerar arquivos, execute `node scripts/modelos.mjs --check --all`.

## Como testar a atualização

- **Oficina**. Abra Fabricar junto da bancada. Em **Bancada 3 × 3**, escolha um modelo e use **Preencher** ou monte o desenho. A grade aceita desenhos espelhados e deslocados e também misturas de ordem livre.
- **Lava**. Faça um balde com três barras de ferro. No PC, clique na rodinha e gire até **Lava**. Clique com o botão direito na fonte para encher o balde e em um lugar seco para despejar. No celular, entre em **Construir**, selecione **Lava** e use **Recolher lava** e o botão de chama. O recipiente volta para a mochila. A água transforma a fonte despejada em obsidiana e o fluxo em basalto.
- **Travessia**. Molhe um bloco de magma para formar um jato. Observe a diferença entre andar na lama e frear no gelo. A hora e a Lua aparecem no menu de pausa. No vulcão, afaste-se do gás amarelo antes que o gêiser entre em erupção.
- **Sobrevivência**. Use a bigorna para fazer proteções e a mesa para encantá-las. O encanto Fogo mantém o alvo em chamas por 4, 8 ou 12 segundos, até entrar na água. O amuleto da alvorada ocupa o lugar do escudo. Em um golpe fatal, ele se desfaz e recupera 30% da vida. A habilidade de classe que evita a morte tem prioridade.
- **Alforje**. Parte dos materiais recebidos com a pilha cheia vai para o alforje da mochila. Cada pilha comporta até 400 unidades. Há espaço para 24 pilhas extras no alforje e para 48 armas na mochila.

## Som e controles

Abra **Configurações → Som → Testar som**. Cada toque alterna entre espada, picareta e portal. O áudio começa no primeiro toque ou tecla. As barras de efeitos, ambiente e música ficam salvas no aparelho. Você pode ajustá-las na pausa. Em **Imagem**, ajuste o campo de visão ou reduza os tremores. Em **Controles**, escolha o tipo de comando e a sensibilidade da câmera.

## Do primeiro terreno à oficina

Fora da área protegida, entre em **Construir** e escolha **Fincar marco aqui**. Com dez blocos de madeira, olhe para um espaço livre no seu terreno e abra **Mochila → Fabricar → Casa e poções**. Monte a bancada à mão. Perto dela, monte outras estações e prepare kits de reparo. Cada kit recupera até 35% da durabilidade da ferramenta. A forja permite reciclar blocos de metal.

Na construção, selecione **Água** com a rodinha ou a tecla **U** no PC ou pelo ícone na barra no celular. Mire num rio, lago ou nascente. Clique com o botão direito ou toque em **Recolher água** para encher um balde vazio. Despejar a água ou usá-la em uma receita devolve o balde vazio. Mire em um espaço seco e use o botão direito ou o botão de ondas para criar uma nascente. Ao recolher uma nascente que você colocou, a correnteza escoa. Para desviar um rio, cave abaixo da linha da água. Feche o canal com blocos para secar o trecho que ficou sem entrada. Em uma queda, segure o pulo para subir e acompanhe o fôlego.

O encantamento **Ressonância** segue o veio de minério pelas faces vizinhas. **Maré** ajuda a cavar debaixo d’água. No celular, segure **Cavar** para escavar e use **Colocar** para construir. Para escapar de criaturas, quebre a linha de visão e evite correr perto delas. Os arqueiros podem mudar de posição para encontrar um ângulo de tiro.

## Meus mundos

O progresso é local ao navegador. Mudar de arquivo, perfil ou aplicativo pode mudar o armazenamento disponível. A migração do mapa de 112 blocos preserva uma cópia dos dados originais no navegador, devolve os materiais das obras à mochila e pede uma classe. Não transporta o relevo antigo para o continente.

Mundo aberto 3D para celular e PC. Você nasce com raça, classe, rosto e quatro dons sorteados. Sete biomas, monstros com rank de F até SSS+, construção no chão e câmera atrás do personagem.

## Aplicativo para Windows

`desktop/` transforma o jogo num programa com instalador, que abre sem internet. Veja [desktop/README.md](desktop/README.md).

## Jogar no computador

```bash
npm install
npm run dev
```

Abre em `http://127.0.0.1:8080`. No telefone, use o manche para andar e o botão laranja para atacar.

Controles no celular: manche até a metade anda, cheio corre. Toque duplo no manche (ou Shift) rola na direção; sem direção, dá um salto para trás. Rolar e bater com arma gastam fôlego; dons e golpes de mago gastam mana. Segurar o botão de rolar com o manche apontado corre. A mira (ou R) trava a câmera na cria à frente, e deslizar o dedo troca de alvo; sem ninguém por perto, ela põe a câmera atrás do herói. Arrastar qualquer ponto da tela gira a câmera, até em cima dos botões, e para cima ela olha o céu. Sensibilidade e inversão ficam no menu.

No PC, use **WASD** para andar e o mouse para olhar em volta. Em combate, o clique esquerdo ataca, o direito trava o alvo e a roda ajusta a câmera. Pressione **Shift** para rolar ou segure para correr. **Espaço** pula ou sobe na água e **C** mergulha. As teclas **1 a 3** usam os dons, **4** ativa a habilidade suprema e **Z** consome um item de cura.

Clique na rodinha ou pressione **B** para construir. **E** ou **I** abre a mochila, **N** abre o mapa, **M** abre o menu e **H** mostra ou oculta os controles do modo atual. Quando o navegador impede a captura do mouse, a câmera acompanha o cursor e continua girando na borda da tela. O jogo alterna entre mouse e toque automaticamente. Para fixar um tipo de comando, abra **Menu → Controles**.

Mineração e forja: perto de um veio ou de uma árvore, o botão laranja (ou F) vira picareta ou machado, e segurar repete. A ferraria ao lado da fogueira (e a de Valdória) tem bancada, forja e bigorna para fazer ferramentas, fundir minério e forjar armas. A mochila abre no botão do topo (ou com E ou I), e C abre a fabricação perto de uma bancada.

Construção: vale em qualquer lugar aberto do mundo. O martelo ou o clique na rodinha ativa a construção e a mira no centro da tela escolhe o bloco. "Fincar marco aqui" abre um terreno, onde só o dono mexe. Fogueira, ferraria e terreno alheio não quebram; veios e árvores renascem. As regras ficam em `src/game/rules.ts`, sem depender da tela, para um servidor de multiplayer aplicar as mesmas.

## Caminhos de Valdória

Escolha uma semente de 0 a 999999999. O mapa da tela inicial mostra uma faixa do continente. Os losangos pequenos indicam construções regionais. A mesma semente reproduz o terreno para o mesmo gerador. Seu personagem, as obras e a exploração pertencem à partida.

Para ver os novos pontos, crie um mundo com a semente 42. Fale com Lia na fogueira, pegue a carta e siga até o arco. Use **V** no teclado ou toque no aviso de interação. Escolha o castelo e entregue a carta ao capitão com o marcador dourado. Na feira, Rute e Íris trocam mantimentos por materiais. O pão restaura 40% da vida e o tônico recupera 60% do fôlego. Abra a mochila com **I**.

Há cinco portais permanentes. A lista de construções próximas mostra o exemplar mais próximo por tipo no raio de 550 blocos. São viagens de ida. Para voltar, abra o mapa com **N** ou toque no minimapa e escolha a fogueira. Durante um combate de chefe, a névoa bloqueia a viagem.

**M** abre o menu. Em **Configurações → Imagem**, ligue **Mostrar FPS e trechos ativos** para acompanhar a resolução do relevo e a quantidade de trechos do mundo em memória. Em Salvar e voltar aos mundos, escolha outra partida ou crie uma nova. Antes da troca o jogo arquiva a partida atual no armazenamento local. Os saves de mapa v4 sem a opção `landmarks` mantêm a geração anterior e recebem os moradores e os cinco portais fixos.

Para verificar o terreno com Node 24, use `node --test src/game/*.test.ts` e `node scripts/medir-nascente.mjs`. A simulação mede apenas os arrays de blocos e de plantas das construções. O uso total de memória depende da máquina, do navegador, da qualidade e da renderização.

## Qualidade da imagem

Em **Configurações → Imagem**, selecione **Ultra** para usar os sete mapas de relevo de 2048 × 2048, sombras de até 4096 × 4096 e reflexos do cenário em rios e lagos próximos. O jogo prepara os mapas em segundo plano e começa com 128 px. O indicador de FPS mostra a resolução em uso. Se o navegador bloquear o processamento em segundo plano, o relevo inicial continua ativo.

No Ultra, os sete mapas juntos ocupam 112 MiB sem contar as cópias na placa de vídeo e os níveis reduzidos da textura. O modo Alta usa 1024 px e consome um quarto dessa memória para os mesmos mapas. Nos dois modos, as texturas de cor dos blocos têm 256 × 256 por camada após o carregamento. O modo Auto alterna entre Mínima e Alta. Só a escolha manual ativa o Ultra.

Para conferir o resultado, use a semente 42 e procure a estrada perto de X 510, Z 610. Na margem em X 680, Z 476, olhe na direção norte e incline a câmera para ver o fundo e o reflexo das árvores. O reflexo do terreno é atualizado apenas quando a água está no campo de visão. Leve e Mínima usam apenas o reflexo do céu.

## Mundo

- `src/game/world.ts`: relevo, biomas, estradas, árvores e consultas de colisão. O continente do centro tem 1024×1024 blocos, com a fogueira onde se nasce; dali para fora o mundo não acaba, e os biomas são sorteados pela semente. Tudo é gerado em pedaços de 16×16 conforme o jogador anda, e o que ficou para trás é esquecido. Só o que foi colocado ou tirado vai para o save, numa chave própria.
- `src/game/forge.ts` e `forge.worker.ts`: montam os pedaços fora do fio do jogo. Onde a página não deixa abrir um worker, montam em prestações no próprio jogo.
- `src/game/quality.ts` e `pace.ts`: quatro níveis automáticos e o modo Ultra manual.
- `src/game/water.ts` e `swim.ts`: a superfície vista dos dois lados, marolas, raios de luz, nado, mergulho e fôlego. `World.isWater` diz onde há água, e buraco cavado ao lado dela inunda.
- `src/game/structures.ts`: as três grandes construções (`SITES`) e as mini construções sorteadas (`MINIS`). Mudar `x`/`z` em `SITES` leva junto terreno, bioma e marcador do mapa.
- As 12 camadas de cavernas estão em `src/game/world.ts`. O Atlas consulta as faixas de profundidade em `oreBands`. A lista de minérios está em `src/game/ores.ts`. O reflexo do Limiar Dourado está em `src/game/depths-view.ts` e não grava blocos no mapa.
- `src/game/blocks.ts` e `src/game/textures.ts`: materiais e texturas, pintadas por código. O alfa de cada textura guarda a altura do relevo, menos nas de `MASKED`, em que marca onde entra a cor. A ordem de `BLOCKS` e `PLACED` está nos saves: bloco novo entra sempre no fim.
- `src/game/mesher.ts`: a luz do céu e a de cada lâmpada se espalham célula a célula, então param em parede e contornam quina.
- `src/game/flow.ts`: água que corre. `World.springsNear` diz onde há nascente, e `pour` calcula por onde a água desce e se espalha. As que o jogador despeja ficam no save.
- Ferramentas se gastam (`TOOL_LIFE`, `wearTool` em `gear.ts`) e se consertam com o próprio metal. A mesa de encantar usa `CHARMS`; os níveis II e III pedem 4 e 8 estantes em volta.
- `src/game/portals.ts`: uma moldura vertical de obsidiana com vão de 2 a 21 por 3 a 21 abre um portal. Arcos da mesma cor se ligam nos dois sentidos. Um arco sem par leva à fogueira. Permaneça 1,5 segundo no interior e saia da moldura de chegada antes de voltar. `World.lampNear` impede monstro de nascer perto da luz que o jogador pôs.
- Cavar leva o tempo de `Works.digTime`, conforme a dureza do bloco e o nível da ferramenta. Terra e areia saem até sem pá. Areia e cascalho sem apoio caem (`World.settle`).
- `src/game/mesher.ts` e `src/game/terrain.ts`: malha detalhada por perto, horizonte simplificado ao longe.
- `src/game/atmosphere.ts`: céu, hora do dia, nuvens e neblina.
- Ao mudar o mapa de forma incompatível, aumente `WORLD_VERSION`: saves antigos mantêm a alma e recebem os blocos de volta na mochila.

## Monstros

Além dos chefes de bioma e dos três secretos, há sete duelos e sete chefes de caçada. A classe (F a SSS+) diz quantas habilidades a cria tem; o nível, de 1 a 10, cresce dentro da classe e muda tamanho e espinhos.

- `src/game/bestiary.ts`: dados. Espécie nova entra sempre no fim da lista, porque a ameaça salva segue a ordem. `SPAWNS` diz quem nasce em cada bioma e `CAVE_SPAWNS`, em cada camada de caverna.
- `src/game/moves.ts`: peças de golpe (`Fx`). Um golpe é uma animação mais uma lista de peças com o instante de cada uma.
- `src/game/horde.ts`: sentidos, decisão, golpes, evolução e lutas de boss. `horde-fx.ts` só desenha.
- `src/game/monster-kit.ts` e `monster-pose.ts`: corpos e animações, gerados por código.

## Personagem

São 20 raças e 30 classes. A tela de nascimento sorteia tudo, mostra o personagem em 3D e deixa sortear de novo ou escolher. Cada classe tem arma, sequência de golpes, total de fôlego e de mana, uma mecânica própria, dois dons e uma ult. O quarto dom é da alma e só vem no sorteio. Cada dom tem rank de F a S.

Fôlego paga golpe de arma, rolagem e corrida; mana paga todo dom e o golpe comum dos magos, que sai fraco quando ela acaba. Guerreiro tem 170 de fôlego e 60 de mana; arcanista, 52 e 210. O hemomante paga os dons com vida. Alguns dons têm etapas: o botão acende e outro toque solta a próxima, sem custo.

Onde mexer, em `src/game/`:

- `races.ts`, `classes.ts`, `looks.ts`: dados. Um dom é uma animação mais uma lista de efeitos (`acts`) com o momento de cada um; dom novo com efeitos que já existem não precisa de código. `classes.test.ts` recusa dom que repita a mecânica ou a animação de outro.
- `clips.ts`, `clips-arts.ts`: animações por quadros-chave. `hero.ts` mistura com andar, rolar, capa, cabelo e cauda.
- `hero-body.ts`, `weapons.ts`, `sculpt.ts`: corpo, roupa e armas, gerados por código em uma malha só.
- `combat.ts`: regras (recurso, mecânica de classe, traço de raça, dano, aliados). `arts.ts`: golpes que continuam depois do gesto (ondas, órbitas, minas, marcas, muros, sopros, formas). `vfx.ts`: só o desenho dos efeitos.
- `stage.ts`, `birth.tsx`: tela de nascimento.

Esquivas ficam em `clips-move.ts`, e `dodgeMove` (`motion.ts`) escolhe qual sai: depende da classe, da corrida, do lado e de haver alvo travado. No ar vale uma por salto; na água vira um arranco.
