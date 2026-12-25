import test from 'node:test'
import assert from 'node:assert/strict'
import writeXlsxFile from 'write-excel-file/node'
import {readFile,parseDate,parseMoney,propose,convertAll,ImportError} from '../src/importer.js'
import {newKey} from '../src/crypto.js'
import {Store} from '../src/store.js'
import {appFor} from '../src/api.js'
import {memory} from './support.js'

const messy=['Lista de alumnos 2026;;;;;;',
 'Alumno;F. Nac;Sexo;Contacto;Cuota;Talla;Tipo de arco',
 'María José Pérez López;10/05/2012;M;maria@ejemplo.test;$1,200.00;CH;compuesto',
 'Luis Ramírez;3-ene-09;H;luis@ejemplo.test;950;M;recurvo',
 'Sin Fecha;31/02/2010;H;x@ejemplo.test;gratis;G;barebow',
 'María José Pérez López;2012-05-10;M;maria@ejemplo.test;1200;CH;compuesto'].join('\r\n')

test('fechas e importes',()=>{
 assert.equal(parseDate('10/05/2012'),'2012-05-10')
 assert.equal(parseDate('41039'),'2012-05-10')
 assert.equal(parseDate('31/02/2010'),null)
 assert.equal(parseDate('2099-01-01'),null)
 assert.equal(parseMoney('$1,200.50 MXN'),'1200.5')
 assert.equal(parseMoney('1200,50'),'1200.5')
 assert.equal(parseMoney('gratis'),null)
})

test('detecta columnas en un CSV desordenado',async()=>{
 const [sheet]=await readFile(Buffer.from(messy,'latin1'),'alumnos.csv')
 assert.deepEqual(sheet.mapping,['nombreCompleto','Nacimiento','Género','Correo','Mensualidad','extra','Modalidad'])
 const [a,b,c]=convertAll(sheet.headers,sheet.rows,sheet.mapping)
 assert.deepEqual([a.data.info.Nombre,a.data.info.Apellidos,a.data.info.Nacimiento,a.data.info.Género,a.data.info.Mensualidad,a.data.info['Extra · Talla']],
  ['María José','Pérez López','2012-05-10','Femenino','1200','CH'])
 assert.equal((a.data.kits[0] as any).mode,'Compuesto')
 assert.equal(b.data.info.Nacimiento,'2009-01-03')
 assert.equal(b.data.info.Género,'Masculino')
 assert.equal(c.errors.length,2)
})

test('encabezados desconocidos se deducen por su contenido',()=>{
 const rows=[['a@b.test','833 123 4567','01/02/2010','azul'],['c@d.test','8331234568','05/06/2011','rojo']]
 assert.deepEqual(propose(['x','y','z','w'],rows),['Correo','Celular','Nacimiento','extra'])
})

test('lee un Excel y rechaza otros formatos',async()=>{
 const text=(value:string)=>({value})
 const file=await writeXlsxFile([[text('Nombre'),text('Apellidos'),text('Fecha de nacimiento')],
  [text('Ana'),text('Soto'),{value:new Date(Date.UTC(2010,4,10)),type:Date,format:'dd/mm/yyyy'}]]).toBuffer()
 const [sheet]=await readFile(file,'a.xlsx')
 assert.deepEqual(sheet.rows,[['Ana','Soto','2010-05-10']])
 await assert.rejects(readFile(Buffer.from('no es excel'),'a.xlsx'),ImportError)
 await assert.rejects(readFile(Buffer.from('a'),'a.xls'),ImportError)
})

test('importación por la API',async t=>{
 const {db}=await memory()
 const store=new Store(db,newKey())
 await store.addAccount(null,'superadmin','Raíz','root@prueba.test','clave de prueba')
 const origin='http://localhost:5173'
 const app=await appFor(store,{origin,secureCookie:false,loginLimit:50})
 await app.listen(0,'127.0.0.1')
 const base=await app.getUrl()
 t.after(()=>app.close())
 const call=async(path:string,cookie:string,body:BodyInit,type='application/json')=>{
  const r=await fetch(base+'/api/'+path,{method:'POST',body,headers:{'Content-Type':type,Origin:origin,Cookie:cookie}})
  return {status:r.status,body:await r.json().catch(()=>null) as any,set:r.headers.get('set-cookie')}
 }
 const login=async(email:string)=>(await call('login','',JSON.stringify({email,password:'clave de prueba'}))).set!.split(';')[0]
 const root=await login('root@prueba.test')
 const academy=(await call('academies',root,JSON.stringify({name:'Uno'}))).body.id
 await call('context',root,JSON.stringify({academyId:academy}))
 for(const role of ['admin','coach'])await call('users',root,JSON.stringify({name:role,email:role+'@prueba.test',password:'clave de prueba',role}))
 const admin=await login('admin@prueba.test'),coach=await login('coach@prueba.test')

 const read=await call('import/read?name=alumnos.csv',admin,messy,'application/octet-stream')
 assert.equal(read.status,200)
 const {headers,rows,mapping}=read.body.sheets[0]
 const payload=JSON.stringify({headers,rows,mapping})
 assert.equal((await call('import/read?name=a.csv',coach,messy,'application/octet-stream')).status,403)
 assert.equal((await call('import/commit',coach,payload)).status,403)
 const check=(await call('import/check',admin,payload)).body
 assert.deepEqual(check.items.map((i:any)=>[i.errors.length>0,i.duplicate]),[[false,null],[false,null],[true,null],[false,'archivo']])
 assert.deepEqual((await call('import/commit',admin,payload)).body,{created:2,duplicates:1,errors:1})
 assert.deepEqual((await call('import/commit',admin,payload)).body,{created:0,duplicates:3,errors:1})
 assert.equal((await call('import/check',admin,payload)).body.items[0].duplicate,'base')
 assert.equal((await call('import/check',admin,JSON.stringify({headers,rows,mapping:['inventado']}))).status,400)
 // Más de un bloque de guardado.
 const many=JSON.stringify({headers:['Nombre','Apellidos'],rows:Array.from({length:1100},(_,i)=>['Arquero'+i,'Masivo']),mapping:['Nombre','Apellidos']})
 assert.deepEqual((await call('import/commit',admin,many)).body,{created:1100,duplicates:0,errors:0})
})

const columns=(data:Record<string,string[]>)=>{
 const headers=Object.keys(data)
 return propose(headers,data[headers[0]].map((_,i)=>headers.map(h=>data[h][i])))
}

test('reconoce por el contenido nombres, sexo, cuota y familia',()=>{
 assert.deepEqual(columns({
  'Integrante':['Ana Sofía Ruiz','Pedro de la Garza','Lía Moreno Paz','Juan Ek Canul','Noemí'],
  'Sx':['M','H','M','H','M'],
  'Lo que cubre':['700','700','gratis','750','700'],
  'Casa':['Los Ruiz','Familia Garza','Los Moreno','Los Ek','Familia Paz']
 }),['nombreCompleto','Género','Mensualidad','Familia'])
})

test('no adivina cuando el contenido es ambiguo',()=>{
 assert.deepEqual(columns({
  'Talla':['M','M','M','M','M'],
  'Ciudad':['Ciudad Madero','Ciudad Madero','Tampico Alto','Ciudad Madero','Ciudad Madero'],
  'Dorsal':['201','317','422','538','643'],
  'Año de ingreso':['2021','2022','2021','2023','2022'],
  'Tutor':['Laura Peña','Mario Cruz','Sara Díaz','Raúl Gil','Eva Luna'],
  'Cel tutor':['833 000 0001','833 000 0002','833 000 0003','833 000 0004','833 000 0005']
 }),['extra','extra','extra','extra','extra','extra'])
 // Con columnas de nombre ya reconocidas, otra con nombres no se toma como el arquero.
 assert.deepEqual(columns({'Nombre':['Ana','Leo'],'Apellidos':['Ruiz','Paz'],'Profesor':['Carlos Ibarra','Daniela Rocha']}),['Nombre','Apellidos','extra'])
})
