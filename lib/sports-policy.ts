export type SportsActor = {id:string;role:string};
export function canAccessAthlete(actor:SportsActor, assignedCoachIds:readonly string[]):boolean {
 return ['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||(actor.role==='COACH'&&assignedCoachIds.includes(actor.id));
}
export function canAccessDashboard(actor:SportsActor):boolean {
 return ['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||actor.role==='COACH';
}
export function canSeeAthleteDraft(actor:SportsActor,authorId:string,assignedCoachIds:readonly string[]):boolean {
 return canAccessAthlete(actor,assignedCoachIds)&&(['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||actor.id===authorId);
}
