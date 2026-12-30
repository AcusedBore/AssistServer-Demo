import {HeartPulse,ShieldCheck} from 'lucide-react'
import DateField from './DateField'
import {bloodTypes,insuranceStates,medicalKeys as keys,medicalPrivacyReady} from './medical'
import './medical.css'

export default function MedicalFields({info,change}:{info:Record<string,string>,change:(key:string,value:string)=>void}){
 if(!medicalPrivacyReady())return <details className="medical-section" open><summary><span className="medical-heading"><HeartPulse size={20}/>Ficha médica y seguro</span></summary><p className="mb-4 text-sm">La ficha médica estará disponible cuando se actualice la API con el filtro de privacidad. Puedes guardar el resto de la ficha.</p></details>
 const insured=info[keys.insured]??''
 function text(label:string,key:string,placeholder:string){
  return <label>{label}<textarea name={key} rows={2} maxLength={1000} value={info[key]??''} placeholder={placeholder} onChange={e=>change(key,e.target.value)}/></label>
 }
 return <details className="medical-section" open>
  <summary><span className="medical-heading"><HeartPulse size={20}/>Ficha médica y seguro</span></summary>
  <small className="mb-4">Información proporcionada por la persona o su tutor. Deja sin informar lo que no se conozca.</small>
  <div className="medical-panel">
   <div className="inputs">
    <label>Tipo de sangre<select name={keys.blood} value={info[keys.blood]??''} onChange={e=>change(keys.blood,e.target.value)}><option value="">Sin informar</option>{bloodTypes.map(type=><option key={type}>{type}</option>)}</select></label>
    {text('Alergias',keys.allergies,'Alimentos, medicamentos u otras alergias informadas')}
    {text('Condiciones médicas',keys.conditions,'Condiciones que la academia debe conocer')}
    {text('Medicamentos de uso habitual',keys.medications,'Nombre e indicaciones informadas por la persona')}
    {text('Lesiones o restricciones para entrenar',keys.restrictions,'Lesiones, limitaciones o precauciones informadas')}
    {text('Observaciones médicas',keys.notes,'Información adicional relevante')}
   </div>
  </div>
  <div className="medical-insurance">
   <h4 className="medical-heading"><ShieldCheck size={18}/>Seguro</h4>
   <div className="inputs">
    <label>¿Tiene seguro?<select name={keys.insured} value={insured} onChange={e=>change(keys.insured,e.target.value)}><option value="">Sin informar</option>{insuranceStates.map(state=><option key={state}>{state}</option>)}</select></label>
    {insured!=='No'&&<>
     <label>Compañía o institución<input name={keys.company} maxLength={150} placeholder="Aseguradora, IMSS, ISSSTE…" value={info[keys.company]??''} onChange={e=>change(keys.company,e.target.value)}/></label>
     <label>Número de seguro o póliza<input name={keys.policy} type="text" maxLength={100} autoComplete="off" placeholder="Conserva letras y ceros iniciales" value={info[keys.policy]??''} onChange={e=>change(keys.policy,e.target.value)}/></label>
     <label>Vigencia hasta (opcional)<DateField name={keys.expires} value={info[keys.expires]??''} onChange={e=>change(keys.expires,e.target.value)}/></label>
    </>}
   </div>
   {insured==='No'&&<small>Al guardar, se quitarán la compañía, el número y la vigencia de seguro que tuviera esta ficha.</small>}
  </div>
 </details>
}
