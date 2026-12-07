# Roadmap New Game — Clube

Atualizado: 7 de dezembro de 2026. **Produção: v0.74**
Commit de produção: `710d221c5bc0669b48bf5b3d42b00418951ee1a2`
Domínios oficiais (não alterar): [newgameacademy.app](https://newgameacademy.app/) · [www.newgameacademy.app](https://www.newgameacademy.app/)

## Fonte de continuidade

- [Contexto permanente do projeto](PROJECT_CONTEXT.md) — produto, stack, permissões, segurança, regras de produção e decisões duradouras.
- [Estado das releases e ponto de retoma](RELEASE_STATUS.md) — PRs, SHAs, CI, migrações, backup/restore, deployments e próxima ação.
- [Plano de baseline](plans/closeout/00-baseline/plan.md) — reconciliação do estado real antes de novas fases.
- Cada release tem plano individual em `docs/plans/<release>/plan.md`.

## Estado real das releases

| Release | Âmbito principal | Estado |
|---|---|---|
| v0.53–v0.67 | Estratégia, pós-jogo, dashboards, permissões, isolamento multi-clube e experiência familiar | Produção reportada no histórico |
| v0.68 | Planeamento macro/meso/micro integrado | Produção reportada no histórico |
| v0.69 | Correções de planeamento, navegação por permissões e retenção documental | Alterações presentes no main; regressão a confirmar |
| v0.70 | Competições, jornadas numeradas, horários e jogos agrupados por jornada | **Produção verificada** |
| v0.71 | Ficha aberta/fechada, reabertura auditada e arquivo/recuperação de jogos | Publicada em produção (histórico) |
| v0.72 | Nome completo e nome de utilização do atleta | Publicada em produção (histórico) |
| v0.73 | Metodologia desportiva SCP e lacunas funcionais | Ver RELEASE_STATUS para o âmbito e limitações; não inventar metodologia sem fonte original |
| v0.74 | Consolidação técnica pós-v0.73 | Produção verificada (SHA no cabeçalho) |\n| v1.0 | Auditoria final, segurança, qualidade, recuperação, documentação e handover | Em execução; produção permanece v0.74 |

## Evidência da v0.70

- PR #232: https://github.com/mans202/sratalaiense/pull/232
- Commit de produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`
- Deployment Vercel READY: https://vercel.com/whwai/sratalaiense/9xE5ASbnES7Pfy3VoKhZqaRbGjtA
- URL canónica verificada: https://www.newgameacademy.app/
- Migração `20261205140000_v070_round_scheduled_at` aplicada e verificada; backup cifrado e ensaio de restauro associados ao run #47564799515.
- O domínio apex redireciona para www; ambos preservados.

## Auditoria técnica direcionada — reconciliação

Pontos observados por inspeção estática em 5 de dezembro de 2026; validar por testes antes de os considerar fechados:
- Planeamento: a página atualiza a revisão dos ciclos após criar/associar treinos. A API calcula `trainingCount` real, mas devolve lista limitada aos 50 mais recentes; a UI deve explicitar esse limite.
- Navegação: `app/global-navigation.tsx` filtra áreas pela permissão efetiva do clube.
- Retenção documental: a rota confirma a transação DB antes de eliminar Blob e só limpa a referência após sucesso.
- A auditoria foi direcionada e estática; não foi auditoria integral nem pentest.

## Planos individuais

| Fase | Plano | Estado |
|---|---|---|
| Baseline | [00-baseline/plan.md](plans/closeout/00-baseline/plan.md) | Referência contínua |
| v0.69 | [v069/plan.md](plans/v069/plan.md) | Regressão a confirmar |
| v0.70 | [v070/plan.md](plans/v070/plan.md) | Produção |
| v0.71 | [v071/plan.md](plans/v071/plan.md) | Em preparação |
| v0.72 | [v072/plan.md](plans/v072/plan.md) | Planeado |
| v0.73 | [v073/plan.md](plans/v073/plan.md) | Dependente da fonte SCP |
| v1.0 | [v100/plan.md](plans/v100/plan.md) | Planeado |

## Critérios permanentes de produção

- PR dedicada por release; não acumular âmbitos sem relação.
- CI e testes específicos verdes; revisão do diff e Preview.
- Dados de produção nunca usados para testes destrutivos.
- Alterações Prisma apenas quando necessárias; migração ensaiada numa base Preview isolada.
- Backup de produção cifrado, restore rehearsal e rollback preparados antes de migrações.
- Verificar deployment READY, domínios oficiais e smoke tests relevantes.
- Manter isolamento por clube e equipa no servidor, incluindo pedidos HTTP diretos.
- Não remover nem converter dados históricos sem plano compatível.
- Merge/deploy automáticos ao passar todos os gates, conforme autorização do responsável.
- Se existir dependência externa indispensável, parar apenas essa parte e dar instruções exatas.

## Dependências conhecidas

- A v0.73 depende do documento/modelo SCP original. Não inventar campos, princípios ou metodologia.
- PRs Draft antigas devem ser comparadas com o código atual antes de reaproveitar/fechar.
- Deployment READY não prova sozinho todos os percursos funcionais; registar sempre smoke tests e limitações.

## Missão de fecho v1.0 — 7 de dezembro de 2026

- Produção verificada: v0.74, SHA `710d221c5bc0669b48bf5b3d42b00418951ee1a2`, deployment `dpl_J12r9hPkmsLM8QGz5pTHwuhpq3pY` READY.
- PR #253 integrada: regressões do contrato de permissões de ADMINISTRATIVE.
- PR #254 integrada: audit trail transacional para eliminação de atletas, associações e alterações de utilizadores; CI #47942095617 SUCCESS.
- PR #255 integrada: PDF A4 via Chromium, incluindo imagens e integridade do ficheiro; CI #47944000882 SUCCESS. PR #262 em validação: paginação server-side de utilizadores.
- Backup #47831920608 SUCCESS: dump read-only, AES-256 e restauro isolado.
- Pendências técnicas: paginação server-side das listas grandes, matriz sistemática de permissões/IDOR, audit trail remanescente, validação PDF final e performance técnica.
- Pendências humanas: WCAG 2.2 AA manual, leitor de ecrã, contraste/foco/zoom, Core Web Vitals com dados reais, Turnstile oficial e inspeção visual de PDFs.
- Runbooks e documentação operacional estão a ser consolidados em `docs/runbooks/`, `docs/api/`, `docs/PROJECT_CONTEXT.md` e `docs/RELEASE_STATUS.md`.

- PR #265 em validação: matriz completa de permissões e regressão HTTP ADMINISTRATIVE/IDOR em `/api/admin/teams`.
