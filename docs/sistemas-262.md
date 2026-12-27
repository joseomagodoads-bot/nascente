# O que mudou em Nascente

[Índice das 262 páginas](paginas-262.md) · [Controles e primeiros passos](../README.pt-BR.md) · [Código do jogo](../src/game)

O PDF reúne trechos em Rust, testes e anexos de outro motor. Valdória roda em TypeScript e Three.js. As 262 páginas foram conferidas, inclusive as repetições dos anexos. As regras de jogo foram adaptadas ao mundo existente. Alguns sistemas foram adaptados apenas em parte. As tabelas abaixo indicam onde há equivalentes locais e onde ainda faltam funções.

## Como experimentar

1. **Água e lava**. Abra Construir. No PC, use B e depois U para água ou L para lava. No celular, escolha o líquido na barra. Mire na origem, recolha e despeje em terreno seco. Para lava, faça um balde com três barras de ferro. Experimente levar água até a fonte de lava que você colocou e depois até a ponta da corrente. A fonte forma obsidiana e o fluxo forma basalto.
2. **Oficina**. Perto de uma bancada, abra Mochila → Fabricar → Bancada 3 × 3. Selecione um modelo e toque em Preencher. Confira os ingredientes antes de fabricar. Também é possível montar os 20 desenhos à mão ou usar uma das 11 misturas livres.
3. **Equipamento**. Na bigorna, faça uma proteção. Na mesa, aplique um encanto. A mochila permite comparar, trocar e reparar o equipamento. O amuleto da alvorada substitui o escudo e restaura 30% da vida ao evitar um golpe fatal.
4. **Portal**. Faça dois arcos da mesma cor com obsidiana e um vão mínimo de dois blocos de largura por três de altura. Deixe a saída seca e livre. Entre no arco por 1,5 segundo. Saia do vão antes de retornar.
5. **Vulcão**. Procure fumaça sobre cinza ou magma natural. Na semente 339, há uma saída na coluna X 297 e Z 174, na altura 73. A nuvem amarela alerta para a erupção. Afaste-se para evitar a náusea e o impulso. A água sobre magma também pode lançar o personagem para cima.
6. **Criaturas e céu**. Abra a pausa para ver o horário e a fase da Lua. Compare o comportamento das aranhas ao sol e à noite. Observe o efeito da sombra na mata e a aurora em Trevas.

## As 16 falhas da execução anterior

| Quantidade | O que falhava | Correção e verificação |
|---:|---|---|
| 8 | Os testes de instalação e prévia de links usavam o título e a capa reais do jogo ao simular outros sites. | Os casos simulados rodam em diretório temporário vazio. Um novo teste separado garante a presença do nome Nascente e da capa real. |
| 4 | A configuração padrão do comando local estava ausente. O resultado variava com a forma de iniciar o jogo. | A prévia local abre o jogo com salvamento no aparelho e autenticação desativada por padrão. Uma variável explícita mantém prioridade. A publicação privada continua restrita ao proprietário. |
| 4 | Faltavam as referências de verificação e publicação da capa utilizadas pelos testes do projeto. | O repositório volta a incluir a documentação da capa, a validação e as etapas de publicação. |

Os 16 casos foram mantidos. A contagem acima pertence à infraestrutura do projeto. As verificações de jogabilidade têm uma suíte própria.

## Itens, proteção e fabricação

| Páginas físicas | O que chegou ao jogo | Limites |
|---|---|---|
| 1 a 8 | Compatibilidade de classe e ferramenta. Durabilidade de armas por acerto e proteção por golpe recebido. Elmo, peitoral, grevas, botas e escudo em cobre, ferro e mitril. O herói equipa automaticamente a primeira peça de cada tipo. As seguintes vão à mochila. O amuleto ocupa a mão do escudo. Os estados persistem ao reabrir o mundo. | As peças acompanham o esqueleto do herói e usam cores de cobre, ferro e mitril. O amuleto vira uma joia no peitoral. Montarias e sela ficam fora desses espaços. |
| 9 a 24 | Quatro infusões, temporizadores salvos, oito segundos de recarga compartilhada, restrição de efeito duplicado, consumo e retorno de frasco. Pressa acelera corte e mineração em 20% ou 40% por 90 s. Casca reduz golpes em 12% e Fortuna dá mais 25% de chance de minério por 60 s. | Usa o catálogo do jogo. Sem carregador de pacotes, registros remotos, catálogo de discos ou extensões binárias. |
| 25 a 46 e 50 a 79 | Prêmios adicionais ponderados por bioma, caverna, chefe e arma da sorte. Exclui invocados. Excedentes de coleta e espólio passam ao alforje com 24 pilhas e retirada parcial. Equipamento único fica fora do alforje. A mesa e a forja conferem custo, classe, capacidade e uso. | A pilha comum comporta 400 unidades. O alforje é finito. A recompensa usa os dados do jogo. Não carrega tabelas externas de modificações nem seus formatos NBT. |
| 47 a 49 | Balde de ferro na bancada por três barras. O amuleto de uso único é fabricado na mesa, equipado pela mochila e consumido diante de dano fatal após a proteção da classe. | Baldes com criaturas e neve em pó, disparadores e comandos externos não fazem parte da adaptação. |
| 90 a 129 e 247 a 248 | Grade 3 × 3 com 31 receitas de bancada, validação de ingredientes repetidos, lotes, retorno de recipiente e prevenção de duplicatas. Pão na forja, tônico e preparo de infusões na bancada. Fundir minério ou assar pão concede experiência. A bigorna produz 15 proteções. Reparos de peças e armas por kit ou metal preservam qualidade, reforço e encantamentos. A forja recupera metal de proteções guardadas. | A fabricação usa custos e progressão de Valdória. Não inclui todas as receitas de fogos, bandeiras, livros, tinturas, mapas e formatos de mods do documento. |
| 129 a 160 | Abrigo amplia a defesa. Têmpera espaça o desgaste. Um encanto por proteção, com níveis I a III e exigência de 0, 4 ou 8 estantes. Defesa direta total limitada a 55%. O painel exibe estado, custos e troca. As ferramentas e armas mantêm seus próprios encantamentos. | A escolha é feita pelo jogador. Não há catálogo externo de provedores ou linguagem universal de predicados e efeitos. |
| 245 a 246 | O progresso de quebra usa a velocidade efetiva e o modificador de Pressa. A comparação e a persistência de equipamento preservam dano individual. | O jogo mantém o próprio modelo de tempo e de materiais. |

O encantamento **Fogo** da página 161 dura 4, 8 ou 12 segundos conforme o nível. O golpe com draconita usa uma única queimadura. Entrar na água apaga o efeito. O jogo mantém os limites de estantes e os custos locais. O catálogo externo e os provedores de efeitos do motor de origem continuam fora do projeto.

## Mineração, construção e líquidos

| Páginas | Aplicação | Limite ou escolha |
|---|---|---|
| 80 a 82 e 245 a 246 | A quebra de pedra usa passos de 1/20 de segundo por nível da picareta. Pressa acelera. O cansaço reduz a velocidade para 30%. Mergulhar e perder o apoio dos pés dividem a velocidade por cinco cada um. Maré compensa a penalidade da água. | São preservados os requisitos de ferramenta e nível para pedra e veios. A progressão de metais é a de Valdória. |
| 83 a 89 | O motor verifica alvo, ferramenta, permissão e inventário. Mudar de alvo ou ferramenta reinicia a quebra. O progresso, o som e as rachaduras acompanham o golpe. | As rachaduras usam o renderizador local. Ficam de fora a projeção por face de cada modelo externo, as chamadas nativas e os pacotes de progresso pela rede. |
| 161 a 169 | Gelo reduz atrito. Lama, areia e neve reduzem a velocidade. A trilha acelera o passo. Cacto, magma e lava causam dano. Magma em contato com água produz um jato. | As propriedades ficam no catálogo do jogo. Não há importação de dados binários, placas e todas as classes do registro externo. |
| 47 a 49, 162 a 169 e 248 a 250 | O balde retira lava natural e também recupera uma fonte colocada. O fluxo de lava alcança três blocos na horizontal e avança mais devagar que a água. O recipiente volta ao despejar. A reação térmica respeita a área de construção e o espaço do herói. | A reação de obsidiana e basalto é aplicada à lava dinâmica. A água continua acessível sem balde. A coleta da fonte natural de lava deixa uma escavação no terreno. |
| 248 a 250 | A mira percorre as faces dos blocos e a superfície de um líquido raso. A construção aceita apoio no teto e rejeita materiais que não podem ocupar a célula. O fechamento de canais altera a água conectada ao rio. | A atualização de vizinhos atende ao terreno, às quedas, à água, à lava e aos portais do jogo. Falta o agendador genérico para todos os tipos de bloco externos. |
| 262 | O gás vulcânico afeta o herói e criaturas comuns. A simulação verifica alcance e bloqueios a cada meio segundo. A náusea dura quatro segundos a partir da última exposição e reduz a velocidade em 10%. A erupção limita o impulso pelo espaço sob o teto. | O texto termina no comentário da duração do efeito. O ciclo local usa oito segundos de repouso, dois de aviso e dois de erupção. A fase do gêiser reinicia ao reabrir a partida. O aviso usa partículas e efeitos de som do próprio jogo. |

## Céu e tempo

| Páginas | Efeito no Nascente | Decisão de adaptação |
| --- | --- | --- |
| 170–175 | O crepúsculo colore o lado do horizonte onde o Sol nasce ou se põe, inclusive nas nuvens. As estrelas giram com o relógio. A Lua mantém a mesma fase dos dois lados da meia-noite. | O shader do céu calcula esses efeitos na mesma passagem de desenho. A borda da Lua usa uma interpolação definida em GLSL. |
| 176–177 | Em Trevas, uma aurora violeta e verde-azulada acompanha o horizonte. O véu atenua as nuvens, revela mais estrelas e oculta os discos do Sol e da Lua. A entrada e a saída do bioma fazem a transição da iluminação, da névoa e do céu. O efeito desaparece nas cavernas e durante a imersão. | Trevas continua sendo um bioma no mapa de Valdória. A aurora usa a textura de ruído já carregada pelo jogo. |
| 250–251 | O céu e os habitats usam a mesma curva solar. A claridade direta de Trevas chega a 3 numa escala de 15, permitindo que certas criaturas noturnas surjam mesmo ao meio-dia. A Lua tem oito fases, com fatores de brilho de 100%, 75%, 50%, 25%, 0%, 25%, 50% e 75%. | O relógio é comum ao mapa inteiro. A fase muda ao meio-dia, quando a Lua está oculta. A noite passa três vezes mais rápido entre 18h48 e 05h12. O relógio compensa quadros longos ao cruzar esses limites. O ciclo completo dura 17 minutos e 4 segundos de jogo ativo. |

## Criaturas e combate

| Páginas | Efeito no Nascente | Cobertura |
| --- | --- | --- |
| 178–181 | O local de nascimento é verificado por bloco, piso, altura livre, fronteira do mundo, exposição ao sol e água. Vidro deixa passar luz, folhagem reduz a incidência e a rocha faz sombra. | Adaptado ao terreno e aos materiais de Valdória. |
| 182–185 | Há regras por espécie e horário. Sapos e criaturas do brejo usam as margens alagadas. Feras terrestres não surgem em correntezas. Slimes variam com a fase da lua e a região obtida da semente. Certas criaturas toleram magma ou gelo. | Usa o bestiário local e o ciclo de oito noites. |
| 186–190, início da 191 | Incluídos testes de piso, luz natural e local, teto, lâmina d’água em margem real, grupos, lua e invocações. | A API Rust de extensões, as espécies externas, o gerador aleatório e seus testes específicos não foram importados. |
| 191–196 | Sensores, direção do olhar, busca, perseguição, fuga e retorno já existiam. Aliados escolhem alvos visíveis em três dimensões. Agressões ganham prioridade por dois segundos, com identificação de quem acertou. | A memória expira e é removida se o corpo de uma criatura for reaproveitado. |
| 197–201 | A rota distingue passagens em andares diferentes. A luminosidade limita o nascimento sem impedir o deslocamento. Obstáculos contínuos fazem o perseguidor desistir, mesmo se o herói continuar fazendo barulho. | A busca de rota evita superfícies perigosas, água para quem não sabe nadar e áreas protegidas. |
| 202–206 | A Árvore Devoradora espera o herói desviar o olhar, salvo quando provocada. Esquivas, saltos e teletransportes conferem o destino. Golpes de contato respeitam paredes. | A inspiração nos comportamentos de vigia e ataque à distância usa habilidades já existentes. O painel de inspeção do código Rust da página 206 e a simulação exata dos comportamentos das espécies externas ficam de fora. |
| 251–252 | O relógio do jogo controla a luz do nascimento. A Aranha Tecelã costuma ignorar o herói ao sol, reage a agressões e caça à noite. Aranhas escalam faces de dois a quatro blocos se houver saída livre. | Os demais parâmetros de dimensão e espécies sem equivalente não foram adicionados ao sistema de criaturas. |
| 253–255 | Memória temporária de agressão, abandono de perseguições inviáveis e limite local de até quatro criaturas numa vizinhança de 14 blocos em nascimentos naturais, junto ao limite geral por nível. | O jogo local não reproduz estatísticas de servidor por jogador, todo o histórico de dano, vibrações, scripts de mods ou todos os modos de dificuldade externos. |

## Portais

| Páginas do PDF | Aplicação em Valdória |
| --- | --- |
| 206–215 | O jogo mantém o continente único. Os arcos da mesma cor formam pares de ida e volta, com posição proporcional à abertura e direção adaptada ao eixo. Um arco avulso leva à fogueira. Novos pares preservam os demais. Partidas antigas com vários arcos soltos usam a menor distância e, em empate, a menor altura. O motor valida a moldura e carrega o destino do jogador antes da mudança. |
| 216–223 | Permanecer no arco por 1,5 segundo completa a travessia. Sair faz a carga diminuir quatro vezes mais rápido. A recarga de meio segundo só termina fora do arco. O jogo bloqueia travessias durante lutas com chefes. Disparos comuns do herói e criaturas terrestres livres cruzam a película entre regiões ativas. O intervalo é de 0,1 segundo para disparos e 15 segundos para criaturas. A posição anterior permite detectar uma flecha que atravessou tudo em um único quadro. |
| 224–233 | A altura do herói em uma moldura subterrânea, o pareamento e a recarga sobrevivem ao salvamento. Reabrir a partida dentro do arco evita uma viagem involuntária. O destino é revisto na hora da passagem. A travessia cancelada mantém o herói na origem. Não há servidor de múltiplas dimensões ou fila de entidades transferidas entre servidores. |
| 234–244 | Casos de cancelamento, retorno, recarga, moldura incompleta, troca de eixo e quantidade de arcos viraram testes. O projeto não possui os veículos, passageiros, itens soltos, TNT, extensões de servidor ou as dimensões específicas do exemplo em Rust. |
| 255–258 | Moldura vertical de obsidiana nos dois eixos. Largura interna de 2 a 21 e altura de 3 a 21 blocos. As quinas são opcionais. A moldura completa acende automaticamente. Romper o contorno ou ocupar o vão desativa o arco. Remover a obstrução o reabre. |
| 259–261 | Há busca por posição alternativa, verificação do espaço para o corpo e passagem por ao menos um lado. Um destino sem espaço ou inundado é recusado. O jogador constrói os dois arcos. Não há escavação automática de terreno para gerar um novo portal, nem escala entre dimensões. |
| 261–262 | As referências a uma dimensão final, plataforma e portais especiais aparecem em trechos parciais. A p. 262 também introduz os gêiseres. O trecho de enxofre termina no comentário sobre duração do efeito, sem a implementação completa. |

O mundo aceita até 12 arcos de obsidiana. As saídas e a altura são revalidadas ao viajar. As criaturas comuns e os projéteis usam as regiões já ativas para evitar carregar terreno distante em toda atualização.

## O que segue fora desta versão

- Mapas em dimensões independentes, portais de destino especial, escalas de deslocamento entre mundos e plataformas geradas na chegada.
- Veículos, passageiros, montarias, transferência de objetos soltos, explosivos e todas as espécies do motor de origem.
- Baldes com criaturas, neve em pó, instrumentos, discos e receitas específicas de mapas, fogos, livros, bandeiras e tinturas.
- Leitura de pacotes de terceiros, tabelas completas de recompensas e modificadores, formatos NBT, extensões Rust, sincronização entre servidores e painel técnico de IA.

## Como verificar

Na raiz do repositório, execute `npm run test:game`, `npm test`, `npm run typecheck` e `npm run build`. Nesta revisão, passaram os 191 testes de jogabilidade e as duas etapas gerais de 198 e 112 testes. Não houve falhas ou testes ignorados. As suítes têm testes em comum. Os totais não devem ser somados.

- [Água e lava](../src/game/water-play.test.ts) testa, entre outros casos, a retirada de lava na semente 9, na coluna X 278 e Z 76. O teste recarrega o mundo e verifica se o bloco e o balde continuam corretos.
- [Mineração](../src/game/mining.test.ts), [mira](../src/game/block-target.test.ts), [bancada](../src/game/patterns.test.ts) e [equipamento](../src/game/kit.test.ts) cobrem a velocidade de quebra, a seleção da célula, os ingredientes, a proteção e o inventário.
- [Criaturas](../src/game/mob-habitat.test.ts), [relógio](../src/game/sky-clock.test.ts), [gêiseres](../src/game/geysers.test.ts) e [portais](../src/game/portals.test.ts) cobrem as regras de mundo e os casos de passagem e bloqueio.

Os testes automatizados exercitam o motor e a montagem da interface. A compilação gráfica foi conferida no Mesa. Desempenho e aparência em iPhone e PC físicos ainda requerem confirmação em aparelho.

Fonte conferida em 24 de dezembro de 2026, `codigos-sistemas(1).pdf`, 262 páginas físicas com texto. SHA-256 `003aa18000d085417abbb5a448a13357e86f9d348de3777775a0a5a986cdcd95`.
