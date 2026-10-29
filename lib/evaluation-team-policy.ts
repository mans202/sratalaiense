export type EvaluationTeamChoice={id:string;season:string;name:string;coachIds:readonly string[]};
export type EvaluationActor={id:string;role:string};
export function allowedEvaluationTeams(actor:EvaluationActor,teams:readonly EvaluationTeamChoice[]){
 return teams.filter(t=>['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(actor.role)||(actor.role==='COACH'&&t.coachIds.includes(actor.id)));
}
export function canCreateEvaluationInTeam(actor:EvaluationActor,team:EvaluationTeamChoice|undefined){
 return !!team&&allowedEvaluationTeams(actor,[team]).length===1;
}
