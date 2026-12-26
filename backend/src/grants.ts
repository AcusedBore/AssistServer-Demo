export type Grant={name:string,exempt:boolean,active:boolean}
export const defaultGrants:Grant[]=[
 {name:'Medallista',exempt:true,active:true},
 {name:'Alto rendimiento',exempt:true,active:true},
 {name:'Discapacidad',exempt:true,active:true},
 {name:'Alto rendimiento con pago',exempt:false,active:true}
]
