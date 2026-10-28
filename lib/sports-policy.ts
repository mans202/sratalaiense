export type SportsActor = {id:string;role:string};
export function canAccessAthlete(actor:SportsActor, assignedCoachIds:readonly string[]):boolean {
 return ['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||(actor.role==='COACH'&&assignedCoachIds.includes(actor.id));
}
export function canAccessDashboard(actor:SportsActor):boolean {
 return ['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||actor.role==='COACH';
}
export function canSeeAthleteDraft(actor:SportsActor,authorId:string,assignedCoachIds:readonly string[]):boolean {
 return canAccessAthlete(actor,assignedCoachIds)&&(['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||actor.id===authorId);
}
