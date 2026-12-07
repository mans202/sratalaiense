# Runbook — smoke tests pós-deployment

## Regras

- Usar apenas pedidos read-only em produção.
- Não criar, editar, eliminar, publicar, desativar ou validar dados reais para testar.
- Não usar endpoints de teste nem fixtures na produção.
- Para fluxos autenticados, usar uma conta de teste autorizada apenas se existir uma conta aprovada e dados não reais; caso contrário, deixar a validação humana registada.

## Checklist técnica

1. Confirmar deployment Vercel em estado READY e SHA esperado.
2. Abrir `https://www.newgameacademy.app/`; confirmar homepage e identidade New Game.
3. Abrir `https://www.newgameacademy.app/login`; confirmar formulário de autenticação.
4. Confirmar configuração do domínio apex: `newgameacademy.app` → `www.newgameacademy.app`, HTTP 308.
5. Confirmar que os aliases oficiais pertencem ao projeto `sratalaiense`.
6. Pedir uma API administrativa sem sessão, por exemplo `/api/admin/teams`; deve recusar o pedido (403), nunca devolver dados.
7. Pedir `/api/auth/me` sem sessão; deve devolver estado não autenticado, nunca informação de utilizadores.
8. Confirmar que não existem erros de runtime no deployment após os pedidos.

## Fluxos autenticados críticos

Quando existir conta de QA aprovada e dados sintéticos isolados:
- autenticação e logout;
- dashboard;
- administração desportiva;
- avaliações e relatório;
- competições, jornadas, recintos e jogos;
- planeamento e treinos;
- financeiro, com leitura apenas;
- área familiar e documentos autorizados.

Não usar contas de utilizadores reais como contas de teste.

## Evidência a guardar

Registar hora UTC, deployment ID, SHA, domínio, resultado HTTP observado, fluxo verificado e eventuais erros. Não registar cookies, tokens, passwords, emails pessoais ou dados clínicos/documentais.
