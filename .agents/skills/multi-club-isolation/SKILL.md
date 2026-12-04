---
name: multi-club-isolation
description: Use when implementing or reviewing club tenancy, memberships, team assignments, athlete visibility, reports, exports, or queries that could cross club or team boundaries.
---
# Multi-club isolation
- Resolve tenant scope from the authenticated user's active membership using existing tenant-context/policy helpers.
- Never accept a client-provided club ID as proof of access. Treat it only as a filter after authorization.
- Non-global users are restricted to one active club association under current policy; SUPER_ADMIN is the explicit global exception.
- Preserve historical-membership rules; do not reactivate or create memberships during unrelated work.
- Put club/team constraints in database queries, not only post-query filtering. Apply scope to counts, pagination, search, autocomplete, exports, jobs, notifications, and nested relations.
- For COACH, derive visible teams from CoachAssignment and athletes from those teams according to current product rules.
- For GUARDIAN, derive athletes from the authenticated guardian relationship, never the whole club.
- Load mutation targets inside authorized scope and re-check ownership inside transactions where concurrent changes matter.
- Test with at least two clubs and multiple teams/age groups. Assert no read/count/update/delete/export/inference across boundaries.
- Include coaches assigned to multiple age groups and verify unrelated groups remain invisible. Avoid leaking whether out-of-scope records exist.
