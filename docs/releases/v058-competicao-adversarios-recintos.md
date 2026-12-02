# v0.58 — Competição, Adversários e Recintos

## Estado
- Branch: `feat/v058-competition-opponents-venues`
- Base: `main` @ `8e5402c65f6fed00c65ecaa2cc67eb6bf8b83fe2` (v0.57 publicada)
- Objetivo: consolidar a gestão de competições/jornadas e ligar clubes adversários aos respetivos recintos, com preenchimento automático no jogo e experiência geográfica baseada em Google Maps.
- Esta release deve reutilizar `Competition`, `CompetitionRound`, `OpponentClub`, `Venue` e `Match`; não criar catálogos duplicados.

## Auditoria da main — já existente
- `Competition` pertence a um clube e época, tem formato F11/F7/F5, duração, datas e estado.
- `CompetitionRound` pertence a uma competição, com número, nome e datas.
- `OpponentClub` já guarda nome e emblema e é selecionável no formulário de jogos.
- `Venue` guarda nome, morada, coordenadas opcionais e notas, mas atualmente está associado apenas ao clube que gere a plataforma.
- `Match` já pode referenciar competição, jornada e recinto, preservando também os campos de texto legados.
- Existem APIs e página para gerir competições, jornadas e recintos; o formulário de jogos já seleciona competição/jornada/recinto.
- A seleção do adversário apenas preenche o nome e emblema; não carrega recintos do adversário.
- A página de recintos usa OpenFreeMap/OpenStreetMap e pede coordenadas manuais; não corresponde à preferência definida para esta experiência.

## Âmbito funcional

### A. Clubes adversários e recintos reutilizáveis
- Associar vários recintos a cada clube adversário, dentro do âmbito do clube que gere os dados.
- Cada recinto deve permitir nome, morada e notas; coordenadas permanecem opcionais e nunca são requisito para criar/editar.
- Permitir definir um recinto predefinido por clube adversário e escolher outro quando necessário.
- Ao selecionar o adversário no formulário do jogo, carregar automaticamente os seus recintos e selecionar o predefinido quando exista.
- Ao alterar o adversário, limpar a seleção de recinto anterior para evitar associar o jogo ao recinto errado.
- Manter a possibilidade de indicar local em texto livre para jogos antigos ou exceções.
- Os jogos guardam uma referência estável ao recinto escolhido; alterações futuras à ficha do clube não reescrevem o histórico do jogo.

### B. Google Maps e localização
- Substituir a experiência OpenFreeMap/OpenStreetMap nesta área por pesquisa/visualização Google Maps baseada na morada.
- Disponibilizar mapa incorporado e ligação para abrir/navegar no Google Maps.
- Não exigir chave Google Maps API nem introdução manual de latitude/longitude.
- Quando a morada não estiver disponível, apresentar estado claro e permitir completar a morada; não inventar coordenadas.
- Preservar coordenadas antigas como dados opcionais compatíveis.

### C. Competições e jornadas
- Auditar e completar CRUD de competições e jornadas, incluindo validação de época, formato, datas e pertença ao clube.
- Tornar a associação competição → jornada → jogo clara e consistente.
- Preservar jogos e referências existentes ao editar/arquivar competições ou jornadas.
- Impedir eliminações que quebrem histórico; preferir arquivo ou bloqueio com mensagem explicativa.
- Manter compatibilidade com jogos antigos que só tenham texto livre.

### D. Segurança e integridade
- Todas as leituras/escritas respeitam o clube ativo e permissões MATCHES no servidor.
- Um treinador só gere jogos das equipas atribuídas e não pode usar recintos/clubes de outro tenant.
- Validar no servidor que o recinto pertence ao clube local e, quando ligado a adversário, que pertence ao adversário selecionado.
- Impedir referências cruzadas entre clubes e preservar o histórico de jogos.
- Não expor dados privados de outros clubes.

### E. Experiência
- Mobile-first, desktop/tablet/mobile, WCAG 2.2 AA.
- Pesquisa e seleção simples de adversário/recinto, com endereço visível e ação de navegação.
- Reutilizar os componentes e o design system existentes; evitar páginas duplicadas.

## Critérios de aceitação
- Um clube adversário pode ter vários recintos e um predefinido.
- Selecionar o adversário num jogo carrega automaticamente os seus recintos; escolher outro é possível.
- Mudar de adversário nunca mantém silenciosamente o recinto anterior.
- O recinto fica associado ao jogo e o histórico não muda quando a ficha do adversário é editada.
- Mapa incorporado e link de navegação abrem Google Maps com a morada; não é necessário introduzir coordenadas.
- Competições, jornadas e jogos mantêm associações coerentes e limitadas ao clube/época.
- Jogos legados continuam editáveis sem migração destrutiva ou perda dos campos de texto.
- Testes negativos cobrem acessos cruzados entre clubes e referências inválidas.
- Testes unitários, integração, TypeScript, build, E2E desktop/tablet/mobile e acessibilidade passam.

## Estratégia de implementação e release
1. Auditar os fluxos atuais e reutilizar os modelos/APIs existentes.
2. Implementar a associação de recintos a clubes adversários e a seleção automática.
3. Preparar migração aditiva e retrocompatível apenas se necessária; nunca reescrever histórico nem eliminar dados.
4. Substituir a experiência de mapa nesta área por Google Maps baseado em morada.
5. Executar testes locais/static/typecheck/build antes de consumir GitHub Actions.
6. Executar CI de forma controlada, sem retries inúteis.
7. Validar Preview com SUPER_ADMIN, CLUB_MANAGER, ADMIN, COORDINATOR e COACH, incluindo isolamento entre clubes e equipas.
8. Se houver migração: rehearsal numa base Preview isolada, backup verificável e plano de rollback antes de produção.
9. Só publicar após todos os gates; confirmar deployment READY e domínio `newgameacademy.app` inalterado.

## Restrições
- Não alterar o domínio `newgameacademy.app`.
- Não executar testes mutáveis em produção.
- Não apagar nem reescrever jogos, convocatórias, resultados ou estatísticas existentes.
- Não exigir coordenadas manuais; não usar OpenStreetMap/OpenFreeMap como experiência principal desta área.
- Minimizar consumo de GitHub Actions.
- Esta branch/PR não deve ser integrada nem publicada até validação e gates concluídos.
