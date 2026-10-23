# SR Atalaiense — v0.16.3 | Checklist de estabilização

**Data:** 2026-10-23  
**Estado:** EM CURSO — ainda não certificada  
**Baseline de produção:** commit `818146ff9239da3085d1b911ce93a01fa0e2e7b5`, deployment `dpl_78DZmjzwQKq2bATZFrRNMPYuKJeA`, Vercel READY, alias `sratalaiense.vercel.app`.  
**Versão declarada no package.json:** `0.2.0`. A nomenclatura `v0.16.3` é o marco de roadmap, ainda não tag/versionamento formal.

## Evidências confirmadas
- Build Vercel reportou 43 testes, 43 passados, 0 falhados.
- Migrações Prisma em produção: 6 concluídas, 0 revertidas; última `20261023123000_training_volume_participation`.
- A API de backups automatizados Prisma devolveu lista vazia; **não há evidência de restauro testado**.
- A aplicação está publicada, mas os testes E2E em produção por papel e viewport não foram executados nesta auditoria.
- CI instala dependências sem lockfile: `npm install --no-package-lock`.

## Prioridades e critérios de aceitação

| ID | Prioridade | Trabalho | Critério de aceitação | Estado |
| --- | --- | --- | --- | --- |
| STAB-01 | P0 | Confirmar backup e restauro isolado | Snapshot recuperável + restauro ensaiado e documentado, sem dados expostos | Bloqueado por evidência |
| STAB-02 | P0 | Testes E2E por perfil | ADMIN, COORDINATOR, COACH, GUARDIAN: acesso autorizado/negado, CRUD e navegação | Pendente |
| STAB-03 | P0 | Smoke tests de produção | Login, recuperação, atletas, equipas, treinos, jogos, avaliações; sem erros 5xx | Pendente |
| STAB-04 | P1 | CI reprodutível | Lockfile versionado, `npm ci` e testes/build verdes no SHA | Pendente |
| STAB-05 | P1 | Observabilidade e rollback | Logs, alertas mínimos, owner, build anterior compatível e runbook | Pendente |
| STAB-06 | P1 | Mobile e acessibilidade | 320/375/768/1440 px, teclado, foco e mensagens de erro | Pendente |
| STAB-07 | P1 | Versionamento e changelog | Versão técnica, tag e changelog coerentes com o roadmap | Pendente |
| STAB-08 | P2 | Consistência do Design System | Corrigir tokens CSS ausentes e validar estados loading/error/success | Pendente |

## Ordem de execução
1. STAB-01 e STAB-02 (bloqueantes): garantir recuperabilidade e autorização por perfil.
2. STAB-03: validar os percursos publicados sem escrever dados reais.
3. STAB-04, STAB-05: CI, monitorização e rollback.
4. STAB-06, STAB-08: UX, acessibilidade e responsividade.
5. STAB-07: preparar release candidata, changelog e tag após validação.

## Gate de saída v0.16.3
**GO** somente quando STAB-01/02/03 estiverem comprovados, CI verde no SHA final, sem regressões críticas e com plano de rollback compatível. Caso contrário **NO-GO**. Não executar migrações destrutivas ou restauros sobre produção sem aprovação específica.
