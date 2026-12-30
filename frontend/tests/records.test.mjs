import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,prepare,storeKey,records,base,rights,canVisitPage,setExtra} from '../src/records.ts'
function init(){
 const values=new Map()
 const db={get length(){return values.size},key:i=>[...values.keys()][i],getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
 db.setItem(storeKey('archers'),'[{"id":"a"},{"id":"b"}]')
 db.setItem(storeKey('coaches'),'[{"id":"c"}]')
 db.setItem(storeKey('meets'),JSON.stringify([{id:'m',kind:'Control',coach:'c',rows:[{id:'a',score:'45'},{id:'b',score:'23'}]}]))
 for(const v of [1,2])db.setItem(base+'attendance.v'+v+'.2026-12-20','[{"archerId":"a"},{"archerId":"b"}]')
 return db
}

test('entrenador puede consultar arqueros, eventos y cumpleaños sin permisos de edición ni cobranza',()=>{
 for(const page of ['arqueros','calendario','cumpleanos','asistencia','controles','competencias','evaluaciones'])assert.equal(canVisitPage('Entrenador',page),true,page)
 for(const page of ['importar','usuarios','mensualidades','familias','configuracion','entrenadores'])assert.equal(canVisitPage('Entrenador',page),false,page)
 assert.equal(rights('Entrenador').toggle,false)
 assert.equal(rights('Entrenador').remove,false)
 assert.equal(rights('Entrenador').billing,false)
 assert.equal(canVisitPage('Administrador','arqueros'),true)
})
test('desactivación reversible y permisos',()=>{
 const db=init()
 const toggle=r=>apply(db,'archers','a',true,r,prepare(db,'archers','a',true))
 assert.throws(()=>toggle('Entrenador'))
 toggle('Administrador')
 assert.equal(records('archers',db)[0].inactive,true)
 toggle('Dueño')
 assert.equal(records('archers',db)[0].inactive,false)
 assert.equal(records('meets',db)[0].rows.length,2)
})
test('eliminación limitada al historial individual',()=>{
 const db=init(),plan=prepare(db,'archers','a',false)
 assert.throws(()=>apply(db,'archers','a',false,'Administrador',plan))
 apply(db,'archers','a',false,'Superadministrador',plan)
 assert.deepEqual(records('meets',db)[0].rows,[{id:'b',score:'23'}])
 for(const v of [1,2])assert.equal(db.getItem(base+'attendance.v'+v+'.2026-12-20'),'[{"archerId":"b"}]')
})
test('quitar entrenador conserva puntajes y bloquea confirmación obsoleta',()=>{
 const db=init(),plan=prepare(db,'meets','m',false)
 apply(db,'coaches','c',false,'Dueño',prepare(db,'coaches','c',false))
 assert.equal(records('meets',db)[0].coach,'')
 assert.equal(records('meets',db)[0].rows.length,2)
 assert.throws(()=>apply(db,'meets','m',false,'Dueño',plan))
})

test('el administrador cobra pero no ve los resúmenes de dinero',()=>{
 assert.equal(rights('Administrador').billing,true)
 assert.equal(rights('Administrador').finance,false)
 assert.equal(rights('Dueño').finance,true)
 assert.equal(rights('Superadministrador').finance,true)
 assert.equal(rights('Entrenador').finance,false)
})

test('Tienda solo entra a la tienda y no edita nada más',()=>{
 setExtra([])
 assert.equal(canVisitPage('Tienda','tienda'),true)
 for(const page of ['inicio','arqueros','asistencia','mensualidades','productos','inventario','usuarios','configuracion','calendario',''])assert.equal(canVisitPage('Tienda',page),false,page)
 const r=rights('Tienda')
 for(const key of ['billing','finance','remove','toggle','archers','events','credit'])assert.equal(r[key],false,key)
})
test('los permisos especiales suman al perfil sin cambiar lo demás',()=>{
 setExtra(['arqueros','eventos','vender'])
 assert.equal(rights('Entrenador').archers,true)
 assert.equal(rights('Entrenador').events,true)
 for(const key of ['billing','finance','remove','toggle','credit'])assert.equal(rights('Entrenador')[key],false,key)
 assert.equal(canVisitPage('Entrenador','tienda'),true)
 assert.equal(canVisitPage('Entrenador','mensualidades'),false)
 setExtra(['mensualidades','inventario','cuentas'])
 assert.equal(rights('Entrenador').billing,true)
 assert.equal(rights('Entrenador').credit,true)
 for(const page of ['mensualidades','familias','productos','inventario','tienda'])assert.equal(canVisitPage('Entrenador',page),true,page)
 assert.equal(canVisitPage('Entrenador','configuracion'),false)
 setExtra(['finanzas'])
 assert.equal(rights('Administrador').finance,true)
 assert.equal(rights('Administrador').remove,false)
 setExtra([])
 assert.equal(rights('Entrenador').archers,false)
})
