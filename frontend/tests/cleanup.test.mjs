import test from 'node:test'
import assert from 'node:assert/strict'
import {clean,setAside} from '../src/cleanup.ts'

function storage(entries){
 const map=new Map(Object.entries(entries))
 return {map,get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
  setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}
}
const a='assistserver.uno.',b='assistserver.dos.'

test('al abrir se borran las copias de la base y lo de prueba, nunca lo que no se ha subido',()=>{
 const db=storage({
  [a+'synced.v1']:'["payments.v1","meets.v1"]',[a+'payments.v1']:'[1]',[a+'meets.v1']:'[2]',
  [a+'coaches.v1']:'[{"id":"solo aquí"}]',[a+'local.events.v1']:'[3]',[a+'archers.v1']:'[4]',
  [b+'demo.v1']:'1',[b+'payments.v1']:'[5]',[b+'meets.v1']:'[6]',otra:'x'
 })
 clean(db)
 assert.deepEqual([...db.map.keys()].sort(),[a+'archers.v1',a+'coaches.v1',a+'local.events.v1','otra'].sort())
 clean(db)
 assert.equal(db.map.size,4)
})

test('lo nunca subido se aparta antes de quitar el original',()=>{
 const db=storage({[a+'payments.v1']:'[1]',[a+'attendance.v1.2026-12-20']:'[2]',[a+'archers.v1']:'[3]',
  [a+'local.meets.v1']:'[{"id":"1"}]',[a+'meets.v1']:'[{"id":"2"}]',[b+'payments.v1']:'[9]'})
 setAside(db,a)
 assert.equal(db.getItem(a+'local.payments.v1'),'[1]')
 assert.equal(db.getItem(a+'local.attendance.v1.2026-12-20'),'[2]')
 assert.equal(db.getItem(a+'local.meets.v1'),'[{"id":"1"},{"id":"2"}]')
 assert.equal(db.getItem(a+'payments.v1'),null)
 assert.equal(db.getItem(a+'archers.v1'),'[3]')
 assert.equal(db.getItem(b+'payments.v1'),'[9]')
})
