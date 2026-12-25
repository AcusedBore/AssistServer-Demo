export const modes=['Recurvo Olímpico','Barebow','Compuesto']
export const divisions=['Sub 13','Sub 15','Sub 18','Sub 21','Sub 24','Mayor','Máster']
export function division(birth:string,year:number,limit=30){
 const age=year-Number(birth.slice(0,4))
 return divisions[[13,15,18,21,24,limit,Infinity].findIndex(n=>age<n)]
}
export function age(birth:string,day:Date){
 const [y,m,d]=birth.split('-').map(Number)
 return day.getFullYear()-y-Number(day.getMonth()+1<m || (day.getMonth()+1===m && day.getDate()<d))
}
export type Fields=Record<string,string>
export type Kit={mode:string,name:string,data:Fields,history:{date:string,mode:string,name:string,data:Fields}[]}
export type Archer={inactive?:boolean,id:string,info:Fields,kits:Kit[],primary:number}
export function kit(mode=modes[0]):Kit{return {mode,name:'',data:{},history:[]}}
// Copia en memoria de lo que hay en la base; nunca se guarda en el navegador.
let cache:Archer[]=[]
export const setArchers=(list:Archer[])=>{cache=list}
export function read():Archer[]{return cache}
export function upcoming(list:Pick<Archer,"info"|"id">[],date:Date){
 const start=new Date(date.getFullYear(),date.getMonth(),date.getDate())
 return list.filter(p=>p.info.Nacimiento).map(({info:x,id})=>{
 const [,m,d]=x.Nacimiento.split('-').map(Number)
 const next=new Date(start.getFullYear(),m-1,d)
 if(next<start)next.setFullYear(start.getFullYear()+1)
 return {id,title:x.Nombre+' '+x.Apellidos,detail:'Cumple '+(next.getFullYear()-Number(x.Nacimiento.slice(0,4)))+' años',days:Math.round((+next-+start)/86400000)}
 }).sort((a,b)=>a.days-b.days).slice(0,5)
}
export const mm='Marca|Modelo',len=mm+'|Longitud',stab=len+'|Peso',gearFields= (mode:string,n:number):Record<string,string>=>{
 let compound=mode===modes[2],bare=mode===modes[1]
 return {
 ...(compound?{'Arco':mm+'|Año|Lateralidad','Poleas (Cams)':'Modelo|Módulo'}:{Riser:len+'|Lateralidad',Ramas:len+'|Libraje nominal'}),
 ...(bare?{'Pesos':'Marca|Cantidad|Peso|Posición'}:{Mira:mm,...compound?{Scope:mm+'|Diámetro|Aumentos',Peep:mm+'|Diámetro',Disparador:mm+'|Tipo'}:{Clicker:mm},
 'Estabilizador central':stab,Extensor:len,'B-Bar':mm+'|Ángulo',Laterales:'Cantidad',...n>=1?{'Lateral 1':stab}:{},...n>=2?{'Lateral 2':stab}:{}}),
 ...compound?{}:{'Botón de presión':mm},Rest:compound?mm+'|Tipo':mm,
 Flechas:mm+'|Spine|Longitud|Peso de punta|Peso total (grains)',
 Configuración:compound?'Libraje|Apertura|Let-off|Brace height|Distancia entre ejes (ATA)':'Libraje real|Apertura|Brace height|Tiller',
 Notas:'Observaciones'}
}
