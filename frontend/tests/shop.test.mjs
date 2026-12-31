import test from 'node:test'
import assert from 'node:assert/strict'
import {cartTotals,checkout,openAccount,pay,cancelAccount,balance,statusOf,setCost,costAt,monthReport,shopReport,changeFor,tickets} from '../src/shop.ts'
import {totals,voidSale,saveItem,byCategory,sell,setActive,available} from '../src/stock.ts'
import {enabled} from '../src/features.ts'

const item=(id,price,quantity)=>({id,code:'PR-'+id,name:'Cosa '+id,category:'',quantity,price,history:[],extra:[]})
const stock={next:3,items:[item('a',10000,5),item('b',5000,5)]}
const cart=[{product:'a',quantity:2},{product:'b',quantity:1}]
const order={ticket:'t1',lines:cart,discount:{kind:'percent',value:10},method:'Efectivo',time:'10:00'}
const person={id:'c1',name:'Ana',phone:'55',note:'',due:'2027-01-15',next:'2027-01-01',lines:cart,discount:{kind:'none',value:0},today:'2026-12-29',time:'10:00'}

test('el carrito calcula subtotal, descuento y total y reparte el descuento sin perder centavos',()=>{
 const sum=cartTotals(stock,cart,{kind:'percent',value:10})
 assert.deepEqual([sum.subtotal,sum.discount,sum.total],[25000,2500,22500])
 assert.equal(sum.lines.reduce((n,l)=>n+l.discount,0),2500)
 const odd=cartTotals(stock,cart,{kind:'amount',value:100})
 assert.equal(odd.lines.reduce((n,l)=>n+l.discount,0),100)
 assert.equal(cartTotals(stock,cart,{kind:'amount',value:999999}).total,0)
 assert.throws(()=>cartTotals(stock,[{product:'a',quantity:6}],{kind:'none',value:0}))
 assert.throws(()=>cartTotals(stock,[],{kind:'none',value:0}))
 assert.throws(()=>cartTotals(stock,cart,{kind:'percent',value:101}))
})
test('cobrar el carrito descuenta existencia y anota una venta por producto',()=>{
 const done=checkout(stock,[],order)
 assert.deepEqual(done.stock.items.map(x=>x.quantity),[3,4])
 assert.equal(done.sales.length,2)
 assert.equal(totals(done.sales).cents,22500)
 assert.equal(new Set(done.sales.map(s=>s.id)).size,2)
})
test('fiado anota la venta al momento; apartado hasta terminar de pagar',()=>{
 const owed=openAccount(stock,[],[],{...person,type:'fiado'})
 assert.equal(owed.sales.length,2)
 assert.equal(owed.sales[0].method,'A cuenta')
 assert.equal(balance(owed.accounts[0]),25000)
 assert.throws(()=>voidSale(owed.stock,owed.sales,owed.sales[0].id))
 const held=openAccount(stock,[],[],{...person,type:'apartado',first:{amount:5000,method:'Efectivo'}})
 assert.equal(held.sales.length,0)
 assert.deepEqual(held.stock.items.map(x=>x.quantity),[3,4])
 const part=pay([],held.accounts,'c1',{id:'p2',amount:10000,method:'Tarjeta',date:'2027-01-02',time:'11:00'},'2027-01-09')
 assert.equal(part.sales.length,0)
 assert.equal(part.accounts[0].next,'2027-01-09')
 const full=pay([],part.accounts,'c1',{id:'p3',amount:10000,method:'Efectivo',date:'2027-01-09',time:'11:00'},'')
 assert.equal(full.sales.length,2)
 assert.equal(statusOf(full.accounts[0],'2027-02-01'),'pagada')
 assert.throws(()=>pay([],part.accounts,'c1',{id:'p4',amount:10001,method:'Efectivo',date:'2027-01-09',time:'11:00'},''))
})
test('vencida y cancelada',()=>{
 const owed=openAccount(stock,[],[],{...person,type:'fiado'})
 assert.equal(statusOf(owed.accounts[0],'2027-01-15'),'pendiente')
 assert.equal(statusOf(owed.accounts[0],'2027-01-16'),'vencida')
 const gone=cancelAccount(owed.stock,owed.sales,owed.accounts,'c1')
 assert.deepEqual(gone.stock.items.map(x=>x.quantity),[5,5])
 assert.ok(gone.sales.every(s=>s.voided))
 assert.equal(statusOf(gone.accounts[0],'2027-02-01'),'cancelada')
})
test('el costo vigente es el de la fecha de la venta',()=>{
 let costs=setCost({},'a',6000,'2026-12-01')
 costs=setCost(costs,'a',7000,'2027-01-01')
 assert.equal(costAt(costs,'a','2026-12-29'),6000)
 assert.equal(costAt(costs,'a','2027-01-01'),7000)
 assert.equal(costAt(costs,'a','2026-11-01'),undefined)
 assert.equal(setCost(costs,'a',7000,'2027-02-01').a.length,2)
})
test('el reporte del mes suma ventas, ganancia, abonos y quién debe',()=>{
 const owed=openAccount(stock,[],[],{...person,type:'fiado',first:{amount:5000,method:'Efectivo'}})
 const cash=checkout(stock,[],order)
 const report=monthReport('2026-12',{'2026-12-29':[...owed.sales,...cash.sales]},owed.accounts,setCost({},'a',6000,'2026-12-01'))
 assert.equal(report.sold,47500)
 assert.equal(report.discounts,2500)
 assert.equal(report.cost,24000)
 assert.equal(report.profit,38000-24000)
 assert.equal(report.withoutCost,9500)
 assert.equal(report.received,22500+5000)
 assert.equal(report.owing.length,1)
 assert.equal(report.products[0].name,'Cosa a')
})

test('el reporte diario separa ventas y abonos de días vecinos y mantiene el costo de la venta',()=>{
 const line={id:'s1',product:'a',code:'PR-a',name:'Cosa a',quantity:2,price:10000,discount:500,method:'Efectivo',time:'10:00'}
 const sales={'2026-12-29':[line,{...line,id:'anulada',voided:true}],
  '2026-12-30':[{...line,id:'s2',quantity:1,discount:0}],
  '2027-01-01':[{...line,id:'s3'}]}
 const payment=(date,amount)=>({id:date,date,time:'11:00',amount,method:'Transferencia'})
 const account={...person,type:'fiado',created:'2026-12-28',total:10000,payments:[payment('2026-12-29',2000),payment('2026-12-30',3000),payment('2027-01-01',1000)]}
 const cancelled={...account,id:'cancelada',cancelled:true,payments:[payment('2026-12-28',700),payment('2026-12-29',500)]}
 const accounts=[account,cancelled],costs=setCost(setCost({},'a',6000,'2026-12-01'),'a',7000,'2026-12-30')
 const before=JSON.stringify({sales,accounts,costs})
 const report=shopReport({kind:'day',value:'2026-12-29'},sales,accounts,costs)
 assert.deepEqual([report.sold,report.pieces,report.discounts,report.cost,report.profit,report.received],[19500,2,500,12000,7500,22000])
 assert.deepEqual(report.days.map(d=>d.day),['2026-12-29'])
 assert.equal(report.installments.Transferencia,2500)
 assert.equal(report.cancelled[0].paidInPeriod,500)
 assert.equal(balance(report.owing[0]),4000) // Las cuentas muestran el saldo actual, indicado en la pantalla y el PDF.
 const monthly=monthReport('2026-12',sales,accounts,costs)
 assert.equal(monthly.sold,29500)
 assert.equal(monthly.cost,19000)
 assert.equal(monthly.cancelled[0].paidInPeriod,1200)
 assert.equal(JSON.stringify({sales,accounts,costs}),before)
})

test('el reporte de un día sin ventas admite abonos y rechaza fechas inexistentes',()=>{
 const account={...person,type:'fiado',created:'2026-12-01',total:5000,payments:[{id:'p',date:'2026-12-31',time:'10:00',amount:2000,method:'Efectivo'}]}
 const report=shopReport({kind:'day',value:'2026-12-31'},{},[account],{})
 assert.equal(report.sold,0)
 assert.equal(report.received,2000)
 assert.deepEqual(report.days,[])
 assert.throws(()=>shopReport({kind:'day',value:'2026-02-30'},{},[],{}),/fecha válida/)
 assert.throws(()=>shopReport({kind:'month',value:'2026-13'},{},[],{}),/fecha válida/)
 assert.throws(()=>shopReport({kind:'day',value:''},{},[],{}),/fecha válida/)
 assert.equal(shopReport({kind:'day',value:'2028-02-29'},{},[],{}).sold,0)
})
test('apagar la tienda apaga también lo que vive dentro',()=>{
 assert.equal(enabled(['tienda'],'carrito'),false)
 assert.equal(enabled(['carrito'],'tienda'),true)
 assert.equal(enabled([],'reporte'),true)
})

test('un producto de la tienda necesita categoría; las cosas de la academia no',()=>{
 const draft={id:'x',name:'Coca',category:'  ',quantity:1,price:2500,extra:[]}
 assert.throws(()=>saveItem({next:1,items:[]},'PR',draft,'2026-12-29'),/categoría/)
 assert.equal(saveItem({next:1,items:[]},'AC',draft,'2026-12-29').items.length,1)
})
test('la tienda se agrupa por categoría en orden, con lo que no tiene al final',()=>{
 const items=[['b','Bebidas'],['s',''],['g','Galletas'],['a','Bebidas']].map(([name,category])=>({name,category}))
 assert.deepEqual(byCategory(items).map(([title,list])=>[title,list.map(x=>x.name)]),
  [['Bebidas',['a','b']],['Galletas',['g']],['Sin categoría',['s']]])
})

const product=(extra={})=>({id:'h',code:'PR-0009',name:'Tiro con hacha',category:'Servicios',quantity:0,price:18000,history:[],extra:[],...extra})

test('un producto sin existencia se vende siempre y su cantidad no se mueve',()=>{
 const stock={next:10,items:[product({unlimited:true})]}
 const sold=checkout(stock,[],{ticket:'t',lines:[{product:'h',quantity:3}],discount:{kind:'none',value:0},method:'Efectivo',time:'10:00'})
 assert.equal(sold.stock.items[0].quantity,0)
 assert.equal(voidSale(sold.stock,[{...sold.sales[0],account:undefined}],'t-0').stock.items[0].quantity,0)
 assert.equal(sell(stock,[],{id:'v',product:'h',quantity:2,method:'Efectivo',time:'10:00'}).stock.items[0].quantity,0)
 assert.equal(available(stock.items[0]),Infinity)
})
test('un producto inactivo no se vende y conserva sus datos al editarlo',()=>{
 const off=setActive({next:10,items:[product({quantity:4})]},'h',false)
 assert.equal(off.items[0].inactive,true)
 assert.throws(()=>cartTotals(off,[{product:'h',quantity:1}],{kind:'none',value:0}),/inactivo/)
 assert.throws(()=>sell(off,[],{id:'v',product:'h',quantity:1,method:'Efectivo',time:'10:00'}),/inactivo/)
 const edited=saveItem(off,'PR',{id:'h',name:'Hacha',category:'Servicios',quantity:4,price:18000,extra:[]},'2026-12-29')
 assert.equal(edited.items[0].inactive,true)
 assert.equal('inactive' in setActive(edited,'h',true).items[0],false)
})
test('el cambio es lo recibido menos el total y avisa si falta',()=>{
 assert.equal(changeFor(11600,20000),8400)
 assert.equal(changeFor(11600,undefined),0)
 assert.equal(changeFor(11600,10000),-1600)
})
test('los tickets juntan las líneas de una venta, con folio del día y cliente, del más nuevo al más viejo',()=>{
 const line=(id,ticket,extra={})=>({id,ticket,product:'h',code:'PR-0009',name:'Coca',quantity:1,price:2500,method:'Efectivo',time:'09:00',...extra})
 const days={
  '2026-12-28':[line('a-0','a'),line('a-1','a',{quantity:2,discount:500}),line('b-0','b',{account:'b',method:'A cuenta',time:'12:00'})],
  '2026-12-29':[line('c-0','c',{voided:true})],
  '2026-12-30':[line('d-0','d')]}
 const list=tickets(days,'2026-12-28','2026-12-29',[{id:'b',name:'Ana'}])
 assert.deepEqual(list.map(t=>[t.folio,t.client,t.total,t.voided]),[
  ['291226-1','Público en general',0,true],
  ['281226-2','Ana',2500,false],
  ['281226-1','Público en general',7000,false]])
 assert.equal(list[2].lines.length,2)
})
