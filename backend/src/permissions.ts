export const roles=['superadmin','owner','admin','coach'] as const
export type Role=typeof roles[number]

const owners:Role[]=['superadmin','owner']
const managers:Role[]=['superadmin','owner','admin']
const everyone:Role[]=[...roles]

// Único lugar donde se decide qué puede hacer cada perfil.
const rules={
 academies:{manage:['superadmin']},
 users:{manage:owners},
 archers:{read:managers,write:managers,toggle:managers,remove:owners},
 roster:{read:everyone},
 billing:{read:managers,write:managers},
 grants:{read:managers,write:['owner']},
} satisfies Record<string,Record<string,Role[]>>

export type Module=keyof typeof rules
export function can(role:Role,module:Module,action:string):boolean{
 const actions:Record<string,Role[]>=rules[module]
 return Object.hasOwn(actions,action)&&actions[action].includes(role)
}
