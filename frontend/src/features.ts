// Funciones que el Superadministrador puede apagar en cada academia. Las mismas claves que en el servidor.
export const features=[
 ['entrenadores','Entrenadores'],['asistencia','Asistencia'],['controles','Controles'],['competencias','Competencias'],
 ['evaluaciones','Evaluaciones'],['mensualidades','Mensualidades y familias'],['calendario','Eventos'],['cumpleanos','Cumpleaños'],
 ['inventario','Cosas de la academia'],['tienda','Tienda'],['carrito','Carrito','tienda'],['cuentas','Cuentas por cobrar','carrito'],
 ['descuentos','Descuentos','carrito'],['reporte','Reporte mensual en PDF','tienda'],['importar','Importar desde Excel']
] as const
export const enabled=(off:readonly string[],name:string):boolean=>{
 const parent=features.find(([key])=>key===name)?.[2]
 return !off.includes(name)&&(!parent||enabled(off,parent))
}
let off:readonly string[]=[]
export const setOff=(next:readonly string[])=>{off=next}
export const has=(name:string)=>enabled(off,name)
const alias:Record<string,string>={semana:'asistencia',familias:'mensualidades',productos:'tienda'}
export const hasPage=(page:string)=>has(alias[page]??page)
