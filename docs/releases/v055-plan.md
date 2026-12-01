# v0.55 — Gestão de atletas, convocatórias e ciclo de avaliações

## Estado
- Branch: feat/v055-athletes-callups-evaluations
- Base: main @ e7b41eff12a1a4bde59915591a9cf09b4825e221
- Planeamento funcional confirmado; auditoria técnica inicial em curso.
- Sem alterações à produção e sem migrações executadas.

## Decisões funcionais aprovadas
1. Desativar e reativar atletas: SUPER_ADMIN, CLUB_MANAGER, ADMIN, COORDINATOR e COACH do escalão. CLUB_MANAGER atua apenas no seu clube; COACH apenas nos escalões que lhe estão atribuídos. ADMIN/COORDINATOR respeitam sempre o âmbito do clube autorizado. ADMINISTRATIVE não recebe esta permissão.
2. Convocar atletas de outros escalões: COACH e COORDINATOR. A convocatória adicional é apenas no contexto do jogo, dentro do mesmo clube; não cria associação permanente nem concede acesso geral ao atleta.
3. Reabrir avaliação publicada: autor e COORDINATOR autorizado. Reabertura muda PUBLISHED para DRAFT; encarregados deixam de a ver até republicação.
4. Atleta inativo não pode ser convocado; reativação prévia obrigatória.
5. Histórico completo das operações, com ator, data, ação, entidade e contexto suficiente para auditoria.

## Auditoria técnica confirmada na main
- Athlete já possui isActive Boolean @default(true).
- GET /api/admin/athletes não filtra isActive; UI /admin/desporto apresenta atualmente todos os estados num filtro único.
- DELETE /api/admin/athletes bloqueia a eliminação quando existem avaliações, estatísticas de jogos, presenças, cobranças, documentos ou outros dependentes; preservar esta proteção.
- PATCH /api/admin/access altera Athlete.isActive. A política v0.55 inclui SUPER_ADMIN, CLUB_MANAGER, ADMIN e COORDINATOR, e permite COACH apenas com associação ao escalão do atleta; confirmar em testes de rota que o currentClubScope e overrides de ClubPermission nunca são contornados. ADMINISTRATIVE permanece excluído. A operação deve registar auditoria.
- MatchPlayerStat já representa convocatória com calledUp, mas /api/matches exige TeamMembership na equipa do jogo. A lista GET de atletas está limitada às equipas atribuídas ao treinador.
- MatchPlayerStat não guarda equipa/escalão de origem. Para convocatórias inter-escalões será necessário persistir a origem para que a informação não dependa de associações futuras.
- Evaluation já tem estados DRAFT/PUBLISHED, authorId e scores; não existe modelo de revisões/publicações.
- PATCH /api/evaluations só aceita publicação de DRAFT e rejeita alterações a PUBLISHED. A autorização atual de publicação dá poderes a perfis administrativos mais amplos; a nova ação de reabertura deve ser separada e estritamente limitada a autor e coordenador autorizado.
- familyEvaluationFilter filtra status=PUBLISHED e deletedAt=null; validar todas as rotas familiares para garantir que DRAFT não aparece.
- Existe ClubPermissionAudit, mas só audita alterações de permissões do clube; não é um histórico geral das operações desportivas.
- A arquitetura multi-clube usa currentClubScope e canPerformClubAction. Todas as novas operações devem validar clube e equipa no servidor, sem confiar em IDs do cliente.

## Implementação planeada
### A. Estado de atletas
- Manter Athlete.isActive; sem substituição ou migração de dados existentes.
- Separar a UI em lista principal de ativos e área/lista própria de desativados; pesquisa, filtros e reativação.
- Criar uma operação de estado dedicada ou endurecer /api/admin/access para incluir COACH apenas com validação de associação do atleta ao escalão atribuído.
- Auditar cada transição de estado; não alterar registos históricos.
- Manter DELETE restrito à lógica atual de dependências, sem usar DELETE para desativação.

### B. Convocatórias inter-escalões
- Reutilizar MatchPlayerStat.calledUp.
- Adicionar origem explícita (sourceTeamId, nullable para compatibilidade dos registos históricos) a MatchPlayerStat; guardar equipa de origem quando a convocatória é criada.
- Na leitura, oferecer atletas ativos do mesmo clube com associação a equipa válida; treinador pode selecionar atleta de outro escalão do mesmo clube; coordenador dentro do clube.
- Na escrita, validar: ator autorizado, acesso ao jogo/equipa, mesmo clube, atleta ativo, associação de origem existente, perfil permitido (COACH/COORDINATOR), e proibir atletas inativos.
- Não criar TeamMembership. Não abrir rotas de avaliações, treinos ou gestão.
- Preservar registos antigos com sourceTeamId null e apresentar origem histórica como não determinada quando não for possível provar a origem.
- Auditar convocar/remover convocatória e guardar sourceTeamId.

### C. Reabertura de avaliações
- Introduzir histórico append-only de revisões/eventos de avaliação; guardar snapshot do conteúdo e classificações antes de qualquer transição/edição relevante.
- Reabrir PUBLISHED -> DRAFT apenas para authorId ou COORDINATOR autorizado ao clube/equipa; não conceder esta ação a ADMIN automaticamente sem regra aprovada.
- Editar em DRAFT; republicar após validação existente.
- Histórico deve registar publicação, reabertura, edição e republicação, ator e timestamps.
- Garantir que todas as respostas destinadas a encarregados filtram PUBLISHED e deletedAt=null.
- Notificações já enviadas não são apagadas; avaliar se é necessário emitir aviso de avaliação reaberta/republicada.

### D. Auditoria transversal
- Criar log append-only para operações desta release, com clubId, actorId, entityType, entityId, action, before/after JSON e createdAt.
- Não registar dados pessoais excessivos nem expor snapshots de auditoria aos encarregados.
- Inserir eventos e alterações de negócio na mesma transação sempre que possível.

## Critérios de aceitação e testes
- Atleta desativado não aparece na lista operacional nem pode ser convocado; histórico mantém-se.
- Treinador só desativa/reativa atleta de equipa que lhe está atribuída.
- Coordenador/administrador atuam apenas no clube autorizado.
- Reativação não duplica associações nem registos.
- Convocatória inter-escalões só permite COACH/COORDINATOR no mesmo clube e apenas para atleta ativo com associação de origem.
- sourceTeamId é persistido e mostrado; não é criada TeamMembership.
- Atleta convocado de outro escalão não ganha acesso a treinos/avaliações dessa equipa.
- Avaliação publicada pode ser reaberta pelo autor ou coordenador autorizado; outros perfis recebem 403.
- Draft deixa de ser visível à família; republicação repõe visibilidade e preserva versões anteriores.
- Histórico de todas as operações inclui ator, data, ação e entidade.
- Testes de isolamento entre clubes, regressão, desktop/mobile e acessibilidade.
- CI e Preview com base de dados isolada; nunca executar testes mutáveis em produção.

## Riscos/decisões técnicas a validar durante implementação
1. Relações históricas de atletas com várias equipas: origem da convocatória deve ser selecionada explicitamente e guardada.
2. Compatibilidade de MatchPlayerStat existente: sourceTeamId nullable, sem backfill ambíguo.
3. Avaliações antigas: primeira revisão deve capturar snapshot sem alterar scores/conteúdo/status existentes.
4. Notificações aos encarregados: não apagar notificações entregues; definir mensagem de reabertura/republicação após inspeção do sistema de notificações.
5. Regras de permissões configuráveis: verificar se overrides de ClubPermission podem negar a operação; nunca contornar overrides.
6. Confirmar se ADMIN tem permissão para desativar atletas via ATHLETES UPDATE; a regra aprovada inclui administrador, coordenador e treinador do escalão.
