# v0.63 — prompts de implementação

Repositório: `mans202/sratalaiense`
Branch obrigatória: `feat/v063-activity-email-delivery`
Base: `main` / v0.62 publicada.
Documento de âmbito: `docs/v063-activity-email-delivery.md`

## Instruções comuns a todos os prompts

- Trabalha exclusivamente na branch indicada. Não alteres `main`.
- Antes de editar, lê o âmbito v0.63 e os ficheiros relacionados; segue os padrões existentes.
- Não faças merge, deploy, migração em produção, alteração de secrets, nem ativação de SMTP/Resend.
- Mantém `EMAIL_DELIVERY_ENABLED=false` em CI, Preview e produção conforme a instrução de release; adicionalmente, `ACTIVITY_EMAIL_DELIVERY_ENABLED=false` por omissão. Não alteres secrets Vercel.
- Não envies emails reais. Usa mocks/fakes nos testes.
- Não cries uma segunda fila, worker, template engine ou webhook.
- Preserva integralmente o fluxo de email de Announcement e os dados históricos.
- Faz alterações pequenas e coerentes; executa testes direcionados depois de cada etapa.
- Não afirmes PASS sem apresentar comandos e resultados reais.
- Se encontrares uma incompatibilidade de schema, autorização ou dados, pára e documenta-a antes de improvisar.
- Não uses dados de produção em testes nem reveles secrets/logs com PII.

## Prompt 1 — auditoria e desenho de dados (primeiro)

Lê `docs/v063-activity-email-delivery.md`, `prisma/schema.prisma`, `lib/activity-notifications.ts`, todo o diretório `lib/email/`, `lib/mail.ts`, os endpoints de worker/queue/webhook, as rotas que emitem ActivityNotification e os testes existentes.

Entrega uma auditoria concreta com:
1. Cada evento que emite ActivityNotification e o seu contexto persistido (teamId, athleteId, matchId, trainingId, evaluationId, tipo de destinatário).
2. Como resolver e revalidar GuardianLink, CoachAssignment e membership/role staff no momento do envio.
3. Como adaptar EmailDelivery, atualmente dependente de Announcement, para suportar duas origens sem perder entregas existentes.
4. Como modelar preferência individual de email, default false, sem backfill opt-in.
5. Como garantir atomicidade entre criação de ActivityNotification e outbox EmailDelivery.
6. Migração SQL aditiva, constraints, índices e plano de rollback compatível com dados atuais.
7. Ecrã/área de perfil já existente onde a preferência deve aparecer.

Não alteres código nesta etapa. Identifica ambiguidades e riscos; não inventes contexto que não esteja guardado na base de dados. Se um tipo de evento não permitir revalidar autorização, propõe o mínimo de contexto persistente necessário.

## Prompt 2 — schema Prisma e migração aditiva

Com base na auditoria aprovada, implementa apenas o schema e a migração aditiva da v0.63.

Requisitos:
- Preferência individual de email de atividade com default false.
- EmailDelivery passa a suportar Announcement ou ActivityNotification, exatamente uma origem por registo.
- Announcement continua a ser origem válida e os registos atuais mantêm os mesmos IDs, estados, tentativas, provider IDs e timestamps.
- Idempotência única por origem/destinatário e chave global idempotencyKey.
- ActivityNotification recebe apenas o contexto mínimo necessário para revalidar destinatário no worker.
- Não criar entregas retroativas para ActivityNotification existentes.
- Constraints CHECK para exatamente uma origem e índices para dispatch/retry.
- Sem DROP de tabelas/colunas, truncate, reset, backfill de opt-in ou eliminação de dados. É permitido apenas tornar `EmailDelivery.announcementId` nullable (`DROP NOT NULL`) para suportar a segunda origem, mantendo intactos todos os registos e o índice único Announcement existente.
- Criar teste de migração/integração que prove preservação de Announcement, Notification, ActivityNotification e EmailDelivery.
- Atualizar Prisma Client e validar migrations em PostgreSQL isolado.

Não mexas ainda no worker, UI, nem ativação do provider. Mostra SQL, diff, testes e riscos.

## Prompt 3 — preferências e autorização server-side

Implementa API e UI para o utilizador autenticado gerir a própria preferência de email de atividade.

Requisitos:
- Default false para todas as contas existentes e novas.
- Utilizador só pode ler/alterar a própria preferência; ignorar/rejeitar userId recebido do cliente.
- Validar sessão no servidor, estado ativo da conta e CSRF/mutation guard conforme os padrões atuais.
- UI integrada no ecrã de perfil/definições existente, acessível em mobile e WCAG 2.2 AA.
- Desativar preferência cancela entregas PENDING/RETRY ainda não iniciadas; nunca cancelar ou reescrever histórico ACCEPTED/DELIVERED.
- Reativar preferência só afeta notificações novas; não criar envios retroativos.
- Testes de autorização, sessão ausente, userId forjado, default false, opt-in/out, concorrência e acessibilidade.
- Não tocar em SMTP/Resend nem no worker nesta etapa.

## Prompt 4 — outbox e worker partilhados

Generaliza a infraestrutura existente para duas origens (Announcement e ActivityNotification), mantendo um único worker e a mesma máquina de estados.

Requisitos:
- Criação da ActivityNotification e EmailDelivery elegível na mesma transação que cria a notificação interna.
- Só enfileirar se EMAIL_DELIVERY_ENABLED=true, ACTIVITY_EMAIL_DELIVERY_ENABLED=true e preferência do destinatário ativa; a notificação interna nunca depende do email.
- Reutilizar leases, idempotencyKey, EmailAttempt, backoff, UNKNOWN e proteção contra reenvio SMTP ambíguo.
- Revalidar imediatamente antes do envio: utilizador ativo, email válido, preferência ativa, clube ativo e relação atual (GuardianLink para o atleta específico; CoachAssignment para a equipa específica; não ampliar para Staff sem regra de autorização existente).
- Não inferir autorização apenas de clubId. Não enviar a treinadores/encarregados sem a relação concreta ainda válida.
- Cancelar se origem foi removida/invalidada ou se a preferência/acesso deixou de existir.
- Webhook Resend continua a atualizar a mesma EmailDelivery/EmailDeliveryEvent para qualquer origem.
- Preservar completamente Announcement email dispatch.
- Provider mock nos testes; nenhuma chamada de rede real.
- Testar idempotência, duplo evento, worker concorrente, lease expirado, retries, UNKNOWN, opt-out durante pending, retirada de relação e multi-clube.

## Prompt 5 — templates, UI e integração funcional

Cria templates PT-PT para CALLUP_PUBLISHED, EVALUATION_PUBLISHED, MATCH_CHANGED e TRAINING_CHANGED.

Requisitos:
- Conteúdo mínimo, claro e sem observações privadas, notas internas, scores detalhados ou dados de terceiros.
- Não incluir nomes de outros atletas ou listas de destinatários.
- Guardian recebe apenas referência ao seu próprio atleta, se estritamente necessário e validado.
- Links relativos persistidos são convertidos em links absolutos apenas através de appOrigin() e domínio oficial.
- Corrige appOrigin fallback para domínio oficial `https://www.newgameacademy.app` apenas se a configuração atual não estiver já garantida; nunca permitir host arbitrário em produção.
- Não expor tokens de login, magic links ou dados sensíveis.
- Texto alternativo e HTML semântico, layout mobile.
- Garantir que o email informa que a notificação completa está disponível na plataforma após login.
- Integra os templates com a outbox; sem envio real nos testes.

## Prompt 6 — validação final e PR Draft

Executa uma revisão completa da branch v0.63 sem merge/deploy.

Valida:
- Prisma format/validate/generate e migração numa base PostgreSQL descartável isolada.
- Testes unitários e integração para todos os critérios da v0.63.
- TypeScript, lint e build.
- E2E desktop/tablet/mobile, WCAG 2.2 AA.
- Segurança multi-clube e isolamento de GuardianLink/CoachAssignment.
- Preservação de emails de Announcement e de dados existentes.
- Confirma que EMAIL_DELIVERY_ENABLED e ACTIVITY_EMAIL_DELIVERY_ENABLED permanecem false em CI/Preview/produção e que não houve envio real.
- Confirma que não há migração executada na produção.

Corrige falhas reais, sem retries cegos. Publica relatório com comandos, resultados, skips, artefactos e limitações. Só depois abre PR em Draft para `main`; não faças merge nem deploy.

## Prompt de bloqueio — se algo falhar

Pára a execução. Não contornes testes, não reduzas cobertura, não desatives gates, não alteres secrets e não executes migrações em produção. Explica o erro com ficheiro/linha, causa comprovada, impacto, opção de correção mínima e validação necessária. Espera decisão quando a correção alterar o âmbito ou o risco.
