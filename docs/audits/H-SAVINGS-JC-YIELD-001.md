# H-SAVINGS-JC-YIELD-001 — Columna «Rendimientos» del Reporte JC

Fecha: 2026-12-15 · Estado: PUBLISHED (orden del propietario: «sí, publícalo y haz commit push»)

## Problema

El Reporte JC (cuadrícula de Admin › Ahorro y Excel) exige que cada fila cumpla
`Saldo inicial + fechas − Retiros + Ajustes = saldo del ledger`. Los movimientos `YIELD_CREDIT` no
tenían columna aprobada, así que `savings_jc_private.report` los clasificaba como `UNSUPPORTED` y
fallaba de forma visible (`SAVINGS_JC_UNSUPPORTED_MOVEMENT`, H-SAVINGS-JC-REPORT-001). En cuanto se
abonara el rendimiento de julio–diciembre 2026, la cuadrícula, el Excel, la plantilla y el importador
dejarían de funcionar.

## Decisión del propietario

2026-12-15: «prepara la columna Rendimientos del Reporte JC» (después de que se le advirtió que abonar
el semestre rompería el reporte). La presentación sigue la decisión de ADR-126 (cada rendimiento con
su periodo): una columna de sólo lectura por semestre desde julio 2026, rotulada «Rendimientos
jul–dic 2026», «Rendimientos ene–jun 2027», …, entre las fechas y Retiros.

## Autoridad y datos

- Autoridad: el ledger (`savings_transactions`). La celda de un semestre es la suma de sus
  `YIELD_CREDIT` (`component='YIELD'`, `direction='CREDIT'`), ligados a su periodo por la llave de
  `admin_confirm_savings_period_yield`: `PERIOD_YIELD:<periodo>:<persona>`.
- Estado de la celda: cerrada si el periodo abonó o excluyó a la persona (`savings_yield_allocations`
  en `CREDITED`/`EXCLUDED`, periodo `productive_enabled`) o si ya tiene movimientos; si no,
  «Pendiente» (aún no se calcula o está en revisión). Mismo criterio que la proyección del ahorrador
  (`annual.closed`), así que la ficha roja y el reporte dicen lo mismo.
- Columnas: cada semestre desde 2026-S2 hasta el semestre de hoy (hora de Sonora), más cualquier
  semestre que ya tenga rendimiento abonado.
- Nueva identidad, al centavo: `Saldo inicial + fechas + Rendimientos − Retiros + Ajustes = saldo`.
  El saldo inicial ya incluye el rendimiento al 30 jun 2026 de la hoja de Google (apertura
  certificada), que no se vuelve a sumar.
- Un `YIELD_CREDIT` sin periodo reconocible y `HOLD_SETTLEMENT` siguen sin columna: el reporte sigue
  fallando de forma visible en vez de esconderlos.

## Cambios

- Migración `20261215000200_savings_jc_yield` (con recovery): sólo reemplaza
  `savings_jc_private.report(uuid)` por sustitución exacta sobre la definición viva revisada
  (md5 `1780db9e8e4d7347dad71bec132270cf`, guardia de deriva), guarda la definición anterior en
  `savings_jc_private.yield_column_backup` (privada, sin acceso de clientes) y comprueba que el
  reporte completo se construye antes de confirmar. Nuevo en la respuesta: `yields` (`key`, `label`)
  y, por persona, `rendimientos` y `rend_periodos` (sólo semestres cerrados). Sin cambios de tablas,
  movimientos, saldos, escritores ni permisos; los envoltorios públicos (`get_admin_savings_jc_report`,
  `get_admin_savings_jc_grid`, `get_admin_savings_jc_amount_report`) no cambian.
- Edge `savings-jc-report`: columna por semestre en la hoja Ahorro (número o «Pendiente» en ámbar),
  fórmula `F + SUM(fechas) + SUM(rendimientos) − Retiros + Ajustes` (SUM ignora «Pendiente»), total,
  nota en el encabezado y renglones en Notas. Acepta también la respuesta anterior (sin `yields`):
  el Excel queda idéntico al de hoy.
- `app/savings-jc-grid.jsx`: la misma columna, de sólo lectura, con total y leyenda de «Pendiente».
- `app/savings-jc-import.js`: «Rendimientos …» se informa como «Se toma del sistema» al importar el
  Excel completo (nunca se importa).
- Bundle v2026121503 (`SutiApp.html`, `sw.js`).

## Evidencia

- Réplica privada de producción (`scripts/test-savings-jc-yield-replica.js`, 416 personas, 17 fechas):
  - Antes de abonar: reporte, cuadrícula y reporte con «Monto a Ahorrar» idénticos a los actuales salvo
    las llaves nuevas; una columna «jul–dic 2026» en «Pendiente» para todos; el Excel actual (Edge hoy
    desplegada) sigue funcionando con la respuesta nueva; el Excel nuevo es el de hoy más la columna;
    el Excel completo importado sin cambios da 0 cambios.
  - Semestre abonado con los escritores reales (periodo, apertura de retiro, vista previa,
    confirmación) y una tasa de PRUEBA: 247 personas con rendimiento, 141 cerradas en $0.00, 28 en
    revisión («Pendiente»). La definición anterior rechaza el reporte (`SAVINGS_JC_UNSUPPORTED_MOVEMENT`);
    la nueva cuadra al centavo, cada celda coincide con el ledger y el resto del reporte no cambia. El
    Excel de la Edge actual ya no cuadra (por eso la Edge nueva va antes del abono).
  - Recovery restaura la definición exacta; volver a aplicar funciona.
- Navegador sintético (`scripts/test-savings-jc-yield-browser.js`, 1440 y 390): encabezado entre la
  última fecha y Retiros; $512.30 / $0.00 / «Pendiente»; total; Saldo (HOY) incluye el rendimiento;
  sólo lectura; la captura de una fecha conserva el rendimiento; respuesta anterior = tabla anterior.
- Ensayo del script de publicación contra la réplica: db-preflight, db-apply, db-verify y db-recovery
  PASS.
- Regresión: `test-savings-jc-grid-browser`, `test-savings-jc-import-browser`,
  `test-savings-jc-report-browser`, convención de versión (38 contratos) PASS.

## Publicación

Publicado el 2026-12-15 con la orden del propietario. `db-preflight` PASS (definición viva = revisada,
0 rendimientos abonados, 411 personas); `edge-compile` PASS; `db-apply` PASS (en la misma transacción el
reporte quedó idéntico salvo las llaves nuevas, filas sin cambio, permisos iguales, 411 celdas «Pendiente»);
`edge-deploy` PASS (`savings-jc-report` v2 → v3, verify_jwt, respaldo de v2 en la carpeta privada);
`db-verify` PASS (columna «jul–dic 2026», todos cuadran, sin permiso → `SAVINGS_REPORT_DENIED`, sin
escrituras). main c12411a, Pages PASS. En vivo (sólo lectura) `test-savings-jc-yield-live.js published`
PASS: v2026121503, la cuadrícula muestra la columna entre las fechas y Retiros (411 «Pendiente»); el
Excel de la Edge desplegada trae la misma columna y sus 411 renglones cuadran al centavo; el archivo se
borró al terminar; 0 escrituras, 0 errores.

Pasos usados:

`scripts/release-savings-jc-yield.js`: `db-preflight` → `edge-compile` → `db-apply` → `edge-deploy` →
`db-verify` → push a main (Pages) → `scripts/test-savings-jc-yield-live.js published`.
El orden entre migración y Edge es indiferente (cada una acepta a la otra), pero ambas deben estar
publicadas antes de abonar el semestre.

## Reversión

Frontend: revertir el commit y subir la versión. Edge: volver a desplegar el respaldo guardado por
`edge-deploy` en la carpeta privada (o la versión de `origin/main` anterior). Base de datos:
`node scripts/release-savings-jc-yield.js db-recovery --confirm-recovery` (restaura la definición
exacta, borra la tabla de respaldo, no toca datos). Ojo: con el semestre ya abonado, la definición
anterior vuelve a rechazar el reporte; revertir sólo antes de abonar o junto con una corrección.
