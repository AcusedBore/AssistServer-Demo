import {base} from './records'
import {store} from './memory.ts'
import {defaultMonthlyFee,defaultRegistrationFee,defaultDistances} from './academyParameters'
export type Place={id:string,name:string,address:string,active:boolean}
export type Academy={name:string,address:string,email:string,phone:string,places:Place[],monthlyFee:string,registrationFee:string,distances:string[]}
export const academyKey=base+'settings.v1'
export function academy():Academy{
 const raw=store.getItem(academyKey)
 // El nombre lo manda el servidor; el resto se lee de la copia sincronizada de settings.v1.
 const name=globalThis.sessionStorage?.getItem('assist.academy.name')
 const parameters={monthlyFee:defaultMonthlyFee,registrationFee:defaultRegistrationFee,distances:[...defaultDistances]}
 if(raw){const saved=JSON.parse(raw);return {...parameters,...saved,name:name||saved.name}}
 return {...parameters,name:name||'ARCUM',address:'',phone:'',email:'',
  places:['ARCUM','UAT'].map(name=>({id:name,name,address:'',active:true}))}
}
export function labels(counts:Record<string,number>){
 return academy().places.filter(p=>p.active||counts[p.id]).map(p=>p.name+' · '+(counts[p.id]||0))
}
