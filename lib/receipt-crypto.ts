import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const PREFIX=Buffer.from('SRAENC01','ascii');
function key():Buffer{
 const encoded=process.env.PAYMENT_RECEIPT_KEY;
 if(!encoded)throw new Error('PAYMENT_RECEIPT_KEY não configurada');
 const result=Buffer.from(encoded,'base64');
 if(result.length!==32)throw new Error('PAYMENT_RECEIPT_KEY deve conter 32 bytes em base64');
 return result;
}
export function encryptReceipt(data:Uint8Array):Buffer{
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);
 const ciphertext=Buffer.concat([cipher.update(data),cipher.final()]);
 return Buffer.concat([PREFIX,iv,cipher.getAuthTag(),ciphertext]);
}
export function decryptReceipt(data:Uint8Array):Buffer{
 const blob=Buffer.from(data);
 if(blob.length<PREFIX.length+12+16||!blob.subarray(0,PREFIX.length).equals(PREFIX))throw new Error('Comprovativo não cifrado ou inválido');
 const iv=blob.subarray(8,20),tag=blob.subarray(20,36);
 const decipher=createDecipheriv('aes-256-gcm',key(),iv);
 decipher.setAuthTag(tag);
 return Buffer.concat([decipher.update(blob.subarray(36)),decipher.final()]);
}
