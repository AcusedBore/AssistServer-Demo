// Respaldo de toda la base. Los datos personales ya van cifrados en la base y, además,
// la copia completa se comprime y se cifra con una llave derivada de ARCM_MASTER_KEY.
import {Buffer} from 'node:buffer'
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto'
import {gunzipSync,gzipSync} from 'node:zlib'
import {type Db,asAcademy,schemaName} from './db.js'
import {derive} from './crypto.js'

export type Shelf={
 list():Promise<string[]> // días guardados, del más antiguo al más nuevo
 read(day:string):Promise<string[]|undefined>
 write(day:string,parts:string[]):Promise<void>
 remove(day:string):Promise<void>
}
export const kept=7
const partSize=700_000 // un documento de Firestore admite 1 MiB

// Los binarios viajan como {$b:base64}. Sesiones, intentos de entrada y latido no se copian.
const encode=(rows:any[])=>rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>
 [k,v instanceof Uint8Array?{$b:Buffer.from(v).toString('base64')}:v instanceof Date?v.toISOString():v])))
const decode=(value:any)=>value&&typeof value==='object'&&typeof value.$b==='string'?Buffer.from(value.$b,'base64'):value

async function snapshot(db:Db){
 const academies=await db.query('SELECT id,schema_name,name_enc,wrapped_key,key_version,active,created_at,grants,grants_version FROM central.academies ORDER BY created_at')
 const accounts=await db.query('SELECT id,academy_id,role,name_enc,email_enc,email_index,password_hash,active,permissions,last_login FROM central.accounts')
 const audit=await db.query('SELECT account_id,academy_id,action,at FROM central.audit ORDER BY id')
 const content:Record<string,{archers:any[],docs:any[]}>={}
 for(const a of academies)content[a.id]=await asAcademy(db,a.schema_name,async q=>({
  archers:encode(await q.query('SELECT id,data,dup_index,active,created_at FROM archers')),
  docs:encode(await q.query('SELECT key,data,version,updated_at FROM docs'))
 }))
 return {format:1,academies:encode(academies),accounts:encode(accounts),audit:encode(audit),content}
}

function pack(value:unknown,master:Buffer){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',derive(master,'backup'),iv,{authTagLength:16})
 const body=Buffer.concat([cipher.update(gzipSync(JSON.stringify(value))),cipher.final()])
 const text=Buffer.concat([iv,body,cipher.getAuthTag()]).toString('base64')
 return Array.from({length:Math.ceil(text.length/partSize)},(_,i)=>text.slice(i*partSize,(i+1)*partSize))
}
function unpack(parts:string[],master:Buffer){
 const data=Buffer.from(parts.join(''),'base64')
 const decipher=createDecipheriv('aes-256-gcm',derive(master,'backup'),data.subarray(0,12),{authTagLength:16})
 decipher.setAuthTag(data.subarray(-16))
 return JSON.parse(gunzipSync(Buffer.concat([decipher.update(data.subarray(12,-16)),decipher.final()])).toString('utf8'))
}

// Una copia por día: repetir la llamada no vuelve a copiar.
export async function backup(db:Db,master:Buffer,shelf:Shelf,now=new Date()){
 const day=now.toISOString().slice(0,10),days=await shelf.list(),made=!days.includes(day)
 if(made){
  await shelf.write(day,pack(await snapshot(db),master))
  for(const old of [...days,day].sort().slice(0,-kept))await shelf.remove(old)
 }
 return {status:'ok',day,made}
}

async function insert(q:{query:Db['query']},table:string,row:Record<string,unknown>,extra=''){
 const names=Object.keys(row)
 await q.query(`INSERT INTO ${table}(${names.join(',')}) ${extra} VALUES(${names.map((_,i)=>'$'+(i+1)).join(',')})`,
  names.map(n=>{const v=decode(row[n]);return (n==='grants'||n==='permissions')&&v!==null?JSON.stringify(v):v}))
}

// Se ejecuta con la cuenta administrativa sobre una base recién preparada y sin datos.
export async function restore(admin:Db,master:Buffer,shelf:Shelf,day:string){
 const parts=await shelf.read(day)
 if(!parts)throw Error('No hay respaldo del día '+day)
 const copy=unpack(parts,master)
 if(copy.format!==1)throw Error('Formato de respaldo desconocido')
 const [used]=await admin.query('SELECT EXISTS(SELECT 1 FROM central.academies) OR EXISTS(SELECT 1 FROM central.accounts) AS used')
 if(used.used)throw Error('La base de destino no está vacía. Restaura sobre un proyecto nuevo.')
 await admin.tx(async q=>{
  for(const academy of copy.academies){
   const {id,name_enc,wrapped_key,schema_name,...rest}=academy
   await q.query('SELECT central.create_academy($1,$2,$3)',[id,decode(name_enc),decode(wrapped_key)])
   await q.query('UPDATE central.academies SET key_version=$2,active=$3,created_at=$4,grants=$5::jsonb,grants_version=$6 WHERE id=$1',
    [id,rest.key_version,rest.active,rest.created_at,rest.grants===null?null:JSON.stringify(rest.grants),rest.grants_version])
   if(!schemaName.test(schema_name))throw Error('Esquema no válido')
   for(const row of copy.content[id].archers)await insert(q,`"${schema_name}".archers`,row)
   for(const row of copy.content[id].docs)await insert(q,`"${schema_name}".docs`,row)
  }
  for(const row of copy.accounts)await insert(q,'central.accounts',row)
  for(const row of copy.audit)await insert(q,'central.audit',row)
 })
 return {academies:copy.academies.length,accounts:copy.accounts.length}
}
