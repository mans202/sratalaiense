export type NoticeRole='ADMIN'|'COORDINATOR'|'COACH'|'GUARDIAN';
export function canPublishAnnouncement(role:NoticeRole, audience:'ALL'|'TEAM', assignedToTeam:boolean){
 if(role==='ADMIN')return true;
 if(audience==='ALL')return false;
 return role==='COORDINATOR'||(role==='COACH'&&assignedToTeam);
}
export function validAnnouncement(title:string,body:string){return title.trim().length>0&&title.trim().length<=160&&body.trim().length>0&&body.trim().length<=3000;}
