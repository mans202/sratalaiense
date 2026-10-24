# SRA v0.20 — relatório de implementação e QA

Data: 24-10-2026. Base auditada: `57bb0748225dc90c88071bc15371b0beabc3ba6d` (main/v0.19). Branch de implementação: `feat/v0.20-announcements-email-public-images`.

## Decisão

**NO-GO para produção até fechar os controlos de publicação em DEPLOYMENT.md.** A implementação é candidata a revisão. Não foi feito merge, deployment de produção, migração de produção ou envio de email real. Deployment READY ou HTTP 200 não constituem aprovação dos fluxos.

## Ambientes e distinção das evidências

| Ambiente | Utilização | Limitação |
|---|---|---|
| Produção, `https://sratalaiense.vercel.app/` | Auditoria visual autenticada; ADMIN e impersonação COORDINATOR/COACH/GUARDIAN, apenas leitura/navegação | Executa v0.19; não valida funcionalidades da v0.20 |
| Local, `http://127.0.0.1:3101` | Next de produção compilado, APIs reais, Prisma e PostgreSQL PGlite por TCP; contas e dados sintéticos | PGlite usa multiplexagem; não substitui o PostgreSQL 16 da CI |
| CI | PostgreSQL 16 independente, build e 3 formatos Playwright | CI no commit efee0eeb30196d3230929fc6e7eaef3e1427d8bf: PASS com PostgreSQL 16; conferir novamente os checks do SHA final no PR |
| Preview v0.20 | Branding público e diagnóstico do build | DATABASE_URL deliberadamente inválida/loopback e AUTH_SECRET independente; sem acesso herdado à base de produção. Não é QA autenticado com base persistente |

O browser de produção foi utilizado efetivamente. Em `/avisos`, o treinador mostrou apenas a equipa atribuída; o encarregado não teve acesso à publicação e viu apenas a caixa de entrada. O administrador foi reposto no final. Nenhum aviso real foi criado e nenhuma notificação real foi marcada como lida.

## Implementação

- Gestão de avisos com pesquisa, filtros, paginação, rascunho, confirmação de publicação, edição versionada, detalhe de destinatários/envios, arquivo lógico e restauro. Os dados e leituras existentes são preservados.
- ADMIN/COORDINATOR gerem todos os avisos, incluindo globais. COACH publica apenas nas equipas atribuídas e edita os próprios rascunhos. GUARDIAN consulta e marca exclusivamente as próprias notificações.
- APIs aplicam autenticação, autorização por registo, validação de dados, controlo de versão, idempotência e validação de origem para mutações JSON. Mensagens de erro não expõem SQL, tokens ou respostas do fornecedor.
- Publicação grava aviso, notificações e outbox numa transação SERIALIZABLE. A fila Vercel inicia processamento assíncrono; a reconciliação diária recupera falhas de enqueue.
- Entregas guardam conteúdo imutável, versão, tentativas, lease, fornecedor, aceitação e entrega. SMTP/Resend são configuráveis. Respostas ambíguas SMTP não provocam reenvio automático. Resend conserva a chave durante retries e limita a janela de segurança a 23 horas.
- `ACCEPTED` significa aceite pelo fornecedor, sem prometer entrega. Webhooks Resend verificam assinatura, deduplicam eventos e preservam eventos de tentativas anteriores sem corromper o envio atual.
- Template institucional HTML/texto reutilizado em avisos e recuperação de palavra-passe; escape de conteúdo, CTA da origem oficial, sem tracking nem fontes remotas. Renderização responsiva testada no browser; clientes Outlook/Gmail reais ainda não validados.
- Imagens públicas limitadas a emblema/logótipo institucional; validação de magic bytes, descodificação, dimensões e remoção de EXIF. URLs privadas e ficheiros de atletas/documentos não são migrados. Token tem de corresponder ao store público aprovado.

## Testes executados

| Grupo | PASS | FAIL | Observação |
|---|---:|---:|---|
| Unitários | 125 | 0 | Inclui regressão anterior, RBAC, validação, template, controlo de erros, URLs e política de imagens |
| Integração | 17 | 0 | Migração/backfill, compatibilidade com inserts v0.19 durante rollout, CRUD, destinatários, atomicidade, workers e estados de envio |
| E2E | 33 | 0 | 11 cenários × desktop 1440, tablet 768 e mobile 390 |
| **Total automatizado local** | **175** | **0** | Contagem de casos, sem duplicar assertions ou repetições históricas |

Build de produção e TypeScript executados. Build utiliza o modo Webpack suportado do Next.js; o endpoint de callback da fila tem um wrapper `POST(Request)` compatível com o verificador de rotas. O build importa o cliente Queue fora da Vercel e emite aviso informativo de região por omissão; não é falha de envio.

Ver `TEST-MATRIX.csv` para os cenários de browser e controlos de publicação. Os testes de browser autenticam contas sintéticas através de fixture de sessão assinada, fora do código de produção. Validam o consumo/expiração da sessão, não substituem o fluxo de login com Turnstile. As credenciais reais não foram copiadas.

### Cobertura E2E por perfil

ADMIN: rascunho → publicação → edição sem reenvio → arquivo → restauro; detalhe e preservação de destinatários. COORDINATOR: publicação global autorizada. COACH: globais e equipa não atribuída rejeitados. GUARDIAN: leitura própria, marcação de leitura, CRUD proibido e ID de outro destinatário rejeitado. Todos repetidos nos três formatos.

Também executados: pesquisa/paginação/ausência de resultados; estado de erro de API HTML sem `Unexpected end of JSON input`; JSON inválido; valores inválidos; origem externa; idempotência; conflito de versão; cron sem autorização; webhook inválido/válido/duplicado; SVG recusado; upload GUARDIAN recusado; ausência de tentativas de transporte real; sessões anónimas, expiradas e utilizador inativo; HTML institucional e axe WCAG A/AA.

## Segurança e integridade

Os testes utilizam emails `example.invalid`, base local descartável e fornecedores substituídos por funções de teste nas integrações. `EMAIL_DELIVERY_ENABLED=false` é obrigatório em CI/QA/preview. A fixture remove credenciais SMTP, Resend, Blob e OIDC do processo da aplicação. O endpoint de sessão sintética pertence ao servidor de testes, não às rotas da aplicação.

A migração é aditiva, transacional e conserva avisos/leituras. Não enfileira emails históricos. Um trigger preenche a data de publicação em inserts v0.19 durante a janela de rollout. Não existe eliminação física de avisos no CRUD. Reverter a aplicação conserva as novas tabelas/colunas; um down destrutivo não é necessário nem recomendado.

## Defeitos encontrados e correções

| ID | Prioridade | Resultado observado / reprodução | Correção e aceitação |
|---|---|---|---|
| SRA20-UX-01 | P1 / High | ADMIN, abrir `/avisos` desktop: barra de impersonação sobrepõe o início do conteúdo e interceta “Criar aviso” | Linha própria no grid global. Clique normal passa em E2E desktop/tablet/mobile; sem `force` |
| SRA20-UX-02 | P2 / Medium | Formulário v0.19 sem hierarquia adequada, sem histórico/pesquisa/detalhe | Workspace acessível e responsivo, labels, foco, confirmação, feedback e estados distintos |
| SRA20-UX-03 | P2 / Medium | Em mobile, composição depois de toda a listagem exige deslocação excessiva | Vista de composição dedicada; filtros/lista restaurados ao fechar; sem perda silenciosa de alterações |
| SRA20-API-01 | P1 / High | Comparação da origem com hostname interno pode rejeitar uma mutação legítima atrás de proxy | Comparar com Host de entrada e protocolo da requisição. Origem externa continua 403; regressão unitária e E2E |
| SRA20-BUILD-01 | P1 / High | `handleCallback` exporta união de inputs incompatível com assinatura Next de POST | Wrapper explícito `POST(Request)`; TypeScript e build passam |
| SRA20-DATA-01 | P1 / High | Janela entre migração e aplicação nova pode receber publicação v0.19 sem `publishedAt` | Trigger aditivo e integração de compatibilidade; sem reenvio histórico |
| SRA20-IMG-01 | P2 / Medium | JPG institucionais/partner existentes não descodificam; SVG do partner contém raster inválido | Preservar originais; reutilizar SVG válido existente do SRA, gerar PNG e publicar apenas em Blob público. Não inventar logótipo do parceiro |
| SRA20-QA-01 | P2 / Medium | Fixture PGlite multiplexer provoca `prepared statement already exists`, ocultado como sessão inválida | Modo de pool/statement cache adequado apenas no ambiente de testes; autenticação normal não foi relaxada |

Evidências e causas: `app/design-system.css`, `app/avisos/workspace.tsx`, `lib/notice-http.ts`, `app/api/queues/email/route.ts`, migração v0.20, `scripts/prepare-public-branding.ts` e helpers de testes. Não há regressão de produção declarada apenas a partir de uma falha de fixture.

## Backlog restante, ordenado

1. **P1 / release gate:** manter CI verde no SHA final (primeira execução remota aprovada); confirmar secret `PRODUCTION_DATABASE_URL` e proteção/revisores do environment `production-db`. O conector GitHub não permite consultar secrets nem administração de environments; não estão certificados por inferência.
2. **P1 / release gate:** aprovação explícita; backup restaurável; migração do SHA revisto antes da promoção; confirmação do deployment/commit efetivo e smoke autenticado dos quatro perfis.
3. **P1 / ativação de email:** escolher SMTP/Resend, validar domínio/remetente e configuração, fila/cron e webhook se Resend. Manter o envio desligado até decisão do responsável e revisão de quaisquer pendentes. Não realizar teste com destinatários reais sem autorização específica.
4. **P2 / imagens:** obter original válido do parceiro; manter atribuição textual até validação. Emblema publicado no store correto, PNG 400×400, HTTP 200 anónimo; manifesto público persistido na branch. O partner continua pendente de original válido.
5. **P2 / QA:** base QA persistente independente, Turnstile do domínio QA e contas sintéticas com passwordHash. O preview atual fica fechado a dados reais e não substitui essa base.
6. **P2 / compatibilidade:** teste de HTML em Outlook/Gmail/Apple Mail reais, incluindo modo escuro; teste assistivo manual com leitor de ecrã. Axe sem violações nas áreas testadas não equivale a certificação integral WCAG AA.

## Evidências visuais

Os ficheiros em `evidence/` são capturas reais de dados sintéticos do build local v0.20 e capturas sem informação pessoal da auditoria v0.19. Não são mockups. `avisos-desktop.png`, `avisos-tablet.png`, `avisos-mobile.png`, `notificacoes-mobile.png` e `email-mobile.png`.

A aprovação deste PR aprova código para integração; não implica autorização automática para migração, envio de emails ou publicação em produção.

## Evidência remota adicional

Preview inicial READY: `dpl_71fqVM4mx2Evj4dZXsUk3exWvvx9`, commit `efee0eeb30196d3230929fc6e7eaef3e1427d8bf`. Home HTTP 200 via acesso autorizado do conector. O browser cloud encontra proteção Vercel, que não foi desativada; a validação autenticada v0.20 permanece local/CI. CI de PR `40083396947`, job `120841358053`: PASS, incluindo PostgreSQL 16 e E2E. Verificar os checks da atualização final do manifesto no PR.

Emblema público verificado sem cookies: https://lrvz03a7jwqdvgwa.public.blob.vercel-storage.com/brand/v020/logo-c74dcf395592b15a3ae4eecd50538aa4220010222aba30cf5393768db77ff710.png, HTTP 200 e PNG 400×400 descodificado. O token do store não foi extraído. O flag de publicação de branding da branch foi reposto em false após o upload; próximos builds usam o manifesto versionado. Nenhum original foi eliminado.

A tentativa de verificar settings/secrets na interface GitHub ficou bloqueada por proteção de credenciais; não foram lidos nem alterados secrets do GitHub. A configuração production-db requer confirmação administrativa antes de publicar.

### Síntese quantitativa dos controlos de publicação

Separadamente dos 175 casos automatizados (todos PASS), a matriz inclui 7 controlos de publicação: 2 PASS, 4 BLOCKED e 1 NOT RUN. Os bloqueios são confirmação de secrets/proteções, operações e smoke de produção sujeitos a aprovação, entrega real de email proibida durante testes e QA remoto persistente ainda indisponível. O controlo não executado é compatibilidade em clientes de email reais. Não são apresentados como defeitos funcionais resolvidos por build/HTTP.
