import {createCipheriv,createDecipheriv,createHmac,hkdfSync,randomBytes} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {argon2id,argon2Verify} from 'hash-wasm'

const algorithm='aes-256-gcm'
export const newKey=()=>randomBytes(32)
export const derive=(key:Buffer,purpose:string)=>Buffer.from(hkdfSync('sha256',key,'arcm',purpose,32))
export const aad=(...parts:string[])=>JSON.stringify(parts)

// Formato: versión(1) | iv(12) | texto cifrado | etiqueta(16)
export function seal(key:Buffer,version:number,value:string,context:string):Buffer{
 const iv=randomBytes(12)
 const cipher=createCipheriv(algorithm,key,iv,{authTagLength:16})
 cipher.setAAD(Buffer.from(context))
 const body=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
 return Buffer.concat([Buffer.from([version]),iv,body,cipher.getAuthTag()])
}
export function open(key:Buffer,blob:Uint8Array,context:string):string{
 const data=Buffer.from(blob)
 if(data.length<29)throw Error('Dato cifrado incompleto')
 const decipher=createDecipheriv(algorithm,key,data.subarray(1,13),{authTagLength:16})
 decipher.setAAD(Buffer.from(context))
 decipher.setAuthTag(data.subarray(-16))
 return Buffer.concat([decipher.update(data.subarray(13,-16)),decipher.final()]).toString('utf8')
}
export const wrapKey=(master:Buffer,key:Buffer,academyId:string)=>
 seal(derive(master,'wrap'),1,key.toString('base64'),aad('key',academyId))
export const unwrapKey=(master:Buffer,blob:Uint8Array,academyId:string)=>
 Buffer.from(open(derive(master,'wrap'),blob,aad('key',academyId)),'base64')

export const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()
export const blindIndex=(key:Buffer,text:string)=>createHmac('sha256',derive(key,'index')).update(normalize(text)).digest()

// Argon2id en WebAssembly: corre igual en Node y en Supabase, con el mismo formato que antes.
export const hashPassword=(password:string)=>argon2id({password,salt:randomBytes(16),memorySize:65536,iterations:3,parallelism:4,hashLength:32,outputType:'encoded'})
export const verifyPassword=(digest:string,password:string)=>argon2Verify({password,hash:digest})

export function masterKey(value:string|undefined){
 const key=Buffer.from(value??'','base64')
 if(key.length!==32)throw Error('Falta ARCM_MASTER_KEY (32 bytes en base64). Ejecuta npm run setup.')
 return key
}
