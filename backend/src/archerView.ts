import type {Role} from './permissions.js'
import type {ArcherData} from './store.js'

const personal=new Set(['Nombre','Apellidos','Nacimiento','Género','Celular','Correo','Domicilio','Contacto de emergencia','Teléfono de emergencia','Observaciones','Perfil','Modalidad','Antigüedad (años)','Categoría'])
const parent=/^(Padre|Madre) · (Nombre|Apellidos|Celular|Correo|Domicilio)$/

const visible=(key:string)=>personal.has(key)||parent.test(key)||key.startsWith('Médico · ')||key.startsWith('Seguro · ')
const pick=(info:Record<string,string>,shown:boolean)=>Object.fromEntries(Object.entries(info).filter(([key])=>visible(key)===shown))
export const seesMoney=(role:Role,extra:readonly string[]=[])=>role!=='coach'||extra.includes('mensualidades')

// El entrenador recibe una ficha de consulta; ningún campo económico se envía.
export function visibleArcher(role:Role,archer:ArcherData&{id:string,inactive:boolean},extra:readonly string[]=[]){
 return seesMoney(role,extra)?archer:{...archer,info:pick(archer.info,true)}
}
// Quien no ve las cuotas tampoco las cambia: al guardar se conservan las que ya había.
export const keepHidden=(info:Record<string,string>,before:Record<string,string>={})=>({...pick(info,true),...pick(before,false)})
