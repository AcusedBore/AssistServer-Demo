// Datos ficticios para probar. `npm run demo` los crea y `npm run demo:borrar` los elimina por completo.
import {existsSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {envPath,loadEnv,masterKey,server} from './config.js'
import {type Db,postgres,schemaName} from './db.js'
import {Store,type ArcherData,type User} from './store.js'

const prefix='PRUEBA · '
const record=join(envPath,'..','demo-ids.json')
export const demoAcademies=[{name:'Flecha Norte',size:28},{name:'Arco del Valle',size:17},{name:'Diana Sur',size:9}]

const names=['Sofía','Mateo','Valentina','Santiago','Regina','Emiliano','Camila','Diego','Ximena','Leonardo','Renata','Sebastián','Mariana','Gael','Lucía','Andrés']
const surnames=['García','Hernández','Martínez','López','González','Pérez','Rodríguez','Sánchez','Ramírez','Torres','Flores','Vargas','Castillo','Mendoza','Ortiz','Navarro']
const ages=[10,11,12,13,14,14,15,16,17,19,20,22,23,26,28,35,42]
const modes=['Recurvo Olímpico','Recurvo Olímpico','Barebow','Compuesto']

export function fictitious(count:number,offset=0,year=new Date().getFullYear()):ArcherData[]{
 return Array.from({length:count},(_,i)=>{
  const n=i+offset,age=ages[(n*5+offset)%ages.length]
  const two=(v:number)=>String(v).padStart(2,'0')
  const first=names[n%names.length],last=surnames[(n*3)%surnames.length]+' '+surnames[(n*7+5)%surnames.length]
  const info:Record<string,string>={
   Nombre:first,Apellidos:last,Nacimiento:`${year-age}-${two(n%12+1)}-${two(n%28+1)}`,
   Género:n%2?'Masculino':'Femenino',Perfil:n%5?'Regular':'Alto rendimiento',
   Celular:'000 000 '+String(1000+n),Correo:'arquero'+n+'@ejemplo.test',Observaciones:'Dato ficticio de prueba',
   Mensualidad:n%11===5?'0':String([800,950,1200][n%3]),
   'Antigüedad (años)':String(n%6),Semana:String(2+n%3),Inscripción:'500',Domicilio:'Calle Ficticia '+(n+1),
   'Contacto de emergencia':'Contacto ficticio','Teléfono de emergencia':'000 000 0000'
  }
  if(n%11===5)info.Beca='Medallista'
  // Algunos hermanos, para la pantalla de Familias.
  if(n%9<2)info.Familia='Familia '+surnames[Math.floor(n/9)%surnames.length]
  const mode=modes[n%modes.length]
  const bow=mode==='Compuesto'?'Arco':'Riser'
  const gear={[bow+' · Marca']:'Marca ficticia '+(n%4+1),[bow+' · Modelo']:'Modelo '+(n%3+1),
   'Flechas · Spine':String(500+(n%5)*100),'Rest · Marca':'Marca ficticia'}
  return {info,kits:[{mode,name:'',data:gear,history:[]}],primary:0}
 })
}

export async function createDemo(store:Store,user:User,created:(id:string)=>void){
 let offset=0
 for(const {name,size} of demoAcademies){
  const {id}=await store.createAcademy(user,prefix+name)
  created(id)
  const academy=(await store.academy(id))!
  await store.addArchers(academy,fictitious(size,offset))
  // Algunos inactivos, para probar ese filtro.
  for(const a of (await store.archers(academy)).slice(-2))await store.setArcherActive(academy,a.id,false)
  offset+=size
 }
}

// Requiere la conexión de administrador: el servidor no puede borrar academias.
export async function removeDemo(admin:Db,store:Store,ids:string[]){
 let removed=0
 for(const id of ids){
  const academy=await store.academy(id)
  if(!academy)continue
  if(!academy.name.startsWith(prefix)||!schemaName.test(academy.schema))throw Error('"'+academy.name+'" no es una academia de prueba; no se borra')
  await admin.tx(async q=>{
   await q.query(`DELETE FROM central.sessions WHERE account_id IN (SELECT id FROM central.accounts WHERE academy_id=$1)`,[id])
   await q.query('UPDATE central.sessions SET acting_academy=NULL WHERE acting_academy=$1',[id])
   await q.query('DELETE FROM central.accounts WHERE academy_id=$1',[id])
   await q.query('DELETE FROM central.audit WHERE academy_id=$1',[id])
   await q.query('DELETE FROM central.academies WHERE id=$1',[id])
   await q.exec(`DROP SCHEMA "${academy.schema}" CASCADE`)
   await q.exec(`DROP ROLE "${academy.schema}"`)
  })
  removed++
 }
 return removed
}

async function main(){
 const remove=process.argv[2]==='borrar'
 const config=server()
 const app=postgres(config.url,config.ca)
 const store=new Store(app,config.master)
 const saved:string[]=existsSync(record)?JSON.parse(readFileSync(record,'utf8')):[]
 try{
  if(remove){
   if(!saved.length)return console.log('No hay datos de prueba que borrar.')
   loadEnv()
   const url=process.env.ADMIN_DATABASE_URL
   if(!url)throw Error('Falta ADMIN_DATABASE_URL en backend/.env')
   const admin=postgres(url,config.ca)
   try{console.log('Academias de prueba borradas:',await removeDemo(admin,new Store(admin,masterKey()),saved))}
   finally{await admin.end()}
   rmSync(record)
  }else{
   if(saved.length)throw Error('Ya hay datos de prueba. Bórralos primero con: npm run demo:borrar')
   const [root]=await app.query("SELECT id FROM central.accounts WHERE role='superadmin' AND active LIMIT 1")
   if(!root)throw Error('Primero crea el superadministrador: npm run superadmin')
   await createDemo(store,{id:root.id,role:'superadmin',name:'',academyId:null,acting:null},id=>{
    saved.push(id);writeFileSync(record,JSON.stringify(saved))
   })
   console.log('Listo:',demoAcademies.map(a=>`${prefix}${a.name} (${a.size})`).join(', '))
  }
 }finally{await app.end()}
}
if(require.main===module)main().catch(error=>{console.error('No se completó:',error.message);process.exit(1)})
