import type {Role} from './permissions.js'
import type {ArcherData} from './store.js'

const personal=new Set(['Nombre','Apellidos','Nacimiento','Género','Celular','Correo','Domicilio','Contacto de emergencia','Teléfono de emergencia','Observaciones','Perfil','Modalidad','Antigüedad (años)','Categoría'])
const parent=/^(Padre|Madre) · (Nombre|Apellidos|Celular|Correo|Domicilio)$/

// El entrenador recibe una ficha de consulta; ningún campo económico se envía.
export function visibleArcher(role:Role,archer:ArcherData&{id:string,inactive:boolean}){
 if(role!=='coach')return archer
 return {...archer,info:Object.fromEntries(Object.entries(archer.info).filter(([key])=>personal.has(key)||parent.test(key)||key.startsWith('Médico · ')||key.startsWith('Seguro · ')))}
}
