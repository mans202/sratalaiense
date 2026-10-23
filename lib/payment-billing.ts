export function monthlyCharge(input:{monthlyAmountCents:number;siblingDiscountPercent:number;isExempt:boolean;dueDay:number;period:string}):{amountCents:number;dueDate:Date;status:'EXEMPT'|'PENDING'}|null{
 const {monthlyAmountCents,siblingDiscountPercent,isExempt,dueDay,period}=input;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!Number.isSafeInteger(monthlyAmountCents)||monthlyAmountCents<0||monthlyAmountCents>100000000||!Number.isInteger(siblingDiscountPercent)||siblingDiscountPercent<0||siblingDiscountPercent>100||!Number.isInteger(dueDay)||dueDay<1||dueDay>28)return null;
 const amountCents=isExempt?0:Math.round(monthlyAmountCents*(100-siblingDiscountPercent)/100);
 return {amountCents,dueDate:new Date(period+'-'+String(dueDay).padStart(2,'0')+'T12:00:00.000Z'),status:isExempt?'EXEMPT':'PENDING'};
}
