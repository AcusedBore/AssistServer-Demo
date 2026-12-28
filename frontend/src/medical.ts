export const bloodTypes=['A+','A-','B+','B-','AB+','AB-','O+','O-','Desconocido']
export const insuranceStates=['Sí','No','Desconocido']
let privacyReady=false
export const medicalPrivacyReady=()=>privacyReady
export const setMedicalPrivacyReady=(value:boolean)=>{privacyReady=value}
export const medicalKeys={
 blood:'Médico · Tipo de sangre',allergies:'Médico · Alergias',conditions:'Médico · Condiciones médicas',
 medications:'Médico · Medicamentos',restrictions:'Médico · Lesiones o restricciones',notes:'Médico · Observaciones',
 insured:'Seguro · Estado',company:'Seguro · Compañía',policy:'Seguro · Número de seguro o póliza',expires:'Seguro · Vigencia'
} as const

export function medicalInfo(info:Record<string,string>){
 const next={...info}
 for(const key of Object.values(medicalKeys)){
  if(!(key in next))continue
  next[key]=next[key].trim()
  if(next[key].length>1000)throw Error('Los datos médicos y del seguro deben tener hasta 1,000 caracteres por campo.')
 }
 const blood=next[medicalKeys.blood],insured=next[medicalKeys.insured],expires=next[medicalKeys.expires]
 if(blood&&!bloodTypes.includes(blood))throw Error('Selecciona un tipo de sangre de la lista.')
 if(insured&&!insuranceStates.includes(insured))throw Error('Selecciona si tiene seguro.')
 if(insured==='No')for(const key of [medicalKeys.company,medicalKeys.policy,medicalKeys.expires])delete next[key]
 else if(expires&&!/^\d{4}-\d{2}-\d{2}$/.test(expires))throw Error('Revisa la fecha de vigencia del seguro.')
 return next
}
