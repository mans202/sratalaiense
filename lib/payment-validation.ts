export function normalizePortugueseIban(value:string):string|null {
 const iban=value.replace(/\s+/g,'').toUpperCase();
 if(!/^PT50[0-9]{21}$/.test(iban))return null;
 const rearranged=iban.slice(4)+iban.slice(0,4);
 let remainder=0;
 for(const char of rearranged){
  const digits=char>='A'&&char<='Z'?String(char.charCodeAt(0)-55):char;
  for(const digit of digits)remainder=(remainder*10+Number(digit))%97;
 }
 return remainder===1?iban:null;
}
export function parseEuroCents(raw:string):number|null{
 const text=raw.trim().replace(',','.');
 if(!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(text))return null;
 const [euros,cents='']=text.split('.');
 const value=Number(euros)*100+Number(cents.padEnd(2,'0'));
 return Number.isSafeInteger(value)&&value<=100000000?value:null;
}
export function parsePaymentDueDate(raw:string):Date|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return null;
 const d=new Date(raw+'T12:00:00.000Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===raw?d:null;
}
export function paymentDueSoon(dueDate:Date,now:Date,reminderDays:number):boolean{
 const due=Date.UTC(dueDate.getUTCFullYear(),dueDate.getUTCMonth(),dueDate.getUTCDate());
 const today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
 return due<=today+Math.max(0,Math.min(30,reminderDays))*86400000;
}
export function isSupportedReceipt(bytes:Uint8Array):'application/pdf'|'image/png'|'image/jpeg'|null{
 if(bytes.length<8||bytes.length>2*1024*1024)return null;
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png';
 if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217)return 'image/jpeg';
 if(bytes.length>=8&&[37,80,68,70,45].every((v,i)=>bytes[i]===v)&&new TextDecoder('ascii').decode(bytes.slice(-1024)).includes('%%EOF'))return 'application/pdf';
 return null;
}
