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


## 10. Protocolo para novas IAs e agentes

Este caderno é um ponto de entrada para qualquer agente de IA que venha a colaborar no Adon — por exemplo GPT/ChatGPT, Claude, Spark ou agentes futuros. Os nomes são identificadores de colaboração, não uma garantia de identidade técnica: cada agente deve registrar o nome pelo qual se identifica e, quando disponível, a ferramenta/ambiente utilizado.

### 10.1 Entrada de um novo agente

Antes de propor ou alterar código, o agente deve:

1. Ler este caderno e o README/instruções técnicas relevantes.
2. Conferir a branch atual, os últimos commits, PRs abertos e o estado da CI.
3. Identificar se tem acesso somente de leitura ou também de escrita. Nunca presumir permissões.
4. Verificar se outro agente já está trabalhando nos mesmos arquivos ou na mesma tarefa.
5. Resumir o que entendeu, apontar dúvidas reais e propor um plano pequeno antes de mudanças amplas.
6. Respeitar as decisões do proprietário e as regras de segurança deste documento.

### 10.2 Regras de colaboração e isolamento

- Cada agente deve trabalhar preferencialmente em uma branch própria, criada a partir da branch de integração indicada pelo proprietário. Não trabalhar diretamente na `main`.
- O nome da branch deve identificar a tarefa ou agente, sem sobrescrever branches existentes.
- Não fazer force-push, apagar branches, fechar PRs, reescrever histórico ou mesclar PR sem autorização expressa do proprietário.
- Antes de editar um arquivo, buscar a versão mais recente no GitHub. Se outro agente tiver atualizado o arquivo, reconciliar as mudanças em vez de substituir o conteúdo.
- Não duplicar sistemas, eventos, listeners, componentes ou arquivos sem justificar a necessidade.
- Não introduzir dependências, APIs experimentais, recursos experimentais do Minecraft ou requisitos de plataforma sem explicar compatibilidade e impacto.
- Não incluir tokens, chaves, senhas, dados pessoais ou credenciais em código, commits, issues, logs ou neste caderno.
- Um agente não deve declarar que outro agente executou uma ação sem evidência verificável no histórico do GitHub.
- Acesso ao repositório é controlado pelas permissões reais do GitHub; este documento não concede acesso nem autoriza ações.

### 10.3 Como dividir o trabalho

O proprietário define prioridades e aprova decisões de produto. Os agentes podem assumir funções diferentes conforme suas capacidades:

- **Implementação:** desenvolver uma tarefa delimitada, adicionar testes e registrar arquivos alterados.
- **Revisão independente:** verificar código e commits de outro agente, procurando regressões, incompatibilidades e riscos; não reescrever automaticamente o trabalho revisado.
- **Arquitetura:** avaliar integração entre sistemas, APIs do Bedrock, desempenho, compatibilidade e manutenção.
- **Testes e validação:** executar build, testes unitários, simulações e validações de assets; distinguir rigorosamente essas evidências do teste dentro do jogo.
- **Documentação:** manter decisões, instruções de reprodução, limitações conhecidas e histórico útil.

Um agente pode acumular funções, mas deve declarar qual papel exerceu na sessão.

### 10.4 Formato obrigatório de relatório

Ao terminar, cada agente deve registrar:

- **Data e identificação do agente:**
- **Ambiente/ferramenta e permissões conhecidas:**
- **Branch de origem e branch de trabalho:**
- **Objetivo solicitado:**
- **Diagnóstico antes das mudanças:**
- **Arquivos alterados e resumo por arquivo:**
- **Decisões tomadas e justificativas:**
- **Testes executados e comandos usados:**
- **Resultados verificáveis:** build, testes, CI, pacote e links/IDs quando disponíveis.
- **Não testado / limitações / riscos:**
- **Possíveis conflitos ou dependências de outros agentes:**
- **Próxima ação recomendada:**
- **Estado:** proposta, implementado, testado automaticamente, testado no Minecraft, pendente ou rejeitado.

Não registrar “concluído” quando só existe uma proposta. Não registrar “testado no Minecraft” sem confirmação de uma sessão real de jogo.

### 10.5 Revisão entre agentes

- O agente revisor deve verificar o diff real, não apenas confiar no relatório do autor.
- Divergências devem ser registradas como observações com evidência, impacto e proposta de solução.
- Se dois agentes propuserem soluções incompatíveis, não escolher silenciosamente: apresentar as alternativas e seus efeitos para decisão do proprietário.
- O autor pode responder às observações no mesmo caderno ou no PR, mantendo o histórico.
- A aprovação automatizada da CI não substitui revisão funcional nem teste no dispositivo.

## 11. Encerramento do caderno e preservação do conhecimento

Este caderno é temporário e serve apenas à coordenação durante o desenvolvimento. **Ele não deve ser incluído no pacote final do add-on nem tratado como conteúdo necessário ao funcionamento do Minecraft.** O código e os assets do Behavior Pack/Resource Pack devem permanecer separados da documentação de colaboração.

Quando o proprietário declarar o projeto pronto:

1. Fazer uma revisão final do caderno e identificar decisões permanentes, instruções de manutenção, limitações relevantes e histórico que ainda tenha valor.
2. Transferir as decisões permanentes para documentos definitivos e enxutos, por exemplo README, documentação de arquitetura, catálogo de espécies, guia de desenvolvimento e notas da versão final.
3. Se o proprietário desejar manter o histórico das IAs, movê-lo para uma seção de arquivo no GitHub, por exemplo `docs/arquivo-interacao/`, ou para outra seção/repositório que ele criar.
4. Conferir que o pacote final não contém o caderno nem arquivos de coordenação desnecessários.
5. Somente depois da migração, revisão dos links e autorização expressa do proprietário, apagar `docs/INTERACAO.md` da branch de desenvolvimento.

**Regra essencial:** apagar o caderno não significa apagar decisões importantes. O conhecimento necessário para continuar mantendo o Adon deve estar nos documentos definitivos e nos próprios testes/códigos. A limpeza final é uma decisão do proprietário, não uma ação automática de qualquer IA.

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

### 2026-12-14 — Manus

- **Ambiente/ferramenta e permissões:** sandbox Manus com GitHub CLI autenticado; permissão de leitura e escrita no repositório. Nenhum merge ou alteração na `main`.
- **Branch de origem e trabalho:** `interacao` → `manus/wind-rear-membrane-rotation`.
- **Objetivo:** retomar a tarefa de dar rotação independente às membranas traseiras do Dragão de Vento.
- **Diagnóstico:** a geometria já criava `wing_membrane_rear_left/right` como filhas de `wing_rear_left/right`, mas o gerador só animava a asa e a ponta; as membranas dependiam apenas da rotação herdada.
- **Arquivos alterados:** `scripts/generate-species-assets.js` passou a gerar rotações próprias para as membranas em `idle` (±2°), `walk` (±4°) e `fly` (onda senoidal de amplitude 4°, frequência 14 e fase 0.55); `scripts/validate-species-assets.js` agora exige que as duas membranas traseiras apareçam nas animações; `tests/species-bedrock-assets.test.js` verifica presença, espelhamento e expressão de voo.
- **Decisão:** preservar a hierarquia pai/filho e usar amplitudes menores que as da asa principal, para obter uma flexão independente sem substituir a batida da asa.
- **Testes executados:** `npm run build:bedrock`, `npm test` e `node scripts/package-bedrock-addon.js`.
- **Resultados verificáveis:** build e validação estrutural aprovados; **279/279 testes passando**; pacote gerado localmente como `dist/Dragon-Survival-Prototype.mcaddon` durante a validação. Os artefatos gerados não foram incluídos no commit porque o repositório os produz no CI/build.
- **Não testado / limitações:** não foi testado dentro do Minecraft Bedrock; a soma de rotações pai/filho e a aparência das membranas precisam de validação visual no jogo.
- **Próxima ação:** revisar o diff, abrir/atualizar PR da branch de trabalho e testar o pacote no Bedrock, sem mesclar automaticamente.
- **Estado:** implementado e testado automaticamente; teste no Minecraft pendente.
