import {fail} from './popup'
// La base de datos manda; aquí solo se guarda en memoria lo que las pantallas están leyendo.
import {api,ApiError,type Me} from './api'
import {base} from './scope'
import {merge} from './merge'
import {store} from './memory'
import {setAside} from './cleanup'
import {assertDataReady} from './sessionData'

type Doc={key:string,version:number,value:unknown}
export type Change=[key:string,raw:string]

const stash=base+'local.'
const versions=new Map<string,number>()
let remote=false

// Una operación a la vez, para que la copia y las versiones no se crucen.
let line:Promise<unknown>=Promise.resolve()
function queue<T>(run:()=>Promise<T>):Promise<T>{
 const next=line.then(run)
 line=next.catch(()=>{})
 return next
}
const group=(key:string)=>key.split('.')[0]
function keep(key:string,raw:string,version:number){
 store.setItem(base+key,raw)
 versions.set(key,version)
}
const put=(changes:{key:string,version:number,value:unknown}[])=>api<{key:string,version:number}[]>('docs','PUT',{changes})
const fetchDocs=(groups:string[])=>api<Doc[]>('docs?keys='+groups.join(','))

async function read(groups:string[]){
 const docs=await fetchDocs(groups)
 const present=new Set(docs.map(d=>d.key))
 // Lo que ya no está en la base se quita de la memoria.
 for(const key of [...versions.keys()])if(groups.includes(group(key))&&!present.has(key)){store.removeItem(base+key);versions.delete(key)}
 for(const d of docs)keep(d.key,JSON.stringify(d.value),d.version)
}

const writable=(role:Me['role'],key:string)=>role==='viewer'||role==='seller'?false:role==='coach'?/^(attendance|meets)\./.test(key):
 role==='admin'?key!=='categories.v1':true

// Al entrar: sube lo que versiones anteriores dejaron solo en este navegador.
export function connect(role:Me['role'],demo:boolean){
 remote=!demo
 if(demo)return Promise.resolve()
 return queue(async()=>{
  setAside(localStorage,base)
  const waiting=Object.keys(localStorage).filter(k=>k.startsWith(stash)&&writable(role,k.slice(stash.length)))
  if(!waiting.length)return
  const docs=new Map((await fetchDocs([...new Set(waiting.map(k=>group(k.slice(stash.length))))])).map(d=>[d.key,d]))
  let failed=0
  for(const full of waiting){
   const key=full.slice(stash.length)
   try{
    const server=docs.get(key)
    const value=merge(key,server?.value,JSON.parse(localStorage.getItem(full)!))
    if(JSON.stringify(value)!==JSON.stringify(server?.value))await put([{key,version:server?.version??0,value}])
    // Solo se borra cuando la base confirmó que lo tiene.
    localStorage.removeItem(full)
   }catch{failed++}
  }
  if(failed)fail('Parte de lo guardado en este navegador no se pudo subir a la base. Se conserva aquí y se intentará de nuevo al volver a entrar.')
 })
}

export const load=(groups:string[])=>remote?queue(()=>read(groups)):Promise.resolve()

// Guarda en la base y, solo si se confirmó, en la copia. build lee la copia más reciente.
export function commit(build:()=>Change[],retry=false):Promise<void>{
 return queue(async()=>{
  assertDataReady(['docs'])
  for(let attempt=0;;attempt++){
   const changes=build()
   if(!changes.length)return
   try{
    if(!remote)for(const [full,raw] of changes)store.setItem(full,raw)
    else{
     const saved=await put(changes.map(([full,raw])=>{
      const key=full.slice(base.length)
      return {key,version:versions.get(key)??0,value:JSON.parse(raw)}
     }))
     saved.forEach(({key,version},i)=>keep(key,changes[i][1],version))
    }
    window.dispatchEvent(new Event('storage'))
    return
   }catch(error){
    if(!(error instanceof ApiError)||error.status!==409)throw error
    await read([...new Set(changes.map(([full])=>group(full.slice(base.length))))])
    window.dispatchEvent(new Event('storage'))
    if(!retry||attempt)throw error
   }
  }
 })
}
