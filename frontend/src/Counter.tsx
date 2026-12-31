// Mostrador: solo lo necesario para vender, separado por categoría.
import {useState,type CSSProperties} from 'react'
import {ArrowLeft,ChevronRight,Store,ArrowUpRight,Package,Check} from 'lucide-react'
import {academy} from './academy'
import {academyTheme} from './academyTheme'
import {available,byCategory,type Item} from './stock'
import {money,readStock} from './shopData'

const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()

export default function Counter({select,quantity}:{select:(item:Item)=>void,quantity?:(id:string)=>number}){
 const arcum=academyTheme(academy().name)==='arcum'
 const [query,search]=useState('')
 const [category,pick]=useState<string|null>(null)
 const items=readStock('products').items.filter(x=>!x.inactive)
 const groups=byCategory(items)
 const term=clean(query)
 const found=items.filter(x=>x.category===category&&clean(x.code+' '+x.name).includes(term))
 if(category===null)return <section className="store-selector" aria-label="Tiendas disponibles">
  <h2>Elige una tienda</h2>
  <p className="store-hint">Selecciona una tienda para ver sus artículos.</p>
  <div className="store-choices">{groups.map(([title,list])=><button type="button" className="store-choice" key={list[0].category} onClick={()=>pick(list[0].category)}>
   <span className="store-icon"><Store size={26} aria-hidden="true"/></span>
   <span className="store-copy"><strong>{title}</strong><small>{list.length} {list.length===1?'artículo':'artículos'}</small></span>
   <ChevronRight size={22} aria-hidden="true"/>
   {arcum&&<span className="store-open">Explorar artículos<ArrowUpRight size={18} aria-hidden="true"/></span>}
  </button>)}</div>
  {!items.length&&<p className="empty">Agrega tus productos en Inventario, en el menú.</p>}
 </section>
 return <section aria-label="Catálogo">
  <div className="store-heading">
   <button type="button" className="soft" onClick={()=>{pick(null);search('')}}><ArrowLeft size={17} aria-hidden="true"/>Tiendas</button>
   <h2>{category||'Sin categoría'}</h2>
  </div>
  <div className="counter-search">
   <input type="search" aria-label="Buscar producto" placeholder="Buscar producto o ID" value={query} onChange={e=>search(e.target.value)}/>
  </div>
  <div className="counter-groups">{byCategory(found).map(([title,list])=><div key={title} className="counter-group" style={{'--n':list.length} as CSSProperties}>
   <p className="store-hint">{list.length} {list.length===1?'artículo':'artículos'}</p>
   <ul className="counter-grid">{list.map(item=>{
    const count=quantity?.(item.id)??0
    return <li key={item.id}><button type="button" className={'counter-product'+(count?' in-cart':'')}
     aria-label={(quantity?'Agregar al carrito: ':'Vender: ')+item.name+(count?' · '+count+' en el carrito':'')}
     disabled={!available(item)||!!quantity&&count>=available(item)} onClick={()=>select(item)}>
     {arcum&&<span className="product-art" aria-hidden="true"><Package size={30}/>{!!count&&<span className="product-check"><Check size={15}/></span>}</span>}
     <strong>{item.name}</strong>
     <small>{item.code}</small>
     <span className="price">{money(item.price)}</span>
     <small className={'product-availability'+(available(item)?'':' sold-out')}>{item.unlimited?'Siempre disponible':item.quantity?item.quantity+' disponibles':'Agotado'}</small>
     {!!count&&<span className="counter-quantity">{count} en el carrito</span>}
    </button></li>
   })}</ul>
  </div>)}</div>
  {!found.length&&<p className="empty">{query?'Sin coincidencias en esta tienda.':'Esta tienda no tiene artículos activos.'}</p>}
 </section>
}
