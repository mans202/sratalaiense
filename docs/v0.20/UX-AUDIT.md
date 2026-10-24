# Auditoria UX — Avisos e Notificações

## Percurso observado e saúde

| Passo | v0.19 em produção | v0.20 em dados sintéticos |
|---|---|---|
| Encontrar comunicação | “Publicar avisos” orienta só para envio | “Gestão de avisos” e entrada direta para Notificações |
| Consultar histórico | Sem listagem de gestão | Pesquisa, estados, equipa, paginação e detalhe — aprovado |
| Preparar mensagem | Campos com pouca separação/hierarquia | Labels, limites, ajuda, rascunho e confirmação — aprovado |
| Publicar | Sem acompanhamento de email | Transação, outbox, destinatários e estados explícitos — aprovado com transporte simulado |
| Corrigir/arquivar | Sem CRUD completo | Edição versionada sem reenvio; arquivo reversível — aprovado |
| Ler como encarregado | Lista simples e ação de leitura | Pesquisa, filtro de leitura, contador e feedback — aprovado |
| Recuperar de erros | Mensagens genéricas e pouca recuperação | Estado distinto de vazio/erro, retry, formulário preservado — aprovado |
| Usar em mobile | Auditoria antiga limitada ao viewport cloud (1363 px) | 390 px e 768 px testados; composição dedicada e sem overflow horizontal — aprovado |

## Critérios de design aplicados

Identidade mantida: verde institucional, fundo claro, branco em cartões, tipografia e navegação existentes, emblema vetorial original. Não foram gerados logótipos nem substituídos por imagens inventadas.

Ações primárias têm hierarquia, arquivo tem confirmação e preserva histórico, o envio mostra os destinatários antes da publicação. A edição avisa que emails anteriores não são reenviados. Fechar um formulário pede decisão explícita sobre alterações não guardadas.

Os estados “em fila”, “aceite”, “entregue”, “falhou” e “envio por confirmar” têm texto, não apenas cor. A pausa de envio é visível e não finge sucesso de entrega. Erro de API não é apresentado como ausência de avisos.

Labels reais, foco visível, controlos com pelo menos 44 px, texto simples escapado, tabelas com caption/headers e scroll local, status/alert e redução de movimento. O foco entra no título ao abrir e volta à ação ao descartar. Axe WCAG A/AA sem violações nas páginas/áreas explicitamente testadas; leitura assistiva e clientes de email reais permanecem pendentes.

## Antes e depois — evidência real

### Produção v0.19, desktop cloud

![Avisos antes](evidence/avisos-v019-before.jpg)

![Notificações antes](evidence/notificacoes-v019-before.jpg)

### Build v0.20, contas e dados sintéticos

![Avisos desktop 1440](evidence/avisos-desktop.png)

![Avisos tablet 768](evidence/avisos-tablet.png)

![Avisos mobile 390](evidence/avisos-mobile.png)

![Caixa de entrada mobile](evidence/notificacoes-mobile.png)

![Template institucional mobile](evidence/email-mobile.png)

As capturas v0.20 provêm da execução Playwright do build Next real e não de um protótipo. A ausência de defeitos automáticos nas áreas alteradas não certifica o resto da aplicação.
