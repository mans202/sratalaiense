# Roadmap New Game — Clube

Atualizado: 3 de dezembro de 2026. **Produção: v0.60**  
Commit de produção: `336e809262c3f42edec03fe6aa62fbfaad24a5b0`  
Domínio oficial: [www.newgameacademy.app](https://www.newgameacademy.app)  
Base anterior: v0.59 — `73efce9b1e108a4f8401ee45b8f6f753c52c6a5b`

## Estado das releases

| Release | Âmbito principal | Estado |
|---|---|---|
| v0.50 | Consolidação da área familiar e administração, com base nas funcionalidades de avaliações e estatísticas já entregues | Produção; reconciliação de requisitos históricos incluída na auditoria v1.0 |
| v0.52 | Dashboard por escalão, avaliações e dimensões motoras, estatísticas de atleta/jogo | Entregue ao longo das releases seguintes; confirmar detalhe na auditoria v1.0 |
| v0.53 | Modelo de jogo, preparação/estratégia, convocatória, notificações e desenhos táticos | Produção |
| v0.54 | Pós-jogo, relatório coletivo, estatísticas e repositório de competição/jornadas/locais | Produção |
| v0.55 | Estabilização e validação transversal | Produção |
| v0.56 | Dashboard por escalão e indicadores de gestão desportiva | Produção |
| v0.57 | Consolidação do fluxo de estratégia e preparação de jogo | Produção |
| v0.58 | Adversários, jornadas, recintos e localizações | Produção |
| v0.59 | Consolidação das permissões por clube/equipa e isolamento de treinadores | Produção |
| **v0.60** | **GuardianLink, perfil individual, critérios motores independentes, evolução por época e E2E integrado de jogo** | **Produção — 3 dez 2026** |

### v0.60 — entregue

- Acesso familiar validado no servidor por `GuardianLink`; cada encarregado consulta apenas os seus atletas.
- A área familiar expõe apenas jogos concluídos e avaliações publicadas/não eliminadas. Rascunhos, notas internas e observações técnicas não são devolvidos.
- Treinadores limitados às equipas atribuídas por `CoachAssignment`, incluindo perfil individual, histórico e dashboard.
- Três critérios motores independentes: **Velocidade**, **Deslocamento** e **Coordenação motora**.
- Critérios históricos preservados, incluindo o critério combinado e as designações anteriores. Não foram divididas nem recalculadas classificações antigas.
- Evolução individual por critério, data, equipa e época.
- Dashboard por equipa/época com médias e contagem de avaliações publicadas.
- E2E com HTTP e base de dados sintética para estratégia, convocatória, notificação, resultado, relatório pós-jogo e estatísticas.
- Acessibilidade WCAG 2.2 AA, teclado, contraste e validação desktop/tablet/mobile.

**Validação v0.60**
- PR #208: https://github.com/mans202/sratalaiense/pull/208
- CI da release #1285: https://github.com/mans202/sratalaiense/actions/runs/47072725163
- CI de main #1286: https://github.com/mans202/sratalaiense/actions/runs/47073672279
- Merge: `336e809262c3f42edec03fe6aa62fbfaad24a5b0`
- Deployment Vercel: `dpl_Bcg7YuWpgCCxi1JUgqmdQ2ntxxwf` — READY
- Sem alterações Prisma/schema, sem migração e sem backup necessário.

## Próxima release — v1.0 (auditoria final e estabilização)

A v1.0 não deve começar por acrescentar funcionalidades sem primeiro reconciliar o âmbito histórico e o que está efetivamente em produção.

1. **Auditoria funcional integral**
   - Mapear todos os requisitos originais e versões v0.50–v0.60 para ecrãs, APIs, permissões e testes.
   - Classificar cada requisito como entregue, parcial, pendente ou com defeito.
   - Fechar lacunas nas áreas de coordenação, treinador, encarregado e administração.

2. **Modelo SCP e metodologia**
   - Obter e validar o modelo SCP original ainda pendente.
   - Comparar a estrutura original com os ciclos macro/meso/micro, unidades de treino, biblioteca e modelo de jogo.
   - Só implementar alterações após confirmar os campos e a organização do documento de origem.

3. **Segurança e dados**
   - Auditoria multi-clube completa, incluindo administração, permissões configuráveis, sessões, impersonation e armazenamento de ficheiros.
   - Confirmar que documentos, fotografias e recibos privados respeitam autorização e retenção.
   - Ensaio de backup/restauro e rollback, sempre através do fluxo protegido e com backups de produção executados apenas a partir de `main`.

4. **Qualidade e acessibilidade**
   - Percursos E2E completos por papel, com dados sintéticos e endpoints reais.
   - WCAG 2.2 AA, teclado, contraste, leitores de ecrã e mobile nos percursos principais.
   - Testes de desempenho, integridade e recuperação.

5. **Adoção**
   - Manual de utilização atualizado e vídeos curtos para criar utilizadores, escalões, atletas, associações e avaliações.
   - Rever onboarding e mensagens de erro para os diferentes perfis.

**Critério de saída v1.0:** nenhum defeito crítico de autorização, privacidade, integridade ou recuperação; todos os percursos essenciais validados em Preview; backup/restauro demonstrados; produção publicada e verificada.

## Regras permanentes de publicação

- Cada release tem âmbito explícito, PR, CI e Preview validados.
- Não fazer merge nem deploy com gates falhados.
- Não alterar o domínio oficial sem pedido explícito.
- Não criar migrações sem necessidade comprovada e ensaio isolado.
- Qualquer backup de produção tem de partir de `main`; nunca contornar proteções.
- Os testes devem ser focados no âmbito da release, repetindo suites antigas apenas quando houver risco de regressão.
