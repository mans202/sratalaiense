import {NextRequest,NextResponse} from 'next/server';
import {put} from '@vercel/blob';
import {currentUser} from '../../../../lib/session';
const types=['image/jpeg','image/png','image/webp'];
export async function POST(req:NextRequest){
 const user=await currentUser();
 if(!user||!['ADMIN','COORDINATOR'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 if(!process.env.BLOB_READ_WRITE_TOKEN)return NextResponse.json({error:'Vercel Blob não está ligado a este projeto.'},{status:503});
 try{
  const form=await req.formData();const file=form.get('file');
  if(!(file instanceof File)||!types.includes(file.type)||file.size===0||file.size>2_000_000)return NextResponse.json({error:'Usa JPG, PNG ou WebP até 2 MB.'},{status:400});
  const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
  const blob=await put('athletes/'+crypto.randomUUID()+'.'+ext,file,{access:'private',contentType:file.type,addRandomSuffix:false});
  return NextResponse.json({url:blob.url});
 }catch{return NextResponse.json({error:'Falha ao enviar fotografia para o Vercel Blob.'},{status:500});}
}
