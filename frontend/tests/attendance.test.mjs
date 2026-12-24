import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize, change, daily, dateKey} from '../src/attendance.ts'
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
