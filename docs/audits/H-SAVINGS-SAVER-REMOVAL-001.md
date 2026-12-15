# H-SAVINGS-SAVER-REMOVAL-001

## PRE-CHANGE AUDIT — 2026-12-15

- Objetivo autorizado: un botón en Admin › Ahorro que elimine a una persona de la base de ahorradores junto con su saldo, con un aviso antes. Caso de uso: usuarios reales de la SutiApp que se usaron para probar Ahorro (se dejaron correr para ver crecer el saldo) y no son ahorradores. «No quiero que salgan en reportes JC, simplemente eliminarse de ahorradores y ya.»
- Antes de este cambio no existía forma de hacerlo: el 2026-09-21 hubo un retiro único autorizado de 38 registros que nunca ahorraron (`savings_registration_removal_archive`); «Baja» es una solicitud normal que no borra nada; una captura en el Reporte JC deja a la persona listada.
- Decisiones del propietario (2026-12-15): cualquier persona con acceso a la pantalla Ahorro puede eliminar; se guarda una copia de respaldo oculta; basta con «Sí, eliminar»; si la persona tiene un préstamo activo, no se elimina.
- Base aislada: origin/main 5987f66 en la rama nueva `feat/savings-saver-removal`, carpeta de trabajo propia. Sin cambios en la carpeta principal del propietario.
- Archivos: este documento; migración `20261215000100_savings_saver_removal.sql` y su recovery; `.gitattributes` (bytes exactos de ambos SQL); Edge nueva `supabase/functions/savings-saver-removal/` (`index.ts` y `loan-status.js`, copia idéntica del lector de préstamos del retiro); `app/savings-panel-repository.js` (`removeParticipant`), `app/savings-panel-admin.jsx` (botón, aviso y mensajes), `app/bundle.js`, `SutiApp.html` y `sw.js` (versión 2026121501); pruebas `scripts/test-savings-saver-removal-replica.js`, `scripts/test-savings-saver-removal-edge.mjs` y `scripts/test-savings-saver-removal-browser.js`; `scripts/release-savings-saver-removal.js`; evidencia `docs/qa/evidence/savings-saver-removal/*`; decisiones (ADR-125), gobierno de datos, fuentes de verdad, invariantes, reglas de migración, bitácora y Registry derivado.
- Autoridad: sin fuente nueva. Ser ahorrador = tener fila en `savings_participants`; al borrarla con todas sus dependencias, la persona desaparece de todos los lectores de Ahorro. Préstamos: «HISTORIAL P V2» en vivo.
- Riesgos y mitigación:
  1. Borrar de más → sólo filas ligadas a la persona por id o por su Folio exacto (`source_folio`, `legacy_folio`, `numero_control`); Folio vacío, repetido o registros con otro Folio detienen todo. Probado con las 416 personas de producción: lo que queda después de borrarlas a todas no pertenece a ningún ahorrador.
  2. Abrir los candados del historial → los cuatro guardias siguen iguales y sólo dejan pasar un DELETE dentro de la transacción de la eliminación (marcador local = `txid_current()`); un marcador de otra transacción o de la sesión no sirve (probado).
  3. Eliminar a alguien con préstamo → lectura en vivo de la hoja de préstamos; AL CORRIENTE o SALDO ATRASADO bloquea; hoja ilegible o inconsistente bloquea; el servidor vuelve a validar que la lectura sea reciente (5 min), de exactamente sus Folios y con estados conocidos.
  4. Error humano → respaldo oculto completo y `savings_removal_private.restore(archive_id)` devuelve todo byte por byte (probado con las 416).
  5. Reportes históricos que cuentan el archivo del 2026-09-21 → se usa la misma tabla con el mismo formato; los lectores históricos no cambian (probado).
- Recovery: `supabase/recovery/20261215000100_savings_saver_removal.sql` restaura los cuatro guardias desde la copia guardada por la migración (byte por byte) y retira las funciones nuevas. Las eliminaciones ya hechas se quedan; sus respaldos y `restore` se conservan. Revertir antes el frontend y retirar la Edge (`edge-rollback`).

## DATABASE MIGRATION AUDIT

Una transacción (`lock_timeout` 3 s, `statement_timeout` 120 s) con guardia: dueño `postgres`, no instalada antes, dependencias presentes y las huellas MD5 de los cuatro guardias iguales a las revisadas en producción (cualquier diferencia aborta antes de escribir).

- Esquema privado `savings_removal_private` sin grants: `function_backup` (las cuatro definiciones originales), `steps` (38 pasos de hijos a padres), `remove(participant, actor, observation)` y `restore(archive_id)`; ninguno ejecutable por roles de la API.
- Los cuatro guardias (`reject_savings_history_mutation`, `savings_review_immutable`, `savings_review_normalization_immutable`, `savings_refunds_private.immutable`) conservan cuerpo, atributos, dueño, ACL y OID; se agrega una primera línea que deja pasar un DELETE sólo si el marcador de la transacción es la transacción actual.
- `get_admin_savings_removal_context(uuid)`: SECURITY DEFINER, `search_path` vacío, EXECUTE sólo `authenticated`; exige `savings.read`; devuelve actor, sesión, afiliado efectivo y los Folios a revisar (Folio del ahorro y número de control de Afiliados).
- `service_savings_saver_removal(...)`: SECURITY DEFINER, EXECUTE sólo `service_role`; comprueba la sesión en `auth.sessions`, el afiliado efectivo, el permiso y la lectura de préstamos; con préstamo activo responde `SAVINGS_REMOVAL_ACTIVE_LOAN`.
- `remove`: candado por persona, borra en orden y guarda en `savings_registration_removal_archive` una fila con todas las filas borradas (por tabla), los contextos de documentos archivados, el saldo, la lectura de préstamos, el actor y la hora. Una segunda llamada responde `SAVINGS_REMOVAL_NOT_FOUND`.

No cambia ninguna fila al instalarse, ni tablas, políticas RLS o vistas. Ambos SQL se guardan con bytes exactos (`-text`).

## H-SAVINGS-SAVER-REMOVAL-001 RESULT

- Status: PASS. Publicado el 2026-12-15 con el «sí» del propietario («sí, publícalo»).
  - Base de datos (`scripts/release-savings-saver-removal.js`): preflight PASS (guardias iguales a la línea base, 416 ahorradores, 40 tablas con huella, lector de préstamos vivo idéntico al nuestro); db-apply PASS en una transacción (datos idénticos antes y después, 8 definiciones iguales a las probadas en la réplica, OID/dueño/ACL de los guardias conservados); db-verify PASS (anónimo 401, persona desconocida `SAVINGS_REMOVAL_NOT_FOUND`, escritor 403 para usuarios, datos sin cambio).
  - Edge `savings-saver-removal` v1 (verify_jwt, relectura idéntica); edge-verify PASS: CORS de sutiapp.com, anónimo 401, cuerpo inválido 400, persona desconocida `SAVINGS_REMOVAL_NOT_FOUND`, hoja de préstamos legible, datos sin cambio, 0 eliminaciones. Evidencia: `docs/qa/evidence/savings-saver-removal/release.json`.
  - Frontend: main 6750f4d (fast-forward desde 5987f66), Pages v2026121501; despliegue y su verificación de producción PASS al primer intento.
  - Verificación en vivo en sutiapp.com, sólo lectura (`scripts/test-savings-saver-removal-live.js`, servicio de eliminación y escrituras bloqueados): carga v2026121501; Personas lista 416; la ficha muestra «Eliminar de Ahorro» al final; el aviso trae nombre, folio, saldo y «Cancelar» / «Sí, eliminar»; «Cancelar» cierra; ninguna llamada de eliminación ni escritura; sin errores de navegador. Después, en la base: 416 ahorradores y 0 eliminaciones. Evidencia: `docs/qa/evidence/savings-saver-removal/browser-published.json` (sin capturas: la página muestra personas reales).
- Pantalla: al final de la ficha de cada persona (pestañas Personas y Atención) aparece «Eliminar de Ahorro». El aviso: «Se eliminará a [Nombre], folio [X], de la base de ahorradores junto con su saldo de $[monto]. Dejará de aparecer en Ahorro, en el Reporte JC y en los totales. Seguirá siendo usuario de la SutiApp.» con «Cancelar» y «Sí, eliminar» («Eliminando…» mientras trabaja). Al terminar la persona sale de la lista y se actualizan los totales. Mensajes para préstamo activo (con ID, fondo y estado), hoja de préstamos no disponible, datos de préstamos que no cuadran, sin permiso, ya eliminada y respuesta perdida.
- Source-of-truth verdict: sin fuente nueva; el respaldo es oculto y nunca se lee como dato vigente.
- Invariant verdict: excepción autorizada y acotada a INV-176 (INV-SAV-REMOVAL-1..3). Todo otro UPDATE/DELETE del historial sigue rechazado.
- Tests:
  - Réplica privada de producción (PostgreSQL en WebAssembly, fuera del repositorio), `scripts/test-savings-saver-removal-replica.js`: PASS 9/9 (`docs/qa/evidence/savings-saver-removal/replica-results.json`).
    - Instalar no cambia ninguna vista: Reporte JC, su Excel, totales, reportes históricos y de reembolsos idénticos.
    - Los guardias siguen rechazando todo cambio fuera de una eliminación, incluso con un marcador de otra transacción o de la sesión.
    - Permisos: sólo quien tiene `savings.read` lee el contexto; sólo el servicio elimina; nadie más ejecuta `remove`/`restore`.
    - Regla de préstamos: préstamo activo, lectura vieja, de otro Folio, con estado desconocido o vacía → no cambia nada. Préstamos liquidados no bloquean.
    - Tres personas reales de distintos tipos (creada en la app; importada de Google con retiros; con solicitud y contexto de documentos): se borran sólo sus filas ligadas; el respaldo es exactamente lo borrado; los lectores pierden exactamente a esa persona y su saldo; Reporte JC y retiros idénticos para todos los demás; la persona puede volver a «Unirme»; un segundo intento responde «ya no existe»; `restore` la devuelve byte por byte.
    - Las 416 personas de Ahorro eliminadas una por una y restauradas byte por byte. Lo que queda después no pertenece a ningún ahorrador (filas de Google sin dueño, beneficiarios y evidencia sin Folio de ahorrador, y 4 eventos de bitácora del programa).
    - El recovery restaura los cuatro guardias byte por byte.
  - Edge sin red (`scripts/test-savings-saver-removal-edge.mjs`): PASS 29/29 — lector de préstamos idéntico al del retiro, CORS, sólo POST, sin sesión 401, cuerpo inválido 400, permiso antes de leer Google, préstamo activo bloquea (también en el segundo Folio), Folio sin conversión numérica, hoja caída o inconsistente bloquea, errores internos nunca se muestran.
  - Navegador sintético (`scripts/test-savings-saver-removal-browser.js`, red bloqueada, datos inventados): PASS a 1440 y 390, 11 comprobaciones. Capturas: `person-button-1440.png`, `confirm-1440.png`, `removed-1440.png`, `active-loan-1440.png`, `confirm-390.png`.
  - Regresión: `test-savings-withdrawal-history-browser.js` y `test-savings-jc-import-browser.js` PASS; convención de versión (`test-admin-access-impersonation-global-permissions.js`) PASS. `test-savings-reference-panel-browser.js` y `test-savings-individual-withdrawal-browser.js` fallan igual en origin/main sin este cambio (simulan un repositorio viejo sin `contextKey`); no se tocaron.
- Security: permisos en el backend; el navegador sólo manda el id de la persona; el escritor es exclusivo de `service_role` y vuelve a comprobar sesión, permiso y préstamos; la llave de servicio sólo vive en la Edge. La evidencia guarda conteos, tiempos y huellas, sin nombres, Folios ni montos por persona.
- Legacy impact: sólo lectura de «HISTORIAL P V2» (mismo lector y secretos que el retiro). Las hojas de Google originales no se tocan; sus filas importadas en la base sí se borran para que la persona no siga en el Reporte JC.
- Unexpected files changed: ninguno.
- Known limitations: no hay pantalla para restaurar (a mano con `restore`). Si la hoja de préstamos no responde, no se puede eliminar hasta que responda.

## ARCHITECT REVIEW

Verdict: APPROVED. Owner decision: autorizada («sí, publícalo», 2026-12-15).

La eliminación es una sola transacción con respaldo completo y restauración probada sobre todos los ahorradores reales; los candados del historial sólo ceden dentro de esa transacción. El bloqueo por préstamo usa la misma autoridad y el mismo lector que el retiro. Orden de publicación: `preflight`, `db-apply`, `db-verify`, `edge-deploy`, `edge-verify` y después el frontend (versión 2026121501 en los 4 lugares).
