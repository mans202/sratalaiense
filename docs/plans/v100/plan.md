# v1.0 — Consolidação, estabilidade e handover

Estado: código da correção integrado e publicado; main `4eef0e9197b7e87aa2a2d969c7a01d85bcaf7f4a`; deployment production `dpl_5bXRyWpu36gUwb1TJQXe7cD6zFfR` READY; CI pós-merge #48967936128 SUCCESS.  
Dependências: v0.71 e v0.72 concluídas; v0.73 concluída ou bloqueio/limitação SCP formalmente aceite e documentado.

## Objetivo

Consolidar o New Game numa versão estável, segura, acessível, documentada e operacionalmente sustentável. A v1.0 é uma fase de validação e correção, não uma oportunidade para introduzir funcionalidades grandes sem plano próprio.

## 1. Auditoria funcional

- Percorrer administração do clube, utilizadores, equipas/escalões, atletas, associações, competições, jornadas, jogos, convocatórias, estatísticas, estratégia, planeamento, avaliações e área familiar.
- Validar cada fluxo por papel e clube, incluindo estados vazios, erros, loading, validação, recuperação e deep links.
- Verificar PDFs, exportações, notificações e links relevantes.
- Rever PRs Draft antigas e backlog; reaproveitar apenas trabalho ainda válido e fechar apenas após comparação.
- Classificar findings por severidade, impacto, evidência, responsável e decisão.

## 2. Segurança e privacidade

- Matriz completa de papéis e permissões efetivas.
- Isolamento multi-clube no servidor em todas as APIs e ações.
- Coach limitado a equipas/escalões atribuídos.
- Guardian limitado ao próprio educando e conteúdos publicados/autorizados.
- Proteção de ficheiros privados, URLs, retenção e auditoria.
- Testes de IDOR, escalada de privilégios, alteração de IDs, acesso cruzado a clubes e bypass por chamadas HTTP diretas.
- Rever autenticação, sessões, validação de entrada, rate limits e segredos sem expor valores.
- Rever logging para evitar dados pessoais excessivos.

## 3. Integridade e recuperação de dados

- Rever migrações Prisma e compatibilidade de schema.
- Confirmar backup cifrado, restore rehearsal e runbook de recuperação.
- Verificar retenção documental e consistência DB/Blob.
- Rever arquivo, recuperação e eliminação física.
- Confirmar que dados históricos, avaliações e estatísticas não foram alterados indevidamente.
- Produzir plano de rollback demonstrado para releases com schema.

## 4. UX, UI e acessibilidade

- Auditoria visual/funcional a 1440 px, tablet e 390 px.
- WCAG 2.2 AA: teclado, foco visível, labels, nomes acessíveis, contraste, erros, modais e tabelas.
- Consistência do Design System e componentes.
- Melhorar performance percebida, loading e mensagens de erro.
- Verificar formulários longos e fluxos críticos em mobile.
- Não redesenhar por preferência estética sem evidência de problema ou benefício.

## 5. Performance e fiabilidade

- Rever consultas N+1, paginação, limites, ordenação e filtros.
- Confirmar contagens reais separadas de listas truncadas.
- Rever cache, revalidação e invalidation.
- Avaliar Core Web Vitals e páginas de maior utilização.
- Testar concorrência, idempotência e falhas parciais em operações críticas.
- Rever logs e alertas de runtime/produção.

## 6. Testes e gates

- Typecheck, lint, unit, integration, API, E2E e build.
- Testes reais de API com base de dados de teste isolada.
- Testes de papéis, tenant isolation e regressões históricas.
- E2E desktop/tablet/mobile e acessibilidade automatizada + revisão manual.
- Smoke tests pós-deploy dos percursos críticos.
- Cada finding deve terminar como corrigido, aceite com risco, não aplicável ou bloqueado; findings críticos/altos sem decisão impedem fecho.

## 7. Documentação e handover

- README de desenvolvimento, arquitetura e setup sem segredos.
- Contexto permanente, roadmap, ledger e planos por release atualizados.
- Runbooks de deploy, migração, backup/restore, rollback e incidentes.
- Manual por perfil: SUPER_ADMIN, gestão de clube, coordenação, treinador, administrativa e encarregado.
- Guias de utilizadores, escalões, atletas, associações, avaliações, competições e fichas de jogo.
- Lista de integrações, nomes de variáveis (nunca valores secretos), ambientes e responsáveis.
- Registo de decisões arquiteturais e limitações conhecidas.

## 8. Produção

- Confirmar branch main e commit candidato.
- CI verde e revisão final do diff.
- Backup cifrado e restore rehearsal atualizados.
- Migrações ensaiadas em Preview isolada e rollback preparado.
- Deployment Vercel READY; validar aliases oficiais sem os alterar.
- Smoke tests e monitorização após publicação.
- Comunicar versão, commit, deployment, testes, migrações, backup, rollback e limitações.

## Critério de saída

Os fluxos críticos estão testados por papel e clube; não existem findings críticos/altos sem decisão explícita; backup/restore e rollback estão demonstrados; acessibilidade e experiência multi-dispositivo foram verificadas; documentação e manual permitem operação e continuidade sem depender do histórico de conversas.


## Estado da auditoria — 2026-12-06

A auditoria inicial e as evidências estão em `docs/audits/v100-audit-2026-12-06.md`.

- v0.72 concluída e em produção; não repetir migração.
- v0.73: metodologia oficial identificada como MCJ do Sporting CP; implementação funcional permanece bloqueada pelo manual operacional integral.
- P1 retenção de documentos familiares: corrigido e publicado em production no commit `df078e04b2fc49198cbadc6296486e0d2b882694`; sem migração.
- P2 WCAG 2.2 AA: cobertura por perfis e viewports acrescentada em `tests/e2e/v100-accessibility.spec.ts`; depende do CI e da correção das violações.
- P2 eliminações/audit trail: revisão encontrou operações de época/planeamento sem transação integral e ausência de logging uniforme em operações destrutivas; consolidar antes do fecho v1.0.
- Manual New Game: PR antiga #166 é referência apenas; atualizar para o domínio e os fluxos atuais.

A v1.0 permanece em desenvolvimento até todos os gates e findings P1/P2 estarem fechados.


## Progresso operacional — snapshot inicial de 7 de dezembro de 2026 (histórico; ver estado após missão abaixo)

- Baseline de produção confirmado: commit `df078e04b2fc49198cbadc6296486e0d2b882694`, deployment `dpl_7R3nx4K3AwbDHtJxPjzb9z7jnjmb` READY.
- P1 retenção documental corrigido e publicado pela PR #242; sem migração.
- PR #243: cobertura axe WCAG 2.2 AA para cinco perfis (ADMIN, CLUB_MANAGER, COACH, GUARDIAN, ADMINISTRATIVE) nos projetos desktop, tablet e mobile.
- PR #243: eliminações de época/ciclo tornadas atómicas com isolamento Serializable; audit trail append-only para TEAM, SPORTS_SEASON, PLANNING_CYCLE e TECHNICAL_CALENDAR_EVENT dentro da mesma transação.
- Testes de integração para tipos de evento e rollback transacional adicionados. CI #47789076219 SUCCESS na revisão funcional `d378105b0efc13fa0a2e744275a47857bf4d07d2`: unit, integration, TypeScript, build, regressões de autorização/tenant e E2E desktop/tablet/mobile, incluindo WCAG 2.2 AA automatizado. A revisão manual WCAG continua pendente.
- Preview `dpl_6BoQUv1JNB7fHwbmAnrkKffM3Uo6` READY; sem migração Prisma ou alteração de schema.
- Pendentes: matriz completa de permissões/IDOR, auditoria de PDFs/exportações, performance/Core Web Vitals, validação manual de UX/acessibilidade, manual New Game e runbooks.
- A auditoria UX preliminar de 23-10-2026 é apenas backlog de hipóteses; revalidar contra o código atual antes de implementar cada item.

## Estado após a missão de fecho — 7 de dezembro de 2026, 23:20 UTC

- Produção confirmada: v0.74, SHA `710d221c5bc0669b48bf5b3d42b00418951ee1a2`, deployment `dpl_J12r9hPkmsLM8QGz5pTHwuhpq3pY` READY.
- `main`: `90d797ac6fde3e2aeb94cb1d01a80851e384caf1`.
- PR #253 merged: contrato de permissões de ADMINISTRATIVE coberto por regressões; sem alteração funcional.
- PR #254 merged: audit trail transacional para eliminação de atletas, associações de atletas/treinadores e alterações/desativação de utilizadores; CI #47942095617 SUCCESS.
- PR #255 merged: geração de PDF A4 via Chromium, conteúdo, logótipo do clube, fotografia do atleta, assinatura/EOF/estrutura; CI #47944000882 SUCCESS.
- Backup #47831920608 SUCCESS: dump PostgreSQL read-only, cifragem AES-256, verificação de integridade e restauro isolado.
- A revisão estática identificou listas ainda sem paginação server-side: administração de atletas/utilizadores/equipas, avaliações, catálogo de competições/recintos e associações; jogos usam limite fixo 200, treinos 500, ciclos de planeamento limitam treinos incluídos a 50 e relatórios financeiros usam limite 5000. Requerem plano de implementação compatível com os consumidores.
- O audit trail ainda deve ser revisto para criação/edição de atletas e equipas e criação de utilizadores, além dos fluxos já cobertos.
- Sem alterações de schema ou migrações nesta missão até ao momento.
- Pendentes humanos não bloqueiam o desenvolvimento técnico: WCAG 2.2 AA manual, leitor de ecrã, contraste/foco/zoom, Core Web Vitals com dados reais, Turnstile oficial e inspeção visual dos PDFs em dispositivos reais.

- PR #262 merged (commit `447dab23283aff244f3443f787618abc3edfeffa`): paginação server-side da gestão de utilizadores, filtros por nome/email/perfil/estado, ordenação estável, contagens agregadas, limite máximo de 100 e regressões de isolamento multi-clube.

- PR #265 merged (commit `aa37d1356a88d3308129c1112a097676b9f94d05`): matriz exaustiva role × área × ação e regressão HTTP ADMINISTRATIVE em `/api/admin/teams`, com override e IDOR.


## Atualização de fecho — 12 de dezembro de 2026

### Trabalho de código integrado/confirmado
- PR #253: contrato de permissões ADMINISTRATIVE.
- PR #254: audit trail transacional nas operações críticas abrangidas.
- PR #255: geração e verificação de PDFs por Chromium.
- PRs #262 e seguintes: paginação server-side das listas de administração, avaliações, jogos e competições, com limites e contagens.
- PR #285: coluna de golos sofridos por atleta.
- PR #286: posições explícitas e preservação de posições manuais na estratégia.
- PR #287: estabilidade ao guardar jogos e feedback de loading.
- PR #288: criação de treinos independentes no Calendário desportivo.
- PR #289: corrigida a autorização de convocatórias inter-escalões; o treinador só consulta/convoca atletas de equipas que lhe estão atribuídas, tanto em `action: strategy` como em `action: player`. E2E sintético cobre atleta permitido, atleta não permitido e gravação com 30 atletas. CI #48967417857 e pós-merge #48967936128 SUCCESS; production Vercel dpl_5bXRyWpu36gUwb1TJQXe7cD6zFfR READY; sem migração.

### Documentação e performance
- Runbooks de deploy, backup/restore, rollback, incidentes e smoke tests já existem.
- Runbook de autenticação/Turnstile acrescentado nesta atualização.
- Manual atualizado para criação de treinos no calendário e preparação da estratégia.
- Revisão estática identificou limites fixos e listas de âmbito team-level em `/api/matches`, `/api/trainings` e `/api/admin/planning`; não foram introduzidas otimizações sem profiling que demonstre benefício e segurança do contrato.
- O fluxo de estratégia passou o teste sintético no limite de 30 convocados, sem reproduzir timeout Prisma.

### Validações humanas ainda pendentes
- WCAG 2.2 AA manual: teclado, leitor de ecrã, contraste, foco e zoom/reflow.
- Core Web Vitals com dados reais de campo via Vercel Speed Insights, quando houver amostra.
- Turnstile interativo em domínios oficiais com conta de QA e allowlist Cloudflare confirmada.
- Inspeção visual de PDFs e fluxos em dispositivos reais.
- Teste autenticado pelo responsável do clube: convocatória real do atleta Julião entre escalões, criação de treino, guardar/reabrir estratégia e permissões efetivas do treinador.

A v1.0 só deve ser declarada fechada depois dos gates humanos serem concluídos/aceites e do deployment production do SHA final ser confirmado.
