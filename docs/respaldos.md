# Respaldos y restauración

Estado verificado el 29 de diciembre de 2026 en el panel de Supabase del proyecto ARCM.

## Situación actual

- **No hay respaldos automáticos.** El plan gratis de Supabase no los incluye: no hay frecuencia, retención ni último respaldo que comprobar.
- **La restauración no se ha probado**, porque no existe ninguna copia.
- Si hoy se borrara o dañara la base, los datos de las academias no se podrían recuperar.

## Qué hace falta para recuperar los datos

1. Una copia de la base: el esquema `central` (cuentas, academias, sesiones y bitácora) y el esquema de cada academia.
2. La llave `ARCM_MASTER_KEY`. Sin ella la copia no se puede leer. Supabase no permite volver a ver un secreto ya guardado, así que debe existir otra copia en un gestor de contraseñas, además de `backend/.env`. Nunca en Git.

## Opciones

| Opción | Costo | Qué da | Pendiente |
|---|---|---|---|
| Plan Pro de Supabase | De pago (revisar el precio vigente antes de activarlo) | Respaldo diario con 7 días de retención | Aprobarlo y probar una restauración |
| Exportación propia programada | Sin cuota | Copia cuando se ejecute, guardada donde el equipo decida | Crear el script, elegir un lugar privado y probar la restauración |

La copia **no** debe guardarse en este repositorio ni en los artefactos de GitHub Actions: el repositorio es público.

## Al probar la restauración

- Restaurar en un proyecto o base aparte, nunca sobre producción.
- Comprobar que se leen fichas, asistencias, pagos y resultados, y que una academia no ve los datos de otra.
- Anotar cuánto tardó, cuántas horas de datos podrían perderse, quién es responsable y cómo se avisa si un respaldo falla.
