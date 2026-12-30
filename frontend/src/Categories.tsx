import {useState} from 'react'
import {base} from './records'
import {currentRole} from './Actions'
import {divisions} from './archers/model'
import {commit} from './cloud'
import {store} from './memory'

const key=base+'categories.v1'
type Range={name:string,min:number,hidden?:boolean}
export function categories():Range[]{
 const raw=store.getItem(key)
 return raw?JSON.parse(raw):divisions.map((name,i)=>({name,min:[0,13,15,18,21,24,30][i]}))
}
export function category(birth:string,year:number){
 if(!birth)return 'Sin categoría'
 const age=year-Number(birth.slice(0,4))
 return categories().reverse().find(c=>age>=c.min)?.name||'Sin categoría'
}
const allowed=()=>['Superadministrador','Dueño'].includes(currentRole())
export default function Categories(){
 const [rows,set]=useState(categories)
 const [msg,tell]=useState('')
 const [opened,open]=useState(()=>store.getItem(key))
 if(!allowed())return null
 function change(i:number,patch:Partial<Range>){
  tell('');set(rows.map((r,j)=>i===j?{...r,...patch}:r))
 }
 return <section className="age-categories">
  <h2>Categorías por edad</h2>
  <small>Indica desde qué edad aplica cada categoría. Se usa la edad que cumple el arquero durante el año, desde el 1 de enero. «Filtro» decide cuáles salen arriba de Arqueros.</small>
  <form onSubmit={e=>{
   e.preventDefault()
   if(!allowed())return
   const sorted=rows.map(r=>({...r,name:r.name.trim()})).sort((a,b)=>a.min-b.min)
   if(sorted.some((r,i)=>!r.name||!Number.isInteger(r.min)||r.min===sorted[i-1]?.min||sorted.slice(0,i).some(c=>!c.name.localeCompare(r.name,'es',{sensitivity:'base'}))))
    return tell('Usa nombres y edades de inicio únicos.')
   const raw=JSON.stringify(sorted)
   commit(()=>{
    if(store.getItem(key)!==opened)throw Error('Cambiaron en otro equipo. Recarga antes de guardar.')
    return [[key,raw]]
   }).then(()=>{open(raw);set(sorted);tell('Categorías guardadas.')})
    .catch((error:Error)=>tell('No se pudieron guardar las categorías. '+error.message))
  }}>
   {rows.map((r,i)=><div className="category-row" key={i}>
    <input required aria-label={'Categoría '+(i+1)} maxLength={40} placeholder="Nombre" value={r.name} onChange={e=>change(i,{name:e.target.value})}/>
    <label>Desde <input style={{minWidth:0,width:58}} type="number" min="0" max="120" required value={Number.isNaN(r.min)?'':r.min} onChange={e=>change(i,{min:e.target.valueAsNumber})}/> años</label>
    <label><input type="checkbox" checked={!r.hidden} onChange={e=>change(i,{hidden:!e.target.checked})}/> Filtro</label>
    {rows.length>1&&<button type="button" className="soft" aria-label={'Quitar '+(r.name||'categoría')} onClick={()=>{tell('');set(rows.filter((_,j)=>j!==i))}}>×</button>}
   </div>)}
   <footer><button type="button" className="soft" onClick={()=>{tell('');set([...rows,{name:'',min:NaN}])}}>+ Agregar categoría</button>
    <button className="primary">Guardar categorías</button></footer>
   {msg&&<p role="status">{msg}</p>}
  </form>
 </section>
}
