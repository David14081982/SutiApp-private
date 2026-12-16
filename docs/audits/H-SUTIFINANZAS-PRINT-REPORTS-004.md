# H-SUTIFINANZAS-PRINT-REPORTS-004 — Barra de desplazamiento visible en las tablas de los reportes

Fecha: 2026-12-16 · Rama: `feat/sutifinanzas-print-scrollbars` (desde origin/main 12f72d7) ·
Antecedente: [H-SUTIFINANZAS-PRINT-REPORTS-003](H-SUTIFINANZAS-PRINT-REPORTS-003.md).

> El repositorio es público: este documento y la evidencia guardan conteos y comprobaciones, nunca importes.

## Orden del propietario (2026-12-16)

«ya lo vi, se ve bien, agrega una barra de desplazamiento en cada tabla de estas que estamos haciendo»:
las dos tablas de «Reportes para imprimir» (Gasto por Secretaría y Gasto por Partida Presupuestal).

## AUDIT / AUTHORITY

- Causa: `SutiApp.html` esconde todas las barras de desplazamiento de la app
  (`::-webkit-scrollbar{width:0;height:0}`). Las tablas ya se desplazaban por dentro (vertical y
  horizontal), pero sin barra visible.
- Antecedente en la app: el Reporte JC de Ahorro (`app/savings-jc-grid.jsx`) ya muestra su barra con el
  mismo método (estilo propio de la barra sobre su contenedor + `scrollbar-color` para Firefox).
- Sin cambio de datos, permisos ni servidor (Edge `sutifinanzas` sigue en v23). La tabla dinámica y
  el resto de SUTIFINANZAS no cambian. La lista del acordeón no lleva barra: abre completa (orden del
  propietario en 003).

## PLAN

- `app/sutifinanzas-print-reports.jsx`: sólo CSS sobre `.sfp-scroll` (el contenedor de cada tabla):
  barra de 12 px vertical y horizontal, riel `#F6F2EF`, barra `#8F847C` (contraste ≥ 3:1 con el riel),
  `#6B6560` al pasar el mouse; en navegadores sin `::-webkit-scrollbar` (Firefox),
  `scrollbar-color` con los mismos colores. La barra aparece sólo cuando hay algo que desplazar.
- iPhone/iPad (Safari iOS) no permite barras con estilo propio: ahí sigue el indicador del sistema,
  que aparece al desplazar.
- `scripts/test-sutifinanzas-print-reports-live.js`: Chrome sin `--hide-scrollbars` (Playwright lo
  pone por defecto y esconde toda barra); nueva verificación `visibleScrollbars` (cada tabla que
  desborda muestra su barra en 1440 y 390 px); la medición de «Total anual» fijo se hace contra el área
  visible de la tabla (con la barra horizontal, el borde exterior queda 12 px abajo).

## VERIFY (local, antes de publicar)

- Pruebas PASS: `test-sutifinanzas-print-reports.js`, `test-sutifinanzas.js`,
  `test-sutifinanzas-export.js`, `test-pages-deployment.js`.
- Bundle: sólo cambia el bloque `sutifinanzas-print-reports.jsx` (186 archivos).
- Navegador local (respuesta del Edge v23, Chrome sin `--hide-scrollbars`), 1440 y 390 px:
  - Código nuevo: las dos tablas con barra vertical 12 px y horizontal 12 px; encabezado, Clave y
    «Total anual» siguen fijos; 0 errores; la página no se desborda a lo ancho.
  - Control con el código publicado (v2026121601): barras de 0 px en las dos tablas (el problema).
  - La lógica nueva de la prueba en vivo pasa con el código nuevo y falla (`NO_*_BAR`) con el
    publicado; la medición corregida de «Total anual» da 0 px en ambos (la anterior daba 13 px con
    barra).

## Publicación (2026-12-16, autorizada por el propietario)

Sólo app (el Edge `sutifinanzas` sigue en v23, sin cambios).

- Commit `83596cc` (cambio) y `a09238c` (versión v2026121602 en los cuatro lugares), push a main.
- GitHub Pages run `49837331457`: success. `https://sutiapp.com/sw.js` sirve `sutiapp-v2026121602`.
- Primera corrida de la prueba en vivo: el sitio pasó todo hasta `phone390`, pero el paso nuevo de
  barras en celular midió 0 tablas: a 390 px el módulo de Admin se vuelve a montar y recarga sus datos,
  y la prueba midió antes de que aparecieran. Ajuste sólo de la prueba: esperar las dos tablas antes de
  medir. Una segunda corrida se detuvo al entrar a Admin (un elemento tapó el clic, pasajero).
- Tercera corrida `node scripts/test-sutifinanzas-print-reports-live.js https://sutiapp.com/ 2026121602`:
  PASS en las 16 verificaciones (nueva `visibleScrollbars`: las dos tablas con barra vertical y
  horizontal de 12 px en 1440 y en 390 px), acciones del Edge sólo `PRINT_REPORTS_V2` y `LOAD`,
  0 escrituras, 0 errores, renglones mostrados [18, 39] (la hoja cambió desde 003; pantalla = modelo).
  Evidencia: `docs/qa/evidence/sutifinanzas-print-reports/browser-live-2026121602.json` (sin importes).

Rollback: `git revert a09238c 83596cc`, subir la versión de nuevo en los cuatro lugares y publicar
(el Edge no cambia).

```text
H-SUTIFINANZAS-PRINT-REPORTS-004 RESULT
Status: PUBLISHED — v2026121602 (main a09238c), Pages 49837331457, prueba en vivo PASS
Files changed: app/sutifinanzas-print-reports.jsx; app/bundle.js (generado);
  scripts/test-sutifinanzas-print-reports-live.js; docs (esta auditoría y bitácora)
Source-of-truth verdict: PASS — sin cambios de fuente ni de servidor
Invariant verdict: PASS — sólo CSS del contenedor de las dos tablas
Build: PASS — bundle regenerado, sólo el bloque del reporte
Tests: PASS
Security: NOT APPLICABLE — sin cambios de permisos ni de servidor
Legacy impact: NONE
Unexpected files changed: none
Known limitations: Safari de iPhone/iPad no admite barra con estilo propio (muestra la del sistema al desplazar)
Evidence: pruebas locales; docs/qa/evidence/sutifinanzas-print-reports/browser-live-2026121602.json
```
