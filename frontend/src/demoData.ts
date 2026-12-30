// Llena las academias "PRUEBA · " con datos ficticios que viven solo en memoria.
import {store} from './memory.ts'
type Person={id:string,inactive?:boolean,info:Record<string,string>,kits:{mode:string}[]}
export const isDemo=(name:string)=>name.startsWith('PRUEBA · ')

const two=(n:number)=>String(n).padStart(2,'0')
const key=(d:Date)=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())
// Número fijo entre 0 y 99 para que los datos salgan iguales cada vez.
const roll=(a:number,b:number)=>((a*73+b*151+a*b*17+29)%101)%100

export function build(archers:Person[],today:Date){
 const ago=(days:number)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-days)
 const active=archers.filter(a=>!a.inactive)
 const data:Record<string,unknown>={}

 for(let back=0;back<35;back++){
  const day=ago(back)
  if(back&&day.getDay()===0)continue
  const rows=active.flatMap((a,i)=>roll(i,back)<62?[{archerId:a.id,field:i%3?'ARCUM':'UAT'}]:[])
  data['attendance.v2.'+key(day)]=rows
 }

 data['coaches.v1']=[['Carlos','Ibarra Luna'],['Daniela','Rocha Vega'],['Héctor','Salas Mora']].map(([Nombre,Apellidos],i)=>(
  {id:'prueba-coach-'+i,info:{Nombre,Apellidos,Nacimiento:`${1985+i*5}-${two((today.getMonth()+i)%12+1)}-15`,
   Celular:'000 000 200'+i,Correo:'coach'+i+'@ejemplo.test',Observaciones:'Dato ficticio de prueba'}}))

 const payments:{id:string,month:string,date:string,amount:number,method:string,rate:number}[]=[]
 for(let back=2;back>=0;back--){
  const start=new Date(today.getFullYear(),today.getMonth()-back,1)
  const month=key(start).slice(0,7)
  active.forEach((a,i)=>{
   const cents=Math.round(Number(a.info.Mensualidad)*100)
   if(!(cents>0)||roll(i,back+40)>=(back?92:60))return
   const late=roll(i,back+7)<15
   const day=Math.min(late?8:3,back?28:today.getDate()),rate=day>5?20:0
   payments.push({id:a.id,month,date:month+'-'+two(day),amount:Math.round(cents*(100+rate)/100),
    method:['Efectivo','Transferencia','Tarjeta de débito'][i%3],rate})
  })
 }
 if(payments.length)data['payments.v1']=payments

 data['events.v1']=[['Junta de padres',4],['Clínica de técnica',11],['Mantenimiento de equipo',18],['Convivencia de la academia',-9]].map(([title,days],i)=>(
  {id:'prueba-event-'+i,title,detail:i%2?'Campo UAT · 17:00':'Campo ARCUM · 10:00',day:key(ago(-Number(days))),role:'Entrenador'}))

 const meet=(n:number,kind:'Control'|'Competencia',title:string,back:number,distance:string)=>({
  id:'prueba-meet-'+n,kind,title,day:key(ago(back)),time:'09:00',site:n%2?'UAT':'ARCUM',coach:'prueba-coach-'+n%3,
  rows:active.flatMap((a,i)=>{
   if(roll(i,n+60)>=85)return []
   // Cada arquero parte de un nivel propio y mejora un poco con el tiempo.
   const score=Math.min(355,190+roll(i,3)+Math.round((90-back)*0.6)+roll(i,n)%18)
   return [{id:a.id,mode:a.kits[0]?.mode||'Recurvo Olímpico',distance,score:back>0?String(score):'',max:'360',place:''}]
  })
 })
 const meets=[meet(0,'Control','Control de octubre',77,'18 m'),meet(1,'Control','Control de noviembre',49,'18 m'),
  meet(2,'Competencia','Copa de práctica',35,'30 m'),meet(3,'Control','Control de diciembre',14,'18 m'),
  meet(4,'Competencia','Torneo de invierno',6,'18 m'),meet(5,'Control','Próximo control',-7,'18 m'),
  meet(6,'Competencia','Abierto regional',-20,'30 m')]
 // Lugares: por puntos, separados por arco.
 for(const event of meets.filter(e=>e.kind==='Competencia')){
  const count=new Map<string,number>()
  for(const row of [...event.rows].filter(r=>r.score).sort((a,b)=>Number(b.score)-Number(a.score))){
   const place=(count.get(row.mode)??0)+1
   count.set(row.mode,place);row.place=String(place)
  }
 }
 data['meets.v1']=meets

 const thing=(id:string,code:string,name:string,category:string,quantity:number,price:number,extra:[string,string][]=[])=>
  ({id,code,name,category,quantity,price,history:[],extra:extra.map(([label,value])=>({label,value}))})
 data['inventory.v1']={next:3,items:[
  thing('prueba-cosa-1','AC-0001','Diana de foam 90 cm','Dianas',6,185000,[['Ubicación','Bodega']]),
  thing('prueba-cosa-2','AC-0002','Arco de iniciación 24 lb','Arcos',4,240000,[['Marca','Genérica'],['Estado','Bueno']])]}
 const string=thing('prueba-prod-1','PR-0001','Cuerda 68"','Refacciones',8,28000)
 data['products.v1']={next:3,items:[string,thing('prueba-prod-2','PR-0002','Playera de la academia','Ropa',12,25000,[['Talla','M']])]}
 data['shop.v1']={employee:10}
 data['costs.v1']={[string.id]:[[key(ago(40)),15000]],'prueba-prod-2':[[key(ago(40)),14000]]}
 data['accounts.v1']=[{id:'prueba-cuenta-1',name:'Laura Méndez',phone:'000 000 3000',note:'Dato ficticio de prueba',type:'fiado',
  lines:[{product:'prueba-prod-2',code:'PR-0002',name:'Playera de la academia',quantity:2,price:25000,discount:0}],total:50000,
  created:key(ago(9)),due:key(ago(-20)),next:key(ago(-6)),payments:[{id:'prueba-abono-1',date:key(ago(9)),time:'10:00',amount:20000,method:'Efectivo'}]}]
 data['sales.v1.'+key(today)]=[{id:'prueba-venta-1',product:string.id,code:string.code,name:string.name,quantity:1,price:string.price,method:'Efectivo',time:'10:15'}]
 return data
}

// Solo escribe las secciones vacías: lo que captures a mano no se pisa.
export function seed(base:string,archers:Person[],db:Storage=store){
 const keys=Array.from({length:db.length},(_,i)=>db.key(i)!)
 const hasAttendance=keys.some(k=>k.startsWith(base+'attendance.'))
 for(const [name,value] of Object.entries(build(archers,new Date()))){
  if(name.startsWith('attendance.')?hasAttendance:db.getItem(base+name)!==null)continue
  db.setItem(base+name,JSON.stringify(value))
 }
 db.setItem(base+'demo.v1','1')
}
