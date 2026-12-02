# v0.59 — Consolidação funcional e auditoria de segurança

## Base
- Branch de trabalho: `feat/v059-consolidation-audit`
- Base: `main` @ `cf65ad67d2168b792e6f17f952ef6d40688d121a` (v0.58)
- Produção e base de dados de produção não são alteradas nesta fase.
- Domínio de produção permanece `newgameacademy.app`.

## Objetivo
Consolidar as entregas v0.53–v0.58 sem duplicar modelos ou fontes de verdade; corrigir regressões de autorização e validar as integrações entre estratégia, convocatórias, pós-jogo, estatísticas, avaliações, dashboards, competições, adversários e recintos.

## Auditoria inicial

### Evidência positiva
- A CI da base `main` passou em 2 de dezembro de 2026: Prisma validate, testes unitários, integração, TypeScript, build e E2E focado desktop/tablet/mobile.
- A base de dados de testes isolada aplica as migrações até v0.58.
- Existem testes E2E dedicados a estratégia v0.53, estatísticas v0.54, atletas/avaliações v0.55, dashboard v0.56 e competições/recintos v0.58.
- Os endpoints de dashboard, jogos, estatísticas e atletas aplicam escopo de clube/equipa no servidor.

### Defeito confirmado e corrigido nesta branch
- Em `GET /api/evaluations`, um treinador podia consultar avaliações de outra equipa do mesmo clube que tivesse criado anteriormente, quando o atleta também estava associado a uma equipa do treinador.
- Em `GET /api/athlete-history`, a validação inicial do treinador estava limitada a pelo menos uma equipa atribuída, mas a resposta podia incluir avaliações e nomes de outros escalões do mesmo clube. O histórico de jogos também tem de ficar limitado às equipas atribuídas.
- Correção: o treinador só pode consultar atletas atualmente associados a uma equipa que lhe esteja atribuída; avaliações, histórico, estatísticas e lista de escalões são limitados às equipas atribuídas. Mantém-se a regra de ver rascunhos próprios e avaliações publicadas da equipa autorizada.
- Teste E2E de regressão: atleta sintético com associação a duas equipas do mesmo clube, treinador atribuído apenas à primeira e rascunho criado por esse treinador na segunda. Os endpoints de avaliações e histórico não podem devolver esse rascunho nem revelar a equipa não atribuída.
- Também foi identificado que o endpoint genérico permitia reabrir um jogo concluído sem registos individuais. A transição foi bloqueada; a reabertura exige um fluxo específico e auditável. O teste usa um jogo sintético concluído sem linhas de participação.
- O fixture é executado apenas na base de dados E2E isolada e nunca altera dados reais.

## Itens de auditoria ainda em curso
1. Confirmar que todas as rotas de avaliações, atletas e dashboard respeitam o mesmo escopo de equipa para treinadores.
2. Rever consistência entre estratégia planeada, convocados, titulares, suplentes e estatísticas efetivas.
3. Confirmar que jogos não concluídos não contaminam estatísticas e dashboards.
4. Validar ligação competição → jornada → jogo → recinto e isolamento por clube/adversário.
5. Definir e validar, se necessário, um fluxo específico e auditável para reabrir jogos concluídos; a atualização genérica já bloqueia essa transição.
6. Rever permissões configuráveis e negações explícitas (deny overrides).
7. Rever fluxos mobile/tablet/desktop e acessibilidade nos percursos principais.
8. Inspecionar PRs antigas em Draft da v0.54 (#185 e #189) e confirmar se são trabalho já integrado ou alterações ainda pendentes; não integrar branches antigas sem comparação com a main.

## Critérios de saída
- Testes unitários e de integração verdes.
- TypeScript e build verdes.
- E2E de autorização entre clubes e escalões, incluindo o caso de autoria histórica, verde.
- E2E dos fluxos v0.53–v0.58 sem regressões.
- Sem alterações destrutivas nem migrações desnecessárias.
- Preview validado antes de merge.
- Se surgir migração necessária: backup iniciado em `main`, rehearsal numa cópia isolada, verificação de integridade e aprovação do ambiente protegido `production-db`.
- Deploy apenas depois de CI e validação de Preview; domínio inalterado.

## Histórico desta execução
- Correção inicial do escopo de avaliações implementada na branch `feat/v059-consolidation-audit`.
- CI deve executar o novo cenário E2E com `SRA_EVALUATION_SCOPE_E2E=true` e `SRA_MULTICLUB_ENABLED=true`.
