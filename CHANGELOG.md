# Historial de entregas

## 0.2.0 — Preparada, pendiente de aprobación y publicación

Cambios adicionales preparados para revisión:

- Sin internet: el Superadministrador también recibe el aviso y captura dentro de una academia, con cada captura ligada a ella. El aviso aparece además cuando hay señal pero el servidor no contesta. Requiere actualizar API y frontend.

- Soporte: el Superadministrador puede cerrar y reabrir controles y competencias en la academia seleccionada. Se conserva la protección de eventos cerrados y los permisos del resto de perfiles. Requiere actualizar API y frontend.

- Identidad de ARCM: la A plateada con arco dorado se usa en el acceso, navegación, panel general e iconos de instalación de la PWA.

- PWA de ARCM: manifest e iconos, botón de instalación, apertura en ventana propia y actualización con confirmación del usuario. Caché de archivos de la aplicación, sin respuestas de la API; mantiene las capturas pendientes y permisos existentes. Incluye guía de prueba local y publicación, sin migraciones ni cambios en la API.

- Modo claro y modo oscuro en todas las pantallas. Sigue al dispositivo por defecto y se cambia con un interruptor de sol y luna. La elección se recuerda en una cookie del equipo. El panel general de Superadministrador conserva su diseño.

- Familias de ARCUM: tarjetas más amplias, nombres e importes separados y estados más visibles. Totales familiares con fondo carbón y cantidades de alto contraste, sin paginación dentro de cada familia.

- ARCUM: paleta propia, barra superior y menú con desplazamiento integrado; diseño de tienda y tarjeta completa de cobranza. Mensualidades incorpora contraste explícito en tarjetas seleccionadas y no seleccionadas, indicadores, gráficas y lista de alumnos. El panel de ARCM y las otras academias conservan su tema.

- Tienda: generar PDF mensual, del día actual o de una fecha específica; ventas y abonos limitados al período, con cuentas por cobrar identificadas como saldo actual.
- Venta: seleccionar la tarjeta del artículo para agregarlo al carrito, con indicador de cantidad y límite por existencia.
- Inventario: filtros visibles por categoría con cantidades, combinables con búsqueda y estado activo/inactivo.

Primera entrega identificada de forma conjunta para frontend y backend. Agrupa la base de `main` hasta el PR #44 y añade control de versiones y documentación. El número no certifica que esté publicado en producción.

- Academia: fichas y seguros, familias, becas, mensualidades y horas extra; filtros por división y paginación.
- Deporte: controles y competencias, mínimos por división y género, resultados PDF y cierre/reapertura.
- Tienda: inventario, carrito, ventas, cuentas por cobrar, abonos y reporte mensual PDF.
- Acceso: perfiles Entrenador, Consulta y Tienda, permisos especiales y funciones configurables por academia.
- Almacenamiento: lecturas en memoria, captura pendiente sin conexión y sincronización posterior; carga por pantalla.
- Operación: comprobación automática de versiones, guía de entregas y documentación actualizada del backend.

Este PR no modifica rutas, permisos, tablas ni el comportamiento de la aplicación. Las funciones anteriores describen la base ya integrada, no funcionalidades nuevas de este PR.

## 0.1.0 — Histórico sin etiquetas de entrega

Los paquetes usaban este número antes de establecer el control conjunto. Para identificar esas publicaciones hay que consultar sus commits y los registros de Vercel y Supabase; no se les asignan retrospectivamente fechas o etiquetas.
