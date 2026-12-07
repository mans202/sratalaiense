# v0.74 — Autonomia do treinador na gestão desportiva

Estado: implementação em curso na branch `feat/v074-coach-sports-autonomy`.
Base: `6d23606c3d557b54b8b631e8b300e5380ce36c36`.

## Objetivo

Aplicar o feedback do treinador: permitir que o treinador resolva autonomamente os erros de registo e gira os elementos desportivos das equipas que lhe estão atribuídas, sem depender de um administrador para operações correntes.

## Âmbito

1. **Jogos e fichas**
   - Treinadores podem fechar e reabrir fichas das equipas atribuídas.
   - Fechar/reabrir não exige motivo; uma nota de auditoria é opcional.
   - Eliminar jogo significa arquivar logicamente, com confirmação; histórico e estatísticas não são apagados.
   - Recuperar jogo arquivado também fica disponível ao treinador.
   - Todas as operações continuam registadas em auditoria.

2. **Estatísticas**
   - Estatísticas coletivas e individuais só incluem jogos com estado desportivo `COMPLETED` e ficha `CLOSED`.
   - Reabrir uma ficha retira imediatamente o jogo das estatísticas; voltar a fechar repõe os dados corrigidos.
   - O histórico de jogos e estatísticas de fichas abertas não é apagado.
   - **Compatibilidade histórica:** a v0.71 inicializou deliberadamente todas as fichas existentes como `OPEN`, sem inferir fechos. Esta release não altera esse histórico nem faz backfill; jogos antigos só entram nas estatísticas depois de uma pessoa autorizada os fechar explicitamente.

3. **Treinos**
   - Treinadores podem criar, editar e eliminar sessões nas equipas atribuídas.
   - A eliminação mantém a autorização e o âmbito por clube/equipa já existentes.

4. **Macrociclos, mesociclos e microciclos**
   - Treinadores podem criar, editar e eliminar ciclos nas equipas atribuídas.
   - A interface disponibiliza eliminação apenas quando não existem ciclos subordinados nem treinos associados.
   - A API mantém a validação transacional de dependências.

5. **Avaliações**
   - Não alargar permissões de publicação, supervisão ou eliminação de avaliações.
   - Preservar as regras atuais entre COACH e COORDINATOR.

## Segurança e integridade

- Permissões verificadas no servidor através de `canPerformClubAction`.
- O COACH só atua nas equipas presentes em `CoachAssignment`.
- Isolamento por clube mantido em leituras e mutações.
- GUARDIAN não recebe permissões de gestão desportiva.
- Jogos continuam protegidos por arquivo lógico e triggers da v0.71; não há eliminação física.
- Motivo de operação opcional, mas o ator, instante, ação e contexto continuam auditados.
- Sem alterações ao schema Prisma ou migrações nesta release.

## Testes obrigatórios

- Fechar/reabrir/arquivar/recuperar jogo como COACH autorizado.
- Bloquear as mesmas ações para treinadores sem atribuição e utilizadores de outros clubes.
- Verificar que fichas OPEN não entram em estatísticas e fichas CLOSED entram.
- Verificar que reabrir remove estatísticas e voltar a fechar as recalcula.
- Verificar a mesma regra em histórico individual do atleta.
- Criar, editar e eliminar treinos como COACH; bloquear outras equipas.
- Eliminar microciclo vazio; bloquear eliminação de ciclos com dependências.
- Matriz de permissões e regressões GUARDIAN/COORDINATOR/ADMIN/SUPER_ADMIN.
- TypeScript, Prisma validate, unit, integração PostgreSQL, build, E2E e WCAG aplicável.

## Publicação

- Sem migração de base de dados.
- Preview e CI no SHA exato da PR.
- Backup e rollback de deployment preparados segundo as gates do projeto.
- Produção apenas depois de todos os gates verdes; manter os domínios atuais.
