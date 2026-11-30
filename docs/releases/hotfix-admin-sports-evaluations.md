# Hotfix — Administração Desportiva e Avaliações

## Objetivo
Corrigir e completar os fluxos de gestão em `/admin/desporto` e avaliação em `/avaliacoes`, com permissões coerentes para treinadores, navegação eficiente e preservação do histórico.

## Base
- Branch de trabalho: `hotfix/admin-sports-evaluations`
- Base: `main` em `f7c8fd7bc08beb1639042902fba31a100be8b267`
- Estratégia: hotfix sem merge, migração ou deploy de produção sem autorização explícita.

## Âmbito — /admin/desporto
1. Permitir ao treinador associar atletas às equipas/escalões a que está atribuído.
2. Permitir selecionar o escalão no formulário de criação do atleta e criar o atleta + associação numa operação consistente.
3. Permitir que um treinador tenha várias associações de equipa (o modelo atual já suporta N:N); rever UI, endpoints e permissões.
4. Adicionar filtros de estado ativo/inativo e equipa/escalão, incluindo opção explícita “Sem escalão”.
5. Adicionar ordenação nas colunas relevantes da listagem de atletas.
6. Adicionar paginação com 10, 15, 20 e Todos, mantendo filtros e ordenação.
7. Permitir eliminação controlada de atletas, com confirmação e verificação de dependências. Não eliminar histórico desportivo/financeiro/documental em cascata; bloquear a eliminação física quando existirem dependências protegidas e explicar como resolver.
8. Alinhar o estado de carregamento com o padrão global do website, visível no contexto do conteúdo e não perdido no fim da página.
9. Permitir eliminação controlada de equipas, com verificação de dependências e sem cascatas destrutivas.
10. Paginar associações atuais com 10, 15, 20 e Todos.

## Âmbito — /avaliacoes
1. Permitir selecionar e guardar múltiplas posições.
2. Preencher automaticamente a data de nascimento a partir da ficha do atleta.
3. Quando a data é corrigida na avaliação, atualizar também a ficha do atleta de forma validada e transacional.
4. Permitir escolher modelos de campo Futebol 11, Futebol 7 e Futebol 5, com representação visual coerente.

## Compatibilidade e dados
- Preservar associações e histórico existentes.
- Preservar avaliações antigas que tenham uma única posição em texto.
- Evitar migração de base de dados se for possível manter compatibilidade usando o campo `Evaluation.position` existente com um formato versionado e leitura retrocompatível. Se a implementação exigir alteração de schema, parar e apresentar plano de migração separado antes de avançar.
- Eliminações devem ser explícitas, auditáveis quando aplicável e protegidas contra cascatas sobre avaliações, jogos, presenças, documentos e dados financeiros.
- Revalidar permissões no servidor; esconder controlos na UI não é controlo de segurança.
- Treinadores só podem gerir associações nas equipas atribuídas e atletas do mesmo clube.

## Critérios de aceitação — gestão desportiva
- COACH vê e gere todas as suas equipas atribuídas, sem limite artificial a uma equipa.
- COACH pode associar atleta existente a uma equipa atribuída; não pode associá-lo a equipa de outro clube ou equipa não atribuída.
- Ao criar atleta como COACH, é possível selecionar uma das suas equipas e a criação + associação é atómica.
- Filtros combinam corretamente: ativo/inativo, equipa específica, todas e sem escalão.
- Ordenação é estável e previsível, sem perder filtros.
- Paginação respeita 10/15/20/Todos e reinicia página quando filtros mudam.
- Eliminação de atleta/equipa mostra confirmação e dependências; histórico protegido nunca é apagado em cascata.
- Associações atuais paginam corretamente e o filtro por equipa continua funcional.
- Loading usa o padrão comum do website e é apresentado no início/área de conteúdo.

## Critérios de aceitação — avaliações
- É possível selecionar zero, uma ou várias posições permitidas.
- Avaliações antigas com posição única continuam legíveis e editáveis.
- Ao selecionar atleta, a data de nascimento é preenchida com a data da ficha.
- Ao guardar data diferente, a ficha do atleta e a avaliação ficam sincronizadas; em erro, nenhuma fica parcialmente atualizada.
- Modelos Futebol 11/7/5 alteram a representação do campo e mantêm posições selecionáveis por rato/teclado.
- Dados de avaliação continuam isolados por clube/equipa e permissões.

## Plano de testes
### Unitários
- Parsing/serialização de posições legadas e múltiplas posições.
- Validação de formato de campo e data de nascimento.
- Helpers de ordenação, filtros e paginação (incluindo “Todos” e “Sem escalão”).
- Política de eliminação com e sem dependências.

### Integração
- COACH associado a duas ou mais equipas.
- COACH associa atleta existente apenas às próprias equipas.
- Criação de atleta + membership na mesma transação.
- Rejeição de equipa/atleta de outro clube e equipa não atribuída.
- Eliminação de atleta/equipa bloqueada quando existem dependências protegidas.
- Atualização transacional da data de nascimento em POST/PATCH de avaliação.
- Compatibilidade de avaliações antigas.

### E2E / acessibilidade
- Fluxos completos de criação, associação, filtro, ordenação, paginação e eliminação.
- Avaliação com múltiplas posições e troca entre Futebol 11/7/5.
- Verificação de loading, foco, labels, teclado e viewport mobile.
- Regressão dos perfis SUPER_ADMIN, CLUB_MANAGER, ADMIN, COORDINATOR, ADMINISTRATIVE, COACH e GUARDIAN.

## Segurança de release
- PR mantida em Draft durante implementação e validação.
- Sem merge, migração de produção ou deploy de produção sem autorização explícita.
- CI completa deve estar verde antes de pedir revisão final.


## Decisões de implementação
- O esquema Prisma atual já suporta várias equipas por treinador através de `CoachAssignment` (chave composta `teamId + userId`); o hotfix reforça os fluxos de UI/API sem alterar o modelo.
- A criação de atleta pelo treinador exige a seleção de uma equipa que lhe esteja atribuída; atleta e associação são criados na mesma transação.
- Treinadores podem associar atletas do mesmo clube apenas às equipas que lhes estão atribuídas. A lista apresentada é limitada ao clube ativo.
- Eliminação física de atleta/equipa é bloqueada quando existem dependências históricas. Apenas as associações diretas são removidas, dentro de uma transação; não há cascata sobre avaliações, jogos, presenças, documentos ou financeiro.
- As posições e o modelo de campo são guardados no campo `Evaluation.position` existente como JSON versionado; posições históricas em texto simples continuam a ser lidas. Não é necessária migração de schema.
- A data de nascimento é carregada da ficha do atleta; alterações são gravadas na ficha e na avaliação na mesma transação.
- O loading de `/admin/desporto` reutiliza o componente visual global `app/loading.css`.

## Implementação iniciada
- [x] Branch `hotfix/admin-sports-evaluations` criada a partir de `main` em `f7c8fd7`.
- [x] PR #186 aberta em Draft.
- [x] Filtros, ordenação, paginação, associações e controlos de eliminação implementados na interface.
- [x] APIs de criação/associação e eliminação segura implementadas.
- [x] Múltiplas posições, modelos de campo e sincronização da data de nascimento implementados.
- [x] Testes unitários de compatibilidade de posições acrescentados.
- [ ] CI completa, integração, E2E e acessibilidade — pendentes de execução válida num runner.
- [ ] Revisão final e autorização de release.

## Nota de CI
A primeira execução observada no commit `8e2725d` terminou em falha com o job `verify` sem passos e sem logs disponíveis (o download de logs devolveu BlobNotFound). Não foi feito retry automático sem evidência de runner atribuído. A validação deve ser retomada quando existir uma execução real com runner e logs.
