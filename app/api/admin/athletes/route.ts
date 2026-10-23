import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';

const canManage=(role?:string)=>['ADMIN','COORDINATOR'].includes(role||'');
const include={memberships:{include:{team:true}},guardians:{include:{user:{select:{id:true,name:true,email:true}}}}} as const;
function parseProfile(b:any,requiredName:boolean){
 const name=typeof b?.name==='string'?b.name.trim():'';
 if((requiredName||b?.name!==undefined)&&(name.length<2||name.length>120))throw Error('Nome inválido (2 a 120 caracteres).');
 const birthDate=b?.birthDate?new Date(String(b.birthDate)+'T12:00:00.000Z'):null;
 if(b?.birthDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(b.birthDate))||!birthDate||Number.isNaN(birthDate.getTime())||birthDate.toISOString().slice(0,10)!==b.birthDate||birthDate>new Date()))throw Error('Data de nascimento inválida.');
 const licenseNumber=typeof b?.licenseNumber==='string'?b.licenseNumber.trim():'';if(licenseNumber.length>60)throw Error('Número de licença demasiado longo.');
 const biography=typeof b?.biography==='string'?b.biography.trim():'';if(biography.length>2000)throw Error('Biografia limitada a 2000 caracteres.');
 const jerseyNumber=b?.jerseyNumber===null||b?.jerseyNumber===''||b?.jerseyNumber===undefined?null:Number(b.jerseyNumber);
 if(jerseyNumber!==null&&(!Number.isInteger(jerseyNumber)||jerseyNumber<0||jerseyNumber>99))throw Error('Número de camisola inválido (0 a 99).');
 const photoDataUrl=b?.photoDataUrl===null||b?.photoDataUrl===''?null:b?.photoDataUrl;
 if(photoDataUrl!==null&&(typeof photoDataUrl!=='string'||photoDataUrl.length>500||!/^https:\/\/[a-z0-9-]+\.private\.blob\.vercel-storage\.com\/athletes\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(photoDataUrl)))throw Error('Fotografia inválida. Carrega a imagem através do Vercel Blob.');
 const guardianIds=b?.guardianIds;
 if(guardianIds!==undefined&&(!Array.isArray(guardianIds)||guardianIds.length>10||guardianIds.some((id:unknown)=>typeof id!=='string'||id.length>100)))throw Error('Encarregados de educação inválidos.');
 return {name,birthDate,licenseNumber:licenseNumber||null,biography:biography||null,jerseyNumber,photoDataUrl,guardianIds:guardianIds===undefined?undefined:[...new Set(guardianIds as string[])]};
}
async function guardianValid(ids:string[]){if(!ids.length)return true;return await prisma.user.count({where:{id:{in:ids},role:'GUARDIAN'}})===ids.length;}
export async function GET(){
 const user=await currentUser();if(!user||!canManage(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const [athletes,guardians]=await Promise.all([prisma.athlete.findMany({include,orderBy:{name:'asc'}}),prisma.user.findMany({where:{role:'GUARDIAN'},select:{id:true,name:true,email:true},orderBy:{email:'asc'}})]);
 return NextResponse.json({athletes,guardians});
}
export async function POST(req:NextRequest){
 const user=await currentUser();if(!canManage(user?.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 try{
  const b=await req.json();const p=parseProfile(b,true);const ids=p.guardianIds||[];
  if(!await guardianValid(ids))return NextResponse.json({error:'Encarregado de educação não encontrado ou sem perfil GUARDIAN.'},{status:400});
  const athlete=await prisma.athlete.create({data:{name:p.name,birthDate:p.birthDate,licenseNumber:p.licenseNumber,biography:p.biography,jerseyNumber:p.jerseyNumber,photoDataUrl:p.photoDataUrl,guardians:{create:ids.map(userId=>({user:{connect:{id:userId}}}))}},include});
  return NextResponse.json({athlete},{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Dados inválidos'},{status:400});}
}
export async function PATCH(req:NextRequest){
 const user=await currentUser();if(!canManage(user?.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 try{
  const b=await req.json();const id=typeof b?.id==='string'?b.id:'';
  if(!id)return NextResponse.json({error:'Atleta inválido'},{status:400});
  const old=await prisma.athlete.findUnique({where:{id}});if(!old)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
  const p=parseProfile(b,true);const ids=p.guardianIds;
  if(ids&&!await guardianValid(ids))return NextResponse.json({error:'Encarregado de educação não encontrado ou sem perfil GUARDIAN.'},{status:400});
  const athlete=await prisma.athlete.update({where:{id},data:{name:p.name,birthDate:p.birthDate,licenseNumber:p.licenseNumber,biography:p.biography,jerseyNumber:p.jerseyNumber,photoDataUrl:p.photoDataUrl,...(ids?{guardians:{deleteMany:{},create:ids.map(userId=>({user:{connect:{id:userId}}}))}}:{})},include});
  return NextResponse.json({athlete});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Dados inválidos'},{status:400});}
}
