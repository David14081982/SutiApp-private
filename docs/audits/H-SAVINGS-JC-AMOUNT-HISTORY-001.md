# H-SAVINGS-JC-AMOUNT-HISTORY-001

## PRE-CHANGE AUDIT — 2026-12-03

- Objetivo autorizado: añadir al Excel del botón Reporte JC la hoja «Monto a Ahorrar», con las cinco columnas de la imagen. El propietario confirmó historial completo por folio, altas y cambios.
- Alcance: proyección de lectura adicional y exportación Excel existente. No modificar saldos, columna F, descuentos, retiros, fórmulas, datos financieros ni pantalla.
- Base aislada: origin/main 58f951a, actualizado mediante fetch; no incluir cambios del workspace principal.
- Archivos: este documento; supabase/functions/savings-jc-report/index.ts; nueva migración 20261203000100_savings_jc_amount_history.sql y recovery homónimo; scripts/test-savings-jc-amount-history.js; scripts/release-savings-jc-amount-history.js; docs/qa/evidence/savings-jc-amount-history/*; entrada de docs/AGENT_CHANGELOG.md; índice derivado docs/architecture/SUTIAPP_ARCHITECTURE_REGISTRY.json y sus salidas generadas si requeridas por el generador.
- Autoridad: Supabase. Históricos importados savings_review_records (Solicitud de Ahorro y Solicitud Cambio ahorro), sustituidos únicamente por snapshots aceptados de savings_balance_certifications/savings_audit_events cuando existan; no usar propuestas administrativas no confirmadas. Operación posterior: savings_contribution_plans/savings_enrollments/savings_requests. Folio TEXT exacto; Auth no es requisito de existencia.
- Lector nuevo: get_admin_savings_jc_amount_report(), que llama al lector existente get_admin_savings_jc_report() sin sustituirlo y añade amount_history en el mismo snapshot SQL. Escritores existentes intactos. Edge conserva JWT del usuario y permiso savings.reports.
- Fechas: inicio del descuento en altas históricas; fecha original en cambios históricos; effective_from en planes. El primer plan certificado se identifica como registro de continuidad, no como alta ni cambio nuevo. Nulos permanecen visibles como «Sin dato». TRUE/FALSE/guiones históricos se conservan literalmente. Comentarios de celda documentan procedencia sin columnas adicionales. Todas las personas del reporte conservan representación, incluso sin historial disponible; también se conserva el histórico de folios ya terminados.
- Invariantes: valores/fórmulas/estilos previos de Ahorro, Retiro y Notas idénticos; información nueva sólo en la nueva pestaña y notas de celda. Sin sumar tarifas históricas como saldo. No Google, no cálculos financieros nuevos, no mocks productivos, no cachés, no URLs privadas.
- Riesgo: mezclar importación con operación o interpretar fechas de continuidad como cambios. Mitigación: procedencia y tipo explícitos en comentarios/estado, datos faltantes sin inferir. Rechazar identidad inconsistente/contrato inválido.
- Tests: PostgreSQL aislado para grants/permiso, secuencia y fechas, ceros/nulos, folios con ceros iniciales, propuestas no aceptadas, snapshots confirmados, cobertura, recuperación. Excel: comparar tres hojas anteriores, cinco encabezados, fechas y montos numéricos, filtros, orden y comentarios; lectura real y descarga desde el botón.
- Recovery: revertir Edge al código anterior y retirar sólo la RPC nueva; no borrar ni restaurar filas de negocio. Instalar RPC antes de Edge. Huellas de tablas y funciones previas antes/después.
- Navigator: registry stale en workspace original; lookup requiere discovery dirigido. Confirmados repository -> Edge savings-jc-report -> get_admin_savings_jc_report. Actualizar dependencia de la RPC nueva en índice aislado.
- Skills: architecture-navigator, pre-change-audit, source-of-truth-guardian, legacy-google-guardian, database-migration-guardian, supabase-security-review; post-change-verification y architect-reviewer al cierre. UI preservation: pantalla sin cambios; verificar botón existente. Regresión global de imágenes: NOT APPLICABLE.
- Status: PASS para implementación y pruebas focales. No DDL de pruebas en producción.

## DATABASE MIGRATION AUDIT

Nueva función STABLE SECURITY DEFINER con search_path vacío, sin parámetros de identidad, grant sólo authenticated y permiso backend savings.reports. No tablas, triggers, constraints, RLS ni grants de objetos existentes cambian. PK/FK e índices actuales identifican registros/planes/enrollments; fuentes históricas inmutables. La función anterior se preserva. Numeración 20261203000100 libre al preflight (última instalada 20261127000100); verificar otra vez al aplicar. Recovery no toca datos. Verdict: PASS, condicionado a pruebas aisladas y huellas de despliegue.

Ampliación de validación durante preview: cuatro registros históricos carecen de folio (tres cambios y una solicitud inicial). Se conservan como «Sin folio», con su fila de origen, sin asignarlos a persona ni eliminarlos. NULL coincide con NULL, pero cualquier discrepancia de identificador no nulo sigue bloqueada. No se amplía el conjunto de archivos ni los permisos.

Ampliación de evidencia: scripts/test-savings-jc-amount-history-live.js reutiliza el recorrido real ya existente, redirige su evidencia al directorio de esta H y comprueba la hoja descargada. No modifica el test ni evidencia anteriores. El Registry ya estaba stale en origin/main: se regenerarán exclusivamente sus salidas derivadas con el generador existente. Artefactos privados de preview/descarga en .tmp/jc-amount-history-private; copia entregable en outputs/jc-monto-a-ahorrar-20261203. Sin cambios adicionales de pantalla.

La comparación independiente de archivos queda reproducible en scripts/verify-savings-jc-amount-history.py (openpyxl sólo lectura; sin autoría de Excel).

## H-SAVINGS-JC-AMOUNT-HISTORY-001 RESULT

- Status: PASS (activación backend y descarga real verificadas).
- Files changed: una Edge, migración/recovery aditivos, cuatro scripts focales de prueba/release, auditoría/bitácora/evidencia, cinco archivos del Registry derivados. Sin cambios a UI, bundle ni helpers compartidos.
- Source-of-truth verdict: PASS. Supabase único; importados originales o snapshots confirmados, planes canónicos. Propuestas administrativas sin aceptación no sustituyen el historial. No se leen Google, navegador ni datos simulados.
- Invariant verdict: PASS. Ocho tablas mantienen conteos y huellas; 157 funciones previas intactas. Identificadores TEXT, ceros, nulos, fechas y estados originales preservados. Sin DML financiero.
- Build: bundleOnly del Edge PASS; savings-jc-report v2 ACTIVE y verify_jwt=true. Frontend build NOT APPLICABLE (sin cambios).
- Tests: ocho grupos PostgreSQL/Excel aislados PASS; recovery aislado PASS; contrato productivo y denegación anónima PASS; navegación real Admin > Ahorro > Reporte JC PASS. Excel descargado: cuatro hojas, 862 registros, 408 personas cubiertas, 417 folios distintos no nulos, cuatro registros «Sin folio», tres importes nuevos «Sin dato». Comparación independiente de 11,549 celdas previas PASS; única exclusión Notas!A2 por fecha/hora de generación. Cero errores Excel.
- Security: permiso savings.reports en backend; JWT usuario; authenticated únicamente; anon/service_role sin EXECUTE en RPC nueva. Sin URLs privadas ni secretos en Excel/evidencia. Prueba navegador bloqueó dos solicitudes financial-legacy ajenas a esta exportación; cero escrituras de tablas y cero errores de página.
- Legacy impact: READ ONLY. No Sheets/Apps Script, fórmulas, certificados, descuentos ni saldo inicial alterados.
- UI preservation: seis pestañas y botón existente conservados; captura de diseño de Excel inspeccionada. Regresión global de imágenes NOT APPLICABLE (sin componentes compartidos modificados).
- Unexpected files changed: ninguno en checkout aislado; evidencia previa no sobrescrita. Workspace principal preservado.
- Known limitations: la fecha del primer plan certificado registra continuidad operativa, no el comienzo histórico; se explica en cada nota. Montos de aportación no prueban pagos. Cuatro registros sin identidad y tres importes sin dato se muestran sin inferirlos. No se corrige F ni se aplica la simulación anterior. El renderizador de vista previa oculta ceros iniciales al dibujar; el XLSX real mantiene 0002–0005 como TEXT, comprobado con dos lectores. Código conservado en checkout aislado, sin commit/push solicitado.
- Evidence: docs/qa/evidence/savings-jc-amount-history/{isolated,release,browser-published,download,workbook-comparison}.json. Excel entregable en outputs/jc-monto-a-ahorrar-20261203/Reporte_JC_Ahorro_2026-12-03.xlsx del workspace principal.

Verificación final adicional: suite completa del Registry PASS (generación, freshness/stale, lookup, relaciones, permisos, fallback, incremental, secretos y determinismo). El primer intento detectó edición concurrente de evidencia y se repitió sobre árbol estable; no existe fallo pendiente. Endpoint desplegado sin sesión HTTP 401; preflight HTTP 204/origen sutiapp.com. WORK_QUEUE_HISTORY.md no existe; WORK_QUEUE.md corresponde al MASTER PLAN de préstamos y no se autocontinúa. La autorización de esta H proviene directamente de la petición actual del propietario.

## ARCHITECT REVIEW

Task reviewed: H-SAVINGS-JC-AMOUNT-HISTORY-001.

Verdict: APPROVED.

What Codex did correctly: autorización del propietario cubre la pestaña y su historial completo; extensión sólo de lectura; recuperabilidad y equivalencia de hojas existentes probadas. Revisión contrastada con diff, SQL, controles Edge y XLSX descargado, no sólo con el resumen.

Important findings: se preservan solicitudes de folios terminados además de los 408 actuales; registros sin folio no se vinculan artificialmente. Las fechas de continuidad operativa no se venden como cambios de cuota. Datos faltantes son visibles.

Problems detected: ninguno pendiente dentro de esta H. La inexistencia de información histórica no se resuelve inventando movimientos. La petición previa de auditar/corregir F permanece separada.

Architecture implications: reader wrapper adicional, sin reemplazar el lector anterior, un único snapshot SQL. Edge existente amplía el Excel; ninguna pantalla ni infraestructura compartida cambió. Registry derivado actualizado desde la base vigente; arrastraba stale anterior.

Source-of-truth implications: autoridad financiera única conservada; original importado y aceptación registrada tienen papeles explícitos. Excel es salida, no fuente de operación.

Security implications: RPC no recibe persona ni folio arbitrario; permiso backend y JWT existentes. No facultades de escritura nuevas.

Data implications: 8 huellas financieras y 157 funciones anteriores idénticas; recuperación elimina sólo la RPC nueva después de revertir Edge. No históricos borrados.

Owner decision required: NO.

Recommended next action: entregar el Excel verificado y comunicar disponibilidad. No autocontinuar correcciones financieras ni otra H.

### RESPONSE TO CODEX

Aprobar H-SAVINGS-JC-AMOUNT-HISTORY-001. Entregar la descarga verificada del botón y explicar los cuatro registros sin folio. Conservar código/evidencia aislados; no corregir datos ni iniciar otra H. La presente revisión no autoriza nuevas tareas de task-orchestrator.

### SUTIAPP ARCHITECT REVIEW

Task: H-SAVINGS-JC-AMOUNT-HISTORY-001.
Verdict: APPROVED.
Critical findings: ninguno bloqueante; ausencias históricas explícitas.
Source of truth: PASS — Supabase.
Architecture: PASS — adición focal.
Security: PASS — JWT + savings.reports.
Data: PASS — huellas/valores/formulas preservados.
Legacy: READ ONLY.
Owner decision: NO.
Next action: entrega, sin autocontinuación.
Response generated for Codex: YES.
