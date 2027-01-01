# Nascente Solo 2.18.1 | Combate

## Primeiro duelo

Na campanha, entre no mundo e encontre um inimigo de ataque corpo a corpo. Você também pode escolher uma caçada na fogueira. Observe a postura do inimigo e a sua barra de fôlego. Os passos de defesa, aparada e rolagem abaixo funcionam durante o jogo normal.

### Exercício exclusivo da edição de desenvolvimento

Entre em **Desenvolvedor → Treinos e visitas → Duelo de treino → Leve**. A luta começa com a mira travada no Bandido da Estrada. O guerreiro de treino tem equipamentos que você pode trocar na mochila. O treino usa uma partida temporária.

1. Deixe o bandido atacar uma vez e observe a preparação. No ataque seguinte, segure a defesa de frente e veja o consumo de fôlego.
2. Solte a defesa. No próximo corte, pressione de novo pouco antes do contato. Assim que aparecer a indicação de riposta, ataque de perto. Se ele já estiver longe, aproxime-se primeiro.
3. Role para o lado e volte com um ataque na recuperação dele. Segure o ataque até aparecer “Solte · pesado” para romper a guarda do bandido.
4. Repita com a carga pesada. A torre segura melhor os impactos. A esquiva exige mais precisão. Para reiniciar, abra o menu e escolha **Reiniciar duelo**.

## Controles da campanha

| Ação | Teclado e mouse | Tela de toque |
|---|---|---|
| Atacar | Clique esquerdo ou F | Espada |
| Golpe carregado | Segure por 0,38 s ou mais e solte | Segure a espada e solte |
| Travar ou soltar o alvo | Clique direito ou R | Mira |
| Bloquear | Segure T de frente | Segure o escudo |
| Aparar | Pressione T pouco antes do corte | Toque no escudo pouco antes do corte |
| Rolar | Direção e Shift | Direção e seta circular |
| Recuar | Shift parado | Seta circular sem direção |
| Correr | Mantenha a direção e Shift | Mantenha direção e esquiva |
| Ver carga e trocar peças | E ou I | Mochila |

## O que precisava mudar

O jogo já tinha câmera com trava, movimento lateral, ataques por classe, efeitos de estado e avisos dos inimigos. Três problemas prejudicavam a leitura da luta.

| Problema observado | Mudança | Efeito prático |
|---|---|---|
| Um ataque podia sair com 1 ponto de fôlego e a barra recuperava durante o esforço. | O custo inteiro é conferido antes de mudar o combo ou gastar mana. A recuperação respeita a ação e o tempo de espera. | Quem gasta o último ponto fica vulnerável. |
| A direção do ataque podia mudar no instante do acerto. | A direção fica definida na preparação. O arco acompanha o corpo e testa a colisão durante a fase ativa. | Sair do caminho funciona. Entrar no arco antes do fim ainda oferece risco. |
| A esquiva de chão tinha praticamente o mesmo perfil com qualquer equipamento. | A carga soma arma, metal e peças vestidas. Cada rolagem mantém o perfil do início ao fim. | A troca de armadura tem um custo perceptível na mobilidade. |

### Fôlego e postura

A barra verde indica fôlego. A dourada mostra a postura restante. A guarda de três cargas do guerreiro é uma habilidade própria da classe. O número depois de “Exausto” indica quantos pontos faltam para recuperar o controle das ações de esforço.

- Um ataque físico básico custa pelo menos 8 pontos e um básico com mana, pelo menos 5. A carga aumenta o custo calculado em 80%, o dano em 110% e a duração em 32%. O gasto é arredondado para cima.
- A corrida gasta 17 pontos por segundo. Saltar em combate custa 10. Construção, natação, saída da lava e voo conservam seus controles específicos.
- Após um gasto, a pausa é de 0,42 s, 0,56 s a partir de 16 pontos ou 0,76 s a partir de 28. Ao zerar, a pausa vai a 0,93 s e a exaustão termina aos 18% do máximo. A pausa conta desde o gasto. A barra só volta quando a ação permite.
- Parado, o personagem recupera à taxa da classe e da raça. Em movimento leve, recupera 78% dessa taxa. Defendendo, 24%. O piso de fôlego multiplica a recuperação por 1,35.
- Golpes diretos desgastam a postura. Armas grandes e golpes pesados causam mais pressão. A quebra interrompe o herói por 0,54 s e os inimigos comuns por 0,72 s. A proteção do golpe pesado corpo a corpo vai de 32% até antes de 60% do movimento. O personagem ainda sofre dano. Se a postura quebrar nesse trecho, o atordoamento começa ao concluir o impacto.

### Esquivas no chão

| Carga | Custo base | Distância base em blocos | Movimento | Proteção após começar | Passos protegidos a 60 Hz |
|---|---:|---:|---:|---:|---:|
| Leve, abaixo de 30 | 21 | 5,10 | 500 ms | de 33 até antes de 383 ms | 21 |
| Média, de 30 a 69 | 25 | 4,25 | 620 ms | de 50 até antes de 317 ms | 16 |
| Pesada, a partir de 70 | 32 | 3,05 | 840 ms | de 83 até antes de 233 ms | 9 |

Os limites em milissegundos são arredondados. A simulação usa passos de 1/60 s. A raça Espírito paga metade do custo e a Felinar ganha 28% de distância. Obstáculos podem encurtar a trajetória. Recuos sem direção, esquivas no ar e arrancos na água têm regras próprias.

Na rolagem, o corpo encolhe e pode passar sob um corte alto ou uma flecha mesmo fora da proteção. Ataques baixos e áreas continuam perigosos. Sangramento, veneno e queimadura já aplicados continuam causando dano. A água pode apagar o fogo.

### Ataques e defesa

Nos ataques comuns do jogador, os primeiros 42% do movimento preparam o golpe. O intervalo de 42% até antes de 60% permite o contato. Os últimos 40% são de recuperação. Um mesmo corte só pode acertar cada inimigo uma vez. Projéteis saem na fase ativa e preservam a trajetória depois do lançamento. A colisão de um disparo inimigo considera todo o caminho percorrido em cada passo e a altura do corpo.

Cada inimigo conserva o ritmo da própria animação. Uma quebra de postura pode cancelar o aviso e a colisão que ainda estavam pendentes. Acertar na recuperação de um ataque comum concede 25% de dano adicional. A vulnerabilidade também vale para o jogador em recuperação ou atordoado.

| Defesa frontal | Estabilidade | Dano direto que passa antes de outras reduções | Janela de aparada |
|---|---:|---:|---:|
| Arma | 10% | 48% | Sem aparada |
| Broquel de cobre | 33% | 24% | 217 ms |
| Escudo médio ou de mitril | 50% | 12% | 150 ms |
| Torre ou escudo de ferro | 68% | 4% | Sem aparada |

A aparada custa 6 pontos, entra após 50 ms e só volta a armar depois de 0,58 s e uma nova pressão. Segurar mantém o bloqueio. Pancadas esmagadoras consomem mais fôlego e deixam passar dez pontos percentuais extras de dano. Se o impacto consumir todo o saldo, a guarda quebra por 1,1 s. Golpes pelas costas e áreas no chão atravessam a guarda.

Uma aparada contra o corte de um inimigo comum abre 1,32 s para uma riposta de até 2,5 blocos, com dano triplo. Um ataque alinhado pelas costas a até 2,15 blocos causa 2,15 vezes o dano. O mesmo alvo tem uma pausa de 2,2 s para o próximo crítico pelas costas. Os multiplicadores de abertura e de crítico não se acumulam entre si.

## Limites e próximos ajustes

As novas regras se concentram nos ataques básicos e nas defesas terrestres. Dons e supremas preservam as sequências, os recursos e as recargas da classe. Chefes e caçadas especiais mantêm janelas próprias de vulnerabilidade. A aparada comum e os críticos pelas costas não se aplicam a eles. Os golpes usam arcos, volumes corporais e testes de trajetória, com oclusão por cenário. Isso permite testar o alcance em tempo real sem simular cada triângulo da arma.

A próxima rodada de balanceamento deve comparar a sobrevivência com cada escudo e o custo de errar com armas lentas e rápidas, incluindo duelos contra vários alvos e lutas longas de chefe. A torre deixa passar apenas 4% de um corte básico antes da armadura. Esse é o primeiro valor a observar em classes com defesa passiva alta. A matriz completa de combinações entre classes, equipamentos e chefes ainda requer partidas em aparelhos reais.

## Como verificar e compilar

Use Node.js 24 e execute na raiz do projeto.

```sh
npm ci
npm run typecheck
npm run test:game
npm run build:solo
npx playwright install chromium
npm run test:public
npm run test:duel
```

A campanha pública fica em `dist-solo/`. O teste de duelo gera uma versão separada em `privado/qa/`. A Vercel publica somente a campanha. Para recriar o jogo que acompanha o código no GitHub, execute `npm run offline:repo`. Mantenha a pasta `offline` ao lado de `Nascente.html`.

As regras ficam em `src/game/duel.ts`. O motor aplica custos e sincroniza ações em `engine.ts`. A mira e os contatos usam `combat-aim.ts`, `combat.ts` e `horde.ts`. O modo de treino é temporário em `save.ts`. O teste de navegador controla o avanço da simulação apenas na cópia em memória. O jogo distribuído usa o relógio normal.

A verificação inclui testes automatizados de combate e cenários de duelo em Chromium.
