import {useEffect,useRef,useState} from 'react'
import {Download,X,UserRound,HeartPulse,ShieldCheck,UsersRound,Phone,Mail,MapPin,Target,Wallet,ClipboardList,BowArrow,CalendarDays,FileText,LockKeyhole,Pencil} from 'lucide-react'
import {academy} from './academy'
import {personReport,type Person} from './personReport'
import {currentRole} from './Actions'
import {rights} from './records'
import {medicalPrivacyReady} from './medical'
import {fail} from './popup'
import {category} from './Categories'
import {age} from './archers/model'
import './personSheet.css'

function presentation(title:string){
 if(title==='Ficha médica y seguro')return {Icon:HeartPulse,tone:'rose',subtitle:'Salud, cuidados y cobertura'}
 if(title==='Contacto de emergencia')return {Icon:ShieldCheck,tone:'amber',subtitle:'A quién contactar si se necesita'}
 if(title==='Padre'||title==='Madre')return {Icon:UsersRound,tone:'violet',subtitle:'Datos de la familia'}
 if(title==='Inscripción, mensualidad y becas')return {Icon:Wallet,tone:'teal',subtitle:'Cuotas y beneficios asignados'}
 if(title==='Información deportiva')return {Icon:Target,tone:'blue',subtitle:'Perfil dentro de la academia'}
 if(title.startsWith('Equipo'))return {Icon:BowArrow,tone:'blue',subtitle:title.includes('Historial')?'Configuración anterior':'Configuración y material deportivo'}
 return {Icon:title==='Información general'?UserRound:ClipboardList,tone:'blue',subtitle:title==='Información general'?'Datos personales y de contacto':'Información complementaria'}
}
function displayValue(label:string,value:string){
 if((label==='Fecha de nacimiento'||label==='Seguro · Vigencia')&&/^\d{4}-\d{2}-\d{2}$/.test(value))return value.split('-').reverse().join('/')
 return value
}

export default function PersonSheet({person,kind,close,onEdit}:{person:Person,kind:'Arquero'|'Entrenador',close:()=>void,onEdit?:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[busy,setBusy]=useState(false)
 useEffect(()=>{dialog.current?.showModal()},[])
 const report=personReport(person,kind,{billing:rights(currentRole()).billing,medical:medicalPrivacyReady()&&(kind==='Arquero'||currentRole()!=='Entrenador')},kind==='Arquero'?category(person.info.Nacimiento,new Date().getFullYear()):'')
 const initials=[person.info.Nombre,person.info.Apellidos].filter(Boolean).map(s=>s.trim()[0]).join('').slice(0,2)
 const info=person.info,years=info.Nacimiento?age(info.Nacimiento,new Date()):null
 const modality=person.kits?.[person.primary??0]?.mode||info.Modalidad
 const division=kind==='Arquero'?category(info.Nacimiento,new Date().getFullYear()):''
 async function download(){
  setBusy(true)
  try{
   const {personPdf}=await import('./personPdf')
   const bytes=await personPdf(report,academy().name)
   const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}))
   const link=document.createElement('a');link.href=url;link.download='Ficha-'+report.name.replace(/[^\p{L}\p{N} -]/gu,'')+'.pdf'
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  }catch(error){fail('No se pudo descargar la ficha. '+(error as Error).message)}
  finally{setBusy(false)}
 }
 return <dialog ref={dialog} className="person-sheet" aria-labelledby="person-sheet-title" onCancel={e=>{e.preventDefault();close()}}>
  <div className="sheet-toolbar"><span><FileText size={17}/> Ficha de {kind.toLowerCase()}</span><button type="button" className="sheet-close" aria-label="Cerrar ficha" onClick={close}><X size={20}/></button></div>
  <div className="sheet-content">
   <header className="sheet-hero">
    <div className="sheet-identity"><div className="sheet-avatar" aria-hidden="true">{initials||<UserRound/>}</div><div className="sheet-identity-copy"><p className="sheet-eyebrow">{academy().name}</p><h2 id="person-sheet-title">{report.name}</h2><div className="sheet-badges"><span>{kind}</span><span className={person.inactive?'sheet-inactive':'sheet-active'}><i/>{person.inactive?'Inactivo':'Activo'}</span>{info.Perfil&&<span>{info.Perfil}</span>}</div></div></div>
    <div className="sheet-facts"><div><CalendarDays size={19}/><span>Edad<strong>{years===null?'Sin informar':years+' años'}</strong></span></div><div><Target size={19}/><span>{kind==='Arquero'?'División actual':'Rol en la academia'}<strong>{division||'Entrenador'}</strong></span></div>{kind==='Arquero'&&<div><BowArrow size={19}/><span>Modalidad principal<strong>{modality||'Sin informar'}</strong></span></div>}</div>
   </header>
   {(info.Celular||info.Correo||info.Domicilio)&&<div className="sheet-contact">{([{Icon:Phone,key:'Celular'},{Icon:Mail,key:'Correo'},{Icon:MapPin,key:'Domicilio'}]).map(({Icon,key})=>info[key]?<div key={key}><Icon size={16}/><span>{info[key]}</span></div>:null)}</div>}
   <div className="sheet-section-label"><span>INFORMACIÓN DE LA FICHA</span><span><LockKeyhole size={12}/> Solo consulta</span></div>
   <div className="sheet-cards">{report.sections.map(section=>{
    const {Icon,tone,subtitle}=presentation(section.title)
    return <section key={section.title} className={'sheet-card sheet-tone-'+tone}>
     <div className="sheet-card-heading"><span className="sheet-card-icon"><Icon size={20}/></span><div><h3>{section.title}</h3><p>{subtitle}</p></div></div>
     <dl>{section.rows.map(([label,value])=>{
      const empty=value==='Sin informar',long=value.length>65||/Observaciones|Domicilio|Correo|Alergias|Condiciones|Lesiones|Medicamentos/.test(label)
      return <div key={label} className={'sheet-field'+(long?' sheet-field-wide':'')}><dt>{label.replace(/^Médico · /,'')}</dt><dd className={empty?'sheet-empty':undefined}>{displayValue(label,value)}</dd></div>
     })}</dl>
    </section>
   })}</div>
  </div>
  <footer className="sheet-footer"><span><FileText size={16}/> Ficha completa</span><div>{onEdit&&rights(currentRole())[kind==='Arquero'?'archers':'toggle']?<button type="button" className="sheet-secondary" disabled={busy} onClick={onEdit}><Pencil size={16}/>Editar ficha</button>:<button type="button" className="sheet-secondary" onClick={close}>Cerrar</button>}<button type="button" className="sheet-download" disabled={busy} onClick={()=>void download()}><Download size={17}/>{busy?'Generando…':'Descargar PDF'}</button></div></footer>
 </dialog>
}
