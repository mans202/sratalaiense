# SR Atalaiense — Plano de release segura (2026-10-23)

**Estado: NO-GO.** Commit candidato: `f3a21d37e645078bbb42f20492034a44cc8687cd`.

## Evidências verificadas
- Último deployment Vercel de produção listado: READY, SHA `f68767890c73f88a1e158bd4ddda2a309a353e2b`, anterior às correções recentes.
- Verificação GitHub para SHA candidato: Vercel failure por limite de builds, não prova erro de compilação.
- Novo deploy recusado pela Vercel: HTTP 402 `api-deployments-free-per-day`, retryAfter 86400.
- Consulta de leitura `_prisma_migrations`: 6 migrações concluídas, 0 revertidas; última `20261023123000_training_volume_participation`.
- Listagem de backups automatizados Prisma: vazia. **Recuperabilidade não comprovada.**
- CI existente: Prisma validate/generate, npm test, tsc --noEmit, next build. Resultado verde para SHA candidato não verificado.
- Instalação CI com `npm install --no-package-lock`; fixar dependências/lockfile para builds reprodutíveis.

## Gates obrigatórios
1. **Congelamento:** fixar SHA, confirmar alias e projeto Vercel, inventariar migrações; não usar `prisma db push` em produção.
2. **Backup/restore (bloqueante):** identificar backup recuperável, criar snapshot pré-release autorizado e validar restauro numa base isolada, com RPO/RTO e responsáveis.
3. **Qualidade (bloqueante):** obter testes verdes para SHA exato: `npx prisma validate`, `npx prisma generate`, `npm test`, `npx tsc --noEmit`, `npm run build`; rever lockfile/CI.
4. **Staging:** dados sintéticos, validar ADMIN/COORDINATOR/COACH/GUARDIAN; login, recuperação, treinos/presenças, jogos, avaliações, atletas, equipas, administração, financeiro e controlo de acesso.
5. **UX:** 320/375/768/1440 px, teclado, estados vazios, erros, relatório/impressão e fluxo de rascunho parcial/publicação.
6. **Deploy:** após desbloqueio da quota, confirmar novamente backups e migrações; publicar no projeto existente para manter `https://sratalaiense.vercel.app/`. Esperar READY e executar smoke tests na URL canónica.
7. **Pós-release:** monitorizar erros 5xx, autenticação e APIs críticas. Rollback apenas para build compatível com o esquema atual; restauro de dados exige procedimento e autorização separados.

## Critérios GO / NO-GO
**NO-GO** sem backup restaurável comprovado, testes verdes no commit exato, permissões validadas e quota disponível.

**GO** após aprovação explícita dos gates 1–5 e janela de publicação; registar SHA, ID deployment, resultado smoke tests e responsáveis.
