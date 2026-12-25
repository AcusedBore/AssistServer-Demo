// Prepara Supabase: tablas, cuenta del servidor y llaves. Se puede ejecutar varias veces.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {envPath,loadEnv,masterKey} from './config.js'
import {postgres} from './db.js'
import {migrate} from './migrate.js'
import {scram} from './scram.js'

function save(name:string,value:string){
 const text=existsSync(envPath)?readFileSync(envPath,'utf8'):''
 const rest=text.split(/\r?\n/).filter(line=>line&&!line.startsWith(name+'='))
 writeFileSync(envPath,[...rest,`${name}=${value}`,''].join('\n'))
}
async function setup(){
 loadEnv()
 const {ADMIN_DATABASE_URL:url,DATABASE_CA:ca}=process.env
 if(!url||!ca)throw Error('Falta ADMIN_DATABASE_URL o DATABASE_CA en backend/.env (ver README)')
 if(url.includes('[YOUR-'))throw Error('En ADMIN_DATABASE_URL, sustituye el texto entre corchetes (incluidos los corchetes) por tu contraseña')
 const admin=postgres(url,readFileSync(ca,'utf8'))
 try{
  const exists=(await admin.query("SELECT 1 FROM pg_roles WHERE rolname='arcm_api'")).length>0
  if(!exists||!process.env.DATABASE_URL){
   const password=randomBytes(24).toString('hex')
   await admin.exec(`${exists?'ALTER':'CREATE'} ROLE arcm_api LOGIN PASSWORD '${scram(password)}'`)
   const address=new URL(url)
   const project=decodeURIComponent(address.username).split('.')[1]
   address.username=project?'arcm_api.'+project:'arcm_api'
   address.password=password
   save('DATABASE_URL',address.toString())
  }
  if(process.env.ARCM_MASTER_KEY)masterKey()
  else{
   const [table]=await admin.query("SELECT to_regclass('central.academies') AS t")
   if(table.t&&(await admin.query('SELECT 1 FROM central.academies LIMIT 1')).length)
    throw Error('La base ya tiene academias y falta su ARCM_MASTER_KEY. Restaura la llave desde tu respaldo.')
   save('ARCM_MASTER_KEY',randomBytes(32).toString('base64'))
  }
  await migrate(admin)
  console.log('Listo. Respalda ARCM_MASTER_KEY de backend/.env en un lugar seguro.')
  console.log('Puedes borrar ADMIN_DATABASE_URL del archivo hasta la próxima actualización.')
 }finally{await admin.end()}
}
setup().catch(error=>{console.error('No se completó:',error.message,error.cause?.message??'');process.exit(1)})
