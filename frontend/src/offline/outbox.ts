// La cola cifrada de este equipo, ligada a la cuenta que capturó.
import {api,profile,type Me} from '../api'
import {indexed,vault} from './vault'
import {flush,type Conflict,type IO} from './sync'
import {replace,type Op} from './ops'
import type {Kit} from './kit'

export type Who=Me&{id:string,seen:number}
const box=vault(indexed())
const queue=(user:string)=>'queue:'+user
// Entre pestañas, una escritura de la cola a la vez.
const lock=<T>(run:()=>Promise<T>):Promise<T>=>navigator.locks?navigator.locks.request('arcm-outbox',run) as Promise<T>:run()
const changed=()=>window.dispatchEvent(new Event('outbox'))

export const captures=(me:Me):me is Me&{id:string}=>!!me.id&&!!me.academy&&['owner','admin','coach'].includes(me.role)
export const who=()=>box.get<Who>('who')
export const kit=()=>box.get<Kit>('kit')
export const saveKit=(value:Kit)=>box.set('kit',value)
export const remember=(me:Me&{id:string})=>box.set('who',{...me,seen:Date.now()})
// Borra los nombres guardados; lo pendiente se queda hasta subirlo.
export const forget=()=>Promise.all([box.del('who'),box.del('kit')])
// Si se cerró sesión sin internet, se termina de cerrar al volver.
export const leftOffline=()=>box.get<boolean>('bye')
export const setLeftOffline=(value:boolean)=>value?box.set('bye',true):box.del('bye')

export const pending=async(user:string)=>await box.get<Op[]>(queue(user))??[]
const save=async(user:string,ops:Op[])=>{await (ops.length?box.set(queue(user),ops):box.del(queue(user)));changed()}
export const add=(user:string,op:Op)=>lock(async()=>save(user,replace(await pending(user),op)))
export const drop=(user:string,id:string)=>lock(async()=>{conflicts=conflicts.filter(c=>c.id!==id);await save(user,(await pending(user)).filter(o=>o.id!==id))})

export let conflicts:Conflict[]=[]
function server():IO{
 let archers:Promise<{id:string,info:Record<string,string>}[]>|undefined
 return {
  async read(key){
   const docs=await api<{key:string,version:number,value:unknown}[]>('docs?keys='+key.split('.')[0])
   return docs.find(d=>d.key===key)??{version:0,value:undefined}
  },
  write:(key,version,value)=>api('docs','PUT',{changes:[{key,version,value}]}),
  info:async id=>(await (archers??=api('archers'))).find(a=>a.id===id)?.info
 }
}
export const sync=(user:string,forced?:Set<string>)=>lock(async()=>{
 const ops=await pending(user)
 if(!ops.length)return {sent:0,left:0,offline:false,expired:false}
 // Nunca se sube con la sesión de otra cuenta (por ejemplo, abierta en otra pestaña).
 const current=await profile('me').catch(()=>null)
 if(current?.id!==user)return {sent:0,left:ops.length,offline:!current,expired:false}
 const out=await flush(ops,server(),forced)
 conflicts=out.conflicts
 await save(user,out.left)
 return {sent:out.sent,left:out.left.length,offline:out.offline,expired:out.expired}
})
