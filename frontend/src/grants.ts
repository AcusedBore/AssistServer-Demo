import {api} from './api.ts'
import type {Grant} from './grantOptions'
export type {Grant} from './grantOptions'
export {grantOptions,isExempt} from './grantOptions'
export type Grants={items:Grant[],version:number}
let saved:Grants={items:[],version:0}
export const grants=()=>saved
export async function loadGrants(){saved=await api<Grants>('grants');return saved}
export async function saveGrants(next:Grants){saved=await api<Grants>('grants','PUT',next);return saved}
