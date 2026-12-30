// Funciones que el Superadministrador puede apagar en cada academia. Se guarda la lista de apagadas.
export const features=['entrenadores','asistencia','controles','competencias','evaluaciones','mensualidades','calendario',
 'cumpleanos','inventario','tienda','carrito','cuentas','descuentos','reporte','importar'] as const
export type Feature=typeof features[number]
// Lo que vive dentro de otra función se apaga con ella.
const parent:Record<string,string>={carrito:'tienda',cuentas:'carrito',descuentos:'carrito',reporte:'tienda'}
export const enabled=(off:string[],name:string):boolean=>!off.includes(name)&&(!parent[name]||enabled(off,parent[name]))
