// ARCUM tiene su paleta propia. ARCM y las demás academias usan el tema general.
export function academyTheme(name?:string|null){
 return name?.trim().toLocaleLowerCase('es-MX')==='arcum'?'arcum':undefined
}
