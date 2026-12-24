import test from 'node:test'
import assert from 'node:assert/strict'
import {results,valid,agenda} from '../src/sports/model.ts'
test('notas pendientes, cero y máximos variables',()=>{
 const row={id:'1',score:'0',max:'360'}
 const a={day:'2026-12-25',time:'10:00',kind:'Control',rows:[row,{...row,score:''}]}
 const b={...a,day:'2027-01-01',kind:'Competencia',rows:[{...row,score:'540',max:'720'}]}
 assert.deepEqual(results([b,a]).map(r=>r.pct),[0,75])
 assert.equal(valid({...row,score:'361'}),false)
 assert.equal(valid({...row,max:'0'}),false)
 assert.deepEqual(agenda([b,a],new Date(2026,11,25)).map(e=>e.days),[0,7])
})
