# Invariantes

## Eliminar de Ahorro — excepción autorizada, H-SAVINGS-SAVER-REMOVAL-001 (2026-12-15)

- **INV-SAV-REMOVAL-1:** INV-176 (ledger append-only) admite una sola excepción: la eliminación completa
  de una persona desde «Eliminar de Ahorro», en una transacción, con marcador local de esa transacción
  y respaldo en `savings_registration_removal_archive`. Cualquier otro UPDATE o DELETE del historial de
  Ahorro sigue rechazado.
- **INV-SAV-REMOVAL-2:** No se elimina a quien tiene un préstamo AL CORRIENTE o SALDO ATRASADO en
  «HISTORIAL P V2», ni cuando la hoja no se puede leer: sin lectura confirmada no hay eliminación.
- **INV-SAV-REMOVAL-3:** Sólo se borran filas ligadas a la persona por id o por su Folio exacto; un Folio
  vacío, repetido o con registros de otro Folio detiene todo (`SAVINGS_REMOVAL_IDENTITY_AMBIGUOUS`).
  Afiliados y la cuenta de la SutiApp nunca se tocan.

## Número de empleado corregido — excepción autorizada y aplicada

H-EMPLOYEE-NUMBER-CORRECTION-001 enmienda únicamente la reserva histórica
de H-AFFILIATE-CONTROL-CHANGE-001: un número anterior libre puede corresponder
a otro UUID, conservando separados Auth, documentos e historial por sus
relaciones existentes. Un número aún asignado, incluso en un afiliado archivado,
permanece bloqueado. Dos escrituras concurrentes no pueden adjudicarlo a dos UUID.
Se conservan permisos, evidencia histórica existente, formato TEXT, ceros
iniciales, reglas financieras y registros anteriores. No se exige nueva bitácora
ni se generan números. No se aplica limpieza ni UNIQUE global sobre datos legacy.
La excepción se instaló en producción el 2026-11-11 a las 16:40:31Z con
autorización expresa del propietario. Lectura posterior: cuerpos esperados,
seguridad conservada y cero cambios en las nueve tablas de negocio cotejadas.
Véase [resultado y límites](audits/H-EMPLOYEE-NUMBER-CORRECTION-001.md).

## H-FINANCIAL-MOSTRAR-OVERRIDE-001 — enmienda autorizada del corte

- MOSTRAR explícito es excepción a la ventana y al cierre automático por fecha;
  AUTO conserva ambos límites y OCULTAR sigue ocultando la regla.
- Se selecciona una regla mediante su identidad existente; no se habilitan por
  defecto otros fondos, categorías ni sindicatos.
- Los requisitos del afiliado, estado habilitado/publicado del catálogo, límites,
  tasas y motor financiero siguen siendo obligatorios. No hay override del cliente.
- La RPC administrativa conserva permiso, motivo y auditoría; invalida únicamente
  snapshots temporales, sin reescribir solicitudes ni términos históricos.
- La excepción debe funcionar en Edge y SQL; no basta con cambiar la etiqueta UI.
- Enmienda a la prohibición absoluta de MOSTRAR documentada el 2026-10-05.
  Excepción instalada y comprobada en SQL y Edge v68 el 2026-11-06.

## H-AFFILIATE-CONTROL-CHANGE-001 — publicado y verificado, 2026-10-15

- Una corrección explícita desde Admin conserva UUID/Auth/TEXT y el número anterior
  en evidencia; no es normalización automática ni asignación por email.
- Afiliados ordinarios no editan números propios ni ajenos. Backend exige permisos
  de lectura/escritura de Afiliados y el límite de módulo, incluso ante llamada directa.
- No se reescriben solicitudes, saldos, documentos ni Google. Un informe de relaciones
  no acredita que todos los sistemas externos se hayan revisado ni corregido.
- No se reasignan números reservados a otro afiliado. Duplicados históricos existentes
  no se limpian y no se agrega UNIQUE(numero_control).
- Guardar requiere revisión vigente; identidad, auditoría e informe son atómicos.
  Reintentar una confirmación conserva la misma clave idempotente.

## H-LOAN-DATED-FUND-CUTOFF-001 — contrato publicado y verificado

- Ningún fondo con fecha puede estar disponible desde `vencimiento - 1 mes
  calendario`, inclusive en America/Hermosillo, tampoco con MOSTRAR. El día se
  ajusta al último del mes anterior cuando sea necesario.
- El listado y la cotización backend aplican el límite; una sesión anterior no
  autoriza una nueva cotización de un fondo cerrado.
- «Préstamo disponible» suma sólo los máximos de opciones disponibles del perfil.
- Fondos permanentes, horizonte de apertura, cálculos y contratos históricos no
  cambian. No se reescriben fechas, reglas ni solicitudes para ocultar fondos.
- Instalado y verificado el 2026-10-05 (Hermosillo): migración 20261005000100
  y financial-legacy v62. Backend rechaza también AVAILABLE de sesiones previas.


## H-SICOF-SAVINGS-AUTHORITY-001 — instrucción permanente, 2026-10-04

El propietario ratifica: «Los valores descritos en el ahorro que se encuentran en Supabase de los ahorradores son correctos y de no serlo quien debe corregirlos es la encargada del programa no tú, estos valores tómalos como válidos».

Los lectores y cálculos de Ahorro/SICOF deben consumir los valores existentes como válidos, incluidas las aportaciones históricas registradas. No exigir de nuevo al propietario que los confirme, certifique o concilie ni invalidarlos porque falta una comparación con un importe esperado histórico. La encargada conserva la responsabilidad de corregir mediante el flujo existente; el agente no modifica valores para hacerlos coincidir con expectativas.

Esta decisión ratifica la autoridad Supabase y la aceptación previa de importes programados de H-SAVINGS-AUTO-CONTRIBUTIONS-001. Prevalece sobre cualquier interpretación anterior del agente que trate los valores existentes como dudosos. No cambia el significado de un campo, no transforma aportación en saldo ni inventa fechas, importes ausentes o rendimientos; los cálculos se derivan de las fechas y valores registrados. Se conservan identidad, permisos, reglas de participación, retiros y separación capital/rendimiento. No autoriza reescrituras financieras ni Google. No volver a solicitar esta misma decisión.


## Excepción autorizada: motivo opcional en Afiliados — 2026-09-24

H-AFFILIATES-OPTIONAL-REASON-001 sustituye únicamente la obligatoriedad/mínimo
del motivo en INV-038/090/116/117/118/168/172/195 para las siete RPC de alta,
edición, estado, archivo/restauración, documento Admin e inicio de asistencia.
Se conserva un campo de motivo (vacío si se omite), máximo 500 caracteres, todos
los permisos backend y toda la auditoría. Actor/contexto, TTL, versión, documentos
privados, identidad e historia no cambian. Otros writers no se modifican.

## Adelantos: interés simple — excepción autorizada 2026-09-23

H-LOAN-ADVANCE-INTEREST-001 sustituye, para nuevos adelantos fechados desde 2026,
la conservación del interés por un solo periodo de la H anterior. `paymentCount`
sigue en 1; interés y gasto administrativo usan el mismo número de fechas de
nómina posteriores a la solicitud y hasta el vencimiento inclusive. Interés =
round(capital × tasa del fondo × periodos, 2), sin capitalización ni redondeo
intermedio. Ejemplo: $10,000 al 6% por 6 periodos → $3,600 + $90; total $13,690.
Mismos valores en resultado y opción de plazo. Sesiones anteriores a V3 se
renuevan; solicitudes ya enviadas conservan íntegra su captura al aprobar.
2025, otros productos, elegibilidad, tasas configuradas y calendario no cambian.
Estado: aplicado, migración 20260923000200 y Edge v52; sustituye únicamente el
interés de nuevos adelantos. Los fondos faltantes requieren condiciones del propietario.

## Adelantos — contrato autorizado, candidato local no desplegado

H-LOAN-ADVANCE-ADMIN-FEE-001 exceptúa el gasto administrativo por número de
liquidaciones para fondos fechados de 2026 en adelante con un pago. Los cargos
parten de la fecha de solicitud y quedan capturados al enviarla. Aprobar, entregar
o consultar después no cambia ese importe. INV-088 conserva un único cálculo
server-side; el candidato usa sesiones de préstamo SUTI_LOAN_QUOTE_V2 y mantiene
el motor V1 para capital, interés y otros productos. Cambiar de día exige renovar
la cotización; el INSERT rechaza fechas discordantes. No hay cobros retroactivos.

## Condiciones de productos — ADR-113 — aplicado 2026-09-22

La instrucción OWNER del 2026-09-22 exceptúa INV-059 exclusivamente para configurar
tasas opcionales por artículo/perfil y enganches mínimos. No convierte compradores,
solicitudes, nómina, pagos, saldos o amortizaciones en atributos del producto.
INV-150/151/152 conservan precio, calendario y captura inmutable.

- **INV-239:** NULL en `program_catalog_items.financing_config` hereda Caja Chica;
  cero explícito es 0%, nunca ausencia. Fondo, elegibilidad, límite, gastos y
  periodicidad permanecen vigentes. Tasa significa porcentaje por periodo de descuento.
- **INV-240:** sindicato+categoría precede a reglas individuales y tasa general del
  artículo. Coincidencias individuales de tasas distintas requieren una regla de
  intersección; ninguna capa decide silenciosamente una precedencia.
- **INV-241:** el mínimo es el mayor entre requisito del artículo y precio menos
  máximo financiable. Porcentaje usa precio autorizado y centavo superior; el aporte
  puede ser mayor, siempre dejando monto financiado positivo.
- **INV-242:** cambiar condiciones invalida sesiones. La confirmación compara resultado
  y condiciones dentro de la transacción y sella su captura. Editar el artículo nunca
  cambia solicitudes confirmadas ni su proyección Google posterior.

## Copy editorial de Suti Inversión — ADR-111

- **INV-235:** la calculadora de Suti Inversión no es administrable. `RATE`, `MIN`, `MAX`,
  `STEP`, `TERMS`, la fórmula de proyección y las etiquetas del bloque de cálculo, la
  gráfica, el pie y el CTA viven en `screens-inversion.jsx`. `investment_screen_copy` no
  almacena ningún valor que la simulación consuma.
- **INV-236:** las 25 llaves editoriales son un contrato cerrado creado por migración.
  `authenticated` recibe `select,update` y nunca `insert` ni `delete`: el panel cambia
  valores, no inventa ni destruye llaves. Una llave nueva exige otra migración.
- **INV-237:** la pantalla de inversión no pinta copy de respaldo. Sin autoridad muestra
  espera o reintento; no hay texto en código, `DATA`, mock, caché ni `localStorage`.
- **INV-238:** el límite de ADR-070 sigue vigente salvo en el texto: la inversión
  operativa, saldos, contratos, elegibilidad, pagos y rendimientos reales permanecen en
  legacy protegido y esta pantalla no los lee, escribe ni sustituye.

## Web Push de solicitudes — ADR-110

- **INV-221:** Web Push sólo proyecta eventos confirmados; rollback no deja entrega. Un evento y
  dispositivo tienen una única fila de transporte, lease y máximo cinco intentos. Reintentos ambiguos
  se deduplican en el receptor por event_id; la aceptación del proveedor no equivale a lectura.
- **INV-222:** El permiso se solicita sólo por gesto explícito. Cada dispositivo pertenece a su
  usuario Auth y afiliado resuelto; impersonación nunca registra avisos de otro afiliado. RLS y
  grants impiden acceso browser a suscripciones/cola/auditoría; secretos permanecen backend.
  Revocar limpia endpoints/claves; cerrar sesión cierra primero la vinculación local y cancela
  suscripción. Error, permiso denegado o navegador incompatible conservan el uso normal de SutiApp.


## Cuenta de la solicitud — ADR-109

- **INV-220:** El detalle Admin muestra sólo la cuenta capturada en `loan_request_deposit_snapshots`,
  vinculada por solicitud y afiliado. Banco, titular, tarjeta y CLABE requieren conjuntamente
  `program_requests.read` y `bank_accounts.read` en backend. No se infiere número de cuenta,
  no se sustituye con una cuenta vigente y no se amplía el acceso directo a la tabla privada.

## Eliminación de solicitudes — ADR-108

- **INV-218:** Eliminar una solicitud requiere permiso backend, confirmación de folio/revisión,
  respaldo privado y confirmación Google antes del DELETE transaccional. Se retienen actor e historia;
  no se eliminan affiliate_documents, affiliate_files, private_assets ni objetos Storage.
- **INV-219:** La eliminación invalida exclusivamente el registro Google verificado en A:AG,
  sin desplazar filas ni modificar AH+. La marca técnica y los guards Supabase impiden recreación
  y mutaciones concurrentes. Un fallo es visible y reintentable, nunca éxito ni fallback silencioso.

## Referencias de sincronización — ADR-107

- **INV-216:** El número de fila Google nunca identifica una solicitud. Relocalizar requiere UUID/folio
  único, control/fecha/hash verificados y lease vigente de la revisión actual para confirmar en Supabase.
  Un destino confirmado ausente se conserva como error explícito; nunca se recrea ni reutiliza otra fila.
- **INV-217:** Reintentar la misma revisión libera el lease y actualiza sólo transporte. No cambia
  workflow, estado financiero, initial_row ni un estado legacy posterior. La procedencia de relocalización
  queda en auditoría privada append-only; una recuperación no borra esa historia.

## Aclaración vigente de INV-212 — formato Google, 2026-09-08

Por instrucción posterior expresa, A muestra folio SR autoritativo, J fecha nativa `dd/MM/yyyy`
con día original y aprobación Y=`Aprobado`. UUID, ISO inicial, hash, revisión y `APROBADO` interno
siguen inmutables. La corrección permite A/J verificados y Y exacto `APROBADO` → `Aprobado`;
no reinicia estados legacy posteriores. El registry conserva folio para localizar la misma identidad.
AH+ sigue excluido. H-REQUESTS-GOOGLE-REGISTER-FORMAT-001 prevalece sobre la presentación de abajo.

## Registro requerido de solicitudes — ADR-106, 2026-09-08

- **INV-212:** Toda solicitud confirmada primero en Supabase genera una entrega idempotente a
  `Historial de solicitudes`: UUID real en A, Y inicial `PENDIENTE`. Tras aprobación, Y=`APROBADO`;
  rechazo/cancelación, Y=`Rechazado`. Después de crear la fila sólo puede actualizarse Y para ese UUID.
- **INV-213:** La frontera de escritura inicial es A:AG. AH y columnas posteriores están excluidas por
  instrucción del propietario. Valores ausentes quedan vacíos; documentos usan referencias privadas
  trazables, nunca URLs públicas ni firmadas persistentes. Google no decide estados ni workflow.
- **INV-214:** La cola de entrega pertenece al backend, es durable y no concede escrituras directas al
  navegador. UUID único, lease, revisión monotónica, lock Google y lectura de confirmación impiden
  duplicados y regresiones por respuestas tardías. Un fallo Google conserva la solicitud Supabase.
- **INV-215:** Etapas, fechas y motivos provienen del snapshot/tracking/eventos persistidos. Los cambios
  de estado no sustituyen el destino explícito de una transición. Autoservicio invalida su lectura ante
  cambios reales y descarta respuestas de otra sesión o afiliado. Cotizaciones no financiadas usan la
  aprobación comercial existente; préstamos y planes de pago conservan sus writers especializados.

INV-212 a INV-215 sustituyen exclusivamente las restricciones V1 incompatibles de INV-065/068/071/072/074/079
y la exclusión del registro Google en INV-153. Las demás restricciones financieras y de datos permanecen.

- **INV-210:** La reconciliación owner-authorized `Usuarios (8).csv → Auth` sólo puede mover un `auth.users.id` existente cuando correo CSV, control destino, fila Supabase destino y control/email de la fila actualmente vinculada son todos unívocos. Conserva UUID, no usa nombre, no modifica Auth ni `historical_email_*`, toma snapshot previo y audita cada movimiento. Una excepción de resolución sólo es válida mientras batch, UUID, correo Auth confirmado, afiliado y control destino coinciden exactamente; duplicados, vacíos, archivados y no mapeables permanecen intactos. Esta excepción específica supersede INV-208 únicamente para los vínculos certificados por ADR-104 y amplía INV-207 sin debilitar su fallo cerrado para cualquier otra fila.

- **INV-209:** La exportación reservada de Afiliados presenta `Correo histórico` desde `public.affiliates.historical_email_raw` y `Correo de acceso` desde el usuario Auth exactamente enlazado por `auth_user_id`. Ninguno sustituye al otro; ausencia de vínculo produce celda vacía, el UUID no se exporta y la proyección no modifica ni reasigna identidad.
- **INV-208:** Una actualización externa del email histórico se empareja exclusivamente por `numero_control` textual unívoco. Toda fila Auth-linked, control/email ambiguo o control ausente falla cerrada; `auth_user_id` nunca cambia. El lote queda fijado por hash y conteos, snapshot antes del write, recovery protegido y verificación de que cada principal existente conserva exactamente su mismo `affiliate_id` efectivo.
- **INV-207:** Una sesión normal sólo obtiene identidad efectiva cuando existe exactamente un `affiliate` no archivado con `auth_user_id=auth.uid()`, el correo Auth está confirmado y coincide con `historical_email_normalized`, y ese correo aparece una sola vez en todo el padrón. Cualquier discrepancia o ambigüedad devuelve `NULL`, cierra/rechaza la sesión y no expone perfil, Inicio, documentos, ahorro, solicitudes ni foto; una impersonación válida ligada a sesión, permiso, actor y contexto es la única excepción.
- **INV-202:** El contrato Admin → Finanzas → Solicitudes aprobado en `c5e0647922a8fdd9e34bf0c09cfa670dc41f2527` está `PROTECTED / CLOSED CONTRACT`; una H ajena no lo modifica y toda H que lo toque declara razón, impacto, auditoría y regresión focal.
- **INV-203:** `program_requests.workflow_snapshot` y `resolve_program_request_workflow_state()` siguen siendo la única semántica de etapas para la solicitud creada; configuración futura, `financial_processing_status`, UI, mocks o cachés nunca reinterpretan su historia.
- **INV-204:** Toda acción conserva confirmación explícita, autorización backend, transición atómica, idempotencia, evento origen/destino y read-back desde la misma autoridad para Admin y afiliado. Ningún éxito se afirma sólo por estado local.
- **INV-205:** La preview Admin permanece automática y privada mediante `document-access`; imágenes, PDF y otros archivos conservan su affordance aprobado sin URL persistente, publicación, fallback ni paso manual “Preparar vista”.
- **INV-206:** La migración `20260903000140` es histórica e inmutable. Todo cambio legítimo es aditivo, conserva writers financieros especializados, snapshots y eventos existentes, aporta recovery y pasa el guard focal de ADR-100.

- **INV-199:** `Normas y Reglamentos` y `Descarga de formatos` leen exclusivamente `institutional_documents → app_assets → Supabase Storage`; las URL Google sólo existen como procedencia privada de migración y nunca como campo o fallback productivo.
- **INV-200:** Las filas fuente se reconcilian por `source_sheet + source_row_ordinal`. Las 8 filas históricas permanecen trazables, pero sólo 7 documentos únicos están publicados: 2 normas y 5 formatos; el duplicado físico comprobado `Descargas2!15/17` comparte asset y conserva deshabilitada la versión más antigua.
- **INV-201:** Una tarjeta documental con portada y PDF abre siempre `url` (PDF Supabase) antes que `imageUrl`; ambas secciones mantienen sus filtros y contrato visual sin mezclar registros.

- **INV-189:** El contrato Admin Access / Impersonation / Global Permissions aprobado en `b8c1f6c0057dabded90804ffadd5bd012fb41a1a` está `PROTECTED / CLOSED CONTRACT`; una H ajena no lo modifica y una H que lo toque declara razón, impacto, auditoría y prueba focalizada.
- **INV-190:** El email nunca es autoridad administrativa durable. Sólo resuelve una cuenta Auth confirmada y única; `auth_user_id` es la identidad persistente de toda asignación.
- **INV-191:** Frontend, menú y navegación nunca son la única barrera. Toda autorización sensible vuelve a denegarse en RLS, RPC o backend y anónimo/usuario normal permanecen sin privilegios.
- **INV-192:** `admin_roles`, `admin_role_permissions`, `admin_assignments` y `has_admin_permission()` son una sola autoridad técnica; no existe asignación, rol, permiso o bypass paralelo ni hardcode por email.
- **INV-193:** `admin_section_definitions`, `admin_section_responsibilities` y `has_section_action()` son la única autoridad de responsabilidad; una acción de sección no implica otra acción ni otra sección.
- **INV-194:** La impersonación exige `affiliates.impersonate`; ser Admin o responsable de sección no concede esa capacidad, y la capacidad de impersonar no concede acceso administrativo global.
- **INV-195:** Toda sesión de impersonación conserva sin sustitución `actor_real_auth_user_id` y `usuario_contexto_affiliate_id`, además de sesión Auth y motivo; el usuario contexto nunca se convierte en actor real.
- **INV-196:** Toda impersonación se audita, no admite anidamiento, expira en un máximo de 30 minutos y termina al salir o al revocar asignación/capacidad.
- **INV-197:** Toda asignación o revocación administrativa se audita, conserva metadata histórica y no permite revocar el Super Admin protegido ni dejar el sistema sin un principal válido.
- **INV-198:** Ningún cambio concede privilegios por inferencia, cargo, sección, email, estado UI, caché o fallback; todo escalamiento debe ser explícito, mínimo y autorizado por las autoridades protegidas.

- **INV-174:** Google Sheets + Apps Script conservan la autoridad histórica/productiva de Ahorro hasta un cutover owner posterior. `public.savings_*` es exclusivamente `SHADOW + NEW FOUNDATION`; no existe dual-read, sincronización automática, escritura Google ni fallback local.
- **INV-175:** Una importación de Ahorro requiere manifest y evidencia SHA-256 coincidentes, certificación explícita y `service_role`; el CLI es dry-run por defecto. Folios ambiguos/huérfanos mantienen `affiliate_id=NULL` y resolver identidad nunca muta historia financiera.
- **INV-176:** Capital y rendimiento son componentes distintos de `savings_transactions`, que es append-only. Saldo, total, retenido y disponible son proyecciones backend; Q legacy es sólo evidencia conciliable y nunca fuente del ledger.
- **INV-177:** Calendario esperado y movimiento real permanecen separados. JUB usa día 5; Proceso 1/3 usa días 15 y 30 o cierre de mes; la primera fecha esperada siempre es explícita. Faltante/parcial no genera deuda automática ni reconstruye historia.
- **INV-178:** `Unirme`, `Modificar monto`, `Retirar` y `Baja` sólo aparecen cuando `savings_effective_action` y el estado de inscripción los habilitan. Toda solicitud usa identidad backend e idempotencia; ocultar un control no concede ni retira autoridad.
- **INV-179:** Retiros parciales/totales no exceden el componente disponible; el extraordinario afecta únicamente capital, exige evidencia y dos aprobaciones independientes. Beneficiarios se versionan, sus porcentajes suman exactamente 100 y la historia anterior no se reescribe.
- **INV-180:** El rendimiento semestral permanece `productive_enabled=false`; guardar o acreditar rendimiento falla cerrado hasta una autorización owner que defina tasa, base, elegibilidad, exclusiones y recuperación.
- **INV-181:** Un cambio de proceso del afiliado crea `SAVINGS_PROCESS_CHANGE_REVIEW_REQUIRED` con plan vigente congelado; nunca altera retroactivamente planes, calendario ni transacciones y requiere decisión Admin auditada.
- **INV-182:** Las tablas de Ahorro fuerzan RLS y carecen de DML browser directo. Autoservicio deriva afiliado efectivo; Administración exige permisos `savings.*`; actor real y usuario contexto permanecen separados y `service_role` nunca entra al bundle.
- **INV-183:** Hasta cutover, `get_self_savings_live_readonly()` muestra como saldo total exactamente Q de la evidencia SHADOW; `NULL` permanece no reportado. Q nunca se sustituye por cero, una suma AA:DO, una conciliación ni el ledger candidato.
- **INV-184:** La vista live read-only proyecta AA:DO con valor y `FORMULA|MANUAL|EMPTY`, y DP:DW como capital/rendimiento histórico directo. No calcula, acredita ni materializa rendimiento/transacciones; todo valor conserva `GOOGLE_LEGACY_AUTHORITY / SHADOW_MIRROR`.
- **INV-185:** El lector de Ahorro es autenticado, deriva afiliado efectivo y no acepta UUID/folio objetivo. Anónimo y cruce de usuario son denegados; acciones sin disponibilidad backend permanecen deshabilitadas y ningún estado visual crea autoridad de escritura.
- **INV-186:** Confirmar Suti Préstamo acepta una cuenta de Depósito sólo con Banco + (Tarjeta válida OR CLABE válida); si ambos instrumentos existen, ambos deben ser válidos. UI, writer final y constraint del snapshot mantienen exactamente el mismo contrato y nunca completan el instrumento ausente.
- **INV-187:** `loanSessionConfirm` crea solicitud, documentos, snapshot financiero, snapshot de depósito y workflow atómicamente. `(affiliate_id,idempotency_key)` hace idempotentes doble clic, reintento y refresh; un error real crea cero filas parciales y conserva código público controlado más correlation ID sin detalle SQL.
- **INV-188:** Todo deploy de Pages comprueba antes el contrato vivo `SUTI_REQUEST_SUBMISSION_V2` y después el repository/success publicado. El guard usa sólo configuración pública; falta, deriva o exposición del writer bloquea el despliegue y nunca se sustituye con mock, caché o fallback.

- **INV-173:** Toda modificación de `AssetRepository`, `DocumentWorkflowRepository`, `app_assets`, `private_assets`, Storage/RLS, signed URLs, bundle, service worker o viewer compartido exige la matriz global protegida de imágenes contra build local y GitHub Pages. La matriz usa assets legítimos, separa autoridades públicas/privadas/documentales/perfil/catálogos/estáticos/legacy y prueba render, preview, fullscreen, PDF, galería, refresh y perfil fresco sin service worker; una superficie previamente certificada que no pasa bloquea el `PASS` y nunca autoriza reupload, cambio manual de path, reemplazo documental ni fallback.

- **INV-167:** `public.affiliates` conserva una sola fila y el mismo `id`/`numero_control` durante archivo y restauración. `is_archived` es un estado reversible distinto de `affiliate_status_raw`; nunca autoriza mover la fila, crear una tabla “Eliminados” ni borrar Auth, documentos, solicitudes, ahorro o historia.
- **INV-168:** Archivar o restaurar exige `affiliates.write`, motivo, actor Auth, versión optimista y evento append-only `ARCHIVE|RESTORE`. Ningún estado laboral, baja, ausencia de Auth, expediente incompleto, duplicado o identidad ambigua archiva automáticamente.
- **INV-169:** Un afiliado archivado no resuelve `get_effective_affiliate_id`, no puede ser impersonado ni insertar una nueva `program_request`. Todo autoservicio dependiente de la identidad efectiva falla cerrado en backend; los historiales administrativos permanecen legibles bajo su permiso propio.
- **INV-170:** El padrón Admin normal excluye archivados y “Eliminados” es únicamente una proyección filtrada del mismo maestro. Una coincidencia de identidad archivada se clasifica `ARCHIVED_MATCH`, bloquea el alta y dirige a restauración; nunca se fusiona por nombre, email o teléfono.
- **INV-171:** El Expediente Digital Admin reutiliza `affiliate_documents`, `document_types`, `private_assets/private-assets` y `document-access`. Listar no expone URL ni path; thumbnail/visor obtienen firma temporal, y un afiliado archivado no adquiere acceso self-service por conservar su expediente.
- **INV-172:** Una carga o reemplazo documental Admin respeta `file_upload_allowed`, MIME, tamaño, owner, hash, permiso y motivo. La versión anterior permanece; la nueva usa `replaces_document_id` y auditoría `ADMIN_REPLACEMENT_UPLOAD`, sin overwrite ni DELETE de un `VERIFIED`.

- **INV-159:** Todo consumidor de autoservicio documental usa `UnifiedDocumentPhase`/`DocumentRequirementList` y resuelve cámara/archivo exclusivamente desde `document_types.camera_allowed`, `file_upload_allowed` y MIME admitidos; no existen uploaders por préstamo o membresía.
- **INV-160:** Reemplazar nunca elimina primero el documento vigente. La versión nueva se registra por el writer canónico con `replaces_document_id`; si selección, preparación, Storage o RPC fallan, la UI conserva la fila y miniatura anteriores.
- **INV-161:** Todo fullscreen de imagen usa `position: fixed`, la capa `MEDIA_VIEWER_LAYER`, safe areas superiores/laterales, cierre accesible de al menos 44 px, Escape, focus return y scroll lock reversible. Tap fuera cierra por igualdad `target/currentTarget`; una interacción iniciada sobre imagen o un gesto no cierra accidentalmente.
- **INV-162:** Una miniatura/documento privado obtiene una firma temporal nueva al abrir mediante `document-access`; no abre URL cruda, pestaña externa, JSON ni `InvalidJWT`. Autoservicio, Admin y cross-user conservan los contratos backend separados de ADR-077.
- **INV-163:** El contrato de guardado de `program_catalog_items` distingue creación/crecimiento de preservación histórica. Un valor ya persistido fuera del contrato actual puede conservarse exactamente o corregirse; una alta o edición nunca puede introducir ni agravar ese estado.
- **INV-164:** El límite ordinario es ocho imágenes. Una fila histórica con nueve admite 9→9, reordenar/reemplazar sin crecer y 9→8; después de reducir a ocho no puede volver a nueve. Altas y filas con ocho rechazan 8→9, y nueve rechaza 9→10.
- **INV-165:** Toda denegación del writer usa un código específico para campo, modalidad, precio, orden, imagen, asset, programa o permiso. La UI traduce el código sin convertir el mensaje genérico en diagnóstico ni autorización.
- **INV-166:** La recuperación del contrato restaura definiciones y constraint exactos sólo si catálogo/assets conservan hash y conteo originales y no existe auditoría Admin posterior. Después de actividad legítima falla cerrada y no se ejecuta recovery real.

- **INV-138:** Notificaciones y badge consumen exclusivamente la proyección self-only de cotizaciones reales `program_requests` en estado `submitted|in_review|approved`. `DATA.notifs`, mocks, JSON y browser storage no son fuente, copia ni fallback; estados terminales no se presentan falsamente como “en proceso”.
- **INV-139:** Sólo una cotización propia `approved` con `seen_at IS NULL` cuenta como no leída. `mark_marketplace_quote_seen` deriva el afiliado efectivo, es idempotente y persiste el acuse; una respuesta real posterior restablece `seen_at=NULL`. Anónimo y cross-user quedan denegados.
- **INV-140:** Un dominio sin contrato real de evento y visto durable no emite notificaciones. Carga, error backend con reintento y vacío son estados visibles de pantalla y nunca avisos sintéticos.

- **INV-134:** `affiliate_bank_accounts.account_number`, `card_number` y `clabe` son datos distintos. Una cuenta elegible para Depósito exige Banco + (Tarjeta normalizada de 16 dígitos OR CLABE de 18 dígitos con checksum); si ambas se proporcionan, ambas validan. El titular se deriva server-side al guardar y elegir la cuenta no altera `is_primary`.
- **INV-135:** `affiliates.notification_phone` es el celular actual mutable y auditado de 10 dígitos. `phone_raw` permanece histórico/importado, sólo puede sugerirse explícitamente y nunca es sobrescrito ni usado como segunda autoridad productiva.
- **INV-136:** Toda solicitud de préstamo congela atómicamente su celular de depósito en `loan_request_deposit_snapshots`, privado, sin grants browser e inmutable. Si eligió una cuenta completa congela también sus datos; si no, las cinco columnas bancarias permanecen coherentemente `NULL`. El snapshot de envío y la auditoría contienen sólo presencia, máscaras/últimos cuatro o `NULL`; una cuenta proporcionada ajena, incompleta o cambiada se rechaza sin alta parcial.
- **INV-137:** La lectura bancaria de Depósito siempre deriva el afiliado efectivo server-side. Un permiso administrativo global nunca amplía el autoservicio ni permite listar o seleccionar cuentas de otro afiliado; Administración conserva su contrato separado.

- **INV-116:** `public.affiliates` es el único maestro del padrón. Una alta Admin usa la misma tabla con `record_origin=ADMIN_AFFILIATES`, `source_row_ordinal=NULL` y `source_file_hash=NULL`; nunca inventa coordenadas históricas, una tabla paralela, un mock, `DATA` o browser storage.
- **INV-117:** Alta, edición y cambio de estado de afiliado exigen permiso backend, motivo, validación, versión optimista y auditoría durable. No existe DELETE productivo; una baja conserva documentos, solicitudes, cuenta Auth, historial y `numero_control`.
- **INV-118:** La cuenta Supabase Auth y el afiliado administrativo son autoridades separadas. Cambiar el padrón no crea, vincula, revoca ni elimina Auth; la asistencia conserva actor real, afiliado contexto, motivo y TTL mediante el mecanismo existente.
- **INV-119:** La exportación de afiliados es una proyección temporal XLSX allowlisted y auditada detrás de `data_exports.read`; el archivo nunca es autoridad, fallback, backup automático ni fuente de reimportación y no se persiste en Storage.
- **INV-120:** Una solicitud pendiente, en revisión o ya cotizada no bloquea otra intención del mismo afiliado para el mismo programa/producto ni para otro. Una `idempotency_key` repetida deduplica exclusivamente el mismo envío; una intención nueva usa otra clave. La revisión documental pendiente no es un candado global. Ahorro Voluntario y Portafolio de Inversión permanecen fuera de esta habilitación y no reciben writer nuevo.
- **INV-121:** Todo flujo productivo que crea una solicitud muestra después del éxito una confirmación de pantalla completa con folio, seguimiento, acceso a Historial, regreso a Inicio y celebración no bloqueante; el resumen sólo proyecta el resultado creado y nunca sustituye, recalcula ni modifica la autoridad. Ahorro Voluntario y Portafolio de Inversión quedan fuera mientras no creen solicitudes productivas.
- **INV-122:** Un requisito documental sólo está cubierto cuando la versión más reciente del tipo tiene estado aceptable y su `private_asset` corresponde a un objeto existente en `private-assets`. Una URL firmada es temporal y se genera de nuevo al abrir; nunca es disponibilidad, autoridad ni dato persistente. Reemplazar conserva la fila `VERIFIED` anterior inmutable y crea una nueva versión enlazada `PENDING_REVIEW`.
- **INV-123:** `program_requests.notes` conserva exclusivamente la nota original del solicitante. Todo comentario o decisión administrativa financiera se agrega de forma inmutable e idempotente a `program_request_admin_events`; rechazo y cancelación requieren motivo, y una solicitud aprobada no puede cancelarse ni regresar a revisión.
- **INV-124:** `request_documents` es la única evidencia de los documentos enviados con una solicitud. El expediente vigente en `affiliate_documents` puede consultarse por separado, pero nunca reconstruye, rellena ni se presenta como el conjunto histórico enviado cuando no existe vínculo.
- **INV-125:** Todo listado documental de autoservicio deriva el afiliado efectivo en backend y devuelve exclusivamente filas cuyo `affiliate_id` coincide; `documents.read`, un UUID del cliente o una condición Admin nunca amplían ese contexto. La administración usa un contrato distinto con objetivo explícito y permiso backend.
- **INV-126:** Un listado de expediente devuelve cero URLs firmadas y cero rutas Storage. La vista previa autoriza y firma exactamente un documento por intención mediante Edge, TTL de 300 segundos, bucket privado y fallo cerrado; una URL caducada o ausente nunca se reutiliza ni acredita disponibilidad.
- **INV-127:** Cada lectura de metadatos y cada firma documental exitosa registra actor Auth real, afiliado efectivo, afiliado objetivo, propósito, modo, documento cuando aplica, sesión de impersonación y fecha. La bitácora no guarda URL, token ni ruta Storage, y la impersonación jamás sustituye al actor real.
- **INV-128:** `document_types` y `program_document_requirements` son las únicas autoridades productivas de catálogo y requisitos. Ninguna pantalla mantiene una lista paralela; todo contexto válido se resuelve server-side por `scope_type + scope_key`.
- **INV-129:** La precedencia documental es `base heredada + adiciones propias - exclusiones propias`. Sólo se aplica sobre una relación empresarial demostrada (`COMPANY → PRODUCT`); restaurar herencia elimina el override, nunca duplica la regla base. `SERVICE` falla cerrado mientras no exista una entidad productiva autorizada.
- **INV-130:** Toda nueva `program_request` resuelve exactamente un workflow habilitado y congela en la misma alta `workflow_id`, `workflow_version` y `workflow_snapshot`. Cero o más de una coincidencia, etapa inicial inexistente o mapeo de estado inválido fallan de forma controlada y no crean una solicitud parcial.
- **INV-131:** El `workflow_snapshot` de una solicitud es inmutable y conserva orden, textos, responsable, SLA y mapeo canónico originales. Editar, reordenar, retirar o reactivar etapas en Admin afecta sólo solicitudes futuras; ninguna solicitud histórica se reinterpreta con la configuración vigente.
- **INV-132:** Éxito, Mi Historial y los detalles Admin consumen exclusivamente `resolve_program_request_workflow_state()` o su proyección RPC autorizada. No existen arrays productivos de etapas, `DATA.solicitudes`, mock, JSON, localStorage o fallback silencioso; una proyección no disponible muestra un estado controlado.
- **INV-133:** El tracking real se valida contra el snapshot de la solicitud, conserva fechas ISO y nunca permite etapas ajenas. La definición se retira lógicamente; borrar físicamente workflows o etapas queda prohibido, y el reordenamiento es atómico.
- **INV-130:** Cada nueva `program_request` captura una sola vez su `document_requirements_snapshot` y éste es inmutable. Una solicitud histórica con snapshot `NULL` no se rellena ni se reinterpreta usando requisitos actuales.
- **INV-131:** Crear, modificar, activar o desactivar tipos/requisitos exige `documents.write`, RPC backend, razón y auditoría before/after. El navegador no tiene escrituras directas y un tipo referenciado se desactiva; no se elimina físicamente.
- **INV-132:** El origen de carga `CAMERA|FILE` se valida en backend contra las capacidades del tipo. La sobrecarga anterior sin origen no es ejecutable; ambos caminos terminan en `private-assets`, generan una versión nueva y nunca convierten una captura/base64/localStorage en autoridad.

- **INV-069:** La foto de perfil runtime se resuelve exclusivamente por `affiliate.id → affiliate_files(profile_photo, Photo/DK, is_current_profile_photo=true) → private_assets/private-assets`; la URL firmada y su caché en memoria son derivados, se aíslan por principal y nunca se sustituyen con Glide, `DATA`, mock o almacenamiento del navegador. H-PROFILE-PHOTO-EDIT-001 conserva versiones anteriores y documentos; el writer self-only audita el cambio, serializa por afiliado y no acepta un destinatario desde el cliente.
- **INV-070:** Al cambiar o cerrar sesión, la proyección y caché de foto se invalidan antes de mostrar otro afiliado; un usuario normal no puede consultar ni firmar la foto privada de otro, mientras Admin requiere permiso backend `assets.read`.

- **INV-001:** `numero_control` es el identificador de negocio histórico del afiliado.
- **INV-002:** Eliminar un dato de la autoridad no puede hacerlo reaparecer desde mock, `DATA`, JSON, caché o `localStorage`.
- **INV-003:** Un dominio productivo no puede tener dos autoridades de escritura.
- **INV-004:** Mocks y fixtures no son fuentes productivas.
- **INV-005:** Un usuario puede existir sin cuenta Auth.
- **INV-006:** Email no es la identidad histórica del afiliado.
- **INV-007:** Ahorro permanece legacy protegido hasta decisión explícita.
- **INV-008:** Préstamos permanece legacy protegido hasta decisión explícita.
- **INV-009:** La futura impersonación conserva la identidad real del administrador separando `actor_real` y `usuario_contexto`.
- **INV-010:** Los datos históricos no se eliminan ni alteran automáticamente para solucionar inconsistencias.
- **INV-011:** Toda autoridad tiene lectores y escritores identificables.
- **INV-012:** Cuando una autoridad falla, la aplicación no la sustituye silenciosamente con otra fuente.
- **INV-013:** Autenticación, autorización y elevación de roles no dependen exclusivamente de estado controlado por el navegador.
- **INV-014:** Una caché offline o local declara invalidación y no puede resucitar datos borrados.
- **INV-015:** El código fuente `.jsx` y el `bundle.js` ejecutable deben corresponder en toda entrega funcional.
- **INV-016:** Los datos financieros mostrados como mock, semilla o cálculo no se presentan como autoridad productiva.
- **INV-017:** `numero_control` se conserva exactamente como `TEXT / STRING`; no se convierte, normaliza ni corrige automáticamente, y no se presume único mientras las anomalías históricas sigan abiertas.
- **INV-018:** El contenido institucional migrado en H-007 se lee solo desde sus tablas Supabase; una falla no habilita `DATA`, mocks, stores locales, JSON ni Google como fallback productivo.
- **INV-019:** `public.institutional_programs` contiene únicamente información institucional; columnas de inversión, rendimiento, saldos o cálculos financieros permanecen fuera y Google legacy conserva su autoridad.
- **INV-020:** Ninguna tabla catalogal genérica puede mezclar segmentación, configuración, Marketplace, programas, finanzas o helpers Glide; cada subdominio demuestra autoridad, escritor y consumidor antes de migrarse.
- **INV-021:** Cargo sindical, categoría laboral, cargo operativo de Glide y rol/permiso técnico son conceptos distintos y no se convierten entre sí por coincidencia de nombre.
- **INV-022:** Todo asset migrado se resuelve por `app_assets` + Storage; `source_url` es solo procedencia y nunca fallback productivo.
- **INV-023:** `category_raw` y `company_raw` preservan texto histórico sin crear, validar ni sustituir una autoridad de catálogo.
- **INV-024:** Los iconos técnicos accesibles de la UI permanecen en código; Storage administra contenido/branding, no obliga a rasterizar el sistema de iconos.
- **INV-025:** El directorio público de empresas/convenios se lee sólo desde `public.companies` + `public.company_assets`; una falla no habilita `DATA`, `localStorage`, stores empresariales, Google ni URLs Glide como fallback.
- **INV-026:** Una imagen histórica etiquetada sólo como `Imagen` no se promueve a logo, y ningún texto compuesto se parsea automáticamente como empresa legal, descuento, categoría o regla de beneficio.
- **INV-027:** Branding e instalación se leen únicamente desde `app_settings` y sus relaciones con `app_assets`/Storage; una falla no habilita `localStorage`, `image-slot`, `.image-slots.state.json`, hardcode o sello embebido como fallback.
- **INV-028:** Las pantallas de instalación conservan posiciones explícitas 1, 2 y 3; ausencia significa `NULL`/no configurada y nunca autoriza inventar un asset o inferir orden por nombre de archivo.
- **INV-029:** Favicon, Apple Touch y PWA pueden existir como archivos estáticos requeridos por el navegador, pero son copias derivadas verificables de los assets Supabase y no una segunda autoridad de escritura.
- **INV-030:** La administración técnica se autoriza exclusivamente por `auth.uid()` y una asignación backend habilitada; `cargo`, sindicato, puesto, `numero_control`, viewer, UI y estado local no elevan privilegios.
- **INV-031:** Un principal puede ser afiliado, administrador o ambos sin duplicar su identidad Auth; la ausencia de fila `affiliate` no invalida por sí sola una asignación administrativa válida.
- **INV-032:** Toda escritura administrativa de contenido visual se valida por grants/RLS y deja auditoría durable del actor Auth, recurso, acción, destino, tiempo y resultado exitoso; la UI nunca sustituye esa frontera.
- **INV-033:** Una fila creada desde Admin usa `record_origin=ADMIN_H009` y no inventa `source_sheet`, `source_row_ordinal` ni `source_snapshot_hash`; las filas `HISTORICAL_IMPORT` conservan sus coordenadas inmutables.
- **INV-034:** Desactivar contenido visual o empresarial lo oculta de lectores públicos sin borrarlo de la autoridad; un admin autorizado puede leerlo para reactivarlo y ningún repositorio público lo resucita desde otra fuente.
- **INV-035:** Un archivo de Storage administrado tiene registro `app_assets`; un upload fallido elimina su objeto nuevo y un reemplazo de branding elimina el objeto anterior solo después de demostrar cero referencias.
- **INV-036:** Sustituir una fuente de datos no autoriza rediseñar una pantalla Claude Design; estructura, controles, navegación, interacciones, motion y estados permanecen, y cualquier dato aún no disponible usa `LOADING`, `EMPTY`, `PENDING` o `DISABLED` sin reactivar una autoridad alternativa.
- **INV-037:** La activación autoservicio solo vincula un principal Auth con email verificado a exactamente un afiliado `eligible` cuyo email histórico normalizado coincide; nunca usa `numero_control`, inventa email ni altera el email histórico.
- **INV-207:** Activación y recuperación nunca convierten un error de Supabase, SMTP, proveedor o rate limit en éxito visible. La activación termina sólo tras password definido, claim y relectura exacta de `affiliates.auth_user_id`; email ambiguo falla cerrado.
- **INV-038:** La impersonación conserva `actor_real_auth_user_id`, registra `usuario_contexto_affiliate_id` y motivo, dura como máximo 30 minutos, no se anida y no sustituye credenciales, Auth, permisos, históricos ni identidad principal.
- **INV-039:** Noticias inicia sin registros productivos; una fila borrada de `news_articles` no reaparece desde `DATA.noticias`, `adminStore`, browser storage o código.
- **INV-040:** Los 32 recursos educativos históricos conservan payload, hoja, ordinal y hash, permanecen despublicados hasta revisión administrativa y sus imágenes runtime resuelven solo por `app_assets` + Storage.
- **INV-041:** Menús, rutas, bottom navigation, estructura de formularios y copy técnico Claude permanecen en código; ninguna tabla genérica reconstruye pantallas o navegación.
- **INV-042:** Categorías, productos, galerías, promociones, favoritos, cotizaciones y solicitudes Marketplace se leen y escriben únicamente mediante sus autoridades Supabase; `DATA`, mocks, JSON y almacenamiento del navegador no son fallback.
- **INV-043:** Un miembro empresarial solo administra el `company_id` asignado en `marketplace_company_memberships`; una membresía técnica no crea Auth, plan comercial, empresa ni permiso sobre otro tenant.
- **INV-044:** Una solicitud Marketplace conserva afiliado, actor real, producto y empresa destino validados en backend; nunca se convierte en crédito, préstamo, ahorro, amortización o movimiento financiero.
- **INV-045:** El catálogo de membresías se lee únicamente desde `membership_offerings` y Storage; sus seis coordenadas/procedencias históricas no pueden alterarse ni borrarse desde Admin, y una fila administrativa nunca inventa hoja, ordinal, Row ID o hash.
- **INV-046:** “Programas” no es una tabla genérica: comercio pertenece a Phase 3, contenido institucional a Phase 2, navegación Claude permanece en código y cualquier programa con nómina, tasas, fondos, fórmulas o amortización conserva su frontera legacy protegida.
- **INV-047:** Mi Historial y Tracking no mezclan operaciones comerciales Supabase con `DATA.solicitudes`, `financeStore`, `flowStore` o historiales Google financieros; ausencia de adaptador legacy se muestra como pendiente, nunca como mock.
- **INV-048:** Toda columna histórica con archivos identificables conserva su nombre/semántica, coordenada, procedencia y relación explícita; una deduplicación física nunca elimina relaciones lógicas.
- **INV-049:** Supabase Storage es la única autoridad física runtime de assets migrados; una URL Glide puede persistir solo como provenance administrativa y nunca como fallback.
- **INV-050:** INE, talones, comprobantes, credenciales y documentos personales usan Storage privado y autorización backend/RLS; nunca `PUBLIC_READ` ni URL pública permanente.
- **INV-051:** Un archivo de `Usuarios SUTIAPP.xlsx` se relaciona únicamente con `affiliate.id` tras resolver exactamente el `numero_control` TEXT raw; nombre aproximado y email están prohibidos como join.
- **INV-052:** Toda descarga histórica valida respuesta HTTP, firma/MIME real, SHA-256 y tamaño; HTML o errores disfrazados se rechazan sin crear relación READY.
- **INV-053:** `HISTORICAL_ASSET_RECOVERY_PENDING = 3` conserva exactamente `Íconos!B2:B4` como no recuperados; no se inventan, sustituyen ni convierten sus URLs históricas en runtime fallback.
- **INV-054:** Las URLs históricas fallidas permanecen en checkpoint y no se reintentan durante ejecución normal; solo una invocación administrativa explícita con `--retry-failed` puede reabrir su recuperación.
- **INV-055:** Google Sheets + Apps Script son la autoridad operacional de todo resultado financiero durante Phase 7; Supabase no replica ni sustituye esa autoridad.
- **INV-056:** El navegador nunca envía ni elige `numero_control` para consultar finanzas; backend deriva `auth.uid() → affiliate efectivo → numero_control` y limita la respuesta a ese contexto.
- **INV-057:** Tasas, periodicidad, plazos, elegibilidad, amortización, saldo, pago, descuento y total se muestran solo si provienen del contrato Google legacy; ausencia o error produce estado controlado, nunca cálculo o fallback local.
- **INV-058:** Phase 7 es read-only: ninguna nueva escritura financiera se habilita sin evidencia del writer y trigger actuales, autorización, conciliación y prevención de doble escritura.
- **INV-059:** `program_catalog_items` contiene únicamente filas maestras catalogales; solicitudes, compradores, nómina, tasas, plazos, enganches, pagos y amortizaciones no se convierten en atributos operativos Supabase.
- **INV-060:** Un asset catalogal evacuado se enlaza por hoja, fila, columna y hash al objeto existente; H-DATA-CUTOVER-001 no descarga ni crea una segunda copia física.
- **INV-061:** `source_payload` preserva todos los campos históricos pero no tiene grant de navegador; el runtime proyecta solo campos catalogales explícitos y precio de contado cuando existe.
- **INV-062:** Los grupos y rutas de Finanzas Claude son estructura en código; productos provienen solo de `ProgramCatalogRepository`, y una falla Supabase conserva la sección con error/reintento sin `DATA`, mock, JSON, localStorage o Glide fallback.
- **INV-063:** Toda solicitud inicial posterior al corte se crea exclusivamente en `program_requests`; las tablas anteriores conservan el histórico previo y no reciben nuevos inserts, aunque un trámite anterior puede completar su workflow ya iniciado.
- **INV-064:** El backend deriva `affiliate_id` y `numero_control` desde el afiliado efectivo autenticado, conserva `actor_real_auth_user_id` y nunca acepta del navegador un `numero_control` o `affiliate_id` alternativo.
- **INV-065:** Registrar o consultar una intención no escribe Google ni calcula o modifica tasas, saldos, préstamos, amortizaciones, pagos o descuentos. Solo una aprobación administrativa backend explícita puede iniciar el export autorizado.
- **INV-066:** Repetir una misma operación de envío con igual clave idempotente devuelve el mismo trámite; doble click no crea dos filas.
- **INV-067:** `SutiApp Financial Handoff` es únicamente un registro técnico identificado por `program_request_id`; puede registrar aprobación/export, fila legacy, timestamp y error, pero no es autoridad de la solicitud ni de saldos, tasas, préstamos, pagos, amortizaciones o conciliaciones.
- **INV-068:** El export se autentica server-to-server, exige Admin autorizado, usa `LockService` e idempotencia por UUID y no marca `handed_off`/exportado hasta confirmar la escritura real en `Historial de solicitudes`.
- **INV-071:** `SutiApp Final` es read-only excepto por `APPEND ONE NEW ROW AFTER ADMIN APPROVAL` en `Historial de solicitudes`; se prohíbe editar históricos, insertar columnas, cambiar encabezados/fórmulas, borrar, reordenar o tocar otra hoja.
- **INV-072:** D Proceso, M afiliación, Y estado inicial, documentos obligatorios y semántica de plazo son campos fail-closed: si su valor no está demostrado, el writer no se activa ni escribe una fila parcial.
- **INV-073:** Fallo, timeout o retry de Google conserva `program_requests`; doble clic, refresh y concurrencia no pueden producir una segunda fila para el mismo `program_request_id`.
- **INV-074:** La responsabilidad automática termina después de confirmar el append. Amortización, Apps Script financiero posterior, estados, pagos, saldos y conciliación continúan manuales y fuera de alcance.
- **INV-079:** La aprobación congela una fila Google A:AL y su SHA-256 dentro del snapshot inmutable; export y retry usan exclusivamente esa fila, nunca vuelven a completar datos desde perfil mutable.
- **INV-080:** El registry reserva UUID/hash/fila como `processing` antes del append y pasa a `processed` solo tras read-back exacto; un timeout en cualquiera de esos puntos recupera la misma fila o falla cerrado.
- **INV-081:** Los documentos Google se representan solo mediante referencias privadas trazables `private_asset_id + SHA-256`; nunca URL pública permanente, `source_url` histórico o bucket relajado. Proceso que requiere aval sin T:W autoritativos es rechazado.
- **INV-075:** Tras la semilla inicial exacta por hash, `public.affiliates` es la única autoridad productiva actual de sindicato, categoría, tipo y estatus laborales usados para elegibilidad; el Excel queda sólo como procedencia y nunca como sincronización o fallback.
- **INV-076:** Los atributos financieros del expediente son mutables sólo mediante permiso backend `affiliates.write`, RPC, versión optimista y auditoría por campo; sindicato, categoría, puesto o estatus nunca conceden roles o permisos.
- **INV-077:** Fondo, tasa, plazo máximo, monto máximo y resultado financiero no son identidad del afiliado: se derivan de su perfil actual más el batch autoritativo Supabase de `financial_programs`/`financial_funds`/`financial_rules`. Google `Criterios de fondos` queda sólo como procedencia histórica.
- **INV-078:** Toda solicitud financiera conserva un snapshot inmutable del perfil al solicitar y un contrato financiero completo al aprobar; editar después al afiliado no reescribe solicitudes históricas y ninguna aprobación financiera puede existir sin snapshot confirmado server-side.
- **INV-082:** Home y Admin Tu Sindicato consumen un único registro estructural en código de exactamente nueve experiencias; ese registro sólo decide rutas y editores, mientras cada contenido conserva su tabla/repository autoritativo y ningún asset `union_*` puede persistirse como `image-slot`, `dataUrl`, `localStorage` o archivo lateral.
- **INV-083:** `affiliate_payroll_declarations` contiene sólo importes quincenales declarados por el afiliado; no es talón oficial, payroll operativo ni autoridad de elegibilidad, aprobación, descuento real, export, saldo, amortización o conciliación.
- **INV-084:** El impacto de nómina se deriva server-side usando el `paymentPerPeriod` ya resuelto por Google y la declaración Supabase vigente. El navegador no calcula pago, neto, remanente, porcentajes ni suficiencia y nunca usa `DATA`, `nominaStore`, `localStorage` o mock como fallback.
- **INV-085:** El umbral 30% es exclusivamente informativo y visual. Superarlo o quedar debajo no puede alterar solicitudes, permisos, estados, decisiones administrativas ni escrituras Google.
- **INV-086 (supersedido por ADR-051):** El afiliado Auth vinculado puede declarar su nómina; además, cualquier administrador activo puede hacerlo para el afiliado contexto únicamente dentro de una impersonación backend válida. Toda mutación conserva actor real, contexto, sesión, motivo, versión y auditoría.
- **INV-087:** Supabase `loan_term_policy` es autoridad exclusiva de las sugerencias 6/12/18/24 y del mínimo personalizado de 1 pago; Google conserva el máximo de pagos por fondo. Las sugerencias son atajos de UI, no un filtro de elegibilidad: un fondo es seleccionable cuando su máximo Google alcanza el mínimo personalizado y una cotización válida puede devolver `termOptions: []` junto con un rango personalizado no vacío.
- **INV-088:** Interés, gasto administrativo, total y pago se calculan exclusivamente en el resolver server-side certificado `SUTI_LOAN_QUOTE_V1` sobre reglas Supabase vigentes. Edge lo usa en apertura/confirmación y la RPC autenticada en interacción sobre el snapshot personalizado vigente. El frontend no reconstruye valores, no aporta tasa/máximo/elegibilidad y no usa fallback.
- **INV-089:** Una solicitud asistida conserva actor real, afiliado contexto, sesión y motivo; la UI no decide autorización.
- **INV-090:** Sólo un administrador cuyo rol habilitado contiene el permiso explícito `affiliates.impersonate` puede iniciar asistencia. La sesión queda ligada al `session_id` Auth del actor, conserva motivo, actor real y afiliado contexto, dura como máximo 30 minutos, no admite anidamiento y se cierra al revocar la asignación o el permiso. Esta regla supersede la concesión amplia de ADR-051 sin modificar autoridades ni cálculos financieros.
- **INV-091:** `financial_rules.visibility_mode` es la única autoridad productiva del modo `AUTO|MOSTRAR|OCULTAR`. El valor importado desde `Criterios de fondos!P` conserva procedencia; M no participa y Google no recibe escrituras de visibilidad.
- **INV-092:** Elegibilidad por categoría y sindicato se aplica antes de cualquier modo. `MOSTRAR` nunca habilita un criterio para un perfil no elegible y `OCULTAR` nunca cambia reglas financieras.
- **INV-093:** `AUTO` usa fecha de negocio `America/Hermosillo` y una ventana que termina el último día del cuarto mes calendario incluido; no usa `today + 120 días`. Los criterios sin fecha son permanentes.
- **INV-094:** El único writer productivo de visibilidad es Admin Auth → permiso `financial_criteria.visibility.write` → RPC Supabase auditada. Exige identidad de criterio, motivo, validación backend e invalida snapshots vigentes; ante cualquier fallo no escribe ni usa fallback.
- **INV-095:** Ningún secreto, `service_role`, cálculo financiero o writer financiero aparece en el navegador. Google Sheets, OAuth y Apps Script no participan en el runtime de criterios; cualquier fallo Supabase es visible y cerrado.
- **INV-096:** `home.header.collapsed` se consume exclusivamente por su clave declarativa. Su precedencia autorizada es override Admin `app_assets`/Storage → slot de usuario → default local versionado → icono; la proyección del override vive sólo en memoria, notifica por suscripción y bloquea cualquier override homónimo de `localStorage`. Esta excepción explícita de ADR-054 supersede INV-027 únicamente para la foto del header colapsado.
- **INV-097:** Una fila documental `VERIFIED` es inmutable: el afiliado no puede sobrescribirla, degradarla ni eliminarla; rechazo, observación y solicitud de recarga sobre esa fila son acciones backend auditadas de un administrador con `documents.write`. Cuando el flujo autoriza corregir o actualizar el expediente, la nueva carga se registra como otra versión enlazada y la fila `VERIFIED` anterior permanece intacta conforme a ADR-075 e INV-122.
- **INV-098:** `request_documents` fija relación, hash, estado y asset de la evidencia al enviar la solicitud; cambios posteriores del expediente no reescriben el snapshot.
- **INV-099:** Una solicitud de préstamo o membresía no se finaliza sin versión de términos publicada y todos sus requisitos obligatorios satisfechos; no existe fallback legal ni documental.
- **INV-100:** Los datos bancarios son visibles/escribibles sólo por su afiliado efectivo; Admin requiere `bank_accounts.read`, Anonymous queda denegado y toda mutación del afiliado usa RPC auditada.
- **INV-101:** Un seed bancario histórico sólo relaciona `numero_control` exacto y único, conserva por campo valores demostrables, nunca reconstruye dígitos ni sobrescribe datos actuales y conserva procedencia inmutable. Excel nunca es runtime.
- **INV-102:** Una cuenta histórica incompleta no puede ser principal. Para quedar `COMPLETE`, el afiliado captura titular, banco y cuenta válida; CLABE es TEXT opcional de 18 dígitos y jamás acepta notación científica.
- **INV-101:** El QR no contiene PII, usa un token renovable no permanente, persiste sólo su hash y limita destino/vigencia mediante constraints y política administrativa global.
- **INV-102:** Catálogo documental y requisitos se ordenan en backend; drag-and-drop y campo numérico accesible escriben el mismo `sort_order`, nunca dos autoridades.
- **INV-103:** El afiliado efectivo sólo puede leer relaciones, activos privados y objetos Storage de su `CURRENT_DOCUMENT`; toda versión histórica, legacy, no clasificada o técnica queda fuera de su RLS y sólo Administración con `assets.read` puede auditarla.
- **INV-104:** Ocultar o detectar el mismo hash nunca autoriza borrar. Toda eliminación física exige cero referencias DB, históricas, solicitudes, expediente, Admin, frontend/PWA y objetos compartidos, además de backup y recovery manifest verificables; `UNKNOWN` permanece intacto.
- **INV-105:** `financial_session_snapshots` contiene exclusivamente reglas Supabase autoritativas filtradas antes de persistir para un afiliado efectivo; reutilización entre afiliados está prohibida y el snapshot nunca sustituye al catálogo financiero autoritativo.
- **INV-106:** Un snapshot financiero sólo es válido con actor real, afiliado, impersonación, `financial_profile_version`, fingerprints de perfil/fuente/política/contrato coincidentes y `expires_at` futuro dentro del TTL duro de 15 minutos. Cleanup físico nunca define validez.
- **INV-107:** El navegador no lee ni escribe directamente snapshots, no calcula importes y no puede elegir perfil financiero. Cada cambio interactivo usa exclusivamente `resolve_current_loan_snapshot_quote(snapshot_id,program_id,amount,term)`, que deriva actor/afiliado/impersonación, valida TTL/perfil/política/contrato y ejecuta el mismo resolver certificado con cero lecturas Google. No existe fallback; regenerar snapshot requiere reintento explícito tras invalidación.
- **INV-108:** Confirmar préstamo relee perfil, política y criterios Supabase activos, recalcula y crea la solicitud dentro de un único flujo backend idempotente. Si cambian condiciones devuelve `409 CONDITIONS_CHANGED`, crea cero solicitudes y exige revisión humana de los nuevos valores.
- **INV-110:** Existe una sola autoridad productiva de criterios financieros: Supabase. La importación certificada conserva su evidencia de 146 reglas/35 fondos/3 programas y A/B/C/D/E/F/H/N/P; G/I/J/K/L/M/O, incluida la fórmula auxiliar L, no forman parte del resolver migrado. H-LOAN-JANUARY-FUNDS-001 autoriza agregar dos fondos/seis reglas nativas mediante los writers auditados sin alterar esa evidencia ni inventar procedencia legacy. El total runtime no queda fijado al conteo histórico de importación. No se permite fallback ni dual-read productivo con Google.
- **INV-109:** `financial_submission_snapshot` es evidencia inmutable propia de `program_requests`; no puede reconstruirse desde ni depender de `financial_session_snapshots`, que son temporales y eliminables.
- **INV-111:** El simulador de préstamo no re-monta el motor del odómetro durante una recotización ni presenta un importe legible que no corresponda a la selección vigente: mientras gira va `aria-hidden` y sin `aria-label`. La pista de glifos es modular (11 nodos por dígito) y las ruedas se identifican por posición decimal.
- **INV-112:** Toda intención discreta del afiliado (fondo, plazo, monto rápido, fin de arrastre) produce exactamente una cotización y sin espera artificial; el debounce existe únicamente para entrada continua. Un cambio de fondo nunca emite una cotización intermedia desechable.
- **INV-113:** Un plazo sugerido puede proyectarse de inmediato desde `termOptions` de la respuesta vigente para el mismo fondo y monto, copiando los importes verbatim y confirmando contra el servidor en segundo plano. El navegador no calcula ningún importe y la respuesta autoritativa siempre prevalece sobre la proyección.
- **INV-114:** Existe una sola resolución de sesión de préstamo en vuelo por contexto. `SNAPSHOT_INVALID` admite exactamente un ciclo de recuperación silenciosa por intención, y el TTL absoluto de 15 minutos del snapshot nunca se extiende: vencido o por vencer se abre un snapshot nuevo.
- **INV-115:** Suti Inversión es una simulación presentacional explícitamente aprobada, separada de Suti Préstamo y de la inversión operativa legacy. Sólo puede derivar en memoria `monthlyReturn = amount × 0.025`, `totalReturn = monthlyReturn × months` y `finalCapital = amount` para los límites/plazos aprobados; no persiste, consulta fuentes, decide elegibilidad, muestra saldos reales, crea solicitudes, mueve dinero ni habilita un writer. Su CTA permanece informativo hasta otra decisión del propietario.
- **INV-116:** Una carga documental desde Admin Afiliados exige `documents.write`, afiliado y tipo existentes, ruta privada bajo el UUID objetivo, propietario Storage igual al actor, MIME/tamaño/hash válidos y motivo auditado. Crea un `PENDING_REVIEW`, nunca sustituye un `VERIFIED`, nunca vuelve público el objeto y no concede lectura directa del padrón a la policy de Storage.
- **INV-141:** En el catálogo inferior de Finanzas, `finance_catalog_presentation.enabled=false` se aplica antes que elegibilidad y domina recomendaciones y cards; ninguna autoridad financiera puede reactivar abajo un producto oculto.
- **INV-142:** Orden y copy administrables del catálogo financiero se proyectan sólo desde `finance_catalog_presentation`; estructura/rutas permanecen en código y Membresías conserva su autoridad separada.
- **INV-143:** Un fallo de lectura del catálogo financiero produce estado cerrado y reintento visible, nunca defaults visibles, `DATA`, mock, `localStorage`, polling o fallback productivo.
- **INV-144:** El resumen superior “Mi Financiera” conserva permanentemente crédito/préstamo, “Mi ahorro”, “Mi inversión”, Ahorrar e Invertir y nunca deriva su presencia de `finance_catalog_presentation.enabled`; esa visibilidad sólo gobierna el catálogo inferior.
- **INV-145 (supersedido parcialmente por ADR-092):** El writer final conserva por alcance su rama histórica `bank_account_id=NULL`; sin embargo, la UI Depósito → Documentos exige ahora una cuenta seleccionada que cumpla INV-134 y celular válido. ADR-092 no autoriza modificar solicitud, snapshot, resumen o documentos.
- **INV-167:** `save_affiliate_deposit_account` acepta un solo instrumento válido y deja el alternativo en `NULL`; si recibe ambos, rechaza cualquiera inválido. Nunca copia Tarjeta a CLABE, CLABE a Tarjeta, ni inventa dígitos.
- **INV-168:** Una fila histórica con Banco + instrumento válido es elegible en Depósito por sus campos demostrados aunque conserve `INCOMPLETE_HISTORICAL_DATA`; reconocerla no autoriza reclasificarla, completar titular, cambiar procedencia ni reescribirla.
- **INV-146:** `program_catalog_items` es la única autoridad de productos propios por `program_key`; Admin y frontend leen/escriben esa misma autoridad y nunca replican el producto en `marketplace_products`.
- **INV-147:** Un producto de precio fijo exige `price_cash>0 AND requires_quote=false`. `requires_quote=true` puede conservar un precio sólo como referencia y siempre proyecta “Se cotiza”; ninguna capa infiere cotización desde un flag histórico contrario a ADR-086.
- **INV-148:** El browser no puede escribir directamente tablas del catálogo. Toda mutación usa RPC con `program_catalog.write`, allowlist de campos, auditoría y procedencia no editable; una fila Admin usa `ADMIN_PROGRAM_CATALOG` sin inventar hoja, ordinal o hash.
- **INV-149:** Un asset nuevo del catálogo sólo puede registrarse y enlazarse desde `app-assets/program-products/<actor_real>/`; vínculos históricos preservan procedencia, quitar deshabilita la relación y otro actor no puede apropiarse del asset.
- **INV-150:** El plan de pago de un producto propio toma el precio exclusivamente de `program_catalog_items.price_cash` cuando es fijo o de la cotización propia aprobada y vigente en `program_requests.quoted_amount` cuando `requires_quote=true`; sin precio autorizado falla cerrado y no acepta importes del browser.
- **INV-151:** El calendario `PROGRAM_PRODUCT_PAYROLL_CALENDAR_V1` sólo se genera server-side. Proceso 1/3 paga el 15 y 30 —28 en febrero—; JUB paga una vez por mes el día 5; el primer pago siempre es la primera fecha válida `>= fecha_inicio + 30 días` y el número elegido representa número de descuentos.
- **INV-152:** Una solicitud `PROGRAM_PRODUCT_PAYMENT_V1` congela producto, fuente/precio, enganche, financiado, perfil, criterio Caja Chica, resultado certificado, plazo, calendario, documentos y términos en la misma transacción; no depende del snapshot temporal después de confirmarse.
- **INV-153:** Aprobar un plan de producto es una transición Supabase-only a `approved/completed`, idempotente y auditada. No crea `financial_request_export_audit`, no invoca Google/Apps Script y no puede reutilizar el handoff de Suti Préstamo.
- **INV-154:** Cirugías puede proyectarse como programa estructural vacío sin inventar productos. Su primera fila real sólo puede crearse mediante `create_first_cirugias_program_catalog_item`, con `program_catalog.write`, allowlist, bloqueo de concurrencia, auditoría y `record_origin=ADMIN_PROGRAM_CATALOG`; la RPC rechaza cualquier otro `program_key` y deja de ser utilizable cuando ya existe una fila de Cirugías.
- **INV-155:** Todo `program_catalog_items` tiene exactamente una modalidad comercial explícita: `PAYROLL_FIXED`, `PAYROLL_QUOTE` o `DIRECT_CONTACT`. Sólo `PAYROLL_QUOTE` implica `requires_quote=true`; contacto directo nunca sobrecarga ese booleano ni borra `price_cash`.
- **INV-156:** `sold` es independiente de `commercial_mode`, `enabled`, precio y cotización. `enabled=false` oculta; `enabled=true AND sold=true` muestra VENDIDO sin acciones; disponible aplica su modalidad. Reactivar conserva automáticamente la modalidad previa.
- **INV-157:** Ninguna fila vendida o `DIRECT_CONTACT` puede crear `program_requests` ni abrir una sesión financiera. El trigger central de `program_requests` y `financial-legacy` vuelven a validar server-side; ocultar controles nunca es la frontera de seguridad.
- **INV-158:** Contacto directo usa primero `contact_url_raw` del producto y, si falta, el único contacto institucional habilitado del programa. Ausencia o ambigüedad falla de forma visible; nunca habilita simulador, solicitud o fallback local.
- **INV-159:** Ningún frontend que agregue una dependencia obligatoria de Auth puede desplegarse antes de que el backend productivo la exponga con los permisos esperados. GitHub Pages debe bloquear el deploy si falta un RPC de la ruta de sesión, si su respuesta es inesperada o si queda ejecutable por `anon`; la matriz Auth debe cargar el repository real y cubrir login válido, credenciales inválidas, servicio no disponible, refresh, sesión y logout.
- **INV-160:** Admin Finanzas muestra etapas exclusivamente desde `program_requests.workflow_snapshot` mediante `resolve_program_request_workflow_state()`; `financial_processing_status`, arrays locales y etiquetas hardcodeadas nunca sustituyen el workflow aplicado.
- **INV-161:** Toda transición de etapa es atómica e idempotente: valida la etapa contra el snapshot, mantiene compatible `program_requests.status`, actualiza `operational_request_tracking` y agrega un evento con etapa origen/destino. Un retry con el mismo actor y `client_action_id` no duplica transición ni auditoría.
- **INV-162:** Todo writer vigente que cambie `program_requests.status` sincroniza tracking en la misma transacción. Admin y autoservicio releen el mismo resolver; no existe una segunda etapa sólo visual.
- **INV-163:** La transición genérica nunca aprueba una solicitud con `financial_processing_status` no nulo; préstamo y producto conservan sus writers financieros certificados y sus invariantes legacy.
- **INV-164:** Admin puede preparar automáticamente previews sólo mediante autorización individual `document-access`; la URL firmada queda efímera y en memoria, el objeto sigue privado y un fallo se presenta sin fallback.


## Convenios unificados — ADR-111

- **INV-223:** una ficha pública conserva UUID y autoridad originales. Educación proviene exclusivamente de educational_resources con resource_kind=education y published=true; no aparece por duplicación empresarial ni incluye Tutoriales.
- **INV-224:** ningún convenio gratuito adquiere acceso empresarial por existir en companies. El login empresarial exige Auth, membresía habilitada y plan/suscripción vigentes; los permisos backend limitan escrituras al tenant y aplican max_products.
- **INV-225:** acreditar un plan exige Admin, pago presencial confirmado y referencia; el backend registra precio, vigencia, actor y fecha. Configurar planes no registra pagos ni suscripciones ficticias.
- **INV-226:** publicar promociones requiere aprobación administrativa real; pop-ups requieren el beneficio del plan y conservan revisión/publicación existentes. Los cambios empresariales permitidos se proyectan públicamente sin fuentes alternas.
- **INV-227:** el lector comercial empresarial no expone firmas, documentos, snapshots financieros ni registros eliminados; no concede SELECT de program_requests. Historial estadístico se habilita por plan y se deriva de operaciones canónicas.

## Votaciones y consultas — ADR-114

- **INV-243:** las consultas existentes no cambian: `presentation` `{}`, `options` NULL (Sí/No/Abstención), `answer_kind` `options` y `final` true reproducen exactamente el comportamiento, los textos y el formato de exportación anteriores. Guardar con un cliente que no envía estos campos conserva los almacenados.
- **INV-244:** una respuesta sólo se acepta si es una opción de su pregunta (o texto de 1–500 caracteres en una pregunta de respuesta libre), con la pregunta al aire, la consulta publicada, abierta (sin fecha o con fecha vigente) y la audiencia correcta. El único escritor es `cast_voting_answer`; `cast_voting_vote` delega en él.
- **INV-245:** una respuesta sólo cambia si su pregunta no es definitiva, mientras está al aire, en la misma fila y folio; el disparador de inmutabilidad sólo admite ese cambio (respuesta, texto y `changed_at`) y se audita `CHANGE_VOTE` sin su contenido. Una pregunta con respuestas conserva texto, tipo y opciones; «definitiva» sigue editable.
- **INV-246:** los textos libres nunca llegan a la pantalla en vivo, al listado del afiliado ajeno ni a la exportación de resultados; sólo a su autor, a VER y a la exportación nominal, con los permisos existentes.
- **INV-247:** el afiliado sólo recibe tipo, opciones y texto de la pregunta al aire (extiende INV-229).

## Votación en vivo — ADR-112

- **INV-228:** una consulta tiene como máximo una pregunta al aire (`voting_live_state`, una fila por consulta). `cast_voting_vote` rechaza cualquier pregunta que no sea la activa; cambiar la pregunta toma lock exclusivo y espera a los votos en curso, así ningún voto entra después de que la pregunta sale del aire.
- **INV-229:** el afiliado nunca recibe resultados ni el texto de preguntas fuera del aire; sólo su marca de voto propio para el avance. Los conteos en vivo requieren permiso de resultados Admin.
- **INV-230:** el total de votantes se deriva de la audiencia en cada lectura y nunca se captura; la participación con total 0 es 0, sin división. La columna `electorate` sólo conserva el valor calculado al guardar.
- **INV-231:** la señal Realtime sólo expone ids y timestamp bajo RLS por audiencia o lectura Admin; el navegador no puede escribirla y ante su falla la pantalla sigue funcionando con sondeo acotado en primer plano.

## Identidad visual — H-SUTIAPP-BRANDING-SEAL-PHASE-001

- **INV-232:** `brandingPhase` refleja sólo la carga de la identidad visual (`bootstrapBranding`). Cargar, recargar o fallar banners, pop-ups o empresas no la reinicia ni oculta una identidad ya cargada; el Sello institucional se pinta siempre que la identidad visual esté cargada.

## Anuncios de Convenios — H-SUTIAPP-CONVENIOS-ANUNCIOS-001

- **INV-233:** un banner público sólo llega a quien cumple su audiencia (`matches_current_affiliate_audience`), tanto por la RPC `list_public_banners` como por lectura directa; la audiencia se evalúa en backend y aplica también a administradores en los carruseles. Banners sin audiencia explícita son «Todos».
- **INV-234:** un anuncio de Convenios es un banner `marketplace` con imagen registrada en `app_assets`; eliminarlo lo archiva (`banner_deletions`) y nunca borra la fila, la imagen compartida ni la auditoría.

## H-MEMBERSHIP-PAYMENT-CONTRACT-001 — 2026-09-10

Para nuevas membresías: fondo exacto Vales y membresias; tasa e interés cero; monto a solicitar = total a pagar = importe comercial del catálogo; número de pagos = installments. Gastos administrativos = 15 × pagos INCLUIDOS; capital = total − gastos. Redondeo por descuento con ajuste final para conservar total. Cambios de catálogo o perfil antes de confirmar invalidan la cotización; después no recalculan la solicitud. financial_processing_status permanece NULL para conservar el workflow de membresías. Prohibido completar históricos o alterar reglas de otros programas en esta H.

## H-SUTIAPP-PRODUCTION-SOURCE-REINTEGRATION-001 — 2026-09-20

Preserve historical controls as text, imported rows (including pending/duplicates), versions and signatures. Beneficiary totals must not exceed 100; no invented relationship/Auth actor for historical import. New distributions require private signature, consent, expected identity/version and idempotency. Only SUPLENTES_FIJOS/SUPLENTES_VARIABLES require the three guarantor documents; all other document/actor/snapshot controls remain. Disk IO replaces twelve deterministic business-conflict SQLSTATEs with PT409, preserving genuine database serialization semantics.

## H-SUTIAPP-AUTHORIZATION-PDF-003

Full card/CLABE in authorized private loan PDFs are explicitly owner-authorized.
Never substitute live bank profile values or copy these identifiers into list metadata.
A documentary revision must preserve original event, identity, authorized financial
values, historical signers and the old PDF. New revision ID is idempotent; stale-parent
revision is rejected. The revision never invokes any financial writer or Google.

## H-FINANCE-BLOCKS-001 — contrato productivo verificado

- Una restricción administrativa no cambia saldos, cálculos, préstamos existentes,
  solicitudes previas, pagos, Google ni retiros de Ahorro.
- FK al afiliado y numero_control TEXT exacto; email o Auth no son identidad del bloqueo.
- Inicio/fin inclusivos se evalúan en servidor (America/Hermosillo); vigencia futura
  o expirada no impide solicitar, revocación habilita inmediatamente nuevas solicitudes.
- Cada edición/revocación preserva historia y actor real; versiones evitan sobrescrituras.
- UI no autoriza: el trigger de inserción y las RPC con permisos son obligatorios.
- Error al consultar restricciones no habilita un envío ni crea una autoridad alternativa.

## H-FINANCE-BLOCKS-001 — activación autorizada del backend

El propietario confirmó conservar Ahorro y solicitudes previas, y autorizó commit, push y publicación. La migración 20261004000300 está aplicada con RLS/ACL verificadas: 8 tablas de autoridad y 484 funciones existentes conservadas; 0 bloqueos, 0 eventos y 0 escrituras de negocio. finance_blocks es la autoridad privada instalada; el frontend se prepara en checkout aislado sobre origin/main y su publicación se verifica por separado. Consultas/simulaciones existentes permanecen disponibles; únicamente la confirmación/envío financiero consulta el bloqueo. Evidencia: docs/qa/evidence/finance-blocks/release-apply.json y release-package.json.


## H-MEMBERSHIP-DOCUMENT-REISSUE-001 -- specific signer exception

By explicit owner instruction on 2026-10-07, new membership / MEMBERSHIP_APPROVAL revisions freeze currently effective configured signers (order, full name, title, role and signature asset). This is the sole exception to the historical-signer requirement in H-SUTIAPP-AUTHORIZATION-PDF-003. Original PDF/record, business event, identity, approved money/calendar and request remain immutable. No fallback to old signers on invalid current configuration. Other programs retain existing behavior. Idempotent revision UUID, latest-parent checks, permissions/module boundaries and audit remain required.


## Withdrawal document correction -- H-SAVINGS-DOCUMENT-SIGNERS-UX-001

A new caja / SAVINGS_WITHDRAWAL_APPROVAL revision uses the name, title, role and signature asset from the same effective version of each assigned signer, in configured order. Never mix current names with historical signature images. Preserve previous PDFs and the financial source_snapshot; only its revision envelope changes. Reissue does not approve or deliver money. Loans and other excluded types retain historical signers; Membership retains its earlier exception. This explicitly adds withdrawals to the previously Membership-only exception above.


## H-HISTORY-LOAN-PAYMENTS-001 ? candidato local, 2026-10-25

El contador no reinicia por refresh/login y no escribe estados financieros al vencer. Identidad backend exacta, ?nica y activa; rechazo de Folio 0/ambiguo, usuario an?nimo, target enviado por browser y cambio de contexto durante lectura. Backend/receiver excluyen filas ajenas antes de responder. UI descarta respuestas tard?as al cambiar identidad. J/K/V/W repetidos son valores de pr?stamo, nunca sumas por cuota. Hist?ricos sin hora verificable no reciben aprobaci?n nueva artificial.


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

Complete both-sheet observations are validated, grouped by exact raw TEXT Folio, hashed, staged privately and published atomically. Unchanged bodies are not rewritten. Lease fencing and coalescing prevent concurrent publication. Raw empty/zero/whitespace owners are retained privately and counted as unaddressable owners, never assigned by name/email or trimmed into another account. Malformed transfer receipts fail only the affected owner's read. Accounts without Auth remain in the complete private observation. A same-identity refresh retains visible content/scroll; actual context change, logout or access denial purges it. No browser persistent financial storage, per-user Google read, five-minute polling or silent fallback exists. Monetary progress uses V/K; missing values are explicit.


## H-HISTORY-IMMEDIATE-APPROVAL-001 - 2026-10-26

A confirmed approval may appear for its original financial_approved_at plus 24 hours, including blank or unknown X; settled source states retain liquidation precedence. Expiry uses real X: AL CORRIENTE/SALDO ATRASADO become En pago; absent/unknown X stays Estado por revisar. Never infer a financial state from the clock. Approval events publish only an opaque own-affiliate version; no global publication or schedule refresh is allowed. An open amortization retains source values and scroll during approval updates. Identity changes purge both channels. SR-to-loan continuity requires the existing verified sourceId link. A recent genuine approval may have a preparing card without published quotas; older missing records cannot return from a later complete source observation.

## H-HISTORY-TOTAL-PAID-001 - 2026-10-26

Every distinct source cuota row contributes once to its exact own loan; never deduplicate legitimate equal dates/amounts/quota numbers. Complete valid future-only schedules yield Total pagado=0. Missing/preparing/empty schedules or any invalid date/amount remain unavailable, including aggregate overflow; they never become invented zero. Date comparison uses the server-anchored Hermosillo calendar day. Raw individual amounts are not rounded or mutated. Existing balance/progress/excess formulas consume this sum; approval changes, source synchronization, routing, PDF pagination and ownership remain independent.

## H-HISTORY-NATIVE-PENDING-001 - 2026-10-26

Pending eligibility requires an own native financial/loan SR record, real sourceId, revision state and explicit submitted/requires_financial_processing/in_review requestStatus. Missing/unknown/terminal statuses cannot use the generic revision default. Do not gate a newly created request on financial_request_ids from an older LOAD or on the daily cutoff. Existing published/covered/confirmed-approval identities suppress duplicate pending cards. A source loading/error state remains explicit and supplies no invented data while independently loaded canonical pending requests remain visible. Own context guards, tracking, approval timing, amortization values, source-only absence and daily/manual synchronization remain unchanged.


## H-LOAN-AVAILABLE-CREDIT-001 — invariantes de disponibilidad publicada

- El cupo de un fondo nunca supera su `financial_rules.max_amount` aplicable.
- El saldo consumido reproduce `max(0, K - paidThrough(A/B))` de cada préstamo
  propio del fondo. No se suman totales repetidos por fila ni se interpreta B=0
  pasado como un descuento realizado.
- La identidad del afiliado conserva su UUID y `numero_control` textual exacto.
  El préstamo conserva su ID y el vínculo SR/ID existente; no se enlaza por monto,
  fecha, nombre o email.
- Una solicitud aún no representada reserva sólo su capital canónico. Cuando
  aparece su amortización se cuenta su saldo y se retira esa misma reserva.
  Canceladas/rechazadas no reservan. Dos envíos concurrentes se serializan en backend.
- La fuente sigue la publicación diaria a las 15:00 Hermosillo/manual existente;
  no hay nuevas consultas interactivas Google, copias ni fallback.
- La exención global o individual elimina sólo la reducción por deuda/reservas.
  Todos los límites, elegibilidad, tasas, plazos, documentos y aprobación existentes
  permanecen. El global inicia apagado y su apagado no revoca decisiones individuales.
- Inicio y Finanzas muestran la suma de los disponibles de los mismos fondos
  visibles del simulador; cero es un disponible válido, no un error ni un máximo.
- El snapshot de cálculo es privado, dura como máximo 15 minutos y corresponde
  al mismo día de Hermosillo y a la versión publicada vigente de Historial.
  La fecha de publicación se conserva separada de la fecha del cálculo.

Estas invariantes corresponden a la migración `20261027000100`, backend
`financial-legacy` v65 y frontend Pages `9d743d3` ya publicados, con CI exitoso.
La verificación SQL productiva confirmó los controles instalados. Las pruebas
finales focal y global en producción terminaron con PASS.

## H-LOAN-HISTORICAL-FUND-RESOLUTION-COMPLETE-001

Classify the obligation program before resolving a loan fund. Never blanket-ignore an unknown loan name or replace missing installments with zero. Never assign a historical fund by weak similarity. Cross-program classification cannot delete historical rows or override an explicit canonical financial contract. No-credit and historical-review states are distinct; a failed quote cannot display animated sample amounts as a result.


## H-FINANCE-DOCUMENT-REVIEW-001 — invariantes del candidato local

- El resultado documental nunca autoriza ni rechaza automáticamente ni bloquea aprobación humana por calidad de imagen.
- Neto no legible, identidad dudosa, moneda no identificada o aritmética inconsistente se presenta como no verificado; nunca cero ni promedio inventado. Bonos/horas extra no se vuelven a sumar al neto.
- Dos periodos distintos y legibles son necesarios para el promedio. La vigencia usa la fecha original de solicitud y calendario explícito, no la fecha de ejecución.
- Sustitución sólo propia, observada y pendiente; verificar nuevo contenido antes de cambiar el vínculo. Eliminar bytes anteriores sólo con exclusividad demostrada; nunca romper otra referencia. Excepción focal autorizada a la inmutabilidad del adjunto pendiente, no a la evidencia de otros dominios.
- Revisiones obsoletas se descartan. Rechazo sugerido se valida contra la huella vigente dentro de la transacción del writer existente. Ningún fallo introduce mocks, declaraciones de ingreso o valores de ejemplo en producción.
- Cargas descartadas no pueden registrarse ni volver a cargarse en su ruta; la recuperación mantiene esa protección y los metadatos.

## Afiliados SUTISSSTESON en Google Sheets — ADR-115

- **INV-248:** `affiliates-google-sheet` nunca escribe Supabase: sólo `SELECT` sobre `public.affiliates`, `has_admin_permission` y `get_data_export_auth_emails`; sin insert, update, upsert, delete ni bitácora. La prueba focal lo verifica sobre la fuente y la verificación en vivo compara la huella de `public.affiliates` antes y después.
- **INV-249:** la hoja contiene exactamente las filas con `financial_union_code = 'SUTISSSTESON'` (coincidencia exacta), completas y sin duplicados (conteo exacto + orden estable `created_at, id`), en el orden de columnas del Excel de afiliados; cualquier otra fila aborta antes de llamar a Google.
- **INV-250:** sólo se escribe la pestaña «Afiliados SUTISSSTESON» del libro fijo `1a9Qc8Zu2OZGNsCWCwOkWClCJfYvDem4Zlio3GNK1SLA`, en un único `batchUpdate` atómico (o queda la foto anterior o la nueva, nunca una mezcla). El navegador sólo recibe el número de pestaña; la URL está fija en el repositorio.

## Ficha flotante y expediente completo de Afiliados — ADR-116

- **INV-251:** la pestaña «Solicitudes» de la ficha y la carpeta «02 Préstamos» del expediente completo existen sólo cuando `get_admin_affiliate_workbench` entrega `capabilities.requests`, que exige `program_requests.read` y una fila habilitada de `affiliate_loan_dossier_private.viewers` para `auth.uid()` (actor real). La interfaz nunca lo deduce del rol.
- **INV-252:** `affiliate_loan_dossier_private` no es accesible desde el navegador (sin `usage`, `select` ni `execute` para `anon`/`authenticated`) y no modifica roles, asignaciones, permisos globales, RLS, Storage ni las pantallas Finanzas/Solicitudes.
- **INV-253:** el expediente completo y los ZIP son de solo lectura: listan con las consultas documentales existentes y bajan cada archivo con la URL firmada que autoriza `document-access`; no escriben filas ni bitácora de descarga. Descargar un archivo o un ZIP exige `affiliates.write`; «Exportar expediente» de la ficha incluye sólo la versión vigente de cada documento del expediente base.
- **INV-254:** ninguna pantalla de Afiliados muestra códigos internos (estados y procedencia de documentos, estados y programas de solicitud, acciones y campos de auditoría, categoría y sindicato): se traducen con la tabla única de `screens-admin-affiliates.jsx`; un código no catalogado se muestra como «Estado no catalogado».

## Expediente completo por programa y Ahorro — ADR-117

- **INV-255:** `get_admin_affiliate_workbench` entrega `savings_requests` y `capabilities.savings` sólo cuando la cuenta ya recibe solicitudes (INV-251) y además tiene `savings.read` y la frontera del módulo Ahorro; nunca escribe ni modifica datos de Ahorro.
- **INV-256:** el expediente completo agrupa las solicitudes por programa en orden Préstamos, Membresías, Tours, demás por nombre y Ahorro al final; sólo aparecen los programas con solicitudes y se numeran seguidos tras «01 Expediente base».
- **INV-257:** todo ZIP del expediente (completo, base, programa, solicitud, selección y «Exportar expediente» de la ficha) se llama «número de agremiado + espacio + nombre completo» (por ejemplo `11355 LOPEZ DIAZ DANIEL OCTAVIO.zip`, H-AFFILIATE-ZIP-NAME-001) y contiene una sola carpeta principal con ese mismo nombre; las subcarpetas y los nombres de los archivos internos no cambian.

- **INV-258:** J («Fecha solicitud») de `Historial de solicitudes` se escribe con el día calendario de `America/Hermosillo` del instante de creación (H-REQUEST-DATE-SONORA-001); un timestamp sin zona explícita se rechaza. El día UTC anterior sólo se acepta para reconocer filas ya escritas, nunca se escribe.

## Requisiciones de SUTIFINANZAS — ADR-133

- **INV-259:** el navegador no tiene acceso directo a `sutifinanzas_private` ni al bucket
  `sutifinanzas-requisiciones`: todo pasa por `sutifinanzas_command` / `sutifinanzas_admin_command`
  (que validan sesión, afiliado activo dado de alta y permiso) y por URL firmadas que emite la
  función de servidor después de que la base autoriza (subida a una ruta única por archivo; lectura de
  300 s); la clave de servicio sólo vive ahí.
- **INV-260:** el folio es `REQ-AAAA-N` (o `PRUEBA-AAAA-N` con el módulo apagado), asignado al enviar
  con un contador por año; nunca se reutiliza ni se reescribe, salvo por orden expresa del propietario
  y con el evento `FOLIO_CHANGED` en el historial (2026-12-31: la primera requisición real pasó de REQ-2026-1 a
  REQ-2026-747, ADR-136).
- **INV-261:** firmas, historial y decisiones son inmutables; algo autorizado sólo cambia por una
  petición con motivo decidida por quien tenga el permiso, y queda en el historial.
- **INV-262:** Finanzas sólo lista, cuenta y revisa comprobantes de conceptos autorizados.
- **INV-263:** en «Requisición» y «Gasto por secretaría» la copia al libro sólo actualiza filas cuyo
  identificador es un UUID propio (columna «ID», antes «PATROCI»; «🔒 Row ID Requisición» e «ID
  Producto») y agrega filas nuevas en RAW; borra filas completas propias sólo al eliminar una requisición
  enviada (su fila y las de todos sus productos) o al quitar un concepto autorizado (la de ese producto),
  por orden del propietario (2026-12-27); nunca modifica, borra ni reordena filas de Glide, encabezados
  ni columnas. Única excepción, por decisión del propietario (2026-12-27): en
  «Clave Secretarias» y «Claves Presupuestales» la copia repite lo que el administrador hace en SutiApp
  (agrega, cambia o quita la fila con esa clave y nombre), sin tocar encabezados ni otras columnas.
- **INV-264:** una requisición guarda la clave y el nombre de la secretaría y de la clave presupuestal
  con que se capturó; editar o eliminar una entrada de las listas no cambia requisiciones enviadas.
  Las repeticiones no se bloquean: se señalan para corrección manual.
- **INV-265:** con una sesión válida de Tomar control, SUTIFINANZAS actúa como la persona atendida
  (identidad efectiva de SutiApp); el Admin muestra sólo lo que operador y persona atendida pueden ver;
  cada evento conserva la persona atendida y la cuenta real. Sin Tomar control, cada quien es él mismo.
- **INV-266:** la sugerencia de partida devuelve al navegador sólo números de partida ordenados; los
  textos del historial y de los conceptos de otras personas no salen de la base. El historial de Glide se
  carga leyendo el libro, sin escribirlo; los conceptos de requisiciones de prueba no cuentan.
- **INV-267:** «Mostrar en Inicio» sólo decide si aparece la tarjeta de Inicio: no cambia permisos,
  requisiciones, folios, avisos, enlaces ni la copia al libro. Oculta, la ve sólo quien administra
  SUTIFINANZAS; con Tomar control se ve exactamente lo que ve la persona atendida (octava orden,
  2026-12-28); si no se puede leer, la tarjeta se muestra.
- **INV-268 (ADR-134):** sólo quien tiene el permiso de autorizar autoriza o rechaza (requisición, concepto,
  cambio o gasto agregado); quien pide y Finanzas no tienen cómo hacerlo, ni en pantalla ni por la API
  (`SF_AUTHORIZE_DENIED`). La revisión de Finanzas nunca detiene ni sustituye la autorización.
- **INV-269:** si lo autorizado pasa del monto programado, la autorización exige un motivo y lo guarda; dentro
  de lo programado se autoriza como antes.
- **INV-270:** un reembolso sólo se registra con el comprobante aceptado y por lo aceptado; una devolución,
  por lo no comprado o comprobado de menos. Sólo Finanzas los registra, corrige o borra (borrado suave), y cada
  uno lleva su comprobante, salvo la devolución marcada «No aplica».
- **INV-271:** una requisición se cierra sólo al terminar el seguimiento, y no se puede terminar con
  comprobantes, clasificaciones, reembolsos o devoluciones pendientes. Las que ya estaban cerradas antes del
  rediseño siguen cerradas.
- **INV-272:** el valor final no se captura ni se guarda: se calcula de lo autorizado y lo comprobado, y no
  aparece antes de la primera devolución (o, en el libro, del fin del seguimiento).
- **INV-273:** la copia al libro escribe una celda sólo si su encabezado existe; las columnas nuevas se agregan a
  la derecha de la última que ya existe, sin mover ninguna.
- **INV-274 (ADR-135):** «Ver Requisiciones como» sólo existe para la cuenta cuyo correo está guardado en
  `view_as_settings`; la base lo vuelve a validar en cada llamada y rechaza a cualquier otra cuenta
  (`SF_VIEW_AS_DENIED`). El modo vive en la sesión que lo activó, no cambia permisos de nadie, no se usa con
  Tomar control y no toca el Admin ni el resto de SutiApp.
- **INV-275:** una requisición marcada «Es de prueba» desde «Ver como» no existe para nadie más que el
  propietario: no sale en listas, detalle, historial, Inicio ni números de Finanzas de otra persona; sus avisos
  sólo le llegan a él; no va al libro ni cuenta en partidas o reportes. La marca sólo se pone o quita en un
  borrador; para cualquier otra cuenta `is_test` se ignora.
- **INV-276:** cada cambio hecho desde «Ver como» conserva en el historial la persona elegida y la cuenta real, y
  se anota en `view_as_actions` (de prueba o real).
- **INV-277:** en Requisiciones, la primera firma de una persona siempre se guarda; con firma guardada, sólo se
  reemplaza si se pide.
- **INV-278 (ADR-136):** la copia al libro agrega una fila insertando un renglón justo debajo de la última fila
  que tiene ID (o clave, en las listas), aunque haya renglones vacíos en medio, y lo escribe en la misma petición;
  nunca usa el «agregar al final» de Google ni escribe sobre un renglón que ya existía.
- **INV-279 (ADR-136):** en el libro, «Nombre» y «CAPTURÓ» llevan el nombre completo de la ficha de quien hizo la
  requisición (si la ficha no lo tiene, el nombre guardado); la requisición conserva su nombre guardado.
