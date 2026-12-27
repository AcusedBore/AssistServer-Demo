// Ventanas propias de la página, en lugar de las del navegador (alert, confirm y avisos de formularios).
export type Popup={kind:'confirm'|'error',text:string,done:(yes:boolean)=>void}
let pending:Popup[]=[]
const listeners=new Set<()=>void>()
const changed=()=>listeners.forEach(listener=>listener())

export const current=():Popup|undefined=>pending[0]
export function subscribe(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener)}}
function open(kind:Popup['kind'],text:string){
 return new Promise<boolean>(done=>{pending=[...pending,{kind,text,done}];changed()})
}
// Se resuelve con true solo si la persona acepta.
export const ask=(text:string)=>open('confirm',text)
export const fail=(text:string)=>open('error',text)
export function answer(yes:boolean){
 const [first,...rest]=pending
 if(!first)return
 pending=rest;first.done(yes);changed()
}
// Lo que tarda la flecha en llegar a la diana antes de seguir con la acción.
export const flight=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?400:1000
// Acepta cuando la flecha ya pegó, y solo si esa ventana sigue abierta.
export function release(popup:Popup,delay=flight()){
 setTimeout(()=>{if(current()===popup)answer(true)},delay)
}
export function dismissAll(){
 const old=pending
 pending=[];old.forEach(popup=>popup.done(false));changed()
}

export function explain(validity:Partial<ValidityState>,label:string,field:{type?:string,min?:string,max?:string,minLength?:number}){
 const name='«'+label.replace(/\s*\*\s*$/,'').trim()+'»'
 if(!label)return 'Revisa el campo marcado.'
 if(validity.valueMissing)return 'Falta llenar '+name+'.'
 if(validity.typeMismatch&&field.type==='email')return 'Escribe un correo válido en '+name+'.'
 if(validity.tooShort)return name+' necesita al menos '+field.minLength+' caracteres.'
 if(validity.rangeUnderflow)return name+' no puede ser menor que '+field.min+'.'
 if(validity.rangeOverflow)return name+' no puede ser mayor que '+field.max+'.'
 if(validity.patternMismatch)return 'Revisa '+name+': no puede quedar en blanco.'
 return 'Revisa el valor de '+name+'.'
}
