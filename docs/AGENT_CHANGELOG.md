# Bitácora de agentes

## H-SUTIFINANZAS-FOLIO-NOMBRE-001 — 2026-12-31 — PUBLISHED (función v4; sin versión nueva de la app)

Dos hallazgos del propietario con la primera requisición real (ADR-136), con sus órdenes del mismo día:
- **Folio**: salió `REQ-2026-1` porque el contador sólo cuenta las requisiciones de SutiApp (las de Glide no se
  migraron). Pasó a `REQ-2026-747` (número 747), número elegido por el propietario sabiendo que la última fila de
  Glide del libro también dice REQ-2026-747; el contador de 2026 queda en 747 y el historial tiene el evento
  `FOLIO_CHANGED`. Desde el 1 de enero empieza en REQ-2027-1 (regla del 2026-12-27; ya nadie captura en Glide).
- **Libro**: la copia sí se hizo, pero en la fila 20 de «Requisición» y no hasta abajo: el «agregar al final» de
  Google (`values.append`) se detiene en el primer renglón vacío y la hoja tiene renglones vacíos entre filas de
  Glide. Ahora la función inserta el renglón justo debajo de la última fila que tiene ID y lo escribe en la misma
  petición (`insertDimension` + `updateCells`; un texto nunca se vuelve fórmula), en las dos hojas y en las listas
  de secretarías y claves. La fila de esa requisición se movió al final de «Requisición» (sólo esa fila).
- **Nombre**: «Nombre» y «CAPTURÓ» llevan el nombre completo de la ficha (antes, el corto del perfil). Sólo
  cambia lo que se copia al libro.
Base: migración `20261231000100_sutifinanzas_nombre_completo` (foto del libro copiada byte a byte y envuelta),
guion `scripts/release-sutifinanzas-folio-nombre.js`. Función `sutifinanzas-requisiciones` v3 → v4.
Pruebas: base local 61/61 y función 14/14 PASS; hoja de prueba propia en Google (datos inventados) que reproduce
el error y comprueba el arreglo; en producción, preflight y ensayo revertido PASS (35 tablas, 0 filas cambiadas).
Publicado: `edge-update` y `edge-verify` PASS; `apply` PASS (0 filas de otras tablas cambiadas), copia al libro
`done` al primer intento; `verify` PASS; en el libro, «Requisición» fila 748 y «Gasto por secretaría» filas
1627–1628 con REQ-2026-747 y el nombre completo. [Auditoría](audits/H-SUTIFINANZAS-FOLIO-NOMBRE.md).

## H-SUTIFINANZAS-REDISENO-011 — 2026-12-29 — PUBLISHED (v2026122904)

Arreglo de pantalla en Requisiciones, por pedido del propietario (encontrado al preparar los manuales). Dentro de
la columna con desplazamiento propio del módulo (`.sfr-main`), las tarjetas `.sfr-cc` (con `overflow:hidden`) se
encogían cuando el contenido no cabía: en «Subir comprobante» la tarjeta «Comprobante de … · Autorizado» quedaba
en 0 px, y en el paso 2 de «Nueva requisición», con 3 o más conceptos en un celular, la lista se cortaba (no se
veían los últimos conceptos ni «Agregar concepto»). Una regla `.sfr-main>.sfr-cc{flex-shrink:0}` en
`app/screens-sutifinanzas-requisiciones.jsx`; el paquete cambia sólo en esa línea. Sin cambios de base, función,
permisos ni libro.
Pruebas: 60/60 y 13/13 PASS; banco local con datos sintéticos, 17 pantallas de las 3 personas sin tarjetas
aplastadas (antes del arreglo: 2). [Auditoría](audits/H-SUTIFINANZAS-REDISENO.md).

## H-SUTIFINANZAS-VER-COMO-001 — 2026-12-29 — PUBLISHED (v2026122903)

«Ver Requisiciones como» (ADR-135), por pedido del propietario: modo de prueba sólo para su cuenta, reconocida
por su correo (guardado en la base al publicar, nunca en el repositorio). Al final del acordeón de Inicio, el
bloque con «Usuario normal» (lista de las personas dadas de alta) y dos accesos directos; toda la sección de
Requisiciones se ve y funciona como la persona elegida, con las pantallas que ya existen; en las demás pantallas,
«Viendo como …» con «Salir». Con requisiciones reales se actúa de verdad en su nombre; «Es de prueba» (interruptor
sólo en este modo, en el borrador) hace una requisición que sólo ve el propietario, con folio PRUEBA, avisos sólo
para él y sin copia al libro. El historial dice quién lo hizo de verdad. Regla nueva para todos: la primera firma
en Requisiciones siempre se guarda. El Admin, los permisos de todos y el resto de SutiApp no cambian.
Base: migración `20261229000100_sutifinanzas_ver_como` (7 funciones del módulo copiadas byte a byte y
envueltas; 4 tablas nuevas con RLS forzado), guion `scripts/release-sutifinanzas-ver-como.js`.
Pruebas: base local 60/60 PASS; banco local con la app (todas las vistas, accesibilidad sin fallas); en
producción, ensayo revertido de la migración y de la vuelta atrás.
Publicado: `apply` PASS (35 tablas existentes comparadas, 0 filas cambiadas), `verify` PASS; commit `19c9d29` en
`main`, Pages run `52622099565` PASS; sutiapp.com con v2026122903 y paquete idéntico al del commit; regresión de
imágenes en vivo PASS (0 cambios en datos); después de publicar, permisos y altas sin cambios.
[Auditoría](audits/H-SUTIFINANZAS-VER-COMO.md).

## H-SUTIFINANZAS-REDISENO-010 — 2026-12-29 — PUBLISHED (v2026122902)

Inicio, por orden del propietario («quiero que se vea como la 9 y quede estático» y el brillo del icono de
«Requisiciones»; «Al terminar haz push commit, y publicalo»). Sólo frontend: sin base, función ni libro.
La barra de Requisiciones ocupa el lugar de la franja curva del encabezado de Inicio: montada a la mitad sobre
el borde de la cabecera, con las esquinas redondeadas, sin la franja ni su asa, y fija al desplazar (va dentro del
encabezado que ya se encoge). Al abrirla, su contenido flota encima de los anuncios, justo debajo de la barra y
arriba de la barra de navegación; se cierra con la flecha, tocando fuera o con Esc. A quien no ve la tarjeta le
queda la franja de siempre; las demás pestañas no cambian. Ya no se pinta dentro de la página de Inicio.
Brillo: el mismo dibujo del icono (`receipt`) se usa como máscara sobre un degradado guinda → rosa → guinda que
lo recorre de izquierda a derecha cada 2 s; la caja blanca no cambia y el icono es decorativo (`aria-hidden`).
Se mueve con `transform` (no con `background-position`) por la regla del sistema de movimiento; con movimiento
reducido, el icono queda quieto. Archivos: `app/app.jsx` (TopBar), `app/screens-home-r2.jsx`,
`app/screens-sutifinanzas-requisiciones.jsx`, paquete y versión 2026122902.
Pruebas: app local con la sesión de prueba (barra fija, menú abierto debajo de la barra y sobre la navegación,
foco, tocar fuera, Esc, sin tarjeta, otras pestañas, celular chico, texto grande); banco local con los 4 tipos de
persona (caja igual, mismo dibujo, animación viva; con movimiento reducido, sin animar); accesibilidad sin fallas.
Publicado: commit `f90ceda` en `main`, Pages run `52581656276` PASS; sutiapp.com con v2026122902 y paquete
idéntico al del commit; regresión de imágenes en vivo PASS (0 errores, 0 cambios en datos); revisión en vivo con
la cuenta de prueba: barra y brillo presentes, caja blanca igual.
[Auditoría](audits/H-SUTIFINANZAS-REDISENO.md#barra-de-inicio-y-brillo-del-icono-2026-12-29).

## H-SUTIFINANZAS-REDISENO-009 — 2026-12-29 — PUBLISHED

Rediseño de Requisiciones de SUTIFINANZAS (ADR-134), rama `rediseno-requisiciones`, etapas 0 a 7 con el visto
bueno del propietario en cada una. Publicado el 2026-12-29 por orden del propietario: preflight, ensayo
(revertido) y `apply` PASS (24 tablas existentes comparadas, 0 filas cambiadas), `verify` PASS; función
`sutifinanzas-requisiciones` v2 → v3 (`edge-update`, `edge-verify` PASS); encabezado «Valor final» en la columna
nueva BE de «Requisición» (ninguna columna se movió); permiso «Revisa» del propietario retirado con
`ADMIN_REVOKE` (N4B; Finanzas conserva una persona con «Revisa»); frontend en `main` `ed0ec65`, Pages run
`52559059185` PASS, sutiapp.com con v2026122901 y paquete idéntico al del commit, regresión de imágenes en vivo
PASS (0 errores, 0 cambios en datos). Cinco migraciones
nuevas, cada una con su recuperación y guardada por la huella exacta de lo que reemplaza
(`20261228000300` quien pide, `0400` quien autoriza, `0500` Finanzas revisa, `0600` seguimiento,
reembolsos, devoluciones y valor final, `0700` avisos y recordatorio diario); pantallas nuevas en
`sutifinanzas-req-pide.jsx`, `sutifinanzas-req-autoriza.jsx` y `sutifinanzas-req-finanzas.jsx`; la copia al
libro llena «Gran total Proyectado», la forma, el destinatario y la fecha del reembolso, y «Valor final»
(columna nueva a la derecha de la última de «Requisición»). Versión 2026122901.
Pruebas: base 54/54, función 13/13, recorrido completo de los 3 tipos de usuario en el banco local con
revisión de accesibilidad (38 pantallas, 564 controles, sin fallas). Revisión previa de sólo lectura contra
producción: PASS (las 10 huellas coinciden; 0 requisiciones). Publicación: `scripts/release-sutifinanzas-rediseno.js`
(preflight, rehearsal, apply, verify, recovery; probado completo en base local).
[Auditoría](audits/H-SUTIFINANZAS-REDISENO.md).

## H-SUTIFINANZAS-REQUISICIONES-001 — 2026-12-27 — PUBLISHED (módulo y copia al libro encendidos)

Requisiciones de SUTIFINANZAS en SutiApp (ADR-133), rama `sutifinanzas`. Orden del propietario: «sí,
aplica las migraciones y publica». Migraciones aplicadas y registradas (rehearsal revertido PASS, ninguna
fila existente cambió), alta inicial de permisos (3 personas, 13 permisos) y foto de pantallas
refrescada. La función no se desplegó: la credencial de la API de Supabase está vencida. Commit f48f346
en main; Pages run 52194648288 PASS; sutiapp.com sirve v2026122701 con el bundle idéntico al commit
(SHA-256 9d42c914…); regresión de imágenes en vivo PASS. Con la credencial nueva del propietario, función
`sutifinanzas-requisiciones` desplegada (v1, verify_jwt false) y verificada. Tercera orden: Tomar control
actúa tal cual como la persona atendida (migración 20261227000300 aplicada; ensayo revertido, aplicación y
verificación PASS; prueba de base 24/24); sin cambio de frontend. Cuarta orden: «Nombre del proyecto» y
partida sugerida por lo que se va a comprar (historial de Glide + aprobados en SutiApp; sin resultados,
todas); migración 20261227000400 aplicada con la carga del historial (ensayo, aplicación y verificación
PASS; prueba de base 27/27); frontend v2026122702. Quinta orden: columna «ID» (antes «PATROCI»); eliminar
una requisición borra sólo sus filas en el libro y recuperarla las vuelve a poner (migración
20261227000500 aplicada: ensayo revertido, aplicación y verificación PASS; prueba de base 30/30, de la
función 13/13); función v2; módulo y copia al libro encendidos (`switch-on` PASS, ninguna fila existente
cambió); sin cambio de frontend. Sexta orden: alta de los 27 solicitantes de Glide con su secretaría y el
correo de su cuenta de SutiApp (`requesters-rehearsal`/`requesters-apply` PASS: 25 nuevas, 1 actualizada,
1 sin cambio; miembros 3 → 28; permisos sin cambio). Séptima orden (2026-12-28): interruptor «Mostrar en
Inicio» en Admin › SUTIFINANZAS › Permisos (oculta la tarjeta salvo para quien administra y Tomar control
con «administrar»); migración 20261228000100 aplicada (ensayo revertido, aplicación y verificación PASS;
prueba de base 33/33); queda encendido; frontend v2026122801. Octava orden («Opción B»): con el interruptor
apagado, Tomar control muestra lo mismo que ve la persona atendida; migración 20261228000200 aplicada
(`tal-rehearsal`/`tal-apply`/`tal-verify` PASS; prueba de base 36/36); el interruptor conserva su valor
(apagado por el propietario); texto de Permisos ajustado; frontend v2026122802.

- Migraciones `20261227000100_sutifinanzas_requisiciones` y `20261227000200_sutifinanzas_admin_screens`
  con su recuperación; función `sutifinanzas-requisiciones`.
- Frontend nuevo (repositorio, pantallas y Admin) y puntos de conexión en `screens-admin.jsx`,
  `screens-home-r2.jsx`, `build-bundle.js` y `sw.js`. Versión 2026122701.
- Segunda orden: pantallas Secretarías y Claves presupuestales (cinco pantallas registradas), alta
  por el correo de acceso a SutiApp, notas visibles de clave, nombre, correo o permiso repetido.
- Evidencia: prueba de base 22/22, función 9/9, contrato de pantallas 0 errores con la migración
  simulada, QA visual local en Chrome sin errores. Detalle en la
  [auditoría](audits/H-SUTIFINANZAS-REQUISICIONES-001.md).

## H-FINANCE-SERVICE-SUSPENSION-002 — 2026-12-17 — PUBLISHED

Copos de nieve en el aviso de Finanzas y el interruptor «Copos de nieve en el aviso» en el panel
(ADR-132). Orden del propietario: «sí, publícalo y haz una opción en el panel que diga activar o
desactivar copos de nieve». Migración aplicada y registrada (copos encendidos; la suspensión sin
cambios); commit 445b4fc en main; Pages run 50211767260 PASS; sutiapp.com sirve v2026121702 con el
bundle idéntico al commit (SHA-256 915a6c17…). Revisión en vivo de sólo lectura PASS.

- Migración aditiva `20261217000300_finance_suspension_snow` (encendido por omisión) y recuperación
  `supabase/recovery/20261217000300_finance_suspension_snow.sql`.
- Frontend: `app/finance-suspension.js` (copos e interruptor), `app/assets-registry.jsx` (EXEMPT).
  Versión 2026121702.
- Evidencia: ensayo de la migración en producción dentro de una transacción revertida PASS, sin
  residuos; prueba en Chrome real PASS (38 verificaciones, 0 envíos, 0 errores); pruebas focales PASS.
- Al ensayar se vio que la suspensión ya estaba **encendida** desde el panel (2026-12-17, versión 2,
  sin excepciones). Esta H no la toca.

## H-FINANCE-SERVICE-SUSPENSION-001 — 2026-12-17 — PUBLISHED (apagada)

Suspensión temporal de los servicios de Finanzas (ADR-131). Orden del propietario: «sí, publícalo y
déjalo apagado». Migración aplicada y registrada (apagada: active=false, versión 1, 0 excepciones,
0 eventos); commit 86cdd44 en main; Pages run 50208731380 PASS; sutiapp.com sirve v2026121701 con el
bundle idéntico al commit (SHA-256 12f19217…). Revisión en vivo de sólo lectura PASS: Préstamo abre
(apagada), el acordeón aparece sin «ACTIVA», 0 escrituras, 0 errores.

- Migración aditiva `20261217000200_finance_service_suspension` (apagada al instalar) y recuperación
  `supabase/recovery/20261217000200_finance_service_suspension.sql`.
- Frontend: `app/finance-suspension.js` (aviso, bloqueo al abrir un servicio, acordeón del panel);
  `app.jsx` (`push` pasa por el bloqueo; capa del aviso; Atrás cierra el aviso), `finance-blocks-repository.js`
  y `farma-repository.js` (revisión antes de enviar), `screens-financiera.jsx` (lectura anticipada),
  `screens-admin-finanzas.jsx` (acordeón). Versión 2026121701.
- Evidencia: ensayo de la migración contra producción en una transacción revertida (32 casos PASS,
  sin cambios residuales); `scripts/test-finance-service-suspension-browser.js` en Chrome real con el
  build local (PASS, 0 envíos); pruebas focales existentes PASS. `test-screen-permission-contract.js`
  ya fallaba igual en `origin/main` (`inversores`), ajeno a esta H.

## H-SAVINGS-JC-INFORME-001 — 2026-12-17 — PUBLISHED

Reporte JC (orden del propietario: «prepáralo pero no publiques» y después «sí, ahora publica la hoja
Informe Ahorro»): el botón «Descargar Excel» agrega al
final la hoja «Informe Ahorro» (folio, nombre, C–M del archivo del propietario y un bloque de cinco
columnas por periodo).

- Migración aditiva `20261217000100_savings_jc_informe`: dos tablas privadas y el lector
  `get_admin_savings_jc_informe`.
- Cambio en la Edge `savings-jc-report`.
- Script `release-savings-jc-informe.js`, con los modos de preflight, ensayo revertido, aplicación,
  carga, verificación, despliegue y rollback.
- Prueba sintética `test-savings-jc-informe-edge.js`: 38 revisiones PASS.

Preflight y ensayo con datos reales PASS. El ensayo corrió en una transacción revertida: conteos y md5
del ledger sin cambio. La primera corrida encontró que el reporte público no trae `ref` de retiros, así
que el lector traduce las referencias a origen, fecha e importe.

Publicado:

- Migración aplicada y verificada.
- Archivo cargado: 214 filas.
- Edge `savings-jc-report` **v4**.
- `edge-verify` PASS: la hoja descargada en vivo es idéntica celda por celda a la armada localmente
  (394 saldos cuadran y 5 van en rojo).

Rollback: `edge-rollback --confirm-rollback --from=3b3e0a0` y `db-recovery --confirm-recovery`.
[H-SAVINGS-JC-INFORME-001](audits/H-SAVINGS-JC-INFORME-001.md).

## H-LOAN-APPROVAL-SEALED-CRITERION-001 — 2026-12-17 — PUBLISHED

Préstamos (orden del propietario): subir y bajar el criterio de un grupo para autorizar más a una
persona dejaba con «hay que hacer nueva solicitud» todas las solicitudes pendientes del grupo, porque la
autorización exigía que la versión exacta del criterio siguiera publicada. Ahora `financial-legacy ›
approveRequest` autoriza con la versión firmada cuando fue reemplazada por una única versión vigente del
mismo linaje, fondo, programa y segmento, con el `financialResult` firmado (sin recalcular); también si
la persona cambió de categoría (mismo sindicato). Sin cambios
de frontend, base de datos ni Google. Base: bytes vivos de la Edge v85 (no la copia del repositorio);
cambia sólo `financial-legacy/index.ts` y agrega `submitted-criterion.mjs`. Baseline, 37 pruebas, cohorte
real y `bundleOnly` PASS; publicado como Edge **v86** con lectura idéntica; verificación en vivo de sólo
lectura: 6 solicitudes pasan de «nueva solicitud» a listas, 11 sin cambio, 0 escrituras. Rollback:
`rollback --confirm-rollback` republica v85 exacta.
[H-LOAN-APPROVAL-SEALED-CRITERION-001](audits/H-LOAN-APPROVAL-SEALED-CRITERION-001.md).

## H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 — 2026-12-16 — PUBLISHED

Reporte JC (orden del propietario): la ventana «Retiros» es la base de control de retiros. Guardar o
corregir un retiro ahí lo da por entregado (sin permiso, solicitud, aprobación ni bloqueo por
préstamo). Columna «¿Seguirá ahorrando?» (obligatoria con Completo; Parcial y Extraordinario siempre
«Sí»), motivo obligatorio en Extraordinario, botón «Marcar entregado» para una solicitud aprobada en la
app, avisos de préstamo atrasado y saldo negativo. Completo + «No» desde el 05-07-2026 da de baja desde
el día siguiente; antes de esa fecha es sólo dato; una corrección no reactiva. Historial de retiros y
Flujo de efectivo muestran estas capturas como retiro pagado. Punto 8 no se hizo (decisión del
propietario). Migración `20261216000100` (con recovery) aplicada y verificada, Edge nueva
`savings-jc-loans` v1 (sólo lectura), main `8d5f47f`, versión `2026121604`, Pages run `49867045574`.
La solicitud aprobada y pendiente desde el 13-nov quedó entregada el 2026-12-16 (Parcial, sigue
ahorrando); `deliver-verify` PASS (pago único de capital, auditoría, Historial y Flujo de efectivo).
Pruebas en vivo de sólo lectura antes y después PASS, 0 escrituras. Rollback: `edge-rollback
--confirm-rollback`, `db-recovery --confirm-recovery`, `git revert 8d5f47f` y republicar con versión
nueva; la entrega ya hecha no se deshace con eso.
[H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001](audits/H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001.md).

## H-SAVINGS-JC-WITHDRAWALS-FLOAT-001 — 2026-12-16 — PUBLISHED

Reporte JC (orden del propietario): el detalle de «Retiros» se abre como ventana flotante centrada sobre
la tabla, en lugar de aparecer debajo de los ahorradores. Mismo contenido, botones, permisos y guardado;
Esc o «Cerrar» la cierran y el foco vuelve a la celda. Sólo app, sin cambios de servidor, montos ni Excel.
Pruebas de navegador del Reporte JC (cuadrícula, importar, Excel, rendimientos) PASS. Publicado con el
«publícalo» del propietario: main `9b21438` (feature `888b6a6`), versión `2026121603`, Pages run
`49852549219`; prueba en vivo de sólo lectura PASS (`scripts/test-savings-jc-withdrawals-float-live.js`,
ventana modal centrada, Esc regresa a la celda, 0 escrituras). Rollback: `git revert 9b21438 888b6a6` y
republicar.
Consulta del propietario sobre «$0.00» con retiros: respondido sin cambios; son retiros anteriores al
05-07-2026 (p. ej. 01-07-2026) ya restados dentro de «Saldo inicial» (burbuja gris), decisión del 2026-11-27.
El propietario decidió dejar la columna Retiros como está.

## H-SUTIFINANZAS-PRINT-REPORTS-004 — 2026-12-16 — PUBLISHED

Reportes para imprimir de SUTIFINANZAS (orden del propietario): barra de desplazamiento visible,
vertical y horizontal, en las dos tablas (Secretaría y Partida). La app esconde todas las barras de
forma global; sólo el contenedor de estas dos tablas la muestra (mismo método que el Reporte JC). Sólo
CSS, sin cambios de datos ni de servidor. La prueba en vivo ahora mide las barras (Chrome sin
`--hide-scrollbars`). Publicado: main `a09238c`, versión `2026121602`, Pages run `49837331457`; prueba en
vivo PASS (16/16, barras de 12 px en 1440 y 390 px), 0 escrituras. Rollback: `git revert a09238c 83596cc`
y republicar. [H-SUTIFINANZAS-PRINT-REPORTS-004](audits/H-SUTIFINANZAS-PRINT-REPORTS-004.md).

## H-SUTIFINANZAS-PRINT-REPORTS-003 — 2026-12-16 — PUBLISHED

Reportes para imprimir de SUTIFINANZAS (orden del propietario): «TOTAL GASTADO» en rojo en los renglones
que incluyen gastos sin fecha de transferencia (BK), en pantalla y en el Excel; la nota agrega «Los
importes en rojo incluyen estos gastos.» y, sólo en pantalla, abre como acordeón la lista de esos gastos
(fila de la hoja, clave, secretaría o partida, estatus con «Todos», importe). «Total anual» y los colores
de la nota sin cambio (decisión del propietario). Sólo app, sin cambios de servidor (Edge sigue en v23).
Publicado: main `26428c6`, versión `2026121601`, Pages run `49831592198`; prueba en vivo PASS, 0 escrituras.
Rollback: `git revert 26428c6 930dc83` y republicar. [H-SUTIFINANZAS-PRINT-REPORTS-003](audits/H-SUTIFINANZAS-PRINT-REPORTS-003.md).

## H-SUTIFINANZAS-PRINT-REPORTS-002 — 2026-12-15 — PUBLISHED

Reportes para imprimir de SUTIFINANZAS: el mes sale de BK «Fecha de transferencia/factura» en vez de AC
«FECHA DEL GASTO» (orden del propietario), en pantalla y en los tres Excel. Un gasto sin fecha en BK, de
cualquier estatus, cuenta en el Total anual y en ningún mes, y va en la nota «gastos sin fecha de
transferencia (columna BK)» (opción A: la hoja no se toca). Todo lo demás como hoy. Edge `sutifinanzas`:
acción nueva `PRINT_REPORTS_V2` (v2, BK); `PRINT_REPORTS` (v1, AC) y `LOAD` intactos para la app
publicada y su rollback. Pruebas PASS; vista previa con datos reales (1,567 filas alineadas, totales
idénticos, 83 gastos 2026 sin BK) y navegador local PASS; `preflight` PASS (Edge v22).
Publicado con la orden del propietario («haz commit push y publícalo»): Edge `sutifinanzas` v23
(`edge-verify` PASS: v1 intacto, v2 sólo cambia la columna del mes), main 080afb5 + f4427c1, Pages PASS.
En vivo (sólo lectura) PASS: v2026121504, meses por BK, nota correcta, Excel igual al modelo, 0
escrituras, 0 errores. [H-SUTIFINANZAS-PRINT-REPORTS-002](audits/H-SUTIFINANZAS-PRINT-REPORTS-002.md).

## H-SAVINGS-JC-YIELD-001 — 2026-12-15 — PUBLISHED

Columna «Rendimientos» del Reporte JC (orden del propietario: «prepara la columna Rendimientos del
Reporte JC»). Una columna de sólo lectura por semestre desde julio 2026 («Rendimientos jul–dic 2026»)
en la cuadrícula y en el Excel, entre las fechas y Retiros: rendimiento abonado del semestre, $0.00 si
cerró sin rendimiento o «Pendiente»; Saldo (HOY) = Saldo inicial + fechas + Rendimientos − Retiros +
Ajustes. Migración `20261215000200_savings_jc_yield` con recovery (sólo `savings_jc_private.report`);
Edge `savings-jc-report`; bundle v2026121503. Réplica privada de producción PASS (antes de abonar todo
idéntico + «Pendiente»; semestre abonado con los escritores reales y tasa de prueba: cuadra al
centavo; la definición anterior lo rechaza; recovery exacta). Navegador sintético PASS; ensayo del
script de publicación en la réplica PASS; regresión PASS. ADR-127.
Publicado con la orden del propietario («sí, publícalo y haz commit push»): migración aplicada (reporte
idéntico salvo la columna, filas sin cambio), Edge `savings-jc-report` v3, main c12411a, Pages PASS. En
vivo (sólo lectura) PASS: v2026121503, 411 personas con «Pendiente» en la cuadrícula y en el Excel, cada
renglón cuadra al centavo, 0 escrituras, 0 errores. [H-SAVINGS-JC-YIELD-001](audits/H-SAVINGS-JC-YIELD-001.md).

## H-SAVINGS-YIELD-PERIODS-001 — 2026-12-15 — PUBLISHED

Rendimiento separado por periodo (sólo presentación). Tarjeta roja de Admin › Ahorro › Personas:
«Capital» y el recuadro «RENDIMIENTOS POR PERIODO» con «Rendimiento al 30 jun 2026» y una línea por
semestre posterior (abonado, sin rendimiento o «PENDIENTE · Se calcula al cierre del semestre»); las
mismas líneas en «Importes que verá el ahorrador»; en la pantalla del ahorrador el semestre en curso dice
«Se calcula al cierre del semestre» en vez de «—». Montos de la proyección canónica del ahorrador, sólo
si suman al centavo el rendimiento del saldo. Producción (sólo lectura): 411/411 cuadran. Navegador
sintético PASS; regresión PASS. ADR-126. Bundle v2026121502.
Publicado con la orden del propietario («al terminar publícalo y haz commit push»): main c5bc3cd, Pages
PASS. En vivo (sólo lectura) PASS: v2026121502, 8 fichas abiertas, las 8 con desglose por periodo y
«jul–dic 2026 · PENDIENTE», 0 «Rendimiento incluido», 0 escrituras, 0 errores.
[H-SAVINGS-YIELD-PERIODS-001](audits/H-SAVINGS-YIELD-PERIODS-001.md).

## H-SAVINGS-SAVER-REMOVAL-001 — 2026-12-15 — PUBLISHED

«Eliminar de Ahorro» al final de la ficha de la persona en Admin › Ahorro (Personas/Atención): aviso
con nombre, folio y saldo, «Cancelar» / «Sí, eliminar». Borra a la persona del programa con todo su
saldo y sus filas (también las importadas de Google), así que deja de salir en Ahorro, el Reporte JC y
los totales; sigue en Afiliados y puede volver a «Unirme». Decisiones del propietario: cualquiera con
acceso a Ahorro, respaldo oculto, un solo «Sí», bloqueo con préstamo activo (lectura en vivo de
«HISTORIAL P V2» con el lector del retiro). Migración `20261215000100_savings_saver_removal` con
recovery; Edge nueva `savings-saver-removal`; bundle v2026121501. Réplica privada de producción PASS
9/9 (416 personas eliminadas y restauradas byte por byte), Edge sin red 29/29, navegador sintético
1440/390 11/11; regresión de Historial, Importar JC y versión PASS. ADR-125. Publicado con el «sí» del
propietario («sí, publícalo») con `scripts/release-savings-saver-removal.js`: preflight, db-apply,
db-verify, Edge v1 y edge-verify PASS, sin cambiar ningún dato ni eliminar a nadie; frontend
v2026121501 (main 6750f4d, Pages PASS). Verificación en vivo de sólo lectura PASS: botón y aviso en
sutiapp.com, «Cancelar» cierra, 416 ahorradores y 0 eliminaciones.

## H-SUTIFINANZAS-PRINT-REPORTS-001 (ajuste) — 2026-12-14 — PUBLISHED

Reportes para imprimir: las dos tablas muestran todas las secretarías y partidas en pantalla (sin «+ N
más en el Excel»), con su propio desplazamiento de casi una pantalla, títulos y «Total anual» fijos, y
nombres completos en dos líneas. Excel, filtros, descargas, Edge y tabla dinámica sin cambios. main
af9be7a + ebb2f4f, Pages v2026121402. En vivo PASS (sólo lectura): 19 y 36 renglones, títulos/total
fijos, 0 escrituras, 0 errores.
[H-SUTIFINANZAS-PRINT-REPORTS-001](audits/H-SUTIFINANZAS-PRINT-REPORTS-001.md).

## H-SUTIFINANZAS-PRINT-REPORTS-001 — 2026-12-14 — PUBLISHED

«Reportes para imprimir» en Admin › SUTIFINANZAS: «Gasto por Secretaría» (G/H) y «Gasto por Partida
Presupuestal» (AR/AQ), igual que las QUERY del propietario. TOTAL GASTADO = SUM(O), un mes por
columna según AC, filtros Estatus (BE, con «Todos») y Año (BP, sólo 2026 en adelante y sólo los
años que existan). Montos con centavos; nota de gastos sin fecha; aviso en pantalla de gastos sin año.
Un Excel por reporte y «Descargar ambos en un solo Excel», en carta horizontal a una página de ancho.
Edge `sutifinanzas` con la acción nueva `PRINT_REPORTS`: lee las 8 columnas por encabezado exacto, sólo
lectura, mismos permisos que `LOAD` (parte de la copia desplegada v21, con la línea de montos vacíos
que falta en main). Sección nueva entre los indicadores y la tabla dinámica; la tabla dinámica y su
Excel no cambian. Datos reales: Aprobado 2026 en 21 secretarías y 36 partidas, Total anual y meses
iguales al centavo a la QUERY. Pruebas: `test-sutifinanzas-print-reports.js`, `test-sutifinanzas.js` y
`test-sutifinanzas-export.js` PASS; Excel 16: cada hoja mide 1 página carta; Chrome 1440/390 PASS.
Publicado con autorización del propietario: Edge v21 → v22 (preflight, compile, deploy con relectura,
verify), main bec9e67, Pages v2026121401. En vivo PASS (sólo lectura,
`scripts/test-sutifinanzas-print-reports-live.js`): sección, filtros, aviso, resúmenes de los 4 estatus,
Excel combinado igual al modelo, 390 px, 0 escrituras, 0 errores.
[H-SUTIFINANZAS-PRINT-REPORTS-001](audits/H-SUTIFINANZAS-PRINT-REPORTS-001.md).

## H-DOCUMENT-SIGNER-REMOVAL-001 — 2026-12-08 — PUBLISHED

«Eliminar firmante» en Admin › Documentos y Firmas (dentro de «Editar firmante», con confirmación).
Quita a la persona del panel y de todas las configuraciones vigentes; los PDF emitidos no cambian.
Cualquier número de firmantes, incluso cero (PDF sin bloque de firmas). Migración
`20261208000200_document_signer_removal` (tabla de retiros + 3 funciones parcheadas por fragmento con
huella exacta) con recovery; Edge `document-generation` (`renderer.mjs`, `render-layout.mjs`: 2
líneas); pantalla (botón, confirmación, editor de configuración sin mínimo de firmantes); bundle
v2026120803 (sólo cambia el chunk de esta pantalla). PGlite 17/17 PASS (forward, deriva, recovery,
permisos, retiro, resurrección bloqueada, cero firmantes por los tres escritores, captura→claim→PDF
real sin firmas). Regresión: asignaciones 15/15, reemisión Membresías 11/11, firmantes de retiro
14/14, backdrop PASS, versión PASS. Navegador sintético 1440/390 PASS. ADR-124.
Publicación con autorización del propietario (`scripts/release-document-signer-removal.js`):
preflight de solo lectura (3 huellas exactas, 16 alcances, 4 firmantes, Edge vivo = origin/main v27),
migración aplicada en una transacción (datos idénticos, OID/owner/ACL intactos, huellas aplicadas =
réplica probada, firmantes efectivos idénticos en los 16 alcances), Edge v28 con relectura, db-verify
(roster 4/4, REMOVE_SIGNER desconocido → NOT_FOUND, anónimo 401, 556 registros intactos) y
edge-verify (vista previa sintética de Farmacia con 0 y 1 firmante, sin guardar nada). Frontend: main
07de0e0, Pages v2026120803 (bundle sha256 374e1144…). Verificación en vivo de solo lectura
(`scripts/verify-document-signer-removal-live.js`, 1440/390): botón en «Editar firmante», confirmación
con 16 documentos y aviso de Donativos/Farmacia sin firmas, Cancelar; 0 escrituras, 0 errores.

## H-SAVINGS-JC-IMPORT-001 — 2026-12-08 — PUBLISHED

«Descargar plantilla» e «Importar» en Admin › Ahorro › Reporte JC: corrige a muchos ahorradores con
un Excel (Folio, Saldo inicial y fechas desde el 05-07-2026); Nombre/Tipo/Proceso del sistema; lista
lo que no se importa con renglón y motivo; resumen, «Aplicar», avance y tabla actualizada. Cada monto
usa el escritor de la celda; sólo lo distinto; reintentos sin duplicar. Migración
`20261208000100_savings_jc_import` (2 funciones) con recovery. Réplica con
datos reales PASS 13/13: plantilla sin cambios = 0; 380 montos importados ≡ a mano en 54 vistas
globales, Excel, 2,065 vistas por persona y 413 cuentas de la app. Tiempo estimado en producción para
~413 montos: 20-45 s. Navegador 1440/390 PASS. Publicado con autorización del propietario: migración
aplicada y verificada (conteos sin cambio), main 2738759, Pages v2026120802. En vivo PASS (sólo
lectura): plantilla real de 413 personas y 16 fechas; subida sin cambios = 0 montos, $0.00.
[H-SAVINGS-JC-IMPORT-001](audits/H-SAVINGS-JC-IMPORT-001.md), ADR-123.

## H-SAVINGS-JC-EDITABLE-001 — 2026-12-07 — PUBLISHED

Pestaña «Reporte JC» editable en Admin › Ahorro (saldo inicial, fechas, retiros en línea, Revisado,
totales, filtros, descarga). Migración `20261207000100_savings_jc_capture` con recovery; bundle
v2026120701. Réplica con datos reales: sin capturas todo idéntico (49 consultas, Excel y 413
personas); capturas coinciden en todas las vistas; descuentos con saldo negativo PASS; permisos y
recovery PASS. Navegador 1440/390 PASS. Publicado con autorización del propietario: migración
aplicada y verificada (conteos sin cambio, total = ledger), main e6d52e5, Pages v2026120701 (el
primer intento falló al buscar el paquete del lado de GitHub; el reintento pasó). Verificación en
vivo PASS: 413 personas, saldo del programa $3,469,057.44 = Excel descargado, 0 capturas. Auditoría:
Ajuste visual (mismo día, autorizado): «Reporte JC» a todo el ancho y barras de desplazamiento
visibles con mouse; v2026120702 (a2a9c64), verificado en vivo.
Ajuste de «Retiros» (2026-12-08, autorizado): la burbuja rosa cuenta sólo los retiros restados en esa
columna; gris = ya incluidos en el saldo inicial, amarilla = sin entregar. Montos y Excel sin cambio;
v2026120801 (3fc9053), verificado en vivo.
[H-SAVINGS-JC-EDITABLE-001](audits/H-SAVINGS-JC-EDITABLE-001.md), ADR-122.

## H-SAVINGS-JC-AMOUNT-HISTORY-001 — 2026-12-03 — PASS

Reporte JC de Admin > Ahorro incorpora «Monto a Ahorrar», con historial completo confirmado por el propietario: cinco columnas del ejemplo, altas históricas, cambios y planes canónicos con procedencia en notas de celda. 862 filas, cobertura de las 408 personas del reporte, 417 folios identificados y cuatro registros sin folio preservados explícitamente. No infiere pagos, saldos, fechas ni montos anteriores ausentes. La continuidad de certificación se distingue de un cambio nuevo.

RPC aditiva `get_admin_savings_jc_amount_report()` instalada (20261203000100); Edge `savings-jc-report` v2 ACTIVE/JWT. Ocho tablas financieras conservan conteos y huellas, 157 funciones previas idénticas. PostgreSQL aislado y recovery PASS; descarga real desde el botón PASS; 11,549 celdas previas comparadas sin cambios de valores/fórmulas/estilos, salvo hora de generación. Pantalla, bundle, Google y columna F intactos. Código en checkout aislado `feat/jc-amount-history`; no se integra el workspace principal sucio ni se fuerza una publicación Pages innecesaria. [Auditoría y evidencia](audits/H-SAVINGS-JC-AMOUNT-HISTORY-001.md).

## H-SAVINGS-JC-REPORT-001 - 2026-11-27 - PASS

Botón «Reporte JC» junto a Historial en Admin › Ahorro: descarga el Excel de Ahorro (saldo inicial
de julio 2026, descuentos por fecha, retiros y ajustes) y la hoja Retiro, generados al momento desde
Supabase. Migración aditiva `20261127000100_savings_jc_report` (una función de lectura,
`savings.reports`), Edge nueva `savings-jc-report` v1, repositorio y botón focal; bundle v2026112701.
Verificado contra el Excel aprobado (0 diferencias), en vivo y en navegador real. Auditoría:
[H-SAVINGS-JC-REPORT-001](audits/H-SAVINGS-JC-REPORT-001.md), ADR-121.

## H-HISTORY-DEBT-CARD-001 - 2026-11-25

Replace only History hero with total pending debt, next deduction and per-ID accordion. Retain published snapshot/approval/PDF behavior; exact decimal derivation, explicit incomplete balances, no new reads/writes. Focal and current regression suites plus standard Pages build PASS. Release isolated from unrelated local work; [audit](audits/H-HISTORY-DEBT-CARD-001.md). Published in commit 1dd2de3; Pages run 45585994435 and own-account verification with/without service worker plus reload PASS. Controlled live account has zero debt; populated accordion verified with isolated fixtures.

## H-HOME-POPUP-DESIGN-001 — 2026-11-20 — PASS published (corrección pedida por el propietario)

El propietario rechazó H-HOME-POPUP-COMPACT-001: «no se parece en nada» al diseño (contador «1 de 7»
que el diseño no tiene, «Ahora no» del mismo tamaño que el botón, botón casi sin degradado). Causa
raíz: la capa `text-size.css` impone 16 px / botones 48 px / interlineado 1.45, y `app.jsx` recalcula
`--grad-guinda-soft` (guinda + 20 % blanco → casi plano), así que el pop-up no podía verse como el diseño
aunque copiara sus medidas; la QA anterior no reproducía esas variables. Ahora `AdminPopup` es una
réplica 1:1 del diseño «PopUp Inicio»: marcado por clases (`.su-popup .su-pp-*`) con el CSS del diseño
y blindaje contra la capa de letra; degradado y brillo literales del diseño (`#d11f3a → #910022`);
puntos siempre (sin contador); «Ahora no» a 13 px; descripción 13.5 px con su `min-height: 44`. Los
textos sólo escalan con la preferencia del afiliado (× `--text-scale`; con «Normal» es idéntico). Las
áreas táctiles de 48 px se conservan con `::before` invisibles (✕, flechas, «Ahora no»; selector
accesible de 48 px sobre los puntos) sin mover el diseño. Acciones sin cambios.
`scripts/test-home-popup-design.js` abre el diseño de referencia (copiado a la evidencia) y la app con
las condiciones en vivo (estilos de SutiApp.html, `data-text-size="normal"`, variables de marca de
app.jsx) y compara 11 elementos × 2 slides en posición, tamaño, letra, color y fondo: **0 diferencias**.
7 pop-ups: 7 puntos centrados; letra grande y vista previa de admin sin desborde; puntos, teclado,
flechas, ✕, «Ahora no» y botón principal PASS; áreas táctiles 48/48/48. Se retira
`test-home-popup-compact.js` (probaba el contador). Paquete: sólo cambia el bloque de
`admin-store.jsx`. Versión `2026112007` en los 4 puntos; `text-size.css?v=247` en html y sw.
Evidencia: `docs/qa/evidence/home-popup-design-20261120/` (incluye `comparacion.png`).
Publicado: commit fde9e03, Pages y Membership contract PASS; sutiapp.com sirve `2026112007` y
`text-size.css?v=247` (SHA-256 de bundle y css idénticos al commit). En vivo con la cuenta de prueba
(letra «normal», 7 pop-ups, cero escrituras bloqueadas, sin errores): 7 puntos sin contador, botón
15.5 px con degradado #d11f3a→#910022, «Ahora no» 13 px, descripción 13.5 px, ✕ 34 px, flechas 38 px.

## H-HOME-POPUP-COMPACT-001 — 2026-11-20 — PASS published (propuesta aprobada por el propietario)

Pop-up administrable de Inicio (`AdminPopup`, `app/admin-store.jsx`) alineado a su diseño Claude:
la capa de accesibilidad `text-size.css` lo inflaba (todo botón a 48 px, título a interlineado 1.45,
puntos repartidos a todo el ancho). Cinco cambios sólo visuales, aprobados en lenguaje llano:
(1) puntos juntos al centro (8 px, activo 22 px, separación 7) y, con más de 5 pop-ups, contador
«N de M» en su lugar; (2) pie compacto: «Ahora no» de 48 px pegado al botón principal y relleno
inferior 22→10; (3) ✕ y flechas con caja visible de 34/38 px dentro de un área táctil de 48 px;
(4) título con interlineado 1.2 (`.su-popup-title`); (5) sin `minHeight: 44` en la descripción.
Sin cambios de acciones ni flujos: el selector accesible (range) sigue igual por teclado y lector de
pantalla; al tocar elige el punto más cercano; en modo contador sólo responde por teclado (las flechas
siguen). Tarjeta de 7 pop-ups con letra normal: 498 → 439 px. Paquete reconstruido: sólo cambia el
bloque de `admin-store.jsx`. Navegador (Chrome, 390 px, 1/2/3/7 pop-ups, letra normal, «Más grande»
y vista previa de admin): puntos, teclado, flechas, contador, ✕, «Ahora no» y botón principal PASS,
sin errores ni desborde. `scripts/test-home-popup-compact.js`; evidencia en
`docs/qa/evidence/home-popup-compact-20261120/`. `test-popup-dots-*.js` (ranuras iguales) quedan
superados por este diseño. Versión `2026112006` en los 4 puntos; `text-size.css?v=246` en html y sw.
Publicado: commit 541ca53, Pages y Membership contract PASS; sutiapp.com sirve `2026112006` y
`text-size.css?v=246` (bundle SHA-256 idéntico al commit, 5b9b3614…).

## H-AFFILIATE-ZIP-NAME-001 — 2026-11-20 — PASS local (corrección pedida por el propietario)

Aclaración del propietario: el «folio» del nombre del ZIP es el número del agremiado
(`numero_control`), no el folio de cada solicitud. Todo ZIP descargado del expediente —completo,
base, programa, solicitud, selección y «Exportar expediente» de la ficha— se llama «número + espacio
+ nombre completo» (`11355 LOPEZ DIAZ DANIEL OCTAVIO.zip`) y su carpeta principal se llama igual;
subcarpetas y archivos sin cambio. INV-257 actualizado. Sin cambios de base de datos. Versión
`2026112005` en los 4 puntos.

## H-AFFILIATE-DOSSIER-PROGRAMS-001 — 2026-11-20 — PASS published (autorizado por el propietario)

Expediente completo de Admin › Afiliados: una carpeta por programa con sus solicitudes (Préstamos,
Membresías, Tours, después cualquier programa nuevo por nombre) y Ahorro siempre al final; sólo los
programas que la persona tiene, numerados seguidos tras «01 Expediente base». Cada solicitud: folio,
estado, «01 Documentos de la solicitud» y «02 Generados por SutiApp»; las de Ahorro sin archivos
muestran «Sin documentos guardados». La pestaña Solicitudes lista también Ahorro. Nombres de ZIP:
«folio nombre completo» para una solicitud y «carpeta nombre completo» para las demás (Expediente
completo, Expediente base —también «Exportar expediente» de la ficha—, Préstamos, Selección…); al
descomprimir, la carpeta principal se llama igual. Backend (ADR-117): migración
`20261120000200_affiliate_savings_requests_in_workbench` agrega a la ficha las solicitudes de
`public.savings_requests` (vía `savings_participants.affiliate_id`) sólo si la cuenta ya recibe
solicitudes (lista de 3, ADR-116) y tiene `savings.read` + frontera de Ahorro; PGlite 8/8 (cadena
v1 → 000100 → 000200 → reversas, md5 exactos). Navegador local antes de la migración (control
8787): 02 Préstamos / 03 Membresías, sin códigos ni desborde, ZIP de solicitud, de programa y base
con carpeta principal igual al nombre del ZIP; cero escrituras. Versión `2026112004` en los 4
puntos. Pruebas de Afiliados y permisos globales PASS.
Producción (autorizado): etiqueta `restore/pre-expediente-programas-20261120` (b0dc64e) y copia de la
función en `affiliate_loan_dossier_restore_private.workbench_20261120_savings` (md5 f96711d0…). Ensayo
revertido: sólo las 3 autorizadas reciben Ahorro (3 solicitudes del control 12098); el resto no; la
reversa devuelve f96711d0…. Migración aplicada (sha256 1c310063…, registrada); ensayo de la reversa
sobre producción migrada, revertido. Ningún dato de Ahorro modificado: huella de las 76 solicitudes
idéntica antes y después (430d818e…). Navegador local tras la migración (control 12098): 04 Ahorro
al final con retiro (2 archivos), baja sin documentos e ingreso con autorización no generada (sin
botón de descarga), ZIP `AHO-… NOMBRE.zip` con carpeta igual; cero escrituras. Evidencia:
`docs/qa/evidence/affiliates-dossier-programs-20261120/`.
Publicado: commit 079e9f6, Pages y Membership contract PASS; sutiapp.com sirve `2026112004` (bundle
SHA-256 idéntico al commit, 19000183…). En vivo (control 12098): pestaña Solicitudes con Préstamos,
Membresías y Ahorro; carpetas 01 Expediente base / 02 Préstamos / 03 Membresías / 04 Ahorro; ZIP
`Expediente base NOMBRE` y `AHO-… NOMBRE` con carpeta interna igual; sin códigos ni desborde; cero
escrituras. Rollback: recovery 20261120000200 + revertir 079e9f6 (o `restore/pre-expediente-programas-20261120`).

## H-AFFILIATE-CARD-FULLNAME-001 — 2026-11-20 — PASS published (autorizado por el propietario)

Ficha flotante de Admin › Afiliados: el título, las iniciales y el encabezado de «Editar
información» muestran `full_name` (antes `display_name`), igual que el padrón; el nombre largo ocupa
hasta dos renglones en lugar de cortarse. Versión `2026112003` en los 4 puntos. Sin cambios de base
de datos. Local: pruebas de Afiliados y permisos globales PASS; navegador 1440 y 390 px: título igual
al padrón, sin cortes ni desborde, cero escrituras. Restablecimiento:
`restore/pre-ficha-fullname-20261120` (dba1579) o revertir el commit.

## H-AFFILIATE-ROSTER-FULLNAME-001 — 2026-11-20 — PASS published (autorizado por el propietario)

Admin › Afiliados: cada fila del padrón muestra `full_name` (antes `display_name`) y sus iniciales;
los nombres largos pueden ocupar dos renglones en lugar de cortarse. La ficha flotante no cambia.
Versión `2026112002` en los 4 puntos (bundle y worker en `SutiApp.html`; `CACHE` y bundle precargado
en `sw.js`). Sin cambios de base de datos. Local: `test-admin-affiliates.js` y
`test-admin-access-impersonation-global-permissions.js` PASS; navegador 1440 y 390 px sin desborde ni
nombres cortados, cero escrituras. Restablecimiento: etiqueta `restore/pre-padron-fullname-20261120`
(d6db3f5) o revertir el commit.

## H-MEMBERSHIP-CONTRACT-CSS-001 — 2026-11-20 — PASS (sólo prueba; autorizado por el propietario)

El flujo «Membership Google contract» fallaba desde el 18-nov: `test-membership-payment-contract.js`
exigía que la hoja de estilos de `screens-membership-application.jsx` fuera idéntica al baseline
auditado 9f880bf, y H-DOCUMENT-CARDS-REDESIGN-001 (0d1cb49, autorizado el 17-nov) retiró de ella las
reglas `.mr-doc-*` al mover las tarjetas al componente compartido. Verificado: es la única diferencia
(baseline sin `.mr-doc-*` == actual) y la pantalla ya no usa esas clases. La prueba ahora admite sólo
esa diferencia y exige que las clases sigan sin usarse; el resto del contrato, que no corría desde
el 18-nov por esa línea, PASS (columnas E–I, Z, cotización, frontera del repositorio, bloqueos
financieros). Mutaciones: cambiar otra regla de estilo FAIL; volver a usar `mr-doc-` FAIL. Sin
cambios de aplicación, base de datos ni bundle.

## H-AFFILIATE-EXPEDIENTE-MODAL-001 — 2026-11-20 — PASS published (autorizado por el propietario)

Admin › Afiliados: el padrón ocupa todo el ancho (columnas Afiliado / Estado / Acceso app /
Expediente base con barra) y la ficha se abre en una ventana flotante de 720 px (cabecera fija con
recargar, anterior/siguiente y cerrar; pestañas; pie con Editar información, Cambiar número de
control, Cambiar estado / reactivar, Archivar/Restaurar, Exportar expediente y Abrir expediente).
Se conservan todas las funciones y permisos previos (Eliminados, Problemas de acceso, Excel,
Google Sheets, Nuevo afiliado, 7 filtros, carga/reemplazo/retiro de documentos, Document Workbench,
atención asistida, reparación de acceso, auditoría); los diálogos existentes se abren encima de la
ficha. Nuevo «Expediente completo» (Abrir expediente): 01 Expediente base (vigentes + Versiones
anteriores) y 02 Préstamos con una carpeta por solicitud (estado Aprobada/Rechazada…), «01
Documentos de la solicitud» (estado al enviar) y «02 Generados por SutiApp»; carpetas que se
despliegan en el mismo lugar, visor a pantalla completa, selección múltiple y un ZIP por carpeta
con Índice en PDF / Versiones anteriores / Solo aprobados. «Exportar expediente» de la ficha baja
un ZIP sólo con el expediente base. Sin bitácora de descargas (decisión del propietario). Tabla
única de estados en español: ninguna pestaña muestra códigos internos. Backend (ADR-116): la
pestaña Solicitudes y la carpeta 02 Préstamos sólo para tres cuentas
(`affiliate_loan_dossier_private.viewers`, por `auth_user_id`), migración
`20261120000100_affiliate_loan_dossier_access` con guarda md5 y reversa exacta; validada en PGlite
10/10 (md5 de producción reproducido, sólo dos cambios en la función, 3 cuentas, sin acceso del
navegador, segunda ejecución rechazada, reversa exacta, cuenta sin confirmar aborta sin aplicar).
Worktree aislado desde `origin/main` (1b02b4a). Navegador real sobre el build de Pages con la
cuenta admin de prueba (antes de la migración): padrón, ficha, 6 pestañas sin códigos, flechas,
diálogo encima de la ficha y Escape, ZIP base (6 archivos), expediente completo (4 préstamos),
visor, selección + ZIP con índice PDF válido, 390 px sin desborde; cero escrituras Supabase; únicos
errores de consola previos (firma de foto de perfil inexistente y `.image-slots.state.json`).
Bundle: sólo cambian `admin-affiliates-repository.js` y `screens-admin-affiliates.jsx` (177 de
179 archivos idénticos); versión `2026112001` alineada en los 4 puntos (bundle y registro del worker en
`SutiApp.html`; `CACHE` y bundle precargado en `sw.js`), convención que las dos publicaciones
del 19-nov rompieron: sin worker nuevo no aparece el aviso «Hay una versión nueva» y la caché
acumula bundles. Navegador: escenario 19-nov sin aviso; esta versión con aviso y caché rotada.
Pruebas: `test-admin-access-impersonation-global-permissions.js` PASS (fallaba por esa
convención); `test-affiliate-control-change*.js` PASS con el PGlite local enlazado (en la copia
limpia sólo faltaba esa dependencia local); `test-admin-affiliates.js` PASS tras quitar una
aserción obsoleta (`belongsToAffiliate`, eliminada de Finanzas el 3-sep en c5e0647; la línea
anterior ya verifica el filtrado vigente); `test-admin-user-modules.js` y
`test-admin-refresh.js` PASS. Sin columna Tamaño: ninguna lectura
documental vigente entrega el tamaño y no se amplió ese contrato.
Producción (autorizado): punto de restablecimiento antes de tocar nada — etiqueta
`restore/pre-affiliates-expediente-20261120` (1b02b4a) y copia exacta de la función en
`affiliate_loan_dossier_restore_private.workbench_20261120` (md5 30aaa263…). Ensayo completo en
producción dentro de una transacción revertida (migración → 14 cuentas admin → reversa → mismas
cuentas): sólo las 3 autorizadas reciben solicitudes (con monto); la 4.ª Administrador principal y
los administradores de módulo con Afiliados dejan de recibirlas; quienes no tienen Afiliados siguen
igual; la reversa devuelve el md5 exacto. Migración aplicada (sha256 80bc2ead…, registrada en
`schema_migrations`), verificada por cuenta; ensayo de la reversa sobre producción migrada, revertido:
md5 original exacto. Huella de las 720 solicitudes idéntica antes y después (b6c66169…). Evidencia:
`docs/qa/evidence/affiliates-expediente-20261120/`.
Publicado: commit b0096c1, Pages PASS; sutiapp.com sirve `2026112001` en el bundle, el registro del
worker y `sw.js`, con bundle SHA-256 idéntico al commit (7b37e368…). En vivo con la cuenta del
propietario: padrón sin panel lateral, ficha de 720 px, 6 pestañas sin códigos, Solicitudes con
montos, expediente completo con 4 préstamos, visor y ZIP de carpeta desde el dominio real; cero
escrituras. «Membership Google contract» falla desde el 18-nov (aserción de CSS de Membresías tras
el rediseño de tarjetas de documentos 0d1cb49), ajeno a esta H. Rollback: recovery SQL + revertir
b0096c1 (o volver a `restore/pre-affiliates-expediente-20261120`).

## H-AFFILIATES-GOOGLE-SHEET-001 — 2026-11-19 — Edge Function DEPLOYED / VERIFIED; frontend publicado con autorización del propietario

Botón «Abrir en Google Sheets» en Admin › Afiliados (junto a «Exportar Excel», mismo permiso
`data_exports.read`, oculto en Eliminados): la Edge Function nueva `affiliates-google-sheet` lee
los afiliados con AD = «SUTISSSTESON» exacto (719 hoy: 509 Activo, 5 Baja, 205 sin estatus; 3
archivados) y reemplaza en un solo `batchUpdate` la pestaña «Afiliados SUTISSSTESON» con 36
columnas y encabezados en español aprobados; después abre la hoja en esa pestaña. Excel del
panel sin cambios; Supabase sin escrituras ni migración. Worktree aislado desde `origin/main`
(775773f). Pruebas: focal 13/13 PASS (`scripts/test-affiliates-google-sheet.mjs`); ensayo en seco
con datos reales (719 filas únicas, 36 celdas por fila, 1.19 MB); navegador sobre el build de
Pages con función y Google simulados PASS (éxito, acceso denegado, vista Eliminados, 390/768 px
sin desborde, cero escrituras Supabase, cero errores). `test-admin-affiliates.js` ya fallaba en
`origin/main` por una aserción vieja de `screens-admin-finanzas.jsx` (ajeno). Bundle: sólo cambia
el código de esta H; cachebuster `affiliates-google-sheet-20261119-001`. Edge Function v1
desplegada (ACTIVE, `verify_jwt`, 5 marcadores verificados en el bundle remoto) con token de un día
del propietario; en vivo: anónimo 401, admin 200 / 719 filas en 4.4 s, pestaña escrita, huella de
`public.affiliates` idéntica antes y después (1091 / 719 / e3612ee5…). Publicado: commit 88184cf,
Pages PASS, sutiapp.com sirve `affiliates-google-sheet-20261119-001` con SHA-256 idéntico al local
(74a6d703…); el propietario confirmó la pestaña en su hoja. «Membership Google contract» ya fallaba
en las tres publicaciones previas (ajeno). Evidencia:
`docs/qa/evidence/affiliates-google-sheet-20261119/`.

## H-SUTIAPP-VOTACIONES-CONSULTAS-004 — 2026-11-19 — PASS published

«Votaciones y consultas»: título y textos editables por tarjeta, fecha de cierre opcional,
opciones propias por pregunta (Sí/No editables + agregadas, una elección), respuesta libre,
respuesta definitiva o modificable por pregunta, pantalla en vivo con barras por opción y sólo
conteo de respuestas libres, VER/Excel con etiqueta o texto, menú renombrado. Worktree aislado
desde `origin/main` (eefd9e2). Backend: 16 grupos SQL PASS con ROLLBACK, recovery exacto PASS,
control negativo FAIL esperado, producción idéntica antes/después. Navegador: 18 verificaciones
nuevas PASS y la suite previa de votación en vivo (25) PASS sin cambios; tres tamaños de texto
sin desbordes. Bundle focal: 176/179 trozos idénticos al publicado. Archivos de app:
`screens-voting.jsx`, `voting-repository.js`, `screens-admin.jsx` (sólo la etiqueta del menú),
`bundle.js`, `SutiApp.html` (cachebuster). Evidencia: `docs/qa/evidence/voting-consultas-20261119/`.
Publicado con autorización del propietario: restore point + migración aplicada y verificada,
matriz contra funciones instaladas PASS, commit 0ca5a79, GitHub Pages SUCCESS, bundle servido
idéntico (SHA-256 997a3929…) y carga productiva sin errores. El fallo de «Membership Google
contract» es previo (también en 0d1cb49) y ajeno a Votaciones.

## H-DOCUMENT-JPEG-TRAILER-001 — 2026-11-13 — PASS published

Confirmed the deployed parser rejects valid JPEGs with post-EOI phone data.
The scoped correction drains and hashes all bytes, returns deterministic 422
content errors, clears terminal client retry handles and differentiates the
existing alert. No SQL, historical repair, purge, image recompression or redesign.
30 parser/operation, 30 exact staged-source, 9 client/UI and 9 existing Admin
checks pass. Global real-image/PDF regression passes on the local candidate and
final published frontend, with exact bundle SHA-256, refresh and SW comparison.
document-operation v16 is source-verified, JWT unchanged. Owner explicitly
authorized commit/push/publication after the initial automatic approval gate.
Frontend b823c80 / 2026111302 published successfully in Pages run 43473360831;
Membership contract CI 43473360783 also succeeded. Zero business-data/history
writes. [Audit and final evidence](audits/H-DOCUMENT-JPEG-TRAILER-001.md).

## H-LOAN-RESTORE-18-PAYMENTS-001 — 2026-11-09 — PASS local

Restaurados 18 y 24 pagos junto a 6/12 en Caja Chica, Caja de Ahorro y
Sutiexpress, sólo cuando allowed_terms autoritativo los contiene. Mismo motor,
cuotas, desglose y confirmación; sin backend, datos ni Google modificados.
Build focal conserva bytes de otros módulos. Tests de selección/proyección,
contratos del wizard y Chrome aislado PASS (tres fondos, cuatro plazos,
recotización, desglose, carrusel, errores y responsive).
[Auditoría y cierre](audits/H-LOAN-RESTORE-18-PAYMENTS-001.md).
Publicado: commit 6fa77ff, Pages 42727398477 SUCCESS, versi?n 2026110904.
Paridad HTTP confirmada. CI Membership conserva fallo preexistente documentado;
sin solicitudes reales de prueba.

## H-FINANCIAL-MOSTRAR-OVERRIDE-001 — activación autorizada, 2026-11-06

Excepción explícita MOSTRAR al cierre automático, con selector de visibilidad
disponible también en la matriz de escritorio. Mantiene requisitos de afiliado,
writer auditado, motivo, permisos, cálculos e históricos. Forward/recovery
preparados; bundle actualizado únicamente en screens-admin-fondos.jsx.
Pruebas aisladas de SQL, Edge, catálogo y Chrome; evidencia y límites en
[auditoría](audits/H-FINANCIAL-MOSTRAR-OVERRIDE-001.md). SQL y Edge v68 activos:
catálogo real con tres reglas MOSTRAR disponibles, 151 restantes preservadas,
cotizaciones aceptadas y siete tablas sin cambios. Interfaz pendiente de despliegue.

## H-LOAN-JANUARY-FUNDS-001 — 2026-10-20 — PASS

Aplicados dos fondos Incentivos trimestrales del 15/01/2027 y 15/01/2028, con seis
reglas Base para los tres sindicatos: máximo $10,000, 6% quincenal, un pago, AUTO.
Las 42 condiciones Base existentes y Eventuales/SUTISSSTESON/30/11/2026 ya
coincidían; quedaron intactas. Seis ofertas de abril excluidas, cero duplicados.
Catálogo actual: 37 fondos/152 reglas runtime; 187 filas anteriores conservadas.
Compatibilidad nativa: total dinámico, IDs UUID y visibilidad administrativa;
migración 20261020000100 y Edge financial-criteria-admin v29, permisos preservados.
PASS 166 checks SQL, 70 validador, motor/cutoff y navegador publicado con refresh.
No solicitudes reales ni Google. [Auditoría y evidencia](audits/H-LOAN-JANUARY-FUNDS-001.md).

## H-AFFILIATE-CONTROL-CHANGE-001 — 2026-10-15 — PASS, publicado y verificado

Cambio de numero_control exclusivamente desde Admin con permisos
Afiliados; informe previo, confirmación, historial privado y descarga. Conserva
UUID/Auth/historia; evita reutilizar números reservados y detecta conflictos conocidos.
No actualiza automáticamente Google ni registros financieros/documentales.

13 grupos de pruebas PostgreSQL aisladas, 7 grupos de navegador focales y 10 grupos
de regresión Afiliados PASS. Build focal: 2 chunks, otros 152 intactos; sw sólo versión.
Token renovado; catálogo vigente inspeccionado y reproducido sin filas productivas.
Instalación/recovery y cuatro carreras PostgreSQL PASS. Migración 20261015000100
aplicada sin modificar datos existentes de 225 tablas. Seguridad instalada PASS;
vista previa real 461 ms. Frontend publicado desde checkout aislado, commit 17d106e, v2026100421.
Navegador real PASS (móvil, recarga, con/sin SW); cero cambios reales de números.
Evidencia y revisión: [H-AFFILIATE-CONTROL-CHANGE-001](audits/H-AFFILIATE-CONTROL-CHANGE-001.md).

## H-MEMBERSHIP-CI-FINANCE-BLOCKS-001 — corrección focal de pruebas, 2026-10-05

La comparación histórica de Membership Google contract reconoce únicamente las
adiciones exactas y contadas de H-FINANCE-BLOCKS-001. Conserva las comprobaciones
de código ajeno, importes, proyección Google, solicitudes históricas y CSS.
Nueva prueba ejecuta los repositories reales con transporte aislado: 14 grupos
de casos y 5 mutaciones negativas detectadas. Bloqueos previos/concurrentes,
errores, identidad, payload/idempotencia y Marketplace verificados. Cero cambios
en aplicación, backend, datos o Google. Evidencia: auditoría y carpeta
`docs/qa/evidence/membership-ci-finance-blocks/`.


## H-LOAN-DATED-FUND-CUTOFF-001 — publicado y verificado, 2026-10-05

Fondos fechados: ocultación un mes calendario antes del vencimiento, inclusive
en Hermosillo, prevalece sobre MOSTRAR. Helper Edge focal y migración reversible
del resolver existente; frontend, bundle, tasas, motor matemático y datos intactos.
140 comprobaciones aisladas PASS, incluidos $143000 -> $133000, cierre mensual,
bisiesto, sesión anterior, RPC autenticada, permisos y recuperación exacta.
Compilación de módulos Edge y tres suites focales existentes PASS.
Producción PASS tras restaurar la credencial: migración 20261005000100 y Edge
v62. Sólo visibility-policy.js cambia entre 26 módulos. Catálogo live: 146 reglas,
47 permanentes intactas. Sesión verificada: 5 -> 4 fondos, $143000 -> $133000.
Cotización AVAILABLE cerrada rechazada; dos cotizaciones permitidas sin cambios
financieros. Siete tablas y permisos conservados, cero escrituras de negocio.
Revisión independiente APPROVED. El HTTP 401 inicial queda como antecedente.
Evidencia y revisión: `docs/audits/H-LOAN-DATED-FUND-CUTOFF-001.md`.

## 2026-10-01 — H-SAVINGS-RH-REPORT-001

Reporte RH se agrega después de Programa, conservando las cuatro secciones y sus
controles. Selección mensual/anual, año, mes y días 5/15/28/30; descarga directa
XLSX de Clave, Proceso, Folio, Nombre, Monto, Inicio y Final, sin Make ni correo.
El anual conserva último importe positivo para proceso 1/JUB y una fila por
quincena para proceso 3. Por decisión del propietario se excluyen todos los ceros,
se usa nombre completo de Afiliados sin separar apellidos y se reconstruye historia
verificable. El propietario confirmó AB/15-01-2026 como saldo inicial: no se exporta
como descuento ni se altera su uso financiero. AR/30-06 excluye el rendimiento DT
identificado; ninguna cifra exportada se escribe en la contabilidad.

Autoridad: snapshot certificado hasta corte; planes canónicos fechados después;
identidad por UUID y numero_control TEXT exacto. No se usan recibos ausentes como
cancelaciones, ni propuestas pendientes ni CSV como fallback. No existe detalle
por fecha de 2024/2025: esos periodos fallan explícitamente, sin dividir saldos.
Lector aditivo `get_admin_savings_rh_report` con `savings.reports`; Edge específico
`savings-rh-report` usa JWT real, nunca service_role. Migración 20261001000400 y Edge
instalados: nueve tablas de negocio, funciones existentes y seguridad sin cambios.
Forward/recovery y seguridad: 12 grupos aislados PASS. Excel real validado sólo
en memoria para cuatro fechas y dos anuales: ZIP, siete columnas, Folio texto,
Monto numérico positivo, sin fórmulas; anónimo 401. Navegador local: cinco tabs,
conciliación de 295 filas conservada, escritorio/móvil sin desborde; descarga del
navegador con fixture sintético PASS. No se guardaron reportes reales de nómina.

QA permanente añadido: un archivo focal. Scripts privados/resultados/capturas
únicamente en `.tmp/savings-rh-report` ignorado; ningún directorio QA nuevo.
Bundle focal v308 y cache v240; cuatro diferencias preexistentes entre fuentes
ajenas y bundle publicado se preservaron, sin introducirlas en esta entrega.
La publicación frontend se verifica mediante el workflow de Pages y la comprobación
posterior; no se ejecutaron suites globales ni operaciones financieras de prueba.

## 2026-10-01 — H-SAVINGS-AFFILIATE-NAMES-001 — producción PASS

Conciliación ACCOUNT, selector de Programa y Solicitudes consultan el nombre
completo de Afiliados mediante el UUID ya vinculado, control TEXT exacto y un
único afiliado activo. No se copian nombres sobre participantes ni históricos.
Migración `20261001000300` aplicada con recovery exacto y rechazo de deriva.
Conservados los datos de 50 tablas, 139 funciones ajenas y OID/owner/ACL de los
tres lectores. Recibos, retiros y sus políticas de identidad permanecen intactos.
Prueba permanente aislada: 10 grupos PASS; integración/recovery privada: 7 PASS.
Lecturas reales: 295/295 nombres en conciliación del 30/09, 353/353 en Programa
y 25/25 solicitudes coinciden con Afiliados; todos los campos no nominales y
la rama histórica son idénticos. Chrome publicado: búsqueda por apellido,
controles, importes, estados y UUID de opciones PASS. Sin cambios frontend,
bundle, Google o datos de negocio; build NOT REQUIRED. Un único test nuevo;
comprobadores y resultados temporales sólo en `.tmp`, sin evidencia versionada.

## 2026-09-29 — H-SUTIAPP-DOCUMENT-LAYOUT-RENDER-FIX-001 — publicado PASS

Corrección focal del renderer: tres firmas caben en las tres columnas del rectángulo
guardado; continuaciones conservan bandas institucionales y no repiten el formulario.
FIELD/TEXT y páginas explícitas mantienen sus posiciones. Siete verificaciones
documentales en memoria y compilaciones frontend/Edge PASS; cero nuevos archivos QA,
PDFs, datos QA o cálculos financieros. Commit b851a2a y Pages 36569212783 SUCCESS;
Edge v11 ACTIVE, cinco módulos publicados verificados. Layout v3 activado con sólo
dos bindings corregidos y las 16 geometrías intactas; auditoría de reparación,
permisos y readback PASS. Documentos históricos intactos. sutiapp.com HTTP 200,
bundle v303 sin cambios y huella exacta. Auditoría y límites:
`docs/audits/H-SUTIAPP-DOCUMENT-LAYOUT-RENDER-FIX-001.md`.
## 2026-09-29 — H-LOAN-APPROVAL-GUIDED-RESOLUTION-001 — publicado PASS

Propietario exige nueva solicitud con condiciones actuales y autorizó publicar con “hazlo”. Edge v58 ACTIVE; Pages 226684c, workflow 36565625440 SUCCESS. Botón Revisar solicitud verificado en SR-2026-000432: 50,000 solicitado frente a 30,000 vigente; cancelación explícita y continuación asistida con permisos existentes. Solicitud real intacta. 11 pruebas Edge, 10 escenarios compilados, 9 de confirmación y regresiones globales local/Pages del bundle exacto PASS. Fuente de verdad, snapshots y writer financiero conservados; sin migración ni modificaciones de negocio durante las pruebas. Revisión arquitectónica APPROVED. Evidencia y límites: `docs/audits/H-LOAN-APPROVAL-GUIDED-RESOLUTION-001.md` y `docs/qa/evidence/loan-approval-resolution-20260928/`.

## 2026-09-28 — H-PRODUCT-EDITOR-POSITION-001 — local PASS

Corrección exclusiva de posición en Programas · Productos: el editor abre arriba
y restaura el desplazamiento de la lista al cerrar. Defecto reproducido en la
publicación; candidato local PASS en seis casos (editar/nuevo, 1600/1280/390 px).
Sin cambios financieros, de visibilidad, datos, backend o shell compartido.
Build focal: un módulo / 138 conservados; bundle 298 y worker 232 sólo cachebusters.
No publicado. Evidencia: `audits/H-PRODUCT-EDITOR-POSITION-001.md`.

## 2026-09-26 — H-AFFILIATE-ACCESS-REPAIR-001 — producción PASS

Admin › Afiliados › Acceso: diagnóstico en lenguaje claro y reparación (pasar cuenta,
separar cuenta, quitar bloqueo), lista «Problemas de acceso» y aviso al editar correo.
Trigger libera la ficha que queda única tras corregir un duplicado. Migración aditiva
20260926000100 + recovery; permisos affiliates.read/write. Punto de restauración:
tag restore/pre-affiliate-access-repair-20260926. BD en ROLLBACK 41/41 y 44/44,
dry-run PASS, Chrome 8/8, regresión Afiliados PASS, 132/134 chunks intactos.
Publicado por OWNER: migración aplicada, fdd23cc, bundle 293 / worker 227;
Actions 36261058669 SUCCESS, bundle público idéntico. Evidencia: `audits/H-AFFILIATE-ACCESS-REPAIR-001.md`.

## 2026-09-25 — H-LOAN-RESULT-RESPONSIVE-001 — producción PASS

Tarjeta de simulación mantiene dos columnas superiores y cuatro datos inferiores;
pagos singular/plural, tasa derecha, ajuste de texto al ancho y ocultación sólo de .00.
Se conserva gradiente/radio/sombra/odómetro y valores financieros del servidor.
72 combinaciones Chrome y tres estados PASS; pruebas focales/flujo y build PASS.
Sin cambios backend, fórmulas o datos. Publicado por OWNER: 9f5cd07, bundle 292 /
worker 226, Actions 36196418543 SUCCESS. Paridad pública y Chrome focal PASS.
Evidencia: `audits/H-LOAN-RESULT-RESPONSIVE-001.md`.

## 2026-09-25 — H-LOAN-AMOUNT-TERM-UI-002 — producción PASS

Retirados deslizador y etiqueta Mínimo por instrucción OWNER. Monto/lápiz,
máximo, límites y plazos intactos. Build focal y tres checks PASS, incluido Chrome
aislado con edición/clamp y responsive. Sin cambios backend/legacy.
Publicado por OWNER: 29753c9, bundle 291 / worker 225; Actions 36192441028 SUCCESS.
Paridad de archivos y Chrome focal en sutiapp.com PASS; sin escrituras productivas.
Evidencia: `audits/H-LOAN-AMOUNT-TERM-UI-002.md`.

## 2026-09-25 — H-LOAN-AMOUNT-TERM-UI-001 — producción PASS

Suti Préstamo: Caja Chica/Caja de Ahorro/Sutiexpress muestran sólo 6/12 pagos;
se retiran montos rápidos y el monto/barra adoptan el diseño de Invertir.
Cotizaciones, límites, autoridades, backend y legacy intactos. Build focal de un
módulo; pruebas estáticas y Chrome aislado PASS (390/430/768px).
Commit 1377148 publicado por autorización OWNER: bundle 290 / worker 224.
Actions 36186712405 SUCCESS; HTML/bundle/SW con paridad SHA256 en sutiapp.com.
Chrome focal sobre el bundle publicado PASS; sin escrituras de datos productivos.
Evidencia y revisión: `audits/H-LOAN-AMOUNT-TERM-UI-001.md`.

## 2026-09-25 — H-REQUEST-PUSH-ACTIVATION-FIX-001 — producción PASS

Recuperación segura del transporte vigente, detección de rotación, estados claros,
invitación en Inicio con pausa de 24 h y respeto de baja explícita. Worker confirma
deduplicación después de mostrar y permite reintento tras fallo. Preservados permisos,
privacidad de cuenta/impersonación, autoridades y popup de aprobación existente.
PASS: 14 lifecycle + 9 security, popup móvil/21 combinaciones responsive, build Pages y
regresión global local con assets/PDF reales. Bundle 289 / worker 223; 132 chunks
ajenos intactos. Sin migración ni cambios de negocio. Implementación 1fc746b y
evidencia eb7e619 publicados tras autorización explícita del propietario.
Actions 36163387481 SUCCESS; sutiapp.com/Pages con paridad de HTML, bundle y SW.
Regresión global del v289 publicado PASS: imágenes, documentos, PDF real, Admin,
visor, refresh y sin SW. Aviso inicial móvil y pausa al reabrir verificados live.
Bloqueo de publicación anterior resuelto. Android nocturno físico no probado.
Detalle: `audits/H-REQUEST-PUSH-ACTIVATION-FIX-001.md`.

## 2026-09-25 — H-REQUEST-PUSH-ACTIVATION-AUDIT-001 — auditoría PASS

Auditada activación/persistencia/invitación: no hay invitación al inicio; pérdida
de transporte/vínculo sin recuperación, retorno de impersonación listo para activar,
estado desactualizado por visibilitychange, destino renovado sin conciliación y
fallo de showNotification consumido por deduplicación. Sección: NEEDS_FIX.
Reutilizadas 7 pruebas agrupadas lifecycle y 6 security; 5 reproducciones adicionales
en TEMP. Auth/Push/SW locales iguales a producción. SELECT agregado: 58 suscripciones,
37 no revocadas, 21 revocadas (14 con HTTP 410); cron 1,440 ejecuciones exitosas/24h.
Sin causa diaria única demostrada; sin cambios runtime/backend, mensajes ni datos QA.
Informe: `audits/H-REQUEST-PUSH-ACTIVATION-AUDIT-001.md`.

## 2026-09-25 — corrección móvil de H-REQUEST-APPROVED-CELEBRATION-POPUP-001

Reproducida carrera de renovación de contexto: acuse exitoso pero popup descartado.
El aviso distingue actor/afiliado/impersonación de la generación de token; mantiene
la intención visual durante refresh del mismo propietario y la elimina al cambiar
identidad. Sin cambios en Auth global, backend, push, datos históricos ni workflow.
PASS: antes 0/después 1 popup, aislamiento de otro actor, suite desktop/móvil táctil,
21 combinaciones de pantalla/texto, build Pages y 133 chunks ajenos intactos.
La causa histórica en el Android del propietario no puede afirmarse desde logs.
Bundle 288 / worker 222. Evidencia y alcance en la auditoría de la misma H.
Publicado `11d9eaf`, Pages `36103458469` SUCCESS; hashes productivos y suite móvil
del bundle descargado PASS. Causa física del incidente y visualización push no verificadas.

## 2026-09-25 — H-REQUEST-APPROVED-CELEBRATION-POPUP-001

Popup de autorización adaptado al HTML aprobado: modal centrado, cabecera guinda,
check/ring, contenido escalonado y dos chorros de confeti con limpieza. Conserva
evento/acuse atómico y datos de solicitud; cola individual y seguimiento exacto.
Sin backend, schema, writers, finanzas, routing ni cambios visuales a Historial.
PASS: navegador aislado, 21 combinaciones viewport/texto, reduced motion, acuses,
foco, regreso de seguimiento, build Pages y 133 chunks ajenos idénticos.
Versiones: bundle 287, worker 221 (sólo referencias de caché). QA permanente nuevo: 0.
Publicación y evidencia: `audits/H-REQUEST-APPROVED-CELEBRATION-POPUP-001.md`.
Publicado: `f2f7aee`, Pages `36101596506` SUCCESS. Hashes productivos, startup,
reload y regresión aislada del bundle descargado PASS. PRODUCTION / CLOSED.

## 2026-09-24 — H-AFFILIATES-OPTIONAL-REASON-001 — PASS publicado

Motivo opcional en los seis formularios de Afiliados, incluidas ambas acciones de
archivo y carga documental. Backend 20260924000400 aplicado: siete RPC/cinco CHECKs,
cero datos de negocio alterados y permisos intactos. PostgreSQL aislado (14 grupos),
navegador (10 grupos, cinco tamaños), build focal (133 módulos preservados) y
regresión global local/Pages PASS. Una prueba estática antigua de Finanzas falla
también en HEAD; no se atribuye a esta H. Registry sin cambio de topología; STALE
conocido, validación dirigida contra catálogo real. Estado de publicación y cierre:
[auditoría](audits/H-AFFILIATES-OPTIONAL-REASON-001.md). Commit funcional df36704;
Pages run 36083304947 SUCCESS; bundle v286/SW v220; hash publicado coincide con el
build probado. Regresión global sobre esa publicación PASS; revisión final APPROVED.

## 2026-09-24 — H-SCREEN-PERMISSION-COVERAGE-001 — PASS de auditoría y herramientas

Lectura de producción: 37/37 módulos del menú en catálogo de 39; 21 rutas de afiliados,
9 pantallas Sindicato y 9 vistas empresariales clasificadas. Identificados cuatro módulos
omitidos por visibilidad asistida, capacidades compartidas (Convenios/Empresas), edición
estructural de lectura y ausencia de permisos por vista en portal empresarial.
Build Pages exige registro/clasificación; declara una pantalla una vez y prepara SQL/recovery
automáticamente, sin conceder acceso a usuarios. 20 pruebas PostgreSQL aisladas PASS,
incluidos registro futuro, asignación, revocación, principal protegida y límites recovery.
Build de 25 archivos PASS; cero escrituras productivas, cambios runtime o publicación.
No se declara aislamiento universal por subpantalla. [Auditoría](audits/H-SCREEN-PERMISSION-COVERAGE-001.md).


## 2026-09-23 - H-LOAN-FUND-DISPLAY-ORDER-001 - PASS

Available loan cards now show Caja Chica then Caja de Ahorro; others retain order.
Display-only copy of the array; no selection, eligibility or financial changes.
Source/bundle browser and existing UI contract PASS; HTML/worker aligned to v283.
[Audit](audits/H-LOAN-FUND-DISPLAY-ORDER-001.md).


## 2026-09-23 - H-SAVINGS-APPROVED-START-ACCESS-001 - PASS

Applied 004/005: zero enrollment months accepts approved future-start accounts and,
by explicit owner extension, submitted/under-review JOIN requests. Latest rejected
or cancelled requests do not qualify. Other loan conditions remain intact.
Targeted live account now eligible with a matching available Savings fund; pending
JOIN access also verified. SQL/recovery/browser PASS; no business records changed.
[Audit](audits/H-SAVINGS-APPROVED-START-ACCESS-001.md).


## 2026-09-23 - H-SAVINGS-ZERO-MONTH-ACCESS-001 - PASS

Applied 20260923000300: zero months from enrollment permits approved active savers
without a first receipt. Other bases/months and all financial controls preserved.
SQL/recovery/browser/Edge tests PASS; protected business hashes unchanged. Five
new savers qualify without receipt; 33 inactive remain denied.
[Audit](audits/H-SAVINGS-ZERO-MONTH-ACCESS-001.md).

## 2026-09-23 — H-LOAN-ADVANCE-INTEREST-001 — backend publicado

Corrección autorizada del interés simple de adelantos: capital × tasa × periodos
del calendario administrativo, una sola liquidación y captura histórica intacta.
Migración 20260923000200 aplicada y Edge v52 activo; V3 invalida sesiones anteriores.
Cotización real Edge/RPC: $10,000 + $3,600 + $90 = $13,690; 136 solicitudes intactas.
22 fondos configurados cubiertos; 67 condiciones del Excel coinciden. Otros 11
no figuran en el archivo y quedan pendientes de alcance/condiciones del propietario.
Sin cambios frontend ni Google. [Evidencia](audits/H-LOAN-ADVANCE-INTEREST-001.md).

## 2026-09-23 — H-ADMIN-LOGIN-HISTORY-001 — implementación y verificación

Pantalla Admin aditiva de accesos con teléfono confirmado/histórico diferenciados,
búsqueda, fechas Sonora y paginación; último acceso separado del historial nativo.
RPC y módulo instalados sin alterar afiliados ni asignaciones. PostgreSQL aislado
(131 cuentas), recuperación, pruebas de navegador con fixtures y build local con
backend real PASS. Endpoint anónimo y rol real no-administrador denegados;
administrador consulta 318 cuentas. Sin PII en evidencia, sin Google/finanzas/Storage.
El propietario activó auditoría Postgres en Dashboard; captura de nuevo acceso real
y matriz de permisos PASS. Publicado v280 (7e90334), pantalla productiva verificada.
Evidencia y estado de cierre en
[auditoría](audits/H-ADMIN-LOGIN-HISTORY-001.md).

## 2026-09-22 — H-SAVINGS-SEP15-READONLY-AUDIT-001 — auditoría de lectura

Producción confirma 290 aportaciones del 15/09/2026 por $229,041.39, todas abonadas;
290/290 proyecciones contienen el movimiento y sus saldos coinciden con el ledger.
La RPC administrativa devuelve esos registros al seleccionar el 15; la fecha de hoy,
predeterminada en conciliación, devuelve cero. Resumen del periodo: CONFIRMED, 100%.
Sin escrituras financieras ni cambios de aplicación. No se reprodujo la sesión de
la encargada. [Evidencia y límites](audits/H-SAVINGS-SEP15-READONLY-AUDIT-001.md).

## 2026-09-22 — H-LOAN-ADVANCE-ADMIN-FEE-001 — backend publicado

Separa una liquidación final de los periodos administrativos para adelantos
fechados desde 2026. Fecha base = solicitud confirmada, según OWNER; calendario
15/30/28 o 05 mensual. Captura inmutable y validación de cambio de día; aprobación
conserva los importes originales. Publicación autorizada: migración 20260922000300
aplicada y financial-legacy v51 activo; recovery exacto disponible. Sin cambios de
datos de negocio ni modificación Google. [Evidencia y límites](audits/H-LOAN-ADVANCE-ADMIN-FEE-001.md).


## 2026-09-22 - H-SAVINGS-SUMMARY-VISIBILITY-001 - PASS / production

Restored original Admin Savings summary above primary tabs, including monthly
entries/exits. Same KPIs and backend figures; no duplicate or financial changes.
Source/bundle focal regression PASS. Published 6a7ea74 / v279, Pages 35750930921 SUCCESS; public artifact hash matches. [Audit](audits/H-SAVINGS-SUMMARY-VISIBILITY-001.md).

## 2026-09-22 — H-PROGRAM-PRODUCT-FINANCING-001 — published

Owner requested surgical per-item interest overrides (including union/category),
Caja Chica inheritance and optional mandatory amount/percentage down payments.
Added the focal editor section and server resolver/atomic comparison; retained
existing math, fees, eligibility, maximum, calendar, images and request workflow.
Google row builder already consumes the sealed financial result and is unchanged.

36 isolated PostgreSQL/actual-Edge cases and mobile/desktop browser checks PASS.
Global asset regression PASS on local candidate and existing Pages, including
legitimate PDF, galleries, refresh and with/without worker. No production business
writes. Migration/recovery and same-transaction data-preservation apply tool ready;
all 127 unrelated bundle modules preserved. ADR-113 / INV-239–242 document the focal
owner exception. Owner then authorized production: "Si hazlo y publicalo".

Migration 20260922000200 applied; Edge v50 ACTIVE with JWT verification. Protected
data preserved, zero configured overrides, admin options and live permission denials
PASS. Actual product simulation inherits 3% and equals the ordinary Caja quote.
Only ephemeral sessions created; no confirmed request or Google write. Frontend
v278/cache v216 published by commit 7663c97, workflow 35743144898 SUCCESS; remote
bundle/HTML/worker hashes match exactly. Earlier approval boundary resolved by owner.
Final result PASS / architect APPROVED. New Pages global regression PASS, including
legitimate PDF, images, galleries, refresh and worker v216 versus no worker. Zero
browser errors or business-data mutations. New live acceptance receipts committed.
Full result, tests, recovery and architect review:
[H-PROGRAM-PRODUCT-FINANCING-001](audits/H-PROGRAM-PRODUCT-FINANCING-001.md).

## 2026-09-22 — H-SAVINGS-LOAN-ELIGIBILITY-001 — production PASS

Owner explicitly requested publication. Applied only 20260922000100 with bounded transaction and private exact function backup; financial-legacy v49 ACTIVE; Pages 44fd10a published (run 35706486877 SUCCESS). Real gateway permissions/filter, served bundle equality, mobile administrative panel and complete live image regression PASS. No business writes/tests, history changes or invented initial policy. Finance must configure months/date basis. Evidence: docs/qa/H-SAVINGS-LOAN-ELIGIBILITY-001.json productionRelease and corresponding audit.


## 2026-09-22 - H-AUTH-QUIET-REVALIDATION-001 - PASS / production

Owner-reported "returns to Inicio". Root cause 3: every token rotation (≈hourly and
on resume) re-resolved the whole identity and ANY failure published `error`, which
unmounted App ("No pudimos conectar"); it stayed there after the network returned and
Retry restarted on Inicio. Now only event-driven re-validation (TOKEN_REFRESHED /
SIGNED_IN / USER_UPDATED) of the SAME mounted identity keeps the app mounted for 3
spaced retries (2 s / 6 s / 15 s); a persistent failure still fails closed. Explicit
resolutions (login, refreshContext for impersonation start/stop/expiry) never retry
and never join a quiet in-flight resolution. Authoritative rejections (mismatch,
unlinked, archived, ineligible) apply at once. Bundle: 1 spliced chunk
(`affiliate-auth.js`), v275. H-005 PASS with 5 new cases (fail on the previous code;
stale `get_current_company_access` mock repaired so the suite runs to the end);
session regression PASS; cross-user guard behavioral checks PASS, stops at its
pre-existing version pins. Chrome E2E with a real token refresh and identity RPC
down: before → `error` screen that persists after recovery; after → stays in Admin,
authenticated throughout, rotated token applied. Global image regression PASS on
local build (allowed origin localhost:8080, with this and the previous H) and on Pages.
Published 4a5a4f8 + a63bdc8 / v275; Pages run 35695932056 SUCCESS; public HTML and
bundle match the commit byte-for-byte; token-refresh and admin-refresh Chrome E2E on
production PASS; global image regression on Pages after deploy PASS (0 mutations).

## 2026-09-22 - H-APP-UPDATE-NO-FORCED-RELOAD-001 - PASS / production

Owner-reported "returns to Inicio". Root cause 2: every service-worker takeover
(`controllerchange`) reloaded the page. On the first open after a deploy the page
was already current, so the app booted twice; with the app open it dropped the route
(Admin → Inicio) and any half-filled form (forms keep no drafts). Now the page never
reloads itself: it compares its loaded `bundle.js?v=` with the published HTML and,
only if stale, shows "Hay una versión nueva" (Actualizar / Más tarde). Actualizar
reloads and resumes the same tab (one-shot sessionStorage, navigation only; hash
routes keep precedence). `sw.js` untouched (its `?v=209` URL no longer tracks
CACHE v213, so staleness uses the bundle version). Bundle: 1 spliced chunk
(`app.jsx`), v274. Chrome E2E with a real worker and simulated deploys: before →
reload to `home`, first open loads twice, other tab reloads; after → stays in Admin
with notice, Actualizar resumes Admin on the new version, first open loads once
without notice, stale tab shows notice. Focal tests unchanged (admin refresh PASS,
H-005 PASS, gate stops at its pre-existing `v=200` pin).

## 2026-09-21 - H-ADMIN-REFRESH-RESILIENCE-001 - PASS / production

Owner-reported: Admin randomly returned to Inicio. Root cause: one failed
`get_admin_refresh_context` read (network, timeout, token resume) published phase
`error`, the shell treated it as a revocation and forced `home`; admin catalogs were
also cleared and fully re-read. Now a failed read keeps the same identity's last
authorized context and sets `refreshErrorCode` (visible toast in Admin); a denied
response, logout or identity change still clears; bootstrap failure still fails closed.
Revalidation 30 s → 3 min plus focus/visibility/Admin entry; revocation remains
backend-enforced (RPC/RLS, session termination). Bundle: 2 spliced chunks
(`admin-repository.js`, `app.jsx`), v273. `test-admin-refresh.js` PASS (18 cases;
contract case updated, stale mocks repaired: `neq`, `list_paid_company_ids`,
`marketplace` placement). Gate test passes through the changed assertion and stops
at its pre-existing `v=200` cachebuster pin (same on HEAD). Chrome E2E with aborted
refresh: before → `home`/`error`; after → `admin`/`authorized` + toast, clears on recovery.
Published 1e2e721 / v273; Pages run 35692907766 SUCCESS; public bundle SHA-256
`e433dac6…` matches the commit; same Chrome E2E on production PASS, no page errors.

## 2026-09-21 - H-SAVINGS-JOIN-STATUS-VISUAL-001 - PASS / production

Approved/applied affiliate JOIN requests reuse the existing pending card with their
actual status, amount, dates and schedule. One focal UI branch; no financial or
backend changes. Source/bundle JOIN matrix and current dependent flows PASS.
Published 1456b61 / v272; Pages run 35690507644 SUCCESS, public bundle hash verified.
[Audit](audits/H-SAVINGS-JOIN-STATUS-VISUAL-001.md).

## 2026-09-21 — H-SAVINGS-ADMIN-UX-REDESIGN-001 — PASS / production

Admin Ahorro reorganized into Ahorradores / Pendientes / Programa. New JOIN requests
are visible on entry; inbox links to the same exact-Folio dossier/request form.
Existing collective tools and exceptional controls remain available. Two UI modules,
127 unrelated bundle chunks unchanged; no financial/backend/permission changes.
Focal isolated tests and authenticated read-only local/production checks PASS.
Published 3a1dc59 / v271, deployment 35689436398 successful; public bundle hash
matches the reviewed build. Seven pending JOIN requests, none modified. No permanent QA files
added or productive QA data. [Audit and complete map](audits/H-SAVINGS-ADMIN-UX-REDESIGN-001.md).


## 2026-09-21 — H-REQUEST-GOOGLE-OAUTH-REPAIR-20260921 — PASS / production

Supersedes the intermediate BLOCKED entry below. Existing receiver v17 now supplies
the fixed authenticated READ-ONLY HISTORIAL P V2 projection; Savings Edge v8 verified
HTTP 200/PASS twice, 14,927 rows and 44 overdue loans, equal to independent connector
reads. Financial evaluator/index, writers, rules, identity and JWT unchanged.
All ten original request jobs synced; business/payload hashes unchanged. Caja Chica
SR-2026-000316 remains Google row 2441. No new OAuth client/file/user action needed.
Receiver credentials use GOOGLE_REQUEST_SYNC_OAUTH_*; no runtime Edge depends on
obsolete shared reader names. Scoped tests, source readback, anonymous 401 and
architect review APPROVED. No financial test operation or frontend release.
[Evidence](qa/H-REQUEST-GOOGLE-OAUTH-REPAIR-20260921.md).

## 2026-09-21 — H-REQUEST-GOOGLE-OAUTH-REPAIR-20260921 — BLOCKED, requests recovered

All ten failing request deliveries recovered; Caja Chica SR-2026-000316 confirmed
at Historial de solicitudes!A2441. Business/payload hashes unchanged. Receiver OAuth
isolated from reader OAuth in financial-legacy v48 / request-delete v6, exact source
readback and anonymous 401 checks PASS. Initial shared-secret replacement regressed
Savings direct Sheets reads (SERVICE_DISABLED); this remains unresolved and was
explicitly reported to owner. Existing dedicated client JSON/consent is needed to
restore reader authorization. No overall PASS, no financial/data repair or frontend
publication. [Evidence](qa/H-REQUEST-GOOGLE-OAUTH-REPAIR-20260921.md).

## 2026-09-21 ? H-SAVINGS-P1-DATA-CERTIFICATION-CLOSURE-001 ? data PASS / production

All 328 historical balances certified and equal to owner-confirmed live Ahorro Q;
54 newly certified, 38 never-savers removed only from Savings with private recovery.
334 participants including native accounts: all identities resolved/certified. No
Google writes, duplicate financial movements, new yield periods or real-date drift.
Four focal migrations applied; isolated recovery/security and browser/build PASS.
Frontend v268/cache v211 awaits exact deployment readback after authorized push.

## 2026-09-21 ? H-SAVINGS-P1-DATA-CERTIFICATION-CLOSURE-001 ? backend/removal applied, release prepared

Date-based bank reconciliation list and private recovery for owner-authorized removal
of never-savers. Isolated SQL/recovery and focal browser/build PASS. Owner explicitly authorized both new migrations, the removal and frontend release.
Production migrations and 37 Savings-only removals applied/read back; Affiliates and
ledger unchanged. New frontend awaits exact deployment readback. No P0 changes, Google writes, permanent QA files or QA production data.
Aggregate evidence: [audit](audits/H-SAVINGS-P1-DATA-CERTIFICATION-CLOSURE-001.md).

## 2026-09-20 — H-SAVINGS-P0-WITHDRAWAL-SETTLEMENT-001 — preparado y validado localmente

Lector completo de HISTORIAL P V2, guard de entrega con comprobación backend fresca,
excepción de retiro vinculada a solicitud/snapshot y excepción individual/global de
permanencia por periodo. Capacidades separadas y eventos inmutables; fecha real de
ingreso intacta. UI con copy OWNER y confirmaciones. Reutiliza autoridades actuales.

OWNER rechazó expresamente DDL de prueba productivo y eligió entorno aislado. Se
reprodujeron contratos actuales mediante catálogos read-only, sin datos personales.
Forward/recovery, reglas financieras y seguridad PASS en PostgreSQL aislado; navegador
sin red PASS a 320/430/1440. Reutilizado un test browser; cero archivos QA permanentes
nuevos. Scripts/fixtures/resultados adicionales sólo en %TEMP%. Build focal; lectores
compartidos y módulos ajenos conservados. DDL/locks de DDL/escrituras/operaciones
financieras productivas: 0. Sin push ni deployment. Aplicación real requiere otra
autorización explícita y preflight/recovery. No se inicia otro pendiente de Ahorro.

Detalle, comandos, matriz, recuperación y límites:
[auditoría P0](audits/H-SAVINGS-P0-WITHDRAWAL-SETTLEMENT-001.md).

## 2026-09-17 — ADR-111 — Copy editorial de Suti Inversión administrable

Los 25 textos editoriales de `Mi Financiera → Invertir` (encabezado, «Cómo funciona»,
«Tu respaldo» y aviso legal) pasan de literales en código a `public.investment_screen_copy`,
editables desde Admin → Finanzas → **Suti Inversión**, justo debajo de Etapas y seguimiento.
La calculadora queda intacta por decisión expresa del propietario: tasa, montos, plazos,
fórmula, gráfica, pie, CTA —incluido el de WhatsApp— y **todas sus etiquetas** siguen fijas
en `screens-inversion.jsx`; la tabla no almacena ningún número que la simulación consuma.

Migración `20260917000300` **APPLIED / VERIFIED**: 25 filas sembradas con las cadenas exactas
vigentes, de modo que la pantalla publicada es idéntica al píxel. `authenticated` recibe
`select,update` y nunca `insert`/`delete`, así que el panel cambia valores pero no inventa ni
destruye llaves. Escritura con `workflow.write` —el permiso que ya usa Etapas y seguimiento—;
lectura pública; triggers de `updated_at` y auditoría activos; módulo `inversion` registrado
en `admin_section_definitions` con política `restrictive` de escritura.

Ensayo completo con ROLLBACK y aplicación en transacción `repeatable read` con snapshot
antes/después: `otherAuthoritiesChanged: 0`, digest de la semilla
`39c4edb0c68f40fc01f78c66b45d9e69` idéntico al del archivo revisado. Contra el camino real de
la app: lectura anónima por PostgREST 200 con las 25 filas; `PATCH` y `DELETE` anónimos 401;
bajo ROLLBACK un administrador con `workflow.write` actualiza 1 fila y un afiliado sin permiso
actualiza 0, con auditoría registrada. Esas pruebas no persistieron nada.
Evidencia: `docs/qa/evidence/investment-copy-admin-20260917/`.

Sin respaldo en código, `DATA`, mock ni `localStorage`: si la carga falla, la pantalla muestra
reintentar en lugar de inventar texto. El panel avisa de forma no bloqueante cuando un texto
nombra un porcentaje o monto distinto al que calcula la simulación.

**Numeración y base.** El candidato nació como `20260917000200`, número ya instalado por
`voting_vote_admin`; se renumeró a `20260917000300` y el módulo se registró con
`module_order` 36 porque producción ya tenía 35 módulos. El árbol de trabajo del propietario
estaba **102 commits detrás de `origin/main`**: este release se rearmó entero sobre
`origin/main` en un worktree limpio, reaplicando cada cambio sobre la versión vigente. De
haberse publicado la copia local se habrían perdido el CTA de WhatsApp de Suti Inversión y los
tokens `--text-*` de accesibilidad.

Archivos: `supabase/migrations/20260917000300_investment_screen_copy.sql`;
`app/investment-copy-repository.js`; `app/investment-copy-store.jsx`;
`app/screens-admin-inversion.jsx`; `app/screens-inversion.jsx`; `app/screens-admin.jsx`;
`app/admin-store.jsx`; `scripts/build-bundle.js`; `scripts/apply-investment-screen-copy.js`;
`scripts/test-investment-copy-admin.js`; `app/bundle.js`; `SutiApp.html`; `sw.js`;
`docs/DECISIONS.md`; `docs/SOURCE_OF_TRUTH.md`; `docs/MIGRATION_RULES.md`;
`docs/INVARIANTS.md`; `docs/AGENT_CHANGELOG.md`.

Build: el bundle publicado se conserva byte a byte y solo se sustituyen los 6 bloques de este
alcance (3 nuevos y 3 modificados); 122 de 128 quedan idénticos. Una recompilación completa
reformateaba además `screens-admin-fincat.jsx` y `screens-admin-program-products.jsx`, deriva
preexistente entre el bundle publicado y sus fuentes que este release **no** arrastra.
`node --check` PASS y prueba focal PASS. Bundle `v=inv-copy-admin-20260917-001`, SW
`sutiapp-v204`.

`docs/architecture/*` no se regenera aquí: en `origin/main` el registro ya estaba desfasado de
su propio árbol (65 nodos cambiados y 37 añadidos antes de tocar nada), y regenerarlo mezclaría
~100 archivos ajenos con este alcance. Queda pendiente como tarea propia.

## 2026-09-17 — Votaciones: texto de fecha en la tarjeta

A pedido del propietario la tarjeta de Votaciones en Inicio dice «Fecha el …» en lugar de «Cierra el …». Sólo cambia el trozo `screens-voting.jsx` del bundle (`voting-fecha-20260917-001`); el editor Admin conserva «Cierra el». Restauración: tag `restore/pre-fecha-votacion-20260917`.

## 2026-09-17 — H-SUTIAPP-CONVENIOS-ANUNCIOS-001

Anuncios de Convenios funcionales: imagen subida a Supabase, guardado como banners `marketplace`, segmentación por sindicato/categoría y color de acento persistidos, carrusel filtrado por perfil vía `list_public_banners` y RLS. Supabase `20260917000100` aplicado tras punto de restauración (tag + `ads_restore_private`). Bundle `anuncios-convenios-20260917-001` (6 trozos). Matriz SQL, navegador con escrituras interceptadas y regresión global PASS.

## 2026-09-17 — H-SUTIAPP-CREDENCIAL-PUNO-001

Credencial: marca superior derecha con el puño del propietario (recurso `credencial.card.mark`, 36 px) y reverso compacto sin cambiar el QR (176 px); la tarjeta baja 34 px en todos los tamaños de texto. Bundle `credencial-puno-20260917-001` (trozos assets-registry.jsx y screens-credencial.jsx), CSS v245 y nueva imagen publicada. Verificación real y regresión global PASS.

## 2026-09-17 — H-SUTIAPP-BRANDING-SEAL-PHASE-001

El Sello institucional vuelve a mostrarse en Inicio: `visual-content.js` ya no reinicia `brandingPhase` a error al terminar (ni borra la identidad visual si falla otro contenido). Defecto previo desde 3a1b5ff. Bundle `branding-seal-20260917-001`: trozos `visual-content.js` y `screens-voting.jsx` (comentario); 123 idénticos. Diferencial, app real y regresión global PASS.

## 2026-09-17 — H-SUTIAPP-VOTACIONES-LIVE-002 · Sello institucional

La marca de agua de «Votación en vivo» usa el Sello institucional administrado en Admin → Ícono e instalación (`SutiSeal` / `app_settings`), en blanco y baja opacidad, en lugar del círculo decorativo. Solo cambia el trozo `screens-voting.jsx` del bundle (`voting-live-20260917-002`). Punto de restauración: tag `restore/pre-sello-votacion-en-vivo-20260917`.

## 2026-09-16 — H-SUTIAPP-VOTACIONES-LIVE-002

Votación en vivo: una pregunta al aire controlada desde Admin, afiliado sin resultados y con avance N de M, total de votantes automático y pantalla gigante «Votación en vivo» con conteo en tiempo real. Supabase `20260916000200` aplicado tras punto de restauración (tag + `voting_restore_private`). Bundle: sólo trozos `voting-repository.js` y `screens-voting.jsx`; 123 trozos idénticos.

## 2026-09-16 — H-PROFILE-PHOTO-EDIT-001

Cambio de foto propia al pulsar el avatar de Mi Perfil, cámara a la derecha, validación/conversión JPEG, estados de carga/error e invalidación de caché. Supabase `20260916000100` aplicado: marcador único de foto vigente y RPC self-only auditada, con versiones/documentos anteriores conservados. Backend/recuperación en ROLLBACK, aislamiento Storage, browser focal, build y regresión global local (`localhost:8080`) / GitHub Pages PASS. Frontend aún no publicado; ninguna foto real fue sustituida por pruebas. Evidencia y revisión: `docs/qa/H-PROFILE-PHOTO-EDIT-001.md` y `docs/qa/evidence/profile-photo-edit-20260916/`. Trabajo ajeno preexistente conservado.


## 2026-09-11 ? H-CREDENTIAL-BANK-ISOLATION-001 ? RELEASE

Credencial usa la RPC self existente para mostrar s?lo cuentas del afiliado efectivo,
incluso para Admin. Key por UUID descarta estado/editor anterior. Dos l?neas; resto
del bundle intacto. Matriz RLS/RPC live y navegador focal PASS. Publicaci?n autorizada
a main; evidencia en docs/qa/H-CREDENTIAL-BANK-ISOLATION-001.md.

## 2026-09-11 - H-USER-TEXT-SIZE-SMALL-001 published

PASS: owner-authorized main integration and GitHub Pages deployment completed at
54ef4026bb6d8203ea55cb731d3d2279ffa03680. Live site: https://sutiapp.com/.
All 11 later main commits retained; only the preference module differs among 116
modules. Bundle v250 / CSS v244 / SW v196 served hashes match. Merged local tests,
72 captures, cache compatibility, backend contracts, production preference save /
refresh / rollback and global local + production image/PDF tests PASS. Original
test preference restored; no business, backend, permissions or Google changes.
Release evidence: docs/qa/evidence/text-size-small-20260911/release/. Physical iPhone
not claimed. Final follow-up records evidence only, with identical runtime files.

## 2026-09-11 — H-USER-TEXT-SIZE-SMALL-001

PASS for local implementation on `codex/user-text-size-small-001`, baseline
`2aa05b9`, checkout `C:/tmp/sutiapp-text-size-release`; not published or merged.
Added Pequeño (0.875) to the existing personal preference, preserving the three
previous sizes, 16px form text in Small and existing 48px touch targets. Large-only
layout selectors now explicitly match large/largest. Only the preference module
changed inside the regenerated bundle; shell/SW changes are version references.
No business repositories, routes, backend, permissions, financial calculations or
Google code changed. Unknown metadata remains visible, without automatic rewrite.

Build, remote readback/refresh/restoration, 12 rollback pairs, 168 fixture surfaces,
526 Chromium/WebKit navigation checks, 72 live-data captures, scale/baseline parity,
cache lifecycle and local/production global legitimate image/PDF regression PASS.
The initial local global failure was a test origin error (8081 denied by existing
CORS); the final unmodified regression passed on allowed origin 8080. No backend
adjustment or data rewrite. Physical iPhone testing is not claimed.
Evidence and recovery: `docs/qa/H-USER-TEXT-SIZE-SMALL-001.md` and
`docs/qa/evidence/text-size-small-20260911/`.


## 2026-09-09 — H-FINANCE-DETAIL-UI-001 — PUBLICADO / PASS

Detalle de Finanzas con foto privada y full_name, fondo solicitado, columnas independientes,
condiciones preservadas, documentos completos y estados legibles, footer adaptable.
Cinco bloques de lógica y 66 callbacks idénticos a 1795be0; un solo módulo cambia en bundle 244.
45 comprobaciones aisladas, cola y lecturas de tres solicitudes reales en siete tamaños PASS; cero writes.
Commit 779e331, Pages 34447427131 SUCCESS; SHA del bundle servido idéntico al build.
30 mediciones productivas con/sin service worker PASS, 42 apariciones de imágenes decodificadas
por ejecución, cero errores JavaScript y cero writes de negocio. Ver production-summary.json.
Cachebusters HTML/SW alineados sin cambiar lógica de SW. Fallos históricos de copy/versiones
identificados por comparación con la base; ver `docs/qa/H-FINANCE-DETAIL-UI-001.md`.

## 2026-09-09 — H-ADMIN-FINANCE-QUEUE-IDENTITY-001 — PUBLICADO / PASS

Commit 095cc1c en main; Pages 34442962106 SUCCESS. Bundle v243 publicado en sutiapp.com,
SHA-256 idéntico al release. Verificación productiva con 19 solicitudes, fotos, detalle,
móvil y refresh/reapertura PASS; cero writes. La evidencia local siguiente es histórica.

Admin Finanzas / Solicitudes muestra affiliates.full_name, fondo de la captura original
para préstamos y columna Foto entre Folio y Afiliado / programa. Lector focal compone
las RPC existentes y relaciona por ID; fotos usan el lector privado/coordinador existente
con demanda visible. Sin cambios de backend, permisos, Google ni writers. Build v239:
sólo pantalla Finanzas y nuevo lector cambian en el bundle. Prueba de 100 préstamos,
navegador en cuatro anchos y build local con 18 solicitudes reales PASS; cero writes,
anónimo denegado, foto real, modal y refresh/reapertura verificados. Prueba estática
histórica de workbench conserva un fallo de copy ya presente en baseline, documentado.
Evidencia: docs/qa/H-ADMIN-FINANCE-QUEUE-IDENTITY-001.md. No publicado.

## 2026-09-09 — H-BOTTOM-NAV-LABELS-001

Surgical BottomNav label presentation: largest uses Inic/Fina/Conv/Hist/Cred/Admi;
normal/large keep complete names while they fit. Owner explicitly approved the
narrow-width exception in Normal after measuring 50px tabs against 69px Credencial.
Full aria-label/title, centered uniform >=48px targets, original routes/icons and
font scale preserved. Focal Chromium/WebKit 60 combinations / 396 checks plus 15
full-app local cases, all six destinations and refresh PASS. Original popup,
preference authority, permissions, repositories and safe-area/viewport work remain
unchanged. Runtime `3ccd7cd` published; workflow `34437635730` SUCCESS. Production
15-case matrix, six tabs/refresh, exact hashes and full local/production global
regression PASS (test-only HTTP/1.1 flags; original assertions/timeouts preserved).
Final reviewer APPROVED; stop. Evidence:
[H-BOTTOM-NAV-LABELS-001](qa/H-BOTTOM-NAV-LABELS-001.md).

## 2026-09-09 — H-POPUP-DOTS-SINGLE-ROW-001 / C2

Owner-reported two-row pagination reproduced with seven images. Replaced separate
48px marker buttons with one accessible 48px-high discrete selector and a single
row of small markers. Direct touch/mouse selection, drag, keyboard, arrows and
autoplay verified in 90 Chromium/WebKit cases; real seven-image popup passes nine
local scenarios. Build PASS; 113/114 bundle modules identical, no authority,
backend, financial or navigation changes. Cancelled BottomNav branch excluded.
Published runtime `5812b13`, workflow `34434073700` SUCCESS. Nine production
scenarios and exact public hashes PASS. Final reviewer APPROVED; stop.
Publication evidence and final status are recorded in
[H-POPUP-DOTS-SINGLE-ROW-001](qa/H-POPUP-DOTS-SINGLE-ROW-001.md).

## 2026-09-09 — H-USER-TEXT-SIZE-ACCESSIBILITY-001 / C1

PASS. Corrección quirúrgica de los indicadores del popup señalados por el propietario:
puntos de 8px y activo guinda de 22×8px dentro de targets separados de 48px.
CSS exclusivamente focal; imágenes/copy/acciones y bundle idénticos. 36 escenarios
aislados y popup real de 7 imágenes en producción PASS. CSS240/SW187 publicados
por `202a5f2`, workflow `34426819378` SUCCESS y hashes confirmados. Reviewer APPROVED;
sin cambios backend, datos, autoridades o legacy. Evidencia en la H original y
archivos `popup-dots-c1*` de su carpeta. Detenerse.

## 2026-09-09 — H-USER-TEXT-SIZE-ACCESSIBILITY-001

PASS. Mi Perfil → Configuración incorpora Tamaño de texto Normal/Grande/Muy grande
(100/115/135%) con autoridad personal Supabase Auth, efecto inmediato, persistencia
entre sesiones y reversión visible ante error. Tokens centrales y reflow preservan
las pantallas Claude, sus campos/acciones y los importes; Sheet bancario permanece
visible después del scroll. Sin backend funcional, schema, reglas, cálculos ni datos
de negocio modificados. 99 escenarios reales +126 aislados en 320/390/430 px y los
tres tamaños; persistencia real y regresión global local/Pages con PDF legítimo PASS.
Publicado por `36e36ea`, workflow `34421713993` SUCCESS; bundle239/CSS239/SW186
verificados por hash. Architect reviewer APPROVED; siguiente acción: detenerse.
Evidencia: `docs/qa/H-USER-TEXT-SIZE-ACCESSIBILITY-001.md` y carpeta asociada.

## 2026-09-09 — H-AFFILIATES-EDIT-DOCUMENTS-001

Publicación autorizada expresamente. Afiliados conserva sus 27 campos, mantiene
motivo/Guardar fuera del área desplazable y explica validación/errores. Carga antes
de las tarjetas y reemplazo individual con tipo/afiliado fijados. Sin cambio backend,
Storage, Auth, SW ni datos. Pruebas focales, RPC con rollback y build local PASS.
Entrega aislada sobre origin/main 3958020; sólo cambia el chunk de Afiliados del
bundle publicado y su cachebuster 237→238. Evidencia de publicación en
docs/qa/H-AFFILIATES-EDIT-DOCUMENTS-001.md y carpeta de evidencia asociada.

## 2026-09-08 — H-WEB-PUSH-NOTIFICATION-BADGE-001 — PASS

Corrige el cuadro blanco Android con el puño transparente proporcionado por el propietario,
copiado sin alteración como icon-notification-badge.png. Badge separado del icon a color,
allowlist/precache actualizados, SW 181; bundle 233, negocio y backend intactos.
Build, máscara alpha/handler real local y producción, dedup/click, regresiones globales
local/Pages y hashes en ambos dominios PASS. Publicado e3fdf36, Pages 34307875429 SUCCESS.
No se afirma observación física de un aviso nuevo; ver QA y evidencia focal de esta H.

## 2026-09-08 — H-WEB-PUSH-REQUEST-EVENTS-001 — PASS

Infraestructura separada de la H UX publicada. Suscripciones self privadas, outbox post-commit,
VAPID/worker secretos backend, Edge request-push, cron, deduplicación y auditoría de intentos.
Opt-in en Notificaciones, revocación local/remota, límite de espera, handlers SW y enlace al historial.
SQL ROLLBACK y emisor/browser aislados PASS; migración aplicada y Edge desplegada.
Cuatro tipos entregados y descifrados por proveedor Mozilla real, con RPC self real, sin escribir
solicitudes/eventos de prueba productivos. Producción publicada en 5066344; regresión global
local/Pages PASS. Moto g82 físico: cuatro avisos recibidos para cinco envíos, apertura de historial
confirmada por propietario y revocación con endpoint/claves limpiados según readback backend.
Duplicados, entregas cruzadas y secretos frontend: 0 en pruebas. iPhone PENDING REAL DEVICE
según autorización expresa. Cierre con evidencia android-*.json y revisión arquitectónica.

## 2026-09-08 — H-ADMIN-REQUEST-BANK-REFERENCE-001

Solicitante muestra la cuenta seleccionada al enviar: banco, titular, tarjeta/CLABE capturados.
Lectura histórica privada por el RPC existente y permisos existentes; sin fallback a la cuenta vigente.
Migración/recovery 20260908000500 verificados; 51 detalles en la prueba final conservan sus campos,
23 capturas disponibles, 23 sin captura y 5 sin selección. Denegaciones backend y hashes de datos PASS.
Build de 110 módulos: sólo cambia screens-admin-finanzas.jsx; callbacks/shared sources idénticos.
27 casos browser focales y lectura autenticada local/productiva de cuatro tipos PASS; cinco tamaños sin overflow.
Publicado a1d9fc12 mediante Pages 34280145252 SUCCESS; HTML/bundle/SW productivos idénticos al candidato.
Evidencia: docs/qa/H-ADMIN-REQUEST-BANK-REFERENCE-001.md y evidence/admin-request-bank-reference-20260908.

## 2026-09-08 — H-ADMIN-REQUEST-DELETE-001

Botón Eliminar solicitud en el footer existente, con confirmación por folio y permiso backend.
Elimina la solicitud y sus relaciones propias después de confirmar el retiro de Google A:AG;
preserva expediente, imágenes compartidas, otras solicitudes y AH+. Auditoría/respaldo privado
con actor real; guards y marca técnica impiden mutaciones concurrentes o recreación por reintento.
Migración 20260908000400, GAS16 y Edge request-delete v1 instalados sin borrar solicitudes reales.
SQL/recovery, 5 casos GAS, 8 Edge, 25 browser, 9 bridge y validación local con datos reales PASS.
Callbacks existentes, Auth, Storage y viewers compartidos sin cambios. ADR-108 / INV-218/219.
Evidencia y estado de publicación: docs/qa/H-ADMIN-REQUEST-DELETE-001.md.

Cierre: Pages 34277616430 y validacion publica PASS, con 70 imagenes decodificadas y cero errores.
La revision detecto y reprodujo una inversion de locks; 20260908000401 la corrige solo en el nuevo
guard de borrado. Matriz/recovery y concurrencia posterior PASS, cero escrituras de negocio.

## 2026-09-08 — H-REQUESTS-GOOGLE-REFERENCE-RECONCILIATION-001

Aplicación autorizada después del reinicio separado de Supabase. Migración 20260908000300 y GAS15
activos con OID/grants/deployment previos. Tres localizadores corregidos y nueve filas QA ausentes
señaladas como error de transporte, sin borrar ni recrear información. Treinta celdas técnicas K/L/O/P
modificadas; Historial de solicitudes y AH+ intactos. Trece registros de negocio comparados sin cambios,
salvo dos legacy_reference autorizados. Reintento real SR-2026-000121 PASS: misma revisión, lease libre,
sin duplicados ni cambio de Iniciado. Backup, dry-run SQL/recovery, receiver/bridge y readback PASS.
Sin frontend/Edge, estados/workflow, documentos, cálculos, permisos existentes ni suites globales.
La tabla privada de procedencia conserva 3 RELOCATED y 9 TARGET_MISSING. ADR-107, INV-216/217.
Evidencia: docs/qa/H-REQUESTS-GOOGLE-REFERENCE-RECONCILIATION-001.md.

## 2026-09-08 — H-REQUESTS-GOOGLE-REGISTER-FORMAT-001

Corrección owner-authorized de presentación Google: A folio SR, J fecha nativa dd/MM/yyyy,
aprobación Y Aprobado. Transporte UUID/ISO/hash y estados internos inmutables. Tres filas existentes
verificadas contra todos los campos capturados: 2317/2318/2319; se conservan PENDIENTE/Iniciado.
J2:J2319 recibe sólo formato, salvo tres conversiones ISO→fecha. Registry M agrega folio, sin cambiar
referencias ni datos Supabase. No existían celdas Y=APROBADO al corregir; nuevas entregas usan Aprobado.
Pruebas focales y readback en docs/qa/evidence/register-format-20260908. GAS14 y Edge41 verificados;
baseline Edge40 extraído y comparado con las tres fuentes anteriores: iguales pese al número mayor.
Sin frontend, migraciones, AH+, suites globales ni cambios de cálculos/estados/permisos.
Limitación preexistente: filas movidas/borradas invalidan referencias inmutables de la cola; no se
recrearon las nueve filas QA ausentes ni se repararon referencias fuera del alcance de formato.

## 2026-09-08 — H-REQUESTS-WORKFLOW-HISTORY-GOOGLE-SYNC-001

- Corrige la autorización del préstamo usando la identidad de criterio capturada, los documentos de la
  solicitud y el writer financiero existente. Conserva snapshots, tasas, cálculos y permisos.
- Persiste la etapa exacta y respeta su mapeo de estado, incluido el flujo v16; Historial/Seguimiento releen
  la proyección Supabase por Realtime y descartan datos de otra sesión. El depósito no se completa por aprobar.
- El receptor Google existente registra UUID en A y PENDIENTE en Y; actualizaciones posteriores sólo en Y,
  APROBADO/Rechazado, con cola durable, reintentos e idempotencia. A:AG únicamente; AH en adelante excluidas.
- Configuración OAuth y clave compartida reconciliadas por canales administrativos privados; no hay secretos
  en frontend, evidencia ni repositorio. Nueve solicitudes QA reales conservadas; sin pagos ni borrado histórico.
- Pruebas focales de SQL, bridge, acciones, seguimiento, seguridad y modal con documentos reales; sin suites
  globales. [Resultado, publicación y evidencia](qa/H-REQUESTS-WORKFLOW-HISTORY-GOOGLE-SYNC-001.md).

## 2026-09-08 — H-FINANCE-REQUESTS-DETAIL-MODAL-UX-001

- Admin / Finanzas / Solicitudes abre el detalle en un modal amplio con encabezado y acciones visibles,
  contenido central desplazable, X/Escape, foco contenido y restaurado, y navegación anterior/siguiente.
- Conserva todo el contenido, comentarios y callbacks existentes; comparación exacta de lógica y documento,
  nueve acciones contrastadas contra la versión publicada en fixtures aislados. Sin cambios backend ni datos.
- Build de 109 módulos con una sola sección alterada; validación focal adaptable y lectura real de cuatro tipos
  de solicitud. Sin suites globales. [Resultado y evidencia](qa/H-FINANCE-REQUESTS-DETAIL-MODAL-UX-001.md).

## 2026-09-08 — H-ADMIN-REQUEST-IMAGES-001

- Corrige miniaturas intermitentes en Admin / Solicitudes: identidad documental estable, confirmación de
  descarga, concurrencia tres, reintento acotado y autorización fresca al ampliar. No cambia datos,
  repositorios compartidos, reglas financieras, Auth/RLS ni diseño de las secciones.
- Chrome aislado reproduce 1→4 firmas con el código anterior y 1→1 con el cambio; recuperación/error,
  selección, logout, permisos, vencimiento y móvil pasan. Build local con backend real: 55 imágenes
  decodificadas en cuatro tipos de solicitud, cero errores. Regresión global local PASS con PDF legítimo.
- Publicación y cierre productivo se registran en [resultado/evidencia](qa/H-ADMIN-REQUEST-IMAGES-001.md).

## 2026-09-07 — H-AUTH-ENTRY-001

- Publicada corrección del acceso que abría definición de contraseña por metadata histórica; recuperación limitada al contexto local, eventos repetidos del mismo token sin lecturas duplicadas y salida al login sin cambiar password.
- Release 843c4ea, bundle 220 y worker versionado 167 publicados con Actions success y hashes públicos verificados. Seis suites, regresión global local/Pages y ciclo móvil real de WebKit/iPhone y Chromium/Pixel PASS; caché antigua se actualiza sin borrado manual.
- Credencial QA autorizada restablecida al secreto privado existente, misma identidad/permisos. Sin datos de negocio modificados ni trabajo previo de Ahorro incorporado. Revisión APPROVED; limitación: navegadores móviles emulados, no teléfono físico del propietario. [Entrega y evidencia final](qa/evidence/auth-entry-20260907/DELIVERY.md).
- [Auditoría](audits/H-AUTH-ENTRY-001.md) y [resultado/evidencia](qa/evidence/auth-entry-20260907/RESULT.md).

## 2026-09-04 — H-AFFILIATES-CSV-AUTH-LINK-REPAIR-001

- El CSV owner exacto de 947 filas se usó como mapa `email único → numero_control único`; se revisaron 84 vínculos Auth al lock, se detectaron 15 cruces, se movieron 11 UUID determinísticos y 8 casos ambiguos/no mapeables quedaron intactos.
- El lote `8ebd3cd8-1f57-5054-953d-c2a7fe12af66` guardó snapshot de 21 afiliados y una auditoría por movimiento. No cambió `auth.users`, correos históricos, nombres, controles, perfiles, filas ambiguas ni legacy.
- Los resolvedores admiten cada movimiento sólo con evidencia activa exacta de UUID, correo Auth confirmado, afiliado y control. Los 84 vínculos pasaron read-back; 76 corresponden al CSV y quedan 0 cruces determinísticos. `cosaf@hotmail.com → 1536 → PRECIADO RAMIREZ XOCHITL NOHEMI` pasó y 224761 quedó sin ese UUID.
- El repository cliente conserva el enlace exacto por UUID y respeta la certificación fail-closed del backend sin volver a imponer el email histórico; `v=5` y app-shell `v151` expulsan la copia anterior. El cierre rotó sólo la contraseña QA `H005_TEST` y sincronizó su secreto local ignorado: login `ACTIVE`, mismo afiliado/UUID/email/asignación y 84 vínculos intactos. La única ejecución posterior de la regresión terminó por `NODE_HEAP_OOM` antes de emitir superficies; clasificada `OUT_OF_SCOPE / PREEXISTING`, sin retry. Evidencia: `docs/qa/H-AFFILIATES-CSV-AUTH-LINK-REPAIR-001-EVIDENCE.md`; ADR-104; INV-210.

## 2026-09-04 — H-AFFILIATES-EXPORT-EMAILS-001

- Admin → Afiliados → `Exportar Excel` proyecta ahora dos columnas independientes: `Correo histórico` desde `public.affiliates.historical_email_raw` y `Correo de acceso` desde el usuario Auth exactamente vinculado por `auth_user_id`.
- El UUID sólo se usa dentro de Edge y no aparece en el archivo ni en la auditoría; ausencia de cuenta deja la celda de acceso vacía y un vínculo Auth irresoluble falla cerrado. No se empareja por nombre/email ni se modifica identidad.
- La Edge `data-exports` versión 11 quedó publicada. La validación productiva abrió en memoria el XLSX de 954 filas y pasó casos reales de correos iguales, distintos y sin Auth, con hashes de afiliados/Auth intactos y una sola fila esperada de auditoría de exportación.
- No se modificó pantalla, repository, bundle, schema, RLS, Storage, Google o finanzas; no se ejecutaron suites globales. Evidencia: `docs/qa/H-AFFILIATES-EXPORT-EMAILS-001-EVIDENCE.md`; INV-209.

## 2026-09-04 — H-AFFILIATES-CSV-UPDATE-APPLY-001

- Se procesó el CSV exacto de 947 filas por `numero_control` únicamente: 1 email seguro actualizado, 8 `NEEDS_AUTH_SYNC`, 145 ambiguos omitidos, 7 `CSV_ONLY`, 786 sin cambio y 10 extras preservados, incluidos 7 fixtures QA.
- El lote productivo `9975324a-2fcc-510f-94d7-3b47e4f47977` guardó snapshot de las 121 diferencias resueltas antes del único write y dejó recovery service-only protegido contra cambios posteriores.
- Los 79 vínculos Auth conservaron el mismo `auth_user_id → affiliate_id`; el resolver efectivo pasó antes/después y `AUTH_IDENTITY_MISMATCH_CREATED=0`. No hubo altas, merges, cambios de control, cambios Auth ni interacción Google/finanzas.
- Dry-run forward/apply/recovery en rollback, prueba focal estática, read-back productivo, RLS y artefacto local de 947 resultados pasaron. Evidencia: `docs/qa/H-AFFILIATES-CSV-UPDATE-APPLY-001-EVIDENCE.md`; ADR-103; INV-208.

## 2026-09-04 — H-CRITICAL-CROSS-USER-IDENTITY-MISMATCH-001

- Se demostró un fallo de cardinalidad: el claim podía elegir una fila elegible dentro de un correo duplicado y la resolución efectiva confiaba en un vínculo previo sin revalidar email confirmado/unicidad.
- Producción quedó fail-closed en `auth.uid() → affiliates.auth_user_id → affiliate efectivo`; cualquier discrepancia o ambigüedad devuelve `NULL`, cierra sesión y muestra error de identidad. Impersonación ADR-098 se conserva como única excepción auditada.
- Auditoría antes/después: 71 Auth, 67 vínculos, 7 grupos duplicados, 0 vínculos incorrectos, 0 múltiples, 0 ambiguos ya vinculados y 0 impersonaciones activas. No se corrigió, fusionó, borró ni reasignó ninguna fila.
- Forward/recovery, matriz A–G, RLS de perfil/foto/documentos/solicitudes/ahorro, impersonación, build y tests locales pasaron. La credencial QA productiva `H005_TEST` estaba inválida; no se alteró para forzar el E2E.
- Evidencia: `docs/qa/H-CRITICAL-CROSS-USER-IDENTITY-MISMATCH-001-EVIDENCE.md`; ADR-102; INV-207.

## 2026-09-03 — H-FINANCE-REQUESTS-FLOW-UX-CORRECTION-001

- Admin → Finanzas → Solicitudes consume ahora el workflow inmutable real de cada solicitud, comunica actual/completadas/pendientes/siguiente/responsable y usa acciones explícitas con confirmación y read-back.
- Supabase mantiene status, tracking y auditoría en una transición atómica e idempotente; préstamo/producto conservan sus writers certificados. La asignación futura distingue préstamo por programa de cotización por tipo sin alterar snapshots históricos.
- Imágenes y PDF se autorizan automáticamente al abrir; otros documentos muestran nombre y acción. Los objetos siguen privados y las URLs firmadas sólo viven en memoria.
- El alcance fue focal: préstamo, membresía, cotización y beneficio; sin Marketplace, service worker, suite global, reglas financieras ni Google legacy.
- Migración, recovery en rollback, matriz transaccional, build y Chrome productivo pasaron; Pages desplegó `c5e0647` y las 58 filas documentales visibles cargaron sin preparación manual. Revisión arquitectónica: `APPROVED`.
- Por orden posterior del propietario, el resultado funcional `c5e0647922a8fdd9e34bf0c09cfa670dc41f2527` queda `PROTECTED / CLOSED CONTRACT` mediante ADR-100, contrato canónico, INV-202–206 y regression guard focal. No se modificó runtime ni producción.

## 2026-09-03 — H-ADMIN-VISIBILITY-ACCESS-GATE-001

- Admin se muestra únicamente cuando el contexto protegido devuelve una asignación activa o al menos una responsabilidad efectiva de sección; cualquier ausencia, error o revocación falla cerrado.
- Navegación inferior, acceso interno y URL directa quedan denegados para usuarios normales. Los responsables conservan sólo sus secciones autorizadas y el Panel existente no fue rediseñado.
- `get_admin_access_context`, `has_admin_permission`, `has_section_action`, RPC/RLS y las autoridades de ADR-098 permanecen como única barrera real; no hubo schema, datos, hardcodes, `localStorage`, mocks ni fallbacks.
- Pruebas estáticas, live, Chrome local/producción, build y Pages pasaron. La suite global fue `NOT APPLICABLE` por alcance focal y orden owner.
- `sutiapp-architect-reviewer` emitió `APPROVED`; no existe continuación autorizada en la cola y la H se detiene.

```text
H-ADMIN-VISIBILITY-ACCESS-GATE-001 RESULT
Status: PASS
Files changed: repository/contexto Admin; shell/navegación; bundle/cache; pruebas focales; evidencia
Source-of-truth verdict: PASS — autoridades protegidas de ADR-098 sin duplicación
Invariant verdict: PASS — INV-189–198 y hashes de migraciones preservados
Build: PASS — bundle reproducible de 100 fuentes; Pages workflow 33741942899 success
Tests: PASS — gate focal; contrato protegido; 38 contratos; live A–H; Chrome local/producción
Security: PASS — RPC/RLS backend; normal y anónimo denegados; cero secretos frontend
Legacy impact: NO INTERACTION
Unexpected files changed: 0 de esta H; 3 Registry preexistentes preservados y excluidos
Known limitations: revalidación de revocación en foco/intento de acceso y cada 30 s en inactividad visible; test no focal productization conserva expectativa histórica 16/19
Evidence: docs/qa/H-ADMIN-VISIBILITY-ACCESS-GATE-001-EVIDENCE.md; commit 00f2824; Actions 33741942899
```

## 2026-09-03 — H-UNION-INSTITUTIONAL-DOCUMENTS-STORAGE-001

- Se reconciliaron en vivo y read-only las pestañas `Normas y Reglamentos` y `Descargas2` de `SutiApp Final`: 8 filas fuente, 7 PDFs únicos ya evacuados correctamente.
- Supabase quedó como única dependencia runtime. Las URL legacy de las 8 filas se anularon; `asset_sources` conserva procedencia privada y la UI abre el PDF antes que la portada.
- El duplicado exacto `Descargas2!15/17` comparte asset: la fila 15 quedó despublicada sin borrado y la fila 17 vigente. Producción muestra 2 normas + 5 formatos sin duplicados.
- Static, forward/recovery, apply, hashes live, Chrome local, build Pages, workflow `33737697667` y Chrome producción pasaron. No se ejecutaron suites globales por alcance y orden owner.
- `sutiapp-architect-reviewer` emitió `APPROVED`; `WORK_QUEUE_HISTORY.md` no existe y la cola Phase 7 no autoriza continuación, por lo que no se inicia otra H.

```text
H-UNION-INSTITUTIONAL-DOCUMENTS-STORAGE-001 RESULT
Status: PASS
Files changed: pantalla documental focal; bundle/cache; migration/recovery; pruebas focales; contratos/evidencia
Source-of-truth verdict: PASS — institutional_documents → app_assets → documents; Google sólo procedencia privada
Invariant verdict: PASS — 8 filas trazables; 7 documentos únicos visibles; 2 normas + 5 formatos; UI abre PDF
Build: PASS — bundle de 100 fuentes; Pages artifact de 16 archivos; deploy workflow PASS
Tests: PASS — static; forward/recovery; apply; live 7 hashes; Chrome local y producción
Security: PASS — asset_sources no público; sin grants/RLS/policies nuevos; cero secretos frontend
Legacy impact: READ ONLY no financiero — 2 rangos Google; 0 escrituras; Apps Script/finanzas sin interacción
Unexpected files changed: 0 de esta H; 3 Registry preexistentes preservados y excluidos
Known limitations: la fila histórica Descargas2!15 permanece despublicada porque duplica byte a byte la fila 17
Evidence: docs/qa/H-UNION-INSTITUTIONAL-DOCUMENTS-STORAGE-001-EVIDENCE.md; Actions 33737697667
```

## 2026-09-02 — H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-PROTECTION-001

- El acceso administrativo, las 11 responsabilidades `ENFORCED` y la impersonación aprobados en `b8c1f6c0057dabded90804ffadd5bd012fb41a1a` quedaron `PROTECTED / CLOSED CONTRACT` mediante ADR-098, contrato canónico e invariantes INV-189–198.
- Las autoridades de ADR-097 y las migraciones `20260903000120`–`20260903000122` permanecen sin cambio; un guard focal fija sus hashes y bloquea duplicación o pérdida de cobertura.
- El arnés live reconoce la denegación fail-closed del recovery después de actividad legítima. La matriz A–H ejecutó con rollback y cero escrituras persistentes; Chrome real preservó desktop/móvil y denegaciones.
- No se modificaron UI, runtime, RLS/RPC, permisos, datos productivos, Supabase productivo ni legacy. Suites globales no ejecutadas.

```text
H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-PROTECTION-001 RESULT
Status: PASS
Files changed: gobierno/contrato/evidencia; metadata y Registry derivados; guard y ajuste focal del arnés live
Source-of-truth verdict: PASS — autoridades únicas de ADR-097 preservadas
Invariant verdict: PASS — INV-189–198 registrados y guardados
Build: NOT APPLICABLE — no cambió runtime ni artefacto
Tests: PASS — guard estático; matriz A–H; Chrome real; Registry
Security: PASS — sin cambio de grants/RLS/RPC; normales y anónimo denegados
Legacy impact: NO INTERACTION
Unexpected files changed: 0
Known limitations: el contrato puede cambiar sólo mediante una futura H explícita con el gate documentado
Evidence: docs/qa/H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-PROTECTION-001-EVIDENCE.md
```

## 2026-09-02 — H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-001

- Se añadieron tres superficies focales al Panel: Administradores con alta total por email Auth confirmado, Permisos por pantalla desde las 11 definiciones backend `ENFORCED` y Tomar control por permiso explícito.
- `admin_assignments` conserva UUID, rol, asignador, fecha y revocación; revocar no sobrescribe la metadata de asignación y la asignación principal inicial queda protegida. No se creó un sistema paralelo de roles.
- Impersonación exige `affiliates.impersonate`, motivo y `session_id` Auth; revocar permiso/asignación cierra y audita la sesión. El banner identifica al afiliado contexto y ofrece salida explícita.
- Menú móvil, sidebar y vista interna filtran acceso; RPC/RLS siguen siendo barrera real. Forward/recovery y matriz A–H pasaron en transacción; migración aplicada y reconciliada; Chrome real verificó desktop/móvil y denegación de usuario normal.
- Google, Apps Script, Ahorro, Préstamos, tasas, saldos, amortización y fórmulas: `NO INTERACTION`.

```text
H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-001 RESULT
Status: PASS
Files changed: autorización/identidad Admin; UI focal; migration/recovery; bundle/cache; tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — roles/asignaciones, secciones e impersonation_sessions permanecen autoridades únicas
Invariant verdict: PASS — actor/contexto separados, permiso explícito, TTL, no anidamiento y principal protegido
Build: PASS — bundle reproducible desde 100 fuentes; node --check PASS
Tests: PASS — 38 contratos; forward/recovery; matriz A–H; apply reconciliation; Chrome desktop/móvil
Security: PASS — RPC/RLS backend, sesión Auth ligada, anon y usuario normal denegados
Legacy impact: NO INTERACTION / Google 0 / Apps Script 0 / lógica financiera 0
Unexpected files changed: 0
Known limitations: favoritos Marketplace y writers financieros fuera de contrato no se adaptaron
Evidence: docs/qa/H-ADMIN-ACCESS-IMPERSONATION-GLOBAL-PERMISSIONS-001-EVIDENCE.md
```

## 2026-09-02 - H-REQUEST-SUBMISSION-CRITICAL-REMEDIATION-001 / H-REQUEST-SUBMISSION-PERMANENT-GUARD-001

- Se demostró que ADR-092 aceptaba Card-only/CLABE-only al guardar, mientras el writer final todavía exigía ambos. El incidente `FC8763BA` llegó a `request_writer` y PostgreSQL devolvió `DEPOSIT_ACCOUNT_UNAVAILABLE`; no creó fila parcial.
- La migración productiva alineó únicamente writer/snapshot, sin DML de negocio. Edge v33 clasifica el error y un probe público sin PII bloquea incompatibilidades antes del deploy; Pages comprueba repository/success/backend después.
- E2E real local y Pages pasaron con solicitud, folio `SR-2026-000079`, success, 42 confetti, doble clic/retry/refresh idempotentes, error 409 controlado, self-only y cleanup exacto. Membership y productos usan writers distintos.

```text
H-REQUEST-SUBMISSION-CRITICAL-REMEDIATION-001 RESULT
Status: PASS
Files changed: migración/recovery focal; clasificación Edge; guards/tests focales; workflow; gobierno/Registry/evidencia
Source-of-truth verdict: PASS — program_requests/affiliate_bank_accounts/snapshots permanecen autoridades únicas
Invariant verdict: PASS — contrato Banco+(Tarjeta OR CLABE), atomicidad, self-only e idempotencia
Build: PASS — sintaxis, artefacto Pages y contrato publicado
Tests: PASS — E2E local/producción, error real, doble clic, retry, refresh, guard pre/post deploy
Security: PASS — writer service-only; RLS/actor efectivo; CI sólo publishable key; sin detalle SQL
Legacy impact: NOT APPLICABLE — Google reads/writes 0; fórmulas, triggers, saldos y Apps Script intactos
Unexpected files changed: 0
Known limitations: el E2E transaccional usa runner release local porque Actions no almacena credenciales QA ni token privilegiado
Evidence: docs/qa/H-REQUEST-SUBMISSION-CRITICAL-REMEDIATION-001-EVIDENCE.md
```

## 2026-09-02 - H-SAVINGS-USER-UI-LIVE-READONLY-001

- Finanzas → Ahorrar abre `#/savings`, Back vuelve a Finanzas y refresh conserva la vista. La pantalla adopta el contrato visual owner —tarjeta granate de saldo, resumen histórico y detalle por año— sin copiar sus datos simulados; Q `NULL` se muestra honestamente como “No reportado en Q”.
- `get_self_savings_live_readonly()` proyecta sólo evidencia SHADOW certificada del afiliado efectivo: identidad/plan, Q, AA:DO, retiros/cambios, DP:DW y beneficiarios. Anónimo, cross-user y parámetro objetivo quedaron denegados; 17 tablas y filas permanecieron intactas.
- Chrome live pasó cuenta activa y sin ahorro en 390/430/768/1366, ruta/back/refresh, cuatro acciones deshabilitadas y cero fixtures/writes. La regresión global pasó local y GitHub Pages con assets, foto, documentos, PDF, galerías, fullscreen, refresh y service worker; Google runtime reads/writes 0.

```text
H-SAVINGS-USER-UI-LIVE-READONLY-001 RESULT
Status: PASS
Files changed: Savings UI/routing/repository; RPC/recovery/tests; bundle/cache; gobierno/Registry/evidencia
Source-of-truth verdict: PASS — Google autoritativo; Supabase SHADOW_MIRROR read-only; HTML sólo visual
Invariant verdict: PASS — INV-174..185
Build: PASS — bundle/sintaxis
Tests: PASS — backend live; Chrome responsive; global image local/Pages
Security: PASS — self-only; anon/cross-user/target denegados; secretos browser 0
Legacy impact: READ ONLY — Google reads runtime 0 / writes 0 / Apps Script 0
Unexpected files changed: 0 atribuibles a esta H; cambios previos preservados
Known limitations: Q no reportado en cuenta activa; acciones backend 0; sin cutover/ledger/yield credit
Evidence: docs/audits/H-SAVINGS-USER-UI-LIVE-READONLY-001.md
```

## 2026-09-02 - H-SAVINGS-LEDGER-RECONCILIATION-DRY-RUN-001

- Dos capturas `GET` del batch SHADOW certificado produjeron el mismo SHA `E378B0F41C0D4C20D2EF88E5A69B94A4A5291B97461A66716DCA8C3981335C49`; las 17 tablas conservaron exactamente sus conteos y Google no fue consultado.
- La reconstrucción privada por Folio produjo 343 `EXACT_MATCH`, 0 `ROUNDING_MATCH`, 20 `MISMATCH` y 0 insuficientes: 4,049 aportaciones candidatas corroboradas, 226 retiros, 393 rendimientos y 419 segmentos de plan. Los 20 casos y sus montos permanecen sólo en `tmp/`; 0 fueron corregidos o causalmente cerrados.
- No existe evidencia `HIGH`: 0 `CERTIFIABLE_NOW`, 343 `PENDING_REVIEW`, 20 `BLOCKED`. Transacciones, yield credits, Google/Supabase writes y cutover: `0/NO`; Supabase sigue SHADOW y Google legacy permanece autoritativo.

```text
H-SAVINGS-LEDGER-RECONCILIATION-DRY-RUN-001 RESULT
Status: PASS
Files changed: capturador/reconciliador/test read-only; auditoría/changelog; PII sólo en tmp ignorado
Source-of-truth verdict: PASS - Google productivo; Supabase/evidencia local sólo SHADOW derivado
Invariant verdict: PASS - Q/reportes/candidatos no promovidos; historia sin reescritura
Build: NOT APPLICABLE - frontend intacto
Tests: PASS - doble captura estable; determinismo, totales, hashes, 20 desajustes y zero-write guards
Security: PASS - backend GET-only; secretos/PII no versionados; RLS/tablas intactas
Legacy impact: NO GOOGLE ACCESS / writes 0 / Apps Script change 0
Unexpected files changed: 0 atribuibles a esta H fuera de alcance
Known limitations: 0 HIGH; 20 casos sin resolución causal; Reporte Ahorro no confirmado como ledger
Evidence: docs/audits/H-SAVINGS-LEDGER-RECONCILIATION-DRY-RUN-001.md
```

## 2026-09-02 - H-SAVINGS-RAW-SHADOW-IMPORT-001

- Se aplicó en producción el único batch RAW SHADOW `9b20b0cc-456b-4ad7-8058-c8ebe551dc31`, ligado al baseline SHA `3552A321C0864460A9B202AB0783750166935078C604BFF88DD90B9D9D9275B1`: 363 participantes `PENDING_REVIEW`, 42,229 evidencias y un evento de auditoría.
- Identidad: 356 resueltos, 5 ambiguos y 2 huérfanos; el Folio TEST conserva 101 evidencias y no crea participante. AA:DO 33,852; DP:DW 1,092; Reporte Ahorro 4,049/317 Folios; Reporte RH 320/320.
- Preflight/postflight, RLS forzada, conteos, hashes, duplicados y reaplicación idempotente `ALREADY_APPLIED/writes=0`: `PASS`. Ledger, enrollments, plans, requests, yield credits, acciones, Google writes y cutover: `0/NO`. Recovery exacta preparada y no ejecutada.

```text
H-SAVINGS-RAW-SHADOW-IMPORT-001 RESULT
Status: PASS
Files changed: builder/importers/verifier/test/recovery; auditoría y documentos de autoridad
Source-of-truth verdict: PASS - Google productivo; Supabase sólo historia SHADOW
Invariant verdict: PASS - Q/evidencia sin promoción; ledger/yields/actions/cutover en cero
Build: NOT APPLICABLE - frontend intacto
Tests: PASS - determinismo, preflight, apply, postflight, idempotencia
Security: PASS - service_role local; RLS forzada; navegador sin DML; PII no versionada
Legacy impact: Google READ ONLY / writes 0
Unexpected files changed: 0 atribuibles a esta H fuera de alcance
Known limitations: participantes PENDING_REVIEW; sin saldo canónico ni operación activa
Evidence: docs/audits/H-SAVINGS-RAW-SHADOW-IMPORT-001.md
```

## 2026-09-02 - H-SAVINGS-CURRENT-SOURCE-CERTIFIED-BASELINE-001

- Dos capturas `READ ONLY` de las nueve hojas de Ahorro produjeron el mismo hash financiero `AF10C2D8FC591E430AA70EE9BBBD8BFF9DC1236FF298CEBF93D76874FD3821D6`: 364 Folios, 33,852 valores AA:DO, 1,092 registros DP:DW y 5,465 filas operativas.
- El alcance forense celda-por-celda se redujo por orden del propietario. El baseline conserva valores, procedencia `FORMULA/MANUAL/EMPTY` y hashes, pero cero textos de formula; se eliminaron 29,349,106 bytes de intermedios y quedaron 6,938,309 bytes privados ignorados. Dos lecturas dirigidas confirmaron equivalencia visible de Folio `364/364`.
- Supabase antes/despues mantuvo 947 identidades con el mismo hash y seleccion exclusivamente de `public.affiliates.id/numero_control`. Se corrigio y retiro antes del cierre una lectura intermedia mas amplia que la autorizacion; no hubo mutacion externa. Google/Supabase writes, importacion, reapply, cutover, commit y push: 0/NO.

```text
H-SAVINGS-CURRENT-SOURCE-CERTIFIED-BASELINE-001 RESULT
Status: PASS
Files changed: scripts read-only; Registry derivado; auditoria/changelog; manifest PII solo en tmp ignorado
Source-of-truth verdict: PASS - Google continua autoritativo; manifest es evidencia derivada
Invariant verdict: PASS - sin autoridad duplicada, fallback o mutacion historica
Build: NOT APPLICABLE - frontend/runtime intactos
Tests: PASS - captura 2/2 identica, manifest/PII/zero-write guards
Security: PASS - PII privada; secretos persistidos 0
Legacy impact: READ ONLY - formulas/triggers/Apps Script sin cambios
Unexpected files changed: 0 por esta H fuera del alcance declarado
Known limitations: excepciones de identidad/fecha/PROCESS preservadas; Conciliacion sin filas actuales; no autoriza import/cutover
Evidence: docs/audits/H-SAVINGS-CURRENT-SOURCE-CERTIFIED-BASELINE-001.md
```

## 2026-09-02 — H-SAVINGS-SHADOW-IMPORT-CERTIFIED-DRY-RUN-001

- La lectura acotada real de nueve hojas de `SutiApp Final` produjo el fingerprint `49D6AF5E14329677D8AD32842BE2756746D8859EC75AFC914726AB6843BDFFED`. El source cambió desde la auditoría: 364 Folios encontrados, 363 importables, 356 resueltos, 5 ambiguos, 2 huérfanos y un Folio TEST inválido.
- El manifest conserva 4,049 aportaciones, 226 retiros y 395 rendimientos como candidatos/evidencia; autoriza 0 ledger, 0 planes, 0 solicitudes y 0 créditos. La conciliación aritmética actual es 343 MATCH / 20 MISMATCH; el set previo de 21 no estaba retenido y no se asumió continuidad.
- Dos builds y dos dry-runs produjeron bytes, conteos y hashes idénticos. El guard `ready_for_apply=false` rechazó `--apply`; Supabase confirmó 0 tablas `savings_*` y RPC ausente. Suite estática 83/83; Google/Supabase/Storage/Auth/commit/push writes 0.

```text
H-SAVINGS-SHADOW-IMPORT-CERTIFIED-DRY-RUN-001 RESULT
Status: PASS — dry-run certificado; importación productiva no autorizada
Files changed: builder/importer/tests; auditoría/changelog; Registry derivado; manifest sensible sólo en tmp ignorado
Source-of-truth verdict: PASS READ ONLY — Google productivo; manifest derivado
Invariant verdict: PASS — INV-174..182; Q/candidatos no se promovieron a ledger
Build: NOT APPLICABLE — frontend intacto; node --check PASS
Tests: PASS — dry-run 2/2, idempotencia, apply guard, foundation y static 83/83
Security: PASS — secretos/PII pública 0; GET/SELECT-only
Legacy impact: READ ONLY — Google writes 0; fórmulas/triggers sin cambios
Unexpected files changed: 0 por esta H fuera del alcance actualizado
Known limitations: source cambió; balance/aportación UNRESOLVED; ready_for_apply=false
Evidence: docs/audits/H-SAVINGS-SHADOW-IMPORT-CERTIFIED-DRY-RUN-001.md
```

## 2026-09-02 — H-SAVINGS-SHADOW-FOUNDATION-USER-UI-AND-ADMIN-001

- Finanzas → Ahorrar abre la pantalla Ahorro completa con jerarquía Claude Design preservada, balance por capital/rendimiento/disponible/retenido, detalle anual, inscripción, calendario, movimientos, acciones backend, solicitudes y beneficiarios. Administración incorpora 17 secciones operativas y 10 KPI sobre la misma fundación.
- La migración prepara 17 tablas `savings_*`, ledger/evidencia append-only, calendario JUB/Proceso, solicitudes/retenciones/aprobaciones, revisión de cambio de proceso, RLS/RPC y seis permisos mínimos. Google Ahorro continúa productivo; Supabase queda SHADOW, importación real 0 y rendimiento productivo deshabilitado.
- Forward, funcional y recovery pasaron contra Supabase dentro de `ROLLBACK`; 82/82 pruebas estáticas, Chrome responsive self/Admin, Registry FRESH y regresión global de imágenes local/Pages cerraron PASS sin mutaciones productivas.

```text
H-SAVINGS-SHADOW-FOUNDATION-USER-UI-AND-ADMIN-001 RESULT
Status: PASS — preparado, no aplicado a producción
Files changed: Savings UI/repository/store/Admin; SQL/recovery/importador; bundle/cache; tests; gobierno/Registry/evidencia
Source-of-truth verdict: PASS — Google productivo; Supabase SHADOW; no fallback
Invariant verdict: PASS — INV-174..182
Build: PASS — 99 fuentes; 7927349EC241A850592CB68C49B1803A022FFFCD64821315AD449B732FA797EF
Tests: PASS — 82/82 static; SQL dry-run; Chrome; imágenes local/Pages
Security: PASS preparado — RLS/RPC/grants/aislamiento; service_role fuera del bundle
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script 0 / fórmulas 0
Unexpected files changed: 0 por esta H; cambios preexistentes preservados y detallados en la auditoría
Known limitations: apply/import/cutover pendientes; rendimiento y regla JUB automática requieren decisión owner
Evidence: docs/audits/H-SAVINGS-SHADOW-FOUNDATION-USER-UI-AND-ADMIN-001.md
```

## 2026-09-01 — H-AUTH-LOGIN-REGRESSION-ROOT-CAUSE-AND-GUARD-001

- Forense Git identificó `dfa9d9016531f2175c78a15b26e2e6925a0135cc`, `app/affiliate-repository.js:73` y el RPC obligatorio `get_current_affiliate_access_state` como causa exacta. La H de Archivo debía bloquear autoservicio archivado en la identidad compartida, pero Pages desplegó el consumidor mientras la migración seguía preparada/no aplicada.
- Se agregó un gate predeploy que exige los cuatro RPC Auth y denegación anónima, más pruebas que cargan el repository real y fallan ante schema ausente o exposición accidental. La UI conserva diseño/copy y ahora muestra también el fallo de red ocurrido durante submit con reintento visible.
- Chrome contra el build corregido y, después, contra GitHub Pages productivo pasó login válido, inválido, indisponibilidad controlada, refresh, sesión, logout y 390/430/1280 sin errores de página ni escrituras de negocio. Workflow `33584782213` desplegó `053d49a8ba57436b51c094ea6c1b01e789858a20`; su gate Auth, build y deploy finalizaron `success`.

```text
H-AUTH-LOGIN-REGRESSION-ROOT-CAUSE-AND-GUARD-001 RESULT
Status: PASS
Files changed: Auth state/UI, bundle/cache, deploy gate, tests and governance/evidence
Source-of-truth verdict: PASS — Supabase Auth + public.affiliates; no fallback
Invariant verdict: PASS — backend compatibility is now a predeploy condition
Build: PASS — GitHub Pages workflow 33584782213 on 053d49a8
Tests: PASS — 80/80 static, real repository, production backend and public Pages matrix
Security: PASS — four RPCs present, anon denied, public-key-only gate
Legacy impact: NO INTERACTION
Unexpected files changed: 0
Known limitations: none for requested Login/Auth matrix
Evidence: docs/qa/H-AUTH-LOGIN-REGRESSION-ROOT-CAUSE-AND-GUARD-001-EVIDENCE.md
```

## 2026-09-01 — H-GLOBAL-IMAGE-REGRESSION-ROOT-CAUSE-001

- Navegador real sobre build local y GitHub Pages confirmó cero superficies rotas: 147/147 `app_assets`, 248/248 imágenes de programas, perfil, Admin Afiliados, documentos privados imagen/PDF, Membership, Préstamo, Marketplace, fullscreen, galería, refresh y perfil fresco sin service worker quedaron `PASS`.
- El bisect lógico `0d06e8c → dfa9d901 → 8281317 → 053d49a8` demostró que los repositories/resolvers/viewer visuales no cambiaron. `dfa9d901` añadió archivo de identidad y proyección Admin sin modificar firma, TTL, `document-access`, Storage ni RLS; no existe commit causante demostrable.
- No se tocaron datos, URLs, assets, documentos, buckets, ownership ni policies. Se agregó la matriz protegida, `INV-173` y su guard estático obligatorio.

```text
H-GLOBAL-IMAGE-REGRESSION-ROOT-CAUSE-001 RESULT
Status: PASS
Files changed: matriz browser; guard estático; AGENTS/invariante; evidencia/changelog
Source-of-truth verdict: PASS — cada familia conservó su autoridad; no se creó fallback ni copia
Invariant verdict: PASS — INV-173 agrega protección sin cambiar contratos runtime
Build: PENDING FINAL VERIFICATION
Tests: PASS — matriz real local + GitHub Pages; static guard focal
Security: PASS — signed URLs/RLS/document-access; cero secretos, URLs crudas o PII en salida
Legacy impact: READ ONLY / Google 0 / Apps Script 0 / financial logic 0
Unexpected files changed: 0
Known limitations: el síntoma histórico no contiene telemetría suficiente para atribuir un evento transitorio a un commit
Evidence: docs/qa/H-GLOBAL-IMAGE-REGRESSION-ROOT-CAUSE-001-EVIDENCE.md
```

## 2026-09-01 — H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001 productivo

- Con autorización explícita se aplicó `20260901000200_admin_affiliate_archive_and_digital_file.sql` en Supabase productivo. Se conservaron 947 afiliados, 3,434 documentos, 15 solicitudes y 5 eventos; quedaron 0 archivados y 0 escrituras de prueba persistentes.
- Forward, RLS/permisos, archivo/restauración, `ARCHIVED_MATCH`, bloqueo de impersonación y recovery completo pasaron con las matrices funcionales dentro de `ROLLBACK`. No se ejecutó recovery real.
- GitHub Pages run `33578359153` desplegó `dfa9d9016531f2175c78a15b26e2e6925a0135cc`; Chrome productivo confirmó `phase=authenticated`, `errorCode=null` y cero errores de página. El error de acceso causado por la RPC aún no aplicada quedó resuelto.
- Google, Apps Script, ahorro, cálculos financieros, Marketplace y Panel Empresarial: cero interacción. No se archivó una persona real ni se reemplazó un documento legítimo sólo para probar.

```text
H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001 RESULT
Status: PASS
Files changed: estado normativo/evidencia y runners de verificación; schema productivo por migración autorizada
Source-of-truth verdict: PASS — public.affiliates permanece autoridad única
Invariant verdict: PASS — mismo ID/control/Auth/historia; archivo lógico reversible y bloqueo backend
Build: PASS vigente — bundle desplegado desde dfa9d901
Tests: PASS — apply, matriz live, recovery dry-run y login GitHub Pages productivo
Security: PASS — RLS/grants/RPC; anónimo y cross-user denegados; secretos expuestos 0
Legacy impact: NO INTERACTION — Google read/write 0; Apps Script 0
Unexpected files changed: 0
Known limitations: E2E persistente con archivo/restauración real y reemplazo documental legítimo diferido hasta contar con insumos autorizados
Evidence: docs/qa/H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001-EVIDENCE.md
```

## 2026-09-03 — H-AUTH-PASSWORD-RECOVERY-STATE-LOCK-001

- Recovery permanece como estado dominante ante `INITIAL_SESSION`, `SIGNED_IN`, `TOKEN_REFRESHED`, `USER_UPDATED`, resoluciones en vuelo y eventos encolados; sólo se libera tras `updateUser` y logout exitosos.
- La certificación local y en `sutiapp.com` usó sesiones recovery reales generadas por Admin API, consumió cero correos y restauró/verificó la contraseña H005 original.
- Login normal, Pages, cache `sutiapp-v148` y regresión global completa quedaron `PASS`; no cambiaron Supabase schema/RLS, SMTP, afiliados, Admin, Google, finanzas ni UI visual.

```text
H-AUTH-PASSWORD-RECOVERY-STATE-LOCK-001 RESULT
Status: PASS
Files changed: Auth frontend; bundle/cache; tests sin SMTP; evidencia
Source-of-truth verdict: PASS — Supabase Auth único
Invariant verdict: PASS — recovery bloqueante; identidad y login preservados
Build: PASS — workflow 33792834799
Tests: PASS focal/live/global; SMTP 0
Security: PASS — secretos frontend 0; credencial QA restaurada
Legacy impact: NOT APPLICABLE
Unexpected files changed: 0 de la H
Known limitations: preview privado rechaza localhost por diseño; Pages autorizado PASS
Evidence: docs/qa/H-AUTH-PASSWORD-RECOVERY-STATE-LOCK-001-EVIDENCE.md
```

## 2026-09-02 — H-SAVINGS-BALANCE-CARD-VISUAL-001

- La card superior de Ahorrar muestra únicamente Saldo actual y el monto, centrados y con importe responsivo mayor; el detalle anual conserva Ahorro/Rendimiento.
- Fuente, bundle, cache-buster y pruebas focales fueron actualizados sin tocar repositorio, RPC, datos, Google ni cálculos.
- Build, autoridad read-only, Chrome local en cuatro viewports y matriz global de GitHub Pages pasaron. El cierre queda bloqueado porque la matriz global local repite `DOCUMENT_PREVIEW_UNAVAILABLE` en una frontera documental ajena al cambio.

```text
H-SAVINGS-BALANCE-CARD-VISUAL-001 RESULT
Status: BLOCKED
Files changed: pantalla Ahorro; bundle/cache; pruebas; evidencia
Source-of-truth verdict: PASS — saldo Q y get_self_savings_live_readonly intactos
Invariant verdict: PASS focal; INV-173 global local bloqueado
Build: PASS — 99 fuentes
Tests: PASS focal y GitHub Pages; FAIL matriz global local por DOCUMENT_PREVIEW_UNAVAILABLE
Security: NOT APPLICABLE al cambio; controles self/cross-user PASS
Legacy impact: NO INTERACTION / Google read 0 / write 0 / cálculos 0
Unexpected files changed: 0
Known limitations: no se debilitó ni amplió la frontera documental para forzar el gate
Evidence: docs/qa/H-SAVINGS-BALANCE-CARD-VISUAL-001-EVIDENCE.md
```

Revisión arquitectónica independiente: `BLOCKED`. La implementación visual, autoridad y pruebas focales son correctas, pero INV-173 impide cerrar `PASS` mientras la matriz global del build local repita `DOCUMENT_PREVIEW_UNAVAILABLE`; GitHub Pages permanece `PASS`. No requiere decisión del propietario ni autoriza relajar seguridad documental.

## 2026-09-01 — H-SAVINGS-LEGACY-SYSTEM-FORENSIC-AUDIT-001

- La auditoría forense read-only cubrió las nueve hojas live de Ahorro, fórmulas, identidad agregada contra `public.affiliates`, el Apps Script ligado identificable y evidencia Drive de Glide/PDF/backups. Google, Supabase, Glide y Make tuvieron cero escrituras; no se ejecutaron triggers ni conciliaciones.
- `Saldo (HOY)` deriva de proyección esperada + ajuste manual - retiros, no de un ledger confirmado. Se detectaron 21/363 diferencias contra `Reporte Ahorro`, cinco Folios ambiguos frente a afiliados, un Folio huérfano, calendario JUB incompatible y 87 cambios con riesgo retroactivo.
- Glide, Make y triggers instalables no pudieron inventariarse por completo. La recomendación objetivo es migrar autoridad transaccional a Supabase sólo después de resolver identidad, saldo, reglas y equivalencia; implementar ahora queda bloqueado.
- Revisión arquitectónica independiente: `OWNER_DECISION_REQUIRED` (estado constitucional `DECISION REQUIRED`). El informe forense es suficiente y no requiere corrección; cualquier migración requiere resolver las decisiones bloqueantes y una nueva autorización, conforme a ADR-036.

```text
H-SAVINGS-LEGACY-SYSTEM-FORENSIC-AUDIT-001 RESULT
Status: DECISION REQUIRED — forensic deliverable PARTIAL_EVIDENCE; migration unsafe now
Files changed: forensic audit report and agent changelog only
Source-of-truth verdict: SOURCE OF TRUTH CONFLICT for automatic Folio→affiliate join; current balance UNRESOLVED
Invariant verdict: PASS for read-only/no second authority; financial equivalence NOT DEMONSTRATED
Build: NOT APPLICABLE — documentation-only audit
Tests: PASS read-only formulas/counts/algebra; WRITE_TEST_DEFERRED; external configuration PARTIAL
Security: PASS for zero writes/minimal Supabase SELECT; PII absent from evidence; legacy PDF/backups risks recorded
Legacy impact: READ ONLY — Google write 0 / Supabase write 0 / scripts with writes 0 / triggers invoked 0
Unexpected files changed: 0
Known limitations: Glide actions, Make scenario, standalone Apps Script and installable/time triggers not fully accessible
Evidence: docs/audits/H-SAVINGS-LEGACY-SYSTEM-FORENSIC-AUDIT-001.md
```

## 2026-09-01 — H-LOAN-DEPOSIT-ACCOUNT-VALIDATION-AND-CONTINUE-001

- `save_affiliate_deposit_account` y Depósito aceptan Banco + Tarjeta o Banco + CLABE, validan ambas cuando ambas existen y conservan los campos separados. Las 504 filas históricas quedaron intactas; seis CLABE válidas ahora se reconocen sin reclasificación.
- Continuar exige cuenta válida seleccionada + celular de 10 dígitos y el celular sólo se guarda si cambió. Forward/apply/security/recovery dry-run pasaron; no se ejecutará recovery real tras la auditoría QA legítima.
- Backend productivo pasó persistencia/nueva sesión y cleanup exacto. Chrome aislado pasó A–J y cuatro viewports con 0 writes. El E2E híbrido quedó como limitación demostrada porque el simulador productivo previo devolvió `error` en ambos afiliados QA y estaba fuera de alcance.
- Verificación final: bundle 95 fuentes, suite estática 78/78, preservación Claude, Registry `FRESH`, `git diff --check` y secret/PII preflight `PASS`. El `sutiapp-architect-reviewer` emitió `APPROVED`; `WORK_QUEUE_HISTORY.md` no existe y no se inició otra H.

```text
H-LOAN-DEPOSIT-ACCOUNT-VALIDATION-AND-CONTINUE-001 RESULT
Status: PASS
Files changed: Deposit UI/bundle/cache; migration/recovery; tests; ADR/SOT/invariants/evidence; Registry derived
Source-of-truth verdict: PASS — affiliate_bank_accounts and affiliates.notification_phone remain unique authorities
Invariant verdict: PASS — Bank + (Card OR CLABE), strict both-provided validation, historical preservation
Build: PASS — 95 sources; bundle v187/PWA v131
Tests: PASS — static; productive RPC persistence/new session; security; recovery dry-run; isolated Chrome A–J
Security: PASS — effective-affiliate-only; cross-user/anonymous denied; backup private with forced RLS
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: uninterrupted productive browser E2E blocked before Deposit by excluded simulator state=error; productive backend and isolated UI certified separately
Evidence: docs/qa/H-LOAN-DEPOSIT-ACCOUNT-VALIDATION-AND-CONTINUE-001-EVIDENCE.md
```

## 2026-09-01 — H-PROGRAM-PRODUCTS-SAVE-CONTRACT-AUDIT-001

- La auditoría global confirmó que el payload completo del editor choca con reglas de alta: 54 filas históricas quedan bloqueadas por campos no tocados (3 Autos/9 imágenes, 50 Farma/precio nulo, 1 Préstamo/orden 0).
- Se aplicaron writer delta-aware, error mapping y ajuste de constraint Cirugías con backup/recuperación exactos. La migración no modificó filas; forward/runtime/security/recovery dry-run pasaron contra producción.
- Los 54 casos aceptaron una edición no relacionada transaccional. Chrome guardó y recargó un Auto real de nueve imágenes y el frontend afiliado reflejó la misma fila; los 65 precios y todos sus campos de negocio quedaron idénticos. Sólo permanece una auditoría Admin legítima y no se ejecutará recovery real.

```text
H-PROGRAM-PRODUCTS-SAVE-CONTRACT-AUDIT-001 RESULT
Status: PASS
Files changed: Admin editor; migration/recovery prepared; scripts/tests; ADR/SOT/invariants/evidence
Source-of-truth verdict: PASS — program_catalog_items/assets remain unique authority
Invariant verdict: PASS — preservation is exact/delta-aware; no new invalid growth
Build: PASS — 95 fuentes; bundle v186/PWA v130 y sintaxis válidos
Tests: PASS — 77/77 static; 54/54 live transaccional; Chrome Admin→Supabase→reload→afiliado; recovery dry-run
Security: PASS — backend permission, anon denial, direct DML denial and asset ownership preserved
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0 — sólo UI/bundle/cache, migración/recovery, pruebas, gobierno/evidencia y Registry derivado
Known limitations: recovery real queda prohibido/bloqueado después de la auditoría Admin legítima
Evidence: docs/qa/H-PROGRAM-PRODUCTS-SAVE-CONTRACT-AUDIT-001-EVIDENCE.md
```

## 2026-08-31 — H-GLOBAL-DOCUMENT-IMAGE-UX-CONSISTENCY-001

- El reemplazo documental quedó unificado por capacidades reales en `DocumentRequirementList`: Documento, Préstamo, Membresías, producto y gates usan la misma acción y el mismo selector cámara/archivo.
- El visor global quedó fixed sobre el shell, con safe-area, capa única, tap fuera protegido contra gestos, Escape, foco y scroll restaurables. Admin móvil dejó de abrir signed URLs crudas y usa el viewer interno; los inspectores conservaron navegación/revisión.
- No hubo migración, despliegue Edge ni escritura documental. Chrome aislado pasó 390/430/desktop con 0 writes; el contrato productivo de privacidad/cross-user permanece respaldado por ADR-077 y su matriz live vigente.
- El `sutiapp-architect-reviewer` contrastó solicitud, diff, autoridades, seguridad, legacy y evidencia real y emitió `APPROVED`; `WORK_QUEUE_HISTORY.md` no existe y no se avanzó otra H.

```text
H-GLOBAL-DOCUMENT-IMAGE-UX-CONSISTENCY-001 RESULT
Status: PASS_WITH_LIMITATION
Files changed: viewer/document UI compartidos; Admin preview; bundle/cache; tests; ADR/SOT/invariantes/evidencia; Registry
Source-of-truth verdict: PASS — autoridades documentales preservadas; cero uploader o store paralelo
Invariant verdict: PASS — INV-159–162; reemplazo versionado y viewer seguro
Build: PASS — 95 fuentes; bundle v185 y sintaxis válidos
Tests: PASS — 76/76 static; Chrome 390/430/desktop; cámara/archivo/fallo/thumbnail; 0 writes
Security: PASS — document-access/RLS sin cambios; cross-user y anónimo permanecen DENIED
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: Safari/iOS físico no disponible; safe-area certificada por CSS + viewports iPhone, sin inset no-cero en CDP
Evidence: docs/qa/H-GLOBAL-DOCUMENT-IMAGE-UX-CONSISTENCY-001-EVIDENCE.md
```

## 2026-08-31 — H-PROGRAM-CATALOG-CIRUGIAS-BOOTSTRAP-001

- Cirugías aparece como programa vacío en Admin y puede abrir el editor para su primera alta real; no se insertaron productos sintéticos.
- Una RPC exclusiva de bootstrap conserva el writer general intacto, exige `program_catalog.write`, limita la clave a `cirugias`, serializa concurrencia y audita procedencia `ADMIN_PROGRAM_CATALOG`.
- Aplicación, recovery dry-run, navegador 430x932, seguridad y regresiones quedaron `PASS`; Market, Rifas y Terrenos permanecieron fuera del cambio.

```text
H-PROGRAM-CATALOG-CIRUGIAS-BOOTSTRAP-001 RESULT
Status: PASS
Files changed: Admin store/repository; bundle/cache; migration/recovery; tests; ADR/SOT/invariantes/evidencia
Source-of-truth verdict: PASS — program_catalog_items único; programa vacío estructural
Invariant verdict: PASS — INV-146–154; sin procedencia histórica inventada
Build: PASS — 95 fuentes; bundle y sintaxis válidos
Tests: PASS — forward/recovery/apply, navegador, seguridad y regresiones
Security: PASS — writer general intacto; anon/afiliado/DML directo denegados
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: fuente histórica Cirugías UNRESOLVED; se permiten sólo altas administrativas reales
Evidence: docs/PROGRAM_CATALOG_CIRUGIAS_BOOTSTRAP_RESULT.md
```

## 2026-08-31 — H-PROGRAM-PRODUCT-FLOW-UI-POLISH-001

- Las categorías de productos propios ya no presentan el CTA genérico inferior; el detalle conserva únicamente la card accesible `Simula tu plan de pago`.
- El ícono flotante del shell compartido queda completo y sin colisión. Documentos mantiene cards, ojos, badges y reemplazo detrás del footer, con clearance real al final del scroll.
- Chrome productivo no destructivo pasó en Aires, Puertas, Autos, Casa, Cómputo y Solar, además de 390/430/escritorio y Resumen. Terrenos quedó `NOT APPLICABLE` por decisión explícita del propietario y conserva su experiencia propia intacta.

```text
H-PROGRAM-PRODUCT-FLOW-UI-POLISH-001 RESULT
Status: PASS
Files changed: shell categoría; detalle producto; flujo Documentos; bundle/cache; tests/evidencia
Source-of-truth verdict: PASS — program_catalog_items preservado; cero fallback o autoridad nueva
Invariant verdict: PASS — INV-015, INV-036, INV-059–062 e INV-146–153 preservadas
Build: PASS — 95 fuentes; bundle y sintaxis válidos
Tests: PASS — seis programas; 390/430/desktop; catálogo/cutover/simulador
Security: PASS — requestSubmitted=false; evidencia documental redactada; secretos/PII 0
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: Terrenos OWNER EXCLUDED; Success heredado del E2E previo sin crear otra solicitud
Evidence: docs/PROGRAM_PRODUCT_FLOW_UI_POLISH_RESULT.md
```

## 2026-08-31 — H-UNIVERSAL-PROGRAM-PRODUCT-PAYMENT-SIMULATOR-001

- El detalle de los 65 productos de precio fijo abre un simulador universal preservando el diseño aprobado. Producto, precio, reglas, cálculo, calendario, documentos, términos, solicitud y aprobación se resuelven desde sus autoridades Supabase; el browser no calcula ni conserva una fuente paralela.
- JUB quedó certificado como un descuento mensual el día 5, con primer pago `>= inicio + 30 días`: 12 pagos producen 12 fechas mensuales. Procesos 1/3 conservaron 15/30 —28 en febrero—.
- Una solicitud QA controlada fue enviada por el flujo real, resistió doble clic, preservó documentos/firma/términos/snapshot y fue aprobada una sola vez por Admin en Supabase. Quedó como historia legítima; recovery real y borrado fueron deliberadamente omitidos. Google tuvo 0 escrituras.

```text
H-UNIVERSAL-PROGRAM-PRODUCT-PAYMENT-SIMULATOR-001 RESULT
Status: PASS_WITH_OWNER_DECISION
Files changed: simulator UI/repositories/Admin; Edge v31; migrations/recoveries 20260831000500/501; tests/evidence; ADR/SOT/invariants/Registry
Source-of-truth verdict: PASS — catálogo, cotización, criterios, documentos, términos y solicitudes conservan una autoridad cada uno
Invariant verdict: PASS — JUB mensual día 5; primer pago +30 días; snapshot/alta/approval atómicos e idempotentes
Build: PASS — bundle reconstruido y sintaxis válida
Tests: PASS_WITH_OWNER_DECISION — fijo/real/Admin/JUB/seguridad/regresiones PASS; `DEFERRED_PRODUCTIVE_E2E` para post-cotización y reemplazo documental legítimo
Security: PASS — service-only/RLS/cross-user/anon/normal-admin denegados; Admin principal auditado
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: `DEFERRED_PRODUCTIVE_E2E` — (1) post-`quoted_amount` con cotización real; (2) reemplazo con archivo legítimo autorizado
Evidence: docs/UNIVERSAL_PROGRAM_PRODUCT_PAYMENT_SIMULATOR_RESULT.md
```

## 2026-08-31 — H-MEMBERSHIP-DOCUMENT-THUMBNAIL-VIEWER-001

- Las cuatro tarjetas documentales de Solicitud de Membresía muestran ahora la imagen privada real como miniatura completa con `object-fit: cover`; el fondo negro dejó de ser su estado principal.
- Tap/`Ver` regenera una signed URL de 300 segundos y abre el visor interno; `Reemplazar`, cámara, archivo, nombre y estado se preservaron. Upload continúa releyendo Supabase y la nueva versión reemplaza la miniatura sin refresh manual.
- Chrome real validó 4/4 imágenes, expiración simulada, refresh, reactividad de reemplazo y layouts 390×844/1280×900. Seguridad live mantuvo cross-user/anónimo denegados, cero URLs en metadatos y cero secretos.

```text
H-MEMBERSHIP-DOCUMENT-THUMBNAIL-VIEWER-001 RESULT
Status: PASS
Files changed: viewer compartido; documentos/membresía UI; bundle/cache; tests; evidencia; Registry
Source-of-truth verdict: PASS — expediente Supabase/Storage privado preservado; firma temporal sólo en memoria
Invariant verdict: PASS — UI, versión vigente, firma por intención, privacidad y cero base64 preservados
Build: PASS — 92 fuentes; SHA-256 D5CBC4CC294790F806D96B080D2755ED6867A15750A7EEDA4FEA2297C1617CC9
Tests: PASS — 71/71 static; Chrome real 4 documentos móvil/desktop; refresh/expiry/replacement reactivo
Security: PASS — self-only; cross-user/anon DENIED; TTL 300; listado sin URL/path; cero secretos
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: formatos no renderizables muestran estado documental controlado; reemplazo persistente QA no ejecutado
Evidence: docs/qa/H-MEMBERSHIP-DOCUMENT-THUMBNAIL-VIEWER-001-EVIDENCE.md
```

## 2026-08-31 — H-LOAN-DEPOSIT-OPTIONAL-BANK-001

- Se corrigió el gate de Depósito: Banco, tarjeta y CLABE ya no controlan “Continuar”; el celular válido sí. Abrir/completar una cuenta limpia la selección previa y el resumen soporta “No registrada (opcional)”.
- Guardar una cuenta conserva validación completa; `affiliate_bank_accounts` no cambió. Migración `20260831000300` permite snapshot bancario all-null o all-complete y Edge `financial-legacy` v30 confirma ambas rutas.
- Suite 69/69, seguridad live y Chrome real con/sin cuenta pasaron en 390/430/768/1280; ambos requests QA llegaron a folio/Historial y se eliminaron, restaurando 6 solicitudes y 0 snapshots.

```text
H-LOAN-DEPOSIT-OPTIONAL-BANK-001 RESULT
Status: PASS
Files changed: LoanScreen; Edge; migration/recovery/apply; bundle/cache; tests; ADR/SOT/mapping/security/evidence; Registry
Source-of-truth verdict: PASS — affiliate_bank_accounts y affiliates.notification_phone preservados; sin fuente nueva
Invariant verdict: PASS — INV-134/135/137 preservadas; INV-136 precisada; INV-145 agregada
Build: PASS — 92 fuentes; SHA-256 C40D9DB9249C612F802EDD4721611F642E185DBF0F440F4498FB6F99638145AA
Tests: PASS — 69/69; E2E opcional y con cuenta; folios reales; Historial
Security: PASS — self-only; cross-user/anon/private snapshot DENIED; Edge v30 JWT
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: celular continúa requerido por autoridad vigente
Evidence: docs/qa/H-LOAN-DEPOSIT-OPTIONAL-BANK-001-EVIDENCE.md
```

## 2026-08-31 — H-FINANCE-SUMMARY-ACTIONS-SEPARATION-001

- Se retiró exclusivamente la dependencia `visibleItemIds → SummaryCard`; la tarjeta superior vuelve a conservar permanentemente crédito/préstamo, Mi ahorro, Mi inversión, Ahorrar e Invertir.
- `finance_catalog_presentation.enabled` continúa gobernando el catálogo inferior: ocultos 0, secciones vacías omitidas, show/hide, orden y copy preservados.
- Chrome real con sesiones Admin/afiliado separadas ocultó y restauró préstamo, ahorro e inversión; resumen permanente y layouts 390×844/1280×900 pasaron. No se tocó Admin, store, Supabase, cálculos ni legacy.

```text
H-FINANCE-SUMMARY-ACTIONS-SEPARATION-001 RESULT
Status: PASS
Files changed: Financiera consumer; bundle/cache; static/browser tests; ADR/SOT/mapping/evidence; Registry
Source-of-truth verdict: PASS — catálogo inferior conserva finance_catalog_presentation; resumen estructural permanente separado
Invariant verdict: PASS — INV-141 corregida; INV-144 permanente; cálculos intactos
Build: PASS — 92 fuentes; SHA-256 2E420610C30617BD011865934E8E1FECD088C9944FFB1E79E4191470957C01C0
Tests: PASS — static focal; suite completa; Chrome real móvil/desktop
Security: NOT APPLICABLE — cero cambios Auth/RLS/grants/backend
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: ninguna dentro del alcance
Evidence: docs/qa/H-FINANCE-SUMMARY-ACTIONS-SEPARATION-001-EVIDENCE.md
```

## 2026-08-31 — H-FINANCE-CATALOG-VISIBILITY-CUTOVER-001

- Finanzas consume la visibilidad, orden y copy de `finance_catalog_presentation`; ocultos desaparecen antes de elegibilidad, incluidas secciones vacías, recomendaciones y accesos rápidos.
- Se añadió sólo la policy de lectura `authenticated` faltante. Writers continúan bajo `workflow.write`, anónimo y autenticado sin rol quedan denegados; 6/6 filas se preservaron.
- Chrome real confirmó hide/show, hidden-but-eligible, visible-but-ineligible, orden/copy y layouts 390×844/1280×900. La fixture de presentación se restauró exactamente; Google/Apps Script y cálculos tuvieron cero interacción.

```text
H-FINANCE-CATALOG-VISIBILITY-CUTOVER-001 RESULT
Status: PASS
Files changed: finCat store; Finanzas UI; bundle/cache; SQL/recovery; apply/tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — finance_catalog_presentation preservada; estructura/rutas en código; elegibilidad separada
Invariant verdict: PASS — oculto domina elegibilidad; fallo cerrado; cero autoridad paralela
Build: PASS — 92 fuentes; SHA-256 BFD90AF0B37E32FD3858D1EF3216C188E878889728DF43D3735E5EBE3B9D0EF8
Tests: PASS — static; migration/recovery; live security; Chrome móvil/desktop
Security: PASS — authenticated read; workflow.write writer; anon/unprivileged denied; RLS forzada
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: ninguna dentro del alcance; el E2E usó el origen local allowlisted y consumió el Edge financiero real
Evidence: docs/qa/H-FINANCE-CATALOG-VISIBILITY-CUTOVER-001-EVIDENCE.md
```

## 2026-08-31 — H-NOTIFICATIONS-AUTHORITY-CUTOVER-001

- Se retiraron los cinco avisos de `DATA.notifs` y las tres fuentes mock del badge. Pantalla y campana derivan sólo cotizaciones reales en `program_requests`.
- `seen_at`, el writer `mark_marketplace_quote_seen` y el lector self-only allowlisted hacen durable el acuse sin reabrir `SELECT` directo ni crear tabla de notificaciones.
- Workflow, documentos, membresías, solicitudes generales y eventos Admin fueron inventariados pero no emiten avisos porque aún no tienen contrato durable de visto; no se inventó ningún evento.
- Migración/recovery, live multiusuario y Chrome real pasaron; badge 1→0, refresh conservó visto, mobile/desktop sin overflow y fixtures temporales en cero filas. Carga, error backend con reintento y vacío son estados visibles, no avisos.

```text
H-NOTIFICATIONS-AUTHORITY-CUTOVER-001 RESULT
Status: PASS
Files changed: frontend/repositories; bundle/cache; SQL/recovery; apply/tests; ADR/SOT/mapping/evidence; Registry
Source-of-truth verdict: PASS — program_requests vigente; histórico aislado; DATA.notifs eliminado
Invariant verdict: PASS — cero avisos inventados; acuse durable; dominios no certificados no se simulan
Build: PASS — 92 fuentes; SHA-256 DA8AAEAAAC619F5B1C90E45D804DC54D18D15939EEED8CF8E63A23A947308133
Tests: PASS — static; migration/recovery; live; Chrome 390×844 y 1280×900
Security: PASS — self-only; direct select revocado; cross-user/anonymous denied; RLS forzada
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: sólo cotizaciones poseen hoy evento/visto durable
Evidence: docs/qa/H-NOTIFICATIONS-AUTHORITY-CUTOVER-001-EVIDENCE.md
```

## 2026-08-30 — H-LOAN-DEPOSIT-STEP-001

- Suti Préstamo reemplazó el paso libre “Destino” por `Depósito`, conectado a cuentas Supabase reales, captura validada de banco/tarjeta/CLABE, celular actual separado del teléfono histórico, selección enmascarada y corrección desde Resumen.
- La confirmación Edge v29 revalida la cuenta propia y congela un snapshot privado e inmutable dentro de la misma transacción que crea la solicitud; la proyección browser y auditoría conservan sólo máscaras/últimos cuatro.
- `list_current_deposit_accounts()` separa el autoservicio del lector Admin global: incluso un actor con `bank_accounts.read` sólo ve el afiliado efectivo dentro de Depósito.
- Migración/recovery, RLS/RPC multiusuario, anónimo denegado, build, estáticos y Chrome real 390/430/768/1280 pasaron. La fixture E2E se eliminó por alcance exacto; Google y Apps Script tuvieron 0 lecturas/escrituras.

```text
H-LOAN-DEPOSIT-STEP-001 RESULT
Status: PASS
Files changed: SQL/recovery; Edge/deploy; banking repository; Loan UI; bundle/cache; tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — cuenta/celular Supabase únicos; snapshot de solicitud privado y derivado, sin fallback
Invariant verdict: PASS — semántica account/card separada; cuenta propia; transacción atómica; historia inmutable
Build: PASS — 92 fuentes; node --check; bundle SHA-256 78353B76769B24CD8BB5084AF63AAB60E5F1BF36F67800D45A86401DF9F9D5C9
Tests: PASS — static focal; migration/recovery; live security; E2E real 390×844, 430×932, 768×1024 y 1280×900
Security: PASS — JWT; RLS/RPC; normal cross-user/anonymous denied; snapshot privado; máscaras; sin secretos browser
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: el HTML standalone citado no estuvo adjunto; fidelidad verificada contra el contrato funcional y la UI vigente, no por comparación pixel-perfect con ese archivo ausente
Evidence: docs/qa/H-LOAN-DEPOSIT-STEP-001-EVIDENCE.md
```

## 2026-08-30 — H-DOCUMENT-REQUIREMENTS-PLATFORM-AND-UNIFIED-UI-001

- Catálogo, requisitos, herencia, snapshots y vinculación por solicitud convergen en la autoridad documental existente; no se creó una segunda fuente ni se reinterpretó historia.
- La fase documental es compartida por préstamo, membresía, programas y marketplace, con captura móvil/desktop real, adjunto de archivo, preview, reemplazo y gate backend.
- Admin configura catálogo y reglas por programa, membresía, empresa y producto mediante RPC auditada; Servicio permanece fail-closed porque no existe entidad productiva autorizada.

```text
H-DOCUMENT-REQUIREMENTS-PLATFORM-AND-UNIFIED-UI-001 RESULT
Status: PASS
Files changed: plataforma SQL/recovery; repositories y pantallas; Admin; bundle; pruebas; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — document_types + program_document_requirements + affiliate_documents/request_documents + Storage privado, sin autoridad paralela
Invariant verdict: PASS — INV-128–132 y contratos históricos, de privacidad y snapshot preservados
Build: PASS — bundle reproducible; sintaxis válida
Tests: PASS — 62/62 estáticas; dry-run/apply/recovery; live con rollback; reemplazo real; Chrome responsive/Admin/membresía
Security: PASS — RLS/RPC, objetivos derivados o explícitos, writer antiguo denegado, bucket privado, cero secretos frontend
Legacy impact: NOT APPLICABLE / NO READ / NO WRITE / NO CHANGE — finanzas 146/35/3 intactas; Google y Apps Script sin interacción
Unexpected files changed: ninguno; evidencia histórica alterada por un arnés fallido fue restaurada sin cambio de contenido
Known limitations: Servicio N/A; 0 productos productivos, herencia certificada con fixture transaccional revertida; snapshots históricos permanecen nulos por diseño
Evidence: docs/qa/H-DOCUMENT-REQUIREMENTS-PLATFORM-AND-UNIFIED-UI-001-EVIDENCE.md
```

## 2026-08-29 — H-ADMIN-FINANCIAL-REQUEST-DECISIONS-001

- Admin Finanzas ahora separa los documentos enviados (`request_documents`) del expediente actual del afiliado; una solicitud antigua sin vínculos declara que no puede reconstruirse, en lugar de presentar archivos actuales como evidencia histórica.
- Comentario, revisión, rechazo y cancelación se escriben en la bitácora inmutable `program_request_admin_events`; la nota del solicitante permanece intacta. La aprobación conserva Edge/Google y registra su evento dentro de la transacción contractual existente.
- Desktop y móvil comparten los writers autorizados, validan motivos/transiciones, verifican el readback y muestran la bitácora. Cancelar sólo opera antes de aprobación.

```text
H-ADMIN-FINANCIAL-REQUEST-DECISIONS-001 RESULT
Status: PASS
Files changed: Admin Finanzas desktop/móvil; repositories/Edge; migración/recovery/harness; bundle/cache; pruebas; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — program_requests conserva solicitud/estado; eventos Admin y documentos históricos/vigentes tienen fronteras explícitas
Invariant verdict: PASS — INV-063–068, INV-097, INV-109, INV-120, INV-122–124 preservadas
Build: PASS — bundle reproducible desde 92 fuentes; sintaxis válida
Tests: PASS — 60/60 estáticas; dry-run/recovery/matriz autenticada; Chrome real read-only en 430/1024/1280/1440
Security: PASS — RLS forzada, cero grants directos browser, permisos backend, actor derivado, secretos frontend 0
Legacy impact: NO TEST WRITE — Edge v26 activo; Google 0 lecturas/escrituras de QA y Apps Script 0 cambios
Unexpected files changed: ninguno fuera del alcance declarado
Known limitations: solicitudes antiguas sin request_documents no pueden demostrar retroactivamente qué archivos se enviaron
Evidence: docs/qa/H-ADMIN-FINANCIAL-REQUEST-DECISIONS-001-EVIDENCE.md y docs/qa/evidence/admin-financial-requests-workbench-20260826/
```

## 2026-08-29 — H-LOAN-DOCUMENT-FLOW-RECOVERY-001

- Se corrigió la causa de `InvalidJWT`: `Ver` ya no reutiliza una URL firmada expirada; revalida el objeto privado y firma por 300 segundos en cada clic. Un fallo queda dentro de SutiApp con recuperación, no en el JSON de Storage.
- El expediente distingue metadata de existencia física. La versión más reciente por tipo gobierna el requisito y el trigger backend impide adjuntar una fila huérfana o antigua a una solicitud.
- El afiliado puede tomar foto, elegir archivo/galería o reemplazar. Un `VERIFIED` anterior permanece inmutable y el reemplazo crea otra fila `PENDING_REVIEW` enlazada/auditada; no hay overwrite, DELETE histórico ni fallback.
- El préstamo enumera los nombres exactos faltantes y vuelve a Documentos sin perder simulación, destino, firma ni términos. Cálculos, elegibilidad, reglas, roles, legales, Google y Apps Script quedaron intactos.

```text
H-LOAN-DOCUMENT-FLOW-RECOVERY-001 RESULT
Status: PASS
Files changed: repository/pantallas de documentos y préstamo; migración/recovery; bundle/cache; pruebas; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — affiliate_documents/document_types + private_assets/objeto privado único; signed URL sólo derivada
Invariant verdict: PASS — INV-097–099, INV-108, INV-120–122 preservadas
Build: PASS — bundle reproducible desde 92 fuentes; sintaxis válida
Tests: PASS — 59/59 estáticas; 10 casos focalizados; migración live; reemplazo reversible; Chrome real autenticado
Security: PASS — bucket privado, Auth/RLS, cross-user 0, anónimo denegado, secretos frontend 0, validación backend
Legacy impact: NO INTERACTION — Google/Apps Script/finanzas legacy 0 lecturas, 0 escrituras y 0 cambios
Unexpected files changed: ninguno fuera del alcance declarado
Known limitations: el arnés browser integral anterior se detenía en el simulador financiero; la ruta documental se cubrió con un arnés Chrome directo y autenticado
Evidence: docs/qa/H-LOAN-DOCUMENT-FLOW-RECOVERY-001-EVIDENCE.md y scripts/test-loan-document-flow*.{js,py}
```

## 2026-08-29 — H-SUPABASE-PERFORMANCE-001

- Se midió el recorrido real Supabase antes de cambiar código y se corrigieron las causas dominantes: bootstrap global de cuatro stores, store visual completo en login, resolución Auth duplicada, consultas secuenciales, firma privada N+1, originales de varios MB y recarga de imágenes públicas sin caché efectiva.
- Usuario autenticado bajó de 3,855 a 1,641 ms; shell de Inicio de 3,891 a 1,728 ms; estabilización inicial de 5,049 a 2,787 ms. Arranque previo al login bajó de 32 a 4 requests, login de 30 a 14 y carga inicial de 5,738,532 a 165,982 bytes.
- Documentos firma siete rutas en una sola llamada batch. Imágenes públicas usan transforms según su tamaño de uso y caché PWA exclusivamente para rutas públicas content-addressed; `private-assets`, signed URLs, REST, RPC, Auth y Edge nunca se cachean.
- No se agregaron índices ni migraciones: los payloads de tablas fueron pequeños y no se demostró un plan SQL lento. Supabase/RLS permanecen como autoridad, sin cambios en reglas, permisos, datos, diseño o legacy financiero.

```text
H-SUPABASE-PERFORMANCE-001 RESULT
Status: PASS
Files changed: stores/repositorios/auth/visuales; Home/UI; bundle/cache; harness/pruebas/reporte; Registry y esta bitácora
Source-of-truth verdict: SAFE — Supabase único; caché sólo de imágenes públicas SHA, nunca datos ni assets privados
Invariant verdict: PASS — autoridades, flujos, contratos visuales, documentos privados y reglas financieras preservados
Build: PASS — bundle reproducible desde 92 fuentes; node --check app/bundle.js
Tests: PASS — suite estática 58/58; prueba focalizada; Chrome real móvil; medición baseline/after completa
Security: PASS — RLS/roles/grants/RPC/secrets sin cambios; signed URLs y private-assets fuera de CacheStorage
Legacy impact: READ ONLY — verificación de pantalla financiera existente; Google/Apps Script/fórmulas/tasas/saldos 0 cambios
Unexpected files changed: se preservaron cambios preexistentes no relacionados y no se atribuyen a esta H
Known limitations: select('*') administrativo y fan-out institucional quedan fuera del arranque; revalidación Edge financiera exige auditoría legacy separada
Evidence: docs/qa/SUPABASE_PERFORMANCE_AUDIT_20260829.md; docs/qa/evidence/supabase-performance-20260829/baseline.json; after.json; scripts/test-supabase-performance-optimizations.js
```

## 2026-08-29 — H-LOAN-SUBMISSION-DOCUMENT-PREFLIGHT-001

- Se diagnosticó el rechazo mostrado como `No pudimos enviar tu solicitud`: no proviene de otra solicitud pendiente. La inspección productiva de solo lectura confirmó un destino Préstamo habilitado, términos publicados, ocho requisitos obligatorios, una sesión financiera vigente y cero altas nuevas; el expediente del perfil observado cubría cuatro de esos requisitos.
- `LoanScreen` vuelve a consultar requisitos, expediente y términos justo antes de confirmar. Si un requisito ya no está cubierto, conserva monto/destino/firma, regresa a `Documentos` y enumera los documentos faltantes; si Edge responde `REQUIRED_DOCUMENTS_MISSING`, aplica el mismo estado controlado en vez del mensaje genérico.
- La reutilización vigente no cambió: `PENDING_REVIEW`, `UNDER_REVIEW` y `VERIFIED` siguen siendo aceptados. Tampoco cambió la regla de solicitudes concurrentes, la idempotencia, los requisitos configurados por Administración, Supabase, RPC/RLS, cálculos financieros, Google ni Apps Script.
- La pantalla de éxito aprobada permanece completa. Chrome real `430×900` verificó monto, folio, cuatro etapas, Historial/Inicio, cero overflow y 42 piezas de confeti. Bundle `v165`, caché PWA `v109`; suite estática global 57/57 `PASS`.

```text
H-LOAN-SUBMISSION-DOCUMENT-PREFLIGHT-001 RESULT
Status: PASS
Files changed: pantalla Préstamo; bundle/cache; pruebas de preflight/cache; Registry y esta bitácora
Source-of-truth verdict: SAFE — requisitos, documentos y términos continúan únicamente en Supabase; la UI sólo vuelve a leer antes del writer
Invariant verdict: PASS — INV-012, INV-015, INV-063–066, INV-097–099, INV-108, INV-120 e INV-121 preservadas
Build: PASS — bundle reproducible desde 92 fuentes con Babel Standalone 7.29.0; node --check app/bundle.js y sw.js
Tests: PASS — 57/57 suite estática; pruebas focalizadas de solicitud repetida/documentos/snapshot/Phase 7; Chrome real de confirmación y solicitudes repetidas
Security: PASS — sin nuevos permisos, secretos, grants, RPC ni confianza en UI; backend conserva el rechazo autoritativo
Legacy impact: READ ONLY / NO INTERACTION — diagnóstico Supabase de solo lectura; Google/Apps Script 0 lecturas, 0 escrituras y 0 cambios
Unexpected files changed: se preservaron todos los cambios preexistentes; no quedó el script diagnóstico temporal
Known limitations: no se creó una solicitud financiera productiva de prueba; los documentos actualmente configurados como obligatorios no fueron modificados
Evidence: scripts/test-loan-submission-success.js; scripts/test-static-suite.js; scripts/test-repeat-program-requests-browser.js; docs/qa/evidence/loan-submission-success-20260829/loan-success-430x900.png
```

## 2026-08-29 — H-REQUEST-SUBMISSION-SUCCESS-001

- Se restauró la confirmación posterior al envío como pantalla completa: check de éxito, folio real, resumen, `¿Qué sigue?`, timeline, `Seguir mi solicitud`, `Volver al inicio` y confeti no bloqueante de tres pasadas. En préstamo conserva además el monto confirmado y las etapas aprobadas de revisión documental, autorización y depósito vía nómina.
- El patrón quedó compartido por préstamo, solicitudes de beneficios, solicitudes de cotización y membresías; cada flujo presenta etapas coherentes con su proceso existente. Ahorro Voluntario y Portafolio de Inversión continúan excluidos porque no crean solicitudes productivas.
- La pantalla sólo proyecta el resultado ya creado. No escribe estados, no calcula importes, no cambia idempotencia, Supabase, RLS, RPC, documentos, Google, Apps Script ni reglas financieras. La preferencia de movimiento reduce únicamente la celebración, nunca oculta la confirmación.
- Chrome real `430×900`: monto `$20,000`, folio `SF-2947`, cuatro etapas, 42 piezas de confeti, cero overflow y navegación a Historial/Inicio `PASS`; las variantes beneficio/cotización/membresía también montaron su pantalla y timeline compartidos.

```text
H-REQUEST-SUBMISSION-SUCCESS-001 RESULT
Status: PASS
Files changed: componente de confirmación compartido; integraciones préstamo/catálogo/marketplace/membresía; builder/bundle/cache; pruebas y evidencia; Registry e INV-121
Source-of-truth verdict: SAFE — sólo proyección efímera del registro recién creado; program_requests y autoridades existentes sin cambios
Invariant verdict: PASS — INV-015, INV-063–066, INV-097–099, INV-120 e INV-121 preservadas
Build: PASS — bundle reproducible desde 92 fuentes con Babel Standalone 7.29.0; node --check app/bundle.js y sw.js
Tests: PASS focalizadas/Claude/browser; suite estática global 56/57 con la única falla preexistente de comillas en test-pages-deployment.js
Security: PASS — sin nueva lectura/escritura, permiso, secreto, rol ni decisión de autorización frontend
Legacy impact: NO INTERACTION — Google/Apps Script/cálculos/tasas/saldos/fórmulas 0 lecturas, 0 escrituras y 0 cambios
Unexpected files changed: SutiApp.html reformateado y dos evidencias Admin Financial Requests eran cambios preexistentes; sólo la línea cachebuster de SutiApp.html pertenece a este cierre
Known limitations: no se creó una solicitud productiva de prueba; el componente se validó en navegador aislado con datos sintéticos y los writers existentes permanecieron cubiertos por sus contratos
Evidence: scripts/test-loan-submission-success.js; scripts/test-loan-submission-success-browser.js; docs/qa/evidence/loan-submission-success-20260829/loan-success-430x900.png
```

## 2026-08-29 — H-REPEAT-PROGRAM-REQUESTS-001

- Se retiraron los dos bloqueos visuales que sustituían el CTA por `Esperando cotización`. Una solicitud pendiente ahora conserva su folio/estado informativo y ofrece `Solicitar otra cotización`; una cotización lista conserva tanto `Nueva cotización` como `Simular monto`.
- `program_requests` continúa como autoridad única. No cambiaron schema, RPC, RLS, grants ni writers: una clave repetida deduplica el mismo envío y una clave nueva crea una intención distinta. Membresía y préstamo ya aceptan documentos `PENDING_REVIEW`, `UNDER_REVIEW` o `VERIFIED` y no consultan solicitudes activas para bloquear otra.
- Ahorro Voluntario y Portafolio de Inversión permanecen fuera de esta habilitación: no recibieron writer, persistencia ni cambio funcional. Google, Apps Script, fórmulas, criterios, tasas, saldos y cálculos financieros tuvieron cero lecturas/escrituras/cambios.
- Browser real aislado: `PASS` para CTA pendiente habilitado, copy informativo y dos acciones cuando la cotización está lista. Supabase reversible: `PASS` para dos filas distintas del mismo programa/objetivo con claves nuevas, idempotencia con la misma clave, RLS cross-user 0, insert directo 403, columna sensible 403, identidad falsa 404 y cleanup. El catálogo live tiene 135 destinos solicitables, pero sólo un `program_key` no financiero; por eso el cruce live entre dos programas no financieros no fue ejecutable sin crear catálogo productivo artificial.

```text
H-REPEAT-PROGRAM-REQUESTS-001 RESULT
Status: PASS
Files changed: dos pantallas de catálogo/cotización; bundle/cachebuster/PWA; pruebas focalizadas/live/browser; ADR-074, INV-120 y esta bitácora
Source-of-truth verdict: SAFE — program_requests único; sin fallback, store paralelo o nueva autoridad
Invariant verdict: PASS — INV-063–066, INV-073, INV-097–099, INV-108 e INV-120 preservadas
Build: PASS — bundle reproducible desde 91 fuentes; node --check app/bundle.js
Tests: PASS — focalizada estática, browser real y Supabase reversible; suite global 55/56 con una falla preexistente de comillas en SutiApp.html/test-pages-deployment.js
Security: PASS — Auth/identidad derivada, RLS, grants y RPC sin cambios; cross-user 0; secretos frontend 0
Legacy impact: NO INTERACTION — Google/Apps Script/finanzas legacy 0 lecturas, 0 escrituras y 0 cambios
Unexpected files changed: SutiApp.html y dos evidencias Admin Financial Requests eran cambios preexistentes; esta H sólo actualizó una línea cachebuster dentro de SutiApp.html
Known limitations: producción sólo expone un program_key no financiero para la matriz live; el cruce entre programas queda cubierto por ausencia de unicidad/gate global y por flujos UI independientes, sin fabricar fixtures catalogales
Evidence: scripts/test-repeat-program-requests.js; scripts/test-repeat-program-requests-browser.js; scripts/test-program-requests-live.py; C:\\tmp\\sutiapp-repeat-program-requests.png
```

## 2026-08-27 — ADMIN AFILIADOS / ACCIONES EN ENCABEZADO

- `Editar información`, `Cambiar estado / reactivar` y `Eliminar usuario` se movieron del pie del perfil al encabezado superior solicitado. Conservan los mismos callbacks, permisos `affiliates.write`, baja reversible y confirmaciones; no se duplicaron acciones ni se modificó Supabase.
- El encabezado distribuye y envuelve los controles dentro de su propia área. En móvil ocupa una fila superior completa y permanece sticky; la fecha de actualización se conserva junto a la identidad.
- Bundle `v161` y caché PWA `v105`. Chrome real verificó los tres controles dentro del encabezado, sin overflow, en 1024×768, 1280×900, 1440×1000 y 430×932; edición, baja reversible y carga documental siguen operativas.

```text
ADMIN AFILIADOS / ACCIONES EN ENCABEZADO RESULT
Status: PASS
Files changed: pantalla Afiliados; bundle/cache; pruebas/evidencia; esta bitácora
Source-of-truth verdict: NOT APPLICABLE — layout únicamente; public.affiliates y repositories sin cambios
Invariant verdict: PASS — ADR-071/073 y baja reversible preservadas
Build: PASS — bundle reproducible desde 91 fuentes; node --check PASS
Tests: PASS — contratos focalizados y Chrome real en cuatro viewports
Security: PASS — permisos/callbacks existentes sin cambios; normal/anónimo denegados por la matriz real
Legacy impact: NOT APPLICABLE / NO READ / NO WRITE / NO CHANGE
Unexpected files changed: SutiApp.html reformateado y dos evidencias Financial Requests eran cambios preexistentes; sólo se añadió el cachebuster v161 al HTML
Known limitations: el Registry permanece STALE por cambios amplios del repositorio; este ajuste CSS no requiere actualización estructural
Evidence: docs/qa/evidence/admin-affiliates-20260827/playwright-result.json
```

## 2026-08-27 — H-ADMIN-AFFILIATES-MODULE-001

- Se sustituyó la tarjeta básica “Identidad y expediente” por el módulo productivo Admin “Afiliados”: padrón server-side, búsqueda/filtros/orden/paginación, perfil por pestañas, alta, edición, baja/reactivación, duplicados, auditoría, relación Auth y asistencia autorizada.
- `public.affiliates` sigue siendo el único maestro. La migración aplicada preservó 947 históricos y 3 cuentas Auth; las altas Admin usan procedencia explícita sin coordenadas fabricadas. Expediente y solicitudes enlazan a los workbenches existentes, sin duplicarlos ni tocar Google/Apps Script/finanzas legacy.
- “Exportar Excel” reutiliza el Edge `data-exports`, permiso `data_exports.read`, allowlist, `no-store` y auditoría. El motor XLSX pasó su matriz live; por privacidad, la prueba de Afiliados no descargó ni guardó PII localmente.
- Suite estática: módulo y 52 regresiones PASS; `test-pages-deployment.js` continúa FAIL únicamente por el `SutiApp.html` preexistente modificado fuera de esta H (comillas del registro del service worker). CRUD transaccional PASS con rollback y escrituras persistentes 0. Chrome real PASS en 1024/1280/1440/430, sin overflow ni escrituras inesperadas.
- El archivo de referencia “Afiliados - demo.html” citado en la especificación no estaba adjunto ni existe en el repo; se preservó el shell Admin Claude y todos los componentes funcionales exigidos por el texto entregado.

```text
H-ADMIN-AFFILIATES-MODULE-001 RESULT
Status: PASS
Files changed: módulo/repository Admin Afiliados; integración Admin/Documentos/Solicitudes/Finanzas; bundle/builder; migración/recovery; tests; gobierno y evidencia
Source-of-truth verdict: PASS — public.affiliates único; XLSX derivado
Invariant verdict: PASS — INV-116..119
Build: PASS — 93 fuentes
Tests: PASS módulo/static/SQL rollback/Chrome/XLSX; 1 FAIL preexistente ajeno en pages deployment
Security: PASS — permisos backend, RLS, normal/anónimo denegados, secretos expuestos 0
Legacy impact: NOT APPLICABLE — Google/Apps Script/finanzas legacy 0 cambios
Unexpected files changed: SutiApp.html y dos evidencias financieras preexistentes, preservados y no incluidos
Known limitations: demo HTML citado no disponible; export Afiliados no descargado durante QA para no persistir PII
Evidence: docs/qa/H-ADMIN-AFFILIATES-MODULE-001-EVIDENCE.md
```

## 2026-08-27 — H-MEMBERSHIP-REQUEST-UI-CUTOVER-001

- `Solicitud de membresía` adoptó el HTML aprobado: héroe guinda compacto, sello y logo administrados, cifras reales, tracker sobrepuesto, segmentos/chips dinámicos, documentos en cuadrícula 2×N, datos del afiliado, privacidad y CTA inferior fijo. La variante visual de teselas es opt-in; Mis Documentos y Suti Préstamo conservan su lista anterior.
- La funcionalidad productiva no cambió: `membership_offerings`, requisitos configurables, expediente/Storage privado, URLs firmadas, estados/reemplazo autorizado, términos, RPC idempotente `create_membership_request`, snapshot documental, Admin e Historial permanecen en sus repositorios y RLS actuales. El tracker cuenta solo requisitos `required` y cada campo realmente válido; CURP se precarga desde `affiliates.curp_raw`.
- Chrome real con H005_TEST2/H005_TEST3 verificó datos Admin exactos, 4 requisitos dinámicos, 4 previews privados existentes, estados 7/7 y 6/7, chip CURP y chip Teléfono generado, validación visible, Atrás, footer fijo, grid de dos columnas y cero overflow en 390×844, 430×932 y 768×1024. Las 12 capturas versionadas ocultan por completo previews y valores personales.
- Las seis membresías productivas tienen cero versiones de términos publicadas. El CTA permanece correctamente cerrado y el arnés ejecutó cero escrituras; no se inventó contenido legal ni una solicitud de prueba. Por esa configuración preexistente no fue posible certificar un submit live, aunque la RPC, idempotencia, documentos y navegación a Historial quedaron preservados por contrato y regresión estática.
- Google Sheets, Apps Script, solicitudes históricas, nómina, fórmulas, cálculos y conciliaciones: `NO READ / NO WRITE / NO CHANGE`.

```text
H-MEMBERSHIP-REQUEST-UI-CUTOVER-001 RESULT
Status: PASS
Files changed: Membership application UI; opt-in document tiles; generated bundle; focused static/browser tests; redacted QA evidence; Architecture Registry; changelog
Source-of-truth verdict: SAFE — membership, requirements, expediente, profile snapshot, terms and request authorities unchanged; no demo/local persistence
Invariant verdict: PASS — INV-015, INV-045, INV-050, INV-063–066 and INV-097–099 preserved
Build: PASS — bundle reproducible from 91 source files
Tests: PASS — focused/static regressions; Chrome real with two controlled users at 390/430/768
Security: PASS — private previews remain signed; RLS/RPC/identity unchanged; evidence contains no PII; Supabase writes 0
Legacy impact: READ ONLY BOUNDARY / NO READ / NO WRITE / NO CHANGE
Unexpected files changed: 0 attributable to this H; two pre-existing admin-financial evidence modifications excluded
Known limitations: all 6 membership offerings lack published terms, so live submit/Admin/History creation remains fail-closed and was not executed
Evidence: scripts/test-membership-request-ui-cutover*.js; scripts/test-required-document-uploads-browser.js; docs/qa/evidence/membership-request-ui-cutover-20260827/*
```

## 2026-08-27 — H-SUTI-INVERSION-SCREEN-001

- `Mi Financiera → Invertir` abre la nueva ruta full-screen `investment` y Atrás usa el stack vigente para volver a Mi Financiera. El HTML aprobado se convirtió a `InvestmentScreen` conservando hero guinda, sello institucional, tarjeta de tasa, facts, calculadora, monto editable, slider, seis presets, cuatro plazos, resultado navy, barras variables, secciones informativas, disclaimer y footer fijo.
- El cálculo ilustrativo es simple y exacto: `amount × 0.025`, multiplicado por meses, sin interés compuesto. Vive sólo en estado React; no usa `localStorage`, Google, Supabase, Edge, RPC, Financial Resolver ni writer. El CTA permanece informativo y no abre WhatsApp ni crea una inversión.
- ADR-070/INV-115 registran la excepción presentacional autorizada sin cambiar la autoridad legacy de inversión. Suti Préstamo, Admin y las 146 reglas/35 fondos/3 programas permanecen intactos.
- Suite estática completa `52/52 PASS`. La automatización Chrome alcanzó y capturó 390×844, 430×932 y 768×1024 después de validar defaults, los tres casos matemáticos, slider, edición directa, presets y 6/12/18/24; las capturas no muestran overflow horizontal. La ejecución fue interrumpida después de las capturas, por lo que CTA/Atrás conservan evidencia estática, no un resultado final de consola del arnés.

```text
H-SUTI-INVERSION-SCREEN-001 RESULT
Status: PASS
Files changed: Investment screen; Mi Financiera action; router; reproducible bundle/PWA; focused tests; ADR/invariant/authority/architecture/changelog/Registry; three browser captures
Source-of-truth verdict: SAFE — operational investment remains protected legacy; simulator is ephemeral presentation-only with no fallback or persistence
Invariant verdict: PASS — ADR-070/INV-115; Suti Préstamo invariants and resolver untouched
Build: PASS — bundle reproducible from 91 source files, identical SHA-256 B756CCB835313A08EEE681DD83C1A006BB8809A0BC1695435A7C8421E7075DDC
Tests: PASS — static suite 52/52; Chrome assertions and captures through 390/430/768; final harness log interrupted after captures
Security: PASS — no secrets, backend authorization surface, external navigation or productive writer added
Legacy impact: NO READ / NO WRITE / NO CHANGE
Unexpected files changed: 0; two pre-existing admin-financial evidence modifications excluded from this H
Known limitations: CTA and Atrás were verified statically; the interrupted Chrome run did not emit its final console result after producing all three captures
Evidence: scripts/test-suti-investment-screen.js; scripts/test-suti-investment-screen-browser.js; docs/qa/evidence/suti-investment-screen-20260827/*.png; static suite output 52/52
```

## 2026-08-27 — H-HOME-NEWS-AFTER-COMMITTEE-001

- Se reordenó exclusivamente la composición de Inicio a `Banner → Tu sindicato → Comité Ejecutivo Estatal → Noticias`. El bloque completo de Noticias —encabezado, acción “Ver todas”, estados y carrusel— queda después de las tarjetas del Comité.
- No cambiaron los componentes internos, contenido, rutas, navegación, repositories ni autoridades Supabase de Noticias o Comité.
- Chrome real certificó el orden completo en 390×844 y 430×932, con overflow horizontal 0. Suite estática 50/50.

```text
H-HOME-NEWS-AFTER-COMMITTEE-001 RESULT
Status: PASS
Files changed: Home block order; generated bundle/cache; focused tests; changelog/Registry
Source-of-truth verdict: PASS — news and directory Supabase authorities unchanged
Invariant verdict: PASS — owner-authorized order only; all sections and interactions preserved
Build: PASS — bundle reproducible from 90 source files
Tests: PASS — static 50/50; Chrome real 390×844 and 430×932
Security: NOT APPLICABLE — no Auth, permission, RLS, backend or data change
Legacy impact: NO INTERACTION
Unexpected files changed: 0
Known limitations: none
Evidence: scripts/test-home-banner-expansion.js; scripts/test-home-banner-expansion-browser.js; scripts/test-static-suite.js
```

## 2026-08-27 — H-HOME-BANNER-EXPANSION-001

- En Inicio se eliminó exclusivamente la franja superior de cuatro accesos rápidos: Préstamo, Credencial, Convenios y Documentos. Sus pantallas, rutas, navegación inferior y las tarjetas de “Tu sindicato” permanecen intactas.
- El carrusel de banners pasó de 122 a 224 px y ahora ocupa primero el espacio liberado. La misma altura aplica a estados loading/error/loaded; se preservaron recorte `cover`, swipe, rotación, indicadores, ampliación y enlaces seguros.
- La autoridad sigue siendo Supabase mediante `BannerRepository → public.banners/app_assets/Storage`; no hubo cambios de datos, Repository, RLS, Admin, finanzas, Google ni Apps Script.
- Chrome real certificó 390×844 y 430×932 con overflow horizontal 0, banner 224 px, franja rápida ausente e indicadores funcionales. Suite estática 50/50.

```text
H-HOME-BANNER-EXPANSION-001 RESULT
Status: PASS
Files changed: Home screen; generated bundle/cache; focused static/browser tests; changelog/Registry
Source-of-truth verdict: PASS — Supabase banner authority preserved without fallback or duplicate store
Invariant verdict: PASS — only the four owner-authorized Home shortcuts were removed; target routes remain intact
Build: PASS — bundle reproducible from 90 source files
Tests: PASS — static 50/50; Chrome real 390×844 and 430×932
Security: NOT APPLICABLE — no Auth, permission, RLS, backend or data write change
Legacy impact: NO INTERACTION / GOOGLE CALLS 0 / GOOGLE WRITES 0 / APPS SCRIPT CHANGES 0
Unexpected files changed: 0
Known limitations: banner images retain intentional `cover` cropping at the taller aspect ratio
Evidence: scripts/test-home-banner-expansion.js; scripts/test-home-banner-expansion-browser.js; scripts/test-static-suite.js
```

## 2026-08-27 — H-LOAN-QUOTE-STATE-GUARD-001

- Se reprodujo en Suti Préstamo la mezcla semántica de la captura: al cambiar el monto de `$5,000` a `$3,300`, la tarjeta conservaba importes exactos del quote anterior mientras mostraba `Actualizando…`.
- `StepSimulatorV2` ahora proyecta exclusivamente un resultado que coincide con fondo, monto y plazo actuales. Durante recálculo/error mantiene la estructura y feedback, pero no expone importes anteriores; el CTA permanece no vigente hasta confirmar el nuevo quote.
- Una respuesta `READY` cuyo monto, plazo o programa no coincide ya no cae entre ramas ni deja un spinner huérfano: falla cerrado como `SIMULATION_RESPONSE_MISMATCH` y ofrece reintento. No cambiaron Repository, RPC, Supabase, resolver, tasas, reglas, Google ni Apps Script.
- Chrome real 390×844 certificó `$5,000 → $3,300`, labels stale 0, latest quote only y mismatch `ERROR + Reintentar`; el flujo real Supabase pasó con máximo una petición concurrente y llamadas Google 0. Suite estática 49/49.

```text
H-LOAN-QUOTE-STATE-GUARD-001 RESULT
Status: PASS
Files changed: LoanScreen state projection; bundle/cache; focused browser/static tests; changelog/Registry
Source-of-truth verdict: PASS — Supabase criteria/snapshot/RPC preserved; no fallback or calculation frontend
Invariant verdict: PASS — only the exact current server quote is actionable or visible as a result
Build: PASS — bundle reproducible from 90 source files
Tests: PASS — static 49/49; focused Chrome mobile; live Supabase auto-recalculation flow
Security: NOT APPLICABLE — no auth, permission, RLS or backend change
Legacy impact: READ ONLY / GOOGLE CALLS 0 / GOOGLE WRITES 0 / APPS SCRIPT CHANGES 0
Unexpected files changed: 0
Known limitations: the broad loading harness retains a pre-existing host-sensitive 200 ms scheduling gate; focused and live browser contracts pass
Evidence: scripts/test-loan-stale-quote-browser.js; scripts/test-loan-auto-recalc-browser.js; scripts/test-static-suite.js
```

## 2026-08-27 — H-FINANCIAL-SUPABASE-CUTOVER-AUTONOMOUS-001

- Se resolvió el FAIL previo mediante un canary shadow que ejercitó el bundle Edge exacto antes de cambiar autoridad, con diagnóstico sanitizado y gate de readiness. El canary A/B pasó para 146 reglas, dos perfiles distintos y cuatro cotizaciones, sin diferencias de elegibilidad, programa, fondo, tasa, monto, plazo, fecha o visibilidad.
- El retry atómico activó Supabase como autoridad única con 3 programas, 35 fondos, 146 reglas, 2 grupos duplicados, 1 conflicto y hash `174F940E195DE5DAE595AAF798CC1B49976AA899E76D6CF141FB9D711A6E9C8A`. A/B/C/D/E/F/H/N/P fueron equivalentes; G/I/J/K/L/M/O quedaron fuera y L se clasificó como cálculo auxiliar legacy no consumido.
- `financial-legacy` v25 y `financial-criteria-admin` v10 están activos con JWT. El canary Edge y su RPC shadow se eliminaron después del PASS. Apertura, interacción y confirmación financiera reportan 0 lecturas Google; frontend math 0; Google writes 0; Apps Script changes 0.
- Admin Programas/Fondos/Reglas quedó funcional con permisos granulares, versiones, publicación, auditoría y prueba CRUD transaccional con rollback total. Responsable no autorizado, usuario normal y anónimo quedaron denegados.
- Suti Préstamo pasó RPC live, perfiles, seguridad, Chrome desktop/móvil, cuatro recálculos, odómetro continuo, blank frames 0 y stale renders 0. Las cinco regresiones Admin protegidas pasaron en Chrome real; suite estática 49/49.

```text
H-FINANCIAL-SUPABASE-CUTOVER-AUTONOMOUS-001 RESULT
Status: PASS
Files changed: financial migrations/recoveries; Edge runtime/Admin; repository/Admin financial UI; tests; governance/evidence/Registry
Source-of-truth verdict: PASS — Supabase is the single productive financial-criteria authority; Google is historical provenance only
Invariant verdict: PASS — exact imported contract; no dual authority, fallback, frontend math or historical rewrite
Build: PASS — reproducible bundle from 90 source files; both Edge bundles compiled
Tests: PASS — 49/49 static; live equivalence/security/snapshot/CRUD; public and protected Admin Chrome regressions
Security: PASS — forced RLS; service-only runtime; granular Admin RPC; unauthorized/normal/anonymous denied; secrets/PII 0
Legacy impact: READ-ONLY SOURCE SNAPSHOT / GOOGLE WRITES 0 / APPS SCRIPT CHANGES 0
Unexpected files changed: 0 after restoring regenerated evidence from protected H tasks
Known limitations: productive append after approval remains an independent owner-controlled Phase 7 validation
Evidence: docs/FINANCIAL_SUPABASE_CUTOVER_RESULT.md
```

## H-ADMIN-FINANCIAL-REQUESTS-WORKBENCH-001 — 2026-08-26

- Se cerró, sólo para desktop, la bandeja `Admin → Finanzas → Solicitudes`: cola comparativa, filtros reales, detalle lazy persistente, snapshots contractuales almacenados, documentos privados bajo demanda, términos, timeline factual, navegación continua, teclado y feedback inline. A 1024/1280 usa cola compacta; a 1440 muestra la comparativa completa; móvil conserva su flujo secuencial.
- El workbench conserva `program_requests` y sus snapshots como única autoridad. No recalcula valores históricos, no crea responsables/bulk y no consulta Google al abrir cola o detalle. Las acciones existentes permanecen conectadas, pero esta certificación read-only no mutó solicitudes.
- Con autorización explícita del owner se aplicó `20260826000200`: dry-run PASS, recovery dry-run PASS, apply/status PASS, tres RPC read-only activos, conteos protegidos sin cambio y acceso directo a importe/snapshots todavía denegado al browser.
- Chrome real pasó 430/1024/1280/1440, seguridad Super Admin/capability/normal/anónimo/cross-user, lazy loading y refresh con writes 0. Suite estática 47/47 y regresión del shell Admin PASS; Google/Apps Script/fórmulas/reglas: 0 cambios.

```text
H-ADMIN-FINANCIAL-REQUESTS-WORKBENCH-001 RESULT
Status: PASS
Files changed: finance Admin/repository/store; applied migration/recovery/apply harness; generated bundle/cache; static/browser tests; evidence/governance/Registry
Source-of-truth verdict: PASS — same program_requests/snapshots and Google legacy authorities; no duplicate store or fallback
Invariant verdict: PASS — immutable snapshots only; legacy rows without snapshot remain visibly unavailable
Build: PASS — reproducible bundle from 90 source files
Tests: static 47/47 PASS; real Chrome financial workbench and Admin shell PASS
Security: PASS — live RPC/capability/RLS matrix; direct financial columns and anonymous denied
Legacy impact: NO WRITE / NO CHANGE
Unexpected files changed: 0 attributable outside declared scope
Known limitations: no separate financial-responsible authority and no controlled owner row with stored snapshot; neither was invented
Evidence: docs/qa/H-ADMIN-FINANCIAL-REQUESTS-WORKBENCH-001-EVIDENCE.md; docs/qa/evidence/admin-financial-requests-workbench-20260826/
```

## 2026-08-27 — H-FINANCIAL-SUPABASE-CUTOVER-001

- Modelo Supabase y shadow import aplicados: 3 programas, 35 fondos y 146/146 reglas; equivalencia A/B/C/D/E/F/H/N/P PASS; G/I/J/K/L/M/O excluidos; duplicados 2 y conflicto 1 preservados.
- El primer canary posterior al cutover devolvió `502 FINANCIAL_CRITERIA_UNAVAILABLE`. Se aplicó fail-closed inmediatamente: authority `GOOGLE_SHADOW`, motores SQL legacy y ambas Edge Functions pre-cutover restaurados; runtime Google 146 reglas/seis perfiles PASS.
- Google writes 0, Apps Script changes 0, snapshots históricos preservados. Suite estática 49/49 y regresiones protegidas PASS, pero el canary de cutover obliga a `FAIL` global.
- No hubo commit ni push. Evidencia: `docs/FINANCIAL_SUPABASE_CUTOVER_RESULT.md`.

```text
H-FINANCIAL-SUPABASE-CUTOVER-001 RESULT
Status: FAIL
Files changed: shadow migration/recovery; financial Edge/frontend/Admin foundation; tests; derived Registry; failure evidence
Source-of-truth verdict: PASS fail-closed — Google restored as sole productive authority; Supabase remains shadow only
Invariant verdict: FAIL for requested cutover; recovery and historical preservation PASS
Build: PASS — reproducible bundle from 90 sources
Tests: FAIL overall — static 49/49 and protected regressions PASS; post-cutover Edge canary FAIL
Security: PASS — forced RLS; browser table access denied; service boundary verified
Legacy impact: READ ONLY / GOOGLE WRITES 0 / APPS SCRIPT CHANGES 0
Unexpected files changed: 0 after restoring generated evidence of closed H tasks
Known limitations: exact Edge integration cause remains unresolved; reactivation prohibited until shadow canary passes
Evidence: docs/FINANCIAL_SUPABASE_CUTOVER_RESULT.md
```

## H-ADMIN-REQUESTS-WORKBENCH-001 — 2026-08-26

- `Admin → Solicitudes` incorpora sólo en desktop una bandeja operativa de tabla + detalle persistente: búsqueda/filtros reales, tracking autoritativo lazy con fallback factual, documentos lazy, feedback inline, navegación continua y teclado seguro.
- `program_requests` y `ProgramRequestRepository` siguen siendo la única autoridad. La actualización usa la RPC existente, exige readback antes del éxito y se refleja en el Historial desde la misma fila; `DATA_MAPPING.md` quedó alineado con ADR-038 y no hay store, mock, `DATA`, localStorage, fallback ni solicitudes duplicadas.
- El modelo no ofrece responsable/asignación por solicitud, observación administrativa separada ni batch atómico; se reportan respectivamente `N/A`, `N/A` y `BULK_NOT_AUTHORIZED`, sin inventar UI o estados.
- Chrome/Supabase real pasó 430/1024/1280/1440, filtros, selección, detalle/timeline, Guardar y siguiente, refresh, Historial y denegaciones normal/anónima/cruzada. El entorno no tenía workflow `request` enlazable (`N/A_NO_TRACKING_FIXTURE`), por lo que no se inventó una etapa. La única write browser observada fue `update_program_request` sobre fixture reversible y el cleanup final quedó en cero.
- Móvil conserva cards, acciones y bottom navigation. Finanzas, Google, Apps Script, cálculos, snapshot, Document Workbench y shell Admin permanecen sin cambios funcionales.

```text
H-ADMIN-REQUESTS-WORKBENCH-001 RESULT
Status: PASS
Files changed: request repository/workbench; History consumer/mapping; generated bundle/cache; task/static/browser tests; evidence/changelog; derived Architecture Registry
Source-of-truth verdict: PASS — program_requests remains the single authority; no duplicated authority or fallback
Invariant verdict: PASS — authorization, identity, historical integrity, mobile contract and cross-domain boundaries preserved
Build: PASS — bundle reproducible from 90 source files
Tests: PASS — task/static suite; Registry; real Chrome/Supabase responsive/action/security matrix
Security: PASS — program_requests.write UI projection plus backend RPC/RLS; normal, anonymous and cross-user denied
Legacy impact: NOT APPLICABLE / NO WRITE / NO CHANGE
Unexpected files changed: 0 attributable to this H
Known limitations: responsible/assignment and independent admin observation are N/A; safe bulk NOT_AUTHORIZED; unavailable browser projections are explicit
Evidence: docs/qa/H-ADMIN-REQUESTS-WORKBENCH-001-EVIDENCE.md; docs/qa/evidence/admin-requests-workbench-20260826/
```

## H-ADMIN-DOCUMENT-WORKBENCH-001 — 2026-08-26

- `Admin → Documentos y credencial` incorpora exclusivamente en desktop una bandeja operativa de dos columnas a `1024px` y tres a `1280/1440`: cola filtrable, preview persistente bajo demanda, decisión contextual y navegación continua.
- Operación quedó separada de Catálogo/Requisitos/Términos/QR. El catálogo usa labels humanos, código técnico secundario y orden drag/drop/numérico con la persistencia canónica existente.
- La consulta inicial sólo trae metadata; la signed URL privada de 300 segundos se solicita para el documento seleccionado. Autoridades, Auth, RLS, Storage y capabilities existentes permanecen sin cambios; no hay store, mock, `DATA` ni fallback nuevo.
- Chrome/Supabase real pasó 1024/1280/1440 y preservación móvil 430, approve/reupload, refresh, filtros, preview, orden y denegación normal/anónima/cruzada. Todos los fixtures y objetos privados se restauraron/eliminaron con verificación final limpia.
- Bundle reproducido desde 90 fuentes; suite estática 45/45, shell regression, auditorías y Registry en `PASS`. Cache publicado como bundle `v149` y PWA `sutiapp-v93`.
- “100% del expediente” conserva la semántica actual sin invención y queda `OWNER_CLARIFICATION_REQUIRED` para definir su significado/label definitivo.

```text
H-ADMIN-DOCUMENT-WORKBENCH-001 RESULT
Status: PASS
Files changed: document repository/workbench source; generated bundle/cache versions; task tests; evidence/changelog; derived Architecture Registry
Source-of-truth verdict: PASS — same Supabase document/catalog authorities; 0 duplicate stores, caches or fallbacks
Invariant verdict: PASS — private assets, RLS, historical integrity, mobile contract and cross-domain boundaries preserved
Build: PASS — bundle reproducible from 90 source files
Tests: PASS — task/static suite 45/45; Registry; shell regression; real Chrome/Supabase matrix
Security: PASS — signed selected-only preview; UI capability plus backend/RLS denials verified
Legacy impact: NOT APPLICABLE / NO WRITE / NO CHANGE
Unexpected files changed: 0 attributable to this H; pre-existing dirty Admin artifacts preserved
Known limitations: OWNER_CLARIFICATION_REQUIRED for “100% del expediente”; no semantic invention
Evidence: docs/qa/H-ADMIN-DOCUMENT-WORKBENCH-001-EVIDENCE.md; docs/qa/evidence/admin-document-workbench-20260826/
```

## H-ADMIN-DESKTOP-SHELL-001 — 2026-08-26

- Se implementó un shell Admin exclusivo de desktop desde `1024px`, tomando `Panel administrativo.dc.html` sólo como referencia visual: sidebar oscuro agrupado, header, workspace fluido, panel contextual opcional y foundations accesibles de drawer/modal.
- El Admin móvil existente se conserva en 430×932 y 768×900. Desktop elimina únicamente en Admin el marco de 430px y la bottom nav; el resto de SutiApp no cambia de layout.
- Sidebar y menú comparten el catálogo actual de módulos y el contexto real `AdminRepository -> permissions/sectionActions`. Mobile y desktop reutilizan el mismo `view`, componentes, repositories y backend; no se copió dato o lógica demo ni se creó ruta/autoridad paralela.
- Playwright real pasó 430/768/1024/1280/1440, 12 módulos desktop con regreso, cuatro módulos móviles, proyección técnica/section ownership, drawer/modal con ARIA/foco/ESC y `productiveWrites=0`.
- Bundle reproducido desde 90 fuentes; suite estática canónica 44/44, Registry, auditoría y sintaxis fuente/bundle en `PASS`. HTML usa bundle `v148` y PWA `sutiapp-v92`.

```text
H-ADMIN-DESKTOP-SHELL-001 RESULT
Status: PASS
Files changed: SutiApp.html; app/app.jsx; app/screens-admin.jsx; app/bundle.js; sw.js; five compatible static assertions; browser harness; evidence; changelog; derived Architecture Registry
Source-of-truth verdict: PASS — same AdminRepository/Supabase authorities; 0 duplicate authorities, fallbacks or caches
Invariant verdict: PASS — INV-002/003/012/013/015/036/041 preserved
Build: PASS — bundle reproducible from 90 source files
Tests: PASS — canonical static suite 44/44; Registry suite; audit; source/bundle syntax; Playwright responsive/navigation/permissions/accessibility
Security: PASS — backend/RLS remains authoritative; desktop hides unauthorized modules; productive writes 0
Legacy impact: NOT APPLICABLE / NO INTERACTION
Unexpected files changed: 0 produced by this H; prior untracked Admin audit evidence preserved
Known limitations: module-level desktop workbenches remain separate future work; context panel/drawer/modal are foundations only
Evidence: docs/qa/H-ADMIN-DESKTOP-SHELL-001-EVIDENCE.md; docs/qa/evidence/admin-desktop-shell-20260826/
```

## H-LOAN-AUTHENTICATED-SNAPSHOT-RPC-013 — 2026-08-26

- La decisión explícita del propietario autorizó una RPC Auth únicamente para monto/fondo/plazo sobre el snapshot personalizado de 15 minutos. Google conserva autoridad y apertura/confirmación Edge; no existe fallback RPC→Edge→Google.
- `SUTI_LOAN_QUOTE_V1` quedó centralizado en un resolver SQL `numeric` usado tanto por la RPC como por Edge. La matriz live cubrió 54 casos financieros y 8 inválidos sobre dos perfiles distintos con 0 diferencias financieras, de validación o redondeo.
- Seguridad negó cross-user bidireccional, anonymous, expirado, profile mismatch, impersonation mismatch e inputs tasa/máximo; la tabla mantiene 0 lectura/escritura browser. Forward y recovery pasaron dentro de `ROLLBACK`; la migración cambió 0 filas protegidas.
- GitHub Pages público pasó en escritorio y móvil 390×844: login/PWA/READY, monto, fondo, plazo y 10 cambios rápidos; RPC 4, Edge 0, Google 0, blank frames 0 y stale renders 0 en cada viewport.

```text
H-LOAN-AUTHENTICATED-SNAPSHOT-RPC-013 RESULT
Status: PASS
Files changed: migration/recovery; Edge; repository; loan retry; bundle/PWA; tests; authority/security/migration docs; Architecture Registry
Source-of-truth verdict: PASS — Google authority preserved; snapshot/RPC remain derived
Invariant verdict: PASS — INV-088/INV-107 updated only within owner-authorized exception
Build: PASS — bundle reproducible from 90 sources; v147/repository v5/PWA v91
Tests: PASS — static 44/44; 54 financial + 8 invalid live; local Chrome; public desktop/mobile
Security: PASS — Auth-only RPC; cross-user/anonymous/expired/profile/impersonation denied; direct snapshot access 0
Legacy impact: READ ONLY — open/confirm Google preserved; interactive Google 0; Google writes 0; Apps Script changes 0
Unexpected files changed: none
Known limitations: QA did not persist a successful loan; final Google fail-closed/atomic zero-persistence path was verified without contaminating history
Evidence: docs/AUTHENTICATED_LOAN_SNAPSHOT_RPC_RESULT.md; workflow 32987656026; RPC median 142 ms/max 178 ms; public blank/stale 0
```

## H-LOAN-EXPLICIT-TRANSPORT-RETRY-012 — 2026-08-26

- La validación pública de v145 probó que el cambio de fondo podía terminar, pero el cambio de importe agotaba expiraciones o recibía `Failed to send a request to the Edge Function`. La prueba de control con QUIC desactivado reprodujo el segundo fallo, por lo que HTTP/3 no era la única causa. En ambos casos el resultado anterior permaneció visible y `googleResolutionCount` fue 0.
- El coordinador ahora clasifica únicamente mensajes inequívocos de red/transporte como reintentables. Tanto una expiración como ese error explícito repiten `loanSessionQuote` contra el mismo `snapshot_id`, con el límite existente de cinco intentos; no abren sesión, no releen Google y no alteran fórmulas. Errores financieros, de autorización o de snapshot no se convierten en fallback.
- HTML/PWA avanzan a bundle v146 y cache v90. La prueba Chrome aislada verifica por separado recuperación tras timeout (6.7 s) y tras error explícito (0.95 s), en ambos casos con `loanSessionOpen = 0`, Google = 0 y odómetros visibles.

```text
H-LOAN-EXPLICIT-TRANSPORT-RETRY-012 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-personalized-financial-session-snapshot.js; docs/PERSONALIZED_FINANCIAL_SESSION_SNAPSHOT_IMPLEMENTATION.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — mismo snapshot Supabase de 15 minutos y mismo motor Edge; sin cálculo, caché o autoridad frontend
Invariant verdict: PASS — latest intent cancela; sólo la selección vigente renderiza; máximo cinco intentos acotados
Build: PASS — bundle reproducible desde 90 fuentes con Babel Standalone 7.29.0; HTML v146 y PWA v90
Tests: PASS — suite estática 43/43; contrato snapshot; Chrome real aislado para timeout y error explícito
Security: PASS — JWT y snapshot intactos; sin headers, secretos, service_role, schema, RLS ni permisos nuevos
Legacy impact: READ ONLY — Google inicial sin cambios; cotizaciones interactivas Google 0; fórmulas y writes 0
Unexpected files changed: ninguno; auxiliares temporales ignorados y eliminados antes del commit
Known limitations: si los cinco intentos fallan, queda error controlado con el resultado anterior y Reintentar; no se inventa un cálculo local
Evidence: test-static-suite.js 43/43; test-personalized-financial-session-snapshot.js; test-loan-result-loading-browser.js (`loanSessionOpen: 0`, `google_calls: 0`)
```

## H-LOAN-BROWSER-TRANSPORT-RECOVERY-011 — 2026-08-26

- La secuencia pública posterior a H-010 confirmó que dos intentos no bastaban. La comparación controlada aisló la frontera: desde Node/HTTP 1.1, 8/8 cotizaciones alternadas respondieron 200 en 669–1,483 ms; desde Chrome/HTTP 3 algunas solicitudes se cancelaron sin aparecer en `function_edge_logs`. Las que sí alcanzaron Supabase terminaron 200 en 0.5–3.9 s. Por tanto, el bloqueo ocurre antes del gateway Edge y no en Google, snapshot, política, nómina, cálculo ni Function.
- Sin cambiar dominio, DNS, CORS, Supabase, datos o fórmulas, cada intento de transporte queda limitado a 6 s y la última selección puede usar como máximo cinco intentos con 500 ms entre ellos. Todos repiten `loanSessionQuote` con el mismo snapshot; `loanSessionOpen` y Google permanecen en 0. Cualquier cambio de fondo/monto/plazo cancela de inmediato la secuencia anterior.
- El odómetro sigue reiniciando en cada selección y conserva dígitos durante toda la recuperación. HTML/PWA avanzan a bundle v145 y cache v89.

```text
H-LOAN-BROWSER-TRANSPORT-RECOVERY-011 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-personalized-financial-session-snapshot.js; docs/PERSONALIZED_FINANCIAL_SESSION_SNAPSHOT_IMPLEMENTATION.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — mismo snapshot Supabase de 15 minutos, mismo endpoint y resultado Edge; sin caché o cálculo paralelo
Invariant verdict: PASS — latest intent cancela; sólo la selección vigente puede renderizar; duración total acotada
Build: PASS — bundle reproducible desde 90 fuentes; HTML v145 y PWA v89
Tests: PASS — Chrome aislado timeout/recovery; suite estática 43/43; matriz directa Supabase 8/8
Security: PASS — JWT, actor/contexto y snapshot intactos; no se agregaron headers, secretos ni selectores
Legacy impact: READ ONLY — Google inicial 1; cotizaciones interactivas Google 0; writes 0
Unexpected files changed: ninguno; diagnósticos temporales ignorados y eliminados al cierre
Known limitations: si los cinco transportes fallan (~32 s), queda error controlado con resultado previo y Reintentar; resolver el origen HTTP/3 exigiría intervención de proveedor o dominio alterno
Evidence: function_edge_logs; matriz HTTP 1.1/HTTP 3; test-loan-result-loading-browser.js; googleResolutionCount 0
```

## H-LOAN-SNAPSHOT-TIMEOUT-RETRY-010 — 2026-08-26

- La validación Pages posterior a H-009 reprodujo el fallo intermitente real: varias cotizaciones `loanSessionQuote` respondieron en 0.6–3.1 s, pero una llamada idéntica quedó pendiente hasta que el cliente la abortó a los 10 s. La cotización previa seguía íntegra y no hubo respuesta financiera incorrecta; faltaba recuperación automática de transporte.
- Por corrección expresa del propietario, el timeout repite una sola vez la misma selección mediante `requestLoanSessionQuote` y el mismo snapshot personalizado vigente. No ejecuta `loanSessionOpen`, no renueva el TTL, no relee Google, no cambia reglas y no acepta respuestas obsoletas. Un cambio posterior continúa abortando el intento anterior; un error no-timeout o segundo timeout conserva resultado, aviso y `Reintentar`.
- La prueba Chrome instrumenta `openLoanSession` y exige `0` aperturas/`0` Google durante la recuperación. HTML/PWA avanzan a bundle v144 y cache v88.

```text
H-LOAN-SNAPSHOT-TIMEOUT-RETRY-010 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; docs/PERSONALIZED_FINANCIAL_SESSION_SNAPSHOT_IMPLEMENTATION.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — mismo snapshot Supabase de 15 minutos y mismo motor Edge; cero autoridad o cálculo frontend
Invariant verdict: PASS — latest intent, máximo un request activo y descarte de respuesta obsoleta preservados
Build: PASS — bundle reproducible desde 90 fuentes con Babel Standalone 7.29.0; HTML v144 y PWA v88
Tests: PASS — Chrome timeout→mismo snapshot→resultado; loanSessionOpen 0; Google 0; suite estática 43/43
Security: PASS — mismo JWT/contexto/snapshot; sin selector de identidad, secreto o cambio RLS
Legacy impact: READ ONLY — apertura inicial existente; recuperación interactiva Google 0 y writes 0
Unexpected files changed: ninguno; arnés temporal ignorado y eliminado al cierre
Known limitations: la prueba Pages posterior mostró que dos intentos pueden no alcanzar el gateway; H-LOAN-BROWSER-TRANSPORT-RECOVERY-011 amplía la tolerancia sin abrir sesión ni leer Google
Evidence: test-loan-result-loading-browser.js; test-personalized-financial-session-snapshot.js; Chrome Pages instrumentado; googleResolutionCount 0
```

## H-LOAN-ODOMETER-RECOVERY-009 — 2026-08-26

- La captura del propietario demostró una regresión real: si una cotización automática fallaba, `ResultCard` reemplazaba todos los carretes por espacios vacíos, contradiciendo ADR-055. La reproducción pública exacta con la cuenta QA, `Caja Chica`, `$5,000` y `6 quincenas` respondió correctamente (`$998.33`, sin respuestas HTTP fallidas ni excepciones), por lo que no se modificó lógica financiera.
- Cada cambio válido de fondo, importe o plazo reinicia ahora los cinco odómetros inmediatamente usando el último resultado confirmado como destino visual mientras espera. La nueva cotización autoritativa conserva su ciclo propio al llegar. Un error mantiene ese resultado previo y `Reintentar`; si aún no existía resultado, los siete carretes de carga quedan visibles y detenidos después de un segundo en vez de desaparecer.
- Se actualizó ADR-055 y la cobertura Chrome para recálculo, fallo posterior a un resultado, fallo inicial, espera larga, reintento, cambios de fondo, cancelación latest-intent, timeout, reduced motion y documento oculto. HTML/PWA avanzaron a bundle v143 y cache v87.

```text
H-LOAN-ODOMETER-RECOVERY-009 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; docs/DECISIONS.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — el frontend sigue presentando exclusivamente FinancialSimulationResult; no calcula ni inventa importes
Invariant verdict: PASS — cada selección válida reinicia el odómetro, latest-intent permanece serializado y nunca hay tarjeta sin dígitos
Build: PASS — bundle reproducible desde 90 fuentes con Babel Standalone 7.29.0; node --check; HTML v143 y PWA v87
Tests: PASS — suite estática 43/43; Chrome aislado cubrió recálculo/error/reintento/no-gap; Pages reprodujo Caja Chica + $5,000 + 6 quincenas sin fallo HTTP
Security: PASS — sin cambios Auth, RLS, grants, secretos, claves, CORS o autoridad frontend
Legacy impact: READ ONLY — una sesión QA de simulación, cero Google writes y cero cambios Apps Script/Sheets/fórmulas
Unexpected files changed: ninguno; arnés temporal eliminado
Known limitations: una secuencia Pages posterior reprodujo un timeout de transporte aislado; su recuperación automática se corrige en H-LOAN-SNAPSHOT-TIMEOUT-RETRY-010
Evidence: test-loan-result-loading-browser.js; test-static-suite.js; Chrome Pages Caja Chica/$5,000/6; diff/check; Architecture Registry check
```

## H-GITHUB-PAGES-LOAN-CORS-003 — 2026-08-26

- Se reprodujo el fallo del simulador publicado: el preflight desde `https://david14081982.github.io` devolvía `403 ORIGIN_NOT_ALLOWED`, mientras los orígenes locales autorizados devolvían `204`.
- Se actualizó únicamente el Edge Secret productivo `ALLOWED_APP_ORIGINS`, conservando `http://localhost:8080` y `http://127.0.0.1:8080` y añadiendo el origen exacto de GitHub Pages. El valor no se imprimió ni se versionó.
- Chrome real sobre la URL pública confirmó login QA, overview con cinco fondos disponibles, simulación inicial, recálculo por monto, cinco respuestas CORS/Edge `204/200`, cero fallos de red, cero excepciones y logout.
- Un origen desconocido continúa en `403`; `financial-legacy`, `financial-criteria-admin` y `data-exports` continúan rechazando llamadas anónimas con `401`. No cambiaron frontend, Edge code, tasas, fondos, fórmulas, Google, RLS, permisos, datos ni Redirect URLs.

```text
H-GITHUB-PAGES-LOAN-CORS-003 RESULT
Status: PASS
Files changed: docs/AGENT_CHANGELOG.md; Supabase Edge Secret ALLOWED_APP_ORIGINS
Source-of-truth verdict: SAFE — Google/Supabase conservan sus autoridades; solo se habilitó el transporte desde el origen público exacto
Invariant verdict: PASS — cálculo server-side, JWT, RLS, actor/contexto, snapshot y cero fallback permanecen intactos
Build: NOT APPLICABLE — sin cambios de código ejecutable
Tests: PASS — CORS 204 para tres orígenes autorizados; simulación y recálculo live desde Pages; origen desconocido 403; anónimo 401
Security: PASS — allowlist exacta sin wildcard; secretos no impresos/versionados; backend sigue autenticando y autorizando
Legacy impact: READ ONLY — simulación QA autorizada, cero Google writes y cero cambios Apps Script/Sheets
Unexpected files changed: ninguno; arnés temporal eliminado
Known limitations: activación y recuperación por correo siguen fuera de esta corrección
Evidence: preflight 403 antes/204 después; Chrome Pages login→Finanzas→Préstamo→simulación→recálculo→logout
Recovery: restaurar ALLOWED_APP_ORIGINS a los dos orígenes locales previos revierte exclusivamente el acceso Pages
```

## H-GITHUB-PAGES-PUBLIC-DEPLOYMENT-002 — 2026-08-26

- Tras el bloqueo de GitHub Free para Pages en repositorios privados, el propietario autorizó expresamente hacer público `David14081982/SutiApp-private`.
- GitHub Pages se habilitó con HTTPS y workflow desde `main`; el artefacto usa una lista blanca y genera `app/supabase-config.js` durante Actions con la URL y clave publicable, sin incluir archivos locales, secretos administrativos, PII, docs, exports o backups.
- La URL productiva es `https://david14081982.github.io/SutiApp-private/`. No se modificaron dominio, DNS, Supabase Site URL, Auth redirect URLs, schema, RLS, Storage, Edge Functions, Google legacy ni código funcional.
- Chrome remoto confirmó pantalla de login, manifest y service worker `activated` con scope del proyecto. Un login QA real resolvió exactamente la fila propia por RLS y cerró sesión; HTML, bundle, configuración pública, repositories, manifest, service worker, iconos y branding respondieron HTTP 200.

```text
H-GITHUB-PAGES-PUBLIC-DEPLOYMENT-002 RESULT
Status: PASS
Files changed: .github/workflows/deploy-pages.yml; .gitignore; scripts/build-pages-site.js; scripts/test-pages-deployment.js; README.md; docs/AGENT_CHANGELOG.md; GitHub repository visibility/Pages settings/Actions secrets
Source-of-truth verdict: SAFE — Pages es entrega estática derivada; Supabase/Google y sus repositories conservan autoridad runtime
Invariant verdict: PASS — sin cambios de datos, Auth, RLS, permisos, cálculos, pantallas o navegación
Build: PASS — artefacto público reproducible mediante lista blanca
Tests: PASS — suite estática 43/43; Chrome live login UI + service worker activated; login QA + RLS own-row + logout; recursos principales HTTP 200
Security: PASS — cero secretos y cero PII reales versionados/desplegados; solo URL y publishable browser key de Supabase en runtime
Legacy impact: NOT APPLICABLE — cero lecturas/escrituras Google durante deployment
Unexpected files changed: ninguno; script temporal de Chrome eliminado
Known limitations: activación y recuperación por correo no se ejercieron; no se cambiaron Redirect URLs de Supabase
Evidence: gh repo view/pages/run; commit 8f88bfeb74cefdede7d71eafbad083618630bbd2; GitHub Actions run 32975307498; HTTPS resource matrix; Chrome service worker scope; Supabase QA login/RLS/logout
```

## H-GITHUB-PRIVATE-BASELINE-001 — 2026-08-25

- Se inicializó Git en `main` y se preparó el baseline privado sin modificar código funcional, datos, Supabase, Google legacy, hosting, dominio ni producción.
- El nombre `David14081982/SUTIAPP` ya existía con visibilidad pública y no fue tocado. Para evitar sobrescritura o publicación accidental se creó `David14081982/SutiApp-private` con visibilidad `PRIVATE`.
- `.gitignore` excluye credenciales y configuración runtime local, perfiles de navegador, uploads, capturas, logs, temporales, backups, Excel/CSV productivos y `docs/H003_AFFILIATE_RECONCILIATION.md`, que contiene PII real a nivel fila.
- `.env.example` contiene únicamente nombres requeridos y valores ficticios; `README.md` documenta configuración y ejecución local sin secretos.
- Antes del push, el detector encontró un CURP-like en el mock local y su bundle. Con autorización explícita del propietario se sustituyó por `CURP-DEMO-NO-REAL`, se regeneró el bundle y se avanzaron sus versiones de entrega sin cambiar estructura o comportamiento de pantalla.

```text
H-GITHUB-PRIVATE-BASELINE-001 RESULT
Status: PASS
Files changed: .gitignore; .env.example; README.md; app/data.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-simulator-ui-cutover.js; docs/AGENT_CHANGELOG.md; metadata Git
Source-of-truth verdict: SAFE — GitHub es copia privada versionada; no sustituye autoridades runtime ni legacy
Invariant verdict: PASS — sin cambios funcionales, datos, Auth, RLS, Storage, Google o cálculos
Build: NOT APPLICABLE — código funcional intacto
Tests: PASS — Registry preflight FRESH; stale posterior limitado a copy/fixture y documentación sin cambio arquitectónico; exclusiones críticas verificadas; bundle reproducible; secret/PII scan sobre candidatos e índice staged
Security: PASS — cero secretos y cero PII real incluidos; repositorio remoto PRIVATE
Legacy impact: NOT APPLICABLE — cero lecturas/escrituras Google o financieras
Unexpected files changed: ninguno fuera del alcance declarado
Known limitations: el repositorio público preexistente David14081982/SUTIAPP permanece fuera de alcance e intacto; producción no desplegada
Evidence: gh auth status; gh repo view; git check-ignore; git status; git diff --cached --stat; staged secret/PII scan; push y validación remota
```

## H-LOAN-LATEST-INTENT-CANCELLATION-008 — 2026-08-25

- La queja live reveló una brecha no cubierta por el cierre anterior: `latest intent wins` descartaba el render obsoleto, pero la cola seguía esperando la petición anterior. Una llamada detenida podía bloquear monto, fondo y plazo durante el timeout de infraestructura.
- Cada nueva selección ahora aborta la cotización Edge anterior mediante `AbortSignal`; fondo y plazo siguen inmediatos, monto conserva exclusivamente su debounce de 320 ms y sólo la última selección puede actualizar el resultado.
- Cada cotización interactiva queda limitada a 10 segundos. Al vencer muestra el error controlado existente con `Reintentar`; no cae silenciosamente a Google, no calcula en frontend y conserva el valor anterior del odómetro mientras actualiza. Abortar al cambiar de pantalla restaura el store a `ready`, evitando dejar Home/Finanzas atrapados en `loading`.
- HTML/PWA avanzaron a bundle v141, Repository v4 y cache v85. El origen local activo entrega esas versiones.

```text
H-LOAN-LATEST-INTENT-CANCELLATION-008 RESULT
Status: PASS
Files changed: app/financial-legacy-repository.js; app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-personalized-financial-session-snapshot.js; scripts/test-home-header-collapsed.js; docs/PERSONALIZED_FINANCIAL_SESSION_SNAPSHOT_IMPLEMENTATION.md; docs/AGENT_CHANGELOG.md; docs/architecture/*
Source-of-truth verdict: SAFE — Google continúa como autoridad y Edge usa el snapshot personalizado; cero cálculo/fallback financiero frontend
Invariant verdict: PASS — debounce de monto 320 ms, fondo/plazo inmediatos, valor anterior visible, latest intent real y error/retry preservados
Build: PASS — bundle reproducible desde 90 fuentes con Babel Standalone 7.29.0; node --check; HTML v141, Repository v4, PWA v85
Tests: PASS — suite estática 42/42; prueba Repository confirmó AbortSignal y restauración `ready`; Chrome aislado canceló una respuesta artificial de 120 s y mostró el último fondo en 296 ms; timeout controlado en 10,035 ms; Chrome live Supabase validó monto/fondo/plazo y 0 Google interactivo
Security: PASS — se conserva JWT/Auth/Edge, no se agregan secretos ni autoridad UI; AbortSignal sólo cancela el fetch del mismo actor
Legacy impact: READ ONLY / 0 GOOGLE INTERACTIVE / 0 GOOGLE WRITES / 0 APPS SCRIPT CHANGES
Unexpected files changed: ninguno dentro del alcance escrito; metadata Git ausente
Known limitations: la primera apertura continúa haciendo la única lectura Google autorizada; una pestaña que ya ejecutaba v140 requiere una recarga para cargar v141
Evidence: test-loan-result-loading-browser.js; test-loan-auto-recalc-browser.js; test-static-suite.js; HTTP localhost v141/v4; Architecture Registry check
```

## H-LOAN-ODOMETER-NO-GAP-006 — 2026-08-25

- Se eliminó el intervalo visual sin dígitos entre el carrete de carga y el odómetro del resultado. Tras sus seis vueltas y máximo de un segundo, los glifos de carga quedan visibles, enfocados y estáticos hasta recibir la cotización.
- El resultado confirmado conserva su propio ciclo del odómetro. No cambiaron fondo, monto, plazo, tasa, cálculos, Repository, Edge, Google, Supabase, Auth, RLS ni flujo de solicitud.
- ADR-055 registra la continuidad visible aprobada por el propietario. HTML/PWA avanzaron a bundle v139 y cache v83.

```text
H-LOAN-ODOMETER-NO-GAP-006 RESULT
Status: PASS
Files changed: app/motion.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; docs/DECISIONS.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — cambio exclusivamente visual; FinancialSimulationResult y autoridades financieras permanecen intactas
Invariant verdict: PASS — INV-055/057/087/088 y ADR-042/051 preservados; ADR-055 actualizado por decisión explícita del propietario
Build: PASS WITH LIMITATION — motion fuente/bundle sincronizado, node --check PASS, bundle v139 y PWA v83; Babel Standalone local continúa ausente
Tests: PASS — Chrome aislado en 100/1000/3000 ms; a 1150 ms de una espera de 3000 ms todos los tracks estaban detenidos, sin blur y visibles; suite estática completa PASS
Security: NOT APPLICABLE — sin cambios Auth/RLS/grants/RPC/secretos
Legacy impact: READ ONLY / NO GOOGLE INTERACTION / 0 WRITES
Unexpected files changed: ninguno fuera del alcance declarado; Registry ya estaba STALE por H-LOAN-INITIAL-ODOMETER-005
Known limitations: prueba de latencia con fixture local; no se consultó producción
Evidence: test-loan-result-loading-browser.js; test-loan-simulator-ui-cutover.js; node --check; Architecture Registry lookup
```

## H-LOAN-INITIAL-ODOMETER-005 — 2026-08-25

- `StepSimulatorV2` inicializa en el primer render el primer fondo `AVAILABLE`, su `suggested_amount` y el primer plazo permitido (o el mínimo personalizado) recibidos del overview autoritativo; no se agregaron montos, fondos, tasas, plazos ni cálculos locales.
- La primera selección y los cambios de fondo/plazo cotizan sin debounce. Los cambios de monto conservan 320 ms, cola serializada, descarte de respuestas obsoletas y un nuevo ciclo completo del odómetro por resultado confirmado.
- La consulta inmediata se inicia antes de construir los carretes de carga. En Chrome aislado comenzó en 14.2–122.7 ms; respuestas de 100 ms pasaron directo al odómetro real y esperas de 1–3 s conservaron carretes, error/reintento, reduced-motion, accesibilidad y cero salto de layout.

```text
H-LOAN-INITIAL-ODOMETER-005 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-loan-result-loading-browser.js; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — Google Criterios de fondos y Supabase loan_term_policy permanecen autoritativos; frontend sólo selecciona defaults recibidos y presenta FinancialSimulationResult
Invariant verdict: PASS — INV-055/057/087/088 y ADR-042/051/055 preservados; sin cálculo, mock, caché o fallback local
Build: PASS WITH LIMITATION — fuente/bundle exactos, node --check PASS, HTML bundle v138 y PWA v82; build-bundle abortó antes de escribir porque Babel Standalone no está instalado
Tests: PASS — test-static-suite 41/41; loan simulator, flexible assistance y declared payroll estáticos; Chrome aislado PASS en latencias 100/1000/3000 ms y primera llamada <200 ms
Security: NOT APPLICABLE — sin cambios Auth, RLS, grants, RPC, Edge, secretos o identidad
Legacy impact: READ ONLY / NO GOOGLE INTERACTION / 0 WRITES
Unexpected files changed: ninguno; Registry estaba FRESH al inicio y reportó sólo los cinco archivos tracked esperados antes de agregar esta evidencia; sw.js es cache shell fuera de esa lista
Known limitations: no se midió latencia productiva; los tiempos son de un fixture Chrome aislado. Registry queda STALE por hashes de esta microinteracción y no se regenera porque no cambiaron rutas, repositories, RPC, tablas, permisos, dependencias ni mappings de autoridad
Evidence: test-static-suite.js; test-loan-result-loading-browser.js; test-loan-simulator-ui-cutover.js; SOURCE_BUNDLE_EXACT_MATCH; Architecture Registry lookup
```

## H-LOAN-UX-CARDS-004 — 2026-08-25

- Se retiraron de `StepSimulatorV2` las cards “Impacto en tu quincena” y “Tu talón de pago”, junto con el editor que abría esta última. Resultado, fondos, monto, plazo, desglose, programa/fondo, CTA y pasos posteriores permanecen.
- La decisión del propietario quedó registrada en ADR-063. `affiliate_payroll_declarations`, Repository, RPC, RLS, auditoría, Edge, Google financiero y cálculos no cambiaron; las pruebas de navegador dejaron de escribir/restaurar declaraciones de nómina.
- El bundle ejecutable se actualizó sólo en el bloque delimitado `screens-loan.jsx`, se validó completo con `vm.Script`, y HTML/PWA avanzaron a `v137`/`v81`.

```text
H-LOAN-UX-CARDS-004 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-declared-payroll.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-phase7.js; scripts/test-phase7-browser.js; scripts/test-loan-auto-recalc-browser.js; docs/DECISIONS.md; docs/AGENT_CHANGELOG.md; docs/architecture/SUTIAPP_ARCHITECTURE_REGISTRY.json; docs/architecture/registry-code.json; docs/architecture/registry-data.json; docs/architecture/registry-edges.json; docs/architecture/registry-search.json
Source-of-truth verdict: SAFE — se retiró un consumidor UI; autoridades Google/Supabase y writers permanecen sin cambios
Invariant verdict: PASS — INV-083/084/085/086 y fronteras financieras permanecen; no hay cálculo ni fallback local
Build: PASS — bloque fuente/bundle sincronizado, bundle completo con sintaxis válida, HTML v137 y PWA v81
Tests: PASS — 41/41 estáticas; Chrome real con cards ausentes, simulación automática, debounce, serialización, fondos/plazos y navegación inicial; Registry FRESH y suite PASS
Security: NOT APPLICABLE — sin cambio Auth/RLS/grants/RPC/secretos; writer UI retirado
Legacy impact: READ ONLY / NO GOOGLE INTERACTION / 0 WRITES
Unexpected files changed: ninguno dentro del conjunto escrito; metadata Git ausente
Known limitations: el constructor completo requiere Babel Standalone no instalado; se usó reemplazo reproducible por marcador para el único módulo sin JSX y validación integral del bundle
Evidence: test-static-suite.js; test-loan-auto-recalc-browser.js; test-architecture-registry.py; búsquedas negativas en fuente y bundle
```

## H-ADMIN-EXPEDIENTE-VISUAL-AUDIT-001 — 2026-08-25

- La auditoría live read-only reconcilió 12,901/12,901 `affiliate_files`: vínculos correctos 12,901, ambiguos 0, incorrectos 0 y escrituras 0. El inventario contiene documentos reales y columnas históricas no documentales (`html_general` 6,629; `codigo_popup_sutiapp` 947; `condicional_popup` 947), por lo que no se autorizó borrado masivo.
- En el caso exacto reportado, los 27 se desglosan en siete `html_general`, diez `b1..b10`, dos credenciales y ocho relaciones aisladas (`address_proof`, popup, imagen principal, logotipo, talón, foto y CSV de ahorro); 16 relaciones pertenecen a ocho grupos de hash repetido. La consulta no expone rutas, URLs, contenido ni identidad.
- `Identidad y expediente` sustituyó la lista lineal por una galería responsive con miniaturas firmadas, estados, filtros de imágenes/PDF, candidatos de mismo hash, archivo histórico plegable y visor modal para imagen/PDF con acceso al original.
- La autoridad no cambió: `affiliate_files` + `private_assets` + Storage privado; el frontend sólo recibe proyección, SHA-256 y procedencia ya autorizada. No se agregó persistencia, fallback, URL pública, SQL, migración, RPC ni permiso.
- Chrome real confirmó el caso reportado: catálogo 13, obligatorios 8, avance 7/8, históricos preservados 27, tarjetas históricas 27, miniaturas 33 y `galleryReady=true`.

```text
H-ADMIN-EXPEDIENTE-VISUAL-AUDIT-001 RESULT
Status: PASS — UI y auditoría read-only; OWNER DECISION REQUIRED antes de cualquier borrado histórico
Files changed: app/affiliate-repository.js; app/screens-admin-identity.jsx; app/bundle.js; scripts/audit-unclassified-affiliate-files.py; scripts/test-affiliate-expediente.js; scripts/test-completion-queue.js; scripts/test-document-catalog-identity-browser.js; SutiApp.html; sw.js; docs/architecture/*; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: SAFE — misma autoridad Supabase/Storage; cero writes y cero fallback
Invariant verdict: PASS — INV-048/049/050/051/097/098 preservadas
Build: PASS — bundle reproducido desde 90 fuentes con Babel 7.29.0; HTML v128/PWA v72; sintaxis válida
Tests: PASS — expediente, completion queue, profile photo, master phase 1, Phase 2, H-008, Registry y Chrome live
Security: PASS — URLs privadas firmadas 300 s; RLS y grants intactos; sin secretos frontend
Legacy impact: READ ONLY / NO GOOGLE INTERACTION / NO FINANCIAL WRITE
Unexpected files changed: ninguno; dependencia temporal Babel eliminada después del build; metadata Git ausente
Known limitations: falta política de retención/clasificación autorizada para depurar físicamente históricos
Evidence: dry-run live DRY_RUN_PASS; scripts/audit-unclassified-affiliate-files.py; scripts/test-document-catalog-identity-browser.js
```

## H-LOAN-ODOMETER-MAX-1S-001 — 2026-08-25

- El efecto de odómetro de `StepSimulatorV2` termina todos sus carretes de carga y revelado en 1000 ms como máximo; se retiraron el incremento de 90 ms por columna y la repetición indefinida durante esperas largas.
- Se conservaron seis vueltas, blur exclusivo de glifos, carga/recálculo, resultado confirmado, error/reintento, accesibilidad, reduced motion, documento oculto, estructura y cero cambio de layout.
- No cambiaron importes, fórmulas, `FinancialSimulationResult`, Repository, Edge, Supabase, Google, Apps Script, solicitudes ni seguridad.
- Bundle reproducido desde 83 fuentes con Babel Standalone 7.29.0; HTML `v120`, PWA `v64`. Verificación estática, Phase 7, sincronía PWA y Chrome real aislado: `PASS`.

```text
H-LOAN-ODOMETER-MAX-1S-001 RESULT
Status: PASS
Files changed: app/motion.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-result-loading-browser.js; scripts/test-loan-simulator-ui-cutover.js; docs/DECISIONS.md; docs/LOAN_RESULT_LOADING_UX_REPORT.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: NOT APPLICABLE — solo duración de motion; autoridad financiera intacta
Invariant verdict: PASS — INV-008/015/036/055/057 preservadas
Build: PASS — 83 fuentes; bundle y service worker con sintaxis válida; v120/v64 sincronizados
Tests: PASS — loan static, Phase 7 y Chrome real; max_duration_ms=1000, loading_capped=true, layoutShift=0
Security: NOT APPLICABLE — Auth, RLS, RPC y secretos sin cambios
Legacy impact: SAFE CHANGE / NO READ / NO WRITE
Unexpected files changed: ninguno dentro del inventario verificable; metadata Git ausente
Known limitations: ninguna dentro del alcance solicitado
Evidence: scripts/test-loan-result-loading-browser.js; docs/LOAN_RESULT_LOADING_UX_REPORT.md
```

## H-FINANCIAL-VISIBILITY-001 Google Auth — 2026-08-24

- **Cierre vigente:** `PASS`. Proyecto aislado `expanded-talon-506522-r7`; Picker concedió a `soporte.sutiapp@gmail.com` sólo `drive.file` sobre `SutiApp Final`. OAuth JSON y API key temporal eliminados; tres secretos almacenados exclusivamente en Supabase Edge Secrets.
- `financial-criteria-admin` v6 escribe exclusivamente P por Sheets API y `financial-legacy` v15 lee P por la misma identidad mínima; ambas están `ACTIVE` con JWT obligatorio.
- P1 fue inicializada como `VISIBILIDAD SUTIAPP`. La prueba fila 104 pasó `AUTO → MOSTRAR → OCULTAR → AUTO`, con tres auditorías confirmadas, A:O modificadas=0, M=false y estado final `SCHEDULED/AUTO`.
- Chrome real confirmó 146 criterios, 146 controles, tres modos y motivo obligatorio. Suite negativa: usuario común/anónimo/fingerprint inválido denegados y Google writes=0.
- Las notas de bloqueo HTTP 403 que siguen documentan intentos anteriores y quedan supersedidas por este cierre.

- Apps Script API identificó inequívocamente el deployment v8 de visibilidad; no se enviaron credenciales a deployments ambiguos.
- GET con la cuenta de servicio `bot-sheets@whatsapp-bot-sutiapp.iam.gserviceaccount.com` y sólo `userinfo.email`: HTTP 403. GET humano con sólo identidad: HTTP 403.
- El mínimo probado que devuelve HTTP 200 es `drive.file` + `script.webapp.deploy`; scopes de identidad no son suficientes y no se conservará el refresh token amplio del propietario.
- `financial-criteria-admin` quedó preparado para renovar OAuth exclusivamente en backend mediante tres Edge Secrets y enviar Bearer al writer; ausencia/rechazo de credencial falla cerrada.
- Consentimiento real de `soporte.sutiapp@gmail.com` con los dos scopes exactos: Web App v8/v9 HTTP 403 y Sheets API A1:P1 HTTP 403. Tokens descartados en memoria; Edge Secrets OAuth 0; Google writes 0.
- El deployment se restringió de `ANYONE_ANONYMOUS` a `ANYONE` en v9, conservando URL, `USER_DEPLOYING` y Code.gs SHA-256 `9451e3ed315daa38e6f8759d8037ec5f7adf77c99b26b8ebe1ae5fea39eb9c32`.
- Cierre `OWNER_ACTION_REQUIRED`: falta consentimiento OAuth único de una identidad técnica dedicada. Google writes 0; P, M y A:O sin cambios; secretos almacenados 0.

## H-LOAN-PAYROLL-IMPACT-003 — 2026-08-24

- El propietario autorizó Supabase como autoridad exclusiva de percepciones/deducciones quincenales declaradas y el 30% sólo como referencia informativa. ADR-050 e INV-083–086 separan este dato de Google financiero, nómina oficial, elegibilidad y aprobación.
- Se añadió `affiliate_payroll_declarations` con PK/FK, constraints, RLS forzada, cero grants directos, RPC de lectura/escritura/impacto, control optimista de versión, auditoría del actor real y denegación de escritura durante impersonación.
- Suti Préstamo sustituye los placeholders por el contrato Claude completo: barra segmentada, proporción, descuento Google, remanente, tarjeta de talón y editor accesible; estados `EMPTY/READY/ERROR/LOADING` permanecen visibles sin `DATA`, `nominaStore` o almacenamiento local.
- `financial-legacy` conserva intactas sus fórmulas y adjunta la proyección Supabase sólo después de resolver `paymentPerPeriod`. Cloud v9 `ACTIVE` con `verify_jwt=true`; bundle v103/PWA v47.
- Evidencia final: migración/RLS/grants `PASS`, owner/cross-user/anónimo/direct-table `PASS`, recovery DDL con `ROLLBACK` `PASS`, Chrome real editor+impact+flujo `PASS`, 0 declaraciones/0 fixture QA al cierre y Google writes `0`.

## H-FINAL-APPROVED-LOAN-EXPORT-WRITER — 2026-08-23

- Aplicadas migraciones `20260823000100/00101` con `financial_request_export_audit`, RLS forzada, RPC service-only endurecida por hash/estado, snapshot A:AL inmutable y estados `ready_for_handoff/in_progress/handed_off/failed`; 947 afiliados, 0 solicitudes y 0 referencias legacy preservados.
- `financial-legacy` quedó ACTIVE v8 con JWT y coincide byte/SHA-256 con repo (32,735 bytes). Secrets del writer se sincronizaron sin exposición. Apps Script aislado quedó deployment v6 con LockService, 38 headers, registry UUID/hash/fila y read-back exacto.
- A–J aislada PASS: doble clic/retry/concurrencia 0 duplicados; timeout después del append se recupera. Live negativa PASS: 401 anónimo, 403 normal, 404 Admin para UUID inexistente, RLS audit vacía.
- Admin conserva Claude UI y añade estados/error de negocio/retry; bundle v91/PWA v36. Browser financiero real PASS sin mock, cálculo local ni Google directo.
- No se inventó E2E: Supabase tiene 0 solicitudes financieras. `Historial de solicitudes` sigue terminando en fila 2237 y registry tiene 0 datos; Google rows written 0, Criterios 0, amortización/pagos 0. Cierre `OWNER_DECISION_REQUIRED` para autorizar una solicitud TEST que pueda permanecer en el histórico.

## H-FINANCIAL-EDGE-DEPLOY-UNBLOCK — 2026-08-23

- Se diagnosticó el 403 sin modificar datos: project ref/link correctos (`jsucdyothkuptosvskqf`), proyecto `SUTIAPP` saludable y token local autorizado disponible pero no exportado al proceso; el CLI había caído en una sesión global antigua.
- Se cargó la credencial únicamente en memoria, sin imprimirla ni guardarla en Git. No fue necesario logout/login, relink ni nuevo PAT.
- Se configuraron exclusivamente los secretos read-only de criterios y `ALLOWED_APP_ORIGINS` con orígenes exactos; `FINANCIAL_LEGACY_API_URL/TOKEN` siguen ausentes y el writer de Historial permanece deshabilitado.
- `financial-legacy` se desplegó desde el código actual y quedó `ACTIVE` en cloud v6 con `verify_jwt=true`. La descarga API post-deploy coincidió por SHA-256 y tamaño (25,172 bytes) con el source local; CORS respondió 204 y el overview autenticado 200 desde el origen local oficial.
- La matriz productiva A–I pasó 9/9, incluido cambio temporal de sindicato/categoría, refresh inmediato, múltiples fondos, perfiles NULL y sin fondo; el dato temporal quedó restaurado. RLS denegó anónimo/normal y autorizó Admin según contrato.
- Google writes `0`; `Criterios de fondos`, `SutiApp Final`, Apps Script y lógica financiera no fueron modificados.

## H-FINANCIAL-FRONTEND-FULL-CUTOVER — 2026-08-23

- Se implementó el resolver read-only `Auth → affiliate efectivo → categoría+sindicato → Criterios de fondos → FinancialSimulationResult`, con matching conjunto, estados de disponibilidad, múltiples fondos, semántica de meses/quincenas, límites backend y `$15 por pago` server-side.
- Dashboard, Suti Préstamo, bottom sheets, productos financiables, Terrenos, Historial, Admin Solicitudes/Finanzas y Admin Fondos quedaron conectados o proyectados desde su autoridad real; se retiró copy técnico/placeholder y se preservó la estructura Claude.
- Evidencia local: bundle 76 fuentes `v90`/PWA `v35`, Deno `PASS`, tres suites estáticas `PASS`, lectura real de 146 reglas y muestra de cálculo exacta; Google writes `0`.
- Supabase rechazó configurar secrets y desplegar Function con 403 por privilegios. La Edge cloud v3 no cambió; pruebas A–I, refresh real y RLS post-deploy quedan `NOT EXECUTED`. Ver `docs/FINANCIAL_FRONTEND_FULL_CUTOVER_REPORT.md`.

## H-PHASE7-LOAN-EXPORT-BLOCKERS — 2026-08-22

- Auditoría read-only live: D quedó demostrado por categoría salvo la contradicción `Confianza`; M quedó demostrado desde sindicato; `6 meses` significa duración de seis meses y 12 pagos quincenales, pero el encoding nuevo de G sigue parcial.
- `FinancialSimulationResult` conserva autoridad Google y semántica completa, pero su productor no está demostrado/configurado end-to-end ni el resultado aprobado se persiste en `program_requests`.
- Supabase conserva 947/947 afiliados y el hash fijo; no contiene las elecciones financieras calculadas de categoría/sindicato. No se aplicó migración por ausencia de copia 1:1.
- Y y la obligatoriedad O:W permanecen sin regla declarativa. Writer deshabilitado; Google writes `0`; `SutiApp Final` y Apps Script sin modificación.
- Evidencia: `docs/LOAN_EXPORT_BLOCKER_RESOLUTION_REPORT.md`.

## H-LOAN-SIMULATOR-UI-CUTOVER — 2026-08-22

- El paso Monto de Suti Préstamo adoptó el contrato visual `StepSimulatorV2`: tarjeta guinda, pago por periodo, monto/slider, plazo, resumen de cuatro métricas, desglose, fondo/programa, talón e impacto preservados.
- `FinancialSimulationResult` se valida completo en navegador y Edge Function. No se calcula ni completa tasa, interés, pago, total, gasto, límites, plazo, fondo o elegibilidad; error/incompletitud produce estado controlado.
- La presentación soporta `$15 × número de pagos` únicamente desde el resultado recibido. Talón e impacto están visibles y desactivados, sin `localStorage` ni decisión local de elegibilidad.
- Destino, Documentos, Resumen y Phase 7 permanecen intactos. Google Sheets y Apps Script: `NO MODIFICATION`; migraciones/RLS: `NOT APPLICABLE`.
- Bundle `v87`/PWA `v32`. Suite estática completa y Chrome real `PASS`; cero mock, tasa local o request Google directo. Evidencia: ADR-042 y `docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md`.

## H-ADMIN-DECISIONS-CUTOVER — 2026-08-22

- Se ejecutaron las cuatro recomendaciones aprobadas como un solo bloque: segmentación, roles técnicos, frontera financiera híbrida y Sindicato/estructura Claude.
- Diez módulos quedaron desbloqueados: cinco `PRODUCTIVE_SUPABASE` y cinco `PRODUCTIVE_HYBRID`; `OWNER_DECISION_REQUIRED=0`. Fondos conserva `BLOCKED_FINANCIAL_LEGACY`.
- Migraciones `20260822000400`/`00410` y hardening `00411` aplicadas: roles/RPC, 20 segmentos, acceso a pantallas, audiencias de empresas, presentación financiera no monetaria, workflows/tracking, cuatro pantallas Sindicato, perfiles y beneficios de Convenios. RLS forzada, visibilidad padre-hijo y recovery condicionado.
- H005_TEST sigue como único principal; TEST2/3 continúan normales. Prueba reversible de CRUD/denegación/cleanup y Chrome real `PASS`.
- `localStorage`, `DATA` y mocks dejaron de ser autoridad en las rutas productivas. Navegación, menús, formularios y estructura Claude permanecen en código; su writer local quedó neutralizado.
- Bundle `v86`/PWA `v31`, 76 fuentes. Google financiero y Apps Script: `NO MODIFICATION`.
- Evidencia: ADR-041 y `docs/ADMIN_REMAINING_MODULES_REPORT.md`.

## H-ADMIN-REMAINING-MODULES — 2026-08-22

- Se eliminaron los 13 estados genéricos: 1 `PRODUCTIVE_SUPABASE`, 1 `PRODUCTIVE_HYBRID`, 1 `BLOCKED_FINANCIAL_LEGACY` y 10 `OWNER_DECISION_REQUIRED` con causa verificable.
- La cola empresarial de pop-ups usa `company_popup_proposals`, RLS forzada, validación tenant/plan/asset, revisión RPC y borrador deshabilitado al aprobar; Repository/store/UI no conservan autoridad local.
- Finanzas Admin proyecta `program_requests` y espera escrituras remotas; depósito, tasas, saldos, amortizaciones y reglas permanecen aislados en Google Phase 7.
- Se preservaron las 25 tarjetas y las UI fuente Claude. Una regresión demostrada del CRUD visual —dos inputs React podían perder el primer cambio— se corrigió con actualización funcional de estado.
- Bundle `v85`/PWA `v30`, 74 fuentes, migración live, suites estáticas, navegador completo y flujo profundo reversible `PASS`. Legacy financiero: `NO MODIFICATION`.
- Evidencia y decisiones: `docs/ADMIN_REMAINING_MODULES_REPORT.md`, ADR-040.

## H-ADMIN-FULL-PRODUCTIZATION — 2026-08-22

- Se preservaron las 25 tarjetas Claude del panel; 12 módulos con autoridad/permisos backend permanecen operativos y 13 prototipos quedaron identificados como `EN PREPARACIÓN`, sin abrir writers `adminStore/localStorage`.
- Planes dejó de usar permisos locales: `company_portal.write` controla la UI y todas las mutaciones esperan el resultado remoto antes de confirmar o cerrar; carga y error tienen estados explícitos.
- Se retiró copy técnico visible de Admin, Branding, contenido visual, Noticias, Marketplace y Membresías, sin cambiar estructura, navegación o interacción.
- Bundle `v84`/PWA `v29`: 69 fuentes; suite estática completa 22/22, auditoría, protección Claude y navegador real con H005_TEST `PASS`. Sin migraciones, datos, secretos o interacción con Google financiero; temporales del navegador eliminados.
- Evidencia: `docs/ADMIN_FULL_PRODUCTIZATION_REPORT.md`.

## H-PROFILE-PHOTO-CUTOVER-GLOBAL — 2026-08-22

- Reutilizada la relación MASTER ASSET EVACUATION `affiliate_files(profile_photo, Photo/DK)` para 487 fotos privadas; 0 descargas, 0 migraciones y 0 escrituras remotas.
- `AffiliateRepository.getProfilePhoto()` concentra validación de relación, firma Storage, caché en memoria por principal y bloqueo de ambigüedad; Auth limpia caché en login/logout.
- Header, Perfil, Credencial, Admin e impersonación consumen la misma proyección; `Avatar` conserva geometría Claude y vuelve a iniciales ante ausencia/error visual.
- Reconciliación live y Chrome multiusuario: 487 con foto, 460 sin foto, 0 ambiguas, tres cuentas PASS, anónimo/cross-user denegados y Admin autorizado.

## FRONTEND BOOT RECOVERY — 2026-08-22

- Se reprodujo el shell vacío en Chrome real sobre `http://localhost:8080/SutiApp.html`: el primer error fue `SyntaxError: Unexpected token '<'` en `app/bundle.js`, causado por JSX crudo concatenado desde `app/tweaks-panel.jsx` cuando el generador se ejecutó sin Babel.
- `scripts/build-bundle.js` ahora valida sintaxis antes de escribir y aborta sin sobrescribir el bundle si falta la transformación requerida. Se reconstruyó de forma determinista desde 67 fuentes con Babel Standalone local verificado; `node --check` y la prueba de no sobrescritura pasan.
- Se publicó `bundle.js?v=79` y cache PWA `sutiapp-v24`. No se cambió ninguna pantalla fuente, dato, migración, RLS, configuración de Supabase ni Google legacy; tampoco se añadió mock, `DATA`, `localStorage` o fallback.
- Chrome real confirmó login `H005_TEST`, Home, navegación inferior, Perfil, Convenios, Finanzas, Admin, refresh, logout y regreso al login. Auth, DB y Storage alcanzaron Supabase cloud; Finanzas conservó el adaptador cloud autorizado y su estado controlado pendiente de configuración Phase 7, sin autoridad financiera local.
- Regresión estática acumulada: 17 suites `PASS`; auditoría del repositorio `PASS`; preservación Claude UI `PASS`; seguridad y fuente de verdad `PASS`. El MASTER PLAN no se reanudó durante esta recuperación.

## H-000 — 2026-08-20

**Objetivo:** establecer gobierno del repositorio antes de cualquier integración con Supabase.

**Alcance:** auditoría de solo lectura; creación de `AGENTS.md`, documentación, Skills locales y auditoría estática no destructiva. Sin cambios en `app/`, `SutiApp.html`, `sw.js`, datos, UI, APIs, Google Sheets, Apps Script o Supabase.

**Hallazgos principales:** frontend estático basado en globals; bundle precompilado; mocks ejecutables; persistencia extensa en `localStorage`; auth/permisos simulados; JSON lateral y almacenamiento local mezclados para imágenes; service worker con caché offline; varios conflictos de autoridad.

**Decisiones:** solo ADR-001 a ADR-010 aportadas por el propietario. Autoridades desconocidas permanecen `UNRESOLVED` o `SOURCE OF TRUTH CONFLICT`.

**Evidencia:** `docs/INITIAL_REPOSITORY_AUDIT.md`, `docs/SOURCE_OF_TRUTH.md` y salida de `scripts/audit.ps1`.

**Validación:** las seis Skills pasan validación estática de nombre/frontmatter, archivo `agents/openai.yaml` e invocación `$skill-name`. El validador oficial `quick_validate.py` quedó `BLOCKED` porque el entorno no incluye `PyYAML` y H-000 no autoriza instalar dependencias. `audit.ps1 -Check all` terminó `PASS` con `REVIEW REQUIRED`: sources 168, mocks 30, architecture 275, legacy 172 y security 180 coincidencias para clasificación.

**Comportamiento funcional:** `NOT APPLICABLE` para build/tests porque no se cambió ningún archivo funcional y el repositorio no contiene sistema de build/test reproducible. Se verificaron fecha, tamaño y SHA-256 de entradas funcionales clave; quedan como baseline posterior a H-000.

## H-001 — 2026-08-21

**Objetivo:** auditar identidad, usuarios, Auth, roles, permisos e impersonación antes de Supabase.

**Alcance:** lectura completa y trazabilidad del frontend; diseño conceptual documentado en `H001_IDENTITY_AUTH_AUDIT.md`; actualización de estados propuestos en `SOURCE_OF_TRUTH.md`. Sin cambios en `app/`, bundle, Supabase, dependencias, SQL, datos ni sistemas Google.

**Hallazgos:** afiliado `DATA.user`, viewer de segmentación y sesiones admin/empresa son representaciones distintas; `financeStore.userContext()` mezcla fuentes; Auth/roles/permisos actuales dependen de `localStorage`; no existe sesión de afiliado real; foto y banco carecen de asociación a identidad.

**Propuesta:** una entidad conceptual de afiliado, sin `profiles` separado inicialmente, y vínculo opcional a Supabase Auth; administradores/empresas con asignaciones técnicas aparte; impersonación autorizada en backend con actor y contexto preservados. Todo permanece `PROPOSED — DECISION REQUIRED`.

**Validación:** `scripts/audit.ps1 -Check all` terminó con exit code `0`, `AUDIT STATUS: PASS` y `VERDICT: REVIEW REQUIRED`; las coincidencias estáticas fueron clasificadas en la auditoría H-001. Los SHA-256 de ocho entradas funcionales (`SutiApp.html`, `sw.js`, bundle y stores críticos) coinciden con el baseline previo: comportamiento funcional sin cambios. No se añadieron `.env`, SQL ni archivos de implementación Supabase.

**Resultado:** H-001 `PASS` como auditoría/diseño. La seguridad actual es `FAIL`; la integración, migración, RLS e impersonación quedan `BLOCKED` hasta aprobar las cinco decisiones enumeradas y ejecutar las H posteriores.

## H-002 — 2026-08-21

**Objetivo:** perfilar en modo read-only la fuente histórica real de afiliados antes de diseñar schema o Supabase.

**Decisiones recibidas en ese momento:** H-001 aprobada; ADR-011 a ADR-016 registraron la autoridad entonces declarada, entidad `affiliate`, semántica de email, separación de autorización técnica, impersonación de 30 minutos y obligación de `DATA_MAPPING.md`. La autoridad fue sustituida después por decisión expresa del propietario; véase la reanudación al final de esta entrada.

**Investigación externa:** Google Drive identificó `SutiApp Final` como workbook vigente y actualizado el mismo día. La metadata de 98 pestañas y lecturas centinela no expusieron una tabla maestra de afiliados ni `numero_control`; `App: Logins` solo registra tiempo/email/aceptación. Dos hojas antiguas con columna `CONTROL` fueron clasificadas como candidatas no autoritativas.

**Cambios:** se crearon `H002_AFFILIATE_SOURCE_PROFILE.md` y el roadmap `DATA_MAPPING.md`; se actualizaron decisiones, fuente de verdad y estado de H-001. Cero cambios funcionales y cero escrituras en Google.

**Resultado intermedio, posteriormente sustituido:** `BLOCKED — SOURCE OF TRUTH UNRESOLVED`. No se continuó a schema, SQL, Supabase, importación o Auth. La reanudación con el Excel autorizado reemplaza este estado, no su evidencia histórica.

**Validación:** `scripts/audit.ps1 -Check all` terminó con exit code `0`, `AUDIT STATUS: PASS` y `VERDICT: REVIEW REQUIRED`. Los hashes de siete entradas funcionales coinciden con el baseline H-001; no aparecieron `.env`, SQL ni archivos Supabase. Los únicos seis archivos modificados son los documentales declarados y no contienen valores de las filas personales inspeccionadas.

### H-002 reanudada — fuente sustituida por decisión del propietario

El propietario sustituyó la designación anterior y declaró `Usuarios SUTIAPP.xlsx` como única autoridad del padrón. Se descartaron `SutiApp Final` y cualquier CSV como fuentes de afiliados. La hoja `Usuarios`, fijada por SHA-256 `F4BA18ABE82B148ED65737DB16074303627F96D37FA6F9F025E0A10649BD9591`, fue perfilada read-only respetando sus 947 ordinales.

**Resultado final:** H-002 `PASS`. Se documentaron 947 registros, calidad de `Número de control`, clasificación completa de email, grupos seudónimos, ganadores por orden, 187 columnas, mapping preliminar, riesgos e invariantes. El Excel no se modificó; no se creó Supabase, SQL, schema, Auth ni migración. H-003 solo se recomienda.

**Validación final:** SHA-256 del Excel intacto; 7/7 archivos runtime sin cambio; `scripts/audit.ps1 -Check all` terminó con exit code `0`, `AUDIT STATUS: PASS` y `VERDICT: REVIEW REQUIRED`; cero emails raw en los documentos H-002; cero `.env`, SQL o archivos Supabase. Las columnas financieras quedaron `READ ONLY / REQUIRES AUDIT`, sin interpretar cifras ni alterar el legacy.

## H-003 — 2026-08-21

**Objetivo:** reconciliar read-only las anomalías de identidad de H-002 y preparar contratos conceptuales de importación, frontend y `AffiliateRepository`.

**Decisión recibida:** `numero_control` se almacena como `TEXT / STRING` preservando el raw; la unicidad no queda aprobada. Se registró como ADR-017 e INV-017.

**Resultado:** `PASS` como auditoría/diseño. Los 13 grupos duplicados se clasificaron en 12 `SAME_PERSON_LIKELY` y 1 `DIFFERENT_PERSON_LIKELY`; las nueve filas vacías quedaron `UNRESOLVED` sin matches fuertes; los tres valores textuales se clasificaron `LIKELY_EXPORT_FORMATTING`. Se mantuvieron 904 candidatos Auth y se catalogaron 187/187 columnas.

**Contratos:** se documentaron importación conceptual con UUID/trazabilidad, mapeo completo de consumidores del frontend, interfaz conceptual `AffiliateRepository` y opciones de staging/unicidad. Ningún contrato es schema o autorización de migración.

**Legacy/seguridad:** Ahorro y Préstamos permanecen `READ ONLY / REQUIRES AUDIT`; no se interpretaron importes ni reglas. La evidencia nominal solicitada se limita a filas anómalas y el informe H-003 queda marcado como documentación restringida.

**Cambios:** solo `H003_AFFILIATE_RECONCILIATION.md` y gobierno documental. Cero cambios en app, bundle, Excel, Google, Supabase, Auth, SQL, `.env`, migraciones o dependencias.

**Validación final:** hash del Excel intacto; recomputación `PASS` para 947 filas, 187 columnas, 13 grupos/28 filas duplicadas, nueve vacíos, tres textuales, 13 clasificaciones y 10 filas de los cinco grupos de email. La tabla contiene 187/187 posiciones secuenciales y solo categorías permitidas. Los siete hashes runtime coinciden con H-002; no aparecieron `.env`, SQL ni artefactos Supabase. `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\audit.ps1 -Check all` terminó con exit code `0`, `AUDIT STATUS: PASS` y `VERDICT: REVIEW REQUIRED` por hallazgos estáticos preexistentes ya clasificados.

## H-004 — 2026-08-21

**Objetivo:** conectar Supabase, crear la entidad autoritativa `public.affiliates`, importar los 947 afiliados y dejar la base segura para Auth sin crear cuentas.

**Implementación:** cliente Supabase con configuración pública generada/ignorada, `AffiliateRepository` único, migración versionada, RLS deny-by-default e importador administrativo reproducible. El service worker dejó de cachear respuestas cross-origin o configuración Supabase.

**Datos:** Excel con hash aprobado → 947 procesadas → 947 insertadas → 947 destino; 0 rechazadas, 0 perdidas y fingerprint completo coincidente. Se preservaron 9 controles vacíos, 13 grupos/28 filas con control duplicado y 904 elegibles Auth.

**Seguridad:** `numero_control` es `text`, nullable y no unique; RLS habilitada/forzada; `anon` sin SELECT; policy autenticada por `auth.uid() = auth_user_id`; 0 cuentas Auth y 0 vínculos. Secret Key, token y contraseña quedaron solo en `supabase.env` ignorado y memoria de procesos administrativos.

**Legacy/UI:** cero cambios en Google, Ahorro, Préstamos o cálculos. Ninguna pantalla se migró y no se introdujo fallback Supabase→`DATA`/`localStorage`.

**Cierre final:** H-004 `PASS`. La verificación remota read-only confirmó `public.affiliates`, 947 filas, `numero_control` `text`, 9 controles vacíos, 13 grupos/28 filas duplicadas, RLS habilitada y forzada, y elegibilidad Auth `904 eligible / 28 missing_email / 10 invalid_email / 5 duplicate_email`. Permanecen 0 cuentas Auth y 0 vínculos `auth_user_id`.

**Revisión arquitectónica:** `APPROVED`. `AffiliateRepository` consulta Supabase sin fallback productivo a `DATA`, mocks o almacenamiento del navegador; el escaneo de valores secretos fuera de los archivos ignorados dio 0; Google legacy quedó `READ ONLY / NO INTERACTION`. `scripts/test-h004.js` y `scripts/audit.ps1 -Check all` terminaron con exit code 0. H-005 no fue iniciada.

## H-005 — 2026-08-21

**Objetivo:** reemplazar la autenticación simulada del afiliado con login real de Supabase Auth, sesión persistente, vínculo inequívoco y logout real, sin rediseñar ni migrar otros dominios.

**Implementación:** `AffiliateAuth` controla bootstrap, login, restauración, errores y logout; el shell se monta solo después de resolver `AffiliateRepository.getCurrentAffiliate()` por `auth.uid()` → `auth_user_id`. La pantalla conserva el diseño general e incluye email, contraseña y recuperación deshabilitada/preparada. El botón anterior de Perfil ahora ejecuta logout Supabase.

**Cuenta controlada:** el propietario autorizó una única fila elegible. Se creó exactamente 1 cuenta Auth confirmada y se vinculó por UUID exacto; no se generaron cuentas masivas, contraseñas inventadas ni emails adicionales. Los otros 946 afiliados permanecen intactos y los usuarios sin Auth continúan existiendo.

**Validación:** pruebas remotas reales confirmaron contraseña incorrecta rechazada, login, refresh, logout y revocación del refresh; RLS permitió la fila propia, filtró una fila ajena y denegó anónimo. Chrome headless confirmó login UI, contexto por sesión, persistencia después de recarga, botón de logout y permanencia fuera tras recargar. Pruebas unitarias cubren sin vínculo, inelegibilidad y error de conexión.

**Alcance pendiente:** Perfil, TopBar, Credencial y demás consumidores visuales aún pueden leer `DATA.user`, pero no autentican ni abren el shell. Recuperación de contraseña, activación gradual de candidatos, administración e impersonación quedan fuera de H-005. Google legacy no fue leído ni modificado.

**Resultado final:** H-005 `PASS`. La reconciliación remota final conserva 947 afiliados y confirma exactamente 1 cuenta Auth y 1 vínculo. El `sutiapp-architect-reviewer` emitió `APPROVED`; no hay bloqueos ni se inició la siguiente H.

## H-006 — 2026-08-21

**Objetivo:** mostrar en la demo la misma fila real del afiliado autenticado en TopBar, Inicio, Perfil y Credencial, conservando el diseño y sin ampliar a dominios financieros o Google.

**Implementación:** `AffiliateAuth` construye una sola proyección in-memory después de `AffiliateRepository.getCurrentAffiliate()`. Las cuatro áreas prioritarias consumen esa proyección, preservan `numero_control` como texto raw y muestran `historical_email_raw` sólo como contacto. Valores ausentes usan `—`; sin foto autoritativa permanece el avatar placeholder. Se retiraron de estas áreas foto/banco de `localStorage` y montos mock del encabezado.

**Validación:** bundle regenerado; caché PWA incrementada; pruebas locales H-005/H-006 `PASS`. Chrome headless con la única cuenta H-005 confirmó contraseña incorrecta, login real, mismo `affiliate.id` y misma proyección nombre/control en Inicio, Perfil y Credencial, refresh, logout y permanencia fuera tras recargar. No se imprimieron valores personales ni secretos.

**Alcance pendiente:** lectores mock en `finance-store.jsx`, `screens-financiera.jsx`, `screens-loan.jsx` y `screens-marketplace.jsx` son `PENDING H-LATER`. Ahorro, Préstamos, banco, foto autoritativa, recuperación de contraseña, Admin y activación masiva no se implementaron. Google legacy quedó `NO INTERACTION`.

**Cierre:** H-006 `PASS`. El `sutiapp-architect-reviewer` emitió `APPROVED`: 0 lectores de identidad `DATA.user` y 0 stores locales de foto/banco en las pantallas migradas; fuente y bundle corresponden; RLS, sesión y control de acceso real volvieron a pasar. No existe `WORK_QUEUE.md`, por lo que no se inicia otra H automáticamente.
## H-007 — 2026-08-21

**Objetivo:** crear e importar los dominios independientes `SUPABASE_NOW`, conectarlos a la UI y retirar sus lectores mock, sin intervenir Google financiero.

**Perfilado read-only:** se inspeccionaron rangos bounded de `SutiApp Final`. Se fijó un snapshot SHA-256 `80910E831B93C324B55B3E10A225999B122EB6FBC1826F83FD8BA49A8D4ED915` con 60 entidades significativas: Directorio 30, Minutas 5, Descargas/Normas 8 y Finanzas informativa 17. Doce filas físicas vacías fueron clasificadas, no eliminadas como entidades existentes. No se descargaron archivos ni se escribió Google.

**Implementación:** migración/recovery versionados, cuatro tablas con RLS público read-only, importador administrativo idempotente y cuatro repositorios Supabase. Inicio y los cinco módulos visuales consumen una capa in-memory sin fallback; `DATA.comite` salió del runtime y `sindicatoStore` excluye los módulos migrados. Bundle y caché PWA fueron regenerados.

**Reconciliación:** 60 fuente, 60 procesadas, 60 insertadas, 0 rechazadas, 60 destino, 0 perdidas y fingerprints coincidentes. Lectura pública remota confirmó 30/5/8/17. Chrome headless confirmó exactamente 30 integrantes y bloques `comite=30`, `normas=2`, `minuta=5`, `finanzas=17`, `formatos=6`, manteniendo H-005/H-006.

**Legacy y bloqueo individual:** `Secretaría de finanzas!T:V` quedó fuera del snapshot/schema. No se tocaron Ahorro, Préstamos, nómina, amortizaciones, fondos, reconciliaciones, queries, Apps Script ni fórmulas. Catálogos quedó `BLOCKED` porque `Choice` e `Íconos` mezclan segmentación, comercio y estados financieros; no se creó una autoridad parcial.

**Resultado:** cuatro dominios `PASS`; Catálogos `BLOCKED` individualmente. H-008 no fue iniciada.
## H-007.1 — 2026-08-21

**Objetivo:** resolver el bloqueo agregado de Catálogos separando fuentes y valores por semántica, autoridad, consumidor, escritor y dependencia legacy.

**Google read-only:** metadata vigente de 98 hojas y 19 rangos bounded catalogales/configuración. Se inspeccionaron únicamente valores no personales; cero escrituras, transacciones, fórmulas, Apps Script, reportes o conciliaciones.

**Resultado:** 27 subdominios: 4 `AFFILIATE_SEGMENTATION`, 2 `APP_CONFIGURATION`, 1 `CONTENT_CONFIGURATION`, 10 `MARKETPLACE_CATALOG`, 1 `PROGRAM_CATALOG`, 4 `FINANCIAL_LEGACY`, 1 `GLIDE_HELPER` y 4 `UNRESOLVED`. `Choice`, `Íconos` y `Choice Suticompras` fueron separados; no se creó tabla genérica.

**Gate de migración:** 0/27 candidatos. Los escritores Google son desconocidos; Segmentación tiene writer local y consumidores en fondos/finanzas protegidos; Marketplace conserva múltiples stores/writers locales. Se crearon 0 tablas, 0 migraciones, 0 repositories, 0 cambios UI y se migraron 0 filas.

**Legacy/seguridad:** inversión, pago/cobro, elecciones de rifa y plazos permanecen Google legacy. `Cargos en App` no se promovió a permisos técnicos. Auth, `affiliate`, impersonación y H-008 quedaron intactos.

## H-007.2 — 2026-08-21

**Objetivo:** migrar empresas y contenido visual independiente a un registro central y Supabase Storage sin convertir los 27 catálogos bloqueados de H-007.1 en una dependencia agregada.

**Perfilado read-only:** se reutilizó H-DATA/H-007 y se leyeron solo cinco rangos acotados de Google. El snapshot inmutable `A677797640D181E42770204A5E1249D77CE6270989AEFCD8FC25644188ED56D3` contiene 138 referencias: banners de Inicio y Marketplace, candidatos de popup, imágenes institucionales, documentos, branding local e imágenes independientes de Convenios. Google no fue modificado.

**Implementación:** se crearon registro de assets/procedencia, empresas, relaciones, banners y popups; tres buckets públicos separados por finalidad; migración/recovery versionados; importador idempotente; y repositorios sin fallback productivo. Las categorías históricas se preservan como `category_raw TEXT`, sin crear autoridad catalogal. Inicio y los módulos institucionales migrados resuelven sus medios desde Storage; el popup productivo usa el repositorio y permanece vacío porque los tres candidatos carecen de semántica de publicación autorizada.

**Reconciliación:** 138 referencias descargadas y validadas, 128 objetos únicos subidos/verificados, 10 deduplicados y 0 fallidos. Destino: `app-assets` 82, `company-assets` 34 y `documents` 12; 23 banners preservados (10 de Inicio activos y 13 de Marketplace deshabilitados), 3 popups deshabilitados, 53 imágenes institucionales únicas y 13 referencias PDF/12 objetos únicos.

**Bloqueos aislados:** `Empresas Suticompras` solo contiene una fila de prueba incompleta, por lo que `companies` conserva 0 filas y no se inventaron empresas, logos ni categorías. La activación de popups y el cutover de Marketplace/Convenios quedan bloqueados por autoridad o semántica, sin bloquear los assets ya preservados.

**Seguridad/legacy:** RLS está habilitada y forzada en seis tablas; los clientes no tienen grants ni policies de escritura; `asset_sources` no es legible desde el navegador. No se tocaron Ahorro, Préstamos, fórmulas, Apps Script ni otro Google financiero. La Secret Key permaneció solo en el proceso administrativo local.

**Validación:** pruebas estáticas, remotas read-only y Chrome headless confirmaron conteos, hashes de 128/128 objetos, buckets, relaciones, ausencia de fallbacks en áreas conectadas, banner real en Inicio, favicon/iconos PWA y continuidad de login, sesión, logout e identidad H-005/H-006. `scripts/audit.ps1 -Check all` terminó `PASS`; el escaneo de valores administrativos dio 0 coincidencias fuera del archivo local ignorado. El repositorio no contiene metadata Git y no existen `WORK_QUEUE.md`/`WORK_QUEUE_HISTORY.md`, limitaciones registradas para inventario y continuidad. H-008 no fue iniciada.

**Revisión arquitectónica:** `APPROVED`. Los hallazgos de Empresas, publicación de popups y cutover de Marketplace/Convenios están correctamente aislados y no invalidan la migración reconciliada. No se requiere una nueva decisión para aceptar H-007.2; cualquier continuación necesita una fuente empresarial autoritativa o semántica de publicación provista por el propietario.

## Aprovisionamiento adicional H-005 — 2026-08-21

**Autorización:** el propietario declaró localmente `H005_TEST2` y `H005_TEST3`, corrigió sus referencias a UUID exactos y autorizó exclusivamente esas dos cuentas adicionales. La cuenta base y los demás afiliados quedaron fuera de alcance.

**Prechecks:** cada UUID resolvió exactamente una fila `eligible`; el email local coincidió con el histórico normalizado; no existían cuentas Auth ni vínculos incompatibles. No se mostraron emails, contraseñas, UUIDs o claves administrativas en evidencia persistente.

**Resultado:** se crearon exactamente 2 cuentas Auth confirmadas y se actualizaron exactamente 2 vínculos `auth_user_id`. La reconciliación mantuvo 947 afiliados y dejó 3 cuentas/vínculos controlados en total; ningún afiliado no objetivo cambió.

**Validación:** ambos alias pasaron login API, resolución RLS equivalente a `AffiliateRepository.getCurrentAffiliate()`, logout y revocación de refresh. Chrome headless confirmó en ambos la pantalla normal, identidad correcta en Inicio/Perfil/Credencial, sesión persistente y logout durable. No hubo cambios de schema, frontend productivo, email histórico, `numero_control`, Google o legacy financiero.

## H-007.3 — 2026-08-21

**Objetivo:** migrar el directorio empresarial real y conectar su UI usando H-007.2, manteniendo Marketplace, catálogos y legacy financiero fuera del alcance.

**Resultado:** lectura Google acotada y read-only; snapshot SHA-256 `41871AE58415B5654F37058BF361350E598B93DD8AFF9EF3BA07BC94ECA4718F`; 33 empresas importadas y reconciliadas con 35 vínculos a assets existentes (`33 cover`, `2 gallery`, 0 uploads). `CompaniesRepository`, Convenios y detalle consumen Supabase/Storage sin fallback.

**Popups y límites:** los 3 candidatos permanecen deshabilitados por ausencia de reglas históricas completas. Marketplace, productos, planes, Auth empresarial, Ahorro, Préstamos y legacy financiero no cambiaron. Auth conserva exactamente tres cuentas controladas.

**Validación:** build y sintaxis `PASS`; pruebas estáticas H-007.2/H-007.3 `PASS`; prueba remota confirmó RLS forzada, 33/35, 0 popups públicos y 0 grants cliente de escritura; Chrome headless confirmó 33 tarjetas, URLs exclusivas de `company-assets`, detalle, sesión y logout.

## Ícono e instalación — 2026-08-21

**Auditoría inicial:** textos en `localStorage`, cinco controles `image-slot`, sello embebido y manifest/HTML hardcodeados constituían autoridades paralelas. H-007.2 ya aportaba cuatro assets PWA registrados.

**Implementación:** se añadió el singleton `app_settings`, se reutilizaron los cuatro keys H-007.2, se registró el sello institucional, se conectó `BrandingRepository`/`VisualContent`, y Admin/Home/SutiSeal dejaron de leer fuentes locales. Manifest, HTML, favicon y PWA se sincronizan desde Supabase por un proceso reproducible. Bundle `v67` y caché `v12` generados.

**Seguridad:** RLS forzada, lectura pública exclusiva, cero escritura cliente; el panel es read-only porque Admin sigue simulado. El sincronizador server-side usa la Secret Key local ignorada. No se crearon cuentas Auth ni se tocó Google/legacy financiero.

**Validación:** prueba reversible de seis relaciones, Storage/app_assets, dos lecturas públicas, restauración y limpieza `PASS`; reconciliación remota, hashes, estáticos, pruebas H-007/H-007.2/H-007.3 y Chrome headless `PASS`. Las tres imágenes de instalación permanecen NULL/no configuradas.

**Revisión arquitectónica:** `APPROVED` para la migración segura de lectura y el writer server-side probado. La UI administrativa de escritura permanece `BLOCKED BY ADMIN AUTH`; no se abrió escritura pública ni se inició otra H. No hay metadata Git ni `WORK_QUEUE`, limitaciones declaradas para diff/continuidad.

## H-008 — 2026-08-21

**Objetivo:** reemplazar el Admin simulado por Supabase Auth y autorización backend/RLS, promoviendo únicamente H005_TEST y habilitando escritura visual segura.

**Implementación:** migración/recovery de `admin_assignments`, función de permiso, policies de tablas/Storage y `admin_audit_log`; aprovisionador limitado al alias autorizado; `AdminRepository`; gate real; editor Supabase de icono, sello, textos e instalación 1–3. H005_TEST2/3 no recibieron asignación ni cambio de credenciales. Bundle regenerado desde 64 fuentes.

**Validación:** prueba remota reversible `PASS` para escritura de settings, Storage, instalación, auditoría, dos clientes y restauración; normal/anónimo `DENIED`. Chrome headless: H005_TEST Admin y escritura UI `PASS`; H005_TEST2/3 Admin `DENIED`; los tres conservaron app normal, sesión y logout. Pruebas estáticas H-007/H-007.2/H-007.3, icono/H-008 y sintaxis del bundle `PASS`.

**Seguridad y legacy:** permisos derivados solo de `auth_user_id`; ningún cliente puede promoverse; sin clave administrativa en bundle/logs/docs. Ahorro, Préstamos y Google financiero tuvieron `NO INTERACTION`. No existe metadata Git ni `WORK_QUEUE`; no se inicia otra H.

**Revisión arquitectónica:** `APPROVED`. El reviewer contrastó solicitud, SQL/recovery, lectores/escritores, bundle, pruebas remotas/browser, gobierno, secretos y legacy. No detectó un defecto que impida cerrar H-008 ni una decisión nueva del propietario.

## H-009 — 2026-08-21

**Objetivo:** habilitar CRUD administrativo real de branding, banners, popups, empresas/assets y documentos PDF mediante la Auth/RLS H-008, sin fuentes locales ni legacy financiero.

**Implementación:** migración/recovery H-009, origen histórico/administrativo explícito, desactivación de empresas/documentos, grants por columna, policies de lectura admin/pública, reemplazo empresarial atómico, `AdminRepository` CRUD/upload/cleanup y `VisualCrudModule`. Bundle de 65 fuentes, `v69`, cache PWA `v14`.

**Validación:** 67 filas históricas preservadas, una asignación admin y RLS forzada. Prueba reversible de cuatro dominios, reemplazos, dos clientes, denegaciones normales, Storage, auditoría y cleanup `PASS`; conteos finales 33/23/3/8. Chrome: cuatro módulos y ciclo UI popup `PASS` para H005_TEST; H005_TEST2/3 `DENIED`; regresiones H-005–H-008 y H-007.2/.3 `PASS`.

**Legacy/seguridad:** cero fallback `DATA`/Glide/`localStorage` en writers migrados; cero secretos browser; Ahorro, Préstamos y Google financiero `NO INTERACTION`. No existe metadata Git ni `WORK_QUEUE`; no se inicia otra H.

**Revisión arquitectónica:** `APPROVED`. El reviewer contrastó la solicitud con migración/recovery, RLS y grants, repositorios/UI, pruebas estáticas, remotas y browser, reconciliación, auditoría, secretos y fronteras legacy. No detectó defecto ni decisión nueva que impida cerrar H-009. No se inicia otra H.

## Claude UI Preservation Guardian / Convenios — 2026-08-21

**Objetivo:** crear `claude-ui-preservation-guardian` y aplicarla inmediatamente a Convenios para restaurar el contrato Claude Design sin abandonar la autoridad Supabase H-007.3/H-009.

**Hallazgo y corrección:** la versión H-007.3 había reducido Convenios a TopBar, buscador y lista. Se restauraron espacio/carrusel publicitario, posición e indicadores, estado `PATROCINADO`, filtro y chips, Destacados con estado pendiente no inventado, favoritos con motion, badges de descuento pendiente, lista completa, detalle, beneficios pendientes, credencial, acciones y control admin deshabilitado hasta backend. Categorías, ubicación y contacto provienen de `CompaniesRepository`; publicidad activa proviene de `BannerRepository('marketplace')`.

**Autoridad:** cero `DATA`, `adminStore`, `companyStore`, `catalogStore`, Glide o `localStorage` en Convenios. Los estados destacados/descuento/beneficios no inventan negocio y permanecen `PENDING`. No hubo schema, migración ni escritura remota.

**Validación:** Skill y metadata creadas; validación estática propia `PASS`. El validador oficial `quick_validate.py` no pudo ejecutarse por ausencia preexistente de `PyYAML`. Bundle de 65 fuentes y regresiones H-007/H-007.2/H-007.3/H-008/H-009 `PASS`. Chrome headless con H005_TEST2 confirmó 33 empresas, estructura, filtro, favorito, detalle, sesión, refresh y logout. Ahorro, Préstamos y Google financiero tuvieron `NO INTERACTION`; no se inicia otra H.

## MASTER Phase 1 — 2026-08-21

**Capacidad:** onboarding verificado, recuperación nativa, permisos técnicos de identidad, impersonación administrativa segura, actor real/contexto, multiusuario y regresión Auth/RLS.

**Implementación:** migraciones `20260821000700/701`, recovery, auditoría de identidad, sesión con motivo/TTL, RLS de afiliado efectivo, RPC de claim/búsqueda/inicio/cierre; `AffiliateRepository`, `AffiliateAuth`, `AdminRepository`, módulo de identidad y banner persistente. Bundle de 66 fuentes, `v71`, cache PWA `v16`.

**Validación:** reconciliación remota 947 afiliados/3 Auth/1 admin/0 promociones inesperadas; suite live con tres usuarios, normales denegados, contexto no anidado, actor/contexto y restauración `PASS`; H-005/H-008/H-009, protección Claude UI y Chrome integral `PASS`. No se crearon cuentas, no se expusieron secretos y Google/Ahorro/Préstamos tuvieron `NO INTERACTION`.

## MASTER Phase 2 — 2026-08-21

**Decisión:** Supabase es autoridad de contenido dinámico; Claude Design permanece contrato; Noticias inicia vacía; Educación/Tutoriales puede usar su fuente histórica; menús/rutas/formularios no se vuelven database-driven.

**Implementación:** `news_articles`, `news_settings`, `educational_resources`, `managed_copy_overrides`, permisos/RLS/auditoría/recovery; repositories y estados sin fallback; Admin Noticias/Educación y copy Supabase. Snapshot educativo 32 filas, 12 procedencias, 11 objetos Storage; todo despublicado. Bundle `v72`, PWA `v17`.

**Validación:** estáticos acumulados PASS; reconciliación live 0/32/0, forced RLS y un admin; CRUD/RLS multiusuario reversible PASS; Chrome confirmó Noticias, Educación, Auth, PWA, Convenios y H-005–H-009. Google fue `READ ONLY`; Ahorro/Préstamos/lógica financiera `NO INTERACTION`.

## MASTER Phase 3 — 2026-08-21

**Auditoría/autoridad:** lectura Google comercial acotada y read-only. Tres categorías inequívocas se fijaron en snapshot; hojas sin registros y filas empresariales/presupuestos ambiguas no se importaron. Supabase quedó como única autoridad productiva del comercio.

**Implementación:** migraciones/recovery `20260821000900/901/902`, nueve tablas con RLS, membresía tenant, RPCs, assets de categoría, `MarketplaceRepository`, stores sin persistencia local y conexión de la UI Claude en Marketplace, Convenios, Admin y Panel Empresarial. `00902` retiró mutaciones directas de cotizaciones/solicitudes y exige firma/términos en backend. Bundle `v73`, PWA `v18`.

**Validación:** estática, live reversible y Chrome real `PASS`; aislamiento usuario/empresa, denegación cross-tenant, bandeja/cotización y cleanup confirmados. Reconciliación final 3 categorías/0 productos/0 solicitudes/0 membresías. Legacy financiero `NO INTERACTION`.

**Guardians/reviewer:** Claude UI `APPROVED`. El reviewer detectó y exigió cerrar un bypass de mutación directa; tras `00902`, repetición multiusuario/RLS, navegador y reconciliación, emitió `APPROVED`. La cola avanzó automáticamente a Phase 4.

## MASTER Phase 4 — 2026-08-21

**Auditoría/autoridad:** Google read-only confirmó seis filas completas en `Membresias`. `Solicitudes membresía` contiene 467 transacciones con PII/documentos/nómina y quedó aislada como legacy; no se leyó masivamente, copió ni escribió. Programas se descompuso por autoridad y no recibió tabla genérica.

**Implementación:** migraciones/recovery `20260821001000/1001`, `membership_offerings`, seis logos Storage, RLS/grants por columna, procedencia histórica inmutable, `MembershipRepository`, store en memoria y UI Claude pública/Admin. Bundle `v74`, PWA `v19`.

**Validación:** regresión acumulada, live reversible y Chrome real `PASS`; 6/6 catálogo/assets, writer normal denegado, CRUD Admin, histórico no borrable y cleanup confirmado. Legacy financiero/PII `NO MIGRATION / NO WRITE`.

**Guardians/reviewer:** Claude UI y reviewer arquitectónico `APPROVED` después de restringir grants por columna y bloquear borrado histórico. La cola avanzó automáticamente a Phase 5.

## MASTER Phase 5 — 2026-08-21

**Resultado:** `operationsStore` proyecta solicitudes/cotizaciones comerciales Supabase en Mi Historial y Tracking Claude. Se retiraron `DATA.solicitudes`, `financeStore` y `flowStore/localStorage` del camino productivo; historial financiero queda `PENDING LEGACY` visible.

**Validación:** regresión acumulada `PASS`; Chrome con solicitud comercial efímera confirmó lista, ausencia de `ID-2941`, detalle y timeline. Cleanup/reconciliación regresó Phase 3 a 3 categorías y cero productos/solicitudes/cotizaciones/membresías. Guardians/reviewer `APPROVED`.
# 2026-08-21 — Phase 6 Portal Empresarial (BLOCKED en aplicación remota)

- Se implementó localmente el esquema aditivo/reversible de planes y suscripciones empresariales, sin semillas inventadas.
- Se conectó el CRUD Claude de Planes y se eliminaron métricas demostrativas del Panel Empresarial.
- Bundle y regresiones estáticas pasan; la aplicación productiva fue rechazada por el control externo de aprobación, por lo que Phase 6 no se declara terminada.
- Evidencia: `docs/PHASE6_COMPANY_PORTAL_REPORT.md`.

# 2026-08-22 — Phase 6 Portal Empresarial (aplicación autorizada)

- El propietario autorizó `python scripts/apply-phase6.py` con aborto estricto, cero registros inventados y protección de afiliados, Auth, empresas, históricos y legacy.
- Se reforzó el aplicador para validar colisiones/dependencias antes de escribir y el catálogo completo después; la primera ejecución abortó sin cambios por una firma de preflight incorrecta, se corrigió a `is_marketplace_company_member(uuid,text)` y la migración aplicó en transacción.
- Reconciliación remota: 2 tablas vacías, 4 policies del portal, 3 policies administrativas de membresía, 4 triggers, 2 índices, RLS forzada; 947 afiliados, 3 Auth, 33 empresas, 0 membresías, 0 planes y 0 suscripciones.
- La suite multiusuario de tres sesiones pasó sin persistir fixtures. Chrome real detectó y permitió corregir una carrera de carga del store Admin; después confirmó 0 planes, 33 empresas, estado pendiente y contrato Claude preservado.
- Bundle `v76`, cache PWA `v21`, regresión estática acumulada, auditoría, Auth live read-only, contenido institucional live y reconciliación final: `PASS`. Ahorro, Préstamos y Google legacy: `NO INTERACTION`.
- Evidencia: `docs/PHASE6_COMPANY_PORTAL_REPORT.md`.

# 2026-08-22 — Phase 7 legacy financiero (auditoría read-only)

- Tras `APPROVED` de Phase 6, la cola avanzó a Phase 7 en modo auditoría; Google Sheets se consultó únicamente para metadata y rangos acotados, sin escrituras.
- El archivo vigente tiene 98 pestañas. Ahorro depende de 9 hojas y una matriz de 127 columnas; Préstamos combina historiales, amortización oculta, queries, fondos, criterios, reportes y conciliaciones.
- Equivalencia `FAIL`: Google define/cacula tasa quincenal, mientras el prototipo la etiqueta mensual y divide las quincenas entre dos. `financeStore`, seeds y `localStorage` continúan no autoritativos.
- Apps Script, triggers, writers y propietario operacional no fueron accesibles/demostrados. No se modificó Ahorro, Préstamos, Google, Supabase ni frontend financiero.
- Resultado: `OWNER_DECISION_REQUIRED` entre mantener Google con adaptador seguro (recomendado) o autorizar una migración gradual con shadow reconciliation, backup y cutover de writers.
- Evidencia: `docs/PHASE7_FINANCIAL_LEGACY_AUDIT.md`.

# 2026-08-22 — MASTER ASSET EVACUATION (bloqueo por pérdida real)

- Se inventariaron 163 columnas y 25,358 referencias en el Excel maestro y las 98 hojas de SutiApp Final; el catálogo versionado no contiene URLs privadas.
- Se validaron 14,477/14,480 URLs únicas, se registraron 13,195 objetos físicos, se subieron 13,047 privados y 3 públicos nuevos, y no quedaron objetos faltantes o huérfanos.
- Las 12,901 referencias de Usuarios quedaron asociadas a los 947 `affiliate.id` UUID por fila/`numero_control` exactos; cero ambigüedades. 12,299 referencias de dominios pendientes no recibieron cutover.
- RLS multiusuario, Storage, hashes, reconciliación y regresión estática pasaron. Chrome pasó Phase 3–5; dos tests integrales antiguos revelaron un selector obsoleto y un bootstrap Phase 6 que muestra cero empresas pese a conservarse 33 en Supabase. No se amplió frontend por el bloqueo real de fuente.
- Se eliminó un único popup residual `ADMIN_H009` de prueba, se restauró la relación aprobada del sello institucional y se sincronizó `icon-512.png` desde Supabase; no se alteraron filas históricas/productivas.
- `RUNTIME_GLIDE_FILE_DEPENDENCIES=0` y `UNMAPPED_FILE_COLUMNS=0`.
- Tres íconos (`Íconos!B2:B4`) no son recuperables desde Firebase (HTTP 402), Google Storage alterno (403), el archivo vigente ni cuatro respaldos aprobados. Resultado: `BLOCKED — REAL_SOURCE_FILE_LOSS`; se requieren los originales o restaurar el proyecto Firebase. No se inventaron sustitutos.

# 2026-08-22 — Aceptación operativa de MASTER ASSET EVACUATION

- El propietario aceptó `OPERATIONALLY COMPLETE / HISTORICAL RECOVERY PENDING` y autorizó continuar el MASTER PLAN con `HISTORICAL_ASSET_RECOVERY_PENDING=3`.
- `Íconos!B2:B4` permanece registrado como no recuperado; no recibe sustituto, fallback ni reintento normal. El checkpoint solo los reabre con `--retry-failed` explícito.
- Esta aceptación no cambia la autoridad ni resuelve la decisión financiera Phase 7, que permanece independiente como `OWNER_DECISION_REQUIRED`.

# 2026-08-22 — Phase 7 Opción A autorizada

- El propietario resolvió Opción A: Google Sheets + Apps Script permanecen autoridad operacional y no se autoriza migración financiera a Supabase.
- Se implementó una Edge Function read-only que deriva identidad/`numero_control` desde Auth y afiliado efectivo, rechaza selectores del browser y llama al legacy con secreto server-side.
- Se retiraron cálculos y persistencias financieras locales del camino productivo; Préstamos/Marketplace muestran estado controlado y no habilitan escrituras.
- La conexión real queda pendiente de endpoint/secretos Apps Script y comparación multi-caso; no se inventaron credenciales, fórmulas ni resultados.
- La regresión Chrome detectó y permitió corregir una carrera de cargas empresariales concurrentes; después Phase 6 volvió a proyectar 33 empresas y Phase 7 conservó estado pendiente, cero cifras mock/tasas locales y cero acceso browser a Google.

# 2026-08-22 — H-DATA-CUTOVER-001

- Se leyó `SutiApp Final` en modo read-only y se reconciliaron 37 dominios / 20 superficies Finanzas; `8 Suti Farma` fue el control verificable.
- Se creó una migración aditiva y recovery para catálogos por programa, assets relacionales y solicitudes Farma con actor real/afiliado efectivo bajo RLS.
- Se importaron `134/134` filas y enlazaron `268/268` referencias a objetos ya evacuados; cero descarga/copia física. Farma quedó `50/50` y `1/1` asset.
- La navegación Claude y `Disponibles ahora` se restauraron desde estructura en código + Repository. Se eliminó el helper de listings mock; loading/error/empty conservan secciones.
- Live RLS multiusuario: anon 401, escritura directa 403, payload interno 403, cross-user request/favorite 0, RPC legacy 400; fixtures eliminados. La consulta Repository devolvió 268 joins y la firma Storage autenticada individual/por lote pasó tras calificar explícitamente `storage.objects.name` en la policy. El Repository firma por lote y evita rondas secuenciales por producto.
- Browser visual: BLOCKED por timeout CDP antes de navegación en Chrome y Edge; la suite Phase 4 de control falla igual, por lo que no se atribuye regresión a esta H.
- El primer review arquitectónico detectó que `money()` dejaba en `NULL` los precios proyectados. Se corrigió el parser, se regeneró el snapshot canónico y se reaplicó el upsert: `65/65` precios de contado/lista tipados, conservando sus valores raw y sin proyectar precio financiero.

# 2026-08-22 — MASTER solicitudes reales en Supabase

- El propietario aprobó ADR-038: la intención inicial usa Supabase y el procesamiento financiero posterior conserva Google legacy cuando aplique.
- Se añadió `program_requests` como frontera única posterior al corte, con identidad derivada, snapshot `numero_control TEXT`, RLS self/company/Admin, estados claros e idempotencia backend.
- Todos los renglones habilitados de `program_catalog_items` pasan a permitir solicitud inicial; `legacy_boundary` solo marca revisión financiera posterior y no bloquea el alta.
- Los CTA, detalle, sheet, firma, confirmación, folio y navegación Claude permanecen; se retiró copy técnico visible y se añadió estado en Mi Historial y bandeja Admin.
- Las tablas anteriores conservan el histórico y dejan de recibir altas nuevas, sin copiar ni borrar solicitudes; no hubo interacción con Google, cálculos ni doble escritura.
- Una migración complementaria restringió las columnas legibles desde browser: firma, clave idempotente y contexto interno quedan fuera de los grants. La suite live multiusuario y Chrome real se repitieron después del endurecimiento con resultado `PASS` y limpieza total de fixtures.

# 2026-08-22 — Phase 7 handoff técnico autorizado

- Se creó únicamente `SutiApp Financial Handoff` como pestaña 99 de `SutiApp Final`, sin modificar las 98 pestañas financieras/legacy existentes, fórmulas o triggers.
- Se versionó un Apps Script receptor idempotente por `program_request_id`, protegido por secreto en Script Properties y `LockService`; no escribe fuera de la pestaña técnica.
- Se desplegó `financial-legacy` con validación Auth→afiliado efectivo→`numero_control`→solicitud propia y actualización limitada a metadata posterior al acuse Google.
- Pruebas locales: idempotencia/secreto/no financiera `PASS`; bundle reproducido y Chrome real Phase 7 `PASS`, sin cálculos locales ni acceso Google desde browser. Pruebas remotas: anónimo 401, ajena/inexistente 404, no financiera 409; válida permanece 503 hasta configurar el Web App y sus secrets.
- No se conectó la cola a ningún cálculo/writer. OAuth Apps Script, deployment y prueba end-to-end permanecen pendientes; Phase 7 no avanza a Phase 8.

# 2026-08-22 — Phase 7 pausada por prioridad del propietario

- OAuth y Apps Script API quedaron habilitados; se creó el proyecto ligado `SutiApp Financial Handoff`, se subió el receptor auditado y el deployment final quedó en versión 3.
- La Edge Function final fue redesplegada usando los nombres server-side `FINANCIAL_LEGACY_API_URL/TOKEN`; no se creó ningún secret parcial.
- El intento de transferencia por portapapeles fue bloqueado antes de ejecutarse; no se generó ni expuso un secreto.
- Por instrucción expresa del propietario, Phase 7 queda `PAUSED — OWNER PRIORITY SHIFT` exactamente antes de configurar el secreto compartido. No se revierte código, pestaña, proyecto, deployment, Edge Function, RLS o seguridad; Google financiero permanece intacto y Phase 8 no inicia.
# 2026-08-22 — Corrección de frontera de export aprobado

- El propietario corrigió ADR-039: el alta del usuario permanece exclusivamente en `program_requests`; solo una aprobación Admin backend podrá autorizar un append en `Historial de solicitudes`.
- Se retiraron los dos disparos prematuros existentes: el envío desde Catálogo y el retry automático al cargar/actualizar Mi Historial. No cambió estructura, copy, navegación ni componentes Claude.
- La auditoría live read-only confirmó `Historial de solicitudes` como hoja `2237 × 38` y detectó contratos no resueltos para D Proceso, M afiliación, Y estado inicial, documentos O:W y plazo. `program_requests` tampoco conserva todavía todo el payload inicial requerido.
- El writer final queda `BLOCKED` y fail-closed; no se modificó Google, Apps Script, pestaña técnica, fórmulas, triggers, filas, otras hojas ni datos Supabase.
- Evidencia: `docs/APPROVED_LOAN_EXPORT_CONTRACT.md` y `scripts/test-phase7.js`.

# 2026-08-22 — Expediente financiero mutable y snapshot histórico

- El propietario autorizó las columnas 58/60 del Excel exacto sólo como seed inicial; `public.affiliates` queda como autoridad actual de sindicato/categoría/tipo/estatus laborales después del corte.
- Se extendió la pantalla Claude existente `Identidad y contexto` con un expediente editable, sin crear una segunda UI. La escritura exige `affiliates.write`, RPC backend, versión optimista, motivo y auditoría durable por campo/actor.
- Fondo, tasa, plazo/monto máximos y resultado no se guardan como identidad. La Edge Function consulta el perfil Supabase vigente y lo envía al adaptador Google read-only; un perfil incompleto falla visiblemente.
- Las solicitudes financieras capturan perfil al solicitar y una aprobación común queda bloqueada hasta que el backend persiste un snapshot completo e inmutable con contexto, resultado y regla/versión administrativa.
- Se añadió seed exact-hash y recovery que revoca writers sin borrar datos. El dry-run sobre la copia exacta pasó con 947 filas: 16 categorías nulas (un `#N/A`) y 177 sindicatos nulos, preservados sin inferencia. La ejecución bulk fue detenida por la barrera de aprobación externa y requiere confirmación separada; no se modificó Google, `Criterios de fondos`, `SutiApp Final` ni Apps Script.

# 2026-08-22 — BULK_INITIAL_FINANCIAL_PROFILE_SEED aplicado

- El propietario autorizó expresamente el seed masivo de categoría y sindicato para los 947 afiliados, con `public.affiliates` como autoridad productiva posterior y cero escrituras Google.
- El workbook exacto SHA-256 `F4BA18ABE82B148ED65737DB16074303627F96D37FA6F9F025E0A10649BD9591` validó 947 filas, columnas 58/60, 16 categorías NULL, 177 sindicatos NULL y un `#N/A` conservado como NULL.
- La RPC transaccional devolvió el batch idempotente `82179501-f85b-50c3-b7ae-7f6998852163`: 947 afiliados, 931 categorías, 770 sindicatos, 0 mappings inválidos, 947 snapshots de recovery y 1,701 eventos `BULK_INITIAL_FINANCIAL_PROFILE_SEED` (931 categoría + 770 sindicato).
- La prueba reversible confirmó edición Admin, refresco del contexto de elegibilidad y restauración; dos usuarios normales fueron denegados, la escritura directa fue denegada y la auditoría durable pasó.
- `financial-legacy` fue desplegada como versión 3 `ACTIVE` con JWT habilitado. La prueba post-deploy confirmó anónimo 401, usuario normal 403 y `Google writes: 0`.
- `Criterios de fondos`, `SutiApp Final`, `Historial de solicitudes` y Apps Script no fueron modificados.

# 2026-08-23 — H-MASTER-REM-001, primer corte transversal

- Se auditó la solicitud maestra y el PDF contra las 25 herramientas Admin y los contratos de autoridad, seguridad, legacy y preservación Claude; el inventario y la matriz de observaciones quedaron en `MASTER_FUNCTIONAL_AUDIT_2026-08-23.md`.
- Home dejó de fijar `homeBanners[0]`: rota la colección Supabase, conserva swipe/dots, abre acciones HTTP(S) seguras y permite ampliar imágenes.
- Se incorporó un visor global reutilizable con pinch, pan, rueda, reset y teclado en Home, Convenios, artículos y catálogo, preservando la estructura Claude.
- Admin Visual CRUD expone borrado confirmado sólo para contenido no histórico. Se detectó que H-009 había omitido el grant SQL `DELETE`; `20260823000300` prepara policies restringidas a `ADMIN_H009` y recovery exacto sin DML.
- La aplicación remota quedó `BLOCKED`: el acceso Supabase Management respondió `403`. No se aplicaron migraciones, no se modificaron filas y no hubo interacción con Google financiero.
- Verificación estática acumulada y bundle: `PASS`; auditoría general: exit `0`, 309 coincidencias clasificables, `REVIEW REQUIRED`.
- Segundo corte: Noticias incorporó formato seguro y vista previa sobre `news_articles.body`; el artículo reutiliza el renderer sin `dangerouslySetInnerHTML` ni nueva autoridad.
- Educación y Tutoriales quedaron separados por pestañas sobre `resource_kind`, y los CRUD visuales extendieron ordenamiento a todos sus recursos.
- Bundle reproducido desde 78 fuentes y PWA avanzado a `v93`/`v38`; regresión Phase 2, Admin, H-007.2, Phase 3, Phase 7 y preservación Claude: `PASS`.

# 2026-08-23 — H-MASTER-REM-SEC-001/002, corte de seguridad live

- Se recuperó el acceso Supabase Management usando el contexto local ya autorizado; el proyecto vinculado respondió `ACTIVE_HEALTHY` y no se solicitó ni expuso otro secreto.
- Se auditaron live RLS, policies, grants, funciones, roles, auditoría y conteos. La migración rechazada `20260823000200` y sus objetos no estaban desplegados.
- Se ejecutó exclusivamente `20260823000300`: cuatro DELETE policies quedaron limitadas a `ADMIN_H009`, cuatro grants fueron reconciliados y las tres policies amplias desaparecieron. SHA-256 `A4E5D4E9811E9AE266D0FF882A41CF660FA4389B453E4FD7D8F085FD30915197`.
- La matriz reversible pasó para Admin, dos usuarios normales y anónimo; 67 filas históricas permanecieron, el fixture Admin fue borrado, auditado y limpiado. La UI Chrome confirmó el borrado.
- El recovery de `00300` pasó en dry-run transaccional. No se aplicó persistentemente.
- `apply-master-remediation.py` fue clasificado `FORBIDDEN_AS_IS` y neutralizado fail-closed para impedir que instrucciones antiguas desplieguen `00200`.
- Se creó una foundation local, aditiva y no desplegada para capacidades UUID por sección/acción. Todas las secciones quedan `DESIGN_ONLY`; autoasignación, grants directos y herencia `.write` están bloqueados. Migration + recovery compilaron contra live y terminaron en `ROLLBACK`, sin residuos.
- No hubo interacción ni modificación de Google, fórmulas, triggers, conciliaciones o datos financieros. No se modificó frontend en este corte de seguridad.

```text
H-MASTER-REM-SEC-001/002 RESULT
Status: PASS (master general IN_PROGRESS)
Files changed: scripts/apply-master-remediation.py; scripts/test-master-delete-live.py; scripts/test-granular-section-foundation-live.py; supabase/migrations/20260823000400_granular_section_capability_foundation.sql; supabase/recovery/20260823000400_granular_section_capability_foundation_recovery.sql; docs/GRANULAR_SECTION_RESPONSIBILITY_DESIGN.md; docs/MASTER_FUNCTIONAL_AUDIT_2026-08-23.md; docs/DECISIONS.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — autoridad live sin cambio; foundation local no desplegada
Invariant verdict: PASS — históricos preservados; sin fallback ni autoridad múltiple
Build: NOT APPLICABLE — sin cambios frontend/bundle
Tests: PASS — py_compile, tombstone, delete live, migration+recovery rollback
Security: PASS para 00300 live; 00400 DESIGN_ONLY/NOT DEPLOYED; 00200 REJECTED
Legacy impact: NOT APPLICABLE / NO INTERACTION
Unexpected files changed: none; tres .pyc de verificación eliminados
Known limitations: ownership no es productivo; requiere enforcement completo por sección
Evidence: MASTER_FUNCTIONAL_AUDIT_2026-08-23.md + GRANULAR_SECTION_RESPONSIBILITY_DESIGN.md
```

# 2026-08-23 — H-MASTER-REM-NEWS-001, piloto ownership Noticias

- Se desplegó la foundation UUID y el enforcement exclusivo de Noticias. Acciones `read/create/update/delete/publish/order/assets` son independientes; otras nueve secciones permanecen `DESIGN_ONLY`.
- H005_TEST administra responsabilidades por email confirmado resuelto a UUID. Autoasignación se deniega, asignación/revocación se audita y el responsable no recibe roles técnicos ni acceso cruzado.
- RLS por operación, triggers `OLD/NEW` y rutas Storage `news/<auth.uid()>/` hacen cumplir las capacidades en backend. `record_origin` permanece inmutable y el borrado histórico no se abrió.
- Admin preserva la estructura Claude: gestión de responsables sólo para principal, menú aislado para responsable y controles exactos por acción. Bundle reproducido desde 78 fuentes; HTML `v94`, PWA `v39`.
- Matriz viva reversible y Chrome real: `PASS`; revocación inmediata/nueva sesión, reflexión pública, auditoría, aislamiento, normal/anónimo y cleanup confirmados. Cero fixtures residuales y cero históricos tocados.
- Recovery completa `00502 → 00501 → 00500 → 00400`: `PASS` transaccional con `ROLLBACK` y cero escrituras persistentes. Google/finanzas: `NO INTERACTION`.

```text
H-MASTER-REM-NEWS-001 RESULT
Status: PASS
Files changed: migrations/recoveries 00400, 00500, 00501, 00502; AdminRepository/AffiliateAuth/Admin Noticias/Admin root; bundle/PWA; pruebas y documentación de evidencia
Source-of-truth verdict: PASS — contenido Supabase intacto; responsabilidad UUID es autoridad de autorización separada
Invariant verdict: PASS — sin fallback, autoescalación, acceso cruzado ni borrado histórico
Build: PASS — 78 fuentes; bundle syntax PASS; v94/v39
Tests: PASS — estáticas, regresiones, matriz live, Chrome real, cleanup y recovery completa
Security: PASS — backend/RLS/trigger/Storage; revocación y auditoría verificadas
Legacy impact: NOT APPLICABLE / NO INTERACTION
Unexpected files changed: none
Known limitations: sólo Noticias está ENFORCED; nueve secciones continúan DESIGN_ONLY
Evidence: MASTER_FUNCTIONAL_AUDIT_2026-08-23.md + GRANULAR_SECTION_RESPONSIBILITY_DESIGN.md
```
## 2026-08-23 — H-MASTER-REM-OWNERSHIP-ALL-001

**Resultado:** `PASS`. Las nueve definiciones inicialmente `DESIGN_ONLY` y la frontera omitida `minutes` replicaron el patrón Noticias; live termina con 11 `ENFORCED` y cero `DESIGN_ONLY`.

**Implementación:** migraciones/recovery `00600/00601`, acciones exactas por `OLD/NEW`, RLS, auditoría, paths Storage por sección+UUID, protección de origen en filas y relaciones, panel reutilizable “Responsable de la sección”, rutas Admin aisladas, Minutas/Programas administrables y reflexión pública por `enabled`.

**Evidencia:** migración+recovery y hardening+recovery compilaron con `ROLLBACK`; apply live `PASS`; matriz reversible de diez dominios `PASS` para UUID, CRUD, publish/order/assets aplicables, aislamiento, normal/anónimo, self-escalation, revocación y sesión nueva; 11/11 `ENFORCED`, seis relaciones con origen y cero fixtures/asignaciones residuales. Bundle con Babel y `node --check` `PASS`; caché avanzado a HTML `v95`/PWA `v40`; tests mass/Claude/H-009/Phase2/Phase3/Noticias `PASS`. Google/finanzas: `NO INTERACTION`.

## 2026-08-23 — H-ADMIN-DATA-EXPORT-001

- Se añadió localmente `Admin → Datos y respaldos` con 17 dominios operativos, XLSX principal, CSV, filtros allowlisted, conteo autorizado y advertencia PII.
- La frontera es `DataExportRepository → data-exports Edge → Supabase`; no existen lecturas directas de tablas desde el módulo UI ni nombres de tabla/columna aportados por el navegador.
- `data_exports.read` queda reservado al permiso técnico global y la acción independiente `export` habilita sólo la sección de un responsable. Leer/editar/publicar no implica exportar.
- `data_export_audit_log` conserva únicamente actor, dominio, filtros, conteo, formato y fecha. Archivos directos `no-store`, sin Storage público; Auth, firmas, payloads internos, rutas/hashes y secretos quedan excluidos.
- Bundle reproducido desde 81 fuentes, HTML `v96`; contrato nuevo, sintaxis de bundle, ownership y preservación Claude estática: `PASS`.
- Tras autorización explícita del propietario se añadieron `status` y `column_set`, se repitieron dry-runs y se desplegaron Edge+migración. Matriz live completa `PASS`: global, default deny, `news.export`, cross-domain, normal/anónimo, revocación, XLSX/CSV, filtros, conteo, auditoría y cleanup; cero grants automáticos. Recovery→reapply post-deploy pasó con `ROLLBACK`.
- La revisión arquitectónica detectó y corrigió el único borde: 20,000 filas exactas ahora se permiten y la 20,001 dispara `EXPORT_ROW_LIMIT_EXCEEDED`. Edge redesplegada y matriz live repetida `PASS`; veredicto final `APPROVED`.
- Corrección post-activación: el frontend era bloqueado porque `data-exports` buscaba `ALLOWED_ORIGINS`, inexistente, mientras producción define `ALLOWED_APP_ORIGINS`. Se unificó el nombre, se redesplegó y la matriz con `Origin: http://localhost:8080` pasó `browser_cors=true` sin cambiar grants, datos ni UI.
- Cierre operativo asistido: se preservó el diagnóstico sanitizado/frontend v97 de Fable, se sirvió la app en `http://localhost:8080` ya allowlisted y se abrió esa URL. XLSX cambió únicamente su MIME a `application/octet-stream` para preservar el ZIP en `supabase-js`; Edge redesplegada y matriz autenticada completa `PASS` con bytes `PK`, CSV, CORS, permisos, auditoría, revocación y cleanup.
- Google, Apps Script, fórmulas, triggers, amortización, saldos, cálculos y conciliaciones: `NO INTERACTION`.

# 2026-08-23 — TU SINDICATO CANONICAL CUTOVER (active)

- Se creó un único registry de nueve pantallas y se conectó a Home/Admin; Convenios navega a la pantalla real y los cinco módulos institucionales reutilizan sus editores autoritativos con filtros.
- Se incorporó CRUD de Comité sobre `directory_members` y se retiró del dominio `union_*` toda dependencia productiva de `image-slot`, `FileReader.dataUrl` y almacenamiento del navegador.
- Tras autorización explícita del propietario, `20260823000800` se aplicó en live. La matriz reversible confirmó Admin, normal/anónimo denegados, histórico no eliminable, alta/edición/orden/publicación, procedencia, Storage y relación de cabecera; cleanup exacto y 30/30 miembros históricos preservados.
- La primera matriz detectó que `source_sheet` conservaba su default legacy. Se corrigió idempotentemente dentro de la misma migración retirando sólo ese default, sin modificar filas; la repetición completa quedó `PASS`.
- Chrome headless real confirmó 9/9 tarjetas en Home y Admin, Convenios directo, Comité 30/30, editor con uploads gestionados, cero `image-slot`/data URL y cero excepciones runtime. Bundle de 82 fuentes y suites estáticas pasaron.
- Google financiero, Apps Script, criterios de fondos, fórmulas, históricos y cálculos: `NO INTERACTION`.

# 2026-08-24 — H-LOAN-UI-AUTORECALC-001

- Se aplicó el rediseño visual autorizado de Suti Préstamo sobre el contenedor productivo existente, sin sustituir `FinancialLegacyRepository`, `useFinancialLegacy`, `loadOverview`, `requestQuote` ni `FinancialSimulationResult`.
- Fondo, monto y plazo disparan consulta autoritativa automática; monto usa debounce de 320 ms. La cola runtime limita a una solicitud simultánea y el resultado solo se confirma si corresponde a la selección vigente.
- Se retiró `Actualizar simulación`; error conserva `Reintentar`. Tarjeta, fondos, slider, plazo, desglose, impacto/talón `DISABLED/PENDING`, estados y scroll permanecen. Motion respeta reduced-motion.
- Bundle reproducido desde 82 fuentes, HTML `v101`, PWA `v45`. Pruebas estáticas financieras/visuales y Chrome real pasaron; browser confirmó fondo, monto, debounce, `max_in_flight=1`, ausencia del botón y cero excepciones. La sesión real solo ofreció un plazo.
- Google, Apps Script, Edge `financial-legacy`, Repository, Supabase, RLS, reglas, tasas, perfiles, solicitudes y datos: `NO CHANGE / NO WRITE`.

```text
H-LOAN-UI-AUTORECALC-001 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-loan-auto-recalc-browser.js; scripts/test-h007.js; scripts/test-h0072.js; docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — autoridad financiera y contrato sin cambios; cero fallback local
Invariant verdict: PASS — INV-008/012/015/016/036/055/056/057/058 preservadas
Build: PASS — 82 fuentes, Babel 7.29.0, bundle/sw syntax
Tests: PASS — loan cutover, Phase 7, H-007, H-007.2 y Chrome real
Security: PASS — sesión/backend existentes; ningún secreto o selector de identidad nuevo
Legacy impact: READ ONLY / NO CHANGE
Unexpected files changed: none; no metadata Git disponible
Known limitations: plazo live no ejercitable por existir una opción; baseline no contiene CTA productivo Destino
Evidence: docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md
```

# 2026-08-24 — H-LOAN-ASSISTED-051

- Se fabricaron y conectaron las tarjetas 6/12/18/24/“Otro”; todas las cifras provienen de `financial-legacy`, sin cálculo financiero frontend.
- Se creó `loan_term_policy` como autoridad mínima de UX y se intersecta con el máximo Google. Reglas legacy sin plazo válido se omiten.
- Cualquier administrador activo puede iniciar asistencia con motivo/TTL; solicitudes y nómina capturan actor real, afiliado contexto, sesión y motivo.
- Se añadió el destino catalogal `prestamo` para el alta real en `program_requests`, sin duplicar tasas o reglas Google.
- Migraciones y Edge desplegadas; recoveries probados con rollback; live/browser/reconciliación en PASS.

```text
H-LOAN-ASSISTED-051 RESULT
Status: PASS
Files changed: frontend loan/admin/auth/repositories/bundle/cache; Edge financial-legacy; migrations/recoveries 20260824000200/210; tests y gobierno ADR-051
Source-of-truth verdict: PASS — Google financiero + política UX Supabase sin superposición
Invariant verdict: PASS — actor/contexto auditados, cálculo backend, diseño completo
Build: PASS — 83 fuentes; bundle SHA-256 8DB713337EAEE03C554CE23F3D29A0E20FC371A204D1C89EB6B9E60E0564416F
Tests: PASS — static, live, recoveries y Chrome real
Security: PASS — RLS/RPC, anónimo 401, usuario normal denegado, TTL/no anidamiento
Legacy impact: READ ONLY para criterios; writer Google sin cambio
Unexpected files changed: no evaluable por ausencia de metadata Git; listado explícito en reporte
Known limitations: none dentro del alcance aprobado
Evidence: docs/FLEXIBLE_LOAN_ASSISTANCE_REPORT.md
```

# 2026-08-24 — H-LOAN-RESULT-COPY-001

- Se sustituyó exclusivamente `Pagarías por {periodicidad}` por `Cada pago será de` en la tarjeta de resultado.
- No cambiaron importes, cálculos, Edge, Supabase, Google, selección, navegación ni seguridad.
- Bundle de 83 fuentes, HTML `v106`, PWA `v50`; suites estáticas y Chrome real `PASS`.

```text
H-LOAN-RESULT-COPY-001 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; tests de loan/cache/browser; docs de evidencia
Source-of-truth verdict: NOT APPLICABLE — sólo copy
Invariant verdict: PASS — correspondencia fuente/bundle y UI preservada
Build: PASS — SHA-256 829778682CE2BB2EC8254EBE85210116E763403CF7761431A31BD4E7C9742313
Tests: PASS — static + Chrome real
Security: NOT APPLICABLE
Legacy impact: NO INTERACTION
Unexpected files changed: no evaluable por ausencia de metadata Git
Known limitations: ninguna
Evidence: docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md
```

# 2026-08-24 — H-LOAN-FUND-RATE-CARDS-001

- Las CARD de fondos muestran la tasa y periodicidad reales del overview (`rate` + `rate_period`) debajo del monto máximo.
- No se modificaron Edge, Supabase, Google, reglas, cálculos, solicitudes ni seguridad; el cambio es exclusivamente de presentación read-only.
- Bundle reproducido desde 83 fuentes, HTML `v105`, PWA `v49`. Chrome verificó `2% quincenal` y `3% quincenal` contra el overview y mantuvo selección, recálculo, nómina, cuatro pasos y navegación.

```text
H-LOAN-FUND-RATE-CARDS-001 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-loan-auto-recalc-browser.js; tests de cache; docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — Google/Edge siguen siendo autoridad de tasa y periodicidad
Invariant verdict: PASS — INV-015/036/055/057 preservadas
Build: PASS — 83 fuentes, bundle syntax, v105/v49
Tests: PASS — static + Chrome real; tasas coinciden exactamente con overview
Security: NOT APPLICABLE — sin cambio de Auth, RLS, RPC o secretos
Legacy impact: READ ONLY / NO WRITE
Unexpected files changed: no evaluable por ausencia de metadata Git
Known limitations: ninguna dentro del alcance
Evidence: docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md
```

# 2026-08-24 — H-LOAN-UI-VISUAL-FIDELITY-FIX-002

- La validación visual del propietario detectó que el corte anterior era insuficiente. Se corrigió la composición con gradiente/glow, tarjeta elevada de monto, slider, importes rápidos derivados del rango real, fondos, plazos comparables y footer fijo.
- Se restauró el flujo autorizado `Monto → Destino → Documentos → Resumen`, con bloqueo ante cotización stale, firma/términos y writer existente `ProgramRequestRepository.createFinancial`.
- `FinancialLegacyRepository`, `useFinancialLegacy`, `loadOverview`, `requestQuote`, `FinancialSimulationResult`, Edge, Google, Apps Script, reglas y datos permanecen sin cambios. Impacto y talón siguen `DISABLED/PENDING`.
- Se retiró del frontend la presentación especial hardcodeada de `$15 × pagos`; todo importe se obtiene del resultado autoritativo.
- Bundle 82 fuentes, HTML `v102`, PWA `v46`; suites estáticas y Chrome real `PASS`. Browser confirmó `visual_fidelity`, cuatro pasos, regreso, debounce, una consulta simultánea y cero excepciones.

```text
H-LOAN-UI-VISUAL-FIDELITY-FIX-002 RESULT
Status: PASS
Files changed: app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-simulator-ui-cutover.js; scripts/test-loan-auto-recalc-browser.js; scripts/test-h007.js; scripts/test-h0072.js; docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — una autoridad financiera backend, cero fallback local
Invariant verdict: PASS — flujo vigente, resultado confirmado y writer productivo preservados
Build: PASS — 82 fuentes, bundle/sw syntax, v102/v46
Tests: PASS — loan cutover, Phase 7, H-007, H-007.2 y Chrome real
Security: PASS — repositorios y autorización backend existentes; cero secretos nuevos
Legacy impact: READ ONLY / NO CHANGE
Unexpected files changed: none; no metadata Git disponible
Known limitations: cambio de plazo live NOT APPLICABLE por perfil con una sola opción
Evidence: docs/LOAN_SIMULATOR_UI_CUTOVER_REPORT.md
```

# 2026-08-24 — H-LOAN-CUSTOM-MIN-ONE-001

- Por decisión expresa del propietario, el plazo personalizado “Otro” acepta desde 1 pago; las tarjetas sugeridas 6/12/18/24 y la leyenda “por quincena” permanecen sin cambio.
- Supabase `loan_term_policy` conserva la autoridad exclusiva de selección de plazo; Google conserva tasas, montos, máximos y reglas financieras. La Edge calcula la cotización de un pago.
- La migración guardada y aplicada exige el estado anterior exacto. Su recovery impide restaurar el mínimo 6 si ya existen solicitudes entre 1 y 5 pagos.

```text
H-LOAN-CUSTOM-MIN-ONE-001 RESULT
Status: PASS
Files changed: migración/recovery 20260824000220; screens-loan, bundle, HTML/PWA; scripts de aplicación, prueba estática/live/browser/cache; SOURCE_OF_TRUTH, INVARIANTS, DECISIONS, DATA_MAPPING, reporte y changelog
Source-of-truth verdict: PASS — Supabase define rango UX; Google permanece autoridad financiera
Invariant verdict: PASS — sugerencias 6/12/18/24 intactas, personalizado mínimo 1, máximo Google
Build: PASS — 83 fuentes, bundle/sw syntax, HTML v108, PWA v52, SHA-256 27A8AECC8016E5D93CFA51C11BFFF06A756D3B476DB141FFEB2AC9241C30A162
Tests: PASS — static, live term=1, recovery transaccional y Chrome real term=1
Security: PASS — RLS/grants sin cambio, tabla directa y RPC anónima denegadas
Legacy impact: READ ONLY — tasas, reglas, máximos y cálculo Google sin cambio
Unexpected files changed: no evaluable por ausencia de metadata Git; inspección limitada al alcance declarado
Known limitations: ninguna dentro del alcance aprobado
Evidence: docs/FLEXIBLE_LOAN_ASSISTANCE_REPORT.md
```

# 2026-08-24 — H-LOAN-FUNDS-ROOT-CAUSE-001

- Se auditó read-only la hoja autoritativa `Criterios de fondos`, el perfil real, la Edge, el contrato Repository y Chrome real para explicar los ocho eventos 2026 de un pago.
- Los ocho eventos coinciden por categoría, sindicato y plazo. Al 2026-08-24, Google clasifica 3 `AVAILABLE`, 2 `UNAVAILABLE` y 3 `SCHEDULED`; por ello el backend incluye seis programas objetivo y la UI muestra tres eventos disponibles.
- Se corrigieron dos defectos generales: las sugerencias 6/12/18/24 dejaron de ser una puerta de elegibilidad, y el Repository acepta `termOptions: []` cuando existe un rango personalizado válido 1–1.
- No se añadieron excepciones por usuario/fondo/fecha, no se tocaron Google ni Apps Script y no se creó ninguna solicitud financiera.

```text
H-LOAN-FUNDS-ROOT-CAUSE-001 RESULT
Status: PASS
Files changed: supabase/functions/financial-legacy/index.ts; app/financial-legacy-repository.js; app/screens-loan.jsx; app/bundle.js; SutiApp.html; sw.js; scripts/test-loan-simulator-ui-cutover.js; scripts/audit-financial-funds-root-cause.js; scripts/test-financial-funds-multiprofile-live.js; scripts/test-one-payment-funds-live.js; scripts/test-assisted-loan-browser.js; docs/INVARIANTS.md; docs/FINANCIAL_FUNDS_ELIGIBILITY_ROOT_CAUSE_RESULT.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — criterios/tasas/fechas permanecen Google; perfil Supabase; política de plazo Supabase; cero autoridad duplicada
Invariant verdict: PASS — sugerencias no filtran elegibilidad y el rango personalizado 1–1 es cotizable
Build: PASS — 83 fuentes, bundle/sw syntax, HTML v111, PWA v55, bundle SHA-256 FE4425ABEF1016708A859C862AE5E7C354F4780008C415BC365AB8BD917BADCB
Tests: PASS — auditoría 8/8, multiperfil live, term=1 live, suites estáticas y Chrome real
Security: PASS — Edge JWT requerida; actor real/contexto separados; sesiones QA cerradas; ningún secreto frontend
Legacy impact: READ ONLY — Google writes 0; Apps Script writes 0
Unexpected files changed: no evaluable por ausencia de metadata Git; inventario explícito del alcance registrado
Known limitations: inconsistencia autoritativa fila 103 documentada y no modificada
Evidence: docs/FINANCIAL_FUNDS_ELIGIBILITY_ROOT_CAUSE_RESULT.md
```

# 2026-08-24 — H-FINANCIAL-VISIBILITY-001

- Se reservó exclusivamente `Criterios de fondos!P` como `VISIBILIDAD SUTIAPP`; A:O y M quedaron intactas.
- Se implementaron AUTO/MOSTRAR/OCULTAR, ventana de cuatro meses calendario, permanentes, permiso específico, auditoría, fingerprint fail-closed, writer P-only por Sheets API y panel Admin productivo.
- Catálogo, matriz multiperfil, seguridad, navegador e intercambio reversible live pasan. No se introdujo bypass, segunda autoridad ni credencial personal productiva.

```text
H-FINANCIAL-VISIBILITY-001 RESULT
Status: PASS
Files changed: migraciones/recovery 20260824000230 y 20260824000231; financial-legacy + visibility-policy; financial-criteria-admin; manifiesto Apps Script; repositories/stores/Admin UI; bundle; HTML/PWA; pruebas y scripts OAuth/deploy; SOURCE_OF_TRUTH, INVARIANTS, DECISIONS, reporte y changelog
Source-of-truth verdict: PASS — Google P es autoridad única del modo; Supabase sólo autoriza/audita
Invariant verdict: PASS — A:O/M preservadas; elegibilidad precede override; sin cálculo frontend
Build: PASS — 83 fuentes, bundle syntax, HTML v112, PWA v56
Tests: PASS — política, catálogo live, seguridad, multiperfil, browser UI, inicialización P y AUTO→MOSTRAR→OCULTAR→AUTO
Security: PASS/FAIL-CLOSED — usuario común/anónimo/fingerprint inválido denegados; OAuth mínimo sólo en Edge Secrets; sin bypass
Legacy impact: SAFE CHANGE — únicamente P/P1; A:O y M sin cambios; resultado final AUTO
Unexpected files changed: no evaluable por ausencia de metadata Git; alcance inventariado explícitamente
Known limitations: no hay metadata Git para producir diff autoritativo; los respaldos pre-cambio se conservan en C:\tmp para recuperación
Evidence: docs/FINANCIAL_PROGRAM_VISIBILITY_RESULT.md
```

# 2026-08-24 — H-HOME-HEADER-001

- Se añadió `home.header.collapsed` al registro declarativo, con la foto aprobada incluida offline y sin referencias directas desde Inicio o Admin.
- La cabecera revela la foto del 35 % al 100 % del colapso, con parallax 55 %, escala 1.08 → 1.00, recorte 50% 32%, sin velo y usando sólo transform/opacity.
- Branding administra el override Supabase mediante la frontera `assets.write`; `VisualContent` lo proyecta al store en memoria y `useAsset` actualiza Inicio sin recarga ni polling.
- Chrome real confirmó scroll abajo/arriba reversible, ausencia de overflow horizontal y la tarjeta Admin completa.

```text
H-HOME-HEADER-001 RESULT
Status: PASS
Files changed: registro/store/resolver visual; repositorios; Inicio; Branding; bundle; asset offline; HTML/PWA; pruebas y gobierno
Source-of-truth verdict: PASS — precedencia explícita ADR-054, override Supabase y proyección en memoria
Invariant verdict: PASS — consumo exclusivo por home.header.collapsed
Build: PASS — 83 fuentes, bundle/sw syntax, HTML v113, PWA v57
Tests: PASS — pruebas estáticas/regresión y Chrome real autenticado
Security: PASS — assets.write/RLS; sin secretos nuevos
Legacy impact: NOT APPLICABLE
Unexpected files changed: no evaluable por ausencia de metadata Git
Known limitations: QA no mutó el asset productivo
Evidence: docs/HOME_HEADER_COLLAPSED_RESULT.md
```
# 2026-08-24 — H-LOAN-RESULT-LOADING-UX-001

- La tarjeta de resultado separa `INITIAL_LOADING`, `RECALCULATING`, `READY` y error sin cifras falsas, cálculo local ni resultado stale de otra selección.
- Siete odómetros reemplazan por completo las franjas opacas y conservan estructura/altura. Cada track recorre seis vueltas en 1 s, se detiene con 90 ms por columna y usa blur proporcional exclusivamente en sus glifos internos según ADR-055.
- Los cinco importes usan `SmoothMoney` accesible; reduced/frozen motion saltan al valor final sin giro ni blur.
- Durante recálculo se conserva únicamente el último resultado confirmado de la sesión visual, atenuado con `Actualizando…`; el resultado vigente sigue siendo el único que habilita el flujo.
- Bundle 83 fuentes, HTML `v116`, PWA `v60`. Chrome real aislado pasó 100/1000/3000 ms con 27 tracks, `layoutShift=0`, 0 barras opacas, error/retry, recálculo y accesibilidad.
- Google, Apps Script, Edge, Repository, contrato, Supabase, reglas y cálculos: `NO CHANGE / NO WRITE`.
- Evidencia: `docs/LOAN_RESULT_LOADING_UX_REPORT.md`.

## 2026-08-24 - H-LOAN-RESULT-LOADING-UX-001 / fondo de un pago

- Se corrigio el disparador del odometro para asociarlo a cada cotizacion aceptada y no unicamente a la cifra final.
- Chrome real confirmo Fondo A -> Fondo B -> Fondo A con plazo 1, importes identicos y reinicio de 27 tracks en ambas transiciones.
- No cambiaron datos, calculos financieros, Repository, Edge, Google ni Apps Script. Bundle `v117`; PWA `v61`.

## 2026-08-24 - H-LOAN-RESULT-PRESENTATION-001

- Se alineo verticalmente el glifo `$` del odometro mediante transform estatico, sin escribir sobre el track animado.
- Cuando el minimo autoritativo es 1, la UI conserva el rango pero presenta `Minimo` y omite el acceso rapido `$1`; no inventa otro importe.
- Chrome real verifico geometria, ausencia del quick amount 1 y toda la matriz del odometro. Bundle `v118`; PWA `v62`.

## 2026-08-24 - H-CLEANUP-VERIFY-001

- Se reparó la puerta de verificación sin modificar código productivo: versiones PWA se validan por sincronía real, los contratos estáticos reflejan RPC/clasificaciones vigentes y existe una suite local canónica que excluye pruebas live/browser y las dos integraciones Google parametrizadas.
- El smoke Chrome dejó de admitir falsos positivos por promesas CDP abandonadas, usa timeouts/cierre verificable y cubre Login, Inicio, Perfil, Credencial, las nueve entradas de Tu Sindicato con apertura real de una pantalla, Convenios, Finanzas, Préstamo y Admin.
- Suite estática 34/34, sintaxis 15/15, bundle reproducible SHA-256 `8120441B3FFC051BE40EB1EFB4B5E10DF8ADCECC3EF46303620740997563A348`, auditoría general PASS y Chrome real PASS con 19/19 estados, cero excepciones y fondos 146/146.
- Los 401/403 de recursos Supabase protegidos continúan visibles en el reporte y se clasifican como autorización esperada; no activaron fallback. Google/Apps Script/datos/cálculos financieros: `READ ONLY / NO WRITE`.

```text
H-CLEANUP-VERIFY-001 RESULT
Status: PASS
Files changed: 15 archivos de verificación bajo scripts/; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — ninguna autoridad productiva modificada ni duplicada
Invariant verdict: PASS — cálculo y writer financiero intactos; UI productiva sin cambios
Build: PASS — bundle reproducible byte a byte, SHA-256 8120441B3FFC051BE40EB1EFB4B5E10DF8ADCECC3EF46303620740997563A348
Tests: PASS — 34/34 static; 15/15 syntax; Chrome 19/19 estados; audit:all PASS
Security: PASS — Auth/RLS reales; 401/403 esperados conservados como evidencia; cero secretos nuevos
Legacy impact: READ ONLY / NO WRITE
Unexpected files changed: ninguno dentro del inventario verificable; metadata Git ausente

```

## Fase 1 Auth / Affiliate Certification - 2026-08-24

- Live: 947 affiliates, 3 Auth, 3 bindings, 944 sin Auth, 0 Auth huerfanos y 0 wrong/ambiguous bindings; duplicados historicos intactos.
- Matriz A/B/Admin/anonimo PASS para Auth, RLS, aislamiento privado, permisos e impersonacion actor/contexto.
- Recovery real PASS y credencial original restaurada. Corregida carrera `SIGNED_OUT` que dejaba reset sin cierre; bundle regenerado desde 83 fuentes.
- 34/34 static y Chrome focalizado PASS; 0 secretos frontend, 0 autoridad local productiva y 0 fixtures transitorios.
- Resultado actualizado por ADR-056: `PASS_WITH_DEFERRED_PRODUCTION_ACTIVATION_TEST`; `AUTH-PROD-ACTIVATION-CERT` queda para release online.
- Evidencia: `docs/AUTH_AFFILIATE_PHASE1_CERTIFICATION.md`.

```text
Known limitations: dos integraciones Google parametrizadas son NOT APPLICABLE en la suite local sin argumentos autorizados
Evidence: salida de test-static-suite, reproducción aislada del bundle, smoke Chrome --full --summary y audit.ps1 -Check all
```

## Fase 2 Affiliate Document Association DRY RUN — 2026-08-24

- Dry run live read-only: 12,901 `affiliate_files`, 13,047 `private_assets`, 25,358 referencias históricas y tres buckets reconciliados; escrituras DB/Storage/Auth/Google = 0.
- Clasificación: 12,901 `ALREADY_CORRECTLY_LINKED`; `EXACT_MATCH=0`, `AMBIGUOUS_MATCH=0`, `NO_MATCH=0`, `WRONG_EXISTING_LINK=0`, `ORPHAN_ASSET=0`.
- Duplicados respetados: 367 documentos de controles duplicados se sostienen por UUID existente y procedencia; nombre/email/heurística usados = 0.
- Storage: `private-assets` y `public-assets` sin huérfanos; cinco objetos `app-assets` sin registry quedan `ORPHAN_STORAGE_OBJECT`, identificados por fingerprints y sin modificación.
- Verificación final: `py_compile` PASS, suite estática 34/34 PASS, búsqueda de secretos 0 coincidencias; revisión arquitectónica `APPROVED` con instrucción de detenerse antes de mutaciones/Fase 3.
- Photo/DK: 487/487 y cero autoridades múltiples. Legacy: 12,279 referencias privadas no afiliado permanecen protegidas; cero reintentos de los tres fallos históricos.
- Resultado: `DRY_RUN_PASS`. No se aplicaron relaciones y no se avanzó a Fase 3.
- Evidencia: `docs/AFFILIATE_DOCUMENT_ASSOCIATION_DRY_RUN.md` y `scripts/dry-run-affiliate-document-association.py`.

## Fase 3 Expediente End-to-End — 2026-08-24

- El propietario cerró Fase 2 como `PASS / CLOSED`; writes documentales pendientes, relaciones ambiguas/incorrectas y huérfanos `private-assets` = 0. Los cinco huérfanos públicos quedan separados bajo `APP-ASSETS-ORPHAN-AUDIT`.
- Se retiró `DATA().docs` como autoridad productiva. `DocumentosScreen` consume exclusivamente `AffiliateRepository.getDocuments()` → Supabase/RLS/Storage, con URLs privadas firmadas por 300 s y estados loading/empty/error/retry sin fallback.
- Chrome real: A 34 documentos, B 19; perfil/foto/credencial/control correctos; refresh regenera capacidades; switch A→B conserva cero URLs/documentos/identidad stale.
- RLS live: A↔B denegado para affiliate UUID, relaciones y rutas privadas exclusivas; Anonymous denegado. Admin `assets.read` abre A/B; usuario normal Admin denegado.
- Impersonación Admin→B conserva `auth.uid()` real, proyecta Perfil/Credencial/Foto/Expediente B, restaura Admin y deja cero contexto stale tras logout.
- Suite estática 35/35 y Chrome completo PASS. Writes en `affiliate_files`, `private_assets`, Storage, Auth y Google = 0; solo start/stop auditado de la sesión de impersonación solicitada.
- Resultado: Fase 3 `PASS`; dominio `PASS_WITH_DEFERRED_PRODUCTION_ACTIVATION_TEST`, no `CLOSED` hasta `AUTH-PROD-ACTIVATION-CERT` online.
- Evidencia: `docs/AFFILIATE_EXPEDIENTE_PHASE3_CERTIFICATION.md`.

## 2026-08-25 — H-ARCH-REGISTRY-NAVIGATOR

- Se creó un Registry derivado particionado, generador completo/incremental, freshness fail-closed, lookup por aliases, grafo de impacto y formato Observatory-ready; no se construyó UI.
- Cobertura inicial: 12 dominios, 15 screens, 20 admin screens, 11 routes, 373 components, 16 handlers, 14 hooks, 27 repositories, 9 services, 102 tables, 901 columns, 107 FK, 99 RPC, 3 Edge Functions, 4 buckets, 75 permissions, 228 RLS policies y 94 tests.
- La skill interna `sutiapp-architecture-navigator` quedó con invocación implícita y `AGENTS.md` la hace obligatoria antes de guardians para toda tarea futura; fallback discovery es automático y el trabajo rutinario permanece interno.
- Suite offline PASS: generación, fresh/stale, feature/screen/table/column lookup, dominio focal separado de impacto cross-domain, reverse dependencies, Admin↔frontend, permissions, tests, fallback, incremental add/remove, secretos/PII y determinismo byte a byte.
- Comparación reproducible Perfil/Credencial, Convenios y Suti Préstamo: 177 archivos candidatos por búsquedas amplias frente a 30 archivos primarios por tres lookups; no se estimaron tokens.
- Supabase, Storage, Auth, Google, Apps Script, datos, reglas financieras, business logic y runtime: `NO CHANGE / 0 WRITES`.

```text
H-ARCH-REGISTRY-NAVIGATOR RESULT
Status: PASS
Files changed: AGENTS.md; scripts/generate-architecture-registry.py; scripts/test-architecture-registry.py; scripts/compare-architecture-navigation.py; docs/architecture/**; .agents/skills/sutiapp-architecture-navigator/**; docs/ARCHITECTURE.md; docs/SOURCE_OF_TRUTH.md; docs/DECISIONS.md; docs/AGENT_CHANGELOG.md
Source-of-truth verdict: PASS — índice derivado, una sola autoridad de origen y cero autoridad runtime nueva
Invariant verdict: PASS — no modifica datos, frontend, bundle, schema, RLS ni legacy
Build: NOT APPLICABLE — runtime productivo intacto
Tests: PASS — suite específica completa; skill validator PASS; comparison 177→30
Security: PASS — 0 secretos, 0 PII, exclusión de archivos sensibles y 0 llamadas externas
Legacy impact: NOT APPLICABLE / NO READ EXTERNAL / NO WRITE
Unexpected files changed: no detectables mediante inventario; metadata Git ausente
Known limitations: análisis dinámico requiere discovery dirigido; no existe Observatory visual todavía
Evidence: docs/architecture/SUTIAPP_ARCHITECTURE_REGISTRY.json; docs/architecture/HISTORICAL_TASK_COMPARISON.md; salida de scripts/test-architecture-registry.py
```
# 2026-08-25 — H-ADMIN-CONTENT-CONSISTENCY-001

**Objetivo:** corregir quirúrgicamente la consistencia Editor → Preview → Supabase → artículo de Noticias y barrer el mismo patrón en Admin.

**Implementación:** `RichTextEditor` dejó de insertar copy plantilla y usa el valor más reciente en acciones rápidas; `RichText` define una frontera estructurada excluida de `LiveText`; el artículo tolera `tag` opcional. Preview y público conservan un único renderer React seguro. Bundle `v121`, PWA `v65`.

**Verificación:** contrato estático `PASS`; Chrome/Supabase reversible `PASS` con payload capturado, read-back, A/B, Cancelar, reload, publicación y override; 18 superficies clasificadas, un mismo bug confirmado/corregido, cero fixtures. Sin schema, migración, cambio de autoridad, secretos o rediseño. Evidencia detallada en `docs/ADMIN_CONTENT_CONSISTENCY_REPORT.md`.

## 2026-08-25 — H-MASTER-FUNCTIONAL-COMPLETION-001

- Se creó la arquitectura canónica de catálogo/expediente/requisitos/snapshots, banco autoservicio, términos versionados, solicitudes de membresía y QR efímero; migración live reconciliada con 947 afiliados, 12,901 archivos históricos intactos, 3,421 relaciones documentales, 12 tipos, 29 requisitos, 0 cuentas bancarias y 0 términos inventados.
- Documentos, Credencial, flujo de Préstamo, membresías e Historial/Admin consumen Supabase sin `localStorage`, base64 o autoridad paralela. Admin dispone de CRUD, orden drag/drop + alternativo accesible, filtros, preview firmado y revisión auditada.
- QR estándar se genera localmente con `qrcode-generator` 1.4.4 MIT, ruta allowlisted y token efímero; no usa servicio externo ni PII.
- Build reproducible desde 90 fuentes; bundle `v123`, PWA `v67`. Contratos estáticos, expediente, préstamo y Chrome multiusuario A/B/C pasan; matriz RLS live read-only pasa sin fixtures.
- Google/Ahorro/Préstamos legacy: `NO WRITE / NO CHANGE`. Los datos bancarios históricos siguen `UNRESOLVED` y los primeros términos legales requieren decisión del propietario.
- Evidencia: `docs/MASTER_FUNCTIONAL_COMPLETION_REPORT.md`.

## 2026-08-25 — BANKING HISTORICAL SEED DRY RUN

- El propietario resolvió términos y banca: Supabase productivo; `Usuarios SUTIAPP.xlsx` seed-only; matching exclusivo por `numero_control` exacto y único.
- Dry run read-only: 947 filas, 513 con banca, 505 matches exactos, 8 ambiguos, 0 sin match, 0 cuentas Supabase, 8 inserts estrictamente potenciales, 0 updates, 0 conflictos y 0 writes.
- Integridad: el archivo actual SHA-256 `36E61B82F1BAB496B08E70BF3E1A14911A7A4E612EC3DE9F8A0669B8F2011CD3` difiere del snapshot certificado previo; 416 filas contienen notación científica y 504/513 no preservan íntegros todos los campos presentes. No se reconstruyó ningún dígito.
- No se modificaron Supabase, Google financiero, Apps Script, Excel, Auth, Storage ni datos. Se detuvo antes de importar como ordenó el propietario.
- Evidencia: `docs/BANKING_HISTORICAL_SEED_DRY_RUN.md`; script reproducible `scripts/dry-run-banking-historical-seed.py`.

## 2026-08-25 — BANKING USER-MAINTAINED APPLY

- Migración productiva aplicada para procedencia histórica parcial, estado incompleto, `account_holder` no inferido, capability `bank_accounts.read` y RPC auditadas ADD/EDIT/DELETE/SET PRIMARY.
- Seed: 513 evidencias, 505 matches exactos, 504 imports seguros, 8 ambiguos y 1 irrecuperable omitidos; reconstrucciones/heurísticas/overwrites = 0.
- Credencial preserva estructura Claude, enmascara lista, muestra “Completa tus datos bancarios”, permite edición y separa “Hacer principal”. Bundle `v124`, PWA `v68`.
- Verificación: 38/38 estáticos, CRUD reversible, RLS A/B/Anonymous/Admin, cuatro eventos de auditoría y Chrome real no Admin PASS; fixtures eliminados y total final 504.
- Google financiero y Apps Script: `NO READ / NO WRITE / NO CHANGE`. Evidencia: `docs/BANKING_HISTORICAL_SEED_RESULT.md`.

## 2026-08-25 — H-REQUIRED-DOCUMENT-UPLOAD-RESILIENCE

- Membresía y Suti Préstamo cargan primero los requisitos canónicos de `program_document_requirements`; una falla secundaria al consultar documentos existentes, firmar una vista previa o consultar términos ya no oculta los requisitos ni los controles de carga.
- `DocumentWorkflowRepository.list()` conserva la fila documental cuando una URL firmada no está disponible y marca únicamente su preview como no disponible.
- Bundle `v127`, PWA `v71`. Contrato específico PASS, suite estática 40/40 PASS y Chrome real PASS: Membresía 4 requisitos con “Subir”; Préstamo 8 requisitos con “Subir”.
- Autoridad documental: Supabase, sin fallback ni nueva fuente. Google financiero y Apps Script: `NO WRITE / NO CHANGE`.

## 2026-08-25 — H-EXPEDIENT-DOCUMENT-HYGIENE-001

- Clasificación live no destructiva: 3,421 actuales, 901 versiones históricas, 5 legacy, 7 no concluyentes y 8,567 técnicos ocultos. RLS cierra relación, activo privado y Storage al afiliado; Admin `assets.read` conserva auditoría.
- Caso certificado: 7/8 requeridos, 27 históricos preservados = 21 técnicos ocultos + 6 documentos históricos. Chrome real PASS para RLS, galerías, 33 miniaturas, filtros, imagen, PDF y navegación.
- Safe-delete audit: 9 grupos de hash/objeto compartido, 0 relaciones seguras, 0 objetos seguros, 3 objetos Storage desconocidos preservados. Eliminaciones DB/Storage: 0/0.
- Bundle `v129`, PWA `v73`. Google/Ahorro/Préstamos/Apps Script: `NO WRITE / NO CHANGE`.
- Evidencia: `docs/EXPEDIENT_DOCUMENT_HYGIENE_RESULT.md`; `data/expediente-safe-delete-recovery-manifest.json`.

```text
H-EXPEDIENT-DOCUMENT-HYGIENE-001 RESULT
Status: PASS
Files changed: migration/recovery; AffiliateRepository; Admin Identidad/Expediente; bundle/cache; auditorías/tests; gobierno/Registry
Source-of-truth verdict: PASS — autoridad canónica preservada; clasificación derivada y sincronizada
Invariant verdict: PASS — ocultamiento sin pérdida de relación, procedencia, hash u objeto
Build: PASS — bundle reproducible desde 90 fuentes
Tests: PASS — contratos estáticos y Chrome/Supabase real
Security: PASS — afiliado sólo CURRENT_DOCUMENT en relación, activo y Storage; Admin por assets.read
Legacy impact: NOT APPLICABLE / NO WRITE / NO CHANGE
Unexpected files changed: ninguno detectable; metadata Git ausente
Known limitations: 3 objetos Storage no registrados permanecen UNKNOWN y no se borran
Evidence: docs/EXPEDIENT_DOCUMENT_HYGIENE_RESULT.md
```

## 2026-08-25 — H-LOAN-PERSONALIZED-SNAPSHOT-007

- Se aplicó la excepción autorizada ADR-043: snapshot financiero derivado, temporal, personalizado por afiliado/actor/impersonación, TTL duro 15 minutos, RLS forzada y cero grants browser. No existe catálogo global.
- `financial-legacy` v18 personaliza después de perfil Supabase + Google, reutiliza `resolveQuote()`/`quoteForTerm()` desde snapshot para monto/fondo/plazo con cero Google, valida contexto sin Google y reconsulta Google al confirmar.
- La confirmación antigua de tres llamadas browser fue retirada. La nueva frontera service-only valida perfil/reglas/términos/documentos, crea solicitud y vínculos en una transacción, conserva `financial_submission_snapshot` inmutable y responde `409 CONDITIONS_CHANGED` sin insertar.
- Migración live preservó 947 afiliados, 3 solicitudes, 3 solicitudes financieras y 0 vínculos de solicitud; tabla temporal inició vacía. Dry run de migración, recovery y creación atómica/idempotente terminaron en `ROLLBACK`, cambios persistentes 0.
- Live multiusuario/perfiles/TTL/impersonación PASS; OPEN Google 1, diez cambios/monto/fondo/plazo Google 0, CONFIRM Google 1; mediana Edge final 678 ms, máximo 736 ms. Chrome automático, asistido y odómetro PASS; blank frame 0, latest-intent PASS, max in-flight 1.
- Bundle `v140`, repositorio financiero `v3`, PWA `v84`; suite estática 42/42, Deno check, sesión Chrome completa login/refresh/logout y Registry FRESH. El reviewer corrigió el mapping/queue obsoletos sin cambiar runtime. Google Sheets, Apps Script, fórmulas y reglas financieras: `NO WRITE / NO CHANGE`.
- Limitación preexistente: cero términos de préstamo publicados; UI continúa fail-closed. No se inventó solicitud productiva ni contenido legal. Evidencia: `docs/PERSONALIZED_FINANCIAL_SESSION_SNAPSHOT_IMPLEMENTATION.md`.

```text
H-LOAN-PERSONALIZED-SNAPSHOT-007 RESULT
Status: PASS
Files changed: migration/recovery; financial-legacy Edge; financial repository; Loan/Finance/Home; bundle/cache; tests; ADR/SOT/security/governance/legacy/Registry
Source-of-truth verdict: PASS — Google sigue autoridad; snapshot sólo derivado, personalizado y expirable
Invariant verdict: PASS — sin catálogo global, cálculo frontend, fallback o dependencia histórica del caché
Build: PASS — bundle reproducible desde 90 fuentes; Deno type-check PASS
Tests: PASS — 42/42 static; live multiuser/perfiles/TTL/conditions; Chrome automático/asistido/odómetro
Security: PASS — RLS forced; browser read/write 0; A↔B/Anonymous denied; actor/affiliate/impersonation/version bound
Legacy impact: READ ONLY / SAFE CHANGE — Google calls redistribuidas; 0 writes; fórmulas/reglas intactas
Unexpected files changed: ninguno detectable; metadata Git ausente
Known limitations: términos publicados 0; confirmación real permanece fail-closed hasta contenido legal del propietario
Evidence: docs/PERSONALIZED_FINANCIAL_SESSION_SNAPSHOT_IMPLEMENTATION.md
```

## 2026-08-26 — H-ADMIN-PROGRAM-CRITERIA-MATRIX-001

- `Admin → Fondos y reglas` usa en Desktop una matriz profesional de solo lectura con búsqueda, siete filtros de negocio, orden, agrupación por programa, detalle persistente, señales conservadoras y comparación de 2–4 reglas; móvil conserva íntegro su flujo anterior.
- Google `Criterios de fondos` sigue como autoridad mediante el read model `financial-legacy`; backend, writers, RLS, Apps Script, fórmulas, tasas, montos, plazos, fechas, elegibilidad y visibilidad no cambiaron.
- Lectura viva: 146 criterios, 3 programas, 35 fondos, 4 sindicatos, 6 categorías; 57 disponibles, 42 programados y 47 no disponibles; 2 grupos potencialmente duplicados y 1 potencial conflicto.
- Siete encabezados no expuestos por el read model quedan `OWNER_CLARIFICATION_REQUIRED`; no fueron interpretados ni mostrados.
- Chrome real 430/1024/1280/1440, error/reintento, refresh y cero escrituras PASS; shell Admin PASS; suite estática 48/48; Registry actualizado y FRESH.
- Evidencia: `docs/qa/H-ADMIN-PROGRAM-CRITERIA-MATRIX-001-EVIDENCE.md`.

```text
H-ADMIN-PROGRAM-CRITERIA-MATRIX-001 RESULT
Status: PASS_WITH_CLARIFICATIONS
Files changed: Desktop criteria UI/projection; bundle/cache; tests/evidence; derived Architecture Registry
Source-of-truth verdict: PASS — Google preserved; no fallback or duplicate authority
Invariant verdict: PASS — eligibility, visibility and financial values unchanged
Build: PASS — bundle reproducible from 90 sources
Tests: PASS — static 48/48; live read/security; Chrome matrix and Admin shell
Security: PASS — capability enforced at backend; unauthorized/normal/anonymous denied; writers 0
Legacy impact: READ ONLY / GOOGLE WRITES 0 / APPS SCRIPT WRITES 0
Unexpected files changed: 0
Known limitations: 7 source headers require owner clarification and remain excluded
Evidence: docs/qa/H-ADMIN-PROGRAM-CRITERIA-MATRIX-001-EVIDENCE.md
```

## 2026-08-27 — H-BRANDING-UPLOAD-001

- Se corrigió el fallo parcial de Admin → Ícono e instalación: el navegador ya no intenta `UPSERT` sobre `asset_sources`, cuyo `UPDATE` está correctamente revocado. La nueva RPC `register_branding_assets(jsonb)` registra asset, procedencia y vínculo de `app_settings` en una sola transacción, con allowlist, validación de ruta/tipo/tamaño/hash, permiso backend `assets.write` y ejecución denegada a anónimo.
- El Ícono de la app genera PNG exactos de 512, PWA 192, Apple Touch 180 y maskable 512; las cuatro relaciones Supabase y sus copias estáticas reproducibles quedaron sincronizadas por hash y dimensiones. Los objetos anteriores se conservaron en el manifest de recuperación.
- Los errores de los ocho campos de imágenes se presentan ahora dentro del control con `role=alert`; se retiró el alert genérico de esos controles. Se preservaron Sello institucional, cinco controles de identidad, tres imágenes de instalación, preview, navegación y estructura visual Claude.
- Migración/recovery dry run: `PASS`, escrituras persistentes 0. Prueba live reversible: enlace/procedencia/cross-client `PASS`, usuario normal/anónimo `DENIED`, fixture restaurado. Chrome 1440×900: ocho controles, tres posiciones, sin overflow, mensaje inline y cero alerts/escrituras ante archivo inválido.
- Google Sheets, Apps Script, Ahorro, Préstamos, fórmulas y cálculos financieros: `NO READ / NO WRITE / NO CHANGE`.

```text
H-BRANDING-UPLOAD-001 RESULT
Status: PASS
Files changed: AdminRepository; pantalla Ícono e instalación; bundle; migración/recovery y pruebas de branding; sincronizador/prueba PWA; cuatro PNG PWA; DATA_MAPPING; Architecture Registry derivado; este changelog
Source-of-truth verdict: PASS — app_settings + app_assets + app-assets permanecen como autoridad única; sin fallback
Invariant verdict: PASS — INV-015, INV-027–030, INV-032, INV-035 e INV-036 preservadas
Build: PASS — bundle reproducible desde 90 fuentes; artefactos PWA válidos
Tests: PASS — estáticas H-008/H-009/branding/PWA/pages; dry run forward/recovery; live reversible; Chrome real
Security: PASS — assets.write backend; SECURITY DEFINER con search_path vacío; authenticated-only; normal/anónimo denegados
Legacy impact: NOT APPLICABLE / NO READ / NO WRITE / NO CHANGE
Unexpected files changed: ninguno atribuible a esta H; se preservaron modificaciones preexistentes del árbol
Known limitations: las tres imágenes de instalación siguen sin configurar; assets parciales no vinculados se preservan hasta que el propietario cargue los archivos correctos
Evidence: salidas de scripts/test-branding-upload-*.{js,py}; scripts/sync-icon-installation.py --verify --verify-static; scripts/test-icon-installation.js
```

## 2026-08-27 — H-LIVE-TEXT-REMOVAL-001

- Por instrucción del propietario se retiraron el botón flotante `Editar textos`, el motor global que convertía nodos en editables, su panel de Roles y el control pendiente homónimo de Convenios.
- `ManagedCopyRepository`, `copyStore`, `LiveText`, `saveCopy` y `removeCopy` dejaron de formar parte del runtime. ADR-072 registra que `public.managed_copy_overrides` y sus filas se preservan sin lectores ni writers frontend para recuperación histórica; no se ejecutó SQL ni borrado de datos.
- Los editores administrativos específicos de Noticias, Tu Sindicato, Branding y demás dominios permanecen intactos. Bundle `v159`, caché PWA `v103`; build reproducible desde 91 fuentes con SHA-256 `2167587D3BF3F6BBA46B7B9CD01B8609EF2601976D0CE9B4BBC2F6AE31BEAD39`.
- Contratos focalizados, preservación Claude, sintaxis y Registry `FRESH`: `PASS`. Suite estática global: 54/55; el único fallo (`test-pages-deployment.js`) es preexistente y exige literalmente comillas simples, mientras el `SutiApp.html` ajeno ya estaba reformateado con comillas dobles equivalentes.

```text
H-LIVE-TEXT-REMOVAL-001 RESULT
Status: PASS
Files changed: shell/runtime de copy; Roles; Convenios; repositorios; bundle/cache; pruebas; SOURCE_OF_TRUTH; Registry derivado; este changelog
Source-of-truth verdict: PASS — managed_copy_overrides queda histórico e inactivo; copy estructural vuelve a código; sin fallback
Invariant verdict: PASS — sin autoridad paralela, borrado histórico ni cambio en editores de dominio
Build: PASS — bundle reproducible desde 91 fuentes; node --check PASS
Tests: PASS focalizado — retiro, Phase 2, consistencia editorial, preservación Claude y consumidores; suite global 54/55 por fallo preexistente de comillas
Security: PASS — se eliminó la superficie frontend de lectura/escritura de overrides; Supabase/RLS no cambiaron
Legacy impact: NOT APPLICABLE / NO READ / NO WRITE / NO CHANGE
Unexpected files changed: SutiApp.html y dos evidencias de Admin Financial Requests ya estaban modificados; sólo se añadió el cachebuster v159 al HTML
Known limitations: test-pages-deployment.js conserva una aserción literal incompatible con el reformateo preexistente del HTML
Evidence: node scripts/test-live-text-removal.js; node scripts/test-static-suite.js; node --check app/bundle.js; build reproducible por SHA-256; Architecture Registry FRESH
```

## 2026-08-27 — H-ADMIN-AFFILIATES-CRUD-DOCUMENTS-001

- Se mantuvo el editor auditado de perfiles y se hizo explícita la acción `Eliminar usuario` como baja administrativa reversible. Usa los RPC ADR-071 existentes, conserva Auth/documentos/solicitudes/historia y permite reactivación; no existe borrado físico del padrón.
- El perfil de Afiliados ahora carga documentos al expediente seleccionado. `AdminAffiliatesRepository` valida archivo y SHA-256, sube a `private-assets` y llama `register_admin_affiliate_document`; backend revalida `documents.write`, UUID/tipo/ruta/owner/MIME/tamaño/hash/motivo, crea `PENDING_REVIEW` y audita.
- `20260827001300–01320` y recovery pasaron rollback y fueron aplicadas. Los guards booleanos Storage evitan conceder lectura directa de afiliados y hacen la comprobación de referencias independiente de RLS. Aplicación: 947 afiliados, 3,425 documentos, 13,048 assets y 13,051 objetos preservados, business rows changed 0.
- Prueba live reversible: admin `PASS`; normal/anónimo y borrado de objeto referenciado `DENIED`; documento/asset/objeto/auditoría persistieron y el cleanup restauró conteos exactos. Chrome real 1024/1280/1440/430 abrió edición, baja y carga sin overflow, errores o escrituras inesperadas.
- Bundle `v160`, cache PWA `v104`, 91 fuentes, SHA-256 `A1010C695638FC24CDA942996F04EA5B2F32FD2DD41CEBC1A838F139B67B572D`. Registry `FRESH` y suite propia `PASS`; suite global 54/55 conserva únicamente el fallo preexistente de comillas en `test-pages-deployment.js`.

```text
H-ADMIN-AFFILIATES-CRUD-DOCUMENTS-001 RESULT
Status: PASS
Files changed: Afiliados UI/repository; SQL/recovery; tests; bundle/cache; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — public.affiliates + affiliate_documents/private_assets/private-assets canónicos
Invariant verdict: PASS — INV-097, INV-103, INV-104 e INV-116 preservadas
Build: PASS — bundle reproducible desde 91 fuentes; node --check PASS
Tests: PASS focalizados, migration rollback/apply, live reversible, Chrome y Registry; global 54/55 preexistente
Security: PASS — backend/RLS/Storage; normal/anónimo denied; secretos frontend 0
Legacy impact: NOT APPLICABLE / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: SutiApp.html reformateado y dos evidencias Financial Requests preexistentes, preservados
Known limitations: eliminación física prohibida; baja reversible es la operación de eliminación administrativa
Evidence: docs/qa/H-ADMIN-AFFILIATES-MODULE-001-EVIDENCE.md y scripts relacionados
```

## 2026-08-29 — H-TOPBAR-SEAL-ALIGNMENT-001

- El sello institucional decorativo del fondo de `TopBar` quedó centrado verticalmente y alineado al borde derecho tanto en Inicio como en las cabeceras internas. Tamaño, opacidad, parallax, controles, navegación, tarjetas, scroll y autoridad Supabase del asset permanecen intactos.
- Bundle reproducido desde 91 fuentes; HTML `v162`, caché PWA `v106`, SHA-256 `B62008CAAFB9874ECC190D607A856FE7110F746253EB6395A49A55959C825C4C` y reproducción determinista `PASS`.
- Contrato focalizado del encabezado, preservación Claude, sintaxis y sincronía de cachebusters `PASS`. Suite estática global 54/55; el único fallo es el preexistente de comillas literales en `test-pages-deployment.js`. El arnés browser CDP no produjo evidencia verificable en este entorno y no se contabilizó como `PASS`.
- Supabase, Auth, Storage, RLS, datos, Google, Ahorro, Préstamos y cálculos financieros: `NO READ / NO WRITE / NO CHANGE`.

```text
H-TOPBAR-SEAL-ALIGNMENT-001 RESULT
Status: PASS
Files changed: app/app.jsx; app/bundle.js; SutiApp.html; sw.js; contratos de caché/TopBar; este changelog
Source-of-truth verdict: NOT APPLICABLE — posición visual únicamente; la autoridad del sello no cambió
Invariant verdict: PASS — INV-015, INV-027 e INV-036 preservadas
Build: PASS — 91 fuentes, bundle determinista y sintaxis válida
Tests: PASS focalizados; suite global 54/55 por fallo preexistente no relacionado
Security: NOT APPLICABLE — sin cambios de Auth, RLS, permisos o secretos
Legacy impact: NOT APPLICABLE / NO READ / NO WRITE / NO CHANGE
Unexpected files changed: SutiApp.html reformateado y dos evidencias Financial Requests preexistentes, preservados
Known limitations: validación browser no acreditada porque el arnés CDP terminó sin salida verificable
Evidence: node scripts/test-home-header-collapsed.js; node scripts/test-claude-ui-preservation.js; node scripts/test-static-suite.js; node --check app/bundle.js; build reproducible por SHA-256
```

## 2026-08-30 — H-LOAN-DOCUMENT-CONTEXT-ISOLATION-001

- Se separaron de forma irreversible en código los contratos documentales de autoservicio y Administración. Autoservicio deriva el afiliado efectivo server-side y no acepta objetivo; Admin exige `documents.read` y afiliado objetivo explícito.
- Los listados ya no firman objetos ni exponen rutas. `document-access` autoriza y firma exactamente un documento por clic durante 300 segundos, con JWT, `no-store`, bucket privado y auditoría obligatoria antes de responder.
- `document_access_audit_log` conserva actor real, efectivo, objetivo, documento, propósito, modo e impersonación sin URL/token/path. RLS forzada, escritura browser revocada y lectura Admin limitada.
- Se preservaron todos los `VERIFIED`; los importados sin revisión humana se muestran como `Histórico importado`. No se cambió el gate backend final ni Google, Apps Script, Ahorro o reglas/cálculos financieros.
- Migración dry-run/apply/recovery-dry-run, Edge v1 activa, matriz viva 8/8, Chrome focal y de flujo, bundle reproducible y suite estática 61/61: `PASS`.

```text
H-LOAN-DOCUMENT-CONTEXT-ISOLATION-001 RESULT
Status: PASS
Files changed: RPC/auditoría/recovery; Edge document-access; repository y consumidores documentales; bundle/cache; pruebas; ADR/invariantes/seguridad/SOT/evidencia; Registry
Source-of-truth verdict: PASS — expediente canónico preservado; auditoría derivada sin autoridad paralela
Invariant verdict: PASS — aislamiento por afiliado efectivo, Admin explícito, firma individual, VERIFIED y gate final preservados
Build: PASS — 92 fuentes; node --check; SHA-256 7569486F2EBA39CEB530B8BF51835C1E7FD9B50C7965AFB601BDBD9E742CC773
Tests: PASS — estáticas 61/61; live 8/8; Chrome focal y flujo documental
Security: PASS — RLS forzada; JWT; normal/foreign/anonymous denied; Admin explícito; auditoría sin secretos
Legacy impact: NOT APPLICABLE / Google read 0 / write 0 / Apps Script change 0 / financial rows changed 0
Unexpected files changed: 0
Known limitations: reclasificación histórica de VERIFIED requiere decisión del propietario y otra H
Evidence: docs/qa/H-LOAN-DOCUMENT-CONTEXT-ISOLATION-001-EVIDENCE.md
```
## 2026-08-30 — H-REQUEST-SUBMISSION-E2E-REMEDIATION-001

- Se demostró la causa del 409: el trigger de snapshot documental exigía `auth.uid()` al escritor financiero service-only. La migración `20260830000300` permite exclusivamente `service_role` o usuario autenticado y mantiene anónimo denegado; no modificó filas.
- Mi Historial dejó de depender del `SELECT` directo incompleto y usa `list_self_program_request_history()`, ligado al afiliado efectivo sin selector cliente ni exposición de identidad, firma, términos, snapshots o idempotencia. `Seguir mi solicitud` invalida la proyección en memoria y relee Supabase.
- `financial-legacy` v27 devuelve contrato explícito y correlación; los 409 conocidos son accionables y los fallos de servidor ya no culpan al usuario ni exponen detalles PostgreSQL. La pantalla compartida, folio, monto, timeline y política de confeti permanecen intactos.
- E2E real completo pasó en 390×844, 430×932/reduced y 1280×900 desktop; tres fixtures se eliminaron por alcance exacto. Seguridad normal/cross-user/anon/admin/impersonación, 409 reversible, build y suite estática 63/63 pasaron. Google/App Script: 0 lecturas, 0 escrituras, 0 cambios.

```text
H-REQUEST-SUBMISSION-E2E-REMEDIATION-001 RESULT
Status: PASS
Files changed: SQL/recovery; Edge; request/history wiring; error copy; bundle/cache; tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — program_requests y request_documents preservados; sin fallback ni caché autoritativa
Invariant verdict: PASS — cálculos/146 reglas/35 fondos/3 programas, snapshot documental, folio real y UI aprobada preservados
Build: PASS — 92 fuentes; bundle SHA-256 522019A0E7F6C8ED6EFBB54441061BD6A4DC070AF4B9BDB32F9F9DE781D9194C
Tests: PASS — 63/63 static; migration/recovery; live security/error; E2E 390×844, 430×932 reduced y desktop 1280×900
Security: PASS — service-role restringido; anonymous/cross-user denied; proyección self mínima; correlación sanitizada
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: append Google posterior a aprobación sigue separado y requiere acción autorizada del propietario
Evidence: docs/qa/H-REQUEST-SUBMISSION-E2E-REMEDIATION-001-EVIDENCE.md
```

## 2026-08-30 — H-REQUEST-WORKFLOW-TIMELINE-CUTOVER-001

- Se eliminó la doble autoridad que mantenía el editor Admin desconectado y timelines hardcodeados. Admin → Finanzas → Etapas y seguimiento gobierna ahora los cuatro flujos reales de préstamo, membresía, cotización y beneficio.
- Cada alta congela un `workflow_snapshot` versionado e inmutable; editar textos, orden, responsable, SLA o retirar etapas sólo afecta solicitudes futuras. Éxito, Mi Historial y detalles Admin usan el mismo resolver central y muestran fallo controlado si la proyección no está disponible.
- La UI Admin realizó una edición y restauración reales; una solicitud de préstamo creada durante el cambio conservó el texto original después de restaurar, demostrando historia inmutable. Folio, monto, pantalla WOW, confeti y CTA a Historial permanecen activos.
- Migración/recovery, RLS, auditoría actor real, live matrix, Chrome 390/430/768/1280, cardinalidad 3/4/6/8/10 y suite estática 64/64: `PASS`. Fixtures exactas eliminadas; Google reads 0/writes 0 y documentos permanecieron 8.

```text
H-REQUEST-WORKFLOW-TIMELINE-CUTOVER-001 RESULT
Status: PASS
Files changed: workflow SQL/recovery; repositories/stores/screens; bundle/cache; E2E/tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — definición Supabase única, snapshot inmutable por solicitud y resolver central
Invariant verdict: PASS — resolución única, historia preservada, tracking validado y cero fallback local
Build: PASS — 92 fuentes; node --check; SHA-256 21BB789599B6CCAE14C09FC019F64916E42EFF5DAC563BF0B866DE8C08D3C47A
Tests: PASS — 64/64 static; migration/recovery; live; E2E 390×844, 430×932 reduced, 768×1024 y 1280×900
Security: PASS — RLS/RPC; self derivado; Admin workflow.read/write; anónimo/normal denied; auditoría durable
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: procesamiento financiero posterior a aprobación conserva su frontera legacy protegida
Evidence: docs/qa/H-REQUEST-WORKFLOW-TIMELINE-CUTOVER-001-EVIDENCE.md
```
## 2026-08-31 — H-MEMBERSHIP-ENABLED-CUTOVER-001

- Se corrigió la colisión `activo/enabled` que permitía apagar una membresía pero impedía reactivarla. El switch usa ahora un writer dedicado de una sola columna y valida el valor persistido.
- Admin → Membresías carga su autoridad al entrar directamente; Finanzas continúa consumiendo exclusivamente las filas activas de `membership_offerings`.
- `Bud Tv Ultra` quedó activa y visible en Finanzas. RLS real, persistencia tras refresh, Chrome desktop/móvil, UI preservada, Phase 4 completa y suite estática 70/70: `PASS`.

```text
H-MEMBERSHIP-ENABLED-CUTOVER-001 RESULT
Status: PASS
Files changed: repository/store de membresías; inicialización Admin; bundle/cache; tests; evidencia; Registry
Source-of-truth verdict: PASS — public.membership_offerings.enabled permanece como autoridad única
Invariant verdict: PASS — INV-036 e INV-045 preservadas
Build: PASS — bundle reproducible desde 92 fuentes; SHA-256 687412036B4592E615E981D948A0A2EA555B11842B1A67FBBE5CCB408EBEBE76
Tests: PASS — 70/70 static; live focal; Phase 4 live; Chrome desktop y 390x844
Security: PASS — memberships.write backend; normal/anon DENIED; lectura pública limitada a enabled=true
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0 / financial calculations changed 0
Unexpected files changed: 0
Known limitations: 0 dentro del alcance
Evidence: docs/qa/H-MEMBERSHIP-ENABLED-CUTOVER-001-EVIDENCE.md
```

## 2026-08-31 — H-PROGRAM-PRODUCT-COMMERCIAL-MODE-AND-SOLD-001

- `program_catalog_items` incorpora tres modalidades comerciales explícitas y un estado Vendido independiente, sin duplicar catálogo ni sobrecargar `requires_quote`.
- Los 35 productos Casa quedaron `DIRECT_CONTACT` conservando 35/35 precios, procedencia y assets; los otros productos preservaron 80 fijos y 20 de cotización. Edge v32 y el trigger central deniegan contacto directo/vendido server-side.
- Chrome real validó Casa con precio y contacto sin simulador, VENDIDO en tarjeta/detalle sin acciones y el editor Admin con tres modos y ambos switches. Todas las pruebas de vendido fueron transaccionales o aisladas; no se alteró evidencia productiva.

```text
H-PROGRAM-PRODUCT-COMMERCIAL-MODE-AND-SOLD-001 RESULT
Status: PASS
Files changed: schema/recovery; repository/store/screens; Edge; bundle/cache; tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — program_catalog_items permanece autoridad única
Invariant verdict: PASS — modalidad, vendido y enabled independientes; 65 precios preservados
Build: PASS — bundle reproducible desde 95 fuentes; Edge v32 ACTIVE y bundle remoto verificado
Tests: PASS — migration/runtime/recovery/live/browser focal; suite estática 75/75
Security: PASS focal — trigger/Edge/RPC/RLS; direct DML denied; sold_by hidden
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0
Unexpected files changed: 0
Known limitations: no se inventó cotización real para repetir el E2E ADR-087; su evidencia vigente se preserva
Evidence: docs/qa/H-PROGRAM-PRODUCT-COMMERCIAL-MODE-AND-SOLD-001-EVIDENCE.md
```

## 2026-08-31 — H-SUTIAPP-PROGRAM-PRODUCTS-ADMIN-CUTOVER-001

- Admin incorpora `Programas · Productos` agrupado por 12 programas y escribe exclusivamente `program_catalog_items` mediante RPC; Marketplace permanece separado.
- La decisión owner reconcilió 65/65 filas con precio a `requires_quote=false` sin cambiar ningún `price_cash`; Aires 16/16 y todos los demás catálogos con precio quedaron certificados.
- Alta, edición, precio fijo/cotización, imagen, orden y activar/desactivar pasaron en Chrome real hasta el frontend afiliado. La fixture y su objeto Storage se eliminaron exactamente.
- RLS/RPC/Storage, guard cross-actor, migración, recovery dry-run previo a actividad, bundle, UI preservation y suite estática 72/72: `PASS`. Google, Apps Script, finanzas, documentos, simulador y Panel Empresarial: cero cambios.

```text
H-SUTIAPP-PROGRAM-PRODUCTS-ADMIN-CUTOVER-001 RESULT
Status: PASS
Files changed: catálogo Admin/repository/store; SQL/recovery; bundle/cache; tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — program_catalog_items/program_catalog_item_assets permanecen autoridad única
Invariant verdict: PASS — INV-059–062 e INV-146–149 preservadas
Build: PASS — bundle reproducible desde 94 fuentes; node --check PASS
Tests: PASS — 72/72 static; migration/recovery; live reconciliation; Chrome E2E real
Security: PASS — RPC/RLS/Storage mínimo privilegio; anon/no autorizado denied; cross-actor denied; secretos browser 0
Legacy impact: NOT APPLICABLE / Google read 0 / write 0 / Apps Script change 0 / financial rules changed 0
Unexpected files changed: 0
Known limitations: recovery productivo queda fail-closed después de historia Admin; no se ejecutó tras el E2E
Evidence: docs/qa/H-SUTIAPP-PROGRAM-PRODUCTS-ADMIN-CUTOVER-001-EVIDENCE.md
```

## 2026-09-01 — H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001

- Se separó la baja administrativa del archivo reversible: `public.affiliates` sigue siendo el único maestro y “Eliminados” es una proyección del mismo UUID/control.
- El backend excluye archivados de identidad efectiva, claim e impersonación y protege nuevas `program_requests`; Auth e historia permanecen intactos.
- Admin Afiliados conserva su pantalla y responsive, agrega Archivo/Restauración y convierte Expediente en galería privada con versión, procedencia, thumbnail, visor y reemplazo no destructivo.
- Forward, recovery y matriz archivo/restauración pasaron contra producción dentro de `ROLLBACK`: 947 afiliados, 3,434 documentos, 15 solicitudes y 4 eventos quedaron idénticos; persistencia 0.

```text
H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001 RESULT
Status: PASS_WITH_OWNER_DECISION — implementación preparada; apply productivo pendiente de autorización
Files changed: identidad/Admin repositories; pantalla y bundle; SQL/recovery; tests; gobierno/evidencia; Registry
Source-of-truth verdict: PASS — public.affiliates único; documentos y Auth conservan autoridades existentes
Invariant verdict: PASS — archivo reversible, historia preservada, bloqueo backend y versionado no destructivo
Build: PASS — bundle reproducible desde 95 fuentes; SHA-256 BDA114074AEAFCB7EF81B403E0808956F245C707737D13508C1E768725F32A0C
Tests: PASS — 78/78 static; forward/recovery/lifecycle dry-run productivo; 0 persistencia
Security: PASS preparado — RLS/RPC, anon denied, identidad efectiva y trigger central; E2E posterior al apply pendiente
Legacy impact: NO INTERACTION / Google read 0 / write 0 / Apps Script change 0 / financial logic change 0
Unexpected files changed: 0
Known limitations: migración y E2E productivo con archivo legítimo requieren autorización posterior
Evidence: docs/qa/H-ADMIN-AFFILIATE-ARCHIVE-AND-DIGITAL-FILE-001-EVIDENCE.md
```
## 2026-09-03 — H-AUTH-PROD-ACTIVATION-CERT-001

- Se eliminó el falso éxito de activación/recuperación y se publicó preflight fail-closed, OTP, callback de password y verificación del vínculo.
- Site URL y redirects productivos quedaron corregidos. Resend Custom SMTP usa `auth.sutiapp.com`, remitente `no-reply@auth.sutiapp.com`, TLS 1.3 y credencial de mínimo privilegio fuera de Git.
- Certificación completa `PASS`: activación y recuperación con correo real, callbacks en GitHub Pages, password, vínculo, login, doble activación controlada y alta desde Admin.
- Supabase quedó en 100 correos Auth/hora y 60 segundos por dirección. El plan Resend Free aceptado por el propietario impone la capacidad efectiva de 100 correos diarios y 3,000 mensuales.
- Cinco afiliados QA acumulados quedaron archivados; Auth y auditoría vinculada se preservaron. Los afiliados productivos históricos no se modificaron durante el cierre SMTP.
- Evidencia: `docs/qa/H-AUTH-PROD-ACTIVATION-CERT-001-EVIDENCE.md`.


## Private Savings administrative review ? 2026-09-06

Migration 20260906000500 is APPLIED independently of still-pending operations 001?004. savings_review_batches / savings_review_records / savings_review_events are the sole authority for private administrative proposals, with optional observations and immutable source/history. All 1,463 captured rows/incidents were loaded for review; no source evidence, participant, financial ledger or self reader changed. RESOLVED is administrative review only, never financial certification/publication. Admin read/write/identity-review permissions are enforced in backend. Full real-session acceptance remains unverified because the configured automated account returns invalid_credentials; owner-account identification is pending. See docs/qa/evidence/savings-admin-review-20260906/RESULT.md for evidence and delivery status.

Review import normalization 006 is applied before publication, with immutable backup of 708 derived projections and no change to raw source or financial records. Direct source verification preserves blanks versus explicit zero and correct AA:DO bounds.


## H-SAVINGS-ACCESS-001 - email-controlled private review

Owner requested OPEN now and configurable email restrictions. Applied migration 007 with default OPEN, zero assignments/events, private definition backup and guarded recovery. Added manager-only access card with consult/edit levels using existing section responsibility APIs. SQL/RLS/actual authenticated-role checks, focused browser and dependent review tests PASS. Isolated v212/cache159 delivery excludes pending financial operations and unrelated Auth edits. Full authenticated/global matrix remains BLOCKED at existing automated login timeout; no global PASS claimed. Evidence: docs/qa/evidence/savings-access-20260906/RESULT.md.


## H-SAVINGS-NAVIGATION-001 - plain Savings person navigation

Owner-authorized UI-only improvement: immediate per-person review/dialog, previous/next, preserved list/focus, readable Spanish and mobile fields. All sections/actions/data authority retained; no financial/Google/permission changes. Focused browser and generated two-chunk scope checks PASS. v213/cache160 excludes pending operational work. Registry structural update N/A for copy/CSS/microinteraction; hash staleness declared. Evidence: docs/qa/evidence/savings-navigation-20260906/RESULT.md.

H-SAVINGS-NAVIGATION-001 final delivery v214/cache161 also resolves the actual enclosing Admin/mobile scroll container; browser checks assert immediate top and exact outer/inner-list restoration. No shared shell files changed.


## H-SAVINGS-HISTORY-001

Private Savings Admin now exposes original first deduction (F), separate plan start (X), dated source amounts, private corrections and future estimates. Additive permission-checked RPC joins participant to original exact Folio; duplicate rows require choice. No financial/Google writes; before/after hashes unchanged. See docs/qa/evidence/savings-history-20260906/RESULT.md. Delivery excludes pending operations001-004.


## H-SAVINGS-SIMPLE-001

Authorized private Savings review simplification: compact original balance/amount/first-date/status summary and seven persistent person sections. Old auxiliary fields remain secondary; all correction fields and pending edits preserved. No financial, repository, schema, Google or permission changes. Evidence: docs/qa/evidence/savings-simple-20260906/RESULT.md.


## H-SAVINGS-WITHDRAWALS-001

Private withdrawal history now uses every matching original-Folio Solicitud de retiro row with D date/G amount/H status. Replaces misleading Ahorro aggregate cards, keeps historical data and individual review with parent return. Additive admin-only reader009 applied with unchanged data fingerprints and owner example verified. See docs/qa/evidence/savings-withdrawals-20260906/RESULT.md. No financial posting/Google write/public balance change.


## H03 — Disk I/O: refresco administrativo (2026-09-07)

Autorización explícita posterior a H01/H02 PASS. Nueva RPC INVOKER delegante conserva getter protegido y 48 políticas; huellas efímeras RLS por siete dominios, revalidación continua y descarte por actor/sesión/impersonación. Chrome real: 9→1 llamadas, 45.016→1.713 bytes y proyecciones idénticas. 16 casos aislados, 12 Chrome locales y 12 publicados, matriz backend A–H y regresión global local/publicada PASS. Build aislado con sólo tres chunks; dff4099 publicado, bundle221/worker168. Rollback probado. Fallo estático histórico de Finanzas documentado contra baseline, sin cambiar ese dominio. Trabajo ajeno preservado; no se declara resuelto el paging del host ni se inicia otra H. Evidencia: [H03/VERIFICATION.md](qa/evidence/disk-io-remediation/H03/VERIFICATION.md).


## H04 — Disk I/O: RLS documental y Storage privado (2026-09-07)

Autorización explícita tras H01/H02/H03 PASS. Una policy USING separa tres ramas equivalentes, sin nuevos índices ni permisos. Consulta exacta: 3.044→0 documentos, 28.164→757 hits; 192 casos antes/candidato y 192 live iguales. Regresión global local/GitHub Pages PASS; 252 funciones y 227 policies adicionales intactas. Recovery/idempotencia/drift PASS. Altas concurrentes anteriores al despliegue reconciliadas sin borrado. Sin cambios frontend, finanzas ni históricos por H04. Carpetas vacías de preparación fuera del repo conservadas tras bloqueo automático de limpieza, sin efecto productivo. Evidencia: [H04/VERIFICATION.md](qa/evidence/disk-io-remediation/H04/VERIFICATION.md). No se inicia otra H.


## H05 - Disk I/O: Savings read work (2026-09-07)

Owner-authorized after H01-H04 PASS. One measured evidence index and one conditional endpoint delegate to the exact certified getter; no financial/history/rule changes. Ten full real-case equivalence checks, 24 table hashes, backend security/invalidation and recovery pass. Memory-only projection validated on each read, identity/session/context/write/error invalidation. Isolated two-chunk release, global local/production regression, complete Registry suite and public byte verification PASS. Financial payload/UI unchanged; 24 tables identical. Evidence: [H05 PASS](qa/evidence/disk-io-remediation/H05/VERIFICATION.md). No H06.

## 2026-09-07 — Disk I/O H06: demanda de catálogo y recursos privados — PASS

Solicitud explícita H06; H01–H05 PASS. Catálogo por programa, firmas por visibilidad y previews por clave estable, con deduplicación sólo en vuelo y separación de actor/sesión/contexto. Sin modificación backend/RLS/TTL/buckets, reglas financieras, productos, históricos ni diseño. Navegación publicada: 134→3 productos, 268→27 vínculos, 268→6 objetos firmados, 57.003.176→9.478.048 bytes. Quince comparaciones completas y UI Admin iguales; 192 casos RLS; trece suites focales; regresión global local/GitHub Pages y Registry PASS. Documentos históricos intactos; una inserción concurrente de otro actor documentada. Runtime 009885b, bundle223/worker170, workflow34182408615 SUCCESS; 21 archivos públicos verificados. Rollback preparado y trabajo previo preservado en checkout aislado. [Verificación](qa/evidence/disk-io-remediation/H06/VERIFICATION.md), [revisión](qa/evidence/disk-io-remediation/H06/ARCHITECT_REVIEW.md). H07 no iniciada.

## 2026-09-08 — Disk I/O H07 — N+1 implementado; gate público BLOCKED

Solicitud explícita H07 y precondiciones H01–H06 PASS. Publicación aislada 7cecf8a: portal batch FK/RLS 39→7 en store válido aislado; lector real 34→2, transferencia instrumentada87.405→10.609 B. Edge data-exports v13 + RPC service-only limitada1000:123 lookups Auth→1 lote; CSV completo/XLSX campo por campo idénticos de954 afiliados. Históricos/identidades/headers/permisos/audit intactos. Miniaturas Admin demandadas,8→3 iniciales en viewport aislado, scroll completo equivalente. Reordenamientos con commits parciales no agrupados. Recovery disponible;17 suites focales, Registry y regresión global local PASS. Backend253 funciones anteriores/228 policies y hashes maestros/Auth iguales. Workflow SUCCESS y21 archivos públicos exactos.

H07 STATUS: BLOCKED: regresión global pública detenida por Auth400 invalid_credentials de la cuenta controlada; diagnóstico independiente confirma. No se cambian credenciales ni se omite el gate. Se pidió actualizar supabase.env local sin enviar contraseña al chat. Evidencia: docs/qa/evidence/disk-io-remediation/H07/VERIFICATION.md y ARCHITECT_REVIEW.md. H08 no iniciado. Cambios financieros previos del workspace no publicados.

## H-FINANCE-REQUESTS-CONFIRMATION-NOTIFICATIONS-UX-001 ? release autorizado

Owner separa Web Push a H-WEB-PUSH-REQUEST-EVENTS-001. La migraci?n 20260908000600 est? APPLIED / VERIFIED: eventos Supabase como autoridad; acuses ?nicos por evento con actor Auth, RLS forzada y RPC self-only. Cero writers de solicitudes/workflow/c?lculos modificados. Recovery conserva acuses. La publicaci?n frontend se verifica en la evidencia de esta H; los estados PREPARED/NOT APPLIED anteriores son hist?ricos y quedan supersedidos.


## H-IMPERSONATION-FULL-USER-EXPERIENCE-001 ? 2026-09-08

Correcci?n focal del shell: Tomar control abre Inicio con identidad efectiva certificada y navegaci?n normal; banner persistente con nombre/control, Volver al Admin sin terminar y salida con restauraci?n de actor. Ver app disponible en ambos headers Admin. El estado de componentes se descarta al cambiar identidad; vencimiento retira contenido y exige refresh autoritativo. Auth/repositorios/RPC/RLS/permisos y negocio intactos. Build y 16 checks focales en 12 superficies PASS local y producci?n; 110 de 112 m?dulos del bundle id?nticos. Sin suites globales por mandato espec?fico. Publicado runtime 3eec5a4, workflow34315864822 SUCCESS; bytes p?blicos exactos. Evidencia: [informe de la H](qa/H-IMPERSONATION-FULL-USER-EXPERIENCE-001.md).


## H-ADMIN-APP-SHELL-NAVIGATION-001 ? 2026-09-08 ? PASS

El runtime 3eec5a4 ya satisface la navegaci?n bidireccional solicitada. Verificaci?n focal productiva: 8/8 criterios PASS, seis ciclos propios en1440/390px y caso impersonado en ambos; mismo actor/session_id/permisos, un ?nico login, cero errores/writes de negocio. HTML/bundle234/worker182 exactos. Sin cambios runtime, Supabase, permisos, l?gica, pantallas o Registry; s?lo prueba y evidencia. [Informe](qa/H-ADMIN-APP-SHELL-NAVIGATION-001.md). Reviewer APPROVED; publicar evidencia y detener.

## H-ADMIN-BANNERS-DELETE-001 - 2026-09-08

Banner delete action with accessible confirmation, backend archive preserving historical rows/assets, exact existing delete authorization, actor/time audit and idempotency. Focal SQL/Chrome/error/double-click/denial tests PASS. Migration 20260908000800 plus service ACL hardening 20260908000801 applied without business row changes. Only visual CRUD banner branch and generated bundle235/worker183 version tokens changed. Isolated release from 91069eb; original dirty workspace preserved. Report: docs/qa/H-ADMIN-BANNERS-DELETE-001.md; publication evidence in docs/qa/evidence/admin-banners-delete-20260908/. Publish authorized; stop after delivery verification.


## 2026-09-09 — H-COMPANIES-CONVENIOS-EDUCATION-UNIFICATION-001

Implementación focal de la proyección pública de empresas, convenios y Educación con las autoridades existentes. Se amplían ficha/Admin y acceso empresarial, límites backend, imágenes, aprobación de promociones, lectura comercial mínima y acreditación presencial. Owner autorizó crear planes/precios/límites: Esencial 299/5, Impulso 599/15+pop-ups, Destacado 999/50+pop-ups+historial; mensual MXN, anual ×12.

Las migraciones 20260908000900 y 20260909000100 se probaron con ROLLBACK y recuperación antes de aplicar; hashes de filas originales preservados, sólo tres planes de configuración añadidos. Ningún pago/suscripción/Auth inventado. Candidato aislado sobre origin/main 315f9b2 excluye cambios previos de Ahorro. Evidencia/resultado y SHA de publicación se mantienen en docs/qa/H-COMPANIES-CONVENIOS-EDUCATION-UNIFICATION-001.md y su directorio de evidencia.


## H-CONVENIOS-CATEGORIES-001 — 2026-09-09

Nueva categoría junto a los selectores y administración en Convenios → Catálogos; clasificación opcional de Educación conservando su grupo general. Se reutilizan catálogo, writers y RLS existentes. Corrección focal del constraint de procedencia que bloqueaba la segunda categoría administrativa, con dry-run/recovery y hashes intactos. Formularios, duplicados, errores y filtros probados en browser aislado 390/1440; pruebas de producción y cierre en docs/qa/H-CONVENIOS-CATEGORIES-001.md. Sin cambios a Google, finanzas, Auth ni infraestructura compartida de imágenes.

## H-MEMBERSHIP-PAYMENT-CONTRACT-001 — 2026-09-10

Contrato backend aditivo de membresías y preview en pantalla existente; recuperación validada, sin backfill. SQL transaccional cubre 120 combinaciones, documentos, cotización obsoleta, idempotencia, inmutabilidad, workflow/aprobación, cola Google y permisos. Backend aplicado y verificado sin mutaciones de datos de negocio. Release aislado sobre origin/main preserva CSS publicado y los otros 112 módulos del bundle. Resultado y evidencia de publicación: docs/qa/H-MEMBERSHIP-PAYMENT-CONTRACT-001.md.


## H-MEMBERSHIP-GOOGLE-COMPANY-Z-001 — 2026-09-10

Proyección quirúrgica de la empresa capturada en el contrato de membresía hacia
Z de Historial de solicitudes. Pruebas aisladas de seis empresas, las otras
32 columnas, otros programas, aprobación/reintentos y filas iniciales existentes.
Sin cambios a SQL, Apps Script, UI, reglas financieras ni históricos. Respaldo
del Edge, cotejo exacto de fuentes activas, compilación y readback del despliegue;
evidencia y resultado en docs/qa/H-MEMBERSHIP-GOOGLE-COMPANY-Z-001.md.

## H-PROGRAM-CATALOG-GENERAL-INFO-ADMIN-001 - 2026-09-10

Shared general-information editor and preview precede products in Admin and are also available from the Finance catalog. Supabase supplies 14 program headers, legitimate covers, contacts, existing favorite behavior and card fields. SQL/recovery/RLS and actual edit description/cover/benefits, save, refresh and public rendering PASS for Auto, Aires, Casa, Solar and Computo. Product prices and modes remain unchanged. Isolated release preserves 110 published modules. Evidence and publication status: docs/qa/H-PROGRAM-CATALOG-GENERAL-INFO-ADMIN-001.md.


## H-CONVENIOS-DETAIL-LATENCY-001 - 2026-09-10

Coordinacion focal de lectura entre listado/detalle de Convenios, favoritos independientes, un listener de foco, invalidacion al guardar/cambiar contexto/desmontar y estados de detalle opacos con volver/reintentar. Solo dos modulos del bundle cambiados; 116 identicos. Tres escenarios pareados: contenido 225.5 -> 64.7 ms (normal), 1337.7 -> 85.9 ms (lento), 287.7 -> 18.2 ms (repetido). Seis comprobaciones funcionales PASS: scroll, favoritos, foco, actualizacion, error/retry y sesion. Browser aislado, cero red/escrituras productivas; no publicacion. Informe y evidencia: docs/qa/H-CONVENIOS-DETAIL-LATENCY-001.md y docs/qa/evidence/convenios-detail-latency-20260910/.


## H-PROGRAM-OPENING-LATENCY-001 - 2026-09-10

Public program headers reuse the existing Finanzas presentation revision, with independent cover loading/retry, opaque loading/error state, deduplicated focus refresh and session invalidation. Three paired cases: information 463.7 -> 28.3 ms, 966.8 -> 49.0 ms and 396.9 -> 14.5 ms; images/products measured separately. Six functional checks PASS. Three source modules changed; 115 unrelated compiled modules preserved. Isolated local Chrome, no production writes/deployment. Report: docs/qa/H-PROGRAM-OPENING-LATENCY-001.md.


## 2026-09-10 ? H-WEB-PUSH-PERSISTENCE-FIX-001 ? LOCAL, VALIDACI?N F?SICA PENDIENTE

Correcci?n focal de request-push.js: error/loading de Auth no cancela la suscripci?n;
lecturas antiguas no sobrescriben estado y online vuelve a consultar. Logout, cambio de
cuenta e impersonaci?n mantienen privacidad. Di?logo descartado difiere de denegaci?n.
Dos suites integrales automatizadas PASS sobre build 250/cache 196; SW/HTML s?lo
cachebusters, resto del bundle id?ntico. Sin cambios Auth global, backend o legacy.
No publicado; M1/M2 en celular pendientes. No marcar cierre integral PASS.
Evidencia: docs/qa/H-WEB-PUSH-PERSISTENCE-FIX-001.md y evidence/request-push-persistence-fix-20260911/.

Owner autoriz? commit/push. Candidato aislado desde d6bdd82: bundle 249/cache 195,
dos suites PASS y tipograf?a productiva intacta. La secci?n LOCAL previa es hist?rica;
la recepci?n f?sica M1/M2 queda pendiente despu?s de Pages. Ver release-scope.json.


## 2026-09-11 - H-USER-TEXT-SIZE-SMALL-001 release preflight

Owner authorized main integration and deployment after commit/push. Preserve the
11 later main commits (base 18bb07c). Bundle v250 / CSS v244 / SW v196; only the
preference module changes among 116 modules relative to main. Integrated build,
focal tests, 72 captures, cache transition, global local legitimate assets/PDF and
backend deployment contracts PASS. No runtime changes outside the focal scope,
no migration, backend, Google or business writes. Deployment evidence will follow.

## H-ADMIN-SAVINGS-MENU-001 — 2026-09-11

PASS local: tres entradas del sidebar se mueven de Finanzas a Ahorro, después de Ahorro. Dos arrays modificados, mismas rutas/permisos/pantallas; bundle focal idéntico en los demás módulos y cachebuster v252. Chrome 1440/390 y build Pages PASS; cero escrituras de negocio. Publicación aislada autorizada desde origin/main, sin incluir modificaciones previas. Evidencia y revisión: [H-ADMIN-SAVINGS-MENU-001](qa/H-ADMIN-SAVINGS-MENU-001.md).

H-ADMIN-SAVINGS-MENU-001 publicación final PASS: runtime a245e29 en main, workflow 34629879308 SUCCESS, bundle público idéntico, Chrome producción desktop/móvil PASS con cero escrituras. Evidencia productiva en el informe focal.


## H-CONVENIOS-FILTER-CAROUSEL-001 — publicación autorizada

Carrusel focal con Todos fijo, pausa hover/touch/teclado y scroll manual. Release aislado sobre 35d7c30 preserva ajustes de texto existentes y menú Ahorro. Bundle focal v253; sin cambios de datos ni helpers compartidos. Informe: [H-CONVENIOS-FILTER-CAROUSEL-001](qa/H-CONVENIOS-FILTER-CAROUSEL-001.md).

H-CONVENIOS-FILTER-CAROUSEL-001 publicación final PASS: runtime a93f5a7 en main, workflow 34671311804 SUCCESS, bundle v253 público idéntico y Chrome producción móvil/escritorio PASS. Todos fijo, scroll automático, pausa/reanudación y filtros verificados; cero escrituras de negocio. Evidencia productiva en el informe focal.


H-SAVINGS-RUNTIME-20260913: preparación privada instalada. Evidencia: docs/qa/evidence/savings-runtime-20260913/. No publicación, certificados ni movimientos financieros automáticos; se conservan UI y módulos ajenos. Ver GUIA_REVISION_AHORRO.md para revisión del encargado.


H-SAVINGS-SELF-JOIN-001: conecta alta propia, fecha de solicitud y calendario previsto a Supabase manteniendo PRIVATE y dem?s programas. Pruebas transaccionales de seis categor?as, retiros cerrados, reintentos, identidad y recuperaci?n; navegador m?vil/escritorio. Evidencia final en docs/qa/evidence/savings-self-join-20260914.

H-SAVINGS-CONTROL-ACCESS-001: acceso directo a controles existentes de retiros generales/individuales y tasa por periodo, sin modificar datos ni permisos. Evidencia: docs/qa/H-SAVINGS-CONTROL-ACCESS-001.md.


## 2026-09-14 ? H-ADMIN-USER-MODULES-001 ? candidato local

Editor por cuenta Auth en Administradores; selecci?n exacta para Resumen/sidebar/rutas, guards backend para dominios compartidos, concurrencia, revocaci?n y navegaci?n interna de Tu Sindicato. Se conservan el formulario de alta total, listado y m?dulos originales. Migraci?n/recovery 20260914000200 preparados; cero mutaciones productivas persistidas. Build, matriz SQL con ROLLBACK, pruebas focales de contrato protegido y Chrome desktop/m?vil: PASS. Informe final y alcance verificable: docs/audits/H-ADMIN-USER-MODULES-001.md. No se publica el bundle local que contiene tambi?n fuentes preexistentes ajenas a la H.


H-ADMIN-USER-MODULES-001 ? actualizaci?n autorizada: migraci?n 20260914000200 APPLIED y matriz instalada PASS; cero cambios en asignaciones existentes/datos de negocio. Publicaci?n v257 preparada sobre la versi?n vigente conservando 114 chunks ajenos. El estado anterior NO APPLIED corresponde al candidato hist?rico.


### H-ADMIN-USER-MODULES-001 - publication verified

Code f130ff5 pushed to main and published at https://sutiapp.com/; Pages run 34889134243 succeeded. Migration 20260914000200 applied; existing assignments and business rows preserved. Live v257/SW201 hash matches isolated release. Real production editor and unchanged global local/production suites PASS. Final audit and deployment.json supersede earlier local-only/pending states. No real permissions assigned during tests.


### H-ADMIN-SCREEN-PERMISSIONS-002 - sidebar screen assignment

Permisos por pantalla now reuses the installed account/module editor and shows the complete 33-screen sidebar catalog, including Afiliados. Existing section-action controls remain available. Owner clarified screen restriction only, retaining authorized actions. One focal source; 121 other bundle chunks unchanged. Local exact affiliates-only assignment/readback, menu/route isolation, mobile save and existing editor regression PASS. No backend or real assignment changes. See the focal audit and evidence.


H-ADMIN-SCREEN-PERMISSIONS-002 publication: ae2d5ac deployed successfully (Pages 34898300664), public v258/SW202 hash verified; real screen catalog/account lookup/self guards PASS. Inherited Membership contract test now accounts for exact approved module-read additions while retaining original financial assertions; local contract PASS, zero external writes.


## H-ADMIN-ASSISTED-CONTEXT-003 - 2026-09-15

Implemented H-ADMIN-ASSISTED-CONTEXT-003 with three focal frontend sources, generated bundle v259/SW v203, private authorization readers, additive migration and guarded recovery. SQL matrices (new assistance and prior per-screen modules) PASS under ROLLBACK; exact pre/post installation data preservation PASS. Browser and publication evidence in docs/qa/evidence/admin-assisted-context-20260915; final results recorded in H audit.

H-ADMIN-ASSISTED-CONTEXT-003 publication update: owner authorized exact main destination; 8f9ec65 pushed/deployed, both CI workflows success, real attended Admin/edit form/exit on sutiapp.com PASS. Overall H verification remains FAIL due catalog timeouts in unchanged global Pages suite; direct binary fetch and isolated Chrome decode PASS. See publication-result.json and H audit; do not claim global PASS.


## H-SUTIAPP-VOTACIONES-PRODUCTION-001

Módulo afiliado entre carrusel y Tu sindicato y editor Admin basados en HTML owner. Estilos e iconos extraídos y encapsulados; tamaños consumen tokens actuales de producción. Supabase es autoridad exclusiva; nuevo schema aditivo, RPC/identidad backend, voto definitivo, audiencia, permisos separados, folios, exportaciones y bitácora. Tabla histórica inmutable; archivo lógico. Publicación aislada sobre origin/main, conservando 120 chunks ajenos del bundle sin cambio.

Evidencia: docs/qa/evidence/voting-20260915 y docs/audits/H-SUTIAPP-VOTACIONES-PRODUCTION-001.md. Matriz SQL con ROLLBACK PASS a la primera, navegador focal PASS tras corregir entorno aislado, seguridad adicional PASS. La concurrencia se garantiza mediante UNIQUE inmediato y locks compartidos; no se ejecutó carga productiva ni se dejaron votos/consultas de ejemplo. Consultar result.md para estado final de despliegue/regresiones.

Cierre Votaciones: PASS / APPROVED; commit funcional 5aecd33, GitHub Pages SUCCESS, bundle SHA verificada y global-production PASS. Evidencia final: docs/qa/evidence/voting-20260915/result.md. Sin pruebas de carga ni datos demo persistidos.

## H-SUTIAPP-VOTACIONES-VER-003

Admin «VER» en Votaciones (a pedido del propietario, para pruebas): lista de votos por persona con borrar un voto o todos los de una persona. Migración aditiva 20260917000200_voting_vote_admin (list_voting_votes, delete_voting_votes; el trigger de inmutabilidad solo deja pasar DELETE dentro de la RPC, UPDATE sigue prohibido). Permisos: ver = export_identified_votes; borrar = además delete. Por decisión del propietario los borrados NO se registran en admin_audit_log. Bundle: solo trozos voting-repository.js y screens-voting.jsx (voting-ver-20260917-001, 123 chunks intactos). Matriz SQL con ROLLBACK PASS a la primera, apply + verify PASS, navegador aislado PASS (15 checks). Recuperación: supabase/recovery/20260917000200_voting_vote_admin.sql + tag restore/pre-voting-ver-20260917. Evidencia: docs/qa/evidence/voting-ver-20260917.

## H-SUTIAPP-PRODUCTION-SOURCE-REINTEGRATION-001 — 2026-09-20

Prepared three historical production migration/recovery pairs and the installed Aval Edge delta on the canonical source. Selected support excludes obsolete production apply/import/deploy drivers and tests tied to an unpublished frontend. Replaced 23 old environment-path references (12 mandatory fixes plus 11 legacy fallbacks), preserving override precedence. Added source provenance, focal read-only definition comparison, pending/frontend/private inventory and a metadata-only tracking plan. No production writes, migration execution, commit, push or deployment. See audits/H-SUTIAPP-PRODUCTION-SOURCE-REINTEGRATION-001.md and qa/evidence/production-source-reintegration-20260920/.


## H-SAVINGS-BENEFICIARIES-FRONTEND-DELIVERY-001

Implemented the focal beneficiary source delta on current main, with signed authorization, optional relationship, <=100 validation, immutable version history and identity guards. Rebuilt only the three changed runtime chunks; preserved other savings behavior. Isolated browser/VM checks and synthetic backend ROLLBACK tests preserve protected counts/hashes. Publication uses the normal Pages workflow; no migration/import/tracking replay. See docs/audits/H-SAVINGS-BENEFICIARIES-FRONTEND-DELIVERY-001.md.
# H-SAVINGS-BENEFICIARIES-UI-V2-001 — pre-change audit

Scope: `app/screens-savings.jsx` (entry only), beneficiary-only components in
`app/savings-request-form.jsx`, existing `scripts/test-savings-beneficiaries-browser.js`,
generated `app/bundle.js` and release cachebusters if published, this compact record,
and derived architecture registry if mappings change. No other savings controls,
repositories, Auth, shared signature pad, Storage policies, SQL or Google changes.
Recovery: revert this UI release; no data migration or historical rewrite.

Authority matrix: names/relationships/percentages/version/signature availability are
EXISTING via `get_self_savings_beneficiaries`; writer remains
`prepare_self_savings_beneficiaries` + private signature upload +
`commit_self_savings_beneficiaries`. Backend derives effective identity and enforces
version concurrency, consent and RLS. Balance is EXISTING via
`SavingsBalanceReadModel.select(state)`; money projections, initials, totals and
equal shares are DERIVED, never persisted. Colors, gradients and transitions are
VISUAL. Demo names, balance, dates, folios and beneficiary acceptance assertions
are excluded. No NEW schema fields needed. The reader exposes signatures for the
designation, without an individual beneficiary association: UI must say so.

Backend audit: relationship optional free text (2–80 chars), maximum 20 rows,
positive percentages with two decimals and total <=100. This complete-designation
UI requires 100% per the owner's HTML contract, without changing backend rules.
One affiliate signature authorizes the complete version, with separate consent.
Legacy classification: READ ONLY; projections explicitly authorized by this H.
Tests: reuse repository/browser suites, focal savings tests, representative sizes
and text scales. Test output outside repository. Production counts require live
read-only verification; baseline numbers from request are not measured evidence.
Global regression: ONLY IF REQUIRED BY SHARED-SCOPE CHANGES. Generated bundle
alone does not trigger it. Pre-change status: PASS for isolated UI implementation.

### Verification and release handoff

H-SAVINGS-BENEFICIARIES-UI-V2-001 RESULT (pre-publication)

- Status: PASS for implementation, build and pre-publication verification.
- HTML VISUAL CONTRACT: preserved composition, gradient, cards, distribution,
  chips, percentage controls, editor, details, confirmation sheets and review.
  Explicit adaptations: one affiliate authorization for the whole designation;
  20-row backend limit instead of demo 6; current balance without invented period;
  no demo folio/date or legal assertions of individual beneficiary acceptance.
- Source-of-truth verdict: SAFE. Same live balance selector, self reader, signed
  writer and private bucket. Draft/signature capture stays transient until commit;
  base64 is only the existing writer input converted to a private PNG upload.
- SUPABASE SCHEMA CHANGE: NO. NEW DATA AUTHORITIES: NONE.
- Invariant verdict: PASS. Complete UI requires exactly 100%; backend <=100 rule
  remains unchanged. Equal thirds use integer hundredths: 33.33/33.33/33.34.
- Build: PASS, `build-savings-beneficiaries-release.js` with Babel 7.29.0 and
  `build-pages-site.js`. Only `savings-request-form.jsx` and `screens-savings.jsx`
  compiled modules differ. `SutiApp.html` bundle266/SW209 and `sw.js` version
  constants are GENERATED_ARTIFACT; service-worker behavior is unchanged.
- Tests: PASS, existing beneficiary browser suite against compiled chunks on
  Chrome (touch emulation) and WebKit; 320x568 normal/largest, 390x844 large,
  412x915 normal, 430x932 largest, 1440x900 normal; editor and review. Covers
  read/error/empty/detail, add/edit/remove, steps/input/slider/rest/equal shares,
  over100 rejection, signature/consent, edit invalidation, same-key retry,
  version refresh, identity changes, pending history, cancellation and overflow.
- Adjacent tests: PASS, `test-savings-balance-sync.js`,
  `test-savings-self-join-browser.js`, and existing self-actions assertions for
  partial/full withdrawal, stop, review and retry extracted to TEMP. Its obsolete
  unsigned-beneficiary branch was excluded; the dedicated signed suite covers it.
- Security: PASS, `test-savings-beneficiaries-repository.js` and existing
  `test-savings-beneficiaries-synthetic-rollback.sql` executed against Supabase.
  Cross-user Storage/commit/target spoof, anonymous and raw table access DENIED;
  invalid totals, missing signature/consent and stale versions rejected. History
  and financial state preserved. Synthetic identities/Storage metadata ROLLED BACK.
- Real reader: PASS in a READ ONLY transaction under authenticated effective
  identity; actual authoritative beneficiary count matches, no personal data
  exported. Live function definitions also confirm identity/consent/version rules.
- Data integrity before/after: 112 active beneficiaries / 101 versions /
  98 PENDING_REVIEW / 210 import rows / 162 signature_path. Bucket public=false.
- Regresión focal Ahorro/Beneficiarios: PASS.
- Regresión global: ONLY IF REQUIRED BY SHARED-SCOPE CHANGES — NOT APPLICABLE.
- Legacy impact: no Google reads/writes, imports, reconciliation, financial rules
  or historical changes introduced by this release.
- Local site: boot/login/service worker PASS. Windows CRLF vendor copies fail
  original SRI; local artifact verification used canonical Git vendor bytes,
  matching the Linux deployment. No vendor or integrity source changes.
- Known limitations: physical Safari iOS/Android and installed-device PWA were
  not available; WebKit/Chrome emulation is explicitly distinguished. Configured
  login test account has no savings; its live browser check covers the empty
  state, while the real beneficiary reader was separately verified read-only.
- Production: publish only after final freshness/diff check; deployment workflow
  and final public bundle/read-only checks are reported in the delivery message.
- Cleanup: files created in repo=0; permanent tests added=0 (one existing suite
  updated); temporary test files in repo=0; QA residual data=0; no new QA folders,
  HTML copies, screenshots or evidence JSON committed. Existing changelog and
  required derived registry carry the compact evidence. No unexpected changes.
- Evidence: command results above; three synthetic screenshots and browser
  summaries under system TEMP `sutiapp-beneficiaries-v2` (not public repository).

SUTIAPP ARCHITECT REVIEW — implementation/release scope

Verdict: APPROVED for the reviewed implementation and authorized publication.
Source of truth/security/data/legacy: preserved as checked above. No business
decision or migration needed. WORK_QUEUE_HISTORY.md absent; no unrelated queued
task is authorized by this review. Owner decision: NO.

RESPONSE TO CODEX: finish the registry freshness check, commit only the declared
files, publish this release, verify the public bundle and protected counts, then
report the deployment and explicit device-coverage limitations. Do not advance
to another H. Response generated for Codex: YES.


## 2026-09-21 - Same P1 closure: affiliate-visible balances

Owner reported that Inicio/Ahorro still showed the previous balance. Certification
had completed but publication remained PRIVATE; prior closure was incomplete for
that visible outcome. Corrected three read/publication identity checks, preserving
archived records and P0 guards. Isolated forward/recovery/ACL PASS; production
ledger/affiliate/enrollment hashes unchanged. Published through existing admin RPC:
334 accounts, pending=0, PUBLISHED/version 2. No frontend or financial amounts edited.


## 2026-09-21 - Pending Savings JOIN presentation only

Scope authorized: only the existing pending-entry block for SUBMITTED/UNDER_REVIEW.
Use Savings card/pink/wine/amber styling, readable dates and amount, corrected accents,
and preserve the expandable one-year projection. Existing reader, state, data,
financial rules, other request statuses and established-saver screen unchanged.
Files: savings-request-form.jsx, focal generated bundle/cache references, this log.
No DB/Google access or writes. No architecture dependency change; no registry rebuild.
Validation: focal build and isolated mobile/desktop browser, no permanent QA fixtures.
Recovery: revert this UI commit. Status: PASS / PRODUCTION.
Focal build: 129 modules, only savings-request-form.jsx changed from cd5eacb.
Isolated browser PASS at 320/390/1440: accents, values, dates, expandable schedule,
no horizontal overflow; APPROVED/APPLIED/REJECTED/CANCELLED/no-request markup
exactly identical to prior implementation. No screenshots or permanent QA files.
UI preservation: PASS within owner-authorized pending section. Security/legacy:
unchanged; zero financial writes. Architect review: APPROVED for focal UI release.
Registry unchanged structurally: text/styles/markup only, no new data dependency.

Pending JOIN UI release: ca3cc79; Pages run 35627950811 SUCCESS.
sutiapp.com HTTP 200, v270/cache213, remote bundle equals tested local SHA256
2b45aefc6d55edb2715de2e5fa87faf375483cd0996a77ebf268c0017c065983.

## 2026-09-22 — H-SAVINGS-LOAN-ELIGIBILITY-001 — LOCAL PREPARED

Owner requested configurable minimum Savings tenure (free integer month entry and enrollment/first actual deduction origin), one-request special authorizations for specific affiliates, and exclusion of ineligible Caja de Ahorro from Inicio/Finanzas/Loan availability. Implemented private policy/grants/immutable audit, backend quote/request gates and additive Admin controls. Preserve rates, financial calculation, ledger, historical data and Google. Stable fund code prevents display-name bypass; canonical status/actual receipts distinguish future plans, expired plans and future terminations. Used authorizations survive authorized request deletion without becoming available again.

Isolated PostgreSQL security/behavior/recovery tests, Chrome 390/1440 browser tests, focal financial tests, scoped bundle and full global image regression (local localhost:8080 + GitHub Pages) PASS. Migration/Edge/frontend not deployed; no productive loan created. No initial month count or origin invented. See [audit](audits/H-SAVINGS-LOAN-ELIGIBILITY-001.md) and [sanitized receipts](qa/H-SAVINGS-LOAN-ELIGIBILITY-001.json).


## H-FINANCE-DETAIL-READABILITY-001 ? 2026-09-22

Owner-authorized request-detail typography, full-width submitted images and collapsed current dossier. Focal Chrome verification PASS; generated bundle restricted to finance module. Historical protected-contract guard fails on unchanged HEAD too; no production deployment. Full evidence and limitations: [report](qa/H-FINANCE-DETAIL-READABILITY-001.md).

H-FINANCE-DETAIL-READABILITY-001 continuation: publication explicitly authorized; stale test assertions reconciled with current verified behavior. Protected suite, isolated browser, local real-data browser, Auth/request deployment contracts and Pages artifact build PASS. Preparing v277/cache v215; no business data changes. Prior BLOCKED status superseded.

H-FINANCE-DETAIL-READABILITY-001 published: v277/cache v215, commit 43f2760, Pages run 35729960951 success. Deployed bundle hash matched; real-record desktop/mobile typography/images/accordion/viewer PASS, zero business writes/errors. Final status PASS; earlier blocked/pending statuses superseded.

## 2026-09-24 — H-ADMIN-REVOCATION-001 — candidate verified, NOT APPLIED

Owner requested read-only production diagnosis and isolated repair before application.
Installed CHECK and existing logs confirm 23514 during revoke_admin_assignment.
Candidate widens the CHECK by the seven existing voting permissions and strengthens
Revocar to retire independent section grants atomically with role/session/audit updates.
No-use recovery rejects definition drift and authorization history. Existing accounts,
affiliates, dossier and grant history remain intact. sw.js cache references aligned
with the already-prepared v284 bundle; no SW logic or screen redesign.
23 isolated checks, actual Chrome Add/Revocar/stale-session denial, canonical build
and protected-contract test PASS. No production writes/deployment. Native concurrency
probe unavailable (PostgreSQL initdb crash); limitations and exact evidence in
[audit](audits/H-ADMIN-REVOCATION-001.md). Reviewer approves preparation only.

## 2026-09-24 — H-ADMIN-REVOCATION-001 — APPLIED / VERIFIED

Owner authorized the prepared application with "hazlo de forma quirurgica".
Exact tested migration 20260924000100 installed with tracking in one transaction.
Live preflight matched 46 function definitions/ACLs and the prior CHECK. Eleven
before/after table fingerprints remained identical, including 338 Auth accounts,
976 affiliates, eight assignments, roles, grants, sessions, audit and documents.
Read-back confirmed exact CHECK/RPC hashes, unchanged OIDs/owners/ACLs, forced RLS
and API-denied recovery metadata, and zero role permissions outside the CHECK.
No real administrator revoked; no frontend publication. Earlier NOT APPLIED status
is superseded. [Application evidence and closure](audits/H-ADMIN-REVOCATION-001.md).
# 2026-09-24 — H-SCREEN-PERMISSION-FIX-001 — preparado, no desplegado

Actualización posterior autorizada: 002/003 APPLIED / VERIFIED juntas; huellas de
17 tablas existentes conservadas, 52 funciones verificadas, ocho asignaciones
habilitadas. Frontend v285 autorizado para commit/push/Pages. Evidencia:
qa/evidence/screen-permission-fix-20260924/release-applied.json y
release-backend-verified.json. Las notas de preparación siguientes son históricas.

Edición real autorizada desde Secciones, Menús y Formularios mediante Repository,
RPC, RLS, versiones inmutables y respuestas autenticadas. Corrección focal de
fronteras empresariales y visibilidad de cuatro módulos; conserva asignaciones,
cuenta principal, login propio de empresas e historial. Registro automático hace
nuevos módulos asignables sin concederlos a usuarios existentes.

PASS: backend empresas 10, editorial 12, navegador 6, sesiones 6, módulos 9,
registro 20; contrato protegido y regresión global local/publicada. Release v285,
worker v219, 127 chunks ajenos intactos. Migraciones 002/003 y recovery probados
sin uso y con bloqueo después del uso. Producción leída: ocho asignaciones al
cierre, cambio concurrente auditado, nuevas migraciones no instaladas.

Detalle, alcance, limitaciones y revisión: `audits/H-SCREEN-PERMISSION-FIX-001.md`.
Evidencia y hashes: `qa/evidence/screen-permission-fix-20260924/release.json`.
Sin publicación ni nuevas escrituras productivas en esta H.

## H-SUTIAPP-DOCUMENT-GENERATION-CORE-001 (2026-09-28)

Shared seven-contract documentary domain, private worker/storage, configurable
letterhead and signers, exact supplied Admin visual structure, Historial/Admin
access. No changes to financial calculations or Google. One shared contractual
test; synthetic PDFs in memory, no production QA records or signature fixtures.
Scope, commands, security and release: audits/H-SUTIAPP-DOCUMENT-GENERATION-CORE-001.md.
## H-SUTIAPP-DOCUMENT-LAYOUT-DESIGNER-001 (2026-09-28)

Focal extension of Documentos y Firmas: contract-bound visual millimetre layout,
immutable versions, pinned letterhead, synthetic server preview and the existing
renderer/storage/snapshots. No financial calculations or legacy writes. Existing
core QA extended in memory/browser; zero new QA files or persistent PDFs.
Verification/release: audits/H-SUTIAPP-DOCUMENT-LAYOUT-DESIGNER-001.md.

## H-SUTIAPP-DOCUMENT-LAYOUT-DESIGNER-002 (2026-09-28)

Owner corrective request: remove authorization-scope binding, allow full-page positioning,
honor template margins/version, identify each field, expose approved affiliate bindings,
name and select fit errors, and display actual PDF pages without a browser plugin.
Focal designer v2 and additive event-time identity projection; old layouts/snapshots preserved.
Existing isolated core suite extended; no new QA scripts, fixtures or permanent PDFs.
Evidence/release: audits/H-SUTIAPP-DOCUMENT-LAYOUT-DESIGNER-002.md.

## H-SUTIFARMA-DONATIONS-001 — 2026-09-28

Added Farma donation requests, private stock initialized from 50 current medicines (377 packages), scoped manager panel, affiliate contact confirmation, existing success/confetti, self history and push transport. Public stock hidden. Manager granted only farma; no test requests persisted. Product/gallery UI preserved; existing 130 released bundle modules retained byte-for-byte. Migration and recovery tested in isolated PostgreSQL; mobile/desktop browser and push transport/worker tests passed. Shared helpers/SW trigger global legitimate-image regression. Evidence: docs/qa/evidence/sutifarma-20260928; detailed status and limitations: docs/audits/H-SUTIFARMA-DONATIONS-001.md.
## 2026-09-28 — H-SUTIFARMA-INVENTORY-ADMIN-001 assisted-context correction

- Reproduced the production failure: scoped catalog read returned 50 Farma products while the inventory RPC returned `FARMA_ADMIN_DENIED` during a session-bound assisted context.
- Prepared migration/recovery `20260928000700` to use the existing actor/subject permission intersection instead of rejecting every assisted session.
- Inventory now enters a real loading state, request queue loading is deferred to its tab, and the unrelated role-preview banner is hidden during assisted administration.
- PostgreSQL forward/recovery `ROLLBACK`, desktop/mobile browser flow, bundle compilation, authority hashes and zero-write checks passed. Owner explicitly authorized assisted Suti Farma; production migration applied and the real postflight returned 50 catalog and 50 inventory rows with no error or business-row changes.

## H-SUTIAPP-AUTHORIZATION-PDF-003 — implementation candidate

Full frozen deposit identifiers in private PDFs, scoped program-operator read access,
approved-row PDF actions in Finance/Requests, additive documentary correction and
three-column signer awareness. Existing core suite: 20 checks PASS, including real
Chrome desktop/mobile actions, complete synthetic banking text, three signers/one page,
permission/module denials, revision idempotency/history and recovery. No real PII
fixtures or new permanent QA files. Visual reference prepared outside repo; active
layout/reissue remains pending owner answer. See audits/H-SUTIAPP-AUTHORIZATION-PDF-003.md.

## H-SUTIAPP-LOAN-DOCUMENT-SCHEDULE-001 (2026-09-29)

Loan PDFs reuse the Viajes payment table/date rule with frozen approved amounts. Owner-approved exception preserves fixed advance maturity. Additive private documentary INSERT trigger; existing custom layouts, historical PDFs, financial writers and Google untouched. Seven calendar/integration groups plus seven renderer regression groups pass using in-memory data/PDFs. No permanent QA files or live QA rows. Details and release receipt: audits/H-SUTIAPP-LOAN-DOCUMENT-SCHEDULE-001.md.

## H-SUTIAPP-DOCUMENT-EDITOR-SCOPES-001

Named editable designs, shared by compatible programs and independently assigned by loan fund; one layout renderer for editor previews and PDFs; owner-requested loan disclaimer removed. Existing tabs, assets, signers, drag/resize, page controls and private access retained. New labels/data bindings, duplication, destinations and conflict protection. Additive private migration/recovery; no financial or Google writer. Evidence: audits/H-SUTIAPP-DOCUMENT-EDITOR-SCOPES-001.md.

## H-SUTIAPP-PDF-REFERENCE-LAYOUT-001

Restore the owner's loan PDF section hierarchy as an editable reference version instead of the starter grid. Owner selects column signatures with independent image width/height and unchanged text sizes. Existing renderer adds controlled inline labels, institutional colors and explicit signature-after-calendar behavior; other definitions retain defaults. Focal UI controls, ten renderer groups and 24 UI-inclusive contract groups pass. No new schema, authority, financial writer or real-document fixtures. Release evidence: audits/H-SUTIAPP-PDF-REFERENCE-LAYOUT-001.md.

# 2026-09-30 — H-SAVINGS-INDIVIDUAL-WITHDRAWAL-UX-001 — published and production-verified

Control visible de retiro individual en expedientes históricos y nativos. Persona
fija, motivo y vencimiento; estado confirmado por relectura y acceso directo al
formulario existente de retiro. No requiere periodos ni cambia saldos/rendimientos.
Two additive RPCs installed without changing data in 12 protected tables.
Published commit ee6ddc7; workflow 36763291837 SUCCESS. Real account navigation
and individual form without period verified; no availability or request created.
PostgreSQL aislado: identidad, permisos, reintentos, vigencia, atomicidad de auditoría,
precedencia y recovery conservando historia PASS. Chromium fuente/bundle y regresiones
de operaciones, panel y configuración PASS. Build completo 143 módulos; bundle focal
conserva 139 chunks ajenos byte a byte. Evidencia y límites en
`docs/audits/H-SAVINGS-INDIVIDUAL-WITHDRAWAL-UX-001.md` y
`docs/qa/evidence/savings-individual-withdrawal/`.


## H-SAVINGS-ADMIN-UX-IMPLEMENTATION-001

Implemented automatic validated self-service JOIN, unified administrative saver list, lazy inline history/detail and lazy request documents. New read-only workspace RPCs preserve historical certification and distinguish received/pending/future dates. Cross-review removed completed termination tasks and prevented uncertified participants from showing confirmed balances.

Two migrations installed with exact function/ACL/owner backup and recovery exercised against the real schema in a rolled-back transaction. Transactional hashes confirm unchanged business rows in 17 protected tables, including documents: 353 participants, 333 plans, 844 transactions and total balance 2236214.89. Normal authenticated reads and anonymous denial passed. September 30 retains 294 missing receipts; no money was fabricated. Result: PASS / PRODUCTION, application commit f42bb4b21ee533ab8cb95b60f2f03fcbea7a03c1, final verification commit 64694c89207297be5af0bd5349f06d1586fca92d. Detailed validation remains in Git history; one-time artifacts were removed by the cleanup below. The separate extraordinary-approval authority limitation remains outside that implementation.


## H-SAVINGS-ADMIN-UX-REPO-CLEANUP-001

Owner-authorized artifact-only cleanup. Reviewed 41 files touched by the implementation and its closure (25 newly added). No new report/evidence directory. Runtime, UI, calculations, Supabase, business data and deployment remain untouched. Required production bundle/version files and architecture index are retained; the derived index only drops retired QA references.

Classification of all 25 new files:

| File(s) | Class / disposition | Reason |
|---|---|---|
| supabase/migrations/20261001000100_savings_auto_enrollment.sql; supabase/recovery/20261001000100_savings_auto_enrollment.sql | B / keep both | Installed policy and non-destructive recovery. |
| supabase/migrations/20261001000200_savings_admin_workspace.sql; supabase/recovery/20261001000200_savings_admin_workspace.sql | B / keep both | Installed readers and matching recovery. |
| scripts/test-savings-auto-enrollment.js | C / keep unchanged | Critical writer: unique enrollment/plan, identity/permissions, dates, idempotency, transactional rollback and history-preserving recovery. Memory-only; existing shared fixture retained. |
| scripts/test-savings-admin-workspace.js | D / archive locally | Useful reader/history verification retired under the one-test maintenance budget; its coverage is not claimed redundant. |
| scripts/test-savings-admin-workspace-repository.js | D / archive locally | Adapter simulation, lower priority than the transactional writer contract. |
| scripts/test-savings-admin-workspace-browser.js | D / archive locally | Delivery-specific synthetic layout/browser harness, machine paths and screenshot/JSON generation. |
| scripts/verify-savings-admin-ux-live.js | D / archive locally | One-release authenticated production verifier tied to the saved release clone. |
| scripts/build-savings-admin-ux.js | D / archive locally | One-release focal packager tied to the original baseline. Active general build scripts remain unchanged. |
| scripts/package-savings-admin-ux.js | D / archive locally | Copies this delivery's evidence and files; no active build/import consumer. |
| scripts/release-savings-admin-ux.js | D / archive locally | One-time installation/preflight runner; required SQL/recovery files remain. |
| docs/audits/H-SAVINGS-ADMIN-UX-IMPLEMENTATION-001.md | E / archive locally | Closed implementation report; commit and this changelog preserve the result. |
| docs/qa/evidence/savings-admin-ux-20261001/{apply.json,browser.json,build.json,delivery.json,local.json,preflight.json,production.json,release-build.json,rpc.json} | E / remove all nine from repository | One-time results, available in Git history and ignored local archive. |
| docs/qa/evidence/savings-admin-ux-20261001/{person-320.png,person-430.png,person-1440.png} | E / remove all three from repository | Delivery screenshots; no runtime/contract use. |

Result: PASS. Removed 7 one-time scripts and 13 evidence/report files; removed the H evidence directory. Permanent QA files from this H: 1; evidence directories: 0; versioned temporary results/screenshots/PDFs: 0. Files archived only in ignored .tmp/savings-admin-ux-cleanup-20261001; no temporary content staged. Validation: diff scope, protected-file SHA256 equality, retained test dependency existence and active-consumer search. Build NOT REQUIRED; no global or financial suites executed. Cleanup commit uses [skip ci] to prevent the push-triggered deployment/workflows.

## H-REQUEST-PUSH-REOPEN-001 - 2026-10-01

PASS local, not deployed. Reproduced previously enabled Push losing its device binding when transient same-user Auth failure lands during register/IndexedDB completion. Added cleanup-only retainsOwner guard; strict RPC/active identity checks and logout/account-switch/impersonation cleanup remain. No consent authority, backend/schema, UI or financial changes. Focal bundle preserves every unrelated compiled module and prior workspace work. Browser lifecycle 20 + security 12 PASS; canonical global image regression local (exact bundle SHA) and Pages PASS with legitimate image/PDF assets, refresh and service-worker comparison. Existing lost bindings may require explicit restore once; no physical Android/iOS verification. Audit and evidence: docs/audits/H-REQUEST-PUSH-REOPEN-001.md and docs/qa/evidence/request-push-reopen-20261001/. Registry freshness delta documented; no architecture remapping.

Publication authorized 2026-10-02. Packaged against current main 509a891ebe200927df49c0a3967ee164edeea6cc with all unrelated published chunks preserved. Final package: bundle 309, worker 241, SHA256 3ff40ca532537a37524dc486a20244a1a9e57523b1ceab50db0f12bfe17bb82b. Revalidated 20 lifecycle + 12 security and canonical local global regression PASS; no backend/data changes. Post-deployment evidence recorded separately.


Publication completed: H-REQUEST-PUSH-REOPEN-001 PASS. Runtime commit c1249f4efb8db5a9df85edd08c514ddc56db3ba4; Pages workflow https://github.com/David14081982/SutiApp-private/actions/runs/36975822557 succeeded. Exact public bundle 309/worker 241, SHA256 3ff40ca532537a37524dc486a20244a1a9e57523b1ceab50db0f12bfe17bb82b, verified on sutiapp.com and Pages. Final 20 lifecycle + 12 security, local and published global image/PDF regression PASS; zero business data changes or notification sends. Delivery review APPROVED; physical Android/iOS remains untested and previously lost binding may need explicit restore once. Release evidence in docs/qa/evidence/request-push-reopen-20261001/release-*.json.


## H-FINANCE-REQUEST-PROCESS-001 - authorized release

Finanzas request detail displays Proceso from the requesting affiliate financial_employee_category_code. Additive RPC projection preserves all gates and fields; no business data writes. SQL/recovery and browser isolated checks PASS. Owner authorized application and publication on 2026-10-02. Release evidence is retained in the owner workspace.


H-FINANCE-REQUEST-PROCESS-001 publication PASS: migration 20261002000100, 251 requests verified, bundle 310/worker 242 live. Runtime 48f1909; Pages workflow 37035392188 success. Live applicant category/navigation/reload with and without SW PASS, business writes 0. Architect review APPROVED.


## 2026-10-02 ? H-SAVINGS-EGRESS-READONLY-AUDIT-001

Read-only production audit completed; system verdict FAIL due to anonymous access to savings_admin_current_summary: public browser key, no user session, HTTP 200, 354 rows / 399232 decoded bytes. Only counts/field names retained. Admin paging, single projection and 30-day horizon remain installed. Historical 47.8% self-flow byte saving is not current: PUBLISHED v2 returns cacheable=false. No comparable billed-egress series obtained. Existing client VM suite 19/19 PASS. No product, DB, permission, financial or Google writes. Report: [audit](audits/H-SAVINGS-EGRESS-READONLY-AUDIT-001.md); sanitized evidence: docs/qa/evidence/savings-egress-audit-20261002/. Architect verdict NEEDS_FIX; no remediation applied.

## 2026-10-02 ? H-SAVINGS-SURGICAL-REMEDIATION-001

Owner authorized surgical correction. Applied/tracked 20261002000200: restored owner-only EXECUTE on two private Savings helpers recreated in September. Anonymous API now 401 with no rows (previous summary exposed 354 rows / 399232 bytes). Complete authorized JSON for panel/summary/list/detail/neighbour, all public function bodies/owners/OIDs and unrelated ACLs, and 16 protected-table hashes stayed identical inside the apply transaction. Isolated ACL/recovery/drift suite 12/12 PASS; real ordinary affiliate admin-denials/self-reader and published admin browser flow PASS. No frontend, financial, Google or business-data changes. Summary candidate full JSON equivalent but only 2.27% noisy timing benefit: deliberately not installed; self-cache remains fresh. Report: [surgical repair](audits/H-SAVINGS-SURGICAL-REMEDIATION-001.md); evidence docs/qa/evidence/savings-surgical-20261002/. No billed-egress reduction claim.

H-SAVINGS-SURGICAL-REMEDIATION-001 final closure: independent architect APPROVED; full Registry acceptance suite PASS; scoped hashes/credential scan PASS, no unexpected or product-source changes. Existing dirty workspace retained. No next H auto-authorized.

## 2026-10-03 — H-SICOF-001 local candidate

Prepared SICOF Admin integration, authenticated fixed loan reader, server simulations and Excel/acta exports, canonical Savings period attribution and withdrawal reporting, and payment behavior in Finance requests. Two additive migrations/recoveries preserve existing writers and verify audited definitions/owners/ACL before installation. Historical Excel stays private and unchanged; original 2025 values are not credited again. No production migration, import, deployment or financial write was executed. Scope, findings, test evidence and remaining activation steps: audits/H-SICOF-001.md. Existing unrelated dirty workspace retained.

Verification: 14 focused suites (27 isolated SQL groups), final UI repeat, focal build preserving 139 chunks, final local and GitHub Pages image/document regression PASS. Seven production Savings table fingerprints unchanged. New migration numbers free; schemas absent. Final bundle `fe8e56e0e87c9119a613548363e747acaff708284d3e6365385f2316c08e6484`. Activation/import/deployment remain pending; no financial writes.

## 2026-10-03 — H-SICOF-RELEASE-001 authorized activation

The owner explicitly authorized applying the two migrations, importing the original Excel privately and publishing Supabase, Google and Sutiapp. Migrations 001/002 and the equivalent context-reader correction 003 are APPLIED. The 214-row historical file remains byte-identical (SHA-256 `e9dc173869188990e23d71694a99af008d2b9190a301d1d71c90ff2764d18837`); both direct private access and the actual authenticated Edge download pass verification. Installation/import conserved twelve financial tables; correction 003 additionally conserved all eight existing private tables. No financial rows or Google cells were written.

Real verification: 354 account projections retain all original fields and match canonical period balances; the private schema permissions, administrator access, anonymous denial and existing ordinary-session SQL denials pass. Ordinary-account HTTP credentials were not available and are not claimed as tested. The context's entire JSON/fingerprint is unchanged while its measured installed read decreases from 21.3 to 4.34 seconds. Twelve isolated correction groups also pass, including drift rejection and exact recovery. Edge and GAS v19 are deployed, with real LOAD, BEHAVIOR and report export passing; the original loan reader's results and every writer remain unchanged. Exact final Edge/frontend versions and the independently reviewed eligibility wording correction are recorded in the release audit.

The web release was rebuilt from current remote main `30a120e`, preserving 141 unrelated chunks including RH, and published as `b1e562` / v311. Focal browser tests, the real Pages allowlist build, full local and published image/document regression and seven authenticated SICOF/Finance/self Savings UI checks pass. Self Savings verification used the real empty-period state of the available account; positive period cases were verified in isolated tests and 354 canonical projections. Original candidate manifests remain historical evidence; reviewed activation deltas are separate. The initial semester scenario has 354 accounts pending verification and no resolved rate, rather than 354 exclusions. Historical daily balances and contribution/loan evidence require reconciliation. A final narrow wording correction separates unknown eligibility from confirmed failure without changing financial authority or posting money. See `audits/H-SICOF-RELEASE-001.md` and `docs/qa/evidence/sicof-release/` for final hashes and closure.

## 2026-10-03 — H-SICOF-CONTINUOUS-REPORT-001 and H-SICOF-MANUAL-001

Published Edge SICOF v4 for the owner-requested semester continuation of the original Excel: primary Informe acumulado preserves historical A:M, then N/O for 2026-S2 and future pairs only when the server date reaches their semester. Actual registered contributions and credited yield retain origin and corrections; withdrawals/balances are separate. Certified actuals and canonical ledger are reconciled without treating opening balances as contributions. Partial evidence stays explicitly partial and missing information is not zero. Interval reports and original historical byte-identical download remain available.

Nine focal suites and independent review PASS. Live candidate and installed authenticated download verify 214 historical records, 354 current rows, exact headers, no future pair and unchanged original SHA. Twelve financial tables unchanged. No migration, Google, frontend, bundle, SW or shared helper changes; global image regression not applicable to this focal backend export. The root workspace's unrelated existing changes are excluded from the isolated publication package.

Delivered a Spanish PDF manual (25 pages) and editable Word (24 sections), covering all eight tabs, controls, sources, loan columns, formulas, policy/simulation distinction, costs/liquidity, new export, withdrawals, current availability and limitations. PDF/Word content, pagination, privacy and independent documentary review PASS. Evidence and exact hashes are in the two focal audits and `docs/qa/evidence/sicof-continuous-report/` / `sicof-manual/`.


## H-SAVINGS-AUTO-CONTRIBUTIONS-001 — 2026-10-03

Cambio focal de Ahorro autorizado: aplicación automática al vencimiento, excepciones futuras por fecha, corrección posterior por delta y procedencia SYSTEM/humana. Paquete aislado sobre f6bcc741 conserva RH y 145 chunks de bundle ajenos; v313 cambia sólo cuatro fuentes de Ahorro y cachebusters generados. No cambia assets, Auth, viewer, routing, lógica de sw.js ni el transporte compartido; regresión global de imágenes NOT APPLICABLE según AGENTS, con verificación focal de componentes y lecturas reales. Manual SICOF edición 1.1 actualizado. Resultado y evidencia verificable: docs/audits/H-SAVINGS-AUTO-CONTRIBUTIONS-001.md y docs/qa/evidence/savings-automatic-contributions/.
## 2026-10-03 — H-FINANCE-READ-PERFORMANCE-001

Optimized existing readers and SICOF transport after owner instruction HAZLO.
Migration 005 preserves 23 financial/authority tables and 185 existing function
contracts; same-snapshot full DTO/summary equality, conditional 312 bytes versus
10,729, and recovery verified in 16 isolated test groups. SICOF compact transport
reconstructs identical UI data with 61.22% less decoded JSON; ExcelJS loads only
during authorized export. GAS reader
and shared credentials remain exact baseline; direct Sheets experiment excluded.
Edge v7 live 200, anonymous 401; current full WORKSPACE sample 30.239s vs 36.794s before,
so instant loading is explicitly not claimed. Focal v317 build and UI/integration,
19 conditional client cases, exports and Pages allowlist PASS. No financial data
writes, mirror or periodic polling. Audit/evidence: H-FINANCE-READ-PERFORMANCE-001.

## 2026-10-03 — H-SICOF-SOURCE-AO-XLSX-001

Owner replaced the multi-sheet calculation backing with one HISTORIAL P V2 sheet,
original A:O values and all dates for the applied source funds. No derived amounts,
savings/cost tabs or extra metadata. Existing authorized source read and fingerprint
check remain; headers retained privately from the same observation. ExcelJS exact
round-trip, all source modes, 18,000 rows, previous exports and Edge tests PASS.
Corrected stale button help; focal v318 build/UI/Pages allowlist PASS. Edge v8 ACTIVE;
zero production financial queries or writes for this verification. Registry refreshed
for the raw-source export dependency. Audit/evidence: H-SICOF-SOURCE-AO-XLSX-001.

## 2026-10-03 — H-SICOF-SOURCE-PERIOD-XLSX-001

Corrected the previous all-dates interpretation following the owner's explicit
report of 2025/2027 records in the July–December 2026 export. Base XLSX now filters
original column A by applied start/end dates, inclusive, as well as selected funds.
One HISTORIAL P V2 sheet A:O remains; invalid dates are excluded, future dates within
the period included, and financial values remain unchanged. No new source queries.
Actual XLSX round-trip tests cover both boundaries, year changes, empty selections,
all fund modes and 18002 source rows -> 18000 in-period rows. Edge, other exports,
browser interactions and Pages validation PASS. Focal bundle v319 preserves all
unrelated chunks. Edge v9 ACTIVE; zero production financial reads/writes for tests.
Independent reviewer APPROVED; no financial engine, permissions, Google transport
or persisted data changes. Audit/evidence: H-SICOF-SOURCE-PERIOD-XLSX-001.


## 2026-10-03 — H-SICOF-RESPONSE-LATENCY-001

Owner authorized a private source observation valid for at most five minutes. SICOF now reuses that verified Google observation for workspace/calculation/XLSX while savings remains canonical/live. One shared four-minute refresh, manual reload, lease/token controls, strict expiry and explicit timestamps replace repeated upstream queries. Source changes retain fingerprint invalidation; stale/failed data never become an unlabelled fallback. Raw one-sheet A:O export preserves exact applied funds/dates and skips unnecessary financial recomputation.

Additive migrations006/007 and exact recovery tested; both installations conserved23 financial tables/182 existing functions. Edgev11 JWT ACTIVE, initial actual job PASS, one cron enabled. Real workspace8.368s and XLSX7.774s (1,684 selected-period Caja rows, one15-column sheet): faster but not instantaneous or a latency guarantee. SQL19 groups, backend/financial equivalence, UI/integration/deadlines/Pages PASS. Focalv320 preserves unrelated chunks; independent review APPROVED. No financial/history/Google edits. Audit/evidence: H-SICOF-RESPONSE-LATENCY-001.


## 2026-10-03 — H-SICOF-INSTANT-FILTERS-001

Supported SICOF filters now recalculate automatically with the exact server engine in a disposable Worker, without rereading Google or savings. Context-bound inputs expire within five minutes; historical/start changes still require canonical reads. Indexed transport removes repeated loan copies; table totals run only in their existing visible tab. Late results and invalid-policy recovery tested.

Full result/workspace equivalence, handler fingerprints/permissions, original and real-Worker browser tests, deadlines and Pages PASS. Real-size offline UI: 839.8/782.5 ms for December 4/original December 31, 354 savers, zero additional queries. Initial live load 8.014 s and one-sheet A:O filtered XLSX 7.189 s remain server operations. Edge v12 ACTIVE; focal build v321. No financial engine, balances, historic data, Google formulas, SQL or shared repositories changed. Evidence: qa/evidence/sicof-instant-filters.json; scope/limits: audits/H-SICOF-INSTANT-FILTERS-001.md.


## 2026-10-03 — H-SICOF-FILE-WORKFLOW-001

SICOF opens with explicit single-sheet A:O download/import, prepares canonical savings and missing loan context once, then applies compatible parameters locally. Prepared engine/indexed interval changes and sparse Worker transport preserve exact previous financial output. Dated FILE preview survives live-source TTL in private RAM; server persistence/validated reports still recheck current authority. New initial workflow retains all eight sections, settings, historical reports and classification actions.

PASS:58 synthetic+13 full-size engine equivalence cases;240 independent reviewer cases; bounded XLSX/parser/security groups; exact FILE fund/date graphs/metrics; full Worker/browser lifecycle and Pages build. Full-size visible cutoff changes95.4/49.8ms,0 additional source calls. Actual download/import8.118/8.030s,1684 Caja rows; local December4 cutoff1397 rows. Initial uppercase source-hash rejection corrected and tested without changing original hash values. Edgev14 ACTIVE; focal frontendv322 preserves unrelated bundle chunks. Zero SQL/financial/history/source writes. Manual/evidence: manuales/SICOF_trabajo_con_archivo.md; qa/evidence/sicof-file-workflow.json; audit H-SICOF-FILE-WORKFLOW-001.


## H-SICOF-EVIDENCE-INTEGRATION-001 — 2026-10-04

Opción 1 autorizada: lector privado SICOF conecta importes esperados sólo con un plan canónico de vigencia comprobada; no extrapola el plan actual al pasado. Motor V3 separa estado/adeudo probado del desglose pendiente de cuotas, conservando pagos/intereses/cartera. En lectura real, motivos de préstamos bajan de 272 a 16; las 354 cuentas siguen pendientes por historia de Ahorro insuficiente. KPI muestran pendiente en vez de cero no demostrado y explican fuentes. Migración 20261004000100 y Edge v15 verificados; trece tablas financieras conservadas. Candidato web y pruebas focales PASS; estado final de publicación/global en docs/audits/H-SICOF-EVIDENCE-INTEGRATION-001.md. No se acreditó dinero ni se modificó Google.

## H-SICOF-SAVINGS-AUTHORITY-001 — 2026-10-04

Ratificación owner persistida en AGENTS,DECISIONS,SOURCE_OF_TRUTH,INVARIANTS: todos los valores de Ahorro Supabase se aceptan; sólo la encargada corrige y no se vuelve a pedir validación. MotorV4 elimina bloqueos por expected histórico ausente y observación externa pendiente, sin modificar importes/fechas ni expected. Pruebas focales,simulación,exportaciones,worker y Pages PASS. Comparación real conserva entradas y dinero; saldo final obtiene243elegibles. Promedio aún tiene base parcial por fechas/componentes históricos ausentes; no se presenta como tasa completa. Candidato local sin publicar; cero escrituras financieras. Evidencia/auditoría: H-SICOF-SAVINGS-AUTHORITY-001.

## H-SICOF-SAVINGS-AUTHORITY-RELEASE-001 — publicación autorizada 2026-10-04

El propietario ordena «publicalo y haz commit push». Se publica el candidato de aceptación de valores Supabase; UI identifica explícitamente tasas, base y reparto provisionales con cantidad de cuentas. No cambia valores, método seleccionado ni reglas. Respaldo Edge 15, compilación V4, build exacto y pruebas UI PASS; verificación local/global y activación documentadas en docs/audits/H-SICOF-SAVINGS-AUTHORITY-RELEASE-001.md.

Cierre H-SICOF-SAVINGS-AUTHORITY-RELEASE-001: PUBLICADO, main b408415 y Edge16/V4. Workflow37232148300 PASS; 12 KPI reales y worker PASS; global local/GitHub Pages PASS con PDF legítimo, 194/29/226 assets e imágenes, visor, recarga y SW. Hash ff1fa4e485a01801c5f592aef0a1d428234564fd5129d863265162cb9253f768. Cero modificaciones de importes. Tasas parciales explícitamente provisionales. Evidencia final documental, sin nuevo artefacto.


## H-SUTIFINANZAS-ADMIN-001 — Google Sheets directo (2026-10-04)

Implementación local del nuevo informe, lector Edge v3 desplegado, migración de catálogo de pantalla preparada sin aplicar. Mapping real y parser sobre 1,224 filas en memoria; pruebas contractuales, PostgreSQL aislado y Chrome responsive PASS. Backend anónimo 401; administrador 409 GOOGLE_ACCESS_DENIED (Google 403): pendiente concesión al OAuth existente. No copia Supabase ni escrituras financieras/Google. Candidato aislado preparado para commit local; sin push ni publicación frontend. Evidencia y alcance: docs/audits/H-SUTIFINANZAS-ADMIN-001.md.


### H-SUTIFINANZAS-ADMIN-001 — continuación autorizada

Registro de pantalla 20261004000200 aplicado y verificado sin modificar asignaciones ni datos financieros. Guard de permisos, 20 pruebas existentes y build Pages PASS. Error Google diagnosticado PERMISSION_DENIED; consentimiento oficial preparado con el mismo cliente OAuth, PKCE, cuenta soporte.sutiapp@gmail.com y tokens exclusivamente backend. Pendiente respuesta de Google antes de actualizar la credencial existente y publicar. Herramienta temporal retira su handler al completar/fallar/expirar.


### H-SUTIFINANZAS-ADMIN-001 ? service-account candidate
Human consent cancelled, temporary helper removed, production reader restored at version 10. Candidate report.mjs now signs RS256 JWTs using server-only SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON, fixed Google token endpoint, 15-minute assertion, spreadsheets.readonly and no delegated user or OAuth fallback. Existing contractual test PASS using synthetic RSA key: signature verified, hostile token_uri ignored, invalid credential fails before network, auth failures sanitized, one values GET. All parser/permission/drill-down contracts still PASS. No actual service credential read; attempted read-only probe was rejected before execution by automatic approval review. No candidate deployment or financial writes. Current status BLOCKED pending explicit credential reuse authorization and actual Sheet access.


### SUTIFINANZAS dedicated identity constraint (2026-10-04)
Owner requires SutiApp Final financial request engine to remain intact. Shared credential reuse is withdrawn. Candidate accepts only a new sutifinanzas-reader service identity and dedicated SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON secret. Existing bot-sheets identity is explicitly rejected by the contractual test before network access. No legacy credentials, grants or deployments modified. Activation awaits provisioning/sharing of the dedicated account; original shared credential was never used.


### SUTIFINANZAS dedicated connection verified (2026-10-04)
Owner supplied a new credential belonging to separate project sutifinanzas-reportes. Dedicated sutifinanzas-reader identity activated only for this report. Google remains sole authority; source API and deployed authenticated endpoint read 1,224 rows successfully; anonymous denied. Existing secrets unchanged, shared bot credential never used, SutiApp Final untouched. Server-only credential is not report data. Edge version 13 active; no financial persistence or Google writes. This supersedes earlier pending-credential statements.


### H-SUTIFINANZAS-ADMIN-001 final PASS
Published 7a32401. Dedicated Sheets account returns 1,224 rows; local/public UI verifies one initial read, no drill/filter reads, one refresh. Global image regression local and GitHub Pages PASS, zero browser errors/data mutations. Both domains serve verified bundle 185dfc7dc8dd8b969d7f29dd8e8d8bed7743abe6527307b5f71fc743c75109cd. GitHub Pages workflow 37247440040 and Membership Google contract 37247440012 SUCCESS. Existing credentials and SutiApp Final intact. Architect review APPROVED; see module audit for complete result.


### H-SUTIFINANZAS-PIVOT-002
Owner-approved pivot table replaces the sequential report list. Row fields can be reordered/added/removed; inline branch expansion, parent cells, subtotals, monthly/yearly/total-only columns. Real TIPO DE GASTOS header connected by name in dedicated reader v14. Existing report security/source/precision and SutiApp Final unchanged. Model and synthetic browser verification PASS; live release checks pending.


### H-SUTIFINANZAS-PIVOT-002 final PASS
Published a48caa5. Real local/public pivot PASS on1224 records, same totals under configurable grouping, five inline levels, all column modes, one initial/refresh read and zero interaction reads. Focus restoration fixed and tested. Dedicated reader v14; both workflows SUCCESS. Independent architect review APPROVED.


### H-SUTIFINANZAS-FROZEN-003
Owner requests fixed identification columns through Producto with months remaining visible. UI-only change freezes all currently selected row fields by visual order and reserves a monetary area. Compact fixed hierarchy on narrow containers preserves fields/controls. Synthetic geometry/functionality, report contracts, isolated public build and unchanged153 non-focal bundle chunks PASS. Independent reviewer APPROVED after fixing Solo total header overlap. Google source/model/backend and SutiApp Final unchanged; live release checks pending.


### H-SUTIFINANZAS-FROZEN-003 final PASS
Published8808622. All selected hierarchy fields through Producto fixed, with visible scrollable month columns and responsive compact hierarchy. Local/public desktop/mobile verification PASS on1224 real records; totals and interactions preserved, zero pivot reads. Both domains serve cache2026100405 / hash38b685dfe948bcf2188d2676de25311994a5863c6128ae000446650045a197eb. Pages37252876428 and Membership37252876405 SUCCESS. Independent architect review APPROVED. Google/source/backend/SutiApp Final unchanged.


### H-SUTIFINANZAS-EXPORT-004
Owner requested Excel of the current expanded/collapsed report. Added genuine XLSX export using the same visible row projection as the grid and the already published ExcelJS vendor. Filters/order/period columns/visible branches/subtotals preserved; numeric amounts, safe text labels, frozen fields, source/export timestamps. Snapshot at click; stale session/source/unmount cancels download. No Google reads on export or source writes. Unit roundtrip,13 independent synthetic downloads and existing UI/frozen suites PASS. Isolated release/public checks pending.


### H-SUTIFINANZAS-EXPORT-004 final PASS
Published06c5bb4. Genuine Excel download matches current visible folders/subfolders and their subtotals, filters/order/periods; closed branches stay summarized. Independent13 synthetic downloads and3 cancellation cases PASS; real local/public4 XLSX readbacks each PASS on1224 source records, no extra source reads for export. Both domains match cache2026100406/hash312e3bdf529a524d97885af6175ccd52fd0bcded937a90cf67a4d0c0bdca6b76. Pages37253866112 and Membership37253866058 SUCCESS. Architect review APPROVED; Google/backend/SutiApp Final unchanged.

## H-FINANCE-BLOCKS-001 — publicado y verificado, 2026-10-04

Implementado control desde detalle de Finanzas Solicitudes, bitácora entre Solicitudes
y SICOF, edición/revocación, fechas inclusivas, explicación visible y vínculo canónico
con numero_control conservado. Migración aplicada y frontend publicado con bccb935a; recovery conservado.
Pruebas SQL aisladas, UI aislada e integración del workbench pasan. Registro y limitaciones:
[auditoría](audits/H-FINANCE-BLOCKS-001.md). Cambios previos del propietario preservados;
ningún afiliado real bloqueado, ninguna solicitud creada ni modificada por esta H.

## H-FINANCE-BLOCKS-001 — activación autorizada del backend

El propietario confirmó conservar Ahorro y solicitudes previas, y autorizó commit, push y publicación. La migración 20261004000300 está aplicada con RLS/ACL verificadas: 8 tablas de autoridad y 484 funciones existentes conservadas; 0 bloqueos, 0 eventos y 0 escrituras de negocio. finance_blocks es la autoridad privada instalada; el frontend se prepara en checkout aislado sobre origin/main y su publicación se verifica por separado. Consultas/simulaciones existentes permanecen disponibles; únicamente la confirmación/envío financiero consulta el bloqueo. Evidencia: docs/qa/evidence/finance-blocks/release-apply.json y release-package.json.

## H-AFFILIATES-DEMOGRAPHICS-001 — implementación local verificada, 2026-10-05

Admin Afiliados: Género y Estado civil pasan a listas de opciones autorizadas en alta
y edición; Número de hijos usa children_count_raw existente en public.affiliates.
Retirados Tipo de empleado/Estatus de afiliación/Estatus laboral de captura, y sus
tarjetas visibles de afiliación, sin borrar historia. RPC/Repository/RLS intactos.
Supabase read-only, PostgreSQL aislado con writers instalados, navegador y regresión
focal PASS. Un chunk de bundle cambiado, 153 preservados; SW sólo cachebusters.
Test estático financiero antiguo falla también con baseline; documentado, no alterado.
Sin DDL/DML productivo, sin publicación frontend. Revisión APPROVED para alcance local.
[Auditoría y cierre](audits/H-AFFILIATES-DEMOGRAPHICS-001.md).

Actualización: propietario autorizó commit/push/publicación. Commit 97bdfa2 en main;
Pages run 37280400432 SUCCESS, https://sutiapp.com/ v2026100410. Paquete sobre main
remoto conservó 155 chunks ajenos. Navegador productivo autenticado PASS en alta,
edición, móvil y refresh; hash publicado exacto, cero mutaciones de afiliados reales.
Revisión final APPROVED / CLOSED. Evidencia: affiliates-demographics/published.json.


## H-COMPANY-CREATE-SAVE-001

Alta/edición de Empresas conecta el formulario completo con ConveniosRepository.saveCompany y attachImage existentes. Reproduce 42501 por INSERT directo de contactos/categoría; sin ampliación de grants ni cambios de schema/RLS. Error específico por etapa, draft e ID preservados en reintento de portada. PostgreSQL y Chrome aislados 390/1440, fuente/bundle, PASS; 153 chunks ajenos locales preservados. Empresa reportada ausente en consulta REST; cero escrituras productivas. Publicación autorizada: paquete sobre main f36fdd5 conserva 155 chunks publicados ajenos. Build Pages y navegador autenticado del candidato PASS en móvil/escritorio; requests de guardado interceptados, cero escrituras. Evidencia: docs/audits/H-COMPANY-CREATE-SAVE-001.md y docs/qa/evidence/company-create-save/.


### H-COMPANY-CREATE-SAVE-001 published PASS

Published 0163382881b25d9f00654238c952ff5c40cc0234; Pages run 37359743953 SUCCESS. Both domains serve v2026100411 / SHA256 937f05de1fa9750b6029ca573942042def823c9eb60dd744292b91742498ac8e. Authenticated production desktop/mobile, full company form, intercepted RPC save, draft preservation and refresh PASS. No production company, account, membership or payment written. Isolated PostgreSQL certified the successful save. Final focal architect review APPROVED / CLOSED. Evidence: company-create-save/published.json and deployment.json.


## H-HISTORY-PRIVATE-DOCUMENTS-001 — 2026-10-05

Owner authorizes removing authorization PDFs from affiliate History/Tracking and reserving program request documents for administrators. Tracking no longer mounts GeneratedDocuments. document_private.visible denies all program self-context LIST/ACCESS, retaining program_requests.read and admin_request_module_boundary for admin access. Savings document visibility, generation, immutable records and private Storage remain unchanged. Migration 20261005000200 is guarded and reversible; production readback preserves function OID/owner/ACL and all 84 existing document records. Edge denies self context (403) and serves a legitimate admin PDF (200). See [audit](audits/H-HISTORY-PRIVATE-DOCUMENTS-001.md) and focal evidence. Commit/push/Pages publication explicitly authorized; only this H is packaged.


## H-HISTORY-WHATSAPP-001 — 2026-10-05

Tracking’s existing Contactar a un asesor button now opens the owner-supplied https://wa.me/526626727130 directly with noopener/noreferrer, without a message or request data. Only its click handler changes; summary, timeline, rejected-state CTA and private-PDF restriction remain. Focal bundle regeneration preserves 155 other chunks; cachebusters only, no service-worker logic/backend/financial/data changes. Audit and evidence: docs/audits/H-HISTORY-WHATSAPP-001.md and docs/qa/evidence/history-whatsapp/.

## H-DOCUMENT-ASSIGNMENT-FIX-001 — 2026-10-07

Document configuration now displays the template fixed to the effective layout and atomically saves the selected template with its assignment. Synthetic configuration preview uses the same layout and candidate signers. New versions preserve existing elements; other programs, fund overrides and old PDFs remain unchanged. Concurrent edits fail visibly and identical retries are idempotent. Template-margin preview, unsaved configuration drafts and mobile controls are preserved.

Production migration 20261007000200 and Edge v19 verified; Membership alone moved to layout v2 using its already selected “Solicitudes de préstamo” template. All 23 elements, signers, 107 existing records, other programs and global default are unchanged. Three renderer modules match deployed v18 exactly, including the previously deployed employee-category field. Local verification: 15 focal PostgreSQL/PDF cases, 23 core cases, 20 browser checks at 390/1440, focal bundle v2026100416 preserving 155 unrelated chunks. Frontend publication/readback remains the final gate. Evidence: docs/audits/H-DOCUMENT-ASSIGNMENT-FIX-001.md and docs/qa/evidence/document-assignment-fix/.


### H-DOCUMENT-ASSIGNMENT-FIX-001 cierre publicado PASS

Published 252e0af57fac35e4e8ca335f69d19d8920a1d544 / Pages 37657278503 SUCCESS; v2026100416. Public HTML/bundle/SW and authenticated document screen at 390/1440 verified. Membership card/configuration/synthetic PDF agree; 107 original records remain byte-equivalent by full-row hash, while 3 normal new loan documents were distinguished from historical changes. No QA document issued. Independent final review APPROVED.


## H-DOCUMENT-PREVIEW-RENDER-001

The generated-document preview iframe depended on native browser PDF support and could show only an Open tile. Reuse the existing internal Designer PDF.js canvas renderer in that preview modal, with page-bound readiness, source reset, cancellation and explicit retry. Preserve issued viewers, all assignments, backend and the shared asset viewer. Actual two-page pixel tests with native PDF disabled pass at 390/1440, plus the 20 assignment UI checks. Build v2026100417 preserves 154 unrelated chunks. Local authenticated preview is denied by the existing backend origin policy (403 DOCUMENT_ORIGIN_DENIED); final visual verification is required on the authorized published origin. See audits/H-DOCUMENT-PREVIEW-RENDER-001.md and document-preview-render evidence.

### H-DOCUMENT-PREVIEW-RENDER-001 published closure PASS

Published 2b5e3d03929ea53c4b5e621688f75392005bd742 / Pages 37665165970 SUCCESS; v2026100417. Five public artifact hashes match. Authenticated native-PDF-disabled tests render both real synthetic pages at 390/1440, preserve navigation/configuration/refresh and make zero business writes. Measured two-pixel RGB rounding explains the preserved strict-hash attempts; the reviewed bounded visual-equivalence check passes. Local origin rejection remains documented, with no security weakening. No runtime change after publication.


## H-MEMBERSHIP-DOCUMENT-REISSUE-001

Owner requests current signer changes in a newly issued Membership PDF. Surgical correction targets only the Membership branch of private REISSUE and its confirmation copy. Original documents/business snapshots and non-Membership behavior remain unchanged. Audit and test/release evidence: audits/H-MEMBERSHIP-DOCUMENT-REISSUE-001.md and qa/evidence/membership-document-reissue/.

### H-MEMBERSHIP-DOCUMENT-REISSUE-001 published PASS

Backend20261007000300 and frontend5f7c12c / Pages37672841167SUCCESS (v2026100418). Current Membership signer order/cargos/roles/assets verified in actual synthetic revision PDF; eleven PostgreSQL cases and browser390/1440 pass. Published request component with real authorized metadata and cancel-only confirmation passes at390/1440. Original records, all business tables checked and security retained; no real revision issued by QA.

## H-SAVINGS-DOCUMENT-SIGNERS-UX-001 -- 2026-10-13

Withdrawal reissue retained obsolete signer snapshots despite current program assignment. The owner-authorized focal exception now freezes the current complete signer set only for caja/SAVINGS_WITHDRAWAL_APPROVAL, preserving Membership and all loan/other-document contracts. Administrative copy separates assigned design from background letterhead and labels previous document versions without removing controls. Fourteen isolated PostgreSQL/security/recovery cases, focal mobile/desktop and 20 assignment checks PASS. Live migration preserves OID/owner/ACL and transactional authority hashes. One requested v3 is READY with Ana's assigned name/title/role/signature; all 162 previous records, document configuration/assignments and the financial request remain unchanged. Build v2026100419 preserves 154 unrelated chunks. Final publication/browser evidence and closure: docs/audits/H-SAVINGS-DOCUMENT-SIGNERS-UX-001.md.


## H-SAVINGS-WITHDRAWAL-HISTORY-001 -- candidate / backend applied

Owner-requested Historial tab in Ahorro adds request-level withdrawal history, search/state filters, complete pagination and exact links to the existing person detail and authorization documents. One focal read-only repository and additive savings.read-gated RPC read the existing canonical authority. No financial writers, values, signers, loan formats, historical documents or Google logic changed. Isolated database15/browser22 groups and existing Savings regression10 groups PASS; focal build2026100420 preserves155 unrelated chunks. Additive backend application preserves59 tables and all existing public/document functions with zero business writes. Published acceptance and final independent review are recorded in docs/audits/H-SAVINGS-WITHDRAWAL-HISTORY-001.md and task evidence.


H-SAVINGS-WITHDRAWAL-HISTORY-001 published acceptance: Pages38510543481 SUCCESS at runtime3a66620/version2026100420. Public bytes exact; real withdrawal record/detail/correct authorization PDF tested at1440/390 with zero page errors, financial writes or document writes. The production data set has one operation; 522-row scale is isolated evidence. Registry full suite PASS. See audit and published/production-browser/live-backend-review evidence for scope and limits; final independent review is recorded separately.


## H-RENTA-CAR-CASH-001 RESULT ? 2026-10-22

Status: BLOCKED (production installation requires explicit owner authorization imposed by automatic approval review).
Files changed: dedicated app/renta-car.jsx; conditional integrations in catalog, Finance, history, document assignments, operations-store; bundle builder and generated bundle; dedicated migration/recovery; rental-only Google projection and document renderer/layout additions; focused tests/audit/evidence and source/decision entries. Isolated release also prepares generated cache identifiers in SutiApp.html/sw.js, preserving their logic. Exact hashes: docs/qa/evidence/renta-car/prepared-release.json.
Source-of-truth verdict: PASS ? program_requests owns request/reservation; catalog owns tariff; immutable snapshots own agreed identity/conditions; Google is projection; document configuration owns future template. No parallel authority or production fixture.
Invariant verdict: PASS in isolated SQL (18 checks), release parity and read-only schema inspection. Existing business rows untouched. G/Plazo=1 is the sole payment-count column.
Build: PASS ? root bundle 155 modules; isolated publication bundle 158 modules based on current main; Pages 31 public files. Publish only isolated release to avoid preexisting workspace changes.
Tests: PASS ? 18 SQL checks, 20 existing document tests, browser calendar/documents/signature path, literal 5000 PDF, exclusion of applicant signature, 7 existing PDFs byte identical, 15 non-rental register projections identical. Global regression PASS on existing GitHub Pages and isolated local build on permitted origin, with live backend/assets, fullscreen, refresh and with/without SW. Evidence includes verified local bundle hash.
Security: PASS for scoped guards, auth/effective affiliate, admin capability/module boundary, no-affiliate denial, no browser direct insert/update grants, FORCE RLS private metadata, immutable submissions and zero secret inclusion. Live preflight executed rollback only.
Legacy impact: rental projection only E/F/G/H/I/J and observation Z; A:AG width unchanged. No Google/Apps Script/formula/historical changes. No production test request submitted.
Unexpected files changed: no unrelated file edits by this H. Workspace has extensive prior changes; global whitespace check reports preexisting admin_assisted_context.sql whitespace. Isolated release diff --check PASS. Derived registry regeneration may include preexisting source changes; never treat it as deployment evidence.
Known limitations: contract/template intentionally pending by owner instruction; no actual rental submission/approval or Sheets append performed in production. Supabase migration, Edge deployment and frontend publication NOT applied. Local raw localhost regression is denied by existing CORS; final local static build was tested on the permitted origin without replacing backend responses or altering CORS.
Evidence: docs/qa/evidence/renta-car/ and docs/audits/H-RENTA-CAR-CASH-001.md.

Automatic review rejected permanent apply: ?Aplica permanentemente una migraci?n en Supabase de producci?n con bloqueo exclusivo y cambios de esquema/RLS; la solicitud de la funcionalidad no autoriza expl?citamente este cambio productivo exacto.? User must explicitly authorize migration 20261022000100, the two scoped Edge deployments, and isolated frontend publication. Next action after authorization: recheck remote/schema baselines, run hash-bound apply.py (1s lock wait, 15s statement timeout, identical business-row fingerprints), deploy the compiled candidates without secret changes, publish isolated reviewed sources, verify RPCs/read-only production UI and global regression. Do not create test requests in production without authorization to retain them.


## Publication authorized; backend installed — 2026-10-22

The preceding BLOCKED/prepared-release records are historical. The owner's explicit publication instruction resolved the approval requirement. Migration 20261022000100 is installed; before/after fingerprints of all 431 business requests are identical. No business rows were added. document-generation v20 and financial-legacy v63 are deployed and their active source hashes match the reviewed candidates; secrets and verify_jwt are unchanged. Evidence: migration-applied.json and the two *-deploy.json files. Frontend commit/push and live verification are the remaining publication steps. The actual rental contract remains pending by explicit owner decision.


## H-RENTA-CAR-CASH-001 RESULT — published 2026-10-22

Status: PASS. Supersedes all earlier preparation/authorization states in this audit.
Files changed: 50 scoped files in commit c3ca644; final evidence/governance/derived registry follow in documentation-only commit. Existing document test expectation updated from 7 to 8 document types. No unrelated workspace changes published.
Source-of-truth verdict: PASS. Catalog tariff, affiliate identity, immutable request/reservation, assigned document template and Google projection retain their declared authority.
Invariant verdict: PASS. 431 existing requests unchanged by migration; no production request created; rental-only changes. E=Renta Car, F=0, G/Plazo=1, H=0, I=cash total, J=submitted at.
Build: PASS. Isolated 158-module bundle and 31 public files; Pages workflow 39804352642 passed backend compatibility, build, deployment and production checks.
Tests: PASS. 18 isolated SQL checks; 23 document-core release checks; focused browser/Google/PDF checks; seven old PDFs and fifteen non-rental register projections unchanged. Real published calendar/documents/summary/signature path passed at 2 x 2500 = 5000. Required global local-build and GitHub Pages image/document/fullscreen/refresh/SW comparisons passed with exact bundle hash.
Security: PASS. No credentials published; authenticated read API and past-date rejection verified; scoped RPC authorization/RLS and immutable snapshots tested; active Edge hashes verified; secrets unchanged.
Legacy impact: rental Google projection only, A:AG unchanged; no Apps Script, formulas, existing Sheet rows or other program behavior edited.
Unexpected files changed: none in publication. Temporary test checkout line endings restored before staging; root's preexisting changes preserved.
Known limitations: contract is not yet created/assigned by owner. Actual contract PDF printing awaits that configuration; prepared values and exclusion of applicant digital signature tested. No real submission/approval/Sheets append was performed solely to test production.
Evidence: docs/qa/evidence/renta-car/publication.json and architect-review.md (APPROVED). https://david14081982.github.io/SutiApp-private/


## H-RENTA-CAR-DOCUMENTS-002 RESULT — 2026-10-22

Status: BLOCKED only for new visual deployment. Functional document correction is active and verified PASS on current public app. Commit/push 551033c complete; Pages run 39815130019 remains queued/waiting without a runner, steps, timer or required reviewer. GitHub's official incident reports Actions degraded; no workaround bypasses deployment controls.
Files changed: rental wrapper/styles, generated bundle/cache tokens, focal test/configuration operation and audit/evidence. Membership/shared document code unchanged.
Source-of-truth verdict: PASS. Existing canonical configuration, private expediente and audited writer retained; no browser fallback.
Invariant verdict: PASS. Four rental rules applied, four audit events, zero changes to protected histories/other scopes in consistent snapshot. Repeating operation adds zero rules/events. Existing request requirement snapshots are preserved.
Build: PASS, 158 modules/31 public files; only renta-car.jsx differs; other 157 chunks identical. New cache 2026102202 is prepared, not yet public.
Tests: PASS for scoped functional behavior. Real current public app and local build each show four Membership/rental images from identical existing documents, viewer/replace controls and $5,000 summary. Isolated upload changes 3/4 to 4/4 and enables continuation; replacement attaches latest IDs. New visual local build additionally verifies labels do not overlap buttons. Public app still executes prior bundle 97bc1302; do not claim new visual build published.
Security: PASS. Authenticated documents.write writer/actor audit; no schema/RLS/grants/Storage/Edge/credential changes; 17 committed files scanned for private environment credentials. Production tests create zero files or requests.
Legacy impact: NOT APPLICABLE; no Google, Apps Script or financial calculation changes.
Unexpected files changed: none in isolated publication; root's unrelated work preserved. Registry structural update NOT APPLICABLE for scoped copy/CSS/configuration/tests without architecture change; source-hash staleness is documented.
Known limitations: external GitHub deployment remains pending; future vehicles use normal per-target assignments. Contract template remains pending under prior owner decision, independently of these uploaded document images.
Evidence: docs/qa/evidence/renta-car-documents/publication-pending.json, current-production-live.json, local-live.json, isolated-browser.json, configuration-applied.json, configuration-idempotence.json and bundle-parity.json. Private real screenshots inspected under ignored .tmp; committed images are synthetic.
Next: when GitHub run finishes, execute .tmp/renta-car/verify-documents-live.js production against exact candidate bundle, record publication result, and then close the visual deployment. No user decision or new permission is required.


H-RENTA-CAR-CONTRACT-COPY-003: requested rental contract notice removed; signature and business rules retained. Build, focal browser regression and authenticated local check PASS. See docs/audits/H-RENTA-CAR-CONTRACT-COPY-003.md; publication verification pending.

H-RENTA-CAR-CONTRACT-COPY-003 final: PASS. Pages run 39821920665 success; exact public bundle verified. Requested text absent, signature present, four images and $5,000 summary preserved. No production writes.


H-RENTACAR-CATALOG-UI-ADMIN-001: rental-only large cards and expandable existing-detail wrapper; canonical Admin metadata extension. Backend preflight/apply and focal 390/430 browser checks PASS; isolated Admin edits update user cards/cover/availability. Existing rental documents/signature regression PASS. Publication verification pending. Evidence: docs/qa/evidence/rentacar-catalog/. No global suites by explicit owner instruction.

H-RENTACAR-CATALOG-UI-ADMIN-001 final PASS: commit 81088ad, Pages run 40247523619 success, cache 2026102502. Exact public bundle and both mobile widths verified. 17 focal checks PASS; no global suites, requests or invented persistent vehicle values. See task audit and production-live.json. STOP.


## H-RENTACAR-DETAIL-UI-002 - 2026-10-25

Restored the original Renta Car landing and compact cards; first available vehicle
opens fully expanded once per visit. Vehicle information now has one daily price
and a readable two-column specification grid. Calendar, request flow, Admin,
backend and other programs unchanged. Focal isolated and real 390/430 checks PASS;
156 compiled modules unchanged. See audits/H-RENTACAR-DETAIL-UI-002.md.

Published 2d95e54; Pages run 40254472396 successful. Exact public bundle and
390/430 Renta Car checks PASS; cache 2026102503. Final review APPROVED; stopped.


## H-RENTACAR-CTA-COPY-003

Rental CTA now reads "Continuar con esta solicitud". Literal-only source/bundle
parity and existing documents test PASS. No behavior, data or other program changes.
See audits/H-RENTACAR-CTA-COPY-003.md.


## H-RENTACAR-INFO-REMOVE-004

Removed the generic Information/category block only from Renta Car detail,
as requested. Single rental render guard; calendar, workflow, backend and other
programs unchanged. Build, source/bundle parity and existing focal browser test PASS.
See audits/H-RENTACAR-INFO-REMOVE-004.md.


## H-HISTORY-LOAN-PAYMENTS-001 ? candidato local, 2026-10-25

Implementaci?n local de filtros, contador desde aprobaci?n persistida, tarjetas y detalle de amortizaci?n, con lector propio SQL/Edge/GAS. Pruebas: test-loan-history.js, test-loan-history-receiver.js, test-sicof-loan-receiver.js, test-loan-history-browser.js (320/390/1440), build y paridad focal. Lectura real de cat?logo ?nicamente; cero cambios productivos. El bundle focal conserva los bytes preexistentes de Renta Car: su fuente ya estaba modificada sin regenerar al inicio. Evidencia y alcance: docs/audits/H-HISTORY-LOAN-PAYMENTS-001.md y docs/qa/evidence/history-loan-payments/.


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


## H-HISTORY-FAST-READ-001 — frontend candidate, 2026-10-26

One own authenticated LOAD serves cards and immediate amortizations with bounded context memory and strict invalidation. Local focused browser tests at 320/390/1440 and populated live-backend checks passed: four accounts, 19 loans, 208 quota rows, one LOAD each, details 13–321 ms. After the A→B→A race fix, the exact final bundle was checked again: four loans/38 rows, details 17–48 ms, one LOAD, normal assistance closed. Initial load remains 27–40 s; the three-second objective is not met. LOAD increases initial bytes; no universal egress saving is claimed. Only the history repository bundle chunk changes (160 others identical); HTML/SW changes are generated version references. No Sheets/business writes. Dedicated direct API batching remains disconnected because the existing clasp OAuth project returns SERVICE_DISABLED. See [audit](audits/H-HISTORY-FAST-READ-001.md) and history-fast-read evidence for publication status.

### H-HISTORY-SNAPSHOT-001

Candidate prepared in an isolated checkout based on 85c78e138515851823843994c781e83b56071c7e. New private synchronization pipeline, own RPC-backed reader, Finance refresh control, stable history memory, amortization design and local paginated PDF. Tests/evidence: docs/qa/evidence/history-snapshot and scripts/test-history-snapshot-*. Global Auth, routing, shared demand helper, private assets/viewer and SW logic are unchanged; bundle/version updates are generated focal artifacts. Production preflight GET/read-only backed up Google v21 and loan-history Edge v2. Automatic approval rejected remote compilation through the production deployment endpoint; that action was removed from read-only preflight. No production deployment, migration, Sheet write or real-user performance claim in this candidate.


## H-HISTORY-QUOTA-NUMBERING-001 - 2026-10-26

Correct installment display/PDF ordinals independently per loan using the existing ordered schedule, including zero/future rows; replace the requested explanatory paragraph with Historial. No source numbers, amounts, dates, statuses, requests, backend or Google data change. Focal browser/PDF regression, old-source negative reproduction, build/Pages/PWA and generated-chunk parity PASS. See audits/H-HISTORY-QUOTA-NUMBERING-001.md and qa/evidence/history-quota-numbering.

## H-HISTORY-TYPOGRAPHY-001 - 2026-10-26

Improve LoanHistoryDetail readability with proportional typography and scoped text-fit styles. Preserve structure, card geometry, colors and all non-style AST, including calculations/data/actions. The existing Solicitud variant shares the detail styles; Historial list helpers remain visually unchanged. Real Nunito/CSS isolated mobile checks320-430, preference extremes and final210-ordinal fit checks PASS; build/Pages/PWA and focal-only bundle parity PASS (162 other modules identical). No Google/backend/security/data changes. Local verified candidate2026102604; publication tracked separately. See audits/H-HISTORY-TYPOGRAPHY-001.md and qa/evidence/history-typography.

## H-HISTORY-STATEMENT-DESIGN-001 - 2026-10-26

Redesign only the local amortization PDF as a Letter-size financial statement with summary, monetary progress, complete table rows, repeated headers and the requested single final notice. Preserve financial values, source order/numbering, authorization, synchronous download and the amortization screen. Synthetic PDFs with 1/10/25/50 quotas occupy 1/1/2/3 pages; all rendered pages, edge states and actual desktop/mobile-emulated downloads pass. Boundary pagination checks and focal-only build/Pages parity pass; 162 other modules are identical. No Google, Supabase, business-data or user-session writes. Local candidate 2026102605; physical devices and publication are not claimed. See audits/H-HISTORY-STATEMENT-DESIGN-001.md and qa/evidence/history-statement-design.

## H-HISTORY-PENDING-REQUESTS-001 - 2026-10-26

Include an own SR/Pendiente source request in En proceso before its native financial-processing flag is set. Preserve sourceId/native tracking, deduplication, nonpending categories, ownership and all loan data. Focused functional browser checks at 320/390/1440, snapshot runtime/source and Pages/PWA tests pass. Read-only production comparison adds one pending card while three existing entries remain exactly equal. Only loan-history Edge v5 deployed, with baseline backup, three-module AST parity and JWT/anonymous denial verified. No frontend, PDF, Google, SQL, synchronization or business-data changes. See audits/H-HISTORY-PENDING-REQUESTS-001.md and qa/evidence/history-pending-requests.


## H-HISTORY-IMMEDIATE-APPROVAL-001 - 2026-10-26

Prepared two independently updated history channels: the existing Google-derived amortization observation and confirmed native approval presentation. Immediate approval events transfer only own metadata; the 24-hour window respects blank X and expiry follows real source state. Daily/manual worker, Google, financial values and UI structure remain unchanged. Validation/publication state and sanitized evidence: audits/H-HISTORY-IMMEDIATE-APPROVAL-001.md and qa/evidence/history-immediate-approval.

## H-HISTORY-TOTAL-PAID-001 - 2026-10-26

Implement the owner-approved Total pagado presentation from dated published quotas, replacing V only in own loan history/detail/statement. Preserve source values, exact ownership, approval window, status, quota numbering, PDF design and daily/manual publication. Scope, validation and release state: audits/H-HISTORY-TOTAL-PAID-001.md and qa/evidence/history-total-paid.

## H-HISTORY-NATIVE-PENDING-001 - 2026-10-26

Preserve canonical own pending financial requests in Historial before the independent Google observation contains them. Restrict to explicit pending native statuses; deduplicate against published and confirmed-approval identities without requiring stale financial_request_ids. Existing own native load/event and tracking are reused, with no new network cadence, backend or financial/source writes. Audit, verification and release candidate: audits/H-HISTORY-NATIVE-PENDING-001.md and qa/evidence/history-native-pending.


## H-LOAN-AVAILABLE-CREDIT-001 — publicado; verificación final PASS

Requisito autorizado: reducir el disponible por la deuda del mismo fondo/perfil,
mostrarlo en tarjetas y sumar los disponibles en Inicio/Finanzas; agregar
exenciones individuales y global (apagado por defecto), sin cambiar los flujos.
Se preparó primero un punto de restauración privado del workspace, Git y funciones
remotas. El checkout de publicación conservó la versión vigente más reciente.

Backend instalado: reutiliza la publicación diaria/manual de Historial y su saldo
`max(0, K - paidThrough(A/B))`; reserva capital de solicitudes todavía no
representadas; valida cupo/cambios de publicación en cotización y alta transaccional.
Políticas se escriben con permisos de reglas financieras/frontera Finanzas y
bitácora. No modifica Google, tasas ni solicitudes existentes. Recovery conserva
historia y restaura exactamente el cotizador anterior.

Evidencia local: `docs/qa/evidence/loan-available-credit/sql.json` y auditoría
`docs/audits/H-LOAN-AVAILABLE-CREDIT-001.md`; proyección, SQL, seis carreras en
PostgreSQL nativo, UI, build y regresión global local completados con PASS.
Fixtures versionados sin PII permiten repetir las pruebas SQL. La revisión
independiente consta en la evidencia. Las comprobaciones finales focal y global
posteriores al despliegue terminaron con PASS.

La revisión automática rechazó inicialmente el envío al compilador cloud por
falta de autorización explícita de payload/destino. El propietario autorizó
después terminar, hacer commit, push y publicar el paquete revisado.

Migración `20261027000100` aplicada y registrada atómicamente; la comprobación
SQL productiva de sólo lectura confirmó definiciones, permisos, RLS, fuente de
Historial intacta, política global apagada y cero excepciones individuales.
Backend `financial-legacy` v65 activo con JWT y Pages `9d743d3` publicados,
con CI exitoso. La verificación final productiva focal y global terminó con PASS;
las evidencias y el cierre integral se registran en la auditoría de esta H.

### H-LOAN-AVAILABLE-CREDIT-001 — seguimiento y aceptación, 2026-10-27

Se guarda el cierre autorizado después de revisar cinco identidades, 22 préstamos
y 244 cuotas con aritmética decimal independiente; las pruebas SQL aisladas de
las funciones originales verificaron los límites de 16 fondos visibles. La
revisión focal de calendarios desde 2026 abarca 17 préstamos y 172 filas; no
excluye deudas anteriores que siguen vigentes. El propietario asigna la corrección
de diferencias de importes a la encargada del programa, sin ajustes automáticos.

Este seguimiento sólo agrega decisiones, auditoría y evidencia sanitizada. No
modifica código, cuotas, perfiles, solicitudes, switches, fórmulas ni autoridades.
Las pruebas con captura privada no equivalen a iniciar sesión o solicitar un
préstamo como esos usuarios, ni certifican a todos los afiliados. El detalle
personal permanece fuera de Git y del artefacto público. Véanse la auditoría de
la H y `qa/evidence/loan-available-credit/closure-20261027.json`.

## H-LOAN-HISTORICAL-FUND-RESOLUTION-COMPLETE-001

Program-first historical obligation resolution; canonical financing precedes exact versioned historical classification. No history/balance/schema changes. Exact cohort1038:974 unchanged,12 prior fixes preserved,40 additional fixes,12 documented pending decisions/data. Focal UI distinguishes no credit from historical mapping/data review and stops failed-result odometers. See audit and docs/qa/evidence/loan-historical-resolution. Production status is recorded by release evidence, not inferred from local tests.

Closure: backend66 and Pages2026102801 published; production12087 has2visible/positive/quotedfunds, with/withoutSW andrefreshPASS.2assisted sessionsclosed,0loan submissions/businesswrites. Seeproduction-verification.json. No further execution after evidence closure.

## H-LOAN-AMBIGUOUS-MANUAL-REVIEW-GUARD-001 ? published PASS

Added controlled pending-state protection for the twelve documented historical cases, with a private operational review register and Finance panel. No guessed mappings, historical edits, debt exclusions or balance changes. Focused PostgreSQL, Edge and Chrome checks PASS; the normal profile and 12087 retain exact prior projection outputs. No mass replay or global suite. Production receipt and final status: docs/audits/H-LOAN-AMBIGUOUS-MANUAL-REVIEW-GUARD-001.md.

Closure: runtime 5251e66 pushed; Pages 40645190974 success, frontend 2026102803, financial-legacy v67 ACTIVE. Final live normal/12087/ambiguous/Admin checks PASS; 12 pending registrations, zero resolutions, no balance/history changes. Immediate Admin subscription reload loop fixed and covered by a focal regression. Three final assisted sessions closed. No full cohort replay.

## H-ADMIN-INVERSIONISTAS-001 — 2026-10-29

New isolated Inversores module below Reportes JC. Existing Finanzas access, unchanged roles and
Admin modules. Additive Supabase private schema, manual/versioned movements, prospective rates,
contract renewals, private documents and payment calendar. Owner-authorized Excel migration retains
52 investment identities, 88 contract-period records, 35 nonconflicting active snapshots, 214 future
obligations, 274 source rows and 70 review items; zero inferred payments. Real helper tests in
ROLLBACK, focal PostgreSQL/browser/permissions/idempotency tests and authenticated candidate passed.
169 unrelated published bundle modules preserved. See audits/H-ADMIN-INVERSIONISTAS-001.md and
qa/evidence/investors. No existing financial data, protected repositories or Storage policies changed.

## H-FLUJO-EFECTIVO-CRITERIO-001 — 2026-10-30

Corrección exclusiva del Reporte Flujo de efectivo según decisión del propietario:
los importes oficiales se muestran sin exigir certificación documental adicional.
Las condiciones registradas respaldan los cálculos; datos realmente ausentes o
incompatibles conservan su explicación. Los subtotales conocidos son numéricos
en pantalla y Excel. Se distinguen importes registrados, calculados y programados.

Cinco lectores/derivaciones del reporte, dos componentes propios y dos RPC de
consulta ajustados; el motor original, 173 módulos publicados, permisos y fuentes
financieras permanecen intactos. Las migraciones 004/005/006 y sus recoveries sólo
afectan consultas. La 006 resuelve el límite de consulta con resultados equivalentes,
sin aumentar límites globales. Backend reports-jc v8 verificado. Candidato real:
103 conceptos, 12 meses, 1,236 celdas y 69,369 detalles Excel coinciden con la API.
Pruebas focalizadas PASS, cero escrituras financieras; motor automático sin activar.
La evidencia de publicación y comprobación final se registra en
docs/qa/evidence/cash-flow-criteria. No se ejecutaron suites globales.


## H-CASH-FLOW-SOURCE-PARITY-001 — 2026-11-02

Owner-authorized report correction after the read-only parity audit. Preserve registered future Google B, requested Inversores/Ahorro order and Caja resource label. Screen and Excel share the same response; export original authorized source projections and derived traceability. Savings RPC extension preserves all original results and permissions, with tested recovery. No financial row or Google writes. Candidate real download: 1,236 cells, 9,999 quotas, all five numeric bases checked; 174 compiled modules preserved. See docs/audits/H-CASH-FLOW-SOURCE-PARITY-001.md and docs/qa/evidence/cash-flow-source-parity/. Frontend production verification follows the frozen release.

Production closure H-CASH-FLOW-SOURCE-PARITY-001: PASS on sutiapp.com; real Excel download and all 1,236 matrix cells, 9,999 original quotas and five numeric source bases verified. Pages and membership CI passed. No financial writes. Evidence: docs/qa/evidence/cash-flow-source-parity/browser-live-production.json.


## H-CASH-FLOW-EXCEL-CLEAN-001 ? 2026-11-02

Owner requests empty cells instead of unavailable/not-applicable labels and no Excel cell notes. Exporter-only change: remove comments/VML/relationships; preserve real zeros, numeric matrix and all six source/calculation sheets exactly. Focused tests, real isolated download, independent XLSX load and public build PASS. Backend, Google and financial records unchanged. See docs/audits/H-CASH-FLOW-EXCEL-CLEAN-001.md; production verification follows publication.

H-CASH-FLOW-EXCEL-CLEAN-001 publication: requested blank cells and removal of Excel comments published as e687bd0. Build, focused tests and numeric/source-sheet equivalence PASS. Final production verification BLOCKED: two CASH_FLOW HTTP 546 responses; read-only server logs confirm CPUTime shutdowns. Backend v12 unchanged, no financial writes. See docs/audits/H-CASH-FLOW-EXCEL-CLEAN-001.md and docs/qa/evidence/cash-flow-excel-clean/publication.json.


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


## H-REQUEST-PUSH-UX-FIX — 2026-11-10

PASS local, sin despliegue. Retirada únicamente la invitación automática de Inicio; comprobación existente conservada sin DOM y gestión dentro de la campanita. Estado activo discreto, disabled explícito, ayuda de permisos según plataforma y causas de reparación sin logs sensibles. Sin cambios a Auth/logout, SQL/RLS, Edge, historial, finanzas o Google. Bundle focal 2026111002; otros módulos y lógica SW idénticos. Cuatro verificaciones aisladas PASS en primera ejecución: interfaz (cabecera y=0, altura=251 antes/después, cero banners), persistencia, recuperación y aislamiento de cuentas/logout. Ningún envío ni cambio productivo. Revisión independiente APPROVED. RLS live y dispositivos físicos no recertificados. Informe: [H-REQUEST-PUSH-UX-FIX](audits/H-REQUEST-PUSH-UX-FIX.md). Evidencia: `docs/qa/evidence/request-push-ux-fix/`.


Publicación autorizada y completada: commit 0801bc84bb2fa8330fc99d88e176e51f528ecf19, main; GitHub Pages run 42880069168 SUCCESS. sutiapp.com sirve versión 2026111003; HTML/bundle/SW coinciden con el paquete aislado. Sin cambios ajenos, sin repetir pruebas funcionales ni enviar notificaciones reales. Evidencia: docs/qa/evidence/request-push-ux-fix/deployment.json.

## H-HISTORIAL-ARCHIVE-REMOVAL-001 — 2026-11-10 — candidato de publicación

Por instrucción del propietario se retira toda la sección Solicitudes archivadas de Mi Historial. Una línea de montaje y su fragmento compilado; cachebuster 2026111004. Documentos históricos, permisos y Administración intactos. Candidato aislado de main 4afa771; build Pages y UI focal con contrato vigente PASS en móvil/escritorio. Publicación y hashes HTTP se verificarán después del despliegue. [Auditoría](audits/H-HISTORIAL-ARCHIVE-REMOVAL-001.md).


## H-DOCUMENT-FLOW-SURGICAL - 2026-11-10 - published

Isolated branch from verified main f6cfae3. Preserve same-session uploads, TUS recovery and confirmed document/photo receipts; distinguish failed reads from empty files; keep safe loan error codes and preview expiration after URL issuance. No SQL, RLS, financial rules, Google, visual redesign or real user data changes. Combined focal regression, synthetic real SQL writer and official global production-baseline/local-candidate checks PASS. WebKit native PDF on Windows remains a stated environment limitation. Separate reversible commits and evidence: [report](qa/H-DOCUMENT-FLOW-SURGICAL-20261110.md). PR12 merged as 53eaca7; CI and Pages approved. Public artifact hashes, financial-legacy v77 exact readback and post-deployment global regression PASS. No production uploads/loans performed; Safari physical PDF remains unvalidated.

## H-LOAN-IMPERSONATION-CONTEXT-20261110 - applied, production readback verified

Reproduced the production COMPLETE/42501 rejection in the bank loan writer's attribution trigger: `is_active_admin()` intersects actor and attended-account admin privileges. A normal affiliate therefore invalidated an otherwise permitted assistance session. Replace only that expression with the real actor's existing `admin_actor_can_impersonate() IS NOT TRUE` guard; preserve target equality, attribution, global helpers and financial/document integrity checks. SQL matrix 16/16, protected access contract and exact recovery PASS. PR14 merged e6d6b55 with successful CI/Pages; PR15 records the initial automatic-review block. After the owner's subsequent explicit production instruction, renewed gates passed and migration 20261111000100 was applied 2026-11-11 03:26:21Z against main e79bfd1. Postcommit readback and independent review APPROVED: exact body installed, metadata/bindings preserved, seven same-transaction business fingerprints unchanged. No real requests, document/Storage changes or designated preproduction deployment. Production end-to-end user confirmation remains unobserved. [Audit and evidence](audits/H-LOAN-IMPERSONATION-CONTEXT-20261110.md).


## H-EMPLOYEE-NUMBER-CORRECTION-001 ? 2026-11-11 ? local candidate only

Authorized employee-number correction policy: only current assignments, including archived affiliates, reserve a number. Preserve UUID identities and existing history; no new user audit requirement, number generation, financial/Google/SICOF edits or real account creation. Four guarded SQL body replacements plus exact recovery; focal create validation/messages and derived bundle/cachebusters. Local PostgreSQL/Storage: two baseline reproductions and 24 post-change checks PASS; browser 33/33 PASS; build 177 chunks with 176 unchanged. Three inherited regressions reproduce on baseline; global acceptance/publication remains BLOCKED. Read-only real 14262 metadata and its five document references unchanged. No production migration, commit, push or deployment. [Scope, evidence and recovery](audits/H-EMPLOYEE-NUMBER-CORRECTION-001.md).


## H-EMPLOYEE-NUMBER-CORRECTION-001 - published and applied, 2026-11-11

PR17 merged as ac0fc3e; CI and Pages approved. Initial SQL approval review rejected the application before execution. The owner then explicitly authorized migration 20261111000200 without additional preproduction. Applied at16:40:31Z and verified readonly at16:40:47Z: four exact bodies, preserved security metadata/bindings, nine business tables unchanged. No affiliate creation or document/Storage mutation; 14262 retains five document references. Published artifacts match; anonymous login smoke passes390/1440. Three inherited failures remain documented. Recovery tested locally, original backup retained locally. [Publication receipt](qa/evidence/employee-number-correction/publication-result.json).


## 2026-11-12 — H-FINANCE-DOCUMENT-REVIEW-001 — candidato local

Implementados enriquecimiento del listado de Finanzas, cuota contractual/nóminas/extras, resultado documental, motivo editable en el formulario existente y corrección de adjuntos observados desde seguimiento. Preparados motor determinista, adaptador OpenAI desactivado, cola/leases/huellas, migraciones y recuperación, sustitución verificada y purga sin archivo de imágenes. No se cambian fórmulas ni writers de Google; rechazo conserva writer de workflow y aprobación humana no depende de OCR.

Evidencia aislada y resultado detallado en [auditoría](audits/H-FINANCE-DOCUMENT-REVIEW-001.md). No hay instalación, llamadas OpenAI, escritura financiera real ni publicación. Pruebas con credenciales, Storage real y regresión global de imágenes quedan pendientes antes de activar. El workspace contenía cambios previos extensos: diferencias de esta H se contrastan con baseline exacto local, no con HEAD.


## H-CASH-FLOW-FIXES-20261113
Correcciones focales de flujo de efectivo; fuentes financieras preservadas. Auditoria y evidencia: docs/audits/H-CASH-FLOW-FIXES-20261113.md. Publicacion autorizada por el propietario el 13-nov-2026; paquete aislado sobre 3bad1875f970f58e622af672d6daa487f208065f.


## 2026-11-17 — H-DOCUMENT-CARDS-REDESIGN-001 — publicación autorizada por el propietario (17-nov-2026)

Rediseño visual aprobado por el propietario (incluye límite real de 100 MB, Retirar visible y rechazados sin Ver) del paso Documentos compartido (`UnifiedDocumentPhase`/`DocumentRequirementList` variante `tiles`): Suti Préstamo, Solicitud de membresía, Renta Car y Pago de producto de programa. Tarjeta por fila con miniatura, un solo estado, observación de revisión o del sistema dentro de la tarjeta y acciones Ver/Reemplazar fuera de la imagen; la hoja Reemplazar ofrece Tomar foto, Elegir de la galería y Subir PDF según los tipos aceptados del documento (límite mostrado desde `max_file_size_bytes`). Sin cambios en repositorios, RPC, reglas, requisitos ni habilitación de Continuar; se retiran sólo los estilos de Membresía y Renta Car que encimaban elementos sobre la imagen y se agregan los iconos `sun`, `scan` y `archive`. Bundle regenerado (sólo cambian `icons.jsx`, `screens-documentos.jsx`, `renta-car.jsx` y `screens-membership-application.jsx`), caché 2026111701. Pruebas focales verdes; fallos heredados idénticos en baseline `origin/main`. Evidencia visual sintética: [capturas y medición](qa/evidence/document-cards-redesign-20261117/result.json).

Publicado: commit `0d1cb49` en `main`, Pages run 44243792172 `success` (2026-11-18T05:22:50Z), incluidas las verificaciones de Auth y solicitudes críticas en producción. https://sutiapp.com sirve `bundle.js?v=2026111701` y caché `sutiapp-v2026111701` con el componente nuevo; smoke anónimo 390/1440 sin errores de página. No se ejecutó la regresión global de imágenes en vivo: la H no modifica repositorios, viewer, Storage, `sw.js` lógico ni autenticación (sólo `GENERATED_ARTIFACT` y cachebusters). Sin pruebas con sesión real de afiliado ni dispositivo físico.

## 2026-11-23 — H-REQUEST-DATE-SONORA-001 — Fecha solicitud en hora de Sonora

Auditoría: J («Fecha solicitud») tomaba el día UTC de `created_at`; 45 préstamos traspasados quedaron con
el día siguiente (creados ≥17:00 en Sonora) y el 2981 tenía año 2029. Apps Script `financial-handoff` publicado
como v31 sobre la v30 respaldada; pruebas GAS focales PASS (nuevo `test-request-register-sonora-date.js`,
formato, puente y eliminación). Sin cambios en Supabase, frontend, LoanTransfer ni fórmulas. ADR-118, INV-258.


## 2026-11-25 - H-FINANCE-HISTORY-ACCORDION-001

Owner authorized compact, initially collapsed historical review panel, commit/push/publication. Changed only HistoricalReviewQueue presentation and generated bundle/cachebuster. Existing child details, data authority, evidence, states and adjacent modules preserved. Chromium focal test PASS (390/1280, keyboard, retained child state, no extra reads); Pages build PASS; 178 unrelated bundle chunks unchanged. No backend/business writes. Audit and sanitized evidence: docs/audits/H-FINANCE-HISTORY-ACCORDION-001.md and docs/qa/evidence/finance-history-accordion/. Live publication verification to follow.


H-FINANCE-HISTORY-ACCORDION-001 publication update: feature 772c2a7 pushed and focal UI/build PASS. GitHub Pages attempts failed; a scoped diagnostic REST deployment reached the official Pages endpoint but received HTTP 500. Original deployment workflow restored exactly. Production hash check still sees previous bundle 2026112501. Overall task BLOCKED on publication; no financial writes or unrelated workspace publication. See audit for recovery attempt and reviewer verdict.


H-FINANCE-HISTORY-ACCORDION-001 CLOSED PASS: owner-requested publication retry succeeded, Actions 45651565486 attempt 2. Live https://sutiapp.com/ serves bundle 2026112502 with exact expected SHA. Real admin accordion verified at 390/1280 with/without service worker: 12 cases, closed by default, keyboard, nested state retention, refresh and zero page errors. No financial writes. Prior publication block resolved; architect review APPROVED. Evidence: docs/qa/evidence/finance-history-accordion/deployment.json and production.json.


## H-AFFILIATE-SENIORITY-001 — directorio por antigüedad

El propietario confirmó el código SUTISSSTESON. La única autoridad es public.affiliates: financial_union_code, affiliate_status_raw, financial_employee_category_code, unit_raw y employment_entry_date_raw, con id UUID y numero_control TEXT intactos. El lector get_affiliate_seniority aplica los filtros antes de agregación/paginación y expone sólo identidad pertinente, unidad, ciudad, ingreso y antigüedad derivada. Sin tablas nuevas, escrituras de afiliados, finanzas, Google, caché persistente ni fallback. Se normalizan mayúsculas y espacios exteriores; unit_raw también contiene tabuladores exteriores reales. Fechas incompletas/ausentes/futuras no reciben antigüedad y van al final del módulo. Fecha de cálculo America/Hermosillo.

RPC de lectura autenticada con contexto efectivo o permiso affiliates.read; RLS y permisos existentes preservados. Migraciones aditivas 20261125000100 y 20261125000200 instaladas, con recuperación sin pérdida de datos. Evidencia, estado de publicación y limitaciones: [auditoría](audits/H-AFFILIATE-SENIORITY-001.md).


H-AFFILIATE-SENIORITY-001 cierre: PASS, v2026112503, deploy d535e60baeb0f3d5491bb94bce02ff346720479f. Local y Pages, datos reales y regresion global PASS. 308 afiliados / 41 grupos. Fuente affiliates, SUTISSSTESON. Evidencia: docs/qa/evidence/seniority/deployment.json y review.json. Sin cambios de datos ni legacy.

H-CASH-FLOW-APPROVALS-20261125: conteo y capital colocado del flujo de efectivo desde HISTORIAL DE PRESTAMOS (E, H, J). 0 diferencias contra la hoja 2025-2026 con datos reales; pruebas focales PASS. Publicación pendiente: Edge reports-jc (token de gestión 401) y luego frontend v2026112504. Evidencia: docs/audits/H-CASH-FLOW-APPROVALS-20261125.md.

H-SENIORITY-SEARCH-20261126: a petición del propietario, «Agremiados por antigüedad» (1) pierde el botón de descarga CSV del encabezado; un espacio invisible del ancho del botón de regreso (44 px, 48 px con la capa de tamaño de texto) mantiene el título centrado; y (2) gana un buscador que filtra SOLO por módulo de trabajo (incluida el área antes de «/»), nunca por nombre de persona. Ignora acentos, mayúsculas y puntuación; cada palabra escrita debe aparecer. Al buscar, la pantalla lee las páginas restantes del mismo RPC get_affiliate_seniority (100 por llamada, solo lectura); el contador muestra «N módulos · M agremiados» y sin coincidencias «No hay módulos con ese nombre.». Sin cambios en datos, RPC, permisos ni SeniorityModel (csv queda sin consumidor en la UI). Prueba aislada y navegador con backend real PASS (309 agremiados, 25 módulos, 0 errores de página, 0 escrituras). v2026112602.


## H-ADMIN-MODAL-BACKDROP-001

Formularios administrativos protegidos contra backdrop. Consultas, Guardar/Cancelar/X, diseño, validaciones, permisos y negocio conservados. Release aislado: 13 módulos y 169 chunks preservados. Build, paquete, 70 casos y global local HTTPS PASS. Publicación autorizada. Sin cambios de datos, SQL, Auth/RLS/Storage ni Google. [Reporte](audits/H-ADMIN-MODAL-BACKDROP-001.md).


### H-ADMIN-MODAL-BACKDROP-001 — publicación verificada

PASS. Commit 81e1c3f1363af66560b3a7594bee1f26e837b0ce desplegado mediante Pages run 46686660345. Versión 2026112702, hash exacto validado en producción. Global local/Pages PASS, 70 casos aislados y 6 comprobaciones reales mouse/touch PASS. Sin mutaciones de negocio. [Reporte final](audits/H-ADMIN-MODAL-BACKDROP-001.md).
