# H-SAVINGS-YIELD-PERIODS-001 — Rendimiento separado por periodo

Fecha: 2026-12-15 · ADR-126 · Sólo presentación: no cambia saldos, cálculos, base de datos, permisos ni flujos.

## Problema

La tarjeta roja de Admin › Ahorro › Personas mostraba «Rendimiento incluido» como una sola cifra sin
fecha. Ese rendimiento llegó con el saldo certificado de la hoja de Google (movimiento `REGULARIZATION`
del 2026-09-06) y cubre hasta el 30 jun 2026 (`savings_participants.historical_yield_reconciled_through`).
Quien lo veía creía que era lo ganado de julio a diciembre. Todavía no hay un semestre abonado por la
SutiApp: `savings_yield_periods` está vacío y no existe ningún `YIELD_CREDIT`.

## Decisión del propietario (2026-12-15)

Aprobó la imagen de la propuesta («sí, prepáralo así») y pidió publicarla («al terminar publícalo y haz
commit push»):

1. La tarjeta roja deja «Capital» y abajo un recuadro «RENDIMIENTOS POR PERIODO»: «Rendimiento al 30 jun
   2026» y una línea por cada semestre posterior: el monto si ya se abonó («Abonado al cierre del
   semestre»), «$0.00 · Sin rendimiento en este periodo» si se cerró sin rendimiento para esa persona, o
   «PENDIENTE · Se calcula al cierre del semestre» mientras no se cierre. Debajo: «Los rendimientos
   abonados ya están sumados en el saldo actual».
2. Las mismas líneas en «Importes que verá el ahorrador» (Publicación de Ahorro).
3. En la pantalla del ahorrador, el semestre en curso dice «Se calcula al cierre del semestre» en vez de «—».

El expediente antiguo («Tiene ahorrado», `Detail`/`NativeDetail` en `savings-panel-admin.jsx`) ya no se
monta en ninguna pantalla; no se modificó.

## Fuente de los montos

No se calcula nada nuevo. `window.SavingsYieldBreakdown.lines(projection,total)`
(`app/savings-period-breakdown.jsx`) lee la proyección del ahorrador
(`get_admin_savings_publication_account_preview`, permiso `savings.read`, la misma que ya ve el ahorrador):

- `period_balances`: rendimiento que permanece por origen (`OPENING` = hoja anterior, `AAAA-S#` =
  semestre abonado), ya neto de retiros atribuidos.
- `annual`: si cada semestre posterior está cerrado (`closed`) y su monto aprobado.

El desglose sólo se ofrece si las líneas suman al centavo el rendimiento del saldo
(`balances.yield_amount`) y ningún rendimiento está sin atribuir (`UNALLOCATED_*` o `remaining` nulo). Si
no cuadra se muestra «Rendimiento total · Desglose por periodo pendiente de conciliar»; si la proyección no
se puede leer, «Rendimiento total» y la ficha sigue funcionando.

## Evidencia

- Producción, sólo lectura (2026-12-15): los 411 ahorradores dan un desglose que cuadra al centavo, 0
  sin cuadrar; 390 con jul–dic 2026 pendiente; proyección ~18 ms por persona.
- `scripts/test-savings-yield-periods-browser.js` (datos sintéticos, red bloqueada) PASS: casos de suma
  y redondeo, tarjeta roja 1440/390, abonado, sin rendimiento, sólo pendiente, por conciliar, lectura
  fallida, sin saldo, vista previa de Publicación y pantalla del ahorrador.
  Evidencia: `docs/qa/evidence/savings-yield-periods/`.
- Regresión PASS: Eliminar de Ahorro, Historial de retiros, Aportaciones automáticas, Importar JC y la
  convención de versión. `test-savings-self-actions-browser.js` ya fallaba antes de este cambio (mismo
  fallo con el código anterior).
- Los mocks de `test-savings-saver-removal-browser.js` y `test-savings-withdrawal-history-browser.js`
  responden ahora la nueva lectura (`null`: la tarjeta muestra el total).

## Publicación

2026-12-15: main c5bc3cd (push fast-forward), Pages PASS, bundle v2026121502. Verificación en vivo de
sólo lectura (`scripts/test-savings-yield-periods-live.js`, evidencia `browser-published.json`) PASS:
8 fichas abiertas, las 8 con «RENDIMIENTOS POR PERIODO» y «Rendimiento jul–dic 2026 · PENDIENTE», 5 con
«Rendimiento al 30 jun 2026», 0 con «Rendimiento incluido», 8 lecturas de la proyección sin error, 0
escrituras, 0 errores.

## Reversión

Revertir el commit del frontend y publicar un bundle con versión nueva. No hay migración ni Edge.

## Pendiente

Cuando se abone el semestre jul–dic 2026, el Reporte JC fallará con `SAVINGS_JC_UNSUPPORTED_MOVEMENT`
hasta agregarle una columna «Rendimientos» (decisión pendiente del propietario).
