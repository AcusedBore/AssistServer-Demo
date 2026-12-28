export const roles=['superadmin','owner','admin','coach','viewer'] as const
export type Role=typeof roles[number]

const owners:Role[]=['superadmin','owner']
const managers:Role[]=['superadmin','owner','admin']
const everyone:Role[]=[...roles]

// Único lugar donde se decide qué puede hacer cada perfil.
const rules={
 academies:{manage:['superadmin']},
 users:{read:[...owners,'viewer'],manage:owners},
 archers:{read:[...managers,'viewer'],write:managers,toggle:managers,remove:owners},
 roster:{read:everyone},
 billing:{read:managers,write:managers},
 grants:{read:[...managers,'viewer'],write:owners},
} satisfies Record<string,Record<string,Role[]>>

export type Module=keyof typeof rules
export function can(role:Role,module:Module,action:string):boolean{
 const actions:Record<string,Role[]>=rules[module]
 return Object.hasOwn(actions,action)&&actions[action].includes(role)
}
