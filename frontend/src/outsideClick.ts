// Toda ventana se cierra al dar clic fuera de su cuadro. Se manda el mismo aviso que con Esc,
// así cada una decide: la que tiene cambios sin guardar pregunta antes y la que está guardando no se cierra.
const outside=(dialog:Element,e:MouseEvent)=>{
 if(!(e.target instanceof HTMLDialogElement)||e.target!==dialog)return false
 const r=dialog.getBoundingClientRect()
 return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom
}
// Con una lista abierta, el primer clic fuera solo cierra la lista.
const listOpen=(dialog:Element)=>CSS.supports('selector(select:open)')&&!!dialog.querySelector('select:open')

let pressed:Element|undefined
document.addEventListener('pointerdown',e=>{
 const d=e.target
 pressed=d instanceof HTMLDialogElement&&outside(d,e)&&!listOpen(d)?d:undefined
},true)
// Solo cuenta si también empezó fuera: arrastrar al seleccionar texto no cierra nada.
document.addEventListener('click',e=>{
 const d=pressed
 pressed=undefined
 if(!(d instanceof HTMLDialogElement)||!d.open||!outside(d,e))return
 if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close()
},true)
