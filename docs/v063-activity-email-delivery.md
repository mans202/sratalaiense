# v0.63 — Emails de atividade

Estado: implementação em curso em `feat/v063-activity-email-delivery`; validação automatizada ainda pendente.
Base: `main` em `d53428aafb2bba0b7df35d692a05f1b3e5817da2` (v0.62 publicada).
Produção: sem alterações nesta fase. Nenhum PR foi aberto, nenhum deployment/migração de produção foi executado e nenhuma configuração Vercel/secrets foi alterada.

## Objetivo

Acrescentar email às notificações automáticas da v0.62, reutilizando integralmente a infraestrutura institucional já existente. A caixa interna `/notificacoes` continua a ser o canal principal e mantém-se disponível mesmo quando o email está desativado.

Não criar uma segunda fila, segundo worker, nem outro sistema de templates ou tracking.

## Infraestrutura existente a reutilizar

- `EmailDelivery`, `EmailAttempt` e `EmailDeliveryEvent` como outbox, histórico de tentativas e eventos do fornecedor.
- `lib/email/worker.ts`: leases, idempotência, backoff, classificação RETRY/FAILED/UNKNOWN e proteção contra reenvio SMTP ambíguo.
- `lib/email/template.ts`: templates HTML/texto, escaping e validação da origem dos links.
- `lib/mail.ts`: SMTP/Resend e fail-closed através de `EMAIL_DELIVERY_ENABLED`.
- `app/api/email/worker`, `app/api/queues/email` e webhook Resend.
- A configuração de produção continua desligada até aprovação expressa dos gates de email. Os emails de atividade exigem adicionalmente `ACTIVITY_EMAIL_DELIVERY_ENABLED=true`; esta flag fica ausente/desligada por omissão e não é configurada nesta release.

## Âmbito funcional

1. Criar uma preferência por utilizador para emails de notificações desportivas.
2. Preferência inicial desligada (opt-in); nunca ativar email para todos por migração.
3. Permitir ao utilizador consultar e alterar a preferência apenas na sua própria conta.
4. Gerar uma entrega de email para uma `ActivityNotification` elegível, apenas quando a preferência está ativa.
5. Manter a notificação interna mesmo quando a preferência está desligada, o email falha ou o fornecedor está indisponível.
6. Templates PT-PT para convocatória, avaliação publicada, alteração de jogo e alteração/cancelamento de treino.
7. Links de ação apenas para a origem oficial `https://www.newgameacademy.app`; o destino volta a validar sessão e permissões.
8. Respeitar utilizadores ativos, clube ativo e relações de destinatário atuais.

## Modelo e integridade

- Evoluir `EmailDelivery` para suportar origem Announcement ou ActivityNotification, preservando todas as entregas históricas.
- Tornar a relação a Announcement opcional e adicionar relação opcional à ActivityNotification; cada entrega tem exatamente uma origem.
- Adicionar chave única por origem/destinatário e manter `idempotencyKey` globalmente única.
- Adicionar preferências de email de atividade por utilizador, com default `false`.
- Persistir contexto mínimo de destinatário na ActivityNotification: equipa, sourceType/sourceId, lista de athleteIds para Guardian e equipa de CoachAssignment para Coach. Os quatro emissores atuais só resolvem Guardians e Coaches; não alargar a audiência a Staff nesta release.
- Migração exclusivamente aditiva: sem apagar/reescrever entregas antigas; sem backfill de emails para notificações anteriores à release.
- Ensaiar a migração numa cópia isolada da base de dados de produção e provar preservação de Announcement, Notification, ActivityNotification e EmailDelivery existentes.

## Privacidade e isolamento

- Guardian: revalidar a ligação GuardianLink ao atleta concreto no momento do envio; nunca incluir dados de outro atleta, notas internas ou conteúdo privado.
- Coach: revalidar CoachAssignment à equipa concreta no momento do envio.
- Staff: não é destinatário dos quatro eventos atuais; não criar entregas para Staff sem um emissor e uma regra de autorização explícitos.
- Revalidar utilizador ativo, email válido, clube ativo e preferência ativa imediatamente antes do envio.
- Não confiar em IDs, destinatários, email ou preferências enviados pelo browser.
- Desativar/cancelar entregas pendentes se a preferência for desligada ou se a relação de acesso deixar de existir.
- Não enviar emails de notificações históricas criadas antes da v0.63.

## Fila e execução

- Generalizar o worker existente para processar entregas Announcement e ActivityNotification, sem duplicar lógica de retry/lease.
- Manter processamento idempotente e concorrência protegida por lease.
- Preservar estados ACCEPTED/DELIVERED/BOUNCED/FAILED/UNKNOWN/CANCELLED.
- Reutilizar o webhook Resend e o registo EmailDeliveryEvent para ambos os tipos.
- O envio de atividade exige simultaneamente `EMAIL_DELIVERY_ENABLED=true`, `ACTIVITY_EMAIL_DELIVERY_ENABLED=true` e preferência individual ativa. `ACTIVITY_EMAIL_DELIVERY_ENABLED=false` por omissão em desenvolvimento, CI, Preview e produção; nenhuma flag ou secret Vercel é alterada nesta fase.
- Testes usam provider mock/fake; nunca SMTP/Resend real nem destinatários reais.

## Critérios de aceitação

1. Preferência default false e isolamento por utilizador.
2. Desligar a preferência impede novas entregas e cancela pendentes ainda não iniciadas.
3. Cada ActivityNotification elegível gera no máximo uma EmailDelivery por destinatário.
4. Reprocessar eventos, filas ou webhooks não duplica entregas nem envios.
5. Falhas temporárias respeitam backoff; falhas permanentes não entram em retry infinito.
6. Um lease SMTP ambíguo nunca provoca reenvio cego.
7. Guardian e Coach (destinatários atuais) são revalidados com relações atuais e limites do clube; Staff não é acrescentado como novo destinatário.
8. Alterar a relação, desativar utilizador/clube ou retirar preferência cancela o envio pendente.
9. Templates não expõem observações privadas, notas internas ou dados de terceiros.
10. Links só apontam para o domínio oficial e o destino revalida autorização.
11. Notificações internas continuam a funcionar com email desativado.
12. Testes unitários, integração, TypeScript, build, E2E desktop/tablet/mobile e WCAG 2.2 AA.
13. Migração ensaiada com backup e prova de preservação; nenhum SQL manual em produção.
14. Nenhum envio real até configuração do fornecedor, teste controlado e aprovação expressa.

## Sequência de implementação

1. Auditar os ecrãs/perfil existentes para integrar a preferência sem criar navegação redundante.
2. Implementar a preferência server-side e a respetiva API/UI.
3. Implementar o modelo aditivo e a migração; testar upgrade e preservação.
4. Generalizar EmailDelivery/worker/webhook para as duas origens.
5. Criar templates de atividade com conteúdo mínimo e sem dados sensíveis.
6. Ligar a criação da ActivityNotification à outbox na mesma transação.
7. Testar isolamento multi-clube, GuardianLink, CoachAssignment, opt-in/out, retries, concorrência e falhas.
8. Validar em Preview com email desligado e provider mock.
9. Abrir PR em Draft; não fazer merge, migração de produção nem ativar envio sem gates aprovados.

## Fora de âmbito

- Emails de marketing, newsletters, SMS, push ou WhatsApp.
- Enviar emails retroativos para notificações existentes.
- Alterar o domínio oficial ou o sistema de login.
- Substituir a caixa interna de notificações.
- Ativar SMTP/Resend em produção nesta fase.
