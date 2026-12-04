# Agent Skills no New Game

O repositório adota o standard aberto [Agent Skills](https://agentskills.io/specification) para competências especializadas de agentes de desenvolvimento.

## Localização
As skills partilhadas vivem em `.agents/skills/<skill-name>/SKILL.md`. Cada ficheiro contém frontmatter YAML com `name` e `description`, seguido de instruções Markdown. O nome tem de corresponder à pasta. A descoberta efetiva depende do cliente de agente e da sua implementação do standard.

## Skills
- `newgame-architecture`: arquitetura e decisões transversais.
- `security-permissions`: autenticação, autorização, papéis e dados sensíveis.
- `multi-club-isolation`: isolamento de clubes, equipas e atletas.
- `prisma-database`: Prisma, PostgreSQL, migrações e backfills.
- `testing-quality`: testes, regressões, acessibilidade e CI.
- `release-production`: PRs, backups, migrações, deploy e rollback.
- `ui-ux-accessibility`: interface mobile-first e WCAG 2.2 AA.
- `sports-management`: domínio desportivo e percursos de atletas/famílias.

## Princípios
- As skills são carregadas sob procura; não substituem instruções globais, documentação nem revisão humana.
- Ler a skill relevante e consultar sempre o código atual antes de assumir que uma regra continua válida.
- As skills orientam o trabalho; não concedem permissões nem executam ações por si.
- O standard define o formato, não garante a segurança do conteúdo. Rever integralmente skills externas e scripts antes de as instalar.
- Manter instruções curtas, específicas e ligadas a práticas verificáveis do repositório.

## Validação
Para cada skill confirmar: existe `SKILL.md`; `name` corresponde à pasta; o nome usa minúsculas, números e hífenes; `description` não está vazia nem excede 1024 caracteres; o conteúdo não inclui segredos nem instruções que contornem os controlos de release.
