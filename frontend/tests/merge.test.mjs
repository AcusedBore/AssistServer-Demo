import test from 'node:test'
import assert from 'node:assert/strict'
import {merge} from '../src/merge.ts'

test('al subir lo de un equipo no se pierde ni se repite nada',()=>{
 const a={id:'x',month:'2026-12',amount:1},b={id:'y',month:'2026-12',amount:2}
 assert.deepEqual(merge('payments.v1',undefined,[a]),[a])
 assert.deepEqual(merge('payments.v1',[a],[a,b]),[a,b])
 assert.deepEqual(merge('attendance.v2.2026-12-26',[{archerId:'x',field:'UAT'}],[{archerId:'x',field:'ARCUM'},{archerId:'y',field:'UAT'}]),
  [{archerId:'x',field:'UAT'},{archerId:'y',field:'UAT'}])
 assert.deepEqual(merge('coaches.v1',[{id:'1',n:'base'}],[{id:'1',n:'viejo'},{id:'2'}]),[{id:'1',n:'base'},{id:'2'}])
})
test('en ajustes manda lo que ya está en la base',()=>{
 assert.deepEqual(merge('settings.v1',{address:'base'},{address:'local'}),{address:'base'})
 assert.deepEqual(merge('categories.v1',undefined,[{name:'A',min:0}]),[{name:'A',min:0}])
})
