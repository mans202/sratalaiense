# New Game — Contexto permanente do projeto

Atualizado: 5 de dezembro de 2026  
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
- v0.72: separar nome completo oficial e nome de utilização do atleta.
- v0.73: validar metodologia desportiva SCP original; não inferir nem inventar o modelo sem a fonte.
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


## Atualização operacional — 6 de dezembro de 2026

- v0.71 publicada e verificada em produção no deployment Vercel `dpl_DAnehUY2JmDYGm7PBcq7y9j8X86A`, commit `aee745d2bd72a0d466daf361274b5996a4004724`. Backup/restauro/rehearsal/migração protegida #47641756265 e CI pós-merge #47643233686 passaram.
- Domínios confirmados: `www.newgameacademy.app` HTTP 200; `newgameacademy.app` HTTP 308 para www.
- v0.72 em desenvolvimento na branch `feat/v072-athlete-full-and-display-name`.
- Modelo de nomes: `fullName` é o nome oficial; `displayName` é opcional; o campo legado `name` é mantido como alias de apresentação `displayName || fullName`. Writes antigos só em `name` continuam compatíveis, atualizando o nome oficial e limpando o nome de utilização.
- Migração v0.72 aditiva; backfill conserva o valor existente de `name` sem truncar nem normalizar. A validação de novos nomes ocorre na API e trigger PostgreSQL.
