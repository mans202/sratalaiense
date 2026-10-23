/** Centralized athlete profile authorization. No database or session dependencies. */
export function canViewAthlete(
 role:string,
 actorId:string,
 guardianIds:readonly string[],
 assignedCoachIds:readonly string[],
):boolean{
 if(role==='ADMIN'||role==='COORDINATOR')return true;
 if(role==='GUARDIAN')return guardianIds.includes(actorId);
 if(role==='COACH')return assignedCoachIds.includes(actorId);
 return false;
}
