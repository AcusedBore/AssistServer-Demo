import test from 'node:test'
import assert from 'node:assert/strict'
import {cartTotals,checkout,openAccount,pay,cancelAccount,balance,statusOf,setCost,costAt,monthReport} from '../src/shop.ts'
import {totals,voidSale} from '../src/stock.ts'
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
test('apagar la tienda apaga también lo que vive dentro',()=>{
 assert.equal(enabled(['tienda'],'carrito'),false)
 assert.equal(enabled(['carrito'],'tienda'),true)
 assert.equal(enabled([],'reporte'),true)
})
