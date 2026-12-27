import test from 'node:test'
import assert from 'node:assert/strict'
import {billingType} from '../src/billingTypes.ts'

const month='2026-12'
test('distingue cuota normal, cero y ausencia de cuota',()=>{
 assert.equal(billingType({Mensualidad:'1200',Beca:'Sin beca'},month).id,'normal')
 assert.equal(billingType({Mensualidad:'0'},month).id,'exempt')
 for(const value of [undefined,'','no válido','-1'])assert.equal(billingType({Mensualidad:value},month).id,'missing')
})
test('cada beca conserva su grupo aunque la mensualidad esté exenta',()=>{
 const type=billingType({Mensualidad:'1200',Beca:'Medallista',BecaDescuento:'100'},month)
 assert.equal(type.id,'grant:Medallista')
 assert.equal(type.exempt,true)
 assert.equal(billingType({Mensualidad:'1200',Beca:'Alto rendimiento con pago',BecaDescuento:'50'},month).exempt,false)
 assert.equal(billingType({Beca:'Beca anterior'},month).label,'Beca anterior')
})
test('la cuota ajustada del periodo determina la exención sin depender de pagos u horas extra',()=>{
 const info={Mensualidad:'1200',Cuotas:'2026-12:0','HorasExtra · 2026-12':'{"hours":2,"price":100}'}
 assert.equal(billingType(info,month).id,'exempt')
 assert.equal(billingType(info,'2027-01').id,'normal')
 assert.equal(billingType({Mensualidad:'1200',SinCobro:month},month).id,'normal')
})
