export const participationStates=['UNRECORDED','PRESENT','JUSTIFIED_ABSENCE','UNJUSTIFIED_ABSENCE','CONDITIONED','INJURED','EXCUSED','SUSPENDED'] as const;
export type ParticipationState=(typeof participationStates)[number];
export function canManageTeam(role:string,actorId:string,assignedCoachIds:readonly string[]):boolean{
 return role==='SUPER_ADMIN'||role==='CLUB_MANAGER'||role==='ADMIN'||(role==='COORDINATOR'||role==='ADMINISTRATIVE')||(role==='COACH'&&assignedCoachIds.includes(actorId));
}
export function validateAttendance(input:{participation:string;minutes:number;volumeValue:number;durationMinutes:number;volumeUnit:string}):string|null{
 const {participation,minutes,volumeValue,durationMinutes,volumeUnit}=input;
 if(!participationStates.includes(participation as ParticipationState))return 'Estado de participação inválido';
 const present=participation==='PRESENT'||participation==='CONDITIONED';
 if(!Number.isInteger(minutes)||minutes<0||minutes>durationMinutes||!Number.isFinite(volumeValue)||volumeValue<0||volumeValue>100000||(!present&&(minutes!==0||volumeValue!==0)))return 'Volume ou minutos inválidos';
 if(volumeUnit==='min'&&volumeValue>durationMinutes)return 'Volume em minutos superior à duração prevista';
 return null;
}
