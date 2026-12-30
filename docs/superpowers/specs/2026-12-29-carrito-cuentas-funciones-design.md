# Carrito, cuentas por cobrar, reporte mensual y funciones por academia

## Para qué
Saber cuánto se gana en la tienda y quién debe, y que el Superadministrador decida qué funciones usa cada academia.

## Decisiones
- Los registros nuevos son `docs` cifrados con la llave de cada academia: `accounts.v1`, `costs.v1`, `shop.v1`, `features.v1`. No hay migración de base.
- El costo de compra va aparte (`costs.v1`, con fecha) porque el Administrador no debe verlo.
- Un carrito genera líneas en las ventas del día; el descuento se reparte entre las líneas.
- Cuenta **fiado**: se entrega al guardar (venta del día, "A cuenta"). **Apartado**: se reserva la existencia y la venta se anota al terminar de pagar.
- Dinero recibido = ventas de contado + abonos.
- Solo Dueño/Superadministrador cancela cuentas, da descuento libre, ve costos, ganancia y reporte (Consulta ve, no cambia). El Administrador vende, abre cuentas, registra abonos y aplica el descuento de empleado.
- Funciones apagadas: se ocultan y el servidor no deja guardar en ellas. No se borra ningún dato.
- Sin venta sin internet en esta versión.
