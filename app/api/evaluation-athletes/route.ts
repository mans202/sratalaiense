import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';
export async function GET(){
 const user=await currentUser();
 if(!user||!['ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const athletes=await prisma.athlete.findMany({where:['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user.role)?{}:{memberships:{some:{team:{coaches:{some:{userId:user.id}}}}}},select:{id:true,name:true,memberships:{select:{team:{select:{id:true,name:true,season:true,coaches:{select:{userId:true}}}}}}},orderBy:{name:'asc'}});
 return NextResponse.json({athletes:athletes.map(a=>({id:a.id,name:a.name,teams:a.memberships.filter(m=>['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user.role)||m.team.coaches.some(c=>c.userId===user.id)).map(m=>({id:m.team.id,name:m.team.name,season:m.team.season}))}))});
}
