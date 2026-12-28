import {useState,useEffect,useRef} from 'react'
import {Wallet,ChartNoAxesCombined,ChevronDown,CircleCheck,Clock3,ArrowRight,TrendingUp,TrendingDown,Minus} from 'lucide-react'
import {dateKey} from './attendance'
import {base} from './records'
import {read} from './archers/model'
import {monthlyAccount,type Payment} from './fees'
import {store} from './memory'

const money=(n:number)=>(n/100).toLocaleString('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:0,maximumFractionDigits:2})
const label=(d:Date)=>d.toLocaleDateString('es-MX',{month:'long',year:'numeric'})
export default function MonthlySummary({date}:{date:Date}){
 const [compare,setCompare]=useState(false)
 const today=dateKey(date),month=today.slice(0,7)
 const last=new Date(date.getFullYear(),date.getMonth()-1,1),previous=dateKey(last).slice(0,7)
 const payments:Payment[]=JSON.parse(store.getItem(base+'payments.v1')??'[]')
 const regular=payments.filter(p=>p.kind!=='extra')
 const collected=(m:string)=>regular.reduce((n,p)=>p.month===m?n+p.amount:n,0)
 const paid=collected(month),prior=collected(previous)
 const rows=new Map<string,Payment[]>()
 for(const p of payments)if(p.month===month){
  const list=rows.get(p.id)??[]
  list.push(p)
  rows.set(p.id,list)
 }
 let due=0
 for(const a of read()){
  const history=rows.get(a.id)??[],account=monthlyAccount(a.info,month,today,history)
  if(!a.inactive||history.length||account.skip||account.extraTotal)due+=account.monthlyDue
 }
 const total=paid+due,percentage=total?paid*100/total:0
 const max=Math.max(paid,prior,1)
 const ref=useRef<HTMLElement>(null)
 const [visible,reveal]=useState(false)
 useEffect(()=>{
  const observer=new IntersectionObserver(([entry])=>{
   if(entry.isIntersecting){reveal(true);observer.disconnect()}
  },{threshold:0.12})
  if(ref.current)observer.observe(ref.current)
  return ()=>observer.disconnect()
 },[])
 const Trend=paid===prior?Minus:paid>prior?TrendingUp:TrendingDown
 const diff=paid-prior
 const angle=percentage*Math.PI/50
 return <section ref={ref} className={'monthly'+(visible?' revealed':'')}>
  <div className="heading"><h2><Wallet/>Mensualidades</h2>
   <button aria-expanded={compare} aria-controls="comparison" onClick={()=>setCompare(!compare)}><ChartNoAxesCombined size={18}/>{compare?'Ocultar comparación':'Comparar con el mes anterior'}<ChevronDown size={16}/></button>
  </div>
  <div className="ledger">
   <div className="dial">
    <svg viewBox="0 0 220 220" aria-hidden="true">
     <defs>
      <linearGradient id="capture" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#56c8c0"/><stop offset=".55" stopColor="#90e0dc"/><stop offset="1" stopColor="#d3fffa"/></linearGradient>
     </defs>
     {Array.from({length:60},(_,i)=><path key={i} d={i%5?'M110 6v3':'M110 4v7'} transform={'rotate('+i*6+' 110 110)'} stroke={i%5?'#42627d':'#92b3d3'} strokeWidth="1.5"/>)}
     <circle cx="110" cy="110" r="84" stroke="#365976" fill="none" strokeWidth="16"/>
     <circle cx="110" cy="110" r="69" stroke="#365976" fill="none"/>
     {!!paid&&<><circle className="sweep" cx="110" cy="110" r="84" stroke="url(#capture)" fill="none" strokeWidth="16" pathLength="100" strokeDasharray="100" strokeDashoffset={100-percentage} strokeLinecap="round" transform="rotate(-90 110 110)"/>
     <circle className="pin" cx={110+84*Math.sin(angle)} cy={110-84*Math.cos(angle)} r="5.5" fill="#173957" stroke="white" strokeWidth="3"/></>}
    </svg>
    <div><b>{total?Math.round(percentage)+'%':'—'}</b><span>Cobrado</span></div>
   </div>
   <div className="balance">
    <div className="monthName">{label(date)}</div>
    <div className="numbers">
     <div><span><CircleCheck/>Cobrado</span><b>{money(paid)}</b></div>
     <div><span><Clock3/>Por cobrar</span><b>{money(due)}</b></div>
    </div>
    <div className="sumLine">Total del mes <strong>{money(total)}</strong></div>
   </div>
  </div>
  <div id="comparison" hidden={!compare}>
   <div className="heading"><h3>Cobrado por mes</h3>
    <span className={'variation'+(diff<0?' down':'')}><Trend size={18}/>{!diff?'Sin cambio':(diff>0?'+':'−')+money(Math.abs(diff))}{prior>0&&diff!==0?' · '+(diff/prior).toLocaleString('es-MX',{style:'percent',maximumFractionDigits:1,signDisplay:'always'}):''}</span>
   </div>
   {[{name:label(last),value:prior},{name:label(date),value:paid}].map(({name,value})=><div key={name} className="compareRow">
    <div><span>{name}</span><b>{money(value)}</b></div>
    <div className="track"><div style={{width:(100*value/max)+'%'}}/></div>
   </div>)}
   <small>Mes anterior completo frente al acumulado al {date.getDate()} de {label(date)}.</small>
  </div>
  <div className="heading moneyFoot"><small>Importes en MXN por mes de la cuota, sin horas extra.</small><a href="#mensualidades">Ver mensualidades <ArrowRight size={16}/></a></div>
 </section>
}
