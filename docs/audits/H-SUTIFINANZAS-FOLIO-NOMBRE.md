# H-SUTIFINANZAS-FOLIO-NOMBRE — folio de 2026, filas nuevas del libro y nombre completo (ADR-136)

Hallazgos del propietario con la primera requisición real del módulo (2026-12-31) y sus órdenes del mismo día.
Datos personales (nombres, correos) fuera del repositorio.

## Qué pasó

- **Folio `REQ-2026-1`.** El contador del folio cuenta sólo las requisiciones guardadas en SutiApp; las de Glide
  no se migraron (la migración del historial sigue pendiente), así que 2026 empezó en 1. En el libro, la última
  requisición de Glide dice `REQ-2026-747` en «REQUISICIÓN» y 746 en «Número de requisición».
- **«No se agregó al libro».** Sí se copió (cola `done` al primer intento, sin error), pero en la **fila 20** de
  «Requisición»: la función usaba `values.append` anclado en la fila 1, y Google toma como «tabla» el bloque de
  filas seguidas desde el ancla, que termina en el primer renglón vacío (la hoja tiene varios entre filas de
  Glide; el primero era la fila 20). Con `INSERT_ROWS` insertó un renglón nuevo ahí: no escribió sobre nada de
  Glide. En «Gasto por secretaría» no hay renglones vacíos y los 2 conceptos sí quedaron hasta abajo.
- **«Nombre» con el nombre corto.** La requisición guarda el nombre para mostrar del perfil
  (`display_name`, si existe); el libro lo copiaba tal cual, y las filas de Glide traen el nombre completo.

## Órdenes del propietario

1. Folio de esa requisición: `REQ-2026-747` (número 747), elegido sabiendo que la última de Glide también dice
   `REQ-2026-747`. Desde el 1 de enero el folio empieza en `REQ-2027-1` (regla del 2026-12-27); ya nadie captura
   en Glide, así que los números no chocan.
2. La fila nueva debe ir debajo de **la última fila que tenga ID**, aunque haya renglones vacíos en medio.
3. «Nombre» y «CAPTURÓ» con el nombre completo, como está en la ficha.
4. Mover la fila de esa requisición al final de «Requisición»; commit y push del cambio de la función.

## Función `sutifinanzas-requisiciones` (v3 → v4) — `sheet.mjs`

- `appendIndex(header, keys, removed)`: índice del renglón justo debajo de la última fila con valor en la
  primera columna llave («ID» / «🔒 Row ID Requisición»; la clave en las listas); descuenta las filas que se
  borran antes en el mismo paso.
- `insertRows(sheetId, index, rows)`: `insertDimension` (formato del renglón de arriba) + `updateCells` en la
  **misma** petición `spreadsheets.batchUpdate` (todo o nada); las dos hojas de una requisición van juntas.
- `rowData`: mismo efecto que `RAW` — número → número, texto → texto (nunca fórmula), vacío → celda vacía.
- Ya no se usa `values.append` en ninguna hoja (requisiciones ni listas).
- Prueba previa en una hoja propia de Google (datos inventados, fuera del libro): con el ancla en la fila 1 se
  reproduce el error (cae en el primer hueco); con insertar + escribir cae exacto debajo de la última fila con ID,
  también al final de la hoja; `=SUM(1,1)` queda como texto. `moveDimension` hasta el final de la hoja también
  se probó ahí antes de mover la fila real.

## Base de datos — migración `20261231000100_sutifinanzas_nombre_completo.sql`

- Candados: no aplicada antes; etapa 5 presente; foto del libro con la huella exacta de producción
  (`8fc1f882…`).
- Copia exacta de `public.sutifinanzas_sheet_snapshot` como `sutifinanzas_private.sheet_snapshot_seguimiento`
  (el navegador no la puede ejecutar); la nueva la envuelve y sólo cambia `requester_name` por el nombre completo
  de la ficha de quien hizo la requisición (si la ficha no lo tiene, el guardado). Mismos permisos y opciones.
- La requisición conserva su nombre guardado; las pantallas no cambian.
- Vuelta atrás `supabase/recovery/20261231000100_sutifinanzas_nombre_completo.sql`: regresa la foto desde su
  copia y la quita. **Va antes** de la vuelta atrás de la etapa 5 (`20261228000600`).

## Folio (datos, guion `scripts/release-sutifinanzas-folio-nombre.js`)

En la misma transacción que la migración: la requisición pasa de `REQ-2026-1` a `REQ-2026-747` (sólo si aún tenía
el folio viejo y el nuevo estaba libre), el contador de 2026 queda en 747, evento `FOLIO_CHANGED` en el historial
con el folio de antes y el de después, y la requisición vuelve a la cola del libro (que actualiza sus filas por su
ID: folio, número y nombre). Los avisos que ya se enviaron con el folio viejo no cambian. Volver al folio viejo
sería otra orden.

## Fila movida en el libro

Con la cola vacía y después de confirmar que la fila 20 era la de la requisición y la 748 la última, se movió
sólo esa fila al final de «Requisición» (`moveDimension`, conserva sus datos y su formato). Las filas de Glide
regresaron a su lugar (la fila 20 vuelve a ser el renglón vacío que había antes); no cambió ningún valor de Glide.

## Pruebas

- Base local (PGlite): 61/61 PASS (nueva: huella de producción, copia exacta, mismos permisos, nombre completo
  sólo en la foto, ficha sin nombre completo, requisiciones de prueba fuera del libro, segunda corrida rechazada,
  vuelta atrás exacta).
- Función: 14/14 PASS (nueva: libro como el real con renglones vacíos en medio → índice 748 = fila 749; filas
  borradas antes; una sola petición; nunca `values.append`).
- Producción: `preflight` y ensayo revertido PASS (35 tablas comparadas, 0 filas cambiadas, todo deshecho).

## Publicado (2026-12-31)

- `edge-update` v3 → v4 y `edge-verify` PASS.
- Fila movida al final de «Requisición» (fila 748, justo debajo de `REQ-2026-747` de Glide).
- `apply` PASS: migración registrada, copia exacta, folio y contador cambiados, 0 filas de otras tablas
  cambiadas; copia al libro `done` al primer intento, sin error. `verify` PASS.
- En el libro: «Requisición» fila 748 y «Gasto por secretaría» filas 1627–1628 con `REQ-2026-747`, número 747 y
  el nombre completo de la ficha.
- Sin versión nueva de la app (no cambió el frontend).

## Vuelta atrás

- Función: volver a desplegar el `sheet.mjs` del commit anterior (`edge-update`).
- Base: `node scripts/release-sutifinanzas-folio-nombre.js recovery --confirm-recovery` (antes de la de la etapa 5).
- Folio: queda como está; regresarlo sería otra orden del propietario (la cola del libro lo copiaría solo).

## Observación (sin cambio)

El nombre de la secretaría de esta requisición viene de la lista de Secretarías de SutiApp y difiere en los
espacios del que traen las filas de Glide de la misma clave. El reporte impreso «Gasto por Secretaría» agrupa por
clave **y** nombre, así que en 2026 esa secretaría saldría en dos renglones. Se le informó al propietario; no se
cambió nada.
