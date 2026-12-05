# v0.71 — Ficha de jogo: aberta/fechada e gestão de jogos

Estado: em implementação
Dependência: v0.70 publicada e deployment READY verificado em 5 de dezembro de 2026.
Base: `main` em `c5a4048b2929b7d31272a5491643ba7abeba81ad`.

## Objetivo funcional

Dar controlo explícito sobre a edição de cada ficha de jogo e permitir retirar um jogo do calendário sem destruir o seu histórico.

## Âmbito

1. **Estado da ficha, independente do estado desportivo do jogo**
   - Introduzir `OPEN` / `CLOSED` (ou nomes equivalentes consistentes com o domínio).
   - Todas as fichas existentes são inicializadas como abertas; não fechar fichas históricas por inferência.
   - Ficha aberta: utilizadores com permissões existentes podem editar os campos que já lhes são permitidos.
   - Ficha fechada: leitura permitida; bloquear no servidor todas as alterações ao jogo, resultado, convocatórias, estatísticas, eventos, relatórios, estratégia e restantes dados dependentes.
   - Reabrir ficha fechada apenas por papel/permissão autorizados, com motivo obrigatório.
   - A reabertura restaura as permissões de edição anteriores, sem alterar dados automaticamente.

2. **Auditoria do ciclo de vida da ficha**
   - Registar fecho, reabertura e operações relevantes com ator, data/hora, jogo, ação e motivo.
   - Usar o mecanismo de auditoria desportiva existente se suportar o detalhe e a retenção necessários; caso contrário, justificar um modelo dedicado.
   - Impedir que endpoints alternativos, ações em lote ou pedidos HTTP diretos contornem o bloqueio.

3. **Remover “Adiado” e “Cancelado” como opções operacionais**
   - Retirar estas opções dos formulários e fluxos novos; a alternativa operacional é eliminar/arquivar o jogo.
   - Não apagar nem converter automaticamente jogos históricos que já tenham `POSTPONED` ou `CANCELLED`.
   - Definir apresentação compatível para esses registos antigos e impedir novas transições para esses estados.

4. **Eliminar jogo sem perder histórico**
   - A ação “Eliminar jogo” deve usar arquivo lógico (soft delete), com ator, data/hora e motivo.
   - Jogos arquivados deixam de aparecer no calendário e nas listagens normais, mas preservam ficha, resultado, convocatórias, estatísticas, relatórios e relações.
   - Disponibilizar recuperação apenas a utilizadores autorizados; recuperar repõe a visibilidade sem apagar o registo de auditoria.
   - Impedir eliminação física enquanto existirem dependências ou obrigações de retenção.

5. **Experiência de utilização**
   - Mostrar claramente “Ficha aberta” / “Ficha fechada” e a disponibilidade de edição.
   - Confirmar fecho e arquivo antes de executar; explicar o efeito e preservar acessibilidade por teclado/leitor de ecrã.
   - Disponibilizar reabrir e recuperar apenas quando o utilizador tem autorização.
   - Desktop, tablet e mobile; manter a navegação integrada em Competições → Jornada → Jogo → Ficha.

## Segurança e integridade

- Separar permissões de visualizar, editar, fechar, reabrir, arquivar e recuperar.
- Manter isolamento por clube e por equipa no servidor, incluindo coaches limitados às equipas atribuídas.
- Validar estado da ficha em todos os endpoints que alterem dados do jogo ou entidades relacionadas; não confiar apenas na UI.
- Garantir transições atómicas e concorrência segura (duplo clique, pedidos repetidos e atualizações simultâneas).
- Não alterar resultados ou estatísticas existentes durante a migração.
- Migração aditiva e reversível sempre que possível; não remover valores antigos do enum nesta release sem prova de que não existem registos e plano de compatibilidade.

## Testes obrigatórios

- Matriz de papéis/permissões para abrir, fechar, reabrir, arquivar e recuperar.
- Fecho bloqueia edição via UI e chamadas HTTP diretas em todos os endpoints de jogo/ficha/convocatórias/estatísticas.
- Leitura da ficha fechada continua disponível para os perfis autorizados.
- Reabertura exige motivo, regista auditoria e volta a permitir edição autorizada.
- Arquivo retira o jogo das listagens normais e preserva todas as relações; recuperação repõe a visibilidade.
- Jogos históricos `POSTPONED` / `CANCELLED` continuam íntegros e não podem ser criados como novos estados.
- Isolamento multi-clube, coach/team scope e guardian scope.
- Testes de concorrência, idempotência, regressão, E2E desktop/tablet/mobile e acessibilidade WCAG 2.2 AA.

## Dados, migração e publicação

- Confirmar schema, endpoints e todos os pontos de escrita antes de implementar.
- Se existir alteração Prisma: validar em PostgreSQL sintético, preparar Preview DB isolada, backup cifrado de produção e ensaio de restauro da cópia antes da migração real.
- Não executar testes destrutivos em produção.
- CI completo, revisão de diff, E2E e smoke tests em Preview.
- Merge/deploy automático quando todos os gates passarem, conforme autorização permanente do responsável.
- Após deploy: verificar deployment READY, domínio oficial, abrir uma ficha existente, fechar/reabrir com auditoria e confirmar bloqueio HTTP de edição.

## Critério de saída

Uma ficha fechada não pode ser alterada por qualquer endpoint não autorizado; uma ficha pode ser reaberta com motivo e auditoria; e um jogo pode ser arquivado/recuperado sem perda de histórico.
