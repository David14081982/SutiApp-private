# H-SAVINGS-JC-IMPORT-001

## PRE-CHANGE AUDIT — 2026-12-08

- Objetivo autorizado: botones «Descargar plantilla» e «Importar» en Admin › Ahorro › Reporte JC para corregir a muchos ahorradores de una vez con un Excel (Folio, «Saldo inicial (julio 2026)» y columnas de fecha «05-07-2026», …). Lo que dice el archivo es la verdad.
- Decisiones del propietario (2026-12-08, plan aprobado con «sí, apruebo el plan, empieza a programar»):
  - Se identifica por Folio. Celda vacía = no se cambia; 0 = cero. Folios que no vienen en el archivo no cambian.
  - La plantilla no lleva nombre: con el folio el sistema trae Nombre y Tipo de Afiliados y Proceso del registro del ahorro.
  - Se acepta también el Excel completo del Reporte JC; sus columnas que no se importan (Nombre, Proceso, Tipo, Saldo (HOY), Retiros, Ajustes, Revisado) se listan como «Se toma del sistema».
  - Sólo fechas desde el 05-07-2026; las anteriores se listan como «Anterior al 05-07-2026: ya está dentro del saldo inicial». Nada de 2024. El saldo inicial queda como está (se importa sólo si el archivo trae otro valor).
  - No se importan y se listan con su renglón: folios inexistentes («El folio no existe»), folios de Afiliados sin inscripción en el ahorro («Está en Afiliados pero no está inscrito en el ahorro», con nombre), importes en fechas que no le tocan al proceso de la persona y datos inválidos (texto, negativos, más de dos decimales, columnas de fecha desconocidas).
  - Se guarda exactamente con el mismo mecanismo que la edición de una celda; sólo los valores que cambian. Subir el mismo archivo dos veces no duplica nada.
  - Pantalla: un resumen (montos que cambian, personas, diferencia total del saldo del programa), lista por persona (Folio, Nombre, Proceso, Tipo, qué cambia, saldo hoy → nuevo), lista de lo que no se importa y por qué, «Aplicar» / «Cancelar», avance «Aplicando… X de Y» y la tabla se actualiza al terminar.
  - Permiso: `savings.approve` + `savings.write` (los mismos que editar una celda).
- Base aislada: main a9d9368 en la rama nueva `feat/savings-jc-import`, en la carpeta de trabajo del Reporte JC editable. Sin cambios en main ni en `.tmp`.
- Archivos: este documento; migración `20261208000100_savings_jc_import.sql` y su recovery; `.gitattributes` (bytes exactos de ambos SQL); `app/savings-jc-import.js` (nuevo: lectura del Excel, comparación y plantilla, funciones puras), `app/savings-jc-repository.js`, `app/savings-jc-grid.jsx`, `scripts/build-bundle.js`, `app/bundle.js`; pruebas `scripts/test-savings-jc-import-browser.js` y `scripts/test-savings-jc-import-replica.js` (nuevas) y la lista de archivos de dos pruebas previas de navegador; `scripts/release-savings-jc-import.js`; evidencia `docs/qa/evidence/savings-jc-import/*`; bitácora, decisiones, fuentes de verdad, reglas de migración y Registry derivado.
- Autoridad: sin cambio. Cada monto del archivo lo escribe el mismo escritor de la celda (`save_admin_savings_jc_opening` / `save_admin_savings_jc_cell`): captura append-only, movimiento nuevo del ledger cuando cambia el importe y evento invisible en `savings_audit_events`. El ledger `savings_transactions` sigue siendo la única autoridad del saldo; ningún movimiento ni snapshot existente se edita o borra.
- Riesgos y mitigación:
  1. Límite de 8 s por llamada de la API → lotes de 20 montos; si un lote vence, el navegador lo parte a la mitad y reintenta.
  2. Reintentos o doble envío → cada monto lleva su clave (`client_action_id`) asignada una sola vez; reenviarla devuelve el mismo resultado sin escribir de nuevo.
  3. Un archivo viejo que regresaría valores ya corregidos → el resumen muestra cada cambio «de → a» y la diferencia total antes de «Aplicar»; el servidor vuelve a comparar con el valor actual bajo el mismo candado del ahorro y omite los iguales.
  4. Fechas fuera del proceso → se rechazan en pantalla y otra vez en el servidor con la regla de la tabla.
  5. Interrupción a la mitad → lo aplicado queda guardado como capturas normales; «Reintentar» envía sólo lo pendiente con sus mismas claves.
- Recovery: `supabase/recovery/20261208000100_savings_jc_import.sql` retira sólo las dos funciones nuevas. Lo importado se queda: son capturas ordinarias de la tabla y se corrigen en la tabla. Revertir antes el frontend.

## DATABASE MIGRATION AUDIT

Una transacción (`lock_timeout` 2 s, `statement_timeout` 120 s), con guardia: aborta si falta un escritor, `savings_jc_private.report/actor/capture_effect` o la tabla de capturas (`H_JC_IMPORT_DEPENDENCY_MISSING`) y si las funciones ya existen (`H_JC_IMPORT_ALREADY_PRESENT`). Agrega dos funciones públicas SECURITY DEFINER con `search_path` vacío y EXECUTE sólo para `authenticated`; las dos exigen `savings.approve` + `savings.write` en el backend (`savings_jc_private.actor()`):

- `lookup_admin_savings_jc_folios(text[])`: sólo lectura, hasta 5,000 folios. Para los folios del archivo que no están en el Reporte JC dice si existen en Afiliados (activos, por `numero_control` exacto o numérico si Excel quitó ceros), si están repetidos y si están inscritos en el ahorro, con el nombre.
- `apply_admin_savings_jc_import(jsonb)`: de 1 a 200 montos `{pid, col: 'inicial' | 'AAAA-MM-DD', amount, key}`. Toma el mismo candado que los escritores, valida cada monto (importe ≥ 0 con dos decimales, fecha entre el 05-07-2026 y hoy, sin repetidos), devuelve «APPLIED» si la clave ya se aplicó con el mismo contenido, compara contra el valor actual del reporte («UNCHANGED» si es igual), aplica la regla de proceso de la tabla y escribe con el escritor de la celda en su propia subtransacción: un monto rechazado se reporta y el resto del lote se aplica.

No cambia tablas, datos, grants de objetos existentes, políticas RLS ni funciones existentes. Ambos SQL se guardan con bytes exactos (`-text`).

## H-SAVINGS-JC-IMPORT-001 RESULT

- Status: PASS en rama `feat/savings-jc-import`. **No publicado**: la migración no está aplicada y el frontend no está desplegado; ambos esperan el «sí» del propietario.
- Files changed: los listados en el PRE-CHANGE AUDIT. Pantalla: dos botones en la barra del Reporte JC (sólo con permiso de edición), un selector de archivo oculto y el panel de importación debajo de la barra. Nada más cambia en la tabla.
- Source-of-truth verdict: sin fuente nueva. El ledger `savings_transactions` sigue siendo la única autoridad; el archivo subido no se guarda; Nombre/Tipo vienen de Afiliados y Proceso del registro del ahorro.
- Invariant verdict: inicial + Σ celdas − retiros + ajustes = saldo (ledger), por persona, después de importar (comprobado en las 413 personas). Snapshot de certificación y movimientos previos sin tocar; todo es fila nueva.
- Build: `node scripts/build-bundle.js` (184 archivos, `app/savings-jc-import.js` entre el repositorio y la tabla del Reporte JC). Sin cambio de versión hasta publicar.
- Tests:
  - Réplica privada de producción (PGlite, fuera del repositorio, borrada al terminar), `scripts/test-savings-jc-import-replica.js`: PASS 13/13 (`docs/qa/evidence/savings-jc-import/replica-results.json`).
    - Plantilla con datos reales (413 personas, 16 fechas) subida sin cambios: 0 montos, 0 personas, nada en «no se importa». Hay 5 personas con «Saldo inicial» negativo en producción: un negativo igual al valor actual cuenta como «sin cambio»; uno distinto se rechaza («Importe negativo»).
    - Excel completo del Reporte JC subido tal cual: 0 cambios; Nombre, Proceso, Tipo, Saldo (HOY), Retiros y Ajustes «se toman del sistema».
    - Archivo con una corrección por persona: 380 montos de 380 personas (138 saldo inicial, 117 fechas del periodo certificado, 125 posteriores al corte), aumentos y bajas; el resumen trae exactamente esos montos y su diferencia total.
    - Aplicar en lotes de 20 en una copia y, en otra copia idéntica, los mismos montos uno por uno con los escritores de la celda: 380 aplicados en ambas, cada celda igual al archivo y cada saldo cambió exactamente su diferencia. Idénticos: 54 vistas globales (Reporte JC, Resumen, Personas, Historial de retiros, conciliación y RH por fecha, periodos, automáticos), el Excel del Reporte JC, 2,065 vistas por persona (Historial, cuenta, proyección de la app, periodos), lo que ve cada agremiado en la app (413 cuentas) y los movimientos, capturas, recibos y bitácora (380 movimientos, 380 capturas, 142 recibos, 380 eventos; sólo cambian ids, claves y horas).
    - Única diferencia esperada: el tablero muestra los últimos 500 movimientos; un lote guarda sus 20 montos en el mismo instante, así que en la fecha del corte (15-11-2026, 98 renglones) la lista puede escoger otros renglones del mismo rango. Arriba de esa fecha es idéntica y el número de renglones es el mismo. La huella interna `version` de la composición por periodos se calcula sobre ids generados; todo lo que resume coincide.
    - Mismo archivo otra vez: 0 cambios. Lotes reenviados (respuesta perdida): «ya aplicado», ninguna fila nueva. Sin `savings.approve` + `savings.write`: `SAVINGS_JC_EDIT_DENIED`. Recovery: quita las dos funciones; lo importado queda y el reporte cuadra.
  - Tiempo: en la réplica, 380 montos en 2 min 14 s (19 lotes; promedio 7.1 s, máximo 11.0 s por lote); a mano, 40 s. La réplica (PostgreSQL en WebAssembly) es unas 7 veces más lenta que producción: el cálculo por persona del reporte tarda ~57 ms en la réplica y ~8 ms en producción (medido en sólo lectura el 2026-12-08; la tabla completa ~1.2 s). Estimación para producción con ~413 montos: **entre 20 y 45 segundos**, con lotes de ~1-4 s, debajo del límite de 8 s; si un lote lo pasa, el navegador lo parte a la mitad. «Importar» cuesta ~1.5 veces un guardado a mano por monto porque primero compara con el valor actual (es lo que evita escribir valores iguales). Se probó una variante con una sola subtransacción por monto: mismo tiempo; se conservó por higiene (máximo 20 subtransacciones por lote).
  - Navegador sintético (`scripts/test-savings-jc-import-browser.js`, red bloqueada): PASS a 1440 y 390. Plantilla (sin nombre, folio como texto, celdas fuera del proceso vacías y grises, saldo inicial negativo), plantilla sin cambios = 0, archivo corregido con todas las reglas y motivos, aplicar con avance y actualización de la tabla, mismo archivo = 0, 40 personas con lotes partidos por tiempo y respuesta perdida sin duplicar, interrupción y «Reintentar», archivos inválidos, usuario de sólo lectura sin botones, teléfono. Capturas: `import-review-1440.png`, `import-done-1440.png`, `import-390.png`.
  - Pruebas previas del Reporte JC (`test-savings-jc-grid-browser.js`, `test-savings-jc-report-browser.js`): PASS con el módulo nuevo cargado.
  - Producción, sólo lectura: `scripts/release-savings-jc-import.js db-preflight` PASS (escritores y ayudantes presentes, funciones y versión libres, conteos financieros registrados).
- Security: permisos en el backend (`savings_jc_private.actor()`); sin identidad del cliente; SECURITY DEFINER con `search_path` vacío; EXECUTE sólo `authenticated`; el servidor vuelve a validar todo lo que valida el navegador. La evidencia guarda sólo conteos, tiempos y huellas.
- Legacy impact: ninguno. Sin Google, SICOF ni flujo de efectivo.
- Unexpected files changed: ninguno.
- Known limitations: sólo `.xlsx`, hasta 15 MB; se lee la hoja «Ahorro» o la primera con encabezado «Folio» en los primeros 5 renglones. Un saldo inicial negativo no puede escribirse por importación (tampoco en la celda); sí corregirse a un valor ≥ 0. Los retiros y ajustes no se importan (decisión del propietario).
- Evidence: `docs/qa/evidence/savings-jc-import/` (`browser.json`, `replica-results.json`, `release.json`, capturas).

## ARCHITECT REVIEW

Verdict: APPROVED para publicación condicionada al «sí» del propietario.

«Importar» no agrega una ruta de escritura: cada monto pasa por el mismo escritor de la celda, así que la equivalencia con la edición manual se probó vista por vista con datos reales. La comparación con el valor actual ocurre bajo el mismo candado que los escritores; las claves por monto hacen seguro el reintento. Orden de publicación: migración (`db-preflight`, `db-apply`, `db-verify`), luego frontend con cambio de versión en los 4 lugares.
