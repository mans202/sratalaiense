# Roadmap New Game — Clube

Atualizado: 5 de dezembro de 2026. **Produção reportada: v0.68**  
Commit reportado: `4a8fcb98fad362f14e343e3eec1275ac010914ef`  
Domínio oficial (não alterar): [newgameacademy.app](https://newgameacademy.app/) · [www.newgameacademy.app](https://www.newgameacademy.app/)

> Nota de reconciliação: o documento anterior estava desatualizado e indicava v0.60. A v0.68 foi reportada como publicada; a confirmação final de cada rota/fluxo de produção deve permanecer associada aos registos de deployment e smoke tests. Não inferir que uma release está em produção apenas por existir PR ou CI verde.

## Releases já reportadas como entregues

| Release | Âmbito principal | Estado registado |
|---|---|---|
| v0.53 | Modelo de jogo, preparação/estratégia, convocatória, notificações e desenhos táticos | Produção |
| v0.54 | Pós-jogo, relatório coletivo, estatísticas e repositório de competição/jornadas/locais | Entregue ao longo das releases seguintes; detalhe a reconciliar |
| v0.55–v0.60 | Estabilização, dashboards, estratégia, adversários/jornadas/recintos, permissões e isolamento, experiência familiar e critérios motores | Produção reportada; ver histórico de PRs |
| v0.64–v0.67 | Segurança, isolamento de papéis/clubes e experiência de atleta/encarregado | Produção reportada |
| v0.68 | Planeamento desportivo integrado macro/meso/micro e associação a treinos | Merge e deployment READY reportados; validar fluxos em produção |

Referências recentes:
- v0.68 PR #229: https://github.com/mans202/sratalaiense/pull/229
- v0.68 commit: `4a8fcb98fad362f14e343e3eec1275ac010914ef`
- v0.68 deployment: https://vercel.com/whwai/sratalaiense/Ed43mdLj5qL1ELVD6vFZn6cHLC52
- Domínio oficial preservado.

## Princípio de execução

Não abrir releases genéricas para repetir auditorias já realizadas. Cada release deve corresponder a lacunas verificadas, ter plano próprio em `docs/plans/<release>/plan.md`, critérios de aceitação, testes específicos e evidência de produção. As versões seguintes dependem da publicação e verificação da anterior.

## Plano de fecho

| Fase | Objetivo | Plano | Estado |
|---|---|---|---|
| 00 | Reconciliação do estado real, requisitos, PRs e documentação | [00-baseline/plan.md](plans/closeout/00-baseline/plan.md) | Planeado |
| v0.69 | Corrigir refresh do planeamento, contagem de treinos, navegação por permissões e retenção Blob/DB | [v069/plan.md](plans/v069/plan.md) | Produção READY |
| v0.70 | Integrar Competições → Jornadas → Jogos → Ficha; simplificar jornadas e horários | [v070/plan.md](plans/v070/plan.md) | Em implementação |
| v0.71 | Ficha aberta/fechada, reabertura auditada e eliminação lógica de jogos | [v071/plan.md](plans/v071/plan.md) | Planeado |
| v0.72 | Nome completo e nome de utilização do atleta | [v072/plan.md](plans/v072/plan.md) | Planeado |
| v1.0 | Auditoria final, segurança, qualidade, recuperação, documentação e handover | [v100/plan.md](plans/v100/plan.md) | Planeado |

## Critérios permanentes de produção

- PR dedicada por release; não acumular âmbitos sem relação.
- CI e testes específicos verdes; revisão de diff e Preview.
- Dados de produção nunca usados para testes destrutivos.
- Alterações Prisma apenas quando necessárias; migração ensaiada numa base Preview isolada.
- Backup de produção a partir de `main`, restauro/rollback preparados antes de migrações.
- Verificar deployment READY, domínios oficiais e smoke tests relevantes.
- Manter isolamento por clube e equipa no servidor, incluindo pedidos HTTP diretos.
- Não remover nem converter dados históricos sem plano de migração compatível.
- Merge e deploy automáticos ao passar os gates, conforme autorização do responsável do projeto.
- Se existir bloqueio que exija ação externa/decisão do responsável, parar apenas esse ponto e fornecer instruções exatas.

## Limites e dependências conhecidas

- A auditoria anterior foi uma revisão estática direcionada, não uma auditoria integral de todos os ficheiros nem um teste de intrusão dinâmico.
- O modelo SCP original continua dependente de disponibilização/validação do documento fonte. Não inventar campos ou metodologia.
- PRs Draft antigas devem ser comparadas com o código atual antes de reaproveitar ou fechar.
- A confirmação de produção deve ser baseada em evidência atual do deployment e dos endpoints; não assumir que um deployment READY garante todos os percursos funcionais.
