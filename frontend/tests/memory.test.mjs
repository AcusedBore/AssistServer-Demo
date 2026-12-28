import test from 'node:test'
import assert from 'node:assert/strict'
import {store} from '../src/memory.ts'

test('guarda en memoria con la misma forma que el almacenamiento del navegador',()=>{
 store.clear()
 store.setItem('a','1');store.setItem('b','2')
 assert.deepEqual([store.getItem('a'),store.getItem('no'),store.length,store.key(1),store.key(9)],['1',null,2,'b',null])
 store.removeItem('a')
 assert.equal(store.length,1)
 store.clear()
 assert.equal(store.length,0)
})
