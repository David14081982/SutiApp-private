# Registro de decisiones arquitectónicas

## H-SUTIFINANZAS-FOLIO-NOMBRE — folio de 2026, filas nuevas del libro y nombre completo, 2026-12-31 (ADR-136)

Órdenes del propietario (2026-12-31), tras la primera requisición real:
- 2026 sigue la numeración del libro: la primera requisición real pasa de REQ-2026-1 a **REQ-2026-747** (número
  elegido por el propietario aunque la última de Glide también diga REQ-2026-747) y el contador de 2026 queda en
  747. La regla del 2026-12-27 sigue igual: el 1 de enero empieza REQ-2027-1; ya nadie captura en Glide.
- Una fila nueva del libro va **justo debajo de la última fila que tiene ID**, aunque haya renglones vacíos en
  medio: se inserta el renglón y se escribe en una sola petición (nunca `values.append`, que se detiene en el
  primer hueco). Lo mismo en las listas de secretarías y claves (por la clave).
- «Nombre» y «CAPTURÓ» llevan el **nombre completo de la ficha**, tal como está, de quien hizo la requisición; la
  requisición y las pantallas siguen con el nombre guardado.
- La foto del libro se reemplaza copiándola byte a byte y envolviéndola (patrón de ADR-134); vuelta atrás
  `supabase/recovery/20261231000100_sutifinanzas_nombre_completo.sql`, **antes** de la de la etapa 5.

## H-SUTIFINANZAS-VER-COMO — «Ver Requisiciones como», 2026-12-29 (ADR-135)

El propietario pidió un modo de prueba sólo para su cuenta y aprobó el plan (2026-12-29). Decisiones:
- Sólo la cuenta del propietario, **reconocida por su correo** (nunca por el nombre), ve el bloque «Ver
  Requisiciones como» al final del acordeón de Inicio. El correo no va en el código (repositorio público): se
  guarda en `sutifinanzas_private.view_as_settings` al publicar, desde un archivo privado fuera del repositorio.
  Cualquier otra cuenta que lo intente recibe `SF_VIEW_AS_DENIED` y nada cambia.
- Tres botones: «Usuario normal» (abre la lista de las personas dadas de alta, sin el propietario, y se elige
  una) y dos accesos directos (quien revisa y quien autoriza) que identifican a cada persona por su correo y
  llevan su nombre de pila; el texto del botón se guarda junto al correo, porque el nombre para mostrar de una de
  las fichas no es el que usa el propietario. Tocar el botón marcado, o «Salir» en el aviso «Viendo como …» de las demás
  pantallas, regresa a la vista propia. El resto de la app y el Admin siguen con la cuenta real.
- Con requisiciones reales **actúa de verdad en nombre de esa persona**: sus permisos, su firma guardada, los
  avisos a las personas reales y la copia al libro. El historial guarda la cuenta real (como ya hacía) y dice
  «Lo hizo … en nombre de …».
- **«Es de prueba»**: interruptor que sólo aparece en este modo, apagado de inicio, al crear la requisición y
  mientras es borrador. Folio PRUEBA; sólo el propietario la ve (listas, detalle, historial, Inicio y números de
  Finanzas), ni siquiera la persona a cuyo nombre se hizo; sus avisos sólo le llegan a él, con «[Prueba]»; no va
  al libro ni cuenta en partidas ni reportes. Las acciones son las del tipo de persona elegido. El historial
  dice «Lo hizo … en modo de prueba».
- **Firma obligatoria la primera vez** (todas las personas, sólo Requisiciones): quien aún no tiene firma
  guardada, la guarda al firmar; cambiarla después sigue igual («Firmar de nuevo»). Si el propietario actúa
  como alguien que nunca ha firmado, la firma que dibuja queda guardada como de esa persona.
- Con Tomar control el bloque no aparece y se ve tal cual la persona atendida. Los permisos de nadie cambian.
- Se reemplazan 7 funciones del módulo copiándolas byte a byte y envolviéndolas (mismo patrón que ADR-134);
  vuelta atrás: `supabase/recovery/20261229000100_sutifinanzas_ver_como.sql`, **antes** de la de la etapa 6.

## H-SUTIFINANZAS-REDISENO — Rediseño de Requisiciones de SUTIFINANZAS, 2026-12-28 / 2026-12-29 (ADR-134)

El propietario aprobó el plan (2026-12-28) y cada etapa. Se cambian las pantallas y se agregan reglas sólo
dentro del módulo: tablas nuevas del módulo y funciones del módulo reemplazadas (copiando la de hoy byte a
byte y envolviéndola); la única regla de tablas existentes que cambia es la del IVA en 2 tablas del módulo.
Decisiones:
- Cada requisición lleva un **monto programado** que captura quien pide; los conceptos pueden pasar de él.
  Quien autoriza lo ve («Pasa de lo programado por …») y, si lo autorizado pasa de lo programado, autoriza
  con un motivo que queda guardado y que ven quien pidió y Finanzas.
- Cada concepto lleva su documento (Cotización, Factura, Ticket o nota, Otro) o «Aún no tengo cotización»
  (quien autoriza ve «Sin cotización»). IVA: 16 %, otro porcentaje entero o Sin IVA.
- **Finanzas hace todo menos autorizar**: revisa antes que quien autoriza («Marcar como revisada» o «Pedir
  corrección»), sin que eso detenga la autorización; si quien pidió corrige, la marca se quita. Pone y cambia
  la fecha límite para comprobar (vencida sólo se marca en rojo); acepta o devuelve comprobantes; clasifica.
- Con un comprobante aceptado, ese concepto ya no lo cambia ni lo quita quien pidió.
- **Reembolsos** (Finanzas paga a quien gastó de su dinero, por lo que se aceptó) y **Devoluciones** (antes
  «Reintegros»: el dinero que regresa a Finanzas por lo no comprado o comprobado de menos). Sólo Finanzas
  los registra (forma Transferencia, Efectivo o Cheque; destinatario; fecha; comprobante obligatorio), los
  corrige o los borra. Una devolución puede marcarse «No aplica». Una devolución pendiente impide terminar el
  seguimiento; la requisición se **cierra al terminar el seguimiento**; si después queda algo pendiente, se
  reabre y al terminarlo otra vez quien pidió recibe de nuevo el aviso de cerrada (así se queda).
- **Valor final** = lo que de verdad usó el proyecto (por concepto autorizado, lo comprobado si su
  comprobación está aceptada o lo autorizado si no; lo quitado o rechazado no cuenta). Se muestra desde la
  primera devolución (registrada o «No aplica»); en el libro, también al terminar el seguimiento. Columna nueva
  «Valor final» en «Requisición», a la derecha de la última que ya existe (ninguna se mueve).
- Avisos push nuevos (Finanzas recibe la nueva requisición y el gasto agregado; motivo de lo que pasa de lo
  programado; comprobante aceptado; fecha límite puesta o cambiada; recordatorio un día antes y el día, a las
  8:00 de Hermosillo). Las correcciones de Finanzas a reembolsos y devoluciones no avisan.
- Al publicar se quita el permiso «Revisa» del propietario.

## H-SUTIFINANZAS-REQUISICIONES-001 — Requisiciones de SUTIFINANZAS dentro de SutiApp, 2026-12-27 (ADR-133)

El propietario decidió (2026-12-27) dejar de pagar Glide y llevar las requisiciones de SUTIFINANZAS a
SutiApp. **Supabase es la fuente única** (`sutifinanzas_private`); el libro «Finanzas» recibe sólo una
copia que nunca toca filas de Glide y que queda apagada hasta que el propietario la habilite. Folio
propio `REQ-AAAA-N` con contador por año (el 1 de enero vuelve a 1; el año evita choques; una copia
duplicada recibe el siguiente número). No se agregan columnas a las hojas: los informes por secretaría
usan la secretaría del gasto y los de «quién captura», la de quien captura. La aprobación es **por
concepto** y con firma (quien autoriza puede autoaprobarse y queda registrado); cambiar o quitar algo
autorizado se pide con motivo y lo decide cualquiera de quienes tengan ese permiso, con historial. Los
permisos se dan por correo en Admin › Permisos (Usuarios, Permisos y Notificaciones van debajo de
SUTIFINANZAS); sólo afiliados activos dados de alta. Avisos por el sistema existente, con textos
editables sólo para requisiciones. Todo detrás de un interruptor apagado (apagado: sólo quien
administra lo ve y los folios son de prueba). La carga histórica queda para después.

Segunda orden del propietario (2026-12-27): las personas se dan de alta con el correo con el que
entran a SutiApp, y debajo de SUTIFINANZAS van dos pantallas más, **Secretarías** y **Claves
presupuestales** (cinco en total). Sus valores viven en Supabase; las hojas «Clave Secretarias» y
«Claves Presupuestales» del libro sólo dieron los valores iniciales. Quien administra agrega, edita y
elimina. Eliminar es una acción humana: se borra y deja de aparecer, sin reglas extra; las
requisiciones ya hechas conservan la clave y el nombre con que se capturaron. No hay historial para
estas acciones. Una clave, nombre, correo o permiso repetido no se bloquea: se guarda y se muestra una
nota visible para que el administrador lo corrija a mano. El libro se actualiza con cada alta, cambio
o baja hecha desde SutiApp (las dos hojas de listas se ubican por clave y nombre). Las columnas de
cálculo de esas hojas quedan para las pruebas manuales del propietario.

Tercera orden (2026-12-27): con **Tomar control** el módulo se comporta tal cual para la persona atendida
(ver, capturar, firmar y autorizar como ella; en el Admin, lo que ambos pueden ver, con los permisos de
SUTIFINANZAS de la persona atendida), para que el propietario pruebe con las cuentas de otros. El
historial conserva la cuenta real; con el módulo apagado, quien opera con «administrar» también puede
probar. Migración `20261227000300`.
Cuarta orden (2026-12-27): el paso 1 dice **«Nombre del proyecto»** (como en Glide) y la partida se sugiere
por lo que se va a comprar: historial de conceptos de Glide (lectura única del libro) + conceptos aprobados
en SutiApp; sin resultados se ofrecen todas. El navegador sólo recibe números de partida. Migración
`20261227000400`; versión v2026122702.
Quinta orden (2026-12-27): la columna A de «Requisición» es **«ID»** (antes «PATROCI»; es la de la relación
con «Gasto por secretaría»). Eliminar una requisición borra **sólo sus filas** (la de «Requisición» y las de
todos sus productos), sin tocar columnas; recuperarla las vuelve a poner; quitar un concepto autorizado
borra la fila de ese producto. Migración `20261227000500`, función v2. Módulo y copia al libro
**encendidos** por orden del propietario («activa ya que se puedan registrar y visualizar las nuevas
requisiciones … conectar todo esto al libro»).
Sexta orden (2026-12-27): alta de los 27 solicitantes de Glide con la secretaría de su cargo, siempre con
el correo de **su cuenta de SutiApp** (no el de la lista).
Séptima orden (2026-12-28): interruptor **«Mostrar en Inicio»** en Admin › SUTIFINANZAS › Permisos, para
probar sin que todos vean la tarjeta. Oculta, la tarjeta sólo aparece a quien administra SUTIFINANZAS y, con
Tomar control de alguien con «administrar», a la persona atendida; las requisiciones siguen funcionando
igual. Lo cambia sólo «administrar». Migración `20261228000100`; versión v2026122801.
Octava orden (2026-12-28, «Opción B»): con el interruptor apagado, **Tomar control muestra exactamente lo que
ve la persona atendida** (si ella administra, ve la tarjeta; si no, no). Se quitó la excepción que la mostraba
a quien administra al atender a cualquiera. Migración `20261228000200`; versión v2026122802.
[Auditoría](audits/H-SUTIFINANZAS-REQUISICIONES-001.md).

## H-FINANCE-SERVICE-SUSPENSION-002 — Copos de nieve en el aviso de Finanzas, 2026-12-17 (ADR-132)

El propietario pidió (2026-12-17) copos de nieve cayendo dentro del aviso de servicios suspendidos.
Como el mismo aviso puede servir para otras ocasiones, también pidió un interruptor en el panel para
activarlos o desactivarlos. El interruptor «Copos de nieve en el aviso» vive en el acordeón
«Suspensión temporal de servicios» de Admin › Finanzas · Solicitudes, en la misma autoridad
(`finance_suspension_private.settings.snow`). Se guarda con su propia RPC, con el mismo permiso y el
mismo control de versión, y está encendido por omisión. Los copos son decoración generada en código
(EXEMPT del registro de recursos) y quedan quietos con «reducir movimiento».
[Auditoría](audits/H-FINANCE-SERVICE-SUSPENSION-002.md).

## H-FINANCE-SERVICE-SUSPENSION-001 — Suspensión temporal de los servicios de Finanzas, 2026-12-17 (ADR-131)

El propietario decidió (2026-12-17), por las vacaciones del personal, que la pantalla Finanzas quede
bloqueada salvo **Ahorrar** e **Invertir**, que conservan exactamente su funcionamiento. Préstamo,
Membresías, Recomendado y todo programa de la lista (Suti Auto, Renta Car, Terrenos, Farma, Cirugías,
Tours, etc.) muestran un aviso breve con el diseño del pop-up de Inicio. Decisiones 1A–6A: el buscador
y el filtro funcionan y el aviso sale al tocar un resultado; Ahorro en la lista seguiría abierto (hoy
no se muestra); un formulario abierto antes del bloqueo no se envía (aviso); el resto de la app no
cambia; el encargado lo apaga **a mano** (sin fecha automática); lo administran quienes entran a
Admin › Finanzas · Solicitudes (`program_requests.read` para ver, `.write` para cambiar, módulo
`finanzas`; hoy son las mismas 6 personas). En ese panel, el acordeón «Suspensión temporal de
servicios» tiene el interruptor (con confirmación), el texto del aviso (título, mensaje, fecha de
regreso —el día de la semana se calcula—, agradecimiento y firma) y la lista de personas con acceso a
todos los servicios, buscadas por nombre o folio (`numero_control`); «Quitar acceso» las bloquea de
nuevo. Autoridad única: esquema privado `finance_suspension_private` (ajustes, excepciones con
historial y bitácora de eventos) leído por RPC. La seguridad real es un trigger `BEFORE INSERT` hermano
de `zz_finance_request_block` en `program_requests` (mismo alcance: préstamo, programas, membresías y
nómina; Marketplace ordinario abierto) y otro en `farma_private.requests`. Las solicitudes de Ahorro e
Inversión no pasan por esas tablas. Se instala apagado. [Auditoría](audits/H-FINANCE-SERVICE-SUSPENSION-001.md).

## H-SAVINGS-JC-INFORME-001 — Hoja «Informe Ahorro» en el Excel del Reporte JC, 2026-12-17 (ADR-130)

El propietario decidió (2026-12-17) que el Excel del Reporte JC lleve al final la hoja «Informe Ahorro».
Incluye a todos los ahorradores, también los futuros. A y B son el folio y el nombre del sistema. C–M son
idénticas al archivo del propietario «Para informe Ahorro» (valores al 01-07-2026), sin notas en L; quien
no venía en el archivo lleva en M su saldo inicial del sistema, en gris. Después va un bloque de cinco
columnas por periodo, para siempre: Ahorro, Retiros (con nota de importe, tipo y fecha), Rendimiento
(«Pendiente» hasta abonarse), Subtotal y Saldo. Los cortes son del 05-07-2026 al 07-01-2027 y luego
08-ene–07-jul / 08-jul–07-ene. Saldo = anterior + Ahorro + Rendimiento − Retiros + Ajustes (con nota). El
último saldo debe ser el de hoy; si no, va en rojo con el saldo real en la nota. Un retiro que el
archivo ya cuenta en L no se resta otra vez. La historia C–M se guarda una vez en tablas privadas (sólo
agrega) y la lee la Edge con el mismo permiso del Excel. Sin historia, el Excel es el de hoy. Publicado
el 2026-12-17 (Edge v4). [Auditoría](audits/H-SAVINGS-JC-INFORME-001.md).

## H-LOAN-APPROVAL-SEALED-CRITERION-001 — Un cambio de criterio no invalida solicitudes pendientes, 2026-12-17 (ADR-129)

El propietario decidió (2026-12-17) que autorizar más monto a una persona —subiendo y bajando el criterio
de su grupo— no debe bloquear las demás solicitudes: se quedan como están. Una solicitud enviada se
autoriza con las condiciones que firmó (monto, plazo, tasa, fondo y máximo), aunque después se publique
otra versión del mismo criterio, incluso si las condiciones firmadas son mejores que las vigentes. Aplica
sólo si la versión firmada está `EXPIRED` y su linaje tiene exactamente una versión vigente con el mismo
fondo, programa y segmento. También se autoriza como se firmó si la persona cambió de categoría (mismo
sindicato), con criterio vigente o reemplazado; proceso, sindicato y categoría escritos son los actuales.
Siguen pidiendo nueva solicitud: criterio eliminado, fondo o programa apagado, versión ambigua y cambio
de sindicato. Sin aviso, pantalla ni paso nuevo.
No se hace el monto máximo por persona. [Auditoría](audits/H-LOAN-APPROVAL-SEALED-CRITERION-001.md).

## H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 — Retiros del Reporte JC como entregados, 2026-12-16 (ADR-128)

El propietario decidió (2026-12-16) que la ventana «Retiros» del Reporte JC sea la base principal de
administración y control de retiros: guardar o corregir un retiro ahí lo da por entregado, sin ventana
de permiso, solicitud, aprobación ni bloqueo por préstamo. Se captura fecha de entrega, importe, tipo
(Completo / Parcial / Extraordinario) y «¿Seguirá ahorrando?» (obligatoria con Completo; Parcial y
Extraordinario siempre «Sí»); Extraordinario exige motivo. Completo + «No» con fecha desde el
05-07-2026 da de baja la inscripción desde el día siguiente; antes de esa fecha la respuesta es sólo un
dato, y una corrección posterior no reactiva (la baja se revierte por separado). Préstamo atrasado y
saldo negativo sólo avisan. Una solicitud aprobada de la app se entrega desde la ventana con el mismo
movimiento que la entrega normal (`WITHDRAWAL` de capital, solicitud `SETTLED`, auditoría `SETTLE`),
sin ventana de retiro, constancia de préstamos ni guardia de aportaciones (decisión del propietario).
La captura sigue escribiendo su `ADJUSTMENT`; Historial de retiros y el Flujo de efectivo la muestran
como retiro pagado (sin cambiar saldos ni flujo neto). Sin PDF. Migración reversible con guardia de
md5 y respaldo privado; Edge nueva de sólo lectura `savings-jc-loans` para el aviso de préstamo.
[Auditoría](audits/H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001.md).

## H-SAVINGS-JC-YIELD-001 — Columna «Rendimientos» del Reporte JC, 2026-12-15 (ADR-127)

El Reporte JC fallaba a propósito ante cualquier `YIELD_CREDIT` (`SAVINGS_JC_UNSUPPORTED_MOVEMENT`)
porque no había columna aprobada; abonar el rendimiento de julio–diciembre 2026 lo habría dejado sin
funcionar. El propietario pidió preparar la columna (2026-12-15). Siguiendo ADR-126 (cada rendimiento
con su periodo), el reporte tiene una columna de sólo lectura por semestre desde julio 2026
(«Rendimientos jul–dic 2026», …) entre las fechas y Retiros: la suma de los `YIELD_CREDIT` del periodo
(llave `PERIOD_YIELD:<periodo>:<persona>`), o «Pendiente» mientras el periodo no abone ni excluya a la
persona (mismo criterio que `annual.closed` de la proyección del ahorrador). La identidad pasa a
`Saldo inicial + fechas + Rendimientos − Retiros + Ajustes = saldo`, al centavo; el saldo inicial ya
trae el rendimiento al 30 jun 2026. `HOLD_SETTLEMENT` y un `YIELD_CREDIT` sin periodo siguen fallando
de forma visible. Sólo cambia `savings_jc_private.report(uuid)` (sustitución exacta con guardia de
md5 y respaldo privado), la Edge `savings-jc-report` (compatible con ambas respuestas), la cuadrícula y
el importador (la columna se informa como «Se toma del sistema»). Sin cambios de datos, saldos,
escritores ni permisos. [Auditoría](audits/H-SAVINGS-JC-YIELD-001.md).

## H-SAVINGS-YIELD-PERIODS-001 — Rendimiento por periodo, 2026-12-15 (ADR-126)

La tarjeta roja de Admin › Ahorro › Personas decía «Rendimiento incluido» sin fecha y se leía como lo
ganado de julio a diciembre, cuando es el rendimiento que trajo la hoja de Google hasta el 30 jun 2026
(apertura certificada del 2026-09-06). El propietario aprobó la imagen de la propuesta y su publicación
(2026-12-15): el rendimiento se muestra por periodo, cada uno con su fecha — «Rendimiento al 30 jun 2026»
y una línea por semestre posterior (monto abonado, «$0.00 · Sin rendimiento en este periodo» o
«PENDIENTE · Se calcula al cierre del semestre») — en la tarjeta roja y en «Importes que verá el
ahorrador»; en la pantalla del ahorrador el semestre en curso dice «Se calcula al cierre del semestre».

Sólo presentación. Los montos salen de la proyección canónica del ahorrador (`period_balances` por origen
y `annual` por semestre, vía `get_admin_savings_publication_account_preview`, `savings.read`); el
frontend no calcula rendimiento. El desglose se muestra únicamente si suma al centavo el rendimiento del
saldo y nada queda sin atribuir; si no, «Rendimiento total». Sin migración, sin Edge, sin cambios de
permisos ni de flujos. [Auditoría](audits/H-SAVINGS-YIELD-PERIODS-001.md).

## H-SAVINGS-SAVER-REMOVAL-001 — Eliminar de Ahorro, 2026-12-15 (ADR-125)

El propietario hizo pruebas de Ahorro con usuarios reales de la SutiApp que no son ahorradores y los
dejó correr para ver crecer el saldo. Pide un botón que los quite de la base de ahorradores junto con
su saldo, sin que vuelvan a salir en el Reporte JC: «simplemente eliminarse de ahorradores y ya».
Decisiones (2026-12-15): (1) cualquier persona con acceso a la pantalla Ahorro puede eliminar
(`savings.read`); (2) se guarda una copia de respaldo oculta; (3) basta con un «Sí, eliminar»; (4) si
la persona tiene un préstamo activo, no se elimina.

Es una excepción autorizada al ledger append-only (INV-176) y a la regla de no borrar historia: no
corrige inconsistencias, retira a una persona completa por decisión del propietario. El borrado ocurre
en una sola transacción (`savings_removal_private.remove`) que recorre 38 pasos de hijos a padres y
borra sólo filas ligadas a la persona por id o por su Folio exacto (cuenta, inscripciones, movimientos,
solicitudes, planes, recibos, beneficiarios, capturas y retiros del Reporte JC, bitácora y sus filas de
las hojas de Google importadas). Los cuatro guardias de historia siguen rechazando todo UPDATE y todo
DELETE salvo un DELETE dentro de esa transacción (marcador local `savings_removal.txid` =
`txid_current()`). La copia de respaldo es una fila de `savings_registration_removal_archive` (la del
retiro del 2026-09-21; los lectores históricos ya la cuentan) con cada fila borrada y los contextos de
documentos archivados; `savings_removal_private.restore(archive_id)` la devuelve a mano, byte por byte.
Afiliados, la cuenta de la SutiApp y los documentos de Afiliados no se tocan; la persona puede volver a
«Unirme».

Préstamo activo: la autoridad es «HISTORIAL P V2», leída en vivo por la Edge `savings-saver-removal`
con el mismo lector que el retiro (`loan-status.js`, copia idéntica). AL CORRIENTE o SALDO ATRASADO en
cualquiera de sus Folios bloquea; si la hoja no se puede leer o sus datos no cuadran, tampoco se
elimina. El servidor (`service_savings_saver_removal`, sólo `service_role`) vuelve a validar la lectura
(reciente, de exactamente sus Folios, estados conocidos). El botón vive al final de la ficha de la
persona en Personas/Atención; el aviso dice nombre, folio y saldo. Rollback:
`supabase/recovery/20261215000100_savings_saver_removal.sql` (restaura los guardias byte por byte y
retira las funciones; conserva respaldos y `restore`) tras revertir frontend y Edge.

## H-DOCUMENT-SIGNER-REMOVAL-001 — Eliminar firmantes, 2026-12-08 (ADR-124)

El propietario pide eliminar firmantes en Admin › Documentos y Firmas y que dejen de aparecer en los
PDF. Decisiones: (1) los PDF ya emitidos se quedan como están (no hay reemisión masiva); (2) cualquier
cantidad de firmantes es válida, incluso ninguna: quitar a alguien nunca bloquea ni hace fallar la
generación, y sin firmantes el PDF se genera sin bloque de firmas; (3) cambio quirúrgico.

«Eliminar» es un retiro, no un borrado: `document_private.signer_removals` (1:1 por persona, privada,
inmutable, sin grants) marca a la persona; sus versiones, imagen de firma, registros y PDF emitidos se
conservan. `REMOVE_SIGNER` (permisos existentes `signers.write` + `config.write`) agrega una versión
nueva de cada configuración vigente que la incluía, sin ella y con el resto en su orden. El resolutor
omite a personas retiradas aun en configuraciones anteriores, así que un PDF nuevo nunca las imprime.
Una persona retirada no puede editarse ni volver a asignarse. El botón vive en «Editar firmante» con
confirmación que lista los documentos afectados y avisa cuáles quedarán sin firmantes.
Rollback: `supabase/recovery/20261208000200_document_signer_removal.sql` (sólo antes de que exista
historia de retiros o configuraciones sin firmantes) tras revertir frontend y Edge.

## H-SAVINGS-JC-IMPORT-001 — Importar en el Reporte JC, 2026-12-08 (ADR-123)

El propietario agrega «Descargar plantilla» e «Importar» al Reporte JC para corregir a muchos
ahorradores con un Excel; el archivo es la verdad. Decisiones: identifica por Folio; vacío = sin
cambio, 0 = cero; folios ausentes no cambian. La plantilla no lleva nombre: Nombre y Tipo vienen de
Afiliados y Proceso del registro del ahorro. Se acepta el Excel completo del Reporte JC (sus demás
columnas «se toman del sistema»). Sólo fechas desde el 05-07-2026 (antes ya está en el saldo
inicial; nada de 2024). No se importan, y se listan con su renglón y motivo: folios inexistentes o
sin inscripción, fechas fuera del proceso de la persona y datos inválidos. Antes de aplicar se ve
un resumen (montos, personas, diferencia total) y la lista por persona. Permiso: `savings.approve` +
`savings.write`.

Cada monto se guarda con el mismo escritor que la edición de una celda (misma captura, movimiento del
ledger y auditoría), así que todas las vistas coinciden como con una edición manual. El servidor
compara de nuevo con el valor actual y sólo escribe lo distinto; cada monto lleva su clave, así que
reintentos y archivos repetidos no duplican nada. Lotes de 20 por el límite de 8 s de la API.
Rollback: `supabase/recovery/20261208000100_savings_jc_import.sql` tras revertir el frontend; retira
las dos funciones y conserva lo importado como capturas normales.

## H-SAVINGS-JC-EDITABLE-001 — Reporte JC editable, 2026-12-07 (ADR-122)

El propietario convierte «Reporte JC» en una pestaña de Admin › Ahorro con la hoja «Ahorro» editable
como Excel. Decisiones: el valor capturado es definitivo; sin motivo, diálogo, deshacer ni bloqueos
(negativos, semestres cerrados y retenciones permitidos; gana la última escritura); sólo se rechaza
el dato inválido; negativo en rojo; todo coincide en todas las vistas (JC, Excel, Resumen, Personas,
Historial, conciliación, RH y app del afiliado) sin filas de corrección ni alertas; auditoría
invisible. Saldo inicial editable; retiros en su propio registro (no en Ajustes); Revisado como en la
maqueta. Ver con `savings.reports`; editar con `savings.approve` + `savings.write`. Se ocultan
antecedentes, revisión de importación y certificación sin borrar datos.

Cada captura es una fila append-only y, si cambia el importe, un movimiento nuevo del ledger
(claves `SAVINGS_JC_*`) más un evento en `savings_audit_events`; nunca se edita el snapshot ni un
movimiento existente. Los 14 lectores se parchean con reemplazos exactos protegidos por huella y
respaldados en `savings_jc_private.function_backup`. Los descuentos automáticos ya no fallan con
saldo negativo. No hay rendimientos pagados, así que una captura no cambia ninguno. SICOF y flujo de
efectivo fuera de alcance. Rollback: `supabase/recovery/20261207000100_savings_jc_capture.sql` tras
revertir el frontend; conserva todos los datos.

## H-SAVINGS-JC-REPORT-001 — Reporte JC de Ahorro, 2026-11-27 (ADR-121)

El propietario pide un botón «Reporte JC» junto a «Historial» en Admin › Ahorro que descargue un
Excel actualizado con dos hojas: **Ahorro** (Folio, Nombre, Proceso, Tipo de empleado, Saldo (HOY),
Saldo inicial, una columna por fecha de descuento desde el 05-07-2026, Retiros y Ajustes) y
**Retiro** (retiros por fecha). Decisiones del propietario: la base es Supabase; el saldo inicial es
el saldo con el que todos inician tras las entregas del cierre de junio 2026; sólo fechas ya
vencidas; todos los ahorradores; columnas Retiros y Ajustes para que cada fila cuadre; en la hoja
Retiro todos los retiros desde febrero, con «Se descuenta en»; un retiro aprobado sin entregar no
se resta; proceso «xxxx» → proceso actual. Jubilado y pensionado son una sola categoría en Afiliados.

Se reutiliza el patrón del Reporte RH (función de lectura `get_admin_savings_jc_report`, permiso
`savings.reports`, Edge `savings-jc-report` con JWT del usuario). El archivo se genera sólo si cada
fila reproduce el saldo del ledger; los movimientos sin columna aprobada (rendimientos, retenciones)
detienen el reporte con aviso visible en lugar de ocultarse. No cambia ningún dato, regla ni permiso
de Ahorro. Rollback: `supabase/recovery/20261127000100_savings_jc_report.sql`, borrar la Edge y
revertir el commit del frontend.

## H-AFFILIATE-DOSSIER-PROGRAMS-001 — Expediente completo por programa y Ahorro, 2026-11-20 (ADR-117)

El propietario observa que el expediente completo sólo mostraba préstamos y decide: una carpeta por
programa (Préstamos, Membresías, Tours, y así sucesivamente) con subcarpetas por solicitud; Ahorro
incluido de la misma forma y siempre al final; la pestaña Solicitudes también lista Ahorro; el ZIP
de una carpeta se llama «folio + espacio + nombre completo» y, sin folio, «nombre de la carpeta +
nombre completo».

Las solicitudes de programas ya vienen en `get_admin_affiliate_workbench` (ADR-116). Las de Ahorro
viven en `public.savings_requests` (legacy protegido): se agregan a esa misma consulta, sólo lectura,
únicamente si la cuenta ya recibe solicitudes (lista de 3 por `auth_user_id`) y además tiene la
autoridad vigente de Ahorro (`savings.read` + `admin_module_boundary(['savings'])`), la misma que
`document-access` exige para la evidencia `SAVINGS`. No cambia ninguna fila, regla, cálculo ni
permiso de Ahorro. Los documentos se listan con `list_document_evidence` /
`list_generated_document_evidence` del dominio correspondiente. De 76 solicitudes de Ahorro, 73
ingresos no tienen archivos guardados (su autorización PDF nunca se generó); se muestran sin archivos.
Rollback: `supabase/recovery/20261120000200_affiliate_savings_requests_in_workbench.sql` (vuelve a
ADR-116) más revertir el commit del frontend.

## H-AFFILIATE-EXPEDIENTE-MODAL-001 — Ficha flotante y expediente completo de Afiliados, 2026-11-20 (ADR-116)

El propietario pide, con los diseños `Afiliados.dc.html` y `Main.dc.html` como referencia de
interfaz (no de comportamiento), que la ficha del afiliado se abra flotante sobre el padrón y que
exista un expediente completo con todas las solicitudes de préstamo, descargable en ZIP.
Decisiones del propietario: conservar todas las funciones, botones y permisos actuales; sin
bitácora por descarga; descargar ZIP = quien puede editar afiliados (`affiliates.write`); la
pestaña Solicitudes de la ficha y los expedientes de préstamos sólo para
tres cuentas indicadas por el propietario (resueltas en la migración); sin estado «Por
vencer» (los documentos no tienen vencimiento); la versión válida es la publicada en GitHub.

Las tres cuentas son «Administrador principal», igual que una cuarta persona, por lo que la regla
no puede expresarse por rol. Se crea `affiliate_loan_dossier_private.viewers` (por
`auth_user_id`; el correo sólo resuelve la cuenta confirmada al aplicar, INV-190), fuera del
contrato protegido de permisos globales (INV-189 intacto: sin roles, asignaciones, catálogo,
RLS ni Storage). `get_admin_affiliate_workbench` cambia en dos puntos: `capabilities.requests`
exige además `affiliate_loan_dossier_private.allowed()` y cada solicitud trae
`requested_amount`. Admin Finanzas y Solicitudes no cambian. Consecuencia aceptada: los accesos
directos de esa pestaña (Solicitudes generales, financieras, Caja de Ahorro) sólo los ven esas tres
personas; el resto llega a esos módulos desde el menú. Cambiar la lista es una operación de base de
datos (no hay pantalla para ello). El expediente completo reutiliza
`list_admin_affiliate_documents`, `list_document_evidence`, `list_generated_document_evidence`
y `document-access`; el ZIP se arma en el navegador (JSZip ya cargado) con los archivos que la
cuenta ya puede abrir. Rollback: `supabase/recovery/20261120000100_affiliate_loan_dossier_access.sql`
más revertir el commit del frontend.

## H-AFFILIATES-GOOGLE-SHEET-001 — Afiliados SUTISSSTESON en Google Sheets, 2026-11-19 (ADR-115)

El propietario pide ver en una hoja de Google
(`1a9Qc8Zu2OZGNsCWCwOkWClCJfYvDem4Zlio3GNK1SLA`) a todos los afiliados cuya columna AD
(`financial_union_code`) dice exactamente «SUTISSSTESON», activos y de baja (incluye sin estatus
y archivados), con las 36 columnas del Excel de afiliados y encabezados en español aprobados.
Decisiones del propietario: un botón «Abrir en Google Sheets» en Admin › Afiliados actualiza la
hoja con los datos al momento del clic y la abre; la hoja es de solo lectura y el propietario
decide con quién la comparte (autoriza expresamente esta salida de PII hacia Google); sin
bitácora; el Excel del panel queda exactamente igual; en Supabase no se borra ni modifica nada.

Autoridad sin cambios: `public.affiliates` sigue siendo la única fuente. La hoja es una copia
derivada y reemplazable; nunca se lee de vuelta. Edge Function nueva `affiliates-google-sheet`
(`verify_jwt`, permiso `data_exports.read`) que sólo lee Supabase y escribe una pestaña dedicada
«Afiliados SUTISSSTESON» de esa hoja fija con un único `batchUpdate` atómico. Reutiliza la
cuenta de servicio existente `sutifinanzas-reader@…` con alcance `spreadsheets`: sólo puede
escribir donde el propietario la haga Editor. Sin migración.

Estado: Edge Function `affiliates-google-sheet` v1 desplegada (ACTIVE, `verify_jwt`) y verificada
en vivo el 2026-11-19: anónimo 401, admin 200 con 719 filas, huella de `public.affiliates` idéntica
antes y después. Frontend publicado con autorización del propietario el 2026-11-19 (commit
88184cf, bundle `affiliates-google-sheet-20261119-001`, SHA-256 servido = local); el propietario
confirmó que la pestaña aparece en su hoja.

## H-SUTIAPP-VOTACIONES-CONSULTAS-004 — Votaciones y consultas, 2026-11-19 (ADR-114)

El propietario pide que el módulo de Votaciones sirva también para consultas que no son
votaciones («¿tienes hijos menores de edad?», confirmación de asistencia), sin modificar lo
existente. Decisiones del propietario: se mantiene una sola pregunta al aire activada por el
encargado (ADR-112 intacto); cada tarjeta tiene su propio título y textos editables en Admin
(etiquetas abierta/cerrada, mensaje y detalle al cerrar, pie, confirmación, aviso); el tipo
«Votación»/«Consulta» sólo sugiere textos; la fecha de cierre es opcional por consulta y, sin
ella, la consulta deja de recibir respuestas sólo al apagar la pregunta u ocultarla (sin botón
«Cerrar»); cada pregunta es de opciones (Sí/No con nombres editables y opciones agregables, el
afiliado elige una) o de respuesta libre (máx. 500 caracteres); cada pregunta decide si su
respuesta es definitiva o puede cambiarse mientras está al aire; sólo un administrador borra
respuestas (VER); la pantalla en vivo muestra sólo el conteo de respuestas libres y los textos
se consultan en VER y Excel; el menú pasa a «Votaciones y consultas».

Autoridad sin cambios: `voting_consultations`, `voting_questions`, `voting_votes` y
`voting_live_state`. Todo es aditivo; los valores por defecto reproducen el comportamiento
anterior y las consultas existentes conservan textos, Sí/No/Abstención y formato de Excel.
Punto de restauración: tag `restore/pre-votaciones-consultas-20261119` y tablas
`voting_restore_private.*_20261119`. Véase la evidencia en
`docs/qa/evidence/voting-consultas-20261119/`.

Estado: migración `20261119000100` aplicada y verificada el 2026-11-19 con autorización del
propietario; frontend `voting-consultas-20261119-001` publicado en la misma fecha.

## H-FINANCIAL-MOSTRAR-OVERRIDE-001 — excepción autorizada, 2026-11-06

El propietario solicita que el administrador pueda seleccionar MOSTRAR para
reglas/fondos que figuren No disponibles por la política automática, conservando
la elegibilidad y las funcionalidades existentes. Esta instrucción sustituye
exclusivamente la prohibición de MOSTRAR del corte H-LOAN-DATED-FUND-CUTOFF-001.
AUTO conserva el cierre inclusivo un mes antes del vencimiento; OCULTAR conserva
su efecto. MOSTRAR no publica borradores, reactiva catálogos deshabilitados,
modifica fechas/tasas/plazos ni elude sindicato, categoría, Ahorro o validación
de cotización. Se reutiliza visibility_mode y su writer autorizado con motivo,
auditoría e invalidación de simulaciones temporales. No se modifica ninguna
solicitud enviada, préstamo aprobado, pago ni histórico.

Estado: SQL y Edge v68 publicados y verificados el 2026-11-06. Las tres reglas
MOSTRAR del propietario están AVAILABLE; 151 reglas no seleccionadas preservadas.
Publicación de interfaz en curso; ver evidencia de activación.
Véase [auditoría](audits/H-FINANCIAL-MOSTRAR-OVERRIDE-001.md).

## H-LOAN-JANUARY-FUNDS-001 — ampliación autorizada de adelantos, 2026-10-20

El propietario autorizó continuar con Incentivos trimestrales del 15/01/2027 y
15/01/2028: Base, SUTISSSTESON/SUEISSSTESON/SITISSSTESON, máximo $10,000, tasa
quincenal 6%, un pago, AUTO y motor/calendario/cierre vigentes. Son dos fondos
y seis reglas nativas, sin duplicar ni modificar los 14 fondos ya existentes.
La fila Eventuales/SUTISSSTESON/30/11/2026 ya coincide con la tabla del propietario.
Los seis conceptos ausentes de abril quedan expresamente excluidos; el 15 de
abril de ambos años sigue siendo Incentivos trimestrales, sin renombrarlo.

Los conteos 146 reglas/35 fondos/3 programas de ADR-065 e INV-110 se conservan
como certificación de la importación histórica. No constituyen un máximo del
catálogo administrable: se permiten estas seis reglas nativas auditadas, sin
fabricar fila/hash legacy ni alterar Google, solicitudes o fórmulas. Supabase
conserva la autoridad única y el mismo batch activo. Estado de aplicación y
evidencia en [la auditoría](audits/H-LOAN-JANUARY-FUNDS-001.md).

## H-AFFILIATE-CONTROL-CHANGE-001 — 2026-10-14 — autorización de alcance

El propietario solicita permitir corregir numero_control y mostrar los registros
afectados para su revisión/corrección manual. Precisa: sólo administradores o
encargados desde Admin; los afiliados no pueden cambiar números propios ni ajenos.
La implementación reutiliza affiliates.read + affiliates.write y el límite backend
del módulo Afiliados; no concede permisos nuevos por cargo ni por ser afiliado.

Esta instrucción permite una corrección explícita auditada del valor vigente bajo
ADR-017/INV-017: conserva TEXT, ceros, UUID, Auth e historia. No autoriza reemplazo
global de números, correcciones automáticas financieras, reescritura de documentos
emitidos ni cambios Google. El informe tiene alcance verificable y distingue las
fuentes no inspeccionadas. Backend instalado y verificado el 2026-10-15; pantalla publicada y verificada.
Evidencia: [auditoría](audits/H-AFFILIATE-CONTROL-CHANGE-001.md).

Publicación autorizada explícitamente por el propietario el 2026-10-15, después
del bloqueo automático inicial; commit 17d106e desplegado y verificado.

## H-LOAN-DATED-FUND-CUTOFF-001 — límite de nómina autorizado, 2026-10-05

El propietario ordena ocultar los fondos con fecha desde un mes calendario antes
de su vencimiento, inclusive en America/Hermosillo. MOSTRAR no puede eludir ese
límite. Ejemplo: vencimiento 15/10/2026, último día visible 14/09/2026 y oculto
desde 15/09/2026. Si el mes anterior carece del día, se usa su último día.
Cada fondo oculto deja de aportar su máximo a «Préstamo disponible», mediante
la suma derivada existente. Fondos sin fecha, horizonte inicial, perfil,
autorizaciones de Ahorro, importes/tasas y contratos históricos se conservan.
Esta decisión sustituye únicamente la capacidad anterior de MOSTRAR para
ignorar el límite final de fondos fechados; no cambia la autoridad Supabase.
Implementación publicada y verificada: migración 20261005000100, Edge v62,
140 verificaciones aisladas y comparación autenticada live PASS. El bloqueo
inicial HTTP 401 quedó resuelto. Véase la auditoría del mismo identificador.


## H-SICOF-SAVINGS-AUTHORITY-001 — instrucción permanente, 2026-10-04

El propietario ratifica: «Los valores descritos en el ahorro que se encuentran en Supabase de los ahorradores son correctos y de no serlo quien debe corregirlos es la encargada del programa no tú, estos valores tómalos como válidos».

Los lectores y cálculos de Ahorro/SICOF deben consumir los valores existentes como válidos, incluidas las aportaciones históricas registradas. No exigir de nuevo al propietario que los confirme, certifique o concilie ni invalidarlos porque falta una comparación con un importe esperado histórico. La encargada conserva la responsabilidad de corregir mediante el flujo existente; el agente no modifica valores para hacerlos coincidir con expectativas.

Esta decisión ratifica la autoridad Supabase y la aceptación previa de importes programados de H-SAVINGS-AUTO-CONTRIBUTIONS-001. Prevalece sobre cualquier interpretación anterior del agente que trate los valores existentes como dudosos. No cambia el significado de un campo, no transforma aportación en saldo ni inventa fechas, importes ausentes o rendimientos; los cálculos se derivan de las fechas y valores registrados. Se conservan identidad, permisos, reglas de participación, retiros y separación capital/rendimiento. No autoriza reescrituras financieras ni Google. No volver a solicitar esta misma decisión.

## Resolución guiada de autorizaciones — 2026-09-28

H-LOAN-APPROVAL-GUIDED-RESOLUTION-001. El propietario elige expresamente exigir
una nueva solicitud con las condiciones actuales cuando las condiciones de una
solicitud anterior ya no permiten autorizarla. No se permite aprobarla conservando
condiciones vencidas ni cambiar su captura. Finanzas puede revisar el bloqueo,
confirmar su cancelación con motivo preparado y continuar en atención asistida
con el permiso existente. La nueva solicitud requiere sus propios términos, firma
y validaciones. La revisión previa no escribe datos ni sincroniza Google.



## Motivo opcional en Afiliados — H-AFFILIATES-OPTIONAL-REASON-001 — 2026-09-24

El propietario ordena quitar la obligatoriedad en los seis lugares de Afiliados.
Alta, edición, estado, archivo/restauración, carga/reemplazo documental y atención
asistida aceptan motivo vacío o de 1–500 caracteres, recortado. No se inventa una
justificación automática. Persisten actor, fecha, acción, cambios, permisos,
versión optimista y auditoría; asistencia conserva actor/contexto, sesión, TTL y
no anidamiento. Esta decisión sustituye sólo la exigencia de 8–500 caracteres de
los contratos previos de estas siete RPC. Otras pantallas mantienen sus guardas UI;
las RPC compartidas de documento/asistencia aceptan vacío. Otros writers conservan
sus validaciones de motivo. No autoriza editar historia, Google o cálculos.
Estado de implementación y despliegue: [auditoría](audits/H-AFFILIATES-OPTIONAL-REASON-001.md).

## Adelantos: interés y gasto por el mismo calendario — 2026-09-23

OWNER confirma explícitamente $10,000 × 6% × 6 quincenas = $3,600 de interés,
más $90 administrativos y capital: $13,690 en un solo pago. Autoriza implementación
quirúrgica con «ASÍ ES, HAZLO DE FORMA QUIRURGICA». Mantiene fecha de solicitud,
exclusión 2025 e históricos intactos. Se cambia sólo el interés de nuevos adelantos
fechados de 2026 en adelante; no el motor general, tasas ni gasto administrativo.
Versión V3 de sesión evita confirmar una cotización anterior; aprobación conserva
el resultado capturado. OWNER autoriza «PUBLICALO» para la lista 2026–2028;
migración 20260923000200 y Edge v52 aplicados, con historial intacto. Se identifican
22 fondos configurados y 11 ausentes. OWNER enviará Excel con las condiciones
faltantes; no se crean reglas por inferencia ni se reabren fechas vencidas.
[Auditoría](audits/H-LOAN-ADVANCE-INTEREST-001.md).

## Adelantos — fecha base confirmada por OWNER, 2026-09-22

H-LOAN-ADVANCE-ADMIN-FEE-001: una liquidación única conserva los cargos
administrativos de todos los periodos hasta el vencimiento (seis quincenas = $90).
OWNER excluye 2025 y aclara: «el calculo de HOY corresponde a la fecha en que el
usuario solicita el prestamo». La implementación cuenta fechas de nómina
posteriores a la solicitud hasta el vencimiento inclusive, con 15/30, 28 en febrero
y día 05 mensual según categoría. La aprobación conserva la captura original.
OWNER autorizó «haz commit publicalo». Migración 20260922000300 y financial-legacy
v51 aplicadas el 2026-09-22; registro únicamente de esta nueva migración.
Google y solicitudes históricas intactos. [Auditoría](audits/H-LOAN-ADVANCE-ADMIN-FEE-001.md).

## ADR-113 — Tasas y enganches por producto de programa — 2026-09-22

OWNER solicita tasas por artículo de `program_catalog_items`, opcionalmente por
sindicato/categoría, heredando Caja Chica si no configura excepción; mismo fondo,
simulador/solicitud/Google coherentes y enganche obligatorio de monto o porcentaje.
Autoriza implementación con «hazlo de forma quirurgica» y despliegue/publicación
con «Si hazlo y publicalo». Migración 20260922000200 y financial-legacy v50 aplicados
el 2026-09-22: datos protegidos preservados, configuraciones iniciales NULL y
herencia de Caja Chica verificada en producción. Frontend v278 publicado en Pages.

Se agrega configuración al mismo artículo, sin maestro financiero duplicado.
Excepción focal a INV-059/ADR-037 y a la herencia exclusiva de tasa de ADR-087;
las demás fronteras permanecen intactas. JSONB NULL hereda; cero significa 0%.
El motor, gastos, calendario, elegibilidad y máximos permanecen existentes.
Una tasa sindicato+categoría prevalece; conflictos individuales se rechazan hasta
configurar la combinación. No se elige una prioridad de negocio por inferencia.
Enganche mínimo = max(requisito del artículo, precio autorizado menos máximo).

Una sola resolución SQL alimenta el simulador y writer atómico. Condiciones/resultados
quedan sellados; cambios posteriores no reescriben historia. El envío Google de
ADR-106 ya lee el resultado de la solicitud y no necesita cambios. Sin edición de
Apps Script, fórmulas, triggers Google, saldos, históricos ni tasas de préstamos ordinarios.
Recovery verifica definición exacta y se niega ante configuración/historia posterior;
en ese caso corresponde reparación hacia adelante, nunca pérdida de datos.
Evidencia: [H-PROGRAM-PRODUCT-FINANCING-001](audits/H-PROGRAM-PRODUCT-FINANCING-001.md).

## H-SAVINGS-P0-WITHDRAWAL-SETTLEMENT-001 — Reglas OWNER, 2026-09-20

HISTORIAL P V2 es autoridad de préstamos: D Folio exacto, C préstamo, G fondo,
X uniforme en todas las filas de cada préstamo. Revisar todos los préstamos:
LIQUIDADO/PAGÓ DE MÁS/AL CORRIENTE no bloquean; SALDO ATRASADO bloquea. Error de
fuente, identidad o estados contradictorios cierra la entrega. No modificar Google.

Autorizar excepcionalmente un retiro requiere `savings.withdrawal.override`, motivo,
confirmación y evidencia inmutable vinculada a esa solicitud y su condición de atraso.
`savings.approve` no concede esa capacidad. La excepción de permanencia requiere
otra capacidad, `savings.yield.override`, y sólo exceptúa seis meses para un periodo
individual/global. Nunca modifica fecha real de ingreso ni se hereda a otro periodo.
Copy aprobado: **Autorizar excepción de permanencia** — «Permite calcular rendimientos
para este periodo sin modificar la fecha real de ingreso de los ahorradores.»

Reutilizar solicitudes, periodos, permisos y bitácora existentes. Revocaciones
explícitas antes del uso; no editar evidencia usada. No publicar Ahorro ni ejecutar
operaciones financieras reales. El propietario autoriza únicamente validación aislada:
prohíbe DDL de prueba productivo aun con ROLLBACK. Aplicar realmente la migración exige
otra autorización explícita y preflight/recovery propios. Implementación preparada,
sin aplicación ni despliegue productivo. Evidencia en
[auditoría P0](audits/H-SAVINGS-P0-WITHDRAWAL-SETTLEMENT-001.md).

## ADR-111 — Copy editorial de Suti Inversión administrable, 2026-09-17

- **Enmienda acotada de ADR-070:** el ADR-070 prohibía Supabase, Edge, RPC, `localStorage`, caché y registro productivo para la pantalla `Mi Financiera → Invertir`. Esta decisión levanta esa prohibición **únicamente para el texto editorial**. Todo lo demás del ADR-070 sigue vigente sin cambio.
- **Autoridad:** `public.investment_screen_copy` es la única fuente de los 25 textos editoriales (encabezado, «Cómo funciona», «Tu respaldo» y aviso legal). No existe copia de respaldo en código: la semilla de la migración es el valor por omisión y la pantalla nunca inventa texto.
- **Fuera de alcance por decisión expresa del propietario:** la calculadora no se administra. `RATE`, `MIN`, `MAX`, `STEP`, `TERMS`, la fórmula de proyección y **todas las etiquetas del bloque de cálculo, la gráfica, el pie y el CTA** permanecen fijas en `screens-inversion.jsx`. La tabla no almacena ningún número que la simulación consuma.
- **Límite de autoridad, sin cambio:** la inversión operativa, saldos, contratos, elegibilidad, pagos, solicitudes y rendimientos reales siguen en legacy protegido. La pantalla no los lee ni los sustituye y sigue sin crear solicitudes. El CTA de WhatsApp autorizado aparte conserva su comportamiento.
- **Contrato de llaves cerrado:** las filas se crean por migración. `authenticated` recibe `select,update`; nunca `insert` ni `delete`. El panel solo puede cambiar valores, no inventar ni destruir llaves. Escribir exige `workflow.write`; leer es público como el resto del contenido de pantalla. Trigger de auditoría administrativa activo.
- **Permiso reutilizado:** el módulo vive bajo `workflow.read`/`workflow.write`, los mismos de Etapas y seguimiento, para no fabricar un permiso que ningún administrador tuviera asignado. Se registra como módulo `inversion` en `admin_section_definitions` para que sea delegable a una cuenta acotada, con política `restrictive` de escritura ligada a ese módulo. La lectura no lleva política restrictiva: un administrador acotado que además es afiliado debe poder abrir la pantalla de inversión.
- **Coherencia de cifras:** el panel muestra un aviso no bloqueante cuando un texto nombra un porcentaje o monto distinto al que calcula la simulación. Es informativo: nunca impide guardar. La responsabilidad editorial es del propietario.
- **Aprobación:** autorización expresa del propietario, 2026-09-17, sobre propuesta quirúrgica previamente revisada.

## H-SUTIAPP-CONVENIOS-ANUNCIOS-001 — Anuncios de Convenios, 2026-09-17

El propietario elige implementar de verdad la segmentación y el color de acento de los anuncios: se guardan en Supabase y el carrusel «Espacio publicitario» se filtra según el perfil de cada usuario. Los 13 anuncios archivados de Balam y Willys permanecen archivados. La segmentación de anuncios ofrece sindicato y categoría; el cargo se omite mientras no existan etiquetas de segmento asignadas a afiliados.

## H-SUTIAPP-CREDENCIAL-PUNO-001 — Credencial, 2026-09-17

El propietario entrega la imagen del puño blanco (fondo transparente) para la esquina superior derecha del frente, al mismo tamaño pequeño, y elige reducir el hueco vertical compactando los espacios del reverso sin cambiar el tamaño del QR (176 px). La imagen se registra como recurso visual `credencial.card.mark`.


## H-SUTIAPP-BRANDING-SEAL-PHASE-001 — Sello institucional en Inicio, 2026-09-17

El propietario autoriza corregir el módulo compartido `visual-content.js` tras confirmarse en producción que el Sello institucional no se muestra en Inicio. La fase de la identidad visual depende sólo de su propia carga; se ejecuta la regresión global obligatoria.


## H-SUTIAPP-VOTACIONES-LIVE-002 — Votación en vivo, 2026-09-16 (ADR-112)

El propietario cambia el flujo de Votaciones a una sola pregunta al aire controlada desde Admin. Cada pregunta guardada tiene interruptor; activar una apaga la anterior y se puede reactivar cualquier pregunta sin límite de tiempo. El afiliado sólo recibe el texto de la pregunta activa, confirma, ve «Voto registrado · folio …» y la pregunta desaparece para él; ya no recibe su voto, barras, porcentajes ni participación. La tarjeta permanece con avance N de M, abierta, y se reabre al activarse otra pregunta.

Los resultados en vivo se muestran sólo en «Votación en vivo», pantalla completa dentro de Admin → Votaciones, con permiso de resultados: pregunta activa, ya votaron/faltan y gráfica Sí/No/Abstención; entre preguntas conserva la última activa como resultado final. Sin diseño previo: misma línea gráfica del módulo en tamaño grande.

Total de votantes automático en todos los modos: Todos = afiliados activos del padrón con o sin cuenta; Solo registrados = afiliados activos con cuenta vinculada; Segmentado = afiliados activos que cumplen cargo/sindicato/nivel con o sin cuenta; Solo estas personas = número de correos de la lista. Se elimina la captura manual del padrón.

Activar/desactivar requiere el mismo permiso que publicar. Tiempo real por Supabase Realtime sobre una señal sin datos de negocio, con sondeo acotado de respaldo. Punto de restauración: tag `restore/pre-votacion-en-vivo-20260916` y esquema privado `voting_restore_private`.


## H-PROFILE-PHOTO-EDIT-001 — 2026-09-16

El propietario solicita cambiar la foto pulsando el avatar circular de Mi Perfil, con cámara a la derecha y almacenamiento en el Supabase existente. Writer sobre la misma autoridad `affiliate_files/private_assets/private-assets`, con marcador único de foto vigente. Conservar versiones, objetos y documentos anteriores; el cambio de avatar no modifica la revisión documental ni Google. Backend self-only, sin impersonación, valida objeto/propietario/MIME/tamaño y audita el cambio. No borrar objetos tras respuestas ambiguas: una carga sin vínculo queda privada y requiere conciliación administrativa posterior, nunca fallback productivo.


## H-USER-TEXT-SIZE-SMALL-001 — Pequeño, 2026-09-11

El propietario autoriza cuatro opciones en orden Pequeño/Normal/Grande/Muy grande,
persistidas como `small/normal/large/largest`. Pequeño aplica 0.875 a la tipografía y
mínimos de retículas ya escalables: cuerpo 16→14px; secundario 14→12.25px. Esta es la
excepción expresa al mínimo secundario anterior de 14px, exclusivamente en Pequeño.
Se conservan iconos, padding, radios, sombras, flujos y las áreas táctiles existentes
de 48px (superiores al mínimo solicitado de 44px). Los campos input/select/textarea
conservan texto 16px en Pequeño; los botones sí escalan. Interlineado 1.45 en Pequeño,
incluida su barra inferior; la barra de los tres tamaños previos conserva su 1.4
para evitar una regresión visual ajena al cambio. Selector vertical con cuatro filas.

No hay nueva autoridad, migración ni modificación financiera. Ausencia/null sigue
siendo Normal. Un valor desconocido sigue lanzando `INVALID_TEXT_SIZE`; se muestra
un aviso de versión incompatible y se conserva el remoto sin sobrescribirlo.
El cliente antiguo no reconoce `small` y muestra su aviso genérico de carga/conexión;
reintentar la lectura en ese cliente no lo corrige. Bundle/CSS v244 y SW/cache v191
se entregan juntos, conservando el mecanismo existente de actualización y recarga.
Una pestaña antigua u offline puede continuar con código anterior hasta actualizar:
el versionado no garantiza actualizar todos los dispositivos simultáneamente.
Recovery de despliegue: mantener un lector compatible con `small`, aunque se retire
la opción del selector; no volver sin más al bundle anterior ni resetear metadata.
La reversión de una elección fallida restaura la presentación anterior; una posterior
lectura confirmada sigue siendo autoridad, incluso ante una respuesta de red perdida.

## H-USER-TEXT-SIZE-ACCESSIBILITY-001 — preferencia visual personal

Instrucción expresa del propietario: agregar Mi Perfil → Configuración → Tamaño de texto, tres tamaños, aplicación inmediata a todo el afiliado, persistencia segura, pruebas 320/390/430 y publicación. Ante ausencia de autoridad personal, autoriza crear la solución mínima sin convertir localStorage en autoridad productiva.

Se reutiliza Supabase Auth para `user_metadata.sutiapp_text_size`, estrictamente presentación propia, valores allowlist y confirmación remota. No se crea tabla, RPC, migración, backend funcional, duplicado de afiliado ni autoridad financiera. Se retira el interruptor `a11y` de Tweaks para evitar controles contradictorios. Escala CSS 1/1.15/1.35; originales fuera del scope afiliado, mínimo secundario 14px, contenido/control 16px, títulos 18px, crecimiento vertical/wrap y zoom nativo permitidos. Actor real mantiene su propia preferencia en impersonación. Volver al frontend anterior es reversible sin tocar datos de negocio.

## ADR-110 — Web Push independiente para eventos confirmados, 2026-09-08

OWNER DECISION — CONTINUAR separa Web Push de la H de confirmaciones, que se publicó PASS.
Autoriza iniciar automáticamente H-WEB-PUSH-REQUEST-EVENTS-001 con suscripciones opt-in por
dispositivo, VAPID backend, cola con deduplicación/reintentos/auditoría, emisor Edge y SW.
La autoridad de solicitudes, identidad, actor y destinatario no cambia. No se envía por intentos
fallidos ni se crean estados paralelos. No hay backfill de Push al registrar un dispositivo.
Se autorizan múltiples dispositivos, revocación/expiración y enlace a Historial/Seguimiento.
La migración 20260908000700 añade infraestructura privada; recovery detiene cron/trigger y
conserva auditoría. VAPID se genera y configura mediante Management API, sin acción manual.
Android requiere evidencia específica; iPhone admite PENDING REAL DEVICE según instrucción expresa.


## ADR-109 — Cuenta capturada en el detalle administrativo, 2026-09-08

El propietario solicita referencias bancarias en Solicitante y elige explícitamente la cuenta
seleccionada al enviar esa solicitud. `loan_request_deposit_snapshots` conserva esa evidencia;
no se consulta ni sustituye con `affiliate_bank_accounts` vigente. La captura no tiene
`account_number`: Tarjeta y CLABE se muestran con su nombre y valor propio, sin inferencias.

Se autoriza exclusivamente la proyección de lectura `deposit_reference` del RPC existente
`get_admin_finance_request_flow_detail`, con `program_requests.read` y `bank_accounts.read`
comprobados en backend. Devuelve banco, titular y los instrumentos capturados completos sólo
al administrador autorizado; no devuelve teléfono ni identificadores bancarios internos.
Sin permiso, sin captura o sin selección hay estados explícitos, sin fallback. No cambia la
proyección enmascarada de autoservicio ni concede acceso browser a la tabla privada (INV-136).

No modifica cuentas, solicitudes, documentos, estados, callbacks, pagos o sincronización Google.
La migración 20260908000500 conserva firma, OID y grants; recovery restaura el lector exacto.

## ADR-108 — Eliminación administrativa de una solicitud, 2026-09-08

El propietario autoriza el botón Eliminar solicitud y confirma incluir su registro Google,
preservando el expediente actual del afiliado y sus imágenes. La autorización permite implementar
la operación; no identifica una solicitud productiva que deba borrarse durante QA.

La confirmación por folio usa el permiso backend existente program_requests.write. La operación
retira program_requests y sus relaciones propias sólo después de confirmar Google; conserva en
program_request_deletions una auditoría privada con actor real, motivo y respaldo íntegro. Esta
excepción expresa permite retirar eventos/referencias de la consulta operacional de la solicitud
eliminada, reteniéndolos dentro del respaldo; no permite modificar historia de otras solicitudes.
Ningún archivo del expediente se elimina: los adjuntos actuales son vínculos compartidos.

Google permite limpiar únicamente A:AG de la identidad única verificada, sin eliminar/desplazar
filas ni tocar AH+. El registro técnico conserva una marca de eliminación que impide recreaciones
por entregas demoradas. No se ejecutan amortizaciones, pagos, conciliaciones ni cambios de estado.
Una solicitud dependiente de una cotización impide eliminar esa cotización. Una referencia legacy
que no puede verificarse falla de forma explícita. La eliminación preparada se reintenta desde el
mismo botón; no acepta nuevas transiciones mientras está pendiente.

El journal es evidencia y coordinación de eliminación, jamás autoridad alternativa para mostrar
solicitudes. Carece de acceso browser y restauración automática. Recovery de infraestructura sólo
procede sin historia; cualquier recuperación posterior conserva el journal y requiere un plan por
operación, con verificación de identidad, relaciones y celdas. Ver H-ADMIN-REQUEST-DELETE-001.

## ADR-107 — Referencias de sincronización verificadas, 2026-09-08

El propietario autorizó reparar las referencias desplazadas y aplicar la corrección después de
recuperar Supabase. UUID/folio e initial_row siguen siendo autoridad; el número de fila es un localizador
derivado. Apps Script puede relocalizar sólo por identidad única, control, fecha y hash inicial verificados.
El finish RPC acepta el cambio sólo con lease activo de la revisión vigente y conserva firma/OID/grants.
Una entrega repetida de igual revisión termina su lease sin alterar estados de negocio ni regresar Y.

Las filas confirmadas ausentes fallan con REQUEST_SYNC_TARGET_MISSING: no se recrean ni se asignan al
ocupante de la posición anterior. Se conserva la última referencia como procedencia, marcada con error.
La reparación puntual corrigió 3 localizadores, 2 legacy_reference existentes y 30 celdas técnicas K/L/O/P;
9 filas QA ausentes quedaron en error de transporte sin reintento automático, conservando todo el histórico.
La tabla privada program_request_google_reference_audit conserva procedencia append-only WORKER u
OWNER_RECONCILIATION, con RLS forzada y lectura service-only. No inventa un actor Auth humano.
La recuperación restaura el RPC anterior y retiene la auditoría. GAS15 y migración 20260908000300
aplicados; reintento real de igual revisión, reversión transaccional y equivalencia de datos PASS.
Sin cambios de documentos, cálculos, aprobación, workflows, frontend o AH+. Esta autorización sustituye
únicamente la exclusión de reparación de referencias de la aclaración de formato de ADR-106.

## Aclaración posterior de ADR-106 — formato Google, 2026-09-08

El propietario instruye A=`program_requests.folio` (SR), J=`dd/MM/yyyy` y aprobación Y=`Aprobado`.
H-REQUESTS-GOOGLE-REGISTER-FORMAT-001 autoriza corregir esas celdas existentes con identidad
demostrada y adaptar el mismo writer. Supersede sólo UUID/ISO visibles, mayúsculas de aprobación
y la prohibición de actualizar A/J para esta corrección. UUID/ISO/hash/revisión siguen inmutables
internamente; folio es metadata del mismo registro técnico. La fecha nativa conserva el día original.
Estados posteriores como Iniciado, IDs históricos ajenos, cálculos, documentos, SQL y AH+ se preservan.
No autoriza reparar referencias desplazadas, recrear filas borradas ni alterar estados.

## ADR-106 — Registro de solicitudes A:AG y estado derivado en Google

- **Autoridad y autorización:** H-REQUESTS-WORKFLOW-HISTORY-GOOGLE-SYNC-001, instrucción expresa del
  propietario del 2026-09-08. Supabase conserva la autoridad de creación, estados, workflow, tracking y
  auditoría. Google recibe un registro derivado para todas las familias de solicitudes.
- **Contrato posterior:** primero se confirma `program_requests`; su UUID real se escribe en A de
  `SutiApp Final / Historial de solicitudes`. Al crear, Y=`PENDIENTE`; al aprobar, Y=`APROBADO`; al
  rechazar/cancelar, Y=`Rechazado`. Un UUID tiene una sola fila. Después del alta sólo se modifica Y.
- **Aclaración owner:** “DE LAS COLUMNAS AH Y SIGUIENTES NO LAS CONSIDERES”. El writer abarca A:AG;
  AH en adelante no se mapea, rellena, borra ni actualiza. Datos ausentes en A:AG quedan vacíos; no se inventan.
- **Excepción delimitada:** sustituye el contrato V1 de append sólo posterior a aprobación, A vacío e
  `Iniciado`, y la exclusión Google para productos de INV-153. No autoriza amortización, pagos, saldos,
  ejecución de depósito, criterios, fórmulas, reescrituras históricas ni otros módulos.
- **Entrega:** `program_request_google_sync` registra exclusivamente transporte/revisión/lease/error;
  trigger transaccional, worker service-only y cron con credenciales Vault permiten recuperar cierres de
  navegador/timeouts. El receptor Apps Script existente conserva deployment, OAuth, secreto y LockService;
  su registry técnico conserva UUID, hash inicial, revisión y fila. Una entrega antigua no regresa Y.
- **Compatibilidad:** snapshots financieros V1 existentes permanecen inmutables. `google_export` V1 se
  conserva como metadata requerida por el writer financiero actual, pero no alimenta el nuevo registro.
  `financial_request_export_audit` no se reutiliza como cola de membresías o solicitudes sin aprobar.
- **Workflow:** se persiste el destino exacto de `workflow_snapshot`, incluso si comparte status con otra
  etapa; el frontend relee la proyección. No se completa un depósito/servicio sin transición persistida.
  Una etapa de autorización con outcome `process` y referencia explícita `approved` en el snapshot sigue
  ese mapeo: la autorización queda completada sin completar automáticamente las etapas posteriores.
  Cotizaciones no financiadas conservan el contrato previo de cotización aprobada antes de solicitar un
  plan de producto; la marca legacy `pending` no puede convertirlas en aprobaciones de préstamo.
- **Verificación y recuperación:** pruebas focales reales bajo ROLLBACK, bridge aislado, navegador y
  comprobación live antes de cierre. Backups privados del receptor/Edge, funciones originales versionadas
  y SQL de recuperación que retiene historial. El estado de despliegue está en la evidencia de esta H.

| ADR | Decisión | Estado |
|---|---|---|
| ADR-104 | El mapa owner `Usuarios (8).csv` puede corregir vínculos Auth existentes sólo en pares completamente unívocos; conserva el UUID, mueve `auth_user_id`, deja histórico/ambiguos intactos y limita la excepción runtime a evidencia service-only exacta y reversible. | Aceptada / APPLIED / VERIFIED |
| ADR-103 | `public.affiliates` conserva la autoridad; `Usuarios (8).csv`, fijado por hash y orden owner, fue sólo insumo de actualización puntual por `numero_control`. Filas Auth-linked o ambiguas fallan cerradas y todo cambio usa snapshot/recovery service-only. | Aceptada / APPLIED / VERIFIED |
| ADR-102 | Una sesión normal sólo resuelve afiliado cuando `auth.uid()`, `affiliates.auth_user_id` y el correo Auth confirmado coinciden exactamente y el correo histórico es globalmente unívoco; cualquier inconsistencia falla cerrada. | Aceptada / ACTIVE / INCIDENT CONTAINED |
| ADR-101 | Activación usa preflight mínimo sobre `affiliates`, OTP/callback de Supabase Auth y claim verificado; ningún error de entrega puede presentarse como éxito. | Aceptada / ACTIVE / CERT BLOCKED BY SMTP |
| ADR-100 | Admin → Finanzas → Solicitudes conserva el workflow inmutable real, transición atómica/idempotente, lectura común Admin/afiliado y preview privada automática; el resultado productivo aprobado queda cerrado y protegido. | Aceptada / PROTECTED / CLOSED CONTRACT |
| ADR-099 | Normas y formatos de Tu sindicato usan sólo `institutional_documents → app_assets → documents`; Google queda como procedencia privada, y un duplicado binario histórico se conserva despublicado sin crear otro objeto. | Aceptada / ACTIVE |
| ADR-098 | El contrato Admin Access / Impersonation / Global Permissions aprobado en producción queda protegido y cerrado; futuras H deben declarar impacto y preservar autoridades, migraciones, invariantes y regresión focal. | Aceptada / PROTECTED / CLOSED CONTRACT |
| ADR-097 | La administración global reutiliza roles/asignaciones y responsabilidades existentes; altas Admin resuelven email confirmado a UUID, la cuenta principal queda protegida y la impersonación vuelve a exigir `affiliates.impersonate` ligado a sesión Auth. | Aceptada / ACTIVE |
| ADR-095 | Ahorro se implementa como `SHADOW + NEW FOUNDATION`; Google conserva autoridad productiva hasta cutover separado, el ledger Supabase separa capital/rendimiento y toda importación exige snapshot certificado. | Aceptada / RAW_SHADOW_IMPORT_APPLIED / NO_CUTOVER |
| ADR-092 | Depósito registra y reutiliza una cuenta con Banco + (Tarjeta válida OR CLABE válida); si ambas se capturan, ambas validan. Continuar exige cuenta válida seleccionada y celular de 10 dígitos. | Aceptada / ACTIVE |
| ADR-091 | El writer de productos propios valida por delta: preserva exactamente estados históricos ya aceptados sin permitir nuevas infracciones ni crecimiento; recuperación exacta se bloquea después de actividad Admin. | Aceptada / ACTIVE |
| ADR-090 | Todo reemplazo de expediente usa `UnifiedDocumentPhase → DocumentRequirementList → DocumentWorkflowRepository`; todo fullscreen de imagen usa el viewer o comportamiento modal compartido con safe-area, cierre por overlay/Escape, foco y scroll restaurables. | Aceptada / ACTIVE |
| ADR-086 | Los productos propios de programas permanecen en `program_catalog_items`; todo `price_cash` histórico no nulo es precio fijo salvo evidencia específica y el writer Admin escribe la misma autoridad mediante RPC. | Aceptada |
| ADR-087 | El plan universal de productos deriva precio, cálculo, calendario y solicitud desde las autoridades vigentes; JUB paga una vez al mes el día 5 y la aprobación queda sólo en Supabase. | Aceptada |
| ADR-085 | La cuenta bancaria es opcional en Depósito; el celular permanece requerido y una cuenta proporcionada conserva validación completa. | Aceptada |
| ADR-082 | Notificaciones y badge derivan sólo eventos reales con visto durable en su autoridad; no existe tabla ni mock de notificaciones. | Aceptada |
| ADR-081 | El depósito de Suti Préstamo usa cuenta/celular Supabase y congela evidencia privada en la alta atómica. | Aceptada |
| ADR-001 | `numero_control` es identificador histórico de negocio. | Aceptada |
| ADR-002 | Email no es identificador de negocio. | Aceptada |
| ADR-003 | Los usuarios pueden existir sin Auth. | Aceptada |
| ADR-004 | Existe una fuente autoritativa por dominio. | Aceptada |
| ADR-005 | No hay fallbacks productivos silenciosos. | Aceptada |
| ADR-006 | Ahorro permanece temporalmente en Google. | Aceptada |
| ADR-007 | Préstamos permanece temporalmente en Google. | Aceptada |
| ADR-008 | Google Sheets no se modifica durante las primeras fases. | Aceptada |
| ADR-009 | La migración será incremental e híbrida. | Aceptada |
| ADR-010 | La futura impersonación conserva `actor_real` y `usuario_contexto`. | Aceptada |
| ADR-011 | La autoridad histórica de afiliados es `Usuarios SUTIAPP.xlsx` proporcionado por el propietario; `numero_control` es su identificador permanente y el orden físico del Excel es autoritativo para esta migración. | Aceptada |
| ADR-012 | `affiliate` es la entidad conceptual única del afiliado; no se crea `profiles` si solo duplica sus datos. | Aceptada |
| ADR-013 | Email histórico raw, email histórico normalizado y email Auth son conceptos distintos; ninguno sustituye `numero_control`. | Aceptada |
| ADR-014 | Identidad de negocio y autorización técnica se separan mediante principal, asignaciones, roles y permisos validados en backend/RLS. | Aceptada |
| ADR-015 | La impersonación es backend, revocable, auditada, con motivo y TTL máximo inicial de 30 minutos; conserva actor y contexto. | Aceptada |
| ADR-016 | Todo dominio migrable deberá contar con trazabilidad Pantalla→dominio→modelo UI→fuente histórica→fuente futura en `DATA_MAPPING.md`. | Aceptada |
| ADR-017 | `numero_control` se almacena como `TEXT / STRING` preservando exactamente el valor histórico; no se convierte ni corrige automáticamente y esta decisión no aprueba todavía su unicidad. | Aceptada |
| ADR-018 | Tras la importación reconciliada 947/947 de H-004, `public.affiliates` es la autoridad productiva de Afiliados; el Excel fijado por hash permanece como procedencia histórica inmutable. | Aceptada |
| ADR-019 | Supabase Auth es la única autoridad de autenticación del afiliado; el contexto se deriva de `auth.uid()` → `affiliates.auth_user_id`, con activación gradual y sin crear cuentas masivas ni contraseñas inventadas. | Aceptada |
| ADR-020 | TopBar, Inicio, Perfil y Credencial consumen una sola proyección en memoria del afiliado autenticado; no usan fallback de identidad, foto o banco local. | Aceptada |
| ADR-021 | Los cuatro dominios institucionales independientes H-007 hacen cutover de Google histórico read-only a Supabase público read-only; Catálogos queda bloqueado hasta separar sus autoridades y semánticas. | Aceptada |
| ADR-022 | Catálogos se separa por subdominio/semántica; se prohíbe una tabla genérica, cargo sindical no equivale a rol técnico y todo catálogo financiero permanece Google legacy. | Aceptada |
| ADR-023 | `app_assets` + Supabase Storage es la autoridad visual de los dominios migrados; categorías bloqueadas se conservan solo como `category_raw`, URLs históricas son procedencia y empresas de prueba no se promueven. | Aceptada |
| ADR-024 | `Convenios2` es la autoridad histórica del directorio público de empresas/convenios; Supabase `companies` + `company_assets` es su autoridad runtime, sin extender la decisión a Marketplace, catálogos, planes o Auth empresarial. | Aceptada |
| ADR-025 | `app_settings` + `app_assets` + Storage es la autoridad única de Ícono e instalación; PWA usa copias de build reproducibles y la escritura browser queda bloqueada hasta Auth administrativa real. | Aceptada |
| ADR-026 | Supabase Auth + `admin_assignments` y permisos explícitos validados por RLS constituyen la autoridad administrativa; H005_TEST es el único admin H-008. | Aceptada |
| ADR-027 | El CRUD visual H-009 escribe exclusivamente las autoridades Supabase existentes, separa origen histórico/administrativo y usa desactivación sin borrado histórico. | Aceptada |
| ADR-028 | La activación gradual exige email Auth confirmado y coincidencia única/elegible; recuperación usa Supabase Auth e impersonación aplica permiso backend, motivo, actor/contexto, no anidamiento y TTL de 30 minutos. | Aceptada |
| ADR-029 | Phase 2 usa Supabase para contenido dinámico administrable, conserva Claude Design en código, inicia Noticias vacía y migra Educación/Tutoriales históricos despublicados con procedencia. | Aceptada |
| ADR-030 | Phase 3 usa Supabase para comercio/Convenios, importa solo categorías inequívocas, conserva textos raw cuando falte reconciliación y aplica membresía empresarial tenant por RLS. | Aceptada |
| ADR-031 | Phase 4 migra únicamente el catálogo histórico de membresías; separa solicitudes con PII/nómina y descompone Programas por autoridad sin tabla genérica. | Aceptada |
| ADR-032 | Phase 5 proyecta en Mi Historial solo operaciones comerciales Supabase y mantiene el historial financiero fuera hasta un adaptador legacy autorizado. | Aceptada |
| ADR-033 | Phase 6 usa Supabase para planes y suscripciones del Portal Empresarial, inicia ambos dominios vacíos y mantiene empresas/membresías existentes sin datos comerciales inventados. | Aceptada |
| ADR-034 | MASTER ASSET EVACUATION establece Supabase Storage como autoridad física de archivos migrados, conserva URLs históricas solo como provenance y exige relación semántica por columna, privacidad por defecto y cero fallback Glide. | Aceptada |
| ADR-035 | MASTER ASSET EVACUATION queda `OPERATIONALLY COMPLETE / HISTORICAL RECOVERY PENDING`; tres originales inaccesibles no bloquean el MASTER PLAN, no se sustituyen y solo se reintentan por orden explícita. | Aceptada |
| ADR-036 | Phase 7 adopta Opción A: Google Sheets + Apps Script conservan autoridad financiera operacional; SutiApp accede solo mediante adaptador backend autenticado y read-only, sin cálculos ni escrituras financieras en navegador. | Aceptada |
| ADR-037 | H-DATA-CUTOVER-001 establece Supabase como autoridad de los catálogos maestros no financieros claramente mapeados, reutiliza assets evacuados y conserva solicitudes/cálculos legacy como frontera separada. | Aceptada |
| ADR-038 | Las solicitudes iniciales de programas, productos y cotizaciones se registran en Supabase `program_requests`; cualquier procesamiento financiero posterior permanece en Google legacy y requiere handoff explícito, sin doble escritura. | Aceptada |
| ADR-039 | El handoff técnico previo queda supersedido: solo una aprobación Admin puede autorizar append idempotente en `Historial de solicitudes`, sujeto a contrato completo y fail-closed. | Supersedida / writer bloqueado |
| ADR-040 | Las propuestas empresariales de pop-ups se registran en Supabase, se revisan por RPC administrativa y una aprobación solo crea un borrador deshabilitado; los demás módulos Admin pendientes conservan clasificación explícita hasta resolver su autoridad. | Aceptada |
| ADR-046 | Noticias activa el primer enforcement de responsabilidad editorial granular por UUID y acción exacta; las demás secciones permanecen `DESIGN_ONLY`. | Aceptada |
| ADR-047 | El patrón granular aprobado se replica a las secciones administrables restantes; Minutas se registra como frontera propia y las 11 definiciones quedan `ENFORCED`. | Aceptada |
| ADR-054 | `home.header.collapsed` es un recurso declarativo administrable con override Supabase y default local versionado para disponibilidad offline; Inicio nunca referencia su archivo directamente. | Aceptada |
| ADR-056 | La activación positiva por correo se difiere hasta URL/dominio/callback productivos; Fase 1 queda `PASS_WITH_DEFERRED_PRODUCTION_ACTIVATION_TEST` y se autoriza Fase 2 únicamente como dry run read-only. | Aceptada |
| ADR-057 | Fase 2 queda `PASS / CLOSED`; el expediente runtime consume exclusivamente Supabase/RLS/Storage y Fase 3 se certifica end-to-end en Chrome real sin writes documentales. | Aceptada |
| ADR-064 | La cotización interactiva usa una RPC autenticada sobre snapshot personalizado y el mismo resolver certificado que Edge; su autoridad Google original fue supersedida por ADR-065. | Aceptada / autoridad supersedida |
| ADR-065 | Supabase es la autoridad única de programas, fondos y reglas financieras; Google `Criterios de fondos` queda sólo como histórico/procedencia sin dual-read ni fallback. | Aceptada / ACTIVE |
| ADR-072 | Se retira del runtime la edición global de textos; `managed_copy_overrides` y sus filas se conservan como histórico inactivo, sin lectores ni writers frontend. | Aceptada / ACTIVE |
| ADR-074 | Una solicitud pendiente o revisada no bloquea otra del mismo afiliado para el mismo programa/producto ni para otro; Ahorro Voluntario y Portafolio de Inversión quedan fuera de esta habilitación. | Aceptada / ACTIVE |
| ADR-075 | El expediente exige versión documental más reciente y objeto privado existente; cada vista firma de nuevo y un reemplazo crea historia enlazada sin mutar el `VERIFIED` anterior. | Aceptada / ACTIVE |
| ADR-076 | Las decisiones administrativas de solicitudes financieras usan una bitácora inmutable separada; `program_requests` conserva estado/solicitud, `notes` conserva la nota del solicitante y el expediente actual nunca se presenta como evidencia histórica enviada. | Aceptada / ACTIVE |
| ADR-077 | Autoservicio documental y Administración usan contratos separados; cada preview privado se autoriza y firma individualmente con auditoría. | Aceptada / ACTIVE |
| ADR-078 | Catálogo, requisitos, herencia, snapshot y UI documental convergen en una plataforma central; `SERVICE` permanece fail-closed hasta existir entidad productiva. | Aceptada / ACTIVE |
| ADR-079 | La confirmación financiera service-only es compatible con el snapshot documental; Mi Historial usa una proyección self mínima y siempre se refresca tras una solicitud confirmada. | Aceptada / ACTIVE |

No se infieren autoridades para los demás dominios. Registrar nuevas decisiones con contexto, opciones, consecuencia, fecha y aprobación; nunca reescribir silenciosamente una ADR aceptada.

### ADR-104 — Reparación de identidad Auth por correspondencia explícita CSV

- **Autoridades:** Supabase Auth conserva el principal/credencial y `public.affiliates` el afiliado/control/vínculo. El CSV `Usuarios (8).csv`, SHA-256 `3AB97E9F16951E523301E1A080A1DB965F12739207798490022308FCF1F28E29`, es evidencia owner de una sola reconciliación de vínculos existentes; no queda como archivo runtime, fallback ni padrón paralelo.
- **Criterio:** correo CSV normalizado sólo con `trim + lowercase` debe aparecer una vez y apuntar a un control CSV no vacío y único con una sola fila Supabase. La fila actualmente vinculada también debe tener control y email CSV unívocos. Nombre nunca participa. Controles/emails duplicados, vacíos, targets archivados/no elegibles o cuentas sin mapa se omiten.
- **Cambio:** se conserva exactamente el mismo `auth.users.id`, se elimina su vínculo del afiliado origen y se asigna al destino dentro de una transacción. No se actualizan email/contraseña Auth, `historical_email_raw`, `historical_email_normalized`, `numero_control`, nombres, perfiles ni fixtures ambiguos.
- **Resolución:** ADR-102 sigue vigente por defecto. Sólo una fila registrada en `affiliate_csv_auth_link_repairs` bajo batch `APPLIED` puede sustituir la prueba de email histórico, y únicamente si coinciden UUID, correo Auth confirmado, afiliado y control destino. Claim sólo devuelve idempotentemente un vínculo ya reparado; no crea reparaciones nuevas.
- **Recuperación/auditoría:** `20260904000300` guarda 21 filas de snapshot y 11 eventos de reparación antes del movimiento. Recovery restaura los UUID anteriores sólo si cada fila conserva exactamente el estado/timestamp aplicado; el schema recovery no elimina historia de reparación.
- **Resultado:** 84 vínculos revisados al lock, 65 correctos antes, 15 cruces encontrados, 11 reparados, 8 ambiguos/no mapeables omitidos, 76 correctos después y 0 cruces determinísticos restantes. `cosaf@hotmail.com → 1536 → PRECIADO RAMIREZ XOCHITL NOHEMI` quedó `PASS`; 224761 quedó sin ese UUID.
- **Aprobación:** instrucción explícita del propietario `CORRECCIÓN DE CRITERIO — IDENTIDAD AFILIADOS`, 2026-09-04.

### ADR-103 — Actualización puntual del email histórico por número de control

- **Autoridad:** `public.affiliates` continúa como maestro productivo. El CSV `Usuarios (8).csv`, SHA-256 `3AB97E9F16951E523301E1A080A1DB965F12739207798490022308FCF1F28E29`, es un insumo de cambio autorizado una sola vez y no una fuente runtime, fallback ni autoridad paralela.
- **Emparejamiento:** sólo `Número de control` columna A, preservado como texto y con remoción exclusiva del sufijo de exportación `.0`. Nombre y email nunca reasignan identidad.
- **Email:** columna C se persiste como raw conforme al writer vigente —`trim`, vacío a `NULL`— y como normalized mediante `trim + lowercase`. No se aplica otra corrección.
- **Fallo cerrado:** se actualizan únicamente controles unívocos, sin vínculo Auth y cuyo email propuesto no colisiona. Vínculos Auth quedan `NEEDS_AUTH_SYNC`; controles o emails ambiguos y filas CSV-only no se escriben. `auth_user_id`, altas, merges, históricos omitidos y fixtures QA permanecen intactos.
- **Recuperación y auditoría:** `20260904000200` fija hash/conteos, bloquea el universo durante la transacción, guarda snapshot lógico antes del update, audita resultado y aborta si cambia cualquier mapeo Auth. Recovery restaura sólo la fila aplicada y se bloquea ante un cambio posterior de email o identidad.
- **Resultado:** 947 filas fuente; 1 email actualizado, 8 `NEEDS_AUTH_SYNC`, 145 ambiguas omitidas, 7 `CSV_ONLY`, 786 sin cambio, 10 extras conservados y cero cruces de identidad. Los 79 vínculos Auth conservaron el mismo `affiliate_id` efectivo.
- **Aprobación:** instrucción explícita del propietario `H-AFFILIATES-CSV-UPDATE-APPLY-001`, 2026-09-04.

### ADR-102 — Identidad de afiliado exacta y fail-closed

- **Incidente:** se demostró que `claim_affiliate_identity()` podía escoger la única fila elegible dentro de un correo histórico duplicado y que `get_effective_affiliate_id()` confiaba en cualquier `auth_user_id` ya escrito sin volver a comprobar correo confirmado, coincidencia exacta y unicidad global. La auditoría productiva actual encontró cero vínculos incorrectos, pero ambas rutas permitían aceptar o crear una asociación ambigua.
- **Decisión:** para sesión normal se exige exactamente una fila con `auth.uid() = affiliates.auth_user_id`, correo Auth confirmado igual a `historical_email_normalized` y una sola aparición de ese correo en todo `affiliates`. Ambigüedad, discrepancia o resolución incoherente devuelve estado cerrado/`NULL`; el cliente cierra la sesión y muestra `identity_error` sin montar Inicio, perfil, documentos o Finanzas.
- **Claim:** un correo con más de una fila histórica nunca vincula, aunque sólo una sea elegible. No se elige por orden, nombre, `source_row_ordinal` ni `numero_control`. Email continúa siendo selector verificado de activación, no identidad durable de negocio; el vínculo durable sigue siendo UUID Auth y `numero_control` conserva su semántica histórica.
- **Impersonación:** la única excepción es una sesión vigente ligada al `session_id`, con permiso `affiliates.impersonate`, `actor_real_auth_user_id` y `usuario_contexto_affiliate_id` auditados. Se preserva sin alterar el contrato protegido ADR-098.
- **Datos y recuperación:** `20260904000100` reemplaza sólo tres funciones y no modifica filas de afiliados/Auth. La auditoría previa/posterior mostró cero vínculos incorrectos o múltiples; por ello se aplicaron cero reparaciones. El recovery restaura definiciones previas y fue compilado dentro de `ROLLBACK`.
- **Aprobación:** `H-CRITICAL-CROSS-USER-IDENTITY-MISMATCH-001`, instrucción explícita del propietario, 2026-09-04.

### ADR-101 — Activación productiva observable y fail-closed

- **Autoridades:** Supabase Auth conserva sesión, correo y contraseña; `public.affiliates` conserva afiliación y vínculo nullable. Email no sustituye UUID ni `numero_control`.
- **Flujo:** el preflight anónimo devuelve sólo un estado mínimo y exige coincidencia única/elegible/no archivada. Auth envía OTP, el callback exige password y `claim_affiliate_identity`; la UI verifica el vínculo antes de finalizar.
- **Errores:** Supabase, configuración, proveedor y rate limit siempre producen estado visible; queda prohibido devolver éxito desde un `catch`.
- **Configuración:** Site URL y redirects productivos quedan fijados a GitHub Pages. El proveedor default entregó correo real, pero no permite elevar 2 correos/hora sin SMTP propio; la certificación completa permanece bloqueada.
- **Aprobación:** instrucción explícita del propietario `H-AUTH-PROD-ACTIVATION-CERT-001`, 2026-09-03.

### ADR-100 — Protección del flujo Admin Finanzas · Solicitudes

- **Contexto:** `H-FINANCE-REQUESTS-FLOW-UX-CORRECTION-001` quedó `PASS`, revisada `APPROVED`, publicada y verificada en Chrome productivo sobre el SHA `c5e0647922a8fdd9e34bf0c09cfa670dc41f2527`. El propietario ordena cerrar y proteger ese comportamiento.
- **Decisión:** marcar la bandeja, detalle, workflow aplicado, transición operativa, actualización Admin/afiliado, bitácora y preview documental como `PROTECTED / CLOSED CONTRACT`. Se preservan las autoridades de ADR-038/076/077/079/080 y la migración `20260903000140`; no se permite autoridad paralela ni etapa local.
- **Cambio futuro:** exige razón e impacto explícitos sobre el contrato, Navigator, pre-change audit, guardians aplicables, invariantes preservados, pruebas focales y post-change verification. Una H ajena no modifica esta frontera.
- **Regression guard:** `scripts/test-finance-requests-flow-protected-contract.js` fija el SHA funcional, el hash de la migración, las autoridades, los invariantes y la evidencia Chrome de préstamo, membresía, cotización y beneficio.
- **Efecto:** documental y técnico solamente; UI, datos productivos, RLS/RPC, objetos Storage, URLs firmadas, writers financieros y legacy permanecen sin cambio.
- **Aprobación:** propietario, cierre de `H-FINANCE-REQUESTS-FLOW-UX-CORRECTION-001`, 2026-09-03.

### ADR-099 — Corte final de Normas y formatos a Supabase Storage

- **Contexto:** el libro `SutiApp Final` contiene 2 filas válidas en `Normas y Reglamentos` y 6 en `Descargas2`. Los metadatos y binarios ya habían sido evacuados, pero las columnas URL legacy seguían pobladas y la tarjeta prefería la portada sobre el PDF.
- **Decisión:** mantener `institutional_documents` como autoridad única de metadata y `app_assets` + bucket `documents` como autoridad física. Las URL Google sobreviven sólo en `asset_sources`. La UI abre el PDF Supabase antes de cualquier portada.
- **Duplicado:** `Descargas2!15` y `Descargas2!17` tienen el mismo SHA-256 y el mismo asset. Se conserva la fila 17 por ser la referencia vigente con descripción 2026–2027; la fila 15 queda despublicada, sin borrado histórico.
- **Recuperación:** `20260903000130_union_institutional_documents_storage_cutover_recovery.sql` restaura columnas y publicación sólo si se revierte también el frontend y se autoriza explícitamente.
- **Límite:** no cambia repositories compartidos, buckets, policies, Auth, documentos privados, otras pantallas ni legacy financiero; no aplica suite global.
- **Aprobación:** propietario, `H-UNION-INSTITUTIONAL-DOCUMENTS-STORAGE-001`, 2026-09-03.

### ADR-098 — Protección del contrato de acceso administrativo

- **Contexto:** `H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-001` quedó `PASS`, revisada `APPROVED` y publicada en el SHA `b8c1f6c0057dabded90804ffadd5bd012fb41a1a`. El propietario ordena congelar ese comportamiento sin nuevas funciones, rediseño, refactor o cambio productivo.
- **Decisión:** marcar Administradores, permisos por pantalla, responsables de sección, contexto de acceso e impersonación como `PROTECTED / CLOSED CONTRACT`. Se conservan exactamente las autoridades de ADR-097 y las migraciones `20260903000120`–`20260903000122`; no se permite autoridad paralela.
- **Cambio futuro:** no queda prohibido automáticamente, pero exige razón, impacto explícito, Navigator, auditoría de fuente y pre-change, preservación de invariantes, prueba focal y post-change verification. Una H ajena no modifica el dominio.
- **Regression guard:** los tests focales existentes se consolidan bajo `scripts/test-admin-access-protected-contract.js`; ninguna suite global se ejecuta por defecto salvo que otra frontera de `AGENTS.md` la haga aplicable.
- **Efecto:** documental y técnico solamente; comportamiento, UI, datos productivos, RLS/RPC y permisos permanecen sin cambio.
- **Aprobación:** propietario, `H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-PROTECTION-001`, 2026-09-02.

### ADR-097 — Acceso administrativo global e impersonación por capacidad explícita

- **Contexto:** el Panel ya tenía autoridad de roles/asignaciones, 11 responsabilidades de sección con enforcement y sesiones de impersonación, pero faltaban superficies globales de operación. Una redefinición posterior había ampliado el inicio de asistencia a cualquier administrador, contradiciendo el permiso específico de ADR-015/028.
- **Decisión:** reutilizar las autoridades existentes. Agregar un administrador resuelve exactamente una cuenta Auth confirmada por email y persiste su UUID con el rol `principal_admin`; una asignación principal preexistente queda protegida. Roles personalizados administran `affiliates.impersonate` como capacidad independiente. Las responsabilidades se enumeran desde `admin_section_definitions` y escriben acciones exactas en `admin_section_responsibilities`.
- **Impersonación:** iniciar exige `affiliates.impersonate`, motivo operativo de al menos 8 caracteres, afiliado activo, una sola sesión, TTL máximo 30 minutos y coincidencia con el `session_id` del JWT. La UI acota el motivo a 500 caracteres. Revocar asignación o permiso cierra y audita la sesión. `actor_real_auth_user_id`, `usuario_contexto_affiliate_id`, sesión y motivo nunca se mezclan.
- **Seguridad/UI:** menú, sidebar y vista interna ocultan lo no autorizado, pero RPC/RLS son la barrera. RPC administrativas no conceden ejecución a `anon`; emails privilegiados, contraseñas del afiliado, `service_role` frontend, mocks y fallbacks quedan prohibidos.
- **Límite:** no se cambian Ahorro, Préstamos, Google, Apps Script, fórmulas, tasas, saldos o amortizaciones. Las superficies de identidad no seguras para una adaptación estrecha se clasifican y permanecen sin cambio.
- **Recuperación:** se conservan definiciones previas de las RPC; el recovery sólo procede sin auditoría administrativa o de impersonación posterior al despliegue.
- **Aprobación:** propietario, `H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-001`, 2026-09-02. Supersede únicamente la concesión de impersonación a “cualquier administrador” en ADR-051/INV-090.

### ADR-091 — Validación delta-aware del catálogo de productos

- **Contexto:** el editor envía el registro completo. El writer anterior aplicaba reglas de alta a campos no tocados y bloqueaba 54 filas que ya existen legítimamente: tres galerías de nueve, 50 precios fijos históricos nulos y un orden técnico 0. Además, el constraint no incluía `cirugias` aunque su bootstrap ya estaba autorizado.
- **Decisión:** validar toda alta estrictamente; en edición, permitir únicamente conservar exactamente o corregir un valor previo fuera del contrato. El límite ordinario de galería es ocho y el techo temporal de una fila histórica es su conteo actual. Los errores se codifican por causa y la procedencia continúa inmutable.
- **Recuperación:** respaldar definiciones exactas, constraint y hashes; restaurar sólo sin actividad Admin posterior ni diferencias en catálogo/assets.
- **Estado:** `20260831000800` aplicado y verificado el 2026-09-01; recovery dry-run previo a la primera auditoría Admin `PASS`; recovery real posterior prohibido.
- **Aprobación:** propietario, `H-PROGRAM-PRODUCTS-SAVE-CONTRACT-AUDIT-001`, 2026-08-31.

### ADR-090 — Contrato global de reemplazo documental y visor de imagen

- **Decisión:** préstamo, membresías, expediente, solicitudes de productos y gates documentales reutilizan el mismo selector por capacidades; un documento reemplazable muestra una sola acción que ofrece únicamente cámara y/o archivo cuando `document_types` lo permite.
- **Integridad:** la UI no elimina la versión vigente. `DocumentWorkflowRepository.upload` conserva el writer transaccional existente, que crea una fila nueva con `replaces_document_id`; un fallo previo al registro deja intacto el documento anterior.
- **Viewer:** `ImageViewer`/`DocumentViewer` son fixed, usan una capa global, safe areas, touch target de 48 px, Escape, bloqueo reversible de scroll y devolución de foco. Tap fuera cierra sólo si el gesto comienza y termina en el overlay; tocar, mover, ampliar o pellizcar la imagen no cierra.
- **Administración:** los workbenches de sólo lectura/revisión no adquieren capacidad de reemplazo. Sus previews móviles permanecen internos y los inspectores reutilizan el comportamiento modal global.
- **Aprobación:** propietario, `H-GLOBAL-DOCUMENT-IMAGE-UX-CONSISTENCY-001`, 2026-08-31.

### ADR-038 — Solicitud inicial Supabase, procesamiento financiero separado

- **Contexto:** los CTA de catálogos ya conectados se deshabilitaban cuando una fase posterior podía tocar finanzas, aunque el primer acto solo registraba intención. El propietario ordenó eliminar esa dependencia y los mensajes técnicos al usuario.
- **Decisión:** `program_requests` es la única autoridad de toda solicitud inicial posterior al corte. El backend deriva `auth.uid() → affiliate_id → numero_control`; el navegador no elige identidad. `program_item_id` o `product_id` identifican exactamente un destino y `company_id` es opcional.
- **Idempotencia:** cada apertura del formulario genera una clave; el backend aplica `UNIQUE(affiliate_id,idempotency_key)` y devuelve el registro existente ante repetición. La UI añade bloqueo síncrono al envío.
- **Finanzas:** una fila puede iniciar como `requires_financial_processing`, pero crearla no calcula ni modifica tasa, saldo, préstamo, amortización, pago o descuento. `financial_processing_status` y `legacy_reference` quedan reservados para un handoff futuro explícito y auditado; no existe doble escritura a Google.
- **Histórico:** `marketplace_*_requests` y `program_benefit_requests` conservan registros anteriores y pueden concluir su workflow previo; sus RPC de alta dejan de estar disponibles para nuevas solicitudes.
- **Aprobación:** propietario, instrucción explícita `PRIORIDAD MASTER PLAN — SOLICITUDES REALES EN SUPABASE` del 2026-08-22.

### ADR-037 — Catálogo por programa sin mezclar transacciones ni finanzas

- **Contexto:** el propietario detectó que Storage contenía assets sin entidad ni cutover, usando `8 Suti Farma` como control, y autorizó una reconciliación masiva de catálogos con UI Claude existente.
- **Decisión:** `program_catalog_items` y `program_catalog_item_assets` son autoridad Supabase de cada catálogo no financiero inequívoco. No se crea una entidad `programs` monolítica: `program_key` delimita consumidores y `source_payload` conserva campos históricos sin grant al browser.
- **Assets:** se reutilizan objetos de MASTER ASSET EVACUATION por hoja/fila/columna/hash. Objetos conservadoramente privados reciben lectura RLS solo cuando están ligados a un producto habilitado; no se copian ni se vuelven públicos.
- **Legacy:** precio de contado puede proyectarse; tasas, crédito, plazo, enganche, pago, amortización, elegibilidad y solicitudes históricas no. La solicitud Supabase se habilita únicamente para Farma, que no tiene writer transaccional histórico separado demostrado.
- **UI:** la navegación Claude permanece en código; Repository entrega las filas. `Disponibles ahora`, cards, detalle, CTA y estados loading/error/empty se conservan. Terrenos dedicado queda `UI_NOT_CONNECTED` porque su geometría hardcodeada no equivale a la hoja.
- **Aprobación:** propietario, instrucción explícita `PRIORIDAD MASTER PLAN — DATA COVERAGE & UI CUTOVER` del 2026-08-22.

### ADR-035 — Cierre operativo con recuperación histórica pendiente

- **Contexto:** 14,477/14,480 URLs únicas fueron recuperadas; no quedan dependencias Glide runtime, columnas sin mapear, objetos faltantes ni huérfanos. `Íconos!B2:B4` ya no es recuperable desde las fuentes o respaldos disponibles.
- **Decisión:** aceptar la tarea como `OPERATIONALLY COMPLETE / HISTORICAL RECOVERY PENDING`, mantener `HISTORICAL_ASSET_RECOVERY_PENDING = 3` y permitir que el MASTER PLAN continúe.
- **Restricciones:** los tres registros permanecen documentados como no recuperados; no se inventan, sustituyen ni usan sus URLs Glide/Firebase como fallback. Una ejecución normal no vuelve a descargar URLs fallidas; únicamente `--retry-failed`, después de recibir originales recuperables, puede reabrirlas.
- **Cierre futuro:** subir los tres originales a Supabase Storage, vincularlos con sus coordenadas históricas, ejecutar `--retry-failed` y reconciliar 14,480/14,480.
- **Aprobación:** propietario, instrucción explícita del 2026-08-22.

### ADR-034 — Evacuación física y semántica de archivos Glide

- **Contexto:** cancelar Glide eliminaría archivos todavía referenciados por el Excel maestro, las 98 hojas de `SutiApp Final` y otras fuentes históricas. Guardar solo la URL histórica no preserva el archivo ni su función.
- **Decisión:** cada referencia identificable se descarga y valida, se deduplica por SHA-256 cuando sea seguro, se almacena físicamente en Supabase Storage y conserva todas sus relaciones de origen/semántica. `source_url` es provenance; runtime usa la relación Supabase. Las columnas con valores parciales también quedan catalogadas.
- **Identidad:** archivos del Excel maestro se vinculan por `affiliate.id` después de una coincidencia exacta e inequívoca de `numero_control` TEXT raw. Una ambigüedad bloquea solo esa fila/archivo.
- **Seguridad:** PII y documentos personales se almacenan en bucket privado con RLS para propietario o admin autorizado. Clasificación incierta usa privado/PENDING, nunca público por inferencia.
- **Legacy:** leer URLs en hojas financieras no cambia autoridad, fórmulas, triggers ni writers. Esos archivos pueden preservarse físicamente, pero permanecen `PENDING_DOMAIN_LINK` y fuera de runtime hasta decisión Phase 7.
- **Consecuencia:** no existe fallback `Supabase → Glide`; un fallo muestra placeholder/error. No se puede cerrar mientras queden dependencias Glide runtime en dominios migrados o columnas de archivos sin mapear.
- **Aprobación:** propietario, instrucción “MASTER ASSET EVACUATION — GLIDE → SUPABASE” del 2026-08-22 y ampliación adjunta obligatoria.

### ADR-033 — Phase 6: portal empresarial sin términos comerciales inventados

- **Contexto:** Phase 3 estableció Auth y membresía tenant para el Panel Empresarial, pero no autorizó planes, precios ni suscripciones. Phase 6 fue autorizada expresamente con aplicación estricta, RLS forzada, cero registros inventados y preservación de empresas, Auth, afiliados, históricos y legacy.
- **Decisión:** `company_portal_plans` y `company_portal_subscriptions` son las autoridades Supabase del catálogo comercial y la suscripción empresarial. Ambas inician vacías. Una empresa sin suscripción conserva el estado explícito `pending`; una membresía técnica no crea ni implica un plan.
- **Seguridad:** H005_TEST administra mediante `company_portal.read/write`; miembros empresariales leen únicamente su tenant; usuarios normales no escriben; RLS queda habilitada y forzada. Las policies administrativas de membresía no permiten autoasignación del cliente.
- **Legacy:** no se leen ni escriben Ahorro, Préstamos, Google Sheets, Apps Script, fórmulas, saldos, amortizaciones o conciliaciones.
- **Consecuencia:** el Portal Empresarial proyecta métricas comerciales reales y muestra configuración pendiente cuando faltan términos autorizados, sin recurrir a `DATA`, mocks o almacenamiento del navegador.
- **Aprobación:** propietario, autorización explícita de `python scripts/apply-phase6.py` del 2026-08-22.

### ADR-032 — Phase 5: operación no financiera sin mezclar historial legacy

- **Contexto:** Mi Historial combinaba `financeStore/localStorage` con `DATA.solicitudes` mock. Phase 3 ya creó solicitudes de beneficio y cotizaciones comerciales reales; las demás hojas de solicitudes contienen PII y, en su mayoría, nómina, financiamiento, fondos o cálculos.
- **Decisión:** `operationsStore` proyecta exclusivamente `marketplace_benefit_requests` y `marketplace_quote_requests` autorizadas por RLS hacia el contrato Claude de Historial/Tracking. Los estados backend derivan el timeline; no se crea configuración local de flujos.
- **Consecuencia:** se retiran mocks productivos de Historial. La UI informa que el historial financiero está pendiente de su sistema legacy y no lo sustituye.
- **Aprobación:** propietario, continuación automática del MASTER PLAN del 2026-08-21.

### ADR-031 — Phase 4: membresías catalogales separadas de nómina y programas

- **Contexto:** `Membresias` contiene seis ofertas claramente mapeadas al diseño; `Solicitudes membresía` contiene 467 transacciones históricas con PII, documentos, estatus y decisiones de suficiencia/descuento por nómina. Las tarjetas llamadas “programas” mezclan navegación, comercio, contenido institucional y legacy financiero.
- **Decisión:** Supabase `membership_offerings` + Storage es la autoridad del catálogo. Solicitudes históricas permanecen Google legacy sin cutover. No se crea `programs` genérica: cada consumidor conserva la autoridad de su dominio y la navegación Claude sigue en código.
- **Seguridad:** lectura pública solo habilitada; Admin H005_TEST escribe por permisos/RLS. Procedencia histórica es inmutable y solo filas `ADMIN_PHASE4` pueden borrarse. No hay writer anónimo ni secretos browser.
- **Consecuencia:** el seed, `localStorage`, data URLs y URLs externas dejan de ser autoridad de Membresías. Los programas financieros no se desbloquean ni se reinterpretan.
- **Aprobación:** propietario, continuación automática del MASTER PLAN del 2026-08-21.

### ADR-030 — Phase 3: comercio real sin inventar catálogo ni rediseñar Claude

- **Contexto:** el propietario autorizó completar Marketplace y Convenios con Supabase, manteniendo Claude Design. Google contiene tres categorías comerciales claras, pero las hojas de subcategorías/productos están vacías y las filas empresariales/presupuestos restantes no demuestran autoridad productiva suficiente.
- **Decisión:** `marketplace_categories`, `marketplace_products`, assets, promociones, favoritos, cotizaciones, solicitudes y membresías empresariales son autoridades separadas en Supabase. Solo se importan las tres categorías inequívocas. Productos, membresías, cotizaciones y solicitudes inician vacíos; texto no reconciliado puede conservarse en `category_raw`/`subcategory_raw` sin crear catálogo falso.
- **Seguridad:** RLS forzada separa afiliado, Admin y empresa destino; un miembro empresarial escribe solo su tenant. H005_TEST conserva permisos administrativos explícitos. No hay escrituras anónimas ni Secret Key en navegador.
- **Legacy:** `Choice`, los catálogos no comerciales, Ahorro, Préstamos, Apps Script, fondos, amortizaciones y cálculos no se migran ni modifican.
- **Consecuencia:** stores locales y `DATA` dejan de ser autoridad comercial. La UI Claude conserva tarjetas, filtros, carruseles, detalle, sheets, tabs y paneles; una ausencia se representa como vacío o pendiente.
- **Aprobación:** propietario, decisión PHASE 3 del 2026-08-21.

### ADR-029 — Phase 2: contenido dinámico sin convertir la UI en base de datos

- **Contexto:** el propietario autorizó Supabase como autoridad productiva para contenido administrable y mantuvo Claude Design como contrato visual/funcional. Noticias carece de fuente histórica inequívoca; H-DATA-001 demostró las hojas `Información educativa` y `Tutoriales`.
- **Decisión:** crear autoridades separadas `news_articles/news_settings`, `educational_resources` y `managed_copy_overrides`. Noticias inicia vacía. Las 32 filas educativas se importan exactas como procedencia, despublicadas, con assets Storage. Menús, rutas, secciones visuales y formularios no se vuelven database-driven.
- **Seguridad:** H005_TEST escribe mediante permisos `news/content` y RLS forzada; usuarios normales solo leen publicado/habilitado; anónimo no escribe; no existe Secret Key en navegador.
- **Legacy:** cuatro tutoriales describen Ahorro, pero solo se migra contenido audiovisual; saldos, solicitudes, fórmulas, triggers y cálculos permanecen Google legacy.
- **Consecuencia:** `DATA`, `adminStore`, `copyStore/localStorage` y URLs Glide dejan de ser autoridades de estos dominios; estados vacío/error/pending preservan la UI.
- **Aprobación:** propietario, decisión PHASE 2 del 2026-08-21.

### ADR-027 — CRUD visual y empresarial sin procedencia inventada

- **Contexto:** H-008 autorizó el principal y RLS, pero solo branding tenía UI de escritura. Banners, popups, empresas y documentos conservaban módulos locales o no tenían editor productivo; sus tablas exigían coordenadas de importación incompatibles con contenido creado directamente por Admin.
- **Decisión:** mantener las autoridades `app_settings`, `app_assets`, `banners`, `popups`, `companies`, `company_assets` e `institutional_documents`. Las filas históricas usan `HISTORICAL_IMPORT`; las nuevas usan `ADMIN_H009` y coordenadas históricas nulas. Empresas/documentos reciben `enabled`; desactivar oculta al público sin borrar. No se crea una tabla genérica de contenido.
- **Seguridad:** grants de escritura por columna, policies por los diez permisos H-008, RLS forzada, Storage por bucket y auditoría trigger. `asset_sources` sigue sin lectura browser. Ningún rol se deriva de cargo, sindicato, puesto o control.
- **Consecuencia:** el panel actual permite crear, editar, reemplazar assets y desactivar los cinco dominios autorizados sin `DATA`, Glide o `localStorage`. Marketplace, planes/Auth empresarial, documentos privados del afiliado y todo legacy financiero permanecen fuera.
- **Aprobación:** propietario, autorización H-009 del 2026-08-21.

### ADR-026 — Autenticación y autorización administrativa H-008

- **Contexto:** el propietario autorizó H-008 y designó exclusivamente a H005_TEST; H005_TEST2 y H005_TEST3 deben seguir como usuarios normales. El gate anterior era estado simulado del navegador y no podía autorizar escrituras.
- **Decisión:** Supabase Auth autentica al principal y `public.admin_assignments`, `has_admin_permission()` y RLS autorizan diez permisos visuales mínimos. La asignación se vincula al `auth_user_id` ya existente de H005_TEST. No se deriva ningún permiso de `cargo`, sindicato, puesto o `numero_control`.
- **Seguridad:** clientes autenticados solo leen su propia asignación y no pueden crearla, editarla ni promoverse. Las escrituras autorizadas en tablas y Storage se verifican con RLS; triggers registran actor, recurso, acción, target, timestamp y resultado exitoso. No hay Secret Key, `service_role` ni contraseña administrativa en frontend o bundle.
- **Consecuencia:** H005_TEST puede administrar los recursos visuales permitidos; H005_TEST2, H005_TEST3 y anónimo quedan denegados por backend. Una identidad puede ser afiliado, admin o ambas y la arquitectura mantiene `actor_real` separado de un futuro `usuario_contexto`. El CRUD avanzado de los otros módulos no forma parte de H-008.
- **Aprobación:** propietario, autorización H-008 y designación de H005_TEST del 2026-08-21.

### ADR-025 — Autoridad única de ícono, instalación y PWA

- **Contexto:** la pantalla administrativa guardaba textos en `localStorage`, cinco imágenes mediante `image-slot` y tenía textos/iconos PWA hardcodeados, mientras H-007.2 ya había creado `app_assets` y Storage. El acceso Admin continúa simulado y no puede autorizar escrituras productivas desde navegador.
- **Decisión:** crear únicamente el singleton mínimo `public.app_settings` para textos y relaciones a assets; reutilizar `brand.pwa.512`, `brand.favicon-pwa-192`, `brand.pwa.apple-touch` y `brand.pwa.maskable-512`, y registrar `brand.institutional-seal`. Las posiciones de instalación 1/2/3 son relaciones nullable y explícitas. Favicon/manifest/PWA se sincronizan desde Supabase mediante un proceso server-side reproducible.
- **Seguridad:** `app_settings` tiene RLS habilitada y forzada, sólo `SELECT` para `anon`/`authenticated`, cero policies/grants cliente de escritura y ningún secreto en frontend. El proceso administrativo local usa `SUPABASE_SECRET_KEY`; la pantalla permanece read-only hasta existir Auth administrativa real y autorización backend/RLS.
- **Consecuencia:** Home, Admin y el sello consumen una única proyección Supabase sin fallback. Las tres pantallas permanecen no configuradas hasta recibir archivos autorizados. La escritura y Storage fueron probados de forma reversible y el estado original se restauró.
- **Aprobación:** propietario, solicitud “Admin → Ícono e instalación” del 2026-08-21.

### ADR-024 — Directorio empresarial real y popups sin reglas inventadas

- **Contexto:** H-007.3 autoriza identificar la fuente empresarial real usando la infraestructura H-007.2. La lectura acotada confirmó 33 filas significativas en `Convenios2`, mientras `Convenios Suti` sólo tiene encabezados y `Empresas Suticompras` conserva una única fila de prueba incompleta.
- **Decisión:** `Convenios2!A1:I46` es la procedencia histórica autoritativa del directorio público mostrado en Convenios. El orden físico y las celdas raw se preservan en el snapshot `41871AE58415B5654F37058BF361350E598B93DD8AFF9EF3BA07BC94ECA4718F`; Supabase `public.companies` y `public.company_assets` son la autoridad runtime. `Imagen` se vincula como `cover`, no como logo; las dos imágenes adicionales de `WEB` se conservan como `gallery`. No se parsean nombres, descuentos, categorías ni beneficios.
- **Límite:** esta autoridad no incluye Marketplace completo, productos, planes, usuarios/Auth de empresa, segmentación o catálogos administrativos. Los tres candidatos de `Promociones` permanecen deshabilitados porque no existen reglas históricas de título, cuerpo, acción, audiencia, vigencia o publicación.
- **Consecuencia:** la UI pública usa `CompaniesRepository` sin `DATA`, stores locales ni URL Glide. Los sistemas financieros y Google legacy quedan intactos.
- **Aprobación:** propietario, instrucción H-007.3 del 2026-08-21.

### ADR-023 — Autoridad visual, deduplicación y bloqueo aislado de Empresas

- **Contexto:** H-007.2 autoriza assets y empresas independientemente de H-007.1, exige Storage reproducible y prohíbe fallback a Glide. La única fila de `Empresas Suticompras` no representa una empresa productiva válida.
- **Decisión:** `public.app_assets` + Storage decide el archivo runtime; `asset_sources` conserva procedencia histórica sin acceso browser. Los buckets se separan por app, empresa y documentos, y el contenido idéntico reutiliza una ruta SHA-256. `category_raw` no se convierte en catálogo. La fila de prueba empresarial no se migra.
- **Consecuencia:** Home y contenido institucional usan Storage sin fallback. Marketplace banners y popups se preservan deshabilitados hasta tener cutover/semántica; Empresas queda bloqueado sin bloquear los demás assets. Favicon/PWA mantiene copia estática necesaria, vinculada por hash/procedencia.
- **Aprobación:** propietario, instrucción H-007.2 del 2026-08-21.

### ADR-022 — Separación catalogal y gate de autoridad

- **Contexto:** `Choice`, `Íconos` y las hojas catalogales agregaban segmentación, configuración, Marketplace, reglas de programa, inversión, pago/cobro y helpers Glide bajo una sola etiqueta.
- **Decisión:** cada grupo recibe exactamente una clasificación H-007.1; no se crea una tabla genérica `catalogs`. Cargo sindical, categoría laboral, rol operativo Glide y permiso técnico permanecen conceptos distintos. Inversión, pago, cobro, nómina, plazo y estados financieros permanecen `FINANCIAL_LEGACY`.
- **Consecuencia:** una tabla solo puede crearse con owner/escritor, autoridad y consumidor reconciliados, sin escritores paralelos ni dependencia financiera. H-007.1 documenta 27 subdominios pero no migra ninguno porque los writers Google siguen desconocidos y los candidatos con consumidor conocido están acoplados a writers locales o filtros financieros.
- **Aprobación:** propietario, instrucción H-007.1 del 2026-08-21.

### ADR-021 — Cutover de contenido institucional H-007

- **Contexto:** H-DATA-001 clasificó cinco dominios `SUPABASE_NOW`. El perfilado bounded confirmó cuatro dominios institucionales independientes y reveló que el agregado “Catálogos de segmentación” mezcla segmentación, catálogos comerciales y estados de pago/cobro.
- **Decisión:** después de reconciliar 60/60 filas significativas, `public.directory_members`, `public.minutes`, `public.institutional_documents` y `public.institutional_programs` son las únicas autoridades productivas de esos cuatro dominios. Google conserva procedencia histórica read-only. Catálogos no se divide ni migra sin una decisión posterior por subdominio.
- **Consecuencia:** los lectores migrados fallan de forma controlada y no vuelven a mocks, `DATA`, `localStorage`, JSON o Google. Las URLs históricas permanecen referencias; no se copian archivos. La tabla informativa de Finanzas excluye expresamente las columnas `T:V` y no altera Ahorro, Préstamos o lógica financiera legacy.
- **Aprobación:** propietario, autorización H-007 del 2026-08-21, incluida la regla de bloquear solo el dominio no preparado y continuar los independientes.

### ADR-020 — Proyección única de identidad para la demo

- **Contexto:** H-006 requiere mostrar la misma fila real en las cuatro áreas prioritarias sin consultas repetidas ni mezclar identidad real con montos o datos locales ficticios.
- **Decisión:** `AffiliateAuth` deriva una proyección in-memory inmediatamente después de `AffiliateRepository.getCurrentAffiliate()`. TopBar, Inicio, Perfil y Credencial sólo consumen esa proyección. La foto local, banco local y valores financieros mock no se presentan como parte del afiliado.
- **Consecuencia:** una falla de Supabase bloquea el shell con el error controlado existente; no hay fallback. Los consumidores de `DATA.user` fuera del alcance quedan `PENDING H-LATER`, y Google legacy permanece intacto.
- **Aprobación:** propietario, autorización H-006 del 2026-08-21.

### ADR-019 — Login real y activación gradual

- **Contexto:** H-005 sustituye el acceso simulado del afiliado por Supabase Auth y valida el circuito con una única cuenta real expresamente controlada por el propietario.
- **Decisión:** Supabase Auth decide sesión y credenciales. `AffiliateRepository.getCurrentAffiliate()` resuelve la identidad de negocio exclusivamente por el principal autenticado y `auth_user_id`; el frontend no selecciona `numero_control`. No se crean en esta H las 904 cuentas elegibles ni se inventan contraseñas.
- **Consecuencia:** los afiliados sin Auth permanecen en `public.affiliates`; `DATA.user` puede seguir alimentando pantallas todavía no migradas, pero nunca autenticación, acceso ni sesión. Recuperación de contraseña, administración e impersonación quedan para sus H autorizadas.
- **Aprobación:** propietario, autorización H-005 y Option A del 2026-08-21.

### ADR-018 — Cutover de Afiliados a Supabase

- **Contexto:** H-004 aplicó la migración versionada e importó el universo aprobado desde `Usuarios SUTIAPP.xlsx`.
- **Decisión:** `public.affiliates` queda como autoridad productiva del dominio Afiliados después de reconciliar 947 fuente = 947 destino y fingerprint completo. El Excel conserva procedencia, hash y orden histórico; no opera como fallback ni segundo escritor.
- **Consecuencia:** ninguna pantalla migrada podrá volver a `DATA.user`, mocks o `localStorage`. Las pantallas actuales siguen siendo prototipo no migrado hasta su H correspondiente. `numero_control` continúa nullable, no unique y TEXT; Auth continúa opcional.
- **Aprobación:** propietario, instrucción H-004 del 2026-08-21.

## Resoluciones H-001 — 2026-08-21

### ADR-011 — Fuente histórica de afiliados

- **Contexto:** el prototipo presenta `DATA.user`, viewer, snapshots y `localStorage`, ninguno productivo.
- **Decisión:** la autoridad de negocio es `Usuarios SUTIAPP.xlsx`, hoja `Usuarios`, SHA-256 `F4BA18ABE82B148ED65737DB16074303627F96D37FA6F9F025E0A10649BD9591`; `Número de control` es el identificador histórico permanente. El orden físico actual del Excel es el orden autoritativo para esta migración.
- **Consecuencia:** `SutiApp Final`, Google Sheets, CSVs anteriores, mocks, frontend y archivos de diseño quedan clasificados como no autoritativos para el padrón. En email duplicado, el primer registro por ordinal del Excel conserva candidatura Auth y los posteriores no, sin eliminar ni alterar afiliados.
- **Aprobación:** propietario, instrucción final H-002 del 2026-08-21 que sustituye las designaciones previas de SutiApp/Glide y CSV.

### ADR-012 — Entidad única `affiliate`

- **Contexto:** separar `users` y `profiles` duplicaría hoy una misma identidad y ciclo de vida.
- **Decisión:** una entidad conceptual `affiliate`, con UUID interno, `numero_control` histórico, emails separados, vínculo Auth opcional, elegibilidad, estado, procedencia y timestamps. La afirmación previa de unicidad queda sustituida expresamente por ADR-017: no se aprueba `UNIQUE(numero_control)` mientras existan anomalías históricas.
- **Consecuencia:** un afiliado puede existir sin Auth; el nombre físico final se decidirá durante diseño de schema autorizado.
- **Aprobación:** propietario, instrucción H-002 del 2026-08-21.

### ADR-013 — Semántica de email

- **Contexto:** el email histórico puede estar vacío, ser inválido, duplicado o diferir del email de credencial.
- **Decisión:** preservar `historical_email_raw`, derivar `historical_email_normalized` y mantener el email Auth como credencial separada. En duplicados, solo el primer registro según orden autoritativo demostrado puede ser candidato Auth.
- **Consecuencia:** no inventar emails, eliminar afiliados ni sobrescribir el histórico; el cambio de credencial requiere un procedimiento futuro autorizado y verificable.
- **Aprobación:** propietario, instrucción H-002 del 2026-08-21.

### ADR-014 — Principales y autorización técnica

- **Contexto:** afiliado, administrador, miembro de empresa, cargo, puesto, sindicato y rol técnico no son equivalentes.
- **Decisión:** principal autenticado→asignaciones técnicas/organizacionales→roles→permisos; validación backend/RLS.
- **Consecuencia:** una persona puede acumular relaciones sin duplicarse; cargo, sindicato, puesto, viewer, UI y `localStorage` no conceden permisos técnicos.
- **Aprobación:** propietario, instrucción H-002 del 2026-08-21.

### ADR-015 — Impersonación administrativa

- **Contexto:** soporte administrativo sin conocer contraseña ni confundir al administrador con el afiliado.
- **Decisión:** autorización backend con permiso específico, motivo obligatorio, revocación, auditoría completa y TTL máximo inicial de 30 minutos; renovar exige nueva autorización.
- **Consecuencia:** se prohíben cambios de credencial, Auth, roles, permisos, auditoría, históricos, identidad principal, `numero_control`, impersonación anidada y cualquier operación financiera sensible no auditada por módulo. La arquitectura permitirá step-up/MFA futuro.
- **Aprobación:** propietario, instrucción H-002 del 2026-08-21.

### ADR-016 — Data mapping obligatorio

- **Contexto:** migrar una pantalla sin trazar su fuente real crea autoridades implícitas y fallbacks.
- **Decisión:** mantener `DATA_MAPPING.md` como gate previo por dominio, sin convertir H-002 en el mapeo total de la app.
- **Consecuencia:** ninguna migración general avanza sin lectores, escritores, columnas, fuente futura, riesgo y dependencia legacy documentados.
- **Aprobación:** propietario, instrucción H-002 del 2026-08-21.

### ADR-017 — Tipo y preservación de `numero_control`

- **Contexto:** H-002 confirmó que el campo es un identificador de negocio y contiene vacíos, duplicados y valores textuales/no numéricos.
- **Decisión:** almacenar `numero_control` como `TEXT / STRING` y preservar exactamente el raw histórico. Se prohíbe convertirlo a número, retirar ceros iniciales, eliminar caracteres, expandir notación o corregirlo por iniciativa del sistema.
- **Consecuencia:** los tres valores no numéricos siguen siendo representables. Esta decisión no autoriza `UNIQUE(numero_control)` ni permite inventar valores para las nueve filas vacías; la identidad interna futura usa UUID.
- **Aprobación:** propietario, instrucción H-003 del 2026-08-21.

### ADR-028 — Activación gradual, recuperación e impersonación operativa

- **Contexto:** el MASTER COMPLETION PLAN autorizó completar Phase 1 reutilizando H-005/H-008, sin aprovisionamiento masivo ni permisos derivados de datos laborales.
- **Decisión:** la activación autoservicio requiere principal Supabase Auth con email confirmado y una coincidencia única `eligible` contra `historical_email_normalized`; recuperación usa exclusivamente Supabase Auth. La impersonación usa permiso backend `affiliates.impersonate`, motivo obligatorio, sesión no anidable, cierre explícito y TTL máximo de 30 minutos.
- **Consecuencia:** los 947 afiliados siguen existiendo con o sin Auth; `numero_control` nunca es credencial. `actor_real_auth_user_id` y `usuario_contexto_affiliate_id` permanecen separados en auditoría. Solo H005_TEST recibe los dos permisos de identidad; H005_TEST2/3 continúan normales.
- **Aprobación:** propietario, autorización de ejecución continua del MASTER COMPLETION PLAN del 2026-08-21.
### ADR-036 — Google legacy como autoridad operacional

- **Decisión:** Ahorro, Préstamos, políticas, tasas, plazos, elegibilidad, amortizaciones, saldos, pagos y conciliaciones permanecen en Google legacy. No se autoriza migración financiera a Supabase en Phase 7.
- **Frontera:** el browser invoca una Edge Function autenticada. La función deriva el afiliado efectivo y su `numero_control`; rechaza selectores de identidad del payload y llama al Apps Script privado con secreto server-side.
- **Operaciones autorizadas:** `overview` y `quote`, ambas de solo lectura. Nuevas solicitudes/escrituras siguen bloqueadas hasta demostrar writer, trigger, autorización, conciliación y prevención de doble escritura.
- **Fallo:** se muestra `PENDING/ERROR`; nunca se usa `DATA`, seed, JSON, `localStorage`, caché persistente o fórmula local.
- **ADR-039 supersedida — corrección de frontera 2026-08-22:** crear o consultar una solicitud nunca invoca Google. La aprobación administrativa explícita es el único evento que puede autorizar un append de una fila en `Historial de solicitudes`. `SutiApp Financial Handoff` puede conservar la idempotencia y el resultado técnico por `program_request_id`, pero no sustituye la fila legacy.
- **Writer permitido:** bajo `LockService`, verificar export previo, validar encabezados exactos, localizar la siguiente fila disponible dentro del lock, escribir un payload completo en las columnas existentes y registrar fila/timestamp/resultado. Solo `Historial de solicitudes`; append-only; ninguna fila histórica, columna, fórmula, encabezado, hoja, trigger o proceso posterior puede cambiar.
- **Gate de activación:** D Proceso, M afiliación, Y estado inicial, documentos obligatorios por tipo y semántica exacta de plazo deben demostrarse antes de activar el writer. Un campo `UNKNOWN` bloquea la exportación; no se rellena con inferencias históricas.
- **Estados equivalentes:** `status` + `financial_processing_status` deben distinguir revisión pendiente, aprobada pendiente de exportar, aprobada exportada y fallo de exportación. Supabase no marca exportado hasta confirmar Google; un fallo conserva la solicitud y admite retry idempotente.
- **Recovery:** deshabilitar el endpoint/secret detiene nuevos exports sin borrar solicitudes Supabase ni filas ya confirmadas. El UUID permite recuperar un timeout consultando el registro técnico antes de cualquier nuevo append.
### ADR-040 — Propuestas empresariales y clasificación estricta de Admin

- **Contexto:** el contrato Claude permite que empresas con plan adecuado propongan pop-ups y que Admin los apruebe o rechace. El prototipo almacenaba la cola localmente, mientras otros módulos Admin mezclaban autoridades no aprobadas.
- **Decisión:** `company_popup_proposals` es autoridad Supabase tenant-scoped. La revisión exige permiso backend y una aprobación crea `popups.enabled=false`, separando revisión de publicación. Ningún módulo unresolved usa store, mock o código como autoridad sustituta.
- **Seguridad/recuperación:** RLS forzada, membresía/plan/asset validados, RPC auditada y rollback condicionado a ausencia de aprobaciones.
- **Consecuencia:** Aprobaciones es productivo; Finanzas es híbrido; Fondos queda en la frontera Phase 7; diez módulos requieren decisiones de autoridad o arquitectura enumeradas en `ADMIN_REMAINING_MODULES_REPORT.md`.

### ADR-041 — Cutover de las decisiones Admin agrupadas

- **Contexto:** el propietario aprobó las cuatro recomendaciones agrupadas posteriores a ADR-040: segmentación Supabase; roles técnicos Supabase; frontera híbrida financiera; contenido Supabase para cuatro pantallas de Sindicato; estructura Claude versionada en código.
- **Decisión:** `segmentation_catalog_entries` y asignaciones de tags son autoridad no financiera; Auth → asignación → rol → permisos → RLS/RPC es autoridad técnica; catálogo/presentación/workflows no financieros viven en Supabase; las cuatro pantallas restantes de Sindicato inician vacías; navegación, menús, formularios y estructura permanecen en código con visibilidad backend. Convenios usa empresas, perfiles, beneficios y banners Supabase.
- **Seguridad:** H005_TEST es el único principal inicial; TEST2/3 continúan normales. Se prohíben autoasignación, mutación del rol de sistema y eliminación del último principal. Segmentación nunca concede permisos. RLS queda forzada y la auditoría separa actor y objetivo.
- **Legacy:** tasas, saldos, depósitos, elegibilidad, amortización, pagos, cálculos, conciliación y Apps Script financiero no se modifican y permanecen Phase 7.
- **Consecuencia:** los diez módulos quedan productivos; `OWNER_DECISION_REQUIRED` y “EN PREPARACIÓN” quedan en cero. Fondos y reglas conserva `BLOCKED_FINANCIAL_LEGACY`.
- **Aprobación:** propietario, aprobación explícita de las cuatro recomendaciones del 2026-08-22.

### ADR-042 — Contrato visual StepSimulatorV2 para Suti Préstamo

- **Contexto:** el propietario autorizó sustituir exclusivamente la presentación del paso Monto por el diseño `StepSimulatorV2`; el harness adjunto contenía fórmulas, límites, plazos, fondo y nómina de demostración no autoritativos.
- **Decisión:** `StepSimulatorV2` es el contrato visual vigente. Solo presenta un `FinancialSimulationResult` completo recibido por la frontera Phase 7; no calcula, completa ni reconstruye valores. Soporta `LOADING`, `READY`, `NOT_ELIGIBLE`, `ERROR` y `UNAVAILABLE`. Impacto y talón conservaron estado desactivado hasta la autorización posterior de ADR-050.
- **Gasto administrativo:** la UI soporta la regla confirmada de `$15 × número de pagos`, pero el total y el valor por pago deben llegar en el resultado autoritativo; esta decisión no asigna el cálculo a SutiApp ni cambia Google.
- **Consecuencia:** Monto cambia de contrato visual; Destino, Documentos, Resumen y el flujo posterior se preservan. Una respuesta incompleta falla de forma controlada, sin cálculo local, `localStorage`, mock o fallback.
- **Aprobación:** propietario, instrucción explícita de rediseño quirúrgico del 2026-08-22.

### ADR-043 — Autoridad mutable del expediente financiero del afiliado

- **Contexto:** `CHOICE Categoría de Empleado (pantalla inicio)` y `CHOICE SINDICATO (pantalla inicio)` son semillas iniciales, pero sindicato, categoría, tipo y estatus cambian durante la vida laboral. Los raw previamente importados no representan este contrato financiero.
- **Decisión:** el Excel exacto SHA-256 `F4BA18ABE82B148ED65737DB16074303627F96D37FA6F9F025E0A10649BD9591` puede sembrar una sola vez columnas 58/60. Después, `public.affiliates` es la autoridad productiva actual, editable en la superficie Admin existente mediante `affiliates.write` + RPC/RLS + auditoría por campo y control de concurrencia. No existe sync de regreso al Excel.
- **Derivados (actualizado por ADR-065):** fondo, tasa, plazo máximo, monto máximo y resultado nunca son atributos permanentes del afiliado. Se consultan de nuevo con el perfil vigente más el batch financiero Supabase activo.
- **Excepción de sesión autorizada (2026-08-25, origen actualizado por ADR-065):** `financial_session_snapshots` puede conservar durante un máximo absoluto de 15 minutos únicamente reglas Supabase ya filtradas para el afiliado efectivo. Es una copia `DERIVED`, temporal, personalizada, expirable y generada server-side; no es autoridad financiera ni fallback.
- **Binding e invalidación:** cada snapshot liga `affiliate_id`, actor Auth real, sesión de impersonación cuando existe, `financial_profile_version`, fingerprint completo del perfil, fingerprint del batch Supabase usado —incluida visibilidad—, fingerprint de `loan_term_policy` y versión del contrato de cálculo. TTL vencido, perfil/contexto/política/batch distintos o invalidación explícita impiden su uso aunque la fila siga presente.
- **Cálculo y confirmación (actualizado por ADR-064/065):** monto/fondo/plazo interactivos se resuelven por RPC autenticada contra el snapshot mediante el resolver certificado compartido con Edge, con cero consultas Google, cero llamadas Edge y cero fórmulas frontend. Confirmar vuelve a leer perfil, criterios Supabase y política, usa el mismo resolver y crea `program_requests` en un único flujo backend. Un cambio devuelve `409 CONDITIONS_CHANGED`, invalida la sesión y nunca confirma condiciones nuevas automáticamente.
- **Persistencia y seguridad:** RLS está habilitada y forzada; browser tiene cero lectura/escritura directa y sólo Edge/service role administra filas. La RPC autenticada puede leer internamente una fila propia después de validar todo el contexto, sin grant de tabla. La solicitud creada conserva su propio `financial_submission_snapshot` inmutable y no depende del snapshot de sesión. La recuperación puede retirar el caché sólo mientras no destruya historia contractual.
- **Histórico (origen actualizado por ADR-065):** cada solicitud financiera conserva un snapshot inmutable del perfil al solicitar y exige un snapshot completo de los criterios Supabase vigentes al aprobar, incluida regla/versión de gasto administrativo. Una edición posterior no cambia solicitudes previas.
- **Seguridad/recuperación:** segmentación laboral nunca concede permisos; los writers se pueden revocar sin borrar perfiles, auditoría ni snapshots. La aprobación común queda bloqueada si falta snapshot.
- **Aprobación:** propietario, corrección crítica del 2026-08-22 y `OWNER DECISION — AUTHORIZE TEMPORARY PERSONALIZED FINANCIAL SNAPSHOT`, 2026-08-25.

### ADR-044 — Writer final append-only de préstamo aprobado

- **Decisión:** una aprobación Admin con `program_requests.write` + `workflow.write` congela el payload A:AL y habilita el único write Google: append de una fila en `Historial de solicitudes`.
- **Idempotencia/recuperación:** Supabase serializa `ready_for_handoff → in_progress → handed_off|failed`; Apps Script usa `LockService` y reserva UUID/hash/fila en `SutiApp Financial Handoff` antes del append para recuperar timeouts sin duplicar.
- **Seguridad:** Edge/service-only; JWT y CORS vigentes; documentos permanecen privados y se proyectan como referencias opacas UUID+SHA, no URLs públicas. Proceso 3 falla cerrado sin documentos de aval autoritativos.
- **Límite:** `handed_off` solo tras read-back exacto. No amortización, pagos, conciliación, estados posteriores, triggers ni cambios a `Criterios de fondos`.
- **Validación:** A–J aislada PASS; Auth/RLS productivo negativo PASS y 0 Google writes. El append productivo requiere una solicitud controlada autorizada que pueda permanecer en el histórico.
- **Aprobación:** propietario, instrucción `FINAL APPROVED LOAN EXPORT WRITER` del 2026-08-23.

### ADR-045 — Responsabilidad editorial granular fail-closed

- **Contexto:** la migración local `20260823000200` mezclaba responsabilidad con autorización técnica, persistía email, convertía cualquier capacidad en `.write`, no separaba recursos compartidos y tenía recovery incompleto.
- **Decisión:** conservar `has_admin_permission` como autoridad técnica independiente y modelar responsabilidad con UUID durable de Auth + sección + acción exacta. Email sólo resuelve un usuario confirmado; no se almacena como autoridad. Autoasignación queda prohibida y todo cambio exige `authorization.write` backend con auditoría del actor real.
- **Fronteras:** Educación y Tutoriales se discriminan por `resource_kind`; Empresas mantiene ficha/assets base y Convenios mantiene perfiles/beneficios/audiencia con lectura de empresa. Publicar, ordenar y assets son capacidades separadas de update; borrar conserva la protección por origen.
- **Activación:** toda sección nace `DESIGN_ONLY`. Ninguna asignación tiene efecto hasta que una migración específica sustituya policies, valide cambios `OLD/NEW`, aísle Storage, conecte el contexto Admin y pase pruebas Admin/responsable/normal/anónimo. La foundation no se despliega sola.
- **Recovery:** el fundamento es aditivo y reversible; cada enforcement futuro debe restaurar exactamente policies, grants y triggers sustituidos.
- **Aprobación:** solicitud maestra de remediación y seguridad del propietario del 2026-08-23; despliegue de ownership todavía no autorizado en este corte.

### ADR-046 — Piloto de responsabilidad granular en Noticias

- **Contexto:** el propietario autorizó continuar después del corte de seguridad aprobado y exigió un piloto completo, backend/RLS real, limitado a Noticias.
- **Decisión:** desplegar la foundation y marcar únicamente `news` como `ENFORCED`. El principal H005_TEST resuelve email confirmado a UUID y asigna acciones independientes; el responsable no recibe roles técnicos ni acceso a otros módulos. Policies por operación, triggers `OLD/NEW`, rutas Storage por usuario y el contexto Admin son las barreras reales.
- **Revocación y auditoría:** asignar/revocar exige `authorization.write`, prohíbe autoescalación, registra actor real y tiene efecto en solicitudes posteriores y tras nueva sesión. El frontend sólo refleja el contexto backend.
- **Históricos:** `record_origin` no cambia; borrar requiere acción exacta y conserva el límite administrativo previo. La prueba no crea ni elimina históricos.
- **Recovery:** `00502 → 00501 → 00500 → 00400` restaura las policies Phase 2 y elimina foundation/enforcement sin DML; la cadena completa fue validada en una transacción con `ROLLBACK`.
- **Límite:** las otras nueve secciones permanecen `DESIGN_ONLY`; esta decisión no las activa ni modifica Google, Ahorro, Préstamos, fórmulas, triggers financieros o conciliaciones.
- **Aprobación:** instrucción `SECTION OWNERSHIP PILOT ENFORCEMENT` del propietario, 2026-08-23.
## ADR-081 — Depósito bancario obligatorio e inmutable en Suti Préstamo

La obligatoriedad bancaria de esta decisión queda sustituida únicamente por ADR-085. Autoridad, seguridad, validación de cuentas proporcionadas, celular, snapshot privado y atomicidad permanecen vigentes.

- **UX:** el wizard productivo queda `Monto → Depósito → Documentos → Resumen`. “Destino” y su nota libre dejan de formar parte del flujo; el afiliado selecciona una cuenta registrada o captura banco, tarjeta y CLABE, confirma el celular y revisa exclusivamente valores enmascarados.
- **Autoridad bancaria:** `affiliate_bank_accounts` sigue siendo la única autoridad mutable. `card_number` se agrega separado de `account_number`; el titular se deriva server-side del afiliado efectivo, la selección no cambia `is_primary` y toda escritura usa RPC autenticada/auditada.
- **Celular:** `affiliates.notification_phone` conserva el valor actual confirmado. `phone_raw` no cambia y sólo puede presentarse como sugerencia histórica explícita.
- **Solicitud:** `loan_request_deposit_snapshots` congela banco, titular, tarjeta, CLABE y celular dentro de la misma transacción service-only que crea `program_requests`. Es evidencia privada, sin acceso browser e inmutable; `financial_submission_snapshot` y la auditoría conservan sólo máscaras/últimos cuatro.
- **Seguridad:** la cuenta debe pertenecer al afiliado efectivo y seguir completa al confirmar. RLS/RPC niegan lectura/escritura cruzada y anónima; no hay `service_role` en frontend, fallback, mock, estado local autoritativo ni log de datos completos.
- **Legacy:** no cambian elegibilidad, 146 reglas, 35 fondos, 3 programas, tasas, fórmulas, amortización, conciliación, Google ni Apps Script. El handoff posterior a aprobación mantiene su frontera protegida.
- **Recovery:** `20260830000500_loan_deposit_step_recovery.sql` sólo revierte si no existe historia nueva de depósito/tarjeta/celular; de otro modo falla cerrado y preserva datos.
- **Aprobación:** `H-LOAN-DEPOSIT-STEP-001`, instrucción quirúrgica y autorización explícita de migración, despliegue Edge, E2E, commit y push, propietario, 2026-08-30.

## ADR-085 — Cuenta bancaria opcional en Depósito de Suti Préstamo

- **Decisión owner:** Banco, número de tarjeta bancaria y CLABE interbancaria no bloquean avanzar ni confirmar. El celular válido para notificaciones continúa requerido.
- **Cuenta proporcionada:** guardar o elegir una cuenta conserva sin relajación banco, titular server-side, tarjeta de 16 dígitos, CLABE con checksum, ownership y auditoría de ADR-081. Nunca se persiste una cuenta parcial.
- **Solicitud sin cuenta:** el writer service-only crea atómicamente `program_requests` y `loan_request_deposit_snapshots` con `source_bank_account_id`, banco, titular, tarjeta y CLABE en `NULL`; celular permanece presente. La proyección sólo expone `NULL` y máscara telefónica.
- **Autoridad y seguridad:** no se crea otra fuente. `affiliate_bank_accounts` sigue siendo la única autoridad bancaria; RLS, autoservicio efectivo, anónimo/cross-user denegados y cero secretos frontend permanecen.
- **Recovery:** `20260831000300_optional_loan_deposit_account_recovery.sql` restaura la obligatoriedad sólo mientras no exista historia con cuenta omitida; después aborta sin borrar ni reinterpretar solicitudes.
- **Aprobación:** `H-LOAN-DEPOSIT-OPTIONAL-BANK-001`, instrucción explícita del propietario, 2026-08-31.

## ADR-082 — Notificaciones derivadas y acuse durable en la autoridad

- **Autoridad:** no se crea tabla de notificaciones. El único aviso activo se deriva de `program_requests` para cotizaciones Marketplace posteriores al corte; `marketplace_quote_requests` permanece histórico y `DATA.notifs` deja de existir.
- **Lectura:** `list_self_marketplace_quote_notifications()` deriva el afiliado efectivo sin selector cliente y proyecta sólo folio, destino, estado, respuesta, fechas y `seen_at`. El `SELECT` directo sobre `program_requests` continúa revocado.
- **Escritura:** `mark_marketplace_quote_seen` es idempotente, acepta únicamente una cotización propia `approved` y conserva el writer del histórico previo. Cada nueva respuesta pone `seen_at=NULL`, por lo que el badge reaparece sólo ante un evento backend nuevo.
- **Cobertura:** cotización solicitada se muestra como estado real informativo y cotización respondida como evento leído/no leído. Requests generales, workflow/tracking, documentos, membresías, programas y beneficios no emiten avisos hasta tener contrato durable de evento/visto en su autoridad.
- **Seguridad y UI:** anónimo/cross-user denegados; RLS forzada permanece; cero `service_role` browser. Se preservan header, campana, badge, lista, tarjetas, navegación y responsive sin rediseño.
- **Recovery:** el lector puede retirarse sin datos. La columna `seen_at` sólo puede retirarse sin acuses o después de backup explícito; el recovery falla cerrado si ya existe historia.
- **Aprobación:** `H-NOTIFICATIONS-AUTHORITY-CUTOVER-001`, migración/E2E/commit/push solicitados explícitamente por el propietario, 2026-08-31.

## ADR-047 — Rollout masivo de responsabilidad granular por sección

- **Decisión:** reutilizar sin nueva arquitectura el modelo UUID + `section_key` + acción exacta de ADR-046 en Educación, Tutoriales, Empresas, Convenios, Banners, Popups, Documentos, Minutas, Programas y Marketplace.
- **Fronteras:** Educación ≠ Tutoriales; Empresas ≠ Convenios; Banners ≠ Popups; Documentos ≠ Minutas. Marketplace cubre sólo catálogo/productos/promociones/assets y no solicitudes, cotizaciones ni finanzas.
- **Seguridad:** RLS más trigger `OLD/NEW`, auditoría por acción, revocación inmediata, rutas de assets `<section>/<auth.uid()>/*` y denegación cruzada. Convenios no recibe `assets`.
- **Borrado:** filas existentes y relaciones sin origen previo se clasifican `HISTORICAL_IMPORT`; sólo orígenes administrativos explícitos son eliminables por responsable. Recovery conserva columnas/orígenes para no destruir procedencia posterior.
- **Activación:** 11 `ENFORCED`, cero `DESIGN_ONLY`; Minutas se añadió porque ya era una autoridad Supabase independiente omitida en el inventario inicial.
- **Exclusiones:** Google legacy, Apps Script, Finanzas, criterios de fondos y datos históricos: `NO INTERACTION`.

### ADR-048 — Centro de exportación operativa Admin

- **Contexto:** el propietario solicitó XLSX/CSV por dominio sin convertir el navegador en un selector irrestricto de Supabase ni confundir exportación con backup.
- **Decisión:** una Edge Function mantiene el registro explícito de dominios, tablas, columnas y filtros. El rol principal recibe `data_exports.read`; los responsables requieren una acción `export` independiente y sólo sobre su sección. Afiliados, solicitudes, membresías, catálogo maestro y auditoría permanecen globales.
- **PII/seguridad:** el padrón puede incluir PII autorizada bajo permiso global y aviso visible; se excluyen Auth, secretos, firmas, tokens, payloads y metadatos Storage. Límite 20,000, protección contra fórmulas, origen/JWT, descarga `no-store` y auditoría metadata-only.
- **Backup:** XLSX/CSV es una proyección temporal sin persistencia. Recuperación técnica sigue exclusivamente por dump/CLI/SQL.
- **Legacy:** `program_requests` puede proyectarse desde Supabase; no se consulta ni modifica Google, Apps Script, fórmulas, cálculos o conciliaciones.
- **Aprobación:** propietario, autorización explícita `AUTORIZACIÓN DEL PROPIETARIO — ADMIN DATA EXPORT CENTER`, 2026-08-23.
- **Estado:** `ACTIVE`. Migración y Edge desplegadas. Matriz live confirma Super Admin, responsable sin/con `news.export`, aislamiento cross-domain, usuario normal/anónimo, revocación, XLSX, CSV, filtros, conteo y auditoría. Cero grants automáticos y cleanup exacto.

# ADR-049 — Dashboard canónico Tu Sindicato y assets relacionales

- **Decisión:** `app/union-screen-registry.js` es el registro estructural único de las nueve experiencias visibles. Home y Admin lo consumen sin duplicar listas. El registro no contiene contenido de negocio ni sustituye ninguna autoridad Supabase.
- **Rutas autoritativas:** Comité → `directory_members`; Normas/Formatos → `institutional_documents` filtrado; Minutas → `minutes`; Finanzas informativa → `institutional_programs`; Convenios → pantalla/repositorios reales de empresas y beneficios; las tres pantallas restantes → `union_screen_content` + `union_content_blocks`.
- **Comité:** reutiliza el CRUD visual bajo la frontera de ownership `documents`, con origen histórico inmutable, publicación, orden y fotos por `app_assets`/Storage. No se crea un segundo sistema de permisos.
- **Assets union:** cabecera y bloques guardan UUID (`header_asset_id`/`asset_id`); se prohíben `image-slot`, `.image-slots.state.json`, `localStorage`, `FileReader.dataUrl` y URLs locales como autoridad.
- **Emergencias:** `OBSOLETE`; no existe ruta ni consumidor frontend verificable. Se retira del dashboard canónico sin borrar filas ni evidencia.
- **Despliegue:** `20260823000800` aplicada con autorización explícita del propietario el 2026-08-23. Matriz reversible de RLS, CRUD, procedencia, Storage y browser real en `PASS`; fixtures eliminados y 30/30 filas históricas preservadas.

## ADR-050 — Autoridad de nómina declarada e impacto informativo

- **Contexto:** el contrato Claude de Suti Préstamo contiene “Impacto en tu quincena” y “Tu talón de pago”, pero su harness usaba `DATA`, `nominaStore` y persistencia local de demostración. El propietario autorizó explícitamente el 2026-08-24 una autoridad de nómina declarada en Supabase y el 30% sólo informativo.
- **Decisión:** `affiliate_payroll_declarations` conserva exclusivamente percepciones y deducciones quincenales capturadas por el afiliado. No representa un talón oficial, no almacena el documento y no sustituye Google, Apps Script, reglas financieras ni un sistema de nómina.
- **Cálculo derivado:** `get_current_declared_payroll_impact(payment)` se ejecuta server-side después de que Google resuelve el pago vigente. Devuelve neto declarado, remanente, porcentajes de barra y comparación con 30%. La UI sólo formatea y representa esos valores.
- **Límite del 30%:** es una referencia visual informativa aportada por decisión del propietario. No concede ni deniega elegibilidad, aprobación, export, suficiencia, descuento de nómina, saldo, amortización o conciliación.
- **Seguridad:** tablas sin acceso directo; RLS forzada; RPC autenticadas; `auth.uid()` se vincula a `affiliates`; edición durante impersonación denegada; actor real auditado; control de versión evita sobrescritura.
- **Recuperación:** la migración es removible únicamente cuando no existan declaraciones. Si existen, el recovery falla cerrado y exige export/backup antes de eliminar la autoridad.

## ADR-051 — Plazos flexibles y solicitud asistida de préstamo (autoridad de acceso supersedida por ADR-097; autoridad financiera supersedida por ADR-065)

- **Contexto:** el propietario ordenó las tarjetas 6/12/18/24/“Otro” del diseño aprobado y autorizó que cualquier administrador activo tramite un préstamo para un afiliado, especialmente en atención a personas mayores.
- **Decisión:** Supabase conserva sólo la política de selección de plazo. Google `Criterios de fondos` conserva fondo, tasa, monto máximo, máximo de pagos y reglas financieras. La Edge Function intersecta ambas autoridades y calcula server-side; el navegador sólo representa respuestas completas.
- **Asistencia (supersedida por ADR-097):** ya no basta cualquier asignación administrativa. Se exige `affiliates.impersonate`; se conservan actor real, afiliado contexto, sesión, motivo y TTL.
- **Nómina:** sustituye únicamente la prohibición de escritura impersonada de ADR-050/INV-086. Una sesión válida permite capturar la declaración Supabase del afiliado; no crea talón oficial ni modifica Google.
- **Solicitud:** `program_requests` continúa como autoridad única del alta inicial. El ítem `prestamo` sólo enruta y no replica tasas ni cálculos.
- **Seguridad:** sin credenciales del afiliado, sin anidamiento, con RLS/RPC backend. La excepción visual sólo permite `loan` bajo contexto activo.
- **Aprobación:** decisión explícita vigente del propietario, 2026-08-24; supersede restricciones anteriores sólo en estos puntos.

## ADR-052 — Mínimo personalizado de un pago (autoridad supersedida por ADR-065)

- **Contexto:** el propietario determinó que “Otro” debe permitir liquidar un préstamo en un solo pago.
- **Decisión:** el mínimo autoritativo de plazo personalizado cambia de 6 a 1 pago; las sugerencias visibles 6/12/18/24 permanecen sin cambios. Google conserva el máximo por fondo, la tasa y todos los cálculos.
- **Implementación:** `loan_term_policy.custom_min_term=1`; la Edge intersecta `1..máximo Google` y cotiza server-side. El navegador sólo aplica el rango recibido.
- **Aprobación:** decisión explícita del propietario, 2026-08-24.

## ADR-053 — Visibilidad temporal administrable de criterios financieros (autoridad/writer supersedidos por ADR-065)

- **Autoridad:** Google `Criterios de fondos` conserva elegibilidad, categoría, sindicato, fondo, tasa, monto, plazo y fecha. La primera columna completamente libre después de O es P y su único contrato nuevo es `VISIBILIDAD SUTIAPP`; M `MOSTRAR PROGRAMA` permanece histórico y sin cambios.
- **Modos:** vacío o `AUTO` aplica la política automática; `MOSTRAR` fuerza visibilidad y `OCULTAR` fuerza ocultamiento, siempre después de cumplir categoría y sindicato. Un override no altera elegibilidad, tasa, cálculo, fecha ni solicitud.
- **Política AUTO:** criterios permanentes sin fecha permanecen visibles todo el año. Un criterio fechado es visible desde la fecha de negocio actual hasta el último día del cuarto mes calendario incluido; fechas pasadas o posteriores a esa ventana quedan ocultas. La fecha estructurada N tiene prioridad, H es fallback y el nombre sólo es fallback histórico.
- **Administración:** `Fondos y reglas` muestra política, configuración y estado efectivo. Cambiar P exige permiso específico, JWT, Edge Function, Sheets API con identidad técnica `drive.file`, fingerprint de A:O, motivo para excepciones, confirmación, snapshot A:O, read-back, rollback y auditoría durable del actor real. El navegador nunca escribe Google ni recibe secretos.
- **Recuperación:** revocar permisos y restaurar las funciones desactiva el control; la auditoría se conserva y P puede ignorarse sin tocar A:O. No existe réplica de overrides en Supabase.
- **Estado operativo:** `PASS`. El proyecto aislado `expanded-talon-506522-r7` y la identidad dedicada `soporte.sutiapp@gmail.com` conceden únicamente `drive.file` al workbook seleccionado con Picker. `financial-criteria-admin` escribe P por Sheets API; la prueba reversible `AUTO → MOSTRAR → OCULTAR → AUTO` dejó A:O/M intactas y tres auditorías confirmadas. La antigua ruta Web App HTTP 403 fue sustituida sin ampliar scopes ni usar identidad personal productiva.
- **Aprobación:** política explícita del propietario `OWNER DECISION — POLÍTICA DE VISIBILIDAD DE FONDOS EN SUTIAPP`, 2026-08-24.

## ADR-054 — Foto administrable del header colapsado de Inicio

- **Contexto:** el propietario solicitó una foto visible durante el colapso reversible de Inicio, administrable sin tocar código y disponible sin red.
- **Decisión:** `home.header.collapsed` es la única clave consumida por Inicio y Branding. Un registro `app_assets` READY con esa clave es el override Admin; `VisualContent` lo proyecta de forma descartable al store de recursos. Sin override, la resolución continúa por slot de usuario, default local versionado e icono.
- **Offline:** la foto aprobada del Comité Ejecutivo Estatal 2022–2028 se incluye en el app-shell y service worker. Es un default de producto explícitamente autorizado, no una autoridad que acepte escrituras ni una reconstrucción de datos eliminados.
- **Administración:** upload/reemplazo exige sesión Admin, permiso `assets.write`, RLS y Storage existentes. “Restaurar la original” cambia el asset a `DISABLED`, conserva procedencia y vuelve al default sin borrar historia.
- **UI/motion:** el progreso de imagen se deriva de scroll; sólo escribe `transform` y `opacity`, conserva el contrato Claude, no captura eventos y no añade velo o degradado.
- **Aprobación:** solicitud explícita del propietario del 2026-08-24.

## ADR-055 — Blur exclusivo del odómetro financiero

- **Contexto:** el propietario rechazó los skeletons opacos de la tarjeta de resultado y solicitó un odómetro slot-machine visible durante la carga y al revelar importes reales.
- **Decisión visual:** los cinco importes de `StepSimulatorV2` usan carretes verticales de glifos. Cada transición recorre seis vueltas y todos los carretes terminan en 1 segundo como máximo; no se añade tiempo por columna. Cada cambio válido de fondo, importe o plazo reinicia inmediatamente los carretes con glifos de carga neutrales; una cotización anterior que no coincide con la selección actual no se presenta como importe ni como destino accesible. Al llegar la nueva cotización, únicamente ese resultado autoritativo ejecuta su propio ciclo. Durante una espera más larga, los glifos permanecen visibles y estáticos al completar ese único ciclo. Un error controlado conserva la estructura y los carretes neutrales, pero no expone importes de una selección distinta; nunca existe un intervalo sin dígitos.
- **Excepción motion:** se autoriza `filter: blur()` exclusivamente en el track interno de glifos del odómetro y de forma proporcional a su velocidad. La misma animación WAAPI es el único escritor de `transform + filter` de ese track; contenedores, tarjeta y demás pantallas conservan la regla general `transform/opacity`.
- **Accesibilidad/estado:** con reduced motion o documento oculto no hay giro ni blur; cuando existe resultado se muestra directamente el valor final. Los carretes de carga no anuncian cifras y el valor confirmado conserva `role=img` + `aria-label` real.
- **Finanzas:** el efecto no calcula, interpola ni inventa importes de negocio. El valor final proviene exclusivamente de `FinancialSimulationResult`; Google, Edge, Repository y reglas permanecen sin cambio.
- **Aprobación:** autorización explícita del propietario para usar `filter blur` exclusivamente en los glifos internos del odómetro, 2026-08-24; duración máxima global de 1 segundo solicitada explícitamente el 2026-08-25; continuidad visible sin intervalo vacío aprobada explícitamente el 2026-08-25; la solicitud de corregir la mezcla de cotizaciones en Suti Préstamo aclara el 2026-08-27 que continuidad visual no autoriza mostrar importes de una selección anterior.

## ADR-056 — Activación productiva diferida y dry run documental

- **Contexto:** SutiApp continúa en desarrollo local y aún no tiene URL, dominio, Site URL, Redirect URLs, callback y entrega de correo productivos definitivos.
- **Decisión Auth:** no enviar correo, crear Auth, modificar Site URL ni configurar localhost para certificar activación. La arquitectura de activación queda verificada y la prueba positiva se registra como `AUTH-PROD-ACTIVATION-CERT / DEFERRED_UNTIL_ONLINE`.
- **Estado:** Fase 1 queda `PASS_WITH_DEFERRED_PRODUCTION_ACTIVATION_TEST`, pero no `CLOSED` hasta completar el flujo real online.
- **Continuidad:** el pendiente no bloquea trabajo independiente. Se autoriza Fase 2 exclusivamente `DRY RUN ONLY`, sin insertar, actualizar, borrar, reasignar o mover relaciones/assets/objetos.
- **Matching:** UUID existente; `numero_control` TEXT exacto y único; identificador histórico único demostrado. Nombre no identifica y email ambiguo nunca resuelve una asociación.
- **Duplicados:** 13 grupos/28 filas de control y 7 grupos/16 filas de email permanecen intactos; no fusionar, reasignar ni borrar.
- **Aprobación:** decisión explícita del propietario `DEFER REAL ACTIVATION UNTIL ONLINE`, 2026-08-24.

## ADR-057 — Cierre documental y certificación end-to-end del expediente

- **Decisión de Fase 2:** 12,901 relaciones existentes están correctamente vinculadas; no existen writes deterministas, relaciones ambiguas/incorrectas ni huérfanos en `private-assets`. Fase 2 queda `PASS / CLOSED` y solo se reabre ante regresión demostrable.
- **Frontera separada:** cinco huérfanos de `app-assets` no pertenecen al expediente privado. Quedan inmóviles bajo `APP-ASSETS-ORPHAN-AUDIT` y no bloquean Identidad/Expediente.
- **Autoridad runtime:** `AffiliateRepository.getDocuments()` lee `affiliate_files` bajo RLS y genera URLs temporales de 300 segundos para objetos `PRIVATE`; la pantalla no usa `DATA`, almacenamiento del navegador, JSON, mock o fallback.
- **Aislamiento:** sesiones reales A/B/Anonymous y Admin prueban UUID, relaciones y rutas privadas exclusivas. Los assets físicos compartidos por deduplicación no se presentan falsamente como exclusivos.
- **Admin e impersonación:** acceso directo exige `assets.read`; la impersonación conserva `actor_real auth.uid()` y separa `usuario_contexto`, crea/cierra únicamente su sesión auditada y no cambia Auth ni documentos.
- **Estado de dominio:** Identidad y Expediente queda `PASS_WITH_DEFERRED_PRODUCTION_ACTIVATION_TEST`; no `CLOSED` hasta `AUTH-PROD-ACTIVATION-CERT` online.
- **Aprobación:** instrucción explícita del propietario `CONTINÚA — FASE 3 EXPEDIENTE END-TO-END`, 2026-08-24.

## ADR-058 — Architecture Registry derivado y Navigator automático

- **Decisión:** `docs/architecture/SUTIAPP_ARCHITECTURE_REGISTRY.json` y sus particiones son un índice técnico derivado, reproducible y Observatory-ready. No participan en runtime ni sustituyen código, migrations, RLS, repositories, Storage, Google legacy o documentos normativos.
- **Generación:** `scripts/generate-architecture-registry.py` analiza archivos, llamadas Supabase literales, schema SQL estructurado, FK, policies, tests y evidencia documental sin red ni escrituras productivas. `architecture-overrides.json` queda limitado a aliases, autoridad semántica y relaciones no deducibles con seguridad.
- **Operación:** toda futura implementación, corrección, auditoría o modificación activa `sutiapp-architecture-navigator` antes de los guardians. El flujo obligatorio es lookup → freshness → inspección focalizada → guardians → implementación/tests → actualización solo ante cambio arquitectónico.
- **Fallback:** feature ausente, stale, evidencia insuficiente o contradicción obliga discovery dirigido y confirmación contra repo. Registry-first no significa Registry-only.
- **Seguridad:** los artefactos excluyen archivos sensibles, valores de filas, PII, documentos y secretos; solo almacenan metadata técnica, paths, nombres de schema y evidencia.
- **Aprobación:** solicitud explícita del propietario `CREATE SUTIAPP ARCHITECTURE REGISTRY + NAVIGATOR SKILL` y activación automática, 2026-08-25.

## ADR-059 — Finalización funcional de documentos, credencial y solicitudes

- **Decisión documental:** crear una capa canónica sobre los archivos ya migrados, preservando `affiliate_files`/`private_assets`. El backfill relaciona por identidad histórica demostrada; no duplica archivos ni altera los 12,901 vínculos existentes.
- **Solicitudes:** requisitos configurables por programa reutilizan documentos verificados cuando el contrato lo permite y fijan snapshots inmutables al enviar. Membresías y préstamo comparten el mismo modelo, historial y revisión administrativa.
- **Banco:** la tabla nueva inicia vacía. La afirmación de que los campos históricos estaban migrados contradice `SOURCE_OF_TRUTH.md`; se bloqueó cualquier importación hasta resolución del propietario.
- **Términos:** se versionan y publican desde Admin, pero no se inventa contenido legal. Con cero versiones aprobadas, el CTA falla cerrado. Publicar el primer texto es `OWNER_DECISION_REQUIRED`.
- **QR:** política global allowlisted, token aleatorio de corta duración, hash backend y QR estándar generado dentro del bundle MIT; no hay proveedor externo ni PII codificada.
- **Legacy:** cero cambios en Google, Apps Script, reglas, fórmulas, tasas, amortización, saldos o conciliación.
- **Recuperación:** `supabase/recovery/20260825000100_complete_documents_credentials_membership_requests_recovery.sql` deshabilita writers/configuración sin borrar solicitudes, auditoría ni historia.
- **Aprobación:** instrucción explícita del propietario “Hazlo de forma quirúrgica” sobre la cola maestra del 2026-08-25; decisiones legales y autoridad bancaria histórica no se infieren.

## ADR-060 — Autoridad legal y seed bancario histórico resueltos

- **Términos:** Supabase es la autoridad productiva por programa. Cada préstamo y membresía admite texto o PDF, versión, publicación, fecha de vigencia e historial. La solicitud exige versión publicada/vigente y conserva inmutablemente `program_id`, `terms_version_id`, `accepted_at`, `affiliate_id` y `request_id`. Cambios futuros no alteran solicitudes históricas. El propietario publicará el contenido; Codex no lo inventa.
- **Banca histórica:** `Usuarios SUTIAPP.xlsx`, hoja `Usuarios`, es sólo fuente de seed. El matching permitido es `numero_control` TEXT exacto y único hacia `public.affiliates`; nombre, similitud y email están prohibidos. Ambiguos/no-match no se importan.
- **Banca productiva:** después del seed, la autoridad única es `affiliate_bank_accounts`; Excel no es runtime. Se soportan 0..N cuentas y ningún seed sobrescribe datos productivos actuales. Coincidencia exacta es `NO OP`; diferencia es `CONFLICT`.
- **Gate:** todo seed requiere dry run con `Writes: 0`, hash fijado, clasificación determinística, RLS/capability y reconciliación. La autorización actual ordena detenerse antes de importar.
- **Aprobación:** `OWNER DECISIONS — MASTER FUNCTIONAL COMPLETION`, 2026-08-25.

## ADR-061 — Banca histórica parcial y autogestión del afiliado

- **Decisión:** importar por campo sólo valores demostrables del snapshot autorizado; un campo degradado se vuelve NULL/pendiente sin descartar sus campos hermanos seguros. Reconstrucción, heurística, fusión y overwrite permanecen prohibidos.
- **Titular:** `account_holder` histórico no se infiere. Toda fila seed queda `INCOMPLETE_HISTORICAL_DATA` hasta que el afiliado complete titular, banco y cuenta válida.
- **Operación:** Supabase es autoridad única; Credencial permite ADD/EDIT/DELETE/SET PRIMARY sobre 0..N cuentas propias. CLABE es TEXT opcional exacto de 18 dígitos.
- **Seguridad/auditoría:** RLS por afiliado, Anonymous denegado, Admin por `bank_accounts.read`; auditoría usa cuatro acciones específicas sin números completos.
- **Resultado:** 504 inserts seguros, 8 ambiguos y 1 irrecuperable omitidos; 0 reconstrucciones, heurísticas, updates u overwrites.
- **Aprobación:** `OWNER DECISION — BANKING DATA USER-MAINTAINED`, 2026-08-25.

## ADR-062 — Higiene documental y ocultamiento histórico no destructivo

- **Decisión:** `affiliate_files.expediente_classification` separa `CURRENT_DOCUMENT`, versiones históricas, legacy, no clasificados y `HISTORICAL_NON_DOCUMENT`. HTML, b1…b10, código/condición de popup, imagen principal y logotipo son técnicos, no expediente.
- **Visibilidad:** el afiliado efectivo sólo puede leer `CURRENT_DOCUMENT`; RLS de relación, activo privado y Storage aplica el mismo corte. Administración requiere `assets.read` y conserva una bandeja de auditoría histórica.
- **Ciclo de vida:** un trigger deriva la versión vigente desde el documento canónico más reciente por afiliado/tipo; la clasificación no crea una segunda autoridad.
- **Borrado:** ocultar no elimina relaciones, procedencia ni objetos. Un objeto sólo puede borrarse con referencias cero, backup y manifest reproducible. La auditoría actual autorizó cero eliminaciones.
- **UX:** expediente y auditoría son galerías con estado visible, visor interno imagen/PDF, navegación, filtros y revisión administrativa.
- **Aprobación:** `OWNER DECISION — EXPEDIENTE HISTÓRICO + DEPURACIÓN SEGURA`, 2026-08-25.

## ADR-063 — Retiro de impacto quincenal y talón en Suti Préstamo

- **Decisión visual:** retirar de `StepSimulatorV2` las cards “Impacto en tu quincena” y “Tu talón de pago”, incluido el editor de declaración accesible desde esta última. El resto del paso Monto, los otros tres pasos y el flujo de solicitud permanecen sin rediseño.
- **Autoridad:** esta decisión no borra ni modifica `affiliate_payroll_declarations`, sus RPC, RLS, auditoría o la proyección server-side existente. Tampoco cambia el `FinancialSimulationResult`, Google financiero, elegibilidad, aprobación, solicitudes o cálculos.
- **Pruebas:** el contrato UI debe exigir la ausencia de ambas cards y dejar de escribir/restaurar declaraciones de nómina durante las pruebas del simulador.
- **Aprobación:** instrucción explícita del propietario tras pruebas con usuarios que indicaron que no usarían estas superficies, 2026-08-25.

## ADR-064 — RPC autenticada para cotización interactiva sobre snapshot (autoridad supersedida por ADR-065)

- **Autoridad actualizada por ADR-065:** Supabase conserva elegibilidad, fondo, tasa, máximo y plazo. `financial_session_snapshots` sigue siendo `DERIVED`, personalizado, expirable y no autoritativo.
- **Motor único:** `resolve_suti_loan_quote_contract` implementa `SUTI_LOAN_QUOTE_V1` con `numeric` y redondeo a centavos. La RPC de sesión y Edge para confirmación/legacy delegan al mismo resolver; no existe un cálculo financiero en frontend ni dos motores activos.
- **Seguridad:** la RPC pública a PostgREST acepta sólo snapshot/fondo/monto/plazo, exige Auth y valida internamente actor, afiliado efectivo, impersonación, TTL, perfil/fingerprints, política y contrato. `financial_session_snapshots` mantiene cero acceso directo browser y el resolver interno es service-role-only.
- **Flujo actualizado por ADR-065:** apertura es Edge→criterios Supabase→snapshot. Interacción es browser→RPC con 0 Google/0 Edge y sin fallback. Confirmación es Edge→perfil/criterios Supabase/política actual→mismo resolver→alta atómica; la cotización de sesión nunca autoriza el alta final.
- **Gate:** el corte requiere forward/recovery transaccionales, equivalencia Edge↔RPC exacta, matriz de seguridad y pruebas pública/móvil. Una regresión obliga a revertir frontend/Edge antes de retirar las funciones.
- **Aprobación:** `OWNER DECISION — AUTHORIZE AUTHENTICATED SUPABASE RPC FOR INTERACTIVE LOAN QUOTES`, propietario, 2026-08-26.

## ADR-065 — Cutover autoritativo de criterios financieros a Supabase

- **Autoridad única:** Supabase `financial_programs`, `financial_funds`, `financial_rules` y `financial_criteria_authority` sustituyen Google `Criterios de fondos` para elegibilidad, programa, fondo, tasa, monto, plazo, fechas y visibilidad. No existe dual-read ni fallback productivo.
- **Importación certificada:** el batch activo conserva exactamente 146 reglas, 35 fondos, 3 programas, 2 grupos duplicados, 1 grupo conflictivo y hash `174F940E195DE5DAE595AAF798CC1B49976AA899E76D6CF141FB9D711A6E9C8A`. Sólo A/B/C/D/E/F/H/N/P son parte del contrato; G/I/J/K/L/M/O quedan excluidos. L es un cálculo auxiliar legacy no consumido por producción.
- **Motor y sesiones:** `SUTI_LOAN_QUOTE_V1` permanece como motor server-side único. Apertura, cotización interactiva y confirmación consumen criterios Supabase; `financial_session_snapshots` se conserva como caché personalizado TTL 15m, nunca autoridad. Google calls de apertura/interacción/confirmación = 0.
- **Administración:** Programas, fondos y reglas usan RPC auditadas, versiones `DRAFT/PUBLISHED/SCHEDULED/EXPIRED`, motivo y confirmación explícita. La UI no autoriza; permisos/RLS/backend deniegan responsable no autorizado, usuario normal y anónimo.
- **Legacy y recovery:** Google queda intacto como histórico/procedencia y el append posterior a aprobación permanece separado. Google writes 0 y Apps Script changes 0 durante el corte. Recovery puede devolver explícitamente autoridad a Google conservando el batch, pero jamás opera automáticamente como fallback.
- **Gate:** canary A/B Edge exacto, equivalencia de perfiles/cotizaciones, RLS, CRUD transaccional con rollback, navegador real, regresiones protegidas y suite estática pasaron. El Edge/RPC canary temporal se eliminó tras el corte.
- **Aprobación:** `H-FINANCIAL-SUPABASE-CUTOVER-AUTONOMOUS-001`, autorización autónoma explícita del propietario, 2026-08-27.

## ADR-069 — Remediación de rendimiento del simulador de préstamo

- **Alcance:** exclusivamente rendimiento y orquestación de `StepSimulatorV2`, `motion.spinSlot`, el store financiero y sus consumidores. Cero cambios en reglas financieras, tasas, montos máximos, elegibilidad, fórmula certificada `SUTI_LOAN_QUOTE_V1`, autoridad Supabase o composición visual aprobada.
- **Odómetro sin remount:** el motor (`SmoothMoney`) permanece montado durante una recotización y conserva la forma del último importe válido; deja de sustituirse por `LoadingReels`. Las ruedas se identifican por posición decimal (desde la derecha), no por índice de cadena: ganar o perder un dígito ya no re-monta las ruedas existentes. Sigue vigente la regla fail-closed: mientras gira el nodo va `aria-hidden`, sin `aria-label`, y no presenta ningún importe legible.
- **Pista modular:** `spinSlot` anima `turns` vueltas sobre `slot.cycle + 1` glifos (el último repite el primero, así el reinicio de vuelta es invisible). 11 nodos por dígito en vez de `turns*10+delta`. Medido: 1 647 → 297 glifos, 1 741 → 377 nodos en la tarjeta de resultado.
- **Blur y duración:** el `filter: blur()` deja de interpolarse por dígito y por frame; se aplica estático mientras gira y se retira al asentar (una rasterización, no una por frame). La duración de asentamiento pasa de 1000 ms al token existente de 480 ms. `willChange` queda en `transform`.
- **Selección atómica:** fondo, monto y plazo se derivan en una sola transición (`deriveSelection`), de modo que `selectionKey` cambia una vez por intención. Se elimina la bandera `immediate` por ref, que se consumía sobre la selección intermedia y provocaba una cotización desechada más 320 ms de debounce. Un plazo personalizado válido para el fondo nuevo se conserva en vez de reiniciarse.
- **Debounce por intención:** toque discreto (card de fondo, plazo, monto rápido, fin de arrastre, salida del campo) cotiza de inmediato; sólo el arrastre continuo y el tecleo mantienen los 320 ms.
- **Plazo sugerido instantáneo:** al tocar un plazo estándar la UI proyecta el renglón correspondiente de `termOptions`, que el servidor ya resolvió para ese fondo y ese monto en la respuesta vigente, y confirma en segundo plano. Cero aritmética en el navegador: cada importe se copia verbatim. La respuesta autoritativa siempre reemplaza a la proyección. Plazos fuera de `standardTerms` siguen requiriendo cotización completa.
- **Propagación de estado:** la cotización interactiva deja de emitir un `status: 'loading'` global (el overview ya está cargado y ese emit re-renderizaba TopBar y Financiera, montadas detrás de la ruta apilada). `useFinancialLegacy` acepta un selector opcional con comparación superficial; la API sin selector permanece intacta. Medido: 2 → 1 emisión por cotización, y `status`/`overview` estables durante una cotización, por lo que las pantallas ocultas no re-renderizan.
- **Sesión y snapshot:** `ensureLoanSession` queda deduplicada (App, Financiera y Préstamo la invocan al montar y se invalidaban el snapshot entre sí). `SNAPSHOT_INVALID` tiene exactamente un ciclo de recuperación silenciosa por intención. El TTL absoluto de 15 minutos **no se extiende jamás**: si el snapshot está a menos de 60 s de vencer se abre uno nuevo antes de cotizar. Esta es la alternativa más simple y además la única compatible con INV-107 y con el check `expires_at<=created_at+interval '15 minutes'`, que prohíben que la RPC escriba la tabla.
- **Lock:** `resolve_current_loan_snapshot_quote` sólo lee la fila del snapshot. `for share` entraba en conflicto con el `for no key update` del `update ... invalidated_at` de la invalidación de sesiones, serializando «abrir sesión» contra «cotizar». Pasa a `for key share`, que sólo entra en conflicto con `for update` (DELETE): la fila sigue sin poder desaparecer a mitad de la cotización y desaparece la contención.
- **Reintentos:** la ruta usa PostgREST, no Edge Function. Se retira la clasificación de errores de Edge y se adoptan fallos de transporte reales más códigos transitorios de PostgreSQL (57014, 40001, 40P01, 55P03, 08006, 53300) y 502/503/504. `SNAPSHOT_INVALID` nunca se reintenta aquí. Presupuesto por evidencia (latencia medida contra Supabase en vivo: mediana 178 ms, p90 250 ms, máximo 364 ms): 2 intentos × 4 s + 300 ms ≈ 8.3 s en el peor caso, frente a los ~32 s anteriores.
- **Continuar:** la simulación se publica al padre en `useLayoutEffect`, de modo que el botón se habilita en el mismo frame pintado que los importes. Sólo puede permanecer habilitado si existe cotización válida para la selección vigente (`quoteMatchesSelection` sobre fondo, monto y plazo).
- **No aplicables verificados:** el riesgo de `payrollImpact` `READY` con `version` nula no existe — la columna es `integer not null default 1` con `check (version > 0)`. Las divisiones de `get_current_declared_payroll_impact` tampoco pueden anularse: `check (gross_pay_per_fortnight > 0)` y `check (deductions_per_fortnight < gross_pay_per_fortnight)` garantizan denominadores positivos. No se añadió código defensivo redundante.
- **Aplicación del lock:** la migración se aplicó a la base productiva el 2026-08-27 con autorización explícita del propietario y es reversible con `--recover`. Evidencia de no-impacto: en toda la superficie de seguridad (conteos, digest de las 146 reglas, fuente de 8 funciones financieras, grants, ACL de ejecución, RLS, políticas y constraints) la **única** diferencia es el `md5(prosrc)` de la función declarada, cuyo cuerpo difiere en exactamente 2 líneas frente a la migración original. Una matriz determinista de 51 cotizaciones a través de la RPC autenticada en navegador real conserva el mismo SHA-256 antes y después: `e35edd06d7a651803384df35e05475b36e2446a47ebb5675ea1b2abe81305cfe`.
- **Aprobación:** `H-LOAN-SIMULATOR-PERFORMANCE-REMEDIATION-001`, autorización autónoma explícita del propietario, 2026-08-27.

## ADR-070 — Suti Inversión como simulador presentacional local

- **Decisión visual:** el HTML completo entregado por el propietario es el contrato visual e interactivo de la ruta full-screen `Mi Financiera → Invertir`; no se abre iframe, navegador externo, modal ni segunda app.
- **Límite de autoridad:** la inversión operativa, sus saldos, contratos, elegibilidad, pagos, solicitudes y rendimientos reales continúan en legacy protegido. Esta pantalla no los lee ni los sustituye.
- **Cálculo autorizado:** sólo para la proyección ilustrativa se fijan `2.5%` mensual simple, monto `$50,000–$2,000,000`, paso `$10,000`, presets aprobados y `6/12/18/24` meses. Capital final equivale al principal y no existe interés compuesto.
- **Estado y writers:** monto/plazo viven únicamente en estado React efímero. Se prohíben `localStorage`, caché, mock como autoridad, Google, Supabase, Edge, RPC, registro productivo y transferencia. ~~El CTA muestra una confirmación informativa interna~~ — revisado por el propietario el 2026-09-17: el CTA abre WhatsApp con el número autorizado `52 662 342 3660` y el mensaje `Quiero información para invertir <monto>`; sigue sin crear inversión, sin escribir autoridad y sin leer legacy. La prohibición de WhatsApp queda levantada sólo para este contacto informativo.
- **Separación:** Suti Préstamo, su resolver, snapshot, odómetro, RPC, selección, reglas y Admin financiero quedan fuera de alcance e intactos.
- **Aprobación:** `H-SUTI-INVERSION-SCREEN-001`, contrato visual, copy, constantes, fórmula y comportamiento autorizados expresamente por el propietario, 2026-08-27.

## ADR-071 — Módulo productivo Admin Afiliados y exportación Excel

- **Autoridad:** `public.affiliates` permanece como padrón único. El módulo no introduce otra tabla maestra, copia local, mock o fallback. Las altas nuevas se distinguen mediante `record_origin=ADMIN_AFFILIATES` sin fabricar procedencia histórica.
- **Operación:** el listado usa búsqueda, filtros, orden y paginación server-side. Perfil, expediente, solicitudes, acceso y auditoría se componen desde las autoridades existentes; Document, Requests y Financial Workbench se reutilizan con contexto de afiliado.
- **Escritura:** crear, editar, baja o reactivación exigen `affiliates.write`, motivo, validación backend, control optimista y auditoría before/after. No existe DELETE productivo y el cambio de estado no altera Auth, documentos, solicitudes o historia.
- **Auth y asistencia:** Auth es separada y nullable. El módulo sólo informa el vínculo y reutiliza la impersonación backend existente con `affiliates.impersonate`; nunca usa contraseña del afiliado ni concede acceso por UI.
- **Excel:** “Exportar Excel” reutiliza `data-exports`, exige `data_exports.read`, genera XLSX temporal `no-store` desde columnas allowlisted y audita metadatos. No persiste la base ni crea una fuente de verdad adicional.
- **Migración y recovery:** `20260827001200_admin_affiliates_workbench.sql` conservó 947/947 históricos y 3 Auth. El recovery falla cerrado si ya hay altas Admin o auditoría, para impedir pérdida de operación real.
- **Aprobación:** `H-ADMIN-AFFILIATES-MODULE-001` y solicitud explícita “dales funcionalidad, además agrega que puedan exportar en excel la base de datos”, propietario, 2026-08-27.

## ADR-072 — Retiro de la edición global de textos

- **Decisión visual:** retirar el botón flotante `Editar textos`, el modo que convertía nodos del frontend en editables, su acceso en Roles y el control pendiente homónimo de Convenios. Los editores administrativos específicos de cada dominio permanecen intactos.
- **Autoridad e histórico:** `public.managed_copy_overrides` deja de tener lectores y writers frontend. La tabla y sus filas se conservan sin borrado como histórico recuperable; no se activa `DATA`, mock, `localStorage` ni otra fuente alternativa.
- **Runtime:** `ManagedCopyRepository`, `copyStore`, `LiveText`, `TextEditBar`, `saveCopy` y `removeCopy` quedan fuera del bundle. El copy estructural vuelve a ser exclusivamente código versionado.
- **Recuperación:** revertir el cambio de código puede volver a conectar la tabla existente; ninguna recuperación exige restaurar filas ni ejecutar SQL.
- **Aprobación:** solicitud explícita del propietario “elimina el botón y sus funciones de editar texto”, confirmada para continuar el 2026-08-27.

## ADR-073 — Edición, baja reversible y carga documental en Admin Afiliados (semántica de eliminación supersedida por ADR-093)

- **Identidad histórica:** editar continúa sobre `public.affiliates` mediante `update_admin_affiliate`, con `affiliates.write`, versión optimista, motivo y auditoría. La antigua etiqueta “Eliminar usuario” ejecutaba una baja administrativa; ADR-093 retira esa equivalencia y separa Cambio de estado de Archivo reversible. Nunca existe DELETE físico ni se alteran Auth, documentos, solicitudes o historia.
- **Documentos:** el perfil permite cargar a `affiliate_documents`/`private_assets` y `private-assets` mediante `register_admin_affiliate_document`. Exige `documents.write`, archivo máximo 10 MB, MIME allowlisted, SHA-256, ruta bajo el UUID objetivo, owner igual al actor y motivo; el alta queda `PENDING_REVIEW`.
- **Inmutabilidad:** un `VERIFIED` no se sobrescribe ni elimina. ADR-075/093 permiten registrar una nueva versión enlazada conservando la fila verificada anterior. Duplicación por hash reutiliza el asset canónico y el frontend intenta limpiar el objeto no referenciado; ningún fallo activa Storage público, fallback local o segunda autoridad.
- **Seguridad Storage:** `can_admin_upload_affiliate_document_path` sólo devuelve un booleano para permiso + UUID existente. `can_delete_unreferenced_affiliate_document_object` verifica referencias fuera del filtrado RLS antes de permitir cleanup. Ninguno otorga lectura directa ni expone PII; normal, anónimo y el borrado de objetos referenciados quedan denegados.
- **Migración/recovery:** `20260827001300–01320` son aditivas; forward y recovery pasaron en rollback y aplicación sin filas de negocio. Los recovery preservan todo documento registrado.
- **Aprobación:** solicitud explícita del propietario de editar, eliminar y cargar documentos guardados en Supabase desde Afiliados, 2026-08-27.

## ADR-074 — Solicitudes concurrentes por afiliado y programa

- **Decisión:** una solicitud previa, incluso pendiente o en revisión, no bloquea una nueva solicitud del mismo afiliado para el mismo programa, producto o para otro destino. Cada intención nueva recibe una `idempotency_key` nueva y crea una fila distinta en `program_requests`; sólo el reintento técnico de la misma intención reutiliza su fila.
- **Documentos:** un documento canónico `PENDING_REVIEW`, `UNDER_REVIEW` o `VERIFIED` puede adjuntarse conforme al requisito vigente. Que la revisión documental de otra solicitud siga abierta no constituye un bloqueo global ni por programa.
- **UX:** los estados y folios existentes siguen visibles, pero son informativos. Una cotización pendiente o lista conserva una acción para abrir otra solicitud sin cancelar, reemplazar ni alterar la anterior.
- **Excepciones:** esta habilitación no crea writers ni cambia el comportamiento de Ahorro Voluntario o Portafolio de Inversión. Ambos permanecen bajo sus contratos y fronteras legacy vigentes.
- **Autoridad y seguridad:** `program_requests`, sus RPC, RLS, identidad derivada, auditoría e idempotencia permanecen sin cambios. No se toca Google, Apps Script ni ningún cálculo financiero.
- **Aprobación:** instrucción explícita del propietario, 2026-08-29.

## ADR-075 — Disponibilidad física y versionado del expediente de préstamo

- **Autoridad:** `affiliate_documents` + `document_types` permanecen canónicos; `private_assets` y la existencia en `storage.objects/private-assets` son condición de disponibilidad. Metadata sin objeto no satisface un requisito.
- **Vista:** ninguna URL firmada se persiste ni se reutiliza como autoridad. Cada acción `Ver` consulta disponibilidad y genera una URL privada nueva de 300 segundos; el fallo se presenta dentro de SutiApp, sin abrir la respuesta JSON de Storage.
- **Reemplazo:** una fila `VERIFIED` continúa inmutable. El afiliado puede crear una nueva versión `PENDING_REVIEW` enlazada por `replaces_document_id`; no se sobrescribe ni elimina historia. La versión más reciente del tipo prevalece y se audita como `REPLACEMENT_UPLOAD`.
- **Solicitud:** UI y trigger backend exigen que cada versión elegida sea la más reciente, tenga estado aceptable y objeto físico disponible. Si falta, se enumera el nombre exacto y el usuario vuelve a Documentos conservando simulación, destino, firma y aceptación.
- **Captura:** cámara y archivo/galería son intenciones separadas. Las imágenes grandes se preparan en el dispositivo con orientación EXIF, límite de dimensión y compresión antes de la carga; el backend conserva el límite máximo de 10 MB, MIME y hash.
- **Seguridad y legacy:** bucket privado, RLS, identidad derivada y auditoría se preservan. No cambia cálculo, elegibilidad, tasa, plazo, rol, regla legal, Google ni Apps Script.
- **Recovery:** `20260829000100_loan_document_flow_recovery_recovery.sql` aborta si existe historia de reemplazo; nunca borra documentos para facilitar un rollback.
- **Aprobación:** instrucción explícita del propietario de corregir quirúrgicamente el flujo documental de préstamo, 2026-08-29.

## ADR-076 — Bitácora administrativa y separación documental de solicitudes financieras

- **Solicitud y estado:** `program_requests` continúa como autoridad. Las notas originales del afiliado permanecen en `program_requests.notes`; revisión, comentario, rechazo, cancelación y autorización se registran en `program_request_admin_events` y no reescriben ese campo.
- **Writer:** `record_program_request_admin_action` exige `program_requests.write`, valida transiciones, obliga motivo para rechazo/cancelación y usa `client_action_id` idempotente. La aprobación sigue en `financial-legacy`; el RPC service-only agrega el evento `APPROVE` dentro de la misma transacción que el snapshot autorizado.
- **Documentos:** `request_documents` es la única evidencia de archivos enviados con una solicitud. `affiliate_documents/private_assets/private-assets` puede mostrarse como expediente vigente separado, nunca como reconstrucción o backfill de una solicitud antigua sin vínculos.
- **Seguridad:** leer la bitácora exige `program_requests.read`; la tabla tiene RLS habilitada/forzada, cero acceso directo browser y no proyecta UUID de actor ni claves de idempotencia. Las vistas privadas continúan requiriendo permisos documentales y URL firmada temporal.
- **Cancelación:** sólo está permitida antes de la aprobación; una solicitud con snapshot de aprobación conserva su estado inmutable.
- **Legacy:** aprobar conserva el handoff append-only vigente y la confirmación UI lo declara explícitamente. Esta decisión no autoriza ejecutar una aprobación QA ni escribir una fila de prueba en Google.
- **Aprobación:** autorización explícita del propietario `sí` a la corrección quirúrgica propuesta, 2026-08-29.

## ADR-077 — Frontera documental por contexto y firma individual auditada

- **Problema:** el repositorio compartía un listado que aceptaba afiliado opcional, ampliaba resultados por permiso Admin y firmaba múltiples objetos al cargar. Esto permitía mezclar contexto de autoservicio con contexto administrativo y presentar documentos ajenos o capacidades temporales obsoletas.
- **Decisión:** autoservicio usa `list_effective_affiliate_documents` y `authorize_self_document_preview`, siempre ligados al afiliado efectivo server-side. Administración usa `list_admin_affiliate_documents` y `authorize_admin_document_preview`, con `documents.read` y afiliado objetivo obligatorio. Ningún contrato es intercambiable.
- **Firma:** los listados contienen cero URLs y cero rutas. `document-access` valida JWT, propósito y contexto, firma exactamente un objeto privado durante 300 segundos y sólo devuelve la capacidad después de insertar auditoría. No existe firmado masivo, fallback local ni firma directa desde repository.
- **Impersonación:** el afiliado efectivo cambia conforme a la sesión válida, pero `actor_auth_user_id` conserva siempre al administrador real. Autoservicio impersonado no puede volver al expediente propio del actor ni ampliar por permisos globales.
- **Histórico:** no se reescriben filas `VERIFIED`. Cuando una fila importada carece de revisor y fecha, la UI aclara `Histórico importado`; la decisión de reclasificar estados históricos queda fuera de esta H.
- **Recovery:** la migración es aditiva y su recovery sólo puede retirar frontera y bitácora antes de que exista historia de acceso; después falla cerrado. La función Edge puede retirarse independientemente mediante el script de despliegue.
- **Legacy:** cero cambios o lecturas nuevas en Google, Apps Script, Ahorro, reglas, tasas, fondos, elegibilidad o cálculo financiero. El gate backend final de `request_documents` permanece vigente.
- **Aprobación:** instrucción explícita del propietario de remediar quirúrgicamente el incidente de privacidad documental, 2026-08-30.

## ADR-078 — Plataforma central de requisitos y fase documental única

- **Autoridad:** se evoluciona `program_document_requirements` en lugar de crear otra fuente. `document_types` define capacidades y `scope_type + scope_key` enlaza `PROGRAM`, `COMPANY`, `PRODUCT`, `SERVICE` o `MEMBERSHIP`; toda lectura efectiva pasa por una RPC server-side.
- **Herencia:** sólo se implementa la relación real `companies.id → marketplace_products.company_id`. Un producto hereda requisitos de empresa, puede agregar o excluir y restaura herencia eliminando su override. No se inventa jerarquía para programas o servicios; `SERVICE` conserva el contrato extensible y devuelve no disponible hasta que exista entidad autorizada.
- **Historia:** cada nueva solicitud congela los requisitos efectivos en `program_requests.document_requirements_snapshot`. Las solicitudes anteriores permanecen sin snapshot y no se reconstruyen. `request_documents` sigue siendo la única evidencia de archivos enviados y el expediente actual permanece separado.
- **Operación y seguridad:** catálogo/configuración sólo cambian mediante RPC con `documents.write`, razón y auditoría durable; escrituras directas quedan revocadas. Cámara y archivo son orígenes explícitos validados por backend, Storage sigue privado y los contratos de aislamiento/firma individual de ADR-077 permanecen intactos.
- **UI:** `UnifiedDocumentPhase` es el único componente compartido para préstamo, membresía, programas y productos compatibles. El HTML entregado por el propietario es referencia visual/funcional, no fuente de datos; se excluyen su demo local, `DATA`, `localStorage` y base64 persistente.
- **Legacy:** no cambia Google, Apps Script, reglas financieras, tasas, fondos, cálculos, solicitudes históricas ni semántica `VERIFIED`. El workbench Admin de revisión permanece separado de la fase autoservicio.
- **Aprobación:** `H-DOCUMENT-REQUIREMENTS-PLATFORM-AND-UNIFIED-UI-001` e instrucción explícita “hazlo de forma quirúrgica; incluye tomar foto o adjuntar archivo”, propietario, 2026-08-30.

## ADR-079 — Confirmación transaccional compatible y Historial self mínimo

- **Incidente:** `capture_document_requirements_snapshot` llamó `assert_document_requirement_scope`, que rechazaba `auth.uid() is null`. El escritor legítimo `create_validated_financial_program_request` es exclusivamente `service_role`, por lo que toda confirmación alcanzaba el trigger y terminaba `AUTH_REQUIRED`/409 antes de insertar.
- **Decisión quirúrgica:** `assert_document_requirement_scope` acepta únicamente usuario autenticado o `auth.role()='service_role'`; anónimo continúa denegado. No cambian requisitos, documentos, reglas financieras, cálculos, snapshots, estados ni writers.
- **Historial:** `list_self_program_request_history()` deriva `get_effective_affiliate_id()` sin aceptar selector cliente y proyecta sólo campos necesarios. No concede `SELECT` amplio ni expone afiliado, control, actor, firma, términos, snapshots o idempotencia.
- **UX y errores:** la confirmación conserva la pantalla compartida aprobada, folio real y política de movimiento. `Seguir mi solicitud` invalida sólo la proyección en memoria y abre Historial con lectura fresca. Edge devuelve códigos conocidos o fallo temporal con `correlation_id`; logs internos contienen únicamente etapa, código allowlisted y SQLSTATE sanitizado.
- **Legacy y prueba:** criterios siguen en Supabase (146 reglas/35 fondos/3 programas); Google y Apps Script tuvieron 0 lecturas/escrituras. Las fixtures E2E completas se crearon por la UI real y se eliminaron por identidad exacta; solicitudes reales e historial permanecieron intactos.
- **Aprobación:** `H-REQUEST-SUBMISSION-E2E-REMEDIATION-001` e instrucción explícita “hazlo de forma quirúrgica”, propietario, 2026-08-30.

## ADR-080 — Workflow versionado y timeline único por solicitud

- **Problema:** Admin mostraba un editor desconectado mientras Éxito, Historial y detalles usaban arrays locales diferentes. Las tablas productivas estaban vacías, por lo que editar textos o etapas no gobernaba ninguna solicitud real y una futura lectura de configuración vigente habría reescrito semánticamente la historia.
- **Autoridad:** `operational_workflows` y `operational_workflow_stages` son la única configuración vigente; `program_requests.workflow_id`, `workflow_version` y `workflow_snapshot` congelan la definición aplicable al crear cada solicitud; `operational_request_tracking` conserva hechos fechados.
- **Resolución:** el backend elige exactamente un workflow por destino real, priorizando identificadores específicos sobre claves canónicas. Ambigüedad, ausencia, etapa inicial o estado canónico inválidos abortan el alta. `resolve_program_request_workflow_state()` proyecta la misma semántica a Éxito, Historial y Admin.
- **Historia:** toda edición incrementa versión y afecta sólo solicitudes futuras. Las existentes preservan orden, título, descripción, responsable, SLA y mapeo original; snapshot y tracking se validan e impiden mutación/reinterpretación. El retiro es lógico y el borrado físico queda revocado.
- **Seguridad y auditoría:** lectura/mutación Admin exige `workflow.read/write`; autoservicio deriva al afiliado efectivo y no enumera catálogos. Cada cambio Admin registra actor real, motivo y antes/después en auditoría durable con RLS forzada.
- **UI:** Admin → Finanzas → Etapas y seguimiento administra los cuatro flujos reales de préstamo, membresía, cotización y beneficio. Éxito conserva folio, monto cuando aplica, efecto WOW/confeti y CTA a Historial. No existe `DATA`, mock, array hardcodeado, localStorage ni fallback silencioso.
- **Legacy:** cero lecturas/escrituras Google, cero cambios Apps Script y cero modificación de reglas, tasas, fondos, elegibilidad, cálculo, amortización o conciliación financiera.
- **Recovery:** `20260830000400_request_workflow_timeline_cutover_recovery.sql` restaura el predecesor sólo si no existe historia posterior incompatible; de lo contrario falla cerrado y conserva datos. La protección aditiva/reversible `20260830000410` impide publicar dos workflows habilitados para el mismo contexto.
- **Aprobación:** `H-REQUEST-WORKFLOW-TIMELINE-CUTOVER-001` e instrucción explícita “hazlo de forma quirúrgica”, propietario, 2026-08-30.

## ADR-083 — Catálogo financiero visible gobernado por Admin

- **Autoridad:** se preserva `finance_catalog_presentation`; no se crea v2, flag local ni tabla paralela. La estructura y rutas continúan versionadas en código y la tabla sólo gobierna presentación.
- **Precedencia:** visibilidad administrativa se aplica antes de elegibilidad. Elegibilidad puede restringir un producto visible, pero nunca reactivar uno oculto.
- **Consumo:** `finCatStore` proyecta orden y copy; `FinancieraScreen` filtra productos, secciones vacías y recomendaciones del catálogo inferior. Conforme a ADR-084, el resumen superior no es consumidor de `enabled`. Membresías permanece en `membershipStore` como dominio distinto.
- **Fallo/refresh:** el lector falla cerrado con estado y reintento visibles. Focus/visibility y el retorno del writer recargan la autoridad sin polling ni limpieza manual de caché.
- **Seguridad/migración:** lectura global sólo para `authenticated`; anónimo permanece sin grant y writers siguen bajo `workflow.write`. `20260831000200` agrega únicamente la policy faltante, conserva 6/6 filas y su recovery retira sólo esa policy.
- **Legacy:** cero cambios en Google, Apps Script, 146 reglas, 35 fondos, 3 programas, elegibilidad, cálculos, préstamo, depósito, documentos, workflow o historial.
- **Aprobación:** `H-FINANCE-CATALOG-VISIBILITY-CUTOVER-001`, propietario, 2026-08-31.

## ADR-084 — Resumen financiero permanente separado del catálogo

- **Decisión owner:** Mostrar/Ocultar de Admin → Catálogo de Finanzas gobierna exclusivamente secciones y productos del catálogo inferior. No gobierna la tarjeta superior “Mi Financiera”.
- **Resumen permanente:** crédito/préstamo, “Mi ahorro”, “Mi inversión”, Ahorrar e Invertir permanecen visibles aunque `prestamo`, `ahorro` o `inversion` estén ocultos abajo.
- **Autoridad:** no se crea otra fuente. El resumen conserva su estructura/rutas versionadas y sus valores siguen viniendo del lector financiero aprobado; `finance_catalog_presentation` continúa intacta para el catálogo inferior.
- **Alcance:** cero cambios en Admin, store, Supabase, cálculos, Suti Préstamo, Suti Inversión, Ahorro o legacy.
- **Aprobación:** `H-FINANCE-SUMMARY-ACTIONS-SEPARATION-001`, instrucción explícita del propietario, 2026-08-31.

## ADR-086 — Catálogo administrativo de productos propios por programa

- **Autoridad:** `program_catalog_items` y `program_catalog_item_assets` permanecen como única autoridad de productos propios SutiApp. `marketplace_products` conserva su dominio empresarial separado y recibió cero escrituras.
- **Precio:** para los históricos, `price_cash IS NOT NULL` implica por defecto `requires_quote=false`; sólo evidencia específica de cotización obligatoria puede conservar la combinación contraria. La matriz aprobada contenía 65 conflictos y ninguna excepción demostrable.
- **Writer:** Admin usa `ProgramCatalogRepository → save_program_catalog_item/reorder_program_catalog_items → program_catalog_items`. No reutiliza `MarketplaceRepository`, no acepta procedencia desde browser y registra antes/después en `admin_audit_log`.
- **Assets:** las imágenes reutilizan `program_catalog_item_assets`, `app_assets` y `app-assets`. Altas nuevas quedan bajo `program-products/<actor>/`; el trigger de ownership impide enlazar el asset de otro actor y la baja del vínculo es lógica.
- **Seguridad:** `program_catalog.read/write` son permisos específicos; lectura afiliada incluye sólo productos activos, escritura directa queda revocada y los RPC/Storage exigen permiso backend. Anónimo permanece denegado.
- **Historia y recovery:** los 65 precios se preservan exactamente; procedencia histórica no cambia. La tabla de reconciliación conserva valores previos y timestamp para recovery. Si existe actividad Admin posterior, recovery falla cerrado y nunca elimina historia legítima.
- **Límites:** no cambia Panel Empresarial, Marketplace, simulador, documentos, Google, Apps Script, tasas, fondos, plazos, reglas ni cálculos financieros.
- **Aprobación:** `H-SUTIAPP-PROGRAM-PRODUCTS-ADMIN-CUTOVER-001` y autorización productiva explícita del propietario, 2026-08-31.

## ADR-087 — Simulador universal y solicitud de plan de pago de productos propios

- **Autoridad de precio:** `program_catalog_items.price_cash` gobierna productos fijos. Un producto `requires_quote=true` exige la cotización propia aprobada, vigente y más reciente en `program_requests.quoted_amount`; no se inventa un precio para probar la rama cuando no existe cotización válida.
- **Autoridad financiera:** se reutilizan exclusivamente el perfil actual, el criterio activo de Caja Chica, `loan_term_policy` y el resolver certificado `SUTI_LOAN_QUOTE_V1` de Supabase. El frontend no reproduce tasas, reglas, elegibilidad, totales ni calendario.
- **Calendario:** la función service-only `generate_program_product_payment_schedule` fija el contrato `PROGRAM_PRODUCT_PAYROLL_CALENDAR_V1`. Procesos 1 y 3 usan 15/30 —28 en febrero—. JUB usa un solo descuento mensual el día 5; el primero es el primer día 5 `>= fecha_inicio + 30 días`, y 12 pagos son 12 meses.
- **Alta:** `financial-legacy` abre/cotiza/confirma; la confirmación revalida producto, precio, perfil, criterio, plazo, documentos y términos, y llama al writer atómico `create_validated_program_product_payment_request`. El snapshot inmutable `PROGRAM_PRODUCT_PAYMENT_V1` permite reconstruir exactamente la decisión.
- **Documentos y términos:** se reutiliza el alcance vigente `PROGRAM/prestamo`, `UnifiedDocumentPhase`, expediente privado y versión publicada de términos. No se crea una autoridad documental específica del simulador.
- **Admin:** `approve_program_product_payment_request` exige `program_requests.write`, es idempotente y auditada, y termina en `approved/completed`. La proyección Admin expone sólo el snapshot financiero sanitizado. Esta ruta no crea handoff ni exportación Google.
- **Seguridad y recovery:** snapshots de sesión y generadores internos permanecen service-only; RLS, actor real, afiliado efectivo e impersonación se validan backend. Recovery fue verificado antes de actividad legítima y después falla cerrado para preservar historia; no se ejecuta recovery real tras el alta/approval QA.
- **Límites:** cero cambios a `marketplace_products`, Panel Empresarial, ahorro, préstamos operativos, documentos maestros, Google, Apps Script, tasas, fondos, plazos o fórmulas. La única extensión financiera es el consumidor explícito de autoridades ya certificadas.
- **Aprobación:** `H-UNIVERSAL-PROGRAM-PRODUCT-PAYMENT-SIMULATOR-001`, precondición `ceec42d90a873fc5f47bec28bce3fa8f2208c1cf` y precisión JUB explícita del propietario, 2026-08-31.
- **Cierre owner:** el propietario autorizó `PASS_WITH_OWNER_DECISION` con evidencia no destructiva suficiente. Quedan marcados `DEFERRED_PRODUCTIVE_E2E` el recorrido posterior a una cotización productiva real y el reemplazo documental con archivo legítimo autorizado; no se crean cotizaciones, documentos ni datos sintéticos para certificar pruebas.

## ADR-088 — Bootstrap administrativo vacío de Suti Cirugías

- **Decisión owner:** Suti Cirugías debe aparecer en `Programas · Productos` aunque todavía no tenga productos. Market, Rifas y Terrenos quedan fuera de este cambio.
- **Autoridad:** la tarjeta vacía es estructura versionada; no es un producto ni una fuente paralela. Todo producto futuro existe exclusivamente en `program_catalog_items` y sus assets en `program_catalog_item_assets`/Storage.
- **Primer alta:** `create_first_cirugias_program_catalog_item` es una RPC dedicada que sólo acepta `program_key=cirugias`, exige `program_catalog.write`, bloquea concurrencia, valida la misma allowlist contractual, registra auditoría y crea procedencia `ADMIN_PROGRAM_CATALOG` sin hoja, ordinal o hash falsos. Después de la primera fila, el writer general vigente vuelve a ser el único writer CRUD.
- **Historia:** la activación agrega cero productos, cero assets y cero auditorías. La fuente histórica de Cirugías continúa sin demostrarse; no se inventa ni se importa contenido.
- **Recovery:** puede retirar únicamente la RPC dedicada mientras no exista fila ni auditoría de Cirugías; después aborta para preservar actividad administrativa legítima.
- **Límites:** cero cambios en Market, Rifas, Terrenos, `marketplace_products`, Google, Apps Script, documentos, tasas, fondos, plazos, cálculos o solicitudes.
- **Aprobación:** instrucción explícita del propietario “Sí, hazlo sólo para Cirugías”, 2026-08-31.

## ADR-089 — Modalidad comercial y estado Vendido de productos propios

- **Autoridad:** se extiende `program_catalog_items`; no se crea tabla de productos, copia Marketplace ni autoridad de UI. La representación mínima es `commercial_mode` con `PAYROLL_FIXED`, `PAYROLL_QUOTE` y `DIRECT_CONTACT`.
- **Semántica:** fijo conserva precio y plan universal; cotización conserva `requires_quote=true` y exige `quoted_amount` válido antes del mismo plan; contacto directo puede mostrar precio, pero carece de nómina, plazo, enganche, simulador y `program_request`.
- **Vendido:** `sold` es ortogonal a modalidad y `enabled`. Una fila activa sigue visible con badge y detalle, pero todas las acciones quedan bloqueadas. `sold_at/sold_by` conservan estado actual y `admin_audit_log` conserva transiciones y reactivaciones sin alterar `record_origin`.
- **Casa:** la auditoría de 35/35 filas demostró inmuebles de venta/renta con pago contado o crédito ajeno a SutiApp. Se clasificaron `DIRECT_CONTACT` conservando exactamente precio, procedencia, assets y disponibilidad; el contacto se resuelve por el contrato institucional existente de Suti Casa.
- **Backend:** un trigger `BEFORE INSERT` sobre `program_requests` deniega vendido/contacto directo y exige el snapshot `PROGRAM_PRODUCT_PAYMENT_V1` para una solicitud financiera. `financial-legacy` repite el bloqueo antes de crear sesión. Admin conserva el único writer RPC allowlisted.
- **Recovery:** backup privado conserva IDs, hash y definiciones previas de ambos writers. Recovery aborta ante filas, contenido, modalidad, vendido o historia Admin posterior y se verificó con `ROLLBACK`; no debe ejecutarse después de actividad Admin legítima.
- **Límites:** cero cambios en Marketplace, Panel Empresarial, Google, Apps Script, fórmulas, JUB/Proceso, fondos, tasas, plazos, amortización, documentos, resumen, firma, éxito o Historial.
- **Aprobación:** autorización productiva explícita del propietario para `H-PROGRAM-PRODUCT-COMMERCIAL-MODE-AND-SOLD-001` con el alcance completo de 135 filas, 2026-08-31.

## ADR-092 — Tarjeta OR CLABE y gate de Depósito

- **Decisión owner:** guardar exige Banco + (Tarjeta de 16 dígitos OR CLABE de 18 dígitos con checksum). Si el usuario proporciona ambas, ambas deben ser válidas. Un campo alternativo vacío no es error.
- **Autoridad:** `affiliate_bank_accounts` continúa como maestro único; `card_number` y `clabe` permanecen separados. `BankAccountRepository.saveDeposit → save_affiliate_deposit_account` es el único writer de esta pantalla y nunca inventa ni convierte dígitos.
- **Historia:** las 504 filas conservaron clasificación y datos. Seis históricas ya demuestran Banco + CLABE válida y la UI las reconoce sin backfill ni reclasificación; las otras 498 siguen como incompletas.
- **Continuar:** Depósito → Documentos exige cuenta elegible seleccionada y `affiliates.notification_phone` válido. El teléfono sólo se escribe cuando cambió. ADR-092 supersede ADR-085 exclusivamente en este gate UI; por alcance owner, el writer/snapshot final de solicitud no fue modificado.
- **Seguridad y recovery:** la RPC deriva afiliado/titular server-side; anónimo y cross-user continúan denegados. `20260901000100` no hace DML de negocio, conserva definición/constraint previos en backup privado y su recovery aborta después de actividad bancaria legítima.
- **Prueba:** backend productivo pasó Card-only, CLABE-only, rechazo Banco-only, errores específicos, lista inmediata, nueva sesión y teléfono con cleanup exacto. El E2E UI A–J pasó aislado en Chrome; el recorrido híbrido no se declaró porque el simulador productivo previo a Depósito devolvió `error` en ambos afiliados QA.
- **Límites:** cero cambios en simulador, fondos, cálculos, documentos, resumen, solicitud, `program_catalog_items`, Marketplace o Google legacy.
- **Aprobación:** `H-LOAN-DEPOSIT-ACCOUNT-VALIDATION-AND-CONTINUE-001`, regla explícita del propietario, 2026-09-01.

## ADR-093 — Archivo reversible de afiliados y Expediente Digital Admin

- **Autoridad:** `public.affiliates` permanece como único maestro. `is_archived` y su metadata representan archivo lógico; “Eliminados” es una vista/RPC del mismo padrón, no una tabla, copia, papelera física ni fuente alterna.
- **Separación semántica:** `affiliate_status_raw` conserva baja/reactivación laboral o sindical. Archivar es una acción explícita distinta que retira al afiliado de operación futura sin cambiar su estado histórico, ID, `numero_control`, Auth, documentos, solicitudes, snapshots, workflow, ahorro ni auditoría.
- **Bloqueo:** `get_effective_affiliate_id` sólo resuelve afiliados no archivados; claim, búsqueda y sesión asistida excluyen archivados. Un trigger adicional sobre nuevas `program_requests` falla cerrado aun ante writers privilegiados. Administración e historia mantienen sus permisos separados.
- **Identidad:** duplicate detection clasifica `ACTIVE_MATCH|ARCHIVED_MATCH`. Una coincidencia archivada bloquea alta y exige revisión/restauración; nombre, email y teléfono nunca fusionan ni sustituyen `numero_control`/UUID.
- **Expediente:** Admin reutiliza `affiliate_documents`, `document_types`, `private_assets`, Storage privado, `list_admin_affiliate_documents`, `document-access` y los viewers compartidos. Carga/reemplazo respeta capacidades del tipo y crea una nueva versión `PENDING_REVIEW` con `replaces_document_id`; un `VERIFIED` anterior no se modifica ni elimina.
- **Auditoría y recovery:** `ARCHIVE|RESTORE` son eventos append-only con actor, fecha, razón y valores before/after. `20260901000200` guarda definiciones previas y baselines en una tabla sin grants browser; recovery aborta tras cualquier actividad legítima y nunca borra historia para poder revertir.
- **Legacy y límites:** los 5 Folios ambiguos y el huérfano de Ahorro quedan intactos. Cero cambios a Google, Apps Script, fórmulas, tasas, fondos, préstamo, ahorro, Marketplace, Panel Empresarial, workflows o autoridad documental.
- **Estado:** `ACTIVE / APPLIED / VERIFIED — PASS`. Forward, RLS/permisos, matriz de archivo/restauración y recovery dry-run pasaron sin escrituras de prueba persistentes; 947 afiliados, 3,434 documentos, 15 solicitudes, 5 eventos y 0 archivados quedaron intactos. Login público sobre el frontend desplegado llegó a `authenticated` sin error. E2E con archivo documental legítimo permanece diferido hasta disponer de un insumo autorizado; no se inventaron datos ni se reemplazó evidencia real.
- **Aprobación:** `H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001`, decisión owner adjunta, 2026-09-01.

## ADR-095 — Ahorro SHADOW y nueva fundación Supabase

- **Autoridad:** Google Sheets + Apps Script siguen siendo la autoridad histórica/productiva de Ahorro. `public.savings_*` recibe sólo datos SHADOW, nueva operación preparada y evidencia certificada; no existe cutover en esta H.
- **Balance:** capital y rendimiento se registran por separado en un ledger append-only. Retenciones reducen disponible sin alterar saldo; Q legacy se conserva como evidencia de conciliación y nunca se transforma en movimiento.
- **Operación:** altas, cambios de monto, retiros parciales/totales/extraordinarios, baja, beneficiarios, aportaciones esperadas/reales y cambio de proceso se resuelven server-side, con idempotencia, revisión y auditoría. La UI sólo muestra acciones habilitadas por backend.
- **Calendario:** la primera fecha esperada siempre la fija Administración. JUB usa día 5; Proceso 1/3 usa día 15 y día 30 o último día del mes. Una ausencia no crea deuda automática.
- **Decisiones pendientes:** rendimiento productivo y regla de cuatro omisiones consecutivas JUB permanecen deshabilitados; cualquier regla automática exige nueva autorización. Aplicar migración, importar snapshot y un eventual cutover son órdenes separadas.
- **Importación/recuperación:** sólo `service_role` procesa un manifest certificado con hash coincidente; dry-run es el modo predeterminado. El batch RAW SHADOW del 2026-09-02 conserva 42,229 evidencias y 363 participantes `PENDING_REVIEW`, sin ledger ni cutover. La recuperación exacta del batch sólo procede ante falla verificada; nunca retira schema u otra historia.
- **Aprobación:** solicitud owner `H-SAVINGS-SHADOW-FOUNDATION-USER-UI-AND-ADMIN-001`, 2026-09-02.

### ADR-095A — pantalla Ahorro live read-only antes del cutover

- **Lectura:** `get_self_savings_live_readonly()` deriva el afiliado efectivo y expone únicamente su evidencia certificada. No acepta afiliado/folio objetivo; `anon` y cross-user quedan denegados.
- **Saldo visible:** el total es exactamente Q (`legacy_reported_balance`). Si Q es `NULL`, la UI indica “No reportado en Q”; no inventa `$0.00`, no usa candidatos ni materializa ledger.
- **Histórico:** AA:DO preserva fecha, valor y `FORMULA|MANUAL|EMPTY`; DP:DW se presenta directamente como capital y rendimiento histórico, sin cálculo o acreditación nueva.
- **Visual:** `Ahorro por año.html`, SHA-256 `4D7685F2E399D52DED4542BC9AF177556832DE7245CF601562BD0FA691ED94AC`, gobierna jerarquía y estilo. Sus montos, porcentajes, handlers y datos de muestra no tienen autoridad.
- **Acciones y límites:** el batch vigente tiene cero disponibilidades y todas las acciones se muestran deshabilitadas. Google writes, Supabase DML de negocio, importación, ledger, yield credit y cutover permanecen en cero/no.
- **Aprobación:** instrucción owner `H-SAVINGS-USER-UI-LIVE-READONLY-001` y contrato visual posterior, 2026-09-02.

## ADR-094 — Compatibilidad backend obligatoria antes de desplegar Auth

- **Problema demostrado:** `dfa9d9016531f2175c78a15b26e2e6925a0135cc` agregó `get_current_affiliate_access_state` a la resolución obligatoria de sesión mientras `20260901000200` seguía `MIGRATION_PREPARED_NOT_APPLIED`. El push a `main` desplegó Pages automáticamente y produjo `PGRST202`, convertido de forma controlada en `CONNECTION_ERROR`, para toda sesión válida.
- **Orden de despliegue:** una dependencia nueva de Auth sólo puede llegar a Pages cuando el backend productivo ya satisface el contrato. El workflow consulta con la configuración pública los cuatro RPC de sesión; sólo acepta existencia demostrada más denegación `401/403` al rol `anon`. Función ausente, respuesta inesperada o ejecución anónima bloquean el deploy.
- **Regresión:** la prueba de sesión carga `app/affiliate-repository.js` real y no sustituye `getCurrentAffiliate` por un mock. Debe cubrir RPCs, login válido, credenciales inválidas, servicio no disponible, sesión restaurada, refresh y logout. El E2E de release repite el contrato en 390, 430 y desktop.
- **UI:** un fallo de red al enviar credenciales conserva `phase=unauthenticated`, publica `CONNECTION_ERROR`, muestra el mensaje institucional existente y deja disponible reintento. No introduce fallback, mock ni una segunda autoridad.
- **Seguridad:** el gate usa únicamente URL y publishable key ya públicas; nunca requiere Access Token, Secret Key, DB password o `service_role`. Una respuesta exitosa para `anon` se considera fallo de seguridad.
- **Alcance:** Auth, AffiliateRepository y despliegue Pages. Cero cambios de schema, datos, documentos, Google, Apps Script, ahorro, préstamos, Marketplace o Panel Empresarial.
- **Aprobación:** corrección y análisis causal solicitados expresamente por el propietario, 2026-09-01.

## ADR-096 — Contrato final de Depósito y guard crítico de solicitudes

- **Causa demostrada:** ADR-092 habilitó Banco + (Tarjeta OR CLABE) en `save_affiliate_deposit_account`, pero `create_validated_financial_program_request_bank_required` y `loan_deposit_optional_bank_coherence` conservaron el contrato anterior Banco + Tarjeta + CLABE. El incidente `fc8763ba-47c7-42e9-8cc1-9c52cf8e373f` llegó a `request_writer`, SQLSTATE `42501`, detalle interno `DEPOSIT_ACCOUNT_UNAVAILABLE`; la cuenta real era `CARD_ONLY` y la transacción no creó solicitud parcial.
- **Corrección:** el writer y el snapshot final aceptan Banco + al menos un instrumento válido. Si tarjeta o CLABE están presentes, cada uno se valida de forma independiente. No se reescriben cuentas, solicitudes ni historia.
- **Autoridad e idempotencia:** `program_requests` conserva la solicitud y `loan_request_deposit_snapshots` su snapshot privado. `loanSessionConfirm` sigue siendo la frontera Edge y `create_validated_financial_program_request` el writer service-only. La unicidad `(affiliate_id,idempotency_key)` impide duplicados por doble clic, reintento o refresh.
- **Guard:** `get_request_submission_backend_contract()` expone sólo metadata no sensible del contrato. GitHub Pages bloquea antes del deploy si backend, snapshot, writer, respuesta o idempotencia no coinciden, y comprueba después del deploy el repository y success contract publicados. El E2E de release autenticado crea y limpia únicamente su solicitud QA controlada.
- **Seguridad:** el guard CI usa sólo URL y publishable key; no incorpora `service_role`, password DB ni Access Token. Anónimo/autenticado continúan sin ejecutar el writer. El usuario efectivo y RLS/backend deciden el afiliado; el payload no puede elegir otro.
- **Impacto:** todas las variantes de Suti Préstamo que comparten `loanSessionConfirm` quedan corregidas. Membership, `ProgramRequestRepository.create` y pagos reales de `program_catalog_items` usan writers distintos y no estaban afectados.
- **Límites:** cero rediseño, cero cambio de cálculos/fondos/documentos/Marketplace/Google, cero suites globales. `request-submission-success.jsx` y su confeti se preservan.
- **Aprobación:** `H-REQUEST-SUBMISSION-CRITICAL-REMEDIATION-001` y `H-REQUEST-SUBMISSION-PERMANENT-GUARD-001`, instrucción explícita del propietario, 2026-09-02.

## H-FINANCE-REQUESTS-CONFIRMATION-NOTIFICATIONS-UX-001 ? release autorizado

Owner separa Web Push a H-WEB-PUSH-REQUEST-EVENTS-001. La migraci?n 20260908000600 est? APPLIED / VERIFIED: eventos Supabase como autoridad; acuses ?nicos por evento con actor Auth, RLS forzada y RPC self-only. Cero writers de solicitudes/workflow/c?lculos modificados. Recovery conserva acuses. La publicaci?n frontend se verifica en la evidencia de esta H; los estados PREPARED/NOT APPLIED anteriores son hist?ricos y quedan supersedidos.

## H-ADMIN-BANNERS-DELETE-001 — archivo focal autorizado, 2026-09-08

El propietario solicita eliminar banners existentes, incluidos activos/inactivos, sin perder históricos ni modificar permisos. El botón anterior estaba oculto para HISTORICAL_IMPORT. Se conserva la autoridad banners y se añade exclusivamente metadata privada de archivo, RPC auditada y filtros RLS restrictivos. La acción reutiliza banners.write técnico OR la responsabilidad exacta banners/delete vigente; no cambia asignaciones ni funciones compartidas de permisos. Modal específico, sin window.confirm en esta ruta. No se rediseña ni se modifica creación, activación, orden, otras pantallas o Google. Publicación autorizada y detenerse al finalizar.


### ADR-111 — Convenios unificados y acreditación empresarial presencial

- **Autorización:** H-COMPANIES-CONVENIOS-EDUCATION-UNIFICATION-001 y aclaración expresa del propietario: crear tipos de plan, precios y límites; Admin acredita pagos presenciales y el plan habilita propuestas de pop-up en Inicio.
- **Catálogo inicial autorizado (MXN):** Esencial 299/mes, 3588/año, 5 productos; Impulso 599/mes, 7188/año, 15 productos y pop-ups; Destacado 999/mes, 11988/año, 50 productos, pop-ups e historial mensual. Anual equivale a doce mensualidades. Todos incluyen ficha, imágenes, promociones sujetas a aprobación y operación comercial existente. Se pueden administrar desde Planes. Esto sustituye únicamente la ausencia de términos comerciales de ADR-033; no inventa contrataciones.
- **Pago:** accredit_company_plan requiere company_portal.write, confirmación de pago recibido y referencia; calcula importe, vigencia y actor en backend. Opcionalmente asigna una cuenta Auth existente y verificada. Cero cobro electrónico, cero suscripciones/membresías creadas al instalar planes.
- **Autoridades:** companies y sus beneficios/productos para empresas y convenios; educational_resources para Educación. list_public_convenios proyecta UUID/tipo originales, categorías backend, audiencias y publicación. Instituciones no se copian a companies. Tutoriales permanece separado.
- **Permisos:** empresa activa sólo su tenant; responsable Convenios administra ficha y productos opcionales gratuitos, sin otorgar membresías; Educación conserva su frontera con Tutoriales. Aprobación/publicación de promociones exige permiso backend. Propuestas de pop-up mantienen aprobación administrativa y posterior publicación de borrador conforme ADR-040.
- **Datos:** public_details extiende la entidad original; assets siguen en app_assets/Storage. Favoritos educativos son vínculos propios por Auth, no copias. Solicitudes comerciales se leen por RPC tenant con proyección mínima; no se reabren grants de program_requests ni se alteran writers/legacy financieros.
- **Evidencia:** docs/qa/H-COMPANIES-CONVENIOS-EDUCATION-UNIFICATION-001.md; migraciones 20260908000900 y 20260909000100, SQL transaccional/recovery, Auth, browser y regresión global.

## H-MEMBERSHIP-PAYMENT-CONTRACT-001 — 2026-09-10

Autorización expresa del propietario: implementar quirúrgicamente la conexión de membresías a Finanzas · Solicitudes y columnas E–I de Historial de solicitudes. Precio y pagos variables desde Admin Membresías; fondo Vales y membresias, sin intereses, gasto de $15 incluido por pago, H=I=precio comercial. Reportes separados quedan fuera de alcance; históricos los corregirá manualmente el propietario. Solución aditiva exclusiva de membresías, sin modificar fórmulas de préstamos, reglas/fondos/programas, GAS ni el exportador Google existente. Cotización backend y captura atómica conservan identidad efectiva y actor real.

## H-PROGRAM-CATALOG-GENERAL-INFO-ADMIN-001 - 2026-09-10

The owner authorizes editable program general information, reuse of existing configuration and publication after verification. Extend finance_catalog_presentation instead of creating another program/product table. Initialize once from audited public text and verified existing institutional cover/contact references; preserve historical rows. New RPCs require program_catalog.write or workflow.write, validate version/content and retain existing admin audit. Storage inserts use dedicated program-general/<actor>/ paths and a new object per upload. Terrenos preserves its map; only its four header texts/icon are connected. Recovery revokes the new writers while retaining metadata and assets.


Release de H-USER-TEXT-SIZE-SMALL-001, 2026-09-11: al integrar los 11 commits
posteriores de main, la entrega conjunta queda en bundle v250, CSS v244 y SW/cache
v196. Estas versiones reemplazan las del candidato local inicial; la autoridad,
comportamiento de lectores desconocidos y recovery compatible no cambian.


## Ahorro: preparación privada 2026-09-13

Aplicadas las migraciones de operaciones, jubilación, rendimientos, certificación, publicaciones, solicitudes, actualizaciones de origen, descuentos y resumen administrativo. La autoridad operativa privada reside en Supabase; cada saldo confirmado es un movimiento inicial por capital/rendimiento con historial inmutable. Q es la referencia aceptada de origen; sus rendimientos ya incluidos no se vuelven a abonar. Los importes futuros son derivados de planes fechados y no son dinero recibido. La publicación es una decisión única y explícita en savings_publication_state. Mientras mode=PRIVATE, el autoservicio conserva su lector anterior; no existe fallback ante errores. Al publicar, Ahorro, Inicio y Finanzas consultan el mismo saldo. Se preservaron 1,463 registros originales, ocho eventos de revisión y 363 participantes; se agregaron tres observaciones privadas, ninguna aceptada automáticamente. Los Folios se vinculan por texto exacto, nunca por nombre o email. Pruebas físicas y PDF permanecen para la etapa indicada por el propietario.


H-SAVINGS-SELF-JOIN-001: Owner autoriza conectar nuevas altas directamente a Supabase sin publicar saldos revisados. Se retira d?a10 por error de escritura. Se conserva aprobaci?n administrativa existente y calendario autorizado; proyecciones no equivalen a dinero recibido.


## H-ADMIN-USER-MODULES-001 ? alcance autorizado y candidato local

El propietario solicita implementar quir?rgicamente la correcci?n de permisos preservando UI y flujos funcionales. Se a?ade selecci?n por cuenta en Administradores, conservando alta total y revocaci?n. Se reutilizan las autoridades del contrato ADR-098; sus tres migraciones hist?ricas permanecen intactas. La nueva migraci?n captura las definiciones instaladas, incluidas extensiones posteriores, en vez de restaurar versiones antiguas. Esta entrega no cambia cuentas productivas ni constituye publicaci?n. El ?rbol local contiene cambios previos ajenos y difiere del sitio publicado: una futura publicaci?n requiere preparar ?nicamente este alcance sobre la versi?n vigente.


H-ADMIN-USER-MODULES-001 ? actualizaci?n autorizada: migraci?n 20260914000200 APPLIED y matriz instalada PASS; cero cambios en asignaciones existentes/datos de negocio. Publicaci?n v257 preparada sobre la versi?n vigente conservando 114 chunks ajenos. El estado anterior NO APPLIED corresponde al candidato hist?rico.


## H-ADMIN-ASSISTED-CONTEXT-003 - 2026-09-15

Owner explicitly authorizes seeing and executing the attended account's authorized Admin actions through Tomar control. Preserve UI/screens and existing ordinary permissions. Implement server-bound actor/subject intersection; never borrow privileges from a stronger attended account. Volver al Admin confirms assistance termination before opening the operator's own Admin. Additive migration 20260915000100; ADR-098 protected historical migrations unchanged.

## H-SUTIAPP-PRODUCTION-SOURCE-REINTEGRATION-001 — 2026-09-20

Owner authorized local source-only reintegration onto origin/main 4b53d145bd4b408f232ad4660a65c94d84c6bd0e, the narrow installed Aval Edge delta, selected reusable support, semantic documentation additions and portable script paths. No commit/push/deploy/database or tracking writes. Existing later decisions remain intact. Frontend beneficiaries is PENDING_FRONTEND_DELIVERY; private history is PRIVATE_BACKUP_REQUIRED. Counterpart recompute and savings identity protection are HISTORICAL_NOT_APPLIED and excluded. Tracking reconciliation needs independent owner approval, documented as a plan only.

## H-SCREEN-PERMISSION-FIX-001 — explicit owner clarification, 2026-09-24

Owner: “Implementar edición desde los tres paneles”. This supersedes version-only
configuration specifically for Secciones, Menús and Formularios. Add a versioned
Supabase editorial configuration and safe renderer; preserve original business
components and financial/identity logic. Reuse existing screen assignments to
authorize new module-specific writers; do not add broad `content.write` grants.
Navigation targets must be registered routes. No arbitrary HTML or executable code.
Form replies require Auth, current visible schema and idempotency; retain their
versioned schema and answers when the published node is removed.

Owner: companies keep their own login and portal. Global administration of company
records requires the corresponding administrative screen, while active company
members retain their own tenant operations. Convenios keeps its existing unpaid
company scope. Existing grants and independent responsibilities are preserved.

Automatic registration means a future screen becomes available in the permission
catalog after explicit backend registration and verification; it does not silently
grant that screen to limited accounts. The build gate refuses unclassified routes
and unregistered administrative screens. Aggregate modules retain their existing
operations; this change does not create new financial roles or split their writers.

Recovery is automatic only before use and without schema/security drift. Once
editorial edits/responses or authorization/company history exist after installation,
retain them and repair forward. No restoration may erase subsequent work. Local
implementation and isolated tests are authorized; this entry is not an assertion
that either new migration or frontend has been deployed.

## H-SUTIAPP-DOCUMENT-GENERATION-CORE-001 (owner approval, 2026-09-28)

Implement seven approved contracts in one document domain, server-side pdf-lib,
configurable PDF letterheads and 1..N versioned signers by program/document.
Automatic final-event generation, immutable snapshots, independent failed-document
retry and private access. Preserve supplied Admin HTML/CSS. DOCX deferred; nine
optional contracts, extraordinary withdrawal and settlement document excluded.
Owner explicitly authorized commit, push, deployment and sutiapp.com verification.

## Owner decision — Suti Farma donations, 2026-09-28

H-SUTIFARMA-DONATIONS-001: implement the approved donation flow surgically, preserving existing UI. Current Farma quantities are accepted immediately as opening stock; no manager confirmation process. Users see medicine/presentation and Solicitar [name], never stock quantities. Manager marianafrancoq32@gmail.com may add/edit/archive products, set stock, attend requests and receive push after device consent. Affiliate contact is reused; successful submission uses the existing confetti confirmation. Delivery quantity is determined during attention and decremented on delivery. Logical removal preserves past requests and imported provenance.

This supersedes Farma's former financial/contact modality for new donation requests only. Dedicated private donation authority avoids triggering financial request/Google automation; existing financial/general requests and all legacy contracts remain untouched. Migration 20260928000600 and existing-role writer applied; no global administrator assignment. Exact definition backups and non-destructive operational recovery are included.


## H-SAVINGS-ADMIN-UX-IMPLEMENTATION-001

2026-10-01: after the end-to-end audit, owner directs implementation of its recommendations and delivery of functional Savings. Valid voluntary self-service JOIN is automatic, including enrollment, contribution plan and scheduled first date under the existing rules. Only this unnecessary manual decision is removed. Existing requests are not bulk-approved; withdrawals, amount changes and termination retain legitimate decisions.

Use Resumen, Personas, Atencion and Programa; preserve the approved saver-list visual base with one inline detail. Show actual balances, received contributions and missing evidence separately. Group reconciliation by period and keep correction/audit/configuration controls under secondary disclosure. Historical zero-review artifacts are not normal operating tasks. This decision does not certify September 30 receipts, alter yield rules, or invent union-office authority for extraordinary approvals.

## H-SICOF-RELEASE-001 — explicit activation authorization

2026-10-03: the owner states: "PERFECTO, AUTORIZO ACTIVAR aplicar dos migraciones, incorporar el Excel como histórico privado y publicar la integración en Supabase, Google y Sutiapp."

This authorizes the accepted SICOF candidate's coordinated activation, private historical workbook import and publication. Necessary equivalent performance corrections discovered by real verification are included in the same activation scope; they do not change business policy or financial authority. The installed migration versions are 20261003000100, 20261003000200 and the new-reader correction 20261003000300. Original 001/002 files remain immutable. Deployment evidence, final gates and recovery are documented in `audits/H-SICOF-RELEASE-001.md`.

The 2025 workbook is immutable private reference with exact original values and zero-yield outcomes. It is never credited to accounts again. Savings transactions and existing authorized writers retain monetary authority; simulations and cost scenarios do not post yield. Administrators may explicitly select whether prior yield participates. Principal, yield, origin period, withdrawal delivery date and remaining availability remain separate. No productive synthetic contribution, loan, withdrawal or yield is authorized as a test. Frontend publication uses an isolated checkout of current main, preserving unrelated improvements and the existing user experience.


## H-SAVINGS-AUTO-CONTRIBUTIONS-001 — 2026-10-03

El propietario ordenó reconocer como válido el importe programado de cada fecha, salvo corrección de la encargada, aplicarlo al vencimiento sin conciliación adicional y ejecutar commit/push. Esta decisión sustituye la exigencia anterior de confirmación individual de los descuentos posteriores al corte, incluida la restricción anterior para 30/09/2026. No altera políticas de rendimiento ni históricos certificados. Piso de activación: 30/09/2026; ninguna fecha futura acredita dinero anticipadamente. Una instrucción de fecha futura es versionada, admite cero y no cambia la obligación del plan ni las reglas de cumplimiento. Un cambio permanente continúa por el plan autorizado.

Supabase sigue siendo la única autoridad monetaria. La ejecución automática se atribuye a SYSTEM; el administrador que habilitó la regla queda documentado por separado. Instrucciones y cierres se revalidan; identidad, plan ambiguo, historial previo o conflicto generan una excepción visible. Los retiros totales con vencimientos pendientes deben esperar su aplicación; nunca se incrementa silenciosamente un pago. La recuperación detiene el trabajo y conserva la historia.

## H-SICOF-RESPONSE-LATENCY-001 — decisión del propietario, 2026-10-03

El propietario seleccionó expresamente: «Hasta 5 minutos: menos consultas». Autoriza una copia privada y compartida de la observación de préstamos para reducir las consultas repetidas de SICOF. Esta decisión sustituye, sólo para esta lectura, el requisito anterior de consultar Google en cada cálculo o exportación. Google sigue siendo la autoridad de préstamos; Ahorro mantiene su consulta canónica Supabase y sus writers actuales.

Se acepta una antigüedad máxima de 300 segundos desde la observación de origen, actualización periódica compartida prevista cada cuatro minutos y reload manual con exclusión mutua y control de frecuencia. La copia no admite edición financiera ni uso vencido como fallback. La pantalla identifica fecha de observación, vigencia y estado de actualización; ninguna simulación acredita dinero. Cambiar la fuente continúa invalidando huellas anteriores. No se promete sincronización instantánea ni continuidad durante fallos de origen.

La migración `20261003000600` está aplicada; la corrección local `20261003000700` y la activación/publicación permanecen pendientes. La corrección conserva lease y cooldown manual, y evita omitir un turno periódico por una observación reciente para no prolongar innecesariamente una expiración. La activación y recuperación deben quedar registradas en la auditoría focal sin modificar las autoridades ni la historia financiera.


Estado verificado de esta adenda (SICOF latency activation receipt): migraciones 006 y 007 aplicadas, cada una conservando 23 tablas y 182 funciones financieras existentes. Edge SICOF v11 ACTIVE con JWT; copia inicial verificada y job privado único cada cuatro minutos activado. Lectura y XLSX reales usan la copia vigente, sin repetir la consulta a Google; 8.368 s y 7.774 s en las muestras medidas, sin promesa de carga instantánea. Evidencia: `qa/evidence/sicof-response-latency.json`; cierre y límites: `audits/H-SICOF-RESPONSE-LATENCY-001.md`. Este estado sustituye las menciones de activación pendiente anteriores en esta adenda.

## H-SICOF-INSTANT-FILTERS-001 — filtros inmediatos dentro del contexto comprobado

La petición del propietario de obtener respuesta inmediata al cambiar filtros se implementa mediante simulación efímera en memoria y el mismo motor financiero. Conserva las ocho secciones, controles, reportes y comportamiento aprobado, sin rediseño. La primera carga continúa dependiendo de las fuentes remotas; las modificaciones compatibles posteriores se calculan localmente sin volver a consultarlas.

La optimización no autoriza alterar reglas, usar datos vencidos o inferir otro contexto histórico. Se conservan inicio y `as_of` comprobados, con corte futuro dentro del rango cargado o periodo histórico idéntico; otros rangos requieren una carga canónica. La entrada vence a los 300 segundos como máximo, limitada también por la observación de origen, y se invalida al cambiar contexto/sesión o día. Guardar/exportar sigue siendo una operación autorizada y validada en servidor, usando el periodo efectivo. No se crea otra autoridad, persistencia de saldos en navegador, polling adicional ni escritor financiero.

## H-SICOF-FILE-WORKFLOW-001 — preparar un archivo y simular en memoria

El propietario autorizó el flujo explícito descargar/cargar: sin consultas financieras al abrir SICOF, una sola hoja original A:O filtrada por fondos y fechas inclusivas, y una preparación autenticada que comprueba el archivo contra la fuente vigente e incorpora ahorro y componentes/antecedentes que faltan en A:O. Los parámetros compatibles posteriores reutilizan esa preparación en memoria, con las ocho secciones y el mismo motor y políticas. No se modifican autoridades, fórmulas de negocio, históricos ni escritores financieros.

Se autoriza conservar la fotografía FILE para simulación sin vencimiento automático, claramente fechada y vinculada a sesión/contexto; esto reemplaza sólo su límite previo de 300 segundos, no la vigencia de la copia compartida ni los requisitos para guardar o exportar reportes validados. Se conservan inicio, `as_of` y fondos/rango contenidos en el archivo; otro inicio, corte histórico o ampliación requiere preparación explícita. No hay almacenamiento financiero persistente del navegador ni nuevo polling. Las operaciones de servidor reconstruyen el contenido y revalidan fuente, contexto y huellas; la simulación no acredita dinero. Manual complementario: `manuales/SICOF_trabajo_con_archivo.md`; publicación y verificación: `audits/H-SICOF-FILE-WORKFLOW-001.md`.


## H-SUTIFINANZAS-ADMIN-001 — Google Sheets directo (2026-10-04)

Decisión expresa del propietario: SUTIFINANZAS separado de Finanzas/Solicitudes; Google directo READ ONLY, una consulta inicial y por Actualizar, navegación en memoria, sin migración/réplica ni caché persistente. Nunito. Reutilizar OAuth y permisos existentes; ninguna escritura Google. Encabezados reales inspeccionados y autoridad sin ambigüedad. El permiso Google efectivo pendiente no cambia esta decisión.


### H-SUTIFINANZAS-ADMIN-001 ? API alternative (2026-10-04)
Owner instructs: implement APIs or another solution instead of continuing interactive authorization. This authorizes preparing server-to-server read-only Sheets access and supersedes human OAuth reuse for this module. It does not authorize public sharing, Google writes, financial copies or changing legacy integrations. A credential found in a different project is not used: automatic approval review requires explicit permission to reuse it. Production activation remains pending that permission and a successful live read.


### SUTIFINANZAS dedicated identity constraint (2026-10-04)
Owner requires SutiApp Final financial request engine to remain intact. Shared credential reuse is withdrawn. Candidate accepts only a new sutifinanzas-reader service identity and dedicated SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON secret. Existing bot-sheets identity is explicitly rejected by the contractual test before network access. No legacy credentials, grants or deployments modified. Activation awaits provisioning/sharing of the dedicated account; original shared credential was never used.


### SUTIFINANZAS dedicated connection verified (2026-10-04)
Owner supplied a new credential belonging to separate project sutifinanzas-reportes. Dedicated sutifinanzas-reader identity activated only for this report. Google remains sole authority; source API and deployed authenticated endpoint read 1,224 rows successfully; anonymous denied. Existing secrets unchanged, shared bot credential never used, SutiApp Final untouched. Server-only credential is not report data. Edge version 13 active; no financial persistence or Google writes. This supersedes earlier pending-credential statements.


### H-SUTIFINANZAS-PIVOT-002 user-directed UI
Owner explicitly requests inline expandable pivot-table hierarchy matching supplied reference, with interactive row-field order including TIPO DE GASTOS. This authorizes replacing the sequential drill list within the existing report. Other controls and data authority remain intact. Row fields are configurable; amounts remain the aggregated measure and are never duplicated as grouping values.

## H-FINANCE-BLOCKS-001 — alcance solicitado, 2026-10-04

El propietario solicita bloquear desde el detalle de Finanzas Solicitudes, aplicar
la restricción a programas financieros, definir inicio y fin, mostrar ambas fechas
y explicación al afiliado, y administrar/levantar bloqueos desde una bitácora debajo
de Solicitudes y encima de SICOF. Vínculo al registro del afiliado por número de control.
Implementación publicada: FK estable y número TEXT sin cambiar maestro ni exigir Auth;
fechas inclusivas America/Hermosillo; nueva solicitud protegida en backend, historial
administrativo preservado. La bitácora hereda permisos del módulo Finanzas existente.
Consultas, pagos, retiros de Ahorro y solicitudes previas no cambian. El propietario confirmó este alcance y autorizó commit, push y publicación. No se autoriza rechazar/cancelar solicitudes ya existentes. Publicación verificada: bccb935a, Pages run 37262338502 SUCCESS.

## H-FINANCE-BLOCKS-001 — activación autorizada del backend

El propietario confirmó conservar Ahorro y solicitudes previas, y autorizó commit, push y publicación. La migración 20261004000300 está aplicada con RLS/ACL verificadas: 8 tablas de autoridad y 484 funciones existentes conservadas; 0 bloqueos, 0 eventos y 0 escrituras de negocio. finance_blocks es la autoridad privada instalada; el frontend se prepara en checkout aislado sobre origin/main y su publicación se verifica por separado. Consultas/simulaciones existentes permanecen disponibles; únicamente la confirmación/envío financiero consulta el bloqueo. Evidencia: docs/qa/evidence/finance-blocks/release-apply.json y release-package.json.


## H-HISTORY-PRIVATE-DOCUMENTS-001 — 2026-10-05

Owner authorizes removing authorization PDFs from affiliate History/Tracking and reserving program request documents for administrators. Tracking no longer mounts GeneratedDocuments. document_private.visible denies all program self-context LIST/ACCESS, retaining program_requests.read and admin_request_module_boundary for admin access. Savings document visibility, generation, immutable records and private Storage remain unchanged. Migration 20261005000200 is guarded and reversible; production readback preserves function OID/owner/ACL and all 84 existing document records. Edge denies self context (403) and serves a legitimate admin PDF (200). See [audit](audits/H-HISTORY-PRIVATE-DOCUMENTS-001.md) and focal evidence. Commit/push/Pages publication explicitly authorized; only this H is packaged.


## H-MEMBERSHIP-DOCUMENT-REISSUE-001 -- owner decision, 2026-10-07

After the explanation that REISSUE retains historical signers, the owner instructed "corrijelo". For new revisions with program membership and document_type MEMBERSHIP_APPROVAL, use the currently effective configured signer order, names, titles, roles and signature assets. Preserve the old PDF/record, request, original event, identity and approved financial values. Other programs retain historical signers. This is the specific exception to H-SUTIAPP-AUTHORIZATION-PDF-003; no automatic historical rewrite or financial approval replay is authorized.


## H-SAVINGS-DOCUMENT-SIGNERS-UX-001 -- owner decision, 2026-10-13

The owner requires the corrected withdrawal PDF to use the assigned person and signature together. Extend the existing current-signers revision exception only to caja / SAVINGS_WITHDRAWAL_APPROVAL: a new version captures the complete ordered current signer set (name, title, role and signature asset from the same effective version), with configuration provenance audited. Preserve old PDFs and approved identity, event, date and amounts. Membership retains its existing exception; loans and all other types retain their contracts. Clarify letterhead, design, destination and signers in the UI while preserving all functionality.


## H-RENTA-CAR-CASH-001 ? instrucciones del propietario, 2026-10-22

Renta Car es arrendamiento de contado, aislado del financiamiento de los dem?s programas. Periodo continuo, inclusivo, sin fechas anteriores a hoy (America/Hermosillo). La reserva adquiere exclusividad al aprobar Finanzas; pendientes no bloquean, canceladas liberan. Tarifa de program_catalog_items y total se validan en servidor y congelan al enviar. Pago ?nico completo antes de entregar; fecha l?mite igual al inicio. Historial Google: E Renta Car, F 0, G Plazo/n?mero de pagos 1, H 0, I total de contado, J env?o original. No crear otra columna para pagos. El contrato a?n no existe por confirmaci?n expresa: conservar valores y estado pendiente, sin texto jur?dico inventado ni plantilla de pr?stamo. Firma del solicitante permanece en la app y queda excluida de los inputs del PDF; documento f?sico requiere firma original. La futura plantilla espec?fica se asigna a renta/RENTA_CAR_APPROVAL en Documentos y Firmas. No reescribir solicitudes ni reservas hist?ricas.


## H-HISTORY-LOAN-PAYMENTS-001 ? candidato local, 2026-10-25

Instrucci?n expl?cita del propietario: Todas ? En proceso ? Aprobadas ? En pago ? Liquidadas ? No aprobadas; Aprobadas dura 24 horas desde aprobaci?n por Finanzas y permite consultar amortizaci?n inmediatamente cuando existe en la fuente. X AL CORRIENTE/SALDO ATRASADO -> En pago; LIQUIDADO/PAG? DE M?S -> Liquidada verde, sin etiqueta adicional. Todos los financiamientos propios de HISTORIAL P V2. Para este detalle de usuario, A <= hoy (Hermosillo) significa cuota pagada; A futura, pendiente, seg?n mantenimiento manual de la encargada. Esta sem?ntica no modifica SICOF ni reglas contables. Se reutiliza el instante durable de aprobaci?n ya existente; nunca medianoche inventada, fecha de consulta ni localStorage.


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

Owner authorized daily synchronization at 15:00 America/Hermosillo (22:00 UTC), a permission-gated Finance Admin button, both history sheets, stable open amortization during updates, the supplied detail design, money-paid percentage, PDF statement download and the exact advisor WhatsApp route. Future quotas, including a zero amount, are pending; past/today zero means No se descontó. The final scheduled row marks Cierre de contrato with its real date; X alone determines liquidation. No Google cell/formula/writer/financial trigger or approval flow changes are authorized. This is a derived read model, not a transfer of financial authority. Candidate implementation is local; production activation and measured latency remain outstanding.


## H-HISTORY-IMMEDIATE-APPROVAL-001 - 2026-10-26

The owner explicitly authorized two corrections: immediate affected-user approval visibility without waiting for 15:00, and the 24-hour Aprobadas window even when X is blank. Daily/manual full synchronization and independent amortization updates must remain unchanged. The implementation reads confirmed native approvals separately and emits a metadata-only own signal; it never triggers a global or per-user Google synchronization. Existing loan amounts, source quotas, financial writers, historical records and Google content are outside the write scope. See the focused audit and release evidence for installation status.

## H-HISTORY-TOTAL-PAID-001 - 2026-10-26

Owner explicitly confirmed the A/B/C/D rule and requested a focused implementation, label Total pagado, commit, push and publication. The rule replaces the V-based own-history paid summary, not the financial legacy, accounting ledger or existing loan process. Dates on/before today represent payments manually corroborated by the program manager; future dates remain scheduled. Invalid data must be reviewed rather than coerced to zero. UI and statement use the same projected total. No Google Sheets, historical records, source amounts, quota states/numbering or synchronization changes are authorized.

## H-HISTORY-NATIVE-PENDING-001 - 2026-10-26

After the read-only diagnosis showed that native pending loans were discarded before filters while the published observation predated creation, the owner explicitly instructed implementing the proposed immediate own pending presentation and ensuring the defect is corrected. Use the existing authenticated native request result and preserve one card when publication catches up. The decision extends only pending-card presentation; it does not authorize financial/source writes, Google edits, new polling or global synchronization. Preserve the existing approval and amortization update processes.


## H-LOAN-AVAILABLE-CREDIT-001 — disponibilidad y exenciones autorizadas

El propietario autorizó implementar quirúrgicamente la reducción del cupo por
la deuda del mismo fondo, preservando todos los flujos, tasas, plazos, requisitos,
aprobación, políticas de sindicato/categoría y la lógica vigente de Historial.
El máximo de cada tarjeta «Hasta» debe mostrar el disponible efectivo. Inicio y
Finanzas deben sumar exactamente los fondos visibles del simulador.

La deuda reutiliza `max(0, K - paidThrough(A/B))` del Historial productivo. Los
intereses y cargos contenidos en K consumen cupo; un descuento B=0 no se supone
pagado. La fuente es la publicación diaria/manual ya autorizada; esta H no
habilita Google interactivo. Para impedir el uso simultáneo del mismo disponible,
se reserva el capital solicitado pendiente de representación en esa publicación.
El total futuro del préstamo nuevo no sustituye al capital como máximo solicitado.

Se aceptaron una exención individual persistente por afiliado/fondo y un switch
global «Permitir solicitar el límite completo a todos», inicialmente apagado.
Sólo omiten la reducción por deuda/reservas; no aumentan el límite aplicable ni
conceden elegibilidad, documentos, aprobación o cambios financieros. Al apagar
el global sobreviven las exenciones individuales hasta su revocación. Cambios
requieren `financial_rules.write`, frontera Finanzas, motivo, versión y actor.

El propietario pidió un punto de restauración previo. Existe respaldo privado
verificado del workspace, refs Git y definiciones remotas; el recovery verificado
restaura el cotizador exacto, retira las nuevas entradas y conserva historia.
Como antecedente, la revisión automática rechazó inicialmente el envío del
paquete al endpoint cloud de compilación por falta de autorización explícita
del contenido y destino. La autorización posterior se registra a continuación.

Continuación autorizada el mismo 26 de octubre: el propietario respondió a la
solicitud concreta de publicación con «al terminar haz commit, push y publicalo».
Esta instrucción autoriza migración, función Supabase, commit/push y GitHub Pages
del paquete revisado. No cambia reglas de negocio ni autoriza datos sintéticos
productivos. La restricción de aprobación anterior queda como antecedente.

Ejecución autorizada: migración `20261027000100` aplicada y verificada, backend
`financial-legacy` v65 activo con JWT y frontend Pages `9d743d3` publicado, con
CI exitoso. La política global quedó apagada y sin excepciones individuales.
Las verificaciones finales focal y global en producción terminaron con PASS;
sus evidencias y el cierre integral se registran en la auditoría de esta H.

### H-LOAN-AVAILABLE-CREDIT-001 — cierre aceptado, 2026-10-27

El propietario acepta el cierre de la funcionalidad publicada de límites y
disponibilidad. Las diferencias de centavos e importes de origen deberán ser
cuadradas por la encargada del programa. Esta decisión no autoriza al agente a
reescribir cuotas, estados o históricos, perdonar saldos ni emitir devoluciones.
K sigue siendo el total contractual a pagar; el saldo es cero cuando la suma de
B con fecha A hasta el corte alcanza o supera K. Un excedente no incrementa el
cupo por encima del máximo autorizado del programa/perfil.

La columna B conserva centavos. La prioridad de revisión son los calendarios
desde 2026; no se exige reconstruir calendarios antiguos cerrados sólo por falta
de información. Se conservan en el cálculo las deudas anteriores aún vigentes y
todos sus pagos registrados, incluidos los anteriores a 2026. Los perfiles sin
sindicato no se completan por inferencia.

La aceptación no declara corregidas las diferencias de datos ni cambia el estado
X, el formato visual de Amortización, los flujos o la sincronización existentes.
El propietario ordena guardar, hacer commit, push y publicar este cierre. Se
registra únicamente documentación y evidencia sanitizada; el código productivo
publicado conserva sus hashes y las capturas personales permanecen privadas.

### H-FLUJO-EFECTIVO-CRITERIO-001 — valores oficiales para el reporte, 2026-10-30

El propietario confirma que los valores registrados en las fuentes oficiales son
válidos para el Reporte Flujo de efectivo. No se exige una segunda certificación
documental, PDF, hash de transferencia ni un estado de revisión aprobado para
consultar importes existentes. La conciliación y las correcciones posteriores
corresponden al área responsable; el reporte no modifica los datos originales.

Supabase conserva la autoridad de Ahorro, Inversores y condiciones originales
enlazadas; HISTORIAL P V2 conserva A/B y sus condiciones registradas. El reporte
distingue importes registrados, cálculos contractuales y obligaciones futuras.
Sólo un dato realmente ausente o un cálculo imposible queda sin determinar;
los importes conocidos y sus subtotales permanecen visibles en pantalla y Excel.

Las condiciones originales enlazadas prevalecen sobre un residual legacy
incorrecto. Se conservan tarifas históricas 0/10/15, la regla general del
30 de marzo de 2026, las excepciones registradas y los períodos de nómina de
los adelantos. No se reclasifican proyecciones como cobros ni se duplica un
retiro al mostrar su componente de rendimiento. Esta decisión sólo cambia
el criterio de consulta del reporte: no activa el motor, no altera Apps Script,
triggers, cuotas, saldos ni autoridades productivas.


## H-CASH-FLOW-SOURCE-PARITY-001 — 2026-11-02

Owner-authorized report correction after the read-only parity audit. Preserve registered future Google B, requested Inversores/Ahorro order and Caja resource label. Screen and Excel share the same response; export original authorized source projections and derived traceability. Savings RPC extension preserves all original results and permissions, with tested recovery. No financial row or Google writes. Candidate real download: 1,236 cells, 9,999 quotas, all five numeric bases checked; 174 compiled modules preserved. See docs/audits/H-CASH-FLOW-SOURCE-PARITY-001.md and docs/qa/evidence/cash-flow-source-parity/. Frontend production verification follows the frozen release.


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


## H-FINANCE-DOCUMENT-REVIEW-001 — decisión del propietario, 2026-11-12

Se autoriza desarrollar un candidato local de revisión documental de préstamos con OpenAI, dejando activación y pruebas reales para cuando el propietario configure la credencial. La decisión de capacidad de pago y la aprobación/rechazo permanecen en Finanzas. El listado presenta cuota contractual, neto del recibo más reciente, promedio de dos recibos y bonos/horas extra por periodo; no usa declaraciones de ingreso ni aplica automáticamente 30% o tasas inventadas. Cumple/No cumple/Requiere revisión manual son resultados documentales independientes del estado del trámite. La comparación de firma es orientativa, no certificación de autenticidad.

Excepción expresa y focal a la conservación de imágenes: el solicitante puede sustituir únicamente documentos observados de una solicitud de préstamo pendiente. Tras verificar y vincular el nuevo archivo se eliminan los bytes incorrectos sin copia de imagen; se conservan metadatos técnicos de operación. No se eliminan archivos compartidos con otro expediente/historia. Las observaciones y el motivo propuesto se invalidan al cambiar la fuente. La aprobación humana permanece disponible ante observaciones o fallos del servicio.

Las fechas aplicables provienen de un calendario explícito por categoría y fecha de disponibilidad; no se asumen días 15/30. Falta de calendario implica revisión manual. No se habilita proveedor, cron efectivo, migraciones productivas ni publicación en esta H. Detalles: [auditoría](audits/H-FINANCE-DOCUMENT-REVIEW-001.md).

## H-FINANCE-DOCUMENT-REVIEW-002 — periodos informativos, decisión posterior del propietario

El propietario indica: «mejor solo menciona de que fechas subieron los talones de nomina sin obligar a fechas fijas eso lo debe revisar la encargada». Esta instrucción sustituye la condición de calendario de H-001: se muestran ambos periodos leídos; no se dictamina antigüedad contra fechas fijas, calendario vacío ni fecha de pago. Se conservan observaciones de fechas ilegibles/inconsistentes y recibos del mismo periodo. La vigencia de INE sigue comprobándose con la precisión realmente impresa (fecha o años), sin inventar mes o día. Se autoriza perfeccionar la lectura y comprobar SR-2026-000934; no cambia la decisión humana de otorgamiento. La integración H-001 ya fue publicada y activada por instrucción posterior documentada en su auditoría.

### ADR-118 — Fecha solicitud (J) en hora de Sonora — H-REQUEST-DATE-SONORA-001 (2026-11-23)

El propietario instruye: «escriba la fecha de solicitud y autorización sea con hora de Sonora» y
«Corrige las 45 fechas registradas incluyendo el 2029 del préstamo 2981». J de `Historial de solicitudes`
es el día calendario en `America/Hermosillo` del instante `program_requests.created_at`, la misma zona de la
fecha de autorización (AI de HISTORIAL P V2, escrita por LoanTransfer). Supersede «la fecha nativa conserva el
día original» de la aclaración de ADR-106: ese día era el literal UTC del ISO y adelantaba un día toda solicitud
creada de 17:00 a 23:59 en Sonora. El transporte ISO/hash/revisión no cambia. Las filas escritas con el día UTC
se reconocen (no fallan); en filas no traspasadas la siguiente sincronización reescribe J al día de Sonora; las
filas traspasadas (ID numérico + recibo) nunca son reescritas por el writer. Corrección de datos autorizada:
J de las 45 filas traspasadas afectadas y J del préstamo 2981 (29/10/2029 → 29/10/2026).

### ADR-119 — Préstamos otorgados y capital colocado desde HISTORIAL DE PRESTAMOS — H-CASH-FLOW-APPROVALS-20261125 (2026-11-25)

El propietario instruye que «Número de préstamos otorgados» y «Capital colocado» del Reporte Flujo de efectivo coincidan con `HISTORIAL DE PRESTAMOS`. La autoridad pasa de `Historial de solicitudes` J (fecha de solicitud) a `HISTORIAL DE PRESTAMOS`: cada fila de Caja de Ahorro, Caja Chica, Sutiexpress y Adelantos de Nómina cuenta 1 y suma H en el mes de J (fecha de aprobación). La etiqueta cambia a «por fecha de aprobación». Sin la hoja, ambos conceptos quedan sin determinar; no hay sustitución por la regla anterior. La fecha de solicitud sólo califica el saldo pendiente, que no cambia aquí. Lectura de sólo A, B, C, E, H y J; sin escrituras. Evidencia: [auditoría](audits/H-CASH-FLOW-APPROVALS-20261125.md).

### ADR-120 — Flujo de efectivo: «Recuperación por clasificar» y renglones diferidos — H-CASH-FLOW-APPROVALS-20261125 (2026-11-26)

El propietario renombra «Recuperación sin desglose» a «Recuperación por clasificar» (y su programada y totales). Además ordena que no aparezcan «de momento» en pantalla ni Excel, porque HISTORIAL P V2 aún no tiene la información completa: saldos de préstamos (capital pendiente total, saldo calculable, capital original por conciliar, intereses y administración pendientes) y el desglose programado (capital, intereses, administración, por clasificar y redondeo programados), con los totales que dependen sólo de ellos (capital pendiente de los cuatro programas, totales programados por componente y los tres renglones programados de Sindicato). Se ocultan sin borrar el cálculo: `withoutDeferredCashFlowRows` en `cash-flow-consolidated.mjs`; `projectCashFlowSnapshot(snapshot,{includeDeferred:true})` los conserva. Se mantiene «Recuperación futura programada» y las entradas futuras. Ninguna cifra restante cambia. Para retomarlos: quitar el filtro.
