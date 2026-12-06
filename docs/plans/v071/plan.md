# v0.71 — Ficha de jogo: aberta/fechada e gestão de jogos

Estado: **publicada e verificada em produção**  
Dependência: v0.70 publicada e deployment READY verificado em 5 de dezembro de 2026.  
Base de implementação: `main` após PR documental #234, commit `6a024708d9d9ff3435080c20948d33c468c2fde4`.

## Objetivo funcional

Dar controlo explícito sobre a edição de cada ficha de jogo e permitir retirar um jogo do calendário sem destruir o seu histórico.

## Âmbito implementado

1. **Estado da ficha, independente do estado desportivo do jogo**
   - Estado `OPEN` / `CLOSED`.
   - Todas as fichas existentes foram inicializadas como abertas; nenhuma ficha histórica foi fechada por inferência.
   - Ficha aberta: utilizadores com permissões existentes podem editar os campos que já lhes são permitidos.
   - Ficha fechada: leitura permitida; bloqueio no servidor e na base de dados de alterações ao jogo, resultado, convocatórias, estatísticas e dados dependentes.
   - Reabertura apenas por papéis/permissões autorizados, com motivo obrigatório.

2. **Auditoria do ciclo de vida**
   - Fecho, reabertura, arquivo e recuperação registados em `SportsAuditLog` como `MATCH_LIFECYCLE`.
   - Registos append-only com ator, data/hora, ação, motivo e contexto do jogo.
   - Triggers PostgreSQL e locks de linha protegem contra alterações concorrentes e bypasses.

3. **Estados históricos**
   - Novos jogos/transições não aceitam `POSTPONED` / `CANCELLED`.
   - Valores históricos preservados; não foram apagados nem convertidos.

4. **Arquivo lógico**
   - Jogos arquivados deixam de aparecer nas listagens normais.
   - Relações, resultados, convocatórias, estatísticas, relatórios e histórico são preservados.
   - Recuperação autorizada repõe a visibilidade sem apagar auditoria.
   - Eliminação física de jogos bloqueada.

5. **Experiência de utilização**
   - Estado e ações apresentados na interface.
   - Edição desativada em fichas fechadas/arquivadas.
   - Gestão de arquivo, recuperação e reabertura com motivo.
   - E2E executado em desktop, tablet e mobile.

## Segurança e integridade

- Permissões de visualizar, editar, fechar, reabrir, arquivar e recuperar verificadas no servidor.
- Isolamento por clube e por equipa, incluindo coaches limitados às equipas atribuídas.
- Migração aditiva; não remove enum histórico.
- Triggers bloqueiam alteração de Match e MatchPlayerStat quando ficha fechada/arquivada.
- Migração de produção executada apenas por GitHub Actions protegido.

## Testes e evidências

- CI pós-merge: run #47643233686 — SUCCESS; job `verify` SUCCESS.
- CI incluiu Prisma validate, verificação de migração sintética, testes unitários, integração PostgreSQL, TypeScript, build, E2E desktop/tablet/mobile, regressões de autorização e API lifecycle.
- Gates de produção: workflow #47641756265 — SUCCESS.
- Backup cifrado, restauro PostgreSQL 17 isolado, rehearsal exato da migração e migração protegida em produção concluídos.
- Backup pré-migração artifact #15984845302; SHA256 `2ddec563bd5ef3343dd7b6667c46f2b94f67fe92ae00d893d98ed137b6f6717d`.
- Verificação de migração artifact #15984810568.
- PR #235: https://github.com/mans202/sratalaiense/pull/235 — merged.
- Merge commit: `aee745d2bd72a0d466daf361274b5996a4004724`.

## Publicação e smoke tests — 6 de dezembro de 2026

- Deployment Vercel: https://vercel.com/whwai/sratalaiense/DAnehUY2JmDYGm7PBcq7y9j8X86A.
- Deployment ID: `dpl_DAnehUY2JmDYGm7PBcq7y9j8X86A`.
- Estado: READY; target production; SHA exato `aee745d2bd72a0d466daf361274b5996a4004724`.
- `www.newgameacademy.app`: HTTP 200 e HTML identificado com o deployment v0.71.
- `newgameacademy.app`: HTTP 308 para `www.newgameacademy.app`.
- `/jogos`: HTTP 200 e HTML servido pelo deployment v0.71.
- `/api/matches` sem sessão: HTTP 403 (Acesso negado), comportamento esperado.
- A publicação foi desencadeada diretamente no Vercel porque não apareceu deployment automático após o merge. A migração v0.71 não foi repetida.
- Smoke tests sem sessão não substituem teste funcional autenticado em produção; a cobertura autenticada de ciclo de vida e autorização está no CI.

## Critério de saída

Uma ficha fechada não pode ser alterada por endpoints não autorizados; pode ser reaberta com motivo e auditoria; e um jogo pode ser arquivado/recuperado sem perda de histórico. Os gates e verificações de publicação acima foram concluídos.

## Próxima release

Avançar para v0.72 — separar nome completo oficial e nome de utilização do atleta, conforme `docs/plans/v072/plan.md`.