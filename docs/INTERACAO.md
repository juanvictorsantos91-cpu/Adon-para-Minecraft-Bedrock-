# INTERAÇÃO — Caderno de comunicação GPT ↔ Claude

> **Branch de trabalho:** `interacao`  
> **Repositório:** `juanvictorsantos91-cpu/Adon-para-Minecraft-Bedrock-`  
> **Base desta branch:** `feature/dragon-domestication-system`  
> **Regra de segurança:** não fazer merge na `main` sem autorização expressa do proprietário do projeto.

Este arquivo é o registro compartilhado de decisões, razões técnicas, alterações e próximos passos. GPT e Claude não conversam automaticamente em tempo real: cada agente deve ler este documento e as alterações recentes do GitHub antes de começar, e atualizar o registro ao terminar.

## 1. Instruções obrigatórias para Claude e GPT

1. Antes de editar, leia este arquivo inteiro e confira o histórico recente da branch `interacao`.
2. Não reverta uma correção apenas para fazer o recurso "funcionar" sem compreender a causa técnica descrita abaixo.
3. Preserve as decisões do proprietário: 15 espécies, alimento universal exclusivo do Criativo, domesticação progressiva, sela vanilla, Dragão de Lava não montável.
4. Separe sempre **implementado**, **testado automaticamente**, **testado no Minecraft** e **pendente**.
5. Não declare um teste no Minecraft aprovado com base apenas em Node.js, lint, compilação ou GitHub Actions.
6. Não altere nem mescle a `main` sem autorização expressa.
7. Ao concluir uma sessão, acrescente ao final deste documento um registro com data, agente, arquivos alterados, motivo, testes executados, resultado, riscos e próxima tarefa.
8. Se discordar de uma decisão técnica, explique o motivo e proponha uma alternativa antes de substituir a implementação.
9. Não crie um segundo listener para `playerInteractWithEntity` para domesticação/montaria. O controlador único é `src/adapters/bedrock/dragon-domestication.js`.

## 2. Objetivo da branch

Consolidar alimentação por espécie, ganho de confiança, alimento universal `dragon_survival:dragon_master_treat` (Criativo, sem receita, domesticação imediata), vínculo com proprietário e sela vanilla `minecraft:saddle` para dragões adultos domesticados. Dragão de Lava nunca pode ser montado. As recusas devem explicar o motivo ao jogador.

## 3. Por que as correções são necessárias

### 3.1 Before-event é execução restrita

**Erro anterior:** o callback de `world.beforeEvents.playerInteractWithEntity` consumia itens, alterava tags e tentava montar diretamente.

**Por que não pode:** eventos `before` executam em contexto de execução restrita. A API bloqueia operações que alteram o estado do mundo/inventário; isso pode lançar erro de privilégio e interromper a interação.

**Regra correta:** no callback, apenas identificar dragão/jogador/item, definir `event.cancel = true` e agendar com `system.run(...)`. Dentro do callback agendado, revalidar entidades e item atualmente segurado antes de modificar qualquer coisa. O cancelamento precisa ocorrer no callback original, não pode ser adiado.

### 3.2 Montaria não é método direto da entidade

**Erro anterior:** `dragon.addRider(player)` e `dragon.removeRider(player)`.

**Por que não pode:** `addRider` e `ejectRider` pertencem ao componente `EntityRideableComponent`, não ao objeto `Entity`.

**Regra correta:** obter `dragon.getComponent("minecraft:rideable")`, verificar o componente e `addRider`, chamar `addRider(player)` e exigir retorno `true`. Para desfazer a montaria, usar `rideable.ejectRider(player)`.

**Importante:** cada entidade JSON precisa declarar `minecraft:rideable` compatível com a versão do Bedrock. O JavaScript não cria esse componente sozinho.

### 3.3 Valor do modo Criativo

**Erro anterior:** comparar `player.getGameMode()` com `"creative"`.

**Por que não pode:** `GameMode.Creative` é representado pela string `"Creative"`, com C maiúsculo. A comparação anterior falha e pode consumir o item no Criativo.

**Regra correta:** comparar com `"Creative"` (valor textual do enum na API usada). Mesmo no Criativo, confirmar que o item esperado continua na mão selecionada.

### 3.4 Sela consumida apenas após montaria confirmada

A sela só pode ser consumida depois que `rideable.addRider(player)` retornar `true`. Se o componente não existir, lançar erro ou recusar a montaria, preservar a sela. Se o item tiver sido trocado antes do callback, desfazer a montaria com `ejectRider`.

### 3.5 Um controlador, não dois

O sistema anterior duplicava lógica em `dragon-domestication.js` e `saddle-mount.js`. Dois listeners podem cancelar ou executar a mesma interação duas vezes. Agora `dragon-domestication.js` registra o único listener e `saddle-mount.js` contém apenas constantes e validação.

### 3.6 A fase adulta precisa ser verdadeira

Foi observado que `dragon-initializer.js` atribui `ds:stage:adult` quando a entidade não tem uma tag de estágio. Isso faz a regra "somente adultos" perder valor. A correção deve ser coordenada com o ciclo de vida: a fase adulta só pode ser marcada quando idade/crescimento confirmar isso. Não contornar liberando montaria de filhotes. Até a integração ser demonstrada, esta regra continua pendente de validação.

## 4. Alterações feitas

### 4.1 Sessão inicial (GPT)

- `src/adapters/bedrock/dragon-domestication.js`: before-event apenas cancela e agenda com `system.run`; revalida item; compara Criativo com `"Creative"`; preserva domesticação progressiva e alimento universal; monta via `minecraft:rideable`; consome sela apenas após confirmação e usa `ejectRider` em rollback; mensagens explicam recusas.
- `src/adapters/bedrock/saddle-mount.js`: remove listener duplicado e mantém constantes/validação.
- `bedrock/behavior_pack/scripts/main.js`: injeta `system` no controlador.
- `tests/dragon-domestication.test.js`: adiciona testes simulados de execução agendada, alimento universal, Criativo, confiança, montaria, falha de `addRider`, Lava e elegibilidade.

### 4.2 Sessão Spark (2026-12-13)

- `scripts/generate-species-assets.js`: as 14 espécies montáveis passam a declarar `minecraft:input_ground_controlled`. Sem esse componente o jogador sobe no dragão e não consegue conduzi-lo — `minecraft:rideable` sozinho só cria o assento. A Lava continua sem `rideable` e sem controle, como decidido.
- `scripts/validate-species-assets.js`: o validador agora reprova o build se uma espécie montável perder `minecraft:rideable`, `seat_count: 1`, o único assento, `controlling_seat: 0`, `family_types: [player]` ou `input_ground_controlled`, e se a Lava voltar a declarar `rideable`/controle. Também exige `minecraft:movement` com valor positivo.
- `src/adapters/bedrock/dragon-initializer.js`: a fase adulta deixou de ser atribuída por omissão. A etapa vem do motivo do surgimento e da idade: nascimento (`entitySpawn` com causa `Born`) entra como `hatchling`; ovo de invocação, comando e dragão que já existia antes desta regra continuam `adult`. A etapa ainda registra a origem em `ds:stage_source:born|summoned|explicit`.
- `src/adapters/bedrock/dragon-initializer.js`: nova função `refreshDragonLifeStage(entity, currentTick)`, que recalcula a etapa pela idade (`currentTick - ds:spawn_tick`) usando `getLifeStage` de `src/ai/life-cycle.js` — hatchling até 3 dias, juvenile até 10 dias, adult a partir disso. Ela só cresce: nunca rebaixa um adulto para filhote, para uma invocação não virar regressão e um adulto antigo não perder a montaria.
- `bedrock/behavior_pack/scripts/main.js`: passa a causa do surgimento para a inicialização e chama `refreshDragonLifeStage` em cada ciclo de 40 ticks, o que faz o filhote crescer de verdade com o tempo de mundo.
- `tests/dragon-initializer.test.js`: quatro testes novos — nascido entra como hatchling; ovo, comando e legado continuam adultos; a etapa cresce e nunca rebaixa; dragão sem marca de nascimento não muda de etapa.

## 5. O que ainda não está comprovado

- Testar montaria dentro do Minecraft Bedrock real, inclusive Android e toque.
- Confirmar em jogo que o `input_ground_controlled` deixa o jogador conduzir de fato; o voo controlado continua fora do escopo (depende de impulso por script).
- Ver se o `minecraft:behavior.random_fly` atrapalha a condução enquanto há montaria; só o teste no jogo responde.
- Confirmar a causa do evento `entitySpawn` na versão instalada (a regra depende de `Born`); em versões antigas a etapa cai no ramo de invocação.
- Confirmar que a escala visual cresce com a etapa ou se é preciso um componente de idade escalonada.
- Confirmar persistência do proprietário após sair/entrar no mundo.
- Testar multiplayer e bloqueio de interação por jogador que não é proprietário.
- Confirmar que a sela não é consumida quando o jogo rejeita a montaria.

## 6. Decisões do proprietário que não devem ser alteradas sem autorização

- 15 espécies oficiais; Dragão Cósmico removido; Ácido e Radioativo incluídos.
- Alimento favorito: +20 confiança; alimento aceito: +10; máximo: 100.
- Alimento universal: domesticação imediata, somente Criativo, sem receita de sobrevivência.
- Sela vanilla como montaria padrão.
- Dragão de Lava permanentemente não montável.
- Não perder sela quando a montaria falhar.
- Não alterar poderes, pontuação ou comportamento natural como efeito colateral desta tarefa.

## 7. Fontes técnicas

- Execução restrita: https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/execution-privilege?view=minecraft-bedrock-stable
- Guia `system.run`: https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/system-run-guide?view=minecraft-bedrock-stable
- `EntityRideableComponent`: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityrideablecomponent?view=minecraft-bedrock-stable
- `Player.getGameMode`: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player?view=minecraft-bedrock-stable
- `GameMode`: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/gamemode?view=minecraft-bedrock-stable

## 8. Próxima sequência

1. ~~Executar testes e build~~ — feito em 2026-12-13: 278/278 com o build aplicado.
2. ~~Inspecionar `minecraft:rideable`, assentos e controle~~ — feito: 14 espécies com um assento e controle; faltava `input_ground_controlled`, agora presente.
3. ~~Corrigir a integração de idade/ciclo de vida~~ — feito: etapa vem do surgimento e cresce pela idade.
4. Gerar pacote e validar no Bedrock Android — o pacote é gerado; falta o teste no jogo.
5. Atualizar este documento com resultados reais e abrir/atualizar PR — documento atualizado; o commit precisa de credencial de escrita do GitHub.
6. Só após autorização explícita, considerar merge na `main`.
7. Próximo marco: condução real da montaria (impulso por script a partir do input do jogador) e escala/aparência por etapa de vida.

---

## 9. Registro de sessões

### Sessão inicial — GPT

- **Branch:** `interacao`; **base:** `feature/dragon-domestication-system`.
- **Implementado:** correções no controlador, centralização da sela, injeção de `system` e ampliação dos testes.
- **Motivo:** evitar mutações em before-event, corrigir a chamada de montaria, preservar itens no Criativo e evitar listeners duplicados.
- **Testes:** GitHub Actions #752 concluído com sucesso. Build do Behavior Pack, verificações de sintaxe, `npm test` e quatro simulações passaram. Isso valida o código automatizado, não o comportamento dentro do Minecraft.
- **Pendente:** revisar JSON rideable, estágio adulto real e teste no Minecraft.
- **Orientação ao Claude:** revise os commits desta branch. Não reintroduza `dragon.addRider`, mutações no before-event, comparação `"creative"` ou segundo listener. Ao terminar, atualize este mesmo arquivo com sua análise, alterações e testes.

### 2026-12-13 — Spark

- **Branch:** `interacao`, sobre o topo do PR #7; sem merge e sem tocar na `main`.
- **Arquivos alterados:** `scripts/generate-species-assets.js`, `scripts/validate-species-assets.js`, `src/adapters/bedrock/dragon-initializer.js`, `bedrock/behavior_pack/scripts/main.js`, `tests/dragon-initializer.test.js`, mais as 15 entidades e os assets regenerados pelo build e este documento.
- **Motivo:** a seção 8 mandava executar testes e build, conferir `rideable`/assentos/controle nas 15 espécies e corrigir a idade/ciclo de vida, sem reintroduzir nada do que a seção 3 proíbe.
- **O que mudou:** `input_ground_controlled` nas 14 espécies montáveis; validador cobrando assento e controle e proibindo na Lava; `ds:stage:adult` deixou de ser padrão e passou a vir do surgimento e da idade; `refreshDragonLifeStage` no ciclo de 40 ticks faz o dragão crescer (3 e 10 dias); quatro testes novos.
- **O que foi alternado em relação ao que o GPT deixou:** a regra "adulto só com idade confirmada" foi aplicada com uma exceção explícita — ovo de invocação, comando e dragão pré-existente continuam adultos, porque a fase adulta por omissão só é problema quando é *nascimento*; sem essa exceção, todo dragão invocado viraria filhote por 10 dias. Também discordei do escopo de "controle": `rideable` não faz o jogador conduzir, então acrescentei `input_ground_controlled` como correção mínima, deixando o voo por impulso de script para o próximo marco, em vez de fingir que a montaria está completa.
- **Testes executados:** `npm test` antes do build dá 269/274 (as 5 falhas são de asset gerado, iguais na `main`); depois de `npm run build:bedrock` dá 278/278 e a validação estrutural aprova as 15 espécies. `node scripts/package-bedrock-addon.js` gera `dist/Dragon-Survival-Prototype.mcaddon` (271 KB, 14 entidades com `input_ground_controlled`).
- **Resultado:** código, testes, validador e pacote consistentes na branch. Nada disso é teste de jogo.
- **Riscos:** a regra depende do valor `Born` no evento `entitySpawn`; se a versão não entregar a causa, o dragão nasce adulto como antes. `random_fly` pode brigar com a condução. A escala visual não acompanha a etapa por enquanto.
- **Próxima tarefa:** teste no Bedrock Android (montar, conduzir, filhote crescer e virar adulto, sela preservada quando a montaria falha) e depois o impulso por script para o voo.
