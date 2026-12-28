// Arma supabase/functions/api/index.js a partir del mismo código que corre en tu computadora.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {builtinModules} from 'node:module'
import {fileURLToPath} from 'node:url'

const installed=name=>JSON.parse(readFileSync(new URL(`../node_modules/${name}/package.json`,import.meta.url))).version
await build({
 entryPoints:[fileURLToPath(new URL('../src/edge.ts',import.meta.url))],
 outfile:fileURLToPath(new URL('../../supabase/functions/api/index.js',import.meta.url)),
 bundle:true,format:'esm',target:'es2022',charset:'utf8',logLevel:'info',
 // Las librerías no se meten en el archivo: Supabase las descarga con la misma versión que aquí.
 plugins:[{name:'deno',setup(b){
  b.onResolve({filter:/^[^./]/},({path,kind})=>{
   if(kind==='entry-point'||/^[A-Za-z]:/.test(path))return
   if(path.startsWith('node:')||builtinModules.includes(path))return {path:path.startsWith('node:')?path:'node:'+path,external:true}
   const [name,...rest]=path.split('/')
   return {path:`npm:${name}@${installed(name)}${rest.length?'/'+rest.join('/'):''}`,external:true}
  })
 }}]
})
