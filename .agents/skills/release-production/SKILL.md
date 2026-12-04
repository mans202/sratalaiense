---
name: release-production
description: Use when preparing, approving, merging, migrating, deploying, rolling back, or verifying a New Game release through GitHub Actions and Vercel.
---
# Production release
- Work only on the designated release branch and PR. Do not create competing release PRs or silently change the target.
- Never merge, migrate, promote, or deploy production without explicit user authorization for that release.
- Keep production domains, environment variables, secrets, and feature flags unchanged unless explicitly approved.
- Confirm final PR head SHA and review the complete diff.
- Confirm CI on that exact SHA: Prisma validation, unit/integration tests, TypeScript, build, and relevant E2E/accessibility checks.
- Validate Vercel Preview for affected roles and journeys; record exact URL and state.
- Confirm whether Prisma schema/migrations changed. If yes, complete backup, isolated restore, rehearsal, data comparison, and protected approval first.
- Confirm rollback path and deployment baseline before release.
- After authorization, merge the intended PR and verify the resulting merge commit.
- Verify Vercel production is READY on the expected merge commit, aliases map to it, and safe smoke checks succeed.
- Stop on failing CI, mismatched SHA, missing backup/rehearsal, failed protected approval, or unexpected data effects. Do not bypass gates.
- A Vercel READY state alone does not prove correct code or working user journeys.
