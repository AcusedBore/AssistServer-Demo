export const roles=['superadmin','owner','admin','coach','seller','viewer'] as const
export type Role=typeof roles[number]

const owners:Role[]=['superadmin','owner']
const managers:Role[]=['superadmin','owner','admin']
const everyone:Role[]=[...roles]
// Tienda solo vende: no entra a fichas, asistencia ni cobranza.
const staff=everyone.filter(role=>role!=='seller')

// Permisos especiales que se suman al perfil base de una persona. Las mismas claves que en la aplicación.
export const permissions=['vender','cuentas','inventario','mensualidades','arqueros','eventos','finanzas'] as const
export type Permission=typeof permissions[number]
const fits:Record<Permission,Role[]>={vender:['coach'],cuentas:['coach','seller'],inventario:['coach','seller'],
 mensualidades:['coach'],arqueros:['coach'],eventos:['coach'],finanzas:['admin']}
export const allowedFor=(role:Role,list:readonly string[]=[])=>permissions.filter(p=>list.includes(p)&&fits[p].includes(role))

// Único lugar donde se decide qué puede hacer cada perfil.
const rules={
 academies:{manage:['superadmin']},
 users:{read:[...owners,'viewer'],manage:owners},
 docs:{use:everyone},
 archers:{read:staff,write:managers,toggle:managers,remove:owners},
 roster:{read:staff},
 billing:{read:managers,write:managers},
 grants:{read:[...managers,'viewer'],write:owners},
} satisfies Record<string,Record<string,Role[]>>

export type Module=keyof typeof rules
export function can(role:Role,module:Module,action:string,extra:readonly string[]=[]):boolean{
 if(module==='archers'&&(action==='write'||action==='toggle')&&extra.includes('arqueros'))return true
 const actions:Record<string,Role[]>=rules[module]
 return Object.hasOwn(actions,action)&&actions[action].includes(role)
}
