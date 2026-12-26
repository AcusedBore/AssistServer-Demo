import {server} from './config.js'
import {postgres} from './db.js'
import {Store} from './store.js'
import {appFor} from './api.js'

async function start(){
 const config=server()
 const store=new Store(postgres(config.url,config.ca),config.master)
 await store.health()
 const app=await appFor(store,config)
 await app.listen(config.port,'127.0.0.1')
 console.log(`ARCM API en http://127.0.0.1:${config.port}`)
}
start().catch(error=>{console.error('No se pudo iniciar ARCM:',error.message);process.exit(1)})
