# Exportação manual PostgreSQL — procedimento condicionado

**Estado:** não executado. O plano Prisma atual não inclui backups automáticos. Este procedimento só funciona se a ligação disponibilizar acesso PostgreSQL direto compatível com `pg_dump`; a existência de uma API key Prisma não é prova desse acesso.

## Preparação
- Obter uma **connection string direta** de PostgreSQL por canal seguro. Não a guardar no repositório, tickets, logs ou histórico do terminal.
- Executar numa máquina controlada com `pg_dump`, `pg_restore` e `psql` instalados e versão compatível com o servidor.
- Garantir armazenamento cifrado e acesso restrito ao ficheiro; o dump pode conter dados pessoais de atletas.
- Confirmar que há espaço suficiente, que o utilizador tem permissões de leitura e que o servidor aceita ligações externas.

## Exportação (sem alterar dados)
Definir `DATABASE_URL_DIRECT` no ambiente seguro, sem imprimir o valor.

```bash
umask 077
mkdir -p backups
pg_dump --dbname="$DATABASE_URL_DIRECT" --format=custom --no-owner --no-acl --file="backups/sra-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Verificar código de saída, tamanho não nulo e catálogo do arquivo:

```bash
pg_restore --list backups/sra-YYYYMMDDTHHMMSSZ.dump > /dev/null
sha256sum backups/sra-YYYYMMDDTHHMMSSZ.dump
```

Não enviar o dump para GitHub nem partilhá-lo no chat.

## Teste de restauro — exclusivamente isolado
1. Criar uma base de dados de teste **vazia e separada** da produção.
2. Confirmar visualmente o hostname e o nome da base de dados de destino.
3. Restaurar com `pg_restore --dbname="$RESTORE_DATABASE_URL" --no-owner --no-acl --exit-on-error arquivo.dump`.
4. Validar tabelas, contagens e permissões sem expor dados pessoais; destruir o ambiente de teste após validação.
5. Registar data, operador, checksum e resultado em local interno seguro.

**Nunca usar a URL de produção como `RESTORE_DATABASE_URL`.** O rollback Vercel não restaura dados.

## Estado SRA em 2026-10-23
- Backups automatizados consultados: nenhum.
- String de ligação existente: identificador registado, mas não foi recuperado segredo nem verificado acesso PostgreSQL direto.
- Ferramenta `pg_dump` não instalada no ambiente de execução desta sessão.
- Exportação e restauro: **não realizados**.
