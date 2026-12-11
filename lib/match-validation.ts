export type MatchStatus='SCHEDULED'|'COMPLETED'|'POSTPONED'|'CANCELLED';
const statuses=['SCHEDULED','COMPLETED','POSTPONED','CANCELLED'];
export type GameFormat='F11'|'F7'|'F5';
export function maxStartersForGameFormat(format:unknown):number|null{
 if(format==='F11')return 11;
 if(format==='F7')return 7;
 if(format==='F5')return 5;
 return null;
}
function optionalMinutes(value:unknown,label:string):number|null{
 if(value===undefined||value===null||value==='')return null;
 const n=Number(value);
 if(!Number.isInteger(n)||n<1||n>150)throw Error(label+' deve estar entre 1 e 150 minutos.');
 return n;
}
function bounded(value:unknown,max:number,required=false){const s=typeof value==='string'?value.trim():'';if(s.length>max||(required&&!s))throw Error('Campo obrigatório ou demasiado longo.');return s;}
function score(value:unknown){if(value===null||value===undefined||value==='')return null;const n=Number(value);if(!Number.isInteger(n)||n<0||n>99)throw Error('Resultado inválido.');return n;}
export function parseMatch(b:Record<string,unknown>){
 const teamId=bounded(b.teamId,100,true),opponent=bounded(b.opponent,120,true),competition=bounded(b.competition,120),round=bounded(b.round,80),venue=bounded(b.venue,160),notes=bounded(b.notes,2000);
 const optionalId=(value:unknown)=>value===undefined?undefined:value==null||value===''?null:bounded(value,100,true);
 const competitionId=optionalId(b.competitionId),roundId=optionalId(b.roundId),venueId=optionalId(b.venueId);
 if(roundId&&!competitionId)throw Error('Uma jornada tem de pertencer a uma competição.');
 const kickoff=new Date(String(b.kickoff||''));if(!Number.isFinite(kickoff.getTime()))throw Error('Data do jogo inválida.');
 const status=String(b.status||'SCHEDULED');if(!statuses.includes(status))throw Error('Estado do jogo inválido.');
 const durationMinutes=optionalMinutes(b.durationMinutes,'A duração do jogo');
 const ownGoalsFor=score(b.ownGoalsFor)??0;
 const goalsFor=score(b.goalsFor),goalsAgainst=score(b.goalsAgainst);
 if(status==='COMPLETED'&&(goalsFor===null||goalsAgainst===null))throw Error('Um jogo terminado exige resultado.');
 if(status!=='COMPLETED'&&ownGoalsFor>0)throw Error('Os golos próprios do adversário só podem ser registados num jogo terminado.');
 if(goalsFor!==null&&ownGoalsFor>goalsFor)throw Error('Os golos próprios do adversário não podem exceder os golos marcados.');
 if(status!=='COMPLETED'&&(goalsFor!==null||goalsAgainst!==null))throw Error('O resultado só é permitido para jogos terminados.');
 return {teamId,opponent,competition:competition||null,competitionId,round:round||null,roundId,venue:venue||null,venueId,notes:notes||null,kickoff,isHome:b.isHome!==false,status:status as MatchStatus,goalsFor,goalsAgainst,durationMinutes,ownGoalsFor};
}
export function parseMatchPlayer(b:Record<string,unknown>,rules:{durationMinutes?:number|null;maxStarters?:number|null;currentStarters?:number}={}){
 const athleteId=bounded(b.athleteId,100,true);
 const calledUp=b.calledUp!==false,played=b.played===true,starter=b.starter===true;
 const number=(v:unknown,max:number)=>{const n=Number(v??0);if(!Number.isInteger(n)||n<0||n>max)throw Error('Estatística inválida.');return n;};
 const minutes=number(b.minutes,150),goals=number(b.goals,99),goalsConceded=number(b.goalsConceded,99),assists=number(b.assists,99),ownGoals=number(b.ownGoals,99);
 if(rules.durationMinutes!=null&&minutes>rules.durationMinutes)throw Error('Os minutos do atleta não podem ultrapassar a duração do jogo ('+rules.durationMinutes+' min).');
 if(starter&&rules.maxStarters!=null&&(rules.currentStarters??0)>=rules.maxStarters)throw Error('O formato '+(rules.maxStarters===11?'F11':rules.maxStarters===7?'F7':'F5')+' permite no máximo '+rules.maxStarters+' titulares.');

 const rating=b.rating==null||b.rating===''?null:Number(b.rating);
 if(rating!==null&&(!Number.isFinite(rating)||rating<0||rating>10))throw Error('Nota deve estar entre 0 e 10.');
 if(starter&&!played)throw Error('Um titular tem de estar marcado como participante.');
 if(!played&&(minutes>0||goals>0||goalsConceded>0||assists>0||ownGoals>0||rating!==null))throw Error('Atleta não participante não pode ter estatísticas.');
 if(!calledUp&&played)throw Error('Um atleta que jogou tem de estar convocado.');
 const notes=bounded(b.notes,1000);
 return {athleteId,calledUp,played,starter,minutes,goals,goalsConceded,assists,ownGoals,rating,notes:notes||null};
}
