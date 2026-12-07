# H-SAVINGS-JC-EDITABLE-001

## PRE-CHANGE AUDIT — 2026-12-07

- Objetivo autorizado: convertir «Reporte JC» de Admin › Ahorro en una pestaña con la hoja «Ahorro» editable como Excel (maqueta del propietario `maqueta-reporte-jc.html`): Saldo inicial, una columna por fecha, Retiros en línea, Revisado, Totales, búsqueda, filtro por proceso, descarga del Excel y tres indicadores.
- Decisiones del propietario: el valor capturado es definitivo; sin motivo, sin diálogo, sin deshacer y sin bloqueos (se permiten negativos, semestres cerrados y retenciones; gana la última escritura). Sólo se rechaza el dato inválido. El saldo negativo se pinta en rojo. Todo debe coincidir en todos lados (pantalla JC, Excel, Resumen, Personas, Historial, conciliación, app del afiliado y reporte RH) sin filas de corrección ni alertas visibles; auditoría invisible en `savings_audit_events`. Permisos: `savings.reports` para ver; `savings.approve` + `savings.write` para editar. Los retiros se capturan en su propio registro, no en Ajustes. Ocultar antecedentes, revisión de importación y certificación sin borrar datos. El reporte RH toma lo capturado. SICOF y flujo de efectivo fuera de alcance.
- Base aislada: origin/main 58f951a + commit de lo pendiente de `.tmp/jc-amount-history` (copiado, no movido) en la rama `feat/savings-jc-editable`, carpeta de trabajo propia. Sin cambios en main ni en `.tmp`.
- Archivos: este documento; migración `20261207000100_savings_jc_capture.sql` y su recovery; `.gitattributes` (bytes exactos de ambos SQL); `app/savings-jc-repository.js`, `app/savings-jc-grid.jsx` (nuevo), `app/savings-panel-admin.jsx`, `app/savings-certification-admin.jsx`, `scripts/build-bundle.js`, `app/bundle.js`, `SutiApp.html`, `sw.js` (v2026120701); pruebas `scripts/test-savings-jc-capture.js`, `scripts/test-savings-jc-grid-browser.js`, ajustes a tres pruebas previas de navegador; `scripts/release-savings-jc-editable.js`; evidencia `docs/qa/evidence/savings-jc-capture/*`; entradas de bitácora, decisiones, fuentes de verdad, reglas de migración y Registry derivado.
- Autoridad: Supabase. El ledger `savings_transactions` sigue siendo la única autoridad del saldo. Cada captura es una fila nueva (append-only) en `savings_jc_captures` / `savings_jc_withdrawal_entries` / `savings_jc_review_events`; cuando el importe cambia, además un movimiento nuevo del ledger con clave `SAVINGS_JC_CERTIFIED:` / `SAVINGS_JC_RECEIPT:` (DATED), `SAVINGS_JC_OPENING:` (OPENING_ADJ) o `SAVINGS_JC_WITHDRAWAL:` (JC_WITHDRAWAL), y un evento de auditoría. El snapshot de la certificación, los movimientos existentes y la evidencia importada nunca se editan ni se borran.
- Lectores: las 14 funciones que muestran el ahorro se parchean con reemplazos exactos de una sola ocurrencia para que lean lo capturado (celda capturada → valor capturado; sin capturas → idéntico a hoy). Copia previa en `savings_jc_private.function_backup` con su md5 y ACL; guardia de deriva aborta si producción no coincide con lo revisado. Wrapper `get_admin_savings_jc_report()` conserva el contrato y el Excel actuales.
- Invariante del reporte: inicial + Σ celdas − retiros + ajustes = saldo (ledger), por persona.
- Riesgos: (1) un lector que no vea la captura → mitigado parcheando los 14 lectores y comparando todas las vistas tras cada tipo de captura; (2) descuentos automáticos que fallen con saldo negativo → `apply_receipt` sólo exige capital disponible cuando el descuento baja; (3) caché del afiliado (`self_version`) → la guardia incluye md5, dueño y ACL de 15 dependencias y se probó que sin capturas sigue válida; (4) doble envío → `client_action_id` idempotente, conflicto explícito si cambia el contenido.
- Recovery: `supabase/recovery/20261207000100_savings_jc_capture.sql` restaura byte a byte las 14 definiciones desde la copia y retira sólo las funciones nuevas; conserva todas las filas (capturas, movimientos y auditoría). Revertir antes el frontend.

## DATABASE MIGRATION AUDIT

Una transacción (`lock_timeout` 2 s, `statement_timeout` 120 s). Crea el esquema privado `savings_jc_private` (sin acceso para public/anon/authenticated/service_role), tres tablas append-only con RLS forzada y trigger que rechaza UPDATE/DELETE, cinco funciones públicas SECURITY DEFINER con `search_path` vacío y EXECUTE sólo para `authenticated` (`get_admin_savings_jc_grid`, `save_admin_savings_jc_cell`, `save_admin_savings_jc_opening`, `save_admin_savings_jc_withdrawal`, `save_admin_savings_jc_reviewed`). Las escrituras validan permiso en el backend, participante canónico con inscripción, fecha del reporte, importe (≥ 0, dos decimales; retiros > 0 salvo $0 para anular) y categoría. Los retiros «Sin entregar» son de sólo lectura. No cambia ningún dato existente, grant de objetos existentes ni política RLS. El parche de `apply_receipt` sólo relaja la comprobación cuando el descuento sube el saldo.

Los cuerpos vivos de producción tienen finales de línea mixtos (CRLF en `projection_before`); el parche conserva el estilo del cuerpo. El archivo SQL se guarda con bytes exactos (`-text` en `.gitattributes`) y sin bytes CR literales.

## H-SAVINGS-JC-EDITABLE-001 RESULT

- Status: PASS local (réplica privada con datos reales y navegador). **No aplicado en producción**: espera el «sí» del propietario.
- Pruebas con datos reales (réplica PGlite de producción, fuera del repositorio, borrada al terminar): ver `docs/qa/evidence/savings-jc-capture/replica-results.json`.
  - Sin capturas: 49 consultas globales idénticas, Excel idéntico (3 hojas, celdas, formatos y notas) y las 413 personas idénticas en todas sus vistas, incluida la app del afiliado y su caché.
  - Capturas: celdas certificadas y posteriores al corte, saldo inicial, retiros importados/app/admin, cambio de fecha, $0, retiro sin entregar de sólo lectura, rechazos por dato inválido, negativos, última escritura, idempotencia, Revisado; tras cada una coinciden JC, Excel, Resumen, Personas, Historial, conciliación, RH y app del afiliado, sin filas de corrección visibles. Invariante y «Atención» intactos; snapshot y movimientos previos idénticos.
  - Negativo: antes del cambio el descuento automático fallaba (`SAVINGS_RECEIPT_EXCEEDS_AVAILABLE_CAPITAL`); después se aplica y la proyección sigue correcta.
  - Rendimientos: 0 periodos y 0 asignaciones pagadas → una captura en semestre cerrado no cambia ningún rendimiento.
  - Permisos: sin `savings.reports` no ve; con sólo reportes ve en modo lectura; edición exige `savings.approve` + `savings.write`.
  - Recovery: definiciones restauradas byte a byte; datos conservados.
- Navegador (`scripts/test-savings-jc-grid-browser.js`, 1440 y 390): PASS. Enter/Tab/Esc, flash de guardado, error en rojo y reintento, formatos `$1,200.50`, celdas grises fuera del proceso, negativo en rojo, columnas fijas, retiros en línea, Revisado, filtros, totales, descarga, usuario de sólo lectura y secciones ocultas.
- Pruebas previas: Reporte JC y Historial de retiros PASS (actualizadas por la séptima pestaña y la etiqueta «Descargar Excel»). Certificación, panel de referencia y retiro individual fallan igual en el código base (preexistente, no causado por este cambio).
- Pantallas ocultas (`SHOW_LEGACY_REVIEW=false`, prop `sourceReview=false`): antecedentes, revisión de importación, certificación/publicación y evidencia original. Se conservan «Accesos al programa», «Modificar importe programado» y comprobantes porque son operación vigente. Datos y tablas intactos.
- Security: permisos en backend; sin identidad del cliente; RLS forzada; append-only por trigger; auditoría sin datos sensibles en la evidencia.
- Legacy impact: ninguno. Sin Google, SICOF ni flujo de efectivo.

## ARCHITECT REVIEW

Verdict: APPROVED para publicación condicionada al «sí» del propietario.

El valor capturado se materializa como movimiento nuevo del ledger, así que toda vista que ya sumaba el ledger coincide sin lógica paralela; los lectores que leían el snapshot certificado se parchean con reemplazos exactos y protegidos por huella. La prueba de identidad sin capturas con datos reales es la garantía de no regresión. Recovery no toca datos.

Owner decision required: SÍ — autorizar la subida (migración y después la app).
