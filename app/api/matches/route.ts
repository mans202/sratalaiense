import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {currentUser} from '../../../lib/session';
import {parseMatch,parseMatchPlayer} from '../../../lib/match-validation';
async function access(teamId:string,write:boolean){
 const user=await currentUser();if(!user)return false;
 if(['ADMIN','COORDINATOR'].includes(user.role))return true;
 if(user.role!=='COACH')return false;
 return !!(await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId,userId:user.id}}}));
}
export async function GET(req:NextRequest){
 const user=await currentUser();if(!user||user.role==='GUARDIAN')return NextResponse.json({error:'Acesso negado'},{status:403});
 const teamId=req.nextUrl.searchParams.get('teamId')||'';
 const teams=['ADMIN','COORDINATOR'].includes(user.role)?await prisma.team.findMany({orderBy:[{season:'desc'},{name:'asc'}]}):await prisma.team.findMany({where:{coaches:{some:{userId:user.id}}},orderBy:[{season:'desc'},{name:'asc'}]});
 const allowed=teams.map(t=>t.id);
 if(teamId&&!allowed.includes(teamId))return NextResponse.json({error:'Equipa não autorizada'},{status:403});
 const matches=await prisma.match.findMany({where:{teamId:teamId||{in:allowed}},include:{team:{select:{id:true,name:true,season:true}},players:{include:{athlete:{select:{id:true,name:true,jerseyNumber:true}}}}},orderBy:{kickoff:'desc'},take:200});
 const athletes=await prisma.athlete.findMany({where:{memberships:{some:{teamId:{in:allowed}}}},select:{id:true,name:true,jerseyNumber:true,memberships:{select:{teamId:true}}},orderBy:{name:'asc'}});
 return NextResponse.json({matches,teams,athletes});
}
export async function POST(req:NextRequest){
 try{
  const b=await req.json();const data=parseMatch(b);
  if(!await access(data.teamId,true))return NextResponse.json({error:'Acesso negado'},{status:403});
  const match=await prisma.match.create({data});
  return NextResponse.json({match},{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Dados inválidos'},{status:400})}
}
export async function PATCH(req:NextRequest){
 try{
  const b=await req.json();const id=typeof b.id==='string'?b.id:'';
  const old=id?await prisma.match.findUnique({where:{id}}):null;
  if(!old)return NextResponse.json({error:'Jogo não encontrado'},{status:404});
  if(!await access(old.teamId,true))return NextResponse.json({error:'Acesso negado'},{status:403});
  if(b.action==='player'){
   const data=parseMatchPlayer(b);
   const member=await prisma.teamMembership.findUnique({where:{teamId_athleteId:{teamId:old.teamId,athleteId:data.athleteId}}});
   if(!member)return NextResponse.json({error:'Atleta não pertence à equipa'},{status:400});
   if(old.status!=='COMPLETED'&&(data.played||data.minutes||data.goals||data.assists||data.rating!==null))return NextResponse.json({error:'Conclui o jogo antes de registar estatísticas'},{status:400});
   const {athleteId,...stats}=data;
   const player=await prisma.matchPlayerStat.upsert({where:{matchId_athleteId:{matchId:id,athleteId}},create:{matchId:id,athleteId,...stats},update:stats});
   return NextResponse.json({player});
  }
  const data=parseMatch({...b,teamId:old.teamId});
  const match=await prisma.match.update({where:{id},data});
  return NextResponse.json({match});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Dados inválidos'},{status:400})}
}
