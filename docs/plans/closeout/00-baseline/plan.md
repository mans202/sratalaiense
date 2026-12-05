# Plano 00 — Reconciliação do estado real

Estado: parcialmente executado; manter como checklist de referência.  
Objetivo: estabelecer uma única fonte de verdade antes de alterar funcionalidades.

## Trabalho

- [x] Confirmar release publicada v0.70, PR #232, commit de produção, migração, backup/restore rehearsal e deployment READY.
- [x] Registar as necessidades v0.71–v1.0 e criar planos individuais.
- [x] Reconciliar a documentação do roadmap e contexto permanente.
- [ ] Confirmar SHA live de main e comparar com o commit exato servido em produção antes de cada release.
- [ ] Reconciliar releases v0.61–v0.69 com PRs, commits, workflows, deployments e documentação.
- [ ] Mapear requisitos originais para páginas, APIs, modelos Prisma, permissões e testes.
- [ ] Rever PRs Draft antigas (#185, #189 e outras encontradas), reaproveitando apenas alterações ainda válidas; não fechar PRs sem comparar o conteúdo.
- [ ] Validar os quatro pontos da auditoria direcionada: refresh dos ciclos, contagem acima de 50, navegação por permissões efetivas e consistência Blob/DB.
- [ ] Construir matriz de requisitos entregue/parcial/pendente/defeito com evidência.

## Critérios de saída

- Nenhuma funcionalidade é reimplementada sem comparação com o código existente.
- Roadmap e release docs reconciliados.
- Factos verificados separados de inspeção estática, hipóteses e dependências externas.
- Nenhuma alteração a dados ou produção nesta fase.

## Gates

- Revisão de código e testes focada nas áreas alteradas.
- Não declarar auditoria integral nem pentest se não tiver sido percorrido todo o âmbito.
- Registar bloqueios e próxima ação concreta em `RELEASE_STATUS.md`.
