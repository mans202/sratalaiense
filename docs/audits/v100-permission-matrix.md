# Matriz de permissões v1.0

**Baseline:** produção `5c131137` · 7 dezembro 2026  
**Estado:** matriz de política exaustiva e regressão E2E multi-clube em implementação na branch `feat/v100-final-audit-permissions-print`.

## Perfis

- `SUPER_ADMIN`: bypass global de clube; não usa permissões locais.
- `CLUB_MANAGER` e `ADMIN`: gestão do clube, utilizadores, atletas, equipas, planeamento, avaliações e financeiro, respeitando o clube ativo.
- `COORDINATOR`: gestão técnica e operacional do clube, incluindo utilizadores, planeamento e publicação de avaliações.
- `ADMINISTRATIVE`: gestão administrativa, atletas/equipas, utilizadores e financeiro, sem criação/publicação de avaliações.
- `COACH`: trabalho diário apenas nas equipas atribuídas; pode gerir treinos e ciclos de planeamento (incluindo eliminar sessões/ciclos sem dependências), jogos sem eliminação, avaliações e coordenação técnica; sem financeiro ou gestão de utilizadores.
- `GUARDIAN`: apenas dados familiares ligados, avaliações publicadas e submissão de comprovativos financeiros próprios.

## Evidência automatizada

- `tests/club-permissions.test.ts`: todas as combinações de `ROLES × AREAS × ACTIONS` + overrides Guardian.
- `tests/e2e/v065-role-isolation.spec.ts`: Guardian bloqueado em APIs administrativas e Coach limitado aos escalões atribuídos.
- `tests/e2e/tenant-access.spec.ts`: isolamento entre clubes, dados aninhados e testes de matriz por perfil.
- `tests/e2e/v0501-evaluations.spec.ts`: permissões de avaliações e visibilidade familiar.
- `tests/e2e/v064-guardian-sports-admin.spec.ts`: navegação e acesso direto bloqueados para Guardian.

## Regras de validação

1. Toda a autorização é aplicada no servidor; esconder menus não constitui controlo de acesso.
2. Todos os recursos devem ser limitados pelo `clubId` da sessão, e por `teamId` atribuído quando o perfil é Coach. As permissões de eliminação de `PLANNING` e `TRAINING` incluem COACH na equipa atribuída; `MATCHES:DELETE` continua reservado a CLUB_MANAGER, ADMIN e COORDINATOR.
3. Um Guardian só acede a atletas ligados e a avaliações publicadas; overrides não podem elevar permissões familiares.
4. Um utilizador não global nunca escolhe livremente outro clube por query, body ou identificador.
5. `SUPER_ADMIN` mantém acesso global e não fica limitado à associação de clube.
6. A matriz unitária não substitui testes HTTP/IDOR; ambos são gates da v1.0.

## Pendências

- Rever manualmente todas as rotas administrativas que aceitam `id` em body/query, incluindo endpoints de exportação e download.
- Validar overrides de `ClubPermission` por clube em casos de negação e elevação.
- Manter o relatório desta matriz sincronizado com `docs/RELEASE_STATUS.md` e o plano v1.0.
