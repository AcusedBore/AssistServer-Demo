import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {type Db,schemaName} from './db.js'

export const sqlRoot=join(__dirname,'..','..','sql')

// Se ejecuta con la cuenta administrativa, nunca con la del servidor.
export async function migrate(admin:Db,root=sqlRoot){
 await admin.tx(q=>q.exec(readFileSync(join(root,'central.sql'),'utf8')))
 const scripts=readdirSync(join(root,'academy')).filter(f=>f.endsWith('.sql')).sort()
  .map(file=>({version:Number.parseInt(file,10),sql:readFileSync(join(root,'academy',file),'utf8')}))
 for(const {version,sql} of scripts)
  await admin.query('INSERT INTO central.academy_scripts(version,sql) VALUES($1,$2) ON CONFLICT DO NOTHING',[version,sql])
 const academies=await admin.query<{schema_name:string}>('SELECT schema_name FROM central.academies ORDER BY created_at')
 for(const {schema_name:schema} of academies){
  if(!schemaName.test(schema))throw Error('Esquema no válido')
  for(const {version,sql} of scripts){
   try{
    await admin.tx(async q=>{
     const done=await q.query(`SELECT 1 FROM "${schema}".schema_migrations WHERE version=$1`,[version])
     if(done.length)return
     await q.exec(`SET LOCAL search_path TO "${schema}"`)
     await q.exec(sql.replaceAll('__ROLE__',`"${schema}"`))
     await q.query(`INSERT INTO "${schema}".schema_migrations(version) VALUES($1)`,[version])
    })
   }catch(cause){throw Error(`Falló la migración ${version} en ${schema}`,{cause})}
  }
 }
}
