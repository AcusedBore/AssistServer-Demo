import test from 'node:test'
import assert from 'node:assert/strict'
import {rate,account,pay,netFee,skipped,toggleSkip} from '../src/fees.ts'

test('un mes se puede dejar sin cobro y volver a cobrar',()=>{
 const off=toggleSkip({SinCobro:'2027-01'},'2026-12')
 assert.equal(off,'2026-12,2027-01')
 assert.equal(skipped({SinCobro:off},'2026-12'),true)
 assert.equal(skipped({SinCobro:off},'2026-11'),false)
 assert.equal(toggleSkip({SinCobro:off},'2026-12'),'2027-01')
 assert.equal(skipped({},'2026-12'),false)
})

test('la beca descuenta de la mensualidad',()=>{
 assert.equal(netFee({Mensualidad:'1200',BecaDescuento:'50'}),'600')
 assert.equal(netFee({Mensualidad:'950',BecaDescuento:'33'}),'636.5')
 assert.equal(netFee({Mensualidad:'1200',BecaDescuento:'100'}),'0')
 assert.equal(netFee({Mensualidad:'1200'}),'1200')
 assert.equal(netFee({BecaDescuento:'50'}),undefined)
})
const month='2026-12'
const abono=(amount,date,partial=true)=>({id:'a',month,date,amount,method:'Efectivo',rate:rate(month,date),partial})

test('recargo según la fecha de pago',()=>{
 assert.deepEqual(['2026-11-30','2026-12-05','2026-12-06','2026-12-11','2026-12-16','2027-01-02'].map(d=>rate(month,d)),[0,0,20,30,50,50])
})
test('lo abonado a tiempo no genera recargo después',()=>{
 const x=account('1000',month,'2026-12-12',[abono(40000,'2026-12-03')])
 assert.deepEqual([x.status,x.paid,x.due],['Abonada',40000,78000]) // faltan 600 + 30 %
})
test('abonar exactamente lo que falta liquida el mes',()=>{
 const first=abono(50000,'2026-12-08')
 const due=account('1000',month,'2026-12-08',[first]).due
 const last=pay('a',month,'2026-12-08','Efectivo','1000',[first],due)
 assert.equal(last.partial,false)
 assert.deepEqual([account('1000',month,'2026-12-20',[first,last]).status,account('1000',month,'2026-12-20',[first,last]).due],['Pagada',0])
})
test('no se abona de más, ni cero, ni sin cuota',()=>{
 for(const amount of [0,-1,100001,1.5,NaN])assert.equal(pay('a',month,'2026-12-01','Efectivo','1000',[],amount),null)
 assert.equal(pay('a',month,'2026-12-01','Efectivo','',[],100),null)
})
test('los pagos anteriores siguen contando como liquidados aunque suba la cuota',()=>{
 const old={id:'a',month,date:'2026-12-02',amount:80000,method:'Efectivo',rate:0}
 assert.equal(account('950',month,'2026-12-25',[old]).status,'Pagada')
})
test('exenta y sin cuota no deben nada',()=>{
 assert.deepEqual([account('0',month,'2026-12-25',[]).status,account(undefined,month,'2026-12-25',[]).status],['Exenta','Sin cuota'])
 assert.equal(account('',month,'2026-12-25',[]).due,0)
})
