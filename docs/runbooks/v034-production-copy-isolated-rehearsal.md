# v0.34 — rehearsal sobre cópia isolada de produção

## Estado e autorização

O rehearsal real inicial foi concluído em 2026-10-28: workflow **399545317**, execução **40712610632**, artefacto **12827475980**. O backup AES-256 foi desencriptado, comparado byte a byte e restaurado em PostgreSQL 17. Todas as 28 contagens de tabelas, totais financeiros por clube, perfis e memberships foram preservados; as verificações de FK passaram. A migração foi aplicada apenas à cópia. Nenhum utilizador foi promovido nesse ensaio.

A transição administrativa está **em validação**, sem merge, deploy ou escrita em produção. O decisor selecionou explicitamente **o único ADMIN ativo**; o ensaio deve parar se não existir exatamente um ou já existir um SUPER_ADMIN ativo. O script fixa o User.id em memória e só publica a sua impressão SHA-256. Executa a promoção real e idempotente apenas em `restore:5432/restore_test`, verifica todos os campos de utilizador, memberships e acessos HTTP, incluindo impersonação e regresso à conta preservada.

Foram encontrados e corrigidos guardas antigos que rejeitavam os novos perfis e consultas de atletas/avisos que não aplicavam o clube. Os testes E2E cobrem a sessão SUPER_ADMIN e regressões de isolamento. **Não considerar esta documentação aprovação de release antes da CI e do ensaio administrativo concluírem.**

A migração a ensaiar é `prisma/migrations/20261027193000_v034_club_roles_branding/migration.sql`. É aditiva: acrescenta os valores `SUPER_ADMIN` e `CLUB_MANAGER` ao enum `Role` e duas cores à tabela `Club`; **não** promove nenhum utilizador.

## Invariantes de segurança (bloqueiam execução se não cumpridos)

1. Origem: credencial PostgreSQL **read-only**, armazenada como `SRA_BACKUP_DATABASE_URL` no ambiente protegido `production-backup`; utilizar a ligação apenas para `pg_dump`, com `PGOPTIONS="-c default_transaction_read_only=on -c lock_timeout=10000"`. Nunca executar `psql`, `prisma migrate`, `pg_restore` ou comandos de escrita na origem.
2. Destino: PostgreSQL 17 efémero em **serviço Docker local do GitHub Actions**, hostname fixo `restore`, base `restore_test`, sem URL parametrizável e sem qualquer ligação à produção. Não utilizar Vercel nem uma base de dados persistente como destino.
3. Executar manualmente apenas após autorização específica do decisor e aprovação do ambiente protegido. Serializar com `concurrency: production-database-backup`, `cancel-in-progress: false`. Sem triggers automáticos para este ensaio com dados reais.
4. `umask 077`; não escrever URLs, segredos, nomes de atletas ou dados pessoais nos logs. O dump só pode ser armazenado **encriptado** (AES-256 com passphrase do secret `SRA_BACKUP_PASSPHRASE`, mínimo 32 caracteres), com retenção limitada a 30 dias. Não publicar o dump desencriptado, CSVs por clube, nem artefactos com PII.
5. Não misturar o ensaio de v0.34 com migrações v0.23/v0.33: a cópia deve representar a versão efetivamente existente em produção e ter todas as migrações anteriores aplicadas. Se a origem já tiver v0.34, tiver um registo de migração v0.34 parcialmente aplicado, não tiver a migração v0.33 concluída ou apresentar alterações inesperadas ao esquema, parar e registar divergência.
6. `prisma_postgres` é uma extensão específica do fornecedor: pode ser omitida **apenas do restauro isolado** usando a lista de objetos do arquivo; o dump original deve preservá-la. Qualquer outra incompatibilidade de restauro implica NO-GO.

## Workflow manual protegido

O workflow `.github/workflows/v034-production-copy-rehearsal.yml` está registado na main. A execução usa checkout de um SHA imutável revisto do PR #102. Requer `workflow_dispatch`, a confirmação textual `REHEARSE-V034-ISOLATED`, a branch `main`, o ambiente protegido `production-backup` e os dois secrets existentes. Não possui triggers de push, pull_request ou schedule. Usa o mesmo grupo de concorrência dos backups existentes.

O registo inicial na main foi autorizado e realizado com os builds Vercel previamente bloqueados por `exit 0`; os registos automáticos ficaram CANCELED. As permissões originais do ambiente foram repostas após o primeiro rehearsal. O ensaio administrativo usa a main já permitida, sem alargar novamente acesso a secrets.

A execução protegida deverá produzir somente `RESULT.txt`, `SHA256SUMS` e o backup cifrado `source.dump.gpg` (retenção de 30 dias). Não deverá publicar os snapshots de contagens por tabela ou totais por clube; apenas resultados de comparação. Se falhar qualquer passo, o job deve falhar sem prosseguir para deploy.

## Sequência reprodutível (executar exclusivamente no runner isolado)

1. Checkout de um commit imutável do PR; confirmar SHA e hash SHA-256 do SQL da migração. Verificar o estado de `_prisma_migrations` na **cópia restaurada** e confirmar que a migração v0.34 ainda não está aplicada.
2. No runner com `postgres:17-bookworm` e serviço `restore`, executar:
   ```bash
   set -euo pipefail
   umask 077
   work="$(mktemp -d)"
   trap 'rm -rf "$work"' EXIT
   export PGOPTIONS="-c default_transaction_read_only=on -c lock_timeout=10000"
   pg_dump --dbname="$SRA_BACKUP_DATABASE_URL" --format=custom --no-owner --no-acl --file="$work/source.dump"
   unset PGOPTIONS
   pg_restore --list "$work/source.dump" >/dev/null
   printf '%s' "$SRA_BACKUP_PASSPHRASE" | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 0 --symmetric --cipher-algo AES256 --output "$work/source.dump.gpg" "$work/source.dump"
   printf '%s' "$SRA_BACKUP_PASSPHRASE" | gpg --batch --yes --pinentry-mode loopback --passphrase-fd 0 --output "$work/decrypted.dump" --decrypt "$work/source.dump.gpg"
   cmp "$work/source.dump" "$work/decrypted.dump"
   pg_restore --list "$work/decrypted.dump" | awk '!/ EXTENSION - prisma_postgres / && !/ COMMENT - EXTENSION prisma_postgres /' > "$work/restore.list"
   pg_restore --exit-on-error --single-transaction --no-owner --no-acl --use-list="$work/restore.list" --dbname="postgresql://restore_test:isolated_runner_only@restore:5432/restore_test" "$work/decrypted.dump"
   ```
3. Usar apenas a ligação fixa `postgresql://restore_test:isolated_runner_only@restore:5432/restore_test` para os passos seguintes. Gerar um **snapshot anterior** de contagens por tabela e de totais financeiros por clube (ficheiros temporários, nunca anexar ao artefacto):
   ```bash
   export PGHOST=restore PGPORT=5432 PGUSER=restore_test PGPASSWORD=isolated_runner_only PGDATABASE=restore_test
   export PGOPTIONS="-c lock_timeout=10000 -c statement_timeout=120000"
   psql -XAt -v ON_ERROR_STOP=1 -c "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename" > "$work/tables"
   snapshot() {
     while IFS= read -r t; do
       printf '%s=' "$t"
       psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM public.\"$t\""
     done < "$work/tables"
   }
   finance_snapshot() {
     psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT "clubId",count(*),coalesce(sum("amountCents"),0) FROM "FinanceCharge" GROUP BY "clubId" ORDER BY "clubId"'
     psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT "clubId",count(*),coalesce(sum("amountCents"),0) FROM "FinancePayment" GROUP BY "clubId" ORDER BY "clubId"'
     psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM "Club"; SELECT count(*) FROM "ClubMembership"; SELECT count(*) FROM "User"; SELECT count(*) FROM "Athlete"'
   }
   snapshot > "$work/counts-before"
   finance_snapshot > "$work/finance-before"
   ```
4. Validar a migração anterior e executar o SQL **numa única transação na cópia isolada**:
   ```bash
   test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='Club' AND column_name IN ('primaryColor','secondaryColor')")" = 0
   psql -X -v ON_ERROR_STOP=1 --single-transaction -f prisma/migrations/20261027193000_v034_club_roles_branding/migration.sql
   snapshot > "$work/counts-after"
   finance_snapshot > "$work/finance-after"
   cmp "$work/counts-before" "$work/counts-after"
   cmp "$work/finance-before" "$work/finance-after"
   test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='Club' AND column_name IN ('primaryColor','secondaryColor')")" = 2
   test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid WHERE t.typname='Role' AND e.enumlabel IN ('SUPER_ADMIN','CLUB_MANAGER')")" = 2
   test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated")" = 0
   ```
5. Confirmar que o restauro validou todas as FK existentes (restauro com `--exit-on-error --single-transaction`), que não houve erros nem constraints não validadas, que as contagens de **todas** as tabelas permanecem iguais e que os totais de `FinanceCharge`/`FinancePayment` são idênticos **por clube**. Verificar também que os registos de `User` mantêm os seus perfis originais: a migração não deve promover ninguém.
6. Publicar **apenas evidência não sensível**: commit, SHA-256 do SQL, hash do arquivo encriptado, número de tabelas verificadas, resultados booleanos de comparações, validação de FK, valores do enum e colunas criadas, hora UTC, versão PostgreSQL e IDs dos workflows. Nunca anexar snapshots com IDs de clubes ou dados financeiros detalhados.
7. Destruir o serviço PostgreSQL e os ficheiros temporários ao terminar. Manter somente o backup encriptado segundo a política de retenção, se autorizado.

## Critérios de GO/NO-GO

**GO para consideração da publicação**, nunca publicação automática: backup cifrado e descifrado byte a byte; restauro integral sem erros; SQL v0.34 executado apenas na cópia; contagens de todas as tabelas idênticas; totais e contagens financeiros por clube idênticos; zero constraints inválidas; novas colunas/valores presentes; nenhum utilizador promovido; CI e revisão de segurança aprovadas; autorização explícita do decisor.

**NO-GO** se falhar qualquer condição, se não for possível confirmar a identidade da origem, se houver deriva de migrações, se o restauro omitir objetos além da extensão documentada, ou se existir risco de ligação do destino à produção.

**Limitação:** o rehearsal sintético atual não substitui este ensaio com cópia representativa. A execução real requer uma ação separada, protegida e explicitamente autorizada.
