# v0.70 — Competições, jornadas e jogos integrados

Estado: planeado  
Dependência: v0.69 publicada e verificada.

## Âmbito
- Integrar a navegação Competições → Jornadas → Jogos → Ficha de jogo, usando a imagem de referência recebida em 2026-12-05.
- Manter competição como entidade principal e jornada como agrupamento dos jogos.
- Substituir na UI os campos separados Número/Nome por Jornada com seleção numérica sequencial configurável pelo formato da competição.
- Substituir a Data de fim apresentada na jornada por Horário/data-hora, sem confundir o horário global da jornada com o kickoff individual de cada jogo.
- Preservar `Match.kickoff` como data/hora efetiva de cada jogo.
- Rever datas existentes e decidir migração compatível sem perder informação.
- Filtrar e apresentar jogos por competição e jornada; permitir navegação direta para a ficha.

## Decisões de produto
- Uma jornada pode conter vários jogos em horários diferentes.
- O número da jornada deve ser único dentro da competição e ordenável.
- Não eliminar dados históricos nem alterar jogos existentes por inferência.
- A UI deve funcionar em mobile e desktop e respeitar o âmbito do clube.

## Testes obrigatórios
- CRUD de competição/jornada com dados sintéticos e APIs reais.
- Jornada com vários jogos, horários distintos, jogos sem jornada e competições de épocas diferentes.
- Isolamento multi-clube e permissões de cada papel.
- Migração/backfill ensaiado em Preview se o schema/dados forem alterados.
- E2E do percurso completo Competições → Jornadas → Jogos → Ficha.

## Critério de saída
O utilizador consegue gerir uma competição e percorrer os seus jogos pela jornada sem navegar entre módulos desconexos.
