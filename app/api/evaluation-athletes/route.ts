import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';
export async function GET(){
 const user=await currentUser();
 if(!user||!['ADMIN','COACH'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const athletes=await prisma.athlete.findMany({where:user.role==='ADMIN'?{}:{memberships:{some:{team:{coaches:{some:{userId:user.id}}}}}},select:{id:true,name:true},orderBy:{name:'asc'}});
 return NextResponse.json({athletes});
}
