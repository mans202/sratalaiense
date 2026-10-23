import {NextRequest,NextResponse} from 'next/server';
import {get} from '@vercel/blob';
import {prisma} from '../../../lib/db';
import {currentUser} from '../../../lib/session';
export async function GET(req:NextRequest){
 const user=await currentUser();if(!user)return new NextResponse('Acesso negado',{status:403});
 const id=req.nextUrl.searchParams.get('id');if(!id)return new NextResponse('Atleta inválido',{status:400});
 const athlete=await prisma.athlete.findUnique({where:{id},select:{photoDataUrl:true,guardians:{select:{userId:true}},memberships:{select:{team:{select:{coaches:{select:{userId:true}}}}}}}});
 if(!athlete?.photoDataUrl)return new NextResponse('Fotografia inexistente',{status:404});
 const allowed=['ADMIN','COORDINATOR'].includes(user.role)||athlete.guardians.some(g=>g.userId===user.id)||user.role==='COACH'&&athlete.memberships.some(m=>m.team.coaches.some(c=>c.userId===user.id));
 if(!allowed)return new NextResponse('Acesso negado',{status:403});
 if(athlete.photoDataUrl.startsWith('data:image/'))return new NextResponse(Buffer.from(athlete.photoDataUrl.split(',')[1]||'','base64'),{headers:{'Content-Type':athlete.photoDataUrl.slice(5,athlete.photoDataUrl.indexOf(';')),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 try{
  const result=await get(athlete.photoDataUrl,{access:'private'});
  if(!result||result.statusCode!==200)return new NextResponse('Fotografia inexistente',{status:404});
  return new NextResponse(result.stream as ReadableStream<Uint8Array>,{headers:{'Content-Type':result.blob.contentType||'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return new NextResponse('Fotografia indisponível',{status:502});}
}
