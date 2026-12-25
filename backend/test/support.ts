import {PGlite} from '@electric-sql/pglite'
import {type Db,type Query} from '../src/db.js'
import {migrate} from '../src/migrate.js'

// Postgres en memoria. El administrador no es superusuario, igual que en Supabase.
export async function memory(){
 const pg=new PGlite()
 const wrap=(target:Pick<PGlite,'query'|'exec'>):Query=>({
  query:async(sql,params)=>(await target.query(sql,params as any[])).rows as any[],
  exec:async sql=>{await target.exec(sql)}
 })
 const db:Db={...wrap(pg),tx:run=>pg.transaction(tx=>run(wrap(tx as any))) as Promise<any>}
 await db.exec(`CREATE ROLE boot LOGIN CREATEROLE;
  GRANT CREATE ON DATABASE postgres TO boot;
  SET SESSION AUTHORIZATION boot;
  CREATE ROLE arcm_api LOGIN;`)
 await migrate(db)
 const asAdmin=()=>db.exec('RESET SESSION AUTHORIZATION; SET SESSION AUTHORIZATION boot')
 const asServer=()=>db.exec('RESET SESSION AUTHORIZATION; SET SESSION AUTHORIZATION arcm_api')
 await asServer()
 return {db,pg,asAdmin,asServer}
}
