# v0.62 — Notificações automáticas e acompanhamento

Estado: em desenvolvimento.  
Base: `main` em `765caf676b138c2ccfd4bd4272259b4916b0fa4a`.  
Branch: `feat/v062-communication-experience`.

## Objetivo

Evoluir a comunicação existente sem duplicar o módulo de avisos. A área `/avisos`, a caixa `/notificacoes`, recibos de leitura e a fila de email já existem. A lacuna identificada é a ausência de notificações internas genéricas ligadas automaticamente aos acontecimentos desportivos: atualmente `Notification` depende obrigatoriamente de `Announcement`.

A v0.62 introduz notificações automáticas na aplicação, com ligações diretas ao contexto, sem enviar emails automaticamente nesta release.

## Eventos abrangidos

1. Convocatória publicada/confirmada para um jogo.
2. Avaliação individual publicada.
3. Alteração relevante de jogo (data, hora, recinto ou estado).
4. Treino cancelado ou alterado de forma relevante.

Só emitir eventos depois de a operação de origem ser confirmada. Não notificar rascunhos, operações falhadas ou alterações sem impacto para o destinatário.

## Destinatários e privacidade

- Encarregado de educação: apenas notificações sobre atletas ligados através de `GuardianLink`; nunca incluir notas internas, observações privadas ou dados de outros atletas.
- Treinador: apenas equipas atribuídas através de `CoachAssignment`.
- Staff: apenas utilizadores ativos do clube e com permissões de leitura da área relacionada.
- Não alargar o âmbito com filtros fornecidos pelo cliente; autorização e seleção de destinatários sempre no servidor.
- Mensagens curtas e minimizadas; detalhes sensíveis apenas depois de abrir o ecrã de origem e validar novamente a autorização.
- Não criar notificações para utilizadores inativos, associações revogadas ou clubes inativos.

## Experiência

- Caixa `/notificacoes` unificada para avisos e eventos automáticos.
- Tipo de evento, data, estado lida/não lida e nome da equipa quando autorizado.
- Ligação direta para jogo, convocatória, avaliação ou treino.
- Filtros por tipo e estado, pesquisa e paginação.
- Marcar como lida sem duplicar registos nem alterar o estado do evento original.
- Estados vazios, erro e carregamento acessíveis; teclado e mobile-first.

## Dados e arquitetura

- Generalizar o modelo de notificação para suportar eventos não associados a um aviso, preservando todos os registos históricos.
- Chave idempotente por evento e destinatário para impedir duplicações em retries.
- Criar a notificação na mesma transação da operação de origem sempre que possível; caso contrário, usar evento/outbox persistente com retry seguro.
- Não enviar emails/SMS/push nesta release. A fila atual de email continua reservada ao módulo de avisos.
- Migração aditiva, com ensaio em Preview e verificação de preservação dos registos existentes. Não executar SQL manual em produção.

## Critérios de aceitação

1. Cada evento abrangido gera uma notificação apenas para destinatários elegíveis.
2. Repetir a mesma operação ou processar novamente um evento não duplica notificações.
3. Nenhum encarregado recebe dados de outro atleta ou rascunhos de avaliação.
4. Treinadores só recebem eventos das equipas atribuídas.
5. Links profundos revalidam autorização no destino e não expõem IDs fora do âmbito.
6. Marcar como lida é idempotente e não altera o conteúdo original.
7. Avisos históricos e respetivos recibos de leitura permanecem intactos após migração.
8. Testes unitários e de integração cobrem seleção de destinatários, idempotência, isolamento multi-clube e falhas transacionais.
9. E2E cobre perfis ADMIN/COACH/GUARDIAN, desktop/tablet/mobile e WCAG 2.2 AA.
10. Sem envio real de emails nos testes.

## Plano de execução

1. Mapear os handlers existentes de convocatórias, avaliações, jogos e treinos; identificar pontos de confirmação transacional.
2. Desenhar a migração aditiva e validar compatibilidade com dados históricos.
3. Implementar serviço único de notificação de eventos com política de destinatários e idempotência.
4. Adaptar API e caixa de entrada para o modelo unificado.
5. Integrar eventos por etapas, com testes focados por domínio.
6. Validar migração em Preview isolado, CI, E2E e segurança multi-clube.
7. Abrir PR e publicar apenas com gates verdes, Preview validado e fluxo protegido de migração.

## Fora de âmbito

- Substituir ou reescrever a gestão de avisos e a fila de email existentes.
- Email automático, SMS, push ou WhatsApp.
- Mensagens privadas/chat em tempo real.
- Alterações ao domínio oficial.
- Qualquer migração destrutiva ou reescrita de notificações históricas.
