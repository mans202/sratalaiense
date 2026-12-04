---
name: security-permissions
description: Use when changing authentication, authorization, roles, navigation, API access, family access, impersonation, or sensitive data handling in New Game.
---
# Security and permissions
- Enforce authorization server-side for every page, route handler, server action, file access, and mutation. Hiding a menu item is not authorization.
- Deny by default. Validate session, active account, impersonation, role, tenant membership, ownership, and requested action.
- Never trust client-supplied user, club, athlete, team, role, or permission values as authority.
- Reuse session, tenant-scope, and permission helpers; audit all callers when changing a shared helper.
- GUARDIAN is a family role, not a sports-administration role. Block the sports-admin area and administrative APIs even if a configurable override attempts to grant access.
- Preserve legitimate family access: linked athletes, permitted published individual evaluations, and authorized documents/receipts.
- Read the sports-admin allowlist from current source; do not duplicate or invent it. Verify SUPER_ADMIN from the authenticated account.
- Non-global users must resolve to exactly one active club membership under current policy. Reject role mismatches where session policy requires it.
- Scope reads, writes, counts, exports, and nested relations to authorized club/team/resource. COACH visibility follows current CoachAssignment/team scope.
- Overrides may narrow baseline access but must never elevate protected family-only roles.
- Test UI navigation, direct URLs, direct API GET/mutations, cross-club/team IDs, impersonation, inactive memberships, and preserved guardian family journeys.
