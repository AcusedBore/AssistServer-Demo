import test from 'node:test'
import assert from 'node:assert/strict'
import {seed,purge} from '../src/demoData.ts'

function storage(){
 const map=new Map()
 return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
  setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}
}
const archers=Array.from({length:12},(_,i)=>({id:'a'+i,info:{Mensualidad:'800'},kits:[{mode:'Barebow'}]}))

test('llena las secciones vacías sin pisar lo capturado y se puede limpiar',()=>{
 const db=storage(),base='assistserver.uno.'
 db.setItem(base+'coaches.v1','[]')
 db.setItem('assistserver.real.coaches.v1','[]')
 seed(base,archers,db)
 assert.equal(db.getItem(base+'coaches.v1'),'[]')
 assert.ok(JSON.parse(db.getItem(base+'payments.v1')).length>10)
 for(const event of JSON.parse(db.getItem(base+'meets.v1')))
  for(const r of event.rows)assert.ok(r.score===''||(Number(r.score)>=0&&Number(r.score)<=Number(r.max)))
 purge(['uno'],db)
 assert.ok(db.getItem(base+'meets.v1'))
 purge([],db)
 assert.equal(db.length,1)
})
