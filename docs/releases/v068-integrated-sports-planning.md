# v0.68 — Planeamento desportivo integrado

## Objetivo
Tornar a estrutura da época mais clara e operacional, ligando visualmente macrociclos, mesociclos, microciclos e sessões de treino, sem criar modelos paralelos nem alterar dados históricos.

## Âmbito
- Apresentar os ciclos numa hierarquia explícita Macrociclo → Mesociclo → Microciclo, preservando a ordenação temporal.
- Mostrar em cada microciclo os treinos associados e o respetivo estado/data, distinguindo microciclos sem sessões.
- Manter o calendário mensal e os fluxos existentes de criação/edição de ciclos e treinos.
- Melhorar a experiência responsiva e acessível da página de planeamento.
- Reforçar testes de autorização e isolamento: SUPER_ADMIN global; restantes perfis limitados ao clube; COACH apenas às equipas atribuídas; GUARDIAN sem administração desportiva.
- Preservar integralmente os percursos atuais de avaliações e estatísticas.

## Critérios de aceitação
1. A hierarquia é apresentada sem achatar ou perder relações parent/child.
2. Cada microciclo apresenta apenas sessões da mesma equipa e clube que lhe pertencem.
3. Um treino fora das datas do microciclo não pode ser associado.
4. Alterações a datas não podem excluir ciclos subordinados nem sessões associadas.
5. O COACH só consulta/edita o planeamento das equipas atribuídas; GUARDIAN recebe 403 em APIs administrativas.
6. Os fluxos existentes de calendário, criação/edição e associação de treinos continuam funcionais em desktop, tablet e mobile.
7. Testes unitários/integrados, TypeScript, build e E2E passam; Preview READY no SHA final da PR.

## Dados e produção
- Reutilizar PlanningCycle e TrainingSession existentes.
- Sem alterações ao schema Prisma ou migrações previstas.
- Sem backfills, eliminação de dados, alterações a secrets, email, flags ou domínios.
- Produção contém dados reais: qualquer alteração ao modelo ou migração interrompe a release até backup, restauro isolado, ensaio e aprovação protegida.

## Release gates
Branch dedicada, uma PR, CI completo, Preview validado e diff revisto. Não integrar nem publicar em Produção sem confirmação explícita depois dos gates.
