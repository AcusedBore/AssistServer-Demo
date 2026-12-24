# AssistServer Demo

Gestión de academias de tiro con arco y reportes digitales. ARCUM es la primera academia piloto.

## Inicio en React

Con Node.js 24 y npm, desde la raíz del repositorio

```sh
cd frontend
npm ci
npm test
npm run dev
```

Para generar la versión estática, ejecuta `npm run build` en frontend. La salida es `frontend/dist`. Puedes revisarla con `npm run preview`.

Esta primera entrega contiene el panel de inicio con datos ficticios. Cada persona cuenta una vez al día y una vez por campo visitado. La suma de ambos campos puede superar el total diario.

## Migración gradual

El panel funciona sin credenciales. Los datos de prueba se aíslan en `frontend/src/demo.ts`. La futura API de NestJS gestionará el acceso por academia y rol a Microsoft SQL Server. Las credenciales de base de datos se mantendrán en el servidor.

La beta anterior permanece independiente. Aún no se han migrado cuentas ni datos.
