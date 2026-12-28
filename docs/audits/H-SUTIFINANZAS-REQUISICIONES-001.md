# H-SUTIFINANZAS-REQUISICIONES-001 — Requisiciones de SUTIFINANZAS dentro de SutiApp

Fecha: 2026-12-27 · Rama: `sutifinanzas` (desde origin/main 4db56f7) · Estado: **PUBLICADO** (v2026122701,
commit f48f346) **con el módulo APAGADO; función desplegada (v1)** (ver «Publicación»).

> El repositorio es público: este documento y la evidencia guardan conteos y comprobaciones, nunca
> correos, nombres, firmas, teléfonos ni importes reales. Las personas se nombran por su papel.

## Orden del propietario (2026-12-27)

Construir el módulo de requisiciones que sustituye la app de Glide (que se deja de pagar), «de forma
quirúrgica», con estas reglas:

- Registrar las 3 pantallas del Admin (Usuarios, Permisos, Notificaciones) debajo de SUTIFINANZAS.
- Folio propio `REQ-AAAA-N`: el 1 de enero el contador vuelve a 1; `REQ-2026-745` y `REQ-2027-745`
  nunca chocan porque el año es parte del folio. Una requisición duplicada recibe el siguiente número.
- No agregar columnas a «Gasto por secretaría» ni a «Requisición». Los informes por secretaría salen
  de la secretaría del gasto (H/I de «Requisición»); los de «quién captura», de la secretaría de quien
  captura (H de «Gasto por secretaría»).
- Paso 1: quien tenga el permiso ve «¿Para qué secretaría es?»; los demás, su secretaría fija.
- Autoriza una sola persona (dada de alta por correo en Permisos, ampliable). La revisión de
  comprobantes también se da de alta por correo.
- Cambiar o quitar un concepto ya autorizado lo decide cualquiera de las dos personas con ese permiso;
  ambas reciben aviso y el aviso abre ese concepto.
- La carga histórica (años anteriores y 2026, con los 771 conceptos aprobados con comprobante como
  aceptados) queda para después, cuando el sistema funcione y el propietario entregue las URL.

### Segunda orden (2026-12-27): Secretarías y Claves presupuestales

- Dos pantallas más en Admin › SUTIFINANZAS: **Secretarías** («Clave Secretarias») y **Claves
  presupuestales** («Claves Presupuestales»). Valores iniciales: los de esas hojas (31 y 38, idénticos
  a la hoja al 2026-12-27). De ahí se toman los valores del paso 1, Usuarios, Finanzas e informes.
- Quien tiene el permiso «Administra SUTIFINANZAS» agrega, edita y elimina. **Eliminar es eliminar**
  (sin reglas añadidas); sin historial para estas acciones.
- Clave, nombre o correo repetidos **no se bloquean**: se guardan y una nota visible lo señala para que
  el administrador lo corrija a mano (filas marcadas «Clave repetida» / «Nombre repetido»; en Usuarios
  y Permisos, un correo o permiso ya dado de alta no cambia nada y lo avisa).
- El correo de cada persona es el de la cuenta con la que entra a SutiApp.
- El libro se actualiza con cada cambio hecho desde SutiApp: los cambios de las dos listas van a sus
  hojas (misma clave y nombre) cuando el propietario encienda la copia.
- Registrar las 5 pantallas en la misma excepción (un solo reemplazo de `module_visible`).

## AUDIT / AUTHORITY

- **Fuente única: Supabase** (`sutifinanzas_private`, 22 tablas con RLS forzada, sin acceso directo del
  navegador). El libro recibe una **copia** que nunca toca filas de Glide; la copia queda **apagada**.
- Archivos en el bucket privado nuevo `sutifinanzas-requisiciones` (20 MB; PDF, imagen, XML); subida y
  lectura sólo con URL firmada emitida por la función de servidor después de que la base autoriza.
- Avisos: el sistema de avisos existente (suscripciones de `request_push_subscriptions`, claves VAPID
  y clave del trabajador ya configuradas); el trabajador nuevo corre cada minuto y no toca la cola de
  avisos existente.
- Acceso: sólo afiliados activos dados de alta en Usuarios. Todo detrás de un interruptor **apagado**:
  apagado, sólo quien administra ve la tarjeta y los folios son `PRUEBA-AAAA-N`.
- Única modificación de algo existente en Supabase: el reemplazo de
  `admin_support_private.module_visible` para las 5 pantallas, con guardas de huella (md5 de la
  definición y de la restricción) y tabla de recuperación con la definición anterior exacta.

## CAMBIOS

- Migración `20261227000100_sutifinanzas_requisiciones.sql` (módulo) y
  `20261227000200_sutifinanzas_admin_screens.sql` (5 pantallas del Admin, orden 102–106; generada con
  `scripts/register-admin-screen.js` y verificada byte por byte contra su salida).
  Recuperación: `supabase/recovery/20261227000100_…` (apaga el módulo y la copia, revoca los puntos de
  entrada, quita el cron; **conserva todas las filas**) y `supabase/recovery/20261227000200_…`
  (restaura la definición anterior exacta de `module_visible` y quita las 5 secciones).
- Función de servidor nueva `sutifinanzas-requisiciones` (`index.ts` + `sheet.mjs`; desplegar con
  `--no-verify-jwt`; la sesión se valida dentro). Secretos: reutiliza `REQUEST_PUSH_VAPID_*`,
  `REQUEST_PUSH_WORKER_KEY` y `ALLOWED_APP_ORIGINS`; la copia al libro usará
  `SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON` cuando el propietario la habilite.
- Frontend nuevo: `app/sutifinanzas-requisiciones-repository.js`,
  `app/screens-sutifinanzas-requisiciones.jsx`, `app/sutifinanzas-requisiciones-admin.jsx`.
- Puntos de conexión: `app/screens-admin.jsx` (5 módulos, permiso de menú, grupo SUTIFINANZAS y el
  selector de vista), `app/screens-home-r2.jsx` (tarjeta en Inicio antes de Votaciones),
  `scripts/build-bundle.js` (3 archivos en el orden del bundle), `sw.js` (aviso `kind:'sutifinanzas'`
  abre `#/sutifinanzas?req=…&concept=…`). Versión 2026122701 en los 4 lugares.

## Secretarías y Claves presupuestales (cómo quedó)

- Cada fila guarda su **clave** (número de la hoja) y su **nombre**; ambos se pueden editar y repetir.
  El número interno de la fila no se muestra.
- Cada requisición guarda la clave y el nombre de su secretaría, de la secretaría de quien captura y de
  su partida **tal como se capturaron** (al guardar, corregir, enviar o duplicar). Editar o eliminar
  después una secretaría o partida no cambia lo ya pedido; un borrador debe elegir otra si la suya ya
  no existe. Una persona cuya secretaría se eliminó queda «Sin secretaría» en Usuarios.
- La copia al libro escribe la **clave** (no el número interno) en las columnas de clave.
- Cola de la copia: se llena siempre (requisiciones y cambios de las listas) y sólo se escribe cuando el
  propietario la encienda; los cambios de las listas se aplican uno a la vez y en orden. Agregar añade
  una fila al final; editar cambia clave y nombre de la fila con la clave y nombre anteriores; eliminar
  borra esa fila. Las fórmulas de los informes del libro leen «Gasto por secretaría» y
  «Presupuesto Autorizado 2026», no estas dos hojas (revisado en solo lectura).
- Se corrigió además que el trabajador sólo despertaba cuando había avisos por enviar: ahora también
  despierta si la copia está encendida y hay cambios pendientes.

## Correcciones encontradas en la QA visual local (antes de cerrar)

- El servidor ignoraba «Guardar mi firma para las siguientes» al **enviar** (sí la guardaba al
  autorizar). Corregido en la migración; la prueba de base lo cubre.
- «Comprobantes por revisar» mostraba el comprobante de un **gasto agregado aún sin autorizar** (y al
  abrirlo no aparecía). Ahora Finanzas sólo lista, cuenta y revisa comprobantes de conceptos
  autorizados (`SF_RECEIPT_NOT_READY` si se intenta antes) y recibe el aviso «comprobante subido»
  cuando quien autoriza aprueba ese gasto. El solicitante sigue viendo su gasto agregado con
  «Espera que se autorice».
- Borrar una requisición desde su detalle hacía caer la pantalla (la acción devuelve un resumen, no el
  detalle completo). Ahora recarga el detalle.
- Al abrir «Pedir un gasto» antes de que llegara el inicio del módulo, el selector «¿Para qué
  secretaría es?» mostraba la primera secretaría en lugar de la propia.
- Detalles: monto aprobado visible cuando no se aprobó todo; el aviso «Toda la requisición» usa el
  mismo monto que el servidor (sin conceptos rechazados ni quitados); la petición de cambio ya no se
  repite en la vista del solicitante; tabla de Usuarios legible en celular y confirmación de «Quitar»
  como ventana flotante.

## VERIFY (local, sin producción)

- `scripts/test-sutifinanzas-requisiciones.js` (PGlite con el entorno capturado de producción en solo
  lectura): **24/24 PASS** (incluye Secretarías y Claves presupuestales, la cola de la copia y Tomar
  control con su recuperación).
- `scripts/test-sutifinanzas-requisiciones-edge.mjs` (sin red): **9/9 PASS** (incluye la copia de las
  dos listas a sus hojas: agregar, editar, eliminar, reintento sin duplicar).
- Contrato de pantallas (`scripts/screen-permission-contract.js`): sólo marca las 5 pantallas nuevas
  como «falta registro» porque la foto de producción es anterior a la migración; simulando la foto
  con la migración aplicada (definición real resultante de `module_visible` y las 5 secciones):
  **0 errores**. Como `build-pages-site.js` corre este contrato, la publicación **falla** hasta
  refrescar la foto después de aplicar la migración (`scripts/audit-screen-permission-coverage.js`,
  sólo lectura, mismo procedimiento que publicaciones anteriores). `test-pages-deployment.js` falla hoy
  por esa misma razón.
- QA visual en Chrome con un banco local (PGlite + migraciones + personas sintéticas + capa de
  Supabase simulada): asistente de 3 pasos con cotización y firma, autorización por concepto y
  completa, comentario, pedir información y respuesta, conversación, comprobante, devolver,
  clasificar, aviso con vista previa, pedir cambio de algo autorizado y su decisión desde el enlace
  del aviso, gasto agregado, duplicar (siguiente folio), borrar y recuperar, autoaprobación registrada
  en el historial, las 5 pantallas del Admin en PC y celular, letra grande; en Secretarías y Claves
  presupuestales: clave sugerida, clave y nombre repetidos marcados, editar, eliminar con ventana; correo
  y permiso repetidos avisados. 0 errores de consola.
- Bundle regenerado (`scripts/build-bundle.js`): `node --check` OK; comparado por secciones contra el
  bundle anterior sólo cambian los 3 archivos nuevos, `screens-admin.jsx` y `screens-home-r2.jsx`.
- Registro de arquitectura regenerado: `generate-architecture-registry.py check` = **FRESH**.
- `scripts/test-global-image-regression-production-live.js` (obligatoria por tocar `sw.js`) prueba el
  sitio publicado: se corre después de publicar.

## Publicación (2026-12-27, autorizada por el propietario: «sí, aplica las migraciones y publica»)

Con `scripts/release-sutifinanzas-requisiciones.js` (evidencia en
`docs/qa/evidence/sutifinanzas-requisiciones-20261227/release.json`, sólo conteos y hashes):

- **preflight** PASS: nada instalado, versiones libres, `module_visible` y la regla de permisos en la
  base que protege la migración de pantallas; avisos, cron, pg_net y secretos de la bóveda presentes.
- **Contrato de pantallas con foto fresca**: tal cual, 10 errores esperados (las 5 pantallas sin
  registrar); con las dos migraciones en una transacción revertida, 0 errores.
- **rehearsal** PASS (revertida): ninguna fila existente cambió; sólo 5 secciones, 1 bucket privado y
  1 tarea programada nuevos; 31 secretarías y 38 claves; apagado; rechaza sin sesión, a quien no es
  miembro (sin tarjeta) y a quien no es administrador.
- **db-apply** PASS: ambas migraciones y sus filas de `schema_migrations` en una sola transacción;
  ninguna fila existente cambió. **db-verify** PASS.
- **grants** PASS con el script local fuera del repositorio: 3 personas y 13 permisos (los decididos
  por el propietario); nadie con secretaría ni «Pide gastos» todavía. Comprobado desde cada cuenta: las
  dos personas con «administrar» ven la tarjeta (apagado) y las 5 pantallas; quien autoriza no ve nada
  mientras el módulo esté apagado, como se diseñó.
- Foto de pantallas de producción refrescada (`audit-screen-permission-coverage.js`): contrato PASS;
  `build-pages-site.js` y `test-pages-deployment.js` PASS; las dos comprobaciones de compatibilidad que
  corre Pages PASS.
- **Función `sutifinanzas-requisiciones`**: al publicar no se pudo desplegar (la credencial de la API de
  Supabase estaba vencida y la sesión de la línea de comandos era de otra cuenta). El propietario creó
  una credencial nueva y se desplegó con `edge-deploy`: **v1**, `verify_jwt` false (cada ruta valida a
  su llamante), con los secretos que ya existían en el proyecto. `edge-verify` PASS: sin sesión, 401
  propio; CORS acepta sutiapp.com y rechaza otro origen (403); el trabajador con clave falsa, 401; una
  sesión falsa, 401. Llamada completa con la cuenta de prueba (es una de las tres personas del alta
  inicial): la base respondió `SF_NOT_FOUND` para una requisición inexistente, sin escribir nada.
- **Publicado**: commit `f48f346` en main; Pages run 52194648288 PASS (incluye las dos comprobaciones
  de compatibilidad y la del despliegue); sutiapp.com sirve v2026122701 (página, `sw.js` y caché) con el
  bundle idéntico al commit (SHA-256 `9d42c91477b9f1ef…`).
- **Regresión de imágenes en vivo** (`test-global-image-regression-production-live.js`, obligatoria por
  tocar `sw.js`) PASS contra el sitio publicado: bundle verificado, caché `sutiapp-v2026122701`, 0 errores
  del navegador, 0 cambios en datos de producción.
- Vuelta atrás: revertir el frontend a v2026121702 subiendo la versión, y después
  `release-sutifinanzas-requisiciones.js db-recovery --confirm-recovery` (pantallas primero, luego módulo).
  La función se retira desde el panel de Supabase o con la API (no guarda datos propios).

## Tomar control (tercera orden, 2026-12-27) — APLICADO

Orden del propietario: «quiero que al tomar el control se pueda ver, y se pueda firmar y autorizar eso me
permitirá a mi hacer pruebas con sus cuentas … así mismo ver las pantallas a las q tiene acceso, usuarios,
permisos. notificaciones, etc!! no me bloquees nada, debo de poder verlo tal cuál»; y después «sí,
aplícalo en producción cuando termine».

Antes, con Tomar control el módulo no mostraba nada (decisión del constructor, no del propietario). La
migración `20261227000300_sutifinanzas_tomar_control` (con su recuperación) sólo reemplaza tres funciones
propias del módulo y agrega `real_member()`; no toca nada de SutiApp ni el contrato de impersonación
(INV-189: se consume, no se modifica):

- Con una sesión válida de Tomar control, quien opera es la persona atendida: su tarjeta, sus
  requisiciones; captura, firma y autoriza como ella (identidad efectiva de SutiApp,
  `get_effective_affiliate_id`).
- Admin: se ve lo que ambos pueden ver (regla vigente H-ADMIN-ASSISTED-CONTEXT-003) y se actúa con los
  permisos de SUTIFINANZAS de la persona atendida.
- Historial: cada evento ya guarda la persona atendida y la cuenta real (`actor_auth_user_id`); la
  sesión y su motivo quedan en `impersonation_sessions` (INV-089).
- Con el módulo apagado, quien opera con «administrar» también ve la tarjeta de la persona atendida,
  para poder probar antes de encenderlo.
- Sin Tomar control nada cambia.
- Firma: si al firmar como otra persona se deja marcada «guardar mi firma», ese dibujo queda como su
  firma guardada hasta que ella firme de nuevo y la guarde.

Evidencia (`release.json`, sólo booleanos y conteos): prueba de base 24/24 y de función 9/9;
`tc-rehearsal` PASS en producción dentro de una transacción revertida (sesión temporal desde la cuenta
del operador: atendiendo a quien administra, su tarjeta, sus permisos y las 5 pantallas; atendiendo a
quien autoriza, su tarjeta y 0 pantallas; sin sesión, el operador vuelve a ser él; el módulo sigue
apagado). La sesión real abierta del operador sólo se apartó dentro de la transacción revertida y siguió
abierta. `tc-apply` PASS (registrada en `schema_migrations`; ninguna fila existente cambió) y
`tc-verify` PASS; ninguna sesión temporal persistió. Sin cambio de frontend: no requiere publicar.
Vuelta atrás: `release-sutifinanzas-requisiciones.js tc-recovery --confirm-recovery`.

## Búsqueda de partida y «Nombre del proyecto» (cuarta orden, 2026-12-27) — APLICADO

Órdenes del propietario: en el paso 1, «"Nombre de la requisición" Cambialo por "Nombre del proyecto"»
(así se llamaba en Glide: NOMBRE DEL PROYECTO); y, porque «Hojas blancas» no encontraba partida, «sí,
construye lo del historial y publícalo todo junto A + B + D».

Antes la búsqueda sólo comparaba con el nombre y la clave de la partida, aunque el texto dice «Escribe qué
vas a comprar y te decimos cuál es» (se copió del diseño sin construir lo que promete). Ahora:

- A. Historial de Glide: los conceptos de la hoja «Gasto por secretaría» del libro «Finanzas» (columnas
  Concepto y Clave presupuestal; el libro sólo se leyó) se cargaron en `sutifinanzas_private.item_hints`
  como texto comparable → partida, con cuántas veces se pidió así. Las filas sin clave (con nombres de
  partida antiguos) no se cargaron. El extracto vive fuera del repositorio (datos reales).
- B. Lo aprobado en SutiApp: cada concepto aprobado de una requisición real (no de prueba) suma, en vivo.
- D. Sin resultados: «No encontramos «…». Toca una partida de la lista para elegirla.» con todas las
  partidas; con resultados, «Ver todas las partidas» (como en el diseño).
- La comparación ignora acentos, mayúsculas, palabras vacías y la «s» final («Hojas» = «hoja»). Primero
  van las partidas que se llaman así; después, las que sugiere el historial, de la más usada a la menos.
- El navegador sólo recibe números de partida ordenados (`public.sutifinanzas_find_items`), nunca los
  textos de los conceptos de otras personas.
- Corrección menor: la tarjeta de la partida elegida mostraba el número interno como «Clave
  presupuestal»; ahora muestra la clave (hoy coinciden en las 38).

Migración `20261227000400_sutifinanzas_busqueda_partidas` (con su recuperación): sólo crea objetos nuevos.
Evidencia (`release.json`, sólo conteos y booleanos): prueba de base 27/27; `hints-rehearsal` PASS en
una transacción revertida (1,465 conceptos con clave → 1,096 combinaciones en 37 de 38 partidas; «hojas
blancas» sugiere Papelería y «sillas» Mobiliario; el módulo sigue apagado); `hints-apply` PASS
(registrada; ninguna fila existente cambió) y `hints-verify` PASS. QA visual local con datos sintéticos:
búsqueda, sin resultado, «Ver todas las partidas» y el asistente completo, sin errores. Frontend en la
versión v2026122702.
Vuelta atrás: `release-sutifinanzas-requisiciones.js hints-recovery --confirm-recovery` (borra el
historial cargado; la búsqueda vuelve a ser sólo por nombre) y publicar la versión anterior del frontend.

## Borrado en el libro, columna «ID» y encendido (quinta orden, 2026-12-27) — APLICADO

Órdenes del propietario: «cuando se elimina una requisición, se debe eliminar solo la fila … no se tocan
las columnas»; «la columna que dice patroci, alguien se equivocó pero realmente es "ID", pero si es esa
columna la de relaciones. SI hazlo y aplicalo en producción. Al terminar activa ya que se puedan
registrar y visualizar las nuevas requisiciones. Encárgate de ya conectar todo esto al libro de google
sheets para que puedan generar los reportes». Antes, el propietario dio permiso de edición del libro a la
cuenta de servicio de los reportes (la misma conexión con la que SutiApp ya lee el libro).

Cómo queda la relación (igual que en Glide):

- «Requisición»: una fila por requisición; la columna A «ID» (antes «PATROCI») lleva el id de la requisición.
- «Gasto por secretaría»: una fila por producto; «🔒 Row ID Requisición» lleva ese mismo id e «ID
  Producto» el id del producto. Los informes impresos leen esta hoja, como antes.

Cambios:

- La copia ubica la columna «ID» y, si no la encuentra, «PATROCI» (su nombre anterior).
- Eliminar una requisición enviada borra su fila de «Requisición» y las filas de todos sus productos en
  «Gasto por secretaría»: filas completas, de abajo hacia arriba; encabezados y columnas no se tocan, y las
  filas de Glide nunca coinciden. Recuperarla vuelve a agregar sus filas. Quitar un concepto autorizado
  (petición aprobada) borra la fila de ese producto.
- Hallazgo corregido durante la construcción: eliminar o recuperar no dejaba aviso a la copia, y la foto
  que lee la copia sólo existía para requisiciones enviadas, así que las filas se habrían quedado en el
  libro. Migración `20261227000500_sutifinanzas_borrado_en_libro` (con su recuperación): un trigger propio
  del módulo deja el aviso, y la foto (`public.sutifinanzas_sheet_snapshot`, función propia del módulo,
  reemplazada con guarda por la huella exacta instalada) también existe para una requisición enviada que
  después se eliminó, con estado «deleted». Los borradores, las requisiciones de prueba y las de Glide no
  dejan aviso.
- Función `sutifinanzas-requisiciones` v2: sólo cambia `sheet.mjs` (`index.ts` es idéntico al de v1).
- Encendido, con la cuenta del propietario que tiene «administrar»: el módulo, con el mismo comando del
  interruptor de Admin › Permisos (`ADMIN_SET_ENABLED`, evento MODULE_ENABLED), y la copia al libro
  (`sheet_sync_enabled`; no tiene interruptor en el Admin), con el evento SHEET_SYNC_ENABLED y la nota de
  la orden.

Evidencia (`release.json`, sólo conteos y booleanos): prueba de base 30/30 y prueba de la función 13/13;
`del-rehearsal` PASS (transacción revertida con una requisición sintética del año 2099: eliminarla deja
el aviso «deleted» con foto «deleted», recuperarla deja «restored»; el navegador no puede encolar ni leer
la foto); `del-apply` PASS (registrada; ninguna fila existente cambió); `del-verify` PASS;
`edge-update` PASS (v1 → v2); `edge-verify` PASS (401 sin sesión); `switch-on` PASS (módulo y copia
encendidos, 2 eventos, ninguna fila existente de SutiApp cambió, buzón vacío, el secreto de Google existe y
quien no es miembro no ve la tarjeta). Sin cambio de frontend.

Vuelta atrás: `release-sutifinanzas-requisiciones.js switch-off --confirm-switch-off --people=…` (apaga
módulo y copia, con sus eventos); `del-recovery --confirm-recovery` (quita el trigger y devuelve la foto
exacta anterior); función: `edge-update` con el `sheet.mjs` de bfb7cd5. Las filas que SutiApp ya haya
escrito en el libro se quedan (Supabase es la fuente; se ubican por su id).

## Alta de quienes piden gastos (sexta orden, 2026-12-27) — APLICADO

Orden del propietario: «sí, da de alta a los 27 solicitantes de Glide con su secretaría, adjunto imagen
con su cargo y correo, pero revisa cuál es el que tienen en la SutiApp porque ese correo es el correcto».

- Cada persona de la lista se ubicó por nombre en SutiApp y se usó el correo de **su** cuenta. En 12 de
  27 el correo de la lista no era ése (cuentas compartidas, correo con errores o cuenta de otra persona).
- La secretaría es la del cargo de la lista, del catálogo de Secretarías. Dos nombres no eran idénticos y
  se tomaron como equivalentes: «Secretaría de Acuerdos» = «Secretaría de Actas y Acuerdos» y «Secretario
  del Exterior» = «Secretaría de Exterior».
- La persona con cargo «Programador» no es una secretaría del catálogo: se dejó como estaba.
- Se hizo con los mismos comandos de Admin › Usuarios (`ADMIN_ADD_MEMBER` / `ADMIN_UPDATE_MEMBER`), con la
  cuenta del propietario que tiene «administrar», en una sola transacción (todas o ninguna). La lista con
  correos vive fuera del repositorio (`.tmp/sutifinanzas/`).

Evidencia (`release.json`): `requesters-rehearsal` PASS (revertido) y `requesters-apply` PASS: 27
personas (25 nuevas, 1 actualizada, 1 ya estaba igual), todas activas, con «Pide gastos» y la secretaría
de la lista; miembros 3 → 28; permisos sin cambio; ninguna fila existente de SutiApp cambió. Comprobación
en una transacción revertida: las 27 ven su tarjeta con «Nueva requisición» y su secretaría.
Vuelta atrás: Admin › Usuarios (quitar a la persona o apagar «Pide gastos»).

## Interruptor «Mostrar en Inicio» (séptima orden, 2026-12-28) — APLICADO

Orden del propietario: «AGREGA SÓLO EL INTERRUPTOR «Mostrar en Inicio» en Admin › SUTIFINANZAS ›
Permisos» (pidió «un botón para ocultar de Inicio la card» mientras hace pruebas; el botón grande «Nueva
requisición» que se había propuesto quedó fuera por su indicación).

Por qué hacía falta: «Pide gastos» sólo decide quién crea requisiciones; la tarjeta también aparece a
quien autoriza, ve todas o da seguimiento. El interruptor «Requisiciones» sí la oculta, pero pone folios de
prueba que no se copian al libro.

- Admin › SUTIFINANZAS › Permisos, en la misma tarjeta «Requisiciones», debajo del interruptor de
  encendido: «Mostrar en Inicio» (Se muestra / Oculta). Lo cambia sólo quien tiene «administrar», con las
  mismas reglas que el de encendido; cada cambio queda en el historial (`HOME_CARD_SHOWN` /
  `HOME_CARD_HIDDEN`, con la cuenta real).
- Oculta: la tarjeta de Inicio sólo aparece a quien administra SUTIFINANZAS y, cuando alguien con
  «administrar» usa Tomar control, a la persona atendida (cambiado por la octava orden: ahora Tomar control
  muestra lo mismo que ve la persona atendida). Nada más cambia: requisiciones, folios, permisos,
  avisos, enlaces y copia al libro siguen igual.
- Quedó **encendido** al aplicar (todo se ve como antes). Si el navegador no puede leer el interruptor, la
  tarjeta se muestra como siempre.
- Migración `20261228000100_sutifinanzas_mostrar_en_inicio` (sólo objetos nuevos: tabla de una fila
  `sutifinanzas_private.home_card` con RLS forzada, `public.sutifinanzas_home_card()` y
  `public.sutifinanzas_set_home_card(boolean)` para personas con sesión). Versión v2026122801.

Evidencia (`release.json`): prueba de base 33/33 (PGlite) y de la función 13/13; `home-rehearsal` PASS
(revertido), `home-apply` PASS (ninguna fila existente ni del módulo cambió; registrada), `home-verify` PASS
(revertido: apagado lo ven quien administra y quien opera Tomar control con «administrar»; no lo ven quien
autoriza ni quien no es del módulo). QA visual local (PGlite + Chrome, personas sintéticas): Permisos en PC
y celular, tarjeta oculta para solicitante y autorizador, visible para quien administra.
Vuelta atrás: apagar/encender en Permisos; o `home-recovery --confirm-recovery` (quita sólo lo creado; la
tarjeta vuelve a mostrarse).

## Tomar control ve lo mismo que la persona atendida (octava orden, 2026-12-28) — APLICADO

Qué pasó: el propietario apagó «Mostrar en Inicio» y siguió viendo la tarjeta. Diagnóstico de solo lectura:
26 de las 28 personas dadas de alta ya no la veían; la veían las 2 que administran y, por una excepción no
pedida, quien administra al atender a cualquier persona con Tomar control. Orden del propietario: «Opción B»
(ver exactamente lo que ve la persona atendida).

- `public.sutifinanzas_home_card()` decide con la identidad efectiva y nada más: apagado, la ve quien
  administra; con Tomar control, la persona atendida decide (si administra la ve, si no, no). Encendido, nada
  cambia. El interruptor, quién lo cambia, su valor, el historial, requisiciones, avisos, enlaces y copia al
  libro siguen igual.
- Admin › Permisos, texto con la tarjeta oculta: «Sólo la ve quien administra SUTIFINANZAS; con Tomar control
  ves lo mismo que la persona atendida.»
- Migración `20261228000200_sutifinanzas_inicio_tal_cual`: sólo reemplaza esa función (protegida por la
  huella exacta de la versión de `20261228000100`; mismos permisos de ejecución). Versión v2026122802.

Evidencia (`release.json`): prueba de base 36/36 (PGlite); `tal-rehearsal` PASS (revertido),
`tal-apply` PASS (ninguna fila existente ni del módulo cambió; interruptor y permisos iguales; registrada),
`tal-verify` PASS (revertido: apagado, quien administra atendiendo a quien autoriza no la ve y atendiendo a
quien da seguimiento sí; encendido la ve). QA visual local (PGlite + Chrome, personas sintéticas): Inicio
vacío al atender al autorizador y a un solicitante, tarjeta de seguimiento al atender a quien administra,
texto nuevo en PC y celular.
Vuelta atrás: `tal-recovery --confirm-recovery` (devuelve la definición exacta anterior; el interruptor no
se toca).

## Pendiente (requiere autorización del propietario)

1. Vigilar la primera copia real al libro (estado y último error del buzón).
2. Migración histórica con las URL del propietario.
3. Pregunta abierta: hoy se exige secretaría propia aunque la persona tenga «captura para otras».
