# v0.64 — Segurança e estabilização

## Objetivo
Fechar lacunas de autorização e privacidade antes da consolidação v1.0, sem alterar funcionalidades de negócio nem dados reais sem necessidade demonstrada.

## Baseline
- Produção anterior: v0.63 + hotfix Guardian sports-admin.
- Main inicial: `802ade37b798dc62aa46d69d6ff01f6996f9ac0e`.
- Branch: `feat/v064-security-stabilization`.
- Domínio oficial: `https://www.newgameacademy.app`.

## Auditoria inicial — achados confirmados
1. O layout `/admin/desporto` já bloqueia GUARDIAN no servidor e a navegação global já oculta a entrada para esse perfil.
2. Os endpoints administrativos `/api/admin/athletes`, `/api/admin/teams` e `/api/admin/assignments` ainda recorriam à permissão genérica de leitura de ATHLETES/TEAMS. Isso permitia que um Guardian chamasse diretamente APIs administrativas apesar do bloqueio da página. Em particular, a listagem de equipas incluía contagens de membros/treinadores.
3. A matriz de permissões configuráveis aceitava overrides que podiam elevar GUARDIAN acima das permissões familiares por omissão. A regra efetiva passa a permitir apenas restringir, nunca ampliar, o conjunto base do Guardian; a interface bloqueia as ações fora desse conjunto.
4. A sessão verificava que existia uma única associação ativa, mas não confirmava que o papel dessa associação coincidia com o papel global da conta. A sessão passa agora a falhar fechada perante divergências entre `User.role` e `ClubMembership.role`.
5. A área familiar `/meus-atletas` consulta diretamente os atletas ligados ao Guardian, pelo que a correção deve preservar esse percurso e não remover as permissões familiares gerais.

## Implementação v0.64 — fase 1
- Centralizar a allowlist dos perfis autorizados à administração desportiva.
- Aplicar a allowlist no layout server-side e nas APIs administrativas de atletas, equipas, associações, épocas, planeamento e modelo de jogo.
- Impedir que overrides de clube elevem permissões de GUARDIAN para além das funções familiares de base.
- Rejeitar sessões em que o papel da conta e o papel da associação ativa ao clube não coincidem.
- Preservar os endpoints familiares e os acessos legítimos de SUPER_ADMIN, CLUB_MANAGER, ADMIN, COORDINATOR, ADMINISTRATIVE e COACH.
- Adicionar testes unitários de papéis, consistência da associação e permissões, além de E2E de navegação, acesso direto a rotas e APIs administrativas.

## Restantes frentes da release
- Auditoria sistemática de autorização server-side em páginas e APIs por perfil.
- Isolamento multi-clube e escopo de CoachAssignment por equipa.
- Sessões, impersonation, CSRF/origin e fluxos de recuperação de conta.
- Ficheiros, fotografias, documentos privados e recibos: autorização, URLs e retenção.
- Percursos E2E por papel, WCAG 2.2 AA e validação desktop/tablet/mobile.
- Atualizar manual e runbooks quando as alterações funcionais estiverem fechadas.

## Gates para Produção
- CI completa e testes de segurança sem falhas.
- Preview validado nos percursos de Guardian, Coach, Club Manager, ADMIN e SUPER_ADMIN.
- Se não houver alterações Prisma/schema: declarar explicitamente sem migração.
- Se surgir migração: backup read-only, restore isolado, rehearsal com SHA imutável, comparação de dados e aprovação do ambiente protegido antes de aplicar.
- Merge apenas do PR v0.64 revisto; deploy de produção no domínio oficial; confirmar deployment READY e aliases.
- Não ativar envio de emails nem alterar secrets/domínios nesta release sem requisito aprovado.
