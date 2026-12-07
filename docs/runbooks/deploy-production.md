# Runbook — publicação em produção

## Âmbito

Publicação da aplicação New Game no projeto Vercel `sratalaiense`, ligada ao repositório `mans202/sratalaiense`.

- Domínio canónico: `https://www.newgameacademy.app/`.
- Apex: `https://newgameacademy.app/`, configurado com redirect HTTP 308 para www.
- Não alterar os domínios, aliases, secrets ou configurações externas durante uma release normal.

## Pré-condições

1. PRs funcionais integradas na ordem prevista e sem PR técnica abandonada.
2. CI da PR concluído com sucesso: unit, integração, Prisma validate, TypeScript, build, E2E e a11y automatizada aplicável.
3. Preview Vercel READY para o SHA exato da PR.
4. Confirmar que `main` contém o SHA aprovado.
5. Confirmar backup cifrado recente e referência do artefacto.
6. Confirmar rollback possível para um deployment production READY anterior.
7. Rever se existe migração indispensável. Se não existir, não executar workflow de migração.

## Procedimento

1. Confirmar o SHA candidato em `main`.
2. Confirmar o deployment Vercel criado para esse SHA e aguardar `READY`.
3. Confirmar `target=production`, aliases oficiais e ausência de erro de alias.
4. Se a integração Git não promover automaticamente o SHA aprovado, usar o fluxo de promoção do deployment READY existente no Vercel; não reconstruir a partir de código diferente.
5. Não alterar secrets, domínios, stores Blob ou configuração de base de dados como parte de uma release de código sem necessidade documentada.

## Verificação pós-publicação

Executar os passos de `post-deployment-smoke-tests.md`. Confirmar:
- SHA servido igual ao SHA aprovado;
- homepage e login acessíveis;
- ambos os domínios configurados corretamente;
- APIs privadas sem sessão recusam acesso;
- fluxos autenticados críticos verificados com uma conta autorizada, sem mutações de dados reais.

## Comunicação

Registar em `docs/RELEASE_STATUS.md`: versão, SHA, deployment ID, aliases, CI, backup, migrações (ou ausência), smoke tests e limitações pendentes.

Nunca declarar a release concluída apenas porque o deployment foi criado; o estado tem de ser READY e os smoke tests têm de terminar.
