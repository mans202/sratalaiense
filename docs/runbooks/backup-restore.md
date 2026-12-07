# Runbook — backup e restauro PostgreSQL

## Workflow oficial

O workflow `.github/workflows/database-backup.yml` executa backups agendados e permite ensaios protegidos. A rotina agendada atual é diária às 03:15 UTC.

Secrets necessários no GitHub Environment `production-backup`:
- `SRA_BACKUP_DATABASE_URL`: ligação de backup read-only.
- `SRA_BACKUP_PASSPHRASE`: passphrase forte; nunca a imprimir ou guardar no repositório.

## Backup

1. Confirmar que o workflow corre em `main` e que o Environment protegido é aplicado.
2. Confirmar o passo de verificação das credenciais.
3. O dump é executado com `default_transaction_read_only=on` e lock timeout.
4. O artefacto custom PostgreSQL é cifrado com GPG AES-256.
5. O workflow desencripta o artefacto e compara byte a byte com o original.
6. O restauro de ensaio ocorre num serviço PostgreSQL isolado; nunca aceitar uma URL de produção como destino.
7. O workflow calcula SHA-256 e publica `RESTORE_VERIFIED.txt`.
8. O artefacto é retido durante 30 dias.

## Evidência recente

Em 7 de dezembro de 2026, o workflow #47831920608 terminou SUCCESS:
- exportação read-only;
- cifragem AES-256;
- verificação de desencriptação byte a byte;
- restauro numa instância PostgreSQL 17 isolada;
- artefacto cifrado publicado.

A referência do run e do artefacto deve ser atualizada em cada release.

## Restauro

1. Descarregar o artefacto cifrado e o ficheiro SHA256SUMS do run correspondente.
2. Verificar SHA-256 antes de desencriptar.
3. Obter a passphrase através do mecanismo seguro aprovado; não a colocar em comandos visíveis, issues ou logs.
4. Desencriptar para uma área temporária com permissões restritas.
5. Restaurar apenas para uma base PostgreSQL isolada, usando `pg_restore --exit-on-error --single-transaction`.
6. Confirmar tabelas, constraints e contagens de registos relevantes.
7. Executar smoke tests e validações de integridade na cópia isolada.
8. Eliminar com segurança ficheiros temporários.

## Restrições

- Nunca usar produção como destino de um ensaio.
- Nunca testar operações destrutivas sobre dados reais.
- Nunca publicar a passphrase, URL da base de dados ou dumps sem cifragem.
- Um backup válido não substitui um ensaio de restauro.
- Não executar migrações durante o restauro de rotina sem um plano específico e aprovação protegida.
