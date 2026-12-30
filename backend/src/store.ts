import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {HttpError} from './errors.js'
import {type Db,asAcademy} from './db.js'
import {aad,blindIndex,derive,newKey,normalize,open,seal,unwrapKey,wrapKey,hashPassword,verifyPassword} from './crypto.js'
import {allowedFor,type Role} from './permissions.js'
import {defaultGrants,type Grant} from './grants.js'

export type Academy={id:string,schema:string,name:string,active:boolean,key:Buffer,version:number}
export type User={id:string,role:Role,name:string,academyId:string|null,acting:string|null,permissions?:string[]}
export type ArcherData={info:Record<string,string>,kits:unknown[],primary:number}

const sha=(token:string)=>createHash('sha256').update(token).digest()
const ages=[[30,'Máster'],[24,'Mayor'],[21,'Sub 24'],[18,'Sub 21'],[15,'Sub 18'],[13,'Sub 15'],[0,'Sub 13']] as const
const person=(info:Record<string,string>)=>[info.Nombre,info.Apellidos,info.Nacimiento].map(v=>normalize(v??'')).join('|')
const duplicate=(error:any)=>error?.code==='23505'

export class Store{
 private platform:Buffer
 private emails:Buffer
 private dummy=hashPassword(randomBytes(32).toString('hex'))
 constructor(private db:Db,private master:Buffer){
  this.platform=derive(master,'platform')
  this.emails=derive(master,'email')
 }
 private emailIndex(email:string){return createHmac('sha256',this.emails).update(email.trim().toLowerCase()).digest()}
 private account(column:'name_enc'|'email_enc',id:string){return aad('central','accounts',column,id)}

 async health(){
  await this.db.query('SELECT 1 FROM central.academies LIMIT 1')
  return {status:'ok'}
 }

 // Escribe un registro nuevo y borra los anteriores: siempre queda solo el último.
 async heartbeat(){
  await this.db.query('WITH nuevo AS (INSERT INTO central.heartbeat DEFAULT VALUES RETURNING id) DELETE FROM central.heartbeat WHERE id < (SELECT id FROM nuevo)')
  return {status:'ok'}
 }

 // Cuentas y sesiones
 async addAccount(academyId:string|null,role:Role,name:string,email:string,password:string,permissions:string[]=[]){
  const id=randomUUID(),address=email.trim().toLowerCase()
  try{
   await this.db.query(`INSERT INTO central.accounts(id,academy_id,role,name_enc,email_enc,email_index,password_hash,permissions)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,[id,academyId,role,seal(this.platform,1,name,this.account('name_enc',id)),
    seal(this.platform,1,address,this.account('email_enc',id)),this.emailIndex(address),await hashPassword(password),JSON.stringify(permissions)])
  }catch(error){
   if(duplicate(error))throw new HttpError(409,'El correo ya existe')
   throw error
  }
  return {id,name,role}
 }
 // La cuenta se busca siempre dentro de la academia de la sesión.
 async accountRole(academyId:string,id:string):Promise<Role>{
  const [row]=await this.db.query('SELECT role FROM central.accounts WHERE id=$1 AND academy_id=$2',[id,academyId])
  if(!row)throw new HttpError(404,'Esa cuenta ya no existe')
  return row.role
 }
 async updateAccount(user:User,academyId:string,id:string,data:{name:string,email:string,role:Role,password?:string,permissions?:string[]},token:string){
  const address=data.email.trim().toLowerCase(),before=await this.accountRole(academyId,id)
  const [old]=await this.db.query('SELECT permissions FROM central.accounts WHERE id=$1',[id])
  const permissions=allowedFor(data.role,data.permissions??old.permissions??[])
  const changed=JSON.stringify(permissions)!==JSON.stringify(allowedFor(before,old.permissions??[]))
  try{
   await this.db.query(`UPDATE central.accounts SET role=$2,name_enc=$3,email_enc=$4,email_index=$5,
    password_hash=COALESCE($6,password_hash),permissions=$7::jsonb WHERE id=$1`,[id,data.role,seal(this.platform,1,data.name,this.account('name_enc',id)),
    seal(this.platform,1,address,this.account('email_enc',id)),this.emailIndex(address),data.password?await hashPassword(data.password):null,JSON.stringify(permissions)])
  }catch(error){
   if(duplicate(error))throw new HttpError(409,'El correo ya existe')
   throw error
  }
  // Con contraseña, rol o permisos nuevos, los demás equipos tienen que volver a entrar.
  if(data.password||data.role!==before||changed)await this.db.query('DELETE FROM central.sessions WHERE account_id=$1 AND token_hash<>$2',[id,sha(token)])
  await this.audit(user,academyId,'usuario modificado')
 }
 async removeAccount(user:User,academyId:string,id:string){
  await this.accountRole(academyId,id)
  await this.db.query('DELETE FROM central.sessions WHERE account_id=$1',[id])
  await this.db.query('DELETE FROM central.accounts WHERE id=$1 AND academy_id=$2',[id,academyId])
  await this.audit(user,academyId,'usuario eliminado')
 }
 async hasSuperadmin(){return (await this.db.query("SELECT 1 FROM central.accounts WHERE role='superadmin' LIMIT 1")).length>0}
 async users(academyId:string){
  const rows=await this.db.query('SELECT id,role,name_enc,email_enc,active,permissions FROM central.accounts WHERE academy_id=$1',[academyId])
  return rows.map(r=>({id:r.id,role:r.role,active:r.active,permissions:allowedFor(r.role,r.permissions??[]),
   name:open(this.platform,r.name_enc,this.account('name_enc',r.id)),
   email:open(this.platform,r.email_enc,this.account('email_enc',r.id))}))
 }
 // Máximo por correo y en total por minuto. Vive en la base porque la función puede tener varias copias.
 async loginAllowed(email:string,limit:number){
  const index=this.emailIndex(email)
  await this.db.query("DELETE FROM central.login_attempts WHERE at<=now()-interval '1 minute'")
  await this.db.query('INSERT INTO central.login_attempts(email_index) VALUES($1)',[index])
  const [r]=await this.db.query('SELECT count(*) FILTER (WHERE email_index=$1)::int AS mine,count(*)::int AS total FROM central.login_attempts',[index])
  return r.mine<=limit&&r.total<=100
 }
 async login(email:string,password:string){
  const [row]=await this.db.query(`SELECT a.id,a.password_hash FROM central.accounts a
   LEFT JOIN central.academies c ON c.id=a.academy_id
   WHERE a.email_index=$1 AND a.active AND (a.academy_id IS NULL OR c.active)`,[this.emailIndex(email)])
  const valid=await verifyPassword(row?.password_hash??await this.dummy,password)
  if(!row||!valid)return null
  await this.db.query('UPDATE central.accounts SET last_login=now() WHERE id=$1',[row.id])
  const token=randomBytes(32).toString('hex')
  await this.db.query('DELETE FROM central.sessions WHERE expires_at<=now()')
  await this.db.query("INSERT INTO central.sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[sha(token),row.id])
  return token
 }
 async session(token:string):Promise<User|null>{
  const [r]=await this.db.query(`UPDATE central.sessions s SET last_seen_at=now()
   FROM central.accounts a LEFT JOIN central.academies c ON c.id=a.academy_id
   WHERE s.token_hash=$1 AND a.id=s.account_id AND a.active AND (a.academy_id IS NULL OR c.active)
    AND s.expires_at>now() AND s.last_seen_at>now()-interval '30 minutes'
   RETURNING a.id,a.role,a.name_enc,a.academy_id,a.permissions,s.acting_academy`,[sha(token)])
  return r?{id:r.id,role:r.role,permissions:allowedFor(r.role,r.permissions??[]),academyId:r.academy_id,acting:r.acting_academy,
   name:open(this.platform,r.name_enc,this.account('name_enc',r.id))}:null
 }
 async logout(token:string){await this.db.query('DELETE FROM central.sessions WHERE token_hash=$1',[sha(token)])}
 private audit(user:User,academyId:string,action:string){
  return this.db.query('INSERT INTO central.audit(account_id,academy_id,action) VALUES($1,$2,$3)',[user.id,academyId,action])
 }

 // Academias
 private read(r:any):Academy{
  const key=unwrapKey(this.master,r.wrapped_key,r.id)
  return {id:r.id,schema:r.schema_name,active:r.active,key,version:r.key_version,
   name:open(key,r.name_enc,aad(r.id,'academies','name_enc',r.id))}
 }
 async academy(id:string){
  const [row]=await this.db.query('SELECT * FROM central.academies WHERE id=$1',[id])
  return row?this.read(row):null
 }
 async academies(){
  const rows=await this.db.query('SELECT * FROM central.academies ORDER BY created_at')
  return rows.map(r=>{const {id,name,active}=this.read(r);return {id,name,active}})
 }
 async createAcademy(user:User,name:string){
  const id=randomUUID(),key=newKey()
  await this.db.query('SELECT central.create_academy($1,$2,$3)',
   [id,seal(key,1,name,aad(id,'academies','name_enc',id)),wrapKey(this.master,key,id)])
  await this.audit(user,id,'alta')
  return {id,name,active:true}
 }
 async setAcademyActive(user:User,id:string,active:boolean){
  const rows=await this.db.query('UPDATE central.academies SET active=$2 WHERE id=$1 RETURNING id',[id,active])
  if(!rows.length)throw new HttpError(404,'Not Found')
  if(!active)await this.db.query('DELETE FROM central.sessions WHERE account_id IN (SELECT id FROM central.accounts WHERE academy_id=$1)',[id])
  await this.audit(user,id,active?'reactivación':'desactivación')
 }
 // El prefijo marca los datos de prueba que se pueden borrar: no se pone ni se quita al renombrar.
 async renameAcademy(user:User,id:string,name:string){
  const academy=await this.academy(id)
  if(!academy)throw new HttpError(404,'Not Found')
  if(name.startsWith('PRUEBA · ')!==academy.name.startsWith('PRUEBA · '))
   throw new HttpError(400,'«PRUEBA · » está reservado para las academias de prueba: consérvalo en ellas y no lo uses en las demás')
  await this.db.query('UPDATE central.academies SET name_enc=$2 WHERE id=$1',
   [id,seal(academy.key,academy.version,name,aad(id,'academies','name_enc',id))])
  await this.audit(user,id,'cambio de nombre')
 }
 // No se puede deshacer. La bitácora de la academia se conserva.
 async removeAcademy(user:User,id:string,name:string){
  const academy=await this.academy(id)
  if(!academy)throw new HttpError(404,'Esa academia ya no existe')
  if(academy.active)throw new HttpError(409,'Primero da de baja la academia')
  if(name!==academy.name)throw new HttpError(400,'El nombre no coincide')
  await this.db.query('SELECT central.delete_academy($1)',[id])
  await this.audit(user,id,'eliminación')
 }
 async enter(user:User,token:string,id:string|null){
  if(id&&!await this.academy(id))throw new HttpError(404,'Not Found')
  await this.db.query('UPDATE central.sessions SET acting_academy=$2 WHERE token_hash=$1',[sha(token),id])
  const target=id??user.acting
  if(target)await this.audit(user,target,id?'entrada':'salida')
 }

 // Panel del superadministrador: solo cifras, nunca fichas.
 async dashboard(){
  const rows=await this.db.query('SELECT * FROM central.academies ORDER BY created_at')
  const accounts=await this.db.query(`SELECT academy_id,role,count(*)::int AS total,max(last_login) AS last
   FROM central.accounts WHERE academy_id IS NOT NULL AND active GROUP BY academy_id,role`)
  const categories=new Map<string,number>(['Sub 13','Sub 15','Sub 18','Sub 21','Sub 24','Mayor','Máster','Sin categoría'].map(n=>[n,0]))
  const academies=[]
  for(const row of rows){
   const a=this.read(row),mine=accounts.filter(x=>x.academy_id===a.id)
   const active=(await this.roster(a)).filter(x=>!x.inactive)
   for(const {category} of active)categories.set(category,(categories.get(category)??0)+1)
   const last=Math.max(0,...mine.map(x=>x.last?new Date(x.last).getTime():0))
   academies.push({id:a.id,name:a.name,active:a.active,createdAt:new Date(row.created_at).toISOString(),
    archers:active.length,users:mine.reduce((sum,x)=>sum+x.total,0),lastLogin:last?new Date(last).toISOString():null})
  }
  const roles=Object.fromEntries(['owner','admin','coach','seller','viewer'].map(role=>[role,accounts.filter(x=>x.role===role).reduce((sum,x)=>sum+x.total,0)]))
  return {academies,roles,categories:[...categories].map(([name,total])=>({name,total}))}
 }

 // Arqueros
 async grants(id:string){
  const [row]=await this.db.query('SELECT grants,grants_version FROM central.academies WHERE id=$1',[id])
  if(!row)throw new HttpError(404,'Not Found')
  return {items:row.grants??defaultGrants,version:row.grants_version}
 }
 async saveGrants(user:User,id:string,items:Grant[],version:number){
  if(user.role!=='superadmin'&&(user.role!=='owner'||user.academyId!==id))throw new HttpError(403,'No puedes modificar las becas de esta academia')
  const rows=await this.db.query('UPDATE central.academies SET grants=$2::jsonb,grants_version=grants_version+1 WHERE id=$1 AND grants_version=$3 RETURNING grants_version',[id,JSON.stringify(items),version])
  if(!rows.length)throw new HttpError(409,'Las becas cambiaron. Recarga antes de guardar.')
  await this.audit(user,id,'becas modificadas')
  return {items,version:rows[0].grants_version}
 }
 private context(a:Academy,id:string){return aad(a.id,'archers','data',id)}

 // Registros de la academia. Cada uno lleva versión para que dos equipos no se pisen.
 private unsealDoc(a:Academy,key:string,data:any){return JSON.parse(open(a.key,data,aad(a.id,'docs','data',key)))}
 async docs(a:Academy){
  const rows=await asAcademy(this.db,a.schema,q=>q.query('SELECT key,data,version FROM docs'))
  return rows.map(r=>({key:r.key as string,version:r.version as number,value:this.unsealDoc(a,r.key,r.data)}))
 }
 // Todo o nada.
 async saveDocs(a:Academy,changes:{key:string,version:number,value?:unknown}[],check:(key:string,before:unknown,after:unknown)=>void){
  const stale=()=>new HttpError(409,'Alguien más guardó cambios. Ya se actualizaron; revisa e inténtalo de nuevo.')
  return asAcademy(this.db,a.schema,async q=>{
   const saved=[]
   for(const {key,version,value} of changes){
    const [old]=await q.query('SELECT data,version FROM docs WHERE key=$1 FOR UPDATE',[key])
    check(key,old?this.unsealDoc(a,key,old.data):undefined,value)
    if((old?.version??0)!==version)throw stale()
    const data=seal(a.key,a.version,JSON.stringify(value),aad(a.id,'docs','data',key))
    const [row]=old
     ?await q.query('UPDATE docs SET data=$2,version=version+1,updated_at=now() WHERE key=$1 RETURNING version',[key,data])
     :await q.query('INSERT INTO docs(key,data) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING version',[key,data])
    if(!row)throw stale()
    saved.push({key,version:row.version as number})
   }
   return saved
  })
 }
 private decode(a:Academy,r:any){
  const data:ArcherData=JSON.parse(open(a.key,r.data,this.context(a,r.id)))
  return {id:r.id as string,inactive:!r.active,...data}
 }
 async archers(a:Academy){
  const rows=await asAcademy(this.db,a.schema,q=>q.query('SELECT id,data,active FROM archers ORDER BY created_at'))
  return rows.map(r=>this.decode(a,r))
 }
 async roster(a:Academy,year=new Date().getFullYear()){
  return (await this.archers(a)).map(({id,info,inactive})=>({id,inactive,name:info.Nombre+' '+info.Apellidos,
   category:info.Nacimiento?ages.find(([min])=>year-Number(info.Nacimiento.slice(0,4))>=min)?.[1]??'Sin categoría':'Sin categoría'}))
 }
 async addArcher(a:Academy,data:ArcherData,id:string=randomUUID()){
  const index=blindIndex(a.key,person(data.info))
  const possibleDuplicate=await asAcademy(this.db,a.schema,async q=>{
   const same=await q.query('SELECT 1 FROM archers WHERE dup_index=$1 LIMIT 1',[index])
   await q.query('INSERT INTO archers(id,data,dup_index) VALUES($1,$2,$3)',
    [id,seal(a.key,a.version,JSON.stringify(data),this.context(a,id)),index])
   return same.length>0
  }).catch(error=>{throw duplicate(error)?new HttpError(409,'Ese arquero ya está registrado'):error})
  return {id,possibleDuplicate}
 }
 // Duplicados contra la base y dentro del propio archivo.
 async duplicates(a:Academy,list:ArcherData[]){
  const known=new Set((await asAcademy(this.db,a.schema,q=>q.query('SELECT dup_index FROM archers'))).map(r=>Buffer.from(r.dup_index).toString('hex')))
  const seen=new Set<string>()
  return list.map(data=>{
   const key=blindIndex(a.key,person(data.info)).toString('hex')
   const found=known.has(key)?'base' as const:seen.has(key)?'archivo' as const:null
   seen.add(key)
   return found
  })
 }
 // Todo o nada.
 async addArchers(a:Academy,list:ArcherData[]){
  await asAcademy(this.db,a.schema,async q=>{
   // En bloques: una consulta por fila tardaría demasiado contra una base remota.
   for(let start=0;start<list.length;start+=500){
    const params=list.slice(start,start+500).flatMap(data=>{
     const id=randomUUID()
     return [id,seal(a.key,a.version,JSON.stringify(data),this.context(a,id)),blindIndex(a.key,person(data.info))]
    })
    const values=Array.from({length:params.length/3},(_,i)=>`($${i*3+1},$${i*3+2},$${i*3+3})`)
    await q.query('INSERT INTO archers(id,data,dup_index) VALUES'+values.join(','),params)
   }
  })
 }

 private async change(a:Academy,sql:string,params:unknown[]){
  const rows=await asAcademy(this.db,a.schema,q=>q.query(sql+' RETURNING id',params))
  if(!rows.length)throw new HttpError(404,'Not Found')
  return {ok:true}
 }
 updateArcher(a:Academy,id:string,data:ArcherData){
  return this.change(a,'UPDATE archers SET data=$2,dup_index=$3 WHERE id=$1',
   [id,seal(a.key,a.version,JSON.stringify(data),this.context(a,id)),blindIndex(a.key,person(data.info))])
 }
 setArcherActive(a:Academy,id:string,active:boolean){return this.change(a,'UPDATE archers SET active=$2 WHERE id=$1',[id,active])}
 removeArcher(a:Academy,id:string){return this.change(a,'DELETE FROM archers WHERE id=$1',[id])}
}
