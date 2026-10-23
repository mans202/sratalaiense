# Baseline da base de dados de produção — SRA

A base de dados já contém tabelas criadas manualmente. **Não** aplicar uma migração inicial com CREATE TABLE sobre esta base de dados.

## Verificação SQL (apenas leitura)

Executar cada consulta separadamente no SQL Editor Prisma:

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name;
```

```sql
SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name, ordinal_position;
```

```sql
SELECT migration_name, finished_at, rolled_back_at FROM public."_prisma_migrations" ORDER BY started_at;
```

A terceira consulta pode falhar com relation does not exist: nesse caso, registar ausência de histórico.

## Preparação da baseline (fora da produção)

1. Obter snapshot/backup recuperável e validar a restauração.
2. Comparar esquema real (incluindo constraints, índices, enums e relações) com `prisma/schema.prisma`.
3. Criar uma migração inicial reproduzível num ambiente isolado com `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` (Prisma 6).
4. Testar a migração numa base **vazia** de ensaio; confirmar que cria o esquema esperado.
5. Se, e apenas se, a produção corresponder à baseline, registar a baseline como aplicada com `prisma migrate resolve --applied <nome_da_migracao>`, usando ligação de produção e aprovação controlada. **Não executar** `migrate resolve` enquanto houver drift.
6. Para diferenças existentes, criar migrações incrementais idempotentes e rever cada instrução SQL antes de `migrate deploy`.
7. Só então ativar o workflow manual `production-db-migrate.yml`.

## Regras de segurança

- Nunca usar `prisma db push --accept-data-loss` em produção.
- Não executar `prisma migrate reset` em produção.
- Nunca adicionar credenciais a commits ou logs.
- Não assumir que uma tabela existente corresponde ao modelo Prisma.
- O workflow de produção exige um secret de GitHub, aprovação de ambiente quando configurada e backup validado.
