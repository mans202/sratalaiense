# New Game — Estado de releases e ponto de retoma

Atualizado: 5 de dezembro de 2026, 22:49 UTC  
Main após consolidação documental: `6a024708d9d9ff3435080c20948d33c468c2fde4`  
Branch de implementação atual: `feat/v071-match-sheet-lock-archive-implementation`

Fonte de continuidade: `PROJECT_CONTEXT.md`, `roadmap-new-game-clube.md` e planos individuais em `docs/plans/`.

## Consolidação documental concluída

- PR #234: https://github.com/mans202/sratalaiense/pull/234 — **merged**.
- Commit em main: `6a024708d9d9ff3435080c20948d33c468c2fde4`.
- Diff da PR: 9 ficheiros, exclusivamente documentação em `docs/`; sem alterações de código, schema, migrações ou dados.
- Preview Vercel da PR: deployment READY; check Vercel success.
- Documentos disponíveis em main:
  - `docs/PROJECT_CONTEXT.md`
  - `docs/RELEASE_STATUS.md`
  - `docs/roadmap-new-game-clube.md`
  - `docs/plans/closeout/00-baseline/plan.md`
  - `docs/plans/v069/plan.md`
  - `docs/plans/v070/plan.md`
  - `docs/plans/v071/plan.md`
  - `docs/plans/v072/plan.md`
  - `docs/plans/v073/plan.md`
  - `docs/plans/v100/plan.md`

## Estado publicado confirmado

### v0.70 — Competições e jornadas

- PR: https://github.com/mans202/sratalaiense/pull/232
- Commit em produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`
- Deployment: https://vercel.com/whwai/sratalaiense/9xE5ASbnES7Pfy3VoKhZqaRbGjtA
- URL canónica verificada: https://www.newgameacademy.app/
- Migração: `20261205140000_v070_round_scheduled_at`.
- Backup cifrado e ensaio de restauro: workflow run #47564799515; artifact #15951209531; referência `sra-pg-encrypted-47564799515`.
- Workflow de migração: run #47565978099, job #145817697839.
- Produção: deployment READY; apex redireciona para www; www HTTP 200 e HTML com deployment ID esperado.

## Releases anteriores — resumo

- v0.53–v0.67: estratégia/pós-jogo, dashboards, permissões, isolamento multi-clube e experiência familiar; produção reportada no histórico do projeto.
- v0.68: integração macro/meso/micro; PR #229, commit `4a8fcb98fad362f14e343e3eec1275ac010914ef`; CI #47506297457 / #47506273400; deployment de Preview anteriormente registado. Confirmar alias de produção se necessário antes de afirmar prova atual.
- v0.69: alterações técnicas presentes em main por inspeção estática em 5/12/2026; regressão automatizada ainda por confirmar. Ver `plans/v069/plan.md`.
- v0.70: produção verificada acima.

## Trabalho em curso — v0.71

- Branch: `feat/v071-match-sheet-lock-archive-implementation`, baseada no main após PR documental #234.
- PR funcional ainda não criada; código em implementação.
- Plano: `docs/plans/v071/plan.md`.
- Implementado nesta branch: campos Prisma `sheetStatus` / `archivedAt`; migração aditiva e triggers de proteção DB; ações API de fecho/reabertura/arquivo/recuperação com motivo e auditoria; filtro de arquivo nas listagens; UI de estado e arquivo; remoção das opções operacionais Adiado/Cancelado; testes unitários, integração PostgreSQL sintético e E2E.
- CI workflow atualizado para incluir E2E v0.71 nos três viewports.
- Ainda por executar: CI completo, revisão de diff, Preview funcional, migração sintética com amostras históricas, gates de backup/restore/rollback e produção.
- Próximo passo: validar diff e executar CI através de PR; corrigir qualquer falha antes de considerar merge.
- Não executar migração nem deploy de produção até os gates estarem comprovados.

## Próximas releases — planos individuais existentes

| Release | Plano | Dependência/estado |
|---|---|---|
| Baseline | `plans/closeout/00-baseline/plan.md` | Reconciliação contínua; auditoria global não declarada concluída |
| v0.69 | `plans/v069/plan.md` | Código presente; regressão a confirmar |
| v0.70 | `plans/v070/plan.md` | Produção |
| v0.71 | `plans/v071/plan.md` | Em implementação; ficha aberta/fechada e arquivo lógico |
| v0.72 | `plans/v072/plan.md` | Após v0.71; nome completo + nome de utilização |
| v0.73 | `plans/v073/plan.md` | Exige fonte SCP original |
| v1.0 | `plans/v100/plan.md` | Consolidação após releases anteriores |

## Auditoria técnica direcionada ainda a validar

- Planeamento: a página atualiza ciclos após criar/associar treinos; API devolve total real e lista limitada aos 50 mais recentes. Validar com mais de 50.
- Navegação: permissões efetivas do clube devem filtrar áreas.
- Retenção documental: confirmar transação DB antes de eliminar Blob e comportamento de retry.
- A revisão inicial foi estática e direcionada, não uma auditoria integral nem pentest.

## Registo obrigatório ao publicar cada release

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

Ao retomar numa nova conversa, ler este ficheiro e `PROJECT_CONTEXT.md`, confirmar o estado live do GitHub/Vercel e só depois avançar. Não pedir ao responsável que repita decisões já registadas. Se o estado live divergir do ledger, corrigir o ledger antes de implementar.
