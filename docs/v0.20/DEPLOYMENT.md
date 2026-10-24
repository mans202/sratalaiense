# v0.20 — checklist de publicação e recuperação

## Antes de qualquer alteração de produção

- [ ] Aprovar o PR e o SHA exato, incluindo migração e alterações de permissões COORDINATOR.
- [ ] CI nesse SHA: unitários, integração PostgreSQL 16, TypeScript, build e E2E nos três formatos.
- [ ] Confirmar `production-db` com revisores e restrição de branches aprovadas; confirmar existência de `PRODUCTION_DATABASE_URL` (sem imprimir/ler valor).
- [ ] Backup de produção com referência e procedimento de restauro verificado.
- [ ] Configurar base QA persistente independente para smoke antes do rollout, se exigido pelo responsável. Não usar a preview fechada a dados como prova de CRUD autenticado remoto.
- [ ] Rever custos/limites de Queues, funções e Blob, política de retenção e volume previsto; sem subscrições novas automáticas.

## Configuração

| Variável | Regra |
|---|---|
| `DATABASE_URL` | Independente por ambiente; nunca herdar produção em QA |
| `AUTH_SECRET` | Independente em QA/preview; segredo forte |
| `APP_URL` | `https://sratalaiense.vercel.app` em produção; origem segura do template |
| `EMAIL_DELIVERY_ENABLED` | `false` em CI/QA/preview. Ativar em produção apenas com autorização e configuração verificada |
| `EMAIL_PROVIDER` | `smtp` por omissão, ou `resend` |
| `SMTP_HOST/PORT/USER/PASSWORD/FROM` | SMTP existente; TLS obrigatório. `SMTP_FROM` também é remetente do Resend |
| `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` | Apenas se fornecedor Resend; webhook `/api/email/webhook` com assinatura |
| `CRON_SECRET` | Configurado sensível na Vercel; nunca versionar o valor |
| `BLOB_STORE_ID`, `BLOB_READ_WRITE_TOKEN` | Store público aprovado `sratalaiense-blob-public`; token correspondente validado antes de upload |
| `PUBLISH_PUBLIC_BRANDING` | Só `true` em build de publicação institucional autorizado. Desligar após URLs persistidas |
| `PUBLIC_BLOB_HOSTNAME`, URLs públicas | Host exato do store; PNG/JPEG/WebP sem tokens ou parâmetros |

O template de recuperação mantém o transporte institucional em produção quando a flag não está definida, para compatibilidade com v0.19. Definir explicitamente `false` pausa também os emails de recuperação: planear esta escolha com o responsável. O dispatcher de avisos exige sempre `true`.

## Ordem segura do rollout (apenas depois da aprovação)

1. Confirmar SHA final, backup e ausência de novos commits na branch. Manter produção na versão atual.
2. Executar `prisma-production-migrate.yml` selecionando a branch de release revista e o SHA exato, com `MIGRATE_PRODUCTION` e referência do backup. O environment `production-db` deve exigir aprovação. Não executar a workflow antiga `production-db-migrate.yml` (descontinuada).
3. Confirmar `prisma validate`, `migrate deploy` e `migrate status` sem falhas. Não usar `db push`, `migrate reset`, DROP ou recriar tabelas. As alterações são aditivas e compatíveis com a aplicação anterior; o trigger cobre inserts na janela de rollout.
4. Só então autorizar merge e deployment. Não promover preview ligado a base QA/inválida. Usar configuração de produção e manter a URL oficial.
5. Confirmar READY **e commit publicado**, logs, health e sessões dos quatro perfis.
6. Smoke: listar/pesquisar; rascunho sintético autorizado; detalhe; publicar apenas com destinatários de teste aprovados e transporte controlado; consulta GUARDIAN; acesso horizontal rejeitado; arquivo/restauro; ausência de duplicados; desktop/mobile; imagens públicas sem autenticação. Não enviar comunicação real durante smoke sem autorização.
7. Validar fila/cron/outbox e, se Resend, assinatura e entrega por webhook. Rever pendentes antes de ativar envio; não reenviar `ACCEPTED`, `DELIVERED` ou `UNKNOWN` cegamente.
8. Registar decisão GO apenas após smoke e gates completos.

## Recuperação

Pausar `EMAIL_DELIVERY_ENABLED` em deployment subsequente autorizado. Restaurar deployment anterior se necessário, mantendo as tabelas/colunas novas e os registos de entrega. Não executar down destrutivo. Publicações/leituras anteriores e originais de imagens permanecem preservados. Um email aceite pelo fornecedor não pode ser recolhido; SMTP ambíguo exige reconciliação manual antes de qualquer decisão de reenvio.
