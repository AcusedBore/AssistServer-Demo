type Range={name:string,min:number}
type Person={info:Record<string,string>}
export function eventYear(day:string){return /^\d{4}-\d{2}-\d{2}$/.test(day)?Number(day.slice(0,4)):new Date().getFullYear()}
export function sportsDivision(info:Record<string,string>,year:number,ranges:Range[]){
 if(info.Nacimiento&&/^\d{4}-\d{2}-\d{2}$/.test(info.Nacimiento)){
  const age=year-Number(info.Nacimiento.slice(0,4))
  return [...ranges].sort((a,b)=>b.min-a.min).find(r=>age>=r.min)?.name??'Sin categoría'
 }
 // El entrenador recibe la categoría del listado reducido, sin fecha de nacimiento.
 return ranges.some(r=>r.name===info.Categoría)?info.Categoría:'Sin categoría'
}
export function byDivision<T extends Person>(list:T[],year:number,ranges:Range[],splitGender=false):T[]{
 const names=[...ranges].sort((a,b)=>a.min-b.min).map(r=>r.name)
 const index=(p:Person)=>{const i=names.indexOf(sportsDivision(p.info,year,ranges));return i<0?names.length:i}
 const name=(p:Person)=>[p.info.Nombre,p.info.Apellidos].filter(Boolean).join(' ')
 return [...list].sort((a,b)=>index(a)-index(b)||(splitGender?(a.info.Género||"Z").localeCompare(b.info.Género||"Z","es"):0)||name(a).localeCompare(name(b),'es'))
}
export function withDivisionDistance<T extends {id:string,distance:string}>(rows:T[],people:(Person&{id:string})[],year:number,ranges:Range[],division:string,distance:string):T[]{
 const ids=new Set(people.filter(p=>sportsDivision(p.info,year,ranges)===division).map(p=>p.id))
 return rows.map(row=>ids.has(row.id)?{...row,distance}:row)
}

// Las divisiones que la academia quiere como botón en Arqueros.
export const inFilter=(ranges:{name:string,hidden?:boolean}[])=>ranges.filter(r=>!r.hidden).map(r=>r.name)
