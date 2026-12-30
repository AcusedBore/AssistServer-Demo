// Campo de fecha (o de mes) con calendario propio; también se puede escribir.
import {useEffect,useRef,useState,type InputHTMLAttributes} from 'react'
import {createPortal} from 'react-dom'
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react'
import {dateKey} from './attendance'
import {monthGrid,parseDate,showDate} from './dates'
import './datefield.css'

const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
type Props=Omit<InputHTMLAttributes<HTMLInputElement>,'type'|'value'|'defaultValue'|'onChange'|'min'|'max'>&{
 type?:'date'|'month',value?:string,defaultValue?:string,min?:string,max?:string,onChange?:(e:{target:{value:string}})=>void}

export default function DateField({type='date',value,defaultValue,min,max,onChange,name,required,disabled,...input}:Props){
 const [inner,keep]=useState(defaultValue??'')
 const [draft,write]=useState<string|null>(null)
 const [open,show]=useState(false)
 const field=useRef<HTMLInputElement>(null)
 const iso=value??inner
 const monthly=type==='month'
 const allowed=(v:string)=>(!min||v>=min)&&(!max||v<=max)
 const read=(text:string)=>monthly?/^\d{1,2}[\/\- ]\d{4}$/.test(text.trim())?parseDate('1/'+text.trim())?.slice(0,7):undefined:parseDate(text)
 const format=(v:string)=>monthly?v?months[Number(v.slice(5))-1]+' '+v.slice(0,4):'':showDate(v)
 const set=(v:string)=>{keep(v);onChange?.({target:{value:v}})}
 const wrong=draft===null||!draft.trim()?'':!read(draft)?(monthly?'Escribe mes/año, por ejemplo 12/2026.':'Escribe día/mes/año, por ejemplo 05/03/2026.'):!allowed(read(draft)!)?'Esa fecha no se puede elegir.':''
 useEffect(()=>field.current?.setCustomValidity(wrong),[wrong])
 return <span className="datefield">
  <input {...input} ref={field} type="text" inputMode="numeric" autoComplete="off" required={required} disabled={disabled}
   placeholder={monthly?'mm/aaaa':'dd/mm/aaaa'} value={draft??format(iso)}
   onFocus={e=>e.target.select()}
   onChange={e=>{const text=e.target.value;write(text);const next=read(text);if(!text.trim())set('');else if(next&&allowed(next))set(next)}}
   onBlur={()=>{if(!wrong)write(null)}}/>
  <button type="button" aria-label="Abrir calendario" disabled={disabled} onClick={()=>show(true)}><CalendarDays size={18}/></button>
  {name&&<input type="hidden" name={name} value={iso}/>}
  {open&&createPortal(<Calendar monthly={monthly} chosen={iso} min={min} max={max} clear={!required}
   pick={v=>{write(null);set(v);show(false)}} close={()=>show(false)}/>,document.body)}
 </span>
}

function Calendar({monthly,chosen,min,max,clear,pick,close}:{monthly:boolean,chosen:string,min?:string,max?:string,clear:boolean,pick:(v:string)=>void,close:()=>void}){
 const today=dateKey(new Date())
 const [month,go]=useState((chosen||(max&&max<today?max:today)).slice(0,7))
 const [year,number]=month.split('-').map(Number)
 const move=(years:number,by:number)=>go(new Date(Date.UTC(year+years,number-1+by,1)).toISOString().slice(0,7))
 const off=(v:string)=>!!(min&&v<min.slice(0,v.length)||max&&v>max.slice(0,v.length))
 const first=Number((min??'1930').slice(0,4)),last=Number(max?.slice(0,4)??Number(today.slice(0,4))+10)
 const now=today.slice(0,monthly?7:10)
 return <dialog className="calendar" aria-label={monthly?'Elegir mes':'Elegir fecha'} ref={node=>{if(node&&!node.open)node.showModal()}}
  onCancel={e=>{e.preventDefault();e.stopPropagation();close()}} onClick={e=>e.stopPropagation()}>
  <div className="calendar-box">
   <header>
    <button type="button" aria-label="Anterior" onClick={()=>monthly?move(-1,0):move(0,-1)}><ChevronLeft size={18}/></button>
    {!monthly&&<select aria-label="Mes" value={number} onChange={e=>move(0,Number(e.target.value)-number)}>{months.map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select>}
    <select aria-label="Año" value={year} onChange={e=>move(Number(e.target.value)-year,0)}>{Array.from({length:Math.max(last,year)-Math.min(first,year)+1},(_,i)=>Math.max(last,year)-i).map(y=><option key={y}>{y}</option>)}</select>
    <button type="button" aria-label="Siguiente" onClick={()=>monthly?move(1,0):move(0,1)}><ChevronRight size={18}/></button>
   </header>
   {monthly?<div className="months">{months.map((m,i)=>{const v=year+'-'+String(i+1).padStart(2,'0');return <button type="button" key={m} disabled={off(v)} aria-pressed={v===chosen} className={v===now?'now':''} onClick={()=>pick(v)}>{m.slice(0,3)}</button>})}</div>
    :<div className="days">
     {['L','M','M','J','V','S','D'].map((d,i)=><span key={i}>{d}</span>)}
     {monthGrid(month).map((v,i)=>v?<button type="button" key={v} disabled={off(v)} aria-pressed={v===chosen} aria-label={showDate(v)} className={v===now?'now':''} onClick={()=>pick(v)}>{Number(v.slice(8))}</button>:<span key={i}/>)}
    </div>}
   <footer>
    {clear&&<button type="button" onClick={()=>pick('')}>Borrar</button>}
    <button type="button" disabled={off(now)} onClick={()=>pick(now)}>{monthly?'Este mes':'Hoy'}</button>
   </footer>
  </div>
 </dialog>
}
