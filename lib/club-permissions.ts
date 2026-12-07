import { prisma } from './db';

export const AREAS = ['CLUB_SETTINGS','USERS','ATHLETES','TEAMS','PLANNING','TRAINING','MATCHES','EVALUATIONS','COMMUNICATIONS','FINANCE','FAMILY','TECHNICAL_COORDINATION'] as const;
export const ACTIONS = ['VIEW','CREATE','UPDATE','DELETE','PUBLISH','VALIDATE','MANAGE'] as const;
export const ROLES = ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'] as const;
export type Area = typeof AREAS[number];
export type Action = typeof ACTIONS[number];
export type MemberRole = typeof ROLES[number];

const staff = ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'];
const managers = ['CLUB_MANAGER','ADMIN'];
const coordinators = ['CLUB_MANAGER','ADMIN','COORDINATOR'];
const coaches = ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'];
const finance = ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'];
export function defaultPermission(role: MemberRole, area: Area, action: Action): boolean {
  if (role === 'GUARDIAN' && area === 'TRAINING' && action === 'VIEW') return true;
  if (area === 'CLUB_SETTINGS') return role === 'CLUB_MANAGER' && ['VIEW','UPDATE','MANAGE'].includes(action);
  if (area === 'USERS') {
    if (action === 'VIEW') return ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role);
    return (action === 'CREATE' ? ['CLUB_MANAGER','ADMIN','COORDINATOR'].includes(role) : ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role) && ['UPDATE','MANAGE'].includes(action));
  }
  if (area === 'ATHLETES' || area === 'TEAMS') {
    if (action === 'VIEW') return [...staff,'GUARDIAN'].includes(role);
    if (action === 'CREATE') return ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(role);
    return (['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role) && ['UPDATE','DELETE','MANAGE'].includes(action)) || (role === 'COACH' && area === 'ATHLETES' && action === 'UPDATE');
  }
  if (['PLANNING','TRAINING','MATCHES'].includes(area)) return action === 'VIEW' ? staff.includes(role) : (action === 'DELETE' ? coordinators.includes(role) || role === 'COACH' : coaches.includes(role) && ['CREATE','UPDATE','MANAGE'].includes(action));
  if (area === 'EVALUATIONS') {
    if (action === 'VIEW') return [...coaches,'ADMINISTRATIVE'].includes(role);
    if (['CREATE','UPDATE'].includes(action)) return coaches.includes(role);
    if (action === 'PUBLISH') return coaches.includes(role);
    return coordinators.includes(role) && ['DELETE','MANAGE'].includes(action);
  }
  if (area === 'COMMUNICATIONS') {
    if (action === 'VIEW') return staff.includes(role) || role === 'GUARDIAN';
    if (['CREATE','UPDATE','PUBLISH'].includes(action)) return staff.includes(role);
    return ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role) && ['DELETE','MANAGE'].includes(action);
  }
  if (area === 'FINANCE') {
    if (role === 'GUARDIAN') return ['VIEW','CREATE'].includes(action);
    return ['VIEW','CREATE','UPDATE','VALIDATE'].includes(action) ? finance.includes(role) : managers.includes(role) && ['DELETE','MANAGE'].includes(action);
  }
  if (area === 'FAMILY') return action === 'VIEW' ? role === 'GUARDIAN' || staff.includes(role) : role !== 'GUARDIAN' && coordinators.includes(role) && ['CREATE','UPDATE','DELETE','MANAGE'].includes(action);
  if (area === 'TECHNICAL_COORDINATION') return action === 'VIEW' ? ['CLUB_MANAGER','ADMIN','COORDINATOR','COACH'].includes(role) : coordinators.includes(role) && ['CREATE','UPDATE','DELETE','MANAGE'].includes(action);
  return false;
}
export function effectivePermission(role: MemberRole, area: Area, action: Action, override?: boolean): boolean {
  const baseline = defaultPermission(role, area, action);
  // Club configuration may restrict Guardian defaults, but must never elevate this family-only role.
  if (role === 'GUARDIAN' && !baseline) return false;
  return override ?? baseline;
}

export function coachTeamScopedDeletePermission(
  role: string, area: Area, action: Action, teamId?: string, override?: boolean,
): boolean | null {
  if (role !== 'COACH' || action !== 'DELETE' || !['PLANNING','TRAINING','MATCHES'].includes(area)) return null;
  // Coaches may delete only team-owned resources after the caller has verified CoachAssignment.
  // An explicit club-level denial remains authoritative; a grant can never remove the team boundary.
  return Boolean(teamId) && override !== false;
}

export async function canPerformClubAction(input: {userId:string; clubId:string|null|undefined; role:string; area:Area; action:Action; teamId?:string}): Promise<boolean> {
  const {userId,clubId,role,area,action,teamId}=input;
  if (!userId || !clubId) return false;
  const membership = await prisma.clubMembership.findFirst({where:{userId,clubId,isActive:true,club:{isActive:true}},select:{role:true}});
  if (!membership || membership.role === 'SUPER_ADMIN' || membership.role !== role) return false;
  const memberRole = membership.role as MemberRole;
  if (teamId) {
    if (!await prisma.team.findFirst({where:{id:teamId,clubId},select:{id:true}})) return false;
    if (memberRole === 'COACH' && !await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId,userId}},select:{teamId:true}})) return false;
    if (memberRole === 'GUARDIAN' && !await prisma.teamMembership.findFirst({where:{teamId,athlete:{clubId,guardians:{some:{userId}}}},select:{teamId:true}})) return false;
  }
  const override = await prisma.clubPermission.findUnique({where:{clubId_role_area_action:{clubId,role:memberRole,area,action}},select:{allowed:true}});
  const coachTeamDelete = coachTeamScopedDeletePermission(memberRole,area,action,teamId,override?.allowed);
  if (coachTeamDelete !== null) return coachTeamDelete;
  return effectivePermission(memberRole,area,action,override?.allowed);
}
