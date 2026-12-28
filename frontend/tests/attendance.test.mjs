import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize, change, daily, dateKey, tally, recordedDays} from '../src/attendance.ts'
const a={archerId:'a',field:'ARCUM'}
const b={archerId:'b',field:'UAT'}
test('solo una marca diaria y un campo por persona',()=>{
 const rows=change([a,b],{...a,field:'UAT'},true)
 assert.deepEqual(summarize(rows),{total:2,ARCUM:0,UAT:2})
 assert.deepEqual(change(rows,a,false),[b])
})
test('combina listas anteriores y respeta el último campo marcado',()=>{
 assert.deepEqual(daily([{...a,shift:'mañana'},b,{...a,field:'UAT',shift:'tarde'}]),[{...a,field:'UAT'},b])
})
test('día vacío y fecha local',()=>{
 assert.equal(dateKey(new Date(2027,0,1)),'2027-01-01')
 assert.equal(summarize([]).total,0)
})
test('cuántos sí y cuántos no: los inactivos solo cuentan si asistieron',()=>{
 const list=[{id:'a'},{id:'b'},{id:'c',inactive:true},{id:'d',inactive:true}]
 const {yes,no,total}=tally(list,[a,{archerId:'c',field:'UAT'},{archerId:'borrado',field:'UAT'}])
 assert.deepEqual([yes.map(x=>x.id),no.map(x=>x.id),total],[['a','c'],['b'],3])
})

test('los días con asistencia salen una vez, del más reciente al más antiguo',()=>{
 const keys=['x.attendance.v1.2026-12-20','x.attendance.v2.2026-12-20','x.attendance.v2.2026-12-26','x.payments.v1','y.attendance.v2.2026-12-01']
 assert.deepEqual(recordedDays(keys,'x.'),['2026-12-26','2026-12-20'])
})
