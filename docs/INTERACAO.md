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

## 4. Alterações feitas nesta sessão

- `src/adapters/bedrock/dragon-domestication.js`: before-event apenas cancela e agenda com `system.run`; revalida item; compara Criativo com `"Creative"`; preserva domesticação progressiva e alimento universal; monta via `minecraft:rideable`; consome sela apenas após confirmação e usa `ejectRider` em rollback; mensagens explicam recusas.
- `src/adapters/bedrock/saddle-mount.js`: remove listener duplicado e mantém constantes/validação.
- `bedrock/behavior_pack/scripts/main.js`: injeta `system` no controlador.
- `tests/dragon-domestication.test.js`: adiciona testes simulados de execução agendada, alimento universal, Criativo, confiança, montaria, falha de `addRider`, Lava e elegibilidade.

## 5. O que ainda não está comprovado

- Executar `npm test` e `npm run build:bedrock` nesta branch.
- Testar montaria dentro do Minecraft Bedrock real, inclusive Android e toque.
- Confirmar `minecraft:rideable`, assentos e controle em todas as entidades dragão.
- Integrar idade/ciclo de vida à tag `ds:stage:adult`.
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

1. Executar testes e build; corrigir falhas sem enfraquecer as regras.
2. Inspecionar JSON das 15 espécies para `minecraft:rideable`, assentos e controle.
3. Corrigir a integração de idade/ciclo de vida.
4. Gerar pacote e validar no Bedrock Android.
5. Atualizar este documento com resultados reais e abrir/atualizar PR.
6. Só após autorização explícita, considerar merge na `main`.

---

## 9. Registro de sessões

### Sessão inicial — GPT

- **Branch:** `interacao`; **base:** `feature/dragon-domestication-system`.
- **Implementado:** correções no controlador, centralização da sela, injeção de `system` e ampliação dos testes.
- **Motivo:** evitar mutações em before-event, corrigir a chamada de montaria, preservar itens no Criativo e evitar listeners duplicados.
- **Testes:** GitHub Actions #752 concluído com sucesso. Build do Behavior Pack, verificações de sintaxe, `npm test` e quatro simulações passaram. Isso valida o código automatizado, não o comportamento dentro do Minecraft.
- **Pendente:** revisar JSON rideable, estágio adulto real e teste no Minecraft.
- **Orientação ao Claude:** revise os commits desta branch. Não reintroduza `dragon.addRider`, mutações no before-event, comparação `"creative"` ou segundo listener. Ao terminar, atualize este mesmo arquivo com sua análise, alterações e testes.
