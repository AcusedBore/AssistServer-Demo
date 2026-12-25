import sql from 'mssql'
import {z} from 'zod'

export async function connect(database:'ARCM_Master'|'ARCM_ARCUM'='ARCM_Master'){
 if(process.env.ARCM_LOCAL==='1'){
  const native:typeof sql=require('mssql/msnodesqlv8')
  const server='lpc:.\\SQLEXPRESS'
  const connectionString='Driver={ODBC Driver 18 for SQL Server};Server='+server+
   ';Database='+database+';Trusted_Connection=Yes;Encrypt=Yes;TrustServerCertificate=Yes;'
  const config={server,database,connectionString}
  return new native.ConnectionPool(config).connect()
 }
 const required=z.string().min(1)
 const e=z.object({SQL_HOST:required,SQL_USER:required,
  SQL_PASSWORD:required,SQL_PORT:z.coerce.number().int().positive().max(65535).default(1433)}).parse(process.env)
 return new sql.ConnectionPool({server:e.SQL_HOST,port:e.SQL_PORT,database,
  user:e.SQL_USER,password:e.SQL_PASSWORD,options:{encrypt:true,trustServerCertificate:false}}).connect()
}

export class Store {
 constructor(private db:sql.ConnectionPool,private pools:Map<string,sql.ConnectionPool>){}
 async health(){
  await this.db.query('SELECT TOP 1 id FROM dbo.Academies')
  const local=this.pools.get('ARCUM')
  if(!local)throw Error('Sin conexión local')
  await local.query('SELECT TOP 1 id FROM dbo.Places')
  return {status:'ok',databases:2}
 }
 async places(code:string){
  const pool=this.pools.get(code)
  if(!pool)throw Error('Academia sin conexión')
  return (await pool.query`SELECT id,name,address FROM dbo.Places WHERE active=1 ORDER BY name`).recordset
 }
 async account(email:string){
  return (await this.db.query`SELECT id,passwordHash FROM dbo.Accounts WHERE email=${email} AND active=1 AND ([role]=\'root\' OR academyId IN (SELECT id FROM dbo.Academies WHERE active=1))`).recordset[0]
 }
 async issue(id:string,digest:string){
  await this.db.query`DELETE FROM dbo.Sessions WHERE expiresAt<=SYSUTCDATETIME();
   INSERT dbo.Sessions(accountId,digest,expiresAt) VALUES(${id},${digest},DATEADD(hour,8,SYSUTCDATETIME()))`
 }
 async session(digest:string){
  return (await this.db.query`SELECT a.id,a.name,a.email,a.[role],a.academyId FROM dbo.Sessions s
   JOIN dbo.Accounts a ON a.id=s.accountId LEFT JOIN dbo.Academies c ON c.id=a.academyId
   WHERE s.digest=${digest} AND s.expiresAt>SYSUTCDATETIME() AND a.active=1 AND (a.[role]='root' OR c.active=1)`).recordset[0]
 }
 async revoke(digest:string){await this.db.query`DELETE FROM dbo.Sessions WHERE digest=${digest}`}
 async academies(id:string|null){
  return (await this.db.query`SELECT id,name,code FROM dbo.Academies WHERE active=1 AND (${id} IS NULL OR id=${id})`).recordset
 }
 async users(id:string){
  return (await this.db.query`SELECT id,name,email,[role],active FROM dbo.Accounts WHERE academyId=${id}`).recordset
 }
 async add(id:string,name:string,email:string,role:string,hash:string){
  return (await this.db.query`INSERT dbo.Accounts(academyId,name,email,[role],passwordHash)
   OUTPUT inserted.id,inserted.name,inserted.[role]
   VALUES(${id},${name},${email},${role},${hash})`).recordset[0]
 }
}
