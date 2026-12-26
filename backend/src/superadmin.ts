// Crea un superadministrador. Solo quien tiene backend/.env puede hacerlo. La contraseña se escribe en la terminal y no se muestra.
import {createInterface} from 'node:readline'
import {server} from './config.js'
import {postgres} from './db.js'
import {Store} from './store.js'
import {password as rules} from './api.js'

function ask(question:string,hidden=false){
 const reader=createInterface({input:process.stdin,output:process.stdout,terminal:true}) as any
 return new Promise<string>(done=>{
  reader.question(question,(answer:string)=>{reader.close();if(hidden)process.stdout.write('\n');done(answer)})
  if(hidden)reader._writeToOutput=()=>{}
 })
}
async function create(){
 const config=server(),db=postgres(config.url,config.ca),store=new Store(db,config.master)
 try{
  // Tiene acceso a todas las academias: agregar otro se confirma a propósito.
  if(await store.hasSuperadmin()&&(await ask('Ya hay un superadministrador. ¿Agregar otro con acceso a TODAS las academias? (s/n): ')).trim().toLowerCase()!=='s')return console.log('No se creó nada.')
  const name=(await ask('Nombre: ')).trim()
  const email=(await ask('Correo: ')).trim()
  const first=await ask('Contraseña (mínimo 8 caracteres): ',true)
  if(!name||!email.includes('@'))throw Error('Nombre o correo no válidos')
  if(!rules.safeParse(first).success)throw Error('La contraseña debe tener entre 8 y 128 caracteres')
  if(await ask('Repite la contraseña: ',true)!==first)throw Error('Las contraseñas no coinciden')
  await store.addAccount(null,'superadmin',name,email,first)
  console.log('Superadministrador creado.')
 }finally{await db.end()}
}
create().catch(error=>{console.error(error.message);process.exit(1)})
