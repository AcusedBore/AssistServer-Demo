// Mostrador: solo lo necesario para vender, separado por categoría.
import {useState,type CSSProperties,type ReactNode} from 'react'
import {available,byCategory,categoriesOf,type Item} from './stock'
import {money,readStock} from './shopData'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()

export default function Counter({action}:{action:(item:Item)=>ReactNode}){
 const [query,search]=useState('')
 const [category,pick]=useState('')
 const items=readStock('products').items.filter(x=>!x.inactive)
 const term=clean(query)
 const found=items.filter(x=>(!category||x.category===category)&&clean(x.code+' '+x.name+' '+x.category).includes(term))
 return <section aria-label="Catálogo">
  <div className="counter-search">
   <input type="search" aria-label="Buscar producto" placeholder="Buscar producto o ID" value={query} onChange={e=>search(e.target.value)}/>
   <div className="chips" role="group" aria-label="Categoría">
    {['',...categoriesOf(items)].map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>pick(c)}>{c||'Todo'}</button>)}
   </div>
  </div>
  <div className="counter-groups">{byCategory(found).map(([title,list])=><div key={title} className="counter-group" style={{'--n':list.length} as CSSProperties}>
   <h2>{title} <small>{list.length}</small></h2>
   <ul className="counter-grid">{list.map(item=><li key={item.id}>
    <strong>{item.name}</strong>
    <small>{item.code}</small>
    <p className="price">{money(item.price)}</p>
    <small className={available(item)?'':'sold-out'}>{item.unlimited?'Siempre disponible':item.quantity?item.quantity+' disponibles':'Agotado'}</small>
    {action(item)}
   </li>)}</ul>
  </div>)}</div>
  {!found.length&&<p className="empty">{items.length?'Sin coincidencias.':'Agrega tus productos en Inventario, en el menú.'}</p>}
 </section>
}
