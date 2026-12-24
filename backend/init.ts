import {readFileSync} from 'node:fs'
import {hash} from 'argon2'
import {connect} from './db'
import {z} from 'zod'

async function init(){
 const db=await connect()
 try{
  await db.request().batch(readFileSync('schema.sql','utf8'))
  const arcum=await connect('ARCM_ARCUM')
  try{await arcum.request().batch(readFileSync('academy.sql','utf8'))}finally{await arcum.close()}
  if(!process.env.ROOT_EMAIL)return
  const email=z.string().trim().email().max(254).parse(process.env.ROOT_EMAIL).toLowerCase()
  const passwordHash=await hash(z.string().min(15).max(128).parse(process.env.ROOT_PASSWORD))
  const name=z.string().trim().min(1).max(100).parse(process.env.ROOT_NAME)
  await db.query`SET XACT_ABORT ON;
   BEGIN TRANSACTION;
   IF NOT EXISTS(SELECT 1 FROM dbo.Accounts WITH(UPDLOCK,HOLDLOCK))
   BEGIN
    INSERT dbo.Accounts(name,email,passwordHash,[role]) VALUES(${name},${email},${passwordHash},'root');

   END;
   COMMIT;`
 }finally{await db.close()}
}
init().catch(()=>{console.error('Revisa SQL Server, permisos y variables de inicialización.');process.exitCode=1})
