import {ask,fail} from '../popup'
import {api} from '../api'
import {base} from '../scope.ts'
import {read,setArchers,type Archer} from './model'
import {assertDataReady} from '../sessionData'

type Roster={id:string,name:string,category:string,inactive:boolean}
const local=base+'archers.v1'
const body=({id,info,kits,primary}:Archer)=>({id,info,kits,primary})

export async function loadArchers(coach:boolean,active=()=>true){
 if(!coach){const list=await api<Archer[]>('archers');if(active())setArchers(list);return}
 const rows=await api<Roster[]>('roster')
 if(active())setArchers(rows.map(r=>({id:r.id,inactive:r.inactive,info:{Nombre:r.name,Apellidos:'',Categoría:r.category},kits:[],primary:0})))
}

// Guarda uno o varios. Si alguien más cambió la ficha desde que se abrió, no la pisa.
export async function saveArchers(next:Archer[],seen:Archer[]){
 assertDataReady(['archers','docs'])
 await loadArchers(false)
 const current=new Map(read().map(a=>[a.id,JSON.stringify(a)]))
 const before=new Map(seen.map(a=>[a.id,JSON.stringify(a)]))
 if(next.some(a=>current.get(a.id)!==before.get(a.id)))throw Error('La ficha cambió en otro equipo o pestaña. Recarga antes de guardar.')
 let duplicated=false
 try{
  for(const a of next){
   if(current.has(a.id))await api('archers/'+a.id,'PUT',body(a))
   else duplicated=(await api<{possibleDuplicate:boolean}>('archers','POST',body(a))).possibleDuplicate||duplicated
  }
 }finally{await loadArchers(false)}
 return duplicated
}
export const setArcherActive=(id:string,active:boolean)=>{assertDataReady(['archers','docs']);return api('archers/'+id+'/active','PATCH',{active})}
export const removeArcher=(id:string)=>{assertDataReady(['archers','docs']);return api('archers/'+id,'DELETE')}

// Fichas capturadas antes de conectar la base.
export async function uploadLocal(active=()=>true){
 let list:Archer[]
 try{list=JSON.parse(localStorage.getItem(local)??'[]')}catch{return}
 if(!list.length||!await ask('Hay '+list.length+' arqueros guardados solo en este navegador. ¿Subirlos a la base de tu academia?'))return
 if(!active())return
 const known=new Set(read().map(a=>a.id))
 const failed:Archer[]=[]
 for(const a of list.filter(a=>!known.has(a.id))){
  if(!active())return
  try{
   await api('archers','POST',body(a))
   if(a.inactive)await api('archers/'+a.id+'/active','PATCH',{active:false})
  }catch(error){if(error instanceof Error&&'status' in error&&error.status===401)throw error;failed.push(a)}
 }
 if(!active())return
 if(failed.length){localStorage.setItem(local,JSON.stringify(failed));fail(failed.length+' fichas no se pudieron subir; se conservan en este navegador.')}
 else localStorage.removeItem(local)
 await loadArchers(false,active)
}
