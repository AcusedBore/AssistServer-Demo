// Lo justo de la API de Firestore para guardar respaldos, con una cuenta de servicio.
import {Buffer} from 'node:buffer'
import {createSign} from 'node:crypto'
import type {Shelf} from './backup.js'

const b64=(value:object)=>Buffer.from(JSON.stringify(value)).toString('base64url')

export function firestore(serviceAccount:string,send:typeof fetch=fetch):Shelf{
 const {project_id,client_email,private_key}=JSON.parse(serviceAccount)
 if(!project_id||!client_email||!private_key)throw Error('La cuenta de servicio de Firebase está incompleta')
 const base=`https://firestore.googleapis.com/v1/projects/${project_id}/databases/(default)/documents/`
 let token={value:'',until:0}

 async function authorize(){
  const now=Math.floor(Date.now()/1000)
  if(now<token.until)return token.value
  const unsigned=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:client_email,scope:'https://www.googleapis.com/auth/datastore',
   aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})
  const signature=createSign('RSA-SHA256').update(unsigned).sign(private_key,'base64url')
  const response=await send('https://oauth2.googleapis.com/token',{method:'POST',
   body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+signature})})
  if(!response.ok)throw Error('Firebase no aceptó la cuenta de servicio ('+response.status+')')
  token={value:(await response.json()).access_token,until:now+3000}
  return token.value
 }
 async function call(path:string,method='GET',body?:unknown){
  const response=await send(base+path,{method,body:body?JSON.stringify(body):undefined,
   headers:{Authorization:'Bearer '+await authorize(),'Content-Type':'application/json'}})
  if(response.status===404&&method==='GET')return undefined
  if(!response.ok)throw Error('Firestore respondió '+response.status)
  return response.json()
 }
 const header=(day:string)=>'respaldos/'+day
 const part=(day:string,i:number)=>header(day)+'/partes/'+i
 const count=async(day:string)=>{
  const doc=await call(header(day))
  return doc?Number(doc.fields.parts.integerValue):undefined
 }
 return {
  async list(){
   const found=await call('respaldos?pageSize=100')
   return (found?.documents??[]).map((d:{name:string})=>d.name.split('/').pop()!).sort()
  },
  async read(day){
   const parts=await count(day)
   if(parts===undefined)return
   const all:string[]=[]
   for(let i=0;i<parts;i++)all.push((await call(part(day,i))).fields.data.stringValue)
   return all
  },
  // El índice se escribe al final: un respaldo a medias no aparece en la lista.
  async write(day,parts){
   for(const [i,data] of parts.entries())await call(part(day,i),'PATCH',{fields:{data:{stringValue:data}}})
   await call(header(day),'PATCH',{fields:{parts:{integerValue:String(parts.length)},createdAt:{timestampValue:new Date().toISOString()}}})
  },
  async remove(day){
   const parts=await count(day)??0
   await call(header(day),'DELETE')
   for(let i=0;i<parts;i++)await call(part(day,i),'DELETE')
  }
 }
}
