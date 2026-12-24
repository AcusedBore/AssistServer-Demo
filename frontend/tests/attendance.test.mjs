import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize, offset, change, dateKey } from '../src/attendance.ts'

test('dos turnos y dos campos cuentan una sola persona en el día', () => {
  const first = { archerId: '1', field: 'ARCUM', shift: 'mañana' }
  assert.deepEqual(summarize([first, {...first, field:'UAT', shift:'tarde'}]),
    { total: 1, ARCUM: 1, UAT: 1 })
  assert.deepEqual(summarize([first, {...first, shift:'tarde'}, {...first, archerId:'2'}]),
    { total: 2, ARCUM: 2, UAT: 0 })
})
test('día vacío', () => assert.deepEqual(summarize([]), {total:0, ARCUM:0, UAT:0}))
test('periodos entre años', () => {
  assert.equal(offset(new Date(2027,0,1),-1).getTime(), new Date(2026,11,31).getTime())
})

test('cambiar campo y desmarcar conserva el otro turno',()=>{
 const a={archerId:'a',field:'ARCUM',shift:'mañana'}
 const b={...a,shift:'tarde'}
 const c={...a,field:'UAT'}
 const rows=change(change([b],a,true),c,true)
 assert.deepEqual(rows,[b,c])
 assert.deepEqual(change(rows,c,false),[b])
 assert.equal(dateKey(new Date(2027,0,1)),'2027-01-01')
})
