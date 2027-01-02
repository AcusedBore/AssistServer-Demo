import test from 'node:test'
import assert from 'node:assert/strict'
import {newKey} from '../src/crypto.js'
import {Store} from '../src/store.js'
import {appFor} from '../src/api.js'
import {memory} from './support.js'

const origin='http://localhost:5173'
const secret='clave de prueba muy larga'
// Mantener al arquero de prueba en Sub 15 aunque cambie el año deportivo.
const birth=`${new Date().getFullYear()-14}-05-10`
const archer=(Nombre:string)=>({info:{Nombre,Apellidos:'Zzyzx',Nacimiento:birth,Celular:'8331234567',Mensualidad:'1200'},kits:[{mode:'Barebow'}],primary:0})

test('API',async t=>{
 const {db,asAdmin,asServer}=await memory()
 const store=new Store(db,newKey())
 await store.addAccount(null,'superadmin','Raíz','root@prueba.test',secret)
 const app=await appFor(store,{origin,secureCookie:false,loginLimit:12})
 await app.listen(0,'127.0.0.1')
 const base=await app.getUrl()
 t.after(()=>app.close())

 async function call(method:string,path:string,cookie?:string,body?:unknown,from=origin){
  const response=await fetch(base+'/api/'+path,{method,body:body===undefined?undefined:JSON.stringify(body),
   headers:{'Content-Type':'application/json',Origin:from,...cookie?{Cookie:cookie}:{}}})
  return {status:response.status,body:await response.json().catch(()=>null) as any,set:response.headers.get('set-cookie')}
 }
 async function login(email:string){
  const r=await call('POST','login',undefined,{email,password:secret})
  assert.equal(r.status,200)
  assert.match(r.set!,/HttpOnly/);assert.match(r.set!,/SameSite=Lax/)
  return r.set!.split(';')[0]
 }

 // Correo con mayúsculas y espacios: misma cuenta.
 const root=await login('  ROOT@Prueba.test ')
 assert.equal((await call('GET','archers',root)).status,409)
 const academies:string[]=[]
 for(const [i,n] of ['Academia Uno','Academia Dos'].entries()){
  const made=await call('POST','academies',root,{name:n})
  assert.equal(made.status,201)
  academies.push(made.body.id)
  await call('POST','context',root,{academyId:made.body.id})
  assert.equal((await call('POST','users',root,{name:'Dueño',email:`owner${i}@prueba.test`,password:secret,role:'owner'})).status,201)
 }
 const owner=await login('owner0@prueba.test'),other=await login('owner1@prueba.test')
 for(const role of ['admin','coach'])
  assert.equal((await call('POST','users',owner,{name:role,email:role+'@prueba.test',password:secret,role})).status,201)
 const admin=await login('admin@prueba.test'),coach=await login('coach@prueba.test')
 const made=await call('POST','archers',admin,archer('Xiomara'))
 assert.equal(made.status,201)
 const id=made.body.id

 await t.test('las becas las configuran el dueño y el superadministrador',async()=>{
  const initial=(await call('GET','grants',owner)).body
  const next={version:initial.version,items:[...initial.items,{name:'Talento local',exempt:true,active:true}]}
  assert.equal((await call('PUT','grants',undefined,next)).status,401)
  for(const cookie of [admin,coach])assert.equal((await call('PUT','grants',cookie,next)).status,403)
  assert.equal((await call('GET','grants',coach)).status,403)
  assert.equal((await call('PUT','grants',owner,{...next,academyId:academies[1]})).status,400)
  const saved=await call('PUT','grants',owner,next)
  assert.equal(saved.status,200)
  assert.deepEqual((await call('GET','grants',admin)).body.items,next.items)
  assert.deepEqual((await call('GET','grants',other)).body.items,initial.items)
  assert.equal((await call('PUT','grants',owner,next)).status,409)
  const version=saved.body.version
  assert.equal((await call('PUT','grants',owner,{version,items:[]})).status,400)
  for(const name of ['  ','sin béca','Medallista']){
   assert.equal((await call('PUT','grants',owner,{version,items:[...next.items,{name,exempt:false,active:true}]})).status,400)
  }
  const changed={version,items:next.items.map(x=>x.name==='Talento local'?{...x,exempt:false,active:false}:x)}
  assert.equal((await call('PUT','grants',owner,changed)).status,200)
  assert.deepEqual((await call('GET','grants',owner)).body.items,changed.items)
  // El superadministrador cambia solo la academia en la que entró.
  await call('POST','context',root,{academyId:academies[0]})
  const current=(await call('GET','grants',root)).body
  const byRoot={version:current.version,items:[...current.items,{name:'Del superadministrador',exempt:false,active:true}]}
  assert.equal((await call('PUT','grants',root,byRoot)).status,200)
  assert.deepEqual((await call('GET','grants',owner)).body.items,byRoot.items)
  assert.deepEqual((await call('GET','grants',other)).body.items,initial.items)
 })

 await t.test('el panel da cifras solo al superadministrador',async()=>{
  assert.equal((await call('GET','dashboard',owner)).status,403)
  const {body}=await call('GET','dashboard',root)
  assert.deepEqual(body.academies.map((a:any)=>[a.name,a.archers,a.users]),[['Academia Uno',1,3],['Academia Dos',0,1]])
  assert.ok(body.academies[0].lastLogin)
  assert.deepEqual(body.roles,{owner:2,admin:1,coach:1,seller:0,viewer:0})
  assert.equal(body.categories.find((c:any)=>c.name==='Sub 15').total,1)
  assert.ok(!JSON.stringify(body).includes('Xiomara'))
 })
 await t.test('cada academia solo ve lo suyo',async()=>{
  assert.equal((await call('GET','archers',owner)).body.length,1)
  assert.deepEqual((await call('GET','archers',other)).body,[])
  assert.equal((await call('PUT','archers/'+id,other,archer('Otro'))).status,404)
  assert.equal((await call('DELETE','archers/'+id,other)).status,404)
 })
 await t.test('el entrenador consulta fichas sin cuotas y no puede modificarlas',async()=>{
  const response=await call('GET','archers',coach)
  assert.equal(response.status,200)
  assert.equal(response.body.length,1)
  assert.equal(response.body[0].id,id)
  assert.equal(response.body[0].info.Celular,'8331234567')
  assert.equal(response.body[0].info.Nacimiento,birth)
  assert.equal(response.body[0].info.Mensualidad,undefined)
  assert.equal(response.body[0].kits[0].mode,'Barebow')
  assert.equal((await call('POST','archers',coach,archer('No'))).status,403)
  assert.equal((await call('PUT','archers/'+id,coach,archer('No'))).status,403)
  assert.equal((await call('PATCH','archers/'+id+'/active',coach,{active:false})).status,403)
  assert.equal((await call('DELETE','archers/'+id,coach)).status,403)
  assert.equal((await call('GET','archers',owner)).body[0].info.Nombre,'Xiomara')
  const roster=(await call('GET','roster',coach)).body
  assert.deepEqual(Object.keys(roster[0]).sort(),['category','id','inactive','name'])
  assert.equal(roster[0].category,'Sub 15')
 })
 await t.test('límites de cada perfil',async()=>{
  assert.equal((await call('GET','users',admin)).status,403)
  assert.equal((await call('DELETE','archers/'+id,admin)).status,403)
  assert.equal((await call('GET','academies',owner)).status,403)
  assert.equal((await call('POST','context',owner,{academyId:academies[1]})).status,403)
  assert.equal((await call('POST','users',owner,{name:'X',email:'x@prueba.test',password:secret,role:'owner'})).status,403)
  assert.equal((await call('GET','archers')).status,401)
 })
 await t.test('dos ventas a la vez desde distintos equipos no descuentan de más',async()=>{
  const put=(who:string,...changes:[string,number,unknown][])=>call('PUT','docs',who,{changes:changes.map(([key,version,value])=>({key,version,value}))})
  const day='sales.v1.2026-12-20'
  const item={id:'p',code:'PR-0001',name:'Cuerda',category:'Refacciones',quantity:1,price:100,history:[],extra:[]}
  const stock=(quantity:number)=>({next:2,items:[{...item,quantity}]})
  const sold=(sale:string)=>[{id:sale,product:'p',code:'PR-0001',name:'Cuerda',quantity:1,price:100,method:'Efectivo',time:'10:00'}]
  assert.equal((await put(owner,['products.v1',0,stock(1)])).status,200)
  // Los dos equipos leyeron la misma versión y queda una sola pieza.
  const both=await Promise.all(['uno','dos'].map(sale=>put(owner,['products.v1',1,stock(0)],[day,0,sold(sale)])))
  assert.deepEqual(both.map(r=>r.status).sort(),[200,409])
  const docs=(await call('GET','docs',owner)).body
  assert.equal(docs.find((d:any)=>d.key===day).value.length,1)
  assert.equal(docs.find((d:any)=>d.key==='products.v1').version,2)
 })
 await t.test('pagos y demás registros viven en la base',async()=>{
  const payment={id,month:'2026-12',date:'2026-12-26',amount:20000,method:'Efectivo',rate:0,partial:true}
  const put=(who:string,...changes:[string,number,unknown][])=>call('PUT','docs',who,{changes:changes.map(([key,version,value])=>({key,version,value}))})
  const read=async(who:string)=>Object.fromEntries((await call('GET','docs',who)).body.map((d:any)=>[d.key,d]))

  const first=await put(admin,['payments.v1',0,[payment]])
  assert.equal(first.status,200)
  assert.deepEqual(first.body,[{key:'payments.v1',version:1}])
  // Lo ve otro equipo y no lo ve otra academia.
  assert.deepEqual((await read(owner))['payments.v1'].value,[payment])
  assert.deepEqual(await read(other),{})
  // Con una versión vieja no se pisa nada, ni los demás cambios del mismo envío.
  assert.equal((await put(owner,['events.v1',0,[]],['payments.v1',0,[]])).status,409)
  assert.equal((await read(owner))['events.v1'],undefined)
  // El Administrador agrega, pero no anula ni altera.
  assert.equal((await put(admin,['payments.v1',1,[]])).status,403)
  assert.equal((await put(admin,['payments.v1',1,[{...payment,amount:1}]])).status,403)
  assert.equal((await put(admin,['payments.v1',1,[payment,{...payment,amount:5000}]])).status,200)
  // El Entrenador pasa lista y captura, pero no ve ni toca dinero o ajustes.
  assert.equal((await put(coach,['attendance.v2.2026-12-26',0,[{archerId:id,field:'UAT'}]],['meets.v1',0,[]])).status,200)
  assert.equal((await read(coach))['payments.v1'],undefined)
  for(const key of ['payments.v1','coaches.v1','events.v1','settings.v1','categories.v1'])
   assert.equal((await put(coach,[key,0,key==='settings.v1'?{}:[]])).status,403,key)
  assert.equal((await put(admin,['categories.v1',0,[]])).status,403)
  assert.equal((await put(admin,['settings.v1',0,{places:[]}])).status,200)
  assert.equal((await put(owner,['otra.cosa',0,[]])).status,400)
  assert.equal((await put(owner,['coaches.v1',0,'texto'])).status,400)
  assert.equal((await put(owner,['coaches.v1',0,[{id:'c1',info:{Nombre:'Quetzal',Apellidos:'Q'}}]])).status,200)
  // Con pagos registrados el arquero no se borra.
  assert.equal((await call('DELETE','archers/'+id,owner)).status,409)
  // El Dueño sí anula.
  assert.equal((await put(owner,['payments.v1',2,[]])).status,200)
 })
 await t.test('horas extra y sus pagos se conservan con las rutas existentes',async()=>{
  const info={...archer('Xiomara').info,'HorasExtra · 2026-12':JSON.stringify({hours:1.5,price:200})}
  assert.equal((await call('PUT','archers/'+id,owner,{...archer('Xiomara'),info})).status,200)
  const saved=(await call('GET','archers',admin)).body.find((a:any)=>a.id===id)
  assert.deepEqual(JSON.parse(saved.info['HorasExtra · 2026-12']),{hours:1.5,price:200})
  assert.equal(saved.info['HorasExtra · 2027-01'],undefined)
  assert.deepEqual((await call('GET','archers',other)).body,[])
  const docs=(await call('GET','docs',owner)).body
  const before=docs.find((d:any)=>d.key==='payments.v1')
  const payment={id,month:'2026-12',date:'2026-12-26',amount:30000,method:'Efectivo',rate:0,kind:'extra',partial:false}
  const result=await call('PUT','docs',admin,{changes:[{key:'payments.v1',version:before.version,value:[...before.value,payment]}]})
  assert.equal(result.status,200)
  const fromAnotherAccount=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='payments.v1')
  assert.deepEqual(fromAnotherAccount.value.at(-1),payment)
  assert.equal((await call('GET','docs',coach)).body.some((d:any)=>d.key==='payments.v1'),false)
  assert.equal((await call('PUT','docs',owner,{changes:[{key:'payments.v1',version:fromAnotherAccount.version,value:before.value}]})).status,200)
  assert.equal((await call('PUT','archers/'+id,owner,archer('Xiomara'))).status,200)
 })
 await t.test('la mensualidad y distancias de academia se guardan sin rutas o tablas nuevas',async()=>{
  const docs=(await call('GET','docs',owner)).body
  const before=docs.find((d:any)=>d.key==='settings.v1')
  const settings={...before.value,monthlyFee:'850.5',registrationFee:'300',distances:['11 m','28 m','Cortas']}
  assert.equal((await call('PUT','docs',owner,{changes:[{key:'settings.v1',version:before.version,value:settings}]})).status,200)
  const fromOtherAccount=(await call('GET','docs',admin)).body.find((d:any)=>d.key==='settings.v1')
  assert.deepEqual(fromOtherAccount.value,settings)
  const coachSettings=(await call('GET','docs',coach)).body.find((d:any)=>d.key==='settings.v1').value
  assert.equal(coachSettings.monthlyFee,undefined)
  assert.equal(coachSettings.registrationFee,undefined)
  assert.deepEqual(coachSettings.distances,settings.distances)
  assert.equal((await call('GET','docs',other)).body.some((d:any)=>d.key==='settings.v1'),false)
  assert.equal((await call('PUT','docs',owner,{changes:[{key:'settings.v1',version:fromOtherAccount.version,value:before.value}]})).status,200)
 })
 await t.test('la marca mínima se guarda y permite capturar resultados inferiores',async()=>{
  const before=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='meets.v1')
  const event={id:'reference-control',kind:'Control',title:'Control de referencia',day:'2026-12-27',time:'17:00',site:'ARCUM',coach:'',minimum:'300',rows:[{id,mode:'Barebow',distance:'18 m',score:'100',max:'360',place:''}]}
  const made=await call('PUT','docs',owner,{changes:[{key:'meets.v1',version:before.version,value:[event]}]})
  assert.equal(made.status,200)
  const fromCoach=(await call('GET','docs',coach)).body.find((d:any)=>d.key==='meets.v1')
  assert.equal(fromCoach.value[0].minimum,'300')
  const changed={...event,rows:[{...event.rows[0],score:'0'}]}
  assert.equal((await call('PUT','docs',coach,{changes:[{key:'meets.v1',version:fromCoach.version,value:[changed]}]})).status,200)
  const saved=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='meets.v1')
  assert.equal(saved.value[0].rows[0].score,'0')
  assert.equal(saved.value[0].minimum,'300')
  const update=async(user:string,value:unknown[])=>{
   const current=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='meets.v1')
   return (await call('PUT','docs',user,{changes:[{key:'meets.v1',version:current.version,value}]})).status
  }
  const closed={...changed,closed:true}
  for(const value of [[],[changed,{...event,id:'extra'}],[closed],[{...changed,minimum:'1'}],[{...changed,rows:[]}],
    [{...changed,rows:[{...changed.rows[0],place:'1'}]}],[{...changed,rows:[{...changed.rows[0],max:'600'}]}]])
   assert.equal(await update(coach,value),403)
  assert.equal(await update(coach,[{...changed,rows:[{...changed.rows[0],score:'361'}]}]),400)
  assert.equal(await update(admin,[closed]),200)
  assert.equal(await update(coach,[changed]),403)
  assert.equal(await update(coach,[{...closed,rows:event.rows}]),403)
  assert.equal(await update(owner,[]),403)
  assert.equal(await update(admin,[event]),403)
  const open={...changed,closed:false}
  assert.equal(await update(owner,[open]),200)
  const competition={...event,kind:'Competencia'}
  assert.equal(await update(owner,[competition]),200)
  const podium={...competition,rows:[{...event.rows[0],place:'2',score:'260'}]}
  assert.equal(await update(coach,[podium]),200)
  assert.equal(await update(owner,[{...podium,closed:true}]),200)
  assert.equal(await update(admin,[{...podium,closed:false}]),200)
  saved.version=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='meets.v1').version
  assert.equal((await call('PUT','docs',owner,{changes:[{key:'meets.v1',version:saved.version,value:before.value}]})).status,200)
 })
 await t.test('el superadministrador cierra y reabre controles y competencias para dar soporte',async()=>{
  const support=await login('root@prueba.test')
  assert.equal((await call('POST','context',support,{academyId:academies[0]})).status,200)
  const before=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='meets.v1')
  const update=async(user:string,value:unknown[])=>{
   const current=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='meets.v1')
   return (await call('PUT','docs',user,{changes:[{key:'meets.v1',version:current.version,value}]})).status
  }
  for(const kind of ['Control','Competencia']){
   const event={id:'support-event',kind,title:'Evento de soporte',closed:false,rows:[]}
   assert.equal(await update(owner,[event]),200)
   const closed={...event,closed:true}
   assert.equal(await update(support,[closed]),200)
   // El soporte también debe reabrir antes de editar; no puede combinar ambas operaciones.
   assert.equal(await update(support,[{...closed,title:'Cambio sin reabrir'}]),403)
   assert.equal(await update(support,[{...event,title:'Reabrir y editar a la vez'}]),403)
   assert.equal(await update(coach,[event]),403)
   assert.equal(await update(support,[event]),200)
   assert.equal(await update(coach,[closed]),403)
   assert.equal(await update(owner,[closed]),200)
   assert.equal(await update(admin,[event]),200)
  }
  assert.equal(await update(owner,before.value),200)
 })
 await t.test('una captura ligada a otra academia se rechaza antes de leer o escribir',async()=>{
  const support=await login('root@prueba.test')
  assert.equal((await call('POST','context',support,{academyId:academies[0]})).status,200)
  assert.equal((await call('GET','docs?academy='+academies[0],support)).status,200)
  assert.equal((await call('GET','docs?academy='+academies[1],support)).status,412)
  assert.equal((await call('GET','archers?academy='+academies[1],support)).status,412)
  const before=(await call('GET','docs',support)).body
  const change={changes:[{key:'attendance.v2.2026-12-28',version:0,value:[]}]}
  assert.equal((await call('PUT','docs?academy='+academies[1],support,change)).status,412)
  assert.deepEqual((await call('GET','docs',support)).body,before)
 })
 await t.test('el entrenador consulta los datos médicos de arqueros, pero no los de otros entrenadores',async()=>{
  assert.equal((await call('GET','me',owner)).body.medicalPrivacy,true)
  const before=(await call('GET','archers',owner)).body.find((a:any)=>a.id===id)
  const medical={'Médico · Tipo de sangre':'O+','Médico · Alergias':'Dato médico ficticio','Seguro · Estado':'Sí','Seguro · Compañía':'Compañía ficticia','Seguro · Número de seguro o póliza':'000-DEMO-42'}
  const body={id,info:{...before.info,...medical},kits:before.kits,primary:before.primary}
  assert.equal((await call('PUT','archers/'+id,owner,body)).status,200)
  const read=(await call('GET','archers',admin)).body.find((a:any)=>a.id===id)
  assert.equal(read.info['Seguro · Número de seguro o póliza'],'000-DEMO-42')
  const coachView=(await call('GET','archers',coach)).body.find((a:any)=>a.id===id)
  assert.equal(coachView.info['Médico · Alergias'],'Dato médico ficticio')
  assert.equal(coachView.info['Seguro · Número de seguro o póliza'],'000-DEMO-42')
  assert.equal(coachView.info.Mensualidad,undefined)
  const roster=JSON.stringify((await call('GET','roster',coach)).body)
  assert.ok(!roster.includes('Dato médico ficticio')&&!roster.includes('000-DEMO-42'))
  const coaches=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='coaches.v1')
  const withMedical=coaches.value.map((c:any)=>({...c,info:{...c.info,...medical}}))
  assert.equal((await call('PUT','docs',owner,{changes:[{key:'coaches.v1',version:coaches.version,value:withMedical}]})).status,200)
  const reduced=(await call('GET','docs',coach)).body.find((d:any)=>d.key==='coaches.v1')
  assert.equal(reduced.value[0].info.Nombre,coaches.value[0].info.Nombre)
  assert.ok(!Object.keys(reduced.value[0].info).some(k=>k.startsWith('Médico · ')||k.startsWith('Seguro · ')))
  assert.equal((await call('PUT','docs',coach,{changes:[{key:'coaches.v1',version:reduced.version,value:withMedical}]})).status,403)
  const full=(await call('GET','docs',owner)).body.find((d:any)=>d.key==='coaches.v1')
  assert.equal(full.value[0].info['Médico · Alergias'],'Dato médico ficticio')
  assert.equal((await call('PUT','docs',owner,{changes:[{key:'coaches.v1',version:full.version,value:coaches.value}]})).status,200)
  assert.equal((await call('PUT','archers/'+id,owner,{id,info:before.info,kits:before.kits,primary:before.primary})).status,200)
 })
 await t.test('editar y eliminar usuarios respeta los perfiles',async()=>{
  const list=(await call('GET','users',owner)).body
  const find=(role:string)=>list.find((u:any)=>u.role===role)
  const [boss,helper]=[find('owner'),find('admin')]
  assert.deepEqual([boss.canEdit,boss.canDelete,helper.canEdit,helper.canDelete],[true,false,true,true])
  const body=(u:any,extra={})=>({name:u.name,email:u.email,role:u.role,...extra})
  // El Dueño no se elimina ni cambia su rol, y nadie toca cuentas de otra academia.
  assert.equal((await call('DELETE','users/'+boss.id,owner)).status,403)
  assert.equal((await call('PUT','users/'+boss.id,owner,body(boss,{role:'admin'}))).status,403)
  assert.equal((await call('PUT','users/'+helper.id,other,body(helper))).status,404)
  assert.equal((await call('DELETE','users/'+helper.id,other)).status,404)
  assert.equal((await call('DELETE','users/'+helper.id,admin)).status,403)
  assert.equal((await call('PUT','users/'+helper.id,owner,body(helper,{role:'owner'}))).status,403)
  assert.equal((await call('PUT','users/'+helper.id,owner,body(helper,{email:'coach@prueba.test'}))).status,409)
  // Crear una cuenta desechable, cambiarle datos y contraseña, y eliminarla.
  const made=await call('POST','users',owner,{name:'Temporal',email:'temporal@prueba.test',password:secret,role:'coach'})
  const temp=await login('temporal@prueba.test')
  const change={name:'Renombrado',email:'nuevo@prueba.test',role:'admin'}
  assert.equal((await call('PUT','users/'+made.body.id,owner,{...change,password:'otra clave segura'})).status,200)
  assert.equal((await call('GET','me',temp)).status,401)
  const after=(await call('GET','users',owner)).body.find((u:any)=>u.id===made.body.id)
  assert.deepEqual([after.name,after.email,after.role],['Renombrado','nuevo@prueba.test','admin'])
  const again=await call('POST','login',undefined,{email:'nuevo@prueba.test',password:'otra clave segura'})
  assert.equal(again.status,200)
  assert.equal((await call('DELETE','users/'+made.body.id,owner)).status,200)
  assert.equal((await call('GET','me',again.set!.split(';')[0])).status,401)
  assert.equal((await call('GET','users',owner)).body.length,list.length)
 })
 await t.test('una academia puede tener varios Dueños',async()=>{
  const boss=await login('root@prueba.test')
  assert.equal((await call('POST','context',boss,{academyId:academies[0]})).status,200)
  const made=await call('POST','users',boss,{name:'Socio',email:'socio@prueba.test',password:secret,role:'owner'})
  assert.equal(made.status,201)
  const second=await login('socio@prueba.test')
  const owners=(await call('GET','users',second)).body.filter((u:any)=>u.role==='owner')
  assert.equal(owners.length,2)
  // Un Dueño no puede eliminar a otro; el Superadministrador sí.
  assert.equal((await call('DELETE','users/'+made.body.id,owner)).status,403)
  assert.equal((await call('DELETE','users/'+made.body.id,boss)).status,200)
 })
 await t.test('avisa duplicados sin bloquear',async()=>{
  const again=await call('POST','archers',admin,archer('  XIOMARA '))
  assert.equal(again.body.possibleDuplicate,true)
  assert.equal((await call('DELETE','archers/'+again.body.id,owner)).status,200)
 })
 await t.test('otro origen se rechaza',async()=>{
  assert.equal((await call('POST','archers',admin,archer('No'),'http://malo.test')).status,403)
 })
 await t.test('cada pantalla pide solo sus registros',async()=>{
  const all=(await call('GET','docs',owner)).body.map((d:any)=>d.key)
  const some=(await call('GET','docs?keys=payments,meets',owner)).body.map((d:any)=>d.key).sort()
  assert.deepEqual(some,all.filter((k:string)=>/^(payments|meets)\./.test(k)).sort())
  assert.ok(some.length)
  assert.deepEqual((await call('GET','docs?keys=',owner)).body,[])
 })
 await t.test('el perfil de consulta ve todo y no cambia nada',async()=>{
  const made=await call('POST','users',owner,{name:'Mirón',email:'consulta@prueba.test',password:secret,role:'viewer'})
  assert.equal(made.status,201)
  const viewer=await login('consulta@prueba.test')
  assert.equal((await call('GET','me',viewer)).body.role,'viewer')
  assert.equal((await call('GET','me',viewer)).body.id,made.body.id)
  // Lee fichas completas, todos los registros, becas y cuentas de su academia.
  assert.equal((await call('GET','archers',viewer)).body[0].info.Celular,'8331234567')
  assert.equal((await call('GET','roster',viewer)).status,200)
  assert.equal((await call('GET','grants',viewer)).status,200)
  const seen=(await call('GET','docs',viewer)).body.map((d:any)=>d.key).sort()
  assert.deepEqual(seen,(await call('GET','docs',owner)).body.map((d:any)=>d.key).sort())
  assert.ok(seen.includes('payments.v1'))
  const accounts=(await call('GET','users',viewer)).body
  assert.ok(accounts.length>1)
  assert.ok(accounts.every((u:any)=>!u.canEdit&&!u.canDelete&&!('password_hash' in u)))
  // No escribe nada.
  const version=(await call('GET','docs',viewer)).body.find((d:any)=>d.key==='meets.v1').version
  const denied:[string,string,unknown?][]=[
   ['PUT','docs',{changes:[{key:'meets.v1',version,value:[]}]}],
   ['PUT','docs',{changes:[{key:'attendance.v2.2026-12-27',version:0,value:[]}]}],
   ['POST','archers',archer('No')],['PUT','archers/'+id,archer('No')],
   ['PATCH',`archers/${id}/active`,{active:false}],['DELETE','archers/'+id],
   ['PUT','grants',{version:1,items:[]}],
   ['POST','users',{name:'X',email:'x2@prueba.test',password:secret,role:'viewer'}],
   ['PUT','users/'+made.body.id,{name:'X',email:'consulta@prueba.test',role:'owner'}],
   ['DELETE','users/'+made.body.id],['POST','import/check',{headers:[],rows:[],mapping:[]}],
   ['POST','import/commit',{headers:[],rows:[],mapping:[]}],['GET','academies'],['GET','dashboard'],
   ['POST','context',{academyId:academies[1]}]
  ]
  for(const [method,path,body] of denied)assert.equal((await call(method,path,viewer,body)).status,403,method+' '+path)
  assert.equal((await call('GET','archers',owner)).body.length,1)
  assert.equal((await call('DELETE','users/'+made.body.id,owner)).status,200)
 })
 await t.test('en la base no se lee nada sensible',async()=>{
  await asAdmin()
  const [{schema_name}]=await db.query('SELECT schema_name FROM central.academies WHERE id=$1',[academies[0]])
  const rows=[...await db.query(`SELECT * FROM "${schema_name}".archers`),...await db.query(`SELECT * FROM "${schema_name}".docs`),...await db.query('SELECT * FROM central.accounts'),...await db.query('SELECT * FROM central.academies')]
  await asServer()
  const raw=rows.map(r=>Object.values(r).map(v=>v instanceof Uint8Array?Buffer.from(v).toString('latin1'):String(v)).join(' ')).join(' ')
  for(const text of ['Quetzal','Efectivo','Xiomara','Zzyzx','8331234567','2012-05-10','prueba.test','Academia Uno',secret])assert.ok(!raw.includes(text),text)
 })
 await t.test('la sesión caduca por inactividad',async()=>{
  const idle=await login('admin@prueba.test')
  await db.query("UPDATE central.sessions SET last_seen_at=now()-interval '31 minutes'")
  assert.equal((await call('GET','me',idle)).status,401)
 })
 await t.test('solo el superadministrador cambia el nombre de una academia',async()=>{
  const boss=await login('root@prueba.test'),other=await login('owner1@prueba.test'),path=`academies/${academies[1]}/name`
  assert.equal((await call('PATCH',path,other,{name:'Tomada'})).status,403)
  assert.equal((await call('PATCH',path,boss,{name:'  '})).status,400)
  assert.equal((await call('PATCH',path,boss,{name:'PRUEBA · Falsa'})).status,400)
  assert.equal((await call('PATCH',path,boss,{name:' Academia Renovada '})).status,200)
  assert.equal((await call('GET','me',other)).body.academy.name,'Academia Renovada')
  assert.equal((await call('PATCH','academies/00000000-0000-4000-8000-000000000000/name',boss,{name:'X'})).status,404)
 })
 await t.test('desactivar la academia corta sus sesiones',async()=>{
  const live=await login('owner0@prueba.test'),boss=await login('root@prueba.test')
  assert.equal((await call('PATCH',`academies/${academies[0]}/active`,boss,{active:false})).status,200)
  assert.equal((await call('GET','me',live)).status,401)
  assert.equal((await call('POST','login',undefined,{email:'owner0@prueba.test',password:secret})).status,401)
 })
 await t.test('eliminar una academia exige baja previa y su nombre, y no toca las demás',async()=>{
  const boss=await login('root@prueba.test')
  const {id:gone}=(await call('POST','academies',boss,{name:'Para Borrar'})).body
  await call('POST','context',boss,{academyId:gone})
  await call('POST','users',boss,{name:'Dueño',email:'borrar@prueba.test',password:secret,role:'owner'})
  await call('POST','archers',boss,archer('Efímero'))
  const theirs=await login('borrar@prueba.test')
  await asAdmin()
  const [{schema_name}]=await db.query('SELECT schema_name FROM central.academies WHERE id=$1',[gone])
  await asServer()
  const remove=(cookie:string,name:string)=>call('DELETE','academies/'+gone,cookie,{name})
  assert.equal((await remove(theirs,'Para Borrar')).status,403)
  assert.equal((await remove(boss,'Para Borrar')).status,409)
  // Ni saltándose el servidor se borra una activa.
  await assert.rejects(db.query('SELECT central.delete_academy($1)',[gone]))
  await call('PATCH',`academies/${gone}/active`,boss,{active:false})
  assert.equal((await remove(boss,'Otro nombre')).status,400)
  const before=(await call('GET','academies',boss)).body.length
  assert.equal((await remove(boss,'Para Borrar')).status,200)
  assert.equal((await call('GET','academies',boss)).body.length,before-1)
  assert.equal((await remove(boss,'Para Borrar')).status,404)
  await asAdmin()
  assert.equal((await db.query('SELECT 1 FROM pg_namespace WHERE nspname=$1',[schema_name])).length,0)
  assert.equal((await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[schema_name])).length,0)
  assert.equal((await db.query('SELECT 1 FROM central.accounts WHERE academy_id=$1',[gone])).length,0)
  await asServer()
  // El mismo correo queda libre.
  assert.equal((await call('POST','login',undefined,{email:'borrar@prueba.test',password:secret})).status,401)
 })
 await t.test('el latido escribe en la base y borra el anterior',async()=>{
  const rows=async()=>(await db.query('SELECT id FROM central.heartbeat')).map((r:any)=>Number(r.id))
  const first=await call('GET','latido')
  assert.equal(first.status,200);assert.deepEqual(first.body,{status:'ok'})
  const before=await rows()
  assert.equal(before.length,1)
  assert.equal((await call('GET','latido')).status,200)
  const after=await rows()
  assert.equal(after.length,1)
  assert.ok(after[0]>before[0])
 })
 await t.test('limita los intentos de inicio de sesión',async()=>{
  const statuses=[]
  for(let i=0;i<13;i++)statuses.push((await call('POST','login',undefined,{email:'no@prueba.test',password:'x'})).status)
  assert.equal(statuses.at(-1),429)
 })
})
