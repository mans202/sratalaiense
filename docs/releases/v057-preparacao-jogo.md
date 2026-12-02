# v0.57 — Preparação de Jogo e Estratégia

## Estado
- Branch: `feat/v057-game-preparation-strategy`
- Base: `main` @ `d4824d90d4d346ea29e5911cf3f7a99f853ed634` (v0.56 publicada)
- Objetivo: evoluir a preparação tática e fechar a ligação entre plano, convocatória, execução e análise pós-jogo.
- Esta release não deve duplicar a biblioteca de modelos (v0.52), a estratégia inicial por partida (v0.53), o ciclo de avaliações/convocatórias (v0.55) ou o dashboard por escalão (v0.56).

## Auditoria inicial da main

### Já implementado
- Biblioteca de modelos por clube com seis princípios: organização ofensiva, transição defensiva, organização defensiva, transição ofensiva, bolas paradas ofensivas e bolas paradas defensivas.
- Estratégia por partida em `Match.strategy` (JSON): modelo associado, sistema tático, notas, seis princípios, convocados, titulares, posicionamentos e desenhos.
- Quadro tático com movimentação de atletas e desenho de setas.
- Validação server-side de clube, atleta ativo, associação de origem e convocatória inter-escalões.
- Notificações aos encarregados na primeira convocatória do atleta.
- Registo de minutos, golos, autogolos, assistências, titularidade e classificação por atleta; relatório coletivo reservado à equipa técnica.
- Dashboard v0.56 com resultados e contribuições individuais.

### Lacunas a fechar na v0.57
1. A biblioteca aceita um objeto `drawing` por princípio, mas a importação atual para a estratégia só copia descrição e pontos de treino; os desenhos do modelo não chegam ao quadro tático.
2. A gravação da estratégia e a atualização dos registos individuais da convocatória são pedidos separados. Uma falha intermédia pode deixar estratégia e convocatória divergentes.
3. `startingAthleteIds` é guardado na estratégia, mas a sincronização com `MatchPlayerStat.starter` não está garantida. Isto pode contaminar estatísticas de titularidades.
4. A interface de preparação não apresenta um fluxo integrado e inequívoco para distinguir convocados, titulares e suplentes, nem valida a coerência completa entre convocatória, posições e estatísticas já registadas.
5. O relatório pós-jogo usa campos de texto livres. É necessário ligar os seis princípios preparados à avaliação do que aconteceu no jogo, sem substituir nem apagar o relatório histórico.
6. É necessário confirmar que a notificação é idempotente, atualizada quando uma convocatória muda e nunca duplicada em retries.

## Âmbito funcional

### A. Modelo de jogo e biblioteca tática
- Manter os seis princípios e os modelos por clube/época.
- Permitir reutilizar descrição, pontos de treino e desenho de cada princípio na preparação da partida.
- Importar os desenhos para a estratégia sem sobrescrever alterações manuais já feitas, salvo ação explícita do utilizador.
- Distinguir conteúdo de referência do modelo e conteúdo adaptado à partida.

### B. Preparação da partida
- Melhorar o quadro tático para desktop, tablet e mobile.
- Preparar sistema tático, posicionamento, movimentos, setas e notas por princípio.
- Distinguir convocados, titulares e suplentes; titulares nunca podem exceder o formato da competição (F11/F7/F5) e têm de pertencer à convocatória.
- Preservar atletas convocados de outros escalões do mesmo clube e a equipa de origem histórica.
- Guardar estratégia e convocatória de forma consistente, idealmente numa única operação transacional.
- Manter permissões server-side e isolamento por clube/equipa.

### C. Comunicação
- Garantir notificações idempotentes aos encarregados quando a convocatória é publicada/alterada.
- Não enviar duplicados por reenvios, retries ou gravações repetidas.
- Não expor a estratégia interna ou notas técnicas a perfis que não devam consultá-las.

### D. Ligação ao pós-jogo
- Associar a análise pós-jogo aos seis princípios planeados, permitindo registar execução, pontos fortes, desvios e correções para o treino seguinte.
- Preservar relatório coletivo e estatísticas já existentes.
- Garantir coerência entre titulares planeados e titularidade efetiva; alterações reais durante o jogo prevalecem no registo pós-jogo.
- Preservar minutos, golos, autogolos, assistências, avaliações e histórico.
- Não contar convocatória como participação efetiva.

## Critérios de aceitação
- Os seis princípios são apresentados e editáveis na preparação de cada jogo.
- Os desenhos de cada princípio podem ser importados para o quadro tático e adaptados sem alterar o modelo original.
- Convocados, titulares e suplentes são consistentes entre estratégia, `MatchPlayerStat` e relatório.
- A gravação não deixa estratégia e convocatória parcialmente atualizadas.
- Titulares respeitam o formato de jogo e pertencem à convocatória.
- Um treinador só prepara jogos das equipas que lhe estão atribuídas; convocatórias inter-escalões respeitam as regras v0.55 e nunca concedem acesso geral ao atleta.
- Encarregados recebem apenas notificações adequadas e sem duplicados; continuam a ver apenas informação publicada e do seu atleta.
- A análise pós-jogo permite comparar os seis princípios planeados com a execução.
- Minutos, golos, autogolos, assistências, titularidade e resultados históricos não são perdidos nem duplicados.
- Testes de autorização, isolamento multi-clube, regressão, integração, E2E desktop/tablet/mobile e WCAG 2.2 AA passam.

## Estratégia de implementação e release
1. Fechar auditoria de rotas, permissões, notificações, estatísticas e testes existentes.
2. Implementar primeiro as correções sem alteração de schema sempre que possível.
3. Se uma alteração de schema for indispensável, documentar SQL, avaliar compatibilidade e preparar rehearsal apenas na base de dados Preview isolada.
4. Executar testes locais/static/typecheck/build antes de consumir GitHub Actions.
5. Executar CI de forma controlada, sem retries inúteis.
6. Validar Preview com perfis SUPER_ADMIN, CLUB_MANAGER, COORDINATOR, COACH e GUARDIAN, incluindo isolamento entre clubes e escalões.
7. Antes da produção: backup verificável, restore rehearsal, plano de rollback, confirmação de migrações e smoke tests.
8. Publicar apenas após os gates de segurança e validação; confirmar deployment READY e domínio de produção inalterado.

## Restrições
- Não alterar o domínio `newgameacademy.app`.
- Não executar testes mutáveis em produção.
- Não apagar nem reescrever histórico de jogos, avaliações, convocatórias ou estatísticas.
- Minimizar consumo de GitHub Actions.

## Implementação v0.57 — atualização de 02/12/2026

- Importação explícita dos desenhos compatíveis da biblioteca de modelos para o quadro tático, sem alterar o modelo original nem apagar desenhos existentes.
- Limites de titulares validados no servidor de acordo com o formato da competição (F11/F7/F5).
- Gravação da estratégia e sincronização de convocados/titulares com `MatchPlayerStat` numa única transação; os campos de participação e estatística já existentes são preservados.
- Notificações aos encarregados mantêm chaves idempotentes e são criadas após a transação quando surge uma nova convocatória.
- API e interface de treinadores limitadas aos escalões atribuídos; a origem de atletas convocados de outro escalão é validada também no servidor.
- Relatório pós-jogo passa a permitir avaliar cada um dos seis princípios (executado, parcial, não executado ou por avaliar), com pontos fortes, desvios e correções para o treino seguinte. O texto histórico do relatório mantém-se.
- Testes unitários para a política de escalões e E2E para a gravação integrada atualizados.

Estado desta atualização: CI focado em execução; Preview da última revisão em build. Ainda não autorizado/realizado merge, migração ou deploy de produção.
