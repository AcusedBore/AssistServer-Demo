// Las rutas de la API sobre Request y Response: las usa igual tu computadora (api.ts) y Supabase (edge.ts).
import {Buffer} from 'node:buffer'
import {z} from 'zod'
import {readFile,convertAll,targets,targetKeys,maxBytes,ImportError} from './importer.js'
import {HttpError} from './errors.js'
import {canReadDoc,checkDoc,visibleDoc} from './docs.js'
import {features,enabled} from './features.js'
import {can,permissions,allowedFor,type Module as Area} from './permissions.js'
import {visibleArcher,seesMoney,keepHidden} from './archerView.js'
import type {Store,User} from './store.js'

export type Options={origin:string,secureCookie:boolean,loginLimit?:number,backup?:()=>Promise<unknown>}
const cookie='arcm_session'
const email=z.string().trim().max(254).email()
const name=z.string().trim().min(1).max(100)
export const password=z.string().min(8).max(128)
const credentials=z.object({email,password:z.string().min(1).max(128)}).strict()
const account=z.object({name,email,password,role:z.enum(['owner','admin','coach','seller','viewer']),
 permissions:z.array(z.enum(permissions)).max(permissions.length).optional()}).strict()
const archer=z.object({
 id:z.string().uuid().optional(),
 info:z.record(z.string().max(60),z.string().max(2000))
  .refine(i=>!!i.Nombre?.trim()&&!!i.Apellidos?.trim()&&(!i.Nacimiento||/^\d{4}-\d{2}-\d{2}$/.test(i.Nacimiento))),
 kits:z.array(z.record(z.string(),z.unknown())).max(20),
 primary:z.number().int().min(0).max(19)
}).strict()
const active=z.object({active:z.boolean()}).strict()
const grants=z.object({version:z.number().int().min(0),items:z.array(z.object({
 name:z.string().trim().min(1).max(80),exempt:z.boolean(),active:z.boolean()
}).strict()).max(100).refine(items=>{
 const names=items.map(x=>x.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase())
 return !names.includes('sin beca')&&new Set(names).size===names.length
})}).strict()
const edited=account.extend({password:password.optional()})
const docChanges=z.object({changes:z.array(z.object({
 key:z.string().max(40),version:z.number().int().min(0),value:z.unknown()
}).strict()).min(1).max(500)}).strict()
const cells=z.array(z.string().max(2000)).max(100)
const table=z.object({headers:cells,rows:z.array(cells).max(20000),
 mapping:z.array(z.string().refine(t=>targetKeys.has(t))).max(100),includeDuplicates:z.boolean().optional()}).strict()

function parse<T>(schema:z.ZodType<T>,body:unknown):T{
 const result=schema.safeParse(body)
 if(!result.success)throw new HttpError(400,'Revisa los datos enviados')
 return result.data
}
const uuid=(value:string)=>parse(z.string().uuid(),value)
const tokenOf=(req:Request)=>new RegExp(`(?:^|; )${cookie}=([a-f0-9]{64})(?:;|$)`).exec(req.headers.get('cookie')??'')?.[1]

// Corta la lectura en cuanto se pasa del límite, sin guardar el resto en memoria.
async function bytes(req:Request,limit:number){
 const parts:Uint8Array[]=[]
 let size=0
 if(req.body)for await(const part of req.body as unknown as AsyncIterable<Uint8Array>){
  size+=part.length
  if(size>limit)throw new HttpError(413,'El envío es demasiado grande')
  parts.push(part)
 }
 return Buffer.concat(parts)
}
async function json(req:Request,limit=100*1024):Promise<unknown>{
 if(!req.headers.get('content-type')?.includes('application/json'))return {}
 const text=(await bytes(req,limit)).toString('utf8')
 try{return text?JSON.parse(text):{}}catch{throw new HttpError(400,'Revisa los datos enviados')}
}

type Context={req:Request,id:string,url:URL,headers:Headers}
type Route=[method:string,path:string,status:number,run:(c:Context)=>Promise<unknown>]

export function handler(store:Store,options:Options){
 const attributes='; Path=/; HttpOnly; SameSite=Lax'+(options.secureCookie?'; Secure':'')

 async function signedIn(req:Request){
  const token=tokenOf(req)
  const user=token?await store.session(token):null
  if(!user)throw new HttpError(401,'Unauthorized')
  // Consulta solo lee: aquí se corta cualquier cambio, en todas las rutas.
  if(user.role==='viewer'&&req.method!=='GET')throw new HttpError(403,'Tu cuenta es solo de consulta')
  return user
 }
 async function allow(req:Request,area:Area,action:string){
  const user=await signedIn(req)
  if(!can(user.role,area,action,user.permissions))throw new HttpError(403,'Forbidden')
  return user
 }
 // La academia sale siempre de la sesión, nunca de la petición.
 async function inside(req:Request,area:Area,action:string){
  const user=await allow(req,area,action)
  const id=user.role==='superadmin'?user.acting:user.academyId
  if(!id)throw new HttpError(409,'Elige una academia')
  // Una captura hecha sin internet dice de qué academia es; si la sesión ya está en otra, no se toca nada.
  const meant=new URL(req.url).searchParams.get('academy')
  if(meant&&meant!==id)throw new HttpError(412,'Esa captura es de otra academia')
  const academy=await store.academy(id)
  if(!academy)throw new HttpError(403,'Forbidden')
  return {user,academy}
 }
 async function profile(user:User){
  const id=user.role==='superadmin'?user.acting:user.academyId
  const academy=id?await store.academy(id):null
  const off=academy?await disabled(academy):[]
  return {id:user.id,name:user.name,role:user.role,medicalPrivacy:true,...user.permissions?.length?{permissions:user.permissions}:{},academy:academy?{id:academy.id,name:academy.name,...off.length?{off}:{}}:null}
 }
 async function disabled(academy:Parameters<Store['docs']>[0]){
  const value=(await store.docs(academy)).find(d=>d.key==='features.v1')?.value as {off?:string[]}|undefined
  return value?.off??[]
 }
 async function target(req:Request,id:string){
  const user=await allow(req,'academies','manage')
  const academy=await store.academy(uuid(id))
  if(!academy)throw new HttpError(404,'Not Found')
  return {user,academy}
 }
 // Importar sigue siendo del Administrador para arriba, aunque haya permiso de editar arqueros.
 async function importer(req:Request){
  const {user,academy}=await inside(req,'archers','write')
  if(user.role==='coach')throw new HttpError(403,'Forbidden')
  await importing(academy)
  return academy
 }
 async function plan(req:Request){
  const academy=await importer(req)
  const {headers,rows,mapping,includeDuplicates}=parse(table,await json(req,20*1024*1024))
  const items=convertAll(headers,rows,mapping).map(item=>({...item,
   errors:item.errors.length||archer.safeParse(item.data).success?item.errors:['Hay un dato demasiado largo o no válido']}))
  const good=items.filter(i=>!i.errors.length)
  const found=await store.duplicates(academy,good.map(i=>i.data))
  const duplicate=new Map(good.map((item,i)=>[item,found[i]]))
  return {academy,includeDuplicates,items:items.map(item=>({...item,duplicate:duplicate.get(item)??null}))}
 }

 async function importing(academy:Parameters<Store['docs']>[0]){
  if(!enabled(await disabled(academy),'importar'))throw new HttpError(403,'Importar está desactivado en tu academia')
 }

 // El Dueño solo lo toca el Superadministrador (o él mismo, sin borrarse).
 function rights(user:User,target:{id:string,role:string}){
  const boss=user.role==='superadmin',self=user.id===target.id
  if(user.role==='viewer')return {canEdit:false,canDelete:false}
  return {canEdit:boss||target.role!=='owner'||self,canDelete:!self&&(boss||target.role!=='owner')}
 }

 // Los registros piden academia igual que lo demás; cada clave decide quién entra.
 const routes:Route[]=[
  ['GET','docs',200,async({req,url})=>{
   const {user,academy}=await inside(req,'docs','use')
   // Cada pantalla puede pedir solo sus registros: ?keys=payments,meets
   const keys=url.searchParams.get('keys')?.split(',')
   return (await store.docs(academy)).filter(d=>canReadDoc(user.role,d.key,undefined,user.permissions)&&(!keys||keys.includes(d.key.split('.')[0]))).map(d=>({...d,value:visibleDoc(user.role,d.key,d.value)}))
  }],
  ['PUT','docs',200,async({req})=>{
   const {user,academy}=await inside(req,'docs','use')
   const {changes}=parse(docChanges,await json(req,5*1024*1024))
   const stored=await store.docs(academy)
   const value=(key:string)=>stored.find(d=>d.key===key)?.value as any
   const incoming=changes.find(c=>c.key==='accounts.v1')?.value
   const rules={extra:user.permissions,off:value('features.v1')?.off??[],employee:value('shop.v1')?.employee??0,
    accounts:[...value('accounts.v1')??[],...Array.isArray(incoming)?incoming:[]]}
   return store.saveDocs(academy,changes,(key,before,after)=>checkDoc(user.role,key,before,after,undefined,rules))
  }],
  ['GET','health',200,()=>store.health()],
  ['GET','latido',200,()=>store.heartbeat()],
  // Público como el latido: como mucho hace una copia al día y no devuelve datos.
  ['GET','respaldo',200,async()=>{
   if(!options.backup)throw new HttpError(503,'El respaldo no está configurado')
   return options.backup()
  }],
  ['POST','login',200,async({req,headers})=>{
   const input=parse(credentials,await json(req))
   if(!await store.loginAllowed(input.email,options.loginLimit??8))throw new HttpError(429,'Demasiados intentos. Espera un minuto.')
   const token=await store.login(input.email,input.password)
   if(!token)throw new HttpError(401,'Correo o contraseña incorrectos')
   headers.set('Set-Cookie',`${cookie}=${token}; Max-Age=${8*3600}${attributes}`)
   return profile((await store.session(token))!)
  }],
  ['POST','logout',200,async({req,headers})=>{
   const token=tokenOf(req)
   if(token)await store.logout(token)
   headers.set('Set-Cookie',`${cookie}=; Max-Age=0${attributes}`)
   return {ok:true}
  }],
  ['GET','me',200,async({req})=>profile(await signedIn(req))],
  ['POST','context',200,async({req})=>{
   const user=await allow(req,'academies','manage')
   const {academyId}=parse(z.object({academyId:z.string().uuid().nullable()}).strict(),await json(req))
   await store.enter(user,tokenOf(req)!,academyId)
   return profile({...user,acting:academyId})
  }],
  ['GET','academies',200,async({req})=>{await allow(req,'academies','manage');return store.academies()}],
  ['GET','dashboard',200,async({req})=>{await allow(req,'academies','manage');return store.dashboard()}],
  ['POST','academies',201,async({req})=>{
   const user=await allow(req,'academies','manage')
   return store.createAcademy(user,parse(z.object({name}).strict(),await json(req)).name)
  }],
  ['PATCH','academies/:id/active',200,async({req,id})=>{
   const user=await allow(req,'academies','manage')
   await store.setAcademyActive(user,uuid(id),parse(active,await json(req)).active)
   return {ok:true}
  }],
  ['PATCH','academies/:id/name',200,async({req,id})=>{
   const user=await allow(req,'academies','manage')
   await store.renameAcademy(user,uuid(id),parse(z.object({name}).strict(),await json(req)).name)
   return {ok:true}
  }],
  ['DELETE','academies/:id',200,async({req,id})=>{
   const user=await allow(req,'academies','manage')
   await store.removeAcademy(user,uuid(id),parse(z.object({name}).strict(),await json(req)).name)
   return {ok:true}
  }],
  ['GET','academies/:id/features',200,async({req,id})=>{
   const {academy}=await target(req,id)
   return {off:await disabled(academy)}
  }],
  ['PUT','academies/:id/features',200,async({req,id})=>{
   const {academy}=await target(req,id)
   const {off}=parse(z.object({off:z.array(z.enum(features)).max(features.length)}).strict(),await json(req))
   const version=(await store.docs(academy)).find(d=>d.key==='features.v1')?.version??0
   await store.saveDocs(academy,[{key:'features.v1',version,value:{off}}],()=>{})
   return {off}
  }],
  ['GET','users',200,async({req})=>{
   const {user,academy}=await inside(req,'users','read')
   return (await store.users(academy.id)).map(u=>({...u,...rights(user,u)}))
  }],
  ['PUT','users/:id',200,async({req,id})=>{
   const {user,academy}=await inside(req,'users','manage')
   const input=parse(edited,await json(req))
   const role=await store.accountRole(academy.id,uuid(id))
   if(!rights(user,{id,role}).canEdit)throw new HttpError(403,'Forbidden')
   // Solo el superadministrador nombra o quita Dueños.
   if(user.role!=='superadmin'&&(role==='owner')!==(input.role==='owner'))throw new HttpError(403,'No puedes cambiar ese rol')
   await store.updateAccount(user,academy.id,id,input,tokenOf(req)!)
   return {ok:true}
  }],
  ['DELETE','users/:id',200,async({req,id})=>{
   const {user,academy}=await inside(req,'users','manage')
   const role=await store.accountRole(academy.id,uuid(id))
   if(!rights(user,{id,role}).canDelete)throw new HttpError(403,'No puedes eliminar esa cuenta')
   await store.removeAccount(user,academy.id,id)
   return {ok:true}
  }],
  ['POST','users',201,async({req})=>{
   const {user,academy}=await inside(req,'users','manage')
   const input=parse(account,await json(req))
   // Solo el superadministrador nombra Dueños.
   if(input.role==='owner'&&user.role!=='superadmin')throw new HttpError(403,'Forbidden')
   return store.addAccount(academy.id,input.role,input.name,input.email,input.password,allowedFor(input.role,input.permissions))
  }],
  ['POST','import/read',200,async({req,url})=>{
   await importer(req)
   if(!req.headers.get('content-type')?.includes('application/octet-stream'))throw new HttpError(400,'Envía el archivo')
   try{return {targets,sheets:await readFile(await bytes(req,maxBytes),url.searchParams.get('name')??'')}}
   catch(error){
    if(error instanceof ImportError)throw new HttpError(400,error.message)
    throw error
   }
  }],
  ['POST','import/check',200,async({req})=>{
   const {items}=await plan(req)
   return {items:items.map(({data,errors,duplicate},row)=>({row,errors,duplicate,
    name:[data.info.Nombre,data.info.Apellidos].filter(Boolean).join(' '),birth:data.info.Nacimiento??''}))}
  }],
  ['POST','import/commit',200,async({req})=>{
   const {academy,items,includeDuplicates}=await plan(req)
   const good=items.filter(i=>!i.errors.length)
   const chosen=good.filter(i=>includeDuplicates||!i.duplicate)
   await store.addArchers(academy,chosen.map(i=>i.data))
   return {created:chosen.length,duplicates:good.length-chosen.length,errors:items.length-good.length}
  }],
  ['GET','roster',200,async({req})=>store.roster((await inside(req,'roster','read')).academy)],
  ['GET','grants',200,async({req})=>store.grants((await inside(req,'grants','read')).academy.id)],
  ['PUT','grants',200,async({req})=>{
   const {user,academy}=await inside(req,'grants','write')
   const input=parse(grants,await json(req))
   const previous=await store.grants(academy.id)
   if(previous.items.some((old:{name:string})=>!input.items.some(item=>item.name===old.name)))
    throw new HttpError(400,'Desactiva las becas que ya no uses para conservar su historial.')
   return store.saveGrants(user,academy.id,input.items,input.version)
  }],
  ['GET','archers',200,async({req})=>{
   const {user,academy}=await inside(req,'archers','read')
   return (await store.archers(academy)).map(archer=>visibleArcher(user.role,archer,user.permissions))
  }],
  ['POST','archers',201,async({req})=>{
   const {user,academy}=await inside(req,'archers','write')
   const {id,...data}=parse(archer,await json(req))
   if(!seesMoney(user.role,user.permissions))data.info=keepHidden(data.info)
   return store.addArcher(academy,data,id)
  }],
  ['PUT','archers/:id',200,async({req,id})=>{
   const {user,academy}=await inside(req,'archers','write')
   const {id:_,...data}=parse(archer,await json(req))
   if(!seesMoney(user.role,user.permissions))data.info=keepHidden(data.info,(await store.archers(academy)).find(a=>a.id===id)?.info)
   return store.updateArcher(academy,uuid(id),data)
  }],
  ['PATCH','archers/:id/active',200,async({req,id})=>{
   const {academy}=await inside(req,'archers','toggle')
   return store.setArcherActive(academy,uuid(id),parse(active,await json(req)).active)
  }],
  ['DELETE','archers/:id',200,async({req,id})=>{
   const {academy}=await inside(req,'archers','remove')
   const payments=(await store.docs(academy)).find(d=>d.key==='payments.v1')?.value as {id:string}[]|undefined
   if(payments?.some(p=>p.id===id))throw new HttpError(409,'Tiene pagos registrados. Desactiva al arquero para conservar su historial.')
   return store.removeArcher(academy,uuid(id))
  }]
 ]
 const compiled=routes.map(([method,path,status,run])=>({method,status,run,match:new RegExp('^/api/'+path.replace(':id','([^/]+)')+'/?$')}))

 return async function(req:Request):Promise<Response>{
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers})
  try{
   if(!['GET','HEAD'].includes(req.method)&&req.headers.get('origin')!==options.origin)throw new HttpError(403,'Origen no permitido')
   const url=new URL(req.url)
   for(const route of compiled){
    const found=route.method===req.method&&route.match.exec(url.pathname)
    if(found)return reply(route.status,await route.run({req,url,headers,id:found[1]??''}))
   }
   throw new HttpError(404,'Not Found')
  }catch(error){
   if(error instanceof HttpError)return reply(error.status,{statusCode:error.status,message:error.message})
   console.error(error instanceof Error?error.message:error)
   return reply(500,{statusCode:500,message:'Internal server error'})
  }
 }
}
