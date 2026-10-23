const verifyUrl='https://www.google.com/recaptcha/api/siteverify';
export async function verifyRecaptcha(token:unknown):Promise<boolean>{
 const secret=process.env.RECAPTCHA_SECRET_KEY;
 if(!secret||typeof token!=='string'||token.length<10||token.length>4096)return false;
 try{
  const response=await fetch(verifyUrl,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(5000),cache:'no-store'});
  if(!response.ok)return false;
  const result=await response.json() as {success?:boolean;hostname?:string};
  const allowedHost=process.env.RECAPTCHA_ALLOWED_HOSTNAME;
  return result.success===true&&(!allowedHost||result.hostname===allowedHost);
 }catch{return false}
}
