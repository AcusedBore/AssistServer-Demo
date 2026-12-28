import test from 'node:test'
import assert from 'node:assert/strict'
import {visibleArcher} from '../src/archerView.js'
import {visibleDoc} from '../src/docs.js'

const archer={id:'prueba',inactive:false,info:{Nombre:'Ana',Apellidos:'Ficticia',Nacimiento:'2012-01-01',Celular:'0000000000',Perfil:'Regular','Padre · Nombre':'Tutor ficticio','Médico · Tipo de sangre':'O+','Médico · Alergias':'Dato ficticio','Seguro · Número de seguro o póliza':'000-ABC',Mensualidad:'1200',Inscripción:'300',Beca:'Exención',BecaDescuento:'100',Cuotas:'2026-12:1000',SinCobro:'2026-12','HorasExtra · 2026-12':'{"hours":2,"price":200}','Padre · Responsable de mensualidades':'Sí','Extra · Saldo':'9999',Familia:'Grupo económico'},kits:[{mode:'Barebow',data:{'Riser · Marca':'Ejemplo'},history:[]}],primary:0}

test('la API entrega información personal, deportiva y médica sin campos económicos ni extras desconocidos',()=>{
 const before=structuredClone(archer),result=visibleArcher('coach',archer)
 assert.equal(result.info.Nombre,'Ana')
 assert.equal(result.info['Padre · Nombre'],'Tutor ficticio')
 assert.equal(result.info['Médico · Alergias'],'Dato ficticio')
 assert.equal(result.info['Seguro · Número de seguro o póliza'],'000-ABC')
 assert.deepEqual(result.kits,archer.kits)
 for(const key of ['Mensualidad','Inscripción','Beca','BecaDescuento','Cuotas','SinCobro','HorasExtra · 2026-12','Familia','Padre · Responsable de mensualidades','Extra · Saldo'])assert.equal(key in result.info,false,key)
 assert.deepEqual(archer,before)
})

test('dueño, administrador y superadministrador conservan la ficha que les corresponde',()=>{
 for(const role of ['owner','admin','superadmin'] as const)assert.deepEqual(visibleArcher(role,archer),archer)
})

test('la configuración compartida con entrenador no incluye tarifas ni nuevos campos económicos',()=>{
 const value={name:'Academia ficticia',places:[{id:'campo'}],distances:['18 m'],monthlyFee:'1200',registrationFee:'300',newFinancialField:'999'}
 assert.deepEqual(visibleDoc('coach','settings.v1',value),{name:value.name,places:value.places,distances:value.distances})
 assert.deepEqual(visibleDoc('owner','settings.v1',value),value)
})
