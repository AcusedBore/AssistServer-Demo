import {base} from './records'
import {store} from './memory.ts'
export type Place={id:string,name:string,address:string,active:boolean}
export type Academy={name:string,address:string,email:string,phone:string,places:Place[]}
export const academyKey=base+'settings.v1'
export function academy():Academy{
 const raw=store.getItem(academyKey)
 // El nombre lo manda el servidor; el resto se configura en este navegador.
 const name=globalThis.sessionStorage?.getItem('assist.academy.name')
 if(raw){const saved=JSON.parse(raw);return {...saved,name:name||saved.name}}
 return {name:name||'ARCUM',address:'',phone:'',email:'',
  places:['ARCUM','UAT'].map(name=>({id:name,name,address:'',active:true}))}
}
export function labels(counts:Record<string,number>){
 return academy().places.filter(p=>p.active||counts[p.id]).map(p=>p.name+' · '+(counts[p.id]||0))
}
