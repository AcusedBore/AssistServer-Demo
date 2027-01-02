export default function ArcmLogo({size=40,className='',label=''}:{size?:number,className?:string,label?:string}){
 return <img src="/arcm-logo.svg" width={size} height={size} alt={label} className={'shrink-0 '+className}/>
}
