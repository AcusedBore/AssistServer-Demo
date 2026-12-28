import type {Fields,Kit} from './archers/model.ts'

export type Person={id:string,inactive?:boolean,info:Fields,kits?:Kit[],primary?:number}
export type PersonReport={name:string,kind:string,sections:{title:string,rows:[string,string][]}[]}
const billing=new Set(['Inscripción','Mensualidad','Beca','BecaDescuento','Familia','Semana','Mes','Cuotas','SinCobro'])
export function personReport(person:Person,kind:'Arquero'|'Entrenador',access:{billing:boolean,medical:boolean},division=''):PersonReport{
 const sections:PersonReport['sections']=[]
 const add=(title:string,rows:[string,string][])=>{if(rows.length)sections.push({title,rows})}
 const groups:Record<string,[string,string][]>=Object.fromEntries(['Información general','Contacto de emergencia','Ficha médica y seguro','Padre','Madre','Inscripción, mensualidad y becas','Información deportiva','Datos adicionales'].map(k=>[k,[]]))
 for(const key of ['Nombre','Apellidos','Nacimiento','Género','Celular','Correo','Domicilio',...Object.keys(person.info)]){
  if(groups['Información general'].some(([label])=>label===(key==='Nacimiento'?'Fecha de nacimiento':key)))continue
  const value=person.info[key]?.trim()
  if(!value&&!['Nombre','Apellidos','Nacimiento','Género','Celular','Correo','Domicilio'].includes(key))continue
  if((billing.has(key)||key.startsWith('HorasExtra · ')||key.endsWith('Responsable de mensualidades'))&&!access.billing)continue
  let group='Información general',label=key==='Nacimiento'?'Fecha de nacimiento':key
  if(/^(Médico|Seguro) · /.test(key)){if(!access.medical)continue;group='Ficha médica y seguro'}
  else if(key.startsWith('Padre · ')){group='Padre';label=key.slice(8)}
  else if(key.startsWith('Madre · ')){group='Madre';label=key.slice(8)}
  else if(billing.has(key))group='Inscripción, mensualidad y becas'
  else if(['Modalidad','Perfil','Antigüedad (años)','Categoría'].includes(key))group='Información deportiva'
  else if(/emergencia|Nombre del contacto/.test(key))group='Contacto de emergencia'
  else if(key.startsWith('Extra · ')){group='Datos adicionales';label=key.slice(8)}
  if(!groups[group].some(([existing])=>existing===label))groups[group].push([label,value||'Sin informar'])
 }
 groups['Información general'].push(['Estado',person.inactive?'Inactivo':'Activo'])
 if(division)groups['Información deportiva'].push(['División actual',division])
 Object.entries(groups).forEach(([title,rows])=>add(title,rows))
 if(kind==='Arquero')person.kits?.forEach((kit,i)=>{
  const title='Equipo '+(i+1)+(i===person.primary?' · Principal':'')
  add(title,[['Modalidad',kit.mode],...(kit.name?[['Nombre del equipo',kit.name] as [string,string]]:[]),...Object.entries(kit.data).filter(([,value])=>value.trim()).map(([key,value])=>[key.replace(/^Disparador · /,'Soltador · '),value] as [string,string])])
  kit.history.forEach((entry,j)=>add(title+' · Historial '+(j+1),[['Fecha',entry.date],['Modalidad',entry.mode],['Nombre del equipo',entry.name||'Sin informar'],...Object.entries(entry.data).filter(([,value])=>value.trim())]))
 })
 return {name:[person.info.Nombre,person.info.Apellidos].filter(Boolean).join(' '),kind,sections}
}
