// Sube a Supabase solo lo que la función necesita, leyéndolo de backend/.env. No imprime ningún valor.
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {parseEnv} from 'node:util'

const [page,ref]=process.argv.slice(2)
if(!page?.startsWith('https://')||!ref)throw Error('Uso: npm run secretos -- https://tu-pagina.vercel.app REFERENCIA_DEL_PROYECTO')
const env=parseEnv(readFileSync('.env','utf8'))
for(const name of ['DATABASE_URL','ARCM_MASTER_KEY','DATABASE_CA'])if(!env[name])throw Error('Falta '+name+' en backend/.env')
const values={DATABASE_URL:env.DATABASE_URL,ARCM_MASTER_KEY:env.ARCM_MASTER_KEY,APP_ORIGIN:new URL(page).origin,
 DATABASE_CA:readFileSync(env.DATABASE_CA,'utf8').trim().split(/\r?\n/).join('\\n')}
const folder=mkdtempSync(join(tmpdir(),'arcm-'))
const file=join(folder,'secretos.env')
try{
 writeFileSync(file,Object.entries(values).map(([k,v])=>`${k}='${v}'`).join('\n'),{mode:0o600})
 const result=spawnSync('npx',['supabase','secrets','set','--env-file',`"${file}"`,'--project-ref',ref],{stdio:'inherit',shell:true})
 process.exitCode=result.status??1
}finally{rmSync(folder,{recursive:true,force:true})}
