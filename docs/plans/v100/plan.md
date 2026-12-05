# v1.0 — Consolidação, estabilidade e handover

Estado: planeado.  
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
