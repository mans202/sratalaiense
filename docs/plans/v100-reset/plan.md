# New Game — Plano de fecho v1.0 (reinício organizado)

Data: 2026-12-07  
Baseline de código: `main` — `710d221c5bc0669b48bf5b3d42b00418951ee1a2`  
Produção: v0.74, deployment READY, domínios `newgameacademy.app` e `www.newgameacademy.app`.  
Objetivo: fechar os pontos realmente pendentes com trabalho pequeno, verificável e sem reabrir branches antigas nem repetir validações já aprovadas.

## 1. Regras de execução

1. Uma PR por objetivo funcional/técnico, pequena e baseada na `main` atual.
2. Cada PR inclui contexto, problema reproduzível, critério de aceitação, testes e evidência.
3. Não transportar commits inteiros de PRs antigas. Reaproveitar apenas código/testes após revisão contra a `main`.
4. Não alterar dados reais nem executar migrações sem necessidade demonstrada.
5. Qualquer migração exige backup cifrado, restore isolado, ensaio em Preview isolada, verificação do alvo e plano de rollback antes de produção.
6. CI apenas uma vez por revisão final; corrigir a causa antes de repetir.
7. Nenhum merge/deploy de produção sem gates específicos aprovados e autorização de publicação.
8. Atualizar este plano e o ledger de release após cada PR; fechar cada item com link de PR, commit, CI, Preview e resultado.

## 2. Estado já fechado — não repetir

- v0.73 e v0.74 publicadas em produção.
- v0.74 deployment: `dpl_FK7YbahoafFH9TWndLoWW9YBqaB6`, READY; aliases oficiais confirmados.
- Backup cifrado e restore isolado: Actions run `47831920608`.
- Retenção documental P1 corrigida e publicada na PR #242.
- CI automatizado da anterior PR #250 passou (run #47930015541; 25/25 passos), incluindo matriz de papéis/clubes, PDF real Chromium, WCAG automatizado, teclado e reflow. Isto é evidência histórica útil, não autorização automática para merge.
- PR #250 fechada sem merge por reorganização; PRs antigas #165 e #246 não serão integradas. PR #166 é documentação de referência, não fonte normativa.

## 3. Backlog novo — ordem de execução

### P0 — Autenticação / Turnstile nos domínios oficiais
**Objetivo:** comprovar que o login funciona com Turnstile em ambos os domínios oficiais.

Tarefas:
- Confirmar na Cloudflare Turnstile que a sitekey usada em produção autoriza `newgameacademy.app` e `www.newgameacademy.app`.
- Verificar correspondência entre sitekey/secret configurados e ambiente de produção, sem expor segredos.
- Executar browser E2E real: carregar widget, resolver desafio quando aplicável, obter token, submeter login e confirmar resposta do servidor.
- Verificar falha segura, mensagens e ausência de regressão no domínio legado se este continuar suportado.

Aceitação:
- Evidência de allowlist Cloudflare para os dois domínios.
- Teste real de browser em ambos os domínios com resultado de autenticação verificável.
- Sem segredos nos logs, artefactos ou comentários da PR.

Dependência: acesso ao painel Cloudflare ou confirmação de quem o administra.

### P1 — WCAG 2.2 AA: revisão manual focada
**Objetivo:** complementar os testes automatizados com revisão humana dos fluxos críticos.

Âmbito:
- Login e recuperação de acesso.
- Administração de clube/utilizadores/equipas.
- Planeamento e treino.
- Jogos/ficha de jogo e PDF de avaliação.
- Área familiar/avaliações publicadas.

Verificações:
- Teclado sem rato, ordem e visibilidade do foco, ausência de armadilhas.
- Leitor de ecrã: nomes, papéis, estados, tabelas, diálogos, erros e anúncios dinâmicos.
- Contraste de texto, controlos e foco.
- Zoom 200% e reflow sem perda de conteúdo/funcionalidade.
- Alvos de interação, labels e mensagens de validação.

Aceitação:
- Checklist preenchida por rota/perfil/dispositivo, evidências e severidade.
- Cada falha corrigida numa PR específica ou aceite formalmente com risco e justificação.
- CI axe/WCAG 2.2 AA continua verde.

### P2 — Core Web Vitals e performance observada
**Objetivo:** obter métricas de utilizadores reais, não estimativas.

Tarefas:
- Confirmar se Vercel Speed Insights está ativo no projeto de produção e a recolher dados.
- Consultar LCP, INP e CLS com janela e amostra explícitas; segmentar por dispositivo/rota quando a amostra permitir.
- Se não houver dados suficientes, documentar o motivo e recolher durante uma janela acordada; não inventar valores nem bloquear por ausência de tráfego.
- Rever páginas de maior utilização e identificar queries N+1, payloads e listas sem paginação.

Aceitação:
- Relatório com janela, amostra, percentis, cobertura e limitações.
- Findings concretos transformados em PRs separadas apenas quando existe evidência.
- Não alterar infraestrutura/observabilidade nem criar drains pagos sem aprovação.

### P3 — Paginação, limites e integridade de listas
**Objetivo:** validar que listas e contagens são corretas com volumes reais.

Âmbito:
- Atletas, utilizadores, equipas, avaliações e histórico.
- Paginação, ordenação, filtros, pesquisa, limites máximos e contagens totais.
- Separar contagem total de resultados carregados/truncados.
- Verificar isolamento por clube e por equipa em cada endpoint.

Aceitação:
- Testes de API com dados sintéticos em DB isolada, incluindo volumes acima do limite.
- Sem varrimentos/alterações de dados reais.
- Cada endpoint com limites documentados e UX coerente em vazio/erro/loading.

### P4 — Segurança e matriz de permissões final
**Objetivo:** validar as combinações críticas de perfil, clube, equipa e atleta.

Perfis:
- SUPER_ADMIN, ADMIN, CLUB_MANAGER, COORDINATOR, ADMINISTRATIVE, COACH e GUARDIAN.

Casos:
- Acesso autorizado e negado por rota/API, incluindo chamadas HTTP diretas.
- Overrides de permissões de clube não elevam privilégios.
- Coach limitado às equipas atribuídas.
- Guardian limitado ao próprio educando e conteúdos publicados/autorizados.
- IDOR, troca de IDs, acesso cruzado entre clubes, alteração de associação e escalada de privilégios.

Aceitação:
- Matriz executável com resultado esperado por ação e testes de regressão.
- Falhas altas/críticas corrigidas antes de release.
- Confirmar explicitamente a regra de negócio para ADMINISTRATIVE em `/api/admin/teams` antes de qualquer alteração de autorização.

### P5 — PDFs e exportações
**Objetivo:** fechar consistência visual e funcional dos documentos.

Âmbito:
- Relatório/ficha de avaliação: clube, logótipo, atleta, fotografia, radar e impressão/guardar PDF.
- Ficha de jogo e exportações relacionadas.
- Testes de geração real de PDF em Chromium, conteúdo, imagens, paginação, margens e legibilidade.
- Verificar permissões e isolamento dos documentos exportados.

Aceitação:
- PDFs gerados e inspecionados em desktop/mobile; testes automáticos de assinatura, tamanho e conteúdo essencial.
- Sem regressões de identidade visual entre clubes.

### P6 — Manual e runbooks New Game
**Objetivo:** manual e documentação operacional alinhados com produção.

Entregáveis:
- Manual por perfil: SUPER_ADMIN, gestão de clube, coordenação, treinador, administrativa e encarregado.
- Guias: utilizadores, escalões/equipas, atletas, associações, avaliações, competições, jornadas e fichas de jogo.
- Runbooks: deploy, backup/restore, rollback, incidentes, autenticação/Turnstile e smoke tests.
- README/setup, arquitetura, integrações e nomes de variáveis de ambiente (nunca valores secretos).
- Estado conhecido, limitações e contactos/responsáveis operacionais.

Aceitação:
- Passos reproduzíveis no domínio oficial e correspondentes às permissões atuais.
- Verificação por pelo menos um utilizador de cada perfil disponível.
- Documentação versionada e ligada ao release ledger.

### P7 — Release candidate e publicação v1.0
**Objetivo:** publicar apenas quando os gates estiverem fechados.

Pré-condições:
- P0–P6 concluídos ou limitações explicitamente aceites, sem finding crítico/alto aberto.
- CI verde no commit candidato.
- Backup cifrado e restore isolado atualizados; rollback preparado.
- Sem migrações desnecessárias; se houver, ensaio e confirmação de alvo.
- Preview validada; deployment production READY e aliases oficiais preservados.
- Smoke tests pós-deploy e monitorização inicial.

Aceitação:
- Release v1.0 com commit, PRs, CI, deployment, backup/rollback, smoke tests e limitações documentados.

## 4. Estratégia de PRs novas

Criar PRs separadas pela seguinte ordem, todas a partir da `main` atual:
1. `chore(v1.0): verify production Turnstile domains` — apenas se forem necessárias alterações de código/config versionada; alterações no painel Cloudflare ficam como evidência operacional.
2. `test(v1.0): manual accessibility findings and fixes` — abrir primeiro após a revisão manual, com findings concretos.
3. `perf(v1.0): address measured Core Web Vitals findings` — só após métricas reais.
4. `fix(v1.0): pagination and list limits` — uma PR por conjunto coeso de endpoints.
5. `test(security): complete role and tenant authorization matrix` — separar correções funcionais da mera cobertura.
6. `test(v1.0): PDF and export regression coverage` — separar correções visuais/funcionais se forem necessárias.
7. `docs(v1.0): New Game manual and operational runbooks`.
8. `release(v1.0): production candidate` — PR final de consolidação, apenas depois dos restantes merges.

Não abrir PRs vazias para tarefas dependentes de evidência externa. Não reabrir PRs antigas.

## 5. Estado inicial e bloqueios externos

- Turnstile: falta acesso/confirmar allowlist Cloudflare e browser E2E real.
- WCAG manual: requer sessão de teste e revisão humana com leitor de ecrã.
- Core Web Vitals: consulta agregada tentou-se, mas a API respondeu 400; ainda sem métricas válidas.
- Volumes reais: validar apenas metadados/contagens de forma read-only; usar DB isolada para testes de carga.
- Operação: transformar procedimentos existentes em runbooks reproduzíveis.

## 6. Regra de comunicação

Cada atualização deve indicar: item, estado (por fazer/em curso/bloqueado/concluído), evidência/link, risco, próxima ação e se exige intervenção do utilizador. Não declarar concluído com base apenas em CI quando o critério exige validação manual ou dados reais.
