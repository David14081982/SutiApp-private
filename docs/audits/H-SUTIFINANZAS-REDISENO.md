# H-SUTIFINANZAS-REDISENO — Rediseño de Requisiciones de SUTIFINANZAS (ADR-134)

Estado: **publicado** (2026-12-29, orden expresa del propietario). Rama `rediseno-requisiciones` desde
`6b6d7cb`. Resultado en «Resultado de la publicación».

## Orden del propietario

Rediseñar la sección Requisiciones con las 72 pantallas del diseño entregado, auditando primero y sin tocar
código hasta aprobar el plan. Plan aprobado el 2026-12-28 (dos rondas de respuestas) y cada etapa aprobada por
separado: 0 base de pruebas, 1 estructura y colores, 2 quien pide, 3 quien autoriza, 4 Finanzas revisa,
5 seguimiento, reembolsos y devoluciones, 6 avisos y recordatorios, 7 pruebas, accesibilidad, documentos y
versión. Ajustes del 2026-12-29: «Reintegros» se llaman «Devoluciones», «Valor final» en la app desde la
primera devolución y en una columna nueva del libro a la derecha de la última. Las decisiones están en ADR-134.

## AUDIT / AUTHORITY

- Fuente única: `sutifinanzas_private` (Supabase). El libro «Finanzas» sigue siendo copia, sólo en filas
  propias de SutiApp.
- Permisos: los mismos del módulo (pide, autoriza, revisa, administra). Finanzas = todo menos autorizar.
- Límites de la orden: nada de lo existente cambia fuera del módulo; en Supabase, sólo tablas nuevas del
  módulo, funciones del módulo reemplazadas y la regla del IVA en 2 tablas del módulo (aprobado); en el libro,
  sólo filas propias y la columna nueva.
- Producción, leída sin escribir (2026-12-29): 28 personas dadas de alta y 0 requisiciones del módulo, así que
  no hay requisiciones a medio camino que se vean afectadas.

## CAMBIOS

| Etapa | Migración | Qué agrega |
|---|---|---|
| 2 | `20261228000300_sutifinanzas_rediseno_pide` | monto programado, documento por concepto o «Aún no tengo cotización», tipo de archivo, IVA otro / Sin IVA, candado del comprobante aceptado |
| 3 | `20261228000400_sutifinanzas_rediseno_autoriza` | motivo obligatorio si lo autorizado pasa de lo programado; marca de revisión de Finanzas |
| 4 | `20261228000500_sutifinanzas_rediseno_revisa` | revisión previa de Finanzas, pedir corrección, fecha límite para comprobar |
| 5 | `20261228000600_sutifinanzas_rediseno_seguimiento` | reembolsos y devoluciones («No aplica», corregir, borrar), cierre al terminar el seguimiento, valor final |
| 6 | `20261228000700_sutifinanzas_rediseno_avisos` | avisos push nuevos y recordatorio diario de la fecha límite (8:00 Hermosillo) |

Cada migración copia byte a byte las funciones que reemplaza (`*_base`, `command_pide`, `command_autoriza`,
`command_revisa`, `command_seguimiento`) y se niega a correr si lo instalado no tiene la huella exacta que
espera. Cada una tiene su recuperación, que sólo corre en orden inverso (700 → 300) y conserva los datos de
las tablas nuevas.

Frontend: `sutifinanzas-req-pide.jsx`, `sutifinanzas-req-autoriza.jsx`, `sutifinanzas-req-finanzas.jsx`
(nuevos), `screens-sutifinanzas-requisiciones.jsx` y `sutifinanzas-requisiciones-repository.js` del módulo;
`scripts/build-bundle.js` sólo agrega los 3 archivos nuevos al orden del paquete. Versión 2026122901.
Función `sutifinanzas-requisiciones`: sólo `sheet.mjs` (columnas de la copia). Sin cambios de estilos
globales, autenticación, configuración, variables de entorno ni dependencias.

### Correcciones encontradas en la etapa 7

- «Clasificar concepto» conservaba lo elegido en el concepto anterior al pasar al siguiente (la pantalla no se
  volvía a montar): ahora cada concepto abre su propio formulario.
- La etiqueta «Sugerido» medía 13 px: ahora 14 px.
- El texto gris del recuadro de firma (componente general `signature.jsx`, que no se toca) no tenía contraste
  suficiente: dentro de Requisiciones se oscurece con una variable local del módulo.
- «Agregar un gasto que no estaba» ya no aparece en una requisición cerrada (el servidor ya lo negaba).

## VERIFY (local, sin producción)

- Base de datos (PGlite, personas y montos sintéticos): 54/54, incluidas las reglas 5 a 8 y 10 de la guía,
  que quien pide y Finanzas no pueden autorizar por la API, y que las requisiciones de antes del rediseño se ven
  igual y siguen hasta cerrarse (con el seguimiento abierto o ya terminado con la regla anterior).
- Función (sin red): 13/13, incluida la columna «Valor final» (sólo se escribe si existe el encabezado).
- Recorrido completo en el banco local con clics reales: quien pide envía (confeti), Finanzas revisa, quien
  autoriza firma por primera vez y autoriza, Finanzas pone la fecha límite, quien pide sube 2 comprobantes,
  Finanzas acepta, clasifica, registra el reembolso y la devolución y termina; los 3 la ven cerrada con su
  valor final. Ni quien pide ni Finanzas tienen botón para autorizar y la API se los niega.
- Accesibilidad en 38 pantallas y 564 controles de los 3 tipos de usuario: todos con nombre, áreas táctiles de
  44 px o más, texto de 14 px o más y contraste de 4.5:1 (3:1 en texto grande). Con «reducir movimiento» no
  aparece el confeti.
- Guion de publicación probado completo en base local: preflight, rehearsal (24 tablas comparadas, 0 filas
  cambiadas), apply, verify, recovery (todo vuelve a las huellas de antes) y preflight otra vez.
- Producción, sólo lectura: `preflight` PASS (las 10 huellas coinciden; nada del rediseño instalado).

## Publicación (sólo con la orden del propietario)

1. `node scripts/release-sutifinanzas-rediseno.js preflight` (sólo lee) y `rehearsal` (una transacción que se
   deshace).
2. `apply --confirm-apply` y `verify`.
3. Función: `node scripts/release-sutifinanzas-requisiciones.js edge-update` y `edge-verify`.
4. Libro: el encabezado «Valor final» en la primera columna vacía a la derecha de la última de «Requisición».
5. Quitar el permiso «Revisa» del propietario (Admin › SUTIFINANZAS › Permisos).
6. Frontend: publicar la versión 2026122901 y correr la regresión de imágenes en vivo.

Los pasos 2, 3 y 6 van seguidos: mientras la base ya es nueva y la pantalla todavía es la anterior, enviar una
requisición falla (la base pide el monto programado).

Rollback: frontend con `git revert` y republicar; base con `recovery --confirm-recovery` (deja la entrada
exacta de hoy y conserva los datos nuevos); función, volver a desplegar el `sheet.mjs` anterior; la columna
«Valor final» puede quedarse (nada la lee) o la quita el propietario.

## Resultado de la publicación (2026-12-29)

Orden del propietario del 2026-12-29 (aprueba la etapa 7 y las 6 acciones; con «No aplica», el valor final se
queda en lo comprobado; «Destinatario» de la clasificación no cambia).

1. `preflight` PASS (10 huellas iguales, nada del rediseño instalado, 0 requisiciones) y `rehearsal` PASS
   (24 tablas existentes comparadas, 0 filas cambiadas; tras deshacer, nada quedó).
2. `apply --confirm-apply` PASS (5 migraciones registradas, 5 copias, 11 tablas nuevas con RLS forzada y sin
   permisos del navegador, 12 plantillas, recordatorio `0 15 * * *`, IVA < 1 en las 2 tablas; 0 filas
   existentes cambiadas) y `verify` PASS.
3. Función `sutifinanzas-requisiciones` v2 → v3 (`edge-update` PASS, `verify_jwt` false; `edge-verify` PASS:
   sin sesión responde 401 con su propio JSON).
4. Libro: se agregó una columna al final de «Requisición» (BE) con el encabezado «Valor final»; las 56
   columnas existentes no se movieron ni cambiaron.
5. Permiso «Revisa» del propietario retirado con `ADMIN_REVOKE` y su sesión (evento `PERMISSION_REVOKED`):
   conserva «Administra»; queda una persona con «Revisa» en Finanzas; sólo cambió ese permiso.
6. Frontend v2026122901: commit `ed0ec65` en `main` (39 archivos; los que sólo cambiaban por fin de línea
   quedaron fuera). Pages run `52559059185` PASS (verificaciones de Auth y de solicitudes incluidas).
   sutiapp.com sirve `bundle.js?v=2026122901`, `sw.js?v=2026122901` y la caché `sutiapp-v2026122901`; el
   paquete en vivo es idéntico al del commit (SHA-256 `f83b1ca4bb22dd425bf83c36f58b19057ea41392c0aa1050c9c4177a19b1e558`).
   Regresión de imágenes en vivo (`test-global-image-regression-production-live.js`, paquete esperado = commit)
   PASS: 0 errores del navegador, 0 cambios en datos de producción, 0 URL crudas registradas.

Pendiente de vigilar: la primera requisición real con el diseño nuevo y su copia al libro (aún 0 requisiciones).
Pregunta abierta del propietario sin respuesta: si una requisición termina sin devoluciones, la app no muestra el
valor final (el libro sí); queda así mientras no decida otra cosa.

## Barra de Inicio y brillo del icono (2026-12-29)

Orden del propietario: Requisiciones arriba de los anuncios, en el espacio de la franja curva que siempre quedaba
vacía, inmóvil al desplazar, «como la 9» (mitad sobre el rojo de la cabecera, sin la franja); el menú se despliega
encima de los anuncios; sólo en Inicio. Después: brillo rosa claro que recorre sólo las líneas del icono, la caja
blanca igual, para los 3 tipos de usuario.

- `app/app.jsx` · TopBar de Inicio: en lugar de `sheetLip()` monta `SutifinanzasHome` con `placement: 'lip'` y
  `fallback: sheetLip()`. Las demás pestañas siguen con la franja.
- `app/screens-home-r2.jsx`: la sección `ecosistema` ya no pinta la tarjeta (sigue `VotingHome` + `Ecosistema`).
- `app/screens-sutifinanzas-requisiciones.jsx`: modo `lip` (sección a todo lo ancho con la mitad de arriba
  transparente y la de abajo del color del fondo; el contenido abierto va en una capa propia sobre la app y debajo
  de la del módulo, porque el encabezado recorta lo que sale de él; Esc, tocar fuera y foco). `ShimmerIco`:
  serializa el `<svg>` del icono actual a `url("data:image/svg+xml,…")` y lo usa como `mask` (y `-webkit-mask`)
  de un degradado `110deg #910022 40% · #ff9db3 50% · #910022 60%`, 2 s `ease-in-out` en bucle (pausa al inicio,
  0–12 %, y al final, 52–100 %), tal cual lo pidió el propietario. El recorrido se hace moviendo con `transform`
  una capa del triple de ancho (mismo resultado que `background-position: 100% → 0%`). Con
  `prefers-reduced-motion` o `MOTION.reduced()` no se anima. Sin soporte de máscaras, queda el icono de siempre.

Pruebas (2026-12-29): página local armada con `build-pages-site.js` y la sesión de prueba del propietario (sólo
lectura; «quien pide» simulado en el navegador): barra fija al desplazar, menú debajo de la barra y arriba de la
navegación, foco dentro del menú, tocar fuera cierra sin abrir lo de abajo, Esc cierra y regresa el foco, sin
tarjeta queda la franja, celular de 360×640 y texto grande; brillo en movimiento con la caja blanca igual (50×50,
radio y sombra idénticos) y quieto con movimiento reducido. Banco local, vista `lip`, personas sintéticas que
administran, revisan (Finanzas), autorizan y piden: mismo resultado; accesibilidad 0 fallas.

Resultado de la publicación (2026-12-29, orden del propietario «Al terminar haz push commit, y publicalo»):
commit `f90ceda` en `main` (12 archivos; los que sólo cambiaban por fin de línea quedaron fuera). Pages run
`52581656276` PASS. sutiapp.com sirve `bundle.js?v=2026122902`, `sw.js?v=2026122902` y la caché
`sutiapp-v2026122902`; el paquete en vivo es idéntico al del commit (SHA-256
`bec3c48cc72e3dcb8bc4eabea40976b566d4040a98ab828fa25785886f77f5ea`). Regresión de imágenes en vivo
(`test-global-image-regression-production-live.js`, paquete esperado = commit) PASS: 0 errores del navegador,
0 cambios en datos de producción, 0 URL crudas registradas. Revisión en vivo con la cuenta de prueba (sólo
lectura): barra presente, brillo en movimiento, caja blanca 50×50 con el mismo radio y sombra. Con el módulo
apagado en producción, sólo quien administra ve la tarjeta; los demás conservan la franja de siempre.

Vuelta atrás: `git revert f90ceda` y republicar (sólo frontend).

## Tarjetas aplastadas (2026-12-29, v2026122904)

Encontrado al tomar las imágenes de los manuales. `.sfr-main` es una columna flex de alto fijo con
desplazamiento propio; sus hijos pueden encogerse, y una tarjeta `.sfr-cc` (que recorta con `overflow:hidden`)
no tiene tamaño mínimo, así que absorbía todo lo que faltaba:

- «Subir comprobante»: la tarjeta «Comprobante de … · Autorizado» medía 0 px.
- Paso 2 de «Nueva requisición»: con 6 conceptos la tarjeta mostraba 435 de 1044 px; en un celular, desde unos 3
  conceptos, no se veían los últimos ni «Agregar concepto».
- «Pedir un cambio» tiene la misma estructura (no fallaba con su contenido actual).

Arreglo: `.sfr-main>.sfr-cc{flex-shrink:0}` en `app/screens-sutifinanzas-requisiciones.jsx` (las tarjetas
dentro de listas no cambian). Paquete regenerado: sólo cambia esa línea.

Pruebas (2026-12-29): base local 60/60 y 13/13 PASS. Banco local con personas sintéticas, 390×844: sonda que
busca hijos directos de `.sfr-main` más chicos que su contenido en 17 pantallas (quien pide, quien autoriza y
Finanzas): 2 fallas antes, 0 después.

Vuelta atrás: `git revert` del commit y republicar (sólo frontend).

## EVIDENCE

`docs/qa/evidence/sutifinanzas-requisiciones-20261227/database-tests.json`, `edge-tests.json` y
`docs/qa/evidence/sutifinanzas-rediseno-20261229/` (`release.json`: preflight de producción; `visual-qa.json`:
recorrido y accesibilidad). Sólo conteos y huellas: ningún dato personal ni monto real.
