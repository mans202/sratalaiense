# v0.69 — Correções técnicas e integridade

Estado: alterações integradas no `main`; regressão incluída na validação da v0.71.
Base de referência: código existente em 5 de dezembro de 2026.

## Âmbito e reconciliação

1. **Atualização do planeamento:** a página incrementa `cyclesRevision` após criar treinos e associar treinos a microciclos; a consulta dos ciclos depende dessa revisão.
2. **Contagem de treinos:** a API calcula o total real através de `_count.trainings` e devolve `trainingCount`. A lista incluída é limitada aos 50 mais recentes; a UI apresenta o total e informa quando só mostra os 50.
3. **Navegação por permissões:** `app/global-navigation.tsx` consulta `currentClubScope` e `canPerformClubAction` para filtrar as áreas desportivas pela permissão efetiva de visualização.
4. **Retenção Blob/DB:** `app/api/family/documents/retention/route.ts` marca o documento expirado numa transação antes de chamar `del()`; só limpa `blobPath` depois da eliminação do objeto. Se a eliminação falhar, a referência fica disponível para retry.

## Validação pendente nesta reconciliação

- Confirmar por testes automatizados que os quatro fluxos acima se mantêm.
- Testar ciclo com mais de 50 treinos: total exato, lista limitada e mensagem explícita.
- Testar permissões efetivas e isolamento por clube em navegação e endpoints.
- Simular falha de transação, falha Blob e retry idempotente.
- Não declarar esta release funcionalmente validada apenas por inspeção estática.

## Dados e publicação

As alterações Prisma não são necessárias para o comportamento descrito. Qualquer alteração futura de schema exige Preview DB isolada, backup cifrado, ensaio de restauro e plano de rollback.
