// Claro, oscuro o según el dispositivo. Se recuerda en una cookie de este equipo (no es un dato de la academia).
export type Theme='auto'|'light'|'dark'
const name='arcm_tema'

export const themeFrom=(cookies:string):Theme=>
 (new RegExp('(?:^|; )'+name+'=(light|dark)(?:;|$)').exec(cookies)?.[1] as Theme|undefined)??'auto'
export const themeCookie=(theme:Theme)=>
 `${name}=${theme==='auto'?'':theme}; Max-Age=${theme==='auto'?0:31536000}; Path=/; SameSite=Lax`

// Elegir lo que ya muestra el dispositivo es volver a seguirlo.
export const choose=(wanted:'light'|'dark',systemDark:boolean):Theme=>
 wanted===(systemDark?'dark':'light')?'auto':wanted

// Sin atributo manda el dispositivo (color-scheme en theme.css), y cambia solo cuando cambia el sistema.
export function setTheme(theme:Theme){
 document.cookie=themeCookie(theme)
 if(theme==='auto')delete document.documentElement.dataset.theme
 else document.documentElement.dataset.theme=theme
}
