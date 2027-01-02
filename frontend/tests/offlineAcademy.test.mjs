import test from 'node:test'
import assert from 'node:assert/strict'
import {captures,forAcademy,kitFor} from '../src/offline/academy.ts'
import {replace} from '../src/offline/ops.ts'
import {flush} from '../src/offline/sync.ts'

const mark=(extra={})=>({kind:'attendance',id:'o1',academy:'A',day:'2026-12-28',archerId:'a',field:'UAT',present:true,seen:null,...extra})
const me=(role,academy={id:'A',name:'Uno'})=>({id:'u',name:'n',role,academy})

test('el superadministrador también captura, pero solo dentro de una academia',()=>{
 assert.equal(captures(me('superadmin')),true)
 assert.equal(captures(me('superadmin',null)),false)
 assert.equal(captures(me('owner')),true)
 assert.equal(captures(me('viewer')),false)
 assert.equal(captures(me('seller')),false)
})
test('solo se suben las capturas de la academia en la que se está',()=>{
 const ops=[mark(),mark({id:'o2',academy:'B'}),mark({id:'o3',academy:undefined})]
 // Las anotadas antes de este cambio no traen academia: son de la propia.
 assert.deepEqual(forAcademy(ops,'A').map(o=>o.id),['o1','o3'])
 assert.deepEqual(forAcademy(ops,'B').map(o=>o.id),['o2','o3'])
 assert.deepEqual(forAcademy(ops,undefined),[])
})
test('una captura de una academia no sustituye la de otra',()=>{
 assert.equal(replace([mark()],mark({id:'o2',academy:'B'})).length,2)
 assert.equal(replace([mark()],mark({id:'o2'})).length,1)
})
test('la lista de arqueros de otra academia no se usa',()=>{
 const kit={academy:'A',archers:[],places:[],meets:[]}
 assert.equal(kitFor(kit,me('superadmin')),kit)
 assert.equal(kitFor(kit,me('superadmin',{id:'B',name:'Dos'})),null)
 const old={archers:[],places:[],meets:[]}
 assert.equal(kitFor(old,me('owner')),old)
 assert.equal(kitFor(old,me('superadmin')),null)
})
test('si el servidor ya está en otra academia, todo se queda pendiente sin marcarse como conflicto',async()=>{
 const moved=async()=>{throw Object.assign(Error('otra academia'),{status:412})}
 const out=await flush([mark(),mark({id:'o2',archerId:'b'})],{read:moved,write:moved,info:moved})
 assert.deepEqual([out.left.length,out.conflicts.length,out.sent,out.offline,out.expired],[2,0,0,false,false])
})
