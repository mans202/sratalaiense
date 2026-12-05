# v1.0 — Fecho, estabilização e handover

Estado: planeado  
Dependências: v0.69, v0.70, v0.71 e v0.72 publicadas e verificadas.

## Auditoria final
- Reconciliar requisitos originais, roadmap, documentação de releases, código e produção.
- Cobrir coordenação, treinador, encarregado, administração, atleta, finanças, planeamento, competições e jogos.
- Confirmar o modelo SCP original quando o documento estiver disponível; sem o documento, registar a limitação e não inventar requisitos.
- Confirmar isolamento multi-clube, permissões configuráveis, sessões/impersonation e ficheiros privados.
- Classificar defeitos por severidade e resolver todos os críticos/altos antes do fecho.

## Qualidade
- E2E com endpoints reais e dados sintéticos por papel.
- Testes de autorização negativos e isolamento entre clubes/equipas.
- WCAG 2.2 AA nos percursos essenciais, teclado, contraste e leitor de ecrã.
- Desktop, tablet e mobile.
- Integridade de dados, desempenho dos percursos críticos e recuperação.

## Operação e adoção
- Backup de produção a partir de main, ensaio de restauro e rollback documentado.
- Verificação de deployment READY, domínios oficiais e smoke tests de produção.
- Atualizar manual de utilização e guias de criação de utilizadores, escalões, atletas, associações e avaliações.
- Documentar operação, limitações conhecidas e processo de suporte.

## Critério de saída
Nenhum defeito crítico de autorização, privacidade ou integridade; percursos essenciais validados; recuperação demonstrada; documentação alinhada com produção. Só então declarar projeto fechado.
