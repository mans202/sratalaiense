# v0.73 — Validação da metodologia desportiva de referência

Estado: análise documental pública concluída; implementação bloqueada por falta do manual operacional integral  
Fonte pública identificada: Modelo Centrado no Jogador (MCJ) do Sporting Clube de Portugal. Dependência bloqueante: manual operacional integral, grelhas e progressões por escalão não disponíveis publicamente.  
Princípio: não inventar, completar por inferência nem atribuir ao SCP conceitos que não estejam na fonte.

## Objetivo

Comparar a metodologia desportiva atualmente suportada pelo New Game com o modelo SCP original, identificar correspondências, lacunas e conflitos e propor uma implementação fiel e verificável.

## Fase 0 — Entrada documental obrigatória

Antes de especificar funcionalidades:
- Receber o documento original, versão, data e âmbito (formação, escalões, modelo de jogo, planeamento, treino, avaliação).
- Identificar se existem anexos, glossário, tabelas, diagramas, escalas ou versões por escalão.
- Registar proveniência, páginas/secções e eventuais limitações de leitura.
- Se a fonte não estiver disponível ou estiver incompleta, parar a análise substantiva e entregar lista objetiva do material em falta. Não preencher lacunas com conhecimento geral.

## Fase 1 — Análise e rastreabilidade

- Extrair princípios, fases, dimensões, processos, critérios, escalas e relações exatamente como documentados.
- Construir matriz de rastreabilidade: referência da fonte → conceito original → funcionalidade atual → estado (coberto/parcial/ausente/conflito) → evidência no código → recomendação.
- Distinguir terminologia SCP original de terminologia já usada no New Game.
- Não colapsar conceitos diferentes nem mudar nomes sem decisão documentada.
- Validar se há diferenças por escalão/idade e como se aplicam.

## Fase 2 — Proposta funcional

Apenas com base na matriz:
- Propor modelo de dados mínimo e alterações necessárias.
- Mapear conceitos para modelo de jogo, planeamento macro/meso/micro, unidades de treino, objetivos, avaliações e relatórios.
- Identificar vistas por papel e permissões.
- Definir UX de treinador/coordenador/atleta/encarregado, sem alargar acessos.
- Explicitar o que não deve ser implementado por não constar da fonte.
- Obter validação funcional do responsável antes de transformar recomendações em backlog executável, se a fonte implicar escolhas de produto não determinadas pelo documento.

## Fase 3 — Implementação, se aprovada pela evidência

- Criar histórias/PRs pequenas e rastreáveis às secções da fonte.
- Preferir migrações aditivas e preservar dados existentes.
- Garantir isolamento multi-clube e permissões no servidor.
- Não codificar conceitos metodológicos sem referência documental rastreável.

## Testes obrigatórios

- Testes de importação/representação de cada conceito documentado.
- Testes de consistência entre metodologia, planeamento, treino e avaliação.
- Testes por escalão quando a fonte os distinguir.
- Testes de permissões e isolamento por clube.
- E2E desktop/tablet/mobile e acessibilidade WCAG 2.2 AA.
- Revisão por amostragem do responsável técnico/desportivo contra a fonte original.

## Dados e publicação

- Só introduzir migração se o modelo atual não suportar a representação fiel.
- Ensaiar em PostgreSQL sintético e Preview isolada.
- Backup cifrado, restore rehearsal e rollback antes de migração de produção.
- CI completo, revisão de diff, smoke tests e deployment READY.
- Cada funcionalidade implementada deve referenciar a origem documental.

## Critério de saída

Existe uma matriz de rastreabilidade completa e validada, as lacunas são classificadas e qualquer implementação aprovada corresponde à fonte SCP sem conceitos inventados. Se a fonte não for entregue, a release permanece bloqueada na Fase 0 e o bloqueio fica explicitado no ledger.


## Evidência pública localizada — 2026-12-06

A pesquisa identificou a metodologia oficial do Sporting Clube de Portugal como **Modelo Centrado no Jogador (MCJ)**. "SCP" identifica o clube; MCJ é o nome usado pelo próprio Sporting para a metodologia. A documentação pública permite uma análise de alto nível, mas não substitui o manual operacional interno.

Fontes oficiais:
- 2021-08-30 — projeto de formação e nomeação para os ECA Awards: https://www.sporting.pt/pt/noticias/futebol/futebol-formacao/2021-08-30/projecto-de-formacao-do-sporting-cp-em-destaque-a-nivel
- 2021-09-07 — anúncio do prémio ECA e descrição do MCJ: https://www.sporting.pt/pt/noticias/futebol/futebol-formacao/2021-09-07/sporting-cp-vence-premio-da-eca
- 2025-02-21 — apresentação do MCJ a treinadores UEFA Pro e áreas multidisciplinares: https://www.sporting.pt/pt/noticias/futebol/futebol-formacao/2025-02-21/turma-uefa-pro-da-federacao-finlandesa-visitou-a
- 2025-10-20 — diálogo do Pólo SCP Lisboa com o PSV sobre abordagem individualizada: https://www.sporting.pt/pt/noticias/futebol/futebol-formacao/2025-10-20/polo-scp-lisboa-e-psv-em-dialogo-internacional-sobre
- 2025-10-29 — Academy Day, Modelo Centrado no Jogador e referência às 15 áreas da Academia: https://www.sporting.pt/pt/noticias/futebol/futebol-formacao/2025-10-29/academy-day-juntou-colaboradores-da-academia-cristiano

### Factos documentados

- Desenvolvimento do jogador a 360 graus, com abordagem holística e multidisciplinar.
- Integração de dimensões técnica, táctica, científica e tecnológica.
- Identificação de jogadores com o perfil Sporting CP.
- Planos de desenvolvimento individual que integram várias vertentes.
- Programa pedagógico e educacional que promove a carreira dual (desenvolvimento desportivo e habilitações académicas).
- O Sporting associa o modelo a educação, carácter, valores, disciplina, compromisso e atitude.
- Em 2025, o Sporting descreveu uma estrutura de 15 áreas multidisciplinares. As fontes públicas consultadas nomeiam, entre outras, Gabinete de Observação e Análise, Unidade de Performance, Psicologia, Departamento Médico e Nutrição; não foi encontrada uma especificação pública completa das 15 áreas nem dos respetivos processos.

### Limites da evidência

As fontes públicas não especificam:
- manual operacional completo, versão e propriedade de cada procedimento;
- grelhas, critérios, escalas, pesos, fórmulas ou limiares;
- perfil Sporting CP em formato estruturado e respetivas regras de identificação;
- estrutura, ciclo de vida, responsáveis e periodicidade dos PDI;
- progressões, objetivos e critérios diferenciados por escalão/idade;
- protocolos de recolha, partilha e revisão de dados entre as áreas;
- definição técnica de integrações ou da ferramenta tecnológica mencionada em 2022.

Não se devem criar estes elementos por inferência. O material DDI_U9_UT04_20261015.xlsx não foi usado como fonte do MCJ: foi anteriormente identificado como referência de planeamento de sessão e o responsável do projeto pediu para não tratar o SCP dentro desse DDI.

## Comparação preliminar com o New Game

Baseline analisada: main em `2a34b6e1bb6dc374761181a7fc6762f617d7b5da` (v0.72 publicada).

| Conceito público MCJ | Suporte atual identificado | Estado / lacuna |
|---|---|---|
| Desenvolvimento holístico e multidisciplinar | Atleta, equipas, avaliações, treinos, jogos, estatísticas e coordenação técnica | Parcial: módulos existem, mas não há uma visão integrada multidisciplinar por atleta |
| Dimensões técnica e táctica | Critérios de avaliação técnica/táctica, seis princípios do modelo de jogo, estratégia e exercícios | Parcial/coberto nos domínios já existentes; não representa por si só o MCJ |
| Dimensões científica e tecnológica | Estatísticas, volume, participação e analytics | Parcial: não existe processo científico multidisciplinar explicitamente rastreado ao MCJ |
| Perfil e identificação de talento | Perfil básico do atleta, posição, histórico e avaliações | Parcial: não foi encontrado módulo de scouting, identificação de potencial ou perfil MCJ formal |
| Plano de Desenvolvimento Individual (PDI) | Macrociclos/mesociclos/microciclos, objetivos mensais de treinador e objetivos de treino | Ausente como plano individual persistente por atleta; não duplicar o planeamento coletivo |
| Educação e carreira dual | Sem módulo escolar/educacional identificado no schema ou nas rotas | Ausente |
| Psicologia, saúde e nutrição | Critérios psicológicos nas avaliações; documentos de consentimento médico; sem processos clínicos, nutricionais ou psicológicos dedicados | Parcial apenas na avaliação comportamental; não criar registos sensíveis sem especificação e governação |
| Atitude, valores, disciplina e compromisso | Competências psicológicas e sociais nas avaliações | Parcial: critérios existentes, mas sem escalas ou programa MCJ documentados |
| Trabalho entre áreas multidisciplinares | Coordenação técnica, calendário técnico e áreas desportivas atuais | Parcial: não existe workflow de colaboração interdepartamental do MCJ identificado |

### Módulos existentes que devem ser reutilizados

- `Athlete`, `TeamMembership`, `CoachAssignment` e `ClubMembership`: identidade, equipa, atribuições e âmbito de clube.
- `Evaluation` e `EvaluationScore`: avaliações publicadas/rascunho, critérios técnicos, tácticos, motores, psicológicos e sociais, parecer e histórico.
- `PlanningCycle`: hierarquia macro/meso/micro; `CoachMonthlyPlan`: objetivos e notas por treinador/equipa/mês.
- `TrainingSession`, `TrainingAttendance`, `Exercise` e plano visual da unidade de treino: sessões, exercícios, objetivos, participação, minutos e volume.
- `ClubTrainingMethodology` e `TacticalGameModel`: princípios de jogo e biblioteca de modelos; `Match.strategy`: estratégia associada ao jogo.
- Estatísticas de jogo, dashboard e resumo do atleta: histórico e indicadores de treino/competição.

Não criar um segundo sistema de avaliações, outro calendário macro/meso/micro, uma segunda biblioteca de exercícios ou um segundo modelo de jogo se os requisitos puderem ser representados nos módulos existentes.

### Lacunas preliminares a validar contra o manual

1. Entidade e workflow de PDI individual, ligados ao atleta e aos objetivos, ações, responsáveis, datas, revisão e evidências — apenas se a fonte definir estes elementos.
2. Perfil de jogador e processo de identificação/observação de talento — sem inventar atributos ou scoring.
3. Articulação formal entre avaliação, PDI, treino, planeamento e revisão do desenvolvimento.
4. Integração de áreas multidisciplinares e carreira dual — apenas com campos, consentimentos, visibilidade e retenção definidos pela fonte e pelas regras de proteção de dados.
5. Progressões por escalão/idade e critérios — bloqueados até existir fonte explícita.

## Decisão de implementação

**Não iniciar implementação funcional do MCJ nesta fase.** A evidência pública sustenta o conceito e a direção, mas não determina o detalhe necessário para modelar PDI, scouting, critérios, escalões ou áreas sensíveis. Para desbloquear a implementação fiel é necessário o manual/documento operacional original, anexos e grelhas, ou uma validação explícita do responsável de que pretende uma adaptação limitada apenas aos factos públicos acima.

A arquitetura continua multi-clube: cada registo futuro deverá ser associado ao clube e, quando aplicável, ao atleta; autorização no servidor; treinador limitado às equipas atribuídas; encarregado limitado ao seu educando; SUPER_ADMIN global. A adaptação não pode abrir acesso transversal nem converter informação de saúde/psicologia/escola em dados visíveis a todos os perfis.
