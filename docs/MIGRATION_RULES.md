# Reglas de migración

## 20261111000200 — employee_number_correction — APPLIED / VERIFIED

Sustituye cuatro cuerpos existentes para liberar números anteriores sin titular
vigente y alinear recorte/preconsulta/idempotencia. No altera firmas, owner, ACL,
RLS, bindings ni formato TEXT; no crea ni modifica datos de afiliados/documentos.
Instalación y recovery probados en PostgreSQL sintético con hashes exactos.
La instalación productiva se bloqueó inicialmente por revisión automática; el
propietario autorizó después explícitamente estos cuatro cuerpos sin un despliegue
adicional en preproducción. Aplicada el 2026-11-11 16:40:31Z, PR17/CI/Pages PASS.
Una fila técnica registra la versión; nueve tablas de negocio conservan sus
conteos/huellas transaccionales. Postcommit readonly PASS. Recovery exacto
restaura cuerpos, no borra personas ni revierte asignaciones legítimas posteriores.
El SQL se conserva en migrations/prepared/employee-number-correction como artefacto
revisado; su ubicación no implica que siga pendiente. Estado y evidencia en
[la auditoría](audits/H-EMPLOYEE-NUMBER-CORRECTION-001.md).

## 20261106000100 — excepción MOSTRAR — APPLIED

H-FINANCIAL-MOSTRAR-OVERRIDE-001 aplicado el 2026-11-06. Numeración y definición
live verificadas con acceso renovado; migración registrada transaccionalmente.
Reemplaza únicamente la guarda de cierre en resolve_suti_loan_quote_contract,
permitiendo MOSTRAR explícito. Conserva firma, OID, ACL, propietario, motor,
funciones de snapshot y datos de negocio. Guarda de definición completa a través
del hash normalizado de su predecesor; aborta ante cualquier deriva.

Forward/recovery exactos, CRLF, deriva, permisos y cotizaciones se verifican en
PGlite aislado, sin DDL ni fixtures productivos. Recovery restaura el cierre
anterior y debe acompañarse de la reversión Edge/UI. SQL debe instalarse antes
de Edge para evitar mostrar opciones que el servidor rechace. No reescribir
historia, criterios ni solicitudes. No publicar el bundle completo del workspace:
la regeneración focal conserva todos los otros módulos existentes.

## 20261020000100 — reglas financieras nativas — APPLIED

H-LOAN-JANUARY-FUNDS-001 modifica sólo los cuerpos de tres funciones existentes:
catálogo runtime no vacío sin total fijo de importación, selector UUID para reglas
nativas y visibilidad por identidad nativa/legacy. Preserva firmas/OIDs/owners/ACL,
RLS, permisos, auditoría y fórmulas. Forward/recovery validan hashes de definiciones.
Se aplicó junto con dos fondos/seis reglas autorizadas usando writers existentes
en transacción única; el reintento produce cero altas. Datos anteriores intactos.
Recovery conserva historia y exige retirar primero las nuevas ofertas antes de
restaurar el guard histórico de 146 reglas. PostgreSQL aislado prueba ambos casos.
Evidencia y alcance: [auditoría](audits/H-LOAN-JANUARY-FUNDS-001.md).

## 20261015000100 — cambio administrativo de número — APPLIED

Número disponible verificado; 20261014000100 ya estaba ocupado por otra H.
Esquema aditivo, sin DML de negocio al instalar: evidencia privada con RLS forzada,
tres RPCs autenticadas, helpers sin grants browser, guardas de reserva de números
e inmutabilidad. Preflight exige numero_control TEXT, RLS forzada y ausencia de
UPDATE directo browser. No modifica Auth global ni ningún writer financiero.

Recovery retira las nuevas entradas y helpers de consulta/cambio, conservando
evidencia y guardas de reserva. No deshace decisiones de usuarios ni elimina historia.
Instalación y recovery probados en PostgreSQL aislado con catálogo vigente.
Instalada transaccionalmente: 225 tablas existentes con conteos/huellas idénticos,
cero cambios de números reales. Concurrencia entre sesiones PASS; vista previa real
461 ms, 74 tablas inspeccionadas y denegaciones backend PASS. Frontend publicado y verificado, commit 17d106e / v2026100421. [Auditoría](audits/H-AFFILIATE-CONTROL-CHANGE-001.md).

## 20261001000400 — Reporte RH — APPLIED / VERIFIED

RPC aditiva de lectura, STABLE SECURITY DEFINER/search_path vacío, grant sólo
authenticated y validación auth.uid()/savings.reports en backend. Sin tablas,
writers ni cambios de RLS. Edge `savings-rh-report` exporta con JWT del usuario.
Aplicación transaccional verificó huellas iguales en nueve tablas de negocio y
definiciones/owners/ACL de funciones previas; no hubo escrituras financieras.
Recovery probado elimina sólo la nueva RPC; revertir primero frontend y retirar
la Edge específica. Histórico reconstruido desde snapshot aceptado, excluyendo
AB saldo inicial y rendimiento DT embebido en AR; no se modifica el histórico.
Periodos sin detalle suficiente se rechazan. Evidencia temporal fuera del repo.

## 20261001000300 — nombres actuales de Afiliados en Ahorro — APPLIED / VERIFIED

Tres sustituciones de presentación, protegidas por hashes exactos, en lectores
administrativos existentes; helper privado `STABLE SECURITY INVOKER`, sin grants
API. Conserva firmas/OIDs/owners/ACL y políticas financieras. No crea tablas ni
reescribe datos. Recovery invierte únicamente esas expresiones, rechaza deriva
y elimina el helper sin `CASCADE`; forward/recovery probados en PostgreSQL aislado.
Aplicación con timeout de lock 2s y statement 60s: huellas de 50 tablas idénticas,
139 funciones ajenas y seguridad intactas. Lecturas y navegador productivos PASS.
No se ejecutaron operaciones financieras sintéticas en producción.

## 20260928000700 — administración asistida Suti Farma — APPLIED / VERIFIED

Reemplaza únicamente `farma_private.allowed(text)` para retirar la prohibición absoluta de sesiones asistidas. Conserva Auth, la intersección actor/sujeto de `has_admin_permission`, el límite de módulo `farma`/`program_products`, el vínculo de sesión y el actor real en auditoría. No modifica tablas, filas, inventario, solicitudes ni eventos. La definición previa queda en `farma_private.definition_backup`; recovery restaura su huella exacta. Forward, contexto real de la cuenta Farma y recovery pasaron juntos con `ROLLBACK`: 50 productos, lectura y capacidad de escritura acotada, cero persistencia. Aplicación productiva autorizada: huellas de catálogo e inventario idénticas, cero filas de negocio modificadas; postflight asistido devolvió 50 productos y 50 inventarios sin error.

## 20260924000400 — motivo opcional en Afiliados — APPLIED

Autorización: solicitud expresa del propietario en H-AFFILIATES-OPTIONAL-REASON-001.
Siete RPC conservan firmas/OIDs/ACL/owners y todos sus controles excepto mínimo
del motivo. Cinco CHECKs permiten longitud 0–500; NOT NULL, PK/FK, triggers, RLS,
auditoría, identidad y datos permanecen intactos. Sin DML de negocio.
Forward/recovery comparan definiciones exactas y fallan ante deriva. Recovery
restaura CHECKs antiguos sólo si toda la historia los satisface; de otro modo
revierte la transacción completa, sin borrar ni inventar motivos. Backup de
catálogo sin datos personales: scripts/fixtures/affiliates-optional-reason-20260924.json.
Pruebas PostgreSQL aisladas y navegador: docs/qa/evidence/affiliates-optional-reason-20260924/.
Estado de aplicación y limitaciones: docs/audits/H-AFFILIATES-OPTIONAL-REASON-001.md.
Aplicación transaccional PASS: trece tablas con conteos/huellas intactos; mismos
OIDs, owners, ACL, RLS y grants. No se ejecutaron operaciones sintéticas en producción.

## 20260921000300 / 20260921000400 ? certification/receipt compatibility ? APPLIED

Owner-authorized all-Q certification: three certification/review functions accept
one exact active identity despite archived duplicates and zero openings before genuine
future starts. Receipt-specific private identity helper applies the same rule to
receipt/reconciliation entry points. Shared runtime/payout/P0 guards are unchanged.
Existing private function backup table, exact recovery/ACL/owner tests PASS; no new
permissions. Both migrations applied with 2s lock / 60s statement timeouts. Positive
future opening and two active identities remain rejected. Final Q readback 328/328.

## 20260921000100 / 20260921000200 ? Savings reconciliation/removal recovery ? APPLIED / VERIFIED

Add two authenticated admin RPCs delegating to existing financial/review writers and
one private immutable recovery table with forced RLS/no API grants. Backend verifies
bank confirmation, versions, permissions and idempotency. Isolated migration and
exact data recovery including beneficiary dependencies PASS. Lock timeout 2s,
statement timeout 60s. No existing P0 function or permission changed. Owner explicitly authorized both migrations and removal; production application
and readback PASS. One initial removal transaction rolled back fully on a history
guard; isolated recovery coverage was extended before the successful retry. Recovery drops additive RPCs
without deleting receipt evidence; the removal recovery restores the specific archived
batch with original UUIDs and refuses conflicts. Archive remains private evidence.

## 20260920000100 — excepciones de Ahorro — PREPARED, NOT APPLIED

Validación sólo aislada por decisión OWNER: prohibido DDL de prueba en producción,
incluso con ROLLBACK. Reutiliza `savings_audit_events` para excepciones/evidencia,
agrega RPCs y capacidades específicas mediante el registro de permisos existente,
respalda cuatro definiciones y el constraint de permisos antes de sustituirlos.
No crea tablas ni reescribe historia. Permanencia real, ledger y publicación conservan
su autoridad. `lock_timeout=2s`, `statement_timeout=60s` para una eventual aplicación
explícitamente autorizada; estas sentencias no se han ejecutado en producción.

Forward y recovery pasan en PostgreSQL aislado con contratos actuales, constraints,
índices, RLS/grants y fixtures sintéticos. Recuperación: restaura definiciones/ACLs
anteriores, inhabilita nuevas RPCs y conserva evidencia/backup. Retira metadatos de
capacidades sólo sin uso ni delegaciones que quedarían huérfanas. El ROLLBACK exterior
del ensayo restaura datos y esquema previos. Evidencia y límites:
[auditoría P0](audits/H-SAVINGS-P0-WITHDRAWAL-SETTLEMENT-001.md).

Release futuro, separadamente autorizado: verificar deriva y número de migración,
respaldo/recuperación y ventana; comprobar OAuth Sheets del nuevo Edge sin operaciones
financieras; aplicar backend antes del frontend; verificar JWT/grants/denegaciones y
readback. Un PASS aislado no autoriza ejecutar esa secuencia en producción.

## 20260917000300 — copy editorial de Suti Inversión

APPLIED / VERIFIED — 2026-09-17. Crea `public.investment_screen_copy` con 25 filas sembradas: las cadenas exactas ya publicadas en `screens-inversion.jsx`, de modo que aplicar la migración no cambia un solo píxel de la pantalla. Aditiva pura: ninguna tabla, columna, constraint, índice, política o función existente se toca; reutiliza los triggers ya instalados `set_h0072_updated_at()` y `audit_admin_write()`.

Contrato de llaves cerrado por diseño: `authenticated` recibe `select,update` y **nunca** `insert` ni `delete`, así que el panel puede cambiar valores pero no inventar ni destruir llaves. Una llave nueva (por ejemplo un cuarto paso de «Cómo funciona») exige otra migración. `update` exige `has_admin_permission('workflow.write')`; `select` es público como el resto del contenido de pantalla. `check` de formato en `id` y de longitud 1–400 en `value`.

Registra además el módulo `inversion` en `admin_section_definitions` (`module_order` 36, lectura `workflow.read`, escritura `workflow.write`) para que sea delegable como cualquier otro panel, y una política `restrictive` de `update` acotada a ese módulo. La lectura permanece abierta a propósito: una política restrictiva de `select` dejaría sin pantalla de inversión a un administrador acotado que además es afiliado.

No almacena ningún número que consuma la simulación: `RATE`, `MIN`, `MAX`, `STEP`, `TERMS` y la fórmula permanecen en código por ADR-070, enmendado sólo para el texto por ADR-111. Recovery: `drop table public.investment_screen_copy cascade` más `delete from public.admin_section_definitions where section_key='admin_inversion'` — sin efecto sobre otras autoridades; la pantalla queda sin copy y muestra su estado de reintento hasta reponer la tabla.

**Numeración.** El candidato nació como `20260917000200` y hubo que renumerarlo: ese número ya estaba instalado por `voting_vote_admin`. El árbol de trabajo del propietario estaba 102 commits detrás de `origin/main` y no tenía esa migración ni `voting_live` ni `banners_audience`. Antes de numerar una migración hay que consultar `supabase_migrations.schema_migrations`, no el directorio local. Por lo mismo el módulo se registró con `module_order` 36: producción ya tenía 35 módulos.

Verificación: ensayo completo con ROLLBACK (matriz de grants, RLS forzada, 3 políticas con la restrictiva, 2 triggers, módulo registrado, digest de la semilla y prueba de que ninguna otra autoridad cambia) y aplicación en transacción `repeatable read` con snapshot antes/después — `otherAuthoritiesChanged: 0`. Post-apply contra el camino real de la app: lectura anónima por PostgREST 200 con las 25 filas, `PATCH`/`DELETE` anónimos 401, y bajo ROLLBACK un administrador con `workflow.write` actualiza 1 fila mientras un afiliado sin permiso actualiza 0, con auditoría registrada. Ninguna de esas pruebas persistió: digest y `hero.title` intactos, 0 filas de auditoría. Local sin red: `node scripts/test-investment-copy-admin.js`. Evidencia: `docs/qa/evidence/investment-copy-admin-20260917/`.

## 20260917000100 — audiencia y color de banners

APPLIED / VERIFIED. Aditiva: columnas de audiencia (modelo `company_benefits`) y `accent_hue` con checks y defaults («Todos», sin acento), grants por columna, política `banners_public_read` con `matches_current_affiliate_audience` y RPC `list_public_banners`. No modifica filas existentes ni archivos. Punto de restauración previo: `ads_restore_private` (banners, archivos, políticas, grants) y tag `restore/pre-anuncios-segmentados-20260917`. Forward, matriz y recovery con `ROLLBACK`; producción idéntica tras la prueba. Recovery `supabase/recovery/20260917000100_banners_audience.sql` elimina la RPC y restaura la política anterior, conservando columnas y valores como dato inerte. Evidencia: `docs/qa/evidence/anuncios-convenios-20260917/`.

## 20261119000100 — votaciones y consultas

APPLIED / VERIFIED 2026-11-19 (14:12 UTC), autorizada por el propietario, después del punto de restauración `voting_restore_private.*_20261119` (128 votos, 5 preguntas, 2 consultas, estado en vivo y 17 funciones). Verificación: votos, preguntas y consultas idénticos al punto de restauración, valores por defecto en filas existentes, RPC nueva sólo para authenticated, helpers privados y menú renombrado; la matriz repetida contra las funciones instaladas (ROLLBACK) pasó 15 grupos con producción idéntica. Aditiva: `closes_on` opcional; columnas `presentation`, `answer_kind`, `options`, `final`, `answer_text`, `changed_at` con valores por defecto que reproducen el comportamiento anterior; el check de `answer` pasa de si/no/abs a formato de identificador (la pertenencia a la pregunta la valida `cast_voting_answer`); nueva RPC `cast_voting_answer` y tres helpers privados; nueve funciones reemplazadas con guardia md5 de la línea base productiva; renombra el módulo `admin_votaciones` a «Votaciones y consultas». Sin DML sobre consultas, preguntas ni votos.

Pruebas: (1) captura + forward + matriz de 16 grupos + recovery con datos nuevos, y (2) forward + recovery = esquema exacto, ambas en transacciones con ROLLBACK; producción idéntica antes y después (2 consultas, 5 preguntas, 128 votos) y control negativo que falla como se espera. Recovery `supabase/recovery/20261119000100_voting_consultations.sql`: restaura las nueve funciones byte a byte, retira la RPC nueva y revierte cada columna o restricción sólo si ninguna fila la usa; nunca borra consultas, preguntas ni respuestas. Ejecutar junto con la reversión del frontend.

## 20260916000200 — votación en vivo

APPLIED / VERIFIED. Aditiva: tabla `voting_live_state` (una fila por consulta, FK compuestas a preguntas, RLS forzada, SELECT browser filtrado por audiencia y publicación Realtime), constraint `electorate` relajada a `>= 0`, seis funciones reemplazadas con guardas md5 contra la línea base y cinco funciones nuevas. No modifica consultas, preguntas, votos ni bitácora existentes; sólo agrega la fila en vivo vacía por consulta. Punto de restauración previo: esquema privado `voting_restore_private` (copias y definiciones con md5) y tag `restore/pre-votacion-en-vivo-20260916`. Forward, matriz y recovery se ejecutaron juntos con `ROLLBACK`; la aplicación conservó conteos y huella de votos. Recovery `supabase/recovery/20260916000200_voting_live.sql` retira la publicación y funciones nuevas, restaura las definiciones exactas y eleva a 1 sólo los totales en 0 antes de restaurar `electorate > 0`; conserva `voting_live_state` inerte. Evidencia: `docs/qa/evidence/voting-live-20260916/`.

## 20260916000100 — edición de foto de perfil

APPLIED / backend VERIFIED. Marcador aditivo `affiliate_files.is_current_profile_photo`, índice único parcial y RPC self-only. Inicializa el marcador desde el contrato histórico Photo/DK sin cambiar timestamps de importación; el trigger de timestamps se deshabilita solo durante ese backfill dentro de la misma transacción y se reactiva antes de commit. No cambia políticas Storage ni borra objetos, relaciones o documentos. La matriz live se ejecutó con ROLLBACK; recovery compilado/revertido antes de apply. Recovery de schema aborta si hay una edición de foto auditada para evitar perder la selección vigente. Evidencia: `docs/qa/evidence/profile-photo-edit-20260916/`.


## 20260908000500 — referencia bancaria de la solicitud

APPLIED / VERIFIED. Modifica sólo la proyección del lector existente; firma, OID, ACL y todos los
campos previos idénticos. Backup privado en C:/tmp/sutiapp-request-banking-20260908/before.json.
Recovery versionado restaura exactamente la función anterior. Dry-run/recovery con ROLLBACK y
comparación de las 51 solicitudes de la ejecución final PASS; hashes de solicitudes, capturas y cuentas intactos.
Pruebas de denegación bancarias usan un savepoint revertido, sin persistir cambios de permisos.
No cambia tablas, constraints, índices, políticas, triggers ni writers de negocio.

## 20260908000300 — referencias de sincronización verificadas

APPLIED / VERIFIED — PASS. Conserva firma, OID 48657 y ACL de finish_program_request_google_sync;
añade auditoría privada con RLS forzada y SELECT service-only. No cambia writers de aprobación/workflow.
Backup del RPC real y GAS14 en C:/tmp/sutiapp-reference-reconcile-20260908. Dry-run de migración y
recuperación del RPC PASS con ROLLBACK; aplicación y reversión de los 13 registros también PASS,
conservando las 12 entradas de auditoría dentro de la prueba antes del ROLLBACK final.
La recuperación versionada restaura exactamente el RPC anterior y conserva la tabla/historia de auditoría.
El plan inverso de localizadores/errores y las celdas Google previas son privados, con guardas de revisión.
Aplicados 3 localizadores, 2 legacy_reference y 9 errores de destino ausente; 0 estados de negocio alterados.
GAS15 usa el deployment previo. Reintento real de igual revisión libera lease y conserva Iniciado.
Evidencia: docs/qa/evidence/reference-reconciliation-20260908.

## 20260904000300 — reparación certificada de vínculos Auth por CSV

Estado: `APPLIED / VERIFIED — PASS`. La migración agrega manifest, snapshot y reparación auditada service-only; no modifica filas al instalarse. El writer fija el CSV de 947 filas por SHA-256, bloquea `public.affiliates`, toma locks de los principals vinculados y recalcula dentro de la transacción la unicidad de email/control CSV, control Supabase, elegibilidad, archivo y ocupación del target. Cualquier carrera produce `LIVE_PREFLIGHT_CHANGED` y cero escrituras.

El lote `8ebd3cd8-1f57-5054-953d-c2a7fe12af66` conservó los 84 UUID Auth existentes, guardó snapshot de 21 afiliados y movió 11 vínculos mediante clear/assign transaccional. No actualizó `auth.users`, email histórico, nombres ni controles. Resultado: 65→76 vínculos correctos, 15 cruces detectados, 8 ambiguos omitidos y 0 cruces determinísticos restantes. Las tablas fuerzan RLS y carecen de grants browser; el resolvedor sólo admite evidencia activa exacta UUID+email confirmado+afiliado+control.

Forward y schema recovery compilaron juntos en `ROLLBACK`; el recovery de datos también restauró los 11 vínculos dentro de `ROLLBACK`. Recovery real queda bloqueado si cualquiera de las 21 filas cambió después del apply. El schema recovery sólo procede con cero historia y nunca elimina auditoría aplicada.

## 20260903000140 — corrección focal de workflow en Admin Finanzas

La migración es aditiva y no reescribe solicitudes ni snapshots históricos: agrega referencias de etapa a la bitácora, RPC de lectura/transición, sincronización continua de tracking y validación estado/etapa. Corrige únicamente la prioridad para altas futuras: membresía por offering, préstamo por `program_id=prestamo`, cotización no-préstamo por tipo y beneficio como rama restante; las claves configuradas específicas siguen teniendo precedencia.

Forward y recovery deben compilar juntos dentro de `ROLLBACK`; la matriz de préstamo, membresía, cotización y beneficio también se ejecuta transaccionalmente y debe restaurar conteos exactos. El recovery restaura las funciones anteriores y queda bloqueado desde la primera transición con historia de etapa; nunca borra eventos para facilitar rollback.

## 20260903000130 — corte documental de Tu sindicato

Estado: `APPLIED / VERIFIED — PASS`. El corte reconcilió exactamente 8 filas históricas de `SutiApp Final` (`Normas y Reglamentos`: 2; `Descargas2`: 6) contra `institutional_documents`, comprobó `app_assets` `READY`, bucket `documents`, objeto físico, MIME PDF, tamaño, SHA-256 y procedencia privada. No descargó ni subió copias nuevas porque los 7 binarios únicos ya estaban correctamente evacuados; reutilizarlos evita duplicados.

La migración anuló `document_url` e `image_url` en las 8 filas y despublicó de forma reversible `Descargas2!15`, cuyo contenido coincide exactamente con `Descargas2!17`; no eliminó filas, assets ni objetos. Forward + recovery pasaron juntos con `ROLLBACK` antes del apply. El recovery rehidrata únicamente las URL históricas desde `asset_sources` y reactiva la fila 15, pero sólo debe ejecutarse junto con la reversión del frontend y una decisión explícita.

## 20260902000300 — lector self Ahorro live read-only

Estado: `APPLIED / VERIFIED — PASS`. La migración agrega exclusivamente `get_self_savings_live_readonly()` y su grant autenticado; no crea ni altera tablas, filas, triggers, writers, ledger, rendimientos o datos importados. El lector deriva identidad efectiva, no acepta objetivo y proyecta Q/AA:DO/DP:DW/retiros/cambios/beneficiarios desde la evidencia SHADOW certificada.

Forward y recovery compilaron juntos dentro de una transacción con `ROLLBACK`; la aplicación productiva dejó idénticos los conteos de las 17 tablas y cero filas modificadas. La matriz live confirmó self, no-savings, anónimo/cross-user/target denegados y cero DML. Recovery `20260902000300_savings_user_ui_live_readonly_recovery.sql` revoca/elimina sólo esta función; no fue ejecutada en producción.

## 20260902000100 — fundación Ahorro SHADOW

Estado: `MIGRATION_OBJECTS_PRESENT / TRACKING_RECORD_PENDING / RAW_SHADOW_IMPORT_APPLIED / VERIFIED — PASS`. La migración aditiva fue ejecutada con autorización separada y sus 17 tablas `savings_*`, RPCs self/Admin/importación, seis permisos mínimos, RLS forzada, ledger/evidencia append-only y evento de revisión están físicamente presentes. El 2026-09-02 se aplicó el batch RAW SHADOW certificado `9b20b0cc-456b-4ad7-8058-c8ebe551dc31`: 363 participantes `PENDING_REVIEW`, 42,229 evidencias y un evento de auditoría. Las otras 13 tablas continúan en cero; no se reaplicó el schema ni se corrigió su tracking, no hubo cutover y el rendimiento productivo permanece bloqueado.

Forward, matriz funcional y recovery se ejecutaron juntos contra el backend dentro de `BEGIN + SAVEPOINT + ROLLBACK`. Se comprobaron componentes de saldo, retenciones, calendarios JUB/Proceso, override global/participante, aislamiento entre afiliados, lectura Admin, importador certificado en dry-run y rechazo de mutación del ledger. Resultado: 17 tablas verificadas y cero filas persistidas.

Recovery de schema: `supabase/recovery/20260902000100_savings_shadow_foundation_recovery.sql` sólo puede retirar una instalación vacía y ahora queda bloqueada por la historia importada. Recovery del batch: `supabase/recovery/20260902000200_savings_raw_shadow_import_recovery.sql` está fijada al SHA autorizado, aborta si encuentra entidades canónicas y elimina únicamente ese batch/participantes/evidencias/auditoría; no fue ejecutada porque el postflight pasó. Revertir historia o activar cutover requieren autorización separada.

## 20260901000200 — archivo reversible de afiliados y Expediente Digital Admin

Estado: `APPLIED / VERIFIED — PASS`. La migración agregó metadata de archivo sobre la misma fila de `public.affiliates`, RPC auditadas de archivo/restauración/listado, exclusión de identidad efectiva e impersonación, guard backend de nuevas solicitudes y reemplazo documental versionado. No archivó afiliados, no modificó filas de negocio y preservó 947 afiliados, 3,434 documentos, 15 solicitudes y 5 eventos administrativos.

Forward, RLS/permisos, matriz de archivo/restauración y recovery completo pasaron en transacciones con `ROLLBACK`; las pruebas persistentes quedaron en cero. GitHub Pages sobre `dfa9d9016531f2175c78a15b26e2e6925a0135cc` autenticó correctamente contra producción después del apply. El recovery restaura las definiciones previas y retira sólo objetos aditivos mientras no exista actividad posterior; no debe ejecutarse después de un archivo, restauración, reemplazo documental u otra actividad administrativa legítima.

## 20260901000100 — validación Tarjeta OR CLABE en Depósito

Estado: `APPLIED / VERIFIED — PASS`. La migración no modificó ninguna de las 504 cuentas: amplía sólo el constraint para admitir altas CLABE-only y reemplaza `save_affiliate_deposit_account` con Banco + (Tarjeta OR CLABE), validando ambos cuando ambos existen. El backup técnico privado conserva definición y constraint previos.

Forward, matriz funcional, seguridad y recovery dry-run pasaron antes de actividad. La prueba productiva posterior creó y retiró dos cuentas QA por UUID exacto, restauró el celular y conservó la auditoría; por ello no se ejecutará recovery real. Seis filas históricas ya tienen Banco + CLABE válida y 498 permanecen incompletas, sin backfill ni reclasificación.

## 20260831000800 — contrato delta-aware de guardado de productos

Estado: `APPLIED / VERIFIED — PASS`. No modificó filas. Amplía únicamente el constraint de `program_key` para hacer efectiva la alta ya autorizada de `cirugias`, reemplaza los dos writers por validación específica y delta-aware, y guarda las definiciones/constraint/hashes exactos para recuperación.

Forward, matriz de 54 casos, denegaciones, seguridad y recovery dry-run pasaron: 135 productos, 268 vínculos y 65 precios intactos. Se permiten 9→9, 9→8 y 8→8; se rechazan 8→9 y 9→10. Chrome certificó un save no-op real sobre un Auto de nueve imágenes y dejó una auditoría legítima. No ejecutar recovery real: ahora debe abortar ante esa historia administrativa.

## 20260831000700 — modalidad comercial y Vendido

Estado: `APPLIED / VERIFIED — PASS`. La migración agrega `commercial_mode`, `sold`, `sold_at` y `sold_by`, dos constraints, un guard central de solicitudes y evoluciona los dos writers Admin. El backfill explícito dejó 80 `PAYROLL_FIXED`, 20 `PAYROLL_QUOTE` y 35 Casa `DIRECT_CONTACT`; `sold=false` en las 135 filas. Conservó 65 precios con hash `2ba16e15407a83d630a6294469ff68b3`, 135 productos, assets, solicitudes y Marketplace.

Forward/runtime/recovery compilaron en transacciones separadas con `ROLLBACK`. Las pruebas transaccionales activaron y quitaron Vendido, desactivaron/reactivaron y comprobaron que la modalidad original no cambia; los intentos de insertar solicitudes vendidas o directas fueron denegados. El recovery compara IDs y hash completo, restaura definiciones exactas de writers y aborta ante cualquier cambio o auditoría Admin posterior. No ejecutar recovery real después de actividad administrativa legítima.

## 20260831000600 — bootstrap vacío de Suti Cirugías

Estado: `APPLIED / VERIFIED — PASS`. La migración agrega exclusivamente `create_first_cirugias_program_catalog_item`; no reemplaza el writer general, no crea productos/assets/auditorías y no cambia tablas, RLS o policies. La RPC exige `program_catalog.write`, sólo acepta `cirugias`, serializa la primera alta con advisory lock, conserva la allowlist y registra procedencia administrativa y auditoría.

Forward y recovery compilaron juntos dentro de una transacción con `ROLLBACK`. La aplicación conservó 135 productos, 268 vínculos, 65 precios fijos, tres Terrenos y cero productos Cirugías. El recovery retira sólo la RPC mientras no exista fila ni auditoría Cirugías; después aborta con `RECOVERY_BLOCKED_CIRUGIAS_ADMIN_HISTORY_EXISTS`.

No ejecutar una migración por intuición. El protocolo obligatorio es:

```text
AUDIT → SOURCE OF TRUTH → DEPENDENCIAS → PLAN → RIESGOS
→ BACKUP/RECOVERY → IMPLEMENTACIÓN → TEST → POST-AUDIT
```

## Cuenta bancaria opcional en Depósito — ADR-085

Estado: `APPLIED / CERTIFIED — PASS`. `20260831000300` vuelve nullable exclusivamente las cinco columnas bancarias de `loan_request_deposit_snapshots` y agrega una constraint all-null/all-complete; `notification_phone` permanece `NOT NULL`. No cambia filas, autoridades, RLS, grants, cálculos ni tablas bancarias. El mismo RPC service-only delega intacto al writer ADR-081 cuando existe cuenta y usa la rama opcional sólo con `bank_account_id=NULL`.

Forward y recovery compilaron juntos dentro de una transacción con `ROLLBACK`, preservando seis solicitudes y cero snapshots. El recovery restaura función/nullability anteriores sólo mientras no exista historia opcional; si existe aborta con `RECOVERY_BLOCKED_OPTIONAL_DEPOSIT_HISTORY_EXISTS`. E2E con y sin cuenta creó/eliminó únicamente sus solicitudes QA y restauró seis solicitudes/cero snapshots.

## Notificaciones reales — ADR-082

Estado: `APPLIED / CERTIFIED — PASS`. `program_requests.seen_at` es nullable y no reinterpreta filas existentes; el índice parcial sólo cubre respuestas de cotización no vistas. `respond_program_request_quote` reinicia el acuse al producir una respuesta real y `mark_marketplace_quote_seen` conserva compatibilidad separada con la tabla histórica anterior al corte. La proyección self-only no reabre grants directos ni crea una tabla de notificaciones.

Forward y recovery compilaron dentro de transacciones con `ROLLBACK`; la aplicación preservó seis solicitudes y seis cotizaciones existentes. El recovery retira la proyección y restaura los writers anteriores, pero aborta antes de eliminar `seen_at` cuando existe cualquier acuse durable que requiera backup. Live y Chrome crearon y eliminaron sólo fixtures identificados, con anónimo/cross-user denegados.

## Gate previo

1. Identificar dominio, autoridad actual/futura, lectores, escritores y propietarios.
2. Inventariar PK, FK, `UNIQUE`, índices, nullability, RLS, triggers, functions y views.
3. Distinguir datos maestros, derivados, calculados e históricos.
4. Medir duplicados, nulos, formatos, volúmenes y compatibilidad.
5. Auditar dependencias de UI, APIs, procesos, Sheets, Apps Script, fórmulas y conciliaciones.
6. Definir backup, rollback o recuperación, reconciliación y criterios de abortar.
7. Diseñar transición sin dos escritores maestros. Cualquier doble escritura requiere decisión explícita y reconciliación demostrable.

## Implementación y cierre

Aplicar cambios pequeños, idempotentes cuando sea posible y observables. Probar permisos/RLS, integridad, reintentos, fallos parciales, reversión y lectores antiguos. La post-auditoría compara conteos, invariantes y autoridad; conserva evidencia.

Sin recuperación verificable, autoridad resuelta o equivalencia legacy: `BLOCKED — DECISIÓN REQUERIDA`.

## 20260825000400 — snapshot financiero personalizado

La migración crea sólo infraestructura derivada vacía, no importa reglas ni modifica históricos. Antes/después conserva conteos de afiliados, solicitudes financieras y documentos. `financial_session_snapshots` exige TTL máximo 15m, RLS forzada, cero grants browser y service-only CRUD. La RPC de confirmación es service-only y el trigger retira el alta escalonada antigua de préstamo.

Recovery: `supabase/recovery/20260825000400_personalized_financial_session_snapshots_recovery.sql` puede retirar tabla/RPC/trigger y restaurar el writer anterior únicamente mientras no exista `financial_submission_snapshot` contractual. Si existe historia confirmada, aborta antes de borrar columna o datos. La prueba de migración y la prueba de creación atómica se ejecutan dentro de transacciones con `ROLLBACK` antes de cualquier activación.

## 20260826000100 — RPC autenticada de cotización sobre snapshot

La migración crea únicamente funciones y grants; no agrega ni modifica filas. `resolve_current_loan_snapshot_quote` admite sólo Auth y cuatro parámetros, deriva identidad efectiva y valida ownership, impersonación, TTL, versión/fingerprints y contrato antes de leer internamente el snapshot. La tabla mantiene cero grants/policies browser. `resolve_suti_loan_quote_contract` es el único motor matemático `SUTI_LOAN_QUOTE_V1` y su ejecución directa queda reservada a service role.

Recovery: revertir primero frontend/Edge al commit anterior y luego ejecutar `supabase/recovery/20260826000100_authenticated_loan_snapshot_quote_rpc_recovery.sql`, que revoca grants y elimina las tres funciones sin tocar snapshots, solicitudes, afiliados ni históricos. Forward y recovery deben probarse juntos dentro de una transacción con `ROLLBACK`; el cutover sólo procede con equivalencia y seguridad en PASS.

## 20260826000200 — read model Admin de solicitudes financieras

Estado: `APPLIED / CERTIFIED — PASS`. Con autorización explícita del propietario, la migración creó sólo tres funciones de lectura y sus grants; no agregó tablas, columnas, triggers, writers ni filas. Las funciones conservan `program_requests` como autoridad, exigen `program_requests.read`, limitan la cola a 250 filas de metadata y proyectan los snapshots inmutables sin perfil financiero, firma, payload de exportación o referencia legacy. La proyección móvil se resuelve en una sola consulta y no ejecuta un detalle por fila.

La lectura directa de `requested_amount` y snapshots continúa denegada al browser por los grants vigentes. El frontend depende de estas RPC para no ampliar acceso directo a la tabla. Dry-run, recovery dry-run, apply y status cerraron `PASS`; las tres funciones y grants autenticados están activos, anónimo permanece denegado y los conteos de solicitudes/documentos protegidos no cambiaron.

Recovery: `supabase/recovery/20260826000200_admin_financial_requests_read_model_recovery.sql` revoca los tres grants y elimina exclusivamente las funciones. Su dry run transaccional con `ROLLBACK` cerró `PASS` y dejó cambios persistentes 0. No se ejecutó recovery productivo después del cutover exitoso.

## 20260827000100–00700 — cutover de criterios financieros a Supabase

Estado: `APPLIED / CERTIFIED — PASS`. El modelo importó un batch exacto de 146 reglas, 35 fondos y 3 programas desde los campos productivamente consumidos A/B/C/D/E/F/H/N/P; preservó 2 grupos duplicados y 1 grupo conflictivo y excluyó G/I/J/K/L/M/O. La activación atómica cambió `financial_criteria_authority` de `GOOGLE_SHADOW` a `SUPABASE` sólo después de equivalencia exacta y canary A/B. No existe dual authority ni fallback Google.

Las migraciones 00200–00400 corrigieron equivalencia de tasa, frontera service-role e identidad determinista de fondos antes del corte. 00500/00510 habilitaron exclusivamente el canary shadow reversible; 00600 realizó el retry atómico autorizado; 00700 retiró el RPC canary después del PASS. Cada forward tiene recovery y los pares se probaron dentro de transacciones con `ROLLBACK`. El recovery primario devuelve autoridad a Google y conserva el batch importado para diagnóstico; sólo puede ejecutarse como rollback explícito, nunca como fallback runtime.

## 20260827001200 — Admin Afiliados

Estado: `APPLIED / CERTIFIED — PASS`. La migración es aditiva sobre el maestro existente: agrega `record_origin`, sustituye la restricción de procedencia para distinguir importación histórica de alta Admin, añade índices parciales, crea `affiliate_admin_events` y seis RPC con permisos. Conservó 947 afiliados históricos, 3 cuentas Auth, sus hashes/coordenadas y cero filas Admin tras aplicar.

Forward y recovery compilaron juntos dentro de una transacción con `ROLLBACK`. La matriz CRUD creó, editó, cambió estado y reactivó un afiliado únicamente dentro de otra transacción y terminó con `persistent_writes=0`. El recovery aborta si existen afiliados `ADMIN_AFFILIATES` o eventos de auditoría; no borra historia para facilitar un rollback. Si ya hay operación real, retirar la funcionalidad requiere conservar datos/auditoría y una nueva decisión de recuperación, no ejecutar el drop destructivo.

## 20260827001300–01320 — carga documental desde Admin Afiliados

Estado: `APPLIED / CERTIFIED — PASS`. `01300` agrega exclusivamente `register_admin_affiliate_document` y amplía las policies de inserción/cleanup del bucket privado; no agrega tablas, columnas ni filas. La RPC exige `documents.write`, afiliado/tipo/ruta/owner/MIME/tamaño/hash/motivo válidos, conserva `VERIFIED` inmutable y registra actor/acción en `sensitive_change_audit`. `01310` introduce un guard booleano `SECURITY DEFINER` para que Storage pueda validar que el UUID objetivo existe sin conceder al admin lectura directa de `public.affiliates`. `01320` mueve la comprobación de “objeto sin referencia” a otro guard backend, evitando que RLS o una combinación futura de permisos oculte `private_assets` a la policy de cleanup.

Los tres pares forward/recovery compilaron dentro de transacciones con `ROLLBACK` y se aplicaron preservando 947 afiliados, 3,425 documentos, 13,048 assets y 13,051 objetos privados. La prueba real reversible creó exactamente un documento/asset/objeto/auditoría `PENDING_REVIEW`, denegó usuario normal, anónimo y el borrado del objeto mientras estaba referenciado, y restauró los cuatro conteos. Los recovery retiran únicamente RPC/helpers/policies; documentos ya registrados permanecen como historia canónica y nunca se borran.

## 20260829000100 — disponibilidad física y reemplazo documental

Estado: `APPLIED / CERTIFIED — PASS`. La migración agrega `replaces_document_id`, índices de versión/revisión, el read model mínimo `get_affiliate_document_availability`, versionado en `register_affiliate_document` y un trigger de integridad sobre `request_documents`. No importa ni modifica filas de negocio. La fila `VERIFIED` anterior permanece inmutable; el reemplazo es una fila nueva auditada.

Forward y recovery compilaron en una transacción con `ROLLBACK`; la aplicación preservó 947 afiliados, 3,425 documentos, 0 adjuntos de solicitud, 13,048 assets, 13,051 objetos privados y 26 auditorías. La prueba real reversible cargó, verificó, reemplazó, volvió a firmar y eliminó exclusivamente sus artefactos QA, restaurando los conteos exactos; además confirmó anónimo denegado y cruce entre afiliados en cero filas.

Recovery: `supabase/recovery/20260829000100_loan_document_flow_recovery_recovery.sql` restaura función e índice anteriores sólo cuando `replaces_document_id` no tiene historia. Si existe al menos un reemplazo, aborta con `RECOVERY_BLOCKED_REPLACEMENT_HISTORY_EXISTS`; no elimina ni aplana versiones.

## 20260829000200 — bitácora administrativa de solicitudes financieras

Estado: `APPLIED / CERTIFIED — PASS`. La migración agrega exclusivamente `program_request_admin_events`, dos RPC browser con permisos explícitos y una sobrecarga service-only del RPC de aprobación existente. No copia solicitudes, no modifica notas históricas, no reconstruye adjuntos y no cambia reglas financieras. La tabla tiene RLS habilitada/forzada, cero grants directos browser, `client_action_id` único y una sola aprobación auditable por solicitud.

Forward y recovery compilaron dentro de transacciones con `ROLLBACK`; la aplicación conservó los conteos protegidos de `program_requests`, solicitudes financieras, `request_documents` y auditoría de exportación. La matriz autenticada ejecutó comentario/retry, revisión/rechazo y cancelación dentro de otra transacción, comprobó idempotencia, transiciones válidas, notas intactas y `persistent_changes=0`. Anónimo, lectura e inserción directa quedaron denegados.

Recovery: `supabase/recovery/20260829000200_financial_request_admin_events_recovery.sql` retira sólo la infraestructura nueva mientras la tabla esté vacía. Si existe cualquier evento aborta con `RECOVERY_BLOCKED_PROGRAM_REQUEST_ADMIN_HISTORY_EXISTS`; nunca elimina historia administrativa para facilitar un rollback.

## 20260830000100 — aislamiento de contexto documental

Estado: `APPLIED / CERTIFIED — PASS`. La migración agrega una bitácora y cuatro RPC sin copiar, reclasificar ni modificar documentos. Autoservicio deriva el afiliado efectivo; Administración exige `documents.read` y objetivo explícito. Los listados omiten rutas/URLs y las RPC de autorización limitan cada intención a un documento existente del contexto correcto. `document_access_audit_log` tiene RLS habilitada/forzada y cero escrituras browser.

Forward y recovery compilaron dentro de transacciones con `ROLLBACK` antes de generar eventos. La aplicación conservó 947 afiliados, 3,425 documentos, 0 `request_documents`, 146 reglas, 35 fondos y 3 programas. La matriz viva confirmó tres cuentas, Admin sin afiliado mediante prueba transaccional, impersonación con actor real, cruce/anónimo denegados, tres firmas individuales de 300 segundos y cero URLs en listados.

Recovery: `20260830000100_loan_document_context_isolation_recovery.sql` retira exclusivamente funciones/bitácora mientras no exista historial de acceso. Desde el primer evento aborta con `RECOVERY_BLOCKED_DOCUMENT_ACCESS_HISTORY_EXISTS`; nunca elimina auditoría para facilitar un rollback. La Edge puede retirarse por separado con `scripts/deploy-document-access.js delete`, pero no se ejecutó ese modo tras el cutover exitoso.

## 20260830000200–00220 — plataforma central de requisitos documentales

Estado: `APPLIED / CERTIFIED — PASS`. `00200` evoluciona la autoridad existente, agrega capacidades de carga, scopes, herencia/exclusión, auditoría y snapshot de requisitos sin copiar ni reescribir documentos o solicitudes. `00210` elimina la sobrecarga de upload que no declaraba `CAMERA|FILE`; `00220` corrige únicamente dos definiciones de función para usar la columna canónica `membership_offerings.concept`.

Los tres forward y recovery se validaron dentro de transacciones con `ROLLBACK`. La aplicación conservó 32 reglas configuradas, 13 tipos, 3,425 documentos, cinco solicitudes históricas sin reinterpretar, cero `request_documents` y 146/35/3 filas financieras. La recuperación principal falla cerrada si ya existe auditoría/configuración/snapshot que pudiera perderse; la recuperación del hotfix mantiene deliberadamente la última definición válida porque restaurar la referencia a una columna inexistente rompería membresías.

## 20260831000200 — lectura autenticada de presentación financiera

Estado: `APPLIED / CERTIFIED — PASS`. La migración agrega únicamente `finance_presentation_authenticated_read` sobre la tabla existente `finance_catalog_presentation`; no crea tablas/columnas, no ejecuta DML, no cambia grants ni writers y preservó el hash de sus 6 filas. `authenticated` lee configuración global, `anon` permanece sin acceso y UPDATE sigue exigiendo `workflow.write`.

Forward y recovery compilaron juntos dentro de una transacción con `ROLLBACK`. El recovery elimina sólo la policy nueva y no toca filas, histórico ni autoridad financiera. No modifica reglas, fondos, programas, cálculos o Google legacy.

## 20260903000150 — preflight de activación Auth

Estado: `APPLIED / VERIFIED — PRODUCTIVE CERT BLOCKED BY SMTP`. La migración agrega una sola función `STABLE SECURITY DEFINER search_path=''`, sin tablas, columnas ni DML. Sólo retorna un estado mínimo sobre `public.affiliates`; anónimo no puede leer la tabla ni obtener PII. Forward/recovery se probaron en `ROLLBACK` y el apply conservó conteos de afiliados y vínculos.

El recovery elimina únicamente la función después de revertir el frontend que la consume. No modifica afiliados, Auth, auditoría ni configuración. La actividad QA posterior se conserva por las reglas de archivo/auditoría vigentes y no autoriza ejecutar recovery destructivo sobre historia.

## 20260908000400 - Admin request deletion

Additive deletion journal/RPC/guards, with the existing claim RPC excluding prepared deletions.
Forward, role checks, finalization, preservation hashes and exact claim/schema recovery pass in one
transaction ending ROLLBACK. Request/document snapshots pass typed reconstruction. The recovery SQL
refuses to remove infrastructure when any journal entry exists. Live claim definition/OID/ACL and GAS15
source are privately backed up in C:/tmp/sutiapp-request-delete-20260908. Installation deletes no business
rows. Deployment receipts, source hashes and final status: docs/qa/evidence/admin-request-delete-20260908.
For post-use recovery retain the journal, inspect the private request/children/Google backup, verify all
foreign keys and current Google identity, and prepare a separate operation-specific recovery transaction.
Never run empty-schema recovery after real deletion or automatically replay business sync/workflows.

## 20260908000401 - Request delete sync lock order

APPLIED / VERIFIED - PASS. Refines only the new child deletion guard, preserving OID/grants. Ordinary
updates to an existing outbox identity use its already-held row lock; inserts/identity changes still
lock the parent. The baseline deadlock was reproduced with concurrent rollback-only no-op updates.
The refined guard passed the same two transactions, the complete deletion matrix and exact function
recovery in ROLLBACK. No request, outbox payload or business state was changed. See lock-*.json evidence.

## H-FINANCE-REQUESTS-CONFIRMATION-NOTIFICATIONS-UX-001 ? release autorizado

Owner separa Web Push a H-WEB-PUSH-REQUEST-EVENTS-001. La migraci?n 20260908000600 est? APPLIED / VERIFIED: eventos Supabase como autoridad; acuses ?nicos por evento con actor Auth, RLS forzada y RPC self-only. Cero writers de solicitudes/workflow/c?lculos modificados. Recovery conserva acuses. La publicaci?n frontend se verifica en la evidencia de esta H; los estados PREPARED/NOT APPLIED anteriores son hist?ricos y quedan supersedidos.

## 20260908000800 — archivo de banners

APPLIED / VERIFIED. Aditiva: tabla privada de metadata, dos funciones focales y tres filtros RLS restrictivos; no reemplaza permisos ni triggers existentes. Dry-run y recovery vacío PASS con ROLLBACK; recovery con historia aborta con BANNER_ARCHIVE_HISTORY_MUST_BE_PRESERVED. Pruebas SQL sobre backend real se revierten completas, incluidos cambios de permisos y restricción temporal para simular fallo de auditoría. Apply conservó hash y 23 banners, 176 assets y 13,377 objetos Storage; cero filas de negocio modificadas. Recovery versionado: supabase/recovery/20260908000800_admin_banners_archive.sql.

## H-SUTIAPP-PRODUCTION-SOURCE-REINTEGRATION-001 — 2026-09-20

The three restored migrations (20260907000200, 20260909000300, 20260918120000) describe already-installed production changes. Do not run them against production to reconcile Git. Beneficiary tracking still uses 20260918000100, colliding with the canonical savings_panel_single_projection filename; see ../docs/plans/TRACKING_RECONCILIATION_PLAN.md. Aval/Disk IO exact tracking rows are absent. This is source reconciliation only, not permission for db push/migration up or automatic repair. Aval supersedes four Disk IO definitions while retaining their PT409 changes. Historical recoveries are preserved unchanged: Aval pins OIDs/history; Disk IO refuses definition drift; beneficiary recovery keeps data and only disables new writes.


## Savings affiliate publication correction - 20260921

20260921000500 is APPLIED. Three publication/read functions accept the exact
unique active affiliate while preserving archived history. Current production
contracts were checked before apply; forward/recovery and ACL/identity denials
passed in isolated PostgreSQL. Existing private function backup enables exact
function recovery without deleting publication events or money. Owner-authorized
publication used the existing fingerprint/version RPC after 334/334 projections
matched ledger and pending=0. No production test DDL or test financial operations.

## 20260928000100 document_generation_core

Owner approved additive document schema, private bucket, final-event capture,
worker dispatch and capability catalog. Existing business rows are unchanged.
Recovery disables generation and restores the captured module visibility function
only if its applied hash still matches; preserves all historical documentary data
and private assets. Verified against isolated PostgreSQL before live application.

## H-SICOF-RELEASE-001 — 2026-10-03

Owner-authorized migrations `20261003000100_savings_period_composition` and
`20261003000200_sicof_workspace` are APPLIED. One guarded transaction preserved
twelve protected financial tables and existing function OIDs, owners and ACLs.
Private captured definitions support recovery without deleting period attribution,
scenario or historical-report evidence. The private Excel import preserves the
original bytes and 214 rows; it creates no account credit. Do not rerun the two
migrations to reconcile Git. The additional correction `20261003000300` is also
APPLIED: it changes only the new context reader, preserves the same full JSON and
source-review rules, and reduces a real 354-participant read from 21.3 to 4.34
seconds. Its guarded transaction preserved twenty existing financial/private
tables and legacy function definitions. Exact recovery retains the backup and
all historical data. Installation evidence and final release results are recorded in
`audits/H-SICOF-RELEASE-001.md`.


## H-SAVINGS-AUTO-CONTRIBUTIONS-001 — 2026-10-03

Migración 20261003000400 añade procedencia y permite actor NULL únicamente para recibos SYSTEM_SCHEDULE; respalda ocho funciones reemplazadas y valida trece funciones/tablas contra metadata instalada. Configuración inicialmente desactivada y piso 30/09/2026. Nuevas instrucciones, policy, ejecuciones y errores permanecen en schema privado. Activación separada, autorizada y auditada, con conjunto exacto de vencimientos validado en transacción. No se reejecutan migraciones SICOF 001–003.

Recovery 004 serializa la pausa con la ejecución, desprograma el job y conserva dinero/historia. El rollback estructural sólo procede si no hay registros nuevos dependientes; nunca elimina recibos o movimientos para revertir económicamente. Backup de filas reales/metadata se guarda privado fuera del artefacto público. Pruebas PostgreSQL aisladas y evidencia del antes/después acompañan la aplicación.

## H-FINANCE-READ-PERFORMANCE-001 — 20261003000500 APPLIED

Two reader definitions changed after exact baseline guards. Their private RLS-closed
definition backup and guarded recovery preserve original OIDs, owners and ACLs.
No financial table, writer, trigger, policy, index or historical row changed.
One REPEATABLE READ application compared exact before/after summary and self DTO,
validated the conditional response, and protected 23 existing tables and 185 function
contracts (only the two declared reader bodies changed). Recovery restores both
definitions and removes only this migration's helper and metadata backup. Do not
rerun installed migrations. Evidence: `qa/evidence/finance-read-performance.json`.

## H-SICOF-RESPONSE-LATENCY-001 — 006 aplicada; 007 y activación pendientes

`20261003000600_sicof_source_cache.sql` es aditiva: crea un schema privado, una tabla singleton, metadata, tres RPC de servicio y el invocador privado del worker. No reemplaza lectores/writers financieros existentes ni modifica saldos o historia. Rechaza nombres ya instalados y requiere infraestructura Vault/pg_net existente. La instalación no agenda cron ni crea secretos; configuración, despliegue Edge, primado y activación del job `sicof-source-refresh` cada cuatro minutos son pasos separados y verificados.

La aplicación 006 conservó 23 tablas protegidas y 182 contratos de funciones existentes según su evidencia focal. Las pruebas aisladas cubren permisos, vigencia exacta, concurrencia, errores, reemplazos, borrados y recuperación. Recovery desprograma únicamente este job y elimina explícitamente sus objetos aditivos sin CASCADE, después de restaurar el lector anterior; no restaura ni borra datos financieros. No reejecutar 006 para reconciliar Git.

La corrección propuesta `20261003000700_sicof_source_refresh_cadence.sql` reemplaza sólo `service_sicof_source_claim(boolean)` bajo guarda exacta de definición, owner y ACL, conservando OID y observaciones. El job normal no omite turnos por edad reciente; force=true conserva cooldown de 60 segundos y ambas ramas mantienen lease atómica de 90 segundos. Recovery contiene y restaura literalmente la definición 006 verificada. Cadencia 007, secretos, cron y publicación todavía pendientes al redactar esta adenda.


Estado verificado de esta adenda (SICOF latency activation receipt): migraciones 006 y 007 aplicadas, cada una conservando 23 tablas y 182 funciones financieras existentes. Edge SICOF v11 ACTIVE con JWT; copia inicial verificada y job privado único cada cuatro minutos activado. Lectura y XLSX reales usan la copia vigente, sin repetir la consulta a Google; 8.368 s y 7.774 s en las muestras medidas, sin promesa de carga instantánea. Evidencia: `qa/evidence/sicof-response-latency.json`; cierre y límites: `audits/H-SICOF-RESPONSE-LATENCY-001.md`. Este estado sustituye las menciones de activación pendiente anteriores en esta adenda.


## 20261007000300 -- Membership current revision signers -- APPLIED / VERIFIED

Owner-authorized exception H-MEMBERSHIP-DOCUMENT-REISSUE-001. Exact-definition guarded replacement of document_private.reissue only; same OID/owner/ACL and existing auth/module checks. No table, RLS, grants, triggers, financial writer or business-row migration. Forward chooses current signers only for membership / MEMBERSHIP_APPROVAL and records existing audit provenance. Inverse exact-definition recovery retains all revisions, including those issued after deployment. Baseline schema-only capture: scripts/fixtures/membership-document-reissue-schema.json. Apply after isolated forward/recovery/security tests and preserve transactional authority hashes.


## 20261014000100 -- savings_withdrawal_document_signers -- APPLIED / VERIFIED

Focal migration replaces only two scope conditions and one comment in document_private.reissue, guarded by exact before/after hashes and OID/owner/ACL preservation. It adds caja/SAVINGS_WITHDRAWAL_APPROVAL to the existing current-signers exception, without business-row changes during installation. Exact recovery restores the prior function and retains all issued revisions. Production application preserved transactional authority/security fingerprints; one owner-requested v3 was subsequently issued through the authenticated existing RPC. See docs/audits/H-SAVINGS-DOCUMENT-SIGNERS-UX-001.md and savings-document-signers/applied.json.

## 20261014000200 -- savings_withdrawal_history -- APPLIED / VERIFIED

One additive STABLE SECURITY DEFINER reader, authenticated-only behind savings.read and fixed empty search_path. It has bounded pages and an independent complete filtered count; no table, index, trigger, existing function, writer or business-row change. Recovery validates the exact installed definition before dropping only the new signature, without CASCADE. Roll the focal frontend back before removal. Isolated tests cover 522 withdrawals, permissions, search/status/identity/nulls and recovery drift/reapply. Application/readback status is recorded in audits/H-SAVINGS-WITHDRAWAL-HISTORY-001.md and qa/evidence/savings-withdrawal-history/applied.json.


## H-HISTORY-LOAN-PAYMENTS-001 ? candidato local, 2026-10-25

20261025000100_self_loan_history: PREPARED, NOT APPLIED. Solo agrega funci?n autenticada de lectura; no tablas, columnas, triggers, backfill ni DML financiero. El cat?logo vivo confirm? existencia de financial_approved_at y 267/267 solicitudes financieras aprobadas con hora. Pruebas PostgreSQL aisladas verificaron grants, controles exactos/duplicados, archivo y recovery sin p?rdida de solicitudes. Recovery elimina solo la funci?n nueva. Revalidar colisi?n de versi?n y cat?logo antes de instalar.


Activation authorized by owner on 2026-10-25. Google v20 and migration 20261025000100 installed; loan-history Edge v1 active. No business records or Sheet cells changed. See history-loan-payments deployment and live evidence for current verification.


### H-HISTORY-LOAN-PAYMENTS-001 ? published 2026-10-25

Owner-authorized activation completed: Google reader v20, additive migration
20261025000100, loan-history Edge v1 and Pages commit 3dce4af (version 2026102506).
The existing approval timestamp remains authoritative; Google cuotas/X and exact
authenticated Folio retain authority. Zero financial/Sheet/identity-session writes.
Production filters, refresh, auth denial checks and bundle hash verified. Populated
loan/clock/privacy cases passed isolated tests; live authorized account has no
loans. The proposed assisted-user probe was rejected by automatic approval review
and never executed. Evidence: docs/qa/evidence/history-loan-payments/deployment.json
and production-live.json; current result in docs/audits/H-HISTORY-LOAN-PAYMENTS-001.md.

### H-HISTORY-SNAPSHOT-001

20261026000100_loan_history_snapshot.sql is additive and installs disabled. It creates private observations/staging/run/lease state, metadata-only publication, own/admin/service RPCs and one 22:00 UTC cron schedule after verifying cron UTC/GMT. Configure Vault + worker before enabling; populate and verify the first complete publication before switching the user Edge reader. Recovery disables the schedule and entry points while retaining observations and all business/source records. No cleanup deletes historical business data. Current state: candidate tested locally; production DDL not applied.


## H-HISTORY-IMMEDIATE-APPROVAL-001 - 2026-10-26

20261026000200_loan_history_approvals adds own opaque approval revisions, a private exact SQL-definition backup, the approval trigger and own metadata RPC, and extends context display fields. It performs no business-row backfill or financial DML, no cron/global-publication change and no Google operation. Recovery first rolls frontend/Edge back, restores the exact saved context definition with OID/owner/ACL checks, then removes only this metadata infrastructure. Local PostgreSQL must verify grants/RLS, exact controls, targeted events, no-op suppression, cascades and recovery before production installation. Installation status is recorded in the focused audit/evidence.


## 20261027000100 — H-LOAN-AVAILABLE-CREDIT-001 — APPLIED; production verification PASS

Migración aditiva aplicada: política global apagada, exenciones afiliado/fondo,
auditoría inmutable, campo nullable de cálculo en `financial_session_snapshots`,
RPC acotadas, guard AFTER INSERT sólo Suti Préstamo y parche mínimo del cotizador
autenticado. No cambia el motor de tasas, los writers existentes, cuotas,
solicitudes históricas, elegibilidad ni sincronización de Historial.

El preflight de lectura verificó versión libre, objetos/columna ausentes, hash
exacto del cotizador y cero solicitudes vigentes con principal o fondo irresoluble.
La instalación exige el mismo hash del cotizador respaldado y conserva sus
firma/OID/owner/ACL. El saldo deriva de la publicación existente; su UUID y fecha
se revalidan bajo bloqueo junto con identidad, perfil, reservas y exenciones.

El recovery verifica deriva antes de restaurar la función exacta, elimina el
trigger nuevo, revoca las RPC nuevas e invalida sesiones derivadas. Conserva las
nuevas tablas, eventos y evidencias; nunca borra decisiones ni solicitudes. Las
pruebas PostgreSQL aisladas incluyen forward/recovery y denegaciones, con personas
sintéticas; las carreras nativas se ejecutan separadamente.

La revisión automática rechazó inicialmente el envío cloud de compilación por
requerir autorización explícita del contenido y destino. El propietario autorizó
después terminar, hacer commit, push y publicar el paquete revisado.

La migración se aplicó junto con su registro exacto en `supabase_migrations`
dentro de una misma transacción. La verificación productiva de sólo lectura
confirmó las 48 funciones previas sin cambios, el parche esperado del cotizador
con OID/ACL/owner preservados, 11 funciones nuevas, RLS, triggers y recovery
respaldado. La política global quedó apagada y sin excepciones individuales.
Backend `financial-legacy` v65 y Pages `9d743d3` están publicados, con CI exitoso.
Las verificaciones finales focal y global en producción terminaron con PASS.

## 20261028000100 ? historical loan manual-review guard

Owner-authorized additive operational register, pending-state RPCs and loan guard. Prepends a single review assertion to loan_capacity_private.resolve, retaining its exact prior definition privately; no financial statement changes. A before-insert/approval trigger closes direct writer bypasses. Twelve audited registrations are seeded in the same transaction using existing affiliate UUIDs, without personal cases in the public migration. Isolated PostgreSQL tests cover permissions, missing controls, fast quotes, insert/approval denial, audit immutability and evidence-preserving recovery. Prior Edge/frontend must be restored before retiring read RPCs during recovery; credit guards remain. Production state is recorded in the task evidence.

## 20261111000100 - assisted request actor check - APPLIED / VERIFIED

Replace one expression in `capture_program_request_impersonation()` to use the existing real-actor impersonation permission. Do not change global admin intersection, writer signatures, RLS, grants, trigger binding or business rows. Forward/recovery require exact predecessor hashes and retain all pg_proc metadata except prosrc; original readable definition is in `scripts/fixtures/loan-impersonation-context-before.json`. Recovery restores the exact old body and preserves request history. Local real PostgreSQL tests: original failure, own/assisted bank loan with and without target Auth, attribution, documents, idempotency, permission/session denial and recovery PASS (16/16). PR14 merged with CI/Pages successful. An initial apply was blocked before execution for the previous preproduction gate; the owner's subsequent explicit instruction to apply this exact correction in production resolved that decision. Applied 2026-11-11 03:26:21Z against reviewed main e79bfd1, after renewed preflight, readable backup and successful CI. Postcommit readback PASS: one function body and one migration metadata row, seven business-table fingerprints unchanged within the transaction, other captured function definitions and metadata preserved. Independent post-deployment review APPROVED. No real test request or designated preproduction deployment performed. [Audit](audits/H-LOAN-IMPERSONATION-CONTEXT-20261110.md).

## 20261127000100 - H-SAVINGS-JC-REPORT-001 - APPLIED / VERIFIED

Additive read-only `public.get_admin_savings_jc_report()` (SECURITY DEFINER, empty search_path,
`savings.reports`, EXECUTE only for `authenticated`). Guarded against prior installation and a taken
version; applied and recorded in `supabase_migrations.schema_migrations` in one transaction with
savings row counts unchanged (tx 2179, requests 82, participants 405, review records 1425). No table,
grant, RLS, writer or Google change. Recovery: `supabase/recovery/20261127000100_savings_jc_report.sql`
after reverting the frontend and deleting the `savings-jc-report` Edge.

## 20261207000100 - H-SAVINGS-JC-EDITABLE-001 - APPLIED / VERIFIED

Private schema `savings_jc_private` (backup of 14 reviewed definitions with md5/ACL, drift guard,
exact single-occurrence patch helper dropped at the end). Three append-only tables with forced RLS
and the shared mutation-rejecting trigger; five SECURITY DEFINER functions (empty search_path,
EXECUTE only `authenticated`, permissions checked in the backend). Captures add new ledger rows
only; no existing row, grant or policy changes. Apply only with `scripts/release-savings-jc-editable.js`
(db-preflight, db-apply, db-verify). Recovery: `supabase/recovery/20261207000100_savings_jc_capture.sql`
after reverting the frontend; restores the 14 definitions byte for byte and keeps all data. Both SQL
files are `-text` in `.gitattributes`. Applied 2026-12-07 after the owner's approval: no drift in the 14
definitions, financial row counts unchanged (tx 2589, requests 92, participants 413, receipts 2035,
certifications 328, review records 1425, audit 2605, certification snapshots identical), 14 backups,
five new functions `authenticated`-only; verify: grid 413 people, total equals ledger, 0 captures.

## 20261208000100 - H-SAVINGS-JC-IMPORT-001 - APPLIED / VERIFIED

Two SECURITY DEFINER functions (empty search_path, EXECUTE only `authenticated`, `savings.approve` +
`savings.write` checked in the backend): `lookup_admin_savings_jc_folios(text[])` (read only) and
`apply_admin_savings_jc_import(jsonb)` (1-200 amounts per call, same savings lock, writes only through
`save_admin_savings_jc_opening` / `save_admin_savings_jc_cell`, one subtransaction per amount,
idempotent by `client_action_id`). No table, data, grant, policy or existing function changes. Guarded
against missing dependencies and prior installation. Apply only with `scripts/release-savings-jc-import.js`
(db-preflight, db-apply, db-verify) after the owner's approval. Recovery:
`supabase/recovery/20261208000100_savings_jc_import.sql` after reverting the frontend; drops the two
functions and keeps imported amounts as ordinary captures. Both SQL files are `-text` in `.gitattributes`.
Applied 2026-12-08 after the owner's approval: financial row counts unchanged (tx 2590, requests 92,
participants 413, receipts 2036, certifications 328, audit 2607, captures 0, certification snapshots
identical), grid writers unchanged, two new functions `authenticated`-only; verify without writing:
unknown folio NOT_FOUND, unknown participant refused per amount, denied without permission.

## 20261208000200 - H-DOCUMENT-SIGNER-REMOVAL-001 - APPLIED 2026-12-08

Adds `document_private.signer_removals` (private, forced RLS, no grants, immutable trigger) and a
`signer_removal_recovery` column; relaxes `configurations_signers_check` to "array" (zero signers
allowed). Patches `document_generation_command`, `document_layout_persist` and
`resolve_configuration_without_layout` by exact fragments after verifying each normalized baseline
MD5 (any drift aborts before writing); OID, owner and ACL are verified unchanged. No existing row is
updated or deleted. Recovery restores the saved definitions and the constraint, drops the table and
column, and refuses once any removal or zero-signer configuration exists. Forward, drift, recovery
and reapply tested in PGlite (`scripts/test-document-signer-removal.js`). Both SQL files are `-text`.
Applied 2026-12-08 with owner approval via `scripts/release-document-signer-removal.js` (preflight,
edge-compile, db-apply, edge-deploy, db-verify, edge-verify; evidence in
`docs/qa/evidence/document-signer-removal/release.json`). Rollback: revert the frontend, then
`edge-rollback --confirm-rollback` and `db-recovery --confirm-recovery` (refused once a removal exists).

## 20261215000100 - H-SAVINGS-SAVER-REMOVAL-001 - APPLIED / VERIFIED 2026-12-15

Creates private schema `savings_removal_private` (`function_backup`, `steps`, `remove`, `restore`; no
grants) and two public functions: `get_admin_savings_removal_context(uuid)` (SECURITY DEFINER,
`authenticated`, requires `savings.read`) and `service_savings_saver_removal(...)` (SECURITY DEFINER,
`service_role` only; checks the Auth session, the effective affiliate and the loan reading). Replaces
the four history guards (`reject_savings_history_mutation`, `savings_review_immutable`,
`savings_review_normalization_immutable`, `savings_refunds_private.immutable`) with the same body plus
one first line that lets a DELETE through only inside the removal's own transaction; owner, ACL, OID
and attributes are kept and the originals are saved in `function_backup`. Guarded: owner `postgres`,
not installed, dependencies present, the four guard MD5s equal the reviewed baseline. No row changes.
Tested on a private replica of production (`scripts/test-savings-saver-removal-replica.js`, all 416
savers removed and restored byte for byte). Apply only with `scripts/release-savings-saver-removal.js`
(preflight, db-apply, db-verify, edge-deploy, edge-verify) after the owner's approval. Recovery:
`supabase/recovery/20261215000100_savings_saver_removal.sql` after reverting the frontend and
`edge-rollback`; restores the four guards byte for byte and drops the functions, keeping the archive
rows and `restore`. Both SQL files are `-text` in `.gitattributes`.
Applied 2026-12-15 after the owner's approval («sí, publícalo»): preflight (guard baselines equal, 416
participants, 40 tables fingerprinted, live loan reader equal to ours), db-apply in one transaction
(data identical before/after, 8 definitions equal to the tested replica, guard OID/owner/ACL kept),
db-verify (anonymous 401, unknown person NOT_FOUND, writer 403 for users, data unchanged), Edge
`savings-saver-removal` v1 (verify_jwt, readback) and edge-verify (CORS, 401, 400, NOT_FOUND, loan
sheet readable, data unchanged, 0 removals). Evidence: `docs/qa/evidence/savings-saver-removal/release.json`.
