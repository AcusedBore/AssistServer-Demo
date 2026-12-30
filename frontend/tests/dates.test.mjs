import test from 'node:test'
import assert from 'node:assert/strict'
import {parseDate,showDate,monthGrid} from '../src/dates.ts'

test('la fecha escrita se entiende como día/mes/año y rechaza las que no existen',()=>{
 assert.equal(parseDate('5/3/2026'),'2026-03-05')
 assert.equal(parseDate('29-02-2028'),'2028-02-29')
 assert.equal(parseDate('05032026'),'2026-03-05')
 assert.equal(parseDate('29/02/2026'),undefined)
 assert.equal(parseDate('3/2026'),undefined)
 assert.equal(showDate('2026-03-05'),'05/03/2026')
 assert.equal(showDate(''),'')
})
test('el calendario del mes empieza en lunes y trae todos sus días',()=>{
 const grid=monthGrid('2026-12')
 assert.equal(grid.indexOf('2026-12-01'),1)
 assert.equal(grid.filter(Boolean).length,31)
})
