// Herramienta local: no publica, no crea etiquetas y no accede a la base.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'

export const root=fileURLToPath(new URL('../',import.meta.url))
const paths=['frontend/package.json','frontend/package-lock.json','backend/package.json','backend/package-lock.json']
const read=(base,path)=>JSON.parse(readFileSync(resolve(base,path),'utf8'))

export function check(base=root){
 const version=readFileSync(resolve(base,'VERSION'),'utf8').trim()
 if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))throw Error('VERSION debe tener el formato X.Y.Z')
 for(const path of paths){
  const data=read(base,path)
  if(data.version!==version||(path.endsWith('package-lock.json')&&data.packages?.['']?.version!==version))
   throw Error('Versión distinta de VERSION en '+path)
 }
 return version
}

export function setVersion(version,base=root){
 if(typeof version!=='string'||version.trim()!==version||!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))throw Error('Indica una versión X.Y.Z, por ejemplo 0.2.1')
 // Leer todo antes de escribir. Solo cambia la versión del proyecto, nunca dependencias.
 const edits=paths.map(path=>{
  const source=readFileSync(resolve(base,path),'utf8'),data=JSON.parse(source)
  let changed=source.replace(/("version"\s*:\s*")[^"]+/,(_,prefix)=>prefix+version)
  if(path.endsWith('package-lock.json')){
   if(!data.packages?.[''])throw Error('Falta el paquete raíz en '+path)
   changed=changed.replace(/("packages"\s*:\s*\{\s*""\s*:\s*\{[\s\S]*?"version"\s*:\s*")[^"]+/,(_,prefix)=>prefix+version)
  }
  return [path,changed]
 })
 for(const [path,content] of edits)writeFileSync(resolve(base,path),content)
 writeFileSync(resolve(base,'VERSION'),version+'\n')
 return check(base)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [command='check',value,...rest]=process.argv.slice(2)
  if(rest.length||!['check','set','info'].includes(command)||(command!=='set'&&value!==undefined))throw Error('Uso: node scripts/version.mjs check | info | set X.Y.Z')
  if(command==='set')console.log('Versión preparada: '+setVersion(value))
  else if(command==='info'){
   const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true}).trim()
   console.log(JSON.stringify({version:check(),commit:git('rev-parse','HEAD'),workingTreeClean:git('status','--porcelain')===''},null,2))
  }else console.log('Versiones coherentes: '+check())
 }catch(error){console.error(error.message);process.exitCode=1}
}
