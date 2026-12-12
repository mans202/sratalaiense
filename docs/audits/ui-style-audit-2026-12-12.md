# Auditoria estática de consistência visual — 12-12-2026

## Âmbito e método

Primeira passagem estática sobre a árvore completa de `main` (569 ficheiros no momento da inspeção):
- Inventariadas as 26 folhas CSS.
- Inspecionados os pontos de entrada das 36 páginas `app/**/page.tsx`.
- Comparados uso de tokens `--sra-*`, paletas locais, estilos globais e imports CSS.
- Esta passagem é análise de código, não substitui screenshots nem validação visual em browser nos breakpoints 1440, tablet e 390 px.

## Guia visual de referência

O contrato visual atual está em `app/design-system.css` e em `.agents/skills/ui-ux-accessibility/SKILL.md`:
- verde New Game, superfícies claras, texto escuro e muted legível;
- tokens partilhados `--sra-*` para cor, borda, radius, sombra e foco;
- mobile-first, foco visível, reduced motion e controlos com dimensão adequada;
- linguagem pt-PT e padrões de navegação/componentes consistentes.

## Problemas confirmados nesta passagem

### 1. Paletas fora do sistema partilhado

Foram identificadas páginas CSS com paleta azul/slate ou neutros independentes, em vez dos tokens New Game:
- `app/competicoes/competitions.css`: azul/slate em texto, bordas, botões, links, estados de hover/foco.
- `app/admin/desporto/equipamento/equipment.css`: identidade azul (#165DAD), superfícies azuladas e campos/botões próprios.
- `app/financeiro/pessoal/staff-payments.css`: mesma identidade azul isolada.
- `app/estatisticas/statistics.css`: slate/azul em cartões, filtros, cabeçalhos e tabelas.
- `app/meus-atletas/family-evaluations.css`: fallback de accent azul e superfícies cinzentas que divergem da paleta partilhada.

Correções CSS iniciais destas cinco áreas incluídas nesta PR. Sem alterações funcionais.

### 2. Dívida no núcleo de estilos

- `app/globals.css` contém uma camada visual histórica com Arial, cores e componentes próprios, incluindo regras antigas para navegação, cartões, formulários e avaliações.
- `app/design-system.css` contém blocos históricos versionados e redefinições posteriores de tokens/seletores. A cascata atual funciona em parte por sobreposição, dificultando perceber qual é a fonte de verdade.
- A ordem de importação em `app/layout.tsx` carrega primeiro `globals.css` e depois `design-system.css`; isto torna a cascata relevante e aumenta o risco de regressões ao consolidar.

**Recomendação:** consolidar os tokens e extrair estilos legados por componente em PR separada, depois de comparar screenshots. Não remover blocos históricos numa alteração automática.

### 3. Páginas sem folha CSS adjacente

Das 36 páginas inventariadas, 16 não têm uma folha CSS adjacente identificável. Isto não prova que estejam sem estilo: podem herdar estilos globais, importar CSS noutro componente ou usar estilos inline. Precisam de verificação específica:

- `app/admin/clubes/page.tsx`
- `app/admin/desporto/epocas/page.tsx`
- `app/admin/desporto/historico/page.tsx`
- `app/admin/desporto/plano-mensal/page.tsx`
- `app/admin/permissoes/page.tsx`
- `app/atleta/[id]/treinos/page.tsx`
- `app/avisos/page.tsx`
- `app/definir-password/page.tsx`
- `app/financeiro/page.tsx`
- `app/financeiro/relatorios/page.tsx`
- `app/financeiro/validacoes/page.tsx`
- `app/login/page.tsx`
- `app/meus-atletas/documentos/page.tsx`
- `app/notificacoes/page.tsx`
- `app/notificacoes/preferencias/page.tsx`
- `app/recuperar-password/page.tsx`

Amostra de JSX revelou estilos inline em várias destas páginas (por exemplo, clubes, épocas, histórico desportivo, plano mensal, financeiro e documentos de atletas). Convém avaliar se são estilos dinâmicos necessários ou apresentação que devia estar em classes/tokens.

### 4. Folhas com estilos locais sem tokens

A ausência de `var(--sra-*)` não significa automaticamente divergência, mas aumenta duplicação e dificulta manutenção. Entre as folhas a rever na próxima vaga:
- `app/admin/desporto/coordenacao/coordination.css`
- `app/admin/desporto/modelo-jogo/game-model.css`
- `app/admin/desporto/planeamento/planning.css`
- `app/admin/desporto/treinos/[id]/plano/training-plan.css`
- `app/admin/inscricoes/registrations.css`
- `app/avaliacoes/report.css`
- `app/components/communication/communication.css`
- `app/jogos/estrategia/strategy.css`
- `app/loading.css`
- `app/meus-atletas/family-match-stats.css`

Estas folhas usam em vários casos a paleta verde correta, mas repetem valores hardcoded. A migração deve ser gradual e preservar estados semânticos (sucesso, aviso, erro).

## Correções nesta PR

- Competições
- Equipamento
- Pagamentos ao staff
- Estatísticas
- Avaliações no portal familiar

Só CSS; sem alterações a lógica, permissões, dados ou schema. A CI da PR valida o código; screenshots e revisão visual manual continuam pendentes.

## Próxima sequência recomendada

1. Rever visualmente as cinco áreas corrigidas em desktop/tablet/mobile.
2. Auditar páginas sem CSS adjacente, começando por login/recuperação, permissões, documentos e páginas financeiras.
3. Consolidar `globals.css` e `design-system.css` com screenshots de comparação e testes de regressão.
4. Migrar folhas verdes hardcoded para tokens partilhados sem alterar a semântica de estados.
5. Adicionar uma verificação de lint para evitar novas cores arbitrárias fora de tokens, com exceções documentadas para gráficos, mapas e estados semânticos.

## Limitações

Não foram feitas alterações em produção. A auditoria nesta passagem é estática; sem browser/screenshot não se afirma que todas as páginas estão visualmente corretas nem que foram identificadas todas as diferenças em runtime.
