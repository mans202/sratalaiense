# v0.69 — Correções técnicas e integridade

Estado: planeado  
Dependência: Plano 00 concluído.

## Âmbito
1. Atualizar a hierarquia de ciclos após criar/associar treinos sem reload manual.
2. Corrigir a contagem de treinos por ciclo; a API não pode apresentar um máximo de 50 como total real. Implementar count/paginação ou rótulo explícito de limite.
3. Alinhar a navegação com permissões efetivas configuradas por clube, preservando SUPER_ADMIN, impersonation e acesso direto autorizado.
4. Corrigir a retenção de documentos privados para que a eliminação do Blob não possa deixar um registo DB válido a apontar para ficheiro inexistente. Preferir fluxo durável pós-commit/outbox ou mecanismo equivalente com retry idempotente.

## Testes obrigatórios
- Teste de escrita/leitura real da associação de treino e atualização imediata da UI.
- Mais de 50 treinos num ciclo e contagem correta.
- Matriz de permissões de navegação por papel, clube e override; confirmar também autorização server-side.
- Falha de transação, falha Blob, retry e idempotência da retenção.
- Regressão tenant/coach e desktop/mobile.

## Dados e publicação
- Sem migração se for possível; qualquer alteração de schema exige justificativa, Preview DB isolada, backup/restauro ensaiado e plano de rollback.
- CI, Preview, revisão do diff e smoke tests antes do merge.
- Publicar e verificar produção antes de iniciar v0.70.
