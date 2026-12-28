import test from 'node:test'
import assert from 'node:assert/strict'
import {needs,freshness} from '../src/screens.ts'

test('cada pantalla pide solo lo suyo',()=>{
 assert.deepEqual(needs('mensualidades'),['archers','payments','settings'])
 assert.deepEqual(needs('usuarios'),['settings'])
 assert.ok(!needs('controles').includes('payments'))
 assert.ok(needs('vista').includes('payments')&&needs('vista').includes('grants'))
 assert.deepEqual(needs('resumen'),needs('inicio'))
 assert.deepEqual(needs(''),needs('inicio'))
})

test('lo recién cargado se reutiliza y luego caduca',()=>{
 let now=0
 const cache=freshness(60000,()=>now)
 assert.deepEqual(cache.stale(['a','b']),['a','b'])
 assert.equal(cache.seen(['a']),false)
 cache.mark(['a'])
 assert.deepEqual(cache.stale(['a','b']),['b'])
 assert.equal(cache.seen(['a']),true)
 now=60000
 assert.deepEqual(cache.stale(['a']),['a'])
 assert.equal(cache.seen(['a']),true)
})

test('después de subir capturas, lo cargado se vuelve a pedir sin vaciar la pantalla',()=>{
 const cache=freshness(60000,()=>0)
 cache.mark(['a'])
 cache.expire()
 assert.deepEqual([cache.stale(['a']),cache.seen(['a'])],[['a'],true])
})
