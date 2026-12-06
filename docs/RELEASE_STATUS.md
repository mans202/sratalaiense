# New Game — Estado de releases e ponto de retoma

Atualizado: 6 de dezembro de 2026, 11:40 UTC  
Main de referência: `aee745d2bd72a0d466daf361274b5996a4004724`  
Branch de trabalho seguinte: `feat/v072-athlete-full-and-display-name`

Fonte de continuidade: `PROJECT_CONTEXT.md`, `roadmap-new-game-clube.md` e planos individuais em `docs/plans/`.

## v0.71 — ficha de jogo aberta/fechada e arquivo lógico

<badge>Implementada e publicada em produção</badge>

- PR #235: https://github.com/mans202/sratalaiense/pull/235 — merged.
- Merge commit: `aee745d2bd72a0d466daf361274b5996a4004724`.
- CI pós-merge: run #47643233686 — SUCCESS; job `verify` SUCCESS.
- CI incluiu Prisma validate, migração sintética, testes unitários, integração PostgreSQL, TypeScript, build, E2E desktop/tablet/mobile, regressões de autorização e testes reais da API de ciclo de vida.
- Gates de produção: workflow #47641756265 — SUCCESS; backup cifrado, restauro PostgreSQL 17 isolado, ensaio da migração e migração protegida em produção concluídos.
- Backup pré-migração: artifact #15984845302; SHA256 `2ddec563bd5ef3343dd7b6667c46f2b94f67fe92ae00d893d98ed137b6f6717d`.
- Evidência de migração: artifact #15984810568.
- Deployment Vercel: https://vercel.com/whwai/sratalaiense/DAnehUY2JmDYGm7PBcq7y9j8X86A — READY, target production, commit exato acima.
- Alias `www.newgameacademy.app`: HTTP 200; HTML contém deployment ID `dpl_DAnehUY2JmDYGm7PBcq7y9j8X86A`.
- Alias `newgameacademy.app`: HTTP 308 para `www.newgameacademy.app`.
- Smoke test `/jogos`: HTTP 200 e HTML da v0.71 servido pelo deployment esperado.
- Smoke test anónimo `/api/matches`: HTTP 403 (Acesso negado), conforme esperado sem sessão.
- A migração v0.71 não foi repetida durante a publicação manual do deployment.
- A publicação foi iniciada diretamente pelo Vercel porque a integração Git não tinha criado deployment após o merge. Projeto continua ligado a `mans202/sratalaiense`.

## v0.70 — Competições e jornadas

- PR #232: https://github.com/mans202/sratalaiense/pull/232.
- Commit em produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`.
- Deployment anterior substituído pela v0.71.
- Migração `20261205140000_v070_round_scheduled_at` aplicada; backup/restauro e verificação registados no histórico.

## Releases anteriores

- v0.53–v0.67: estratégia/pós-jogo, dashboards, permissões, isolamento multi-clube e experiência familiar.
- v0.68: PR #229, commit `4a8fcb98fad362f14e343e3eec1275ac010914ef`.
- v0.69: alterações técnicas em produção no commit `e1b6a50b0b8b5943b4265772dd339ce58a708403`; regressões históricas da auditoria dirigida devem continuar assinaladas até validação explícita.
- v0.66: PR #227, commit `5c680117d28d7ebdf3c90b37626aedfbfd06b860`.
- v0.67: PR #228, commit `f1156149af82fcb7e5f6767e35fd63f7d65590d1`.

## v0.72 — Identificação do atleta

- Plano existente: `docs/plans/v072/plan.md`.
- Branch: `feat/v072-athlete-full-and-display-name`.
- Base: commit de produção v0.71 `aee745d2bd72a0d466daf361274b5996a4004724`.
- Objetivo: separar nome oficial (`fullName`) e nome de utilização (`displayName`).
- Compatibilidade: manter `Athlete.name` como alias de apresentação legado (`displayName || fullName`); writes legados apenas em `name` atualizam `fullName` e limpam `displayName`. Não perder os valores existentes.
- Migração aditiva com backfill `fullName = name`; `displayName` inicialmente vazio/null.
- Fallback visual: `displayName || fullName`; documentos oficiais usam sempre `fullName`.
- Pendentes: inventário completo de usos, implementação API/UI/PDF/notificações, migração e testes com dados sintéticos, CI, Preview, backup/restore rehearsal, migração protegida e produção.
- Não iniciar migração de produção antes de todos os gates.

## v0.73 — Metodologia SCP

- Plano: `docs/plans/v073/plan.md`.
- Bloqueado até obter e analisar a fonte/metodologia SCP original.
- Não inferir nem inventar requisitos.

## v1.0 — Consolidação

- Plano: `docs/plans/v100/plan.md`.
- Auditoria final de segurança, permissões, isolamento multi-clube, funcionalidades por perfil, planeamento, competições/jogos, avaliações, documentos, UX/UI, acessibilidade, testes, desempenho e estabilidade.
- A auditoria dirigida anterior não equivale a auditoria integral ou pentest; confirmar e fechar cada achado com evidência.

## Documentação central

- `docs/PROJECT_CONTEXT.md`
- `docs/RELEASE_STATUS.md`
- `docs/roadmap-new-game-clube.md`
- `docs/plans/v069/plan.md`
- `docs/plans/v070/plan.md`
- `docs/plans/v071/plan.md`
- `docs/plans/v072/plan.md`
- `docs/plans/v073/plan.md`
- `docs/plans/v100/plan.md`

## Registo obrigatório por release

Branch/PR, commit, CI e resultados, migração, backup/restore, deployment READY, domínios, smoke tests, rollback e pendências. Não declarar qualquer gate concluído sem evidência.

## Ponto de retoma

v0.71 está publicada e verificada. Continuar v0.72 na branch indicada, ler o plano e comparar todos os usos atuais de nomes antes de alterar schema/API/UI. Não repetir a migração v0.71.