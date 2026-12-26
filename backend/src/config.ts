import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {z} from 'zod'

export const envPath=join(__dirname,'..','..','.env')
export function loadEnv(){if(existsSync(envPath))process.loadEnvFile(envPath)}

export function masterKey(value=process.env.ARCM_MASTER_KEY){
 const key=Buffer.from(value??'','base64')
 if(key.length!==32)throw Error('Falta ARCM_MASTER_KEY (32 bytes en base64). Ejecuta npm run setup.')
 return key
}
// En un hosting no hay archivo: DATABASE_CA puede ser el texto del certificado.
export const certificate=(value:string)=>value.includes('BEGIN CERTIFICATE')?value.replaceAll('\\n','\n'):readFileSync(value,'utf8')
export const origin=(value:string)=>new URL(value).origin
export function server(){
 loadEnv()
 const e=z.object({
  DATABASE_URL:z.string().min(1),DATABASE_CA:z.string().min(1),
  APP_ORIGIN:z.string().url().default('http://localhost:5173'),
  PORT:z.coerce.number().int().positive().default(3000)
 }).parse(process.env)
 return {url:e.DATABASE_URL,ca:certificate(e.DATABASE_CA),origin:origin(e.APP_ORIGIN),port:e.PORT,
  secureCookie:e.APP_ORIGIN.startsWith('https:'),master:masterKey()}
}
