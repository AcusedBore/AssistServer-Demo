import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

// Se genera al compilar: cada versión guarda su propia página y sus archivos exactos.
export const publicFiles=['/manifest.webmanifest','/favicon.svg','/arcm-logo.svg','/campo.svg','/icons/arcm-logo-192.png','/icons/arcm-logo-512.png','/icons/arcm-logo-maskable-512.png','/icons/arcm-logo-apple-touch.png']
export default function pwa(){
 return {name:'arcm-pwa',enforce:'post',generateBundle(_options,bundle){
  const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8')
  const assets=['/','/index.html',...publicFiles,...Object.keys(bundle).filter(n=>/\.(js|css|woff2?|svg|png)$/.test(n)).map(n=>'/'+n)]
  const hash=createHash('sha256').update(source).update(JSON.stringify(assets))
  // También cambian la versión las etiquetas y el tema inicial del documento HTML.
  hash.update(readFileSync(new URL('../index.html',import.meta.url)))
  for(const file of Object.values(bundle))hash.update(file.type==='chunk'?file.code:file.source)
  for(const file of publicFiles)hash.update(readFileSync(new URL('../public'+file,import.meta.url)))
  const version=hash.digest('hex').slice(0,16)
  this.emitFile({type:'asset',fileName:'sw.js',source:source.replace("'__ARCM_VERSION__'",JSON.stringify(version)).replace("'__ARCM_ASSETS__'",JSON.stringify(assets))})
 }}
}
