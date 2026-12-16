# H-SUTIFINANZAS-PRINT-REPORTS-003 — Totales en rojo y lista de gastos sin fecha de transferencia

Fecha: 2026-12-16 · Rama: `feat/sutifinanzas-print-undated-detail` (desde origin/main 2971d56) ·
Antecedente: [H-SUTIFINANZAS-PRINT-REPORTS-002](H-SUTIFINANZAS-PRINT-REPORTS-002.md).

> El repositorio es público: este documento y la evidencia guardan conteos y comprobaciones, nunca importes.

## Orden y decisiones del propietario (2026-12-16)

- Confirmó que «TOTAL GASTADO» de cada renglón incluye los gastos sin fecha en BK aunque no se
  repartan en los meses, y pidió marcar en rojo ese importe en los renglones que no se repartieron
  completos «por falta de esa información».
- Aprobó: sólo el importe de «TOTAL GASTADO» en rojo (no todo el renglón); la frase extra en la nota
  «Los importes en rojo incluyen estos gastos.».
- Rechazó: «Total anual» en rojo («esto no, déjalo como está») y cambiar los colores de la nota («el
  formato de la nota en colores déjalo como ya está»).
- Pidió que la nota sea «estilo acordeón» para que la lista de filas sin BK no llene la pantalla.
  Aprobó la propuesta: cerrada al entrar con «Ver los N gastos ▾»; abierta, la lista completa por fila
  de la hoja con Fila · Clave · Secretaría/Partida · (Estatus sólo con «Todos») · Importe; «Ocultar ▴».
  Excel: sin lista (no hay acordeón), sólo la nota con la frase extra y los importes en rojo.

## AUDIT / AUTHORITY

Sin cambio de datos ni de servidor: misma acción `PRINT_REPORTS_V2` (Edge v23), misma fuente de sólo
lectura. Sólo cambia la presentación en `app/sutifinanzas-print-reports.{js,jsx}`. En Admin no aplica
la capa de tamaño de texto (`data-text-size` es indefinido en la pestaña admin), así que el enlace del
acordeón va al final de la nota sin agrandarse.

## PLAN

- Modelo: cada renglón acumula `undated` (importe sin fecha en BK); `hasUndated(line)` (al centavo)
  decide el rojo; el reporte trae `undatedRows` (cada gasto sin fecha en BK del filtro, por fila de la
  hoja, con clave, nombre, estatus e importe; también los de importe 0 y los sin nombre). La frase extra
  sólo se agrega si algún renglón quedó en rojo.
- Pantalla: «TOTAL GASTADO» en rojo (#B42318, el rojo de error de la app) con `aria-label` que lo
  explica; nota con el mismo gris; botón `aria-expanded`/`aria-controls` y lista `role="table"` oculta
  con `hidden`. En celular el estatus va debajo del nombre para no partir palabras.
- Excel: fuente roja en «TOTAL GASTADO» de esos renglones; «Total anual» y nota sin cambio de formato.

## VERIFY (local, antes de publicar)

- Pruebas PASS: `test-sutifinanzas-print-reports.js` (rojo sólo en renglones con gastos sin BK, lista
  en orden de fila, lista de Partida con la partida, frase sólo si hay renglón en rojo, XLSX con fuente
  roja y «Total anual» sin rojo), `test-sutifinanzas.js`, `test-sutifinanzas-export.js`,
  `test-pages-deployment.js`, `test-admin-access-impersonation-global-permissions.js`.
- Bundle: sólo cambian los bloques `sutifinanzas-print-reports.js` y `.jsx` (186 archivos).
- Navegador local con la respuesta del Edge v23 (1440 y 390 px), los cuatro estatus y las dos tarjetas:
  renglones en rojo = modelo (Aprobado: 7 de 18 secretarías, 18 de 36 partidas; Todos: 8 y 19;
  Rechazado: 2 y 2; Reembolso: 0), «Total anual» nunca en rojo, notas iguales al modelo, enlace «Ver
  los N gastos ▾» (Aprobado 79, Todos 83, Rechazado 4, Reembolso sin enlace), lista cerrada al entrar,
  abre con todas las filas iguales al modelo y cierra; Excel combinado con los mismos renglones en
  rojo y la nota con la frase; 0 errores; sin desbordamiento a 390 px (lista incluida).

## Publicación (2026-12-16, autorizada por el propietario)

Sólo app (el Edge `sutifinanzas` sigue en v23, sin cambios).

- Commit `930dc83` (cambio) y `26428c6` (versión v2026121601 en los cuatro lugares), push a main.
- GitHub Pages run `49831592198`: success. `https://sutiapp.com/sw.js` sirve `sutiapp-v2026121601`.
- `node scripts/test-sutifinanzas-print-reports-live.js https://sutiapp.com/ 2026121601`: PASS en las
  15 verificaciones (incluidas `redTotals` y `undatedAccordion`), acciones del Edge sólo
  `PRINT_REPORTS_V2` y `LOAD`, 0 escrituras, 0 errores, renglones mostrados [18, 36], lista del acordeón
  con 79 gastos en cada tarjeta (Aprobado).
  Evidencia: `docs/qa/evidence/sutifinanzas-print-reports/browser-live-2026121601.json` (sin importes).

Rollback: `git revert 26428c6 930dc83`, subir la versión de nuevo en los cuatro lugares y publicar
(el Edge no cambia).

```text
H-SUTIFINANZAS-PRINT-REPORTS-003 RESULT
Status: PUBLISHED — v2026121601 (main 26428c6), Pages 49831592198, prueba en vivo PASS
Files changed: app/sutifinanzas-print-reports.{js,jsx}; app/bundle.js (generado); scripts/test-sutifinanzas-print-reports.js;
  scripts/test-sutifinanzas-print-reports-live.js; docs (esta auditoría y bitácora)
Source-of-truth verdict: PASS — sin cambios de fuente ni de servidor
Invariant verdict: PASS — sin escrituras, sin caché, sin fallback
Build: PASS — bundle regenerado, sólo los dos bloques del reporte
Tests: PASS
Security: NOT APPLICABLE — sin cambios de permisos ni de servidor
Legacy impact: NONE
Unexpected files changed: none
Known limitations: el propietario cuenta 85 celdas vacías en BK para 2026 y la app 83 (Todos); la lista del acordeón muestra cada fila para compararlas
Evidence: pruebas locales; docs/qa/evidence/sutifinanzas-print-reports/browser-live-2026121601.json
```
