---
name: sports-management
description: Use when changing sports workflows for clubs, seasons, age groups, teams, athletes, training, attendance, matches, evaluations, game models, planning, or families.
---
# Sports management domain
- Inspect current Prisma models, domain services, UI flows, role rules, and release notes before changing sports behavior.
- Reuse existing entities and relationships; do not create duplicate concepts for matches, evaluations, planning cycles, teams, or athlete statistics.
- Keep club, season, age-group, team, and coach-assignment relationships consistent.
- Distinguish team roster, coach assignment, athlete club association, and guardian relationship.
- Treat athlete profiles, photos, dates of birth, evaluations, and family documents as sensitive personal data.
- Guardians access only linked athletes' permitted family information and published individual evaluations. Do not expose collective analysis or sports administration unless current policy explicitly allows it.
- Preserve historical evaluations and match records when changing active/inactive associations.
- Keep macrocycle, mesocycle, microcycle, sessions, and objectives connected according to existing models.
- Distinguish convocation from actual participation; preserve minutes, goals, assists, and existing statistics.
- Keep game-model phases and tactical drawings aligned with existing domain representation.
- Filter coach views by assigned teams/age groups, not broad club membership. Test cross-season, cross-team, and cross-club cases.
