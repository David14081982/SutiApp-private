# H-LOAN-APPROVAL-SEALED-CRITERION-001 — Un cambio de criterio ya no invalida las solicitudes pendientes

Fecha: 2026-12-17 · Estado: PUBLISHED (orden del propietario: «sí, autoriza esas 2 también y publica»)

## Problema

Para permitirle a una persona un monto mayor, Finanzas sube temporalmente el monto máximo del criterio
de todo su grupo (fondo + sindicato + categoría) y luego lo regresa. La «Autorización por persona y
fondo» sólo evita descontar la deuda; no permite rebasar el máximo del grupo.

Cada vez que se guarda un criterio, `publish_financial_rule` crea una versión nueva y deja la anterior
`EXPIRED`. Cada solicitud guarda en `financial_submission_snapshot.criterion_identity` la versión exacta
con la que se hizo. Al revisar o autorizar, `financial-legacy › approveRequest` exigía que esa versión
siguiera publicada; si no, respondía `NEW_REQUEST_REQUIRED / CONDITIONS_CHANGED` y Finanzas veía la
ventana «Resolver solicitud» que pide cancelar y hacer una solicitud nueva. Resultado: subir y bajar el
criterio dejaba bloqueadas todas las solicitudes pendientes de ese grupo, aunque las condiciones
terminaran idénticas.

Evidencia (sólo lectura, 2026-12-17): 9 episodios de subir/bajar desde el 05-nov; 7 solicitudes pendientes
con su versión vencida; en todas existe una única versión vigente del mismo linaje, fondo, programa y
segmento. Ningún trigger ni RPC de base de datos vuelve a exigir el criterio vigente al aprobar
(`approve_financial_program_request`, `protect_financial_request_snapshots`,
`enforce_personalized_financial_submission`, `loan_review_private.enforce_request`).

## Decisión del propietario

2026-12-17: «Si yo quiero autorizarle mayor monto a una persona no debe bloquear las demás solicitudes;
debe dejarlas como están.» Se aprueba **sólo la parte 1**, **sin aviso visible** («no agregues lo de "se
hizo con el criterio anterior…"») y las solicitudes con condiciones mejores que las de hoy se autorizan
**como las firmaron**. No se agregan pantallas, pasos ni textos (AGENTS regla 15). La parte 2 (monto
máximo por persona) no se hace.

Segunda decisión (2026-12-17): las solicitudes cuya persona **cambió de categoría** después de pedir
(mismo sindicato) también se autorizan como las firmaron. Se aplica igual con criterio vigente o
reemplazado. El proceso de nómina, sindicato y categoría que se escriben al autorizar son los actuales de
la persona (ahí se descontará); sólo los términos financieros quedan como se firmaron. Un cambio de
sindicato sigue pidiendo nueva solicitud.

## Cambio

Sólo backend, Edge `financial-legacy`. Frontend, base de datos, Google y Apps Script sin cambios.

- Nuevo `financial-legacy/submitted-criterion.mjs` (funciones puras):
  - `submittedCriterionVersion`: la versión con que se hizo la solicitud debe ser única, `EXPIRED`, y su
    linaje debe tener exactamente una versión vigente en runtime con el mismo fondo, programa y segmento,
    y el mismo nombre de fondo que se firmó. Si no, devuelve `null` y se conserva el comportamiento
    anterior (`CONDITIONS_CHANGED`): criterio eliminado, fondo o programa apagado, versión ambigua.
  - Cambio de categoría dentro del mismo sindicato: se autoriza con lo firmado (`categoryChanged`).
    Cambio de sindicato: `FINANCIAL_PROGRAM_NOT_ELIGIBLE`.
  - `categoryChangedSinceSubmission`: misma regla para el camino de criterio vigente (antes daba
    `FINANCIAL_PROGRAM_NOT_ELIGIBLE` al recalcular con la categoría nueva). Exige códigos no vacíos.
  - `sealedSubmittedResult`: usa el `financialResult` firmado sin recalcular con el criterio de hoy, tras
    validar integridad (numéricos, monto y plazo = solicitud, periodo, total = monto + interés +
    administración, pago por periodo, monto ≤ máximo firmado, plazo ≤ plazo máximo firmado, programa =
    regla). Falla → `FINANCIAL_SUBMISSION_CONTRACT_MISMATCH`. Los adelantos siguen por
    `capturedAdvanceApprovalResult`.
- `financial-legacy/index.ts › approveRequest`: el camino de versión firmada sólo aplica cuando ninguna
  regla vigente tiene la identidad de la solicitud; con criterio vigente sólo cambia el caso de cambio de
  categoría (adelantos sin cambio). La autorización registra `criterion_resolution` (`SUBMITTED_VERSION` o
  `SIGNED_CATEGORY`, identidad, versiones, linaje y categorías firmada/actual cuando difieren) en
  `financial_approval_snapshot`; ningún consumidor exige un conjunto cerrado de llaves.
- Diff exacto contra producción: [H-LOAN-APPROVAL-SEALED-CRITERION-001.index.patch](H-LOAN-APPROVAL-SEALED-CRITERION-001.index.patch).

## Base de la publicación

La Edge publicada (v85, 2026-11-12) **no** es la copia del repositorio: se publicó desde
`.tmp/loan-control-1412/candidate` (verificado byte a byte, 12 módulos). Esta H parte de los bytes vivos
(`.tmp/loan-approval-sealed-criterion/source`), cambia sólo `financial-legacy/index.ts` y agrega
`financial-legacy/submitted-criterion.mjs`. El `index.ts` del repositorio sigue sin paridad con producción
(deriva previa, fuera de alcance).

## Verificación

| Paso | Resultado |
| --- | --- |
| baseline (sólo lectura) | PASS — v85 = fuente; 17 pendientes: 8 listas, 6 «nueva solicitud», 3 perfil incompleto; 0 escrituras |
| tests | PASS — 37 casos sin conexión; cohorte real: 10 sin cambio, 7 listas con su versión firmada (2 con cambio de categoría) |
| compile (`bundleOnly`) | PASS — empaqueta; producción sigue en v85 con los mismos bytes |
| deploy | PASS — v85 → **v86** (2026-12-17 15:16 UTC), lectura de regreso idéntica a los 13 módulos, `verify_jwt` true |
| verify (sólo lectura) | PASS — 6 «nueva solicitud» → listas; 8 listas siguen listas; 3 perfil incompleto sin cambio; 0 escrituras, 0 autorizaciones |
| smoke | PASS — OPTIONS 204 con origen sutiapp.com; POST sin sesión 401 |

La séptima solicitud con versión vencida sigue detenida por perfil incompleto (falta celular); al
corregir el perfil quedará lista. Ninguna solicitud se autorizó en esta H: las autoriza Finanzas desde su
panel. Evidencia: `docs/qa/evidence/loan-approval-sealed-criterion/`.

## Rollback

`node scripts/release-loan-approval-sealed-criterion.cjs rollback --confirm-rollback` vuelve a publicar
los 12 módulos exactos de v85 y verifica la lectura. Las autorizaciones ya hechas con su versión firmada
no se deshacen con eso.

## Limitaciones conocidas

- Mientras el criterio de un grupo está subido, cualquier persona del grupo puede pedir el monto alto, y
  cada publicación reinicia las simulaciones abiertas de todos (sin cambio; la parte 2 lo resolvería).
- El `index.ts` del repositorio no tiene paridad con producción (deriva previa); la fuente publicada vive
  en `.tmp/loan-approval-sealed-criterion/candidate` del checkout principal.

```text
H-LOAN-APPROVAL-SEALED-CRITERION-001 RESULT
Status: PASS (PUBLISHED, Edge financial-legacy v86)
Files changed: supabase/functions/financial-legacy/submitted-criterion.mjs (nuevo),
  scripts/test-loan-approval-sealed-criterion.mjs, scripts/release-loan-approval-sealed-criterion.cjs,
  docs (esta auditoría, patch, DECISIONS ADR-129, AGENT_CHANGELOG, evidencia). Edge: financial-legacy/index.ts.
Source-of-truth verdict: PASS — financial_rules sigue siendo la autoridad; la versión firmada se lee, no se crea otra fuente.
Invariant verdict: PASS — sin cambios de datos históricos; snapshots inmutables intactos.
Build: PASS (bundleOnly de Supabase).
Tests: PASS (unit 37, cohorte real de sólo lectura, verificación en vivo de sólo lectura).
Security: PASS — mismo permiso (program_requests.write + workflow.write), verify_jwt true, sin secretos.
Legacy impact: fila de Google igual en forma; usa fondo, tasa, plazo y máximo firmados; proceso, sindicato y categoría actuales.
Unexpected files changed: ninguno.
Known limitations: ver arriba.
Evidence: docs/qa/evidence/loan-approval-sealed-criterion/
```
