# v0.56 — Dashboard por Escalão

Estado: em desenvolvimento (branch `feat/v056-dashboard-por-escalao`)
Base de trabalho: `main` após PR #199.

## Objetivo

Transformar o dashboard atual num painel de acompanhamento desportivo por escalão/equipa, reutilizando os dados existentes de atletas, treinos, presenças, jogos, estatísticas e avaliações. Não criar uma segunda fonte de verdade nem duplicar dados.

## Perfis e âmbito de acesso

- `SUPER_ADMIN` sem impersonação: visão global; qualquer filtro de equipa tem de continuar a respeitar o clube da equipa selecionada.
- `CLUB_MANAGER`, `ADMIN`, `COORDINATOR` e `ADMINISTRATIVE`: apenas o clube da associação ativa e apenas as áreas permitidas pelas permissões configuradas.
- `COACH`: apenas equipas/escalões com associação ativa do treinador; nunca expor atletas, jogos, treinos ou avaliações de outras equipas.
- `GUARDIAN`: não tem acesso ao dashboard de staff; mantém a área familiar restrita aos atletas associados.
- A autorização e o isolamento são sempre aplicados no servidor. Os filtros recebidos do cliente nunca alargam o âmbito autorizado.

## Filtros

- Época desportiva.
- Equipa/escalão.
- Intervalo de datas (início/fim), validado no servidor.
- Valores omitidos significam âmbito completo das equipas autorizadas e épocas disponíveis.
- Um identificador de equipa fora do âmbito autorizado devolve 403/404 sem revelar informação sobre a equipa.

## Indicadores

### Resumo do escalão/equipa
- Atletas ativos associados.
- Equipas abrangidas pelo filtro.
- Treinadores associados.
- Treinos concluídos e planeados no período.
- Presenças registadas e taxa de assiduidade (apenas registos classificáveis; não contar `UNRECORDED` como falta).
- Jogos concluídos, vitórias, empates, derrotas e golos marcados/sofridos.
- Avaliações publicadas e rascunhos visíveis ao perfil.
- Média dos critérios das avaliações publicadas (escala 0–5), com indicação de ausência de dados.

### Acompanhamento
- Evolução mensal da assiduidade.
- Evolução dos resultados dos jogos.
- Evolução das avaliações publicadas.
- Resumo por equipa quando o filtro inclui mais do que uma.
- Atividade recente com ligações para os fluxos existentes.

## Regras de cálculo e integridade

- Jogos: considerar resultados apenas quando o estado é `COMPLETED` e ambos os marcadores estão preenchidos; jogos adiados/cancelados não contam como resultados.
- Estatísticas individuais: minutos, golos e assistências apenas em registos de atletas que participaram, respeitando a equipa de origem e o jogo.
- Treinos: separar planeados, concluídos e cancelados; a assiduidade usa presenças classificadas em treinos concluídos.
- Avaliações: excluir eliminadas; encarregados nunca são incluídos neste dashboard; rascunhos só são visíveis aos perfis autorizados.
- Médias sem amostra devolvem `null` e a interface mostra “—”, nunca zero artificial.
- Intervalos de data usam limites inclusivos para a data final e limites coerentes com o fuso horário da aplicação.

## UX e acessibilidade

- Mobile-first, responsivo em 390px e desktop 1440px.
- Filtros sempre identificados e utilizáveis por teclado.
- Estados de loading, vazio e erro.
- Tabelas com cabeçalhos semânticos; gráficos com resumo textual equivalente.
- Contraste e foco visível, compatíveis com WCAG 2.2 AA.
- Manter o Design System e componentes existentes; evitar dependências gráficas novas se HTML/CSS for suficiente.

## Critérios de aceitação

1. Cada perfil só recebe dados dentro do seu âmbito de clube/equipa e das permissões de leitura.
2. Um treinador com várias equipas vê apenas essas equipas; não vê escalões sem associação.
3. Filtros de época, equipa e datas alteram todos os indicadores de forma consistente.
4. Totais e médias são calculados a partir dos registos reais existentes, sem criar ou alterar dados.
5. Resultados incompletos, presenças não registadas e avaliações eliminadas não distorcem indicadores.
6. Estados vazios e ausência de dados são apresentados explicitamente.
7. Testes automatizados cobrem cálculos, filtros, permissões e isolamento entre clubes/equipas.
8. E2E cobre desktop, tablet e mobile; acessibilidade verificada nos fluxos principais.
9. Sem migração de base de dados salvo necessidade demonstrada e aprovada separadamente.

## Plano de execução

1. Auditar o dashboard e as APIs existentes; mapear permissões e campos reais.
2. Extrair funções puras de agregação e cobri-las com testes.
3. Evoluir a API de dashboard com filtros e agregações server-side.
4. Evoluir a interface com resumo, comparativo por equipa, tendências e atividade recente.
5. Executar testes unitários, integração, TypeScript, build e E2E; minimizar execuções repetidas de GitHub Actions.
6. Abrir PR em Draft e validar Preview.
7. Apresentar evidências e riscos para autorização explícita de merge/produção.

## Limites de release

- Esta autorização para avançar com a v0.56 não autoriza merge, migrações ou deploy de produção.
- Não executar alterações em dados reais para testar o dashboard.
- Preferir consultas read-only e dados sintéticos/fixtures em testes.
