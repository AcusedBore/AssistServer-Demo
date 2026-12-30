// Restaura un respaldo de Firestore en un proyecto NUEVO de Supabase. Nunca sobre producción.
import {readFileSync} from 'node:fs'
import {certificate,loadEnv,masterKey} from './config.js'
import {postgres} from './db.js'
import {migrate} from './migrate.js'
import {restore} from './backup.js'
import {firestore} from './firestore.js'

const project=(url:string)=>{const a=new URL(url);return a.hostname+'/'+(decodeURIComponent(a.username).split('.')[1]??'')}

async function main(){
 loadEnv()
 const {RESTORE_DATABASE_URL:url,DATABASE_CA:ca,FIREBASE_SERVICE_ACCOUNT_FILE:file,ADMIN_DATABASE_URL,DATABASE_URL}=process.env
 if(!file||!ca)throw Error('Falta FIREBASE_SERVICE_ACCOUNT_FILE o DATABASE_CA en backend/.env (ver docs/respaldos.md)')
 const shelf=firestore(readFileSync(file,'utf8'))
 const day=process.argv[2]
 if(!day){
  console.log('Respaldos guardados:',(await shelf.list()).join(', ')||'ninguno')
  console.log('Para restaurar uno: npm run restaurar -- AAAA-MM-DD')
  return
 }
 if(!url)throw Error('Falta RESTORE_DATABASE_URL: la conexión administrativa del proyecto nuevo')
 if([ADMIN_DATABASE_URL,DATABASE_URL].some(other=>other&&project(other)===project(url)))
  throw Error('RESTORE_DATABASE_URL apunta al mismo proyecto que ya usas. Usa un proyecto nuevo.')
 const admin=postgres(url,certificate(ca))
 try{
  // La cuenta del servidor se crea sin contraseña; «npm run setup» se la pone después.
  if(!(await admin.query("SELECT 1 FROM pg_roles WHERE rolname='arcm_api'")).length)await admin.exec('CREATE ROLE arcm_api LOGIN')
  await migrate(admin)
  const done=await restore(admin,masterKey(),shelf,day)
  console.log(`Restaurado el ${day}: ${done.academies} academias y ${done.accounts} cuentas.`)
 }finally{await admin.end()}
}
main().catch(error=>{console.error('No se completó:',error.message,error.cause?.message??'');process.exit(1)})
