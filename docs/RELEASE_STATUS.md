# New Game — Estado de releases e ponto de retoma

**Atualizado:** 12 de dezembro de 2026, 11:30 UTC  
**Estado de produção:** deployment READY — commit main 4eef0e9197b7e87aa2a2d969c7a01d85bcaf7f4a.  
**Vercel:** dpl_5bXRyWpu36gUwb1TJQXe7cD6zFfR — READY, target production, aliasError null.  
**Domínios:** www.newgameacademy.app e newgameacademy.app associados; apex redireciona 308 para www.  
**CI:** PR #289 run #48967417857 SUCCESS; pós-merge run #48967936128 SUCCESS.  
**Migrações:** PR #289 não altera schema nem requer migração.

## Estado atual do fecho v1.0

- PR #289 integrada: a API limita o roster do treinador às equipas atribuídas e valida a equipa de origem nas operações de convocatória da estratégia e da ficha individual.
- E2E PostgreSQL sintético confirma que o treinador vê/convoca atletas de equipas atribuídas, não vê/não convoca atletas de equipas não atribuídas e consegue guardar 30 convocados sem timeout Prisma.
- Smoke HTTP das rotas /treinos e /jogos/estrategia: 200; sem sessão redirecionam para /login, como esperado.
- Runtime errors no deployment production após publicação: nenhum na janela consultada de uma hora; runtime logs error/fatal: nenhum.
- PR #290 contém apenas documentação: manual de utilização, runbook Turnstile, auditoria estática de performance e atualização do plano v1.0.

### Gates humanos ainda pendentes

1. Conta real de treinador: convocar o atleta Julião entre escalões, testar listas grandes, criar treino, guardar/reabrir estratégia e validar permissões de jogos/treinos/planeamento.
2. WCAG 2.2 AA manual: teclado, leitor de ecrã, contraste, foco e zoom/reflow.
3. Core Web Vitals com dados reais de campo via Vercel Speed Insights; não inventar valores sem amostra.
4. Turnstile interativo em www.newgameacademy.app com conta de QA e allowlist Cloudflare confirmada.
5. Inspeção visual de PDFs e experiência em dispositivos reais.

A Issue #252 permanece aberta até os gates humanos serem concluídos/aceites. A Issue #219 (entrega de email) é trabalho separado e não faz parte deste fecho; manter os seus gates próprios, sem ativar envios reais nem integrar alterações não aprovadas.

---

## Histórico de releases

# New Game — Estado de releases e ponto de retoma

Atualizado: 7 de dezembro de 2026, 23:20 UTC  
Produção: **v0.74** — SHA `710d221c5bc0669b48bf5b3d42b00418951ee1a2`; Vercel production READY `dpl_J12r9hPkmsLM8QGz5pTHwuhpq3pY`.  
Main: `447dab23283aff244f3443f787618abc3edfeffa` (PR #262 integrada).  
PR de trabalho: #257 — paginação server-side de utilizadores; CI em execução.  
Domínios: `www.newgameacademy.app` verificado; apex `newgameacademy.app` verificado e configurado com redirect 308 para www.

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

<badge>Implementada, migrada e publicada em produção</badge>

- PR #239: https://github.com/mans202/sratalaiense/pull/239 — merged.
- Commit funcional testado: `7d8f01751a4d20254bd45b61b6b165c8683baaf3`.
- Merge commit em `main`: `2a34b6e1bb6dc374761181a7fc6762f617d7b5da`.
- PR #240 (gates operacionais): merged; commit `bd0a8ff1d7ea8cb74219fdd703b4ed0271f52913`.
- CI de PR #47666363957 — SUCCESS; inclui Prisma, migração sintética PostgreSQL, unit, integration, TypeScript, build, E2E desktop/tablet/mobile, regressões de autorização e tenant isolation.
- CI pós-merge #47667059950 — SUCCESS.
- Preview: https://vercel.com/whwai/sratalaiense/3kkceBigZAbnmg3wSz3qbuBEV6FY — READY, deployment `dpl_3kkceBigZAbnmg3wSz3qbuBEV6FY`, SHA funcional exato.
- Gates de produção: workflow #47665825016 — SUCCESS.
- Backup cifrado pré-migração: artifact #15994259640; digest do artefacto ZIP `0a82f78705cdcdbe1434ad66b735994a289566b535729342b3f48282fed1b3c8`.
- Restore rehearsal: PostgreSQL 17 isolado, descifragem byte-a-byte e restauro — PASS; ensaio da migração v0.72 — PASS.
- Verificação de migração: artifact #15994138766; digest do artefacto ZIP `9b4a99e8ea8a629f7daa02ac66c44ce7617546045e3ad9dbe245d989f170344f`.
- Identidade do cluster de produção confirmada pelo workflow protegido; checksum da migração igual ao ficheiro ensaiado.
- Migração `20261206110000_v072_athlete_names` aplicada e verificada: backfill do nome oficial, nome de utilização opcional, trigger de compatibilidade e contagem de atletas preservada.
- Não repetir a migração v0.72.
- Deployment Vercel: https://vercel.com/whwai/sratalaiense/Gxubnv393ixxRQddUzzEVsgkGQvJ — READY, target production, deployment `dpl_Gxubnv393ixxRQddUzzEVsgkGQvJ`, SHA `2a34b6e1bb6dc374761181a7fc6762f617d7b5da`.
- Aliases associados ao deployment: `www.newgameacademy.app` e `newgameacademy.app`; não foram alterados.
- Smoke tests: apex HTTP 308 para www; www HTTP 200; /login HTTP 200; /admin/desporto sem sessão redireciona no servidor para login; /api/admin/athletes sem autorização HTTP 403.
- Correção adicional: PATCH legado que envia apenas `name` preserva os restantes campos não enviados do perfil.

## v0.73 — Metodologia SCP / MCJ

- Fonte oficial identificada: Sporting Clube de Portugal — Modelo Centrado no Jogador (MCJ); SCP identifica o clube, MCJ é o nome do modelo.
- Evidência e matriz preliminar: `docs/plans/v073/plan.md`.
- PR #241: https://github.com/mans202/sratalaiense/pull/241 — documentação da fonte pública e comparação com módulos existentes.
- Preview da PR: deployment `dpl_HJhwgWvSnm5pS4GUfP1f97VxsgCY` — READY.
- As fontes públicas descrevem desenvolvimento holístico a 360°, integração multidisciplinar, perfil de jogador, PDI e carreira dual.
- O manual operacional integral, grelhas, escalas, progressões por escalão e workflows internos não foram encontrados publicamente.
- Implementação funcional do MCJ permanece bloqueada até receber o manual/anexos ou validação explícita de que a adaptação se deve limitar aos factos públicos. Não inventar conceitos.
- O ficheiro DDI_U9_UT04_20261015.xlsx não é tratado como fonte SCP/MCJ.

## v1.0 — Consolidação

<badge>Em execução — produção continua na v0.74</badge>

- Plano global: Issue #252; plano técnico: `docs/plans/v100/plan.md`.
- Auditoria inicial histórica: `docs/audits/v100-audit-2026-12-06.md`; estado de fecho: `docs/audits/v100-closeout-2026-12-07.md`.
- PR #253 merged; commit `e9958537f1bebc345b87aff67bda46bca85d167c`; testes de contrato ADMINISTRATIVE, sem alterações de runtime.
- PR #254 merged; commit `90d797ac6fde3e2aeb94cb1d01a80851e384caf1`; audit trail transacional para atletas, associações e gestão de utilizadores. CI #47942095617 SUCCESS (unit, integration, TypeScript, build, E2E e axe WCAG 2.2 AA em desktop/tablet/mobile).
- PR #255 merged: `tests/e2e/v100-evaluation-pdf.spec.ts` gera PDF A4 via Chromium e verifica conteúdo, imagens, assinatura, EOF e estrutura de páginas. CI #47944000882 SUCCESS.
- Produção confirmada: v0.74, SHA `710d221c5bc0669b48bf5b3d42b00418951ee1a2`, deployment `dpl_J12r9hPkmsLM8QGz5pTHwuhpq3pY` READY. Nenhuma das PRs #253/#254 foi promovida como nova release funcional.
- Backup cifrado e restauro isolado: workflow #47831920608 SUCCESS em 7 de dezembro de 2026.
- Schema/migrações: sem alterações na consolidação atual; não executar migração em produção sem necessidade comprovada e ensaio isolado.
- PR #262 merged: paginação server-side de utilizadores, filtros por nome/email/perfil/estado e isolamento multi-clube; CI #47948036175 SUCCESS. PR #265 em validação: matriz completa e API ADMINISTRATIVE. Pendentes técnicos: matriz completa de permissões/IDOR, paginação das restantes listas, performance/queries e validações finais.
- Pendentes humanos: revisão WCAG 2.2 AA manual, leitor de ecrã, contraste/foco/zoom, Core Web Vitals com dados reais, Turnstile nos domínios oficiais e inspeção visual de PDFs em dispositivos reais.
- Não declarar v1.0 concluída até os gates técnicos estarem fechados, a publicação estar READY e os smoke tests pós-deployment confirmados.
