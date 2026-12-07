# Runbook — rollback de aplicação

## Princípio

O rollback de código deve apontar para um deployment anterior que esteja READY e associado ao projeto correto. Um rollback Vercel não reverte automaticamente alterações à base de dados.

## Antes da release

- Identificar o deployment production atual e o deployment anterior utilizável.
- Confirmar que o deployment anterior é rollback candidate.
- Registar os SHAs e deployment IDs.
- Confirmar backup recente e restauro isolado.
- Rever compatibilidade retroativa de qualquer alteração de schema.

## Rollback de aplicação

1. Abrir o projeto Vercel `sratalaiense`.
2. Identificar o deployment anterior READY e confirmar o respetivo SHA.
3. Promover/reativar esse deployment através da ação de rollback do Vercel.
4. Confirmar que o alias www aponta para o deployment restaurado.
5. Confirmar que o apex continua a redirecionar para www com HTTP 308.
6. Executar smoke tests de homepage, login e APIs privadas.
7. Confirmar logs de runtime sem novos erros e registar o resultado.

## Rollback de base de dados

- Não assumir que um rollback Vercel reverte schema.
- Preferir migrações expand/contract e correções forward quando compatíveis.
- Se a base de dados tiver sido alterada de forma incompatível, parar escritas e seguir o runbook de backup/restauro com decisão explícita do responsável.
- Nunca restaurar um backup sobre produção automaticamente.
- Uma restauração de produção exige janela de manutenção, referência de backup, validação do impacto e autorização específica.

## Fecho

Registar causa, deployment anterior, SHA, duração, smoke tests, impacto e ações preventivas em RELEASE_STATUS e no registo de incidentes.
