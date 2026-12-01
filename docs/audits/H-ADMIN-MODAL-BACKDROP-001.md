# H-ADMIN-MODAL-BACKDROP-001

Estado final: **PASS — publicado en https://sutiapp.com/**. Commit funcional 81e1c3f1363af66560b3a7594bee1f26e837b0ce; versión 2026112702. [Despliegue exitoso](https://github.com/David14081982/SutiApp-private/actions/runs/46686660345).

## Solicitud y auditoría

Proteger todos los formularios modales del panel administrativo contra clic/toque exterior; conservar Guardar, Cancelar, X, diseño, validaciones, permisos y reglas de negocio. Excluir consultas sin captura. Sin autoguardado, borradores ni confirmaciones nuevas. El propietario autorizó expresamente commit, push y publicación el 2026-12-01.

Se aisló la publicación en .tmp/admin-modal-backdrop-release desde origin/main 9e7920f7ee3a4a76050d6b18518dca7008c0ad5f. Esa base difiere del último despliegue exitoso 2a1ece8 únicamente en documentación de otra H. Los cambios pendientes del workspace original se conservaron.

Alcance: los 13 JSX de la tabla; bundle derivado; versiones de caché en SutiApp.html y sw.js; siete scripts de build, pruebas y preparación; este reporte, entrada propia de AGENT_CHANGELOG y evidencia sanitizada. Sin SQL, cambios de datos, repositorios, Auth/RLS, Storage, Google o cálculos. Fuentes de verdad y lectores/escritores intactos. Fixtures exclusivamente aislados. Recuperación: revertir el commit focal y publicar nuevamente mediante Pages.

Navigator: índice STALE, lookup modal y comprobación directa de contenedores y llamadas. Microinteracción sin rutas, autoridades ni dependencias nuevas; no se regeneró el Registry. La base publicada contiene once módulos adicionales al workspace: inspeccionados; sus controles administrativos son paneles/consultas, y el nuevo DetailSheet de vehículos pertenece al catálogo del afiliado. No se identificó captura modal administrativa adicional pendiente.

## Componentes intervenidos

Política centralizada en Overlay, Dialog, Sheet y SicofModal mediante dismissOnBackdrop, con elección explícita para captura/consulta. En hojas independientes se cambia únicamente el manejador exterior. Los buscadores informativos no se confunden con captura.

| Archivo | Componentes / formularios | Cambio |
|---|---|---|
| `app/screens-admin-affiliates.jsx` | `Overlay`: Nuevo afiliado, Cambiar estado, Archivar/Restaurar, Cargar/Versionar documento, Retirar/Eliminar documento, Cambiar número de control, motivos de acciones de acceso | Fondo inactivo por defecto; Problemas de acceso conserva cierre exterior explícito. |
| `app/screens-admin-document-generation.jsx` | `Dialog`: plantilla, configuración, firmante | Opción compartida desactivada en captura. Preview, documento emitido y confirmación de activación conservan comportamiento. |
| `app/document-layout-designer.jsx` | Diseñador de documentos, incluido texto y propiedades | Protección mientras puede editar o está cargando; consulta con `can_write === false` conserva cierre exterior. |
| `app/screens-admin-fincat.jsx` | `RecSheet`, `ItemSheet` | Sin cierre exterior cuando `editable`; consulta conserva handler. |
| `app/screens-admin-flujos.jsx` | `EtapaSheet` | Se retira sólo el handler exterior. `PreviewSheet` intacto. |
| `app/screens-admin-membresias.jsx` | `Editor` | Se retira sólo el handler exterior. |
| `app/screens-admin-pantallas.jsx` | `AccessSheet` | Protección en modo editable, consulta intacta. No se modifica el guardado de permisos. |
| `app/screens-admin-planes.jsx` | `AssignSheet` | Se retira sólo el handler exterior de asignación y captura del pago. |
| `app/screens-voting.jsx` | `Sheet` de pregunta | Opción desactivada para pregunta; listado/buscador de votos, exportación y confirmaciones intactos. |
| `app/ui.jsx` | `Sheet` compartido | Nueva opción optativa `dismissOnBackdrop`, predeterminada `true`; conserva consumidores existentes. |
| `app/screens-farma.jsx` | `Detail` administrativo | Activa protección sólo si `admin` y hay transiciones disponibles. Detalle del afiliado y estados finales siguen siendo consultas. |
| `app/sicof-payment-behavior.jsx` | `Modal`/`SicofModal` | Opción compartida, consulta mantiene valor predeterminado. |
| `app/sicof-admin.jsx` | Identificar periodos de origen | Desactiva cierre exterior en clasificación. Cálculos y writer sin cambios. |
| `app/bundle.js` | Artefacto generado | Se recompilan sólo los 13 chunks anteriores; otros 169 preservados respecto de main (normalización LF del artefacto Git). |


Ya protegidos y conservados: Finanzas, operaciones y retiros de Ahorro, Inversores; editores administrativos de pantalla completa. Excluidos: viewers, reportes, filtros, consultas, exportación/confirmación sin captura y variantes de solo lectura. No se cambió Escape ni el gesto existente de arrastre. Se conserva wrapFooter, añadido recientemente a Dialog en main.

## Verificación

- Build focal y paquete oficial de Pages: PASS. Versión 2026112702; bundle SHA-256 c83f3850eea89c2dc2813efc38a0b6b8cbc8dac23a66fa12999cedb0ec2c430c.
- 70 casos aislados en Chromium: PASS; 35 desktop 1440×1000 y 35 móvil 390×844 con touch. 50 casos de captura protegida y 20 de consulta con cierre exterior preservado.
- Tres clics/toques exteriores y eventos pointer/mouse/touch/click por formulario; estado conservado. Guardar: 46 checks; Cancelar/Cerrar: 48; X: 26. Cero errores de navegador.
- Se montan componentes reales con repositorios sintéticos y red bloqueada. Las variantes del mismo contenedor se conectan mediante inspección de llamadas. La carga documental utiliza un fallo controlado del repositorio aislado para comprobar que conserva el archivo; no se sube ningún documento de prueba.
- Equivalencia: los 13 archivos coinciden con main más los reemplazos auditados; 169 chunks ajenos conservados; únicamente versiones cambian en HTML/service worker. CSS, validaciones, permisos, lectores y writers permanecen iguales.
- Global local HTTPS: PASS; 241 app assets, 226 imágenes de catálogo, 28 imágenes legacy, 8 miniaturas, sello/perfil, expediente, Membership, Préstamo, Marketplace, galería, fullscreen, PDF HTTP 200, refresh y con/sin service worker. Caché sutiapp-v2026112702. Cero errores o mutaciones de negocio. Verificación publicada PASS; véase cierre final.

Comandos:

```text
node scripts/build-admin-modal-backdrop.cjs
node scripts/test-admin-modal-backdrop.cjs
node scripts/check-admin-modal-backdrop-release.cjs
node scripts/verify-admin-modal-backdrop-release.cjs package
node scripts/verify-admin-modal-backdrop-release.cjs global
node scripts/test-admin-modal-backdrop-live.cjs
node scripts/verify-admin-modal-backdrop-release.cjs published
```

El build y test focal se ejecutan dentro del checkout de publicación; los scripts operativos de release se ejecutan desde el workspace que contiene ese checkout y las credenciales locales existentes. Ningún secreto, referencia privada de PDF o captura con datos personales se incorpora al commit.

## Hallazgos previos y resolución

El workspace original fallaba en registro de Inversores al empaquetar y en firma documental antes/después del cambio. No se alteraron esos componentes para eludir pruebas: se trasladó únicamente el delta de backdrop a la base publicada limpia, cuyo paquete oficial pasa. El primer montaje con interceptación bajo el dominio productivo agotó el tiempo en refresh; la regresión se repite mediante servidor local real con su propio service worker. El simulador aislado se adaptó al contexto de carga documental vigente en main. Estos ajustes afectan la verificación, no las reglas de negocio.

## Preservación y límites

UI preservation: PASS, sin controles/secciones añadidos ni rediseño. Source of truth e invariantes: PASS para el delta; ninguna autoridad nueva, fallback o cambio a numero_control/históricos. Seguridad backend: NOT APPLICABLE a la implementación; regresiones autenticadas de lectura con recursos legítimos. Legacy: SAFE CHANGE de interacción; sin escrituras Google ni cambios financieros. No hay archivos productivos fuera del alcance. Móvil emulado, no teléfono físico; no se ejecutan guardados de negocio reales.

## Revisión de publicación

Localhost no permitió completar la operación documental. La regresión completa pasó con HTTPS local bajo sutiapp.com, resuelto sólo en el navegador QA mediante host-resolver-rules. Certificado efímero excluido del commit. Sin cambios DNS del sistema, backend o certificados productivos.

H-ADMIN-MODAL-BACKDROP-001 RESULT: PASS para publicar; comprobación publicada completada en el cierre final. Build/paquete, 70 casos y global local PASS. Fuentes de verdad/invariantes/UI PASS. Seguridad backend NOT APPLICABLE al delta. Legacy/datos sin cambios. Ningún archivo inesperado. Móvil emulado; sin guardados reales.

SUTIAPP ARCHITECT REVIEW: APPROVED. 169 chunks ajenos preservados; hash probado coincide con Git staged. Owner decision required: NO. RESPONSE TO CODEX: commit y push normal a main; esperar Pages, verificar hash/caché, repetir global y smoke publicados, registrar evidencia y cerrar esta H. No avanzar otras tareas.

## Publicación y cierre final

Commit y push normal a main realizados desde el checkout aislado. Workflow Pages exitoso, incluidas compatibilidad Auth, backend de solicitudes, empaquetado, despliegue y contrato de solicitudes en producción. El sitio público sirve exactamente el hash probado localmente y usa la caché sutiapp-v2026112702.

Regresión global publicada: PASS para todas las superficies, PDF legítimo HTTP 200, refresh y con/sin service worker; cero errores de navegador y cero mutaciones de negocio. Smoke real: 6 casos PASS (mouse/touch); Nuevo afiliado conserva captura tras tres clics/toques exteriores, Cancelar y X cierran, Problemas de acceso conserva cierre exterior. No se guardó ningún afiliado de prueba.

```text
H-ADMIN-MODAL-BACKDROP-001 RESULT
Status: PASS
Files changed: 13 JSX, bundle derivado, versiones HTML/SW, 7 scripts, reporte, changelog y evidencia sanitizada.
Source-of-truth verdict: PASS, sin cambios de autoridad, lectores ni writers.
Invariant verdict: PASS; diseño, validación, permisos, negocio e históricos preservados.
Build: PASS focal, paquete oficial local y workflow Pages.
Tests: PASS 70 casos aislados; PASS 6 casos reales; PASS global local y publicado.
Security: sin cambios Auth/RLS/Storage; secretos, certificado QA y referencias privadas excluidos.
Legacy impact: ninguno en Google, importes, cálculos ni datos.
Unexpected files changed: ninguno en los commits de esta H.
Known limitations: móvil emulado; no guardados de negocio en producción; workspace ajeno conservado.
Evidence: deployment.json, published-global-proof.json, live-published.json, result.json y evidencia previa en docs/qa/evidence/admin-modal-backdrop/.
```

## SUTIAPP ARCHITECT REVIEW final

Verdict: **APPROVED**. Solicitud cumplida: política compartida donde existe contenedor común y handlers focales donde no; consultas excluidas; sin rediseño, validación o negocio modificado. Build, 70 casos, 6 comprobaciones reales y regresiones globales local/Pages verificadas con hash y caché coincidentes. Sin nueva autoridad ni mutaciones productivas. Owner decision required: NO. Recommended next action: cerrar esta H, sin avanzar otras tareas ni alterar el workspace pendiente.

RESPONSE TO CODEX: registrar y subir únicamente esta evidencia final; informar commit, publicación y pruebas. No modificar producto ni ejecutar trabajo adicional de la cola.
