// Lee Excel o CSV en memoria, propone a qué campo va cada columna y convierte las filas en fichas.
// El archivo no se guarda, no se ejecutan fórmulas y nada sale del servidor.
import {unzipSync} from 'fflate'
import readXlsxFile from 'read-excel-file/node'
import {normalize} from './crypto.js'
import type {ArcherData} from './store.js'

export const maxBytes=10*1024*1024
const maxRows=20000,maxColumns=100,maxExpanded=80*1024*1024

export class ImportError extends Error{}

const parents=['Padre','Madre'].flatMap(p=>['Nombre','Apellidos','Celular','Correo'].map(f=>[p+' · '+f,p+': '+f.toLowerCase()]))
export const targets=([
 ['nombreCompleto','Nombre completo'],['Nombre','Nombre(s)'],['Apellidos','Apellidos'],['apellidoPaterno','Apellido paterno'],
 ['apellidoMaterno','Apellido materno'],['Nacimiento','Fecha de nacimiento'],['Género','Género'],['Celular','Celular'],['Correo','Correo'],
 ['Domicilio','Domicilio'],['Contacto de emergencia','Contacto de emergencia'],['Teléfono de emergencia','Teléfono de emergencia'],
 ['Observaciones','Observaciones'],...parents,['Modalidad','Modalidad'],['Perfil','Perfil'],['Antigüedad (años)','Antigüedad (años)'],
 ['Inscripción','Inscripción'],['Mensualidad','Mensualidad'],['Beca','Beca'],['Semana','Días por semana'],['Mes','Días al mes'],
 ['Familia','Grupo familiar'],['extra','Guardar como dato extra'],['ignorar','No importar']
] as string[][]).map(([key,label])=>({key,label}))
export const targetKeys=new Set(targets.map(t=>t.key))

const synonyms:Record<string,string[]>={
 nombreCompleto:['nombre completo','arquero','alumno','atleta','deportista','nombre y apellidos','nombre del alumno','nombre del arquero'],
 Nombre:['nombre','nombres','nombre s','first name'],
 Apellidos:['apellidos','apellido','last name'],
 apellidoPaterno:['apellido paterno','paterno','ap paterno','primer apellido'],
 apellidoMaterno:['apellido materno','materno','ap materno','segundo apellido'],
 Nacimiento:['fecha de nacimiento','nacimiento','f nacimiento','fecha nac','fec nac','f nac','cumpleanos','birth date'],
 Género:['genero','sexo','rama'],
 Celular:['celular','telefono','tel','cel','whatsapp','movil','numero de telefono'],
 Correo:['correo','email','e mail','mail','correo electronico'],
 Domicilio:['domicilio','direccion'],
 'Contacto de emergencia':['contacto de emergencia','contacto emergencia','en caso de emergencia'],
 'Teléfono de emergencia':['telefono de emergencia','tel emergencia','telefono emergencia'],
 Observaciones:['observaciones','notas','comentarios'],
 'Padre · Nombre':['padre','nombre del padre','nombre padre','papa'],
 'Madre · Nombre':['madre','nombre de la madre','nombre madre','mama'],
 'Padre · Celular':['celular del padre','telefono del padre','tel padre','cel padre'],
 'Madre · Celular':['celular de la madre','telefono de la madre','tel madre','cel madre'],
 'Padre · Correo':['correo del padre','email padre'],
 'Madre · Correo':['correo de la madre','email madre'],
 Modalidad:['modalidad','arco','tipo de arco','disciplina'],
 Perfil:['perfil'],
 'Antigüedad (años)':['antiguedad','anos de experiencia','experiencia','anos practicando'],
 Inscripción:['inscripcion','cuota de inscripcion'],
 Mensualidad:['mensualidad','cuota','cuota mensual','pago mensual','colegiatura'],
 Beca:['beca','tipo de beca'],
 Semana:['dias por semana','dias a la semana'],
 Mes:['dias al mes','dias por mes'],
 Familia:['familia','grupo familiar']
}
const clean=(text:string)=>normalize(text).replace(/[^a-z0-9]+/g,' ').trim()
const byHeader=new Map(Object.entries(synonyms).flatMap(([key,names])=>names.map(n=>[n,key] as const)))

// Fechas: ISO, día/mes/año (uso en México) o número de serie de Excel.
export function parseDate(text:string,today=new Date()):string|null{
 const value=text.trim()
 let y:number,m:number,d:number,match
 if(match=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(value))[,y,m,d]=match.map(Number)
 else if(match=/^(\d{1,2})[-/. ](\d{1,2}|[a-záéíóú]{3,})[-/. ](\d{2}|\d{4})$/i.exec(value)){
  d=Number(match[1])
  m=Number(match[2])||['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'].indexOf(normalize(match[2]).slice(0,3))+1
  y=Number(match[3])
  if(match[3].length===2)y+=y>today.getFullYear()%100?1900:2000
 }else if(/^\d{5}(\.\d+)?$/.test(value)){
  const serial=new Date(Date.UTC(1899,11,30)+Math.floor(Number(value))*86400000)
  y=serial.getUTCFullYear();m=serial.getUTCMonth()+1;d=serial.getUTCDate()
 }else return null
 const date=new Date(Date.UTC(y,m-1,d))
 if(y<1900||date>today||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null
 return date.toISOString().slice(0,10)
}
export function parseMoney(text:string):string|null{
 const value=text.replace(/mxn|[$\s]/gi,'').replace(/,(?=\d{3}(\D|$))/g,'').replace(',','.')
 return /^\d+(\.\d+)?$/.test(value)?String(Math.round(Number(value)*100)/100):null
}
const modeOf=(text:string)=>{
 const v=clean(text)
 return v.includes('compuesto')||v.includes('compound')?'Compuesto':v.includes('bare')?'Barebow':v.includes('recurv')||v.includes('olimpico')?'Recurvo Olímpico':null
}

// Cuando el encabezado no dice nada, se mira el contenido. Ante la duda, se deja como dato extra.
const genders=['h','m','f','hombre','mujer','masculino','femenino','masc','fem','varonil','femenil']
const relatives=/\b(tutor|padre|madre|papa|mama|emergencia|entrenador|coach|profesor|maestro|responsable)\b/
type Looks=(values:string[],header:string,total:number)=>boolean
const most=(values:string[],test:(v:string)=>boolean)=>values.filter(test).length>=values.length*0.8
const varied=(values:string[])=>new Set(values.map(normalize)).size>=values.length*0.6
const looks:[string,Looks][]=[
 ['Correo',v=>most(v,x=>/^\S+@\S+\.\S+$/.test(x))],
 ['Celular',v=>most(v,x=>/^\+?[\d ()-]{10,17}$/.test(x)&&x.replace(/\D/g,'').length>=10)],
 ['Nacimiento',v=>most(v,x=>parseDate(x)!==null)],
 ['Modalidad',v=>most(v,x=>modeOf(x)!==null)],
 // Una columna llena solo de "M" puede ser una talla: hace falta otro valor que lo confirme.
 ['Género',v=>most(v,x=>genders.includes(clean(x)))&&v.some(x=>clean(x)!=='m'&&genders.includes(clean(x)))],
 ['Familia',v=>most(v,x=>/^(familia|fam\.?|los|las)\s+\p{L}/iu.test(x))],
 ['Mensualidad',(v,header)=>{
  const amounts=v.map(parseMoney).filter(x=>x!==null).map(Number)
  if(amounts.length<v.length*0.8||!amounts.every(n=>n>=100&&n<=100000))return false
  // Con un encabezado de dinero basta; si no, deben parecer cuotas: redondas y repetidas.
  return /\b(paga|pago|cuota|costo|precio|mensual|cobro|importe|monto)/.test(header)||v.some(x=>x.includes('$'))||
   (amounts.every(n=>n%50===0&&(n<1900||n>2100))&&new Set(amounts).size<=amounts.length/2)
 }],
 ['nombreCompleto',(v,_,total)=>v.length>=total*0.8&&varied(v)&&
  most(v,x=>/^\p{Lu}[\p{L}'.-]*,?(\s+(de|del|la|las|los|y|\p{Lu}[\p{L}'.-]*,?)){1,5}$/u.test(x))]
]
const names=['nombreCompleto','Nombre','Apellidos','apellidoPaterno','apellidoMaterno']

export function propose(headers:string[],rows:string[][]):string[]{
 const used=new Set<string>()
 const mapping=headers.map(h=>{
  const key=byHeader.get(clean(h))
  if(!key||used.has(key))return ''
  used.add(key);return key
 })
 if(names.some(n=>used.has(n)))used.add('nombreCompleto')
 const sampled=rows.slice(0,200)
 return mapping.map((key,i)=>{
  if(key)return key
  const sample=sampled.map(r=>(r[i]??'').trim()).filter(Boolean)
  if(!sample.length)return 'ignorar'
  const header=clean(headers[i])
  if(relatives.test(header))return 'extra'
  const found=looks.find(([target,test])=>!used.has(target)&&!(target==='nombreCompleto'&&/\bcontacto\b/.test(header))&&test(sample,header,sampled.length))
  if(!found)return 'extra'
  used.add(found[0]);return found[0]
 })
}

export type Converted={data:ArcherData,errors:string[]}
export function convert(headers:string[],row:string[],mapping:string[],genderHasH:boolean):Converted{
 const info:Record<string,string>={Perfil:'Regular'},errors:string[]=[]
 const parts:Record<string,string>={}
 let mode='Recurvo Olímpico'
 mapping.forEach((target,i)=>{
  const value=(row[i]??'').trim()
  if(!value||target==='ignorar')return
  const header=headers[i]||'Columna '+(i+1)
  if(target==='extra')info['Extra · '+header.slice(0,50)]=value
  else if(['nombreCompleto','apellidoPaterno','apellidoMaterno'].includes(target))parts[target]=value
  else if(target==='Nacimiento'){
   const date=parseDate(value)
   if(date)info.Nacimiento=date;else errors.push('Fecha de nacimiento no válida: '+value)
  }else if(target==='Mensualidad'||target==='Inscripción'){
   const amount=parseMoney(value)
   if(amount!==null)info[target]=amount;else errors.push(header+' no es un importe: '+value)
  }else if(target==='Género'){
   const v=clean(value)
   const gender=['h','hombre','masculino','masc','varonil'].includes(v)?'Masculino':
    ['f','femenino','fem','mujer','femenil'].includes(v)?'Femenino':v==='m'?(genderHasH?'Femenino':'Masculino'):''
   if(gender)info.Género=gender;else info['Extra · '+header.slice(0,50)]=value
  }else if(target==='Modalidad'){
   const found=modeOf(value)
   if(found)mode=found;else info['Extra · '+header.slice(0,50)]=value
  }else info[target]=value
 })
 const last=[parts.apellidoPaterno,parts.apellidoMaterno].filter(Boolean).join(' ')
 if(last&&!info.Apellidos)info.Apellidos=last
 if(parts.nombreCompleto&&(!info.Nombre||!info.Apellidos)){
  const [before,after]=parts.nombreCompleto.split(',').map(s=>s.trim())
  const words=parts.nombreCompleto.split(/\s+/)
  // "Apellidos, Nombre", o los dos últimos términos como apellidos si hay tres o más.
  const cut=words.length>=3?words.length-2:1
  info.Nombre||=after||words.slice(0,cut).join(' ')
  info.Apellidos||=after?before:words.slice(cut).join(' ')
 }
 if(!info.Nombre)errors.push('Falta el nombre')
 if(!info.Apellidos)errors.push('Faltan los apellidos')
 return {data:{info,kits:[{mode,name:'',data:{},history:[]}],primary:0},errors}
}
export function convertAll(headers:string[],rows:string[][],mapping:string[]){
 const gender=mapping.indexOf('Género')
 const hasH=gender>=0&&rows.some(r=>['h','hombre'].includes(clean(r[gender]??'')))
 return rows.map(row=>convert(headers,row,mapping,hasH))
}

export function parseCsv(text:string):string[][]{
 const first=text.slice(0,text.indexOf('\n')+1||text.length)
 const delimiter=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0]
 const rows:string[][]=[]
 let row:string[]=[],cell='',quoted=false
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(quoted){
   if(c!=='"')cell+=c
   else if(text[i+1]==='"'){cell+='"';i++}
   else quoted=false
  }else if(c==='"'&&!cell)quoted=true
  else if(c===delimiter){row.push(cell);cell=''}
  else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell=''}
  else if(c!=='\r')cell+=c
  if(rows.length>maxRows+50)break
 }
 if(cell||row.length){row.push(cell);rows.push(row)}
 return rows
}

function table(name:string,all:string[][]){
 const filled=all.map(r=>r.map(c=>c.trim().slice(0,2000))).filter(r=>r.some(Boolean))
 // La fila de encabezados es la que más nombres conocidos tiene; arriba puede haber títulos.
 const score=(r:string[])=>r.filter(c=>byHeader.has(clean(c))).length*10+Math.min(r.filter(Boolean).length,9)
 let header=0
 filled.slice(0,10).forEach((r,i)=>{if(score(r)>score(filled[header]))header=i})
 const headers=filled[header]??[],rows=filled.slice(header+1)
 if(rows.length>maxRows)throw new ImportError(`La hoja "${name}" tiene más de ${maxRows} filas`)
 if(headers.length>maxColumns)throw new ImportError(`La hoja "${name}" tiene más de ${maxColumns} columnas`)
 const width=Math.max(headers.length,...rows.slice(0,200).map(r=>r.length))
 const full=Array.from({length:Math.min(width,maxColumns)},(_,i)=>headers[i]??'')
 const trimmed=rows.map(r=>full.map((_,i)=>r[i]??''))
 return {name,headers:full,rows:trimmed,mapping:propose(full,trimmed)}
}

function expandedSize(buffer:Buffer){
 let total=0
 unzipSync(buffer,{filter:file=>{total+=file.originalSize;return false}})
 return total
}
export async function readFile(buffer:Buffer,fileName:string){
 if(!buffer.length)throw new ImportError('El archivo está vacío')
 if(buffer.length>maxBytes)throw new ImportError('El archivo pasa de 10 MB')
 let sheets
 if(/\.csv$/i.test(fileName)){
  let text=buffer.toString('utf8')
  if(text.includes('\uFFFD'))text=buffer.toString('latin1')
  sheets=[table('CSV',parseCsv(text.replace(/^\uFEFF/,'')))]
 }else if(/\.xlsx$/i.test(fileName)){
  let book
  try{
   if(expandedSize(buffer)>maxExpanded)throw new ImportError('El archivo es demasiado grande al abrirlo')
   book=await readXlsxFile(buffer)
  }catch(error){
   if(error instanceof ImportError)throw error
   throw new ImportError('No se pudo leer el Excel. Guárdalo de nuevo como .xlsx')
  }
  sheets=book.map(({sheet,data})=>table(sheet,data.map(row=>row.map(cell=>
   cell===null||cell===undefined?'':(cell as unknown) instanceof Date?(cell as unknown as Date).toISOString().slice(0,10):String(cell)))))
 }else throw new ImportError('Usa un archivo .xlsx o .csv (un .xls antiguo se puede guardar como .xlsx)')
 sheets=sheets.filter(s=>s.rows.length)
 if(!sheets.length)throw new ImportError('No se encontraron filas con datos')
 return sheets
}
