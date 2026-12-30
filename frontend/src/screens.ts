// Qué necesita cada pantalla y cuánto tiempo se reutiliza lo ya cargado.
const inicio=['archers','attendance','events','meets','coaches','settings']
const sports=['archers','meets','coaches','categories','settings']
const money=['archers','payments','settings']
const roll=['archers','attendance','categories','grants','settings']
const pages:Record<string,string[]>={
 asistencia:roll,semana:roll,
 arqueros:['archers','grants','categories','payments','attendance','meets','settings'],
 mensualidades:money,familias:money,
 controles:sports,competencias:sports,evaluaciones:sports,
 calendario:['events','meets','settings'],
 entrenadores:['coaches','meets','settings'],
 cumpleanos:['archers','coaches','settings'],
 configuracion:['categories','grants','settings'],
 vista:['archers','grants','payments','attendance','meets','coaches','events','categories','settings','inventory','products','sales','accounts','costs'],
 inventario:['inventory','settings'],tienda:['products','sales','accounts','costs','shop','settings'],
 productos:['products','costs','settings'],
 usuarios:['settings'],importar:['settings'],
 kit:['archers','meets','categories','settings']
}
export const needs=(page:string)=>pages[page]??inicio

export function freshness(ms:number,now:()=>number=Date.now){
 const at=new Map<string,number>()
 return {
  stale:(names:string[])=>names.filter(n=>now()-(at.get(n)??-Infinity)>=ms),
  seen:(names:string[])=>names.every(n=>at.has(n)),
  expire:()=>at.forEach((_,n)=>at.set(n,-Infinity)),
  mark:(names:string[])=>names.forEach(n=>at.set(n,now()))
 }
}
