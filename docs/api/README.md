# New Game — referência das APIs críticas

Esta referência descreve os contratos e fronteiras de autorização mais relevantes. O código das route handlers continua a ser a fonte de verdade. Antes de alterar um contrato, pesquisar todos os consumidores web/E2E e atualizar os testes de contrato na mesma PR.

## Regras comuns

- As APIs usam sessões server-side; nunca confiar em `role`, `clubId`, `teamId` ou IDs enviados pelo cliente sem validação.
- `SUPER_ADMIN` é o único papel com âmbito global de plataforma.
- Os restantes papéis resolvem uma associação ativa de clube e permissões efetivas através de `currentClubScope` e `canPerformClubAction`.
- `COACH` tem de estar atribuído à equipa para ações que recebem `teamId`; as consultas de atletas/jogos/treinos também limitam os resultados às equipas atribuídas.
- `GUARDIAN` só pode consultar o próprio educando e conteúdos publicados/autorizados.
- Respostas de recursos fora do âmbito devem usar 403 ou 404, sem revelar se um recurso de outro clube existe.
- Operações destrutivas ou de alteração de acesso devem ser transacionais e auditadas quando aplicável.
- APIs privadas sem sessão não devem devolver dados.

## Autenticação e sessão

| Método | Endpoint | Finalidade | Acesso |
|---|---|---|---|
| GET | `/api/auth/me` | Consultar o utilizador da sessão atual | Sessão válida |
| POST | `/api/auth/login` | Autenticar | Público, protegido por validação de origem/Turnstile/rate limits |
| POST | `/api/auth/logout` | Terminar sessão | Sessão |
| POST | `/api/auth/forgot-password` | Iniciar recuperação | Público com resposta que não revela a existência da conta |
| POST | `/api/auth/reset-password` | Consumir token de recuperação | Token válido, único e dentro da validade |

## Administração desportiva

| Método | Endpoint | Finalidade | Observações |
|---|---|---|---|
| GET/POST/PATCH/DELETE | `/api/admin/teams` | Listar e gerir equipas/escalões | Âmbito de clube; treinador só vê equipas atribuídas; eliminação bloqueada por dependências e auditada |
| GET/POST/PATCH/DELETE | `/api/admin/athletes` | Listar e gerir atletas | Coach limitado às equipas atribuídas; guardian scope; eliminação bloqueada por dependências |
| GET/POST/DELETE | `/api/admin/assignments` | Consultar e gerir associações | Valida clube, equipa, papel do treinador e clube do atleta; alterações auditadas |
| GET/POST | `/api/admin/users` | Listar e criar utilizadores | Gestores locais limitados ao clube; SUPER_ADMIN pode selecionar clube |

O GET de utilizadores aceita `page` (default 1), `pageSize` (default 25, máximo 100), `q` (nome/email), `role` e `status=active|inactive`. A resposta mantém `users` como array e acrescenta `pagination` (`page`, `pageSize`, `total`, `totalPages`, `hasPrevious`, `hasNext`) e `stats` agregadas ao âmbito autorizado.

O GET de atletas aceita `page` (default 1), `pageSize` (default 25, máximo 100), `q`, `teamId`, `status=active|inactive`, `sortBy=name|status` e `direction=asc|desc`. O GET de equipas aceita `page`, `pageSize` (máximo 100), `q` e `season`. Ambos aplicam filtros e ordenação no servidor, devolvem `pagination` e contagens; as ordenações têm desempate estável por ID. O modo `options` das equipas devolve até 500 opções para seletores.
| PATCH | `/api/admin/users/:id` | Alterar dados/perfil/estado/associação | Protege conta global, impede auto-elevação e contas partilhadas; alterações auditadas |
| PATCH | `/api/admin/access` | Ativar/desativar atleta ou encarregado | Verifica papel e âmbito; alterações de estado auditadas |

## Avaliações e família

| Método | Endpoint | Finalidade | Acesso |
|---|---|---|---|
| GET | `/api/evaluation-athletes` | Lista de atletas disponíveis para avaliação | Perfis técnicos autorizados; atletas ativos; Coach limitado às equipas atribuídas |
| GET/POST/PATCH/DELETE/PUT | `/api/evaluations` | Histórico, criação, edição, publicação, arquivo e recuperação | Papel + clube + equipa; guardian não tem acesso direto |
| GET | `/api/athlete-history?athleteId=...` | Histórico familiar publicado | Guardian associado ou staff autorizado |

O GET de avaliações aceita `athleteId`, `page` (default 1), `pageSize` (default 10, máximo 100) e `deleted=true` para perfis autorizados. Devolve `evaluations` e `pagination`; a ordenação é por `createdAt` e ID, ambos descendentes. O histórico do atleta aceita `evaluationPage`, `evaluationPageSize` (default 10, máximo 100) e `season`; devolve `evaluationPagination`, contagens, última avaliação, anterior e evolução. O gráfico utiliza até às 1000 avaliações publicadas mais recentes do âmbito selecionado. A lista `matchStats` ainda não tem paginação própria.
| GET | `/api/athletes/:id/training-summary` | Resumo do atleta | Guardian associado ou staff autorizado |

## Competições, jogos, treino e planeamento

| Método | Endpoint | Finalidade | Observações |
|---|---|---|---|
| GET/POST/PATCH/DELETE | `/api/competitions` | Competições, jornadas e recintos de competição | Contexto de clube e permissões MATCHES |
| GET/POST/PATCH/DELETE | `/api/venues` | Gestão de recintos | Clube responsável e dependências de jogos |
| GET/POST/PATCH | `/api/matches` | Jogos, convocatórias, estatísticas e ciclo de vida | Verificação de equipa/clube, adversário, competição, jornada e recinto |
| GET/POST/PATCH/DELETE | `/api/trainings` | Sessões e presenças | Período, equipa e âmbito do utilizador |
| GET/POST/PATCH/DELETE | `/api/admin/planning` | Macrociclo, mesociclo e microciclo | Equipa e clube verificados no servidor |

## Financeiro

Os endpoints em `/api/finance/*` aplicam o âmbito de clube e permissões FINANCE. O guardian só pode consultar/submeter informação financeira relacionada com os seus educandos. Operações de validação e reconciliação devem manter a trilha de auditoria e os estados de validação.

## Contratos de listas — trabalho pendente

A paginação server-side está implementada na administração de atletas, equipas e utilizadores e no histórico de avaliações individuais. Permanecem por implementar ou validar as seguintes listas; não assumir que limites fixos equivalem a paginação completa.

- `/api/admin/assignments` e `/api/evaluation-athletes`.
- `matchStats` em `/api/athlete-history`.
- `/api/competitions`, `/api/matches`, `/api/trainings`, `/api/admin/planning`.
- `/api/finance/reports`.

Qualquer implementação de paginação deve:
1. usar parâmetros validados `page` e `pageSize`, com limite máximo;
2. aplicar filtros e ordenação no servidor;
3. usar ordenação estável com desempate por ID;
4. devolver contagem total e metadados de página;
5. preservar o contrato atual até todos os consumidores estarem migrados;
6. testar contagens, limites, filtros, ordenação e isolamento multi-clube com fixtures sintéticas.
