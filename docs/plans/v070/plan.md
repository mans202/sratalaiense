# v0.70 — Competições, jornadas e jogos integrados

Estado: em implementação  
Dependência: v0.69 publicada e verificada.

## Âmbito
- Integrar a navegação Competições → Jornadas → Jogos → Ficha de jogo, usando a imagem de referência recebida em 2026-12-05.
- Manter competição como entidade principal e jornada como agrupamento dos jogos.
- Substituir na UI os campos separados Número/Nome por Jornada com seleção numérica de 1 a 100 (limite atual validado pela API); gerar automaticamente o rótulo “Jornada N”.
- Substituir a Data de fim apresentada na jornada por Horário/data-hora. Foi acrescentado `CompetitionRound.scheduledAt` nullable; `startsAt` e `endsAt` legados ficam preservados sem conversão ou perda. O horário de cada jogo continua em `Match.kickoff`.
- Preservar `Match.kickoff` como data/hora efetiva de cada jogo.
- Rever datas existentes e decidir migração compatível sem perder informação.
- Apresentar os jogos agrupados dentro da competição e jornada, incluindo jogos sem jornada; permitir abrir a ficha diretamente por `/jogos?matchId=...`.

## Decisões de produto
- Uma jornada pode conter vários jogos em horários diferentes.
- O número da jornada deve ser único dentro da competição e ordenável.
- Não eliminar dados históricos nem alterar jogos existentes por inferência.
- A UI deve funcionar em mobile e desktop e respeitar o âmbito do clube.

## Estado técnico inicial confirmado\n- Já existem `Competition`, `CompetitionRound` e `Match`; a v0.70 integra os módulos existentes, não recria entidades.\n- `/api/competitions` já gere competições/jornadas e `/api/matches` já associa jogos por `competitionId`/`roundId`.\n- A página `/competicoes` era CRUD de competições/jornadas/recintos; `/jogos` geria o calendário e fichas separadamente.\n- A alteração de schema é aditiva e nullable: só acrescenta `scheduledAt`; não altera nem elimina datas existentes.\n\n## Testes obrigatórios
- CRUD de competição/jornada com dados sintéticos e APIs reais; validação de unicidade e limites 1–100.
- Jornada com vários jogos, horários distintos, jogos sem jornada e competições de épocas diferentes.
- Isolamento multi-clube e permissões de cada papel.
- Migração/backfill ensaiado em Preview se o schema/dados forem alterados.
- E2E do percurso completo Competições → Jornadas → Jogos → Ficha, incluindo abrir uma ficha por ligação direta.

## Critério de saída
O utilizador consegue gerir uma competição e percorrer os seus jogos pela jornada sem navegar entre módulos desconexos.
