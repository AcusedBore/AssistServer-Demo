import test from 'node:test'
import assert from 'node:assert/strict'
import {rate,account,pay,netFee,skipped,toggleSkip,monthAmount,setMonthAmount,extraHours,extraAmount,setExtraHours,monthlyAccount,payMonth} from '../src/fees.ts'

test('el monto puesto a mano se cobra sin recargo y resta lo ya pagado',()=>{
 const info={Cuotas:setMonthAmount({},'2026-12','800')}
 assert.equal(monthAmount(info,'2026-12'),'800')
 assert.equal(monthAmount(info,'2026-11'),undefined)
 assert.equal(setMonthAmount(info,'2026-12'),'')
 const paid=[{id:'a',month:'2026-12',date:'2026-12-20',amount:30000,method:'Efectivo',rate:50}]
 const bill=account('1200','2026-12','2026-12-25',paid,'800')
 assert.deepEqual([bill.due,bill.status,bill.rate],[50000,'Abonada',0])
 assert.equal(account('1200','2026-12','2026-12-25',paid,'300').status,'Pagada')
 assert.equal(pay('a','2026-12','2026-12-25','Efectivo','1200',paid,50000,'800').partial,false)
})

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

test('horas extra por mes: guarda horas fraccionadas y conserva otros datos',()=>{
 const info=setExtraHours({Mensualidad:'1200',Cuotas:'2027-01:900'},month,1.5,175.5)
 const restored=JSON.parse(JSON.stringify(info))
 assert.deepEqual(extraHours(restored,month),{hours:1.5,price:175.5})
 assert.equal(extraAmount(extraHours(restored,month)),26325)
 assert.deepEqual(extraHours(restored,'2027-01'),{hours:0,price:0})
 assert.equal(restored.Cuotas,'2027-01:900')
 assert.equal(setExtraHours(restored,month,0,0).Mensualidad,'1200')
 assert.deepEqual(extraHours(setExtraHours(restored,month,0,0),month),{hours:0,price:0})
})

test('las horas extra no llevan recargo ni beca y no cambian la cuota de otro mes',()=>{
 const info=setExtraHours({Mensualidad:'1000',BecaDescuento:'50'},month,2,100)
 const bill=monthlyAccount(info,month,'2026-12-20',[])
 assert.deepEqual([bill.monthlyDue,bill.extraDue,bill.due],[75000,20000,95000])
 assert.equal(monthlyAccount(info,'2027-01','2027-01-03',[]).due,50000)
 const fixed={...info,Cuotas:setMonthAmount(info,month,'800')}
 assert.equal(monthlyAccount(fixed,month,'2026-12-20',[]).due,100000)
 for(const special of [{...info,BecaDescuento:'100'},{...info,SinCobro:month}]){
  assert.equal(monthlyAccount(special,month,'2026-12-20',[]).due,20000)
 }
})

test('abonar y liquidar cubren mensualidad primero y horas extra después',()=>{
 const info=setExtraHours({Mensualidad:'1000'},month,2,100)
 const first=payMonth('a',info,month,'2026-12-03','Efectivo',[],110000)
 assert.equal(first.length,2)
 assert.deepEqual(first.map(p=>[p.kind,p.amount,p.partial]),[[undefined,100000,false],['extra',10000,true]])
 const bill=monthlyAccount(info,month,'2026-12-20',first)
 assert.deepEqual([bill.paid,bill.due,bill.status],[110000,10000,'Abonada'])
 const last=payMonth('a',info,month,'2026-12-20','Transferencia',first,10000)
 assert.equal(last[0].kind,'extra')
 assert.equal(last[0].rate,0)
 assert.equal(monthlyAccount(info,month,'2026-12-20',[...first,...last]).status,'Pagada')
 for(const bad of [0,-1,10001,1.5,NaN])assert.equal(payMonth('a',info,month,'2026-12-20','Efectivo',first,bad),null)
})

test('agregar horas después de liquidar no altera pagos anteriores ni da el cargo por pagado',()=>{
 const old={id:'a',month,date:'2026-12-02',amount:100000,method:'Efectivo',rate:0}
 const info=setExtraHours({Mensualidad:'1000'},month,3,150)
 assert.equal(monthlyAccount(info,month,'2026-12-20',[old]).due,45000)
 const extra=payMonth('a',info,month,'2026-12-20','Efectivo',[old],45000)
 assert.equal(monthlyAccount(info,month,'2026-12-20',[old,...extra]).status,'Pagada')
 const increased=setExtraHours(info,month,4,150,45000)
 assert.equal(monthlyAccount(increased,month,'2026-12-20',[old,...extra]).due,15000)
 assert.equal(old.amount,100000)
 assert.throws(()=>setExtraHours(info,month,2,150,45000),/menor/)
 assert.throws(()=>setExtraHours(info,month,0,0,45000),/menor/)
})

test('rechaza horas y tarifas inválidas antes de guardar',()=>{
 for(const [hours,price] of [[-1,100],[NaN,100],[Infinity,100],[745,100],[1,-1],[1,NaN],[1,0],[1,1000001]])
  assert.throws(()=>setExtraHours({},month,hours,price))
 assert.throws(()=>setExtraHours({},'2026-13',1,100))
 assert.throws(()=>extraHours({'HorasExtra · 2026-12':'{}'},month))
})

test('la cuenta del mes junta beca, monto ajustado y meses sin cobro',()=>{
 const paid=[{id:'a',month:'2026-12',date:'2026-12-02',amount:20000,method:'Efectivo',rate:0,partial:true}]
 const half=monthlyAccount({Mensualidad:'1200',BecaDescuento:'50'},'2026-12','2026-12-03',paid)
 assert.deepEqual([half.paid,half.due,half.status,half.skip],[20000,40000,'Abonada',false])
 const fixed=monthlyAccount({Mensualidad:'1200',Cuotas:'2026-12:500'},'2026-12','2026-12-25',paid)
 assert.deepEqual([fixed.due,fixed.fixed],[30000,'500'])
 const off=monthlyAccount({Mensualidad:'1200',SinCobro:'2026-12'},'2026-12','2026-12-03',paid)
 assert.deepEqual([off.due,off.status,off.skip],[0,'No se cobra',true])
})
