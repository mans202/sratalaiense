# v0.65 — isolamento por perfil e regressões de autorização

## Objetivo
Reforçar a confiança nos limites de acesso por perfil, com testes HTTP diretos para além da navegação. Esta fase não altera regras funcionais nem dados de produção: transforma as garantias de autorização já presentes na v0.64 e nas releases anteriores em regressões explícitas no CI.

## Baseline
- Base: `main` em `b763b976b03f78920f092d2645c896a90d4a2978`.
- Branch: `feat/v065-role-isolation-hardening`.
- Domínio oficial: `https://www.newgameacademy.app` (inalterado).
- Sem alterações ao Prisma schema; sem migração prevista nesta fase.

## Âmbito implementado nesta fase
- E2E HTTP para confirmar que GUARDIAN não acede diretamente às APIs de administração desportiva, planeamento, coordenação, estatísticas e gestão de utilizadores.
- E2E para confirmar que GUARDIAN não consegue escrever no planeamento nem publicar imagens institucionais.
- E2E para confirmar que COACH não consulta planeamento, plano mensal ou estatísticas de uma equipa não atribuída.
- E2E para confirmar que a listagem de atletas e associações do COACH contém apenas escalões atribuídos.
- Inclusão da suite no workflow CI, em execução única no projeto desktop para evitar multiplicar consumo de Actions.

## Regras preservadas
- GUARDIAN mantém os percursos familiares legítimos e não recebe permissões administrativas.
- COACH continua limitado a equipas atribuídas, inclusive em pedidos HTTP diretos.
- SUPER_ADMIN mantém o âmbito global; os restantes perfis continuam limitados ao clube ativo.
- Não alterar domínio, secrets, feature flags de produção, dados ou envio de emails.

## Validação obrigatória
- CI completo no SHA exato da PR: Prisma validate, unit, integration, TypeScript, build e E2E existentes.
- Nova suite v0.65 sem falhas.
- Preview Vercel READY e smoke tests nos perfis afetados.
- Confirmar explicitamente que não há alteração Prisma/schema nem migração.
- Depois do merge, verificar deployment Production READY, aliases oficiais e smoke checks.

## Fora do âmbito desta fase
- Novas permissões ou alteração da matriz de permissões.
- Alterações ao schema ou backfills.
- Eliminação de PRs antigas sem revisão de obsolescência.
- Ativação de emails reais ou alteração de secrets.
