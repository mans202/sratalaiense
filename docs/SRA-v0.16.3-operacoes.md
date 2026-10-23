# SRA v0.16.3 — Runbook operacional de validação e rollback

## Antes de publicar
1. Confirmar SHA exato, branch `main`, ambiente Vercel e estado `READY` do build candidato.
2. Confirmar migrations aplicadas em `_prisma_migrations`; não executar `prisma db push` em produção.
3. **Bloqueante:** obter backup verificável e ensaiar restauro num ambiente isolado, com registo de data, responsável e resultado. A listagem Prisma consultada em 2026-10-23 não apresentou backups.
4. Confirmar testes `npm test`, `npx tsc --noEmit`, `npx prisma validate` e build no SHA candidato.
5. Não publicar mudanças destrutivas de schema sem janela de manutenção e plano de reversão de dados.

## Smoke tests sem modificar dados reais
- Visitante: acesso a /login e /recuperar-password; verificar HTTPS e ausência de dados privados.
- ADMIN: acesso a administração, atletas, equipas, treinos, jogos e avaliações.
- COORDINATOR: acesso aos módulos desportivos, sem poderes administrativos indevidos.
- COACH: apenas equipas/atletas atribuídos; confirmar 403/negação para recursos alheios.
- GUARDIAN: apenas atletas ligados; confirmar negação de escrita e acesso a outros atletas.
- Validar formulários, mensagens de erro, navegação por teclado e layouts 320/375/768/1440 px.
- Utilizar utilizadores e dados sintéticos em staging. Não testar escritas destrutivas em produção.

## Observabilidade
- Registar deployment ID, commit SHA, hora, responsável e URL.
- Verificar logs de build e funções na Vercel para falhas 5xx, erros de autenticação e Prisma.
- Verificar disponibilidade da aplicação e respostas dos percursos públicos.
- Não colocar passwords, tokens ou dados pessoais nos logs nem em capturas de ecrã.

## Rollback
1. Se surgir erro crítico, suspender novas publicações e recolher logs/ID.
2. Identificar último deployment `READY` comprovadamente compatível com o schema atual.
3. Restaurar alias através do mecanismo de rollback da Vercel apenas após confirmar compatibilidade da base de dados.
4. Repetir smoke tests; registar incidente e SHA de origem/destino.
5. Rollback de código **não** reverte migrações nem dados; recuperação da BD exige procedimento próprio e backup testado.

## Registo de evidências a preencher
| Gate | Evidência | Responsável | Estado |
| --- | --- | --- | --- |
| Backup e restauro | Link interno para registo seguro | A atribuir | BLOQUEADO |
| E2E por perfil | Execução e screenshots sem dados reais | A atribuir | PENDENTE |
| Smoke tests | URL, SHA, respostas e hora | A atribuir | PENDENTE |
| CI e build | Link para execução no SHA final | A atribuir | PENDENTE |
| Rollback | Deployment anterior e compatibilidade | A atribuir | PENDENTE |
