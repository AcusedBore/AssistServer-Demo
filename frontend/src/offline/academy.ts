// Cada captura y la lista guardada pertenecen a una academia: nunca se usan ni se suben en otra.
import type {Me} from '../api'
import type {Kit} from './kit'
import type {Op} from './ops'

export const captures=(me:Me):me is Me&{id:string}=>!!me.id&&!!me.academy&&['superadmin','owner','admin','coach'].includes(me.role)
// Las anotadas antes de ligarlas no traen academia: eran de quien solo tiene la suya.
export const forAcademy=(ops:Op[],academy:string|undefined)=>academy?ops.filter(op=>!op.academy||op.academy===academy):[]
// El Superadministrador cambia de academia: una lista sin marca podría ser de otra.
export const kitFor=(kit:Kit|null|undefined,me:Me)=>
 kit&&(kit.academy?kit.academy===me.academy?.id:me.role!=='superadmin')?kit:null
