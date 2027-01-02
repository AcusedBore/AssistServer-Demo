// Lo mínimo que se guarda en el equipo para capturar sin internet: sin dinero, contactos ni puntos.
export type Kit={
 academy?:string,
 archers:{id:string,name:string,category:string}[],
 places:{id:string,name:string}[],
 meets:{id:string,kind:string,closed?:boolean,title:string,day:string,time:string,site:string,rows:{id:string,mode:string,distance:string,max:string}[]}[]
}
const day=86400000,near=(a:string,b:string)=>Math.abs(Date.parse(a)-Date.parse(b))<=7*day

export function buildKit({today,archers,places,meets}:{today:string,
 archers:{id:string,inactive?:boolean,info:Record<string,string>,category:string}[],
 places:{id:string,name:string,active:boolean}[],meets:Kit['meets']}):Kit{
 return {
  archers:archers.filter(a=>!a.inactive).map(a=>({id:a.id,name:(a.info.Nombre+' '+a.info.Apellidos).trim(),category:a.category})),
  places:places.filter(p=>p.active).map(({id,name})=>({id,name})),
  meets:meets.filter(m=>!m.closed&&near(m.day,today)).map(({id,kind,title,day,time,site,rows})=>
   ({id,kind,title,day,time,site,rows:rows.map(({id,mode,distance,max})=>({id,mode,distance,max}))}))
 }
}
// Sin internet se puede abrir hasta un día después del último acceso con conexión.
export const usable=(who:{seen:number},now:number)=>now-who.seen<day
