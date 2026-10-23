import {currentUser} from './session';
import {prisma} from './db';
export async function paymentUser(){const u=await currentUser();if(!u)throw new Error('UNAUTHORIZED');return u}
export function canManage(role:string){return role==='ADMIN'}
export async function canSeePayment(user:{id:string;role:string},athleteId:string){
 if(canManage(user.role))return true;
 if(user.role!=='GUARDIAN')return false;
 return !!(await prisma.guardianLink.findUnique({where:{userId_athleteId:{userId:user.id,athleteId}}}));
}
export function sameOrigin(req:Request){
 const origin=req.headers.get('origin');if(!origin)return false;
 try{return new URL(origin).host===new URL(req.url).host}catch{return false}
}
export function money(cents:number){return (cents/100).toLocaleString('pt-PT',{style:'currency',currency:'EUR'})}
export function paymentState(status:string,due:Date){
 if(status==='PENDING'&&due.getTime()<Date.now())return 'Em atraso';
 return ({PENDING:'Por pagar',UNDER_REVIEW:'Em validação',PAID:'Pago',OVERDUE:'Em atraso',EXEMPT:'Isento'} as Record<string,string>)[status]||status;
}
