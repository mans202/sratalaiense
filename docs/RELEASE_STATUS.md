# New Game — Estado de releases e ponto de retoma

Atualizado: 5 de dezembro de 2026, 22:33 UTC  
Fonte complementar: `PROJECT_CONTEXT.md`, `roadmap-new-game-clube.md` e planos individuais em `docs/plans/`.

## Estado publicado confirmado

### v0.70 — Competições e jornadas

- PR: https://github.com/mans202/sratalaiense/pull/232
- Commit em produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`
- Deployment: https://vercel.com/whwai/sratalaiense/9xE5ASbnES7Pfy3VoKhZqaRbGjtA
- URL canónica verificada: https://www.newgameacademy.app/
- Migração: `20261205140000_v070_round_scheduled_at`.
- Backup cifrado e ensaio de restauro: workflow run #47564799515; artifact #15951209531; referência `sra-pg-encrypted-47564799515`.
- Workflow de migração: run #47565978099, job #145817697839.
- Verificação de produção: deployment READY; apex redireciona para www; www devolveu HTTP 200 e HTML com o deployment ID esperado.
- Funcionalidade: menu Competições, jornadas numeradas com data/hora, jogos agrupados por jornada e acesso direto à ficha.

## Releases anteriores — resumo de contexto

- v0.53–v0.67: estratégia/pós-jogo, dashboards, permissões, isolamento multi-clube e experiência familiar; produção reportada em histórico de projeto.
- v0.68: integração macro/meso/micro e associação de treinos; PR #229, commit `4a8fcb98fad362f14e343e3eec1275ac010914ef`; CI #47506297457 / #47506273400; deployment de Preview anteriormente registado. Confirmar alias de produção se necessário antes de afirmar prova atual.
- v0.69: código de correções técnicas está presente em main, conforme inspeção estática de 5/12/2026; regressão automatizada ainda deve ser confirmada. Ver `plans/v069/plan.md`.
- v0.70: estado de produção acima, verificado.

## Trabalho em curso

### v0.71 — ficha de jogo

- Branch de trabalho: `feat/v071-match-sheet-lock-archive`.
- PR ainda não criada.
- Plano: `docs/plans/v071/plan.md`.
- Alterações documentais em curso nesta branch: roadmap, plano v0.69 e este ledger/contexto.
- Implementação funcional ainda não iniciada/confirmada.
- Próximo passo: confirmar os pontos de escrita e leitura do modelo Match, APIs de jogo, convocatórias, estatísticas, relatórios e estratégia; desenhar proteção server-side comum e testes de bypass antes de editar schema/UI.
- Não fazer merge/deploy enquanto não passarem CI, testes de autorização, regressão, E2E e gates de dados/migração aplicáveis.

## Próximas releases planeadas

| Release | Plano | Dependência/estado |
|---|---|---|
| v0.71 | `plans/v071/plan.md` | Em preparação; ficha aberta/fechada e arquivo lógico |
| v0.72 | `plans/v072/plan.md` | Após v0.71; nome completo + nome de utilização |
| v0.73 | `plans/v073/plan.md` | Exige fonte original SCP para análise metodológica fiel |
| v1.0 | `plans/v100/plan.md` | Após releases anteriores e fecho de critérios de estabilidade |

## Auditoria técnica direcionada ainda a validar

- Planeamento: ciclo deve atualizar após criar/associar treinos; API devolve total real e lista limitada aos 50 mais recentes. Validar com mais de 50.
- Navegação: permissões efetivas do clube devem filtrar áreas.
- Retenção documental: confirmar transação DB antes de eliminar Blob e comportamento de retry.
- A revisão inicial foi estática e direcionada, não uma auditoria integral nem pentest. Não apresentar como tal.

## Registo por release — preencher ao publicar

Para cada release, guardar:
- Branch e PR URL/number.
- Commit SHA de merge e SHA de produção.
- CI: run IDs, resultado e contagens de testes.
- Migrações: versão, workflow/job IDs, checksum e resultado.
- Backup: run ID, artifact ID, referência e restore rehearsal.
- Deployment Vercel: deployment ID, estado READY e URL.
- Verificações: domínios, endpoints, smoke tests e limitações.
- Rollback: mecanismo e evidência de prontidão.
- Decisões pendentes e próxima ação exata.

## Ponto de retoma obrigatório

Ao retomar numa nova conversa, começar por verificar este ficheiro e o estado atual do GitHub/Vercel. Não pedir ao responsável que repita decisões já registadas. Se os factos do ledger divergirem do estado live, atualizar o ledger antes de avançar.
