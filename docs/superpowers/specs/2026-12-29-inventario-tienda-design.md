# Inventario y Tienda (aprobado)

## Para qué
Llevar el control de las cosas de la academia y, aparte, de lo que la academia vende. La venta es manual: la app no se conecta a ninguna terminal, solo anota cómo se pagó.

## Enfoque
Registros `docs` existentes (sin tablas nuevas). Una venta guarda existencia y venta en un solo envío con control de versión; si otra persona guardó antes, se vuelve a calcular con datos frescos.

- `inventory.v1`: `{next, items}` — cosas de la academia (ID `AC-0001`).
- `products.v1`: `{next, items}` — productos en venta (ID `PR-0001`).
- `sales.v1.AAAA-MM-DD`: lista de ventas del día.

Cada cosa o producto: nombre, categoría, cantidad, precio (en centavos) con historial de cambios y campos extra (nombre y valor).

## Permisos (los aplica el servidor)
| Perfil | Inventario y productos | Ventas |
|---|---|---|
| Dueño / Superadmin | todo | todos los días; anula |
| Administrador | agrega y edita; no elimina | solo hoy; vende, no anula |
| Entrenador | nada | nada |
| Consulta | lee | lee |

"Hoy" se calcula con la hora de México.

## Fuera de esta versión
Vender sin internet, conexión con terminal de cobro, códigos de barras.
