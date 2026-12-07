# Auditoria de performance v1.0 — 7 dezembro 2026

**Estado:** análise estática inicial; métricas reais de Core Web Vitals ainda não recolhidas. Não declarar performance aprovada apenas com base no build.

## Observações no código

- `GET /api/admin/athletes` carrega todos os atletas e memberships do âmbito autorizado; não existe paginação no handler atual.
- `GET /api/admin/users` carrega todos os utilizadores do clube; não existe paginação no handler atual.
- `GET /api/evaluations?athleteId=...` carrega o histórico completo do atleta; não existe cursor/limit.
- `GET /api/finance` já limita a 100 cobranças.
- `GET /api/matches` tem limite de 200 registos, mas a experiência de navegação deve ser revista para épocas com mais jogos.
- A lista de atletas executa queries paralelas para atletas e encarregados e uma query agrupada para nomes de clubes; não aparenta executar uma query por atleta no caminho GET atual.

## Próximas medições

1. Recolher LCP, INP e CLS reais em produção por rota e viewport, sem dados pessoais.
2. Medir tempo e tamanho de resposta para clubes com muitos atletas, avaliações e jogos.
3. Confirmar índices das colunas usadas em filtros por `clubId`, `teamId`, `athleteId` e datas.
4. Definir paginação/cursor para atletas, utilizadores e histórico de avaliações antes de aumentar limites.
5. Rever imagens, logos e fotografias para dimensões, compressão, lazy loading e cache.

## Gate

Performance/Core Web Vitals permanece **PENDENTE** até existirem medições, orçamento acordado e evidência em produção.
