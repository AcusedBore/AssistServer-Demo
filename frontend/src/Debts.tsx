// Cuentas por cobrar: lo fiado y lo apartado, con sus abonos.
import {useState} from 'react'
import {commit} from './cloud'
import {dateKey} from './attendance'
import {ask,fail} from './popup'
import PaginatedList from './Pagination'
import {balance,cancelAccount,paid,pay,saleDay,statusOf,type Account} from './shop'
import {cents} from './stock'
import * as data from './shopData'

const problem=(error:unknown)=>void fail('No se pudo guardar. '+(error as Error).message)
const labels={pendiente:'Pendiente',vencida:'Vencida',pagada:'Pagada',cancelada:'Cancelada'}

function PayForm({account,close,done}:{account:Account,close:()=>void,done:()=>void}){
 const [busy,wait]=useState(false)
 const [id]=useState<string>(()=>crypto.randomUUID())
 return <form className="pay-form" onSubmit={async e=>{
  e.preventDefault()
  const fields=new FormData(e.currentTarget)
  const amount=cents(String(fields.get('amount'))),method=String(fields.get('method')),next=String(fields.get('next')??'')
  if(!await ask('¿Registrar un abono de '+data.money(amount)+' con '+method+' a '+account.name+'?'))return
  wait(true)
  const now=new Date(),day=dateKey(now)
  try{
   await commit(()=>{
    const result=pay(data.readSales(day),data.readAccounts(),account.id,{id,amount,method,date:day,time:now.toTimeString().slice(0,5)},next)
    return [data.saveAccounts(result.accounts),...result.sales.length?[data.saveSales(day,result.sales)]:[]]
   },true)
   close();done()
  }catch(error){problem(error);wait(false)}
 }}>
  <label>Abono (MXN)<input name="amount" type="number" required min="0.01" max={balance(account)/100} step="0.01" inputMode="decimal"/></label>
  <label>Con qué paga<select name="method">{data.ways.map(w=><option key={w}>{w}</option>)}</select></label>
  <label>Próximo pago<input name="next" type="date"/></label>
  <button className="primary" disabled={busy}>Guardar abono</button>
  <button type="button" className="soft" onClick={close}>Cerrar</button>
 </form>
}

export default function Debts({owner,readOnly,refresh}:{owner:boolean,readOnly?:boolean,refresh?:()=>void}){
 const [view,show]=useState<'abiertas'|'pagadas'|'todas'>('abiertas')
 const [paying,choose]=useState('')
 const today=dateKey(new Date())
 const all=data.readAccounts()
 const items=all.filter(a=>view==='todas'||(view==='abiertas'?!a.cancelled&&balance(a)>0:!a.cancelled&&!balance(a)))
  .sort((a,b)=>(a.next||a.due||'9').localeCompare(b.next||b.due||'9'))
 const owed=all.filter(a=>!a.cancelled).reduce((n,a)=>n+balance(a),0)
 const late=all.filter(a=>statusOf(a,today)==='vencida').length
 async function cancel(account:Account){
  if(!await ask('¿Cancelar la cuenta de '+account.name+'? Las piezas regresan a la tienda.'+(paid(account)?' Lleva '+data.money(paid(account))+' abonados: si los regresas, hazlo aparte.':'')))return
  const day=saleDay(account)
  commit(()=>{
   const next=cancelAccount(data.readStock('products'),day?data.readSales(day):[],data.readAccounts(),account.id)
   return [data.saveStock('products',next.stock),data.saveAccounts(next.accounts),...day&&next.sales.length?[data.saveSales(day,next.sales)]:[]]
  },true).then(refresh).catch(problem)
 }
 return <section id="cuentas">
  <div className="heading"><h2>Cuentas por cobrar</h2>
   <label>Ver <select value={view} onChange={e=>show(e.target.value as typeof view)}><option value="abiertas">Abiertas</option><option value="pagadas">Pagadas</option><option value="todas">Todas</option></select></label>
  </div>
  <p>Falta por cobrar <strong>{data.money(owed)}</strong>{!!late&&<span className="sold-out"> · {late} {late===1?'vencida':'vencidas'}</span>}</p>
  <PaginatedList items={items} resetKey={view} label="Cuentas">{page=><ul className="stock-list">
   {page.map(a=>{const state=statusOf(a,today);return <li key={a.id}>
    <div>
     <strong>{a.name}</strong>
     <small className="block">{a.type==='fiado'?'Fiado':'Apartado'} · {data.shortDay(a.created)}{a.phone&&' · '+a.phone}</small>
     <small className={'block '+(state==='vencida'?'sold-out':'')}>{labels[state]}</small>
    </div>
    <div className="stock-numbers"><strong>{data.money(balance(a))}</strong><small className="block">faltan de {data.money(a.total)}</small></div>
    <dl>
     <div><dt>Abonado</dt><dd>{data.money(paid(a))}</dd></div>
     {a.next&&state!=='pagada'&&<div><dt>Próximo pago</dt><dd>{data.shortDay(a.next)}</dd></div>}
     {a.due&&<div><dt>Fecha límite</dt><dd>{data.shortDay(a.due)}</dd></div>}
     {a.note&&<div><dt>Nota</dt><dd>{a.note}</dd></div>}
    </dl>
    <details><summary>Qué se llevó y abonos</summary>
     <ul>{a.lines.map(l=><li key={l.product}>{l.quantity} × {l.name} · {data.money(l.quantity*l.price-l.discount)}{!!l.discount&&' (descuento '+data.money(l.discount)+')'}</li>)}</ul>
     <ul>{a.payments.map(p=><li key={p.id}>{data.shortDay(p.date)} {p.time} · {data.money(p.amount)} · {p.method}</li>)}</ul>
     {!a.payments.length&&<p>Sin abonos.</p>}
    </details>
    {!readOnly&&!a.cancelled&&<div className="stock-actions">
     {balance(a)>0&&<button className="primary" onClick={()=>choose(paying===a.id?'':a.id)}>Abonar</button>}
     {owner&&<button className="text-red-700" onClick={()=>cancel(a)}>Cancelar cuenta</button>}
    </div>}
    {paying===a.id&&balance(a)>0&&<PayForm account={a} close={()=>choose('')} done={()=>refresh?.()}/>}
   </li>})}
  </ul>}</PaginatedList>
  {!items.length&&<p className="empty">No hay cuentas en esta vista.</p>}
 </section>
}
