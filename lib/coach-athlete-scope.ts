/**
 * Prisma where fragment that limits a coach's athlete visibility to athletes
 * with a membership in at least one team assigned to that coach.
 */
export function coachAthleteMembershipScope(userId: string) {
  return {
    memberships: {
      some: {
        team: {
          coaches: {
            some: { userId },
          },
        },
      },
    },
  };
}
