// Carrito: varias cosas juntas, con descuento; se cobra o se deja a la cuenta de una persona.
import DateField from './DateField'
import {useRef,useState} from 'react'
import {commit} from './cloud'
import {rights} from './records'
import {currentRole} from './Actions'
import {dateKey} from './attendance'
import {fail} from './popup'
import {has} from './features'
import {cartTotals,checkout,openAccount,type Discount,type Pick} from './shop'
import {available,cents} from './stock'
import Payment from './Payment'
import * as data from './shopData'

const problem=(error:unknown)=>void fail('No se pudo guardar. '+(error as Error).message)
const clock=()=>new Date().toTimeString().slice(0,5)

export default function Cart({cart,set,owner,done}:{cart:Pick[],set:(cart:Pick[])=>void,owner:boolean,done:()=>void}){
 const [kind,choose]=useState<Discount['kind']>('none')
 const [value,type]=useState('')
 const [paying,charging]=useState(false)
 const [account,open]=useState(false)
 const [busy,wait]=useState(false)
 const ticket=useRef<string>(crypto.randomUUID())
 const employee=data.employeeDiscount()
 const stock=data.readStock('products')
 const discount:Discount={kind,value:kind==='empleado'?employee:kind==='amount'?cents(value):Number(value||0)}
 let sum:ReturnType<typeof cartTotals>|undefined,wrong=''
 try{sum=cartTotals(stock,cart,discount)}catch(error){wrong=(error as Error).message}
 const count=(product:string,quantity:number)=>set(cart.map(x=>x.product===product?{...x,quantity}:x))
 const reset=()=>{ticket.current=crypto.randomUUID();set([]);choose('none');type('');open(false);charging(false);done()}
 // Se vuelve a calcular con la existencia actual por si otra persona vendió antes.
 async function save(run:(day:string)=>Parameters<typeof commit>[0]){
  wait(true)
  try{await commit(run(dateKey(new Date())),true);reset()}
  catch(error){problem(error)}
  finally{wait(false)}
 }
 async function charge(method:string){
  await save(day=>()=>{
   const next=checkout(data.readStock('products'),data.readSales(day),{ticket:ticket.current,lines:cart,discount,method,time:clock()})
   return [data.saveStock('products',next.stock),data.saveSales(day,next.sales)]
  })
 }
 return <section className="cart" id="carrito" aria-label="Carrito">
  <div className="heading"><h2>Carrito</h2>{!!cart.length&&<button className="soft" onClick={reset}>Vaciar</button>}</div>
  {!cart.length?<p className="empty">Toca «Agregar» en un producto para empezar la venta.</p>:<>
  <ul className="cart-lines">{cart.map(line=>{
   const item=stock.items.find(x=>x.id===line.product)
   return <li key={line.product}>
    <span className="sale-what"><strong>{item?.name??'Ya no está'}</strong><small>{data.money(item?.price??0)}{item&&!item.unlimited&&' · hay '+item.quantity}</small></span>
    <button className="remove" aria-label={'Quitar '+(item?.name??'producto')} onClick={()=>set(cart.filter(x=>x.product!==line.product))}>×</button>
    <span className="stepper">
     <button aria-label={'Una menos de '+(item?.name??'producto')} disabled={line.quantity<=1} onClick={()=>count(line.product,line.quantity-1)}>−</button>
     <b>{line.quantity}</b>
     <button aria-label={'Una más de '+(item?.name??'producto')} disabled={!item||line.quantity>=available(item)} onClick={()=>count(line.product,line.quantity+1)}>+</button>
    </span>
    <span className="sale-amount">{data.money((item?.price??0)*line.quantity)}</span>
   </li>
  })}</ul>
  <div className="cart-fields">
   {has('descuentos')&&(owner||employee>0)&&<label>Descuento<select value={kind} onChange={e=>{choose(e.target.value as Discount['kind']);type('')}}>
    <option value="none">Sin descuento</option>
    {employee>0&&<option value="empleado">Empleado ({employee}%)</option>}
    {owner&&<option value="percent">Porcentaje</option>}
    {owner&&<option value="amount">Cantidad en pesos</option>}
   </select></label>}
   {(kind==='percent'||kind==='amount')&&<label>{kind==='percent'?'Porcentaje (%)':'Pesos a descontar'}<input type="number" min="0" max={kind==='percent'?100:undefined} step={kind==='percent'?1:0.01} inputMode="decimal" value={value} onChange={e=>type(e.target.value)}/></label>}
  </div>
  {sum?<dl className="cart-total">
   <div><dt>Subtotal</dt><dd>{data.money(sum.subtotal)}</dd></div>
   {!!sum.discount&&<div><dt>Descuento</dt><dd>−{data.money(sum.discount)}</dd></div>}
   <div className="grand"><dt>Total</dt><dd>{data.money(sum.total)}</dd></div>
  </dl>:<p role="alert" className="sold-out">{wrong}</p>}
  <div className="stock-actions">
   <button className="primary" disabled={!sum||busy} onClick={()=>charging(true)}>Cobrar</button>
   {has('cuentas')&&rights(currentRole()).credit&&<button className="soft" disabled={!sum||busy} onClick={()=>open(true)}>Dejar a cuenta</button>}
  </div>
  </>}
  {paying&&sum&&<Payment total={sum.total} busy={busy} close={()=>charging(false)} charge={charge}/>}
  {account&&sum&&<AccountDialog total={sum.total} close={()=>open(false)} save={form=>save(day=>()=>{
   const next=openAccount(data.readStock('products'),data.readSales(day),data.readAccounts(),
    {...form,id:ticket.current,lines:cart,discount,today:day,time:clock()})
   return [data.saveStock('products',next.stock),data.saveAccounts(next.accounts),
    ...next.sales.length?[data.saveSales(day,next.sales)]:[]]
  })}/>}
 </section>
}

type Form={name:string,phone:string,note:string,type:'fiado'|'apartado',due:string,next:string,first?:{amount:number,method:string}}
function AccountDialog({total,close,save}:{total:number,close:()=>void,save:(form:Form)=>Promise<void>}){
 return <dialog className="popup account-popup" aria-label="Dejar a cuenta" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={e=>{e.preventDefault();close()}}>
  <h2 className="justify-center">Dejar a cuenta {data.money(total)}</h2>
  <form onSubmit={e=>{
   e.preventDefault()
   const fields=new FormData(e.currentTarget)
   const text=(name:string)=>String(fields.get(name)??'')
   const amount=text('amount')?cents(text('amount')):0
   void save({name:text('name'),phone:text('phone'),note:text('note'),type:text('type') as Form['type'],due:text('due'),next:text('next'),
    ...amount?{first:{amount,method:text('method')}}:{}})
  }}>
   <div className="sell-fields">
    <label className="wide">Nombre de la persona<input name="name" required maxLength={80}/></label>
    <label>Teléfono<input name="phone" type="tel" maxLength={30}/></label>
    <label>Tipo<select name="type"><option value="fiado">Fiado: se lo lleva ya</option><option value="apartado">Apartado: al terminar de pagar</option></select></label>
    <label>Abona hoy (MXN)<input name="amount" type="number" min="0" max={total/100} step="0.01" inputMode="decimal"/></label>
    <label>Con qué paga<select name="method">{data.ways.map(w=><option key={w}>{w}</option>)}</select></label>
    <label>Próximo pago<DateField name="next"/></label>
    <label>Fecha límite<DateField name="due"/></label>
    <label className="wide">Nota<input name="note" maxLength={200}/></label>
   </div>
   <div className="actions"><button type="button" className="soft" onClick={close}>Cancelar</button><button className="primary">Guardar cuenta</button></div>
  </form>
 </dialog>
}
