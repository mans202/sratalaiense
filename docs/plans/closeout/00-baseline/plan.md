# Plano 00 — Reconciliação do estado real

Estado: planeado  
Objetivo: estabelecer uma única fonte de verdade antes de alterar funcionalidades.

## Trabalho
- Confirmar SHA de `main`, release efetivamente publicada e deployment READY.
- Reconciliar releases v0.61–v0.68 com PRs, commits, workflows, deployments e documentação.
- Mapear requisitos originais para páginas, APIs, modelos Prisma, permissões e testes.
- Rever PRs Draft antigas (#185, #189 e outras encontradas), reaproveitando apenas alterações ainda válidas; não fechar PRs sem comparar o conteúdo.
- Registar os quatro defeitos concretos já identificados na auditoria: refresh dos ciclos, contagem limitada a 50, navegação sem permissões efetivas, retenção Blob/DB.
- Registar as novas necessidades de atleta, competição, jornada, jogo e ficha.
- Distinguir factos verificados, hipóteses e dependências externas, incluindo o documento SCP original.

## Critérios de saída
- Matriz entregue/parcial/pendente/defeito com evidência para cada requisito.
- Nenhuma funcionalidade é reimplementada sem comparação com o código existente.
- Roadmap e release docs reconciliados.
- Nenhuma alteração a dados ou produção nesta fase.

## Gates
- Revisão de código e testes focada nas áreas alteradas.
- Não declarar auditoria integral se não tiver sido percorrido todo o âmbito.
