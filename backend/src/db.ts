import {Pool} from 'pg'

export type Query={
 query<T=any>(sql:string,params?:unknown[]):Promise<T[]>
 exec(sql:string):Promise<void>
}
export type Db=Query & {tx<T>(run:(q:Query)=>Promise<T>):Promise<T>}

export function postgres(url:string,ca:string,max=5):Db & {end():Promise<void>}{
 const address=new URL(url)
 // La verificación TLS se define aquí; un sslmode en la URL la reemplazaría.
 address.searchParams.delete('sslmode')
 const pool=new Pool({connectionString:address.toString(),ssl:{ca,rejectUnauthorized:true},max})
 pool.on('error',()=>console.error('Se perdió una conexión con la base'))
 const wrap=(target:{query:Function}):Query=>({
  query:async(sql,params)=>(await target.query(sql,params)).rows,
  exec:async sql=>{await target.query(sql)}
 })
 return {...wrap(pool),end:()=>pool.end(),
  async tx(run){
   const client=await pool.connect()
   let broken=false
   try{
    await client.query('BEGIN')
    const result=await run(wrap(client))
    await client.query('COMMIT')
    return result
   }catch(error){
    await client.query('ROLLBACK').catch(()=>{broken=true})
    throw error
   }finally{client.release(broken)}
  }}
}

export const schemaName=/^academy_[a-z0-9_]+$/
export function asAcademy<T>(db:Db,schema:string,run:(q:Query)=>Promise<T>):Promise<T>{
 if(!schemaName.test(schema))throw Error('Esquema no válido')
 return db.tx(async q=>{
  await q.exec(`SET LOCAL ROLE "${schema}"`)
  await q.exec(`SET LOCAL search_path TO "${schema}"`)
  return run(q)
 })
}
