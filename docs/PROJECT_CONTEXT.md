# New Game — Contexto permanente do projeto

Atualizado: 6 de dezembro de 2026  
Repositório: https://github.com/mans202/sratalaiense  
Produção: https://www.newgameacademy.app/  
Domínio apex: https://newgameacademy.app/ (redireciona para www; não alterar)

Este documento é a fonte de continuidade entre conversas. Atualizar quando uma decisão estrutural mudar. Não substituir factos confirmados por suposições.

## 1. Objetivo e produto

Plataforma de gestão desportiva para clubes, escalões, equipas técnicas, atletas, famílias e administração. O produto foi rebatizado de SR Atalaiense para **New Game**. Preservar marca e domínios atuais.

Áreas funcionais relevantes:
- Administração desportiva: clubes, épocas, escalões/equipas, atletas e associações.
- Competições: competições, jornadas numeradas, horários e jogos.
- Jogos: ficha, convocatórias, presenças, minutos, golos, assistências, estatísticas e análise pós-jogo.
- Planeamento: macrociclo → mesociclo → microciclo → treinos.
- Estratégia/modelo de jogo: organização ofensiva, transição defensiva, organização defensiva, transição ofensiva e bolas paradas ofensivas/defensivas.
- Avaliações de atletas e acesso familiar.
- Administração, permissões e histórico operacional.

## 2. Stack e ambientes

Stack conhecida: Next.js, React, TypeScript, Prisma, PostgreSQL, Vercel, GitHub Actions e Vercel Blob.

- GitHub: `mans202/sratalaiense`.
- Produção Vercel associada ao projeto `sratalaiense`.
- PostgreSQL de produção contém dados reais de atletas, avaliações e utilização do clube.
- Blob público conhecido: `sratalaiense-blob-public`; Blob privado: `sratalaiense-blob`.
- Migrações de produção são executadas por GitHub Actions, não por CLI local.
- Preview deve usar base de dados isolada; nunca testar operações destrutivas contra produção.
- O utilizador prefere controlar consumo de Actions: evitar reruns e workflows redundantes, especialmente quando minutos estão limitados.

## 3. Segurança e autorização — regras permanentes

- `SUPER_ADMIN` é global e pode gerir o âmbito global.
- Só SUPER_ADMIN / ADMIN global com autorização vê dados de todos os clubes.
- Utilizadores não-super-admin devem estar associados a exatamente um clube, de acordo com a regra operacional atual; se houver dados legados com múltiplos clubes, preservar a associação mais recente conforme migração validada.
- CLUB_MANAGER, ADMIN de clube, COORDINATOR, ADMINISTRATIVE, COACH e GUARDIAN ficam limitados ao seu clube e às permissões efetivas.
- COACH vê e gere apenas atletas/equipas/escalões a que está efetivamente associado; a autorização deve ser verificada no servidor, não só na UI.
- GUARDIAN acede apenas ao seu educando e às avaliações publicadas/permitidas. Não deve ver Administração Desportiva, planeamento, modelo de jogo, coordenação técnica ou histórico de operações.
- CLUB_MANAGER pode gerir utilizadores dentro do âmbito permitido.
- Nunca confiar em `clubId`, IDs de atleta/equipa ou papel enviados pelo cliente sem resolver e validar o contexto no servidor.
- Permissões configuráveis do clube devem ser aplicadas coerentemente na navegação e nas APIs.

## 4. UX, acessibilidade e qualidade

- Mobile-first; validar desktop 1440 px, tablet e mobile 390 px.
- Objetivo de acessibilidade: WCAG 2.2 AA.
- Manter linguagem funcional em português de Portugal.
- Preservar presenças/minutos de jogo, golos e assistências.
- PDF/ficha de jogo deve manter identidade visual do clube correto, foto do atleta quando aplicável e dados completos.
- Não remover funcionalidades existentes sem substituição documentada e compatibilidade de dados.

## 5. Dados e publicação

- Dados reais em produção: qualquer alteração exige cuidado acrescido.
- Antes de migração: rever schema e impacto; executar testes com dados sintéticos; preparar Preview DB isolada; backup cifrado de produção; ensaio de restauro; plano de rollback.
- Não considerar backup criado como prova de restauro: exigir resultado explícito de restore rehearsal.
- Aplicar migrações de produção apenas pelo workflow protegido aprovado.
- Confirmar deployment Vercel READY e alias/domínio canónico após deploy.
- Executar smoke tests HTTP e funcionais adequados à release; READY isolado não comprova todos os fluxos.
- Não alterar domínios de produção.
- Não declarar sucesso antes de receber evidência do GitHub/Vercel.
- Evitar operações irreversíveis; preferir arquivo lógico e compatibilidade histórica.

## 6. Autorização de releases

Em 5 de dezembro de 2026, o responsável autorizou avançar automaticamente com merge e deploy de futuras releases quando todos os gates definidos passarem. Esta autorização:
- Não dispensa CI, revisão do diff, testes, segurança, backup, ensaio de restauro, rollback ou validação de produção.
- Não autoriza ignorar falhas, usar dados reais em testes destrutivos ou remover dados históricos sem plano.
- Se existir uma dependência externa indispensável (por exemplo, documento original SCP), parar apenas a parte dependente e pedir o elemento exato.

## 7. Decisões funcionais em aberto/planeadas

- v0.71: ficha de jogo aberta/fechada, reabertura auditada, arquivo/recuperação de jogos e retirada de Adiado/Cancelado dos novos fluxos, preservando histórico.
- v0.72: concluída e publicada; nome oficial `fullName`, nome de utilização `displayName`, compatibilidade `name` preservada.
- v0.73: fonte pública oficial identificada como Modelo Centrado no Jogador (MCJ) do Sporting CP; análise e lacunas registadas em `docs/plans/v073/plan.md`. A implementação permanece bloqueada até existir manual operacional integral ou validação explícita do âmbito limitado às fontes públicas.
- v1.0: consolidação de segurança, qualidade, acessibilidade, recuperação, documentação e handover.
- A integração Competições → Jornada → Jogo foi publicada na v0.70.
- Não implementar login rápido de treinador: pedido anterior explicitamente recusado pelo responsável.

## 8. Processo para continuidade

Antes de iniciar cada release:
1. Ler este ficheiro, `RELEASE_STATUS.md`, roadmap e plano específico.
2. Confirmar o SHA atual de `main`, estado da produção, PRs e workflows; não assumir que notas antigas continuam atuais.
3. Comparar o código atual com o plano e marcar o que já existe, falta, mudou ou está bloqueado.
4. Não duplicar correções já integradas.
5. Atualizar o plano e status com evidências concretas, links e SHA.
6. Manter uma PR por release e não misturar âmbitos sem relação.

No fim de cada release atualizar `RELEASE_STATUS.md` e roadmap com PR, commit, CI, migração, backup/restore, deployment e verificações realizadas.



## Estado operacional — 7 de dezembro de 2026

### Produção atual — v0.72 + hotfix P1 v1.0
- SHA de produção: `df078e04b2fc49198cbadc6296486e0d2b882694`.
- Deployment Vercel production READY: `dpl_7R3nx4K3AwbDHtJxPjzb9z7jnjmb`.
- PR #242 corrigiu a retenção de documentos familiares; sem alteração de schema/migração.
- Domínios mantidos: `www.newgameacademy.app` e `newgameacademy.app` (apex redireciona para www).

### v0.72 — histórico de publicação
- PR #239 merged; merge commit `2a34b6e1bb6dc374761181a7fc6762f617d7b5da`.
- CI #47666363957 e CI pós-merge #47667059950 passaram.
- Gates de produção #47665825016 passaram: backup cifrado, checksum, descifragem byte-a-byte, restauro PostgreSQL 17 isolado, ensaio da migração e verificação da identidade da base de dados.
- Migração `20261206110000_v072_athlete_names` aplicada e verificada. Não repetir.
- Deployment Vercel production READY: `dpl_Gxubnv393ixxRQddUzzEVsgkGQvJ`, SHA `2a34b6e1bb6dc374761181a7fc6762f617d7b5da`.
- Domínios mantidos: `www.newgameacademy.app` HTTP 200; `newgameacademy.app` HTTP 308 para www.
- APIs de administração sem sessão devolvem 403; páginas protegidas redirecionam para login.

### v0.73 — SCP / MCJ
- Fontes públicas oficiais do Sporting CP identificam a metodologia como Modelo Centrado no Jogador (MCJ).
- A análise compara a evidência pública com os módulos atuais; consultar `docs/plans/v073/plan.md`.
- Não tratar o DDI_U9_UT04_20261015.xlsx como fonte do MCJ.
- Não inventar critérios, escalas, perfis, progressões por escalão ou processos internos que não constem das fontes.
- A implementação funcional depende do manual operacional integral ou de validação explícita do âmbito limitado às fontes públicas.

### v1.0 — em consolidação
- Plano: `docs/plans/v100/plan.md`.
- Auditoria inicial: `docs/audits/v100-audit-2026-12-06.md`.
- PR #243 integrada; releases v0.73 e v0.74 estão publicadas. Produção v0.74: commit e75ac9e6a44d673134b71e65ba9c94c42cb2c866, deployment dpl_FK7YbahoafFH9TWndLoWW9YBqaB6 READY.
- WCAG 2.2 AA: testes axe por cinco perfis e três viewports; CI #47789076219 SUCCESS: unit, integration, TypeScript, build, regressões de autorização/tenant e E2E desktop/tablet/mobile, incluindo WCAG 2.2 AA automatizado.
- Eliminações: épocas e ciclos usam transações Serializable; equipas, épocas, ciclos e eventos do calendário técnico geram registos de auditoria na mesma transação.
- Testes de integração confirmam os novos tipos de evento e rollback quando o registo de auditoria falha.
- Sem alteração de schema ou migração nesta fase.
- Matriz integral de permissões e regressão PDF foram acrescentadas na branch feat/v100-audit-rebased-on-v074; CI completo anterior #47925747346 SUCCESS. A revisão manual WCAG e Core Web Vitals reais continuam pendentes.
- Não declarar v1.0 concluída até fechar os findings e os gates do plano.


### Atualização operacional — 7 de dezembro de 2026, 21:50 UTC
- Produção mantém v0.74 READY em https://newgameacademy.app/ e https://www.newgameacademy.app/; deployment dpl_FK7YbahoafFH9TWndLoWW9YBqaB6, commit e75ac9e6a44d673134b71e65ba9c94c42cb2c866.
- PR #166 (manual New Game) integrada na main pelo squash commit 710d221c5bc0669b48bf5b3d42b00418951ee1a2; o deployment de produção ainda não inclui esse commit.
- PR #244 passou CI completo #47925747346 (unit, integration, Prisma validate, TypeScript, build, E2E desktop/tablet/mobile, tenant/role matrix, match lifecycle e WCAG 2.2 AA automatizado). A branch antiga divergiu da main; as alterações estão a ser reconciliadas na branch feat/v100-audit-rebased-on-v074.
- A matriz confirma ADMINISTRATIVE 403 para equipas/atletas quando os overrides do clube negam explicitamente a área; COACH pode eliminar planeamento e treinos apenas nas equipas atribuídas, mas não eliminar jogos.
- A reconciliação de #246 está a portar apenas o que faltava: controlo UI/API de canDelete nos ciclos e auditoria atómica da eliminação de treinos. O workspace de jogos mais antigo de #246 não será reaproveitado, porque a v0.74 já tem UI mais recente.
- PR #165 permanece fora do caminho crítico: branch antiga com migração Prisma e fluxo separado de pré-visualização de eliminações; requer rebase, avaliação de sobreposição com SportsAuditLog e ensaio isolado antes de qualquer decisão.
- Gates ainda abertos: revisão manual WCAG 2.2 AA, recolha de Core Web Vitals reais e revisão de paginação/consultas. Não declarar v1.0 concluída antes de fechar ou aceitar formalmente estes pontos.
