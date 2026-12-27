import {monthAmount,netFee} from './fees.ts'

export type BillingType={id:string,label:string,description:string,tone:'normal'|'grant'|'exempt'|'missing',order:number,exempt:boolean}
export function billingType(info:Record<string,string>,month:string):BillingType{
 const fee=monthAmount(info,month)??netFee(info)
 const defined=fee!==undefined&&fee.trim()!==''&&Number.isFinite(Number(fee))&&Number(fee)>=0
 const exempt=defined&&Number(fee)===0
 const grant=info.Beca?.trim()
 if(grant&&grant!=='Sin beca')return {id:'grant:'+grant,label:grant,description:'Alumnos con esta beca',tone:'grant',order:1,exempt}
 if(exempt)return {id:'exempt',label:'Exentos sin beca',description:'Mensualidad configurada en $0',tone:'exempt',order:2,exempt:true}
 if(!defined)return {id:'missing',label:'Sin cuota definida',description:'Requieren revisar su mensualidad',tone:'missing',order:3,exempt:false}
 return {id:'normal',label:'Mensualidad normal',description:'Alumnos sin beca',tone:'normal',order:0,exempt:false}
}
