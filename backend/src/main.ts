import {server} from './config.js'
import {postgres} from './db.js'
import {Store} from './store.js'
import {appFor} from './api.js'

async function start(){
 const config=server()
 const store=new Store(postgres(config.url,config.ca),config.master)
 await store.health()
 const app=await appFor(store,config)
 // En tu computadora solo acepta conexiones locales; en Vercel las entrega la plataforma.
 const host=process.env.VERCEL?'0.0.0.0':'127.0.0.1'
 await app.listen(config.port,host)
 console.log(`ARCM API en http://${host}:${config.port}`)
}
start().catch(error=>{console.error('No se pudo iniciar ARCM:',error.message);process.exit(1)})
