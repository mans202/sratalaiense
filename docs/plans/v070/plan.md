# v0.70 — Competições, jornadas e jogos integrados

Estado: **publicada em produção em 5 de dezembro de 2026**.

## Implementado

- Integração do percurso Competições → Jornadas → Jogos → Ficha de jogo.
- Competição como entidade principal e jornada como agrupamento de jogos.
- UI com jornada numerada; seleção de número e rótulo “Jornada N”.
- Horário/data-hora da jornada através de `CompetitionRound.scheduledAt` nullable.
- `Match.kickoff` preservado como data/hora efetiva de cada jogo.
- Jogos agrupados por competição/jornada e ligação direta à ficha por `/jogos?matchId=...`.
- Dados legados preservados; migração aditiva, sem apagar/converter datas existentes.

## Decisões de produto

- Uma jornada pode conter vários jogos em horários diferentes.
- O número da jornada é único dentro da competição e ordenável.
- Jogos sem jornada continuam suportados.
- A experiência deve respeitar âmbito do clube e funcionar em mobile e desktop.

## Evidência de publicação

- PR: https://github.com/mans202/sratalaiense/pull/232
- Commit de produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`
- Deployment Vercel READY: https://vercel.com/whwai/sratalaiense/9xE5ASbnES7Pfy3VoKhZqaRbGjtA
- URL canónica: https://www.newgameacademy.app/ (HTTP 200; deployment ID esperado no HTML).
- Migração: `20261205140000_v070_round_scheduled_at`, aplicada e verificada.
- Backup cifrado + restore rehearsal: run #47564799515; artifact #15951209531; referência `sra-pg-encrypted-47564799515`.
- Workflow migração: run #47565978099, job #145817697839.
- Apex redireciona para www; domínios não foram alterados.

## Testes e gates

- CI do PR passou antes do merge; E2E selectors corrigidos.
- Migração ensaiada em PostgreSQL isolado e restaurada com sucesso antes da produção.
- Verificação de schema/checksum e preservação de jornadas existentes executada no workflow de migração.
- Deployment READY e domínio canónico verificados.
- Limitação: a evidência registada não equivale a uma auditoria integral de todos os percursos da plataforma.

## Critério de saída

Cumprido para o âmbito v0.70: gerir competições/jornadas e percorrer os jogos agrupados pela jornada, com produção e migração verificadas.
