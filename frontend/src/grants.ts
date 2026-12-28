import {api} from './api.ts'
import {assertDataReady} from './sessionData'
import type {Grant} from './grantOptions'
export type {Grant} from './grantOptions'
export {grantOptions,isExempt} from './grantOptions'
export type Grants={items:Grant[],version:number}
let saved:Grants={items:[],version:0}
export const grants=()=>saved
export async function loadGrants(active=()=>true){const next=await api<Grants>('grants');if(active())saved=next;return next}
export async function saveGrants(next:Grants){assertDataReady(['grants']);saved=await api<Grants>('grants','PUT',next);return saved}
