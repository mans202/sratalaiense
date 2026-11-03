# Roadmap New Game (Clube)

Estado-base: v0.44, produção. Este roadmap traduz os requisitos do produto em releases incrementais. As releases abaixo são planeadas; não devem ser consideradas implementadas até o código, CI, ensaios de migração e verificação de produção estarem concluídos.

## v0.45 — Acessos por clube e fundação

Objetivo: permitir que cada clube configure quem coordena e gere cada área, sem quebrar o isolamento multi-clube.

- Matriz de permissões por clube, área e ação, com configuração inicial segura por perfil.
- O principal responsável do clube pode delegar áreas ao presidente, coordenador geral, coordenador técnico, treinador ou administrativo.
- O SUPER_ADMIN mantém o acesso global; os restantes utilizadores mantêm o escopo do clube e da equipa.
- Coordenador/presidente pode receber acesso transversal conforme configuração do clube.
- Registo de alterações de permissões e proteção contra a remoção do último responsável administrativo.
- Critérios de saída: testes negativos entre clubes; teste de utilizador com múltiplos papéis; acessos por área revogados sem depender da ocultação do menu; migração expand-only ensaiada em cópia restaurada.

## v0.46 — Planeamento técnico e treino

- Planeamento partilhado de macrociclo, mesociclo e microciclo com datas, horários, treinos, jogos e atividades.
- Edição de objetivos pelo treinador, ligados à unidade de treino e a ciclos específicos.
- Área mensal privada do treinador, visível apenas ao próprio e à coordenação autorizada.
- Unidade de treino editável baseada no modelo SCP, com estrutura e campos confirmados com o clube antes de fixar o template.
- Metodologia, modelo de treino e modelo de jogo, com organização ofensiva, transições, organização defensiva e bolas paradas.
- Biblioteca partilhada de exercícios, com seleção/recomendação da coordenação.
- Agenda de reuniões, atividades e formações/certificação para a coordenação técnica.

## v0.47 — Preparação e análise de jogo

- Convocatórias por equipa/jogo e notificações aos encarregados dos atletas convocados.
- Registo de presenças nos treinos.
- Checklist de material para o jogo.
- Ficha de jogo carregável por administração, coordenação, delegado ou treinador e visível à equipa/escalão autorizado.
- Relatório coletivo por fases/categorias: organização ofensiva, transição defensiva, organização defensiva, transição ofensiva, bolas paradas defensivas e ofensivas, estatísticas.
- Relatório individual do jogador com observações/notas.
- Avaliações individuais trimestrais, com rascunho, publicação e histórico.

## v0.48 — Pais e administração do clube

### Pais/encarregados
- Estatísticas e avaliações trimestrais apenas dos atletas associados ao utilizador.
- Planeamento macro/meso/micro da equipa.
- Notificações específicas do atleta.
- Mensalidades, inscrições e documentos em falta.
- Fotografias da equipa carregadas pelo staff, com permissões e política de conservação.

### Administração
- Gestão de mensalidades e pagamentos do staff.
- Inscrições, documentação e termos de responsabilidade.
- Registo de equipamentos entregues.
- Acesso às fichas de jogo da equipa dentro do escopo autorizado.

## v1.0 — Critérios de entrada em produção

- Percursos completos verificados para coordenação, treinador, encarregado e administração.
- Isolamento multi-clube e acesso de encarregado limitado ao próprio educando.
- Documentos e fotografias com armazenamento, acesso e retenção apropriados.
- Verificação de acessibilidade WCAG 2.2 AA, experiência móvel, backup/restauro e auditoria de ações.
- Nenhuma falha crítica aberta em autorização, privacidade, integridade de dados ou recuperação.

## Estado observado no código v0.44

- Planeamento hierárquico macro/meso/micro, associação de treinos ao microciclo e calendário de jogos/treinos: existente, com evolução funcional ainda necessária.
- Atribuições de treinador e papéis de clube existem; matriz editável de permissões por clube/área: por implementar.
- Presenças, estatísticas de jogo, avaliações de atletas e financeiro: têm bases existentes; faltam os fluxos de convocatória, relatórios táticos, publicação trimestral e experiência completa dos pais.
- Inscrições, documentos em falta, termos, equipamentos, pagamentos ao staff, biblioteca de exercícios e álbum de equipa: não identificados no escopo atual consultado; validar novamente durante a implementação de cada release.

## Regra de publicação

Cada release deve ter PR independente, CI completa, revisão de autorização/isolamento, rehearsal de migração quando aplicável, backup recuperável e smoke tests pós-deploy. Se uma verificação crítica falhar, a release não é publicada.
