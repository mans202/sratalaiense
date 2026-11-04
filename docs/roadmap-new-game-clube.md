# Roadmap New Game (Clube)

Atualizado: 4 de novembro de 2026. Base funcional: v0.49 em produção (commit `85c44a5`); modelo SCP original pendente de disponibilização.

## Releases concluídas

| Release | Entrega | Estado |
|---|---|---|
| v0.45 | Estatísticas de jogo individuais na área dos pais: jogos, minutos, golos, assistências e nota média do atleta associado. | Produção |
| v0.46 | Até quatro avaliações publicadas e não eliminadas por atleta na área dos pais. | Produção |\n| v0.47 | Permissões configuráveis por clube/equipa, proteção de responsável principal e auditoria. | Produção |
| v0.48 | Planeamento, plano mensal privado, biblioteca partilhada, metodologia e coordenação. | Produção; modelo SCP original pendente |\n| v0.49 | Convocatórias e alertas privados, ficha de jogo e avaliação trimestral. | Produção; migração `20261103230000_v049_match_evaluation_periods` aplicada após rehearsal aprovado |

As estatísticas e avaliações respeitam a ligação encarregado-atleta e o clube ativo. As avaliações expostas são apenas publicadas e não eliminadas. A v0.49 introduz os campos de período trimestral; registos antigos continuam válidos sem período atribuído.

## v0.47 — Permissões configuráveis por clube

- O responsável principal do clube configura quem controla cada área: presidente, coordenador geral/técnico, treinador ou administrativo.
- Permissões por área e ação, com escopo de clube/equipa e aplicação server-side em todos os endpoints.
- Perfis iniciais seguros e possibilidade de acesso transversal do principal responsável.
- Registo auditável de alterações e proteção contra remover o último responsável.
- Condição de saída: testes negativos de acesso cruzado entre clubes e perfis, migração expand-only ensaiada numa cópia restaurada, backup recuperável.

## v0.48 — Planeamento, treino e coordenação (entregue; modelo SCP pendente)

- Planeamento macro, meso e micro partilhado com datas, horários, jogos e atividades. A estrutura de ciclos já existe e deve ser ampliada.
- Objetivos de treino ligados a unidades e ciclos; área mensal privada do treinador visível a si e à coordenação autorizada.
- Unidade de treino editável baseada no modelo SCP, após confirmar campos e organização do template.
- Biblioteca de exercícios partilhada, com exercícios selecionados/recomendados pela coordenação.
- Metodologia, modelo de treino e modelo de jogo: organização ofensiva, transições, organização defensiva e bolas paradas.
- Agenda de reuniões, atividades e formações/certificação da coordenação técnica.

## v0.49 — Jogo e avaliação técnica (publicada em produção)

- Convocatórias por jogo e notificações aos encarregados dos convocados.
- Presenças em treino.
- Checklist de material para jogo e ficha de jogo visível à equipa autorizada, independentemente de quem a carregou.
- Relatório coletivo com organização ofensiva, transição defensiva, organização defensiva, transição ofensiva, bolas paradas defensivas/ofensivas e estatísticas.
- Relatório individual com observações/notas.
- Períodos trimestrais explícitos para avaliações, histórico e publicação aos pais.

## v0.50 — Área familiar e administração (pendente de implementação)\n\nA base entregue cobre as funcionalidades já descritas acima. A v0.50 permanece aberta até os itens seguintes terem implementação, CI, preview e release próprios.

### Pais/encarregados
- Estatísticas e avaliações apenas dos atletas associados.
- Planeamento da equipa e notificações específicas do atleta.
- Mensalidades, inscrições e documentos em falta.
- Fotografias da equipa carregadas pelo staff, com permissões e conservação definidas.

### Administração
- Mensalidades e pagamentos ao staff.
- Inscrições, documentação e termos de responsabilidade.
- Registo de equipamentos entregues.
- Fichas de jogo por equipa/escalão dentro do escopo configurado.

## v1.0 — Critérios finais (pendente)

- Percursos funcionais completos para responsável do clube, coordenação, treinador, encarregado e administração.
- Isolamento multi-clube e dados familiares estritamente limitados aos atletas associados.
- Documentos e fotografias com armazenamento privado, autorização e retenção.
- Verificação de acessibilidade WCAG 2.2 AA, experiência móvel, backup/restauro e auditoria administrativa.
- Sem falhas críticas em autorização, privacidade, integridade ou recuperação.

## Regra de publicação

Cada release terá PR próprio, CI completa e preview validado. Qualquer migração exige rehearsal numa cópia restaurada e backup recuperável antes da publicação. Uma falha crítica bloqueia o deploy. A migração v0.49 passou por rehearsal PostgreSQL 17, preservação de hashes/totais financeiros e validação de constraints; run de rehearsal: `41805027984`; produção: `41805444240`.
