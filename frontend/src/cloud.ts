import {fail} from './popup'
// La base de datos manda; el navegador solo guarda una copia para que las pantallas lean.
import {api,ApiError,type Me} from './api'
import {base} from './scope'
import {merge} from './merge'
import {assertDataReady} from './sessionData'

type Doc={key:string,version:number,value:unknown}
export type Change=[key:string,raw:string]

const synced=/^(payments|coaches|events|meets|categories|settings)\.v1$|^attendance\.v[12]\.\d{4}-\d{2}-\d{2}$/
const done=base+'synced.v1',stash=base+'local.'
const versions=new Map<string,number>()
let remote=false

// Una operación a la vez, para que la copia y las versiones no se crucen.
let line:Promise<unknown>=Promise.resolve()
function queue<T>(run:()=>Promise<T>):Promise<T>{
 const next=line.then(run)
 line=next.catch(()=>{})
 return next
}
const keys=()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!)
const known=()=>new Set<string>(JSON.parse(localStorage.getItem(done)??'[]'))
function keep(key:string,raw:string,version:number){
 localStorage.setItem(base+key,raw)
 versions.set(key,version)
 localStorage.setItem(done,JSON.stringify([...known().add(key)]))
}
const put=(changes:{key:string,version:number,value:unknown}[])=>api<{key:string,version:number}[]>('docs','PUT',{changes})

async function load(active=()=>true){
 const docs=await api<Doc[]>('docs')
 if(!active())return
 const present=new Set(docs.map(d=>d.key))
 // Lo que ya estaba en la base y ya no llega se quita de la copia.
 for(const key of known())if(!present.has(key)){localStorage.removeItem(base+key);versions.delete(key)}
 for(const d of docs)keep(d.key,JSON.stringify(d.value),d.version)
}

const writable=(role:Me['role'],key:string)=>role==='coach'?/^(attendance|meets)\./.test(key):
 role==='admin'?key!=='categories.v1':true

// Al entrar: sube lo que solo existía en este equipo y trae lo de la base.
export function connect(role:Me['role'],demo:boolean,active=()=>true){
 remote=!demo
 if(demo)return Promise.resolve()
 return queue(async()=>{
  if(!active())return
  const before=known()
  for(const full of keys()){
   const key=full.slice(base.length)
   if(!full.startsWith(base)||!synced.test(key)||before.has(key))continue
   if(localStorage.getItem(stash+key)===null)localStorage.setItem(stash+key,localStorage.getItem(full)!)
  }
  const docs=new Map((await api<Doc[]>('docs')).map(d=>[d.key,d]))
  if(!active())return
  let failed=0
  for(const full of keys().filter(k=>k.startsWith(stash))){
   if(!active())return
   const key=full.slice(stash.length)
   if(!writable(role,key))continue
   try{
    const server=docs.get(key)
    const value=merge(key,server?.value,JSON.parse(localStorage.getItem(full)!))
    if(JSON.stringify(value)!==JSON.stringify(server?.value))await put([{key,version:server?.version??0,value}])
    if(!active())return
    localStorage.removeItem(full)
   }catch(error){if(error instanceof ApiError&&error.status===401)throw error;failed++}
  }
  // Lo que no se pudo subir queda apartado y se reintenta al volver a entrar.
  localStorage.setItem(done,JSON.stringify([...new Set([...before,...keys().filter(k=>k.startsWith(stash)).map(k=>k.slice(stash.length))])]))
  await load(active)
  if(active()&&failed)fail('Parte de lo guardado en este navegador no se pudo subir a la base. Se conserva aquí y se intentará de nuevo al volver a entrar.')
 })
}

export const refresh=(active=()=>true)=>remote?queue(()=>load(active)):Promise.resolve()

// Guarda en la base y, solo si se confirmó, en la copia. build lee la copia más reciente.
export function commit(build:()=>Change[],retry=false):Promise<void>{
 return queue(async()=>{
  assertDataReady(['docs'])
  for(let attempt=0;;attempt++){
   const changes=build()
   if(!changes.length)return
   try{
    if(!remote)for(const [full,raw] of changes)localStorage.setItem(full,raw)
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
    await load()
    window.dispatchEvent(new Event('storage'))
    if(!retry||attempt)throw error
   }
  }
 })
}
