import test from 'node:test'
import assert from 'node:assert/strict'
import {medicalInfo,medicalKeys as k,medicalPrivacyReady,setMedicalPrivacyReady} from '../src/medical.ts'

test('la captura médica requiere confirmación de privacidad de la API',()=>{
 assert.equal(medicalPrivacyReady(),false)
 setMedicalPrivacyReady(true)
 assert.equal(medicalPrivacyReady(),true)
 setMedicalPrivacyReady(false)
 assert.equal(medicalPrivacyReady(),false)
})

test('los campos médicos son opcionales y no afirman ausencia de alergias o seguro por omisión',()=>{
 const info={Nombre:'Persona ficticia',Mensualidad:'1200',Familia:'Prueba'}
 assert.deepEqual(medicalInfo(info),info)
 assert.equal(medicalInfo(info)[k.blood],undefined)
 assert.equal(medicalInfo(info)[k.insured],undefined)
})
test('conserva pólizas alfanuméricas y ceros iniciales sin alterar otros datos de la ficha',()=>{
 const info={Nombre:'Persona ficticia',[k.blood]:'O+',[k.allergies]:'  Dato ficticio  ',[k.insured]:'Sí',[k.company]:'Compañía de prueba',[k.policy]:'000-ABC-42',[k.expires]:'2027-12-31'}
 const original=JSON.stringify(info),saved=medicalInfo(info)
 assert.equal(saved[k.policy],'000-ABC-42')
 assert.equal(saved[k.allergies],'Dato ficticio')
 assert.equal(saved.Nombre,info.Nombre)
 assert.deepEqual(JSON.parse(JSON.stringify(saved)),saved)
 assert.equal(JSON.stringify(info),original)
})
test('al indicar No se quitan solo los datos del seguro y se conservan los médicos',()=>{
 const saved=medicalInfo({[k.insured]:'No',[k.company]:'Anterior',[k.policy]:'0001',[k.expires]:'2027-12-31',[k.conditions]:'Dato ficticio',Celular:'0000000000'})
 assert.equal(saved[k.company],undefined)
 assert.equal(saved[k.policy],undefined)
 assert.equal(saved[k.expires],undefined)
 assert.equal(saved[k.conditions],'Dato ficticio')
 assert.equal(saved.Celular,'0000000000')
})
test('rechaza opciones inválidas y textos demasiado largos',()=>{
 assert.throws(()=>medicalInfo({[k.blood]:'X+'}))
 assert.throws(()=>medicalInfo({[k.insured]:'Tal vez'}))
 assert.throws(()=>medicalInfo({[k.expires]:'mañana'}))
 assert.throws(()=>medicalInfo({[k.allergies]:'x'.repeat(1001)}))
})
