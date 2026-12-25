import {useState} from 'react'
import {api,ApiError} from './api'
import {loadArchers} from './archers/remote'

type Target={key:string,label:string}
type Sheet={name:string,headers:string[],rows:string[][],mapping:string[]}
type Item={row:number,name:string,birth:string,errors:string[],duplicate:'base'|'archivo'|null}
type Result={created:number,duplicates:number,errors:number}
const repeatable=['extra','ignorar']

async function upload(file:File){
 let response:Response
 try{response=await fetch('/api/import/read?name='+encodeURIComponent(file.name),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file})}
 catch{throw new ApiError(0,'No se pudo conectar con el servidor.')}
 const data=await response.json().catch(()=>null)
 if(!response.ok)throw new ApiError(response.status,response.status<500&&data?.message?data.message:'No se pudo leer el archivo.')
 return data as {targets:Target[],sheets:Sheet[]}
}

export default function Import(){
 const [targets,setTargets]=useState<Target[]>([])
 const [sheets,setSheets]=useState<Sheet[]>([])
 const [index,choose]=useState(0)
 const [items,check]=useState<Item[]>()
 const [duplicates,include]=useState(false)
 const [result,done]=useState<Result>()
 const [message,tell]=useState('')
 const [busy,wait]=useState(false)
 const sheet=sheets[index]
 const payload=()=>({headers:sheet.headers,rows:sheet.rows,mapping:sheet.mapping})

 async function run(action:()=>Promise<void>){
  wait(true);tell('')
  try{await action()}
  catch(error){tell((error as Error).message)}
  finally{wait(false)}
 }
 function map(column:number,key:string){
  check(undefined);done(undefined)
  setSheets(sheets.map((s,i)=>i!==index?s:{...s,mapping:s.mapping.map((current,j)=>
   j===column?key:current===key&&!repeatable.includes(key)?'extra':current)}))
 }
 const ready=items?.filter(i=>!i.errors.length&&(duplicates||!i.duplicate)).length??0
 const problems=items?.filter(i=>i.errors.length||i.duplicate)??[]

 return <main className="directory" id="importar">
  <div className="heading"><h1>Importar arqueros</h1><a className="soft" href="#arqueros">Volver a Arqueros</a></div>
  <section>
   <h2>1 · Elige tu archivo</h2>
   <p className="my-2 text-slate-600">Excel (.xlsx) o CSV, hasta 10 MB. El archivo no se guarda.</p>
   <input type="file" accept=".xlsx,.csv" aria-label="Archivo para importar" disabled={busy} onChange={e=>{
    const file=e.target.files?.[0]
    if(!file)return
    setSheets([]);check(undefined);done(undefined)
    if(file.size>10*1024*1024)return tell('El archivo pasa de 10 MB.')
    run(async()=>{const data=await upload(file);setTargets(data.targets);setSheets(data.sheets);choose(0)})
   }}/>
   {sheets.length>1&&<label className="mt-3 block">Hoja <select value={index} onChange={e=>{choose(+e.target.value);check(undefined);done(undefined)}}>
    {sheets.map((s,i)=><option key={i} value={i}>{s.name} ({s.rows.length} filas)</option>)}</select></label>}
   {(busy||message)&&<p role="status" className="mt-2 text-red-700">{busy?'Procesando…':message}</p>}
  </section>
  {sheet&&!result&&<section>
   <h2>2 · Revisa a dónde va cada columna</h2>
   <p className="my-2 text-slate-600">{sheet.rows.length} filas. Corrige lo que no esté bien.</p>
   <div className="overflow-x-auto"><table className="w-full text-left text-sm">
    <thead className="text-slate-500"><tr><th className="p-2">Tu columna</th><th className="p-2">Ejemplos</th><th className="p-2">Se guarda como</th></tr></thead>
    <tbody>{sheet.headers.map((header,column)=><tr key={column} className="border-t border-slate-200">
     <td className="p-2 font-semibold">{header||'Columna '+(column+1)}</td>
     <td className="max-w-64 truncate p-2 text-slate-600">{sheet.rows.map(r=>r[column]).filter(Boolean).slice(0,3).join(' · ')}</td>
     <td className="p-2"><select aria-label={'Destino de '+(header||'columna '+(column+1))} value={sheet.mapping[column]} onChange={e=>map(column,e.target.value)}>
      {targets.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select></td>
    </tr>)}</tbody>
   </table></div>
   <button className="primary mt-4" disabled={busy} onClick={()=>run(async()=>check((await api<{items:Item[]}>('import/check','POST',payload())).items))}>Revisar filas</button>
  </section>}
  {items&&!result&&<section>
   <h2>3 · Confirma</h2>
   <p className="my-2">{ready} listos para importar · {items.filter(i=>i.errors.length).length} con errores · {items.filter(i=>i.duplicate).length} posibles duplicados</p>
   <label className="flex items-center gap-2"><input type="checkbox" checked={duplicates} onChange={e=>include(e.target.checked)}/>Importar también los posibles duplicados</label>
   {!!problems.length&&<div className="mt-3 max-h-64 overflow-auto text-sm">{problems.slice(0,200).map(i=>
    <p key={i.row} className="border-t border-slate-200 py-1">Fila {i.row+1} · {i.name||'sin nombre'} · {i.errors.length?i.errors.join('; '):i.duplicate==='base'?'ya está registrado':'repetido en el archivo'}</p>)}
    {problems.length>200&&<p>Se muestran los primeros 200.</p>}
   </div>}
   <button className="primary mt-4" disabled={busy||!ready} onClick={()=>run(async()=>{
    done(await api<Result>('import/commit','POST',{...payload(),includeDuplicates:duplicates}))
    await loadArchers(false)
   })}>Importar {ready} arqueros</button>
  </section>}
  {result&&<section>
   <h2>Listo</h2>
   <p className="my-2">{result.created} arqueros importados · {result.duplicates} duplicados omitidos · {result.errors} filas con errores sin importar.</p>
   <a className="primary inline-block" href="#arqueros">Ver arqueros</a>
  </section>}
 </main>
}
