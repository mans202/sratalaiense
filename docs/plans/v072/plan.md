# v0.72 — Identificação do atleta

Estado: implementação iniciada na branch `feat/v072-athlete-full-and-display-name` após publicação verificada da v0.71.
Base: `aee745d2bd72a0d466daf361274b5996a4004724`.

## Objetivo
Separar identidade oficial e nome de apresentação sem quebrar integrações existentes nem perder dados.

## Modelo de dados e compatibilidade
- Adicionar `Athlete.fullName` obrigatório: nome completo/oficial.
- Adicionar `Athlete.displayName` opcional: nome habitual, alcunha ou nome de utilização.
- Manter temporariamente `Athlete.name` como alias de apresentação legado, calculado/atualizado pela trigger como `displayName || fullName`, para que clientes e consultas existentes passem a mostrar o nome de utilização. A remoção do campo legado fica fora desta release.
- Migração aditiva: criar `fullName` com default temporário, preencher todos os registos existentes com o valor atual de `name`, manter `fullName` obrigatório e criar `displayName` nullable. Não impor limites que possam rejeitar nomes históricos durante o backfill; a validação de 2–120 caracteres é aplicada a novos writes.
- Proteger a sincronização durante a transição: writes novos de `fullName`/`displayName` atualizam o alias `name`; writes antigos apenas em `name` atualizam `fullName` e limpam `displayName`. Cobrir com testes PostgreSQL.
- Nome de utilização vazio/null deve recorrer a `fullName` nas interfaces correntes.

## Regras de apresentação
- Documentos oficiais, exportações legais e dados formais: `fullName`.
- Listagens correntes, convocatórias, cabeçalhos de perfil e apresentação no jogo: `displayName || fullName`.
- Pesquisa deve encontrar ambos os campos; ordenação deve ser estável e previsível.
- Evitar mostrar simultaneamente nome completo e nome de utilização em contextos apertados; usar o nome completo como detalhe/tooltip apenas quando acrescenta valor.
- Não alterar nomes de utilizadores, treinadores, clubes ou adversários; a alteração é apenas para Athlete.

## Inventário obrigatório de superfícies
- Criação/edição/administração de atletas e importação.
- APIs de atletas, avaliação, histórico, planeamento e resumo desportivo.
- Avaliações, seletor de atleta, listagens, histórico e PDF de avaliação.
- Competições/jogos, convocatórias, estatísticas, relatório e PDF de ficha de jogo.
- Área do atleta e área do encarregado de educação.
- Notificações, emails e modelos de mensagens que incluam atleta.
- Pesquisa, ordenação, filtros, exportações e relatórios.

## Segurança
- Não alargar acesso por mudança de nome/campos.
- Preservar isolamento de clube, equipas atribuídas aos treinadores e relação de guardião ao atleta.
- Validar no servidor qualquer campo recebido; limitar ambos os nomes a 120 caracteres, remover apenas whitespace periférico e rejeitar valores inválidos.
- APIs de resposta devem evitar expor campos não necessários a cada perfil.

## Testes obrigatórios
- Migração em PostgreSQL sintético com cópia de registos legados; contar e comparar todos os valores antes/depois.
- Writes legados por `name`, writes novos por `fullName`, writes simultâneos, e fallback de `displayName`.
- Acentos, nomes compostos, espaços, homónimos, limites de comprimento e Unicode.
- Testes de criação/edição, pesquisa, ordenação, convocatória, avaliação, histórico, PDFs e notificações.
- Matriz SUPER_ADMIN, CLUB_MANAGER, ADMIN, COORDINATOR, ADMINISTRATIVE, COACH e GUARDIAN; validar isolamento multi-clube e coach/team scope.
- TypeScript, Prisma validate, unit, integração PostgreSQL, build, E2E desktop/tablet/mobile e WCAG 2.2 AA.

## Migração e publicação
- Sem operações destrutivas; migração aditiva e compatibilidade do campo legado.
- Preview com DB isolada e dados sintéticos representativos.
- Antes de produção: backup cifrado, restauro isolado, rehearsal da migração exata e validação da identidade da DB através de GitHub Actions.
- Rollback documentado; não tentar reverter apagando os campos novos se já tiverem recebido valores.
- Merge/deploy automático apenas com todos os gates verdes.
- Após publicação, verificar domínios, criação/edição, listagens, avaliações, convocatórias, perfil do atleta e PDFs.

## Critérios de saída
- Todos os atletas existentes mantêm o nome atual em `fullName` e `name`.
- O nome de utilização pode ser definido e editado separadamente.
- As interfaces correntes usam `displayName || fullName`; documentos oficiais usam `fullName`.
- Nenhuma permissão ou relação de clube/equipa/guardião foi alargada.
- Nenhuma referência relevante continua a depender apenas do nome errado.
