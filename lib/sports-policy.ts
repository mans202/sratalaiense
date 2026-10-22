export type SportsActor = {id:string;role:string};
export function canAccessAthlete(actor:SportsActor, assignedCoachIds:readonly string[]):boolean {
 return actor.role==='ADMIN'||(actor.role==='COACH'&&assignedCoachIds.includes(actor.id));
}
export function canAccessDashboard(actor:SportsActor):boolean {
 return actor.role==='ADMIN'||actor.role==='COACH';
}
export function canSeeAthleteDraft(actor:SportsActor,authorId:string,assignedCoachIds:readonly string[]):boolean {
 return canAccessAthlete(actor,assignedCoachIds)&&(actor.role==='ADMIN'||actor.id===authorId);
}
