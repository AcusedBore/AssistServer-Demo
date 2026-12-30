// Servidor de práctica: base en memoria y cuentas ficticias. Todo se borra al detenerlo.
import {newKey} from '../src/crypto.js'
import {Store} from '../src/store.js'
import {appFor} from '../src/api.js'
import {memory} from './support.js'

const password='practica-arcm-2026'

async function start(){
 const {db}=await memory()
 const store=new Store(db,newKey())
 await store.addAccount(null,'superadmin','Superadmin de práctica','super@practica.test',password)
 const root={id:(await db.query('SELECT id FROM central.accounts'))[0].id,role:'superadmin' as const,name:'',academyId:null,acting:null}
 const academy=await store.createAcademy(root,'Academia de práctica')
 for(const [role,name] of [['owner','Dueño'],['admin','Administrador'],['coach','Entrenador'],['seller','Tienda'],['viewer','Consulta']] as const)
  await store.addAccount(academy.id,role,name+' de práctica',role+'@practica.test',password)
 const app=await appFor(store,{origin:'http://localhost:5173',secureCookie:false})
 await app.listen(3000,'127.0.0.1')
 console.log('Servidor de práctica en http://127.0.0.1:3000 (las cuentas están en backend/test/memory.ts)')
}
start().catch(error=>{console.error(error.message);process.exit(1)})
