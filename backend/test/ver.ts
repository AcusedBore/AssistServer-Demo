// Abre una copia guardada en Firestore para revisarla en tu computadora.
// La base vive en memoria: nada toca producción y todo se borra al detenerlo.
import {readFileSync} from 'node:fs'
import {loadEnv,masterKey} from '../src/config.js'
import {Store} from '../src/store.js'
import {appFor} from '../src/api.js'
import {restore,type Shelf} from '../src/backup.js'
import {firestore} from '../src/firestore.js'
import {memory} from './support.js'

export async function abrir(shelf:Shelf,master:Buffer,day?:string){
 const days=await shelf.list()
 const chosen=day??days.at(-1)
 if(!chosen||!days.includes(chosen))throw Error('No hay copia de ese día. Guardadas: '+(days.join(', ')||'ninguna'))
 const {db,asAdmin,asServer}=await memory()
 await asAdmin()
 const done=await restore(db,master,shelf,chosen)
 await asServer()
 const app=await appFor(new Store(db,master),{origin:'http://localhost:5173',secureCookie:false})
 return {app,day:chosen,...done}
}

async function main(){
 loadEnv()
 const file=process.env.FIREBASE_SERVICE_ACCOUNT_FILE
 if(!file)throw Error('Falta FIREBASE_SERVICE_ACCOUNT_FILE en backend/.env (ver docs/respaldos.md)')
 const copy=await abrir(firestore(readFileSync(file,'utf8')),masterKey(),process.argv[2])
 await copy.app.listen(3000,'127.0.0.1')
 console.log(`Copia del ${copy.day}: ${copy.academies} academias y ${copy.accounts} cuentas.`)
 console.log('Ahora, en otra terminal: cd frontend; npm run dev. Entra en http://localhost:5173 con la cuenta que tenías ese día.')
 console.log('Lo que cambies aquí no se guarda. Ctrl+C para cerrar.')
}
if(require.main===module)main().catch(error=>{console.error('No se abrió:',error.message);process.exit(1)})
