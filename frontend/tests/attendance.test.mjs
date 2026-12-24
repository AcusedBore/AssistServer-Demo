import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize, offset } from '../src/attendance.ts'

test('dos turnos y dos campos cuentan una sola persona en el día', () => {
  const first = { archerId: 1, field: 'ARCUM', shift: 'mañana' }
  assert.deepEqual(summarize([first, {...first, field:'UAT', shift:'tarde'}]),
    { total: 1, ARCUM: 1, UAT: 1 })
  assert.deepEqual(summarize([first, {...first, shift:'tarde'}, {...first, archerId:2}]),
    { total: 2, ARCUM: 2, UAT: 0 })
})
test('día vacío', () => assert.deepEqual(summarize([]), {total:0, ARCUM:0, UAT:0}))
test('periodos entre años', () => {
  assert.equal(offset(new Date(2027,0,1),-1).getTime(), new Date(2026,11,31).getTime())
})
