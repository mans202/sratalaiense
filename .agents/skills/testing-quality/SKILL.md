---
name: testing-quality
description: Use when adding features, fixing bugs, changing permissions, reviewing regressions, or preparing New Game releases that need automated validation.
---
# Testing and quality
- Read package scripts and CI workflows first; use established commands and fixtures.
- Add unit tests for business rules and permission matrices, integration tests for persistence/tenant queries, and Playwright E2E for journeys and direct route/API access.
- Cover desktop, tablet, and mobile when navigation or responsive behavior changes. Include WCAG checks where relevant.
- For permission-sensitive work test positive and negative behavior for affected roles, including GUARDIAN, COACH, CLUB_MANAGER, ADMIN, COORDINATOR, ADMINISTRATIVE, and SUPER_ADMIN as applicable.
- Test API requests as well as UI visibility. Include cross-club/team identifiers and guardian family flows.
- Run focused tests first, then full CI-equivalent validation when practical.
- Do not retry Actions repeatedly without identifying failed jobs and confirming runner availability.
- Preserve artifacts and investigate failures; never weaken assertions merely to obtain a green build.
- Record exact commit SHA, workflow run, job conclusions, test categories, Preview state, and warnings. Distinguish skipped tests from passed tests.
- Never report a test as passing without evidence for the exact commit/run.
