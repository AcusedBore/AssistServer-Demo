import test from 'node:test'
import assert from 'node:assert/strict'
import {results,valid,agenda,applyScores} from '../src/sports/model.ts'
test('notas pendientes, cero y máximos variables',()=>{
 const row={id:'1',score:'0',max:'360'}
 const a={day:'2026-12-25',time:'10:00',kind:'Control',rows:[row,{...row,score:''}]}
 const b={...a,day:'2027-01-01',kind:'Competencia',rows:[{...row,score:'540',max:'720'}]}
 assert.deepEqual(results([b,a]).map(r=>r.points),[0,540])
 assert.equal(valid({...row,score:'361'}),false)
 assert.equal(valid({...row,max:'0'}),false)
 assert.deepEqual(agenda([b,a],new Date(2026,11,25)).map(e=>e.days),[0,7])
})

test('captura solo cambia puntos y lugar sin alterar la convocatoria',()=>{
 const row={id:'a',mode:'Barebow',distance:'18 m',max:'360',score:'',place:''}
 const event={kind:'Control',site:'ARCUM',rows:[row]}
 const changes=new Map([['a',{score:'300',place:'2',distance:'70 m',max:'720'}],['b',row]])
 assert.deepEqual(applyScores(event,changes),{...event,rows:[{...row,score:'300'}]})
 assert.equal(applyScores({...event,kind:'Competencia'},changes).rows[0].place,'2')
})
