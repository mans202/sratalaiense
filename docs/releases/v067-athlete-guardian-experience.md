# v0.67 — Experiência do atleta e do encarregado de educação

## Objetivo

Simplificar o acesso dos atletas e das famílias ao acompanhamento desportivo, sem alargar permissões nem alterar os dados existentes.

## Alterações

- Área reservada do encarregado de educação com acesso rápido a atletas, notificações, inscrições/documentos e pagamentos.
- Diretório familiar com cartões de atleta mais claros, resumo das avaliações publicadas e ligação explícita para o perfil desportivo.
- Separação entre a ligação para abrir o perfil e os controlos de consulta das avaliações, evitando elementos interativos aninhados.
- Melhorias de foco visível, alvos de toque e apresentação responsiva nos cartões familiares.
- Perfil do atleta com navegação por âncoras para resumo, jogos, avaliações, evolução e histórico de treinos, com alvos de toque e foco visível.
- Regressões E2E para navegação familiar, perfil do atleta e estrutura acessível dos cartões em desktop, tablet e mobile.

## Segurança e dados

- Mantém-se a política de acesso apenas a atletas ligados ao Guardian.
- O endpoint de resumo de treinos exige ligação familiar explícita para GUARDIAN; permissões genéricas `ATHLETES:VIEW` não alargam o acesso.
- A matriz de permissões não é alterada.
- Sem alterações ao schema Prisma, migrações, dados, secrets, email, flags ou domínios.
- Os percursos existentes de avaliações publicadas, histórico, treinos, jogos e documentos são reutilizados.

## Validação

- CI: Prisma validate, unit, integration, TypeScript, build e suites E2E existentes.
- Suite v0.67: área reservada, navegação Guardian, ausência de administração desportiva e estrutura de cartões sem links/controlos aninhados.
- Preview: validar com o perfil GUARDIAN em desktop, tablet e mobile antes de integrar.
