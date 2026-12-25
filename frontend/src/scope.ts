// Separa lo que aún se guarda en el navegador según la academia de la sesión.
const id=globalThis.sessionStorage?.getItem('assist.academy')
export const base='assistserver.'+(id||'arcum')+'.'
