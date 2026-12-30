# Versiones y publicaciones

`VERSION` identifica la entrega del repositorio. Frontend y backend, incluidos sus `package-lock.json`, deben usar el mismo número. Un número común agrupa código compatible; **no demuestra que ambos componentes estén publicados**.

La primera versión conjunta preparada es `0.2.0`. No hay una publicación de producción comprobada para ella en este registro.

## Preparar una entrega

Desde la raíz, después de actualizar la rama de trabajo con `main`, conservando cualquier trabajo local:

```sh
node scripts/version.mjs check
node scripts/version.mjs set 0.2.1
node scripts/version.mjs info
node --test scripts/version.test.mjs
```

`set` cambia `VERSION` y las versiones raíz de los dos paquetes y sus locks, sin actualizar dependencias. `info` muestra versión, commit y si hay cambios locales; no lee secretos. Requiere Git disponible en PATH. Si no está disponible, consultar el commit con la ruta de tu instalación de Git y `--no-pager log -1` y anotarlo manualmente.

- Incrementar el último número para correcciones compatibles y el intermedio para funciones compatibles. Revisar expresamente cambios incompatibles y migraciones: el número no garantiza compatibilidad.
- Actualizar `CHANGELOG.md` y ejecutar las pruebas y compilaciones de ambos paquetes, incluida `npm run funcion` cuando corresponda.
- Hacer commit y abrir un PR de `samuel` hacia `main`. CI comprueba las versiones. El equipo aprueba e integra.
- Una entrega puede agrupar varios commits revisados; no hace falta una versión por commit.

## Etiquetar el código aprobado

Después de integrar el PR, comprobar el commit final de `main` y que el árbol esté limpio. Crear una etiqueta anotada una sola vez, apuntando al código aprobado:

```sh
git switch main
git pull --ff-only
node scripts/version.mjs check
node scripts/version.mjs info
git tag -a v0.2.0 -m "ARCM 0.2.0: entrega aprobada"
git push origin v0.2.0
```

Sustituir el número por el de la entrega. Si `main` ya tiene cambios posteriores, usar un checkout aislado del commit aprobado antes de etiquetar. No reemplazar ni mover etiquetas publicadas. El script y CI no etiquetan, integran ni despliegan.

## Registro de producción

Agregar aquí, mediante PR, un registro por entrega con estos datos. Las publicaciones anteriores todavía deben inventariarse desde los paneles.

| Dato | Qué registrar |
|---|---|
| Entrega | Versión y etiqueta, si existe |
| Código aprobado | SHA completo y enlace al PR |
| Página | SHA realmente publicado y enlace al despliegue de Vercel |
| API | SHA usado para generar la función y hora UTC del despliegue confirmado en Supabase |
| Base | Migraciones aplicadas o «no requiere» y respaldo previo cuando corresponda |
| Verificación | Responsable, fecha y recorridos probados por perfil afectado |
| Recuperación | Commit anterior conocido y compatibilidad con la base actual |

El commit que añade el registro puede diferir del desplegado: conservar el SHA real publicado. CI y Vercel correctos no confirman una API actualizada. Seguir [la guía del backend](../backend/README.md).

Coordinar el orden **antes** de integrar: Vercel puede publicar automáticamente al actualizar `main`. Cuando cambien contratos o tablas puede ser necesario preparar la base, publicar una API compatible con la página vigente y después actualizar la página. Este PR solo cambia documentación y herramientas de versiones; no requiere publicar la función ni ejecutar migraciones.

## Volver a una entrega anterior

1. Identificar los commits anteriores de página y API y comprobar compatibilidad con la base actual.
2. Abrir un PR de reversión de código, conservando historial y etiquetas; no forzar un push a `main`.
3. Si cambió la API, generar y publicar la función desde el commit anterior conocido. Revertir Vercel no revierte Supabase.
4. Los cambios de datos y tablas necesitan su propio plan; no restaurar producción ni ejecutar migraciones inversas sin revisar el respaldo y la pérdida de datos.
5. Probar los recorridos afectados y registrar el resultado.

El respaldo y la prueba de recuperación siguen siendo un pendiente separado: [respaldos.md](respaldos.md).
