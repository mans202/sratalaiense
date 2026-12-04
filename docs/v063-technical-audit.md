# v0.63 — auditoria técnica inicial (2026-12-04)

Base auditada: `main` / v0.62, commit `d53428aafb2bba0b7df35d692a05f1b3e5817da2`.
Branch de trabalho: `feat/v063-activity-email-delivery`.
Esta auditoria não altera produção nem executa migrações.

## 1. Emissores de ActivityNotification encontrados

### Convocatória
- Ficheiro: `app/api/matches/route.ts`
- Emissão: quando `MatchPlayerStat.calledUp` passa a true.
- Contexto disponível no emissor: `matchId`, `athleteId`, `teamId`, `clubId`.
- Destinatários: GuardianLink do atleta; não inclui coaches nesta chamada.
- Revalidação necessária: GuardianLink do mesmo athleteId e atleta ativo; validar pertença do atleta/equipa ao clube; utilizador ativo.

### Avaliação publicada
- Ficheiro: `app/api/evaluations/route.ts`
- Emissão: quando a avaliação passa a PUBLISHED.
- Contexto: `evaluationId`, `athleteId`, `teamId`, `clubId`.
- Destinatários: GuardianLink do atleta.
- Revalidação: GuardianLink do mesmo athleteId, avaliação ainda publicada/não eliminada, atleta e utilizador ativos, clube e relações coerentes.

### Alteração de jogo
- Ficheiro: `app/api/matches/route.ts`
- Emissão: após alteração relevante de jogo.
- Contexto atual passado ao helper: `matchId`, `teamId`, `clubId`.
- Destinatários: guardians de atletas ativos membros da equipa e coaches atribuídos à equipa.
- Revalidação: para guardian, persistir a ligação concreta a cada atleta elegível (ou relação normalizada equivalente); para coach, CoachAssignment à equipa; jogo/equipa/clube ativos e coerentes.

### Alteração/cancelamento de treino
- Ficheiro: `app/api/trainings/route.ts`
- Emissão: após alteração relevante de treino.
- Contexto atual: `trainingId`, `teamId`, `clubId`.
- Destinatários: guardians de atletas ativos membros da equipa e coaches atribuídos à equipa.
- Revalidação: para guardian, relação GuardianLink ao atleta membro da equipa; para coach, CoachAssignment à equipa; treino/equipa/clube ativos e coerentes.

## 2. Lacunas de modelo confirmadas

- `ActivityNotification` só guarda `userId`, `clubId`, `eventKey`, `type`, `title`, `body`, `href`, timestamps e readAt. Não guarda o recurso de origem, teamId, athleteId, nem o tipo de relação do destinatário.
- `emitTeamActivityNotification` resolve guardianRows e coachRows para uma lista de userIds deduplicada; perde a distinção entre guardian e coach e não persiste qual atleta justifica a notificação.
- Para MATCH_CHANGED e TRAINING_CHANGED, um guardian pode estar ligado a mais de um atleta da equipa. Um único ActivityNotification por user/event não permite revalidar com rigor o âmbito de atletas sem persistir o conjunto concreto de athleteIds elegíveis ou uma relação normalizada.
- `EmailDelivery.announcementId` é obrigatório e existe unique(announcementId, recipientId). O worker carregava Announcement obrigatoriamente; a implementação da branch generaliza-o para a origem ActivityNotification e revalida o contexto persistido. Não pode ser reutilizado para ActivityNotification sem uma alteração explícita do modelo e worker.
- A preferência por email não existe no modelo User. A nova flag `ACTIVITY_EMAIL_DELIVERY_ENABLED` deve manter-se false por omissão, como segundo bloqueio além de `EMAIL_DELIVERY_ENABLED`.
- A árvore de páginas não mostra uma área genérica de perfil/definições do utilizador. Foi adicionada a rota explícita `/notificacoes/preferencias` e ligação na navegação de conta.

## 3. Infraestrutura de email a preservar

- `lib/email/worker.ts`: leases, tentativas, backoff, classificação UNKNOWN/RETRY/FAILED, verificação de utilizador ativo e validação de membership de clube para Announcement.
- `lib/email/queue.ts`: publica mensagem Vercel Queue apenas se EMAIL_DELIVERY_ENABLED=true.
- `app/api/email/worker/route.ts`: cron autenticado por CRON_SECRET.
- `app/api/queues/email/route.ts`: callback atualmente aceita `announcementId`.
- `app/api/email/webhook/route.ts`: webhook Resend associa providerMessageId à EmailDelivery e regista EmailDeliveryEvent.
- `lib/email/template.ts`: escaping HTML, templates institucionais e validação de origem de links contra appOrigin().
- `lib/mail.ts`: SMTP/Resend e fail-closed se EMAIL_DELIVERY_ENABLED não for true.

## 4. Decisões técnicas necessárias antes da implementação

1. **Contexto de destinatário:** persistir campos explícitos para Guardian (um ou mais athleteIds) e Coach (teamId). Os quatro emissores existentes não resolvem Staff; não aumentar a audiência sem nova regra de produto e autorização. Não confiar apenas em clubId.
2. **Atomicidade:** refatorar `emitTeamActivityNotification` para criar a ActivityNotification e o registo EmailDelivery na mesma transação quando opt-in e envio permitido; falha de email nunca pode cancelar a notificação interna. A forma mais segura é gravar a outbox transacionalmente, sem depender de queue publish para persistência.
3. **Duas origens:** `EmailDelivery` deve ter `announcementId?` e `activityNotificationId?`, exatamente uma origem; migrar a unique atual para constraints/índices parciais por origem/destinatário, preservando todos os registos Announcement.
4. **Preferência:** opt-in individual com default false; não fazer backfill para true. Opt-out cancela PENDING/RETRY, não altera ACCEPTED/DELIVERED.
5. **UI:** não existe rota genérica de perfil comprovada; localizar menu/conta existente antes de escolher uma nova rota. Se não existir, criar página de definições simples com navegação explícita, sem duplicar menus.
6. **Histórico:** não criar entregas para ActivityNotification antigas.

## 5. Riscos e testes obrigatórios

- Guardian com vários atletas na mesma equipa; um email não pode expor dados do outro atleta, e revogar uma ligação deve impedir o envio de conteúdo que dependia dessa ligação.
- Utilizador com papel híbrido/alterado ou com mais de uma associação; revalidar a relação concreta que originou a notificação, não inferir a partir do role global.
- Webhook Resend e EmailAttempt têm de continuar a funcionar para Announcement e ActivityNotification.
- Migração deve provar preservação de todos os registos atuais de EmailDelivery e notificações.
- Testes provider mock; confirmar ausência de chamadas reais.
- EMAIL_DELIVERY_ENABLED permanece false em CI/Preview/produção até aprovação expressa.

## 6. Próximo passo recomendado

O contrato adotado guarda sourceType/sourceId/teamId, guardianAthleteIds, coachAssignmentTeamId e recipientContextVersion. A preferência é opt-in; outbox criada na mesma transação; queue dispatch só após commit. Staff não é atualmente destinatário dos quatro eventos existentes e não foi acrescentado ao resolver, para não ampliar silenciosamente a audiência.
