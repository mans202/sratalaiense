# Roadmap New Game — Clube

Atualizado: 5 de dezembro de 2026. **Produção: v0.70**
Commit de produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`
Domínio oficial (não alterar): [newgameacademy.app](https://newgameacademy.app/) · [www.newgameacademy.app](https://www.newgameacademy.app/)

## Estado real das releases

| Release | Âmbito principal | Estado |
|---|---|---|
| v0.53–v0.67 | Estratégia, pós-jogo, dashboards, permissões, isolamento multi-clube e experiência familiar | Produção reportada |
| v0.68 | Planeamento macro/meso/micro integrado | Produção reportada |
| v0.69 | Correções de planeamento, navegação por permissões e retenção documental | Alterações presentes no `main`; regressão coberta na v0.71 |
| v0.70 | Competições, jornadas numeradas, horários e jogos agrupados por jornada | **Produção verificada** |
| v0.71 | Ficha aberta/fechada, reabertura auditada e arquivo/recuperação de jogos | Em implementação |
| v0.72 | Nome completo e nome de utilização do atleta | Planeado |
| v0.73 | Validação da metodologia desportiva SCP original e lacunas funcionais resultantes | Dependente do documento-fonte |
| v1.0 | Auditoria final, segurança, qualidade, recuperação, documentação e handover | Planeado |

## Evidência da v0.70

- PR #232: https://github.com/mans202/sratalaiense/pull/232
- Commit de produção: `c5a4048b2929b7d31272a5491643ba7abeba81ad`
- Deployment Vercel READY: https://vercel.com/whwai/sratalaiense/9xE5ASbnES7Pfy3VoKhZqaRbGjtA
- URL canónica verificada: https://www.newgameacademy.app/
- Migração `20261205140000_v070_round_scheduled_at` aplicada e verificada; backup cifrado e ensaio de restauro associados ao run #47564799515.
- O domínio apex redireciona para www; ambos preservados.

## Auditoria técnica direcionada — reconciliação

Os pontos abaixo foram observados no código atual de `main` em 5 de dezembro de 2026. Não reimplementar sem confirmar regressão:

- Planeamento: a página já atualiza a revisão dos ciclos depois de criar/associar treinos e apresenta `trainingCount` como total, identificando explicitamente que a lista apresenta apenas os 50 treinos mais recentes.
- Navegação: `app/global-navigation.tsx` já filtra a navegação desportiva por permissões efetivas do clube.
- Retenção documental: `app/api/family/documents/retention/route.ts` já confirma a transação da base de dados antes de eliminar o Blob e só limpa a referência após sucesso.
- A presença de código não substitui os testes de regressão; a v0.71 deve confirmar estes fluxos no CI e em Preview.

Limites da auditoria: foi uma revisão estática direcionada, não uma auditoria integral do repositório nem um teste de intrusão dinâmico.

## Sequência e planos por release

Cada release tem plano próprio em `docs/plans/<release>/plan.md`. Não repetir auditorias genéricas nem acumular funcionalidades sem relação.

| Fase | Plano | Estado |
|---|---|---|
| Baseline | [00-baseline/plan.md](plans/closeout/00-baseline/plan.md) | Referência de reconciliação |
| v0.69 | [v069/plan.md](plans/v069/plan.md) | Alterações presentes em main; regressão a confirmar |
| v0.70 | [v070/plan.md](plans/v070/plan.md) | Produção |
| v0.71 | [v071/plan.md](plans/v071/plan.md) | Em implementação |
| v0.72 | [v072/plan.md](plans/v072/plan.md) | Planeado |
| v0.73 | A criar após receção/validação da fonte SCP | Dependente |
| v1.0 | [v100/plan.md](plans/v100/plan.md) | Planeado |

## Critérios permanentes de produção

- PR dedicada por release; não acumular âmbitos sem relação.
- CI e testes específicos verdes; revisão do diff e Preview.
- Dados de produção nunca usados para testes destrutivos.
- Alterações Prisma apenas quando necessárias; migração ensaiada numa base Preview isolada.
- Backup de produção a partir de `main`, restauro/rollback preparados antes de migrações.
- Verificar deployment READY, domínios oficiais e smoke tests relevantes.
- Manter isolamento por clube e equipa no servidor, incluindo pedidos HTTP diretos.
- Não remover nem converter dados históricos sem plano de migração compatível.
- Merge e deploy automáticos ao passar os gates, conforme autorização do responsável do projeto.
- Se existir bloqueio que exija ação externa/decisão do responsável, parar apenas esse ponto e fornecer instruções exatas.

## Dependências conhecidas

- O modelo SCP original continua dependente de disponibilização/validação do documento-fonte. Não inventar campos ou metodologia.
- PRs Draft antigas devem ser comparadas com o código atual antes de reaproveitar ou fechar.
- A confirmação de produção deve basear-se em evidência atual do deployment e dos endpoints; deployment READY não prova sozinho todos os percursos funcionais.
