# Etapa 2: captura sin internet — plan

**Spec:** `docs/superpowers/specs/2026-12-28-sin-localstorage-sin-internet-design.md`
Sin commits hasta que el usuario los pida.

Ajuste al spec: sin internet se captura en una **pantalla propia** (Asistencia, Resultados, Pagos), no en las pantallas normales, que necesitan datos que no se guardan.

## Tareas (en `frontend/src/offline/`, cada una con su prueba)

1. `ops.ts`: tipos de captura y `apply(op, datos, force)` → `done` | `same` | `conflict`.
2. `sync.ts`: `flush(ops, io, forced)` sube una por una; conserva conflictos; sin red se detiene.
3. `kit.ts`: `buildKit(...)` solo nombres, lugares y convocados de ±7 días, sin puntos; `usable(who, now)` 24 h.
4. `vault.ts`: AES-GCM con llave no exportable sobre IndexedDB.
5. `outbox.ts`, `OfflineCapture.tsx`, `SyncBar.tsx` y cambios en `session.tsx`.
6. `public/sw.js`: red primero, copia como respaldo, nunca `/api`.
7. Servidor: `me` devuelve el `id` de la cuenta.
