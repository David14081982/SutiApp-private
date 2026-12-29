# Fuentes de verdad

## Requisiciones de SUTIFINANZAS — H-SUTIFINANZAS-REQUISICIONES-001 (candidato local)

Fuente única: `sutifinanzas_private` en Supabase (requisiciones, conceptos, comprobantes, archivos,
mensajes, firmas, avisos e historial; contador de folios por año). Archivos: bucket privado
`sutifinanzas-requisiciones`, sólo con URL firmada de la función `sutifinanzas-requisiciones`. El libro
«Finanzas» («Requisición» y «Gasto por secretaría») es **copia**: se identifica por UUID propio
(columna «ID», antes «PATROCI» / A-B) y nunca lee ni reescribe filas de Glide; no es fuente ni fallback.
Encendida desde 2026-12-27: cada cambio de una requisición real se copia; eliminarla borra sólo sus filas. El presupuesto sigue
viviendo en el libro. Los datos de Glide siguen en el libro hasta la migración histórica.
Sugerencias de partida: `sutifinanzas_private.item_hints` (historial de conceptos de Glide, cargado una vez
leyendo el libro «Finanzas») más los conceptos aprobados en SutiApp; sólo sugieren, la partida la elige
quien captura.
Secretarías y claves presupuestales: `sutifinanzas_private.secretariats` / `budget_items`, editadas en
Admin › SUTIFINANZAS › Secretarías / Claves presupuestales. Las hojas «Clave Secretarias» y «Claves
Presupuestales» fueron sólo la semilla y desde ahí reciben copia (ubicada por clave y nombre). Cada
requisición guarda la clave y el nombre con que se capturó; eso es lo que leen sus informes.
Si la tarjeta se muestra en Inicio: `sutifinanzas_private.home_card` (una fila), cambiada sólo en Admin ›
SUTIFINANZAS › Permisos («Mostrar en Inicio»); quién la ve lo decide `public.sutifinanzas_home_card()` con la
identidad efectiva (con Tomar control, la persona atendida).
Rediseño (ADR-134, publicado el 2026-12-29): todo sigue en `sutifinanzas_private`, en tablas nuevas del
módulo: monto programado (`requisition_plans`), documento de cada concepto y tipo de cada archivo
(`concept_docs`, `file_doc_types`), motivos de lo autorizado sobre lo programado (`approval_reasons`), revisión
y correcciones de Finanzas (`finance_reviews`, `correction_requests`), fecha límite para comprobar
(`proof_deadlines`) y sus recordatorios (`deadline_reminders`), reembolsos y devoluciones con sus comprobantes
(`settlements`, `settlement_files`) y las requisiciones que ya estaban cerradas antes del rediseño
(`closed_before_followup`). El valor final no se guarda: lo calcula `sutifinanzas_private.final_value` cada vez.
El libro sólo recibe copia («Gran total Proyectado», reembolso y «Valor final»).
«Ver Requisiciones como» (ADR-135, publicado el 2026-12-29): la cuenta que puede usarlo y los accesos directos
(correo y texto del botón) viven sólo en `sutifinanzas_private.view_as_settings` (se llenan al publicar desde un
archivo privado; nunca en el repositorio); el modo activo de cada sesión en `view_as_sessions`; las requisiciones
de prueba del propietario en `owner_tests`; la bitácora en `view_as_actions`.

## Eliminar de Ahorro — H-SAVINGS-SAVER-REMOVAL-001

Sin fuente nueva. Quien no está en `savings_participants` no es ahorrador: al eliminarlo desaparece de
todos los lectores de Ahorro (Resumen, Personas, Reporte JC y su Excel, Historial, RH, app del
afiliado) porque sus filas ya no existen. Préstamo activo: «HISTORIAL P V2» en vivo (mismo lector que
el retiro); la foto `loan_history_private.observations` no se usa. La copia en
`savings_registration_removal_archive` es respaldo oculto, nunca fuente ni fallback.

## Importar en el Reporte JC — publicado 2026-12-08

«Importar» no es una fuente nueva: cada monto del archivo se guarda como una captura de la tabla
(`savings_jc_captures`, mismo escritor que la edición de una celda) y, si cambia el importe, como
movimiento del ledger `savings_transactions`, que sigue siendo la única autoridad. El Excel subido no
se guarda. Nombre y Tipo salen de Afiliados (`affiliates.full_name`,
`financial_employee_category_code`) y Proceso de `savings_participants`; nunca del archivo.

## Reporte JC editable — publicado 2026-12-07

La captura de la pestaña «Reporte JC» es el valor definitivo de cada celda (saldo inicial, fecha,
retiro). Se guarda en `savings_jc_captures` / `savings_jc_withdrawal_entries` (append-only; la última
fila por celda manda) y se materializa como movimiento del ledger `savings_transactions`, que sigue
siendo la única autoridad del saldo. Todas las vistas de Ahorro (JC, Excel, Resumen, Personas,
Historial, conciliación, RH y app del afiliado) leen ese resultado. Revisado:
`savings_jc_review_events` (sin efecto financiero). El snapshot de certificación y la evidencia
importada quedan como antecedente oculto, nunca editado.

## Reporte JC de Ahorro — publicado 2026-11-27

`get_admin_savings_jc_report` → Edge `savings-jc-report` → `SavingsJcRepository` → botón
«Reporte JC» de Admin › Ahorro. Excel derivado, nunca autoridad. Saldo (HOY) = suma de
`savings_transactions` del participante canónico. Fechas hasta el corte certificado (06-09-2026):
`savings_balance_certifications.source_snapshot` aprobado con las etiquetas de
`savings_review_records.field_defs`; después: CONTRIBUTION/ADJUSTMENT/REVERSAL por
`contribution_date`. Saldo inicial = REGULARIZATION − historial desde el 05-07-2026 + retiros
importados fechados entre el 05-07 y el corte. Retiros: hoja importada «Solicitud de retiro» y
`savings_requests` (importe entregado = débitos WITHDRAWAL enlazados por `idempotency_key`).
Nombre por `savings_affiliate_display_name`; tipo de empleado por
`affiliates.financial_employee_category_code`. Permiso `savings.reports`. Sin escrituras ni Google.
Si una fila no cuadra con el ledger o aparece un movimiento sin columna aprobada, no hay archivo.

## Número de empleado corregido — aplicado y verificado, 2026-11-11

H-EMPLOYEE-NUMBER-CORRECTION-001 conserva `public.affiliates.numero_control`
como autoridad del número actualmente asignado y el UUID como identidad interna.
Por instrucción del propietario, un número abandonado tras una corrección puede
asignarse a otra persona si ningún afiliado lo conserva, incluidos los archivados.
RH asigna el número; SutiApp no lo genera. `affiliate_control_changes` conserva
su evidencia existente, pero deja de reservar números en este candidato.
Esta excepción sustituye sólo la reserva histórica descrita el 2026-10-15;
no cambia relaciones por UUID, permisos, autoridades financieras ni Google.
No crea una nueva constancia, motivo obligatorio o pantalla. Migración
20261111000200 aplicada a las 16:40:31Z tras autorización expresa de producción
sin preproducción adicional; metadata y nueve tablas conservadas. PR17/Pages
publicados con CI aprobado. La entrega local anterior queda como evidencia histórica.
Véase [alcance y evidencia](audits/H-EMPLOYEE-NUMBER-CORRECTION-001.md).

## H-FINANCIAL-MOSTRAR-OVERRIDE-001 — activación autorizada, 2026-11-06

financial_programs, financial_funds y financial_rules siguen como autoridad
única. visibility_mode mantiene AUTO/MOSTRAR/OCULTAR y el writer existente
set_financial_rule_visibility: permiso financial_criteria.visibility.write,
motivo, auditoría e invalidación de snapshots. MOSTRAR puede superar el cierre
por fecha en la política autorizada; no cambia criterios de elegibilidad,
publicación, estados habilitados ni autoridades financieras. No hay nuevas
columnas, tablas, RPCs, cachés ni fallback. Edge y SQL consumen el mismo modo.
El corte histórico del 2026-10-05 conserva su evidencia; su prohibición absoluta
de MOSTRAR queda enmendada por la instrucción del propietario del 2026-11-06.
SQL y Edge v68 activados: catálogo real y cotizaciones verificadas, sin escrituras
de negocio. Los siete dominios protegidos conservan conteos y fingerprints.

## Adelantos de enero 2027/2028 — H-LOAN-JANUARY-FUNDS-001

La ampliación autorizada conserva financial_programs, financial_funds y
financial_rules como única autoridad. Las seis reglas nuevas se crean mediante
los writers administrativos existentes, con actor/motivo y sin procedencia Google
inventada. SUPABASE_RULE:UUID identifica la regla nativa; los identificadores
legacy permanecen intactos. Los snapshots siguen siendo derivados invalidables.
146 reglas/35 fondos/3 programas describe el corte importado, no un límite al
crecimiento autorizado del catálogo. Véase la auditoría para aplicación/readback.

## Cambio administrativo de número — publicado y verificado, 2026-10-15

`public.affiliates` conserva la única autoridad del número vigente y su UUID
identifica al afiliado. La nueva RPC `change_admin_affiliate_control` sólo modifica
ese campo y la versión/fecha/actor del perfil para invalidar cotizaciones previas.
`affiliate_control_changes` registra evidencia privada inmutable y reserva números
anteriores; no es un padrón ni un fallback de identidad. Las relaciones existentes
por número no se resuelven automáticamente mediante esa bitácora.

Lectores/escritores: `AdminAffiliatesRepository` → tres RPCs con permisos de Afiliados
y límite de módulo. Informe derivado de claves declaradas y coincidencias exactas;
sin datos financieros ni documentos en su contenido. No hay mock/cache persistente.
Migración 20261015000100 aplicada y verificada; 225 tablas existentes sin cambios.
Pantalla publicada en sutiapp.com, v2026100421; evidencia backend-applied.json, backend-verified.json y published.json.
Véase [H-AFFILIATE-CONTROL-CHANGE-001](audits/H-AFFILIATE-CONTROL-CHANGE-001.md).

## H-LOAN-DATED-FUND-CUTOFF-001 — publicado y verificado, 2026-10-05

Supabase financial_programs/financial_funds/financial_rules conserva la única
autoridad de criterios; `available_on` conserva su fecha original. La nueva
política deriva el límite de nómina restando un mes calendario, con corte
inclusivo en America/Hermosillo que prevalece sobre MOSTRAR. El helper Edge
filtra la disponibilidad y el resolver SQL protege cotizaciones de snapshots
anteriores. `availableCreditTotal` ya suma sólo opciones AVAILABLE y permanece
intacto, igual que sus consumidores Inicio/Financiera. Sin autoridad alternativa,
fallback, escritura Google o modificación de datos históricos. Migración
20261005000100 y Edge v62 activos. La sesión live verificada pasó de 5 a 4
fondos y de $143000 a $133000; 47 reglas permanentes conservadas. El HTTP 401
inicial quedó resuelto al restablecer la credencial de gestión.


## H-SICOF-SAVINGS-AUTHORITY-001 — instrucción permanente, 2026-10-04

El propietario ratifica: «Los valores descritos en el ahorro que se encuentran en Supabase de los ahorradores son correctos y de no serlo quien debe corregirlos es la encargada del programa no tú, estos valores tómalos como válidos».

Los lectores y cálculos de Ahorro/SICOF deben consumir los valores existentes como válidos, incluidas las aportaciones históricas registradas. No exigir de nuevo al propietario que los confirme, certifique o concilie ni invalidarlos porque falta una comparación con un importe esperado histórico. La encargada conserva la responsabilidad de corregir mediante el flujo existente; el agente no modifica valores para hacerlos coincidir con expectativas.

Esta decisión ratifica la autoridad Supabase y la aceptación previa de importes programados de H-SAVINGS-AUTO-CONTRIBUTIONS-001. Prevalece sobre cualquier interpretación anterior del agente que trate los valores existentes como dudosos. No cambia el significado de un campo, no transforma aportación en saldo ni inventa fechas, importes ausentes o rendimientos; los cálculos se derivan de las fechas y valores registrados. Se conservan identidad, permisos, reglas de participación, retiros y separación capital/rendimiento. No autoriza reescrituras financieras ni Google. No volver a solicitar esta misma decisión.


## Reporte RH de Ahorro — 2026-10-01

`get_admin_savings_rh_report` → Edge `savings-rh-report` → `SavingsRhRepository`
produce un XLSX derivado, sin autoridad de escritura ni almacenamiento propio.
Antes del corte usa exclusivamente `savings_balance_certifications.source_snapshot`
aceptado y las fechas de `savings_review_records.field_defs`; después usa
`savings_enrollments` y `savings_contribution_plans` canónicos y efectivos por fecha.
Los nombres salen de Afiliados con UUID/control TEXT exactos y afiliado activo único.
El CSV y Apps Script aportados son especificaciones, nunca fuentes runtime.

Decisiones owner: excluir ceros; nombre completo sin separadores obligatorios;
anual de instrucciones (último positivo para proceso 1/JUB, todas las quincenas de
proceso 3), no suma de ahorro. AB/15-01-2026 es saldo inicial y se excluye sólo
del reporte; AR/30-06 se presenta sin el rendimiento DT embebido. No se alteran
saldos, cálculo de rendimientos, recibos ni retiros. No hay detalle por fecha para
reconstruir 2024/2025 desde los totales anuales: falla explícita sin estimación.
Permiso backend `savings.reports`, JWT real; sin grants nuevos sobre tablas,
service_role en la Edge, Make, correo, caché persistente o fallback.

## H-SAVINGS-AFFILIATE-NAMES-001 — nombre administrativo actual

Conciliación de cuentas, selector de Programa y Solicitudes proyectan
`affiliates.full_name` por el `affiliate_id` ya vinculado al participante, con
`numero_control` TEXT exacto, afiliado no archivado y unicidad entre activos.
El helper privado sólo presenta nombres: no reasigna identidades ni autoriza
operaciones. Ambigüedad y ausencia de nombre producen etiquetas explícitas,
sin fallback al nombre legacy. `savings_participants.display_name`, documentos,
capturas y ramas históricas conservan sus valores originales; no son otra
autoridad del nombre vigente. Permisos y guards de recibos/retiros no cambian.
## Resolución guiada de autorización — 2026-09-28

`approvalReview` reutiliza las lecturas y controles del aprobador financiero, sin
invocar su writer ni sincronizar Google. El criterio histórico sólo explica la
sustitución; nunca se usa para aprobar. Condiciones vencidas requieren una nueva
solicitud por decisión del propietario. La cancelación usa exclusivamente
`record_program_request_admin_action`, con permisos, actor, motivo e idempotencia
existentes. La asistencia reutiliza `start_affiliate_impersonation`; no concede
permisos nuevos ni copia documentos o firma a otra solicitud. Los snapshots de la
solicitud cancelada permanecen intactos. No hay nueva autoridad ni fallback.





## Caja de Ahorro: solicitudes de ingreso con cero meses - 2026-09-23

OWNER explicitly extends 0/ENROLLMENT loan access to canonical JOIN requests in
SUBMITTED or UNDER_REVIEW, before approval or actual deductions. Latest request,
exact participant/effective affiliate, resolved certified canonical identity,
positive contribution and nonfuture submission are required. Rejected/cancelled
requests do not qualify; an old approved request cannot reopen terminated savings.
Approved ACTIVE enrollment can qualify from its actual approved_at even when
its enrollment_started_at equals a future first planned deduction. Dates are not
rewritten. FIRST_DEDUCTION and positive-month rules retain their prior conditions.
Applied 20260923000400 and 20260923000500 extend the existing private eligibility
function only. UI list, quote and final request continue to share that decision;
all other financial/profile/visibility/document rules and Caja Chica are unchanged.
No JOIN approval, enrollment, payment or financial loan was created by this change.
Private function backups and exact recovery retained; derived LOAN sessions invalidated.
[Evidence](audits/H-SAVINGS-APPROVED-START-ACCESS-001.md).


## Caja de Ahorro: ingreso aprobado con cero meses - 2026-09-23

OWNER authorizes immediate loan eligibility for canonical active savers when
savings_loan_policy is exactly minimum_months=0 and starts_from=ENROLLMENT.
Migration 20260923000300 is APPLIED: the existing private eligibility function
waives only the actual first deduction for that combination. Approved active
registration and a positive nonexpired canonical plan remain required. Pending
JOIN alone is not enrollment. FIRST_DEDUCTION and positive-month policies retain
their receipt/tenure requirements. Caja Chica and all other loan criteria remain
unchanged. Edge filtering, quote and atomic submission reuse the same decision.
Derived LOAN snapshots were invalidated; no enrollment, balance, financial request,
receipt or policy value was changed. Private exact function backup/recovery retained.
[Evidence](audits/H-SAVINGS-ZERO-MONTH-ACCESS-001.md).

## Adelantos: interés por periodos — publicado 2026-09-23

H-LOAN-ADVANCE-INTEREST-001 extiende el contrato autorizado: interés simple =
capital × `financial_rules.rate_factor` × las mismas fechas de nómina que el
gasto administrativo, redondeado a centavos al final. Una sola liquidación.
El calendario privado existente y la fecha de solicitud conservan su autoridad;
no hay copia de tasas, lectura Google ni cálculo frontend. La captura histórica
se conserva al aprobar, incluso si el catálogo cambia después.
Aplicado: migración 20260923000200, financial-legacy v52 y sesiones SUTI_LOAN_QUOTE_V3.
Cobertura: 22 fondos configurados de los 33 solicitados; 11 ausentes
tambien del Excel recibido y pendientes de definir sus condiciones. No se inventaron fondos ni reglas.
[Auditoría](audits/H-LOAN-ADVANCE-INTEREST-001.md).

## Historial de accesos administrativos — H-ADMIN-LOGIN-HISTORY-001

`auth.users.last_sign_in_at` conserva el último acceso por cuenta; `auth.audit_log_entries`
conserva los eventos nativos de Auth. Son vistas distintas, no hay reconstrucción ni
copia de eventos. `list_admin_login_history` proyecta ambas fuentes por separado para
administradores con `authorization.read` y frontera del módulo `login_history`.
El lector no expone payloads, IP, sesiones ni tokens y no concede acceso directo a Auth.
`public.affiliates.auth_user_id` vincula identidad actual; `numero_control` sigue siendo texto.
`notification_phone` es teléfono confirmado; `phone_raw` se muestra separado como
«Histórico», nunca como sustituto silencioso del teléfono vigente.

Migración `20260923000100` instalada; consulta real y denegaciones verificadas.
El propietario activó «Write audit logs to the database» en Dashboard el 2026-09-23.
Verificación posterior PASS: auditoría habilitada y nuevo inicio real capturado.
318 cuentas conservan su último acceso; el historial detallado inicia con la activación,
sin reconstruir eventos anteriores. Evidencia: `admin-login-history-20260923/live.json`.
Frontend v280 publicado; prueba de la pantalla real y hash del bundle PASS.

## Adelantos: fecha de solicitud — publicado

H-LOAN-ADVANCE-ADMIN-FEE-001: OWNER confirma que HOY es el día en que el afiliado
envía la solicitud. Para fondos fechados de 2026 en adelante con una liquidación,
el resolver deriva $15 por fecha de nómina posterior a ese día y hasta el vencimiento:
15/30 (28 en febrero) o día 05 mensual para jubilados/pensionados. Supabase conserva
perfil, fondo y vencimiento; no se relee Google ni se crea un maestro paralelo.
La cotización previa es provisional. El INSERT valida que la fecha base capturada
coincide con created_at en America/Hermosillo. Aprobar conserva el resultado de la
solicitud; los históricos no se recalculan ni reescriben.
Estado: APPLIED, migración 20260922000300 y financial-legacy v51; publicación autorizada por OWNER. [Auditoría](audits/H-LOAN-ADVANCE-ADMIN-FEE-001.md).

## Condiciones por producto — H-PROGRAM-PRODUCT-FINANCING-001 — publicado

APPLIED: migración 20260922000200 y financial-legacy v50, autorizadas por OWNER
con «Si hazlo y publicalo» el 2026-09-22.
`program_catalog_items.financing_config` es la única autoridad de excepciones de
tasa por artículo/perfil y de su enganche mínimo. NULL hereda Caja Chica para el
afiliado; `financial_rules` conserva fondo, elegibilidad, máximo, plazos y tasa
predeterminada. Sus filas no se copian ni editan. El resolver aplica el porcentaje
explícito por la periodicidad actual al motor certificado.

El nuevo escritor administrativo delega al writer de catálogo existente en la misma
transacción, exige su permiso, compara configuración anterior y audita el cambio.
El navegador mantiene sólo borradores/proyecciones descartables. Los selectores usan
el catálogo de segmentación existente. Sin mocks, fallback, caché persistente ni
escritor Google nuevo.

La sesión financiera privada incorpora las condiciones a su evidencia de origen;
un cambio invalida la cotización. La confirmación captura `financing_conditions`
en `financial_submission_snapshot` y compara atómicamente el resultado aceptado.
Admin, aprobación y registro Google consumen esa captura. El catálogo vigente nunca
reinterpreta solicitudes anteriores. Herencia y permisos verificados en producción;
frontend v278 publicado en GitHub Pages. No se configuraron tasas en productos reales.
Evidencia: [auditoría](audits/H-PROGRAM-PRODUCT-FINANCING-001.md).

## Acceso a préstamos de Caja de Ahorro — publicado 2026-09-22

H-SAVINGS-LOAN-ELIGIBILITY-001 agrega una política Supabase (`savings_loan_policy`)
de meses calendario y fecha base configurable por Finanzas/administrador. No hay un
periodo inicial inventado: sin configurar, sólo una excepción explícita permite el acceso.
`savings_participants` y la última `savings_enrollments` canónica/certificada conservan
la autoridad de inscripción activa y `first_actual_contribution_date`, mantenida por
certificación/recibos reales. Saldo, calendario previsto, Google y navegador no prueban descuentos.
La actividad efectiva reutiliza `savings_enrollment_effective_status` y el plan canónico
vigente, respetando bajas futuras y excluyendo planes pausados o vencidos. La política
se vincula al código estable del fondo `caja-de-ahorro`, no a su nombre editable.
Una fecha prevista en una apertura cero no se convierte en primer descuento al
transcurrir el tiempo: ese caso requiere recibos confirmados positivos vigentes.

`savings_loan_authorizations` es la autoridad focal de una excepción para una solicitud;
`savings_loan_access_events` conserva configuración, concesión, revocación y consumo
con actor real, beneficiario, motivo, fecha y solicitud. RPCs con permisos backend son
los únicos escritores. El guard consume la excepción en la transacción de creación.
No se concede ahorro, no se modifica el ledger y Caja Chica permanece independiente.

Inicio/Finanzas mantienen el total derivado de fondos disponibles; la Edge excluye
Caja de Ahorro cuando no es elegible y SQL revalida cotización/solicitud. Snapshots se
invalidan por cambios administrativos y se revalidan contra condiciones actuales.
Sin fallback ni almacenamiento persistente nuevo del navegador. Estado: migración
20260922000100 aplicada, Edge v49 y frontend 44fd10a publicados y verificados.
La regla inicial permanece sin configurar hasta la decisión administrativa. Evidencia en
[auditoría](audits/H-SAVINGS-LOAN-ELIGIBILITY-001.md).

## Transporte Google de solicitudes y lectura de préstamos — 2026-09-21

`HISTORIAL P V2` (sheetId 1245291756) sigue siendo la autoridad del guard de
préstamos de Ahorro. `savings-settlement` lee A:D/G/X completos mediante la acción
fija `read_loan_status` del receptor Apps Script existente. El receptor sólo lee;
no interpreta estados ni cambia cálculos. El evaluador y los writers financieros
permanecen intactos. Sin caché ni fallback a otra fuente.

`GOOGLE_REQUEST_SYNC_OAUTH_*` autentica este mismo transporte y los envíos/borrados
de solicitudes. Los antiguos secretos `GOOGLE_VISIBILITY_OAUTH_*` ya no tienen
consumidores en las Edge Functions. `program_requests` conserva la autoridad de
solicitudes y `Historial de solicitudes` su proyección. Evidencia:
[reparación](qa/H-REQUEST-GOOGLE-OAUTH-REPAIR-20260921.md).

## Owner-Q confirmation and affiliate publication completed

Owner explicitly confirmed Ahorro Q as the closing balance. All 328 historical
balances were certified; six native accounts complete the 334-account ledger.
After the owner reported outdated affiliate balances and required full resolution,
admin_publish_savings switched the existing financial gate to PUBLISHED/version 2
on 2026-09-21. All 334 canonical user projections matched the ledger before release.
Inicio and Ahorro now read the same certified Supabase authority. Old self-cache
versions are invalidated by the existing publication reader. Google remains source
evidence, never a permanent runtime synchronization or fallback.
Publication/read identity uses exactly one active affiliate and the exact linked
Folio; archived duplicates do not block visibility. Multiple active identities are
denied. P0 settlement and request guards remain unchanged.

## Ahorro: conciliaci?n por fecha ? backend instalado; frontend preparado

La nueva lista deriva descuentos previstos del calendario can?nico o del expediente
hist?rico existente y registra s?lo filas expresamente revisadas contra banco. Los
importes previstos nunca son evidencia autom?tica de ingreso. Conserva como escritores
admin_confirm_savings_account_receipt y admin_save_savings_review: este ?ltimo guarda
capturas pendientes de certificaci?n, sin crear dinero can?nico. La nueva RPC de lote
no reemplaza al ledger ni a los controles existentes de identidad y certificaci?n.

savings_registration_removal_archive es evidencia privada de recuperaci?n del borrado
OWNER de registros que nunca proyectaron ahorro. No es una fuente operativa ni fallback,
no permite acceso por roles API y no elimina Afiliados ni fuentes Google. Migraciones
20260921000100/20260921000200 validadas en aislado y aplicadas tras autorizaci?n OWNER expl?cita.

## Ahorro: guard de préstamos y excepciones — candidato local 2026-09-20

H-SAVINGS-P0-WITHDRAWAL-SETTLEMENT-001 prepara, sin desplegar, lectura de todos los
préstamos de HISTORIAL P V2 (D Folio, C préstamo, G fondo, X estado uniforme).
El único bloqueo de préstamo ordinario es SALDO ATRASADO; una fuente inválida o
inconsistente falla cerrada. No existe maestro ni caché paralelo de préstamos.
`savings_requests` sigue siendo autoridad de solicitudes; `savings_audit_events`
conserva autorizaciones/revocaciones/evidencia, y `savings_transactions` los movimientos.
Los snapshots prueban una decisión; nunca sustituyen una lectura actual de Google.
La permanencia excepcional usa `savings_yield_periods` y esa misma bitácora, sin
cambiar `savings_enrollments.enrollment_started_at`. Capacidades independientes:
`savings.withdrawal.override` y `savings.yield.override`. Producción permanece sin
esta migración hasta una autorización posterior de aplicación.

## Tamaño de texto personal — H-USER-TEXT-SIZE-ACCESSIBILITY-001

Supabase Auth `user_metadata.sutiapp_text_size` es la única autoridad de esta preferencia visual: `small`, `normal`, `large` o `largest`; ausencia/null significa Normal. `small` corresponde a Pequeño (0.875), autorizado en H-USER-TEXT-SIZE-SMALL-001. El usuario autorizó una solución mínima segura ante la ausencia de preferencias personales. `app_settings` conserva branding global y `useTweaks` su propósito de diseño; ninguno decide el tamaño personal.

`app/text-size-preferences.js` lee mediante `auth.getUser()` y escribe sólo ese campo mediante `auth.updateUser({data: ...})`, sin selector de usuario. Pertenece al principal real autenticado, también durante asistencia; nunca escribe la cuenta del afiliado contexto. Metadata editable no concede permisos, no identifica afiliación y no participa en reglas de negocio. Se conservan todos los demás metadatos.

El estado React es una proyección descartable. No hay preferencia persistida en localStorage, IndexedDB, JSON o caché; la sesión SDK no se usa para decidir el valor. Cada montaje y retorno visible consulta la autoridad. La elección se aplica inmediatamente como cambio pendiente y sólo se anuncia guardada tras confirmación; un fallo restaura el valor anterior con error visible. Lecturas fallidas tienen reintento visible. Eliminar/null en la autoridad no recupera una elección desde otra fuente.

Valores desconocidos producen `INVALID_TEXT_SIZE`, sin convertirlos silenciosamente
en Normal ni escribir un reemplazo. La UI informa incompatibilidad de versión y
conserva la última presentación en memoria (Normal al primer montaje), sin afirmar
que se leyó/guardó correctamente. Clientes anteriores a Pequeño requieren actualizar
para leer `small`; una reversión de frontend debe conservar esa compatibilidad.

## Web Push de solicitudes — ADR-110, 2026-09-08

`program_request_admin_events` y `program_requests` siguen siendo la única autoridad de
transiciones y destinatario. `get_effective_affiliate_id()` resuelve identidad; un helper privado
reutiliza ese resolvedor sin contexto de impersonación al despachar a un usuario Auth.
`request_push_subscriptions` es la autoridad privada del consentimiento por dispositivo;
`request_push_deliveries` y `request_push_attempts` contienen únicamente transporte y auditoría.
El trigger encola en la transacción del evento, sin red ni backfill. La Edge `request-push`
reclama después del commit y nunca escribe solicitudes. RPCs self registran/revocan sólo al dueño.
`request_push_config` expone mediante RPC únicamente la clave pública VAPID y disponibilidad.
IndexedDB contiene vinculación local del dispositivo e IDs de eventos recibidos durante siete días,
sin Auth tokens ni estados de solicitud; no es fuente de solicitudes ni fallback.
Private key en Edge secrets; token del worker en Edge secrets/Vault. Google y finanzas permanecen intactos.


## Cuenta de la solicitud — ADR-109, 2026-09-08

La referencia bancaria mostrada en Solicitante deriva exclusivamente de la captura inmutable
`loan_request_deposit_snapshots`, por request_id y affiliate_id. El lector existente
`get_admin_finance_request_flow_detail` añade `deposit_reference` sujeto al permiso bancario.
`affiliate_bank_accounts` sigue siendo el maestro vigente; este bloque no lo consulta.
No existen escritores nuevos, backfill, fallback ni autoridad adicional.

## Referencias de sincronización — ADR-107, 2026-09-08

Supabase program_requests conserva UUID/folio y negocio; program_request_google_sync.initial_row conserva
la captura inmutable de entrega. Google Historial de solicitudes es la proyección; su posición es derivada.
El receptor existente localiza por identidad única/control/fecha/hash y finish_program_request_google_sync
confirma una relocalización con lease válido. program_request_google_reference_audit registra procedencia,
no otra solicitud ni otra autoridad. Una fila ausente produce error visible y nunca resurrección de datos.
La reparación conserva los 13 registros y todos sus campos de negocio salvo 2 localizadores legacy_reference.

## Formato del registro Google — 2026-09-08

H-REQUESTS-GOOGLE-REGISTER-FORMAT-001: `program_requests.folio` es la única autoridad del folio SR
visible en A. J deriva el día del timestamp original con formato nativo `dd/MM/yyyy`; Y proyecta
la aprobación como `Aprobado`. UUID/ISO/hash/revisión internos permanecen intactos, sin nueva fuente
ni fallback. El mismo registry técnico agrega folio como índice derivado para idempotencia.
La corrección puntual no cambia estados posteriores, cálculos, documentos, tablas ni AH+.

## Contrato posterior autorizado — ADR-106, 2026-09-08

`program_requests`, su `workflow_snapshot` inmutable, `operational_request_tracking` y
`program_request_admin_events` conservan la autoridad de toda solicitud. Historial/Tracking/Admin consumen
esa misma proyección; Realtime sólo invalida lecturas y nunca introduce otra fuente.

`program_request_google_sync` es metadata de entrega, no workflow ni ledger. Cada UUID confirmado genera
una sola fila en `SutiApp Final / Historial de solicitudes`, A:AG, Y=`PENDIENTE`; sólo Y se actualiza a
`APROBADO` o `Rechazado` desde estados persistidos. AH en adelante está excluido por el propietario.
Google no escribe de regreso en Supabase. El receiver existente usa su registry técnico, lock, OAuth y
secretos server-side. Préstamos, membresías, productos y servicios comparten únicamente esta entrega.

Esta instrucción reemplaza las exclusiones de registro inicial y de productos del contrato Google V1
descrito en cortes anteriores; no reemplaza cálculos, criterios, ejecución financiera ni históricos.
La metadata `google_export` V1 de aprobaciones financieras permanece por compatibilidad del writer; el
nuevo registro consume datos confirmados y conserva su primera fila/hash en la cola. Los documentos usan
`request_documents`, y el teléfono de préstamo su `loan_request_deposit_snapshots`, sin copiar instrumentos
bancarios ni URLs firmadas. Estado de despliegue y evidencia: `docs/qa/H-REQUESTS-WORKFLOW-HISTORY-GOOGLE-SYNC-001.md`.

## Corte ADR-104 — reparación certificada de vínculos Auth por mapa CSV

Supabase Auth continúa como autoridad del principal y `public.affiliates` como autoridad del padrón, `numero_control` y vínculo nullable. Por decisión explícita del propietario, `Usuarios (8).csv` con SHA-256 `3AB97E9F16951E523301E1A080A1DB965F12739207798490022308FCF1F28E29` fue evidencia superior a `historical_email_*` exclusivamente para reconciliar los vínculos Auth existentes en este lote; el archivo no queda conectado al runtime ni se convierte en maestro general.

La reparación exige email CSV único, control CSV destino único, una sola fila Supabase para ese control y también control/email CSV unívocos en la fila actualmente vinculada. Conserva el mismo `auth.users.id`, mueve sólo `affiliates.auth_user_id`, no usa nombre, no modifica `auth.users`, `historical_email_*`, controles ni perfiles y deja duplicados, vacíos, archivados o no mapeables sin tocar. `affiliate_csv_auth_link_repair_batches`, `affiliate_csv_auth_link_repair_snapshot` y `affiliate_csv_auth_link_repairs` son evidencia/auditoría/recovery service-only, no otra autoridad del padrón.

Los resolvedores aceptan una reparación activa únicamente cuando coinciden a la vez UUID Auth, correo Auth confirmado, afiliado destino y `numero_control` certificado; fuera de esas filas conserva íntegro el contrato fail-closed de ADR-102. El apply productivo revisó 84 vínculos, detectó 15 cruces, reparó 11 determinísticos, omitió 8 ambiguos/no mapeables y dejó 76 correctos con cero cruces determinísticos restantes.

El cliente no crea una segunda autoridad: exige que el afiliado devuelto conserve `auth_user_id = auth.uid()` y acepta exclusivamente los estados/resultados certificados por esos resolvedores backend. No reinterpreta `historical_email_*` para invalidar una reparación aprobada ni puede seleccionar otro afiliado.

## Corte ADR-103 — actualización puntual de email histórico

`public.affiliates` continúa como única autoridad productiva del padrón. `Usuarios (8).csv`, fijado por SHA-256 `3AB97E9F16951E523301E1A080A1DB965F12739207798490022308FCF1F28E29`, fue únicamente el insumo autorizado para `H-AFFILIATES-CSV-UPDATE-APPLY-001`; no queda conectado al runtime ni sustituye la procedencia histórica certificada.

El cruce usa sólo `numero_control` texto. `historical_email_raw` conserva el valor recortado conforme al writer vigente y `historical_email_normalized` deriva sólo `trim + lowercase`. `affiliate_csv_email_update_batches` y `affiliate_csv_email_update_snapshot` son evidencia y recuperación service-only, nunca una segunda autoridad. Auth permanece separada: ninguna fila vinculada se actualiza sin sincronización explícita y `auth_user_id` no se deriva ni modifica.

## Corte ADR-102 — resolución exacta de identidad de afiliado

Supabase Auth conserva autenticación y principal; `public.affiliates` conserva la afiliación y su vínculo nullable. Para autoservicio, `get_current_affiliate_access_state()` y `get_effective_affiliate_id()` vuelven a validar en cada resolución `auth.uid() → affiliates.auth_user_id`, correo Auth confirmado, coincidencia exacta con `historical_email_normalized` y unicidad global del correo histórico. El email participa únicamente como prueba fail-closed de activación/vínculo; no reemplaza UUID ni `numero_control` como identidad durable.

`claim_affiliate_identity()` sólo escribe el vínculo cuando hay exactamente una fila histórica total y ésta es elegible/no archivada. Un duplicado nunca se reduce a “la única elegible”. `AffiliateRepository` verifica de nuevo el principal y `AffiliateAuth` rechaza/cierra una discrepancia antes de montar la app. `impersonation_sessions` permanece como la única excepción explícita, sujeta al contrato ADR-098. No existen lookup alterno, `DATA`, cache, localStorage, nombre o `numero_control` como fallback.

## Contrato protegido ADR-100 — Admin Finanzas · Solicitudes

El comportamiento aprobado en `c5e0647922a8fdd9e34bf0c09cfa670dc41f2527` queda `PROTECTED / CLOSED CONTRACT`. `program_requests` conserva solicitud/status; su `workflow_snapshot` conserva el flujo aplicado; `operational_workflows`/`operational_workflow_stages` configuran altas futuras; `operational_request_tracking` es derivado; y `program_request_admin_events` conserva auditoría append-only. Admin y afiliado consumen el mismo resolver central.

`request_documents`, `affiliate_documents`, `private_assets`/`private-assets` y `document-access` mantienen la frontera documental privada. Ninguna URL firmada es autoridad ni persistencia. El contrato completo y su gate de cambio futuro están fijados en `docs/FINANCE_REQUESTS_FLOW_PROTECTED_CONTRACT.md`; no se permite flujo, etapa, bitácora, store, mock, caché o fallback paralelo.

## H-FINANCE-REQUESTS-FLOW-UX-CORRECTION-001 — operación de etapas

`program_requests` conserva la solicitud y su estado; `workflow_snapshot` conserva el flujo inmutable aplicado a esa solicitud; `operational_workflows` y `operational_workflow_stages` configuran exclusivamente solicitudes futuras; `operational_request_tracking` es la proyección derivada de etapa vigente; y `program_request_admin_events` es la bitácora inmutable de decisiones. Admin Finanzas no define etapas ni interpreta `financial_processing_status` como workflow.

Toda transición operativa se resuelve contra `program_requests.workflow_snapshot`, persiste de forma atómica en Supabase y se vuelve a leer mediante el resolver central. Las aprobaciones financieras especializadas continúan en sus writers certificados; la transición genérica no puede sustituirlas. Los documentos siguen privados: `request_documents` fija la evidencia, `affiliate_documents` proyecta el expediente y `document-access` entrega únicamente URLs firmadas efímeras bajo autorización.

## Corte ADR-099 — documentos institucionales de Tu sindicato

`public.institutional_documents` es la autoridad única de metadatos para `Normas y Reglamentos` y `Descarga de formatos`; `document_asset_id → public.app_assets → documents` es la autoridad única del PDF publicado. `InstitutionalDocumentsRepository` sólo proyecta esas relaciones Supabase y la UI abre primero el PDF resuelto por Storage. `document_url` e `image_url` quedaron retirados del runtime y nulos en las ocho filas fuente.

La referencia histórica exacta es el libro `SutiApp Final`: `Normas y Reglamentos` aporta 2 filas válidas y `Descargas2` aporta 6. Sus URL Google se conservan exclusivamente en `asset_sources`, sin lectura pública ni dependencia productiva. Las filas 15 y 17 de `Descargas2` entregaron el mismo SHA-256 y comparten deliberadamente un solo `app_asset`/objeto; la fila 15 queda despublicada, la 17 vigente y las ocho permanecen trazables. Resultado productivo: 2 normas + 5 formatos visibles, 7 archivos físicos únicos y cero duplicados visibles.

## Contrato protegido ADR-098 — Admin Access / Impersonation / Global Permissions

El dominio aprobado en `b8c1f6c0057dabded90804ffadd5bd012fb41a1a` queda `PROTECTED / CLOSED CONTRACT`. `admin_roles`, `admin_role_permissions`, `admin_assignments` y `has_admin_permission()` son la autoridad única de autorización administrativa; `admin_section_definitions`, `admin_section_responsibilities` y `has_section_action()` son la autoridad única de responsabilidades y acciones exactas; `impersonation_sessions`, sus RPC de contexto y `identity_audit_log` son la autoridad única de asistencia. `admin_audit_log` conserva la historia administrativa.

Email es únicamente una entrada para resolver un `auth.users.id` confirmado y único; nunca es autoridad durable. La UI sólo proyecta el contexto y no reemplaza RLS/RPC/backend. No se permite una tabla, store, catálogo, caché, mock, fallback o privilegio por email paralelo. Las migraciones `20260903000120`–`20260903000122`, sus recoveries y el contrato completo están fijados en `docs/ADMIN_ACCESS_PROTECTED_CONTRACT.md`. Una futura H sólo puede tocar esta frontera con razón e impacto explícitos, auditoría previa, invariantes preservados y regresión focal.

## Corte ADR-095 — Ahorro SHADOW y nueva fundación

Google Sheets + Apps Script continúan como autoridad histórica y productiva vigente de Ahorro hasta un cutover posterior expresamente autorizado. La importación RAW SHADOW del 2026-09-02 no consultó ni escribió Google y no modificó fórmulas, triggers, conciliaciones ni saldos legacy.

Las 17 tablas `public.savings_*` son una fundación separada: autoridad de nuevas solicitudes SHADOW, configuración, auditoría e historia importada únicamente cuando un manifest certificado conserva procedencia y hash. No son un cutover ni una réplica productiva automática. Cada fila declara `LEGACY`, `SHADOW`, `PENDING_REVIEW` o `CANONICAL`; ninguna importación adquiere `CANONICAL` por defecto. El futuro balance canónico se deriva exclusivamente del ledger append-only `savings_transactions`, separando capital, rendimiento y retenciones; el saldo Q legacy nunca se transforma en movimiento ni fuente de ese ledger.

Mientras Google siga siendo autoridad y no exista cutover, la pantalla de afiliado usa exclusivamente `get_self_savings_live_readonly()` como espejo certificado: muestra literalmente Q como `legacy_reported_balance` —incluido `NULL` como “No reportado en Q”— y DP:DW como capital/rendimiento histórico directo. AA:DO conserva valor y `FORMULA|MANUAL|EMPTY`. Esta proyección no concilia, corrige, materializa ledger, calcula rendimiento ni habilita writers; su procedencia visible es `GOOGLE_LEGACY_AUTHORITY / SHADOW_MIRROR`.

`SavingsRepository` consume únicamente RPC Supabase. El HTML owner SHA-256 `4D7685F2E399D52DED4542BC9AF177556832DE7245CF601562BD0FA691ED94AC` es contrato visual, nunca fuente de datos o reglas. `DATA`, mocks, JSON, `localStorage`, caché y Google quedan prohibidos como fallback runtime. El batch certificado `9b20b0cc-456b-4ad7-8058-c8ebe551dc31` contiene 363 participantes `PENDING_REVIEW` (356 resueltos, 5 ambiguos, 2 huérfanos) y 42,229 evidencias; las otras 13 tablas permanecen vacías. El Folio TEST existe sólo como evidencia. No hay ledger, solicitudes operativas, rendimientos acreditados, acciones habilitadas ni cutover.

## Corte ADR-092 — cuenta de Depósito por Tarjeta OR CLABE

`affiliate_bank_accounts` permanece como autoridad única. `save_affiliate_deposit_account` acepta exclusivamente Banco + Tarjeta de 16 dígitos o Banco + CLABE válida; si ambas llegan, ambas se validan. `card_number` y `clabe` nunca se mezclan, derivan ni completan entre sí. Las 504 filas históricas quedaron intactas: seis ya demuestran el contrato Banco + CLABE y se proyectan elegibles sin alterar `data_status`; 498 siguen incompletas.

`affiliates.notification_phone` sigue siendo la autoridad del celular confirmado. En la transición Depósito → Documentos, la UI exige cuenta elegible seleccionada y celular de 10 dígitos, y sólo persiste el celular cuando cambió. Esta decisión no modifica el writer/snapshot final de `program_requests`, documentos ni cálculos financieros.

## Corte ADR-091 — contrato global de guardado de productos

`public.program_catalog_items` y `public.program_catalog_item_assets` siguen siendo las únicas autoridades de productos propios e imágenes vinculadas. `ProgramCatalogRepository` conserva un único payload completo; el writer preparado lo valida de forma delta-aware: una edición puede conservar o reducir un estado histórico ya aceptado, pero no crear ni ampliar una infracción. Esto no crea una segunda fuente, no normaliza filas y no cambia `record_origin`.

La auditoría productiva identificó 54 filas afectadas por el contrato anterior: tres Autos con nueve imágenes, 50 Farma `PAYROLL_FIXED` con precio histórico nulo y un Préstamo técnico con orden 0. Los 135 productos, 65 precios no nulos y 268 vínculos permanecen intactos. La migración `20260831000800` está `APPLIED / VERIFIED — PASS`; el writer delta-aware es el contrato productivo vigente.

## Corte ADR-090 — UX documental e imágenes global

La autoridad documental no cambia: `document_types` define capacidades y MIME; `program_document_requirements` define requisitos; `affiliate_documents` + `private_assets` + `private-assets` conservan el expediente/versionado; `request_documents` conserva la evidencia enviada. `UnifiedDocumentPhase` y `DocumentRequirementList` son la única superficie de autoservicio para préstamo, membresías, expediente, productos y gates documentales. No existe uploader, store, mock, base64 o copia local por pantalla.

Las signed URLs son derivados temporales y se solicitan al abrir mediante `document-access`; `ImageViewer`/`DocumentViewer` sólo presentan la URL ya autorizada. El viewer, miniatura y selector nunca se convierten en autoridad ni escritor. Los workbenches Admin mantienen lectura/revisión separada y no adquieren reemplazo por esta H.

## Corte ADR-089 — modalidad comercial y disponibilidad de productos propios

`public.program_catalog_items` continúa como única autoridad de cada producto propio. `commercial_mode` expresa exclusivamente cómo puede adquirirse: `PAYROLL_FIXED` usa `price_cash` y el plan universal, `PAYROLL_QUOTE` exige primero una cotización válida y después usa el mismo plan, y `DIRECT_CONTACT` permite mostrar el precio como referencia pero prohíbe financiamiento y solicitudes SutiApp. `requires_quote` conserva su significado financiero y nunca representa contacto directo.

`sold` es un estado independiente de modalidad, precio y `enabled`. Una fila habilitada y vendida sigue siendo visible, pero ninguna capa puede abrir simulador, solicitar cotización, contactar para adquirir o insertar un `program_request`. `sold_at` y `sold_by` describen el estado vigente; `admin_audit_log` conserva antes/después cuando Admin vende o reactiva. Al quitar Vendido, `commercial_mode` permanece intacto.

Los 35 productos Casa fueron auditados y clasificados `DIRECT_CONTACT`: conservan sus 35 precios y procedencia, y reutilizan el contacto institucional vigente de `Suti Casa` cuando el producto no tiene `contact_url_raw`. Los otros 100 productos conservaron su semántica anterior: 80 `PAYROLL_FIXED` y 20 `PAYROLL_QUOTE`. No existe copia en Marketplace, caché local, mock ni segundo catálogo.

## Corte ADR-087 — plan universal de pago de productos propios

El producto y su precio autorizado proceden exclusivamente de `program_catalog_items`: un producto fijo usa su `price_cash`; un producto con `requires_quote=true` sólo puede avanzar con la cotización propia, aprobada, vigente y más reciente de `program_requests.quoted_amount`. La ausencia de ese precio falla cerrada y nunca se sustituye con un valor capturado, mock, `DATA`, almacenamiento del navegador o precio Marketplace.

La capacidad financiera reutiliza las autoridades vigentes de Suti Préstamo sin convertirlas en atributos del producto: perfil actual de `affiliates`, criterio activo de Caja Chica en `financial_programs`/`financial_funds`/`financial_rules`, política `loan_term_policy` y resolver certificado `SUTI_LOAN_QUOTE_V1`. `financial_session_snapshots` conserva únicamente una proyección personalizada `PROGRAM_PRODUCT_PAYMENT`, privada, service-only y expirable; no es autoridad ni fallback.

`generate_program_product_payment_schedule` es el único calendario del flujo. Proceso 1/3 genera 15 y 30 —28 en febrero—; JUB genera exactamente un descuento mensual el día 5. En todos los casos el primer pago es la primera fecha válida mayor o igual a la fecha de inicio más 30 días. Por tanto, en JUB seleccionar 12 pagos significa 12 meses de descuento.

La confirmación crea atómicamente una fila en `program_requests`, sus `request_documents` y el snapshot inmutable `PROGRAM_PRODUCT_PAYMENT_V1`, que conserva producto, fuente y precio autorizados, enganche, monto financiado, criterio, resultado, plazo y calendario. Documentos y términos reutilizan las autoridades actuales del programa `prestamo`. La aprobación Admin se ejecuta sólo en Supabase mediante `approve_program_product_payment_request`, termina en `financial_processing_status=completed` y no crea export, llamada ni escritura Google.

## Corte ADR-083 — visibilidad del catálogo financiero

`finance_catalog_presentation` es la única autoridad de presentación administrable para la pantalla Finanzas: habilitación, orden, títulos/subtítulos de sección y label/tagline de producto. `finCatStore` la proyecta sobre la estructura/rutas versionadas en código; no decide elegibilidad, tasas, fondos, reglas, importes ni cálculos.

El catálogo inferior aplica `enabled !== false` antes de la elegibilidad financiera. Un producto oculto no puede reaparecer abajo por perfil o recomendación y una sección sin productos visibles se omite. La tarjeta superior “Mi Financiera” y sus accesos aprobados son estructura permanente de la pantalla y quedan expresamente fuera de esta autoridad de visibilidad. Membresías conserva su autoridad separada y explícita. Si la presentación no carga, el catálogo falla cerrado con reintento visible y sin `DATA`, mock, `localStorage` o default productivo.

## Corte ADR-082 — notificaciones derivadas de autoridades reales

La pantalla Notificaciones y el badge no tienen tabla maestra propia. Su única fuente activa es la proyección self-only `list_self_marketplace_quote_notifications()` sobre cotizaciones reales posteriores al corte en `program_requests`; `DATA.notifs`, mocks y almacenamiento del navegador no participan. Una cotización `submitted` puede mostrarse como estado informativo y una respuesta `approved` es el único evento no leído actual.

`program_requests.seen_at` conserva el acuse durable del afiliado para la respuesta de cotización. `mark_marketplace_quote_seen` deriva `get_effective_affiliate_id()`, sólo marca una cotización propia completada y mantiene compatibilidad con la autoridad histórica `marketplace_quote_requests`; anónimo y cross-user quedan denegados. Workflow/tracking, documentos, membresías, solicitudes generales, programas y beneficios fueron inventariados pero no producen avisos mientras no exista en su propia autoridad un contrato durable de evento/visto. No se inventan filas ni se crea una tabla `notifications`.

## Corte ADR-081/085 — depósito de Suti Préstamo

`affiliate_bank_accounts` permanece como única autoridad mutable de las cuentas del afiliado. `account_number` conserva semántica de cuenta y `card_number` conserva semántica separada de tarjeta; elegir una cuenta para el préstamo no modifica `is_primary`. Depósito lista exclusivamente por `list_current_deposit_accounts()`, que deriva el afiliado efectivo aunque el actor tenga permisos Admin globales. Por ADR-092, `save_affiliate_deposit_account` deriva el mismo contexto y el titular server-side y valida Banco + (Tarjeta de 16 dígitos OR CLABE de 18 dígitos con checksum); si ambas llegan, ambas validan. La auditoría no guarda números completos en metadata.

`affiliates.notification_phone` es el celular actual confirmado. `phone_raw` conserva exclusivamente el perfil histórico/importado y puede proyectarse como sugerencia explícita; nunca se sobrescribe ni funciona como autoridad productiva paralela. Lectura y confirmación pasan por RPC autenticada y auditada.

`program_requests` sigue siendo la autoridad de la solicitud. Por decisión owner ADR-085, elegir o capturar una cuenta bancaria es opcional; el celular confirmado continúa requerido. `loan_request_deposit_snapshots` congela atómicamente el celular y, sólo cuando fue elegida una cuenta completa, banco, titular, tarjeta y CLABE. La fila es privada, inmutable y sin grants browser; `financial_submission_snapshot` y auditoría conservan únicamente presencia, máscaras/últimos cuatro o `NULL`. Una cuenta proporcionada ajena, incompleta o cambiada falla cerrada y crea cero solicitudes parciales.

ADR-096 alinea el contrato final con ADR-092: una cuenta elegida está completa con Banco + (Tarjeta válida OR CLABE válida), y el instrumento alternativo puede permanecer `NULL`. `affiliate_bank_accounts` sigue siendo el maestro; `loan_request_deposit_snapshots` es sólo evidencia inmutable de la solicitud. `get_request_submission_backend_contract()` expone metadata de compatibilidad para despliegue, no datos de usuario ni una nueva autoridad. El writer service-only y la unicidad `(affiliate_id,idempotency_key)` conservan alta atómica e idempotente.

## Corte ADR-078 — plataforma central de requisitos documentales

`document_types` es el catálogo único de tipos; `program_document_requirements` continúa como única autoridad de configuración y ahora identifica el destino mediante `scope_type + scope_key` para `PROGRAM`, `COMPANY`, `PRODUCT`, `SERVICE` y `MEMBERSHIP`. No existe otra tabla de requisitos por pantalla. `resolve_effective_document_requirements` valida la entidad server-side y resuelve requisitos propios, herencia `COMPANY → PRODUCT`, adiciones, exclusiones y orden. `SERVICE` está soportado por contrato, pero no expone destinos mientras no exista una entidad productiva de servicio autorizada.

Las escrituras de catálogo y reglas se realizan exclusivamente por RPC administrativa con `documents.write`, motivo y `document_configuration_audit_log`; las escrituras directas del navegador están revocadas. `document_requirements_snapshot` congela los requisitos efectivos de cada nueva `program_request`; las cinco solicitudes históricas anteriores conservan `NULL` y nunca se reinterpretan con la configuración vigente.

`UnifiedDocumentPhase` es el único componente de autoservicio para presentar, reutilizar, capturar, adjuntar, previsualizar y reemplazar documentos en préstamo, membresía, programa y producto. Sigue consumiendo los contratos aislados de ADR-077: expediente vigente en `affiliate_documents`, evidencia enviada en `request_documents`, archivos físicos privados en `private_assets/private-assets` y firma individual derivada. La referencia HTML del propietario define presentación/interacción, pero no es fuente de datos ni introduce `DATA`, base64 persistente o `localStorage`.

## Corte ADR-076 — decisiones administrativas de solicitudes financieras

`program_requests` permanece como autoridad única de la solicitud y su estado; `program_requests.notes` conserva la nota original del solicitante. `program_request_admin_events` es la bitácora histórica append-only de comentarios, revisión, rechazo, cancelación y aprobación administrativa. Sus writers son `record_program_request_admin_action` para acciones browser autorizadas y la sobrecarga service-only de `approve_financial_program_request` para registrar aprobación en la misma transacción que el snapshot contractual. No existe store, mock, `DATA`, browser storage ni fallback productivo.

`request_documents` es la evidencia exacta de los archivos vinculados al envío. `affiliate_documents` + `private_assets` + el objeto en `private-assets` siguen siendo el expediente vigente y pueden proyectarse en una sección separada, pero no completan ni reconstruyen solicitudes históricas sin vínculos. Las URLs firmadas son derivados temporales creados al abrir y nunca autoridad.

La aprobación conserva el handoff append-only posterior hacia Google como una frontera legacy separada y explícita. Comentarios, revisión, rechazo y cancelación sólo escriben Supabase; no llaman Google ni alteran reglas, cálculos, tasas, saldos, amortizaciones o conciliaciones.

## Corte ADR-071 — Admin Afiliados

`public.affiliates` continúa como única autoridad productiva del padrón y expediente de identidad; el módulo Admin Afiliados no crea una tabla maestra paralela. Las altas administrativas escriben en esa misma tabla con `record_origin=ADMIN_AFFILIATES`, sin inventar `source_row_ordinal` ni `source_file_hash`. Las importaciones históricas conservan `record_origin=HISTORICAL_IMPORT` y sus coordenadas inmutables.

El frontend sólo usa `AdminAffiliatesRepository` y las RPC `list_admin_affiliates`, `get_admin_affiliate_workbench`, `find_admin_affiliate_duplicates`, `create_admin_affiliate`, `update_admin_affiliate`, `change_admin_affiliate_status` y `register_admin_affiliate_document`. Los writers de identidad exigen `affiliates.write`, versión optimista, motivo y auditoría durable en `affiliate_admin_events`; no existe DELETE productivo. La carga documental exige `documents.write`, usa `affiliate_documents` + `private_assets` + bucket privado `private-assets`, conserva todo `VERIFIED` inmutable y audita actor/motivo en `sensitive_change_audit`. Auth sigue siendo una autoridad separada y nullable. Expediente y solicitudes permanecen en sus tablas/workbenches canónicos.

La exportación Excel reutiliza `DataExportRepository → data-exports`. El XLSX es una proyección temporal `no-store`, exige `data_exports.read`, usa columnas/filtros allowlisted y registra sólo metadatos en `data_export_audit_log`; nunca se vuelve fuente de verdad ni se guarda en Storage.

## Índice técnico de arquitectura — ADR-058

El Architecture Registry es `DERIVED_TECHNICAL_INDEX`, no fuente productiva. Su origen único es el repo vigente (código, migrations y documentación normativa); `scripts/generate-architecture-registry.py` es su único escritor reproducible y `sutiapp-architecture-navigator` su lector operativo. `architecture-overrides.json` solo declara semántica no deducible y nunca prevalece ante una contradicción. No existe fallback runtime ni copia de datos de usuario.

## Corte ADR-065 — criterios financieros Supabase

| Dato/capacidad | Autoridad única | Consumidor/escritor |
|---|---|---|
| Elegibilidad, categoría, sindicato, fondo, tasa, monto, plazo y fecha | Supabase `financial_programs` + `financial_funds` + `financial_rules` | RPC service-only `get_financial_runtime_rules`; Admin mediante RPC auditadas |
| Modo de visibilidad SutiApp | Supabase `financial_rules.visibility_mode` | Admin autorizado mediante RPC; nunca escritura Google |
| Política AUTO y estado efectivo | Edge `financial-legacy`, derivado de `available_on` + `visibility_mode` Supabase + fecha de negocio Hermosillo | Simulador y Admin; el estado efectivo sigue siendo derivado |
| Autorización y auditoría administrativa | Supabase roles/permisos + `financial_configuration_audit` | RPC `SECURITY DEFINER` con permiso granular; nunca autoriza por UI |

El corte importó exactamente A/B/C/D/E/F/H/N/P; G/I/J/K/L/M/O quedaron fuera. La columna L es `OUT OF SCOPE / AUXILIARY LEGACY CALCULATION`. Google `Criterios de fondos` queda como procedencia histórica sin lectura ni escritura runtime; el writer OAuth anterior deja de ser autoridad. El batch activo tiene 146 reglas, 35 fondos, 3 programas y hash `174F940E195DE5DAE595AAF798CC1B49976AA899E76D6CF141FB9D711A6E9C8A`.

## Corte ADR-051 — préstamo flexible y asistencia

| Dato/capacidad | Autoridad única | Consumidor/escritor |
|---|---|---|
| Fondo, tasa, monto máximo, máximo de pagos y reglas | Supabase `financial_programs` + `financial_funds` + `financial_rules` | Edge/RPC leen el batch activo; Admin escribe por RPC auditadas |
| Sugerencias 6/12/18/24 y rango personalizado mínimo 1 | Supabase `loan_term_policy` | RPC autenticada → Edge; sin lectura directa frontend |
| Cotización derivada | Resolver server-side certificado sobre reglas Supabase + perfil/política Supabase | Repository/StepSimulator; el frontend no calcula |
| Contexto asistido | Supabase `impersonation_sessions` | RPC backend con TTL, motivo y no anidamiento |
| Alta inicial | Supabase `program_requests` | RPC y trigger de auditoría actor/contexto |
| Nómina informativa declarada | Supabase `affiliate_payroll_declarations` | RPC propia o asistida; nunca talón oficial |

## Foto de perfil del afiliado — corte global 2026-08-22

La autoridad runtime es `public.affiliate_files` con `file_key=profile_photo`, `source_column=Photo`, columna `DK`, relación a `private_assets` y objeto en el bucket privado `private-assets`. `AffiliateRepository.getProfilePhoto()` es el único lector frontend; TopBar, Perfil, Credencial y Admin autorizado consumen su proyección en memoria. El importador MASTER ASSET EVACUATION es el escritor histórico. H-PROFILE-PHOTO-EDIT-001, autorizada por el propietario el 2026-09-16, agrega `is_current_profile_photo` (único por afiliado) y el writer `set_self_profile_photo`, que deriva al propietario autenticado, rechaza impersonación, conserva archivos/versiones anteriores y registra auditoría. El frontend invalida la caché y relee la misma autoridad después de guardar. El nuevo frontend requiere la migración `20260916000100`; no utiliza fallback al lector histórico.

Estado: `PROFILE PHOTO CUTOVER ACTIVE` — 487 relaciones inequívocas y 460 afiliados sin foto. La URL firmada dura una hora y su caché por principal existe solo en memoria durante 50 minutos. Placeholder/iniciales es el único estado sin foto o ante error de imagen; no hay fallback Glide, `DATA`, mock ni `localStorage`.

`UNRESOLVED` significa que H-000 no tiene evidencia suficiente para designar autoridad. `SOURCE OF TRUTH CONFLICT` significa que hay dos o más candidatos activos y no se elegirá uno por iniciativa del agente.

| Dominio | Fuente autoritativa actual | Fuente autoritativa futura | Lectores permitidos | Escritores permitidos | Estado de migración | Legacy protegido | Notas |
|---|---|---|---|---|---|---|---|
| Afiliados / identidad y expediente actual | RESOLVED — Supabase `public.affiliates`, inicializada por H-004 desde el Excel maestro reconciliado 947/947 | Supabase `public.affiliates` | `AffiliateRepository`; `AffiliateAuth`; Admin Afiliados; `financial-legacy` consume sólo el contexto financiero actual | Importador H-004; seed exact-hash de categoría/sindicato una sola vez; `claim_affiliate_identity()` limitado; Admin por `affiliates.write` + RPC auditada | ADR-043 + ADR-071 + ADR-093; archive migration APPLIED / VERIFIED | Sí, puente por `numero_control` | Batch `82179501-f85b-50c3-b7ae-7f6998852163`: 947/947, 931 categorías, 770 sindicatos, 16/177 NULL, 0 inferencias y 0 mismatches. Altas Admin usan `record_origin=ADMIN_AFFILIATES` sin coordenadas históricas. El archivo reversible se modela en esta misma tabla, conserva ID/control/Auth/historia y bloquea identidad efectiva; “Eliminados” nunca es una segunda autoridad. Excel SHA-256 `F4BA18ABE82B148ED65737DB16074303627F96D37FA6F9F025E0A10649BD9591` queda sólo como seed/procedencia, nunca fallback ni sync. |
| Autenticación de afiliados | Supabase Auth + vínculo nullable `public.affiliates.auth_user_id`; el email elegible procede sólo de `historical_email_normalized` | Mismo | `AffiliateAuth`, cliente Supabase y `AffiliateRepository` | Preflight mínimo `get_affiliate_activation_status`; `signInWithOtp`; `claim_affiliate_identity`; procesos administrativos autorizados | Corrección productiva publicada; correo/callback reales PASS; cierre completo `BLOCKED_CUSTOM_SMTP` | Sí | No existe identidad paralela. El preflight no devuelve PII ni selecciona emails ambiguos. Site URL/redirects están corregidos; proveedor default entrega, pero 2 correos/hora impiden cerrar password/login/recovery en la certificación. |
| Autenticación administrativa | RESOLVED — Supabase Auth | Mismo | `AffiliateAuth`, `AdminRepository`, `AdminScreen` y RLS | Supabase Auth; credenciales gestionadas fuera del frontend | H-008 ACTIVE; H005_TEST autorizado, H005_TEST2/3 denegados | No | Una persona puede ser afiliado, admin o ambos. `localStorage`, viewer y el gate simulado no autentican ni autorizan administración. |
| Roles y permisos técnicos administrativos | RESOLVED — Supabase `admin_roles` + `admin_role_permissions` + `admin_assignments` + `has_admin_permission()` + RLS | Mismo | `AdminCutoverRepository`, Roles Claude y RLS | RPC auditadas por `authorization.write`; ningún cliente se promueve | ADR-041 ACTIVE; H005_TEST principal, TEST2/3 normales | No | Rol de sistema inmutable, autoasignación denegada y último principal protegido. Cargo, sindicato, puesto, tags y `numero_control` no conceden permisos. |
| Responsabilidad editorial por sección | RESOLVED — Supabase `admin_section_definitions` + `admin_section_responsibilities` + `admin_section_responsibility_actions` + auditoría | Mismo | `get_admin_access_context`, `AdminRepository` y enforcement RLS/trigger de cada sección | H005_TEST mediante RPC auditadas por `authorization.write`; nunca el propio responsable | ADR-046/047 — 11 secciones `ENFORCED`, cero `DESIGN_ONLY` | No | Email sólo resuelve una cuenta confirmada; la autoridad durable es UUID. Acciones independientes, RLS/trigger `OLD/NEW`, paths por sección+UUID, revocación backend y origen histórico protegido; Minutas es frontera propia. |
| Ahorro | RESOLVED — Google Sheets + Apps Script | Mismo hasta equivalencia/cutover expresamente autorizado | `financial-legacy` backend → `FinancialLegacyRepository`; browser recibe solo su proyección | Sistemas legacy autorizados | Phase 7 OPTION A / ADAPTER READ-ONLY | Sí | `DATA`, mocks y browser storage fueron retirados del camino financiero. Error legacy produce estado controlado. |
| Simulador ilustrativo Suti Inversión | El contrato presentacional aprobado por el propietario fija exclusivamente `2.5%` mensual, monto `$50,000–$2,000,000`, paso `$10,000` y plazos `6/12/18/24`; no es autoridad operativa | Mismo mientras no exista una H de producto con backend autorizado | `InvestmentScreen` deriva en memoria rendimiento mensual y total simple; no lee saldo, elegibilidad, contrato, solicitud ni producto vigente | Ninguno; no persiste y el CTA no crea una inversión | H-SUTI-INVERSION-SCREEN-001 PRESENTATION ONLY | Sí — inversión operativa permanece legacy | Estado efímero del componente, sin `localStorage`, mock, fallback, Google, Supabase, Edge o RPC. Borrar/refrescar reinicia el default. Los resultados son ilustrativos y no autorizan pagos, depósitos, rendimientos ni altas. |
| Préstamos | RESOLVED — Supabase conserva perfil, programas, fondos, reglas, visibilidad y política de plazo | Mismo | `financial-legacy` genera `financial_session_snapshots` personalizados TTL 15m; `resolve_current_loan_snapshot_quote` resuelve monto/fondo/plazo con el motor certificado | Admin financiero mediante RPC auditadas; Edge service-only genera snapshot y confirma; RPC autenticada sólo lee internamente el snapshot propio | ADR-042 + ADR-043 + ADR-064 + ADR-065 ACTIVE | Google sólo conserva histórico/procedencia | Snapshot y RPC no son autoridad. Apertura, interacción y confirmación usan 0 lecturas Google; TTL/perfil/contexto/política/versión de criterios invalidan. Confirmación recalcula contra el batch Supabase activo antes del alta atómica. |
| Nómina quincenal declarada para simulación | RESOLVED — Supabase `affiliate_payroll_declarations` | Mismo | `PayrollDeclarationRepository`; RPC `get_current_declared_payroll`; `financial-legacy` adjunta la proyección informativa mediante `get_current_declared_payroll_impact` | Afiliado Auth propio o administrador activo bajo sesión contextual válida mediante `save_current_declared_payroll` | ADR-050 + ADR-051 ACTIVE | No sustituye nómina oficial ni Google financiero | Percepciones/deducciones son declaradas, no extraídas de un talón. RLS forzada, versión, auditoría de actor/contexto/sesión/motivo. El 30% nunca decide elegibilidad o aprobación. |
| Solicitudes de financiamiento | Supabase `program_requests` conserva solicitud y snapshots inmutables de envío/aprobación; Google `Historial de solicitudes` recibe una proyección append-only después de aprobación | Mismo | Afiliado/Admin desde Supabase; legacy lee la fila confirmada | Edge `loanSessionConfirm` revalida perfil/política/criterios Supabase y llama RPC service-only atómica; Edge Admin + Apps Script sólo para append aprobado | ATOMIC CONFIRMATION ACTIVE / WRITER DEPLOYED | Sí | Browser no crea préstamo en pasos separados. `CONDITIONS_CHANGED` no inserta. `financial_submission_snapshot` reconstruye la solicitud sin depender del caché temporal. |
| Solicitudes iniciales de programas, productos y cotizaciones | RESOLVED — Supabase `program_requests` para altas posteriores al corte; `marketplace_quote_requests`, `marketplace_benefit_requests` y `program_benefit_requests` conservan el histórico previo sin nuevas altas | `program_requests` | Afiliado solicitante; empresa destino cuando exista; Admin con `program_requests.read` | RPC autenticada deriva afiliado/control; empresa/Admin actualizan bajo permiso | ADR-038 ACTIVE | Sí solo en procesamiento posterior | La solicitud inicial no escribe Google. Firma, términos, actor real, afiliado, `numero_control`, destino, status e idempotencia quedan en backend. `legacy_reference` solo puede aparecer tras handoff futuro explícito. |
| Registro técnico de export financiero | `program_requests` + `financial_request_export_audit` conservan estado/auditoría; `SutiApp Financial Handoff` reserva UUID/hash/fila para recuperación | Mismo mientras el handoff Google posterior conserve su autoridad de procesamiento legacy | Edge Admin server-to-server y Apps Script | RPC service-only + registry idempotente por `program_request_id` bajo `LockService` | ADR-044 DEPLOYED | Sí | No recibe altas de usuario ni criterios financieros. Una reserva `processing` permite recuperar timeout antes/después del append; `processed` solo se marca tras leer y verificar la fila. |
| Exportaciones operativas XLSX/CSV | Cada tabla Supabase productiva conserva autoridad; el archivo es una proyección temporal y `data_export_audit_log` sólo registra metadatos | Mismo | `DataExportRepository` → Edge `data-exports`; Admin con permiso global o acción `export` de sección | Ninguno sobre datos maestros; Edge inserta únicamente auditoría de exportación | ADR-048 ACTIVE / LIVE MATRIX PASS | Sí sólo para la proyección de `program_requests`; Google no se consulta | 17 perfiles allowlisted, máximo 20,000 filas, XLSX/CSV `no-store`, 11 secciones con `export` disponible y cero grants automáticos. La exportación reservada de Afiliados proyecta por separado `historical_email_raw` y el email Auth resuelto server-side por `auth_user_id`; no exporta el UUID. Secrets, firmas, binarios e internos de Storage permanecen excluidos. |
| Catálogo financiero | Supabase `financial_programs` + `financial_funds` + `financial_rules`; `finance_catalog_presentation` conserva sólo presentación y `loan_term_policy` los plazos UI | Mismo | Edge/RPC service-only, Admin autorizado y snapshot temporal personalizado | RPC financieras auditadas con permisos `financial_programs.*`, `financial_rules.*`, `financial_rates.write`; ningún writer Google | ADR-065 ACTIVE / CUTOVER PASS | Google sólo procedencia | DRAFT/PUBLISHED/SCHEDULED/EXPIRED, versión, motivo y auditoría. El snapshot personalizado TTL 15m sigue siendo derivado y nunca fallback ni segunda autoridad. |
| Catálogo marketplace | RESOLVED — Supabase `marketplace_categories`, `marketplace_products`, `marketplace_product_assets`, `marketplace_promotions` + Storage | Mismo | Marketplace, Convenios, detalle, Admin y Panel Empresarial | H005_TEST por permisos RLS; miembros de empresa solo sobre su tenant | MASTER Phase 3 ACTIVE — 3 categorías históricas, 0 productos inventados | No | `catalogStore`, `DATA` y `localStorage` dejaron de ser autoridad. Categoría/subcategoría no reconciliada se conserva como `category_raw`/`subcategory_raw` TEXT. |
| Convenios administrativos / productos empresariales | RESOLVED — Supabase `companies`, `company_benefit_profiles`, `company_benefits`, `company_audience_rules`, `banners` y tablas `marketplace_*` | Mismo | Convenios, Marketplace, Admin y Panel Empresarial | Admin autorizado; miembros empresariales según policies de dominio | ADR-041 PRODUCTIVE_SUPABASE | No | UI Claude completa; segmentación usa códigos canónicos; sin store, DATA o localStorage autoritativo. |
| Noticias y artículos | RESOLVED — Supabase `public.news_articles` + `news_settings` + `app_assets`/Storage | Mismo | `NewsRepository`; Inicio/artículo; Admin Noticias | Principal técnico con `news.write` o responsable UUID con acción exacta `read/create/update/delete/publish/order/assets`, validada por RLS/trigger | PHASE 2 ACTIVE / ADR-046 NEWS OWNERSHIP ENFORCED | No | `DATA.noticias` y `adminStore` no son fallback. Assets de responsables se aíslan bajo `news/<auth.uid()>/`; `record_origin` es inmutable y el borrado histórico permanece denegado. |
| Educación y tutoriales | RESOLVED — Supabase `public.educational_resources` + `app_assets` + Storage | Mismo | `EducationalRepository`; Admin Educación; pantalla pública futura conserva estado pendiente | Importador histórico autorizado; H005_TEST con `content.write` por RLS | PHASE 2 ACTIVE — 32 históricos, 0 publicados | Sí solo por tema en 4 tutoriales de Ahorro | Google es procedencia read-only: 28 Educación + 4 Tutoriales, snapshot `B3E940D6508FA0FC571E16097391B69D859AD8F1BA587E536F5A2D312314E1E4`; no se migró lógica financiera. |
| Copy explícitamente administrable | DORMANT — Supabase `public.managed_copy_overrides` se conserva sólo como histórico recuperable | Ninguno en runtime | Ninguno; `ManagedCopyRepository`, `copyStore` y `LiveText` fueron retirados | Ninguno desde frontend; la tabla y sus filas no se borran | UI RETIRED por instrucción del propietario 2026-08-27 | No | La aplicación vuelve a presentar el copy estructural versionado en código. No existe botón, modo de edición en vivo, panel de permisos ni writer frontend para overrides. |
| Banners Home | RESOLVED — Supabase `public.banners` + `public.app_assets` + Storage | Mismo | `BannerRepository`; Home; `VisualCrudModule` Admin | Importador H-007.2 y admin con `banners.write` mediante RLS | H-009 CRUD ACTIVE — 10 activos | No | Filas históricas conservan procedencia; nuevas filas usan `record_origin=ADMIN_H009`. Sin fallback hardcodeado/Glide/local. |
| Popups productivos | RESOLVED — Supabase `public.popups` + `public.app_assets` + Storage; 3 históricos preservados y 0 activos | Mismo | `PopupRepository`; shell; `VisualCrudModule` Admin | Importador H-007.2 y admin con `popups.write` mediante RLS | H-009 CRUD ACTIVE / 0 ACTIVE | No | Los tres candidatos históricos permanecen deshabilitados; H-009 permite que el administrador cree contenido explícito sin inventar semántica para esas filas. |
| Propuestas empresariales de pop-ups | RESOLVED — Supabase `public.company_popup_proposals` | Mismo | Empresa autora por tenant; Admin Aprobaciones con `popups.read` | Empresa miembro con plan activo que permita pop-ups; Admin mediante `review_company_popup_proposal()` y `popups.write` | H-ADMIN-REMAINING ACTIVE | No | Una aprobación crea un borrador deshabilitado en `popups`; publicar sigue siendo una acción administrativa separada. No existe autoridad local ni aprobación solo UI. |
| Empresas públicas / directorio de convenios | RESOLVED — Supabase `public.companies` + `public.company_assets` + Storage, inicializada desde `Convenios2` | Mismo | `CompaniesRepository`; Convenios/detalle; `VisualCrudModule` Admin | Importador H-007.3 y admin con `companies.write` mediante RLS | H-009 CRUD ACTIVE — 33 empresas / 35 vínculos | No | Histórico raw intacto; nuevas empresas administrativas no fingen hoja/ordinal/hash. Desactivadas permanecen en autoridad pero no aparecen al público. Marketplace, productos, planes y Auth empresarial siguen fuera. |
| Acceso empresarial Marketplace | RESOLVED — Supabase Auth + `marketplace_company_memberships` | Mismo | Panel Empresarial y RLS tenant | Proceso administrativo con `company_portal.write`; el cliente no se autoasigna | MASTER Phase 6 ACTIVE — 0 membresías productivas inventadas | No | El password empresarial simulado quedó deshabilitado. Una membresía técnica no inventa un plan ni una suscripción. |
| Planes y suscripciones del Portal Empresarial | RESOLVED — Supabase `company_portal_plans` + `company_portal_subscriptions` | Mismo | Admin autorizado; empresa miembro por RLS tenant | H005_TEST con `company_portal.write`; ningún cliente normal o empresa se autoasigna | MASTER Phase 6 ACTIVE — 0 planes / 0 suscripciones | No | Catálogo y suscripciones iniciaron vacíos. Ausencia de términos aprobados se proyecta como `pending`; no existe fallback a `DATA`, mock, JSON, caché o almacenamiento del navegador. |
| Catálogo de membresías | RESOLVED — Supabase `membership_offerings` + `app_assets`/Storage | Mismo | Finanzas/Membresías y Admin | H005_TEST con `memberships.write` por RLS | MASTER Phase 4 ACTIVE — 6/6 históricos | Sí en solicitudes/descuento nómina, no en catálogo | `membershipStore` es solo estado en memoria; SEED/localStorage/URLs externas dejaron de ser autoridad. `Solicitudes membresía` permanece Google legacy con PII/documentos y no se copió. |
| Catálogos maestros por programa | RESOLVED por subdominio autorizado — Supabase `program_catalog_items` + `program_catalog_item_assets` + Storage | Mismo | `ProgramCatalogRepository`; Finanzas, programa, cards, detalle Claude y Admin Programas · Productos | Importador H-DATA-CUTOVER-001 para histórico; Admin mediante RPC con `program_catalog.write`; solicitudes iniciales por `program_requests` sólo para modalidades financieras | ACTIVE — 135 filas + 268 vínculos habilitados; 65 precios preservados: 30 fijos y 35 Casa de contacto directo; Cirugías habilitada como programa vacío | Sí: cálculos y procesamiento financiero posterior permanecen legacy | Incluye los 134 históricos (Farma 50, Tours 17, Auto 3, Renta 1, Casa 35, Solar 4, Aires 16, Puertas 3, Cómputo 1, Donativos 1 y Terrenos 3) más el target técnico vigente de Préstamo. Modalidades vigentes: 80 `PAYROLL_FIXED`, 20 `PAYROLL_QUOTE`, 35 `DIRECT_CONTACT`; vendido inicial 0. Cirugías conserva cero filas hasta que Admin registre un producto real mediante `create_first_cirugias_program_catalog_item`; esa primera alta y las posteriores usan `ADMIN_PROGRAM_CATALOG` sin fingir hoja, ordinal o hash. Histórico conserva procedencia; `source_payload` no se concede al browser y Marketplace/Rifas son autoridades separadas. |
| Assets visuales/documentos migrados | RESOLVED — `public.affiliate_files` + `public.private_assets`/`public.app_assets` + Supabase Storage | Mismo | `AffiliateRepository.getDocuments()`; afiliado efectivo/admin `assets.read` bajo RLS; pantalla Documentos read-only | Importadores/sincronizadores y writers administrativos autorizados; pantalla no escribe | PHASE 2 PASS/CLOSED; PHASE 3 E2E PASS | Según dominio | `source_url` es solo procedencia. 12,901 relaciones enlazan UUID; expediente runtime sin `DATA`/localStorage/fallback. Privados usan URL firmada de 300 s. Cinco huérfanos `app-assets` quedan fuera bajo `APP-ASSETS-ORPHAN-AUDIT`; `private-assets` huérfanos 0. |
| Assets visuales no migrados | SOURCE OF TRUTH CONFLICT | UNRESOLVED | Marketplace, noticias y paneles no migrados | `image-slot`, `.image-slots.state.json`, stores/browser | Prototipo | Según dominio | Permanecen fuera del camino runtime H-007/H-007.2/H-007.3; requieren H específica. |
| Branding, ícono e instalación | RESOLVED — Supabase `public.app_settings` + `public.app_assets` + Storage; `home.header.collapsed` usa `app_assets.asset_key` directo | Mismo; archivos PWA y default versionado del header son derivados reproducibles | `BrandingRepository`, `AssetRepository`, `VisualContent`, `assetsStore` en memoria y `AssetsResolver`; Admin, Home, sello runtime, HTML/manifest/service worker derivados | Admin con `assets.write` mediante RLS; sincronizador server-side autorizado para copias estáticas | H-008 + H-HOME-HEADER-001 ACTIVE | No | `home.header.collapsed` aplica la precedencia explícita ADR-054: override Admin → slot de usuario → default local versionado → icono. La proyección Supabase es descartable y notifica sin polling; `localStorage` no puede sobreescribirla. Los demás recursos conservan INV-027. |
| Historial/seguimiento de solicitudes iniciales | RESOLVED — `program_requests` + su `workflow_snapshot` inmutable; catálogo versionado en `operational_workflows`/`operational_workflow_stages` | Mismo | Éxito, Mi Historial, Tracking Claude y Admin | El alta congela el flujo efectivo; `resolve_program_request_workflow_state()` proyecta la misma línea de tiempo y `list_self_program_request_history()` la entrega sólo al afiliado efectivo | ADR-038 + ADR-079 + ADR-080 ACTIVE | No para la intención; sí para fases financieras posteriores | `DATA.solicitudes`, arrays de etapas, `financeStore`, `flowStore/localStorage` y Google no son autoridad. Cambiar Admin afecta solicitudes nuevas; una solicitud existente conserva versión, textos, orden, responsable y SLA originales. |
| Directorio / Comité | RESOLVED — Supabase `public.directory_members` + `app_assets`/Storage | Mismo | `DirectoryRepository`; Inicio, módulo Comité y CRUD Admin canónico | Importadores H-007/H-007.2; CRUD bajo frontera `documents` y RLS de `20260823000800` | SUPABASE_ACTIVE 30/30; CRUD CUTOVER ACTIVE | No | Histórico protegido por `record_origin`; filas Admin usan `ADMIN_SECTION_ROLLOUT`. Miembros sin foto muestran placeholder; sin `DATA.comite`, Google o almacenamiento local. |
| Minutas | RESOLVED — Supabase `public.minutes` + Storage | Mismo | `MinutesRepository`; módulo Minuta | Importadores H-007/H-007.2 y principal/responsable UUID con acciones exactas mediante backend/RLS | SUPABASE_ACTIVE + OWNERSHIP_ENFORCED — 5/5 metadata + 5/5 archivos | No | URL histórica queda solo en procedencia; runtime usa Storage. Origen histórico protegido y `assets` separado. |
| Descargas / Normas | RESOLVED — Supabase `public.institutional_documents` + Storage | Mismo | `InstitutionalDocumentsRepository`; Normas/Formatos; `VisualCrudModule` Admin | Importadores H-007/H-007.2 y admin con `documents.write` mediante RLS | H-009 CRUD ACTIVE — 8/8 metadata + 8/8 archivos | No | Filas desactivadas se ocultan al público sin borrarse. Runtime usa Storage; URLs históricas son procedencia y nunca fallback. |
| Secretaría de Finanzas informativa | RESOLVED — Supabase `public.institutional_programs` + assets Storage | Mismo | `InstitutionalProgramsRepository`; módulo Finanzas | Importadores H-007/H-007.2 y principal/responsable UUID de `programs` con acciones exactas mediante backend/RLS | SUPABASE_ACTIVE + OWNERSHIP_ENFORCED — 17/17 + 17 imágenes | Sí, frontera financiera | Solo contenido visual/informativo. `T:V`, solicitudes y toda lógica financiera siguen excluidos y sin interacción. |
| Catálogos de segmentación de afiliados | RESOLVED — Supabase `segmentation_catalog_entries` + `affiliate_segment_tags`; snapshot Google es procedencia read-only | Mismo | audiencias de pantallas, Convenios y Sindicato | Admin con `segmentation.write` bajo RLS | ADR-041 ACTIVE — 20 valores exactos | No para segmentación; procesamiento financiero posterior al alta puede seguir legacy | Sindicatos, categorías laborales, género y tags nunca equivalen a roles técnicos ni conceden administración. Los criterios de elegibilidad de ADR-065 sí son Supabase. |
| Configuración App/Contenido catalogal | RESOLVED por frontera — estructura/rutas/formularios/copy estructural en código; políticas dinámicas en `screen_access_policies`; `managed_copy_overrides` permanece histórico e inactivo | Mismo salvo la tabla histórica inactiva | shell, navegación y módulos Claude | cambios estructurales por versión; visibilidad por Admin/RLS; sin writer de copy global | ADR-041 PRODUCTIVE_HYBRID / LIVE COPY RETIRED | No; formularios financieros siguen Phase 7 | No existe CMS genérico ni writer estructural en browser storage. |
| Etapas y seguimiento de solicitudes | RESOLVED — Supabase `operational_workflows`, `operational_workflow_stages`, `operational_request_tracking`; snapshot versionado dentro de `program_requests` | Mismo; la definición vigente gobierna sólo altas futuras y el snapshot gobierna cada solicitud ya creada | Admin → Finanzas → Etapas y seguimiento; Éxito, Historial y detalles Admin | Admin con `workflow.read/write`; trigger de alta congela exactamente un flujo y el resolver central combina snapshot + tracking | ADR-080 ACTIVE / LIVE CERTIFIED | Sí cuando una etapa depende de resultado financiero | No calcula ni sustituye resultados Google. Retiro lógico y reordenamiento RPC; no hay delete físico, etapa hardcodeada, mock, `DATA`, localStorage ni fallback productivo. |
| Tres pantallas canónicas restantes de Tu Sindicato | RESOLVED — Supabase `union_screen_content` + `union_content_blocks` + `app_assets`/Storage | Mismo | módulos Categoría, Antigüedad y Jubilados | Admin con `union_content.write`; upload por paths `sindicato/<auth.uid()>` bajo `20260823000800` | CANONICAL CUTOVER ACTIVE | No | Cabecera y bloques conservan solo relaciones UUID. Emergencias no tiene ruta frontend ni consumidor productivo y queda `OBSOLETE`, sin borrar sus filas históricas. |
| Copy editorial de Suti Inversión | RESOLVED — Supabase `public.investment_screen_copy` (25 llaves fijas por migración) | Mismo | Pantalla `Mi Financiera → Invertir` y Admin → Finanzas → Suti Inversión | Admin con `workflow.write`; `authenticated` recibe `select,update` y nunca `insert`/`delete` | ADR-111 ACTIVE (enmienda acotada de ADR-070) | No | Solo texto editorial: encabezado, «Cómo funciona», «Tu respaldo» y aviso legal. `RATE`, `MIN`, `MAX`, `STEP`, `TERMS`, la fórmula y todas las etiquetas de la calculadora, gráfica, pie y CTA permanecen fijas en `screens-inversion.jsx` y no son administrables. La tabla no almacena ningún número que la simulación consuma. Sin respaldo en código, `DATA`, mock ni `localStorage`: si la carga falla la pantalla ofrece reintentar y no inventa texto. La inversión operativa sigue en legacy protegido. |
| Catálogos Marketplace | RESOLVED — Supabase `marketplace_categories`; Google `Categorías SutiCompras` es procedencia read-only | Mismo | Marketplace, Admin y Panel Empresarial | Admin autorizado por RLS | MASTER Phase 3 ACTIVE — solo 3 categorías comerciales semánticamente claras | No | No se migró `Choice` ni los 27 catálogos en bloque. Programas y cualquier categoría financiera permanecen separados. Snapshot `ADF179D4A28F28798187AFF4D0E046E84AD798739FCE896C71AD248E3CAB6FF7`. |
| Catálogos financieros legacy excluidos de ADR-065 | Google legacy | Google legacy hasta auditoría/equivalencia autorizada | Flujos históricos de inversión, pago/cobro, rifa y plazos | Sistemas legacy; writer exacto UNKNOWN | H-007.1 CLASSIFIED / NOT MIGRATED | Sí | No incluye `Criterios de fondos`, ya cortado a Supabase. Inversión, `pendiente de pago`, `SIN COBRO`, formas/plazos/estados de rifa y plazos de pago permanecen fuera de Supabase. |
| Helpers Glide catalogales | No son autoridad de negocio | Retiro futuro tras inventario Glide | Glide | Glide/UNKNOWN | H-007.1 CLASSIFIED / NOT MIGRATED | No | Row IDs huérfanos no se convierten en entidades ni UUIDs de negocio. |
| Notificaciones y promociones | `window.DATA` mock | UNRESOLVED | Pantallas correspondientes | Código fuente | Prototipo | No determinado | Fuera de H-007. |

Cambiar cualquier fila requiere ADR, lectores/escritores enumerados, plan de recuperación y post-auditoría.

## Descomposición H-001 — Usuarios

| Dimensión | Estado |
|---|---|
| Fuente actual en frontend | `SOURCE OF TRUTH CONFLICT`: `DATA.user`, viewer, snapshots de finance/quotes/company, foto y banco locales |
| Fuente histórica externa | `RESOLVED`: `Usuarios SUTIAPP.xlsx` / `Usuarios`; 947 registros; orden físico y hash preservados como procedencia H-002/H-004 |
| Fuente productiva vigente | `public.affiliates`: 947 registros reconciliados; UUID interno y vínculo Auth nullable; `numero_control` TEXT raw, nullable y no unique |
| Credenciales | APROBADO conceptualmente: Supabase Auth; email histórico raw, normalizado derivado y email Auth separados |
| Login productivo | IMPLEMENTADO H-005/H-006: email/contraseña, sesión persistente, restauración, logout, resolución por `auth.uid()` y una proyección única en memoria para TopBar/Inicio/Perfil/Credencial; tres cuentas de prueba controladas, sin activación masiva |
| Impersonación | IMPLEMENTADA Phase 1: backend/RLS, permiso explícito, motivo, actor/contexto separados, auditoría, cierre y TTL máximo de 30 minutos; no anidable |

## Corte 2026-08-25 — expediente canónico, solicitudes, banco, términos y QR

| Dominio | Autoridad única | Contrato |
|---|---|---|
| Catálogo documental | Supabase `document_types` | 13 tipos; los ocho nombres históricos iniciales son estables. Admin autorizado administra presentación, capacidades de cámara/archivo, activación y orden mediante RPC auditada. |
| Expediente electrónico | Supabase `affiliate_documents` relacionado con `affiliate_files`/`private_assets` y objeto privado existente | El backfill relaciona 3,421 instancias con archivos existentes. La versión más reciente por tipo gobierna el flujo; un `VERIFIED` no se muta y su reemplazo crea otra fila enlazada. Una URL firmada temporal no es autoridad. |
| Requisitos documentales | Supabase `program_document_requirements` | Configuración central por programa, empresa, producto, servicio o membresía; producto hereda empresa y admite adición/exclusión/restauración. `program_requests.document_requirements_snapshot` congela configuración y `request_documents` fija los archivos usados. |
| Datos bancarios | Supabase `affiliate_bank_accounts` es la única autoridad productiva; `Usuarios SUTIAPP.xlsx` fue exclusivamente seed histórico | Seed aplicado: 504 cuentas parciales seguras por `numero_control` exacto/único, 8 ambiguas y 1 irrecuperable omitidas. Excel no participa en runtime. Afiliado mantiene 0..N cuentas mediante RPC/RLS; Admin sólo lee con `bank_accounts.read`. |
| Términos | Supabase `program_terms_versions` y aceptación inmutable por solicitud | La autoridad quedó resuelta por el propietario: texto o PDF, versión, publicación, vigencia e historial por programa. Sólo una versión publicada y vigente permite enviar. El propietario aporta el contenido; no existe fallback legal. La ampliación de vigencia/PDF/aceptación se implementará después del dry run bancario. |
| QR de credencial | Supabase `credential_qr_settings` + `credential_qr_tokens` | Política global allowlisted, token aleatorio efímero cuyo hash se persiste; el QR local codifica ruta y token, nunca PII. |
| Solicitudes de membresía | Supabase `program_requests` + `membership_offering_id` | Alta RPC con actor, afiliado, perfil, términos y documentos; historial/Admin consumen la misma fila. |

Google de Ahorro/Préstamos, Apps Script, tasas, fórmulas, saldos, amortización y conciliación permanecen sin cambios. La ausencia de términos aprobados falla cerrada y requiere decisión del propietario, no una segunda autoridad.

## Corte 2026-08-25 — higiene del expediente histórico

`affiliate_documents` + `document_types` continúan siendo la autoridad del expediente vigente. `affiliate_files.expediente_classification` es una proyección semántica mantenida por trigger para aplicar el corte de lectura sobre relación, `private_assets` y Storage: afiliado sólo `CURRENT_DOCUMENT`; Admin con `assets.read` conserva auditoría histórica. No existe copia, fallback ni autoridad paralela.

Clasificación live: 3,421 vigentes; 901 versiones históricas; 5 legacy; 7 sin clasificación documental concluyente; 8,567 técnicos `HISTORICAL_NON_DOCUMENT`. Se preservaron 12,901 relaciones, 25,358 registros de procedencia, 13,048 activos privados y 13,051 objetos privados. La auditoría de borrado es una fase separada y su resultado actual es cero eliminaciones.

## Corte 2026-08-29 — disponibilidad física y reemplazo documental

`affiliate_documents` + `document_types` siguen siendo la autoridad canónica; `private_assets` y la existencia del objeto en `private-assets` completan la disponibilidad física. `list_effective_affiliate_documents` deriva el afiliado efectivo sin aceptar objetivo y `list_admin_affiliate_documents` exige `documents.read` más objetivo explícito. Ambas proyecciones omiten rutas y URLs. `DocumentWorkflowRepository.selfPreview/adminPreview` invoca `document-access`, que autoriza un solo documento, firma por 300 segundos y registra la firma antes de devolverla.

El afiliado puede cargar una nueva versión de un tipo ya verificado. `register_affiliate_document` conserva intacta la fila `VERIFIED`, crea otra `PENDING_REVIEW`, enlaza `replaces_document_id` y audita `REPLACEMENT_UPLOAD`. La versión más reciente decide si el requisito está cubierto; no se permite volver silenciosamente a una versión anterior cuando la nueva fue rechazada o perdió su objeto físico. El trigger de `request_documents` repite esta validación en backend y aborta atómicamente la solicitud cuando falta un objeto.

## Corte 2026-08-30 — aislamiento de contexto documental

Autoservicio y Administración son contratos separados. El primero sólo puede leer y previsualizar el expediente del afiliado efectivo derivado desde Auth/impersonación; un Admin dentro de autoservicio no hereda acceso global. El segundo conserva la capacidad `documents.read`, pero requiere afiliado objetivo explícito en cada listado y vista. `document_access_audit_log` es bitácora append-only de contexto y propósito, no autoridad documental ni caché; nunca almacena URL, token o ruta. Los `VERIFIED` importados conservan su estado histórico y se proyectan como `Histórico importado` cuando no existe evidencia de revisión humana, sin reclasificación masiva.

## Corte 2026-09-02 — acceso Admin, responsables e impersonación

`admin_roles`, `admin_role_permissions` y `admin_assignments` permanecen como autoridad única de autorización administrativa. El correo es sólo entrada de resolución contra una cuenta Auth confirmada y única; la asignación durable usa `auth.users.id`, registra asignador y fecha, y protege una asignación principal contra revocación. `admin_section_definitions` y `admin_section_responsibilities` siguen siendo la única autoridad de acciones exactas para las 11 secciones `ENFORCED`; la interfaz no mantiene un catálogo paralelo. `impersonation_sessions` conserva la sesión contextual y `identity_audit_log` su historia; iniciar exige `affiliates.impersonate`, motivo y `session_id` Auth, mientras revocar asignación/permiso cierra la sesión. No se crea fuente, fallback ni escritor financiero nuevo.


## Private Savings administrative review ? 2026-09-06

Migration 20260906000500 is APPLIED independently of still-pending operations 001?004. savings_review_batches / savings_review_records / savings_review_events are the sole authority for private administrative proposals, with optional observations and immutable source/history. All 1,463 captured rows/incidents were loaded for review; no source evidence, participant, financial ledger or self reader changed. RESOLVED is administrative review only, never financial certification/publication. Admin read/write/identity-review permissions are enforced in backend. Full real-session acceptance remains unverified because the configured automated account returns invalid_credentials; owner-account identification is pending. See docs/qa/evidence/savings-admin-review-20260906/RESULT.md for evidence and delivery status.

Review import normalization 006 is applied before publication, with immutable backup of 708 derived projections and no change to raw source or financial records. Direct source verification preserves blanks versus explicit zero and correct AA:DO bounds.


## H-SAVINGS-ACCESS-001 - private Savings section access

The existing admin_section_responsibilities authority now includes savings read/update. Confirmed Auth email resolves assignment UUID only; financial identity remains exact text Folio/numero_control. savings_admin_access_mode controls OPEN (preserve authorized Savings roles) or RESTRICTED (listed members plus permission managers). Only authorization.write manages access. Delegated update authorizes private review proposals, never canonical financial writers. The original permission and context definitions are privately backed up; original function OIDs/grants are preserved. No user balance/source/financial publication authority changes. See docs/audits/H-SAVINGS-ACCESS-001.md and docs/qa/evidence/savings-access-20260906/RESULT.md.

## Admin request deletion - ADR-108

program_requests and request_documents remain canonical. AdminRequestDeletionRepository calls only
permission-checked preview and request-delete. The Edge coordinates prepare -> verified Google removal
-> transactional finish. program_request_deletions is private durable audit/recovery evidence, never a
runtime substitute. Dossier/assets keep their existing authority, records and files. Google A:AG is a
derived request register; its technical tombstone prevents resurrection. No financial writer changes.

## H-FINANCE-REQUESTS-CONFIRMATION-NOTIFICATIONS-UX-001 ? release autorizado

Owner separa Web Push a H-WEB-PUSH-REQUEST-EVENTS-001. La migraci?n 20260908000600 est? APPLIED / VERIFIED: eventos Supabase como autoridad; acuses ?nicos por evento con actor Auth, RLS forzada y RPC self-only. Cero writers de solicitudes/workflow/c?lculos modificados. Recovery conserva acuses. La publicaci?n frontend se verifica en la evidencia de esta H; los estados PREPARED/NOT APPLIED anteriores son hist?ricos y quedan supersedidos.

## Banners: eliminación conservando historia — H-ADMIN-BANNERS-DELETE-001

public.banners conserva toda la fila original, enabled, procedencia e imagen. public.banner_deletions contiene exclusivamente metadata privada de archivo 1:1 (banner_id, actor_auth_user_id, deleted_at); no copia contenido ni opera como fallback. archive_admin_banner(uuid) es el escritor de esta acción desde Admin Banners. Los lectores existentes siguen consultando banners; RLS restrictiva excluye archivados de Admin y público sin ampliar permisos. Borrado lógico autorizado para todos los orígenes; no DELETE físico ni modificación de assets.


## Estado vigente de Convenios, Educación y planes — ADR-111

Esta sección actualiza los conteos y límites históricos Phase 2/3/6 de la tabla anterior. No cambia sus autoridades Supabase.

| Dominio | Autoridad / lector | Escritor y frontera |
|---|---|---|
| Convenios públicos unificados | list_public_convenios sobre companies + company_benefit_profiles/benefits/audience_rules/assets/promotions y educational_resources; ConveniosRepository | Proyección sin escritura propia ni caché persistente. 33 empresas/convenios y 9 instituciones publicadas al verificar; UUID original y source_kind. |
| Fichas comerciales gratuitas | companies + perfiles/beneficios existentes | save_agreement_ficha, responsable agreements por acción; imágenes mediante RPC focal y app_assets. Productos opcionales marketplace_products. |
| Ficha de empresa con plan | companies.public_details y campos originales; company_assets | Mi Empresa → save_company_ficha, sólo tenant con plan vigente; Admin conserva sus permisos. |
| Educación y Tutoriales | educational_resources + public_details + cover_asset_id | Admin por resource_kind/acción. Educación se publica en Convenios; Tutoriales se preserva internamente. 28 instituciones/4 tutoriales históricos intactos. |
| Planes y pago presencial | company_portal_plans + company_portal_subscriptions | Tres planes autorizados por owner; Admin acredita por accredit_company_plan, confirmación y referencia. Cero suscripciones/membresías/pagos inventados. |
| Login empresarial | Supabase Auth + marketplace_company_memberships + suscripción/plan | get_current_company_access; companyOnly no exige ser afiliado ni concede Admin. La identidad histórica del afiliado no cambia. |
| Operación empresarial | program_requests; list_company_commercial_requests y get_company_activity | Lector mínimo de tenant activo/Admin; writers canónicos existentes, sin cambiar lógica financiera ni Google. |
| Favoritos educativos | educational_resource_favorites con FK al recurso original | Auth sólo sus vínculos; no autoridad de contenido. |

La memoria de Convenios/companyStore es derivada, se invalida al guardar, cambiar contexto o recargar; error visible sin DATA/mock/localStorage. Publicidad aprobada conserva popups/banners y sus reglas actuales. Recovery técnico nunca elimina actividad comercial posterior.


## H-CONVENIOS-CATEGORIES-001 — categorías administrables

marketplace_categories conserva la autoridad compartida de categorías comerciales para Marketplace, Empresas y Convenios. Admin reutiliza el mismo writer y permisos desde los selectores y Convenios → Catálogos. educational_resources.public_details.category_label guarda la clasificación específica opcional de una institución; resource_kind sigue definiendo Educación y nunca pierde ese filtro general. Asignaciones de empresas/convenios conservan category_raw/category_label históricos. Renombrar o desactivar una categoría no reescribe las fichas existentes. No hay listas paralelas ni categorías laborales mezcladas. Migración 20260909000200 corrige el constraint residual que limitaba las altas ADMIN_PHASE3 a una fila; el índice histórico conserva unicidad y NULLS NOT DISTINCT, sin modificar filas.

## H-MEMBERSHIP-PAYMENT-CONTRACT-001 — 2026-09-10

membership_offerings.amount/installments siguen siendo la autoridad del precio comercial y número total de descuentos. affiliates.financial_employee_category_code determina la periodicidad: JUBILADOS_PENSIONADOS mensual; BASE, EVENTUALES, SUPLENTES_FIJOS, SUPLENTES_VARIABLES y CONFIANZA quincenal. get_current_membership_payment_quote obtiene el contexto efectivo autenticado; create_membership_request de ocho argumentos valida la cotización aceptada. El trigger exclusivo de nuevas membresías captura financial_submission_snapshot y financial_profile_snapshot inmutables. Finanzas y Google leen esa captura mediante sus lectores existentes. Sin nuevos catálogos financieros, cachés persistentes ni fallback.

## H-PROGRAM-CATALOG-GENERAL-INFO-ADMIN-001 - 2026-09-10

Program catalog headers use finance_catalog_presentation exclusively. item_key equals program_key; label_override/description_override retain name/tagline; program_info holds the existing description, breadcrumb, icon, header contacts, benefits and section texts; program_cover_asset_id references app_assets. institutional_programs remains the separate institutional directory. Both Admin entrances share save_program_general_info; ProductScreen and the Terrenos header read this authority. No per-product metadata, browser storage or runtime seed. program_catalog_items products, prices, modes and requests remain unchanged.


## Ahorro: preparación privada 2026-09-13

Aplicadas las migraciones de operaciones, jubilación, rendimientos, certificación, publicaciones, solicitudes, actualizaciones de origen, descuentos y resumen administrativo. La autoridad operativa privada reside en Supabase; cada saldo confirmado es un movimiento inicial por capital/rendimiento con historial inmutable. Q es la referencia aceptada de origen; sus rendimientos ya incluidos no se vuelven a abonar. Los importes futuros son derivados de planes fechados y no son dinero recibido. La publicación es una decisión única y explícita en savings_publication_state. Mientras mode=PRIVATE, el autoservicio conserva su lector anterior; no existe fallback ante errores. Al publicar, Ahorro, Inicio y Finanzas consultan el mismo saldo. Se preservaron 1,463 registros originales, ocho eventos de revisión y 363 participantes; se agregaron tres observaciones privadas, ninguna aceptada automáticamente. Los Folios se vinculan por texto exacto, nunca por nombre o email. Pruebas físicas y PDF permanecen para la etapa indicada por el propietario.


## Nuevos ingresos de Ahorro ? 2026-09-14

Las solicitudes JOIN de autoservicio pueden registrarse durante la revisi?n privada, respetando la apertura del administrador y la identidad exacta. Esto no publica saldos ni habilita otros movimientos. get_self_savings_join_context deriva categor?a/calendario y proyecciones de affiliates, solicitudes propias y planes aprobados; no es un saldo. savings_runtime_submit conserva timestamp, monto, actor/contexto e idempotencia. La aprobaci?n del Admin sigue siendo necesaria para activar el plan. Fechas: JUB5, quincenal15/30 y febrero15/28, primera permitida desde solicitud+30 d?as; d?a10 descartado expresamente.


## H-ADMIN-USER-MODULES-001 ? candidato local, 2026-09-14

La selecci?n administrativa por cuenta reutiliza admin_assignments/admin_roles y admin_section_responsibilities; admin_section_definitions incorpora metadata de los 33 m?dulos existentes. module_admin es un marcador t?cnico sin permisos propios. get_admin_access_context deriva module_keys y capacidades desde las responsabilidades activas, sin almacenamiento alternativo. El correo s?lo resuelve un UUID Auth confirmado. save_admin_user_modules conserva el escritor de roles, registra auditor?a y controla concurrencia por versi?n. Las asignaciones actuales no se modifican al instalar. list_module_general_requests proyecta ?nicamente solicitudes generales y nombres necesarios desde sus autoridades existentes; no crea otro padr?n. Migraci?n preparada y validada con ROLLBACK, todav?a NO APLICADA.


H-ADMIN-USER-MODULES-001 ? actualizaci?n autorizada: migraci?n 20260914000200 APPLIED y matriz instalada PASS; cero cambios en asignaciones existentes/datos de negocio. Publicaci?n v257 preparada sobre la versi?n vigente conservando 114 chunks ajenos. El estado anterior NO APPLIED corresponde al candidato hist?rico.


## H-ADMIN-ASSISTED-CONTEXT-003 - 2026-09-15

Admin assistance uses existing admin_assignments, admin_roles, admin_role_permissions, admin_section_responsibilities and server-owned impersonation_sessions. admin_support_private parameterized readers and recovery definitions are derived code, never a parallel permission authority. Frontend supportContext is verified session metadata, not authorization. Business writers retain auth.uid() as the real actor.


## H-SUTIAPP-VOTACIONES-PRODUCTION-001 — Votaciones

Supabase `voting_consultations`, `voting_questions` y `voting_votes` son las autoridades únicas de consultas, audiencia, preguntas, fecha de cierre, padrón convocado y votos. `VotingRepository` sólo transporta RPC; las pantallas mantienen borradores/proyecciones efímeros en memoria. Sin localStorage, seeds, conteos demo ni fallback. Resultados y porcentajes se derivan de votos reales; el padrón convocado lo configura Admin.

Auth → `get_effective_affiliate_id()` → affiliates resuelve al votante. Los códigos de sindicato/categoría y el motor `matches_current_affiliate_audience` existentes se reutilizan; cargo sindical proviene de `affiliates.union_position_raw`, y la lista nominal compara correos históricos normalizados del mismo maestro. La vista asistida usa el afiliado efectivo; emitir votos está prohibido durante impersonación. Cada voto conserva snapshot de identidad de negocio y folio UUID generado en backend, con UNIQUE inmediato por afiliado/consulta/pregunta y trigger inmutable.

Permisos: catálogo de pantallas existente `admin_votaciones` para administración/resultados; `admin_votaciones_nominal` para exportación identificada explícita. Acciones granulares reutilizan `admin_section_responsibilities`. Principal recibe permisos explícitos; administrar consultas no concede nominal a cuentas limitadas. La tabla de votos carece de acceso directo browser. Las RPC separan resultados propios/post-voto de resultados Admin y exportación nominal. `admin_audit_log` registra creación, edición, publicación, archivo, duplicación, exportaciones y emisión sin exponer respuesta en metadata genérica.

Eliminar archiva consultas/preguntas y preserva votos. Preguntas con votos conservan texto y explicación; duplicar crea preguntas nuevas, ocultas y sin votos. Cierre al final de la fecha indicada en America/Hermosillo. Export CSV UTF-8 BOM, `sep=;`, escape de comillas y neutralización de fórmulas. Migración `20260915000200` aplicada; recovery revoca RPC y preserva íntegramente historia. Sin impacto financiero/Google/Storage/Auth global.

## H-SUTIAPP-VOTACIONES-LIVE-002 — Votación en vivo

`voting_live_state` es la autoridad única de qué pregunta está al aire (y de la última que lo estuvo) por consulta; lo escribe sólo `set_voting_active_question` y lo mantienen coherente `save_voting_consultation` y `voting_consultation_action` al archivar preguntas o consultas. El navegador lo lee como señal Realtime y siempre recarga el estado por RPC; no guarda copia persistente.

El padrón convocado deja de ser dato capturado: `voting_electorate(audience)` lo deriva de `affiliates` (activos; registrados = con cuenta vinculada; segmento por códigos de sindicato/categoría y cargo; lista = correos de la audiencia). Resultados en vivo: `get_voting_live` con permiso de resultados. Migración `20260916000200`; recovery versionado restaura las funciones exactas del punto de restauración `voting_restore_private` sin borrar consultas, preguntas, votos ni bitácora.

## H-SUTIAPP-VOTACIONES-CONSULTAS-004 — Votaciones y consultas

Las mismas autoridades de Votaciones guardan la configuración nueva: `voting_consultations.presentation` (tipo y textos de la tarjeta; vacío = textos sugeridos) y `closes_on` opcional; `voting_questions.answer_kind`, `options` (NULL = Sí/No/Abstención) y `final`; `voting_votes.answer_text` y `changed_at`. `cast_voting_answer` es el único escritor de respuestas (`cast_voting_vote` se conserva para clientes anteriores y delega en él). `VotingRepository` sigue transportando sólo RPC; sin caché ni fallback. Migración `20261119000100`; recovery versionado restaura las funciones exactas sin borrar consultas, preguntas ni respuestas.

## H-SUTIAPP-CONVENIOS-ANUNCIOS-001 — Anuncios de Convenios

`public.banners` es la autoridad única de los anuncios del «Espacio publicitario» de Convenios (`placement = 'marketplace'`), incluidos su audiencia (`audience_mode` y códigos de sindicato, categoría, género y etiqueta del catálogo `segmentation_catalog_entries`) y su color de acento. Las imágenes viven en Storage `app-assets` registradas en `app_assets`. El frontend lee con `list_public_banners`, que aplica el motor existente `matches_current_affiliate_audience`; el Admin escribe con `AdminRepository.saveManaged('banners')` y archiva con `archive_admin_banner`. `admin-store.jsx` (localStorage) ya no es lector ni escritor de anuncios.

## H-SUTIAPP-PRODUCTION-SOURCE-REINTEGRATION-001 — 2026-09-20

Savings beneficiary distributions remain exclusively in savings_beneficiary_versions/savings_beneficiaries. savings_beneficiary_import_rows retains private provenance and pending history; savings_beneficiary_authorizations retains signed consent, not another distribution master. CSV is an import artifact, never a runtime fallback. Signed self RPCs are installed; their new frontend is PENDING_FRONTEND_DELIVERY. Guarantor requirements derive from affiliates.financial_employee_category_code through required_guarantor_document_codes/resolve_affiliate_document_requirements and existing document catalogs. Disk IO changes no authority.


## H-SAVINGS-BENEFICIARIES-FRONTEND-DELIVERY-001

Beneficiary frontend delivery now consumes only the installed signed self RPCs and private signature bucket. The prior PENDING_FRONTEND_DELIVERY classification is superseded by H-SAVINGS-BENEFICIARIES-FRONTEND-DELIVERY-001. No backend authority, tracking or historical data changes.

## H-SCREEN-PERMISSION-FIX-001 — backend APPLIED / VERIFIED

Owner explicitly requested editing from Secciones, Menús and Formularios. The prepared
20260924000300 migration adds `app_editorial_screens` as the sole authority for
editable presentation nodes by existing affiliate route, `app_editorial_revisions`
for immutable saved versions and `app_editorial_submissions` for authenticated
editorial form responses. `EditorialRepository` transports RPCs; browser memory
holds verified snapshots and unsaved edits only, cleared on identity changes.
No localStorage, seed or local fallback can restore a removed node.

Compiled components, navigation and original business forms remain code. Their
financial/identity validation and writers are not configurable through these panels.
The initial Home configuration reproduces its four existing blocks in published
order; all other configured routes start with no added nodes. `segmentation_catalog_entries`
and `matches_current_affiliate_audience` remain the audience authority/engine.
Versions retain submitted form schema even after a form leaves the current layout.
Forms cannot be submitted during impersonation; administrative edits retain real
actor and assistance context in existing audit columns.

20260924000200 only narrows unintended cross-module company administration and
repairs assisted module visibility. Existing assignments, independent responsibilities,
business memberships, company login and company data retain their current authorities.
Neither migration is applied by a build. Owner authorized the release on 2026-09-24;
002 and 003 are APPLIED / VERIFIED atomically, with existing rows unchanged and eight
enabled assignments preserved. Evidence: qa/evidence/screen-permission-fix-20260924/
release-applied.json and release-backend-verified.json. Frontend v285 is the associated
verified release candidate; Pages publication is checked separately.

## Document generation core (2026-09-28)

`document_private` is the authority for immutable document configuration, snapshots,
issued records and audit. Existing final approval events and financial snapshots
remain business authorities. `document-generation` renders sealed inputs without
financial recalculation into private `generated-documents` Storage. Historial and
Admin share the same record. No local cache, legacy writer, automatic backfill or
optional document contract. See audits/H-SUTIAPP-DOCUMENT-GENERATION-CORE-001.md.
## Document layout presentation (2026-09-28)

`document_private.layouts` and `layout_activations` are the sole authority for
versioned program + document-type distribution. They store physical millimetres,
contract bindings and controlled presentation only. Template versions are pinned;
activation history is append-only and selected at the business event time. The
existing document snapshot seals the entire layout alongside template/signers and
contract version. Financial and identity values continue to come from that snapshot.
The existing automatic renderer remains the explicit SYSTEM layout for all seven
contracts until a custom version is activated. No browser persistence or Google writer.
`layout.mjs` declares the presentation bindings of the existing document contracts;
the Edge validates them, user-bound RPC checks config.read/config.write, and service-only
persistence records real actor/effective context. Existing private Storage is reused.

### Designer refinement (H-SUTIAPP-DOCUMENT-LAYOUT-DESIGNER-002)

`public.affiliates` remains the master for optional RFC, CURP, registered contact/address,
job/area/level/occupation/subdirectorate and employment/union dates and position.
`document_private.capture_affiliate_fields` freezes this bounded projection and authoritative
segmentation labels on INSERT of new documentary records at final approval. No full-row copy,
Auth field, bank expansion, live rendering lookup or backfill. Historical raw dates stay TEXT;
registered email is the historical business address, never inferred from Auth. Existing snapshots
remain untouched. New layouts use suti-layout-2 (template margins are guides); suti-layout-1 remains
supported for sealed history. Editing an old layout creates a new version without the removed
scope-of-authorization field. The letterhead version is explicitly selected and pinned.

## Suti Farma donations — H-SUTIFARMA-DONATIONS-001, 2026-09-28

Owner explicitly classifies current Farma catalog as donations and current quantities as opening stock without confirmation. Product/name/presentation/images remain in program_catalog_items/program_catalog_item_assets. DONATION is restricted to Farma. Imported quantity_raw and origin fields remain provenance; farma_private.inventory is the only current stock authority, initialized once from leading package counts (singular caja/frasco = one package). Public cards/details omit quantities.

farma_private.requests owns only the new nonfinancial medicine-donation domain; it is not a copy of program_requests and cannot enter its Google/financial writers. farma_private.events is immutable operational history. CONTACT and SUBMIT derive get_effective_affiliate_id and use affiliates + the existing notification-phone writer. Private contact/product snapshots preserve the submitted record; they do not become mutable masters. MINE is self-only; QUEUE/INVENTORY/actions require backend Farma/catalog administration. Assisted administration uses the existing actor/subject permission intersection and session binding; it never grants more than both accounts already hold, and events retain the real actor. Atomic versioned delivery decrements stock exactly once; requests do not reserve or deduct stock. Archive hides the catalog item while preserving quantities/history.

Existing request_push_subscriptions remains consent/device authority. farma_private.push_deliveries and push_attempts contain transport only, addressed to the active Farma module assignment; dispatch rechecks grants and identity. Payload has no medicine/contact details. Mariana receives only the farma module. Mi Historial renders the same donation authority. No production mocks, browser storage or Google fallback.

### Authorization deposit PDF correction (H-SUTIAPP-AUTHORIZATION-PDF-003)

The owner's latest explicit instruction supersedes last-four-only presentation for
private loan authorizations. `loan_request_deposit_snapshots` remains the frozen deposit
authority: bank, holder, 16-digit card and 18-digit CLABE. Current profile bank accounts
are never substituted. These values enter only new documentary snapshots/PDFs; LIST
metadata, logs and previews expose no real bank identifiers. Existing PDFs remain sealed.
`REISSUE` appends a document revision with an idempotent UUID and the same final event,
identity, money and historical signers, plus the chosen current template/layout. It reads
full deposit data from that immutable request snapshot. No financial authorization repeats.
Operator reads reuse source-domain read permission and existing module boundary; configuration
and revision writes retain separate document permissions. Owner affiliate access is unchanged.
Layout engine v3 adds full-bank bindings; v1/v2 sealed snapshots retain masked behavior.

### Loan documentary payment calendar (2026-09-29)

Owner authorizes the Viajes payroll-date rule for loan PDFs, with the original request date in America/Hermosillo as anchor. Single-payment advances retain the maturity already sealed in administrativeFeeCalendar.dueDate. document_private.capture_loan_payment_schedule enriches only new documentary INSERTs from approved financialResult and profile snapshots, reusing unchanged generate_program_product_payment_schedule. Totals, count and regular installment remain approved values; no interest recalculation, financial write or Google change. The calendar is a frozen documentary derivative, never a repayment ledger. Revisions preserve an existing calendar; historical documents stay unchanged. Unresolvable inputs seal an explicit document error without rolling back approval. No live profile fallback.

### Editable document scope (2026-09-29)

Owner authorizes a single editable layout used by designer, preview and issuance. document_private.layouts remains the versioned presentation authority; layout_activations now assigns compatible document types across programs and normalized fund names. Financial_funds supplies selector labels only. The approved financialResult.fund selects the exact fund assignment, then an explicitly assigned general design of the same program; explicit unassignment blocks inheritance. No assignment from another program is inferred. New events require a matching design; missing assignments fail only the document. Explicit retries can resolve a newly configured layout while keeping frozen business inputs. Existing PDFs/snapshots remain unchanged. Template is pinned per layout; global default applies only while preparing a new draft. Labels/positions/signature columns are presentation, never financial values.

# Retiro individual desde expediente — H-SAVINGS-INDIVIDUAL-WITHDRAWAL-UX-001

Migration 20260930000100 installed; frontend published and verified on sutiapp.com, commit ee6ddc7.
La habilitación individual usa únicamente `savings_action_availability`, con
`action_code=WITHDRAW`, `scope_type=PARTICIPANT` y Folio exacto resuelto por backend.
`savings_audit_events` conserva actor real, contexto, participante, motivo,
vigencia e idempotencia. El nuevo reader/writer requiere los permisos existentes
`savings.read`/`savings.config`; no cambia grants de tablas ni permisos globales.
El expediente no necesita crear un periodo de rendimiento: habilitar disponibilidad
no genera rendimientos, solicitudes, reservas ni pagos. Los escritores de solicitud,
aprobación, entrega y sus controles siguen intactos. No hay almacenamiento local,
mock, Google o copia alternativa como autoridad. Writes tested in isolation; installation preserved all data. Authenticated and anonymous reads verified in production. See the task audit.


## H-SAVINGS-ADMIN-UX-IMPLEMENTATION-001

Owner-approved automatic self-service JOIN reuses the existing enrollment/plan writer through a private helper. Identity, exact numero_control, calendar, request idempotency and audit remain authoritative. The actual authenticated affiliate is recorded as actor; no savings.approve grant is added. Existing pending or administratively captured JOINs retain review. No receipt, yield or cash is created by enrollment.

The administrative workspace reads canonical participants, enrollments/plans, accepted certification snapshots before cutoff and current confirmed receipts/dated ledger after cutoff. Its history is a projection, never the balance authority. savings_participant_balance remains the balance source. Missing receipts stay pending; future schedules do not become income. Three permission-gated RPCs page one unified population and individual detail. The short, context/revision-scoped in-memory detail cache is disposable; no browser storage or fallback. A private RLS-closed definition backup supports recovery and contains no alternate business master.

## H-SICOF-001 / H-SICOF-RELEASE-001 — authorized activation

SICOF reads canonical savings_transactions and the existing Savings policy/identity projection. Private period attribution annotates existing transactions; it cannot change their amounts or create another balance. The existing settlement writer remains the only payout writer used by this integration. Self Savings and SICOF report the same component balances and availability. Historical Excel data is private immutable evidence, never a second credit, and original zero-yield policy outcomes are preserved.

The authenticated read_sicof_financial action reads only the fixed SutiApp Final / HISTORIAL P V2 source. Scheduled loan amounts, recorded payments, administrative charges, reconciled interest and projected interest remain distinct. Mutable amortization dates cannot certify punctuality. Scenario snapshots and selected compounding modes are simulations only; existing approved yield posting retains its authority. Missing source data is explicit; no financial fallback or browser balance store is introduced. The owner authorized activation: migrations 20261003000100/20261003000200, equivalent reader correction 20261003000300 and the private historical Excel import have been applied. The new Edge and GAS reader are deployed and pass real source/context/report verification. The frontend is published on both production domains; authenticated SICOF, Finance behavior and self Savings checks pass. Installation and import conserved twelve protected financial tables; correction 003 conserved twenty financial/private tables. An unresolved historical basis must remain pending verification, never an invented zero return or confirmed policy failure. See audits/H-SICOF-RELEASE-001.md for final deployment evidence, the eligibility wording correction and outstanding data reconciliation; audits/H-SICOF-001.md records the accepted original candidate.

## H-SICOF-CONTINUOUS-REPORT-001 — continuous semester export

The primary Informe acumulado worksheet preserves original historical A:M as reference and adds actual registered contribution/credited-yield pairs from 2026-S2 through the server's present day. It uses accepted certified actual contribution history through its certification cutoff and canonical transactions thereafter, excluding overlap; it never treats opening balances as gross contributions. Contributions follow their proved contribution date and yield credits their proved origin. Corrections/reversals retain that provenance. Withdrawals and current canonical balances remain separate. Incomplete pre-ledger coverage and pending receipts can expose a clearly labelled PARTIAL confirmed subtotal, never a complete semester total or a presumed zero. Identity, source conflict and absence of evidence remain unresolved. Existing interval reports remain distinct; the private original export is byte-identical. No financial writer, authority, source policy, schema or Google logic changed. Edge v4 and real exports verified; see the focal audit/evidence and docs/manuales/Manual_de_uso_SICOF.pdf.


## H-SAVINGS-AUTO-CONTRIBUTIONS-001 — 2026-10-03

Ahorro canónico publicado mantiene savings_transactions como autoridad de capital/rendimiento y saldo. savings_contribution_plans + generate_savings_schedule son instrucciones del importe/fecha habitual. savings_automatic_private.instructions registra excepciones futuras por inscripción y fecha con versión, autor, razón y huella del plan. No es saldo ni recibo anticipado. Al vencimiento, el worker privado genera savings_contribution_overrides y ledger atómicos, actor SYSTEM_SCHEDULE, sin confirmar individualmente de nuevo. El writer administrativo compartido corrige sólo el delta.

Lectores: cuenta/calendario, workspace Personas, RH, proyección propia y composición/SICOF leen esos mismos registros. Última aportación proviene de fechas aplicadas positivas; la columna semestral suma aportaciones antes de retiros. Datos parciales previos al corte certificado permanecen identificados como parciales. Google y Excel privado conservan sus dominios y no reciben escrituras en esta H. La previsión futura no es dinero; una fecha vencida sí se aplica por la nueva instrucción expresa.

## H-FINANCE-READ-PERFORMANCE-001 — validated conditional reads

Published Self Savings now supports the existing session-bound in-memory conditional
read contract. Backend authorization, exact identity, canonical row dependencies,
business date, timed action availability and audited reader definitions are checked
before a known version can omit its DTO. Corrections, deletion and context changes
invalidate reuse. Unknown reader definitions require a fresh canonical response.
There is no persisted financial cache, new balance writer or periodic sync.
Admin summary preserves the same canonical KPIs/attention with less legacy work.
SICOF compact WORKSPACE encodes repeated details and column names only for transport;
all original UI detail is reconstructed. Calculation/export authority and source
revalidation remain unchanged. The Google reader is identical to its previous GAS
implementation; the unsuccessful direct Sheets experiment was not published.
See `audits/H-FINANCE-READ-PERFORMANCE-001.md` and its aggregate evidence.

## H-SICOF-RESPONSE-LATENCY-001 — copia privada autorizada, pendiente de activación

El propietario autorizó reutilizar durante un máximo de cinco minutos la observación de préstamos obtenida del lector vigente de `Sutiapp Final / HISTORIAL P V2`. Google conserva la autoridad; `sicof_source_private.observation` es una copia derivada única, sin edición financiera independiente. Esta excepción acotada sustituye la lectura Google en cada consulta SICOF, no las autoridades de Ahorro ni sus lectores canónicos, que siguen consultándose en Supabase.

La vigencia termina exactamente en `observed_at + 300 segundos`, según la observación de origen. Una copia vencida no alimenta cálculos ni exportaciones. Las actualizaciones reemplazan íntegramente la fuente, incluidos borrados; una misma huella puede renovar su observación sin crear otra versión financiera. Los intentos, fallos y lecturas no prolongan la vigencia. Identidad, permisos, contexto y huellas del escenario siguen revalidándose. El trabajo periódico compartido previsto es cada cuatro minutos, con actualización manual bajo el mismo bloqueo. La fecha mostrada identifica la observación, no garantiza detección instantánea de cambios externos.

Estado de esta adenda: migración `20261003000600` aplicada; corrección de cadencia `20261003000700`, configuración del worker y activación/publicación pendientes. El job periódico no debe descartar su turno por una observación reciente; el reload manual conserva su cooldown de 60 segundos y ambos comparten la lease. Véase `audits/H-SICOF-RESPONSE-LATENCY-001.md` para la evidencia de cada etapa.


Estado verificado de esta adenda (SICOF latency activation receipt): migraciones 006 y 007 aplicadas, cada una conservando 23 tablas y 182 funciones financieras existentes. Edge SICOF v11 ACTIVE con JWT; copia inicial verificada y job privado único cada cuatro minutos activado. Lectura y XLSX reales usan la copia vigente, sin repetir la consulta a Google; 8.368 s y 7.774 s en las muestras medidas, sin promesa de carga instantánea. Evidencia: `qa/evidence/sicof-response-latency.json`; cierre y límites: `audits/H-SICOF-RESPONSE-LATENCY-001.md`. Este estado sustituye las menciones de activación pendiente anteriores en esta adenda.

## H-SICOF-INSTANT-FILTERS-001 — simulación local con origen verificado

Los filtros compatibles reutilizan en memoria una entrada canónica obtenida por WORKSPACE autenticado y ejecutan el mismo motor financiero, sin modificarlo ni consultar otra fuente. La entrada vence al primero de estos límites: 300 segundos desde su preparación o vencimiento de la observación Google. Google conserva la autoridad de préstamos y Supabase la de Ahorro; la vista previa es un derivado temporal, no un saldo nuevo ni una confirmación financiera.

La reutilización mantiene la fecha inicial y el corte efectivo `as_of`. Permite acortar un cierre futuro dentro del intervalo cargado mientras `as_of` siga siendo el día observado; un periodo histórico sólo se reutiliza con el mismo corte. Cambiar el inicio o establecer otro corte histórico requiere cargar su contexto canónico. Las políticas vigentes, incluida la exigencia de semestre completo cuando corresponda, permanecen. Cambios de contexto, sesión, día o vencimiento invalidan la entrada. Exportar y guardar revalidan fuente, permisos y huellas en servidor; guardar otro cierre obtiene además su contexto canónico exacto y conserva ese periodo y su huella.

El backend Edge v12 fue verificado con una consulta de workspace y una exportación autenticadas. La primera carga sigue requiriendo consultas remotas; la respuesta local de los filtros compatibles no la convierte en instantánea. La evidencia de publicación y cierre corresponde a `audits/H-SICOF-INSTANT-FILTERS-001.md`.

## H-SICOF-FILE-WORKFLOW-001 — archivo explícito para simulación

El XLSX A:O de HISTORIAL P V2, limitado por fondos y fechas inclusivas, es una entrada explícita de simulación; Google conserva la autoridad de préstamos y Supabase la de ahorro. Abrir la pantalla no inicia el workspace financiero. La importación valida todas las filas, su orden y tipos contra una única observación autorizada; consulta una vez el contexto canónico de ahorro e incorpora de esa misma fuente los componentes administrativos y antecedentes completos que A:O no contiene. Sólo los pagos del archivo integran su bolsa; la evidencia completa de préstamos se distingue como contexto para retenciones.

Esta decisión sustituye el vencimiento de la vista previa descrito en H-SICOF-INSTANT-FILTERS-001 **sólo para el modo FILE**: la fotografía fechada puede simularse en RAM sin TTL mientras conserve sesión/contexto, inicio y `as_of`; otro archivo la reemplaza. No es información actualizada ni fallback productivo y no se persiste en el navegador. Rangos históricos nuevos o ampliaciones requieren nueva preparación canónica. Guardar y exportar reportes autorizados revalidan permisos, fuente vigente, contenido y huellas en servidor; guardar otro cierre verifica su contexto exacto. La copia compartida Google sigue venciendo a los 300 segundos para estas operaciones y para nuevas preparaciones. Véase `manuales/SICOF_trabajo_con_archivo.md` y la auditoría focal para publicación y evidencia.


## H-SUTIFINANZAS-ADMIN-001 — Google Sheets directo (2026-10-04)

Autoridad única del informe: Google Sheets 1-ijVLS90bCtFN6bFW5gEs1Geo2sKri88ER94dH42n60, pestaña Gasto por secretaría. Backend autorizado lee una vez por apertura/Actualizar; proyección y drill-down sólo en memoria. Sin copia financiera en Supabase, localStorage, IndexedDB, Storage o JSON productivo. AÑO, Estatus, Gran total Comprobado y FECHA DEL GASTO usan encabezados exactos. Supabase conserva identidad/permisos. Implementación local; acceso OAuth productivo 403, publicación bloqueada.


### SUTIFINANZAS ? server authentication continuation (2026-10-04)
Owner requests API access without further human OAuth. Candidate reader uses a dedicated server-only service-account secret with spreadsheets.readonly; no OAuth fallback. The same fixed Google workbook/tab remains the sole report authority. Credentials are not financial copies. Candidate is not deployed: authorized credential reuse and live access remain pending.


### SUTIFINANZAS dedicated connection verified (2026-10-04)
Owner supplied a new credential belonging to separate project sutifinanzas-reportes. Dedicated sutifinanzas-reader identity activated only for this report. Google remains sole authority; source API and deployed authenticated endpoint read 1,224 rows successfully; anonymous denied. Existing secrets unchanged, shared bot credential never used, SutiApp Final untouched. Server-only credential is not report data. Edge version 13 active; no financial persistence or Google writes. This supersedes earlier pending-credential statements.


### SUTIFINANZAS pivot expense type (2026-10-04)
Expense-type authority is exact header TIPO DE GASTOS in the existing Gasto por secretaria tab (accented tab name in code). Configurable grouping and period columns are derived in memory from the one authorized Sheets response; no new source, storage or fallback. A?O remains year-filter authority, while monthly columns retain actual FECHA DEL GASTO calendar year/month.

## H-FINANCE-BLOCKS-001 — autoridad instalada y publicada

Restricciones temporales administrativas: `finance_blocks` es la única autoridad,
con FK al afiliado canónico y `numero_control` TEXT exacto conservado como vínculo
de negocio/evidencia; no crea otro padrón ni depende de email/Auth. `finance_block_events`
preserva cada alta, edición y revocación, con actor real y estados anterior/posterior.
Lectores/escritores administrativos: RPC con permisos y boundary del módulo Finanzas.
Autoservicio consulta solo su restricción vigente; el trigger canónico protege nuevas
solicitudes de préstamos/programas/membresías/procesamiento financiero. Sin almacenamiento
local, copia Google, fallback o modificación de saldos. Fechas inclusivas America/Hermosillo.
El esquema está instalado y el frontend publicado mediante bccb935a3ca11926906e76b531545eddf167a6da. Ambos dominios publican el bundle verificado; evidencia en release-published.json y release-live-production.json.
Evidencia: [H-FINANCE-BLOCKS-001](audits/H-FINANCE-BLOCKS-001.md).

## H-FINANCE-BLOCKS-001 — activación autorizada del backend

El propietario confirmó conservar Ahorro y solicitudes previas, y autorizó commit, push y publicación. La migración 20261004000300 está aplicada con RLS/ACL verificadas: 8 tablas de autoridad y 484 funciones existentes conservadas; 0 bloqueos, 0 eventos y 0 escrituras de negocio. finance_blocks es la autoridad privada instalada; el frontend se publicó desde el checkout aislado mediante bccb935a y se verificó en ambos dominios. Consultas/simulaciones existentes permanecen disponibles; únicamente la confirmación/envío financiero consulta el bloqueo. Evidencia: docs/qa/evidence/finance-blocks/release-apply.json y release-package.json.


## H-HISTORY-PRIVATE-DOCUMENTS-001 — 2026-10-05

Owner authorizes removing authorization PDFs from affiliate History/Tracking and reserving program request documents for administrators. Tracking no longer mounts GeneratedDocuments. document_private.visible denies all program self-context LIST/ACCESS, retaining program_requests.read and admin_request_module_boundary for admin access. Savings document visibility, generation, immutable records and private Storage remain unchanged. Migration 20261005000200 is guarded and reversible; production readback preserves function OID/owner/ACL and all 84 existing document records. Edge denies self context (403) and serves a legitimate admin PDF (200). See [audit](audits/H-HISTORY-PRIVATE-DOCUMENTS-001.md) and focal evidence. Commit/push/Pages publication explicitly authorized; only this H is packaged.


## Membership documentary revision -- H-MEMBERSHIP-DOCUMENT-REISSUE-001

Owner exception (2026-10-07): new membership / MEMBERSHIP_APPROVAL revisions obtain their signers from the current effective document_private configuration through the existing scoped resolver. document_snapshot freezes that complete ordered signer set and configuration_id; REISSUE audit records CURRENT_CONFIGURATION provenance. The original authorization source, identity, financial values and old records remain sealed. All other reissues retain historical signers. This narrowly supersedes the historical-signer statement in Authorization deposit PDF correction above.


## Withdrawal revision signers -- H-SAVINGS-DOCUMENT-SIGNERS-UX-001

For caja / SAVINGS_WITHDRAWAL_APPROVAL, REISSUE uses the effective document_private configuration through the existing resolver and freezes the complete signer set and configuration_id in the new revision. Audit records CURRENT_CONFIGURATION provenance. The financial event and previous documents remain immutable. This adds to the Membership exception without changing loan authority or assignments. The template name identifies the background PDF; layout_name identifies the assigned design.

## Withdrawal history -- H-SAVINGS-WITHDRAWAL-HISTORY-001

The new readonly get_admin_savings_withdrawal_history projects canonical operational WITHDRAW/EXTRAORDINARY_WITHDRAWAL requests and their existing participants, through savings.read. Each request remains distinct and paginated; the established identity helper supplies the current display name. Submitted amount and dates are separate from SETTLED delivered components; the displayed delivered total is only their nullable sum, preserving recorded values. Exact participant_id opens the existing account detail; exact request ID opens the existing private document component, including versions older than the old 500-operation list. No new financial source, historical rewrite, approval or settlement behavior. Imported review-only antecedents remain under Programa, with their established meaning.


## H-RENTA-CAR-CASH-001 ? arrendamiento de contado

Cat?logo/tarifa: program_catalog_items; identidad: affiliates. Solicitud, intervalo y condiciones congeladas: program_requests (rental_start/rental_end y financial_submission_snapshot RENTA_CAR_CASH_V1). La ?nica autoridad de disponibilidad es el subconjunto aprobado de estas solicitudes; exclusi?n GiST impide solapamientos inclusivos aun en concurrencia. renta_car_context/quote/submit/admin/detail son fronteras autenticadas; no agenda paralela ni cach? productiva. El historial y la fila Google son proyecciones, no autoridades de saldo, cr?dito o reserva. Documentos y Firmas conserva autoridad de plantilla/layout/firmantes; RENTA_CAR_APPROVAL tiene asignaci?n propia pendiente, sin reutilizar la de financiamiento. Configurarla posteriormente no cambia los importes/identidad congelados. La infraestructura entra en vigor s?lo con la migraci?n 20261022000100; consultar evidencia de despliegue de esta H para distinguir candidato de estado instalado.


## H-RENTACAR-CATALOG-UI-ADMIN-001 - rental catalog specifications

program_catalog_items remains the sole vehicle authority. Its nullable rental_specs contains year, engine, vehicle_type, seats and tank only for program_key=renta. Historical source year/seats are promoted once; absent technical values stay unknown until Admin supplies real values. Runtime never reads source_payload as fallback. Existing price_cash/enabled/sold/sort_order and program_catalog_item_assets keep price, availability, order and principal/gallery authority. save_renta_car_catalog_item is a rental-only adapter to the unchanged canonical catalog writer, with program_catalog.write, locked scope, optimistic updated_at, validation and actor audit. No secondary catalog, requests, finance rules or Storage policy changes. See docs/audits/H-RENTACAR-CATALOG-UI-ADMIN-001.md.


## H-HISTORY-LOAN-PAYMENTS-001 ? candidato local, 2026-10-25

Para la nueva proyecci?n de autoservicio, HISTORIAL P V2 conserva autoridad sobre cuotas y X sobre estado; Historial de solicitudes A/B/Y define solicitudes SR pendientes/rechazadas. La identidad se deriva de affiliates y el instante exacto de aprobaci?n de program_requests.financial_approved_at. El plazo de 24 horas es derivado. La nota SUTI_LOAN_TRANSFER_V1 es la evidencia de v?nculo SR/ID; no se une por nombre, monto o fecha. No cambia la autoridad del workflow ni otros consumidores. Candidato probado localmente; a?n no instalado.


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


## H-HISTORY-FAST-READ-001 — own-context memory, 2026-10-26

The authorized candidate uses one authenticated LOAD for own cards and schedules. Google remains the only loan/quota/status authority; the browser holds a disposable derived observation in memory only. This narrowly supersedes the previous SUMMARY-then-DETAIL frontend strategy; backend contracts remain unchanged. Reuse expires five minutes after the successful LOAD and is checked on new access/mount/foreground visibility, without polling or extending age on navigation. Logout, token/effective context, exact local control correction, request mutation, retry, page refresh and source failure invalidate the copy. No persistent browser/server replica or stale-on-error fallback. Approval/date projection remains anchored to the original server_now. Initial LOAD is larger than SUMMARY; repeated detail calls are eliminated. Cold latency is still above three seconds. Publication state and evidence: [audit](audits/H-HISTORY-FAST-READ-001.md).

### H-HISTORY-SNAPSHOT-001

Google HISTORIAL P V2 and Historial de solicitudes remain authoritative for loan/request financial values. By the owner's explicit 2026-10-26 request, Supabase may hold a private, complete, versioned derived observation for own Historial and amortization. This scoped decision supersedes the earlier prohibition on persistent history copies, not Google financial authority. Identity and original financial_approved_at remain Supabase authorities. The only copy writer is the service worker; the own read RPC accepts no affiliate/Folio selector. User requests do not read Google. Last successful observation/time remains visible if synchronization fails. Source absence in a complete observation invalidates that derived group; it cannot return from a browser store or an older observation.


## H-HISTORY-IMMEDIATE-APPROVAL-001 - 2026-10-26

The owner authorizes immediate own approval presentation from the existing confirmed Supabase Finance decision and its immutable financial_approval_snapshot display fields. This narrowly supersedes the requirement that an approval card wait for the next Google-derived observation. It does not authorize another source for installments, balances, paid amounts or the real loan status: those remain exclusively the published Google observation. The approval channel transfers no schedule and does not read Google or initiate synchronization. Absent/malformed data remains explicit; no browser persistence or error fallback is introduced.

## H-HISTORY-TOTAL-PAID-001 - 2026-10-26

For own Historial, detail and its statement, the owner now explicitly authorizes Total pagado as the sum of published HISTORIAL P V2 column B for rows whose valid column A date is on/before the current America/Hermosillo day, grouped by loan C within the exact effective Folio D. This supersedes V as this display aggregate, including the former V/K progress statement. Principal J, total K, source rows, real X status and the independent confirmed approval clock remain unchanged authorities. V/W are preserved in observations and other financial consumers. No persisted derived total, new source, fallback or source write is introduced.

## H-HISTORY-NATIVE-PENDING-001 - 2026-10-26

The owner authorizes immediate own pending-card presentation from canonical program_requests already returned by list_self_program_request_history. This narrow exception supersedes waiting for Google publication for unmatched native SR requests in submitted/requires_financial_processing/in_review only. The card keeps its native tracking and values; it does not assert a fresh Google Y observation or create loan/amortization data. Published source/confirmed-approval representations take precedence and deduplicate by sourceId. Native pending remains valid while canonical pending exists, even if a later Google publication still lacks it; canonical terminal state/removal and identity invalidation remove eligibility. Published source-only records and loans still obey source absence. No persisted replica, alternative financial authority, extra request or error fallback is introduced.


## H-LOAN-AVAILABLE-CREDIT-001 — aplicado y publicado; verificación final PASS

La disponibilidad por fondo se deriva del mismo saldo que Amortización:
por préstamo, `max(0, K - paidThrough(A/B))`; `paidThrough` es el proyector vigente
de Historial y una cuota pasada con B=0 no libera cupo. `HISTORIAL P V2` conserva
la autoridad financiera. El lector reutiliza exclusivamente la publicación
existente de `get_self_loan_history_snapshot()`, con la actualización diaria a
las 15:00 de Hermosillo o la actualización manual de Finanzas. No introduce otra
lectura interactiva de Google, cron, réplica o escritor de cuotas.

`financial_rules` y el perfil canónico conservan el límite y la elegibilidad. El
saldo disponible es `max(0, límite - saldo pendiente del fondo - reservas)`.
`program_requests.requested_amount` reserva el capital de solicitudes Suti Préstamo
vigentes todavía no representadas por un préstamo de la publicación; el vínculo
exacto SR/ID existente retira esa reserva cuando aparece su amortización, sin
contarla dos veces. Rechazo y cancelación liberan únicamente su reserva.

Las tablas instaladas `loan_capacity_policy` y `loan_capacity_overrides`
son autoridad exclusiva de la exención global o individual por afiliado/fondo.
`loan_capacity_events` es auditoría, no saldo. `financial_session_snapshots.loan_capacity`
contiene un cálculo privado descartable, con identidad exacta, versión de la
publicación, fecha de origen y TTL de cálculo de 15 minutos. Una publicación
nueva invalida su uso; la antigüedad de la publicación diaria no crea otra regla
de vencimiento. No hay fallback ni almacenamiento financiero en navegador.

Estado: migración `20261027000100` aplicada y verificada; backend
`financial-legacy` v65 y frontend Pages `9d743d3` publicados, con CI exitoso.
Las verificaciones finales focal y global en producción terminaron con PASS.
El rechazo automático inicial del envío cloud quedó como antecedente
tras la autorización expresa del propietario para commit, push y publicación.

## H-LOAN-HISTORICAL-FUND-RESOLUTION-COMPLETE-001 ? derived program classification

Existing canonical program request/financial criterion/fund relationships take precedence in borrowing capacity. Proven obligations belonging to other programs remain in their original contracts/history and are not loan debt. When no canonical link exists, financial-legacy/historical-obligation-map.mjs version1 classifies only exact audited historical names, with evidence/reason; it is not a balance source. Explicit product financing against a canonical loan fund retains its contractual debt. Unknown/conflicting positive loan debt requires HISTORICAL_LOAN_MAPPING_REQUIRED. Missing loan data requires HISTORICAL_LOAN_DATA_REVIEW_REQUIRED. K minus existing paidThrough and reservation deduplication remain unchanged.

## H-LOAN-AMBIGUOUS-MANUAL-REVIEW-GUARD-001

Pending historical-credit review is an operational Supabase authority in `loan_historical_review_cases` plus immutable `loan_historical_review_events`. Identity remains `affiliates.id` with nullable `numero_control`; Google history and financial rules remain unchanged. Case evidence is provenance, never a fund mapping or financial fallback. Own status comes from `get_self_loan_historical_review`; Finance reads details through `list_admin_loan_historical_reviews` with program_requests.read plus Finance module boundary. This release registers the twelve owner-authorized pending cases, blocks loan calculation/creation/approval, and exposes no resolution writer. Future resolution must atomically preserve actor, timestamp, reason, documentary evidence, prior value and decision before clearing the guard.

## Inversores — H-ADMIN-INVERSIONISTAS-001

Por instrucción expresa del propietario, el nuevo dominio administrativo de inversionistas,
contratos, movimientos, obligaciones y documentos tiene autoridad única en `investors_private`
(Supabase). `InvestorsRepository` consume cuatro RPCs autenticadas, con los permisos y el límite
existentes de Finanzas. No modifica roles, solicitudes, Ahorro, Préstamos ni Suti Inversión.

`JC Inversiones.xlsx` es evidencia histórica inmutable: workbook original, SHA256, hoja/fila,
valor, fórmula y valor guardado se conservan privados. Cartera Inicial aporta contratos y montos
ingresados; Pagos programa y mezcla conceptos; Retiro y comisión son referencias solapadas.
No son cuatro ledgers ni cuatro autoridades. Contratos coincidentes se enlazan; adendas y
contradicciones no se convierten en contratos o pagos duplicados. Los saldos vigentes sin
contradicción se observan en la fecha de importación, explícitamente distinta de una fecha de
caja. Sólo sus obligaciones aún no vencidas se proyectan; ningún pago realizado se infiere.

Escritores: importador de una sola incorporación idempotente y RPCs manuales de Admin.
Movimientos corregidos conservan la versión anterior; tasas futuras y obligaciones congelan
su período, base e importe. Las renovaciones transfieren capital sin nueva aportación.
Los documentos nuevos de este dominio permanecen privados en Supabase, versionados, con
límite de 5 MB y lectura autenticada; no reutilizan identidades de afiliado ni cambian Storage,
AssetRepository o DocumentWorkflowRepository. No hay fallback, caché persistente o lectura Excel
en runtime. Recuperación: revocar las nuevas RPCs y restaurar frontend, conservando toda historia.
Estado y evidencia de despliegue: [auditoría de la H](audits/H-ADMIN-INVERSIONISTAS-001.md).


## H-AFILIADOS-ELIMINACION-INDIVIDUAL-DOCUMENTOS-001 ? 2026-11-04

Owner authorizes individual document withdrawal for every user with effective access to Admin Afiliados, including collaborators. The operation delegates to the existing server module visibility function, without modifying global roles/permissions or granting affiliate deletion. Explicit confirmation includes the selected document and its linked predecessor versions; reason and actor are mandatory.

Existing affiliate_documents/private_assets/affiliate_files remain authoritative. document_retirement_private stores withdrawal metadata and original hash/status for recovery, not another operational document store. Shared references outside the confirmed scope block withdrawal. Immutable SQL rows/provenance remain; the original Storage object moves to a private, RLS-inaccessible quarantine path and no downloadable copy enters audit evidence. Active assets still require SHA-256; a withdrawn hash is preserved privately so correct reassociation can use a new object.

Logical withdrawal and audit are atomic. Existing readers, RLS and signing authorizers exclude withdrawn records; concurrent reference guards prevent reattachment. Failed Storage moves remain PENDING_STORAGE with explicit retry after reload. Original URLs may remain usable while a move is pending, until original expiry; moving removes the original key. CDN/browser copies already cached can outlive origin removal and downloaded bytes cannot be recalled. Supabase documents up to 60 seconds for Smart CDN invalidation: https://supabase.com/docs/guides/storage/cdn/smart-cdn ; URL invalidation by move: https://supabase.com/docs/guides/storage/serving/downloads .

Migration 20261104000400 is APPLIED. Installation preserved fingerprints of all 16 protected tables and global permission function definitions; no real document was deleted as a test. Recovery is exact before retirement and refuses to resurrect access after history exists. Focused PostgreSQL/Edge/browser tests and release evidence: [audit](audits/H-AFILIADOS-ELIMINACION-INDIVIDUAL-DOCUMENTOS-001.md). No Google or financial data changes; owner explicitly excludes global suites for this H. Publication verification is recorded in the audit and evidence directory.


## H-AFFILIATE-DOCUMENT-ISOLATION-001 - 2026-11-05

Owner authorizes independent physical files for every expediente upload, including admin/self image/PDF documents, replacement versions and self profile photos. Existing hash-only lookup across people is removed from exactly three server writers. SHA-256 remains integrity metadata; owned uploads may have identical hashes. A partial unique index preserves the legacy unowned hash domain. Server reference guards enforce matching affiliate ownership and prohibit reuse across independent document/file units. Existing upload permissions and all global roles remain unchanged.

The canonical authority remains affiliate_documents / affiliate_files / private_assets with private-assets Storage. Existing shared units receive independently copied objects after full source and destination SHA-256 verification. Original assets, objects, provenance and request/financial attachments are retained unchanged. Before rows and actor/reason/old-new mapping are kept in RLS-forced document_isolation_private without API access; sensitive_change_audit records each switch. Failed or interrupted preparation leaves pointers unchanged; transactions reject source/record drift and retries do not duplicate audit. This does not decide whose photograph is correct.

Migration 20261105000100 is applied with existing rows and global permission fingerprints preserved. Physical separation status, focused tests, production reads and exact limitations are recorded in [audit](audits/H-AFFILIATE-DOCUMENT-ISOLATION-001.md). Schema recovery refuses after isolated history; retained originals and exact private snapshots support controlled forward recovery. No frontend, Edge, Storage-policy, financial or Google code changes. Historical raw import scripts are not runtime writers and require this ownership contract for any separately authorized future import.


## H-AFFILIATE-DOCUMENT-UPLOAD-REGRESSION-001 - 2026-11-05

The owner requires working expediente uploads/replacements and tests without deleting files. Root cause: the status-only affiliate_documents_current_review_idx kept reserving retired pending documents. Canonical authority remains affiliate_documents and document_retirement_private.documents; migration 20261105000200 replaces that obsolete index with private DERIVED review_slots enforced by true UNIQUE(affiliate_id,document_type_id), synchronized atomically by document/retirement triggers. This table is an integrity index, never a runtime document source or fallback. Original document/file/asset rows, statuses, timestamps, retirement history, upload RPCs, permissions and Storage policies are unchanged by installation. No frontend or financial/Google changes.

Installation preserved complete fingerprints of 16 original tables and eight writer/permission functions. Exact original 17 indexes and nine triggers/function bodies are included in the revised isolated tests, which reproduce the old failure and verify 24 admin/self image/PDF scenarios. Earlier isolation tests omitted independent indexes and production browser checks never uploaded; prior copy/hash counts must not be described as end-to-end upload tests. Recovery refuses schema drift or historical overlap; it never rewrites history to fit the old index. Live upload evidence, retained test versions and precise limits are recorded in [audit](audits/H-AFFILIATE-DOCUMENT-UPLOAD-REGRESSION-001.md).


## H-FINANCE-DOCUMENT-REVIEW-001 — candidato local, no instalado

`program_requests.financial_submission_snapshot.financialResult.paymentPerPeriod` conserva autoridad sobre la cuota aceptada; no se recalcula. `request_documents` y `private_assets` conservan autoridad sobre el adjunto vigente del trámite. El nombre y categoría capturados en la solicitud preceden al perfil actual cuando existen; las reglas requeridas se leen de `document_requirements_snapshot` y `document_types`.

`financial_review_private.reviews` es derivado reemplazable de esos documentos, identificado por huella de fuentes, versión del evaluador y modelo. No es ingreso declarado, score, saldo, elegibilidad ni estado del trámite. `payroll_periods` contiene únicamente calendario administrativo explícito, sin valores de nómina; vacío produce revisión manual. `corrections` es diario técnico de sustitución, no archivo de imágenes. Edge service-only escribe la evaluación; lecturas de Finanzas requieren permiso y límite de módulo; lectura/sustitución propia requiere contexto efectivo. Browser no persiste resultados ni documentos y no tiene writer financiero nuevo. El wrapper de rechazo delega al writer original bajo bloqueo y verificación de fuente.

### H-FINANCE-DOCUMENT-REVIEW-002 — aclaración de autoridad temporal

Por decisión posterior del propietario, los periodos impresos se reportan como evidencia; su aceptabilidad temporal la decide la encargada. El evaluador deja de consultar el calendario como condición de cumplimiento y su ausencia no genera observación. No se elimina ni rellena `payroll_periods`. La vigencia de INE conserva la precisión documental de fecha completa o rango de años; el modelo no inventa fechas. La segunda lectura es acotada al mismo documento vigente y sus contradicciones permanecen manuales. No se altera ninguna autoridad de cuotas, capacidad, saldos o resolución del trámite.

## H-AFFILIATES-GOOGLE-SHEET-001 — Afiliados SUTISSSTESON en Google Sheets

`public.affiliates` sigue siendo la autoridad. La pestaña «Afiliados SUTISSSTESON» del libro
`1a9Qc8Zu2OZGNsCWCwOkWClCJfYvDem4Zlio3GNK1SLA` es una foto derivada, reemplazada completa en cada
clic del botón «Abrir en Google Sheets»; nunca es fuente de nada. Lector: Edge Function
`affiliates-google-sheet`. Escritor de Supabase: ninguno nuevo.

H-REQUEST-DATE-SONORA-001 (2026-11-23): el día de J se toma del timestamp original en `America/Hermosillo`
(antes, el día literal UTC). Ver ADR-118 / INV-258.


## H-AFFILIATE-SENIORITY-001 — directorio por antigüedad

El propietario confirmó el código SUTISSSTESON. La única autoridad es public.affiliates: financial_union_code, affiliate_status_raw, financial_employee_category_code, unit_raw y employment_entry_date_raw, con id UUID y numero_control TEXT intactos. El lector get_affiliate_seniority aplica los filtros antes de agregación/paginación y expone sólo identidad pertinente, unidad, ciudad, ingreso y antigüedad derivada. Sin tablas nuevas, escrituras de afiliados, finanzas, Google, caché persistente ni fallback. Se normalizan mayúsculas y espacios exteriores; unit_raw también contiene tabuladores exteriores reales. Fechas incompletas/ausentes/futuras no reciben antigüedad y van al final del módulo. Fecha de cálculo America/Hermosillo.

RPC de lectura autenticada con contexto efectivo o permiso affiliates.read; RLS y permisos existentes preservados. Migraciones aditivas 20261125000100 y 20261125000200 instaladas, con recuperación sin pérdida de datos. Evidencia, estado de publicación y limitaciones: [auditoría](audits/H-AFFILIATE-SENIORITY-001.md).
