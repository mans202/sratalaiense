export type MatchStatus='SCHEDULED'|'COMPLETED'|'POSTPONED'|'CANCELLED';
const statuses=['SCHEDULED','COMPLETED','POSTPONED','CANCELLED'];
function bounded(value:unknown,max:number,required=false){const s=typeof value==='string'?value.trim():'';if(s.length>max||(required&&!s))throw Error('Campo obrigatório ou demasiado longo.');return s;}
function score(value:unknown){if(value===null||value===undefined||value==='')return null;const n=Number(value);if(!Number.isInteger(n)||n<0||n>99)throw Error('Resultado inválido.');return n;}
export function parseMatch(b:Record<string,unknown>){
 const teamId=bounded(b.teamId,100,true),opponent=bounded(b.opponent,120,true),competition=bounded(b.competition,120),round=bounded(b.round,80),venue=bounded(b.venue,160),notes=bounded(b.notes,2000);\n const optionalId=(value:unknown)=>value===undefined?undefined:value==null||value===''?null:bounded(value,100,true);\n const competitionId=optionalId(b.competitionId),roundId=optionalId(b.roundId),venueId=optionalId(b.venueId);\n if(roundId&&!competitionId)throw Error('Uma jornada tem de pertencer a uma competição.');
 const kickoff=new Date(String(b.kickoff||''));if(!Number.isFinite(kickoff.getTime()))throw Error('Data do jogo inválida.');
 const status=String(b.status||'SCHEDULED');if(!statuses.includes(status))throw Error('Estado do jogo inválido.');
 const goalsFor=score(b.goalsFor),goalsAgainst=score(b.goalsAgainst);
 if(status==='COMPLETED'&&(goalsFor===null||goalsAgainst===null))throw Error('Um jogo terminado exige resultado.');
 if(status!=='COMPLETED'&&(goalsFor!==null||goalsAgainst!==null))throw Error('O resultado só é permitido para jogos terminados.');
 return {teamId,opponent,competition:competition||null,competitionId,round:round||null,roundId,venue:venue||null,venueId,notes:notes||null,kickoff,isHome:b.isHome!==false,status:status as MatchStatus,goalsFor,goalsAgainst};
}
export function parseMatchPlayer(b:Record<string,unknown>){
 const athleteId=bounded(b.athleteId,100,true);
 const calledUp=b.calledUp!==false,played=b.played===true,starter=b.starter===true;
 const number=(v:unknown,max:number)=>{const n=Number(v??0);if(!Number.isInteger(n)||n<0||n>max)throw Error('Estatística inválida.');return n;};
 const minutes=number(b.minutes,150),goals=number(b.goals,99),assists=number(b.assists,99);
 const rating=b.rating==null||b.rating===''?null:Number(b.rating);
 if(rating!==null&&(!Number.isFinite(rating)||rating<0||rating>10))throw Error('Nota deve estar entre 0 e 10.');
 if(starter&&!played)throw Error('Um titular tem de estar marcado como participante.');\n if(!played&&(minutes>0||goals>0||assists>0||rating!==null))throw Error('Atleta não participante não pode ter estatísticas.');
 if(!calledUp&&played)throw Error('Um atleta que jogou tem de estar convocado.');
 const notes=bounded(b.notes,1000);
 return {athleteId,calledUp,played,starter,minutes,goals,assists,rating,notes:notes||null};
}
