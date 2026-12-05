# v0.73 — Validação da metodologia desportiva de referência

Estado: planeado, dependente de fonte documental  
Dependência bloqueante: documento/modelo SCP original indicado pelo responsável do projeto.  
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
