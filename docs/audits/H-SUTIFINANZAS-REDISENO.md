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

## EVIDENCE

`docs/qa/evidence/sutifinanzas-requisiciones-20261227/database-tests.json`, `edge-tests.json` y
`docs/qa/evidence/sutifinanzas-rediseno-20261229/` (`release.json`: preflight de producción; `visual-qa.json`:
recorrido y accesibilidad). Sólo conteos y huellas: ningún dato personal ni monto real.
