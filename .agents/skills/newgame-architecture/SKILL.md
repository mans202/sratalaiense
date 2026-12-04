---
name: newgame-architecture
description: Use when exploring, changing, or explaining New Game architecture, application structure, integrations, or cross-cutting features. Verify current implementation before proposing changes.
---
# New Game architecture
1. Inspect the current repository, package scripts, routes, libraries, Prisma schema, tests, and release notes before making assumptions.
2. Treat current source code and `main` as truth; historical release notes are context, not proof of current behavior.
3. Identify affected layers: UI, server route/action, authorization, tenant scope, persistence, notifications, tests, and documentation.
4. Prefer extending existing domain models and services over parallel implementations. Reuse validation, session, tenant, and permission helpers.
5. Preserve existing behavior and data unless the requirement explicitly changes it.
6. Stack includes Next.js, React, TypeScript, Prisma, PostgreSQL, Vercel, and GitHub Actions; verify versions and patterns in source.
7. Production contains real athlete, evaluation, and club data. Treat production changes as high risk.
8. Keep configured production domains unchanged unless explicitly requested.
9. Never expose secrets, credentials, athlete data, or private documents in logs, fixtures, screenshots, or commits.
10. Deliver on a dedicated branch with tests and docs. Report exact branch, commit, PR, evidence, and remaining gates; never claim unverified work.
