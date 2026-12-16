# H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 — Los retiros del Reporte JC cuentan como entregados

Fecha: 2026-12-16 · Estado: PUBLISHED (orden del propietario: «haz todo como lo mencionas hasta el
punto 7. el 8 no lo hagas. Referente al retiro de [importe] ponlo como entregado, haz lo que tengas que
hacer.» y «al terminar haz push commit y publica»)

## Problema

La ventana «Retiros» del Reporte JC (Admin › Ahorro) sólo escribía un `ADJUSTMENT` por la diferencia:
el saldo bajaba, pero el retiro no aparecía como retiro pagado en el Flujo de efectivo («Ajuste») ni en
Historial de retiros, no se preguntaba si la persona seguiría ahorrando y una solicitud aprobada en la
app no se podía entregar desde ahí. Había una solicitud de la app aprobada el 13-nov y nunca entregada.

## Decisión del propietario

2026-12-16: la ventana «Retiros» del Reporte JC es la base principal de administración y control de
retiros. Guardar o corregir un retiro ahí lo da por **entregado** (sin ventana de permiso, sin solicitud,
sin aprobación y sin bloqueo por préstamo). Respuestas aprobadas:

1. Préstamo atrasado: sólo aviso.
2. Saldo negativo: se permite, con aviso.
3. «Completo» propone todo el saldo; se puede editar.
4. Sin PDF.
5. Una corrección posterior no reactiva al ahorrador; se avisa que la baja se revierte por separado.
6. Retiros antes del 05-07-2026: la respuesta se guarda sólo como dato, sin baja.
7. «Extraordinario» exige un motivo escrito.
8. (No se hace.)

Además: entregar en producción el retiro aprobado de la app que estaba pendiente.

## Autoridad y datos

- Autoridad del retiro: `savings_jc_withdrawal_entries` (sólo se agregan versiones, llave
  `IMPORT:|APP:|ADMIN:<uuid>`) y el ledger (`savings_transactions`). La captura sigue escribiendo el
  `ADJUSTMENT` por la diferencia (llave `SAVINGS_JC_WITHDRAWAL:<entrada>`); el Flujo de efectivo lo
  reconoce como retiro por su liga con la entrada. Saldos y flujo neto no cambian por reclasificar.
- Entrega de una solicitud aprobada de la app: el mismo movimiento que hoy usa la entrega normal
  (`WITHDRAWAL` `CAPITAL` `DEBIT`, llave `SAVINGS_RUNTIME_PAYMENT:<solicitud>:CAPITAL`), la solicitud
  pasa a `SETTLED` con fecha de entrega, evento de auditoría `SETTLE` en `savings_runtime` y
  `settlement_source = SAVINGS_JC_REPORT`. Por decisión del propietario no se aplican la ventana de
  retiro, la constancia de préstamos ni la guardia de aportaciones vencidas. Sólo se entrega capital.
- «¿Seguirá ahorrando?»: obligatoria con Completo; Parcial y Extraordinario siempre «Sí».
- Baja: Completo + «No» con fecha desde el 05-07-2026 termina la inscripción canónica desde el día
  siguiente (hora de Sonora). Se guarda en la entrada (`terminated_enrollment_id`, `terminated_on`);
  una corrección posterior no la deshace.

## Cambios

- Migración `20261216000100_savings_jc_withdrawal_delivery` (con recovery, LF, `-text`): guardia de
  md5 sobre las cuatro definiciones vivas revisadas y respaldo privado
  (`savings_jc_private.withdrawal_delivery_backup`); columnas nuevas en
  `savings_jc_withdrawal_entries` (`continue_saving`, `reason`, `terminated_enrollment_id`,
  `terminated_on`); ayudante privado `savings_jc_private.terminate_after_withdrawal`;
  `save_admin_savings_jc_withdrawal` de 8 argumentos (la de 6 queda como envoltorio con el mismo
  acceso); el reporte agrega `motivo` y `baja` y vuelve editable la solicitud aprobada; Historial de
  retiros agrega `origin` y los retiros capturados en el Reporte JC (origen `JC`); el Flujo de
  efectivo clasifica la captura como retiro (total, parcial o extraordinario); nueva
  `get_admin_savings_jc_loan_context` (mismo permiso que editar el Reporte JC).
- Edge nueva `savings-jc-loans` (sólo lectura, sin llave de servicio): revisa si la persona tiene un
  préstamo con saldo atrasado para mostrar el aviso.
- `app/savings-jc-grid.jsx`: columna «¿Seguirá ahorrando?», motivo para Extraordinario, botón
  «Marcar entregado» para la solicitud aprobada, avisos de préstamo atrasado, saldo negativo, baja y
  retiros anteriores al 05-07-2026; nota al pie explica que guardar lo registra como entregado.
- `app/savings-panel-admin.jsx`: Historial de retiros muestra «Registrado en el Reporte JC» (sin
  solicitud ni documentos).
- Bundle v2026121604 (`SutiApp.html`, `sw.js`).

## Evidencia

- `db-preflight` (sólo lectura) PASS: definiciones vivas = revisadas, versión libre.
- `db-rehearsal` PASS contra producción dentro de una transacción revertida (conteos iguales al final).
  Lectores sin cambio: reporte igual salvo las llaves nuevas (sólo la solicitud aprobada pasa a
  editable), Historial igual salvo `origin`, Flujo de efectivo con el mismo contenido por sección.
  Escenarios: entrega de la solicitud (liquidada, un pago, sin ajuste, saldo baja el importe, auditoría,
  sin documento nuevo); repetir con la misma llave no cambia nada; Completo sin respuesta y
  Extraordinario sin motivo se rechazan; Completo + «No» da de baja desde mañana, el reporte muestra la
  baja, Historial y Flujo de efectivo muestran el retiro total; corregir a «Sí» no reactiva; fecha
  anterior guarda la respuesta sólo como dato; la llamada de 6 argumentos sigue funcionando; sin
  permiso → `SAVINGS_JC_EDIT_DENIED`; el reporte cuadra.
- Migración + recovery en transacción revertida: definiciones y permisos exactos.
- Pruebas: `test-savings-jc-grid-browser` (1440 y 390, etapas nuevas de retiros, avisos y entrega),
  `test-savings-jc-import-browser`, `test-savings-jc-report-browser`, `test-savings-jc-yield-browser`,
  `test-savings-withdrawal-history-browser` (fila del Reporte JC sin documentos),
  `test-savings-saver-removal-browser`, `test-savings-jc-loans-edge` (23 comprobaciones),
  `test-pages-deployment`, convención de versión (38 contratos) PASS.

## Publicación

Publicado el 2026-12-16 con la orden del propietario
([evidencia](../qa/evidence/savings-jc-withdrawal-delivery/release.json)):

- `db-apply` PASS: en la misma transacción, lectores iguales (411 personas, 230 retiros, 1 entregable,
  Historial 3 filas, Flujo de efectivo idéntico), filas sin cambio, permisos: las funciones públicas
  nuevas sólo para `authenticated`, el ayudante sin acceso de clientes.
- `db-verify` PASS: sin permiso → `SAVINGS_JC_EDIT_DENIED`, sin escrituras.
- `edge-deploy` PASS (`savings-jc-loans` v1, verify_jwt, fuente verificada, 0 secretos);
  `edge-verify` PASS (CORS sutiapp.com, anónimo 401, cuerpo inválido 400, persona desconocida 409,
  persona real 200, 0 escrituras).
- main `8d5f47f`, Pages PASS, sutiapp.com sirve v2026121604 (`SutiApp.html` y `sw.js`).
- En vivo, sólo lectura (`scripts/test-savings-jc-withdrawal-delivery-live.js pending`): ventana de
  940 px con «¿Seguirá ahorrando?», revisión de préstamos 200 (la persona tiene un préstamo con saldo
  atrasado: aviso visible, no bloquea, decisión 1), un solo botón «Marcar entregado» en la solicitud
  aprobada; 0 escrituras.
- `deliver --confirm-delivery --folio=<folio>`: la solicitud aprobada (Parcial, sigue ahorrando) quedó
  entregada el 2026-12-16 por la cuenta de administración de prueba. La primera corrida escribió bien
  pero su comprobación posterior falló: contaba los pagos con un `id` que dentro de la subconsulta era
  el del movimiento, no el de la solicitud (0 en vez de 1). Se corrigió la consulta y se agregó
  `deliver-verify` (sólo lectura), que dio PASS: solicitud `SETTLED` con origen `SAVINGS_JC_REPORT`,
  un solo pago de capital por el importe, auditoría `SETTLE`, una entrada sin ajuste, renglón en la
  columna Retiros («Completado»), saldo del reporte = ledger, aparece en Historial de retiros y en el
  Flujo de efectivo de diciembre, inscripción `ACTIVE`.
- En vivo después (`... delivered`): mismo renglón, sin botón «Marcar entregado»; 0 escrituras.

Pasos: `scripts/release-savings-jc-withdrawal-delivery.js`: `db-preflight` → `db-rehearsal` →
`db-apply` → `db-verify` → `edge-deploy` → `edge-verify` → push a main (Pages) →
`scripts/test-savings-jc-withdrawal-delivery-live.js pending` →
`deliver --confirm-delivery --folio=<folio>` → `deliver-verify --folio=<folio>` →
`scripts/test-savings-jc-withdrawal-delivery-live.js delivered`.

## Limitaciones conocidas

- La regla de SICOF sobre retiros extraordinarios lee sólo solicitudes, no las capturas del Reporte JC.
- La app del ahorrador no muestra «¿Seguirá ahorrando?» de los retiros capturados en el Reporte JC.
- La entrega desde el Reporte JC entrega sólo capital.

## Reversión

Frontend: revertir el commit y subir la versión. Edge:
`node scripts/release-savings-jc-withdrawal-delivery.js edge-rollback --confirm-rollback`. Base de
datos: `node scripts/release-savings-jc-withdrawal-delivery.js db-recovery --confirm-recovery`
(restaura las cuatro definiciones exactas, quita las funciones nuevas y la tabla de respaldo; conserva
columnas y datos). Una entrega o una baja ya hechas no se deshacen con la reversión: se corrigen desde
la ventana (importe $0 quita un retiro) y la baja se revierte por separado.

## H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 RESULT

- Estado: PUBLISHED (2026-12-16).
- Alcance: puntos 1–7 aprobados; punto 8 no se hizo.
- Producción: migración `20261216000100` aplicada y verificada; Edge `savings-jc-loans` v1; main
  `8d5f47f`, v2026121604.
- Datos: la única solicitud de retiro aprobada y pendiente quedó entregada (2026-12-16, Parcial, sigue
  ahorrando); verificada en reporte, Historial de retiros y Flujo de efectivo.
- Pendiente: nada de este H. Limitaciones conocidas arriba.
