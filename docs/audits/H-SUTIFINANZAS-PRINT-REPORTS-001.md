# H-SUTIFINANZAS-PRINT-REPORTS-001

## PRE-CHANGE AUDIT — 2026-12-14

- Objetivo autorizado: sección nueva «Reportes para imprimir» en Admin › SUTIFINANZAS que reproduce los dos reportes QUERY del propietario en la hoja de Finanzas, con descarga a Excel lista para imprimir en hoja carta horizontal y márgenes ajustados. Inicio autorizado con «Sí, empieza a construirlo».
  - «Gasto por Secretaría»: Col1 = G (CLAVE SECRETARÍA), Col2 = H (SECRETARÍA).
  - «Gasto por Partida Presupuestal»: Col1 = AR (CLAVE PRESUPUESTAL), Col2 = AQ (PARTIDA PRESUPUESTAL).
  - Regla de la QUERY: TOTAL GASTADO = SUM(O) con `IFERROR(1*O;0)`; un mes por columna según el mes de AC; filtro `TRIM(TO_TEXT(BP))=año` y `UPPER(TRIM(TO_TEXT(BE)))=estatus` y `Col2 IS NOT NULL`; `GROUP BY Col1, Col2`; `ORDER BY Col1`. El «Total anual» es un FILTER sólo por año y estatus (no exige Col2).
- Decisiones del propietario (2026-12-14):
  - Estatus «Todos» además de Aprobado, Reembolso y Rechazado. Montos siempre con centavos, sin redondear.
  - Gastos sin fecha: nota al final del reporte con el monto (sólo si los hay).
  - Un Excel por reporte y «Descargar ambos en un solo Excel».
  - Datos sólo de lectura de «Gasto por secretaría», con las columnas de la QUERY. El diseño de Claude Design fue sólo una muestra: todo valor sale de la hoja real.
  - Los nombres repetidos se quedan repetidos, para que el área los corrija en la hoja.
  - Selector de año: sólo 2026 en adelante y sólo los años que existan en BP. Nunca 2025 ni anteriores.
  - Encabezado de mes «MES / AÑO» en dos renglones para todos los años.
  - Aviso en pantalla (no se imprime) de gastos sin año.
- Base aislada: origin/main 800e426 en la rama nueva `feat/sutifinanzas-print-reports`, carpeta `SutiApp-wt-sutifinanzas-reportes`. Sin cambios en main ni en `.tmp`.
- Línea base del Edge: `report.mjs` en origin/main no trae la línea de montos vacíos (`if(!present(r.amount))r.amount=0;`) que sí está desplegada desde v15 (vista v21). La rama parte de la copia desplegada (SHA bfee4485…650e) y de su prueba, para no revertir producción al desplegar.
- Archivos:
  - Edge `supabase/functions/sutifinanzas/report.mjs` e `index.ts`: acción nueva `PRINT_REPORTS`, con los mismos permisos que `LOAD`.
  - `app/sutifinanzas-print-reports.js` (modelo, Excel y carga) y `app/sutifinanzas-print-reports.jsx` (sección). Ambos nuevos.
  - `app/sutifinanzas-admin.jsx`: tres cambios mínimos.
  - `scripts/build-bundle.js`, `app/bundle.js`.
  - `scripts/test-sutifinanzas-print-reports.js` (nuevo) y `scripts/test-sutifinanzas.js` (la prueba ya desplegada).
  - `docs/architecture/architecture-overrides.json` y el registro derivado.
  - Este documento y `docs/AGENT_CHANGELOG.md`.
- Fuera de alcance: la tabla dinámica, sus filtros, su KPI y su botón «Exportar a Excel» no cambian. La hoja de Google no se toca (sólo lectura, `spreadsheets.readonly`). Sin Supabase financiero, sin migraciones, sin credenciales nuevas.
- Riesgos: columnas movidas en la hoja; encabezados duplicados o faltantes; celdas con error; claves numéricas contra claves de texto; nombres con saltos ocultos; fechas en número de serie o en texto; centavos; montos negativos o vacíos; años vacíos o en texto; respuesta vieja tras cambiar de sesión; texto con forma de fórmula en el Excel; impresión en más de una hoja o con «###».

## H-SUTIFINANZAS-PRINT-REPORTS-001 RESULT

- Status: PASS. PUBLICADO el 2026-12-14 con la autorización del propietario («haz commit push y publícalo»), después de revisar la vista local y los Excel con datos reales. Edge v22; main bec9e67 (5d25674 función + bec9e67 versión); Pages v2026121401; verificación en vivo PASS.
- Edge (`report.mjs`):
  - `printColumns` ubica las 8 columnas por su encabezado exacto y único en el renglón 1: Clave Secretaría, Secretaría, Gran total Comprobado, FECHA DEL GASTO, Partida presupuestal, Clave presupuestal, Estatus, AÑO. Si una columna se mueve en la hoja, la lectura la sigue; si falta o se repite, falla con `MISSING_HEADERS` / `AMBIGUOUS_HEADERS`.
  - `readPrintColumns` hace una lectura del renglón 1 y un `values:batchGet` de las 8 columnas (`UNFORMATTED_VALUE`, `SERIAL_NUMBER`). Devuelve los valores crudos con su número de renglón; no agrupa ni suma.
  - `loadReport` acepta sólo `LOAD` o `PRINT_REPORTS`, sin llaves extra. Permisos iguales a `LOAD`: `program_requests.read` + `admin_module_boundary(['sutifinanzas'],'read')`.
  - `readGoogle` y `LOAD` hacen la misma petición que antes.
- Navegador (`sutifinanzas-print-reports.js`):
  - Reproduce la QUERY: `TRIM`/`TO_TEXT`/`UPPER` de Sheets; monto `IFERROR(1*O;0)`; mes por AC (número de serie o texto d/m/aaaa); agrupación por el valor exacto de Col1 y Col2; orden por Col1 (números antes que texto, como Sheets).
  - El «Total anual» incluye las filas sin nombre (Col2 vacío) aunque no salgan como renglón.
  - Columnas de mes: del primer al último mes con gasto en ese año, con cualquier estatus.
  - Notas al pie sólo cuando aplican: gastos sin fecha, y gastos con fecha fuera de esos meses.
- Excel:
  - Una hoja por reporte; en el libro único, dos hojas.
  - Carta horizontal, ajustado a 1 página de ancho, centrado; márgenes 0.25" a los lados y 0.55" arriba y abajo.
  - Encabezado de tabla repetido en cada página; pie «Página N de M».
  - Montos numéricos con centavos y formato de pesos; ceros como «–».
  - Texto de la hoja siempre como texto: una celda con forma de fórmula no se ejecuta.
- Pantalla:
  - La sección va entre los indicadores y la tabla dinámica. Aparece aunque la carga de la tabla dinámica falle.
  - «Actualizar» recarga ambas partes.
  - Estados de carga, error con «Reintentar», vacío y aviso de gastos sin año.
  - Vista previa: 5 renglones, «+ N más en el Excel», Total anual y notas.
  - En teléfono las columnas se compactan sin cortar «TOTAL GASTADO».
- Source-of-truth verdict: SAFE. Google «Gasto por secretaría» sigue siendo la única autoridad. El reporte se calcula en memoria en cada consulta. El Excel es un derivado que el usuario pide y descarga; no se guarda en la app ni sirve de fuente de respaldo.
- Invariant verdict: PASS. Datos reales del 2026-12-14, leídos por el Edge publicado (1,562 filas). El repositorio es público: aquí van conteos y comprobaciones, no montos.

  | Estatus | Gastos | Renglones Secretaría | Renglones Partida |
  |---|---|---|---|
  | Aprobado | 1,298 | 21 | 36 |
  | Reembolso | 1 | 1 | 1 |
  | Rechazado | 4 | 3 | 3 |
  | Todos | 1,303 | 21 | 36 |

  - Aprobado 2026: el Total anual y los 14 totales por mes (Noviembre/2025 a Diciembre/2026) son iguales, al centavo, a la salida de la QUERY del propietario.
  - En cada estatus, los dos reportes tienen el mismo Total anual, y la suma de los meses más los gastos sin fecha da ese total.
  - Hay gastos sin fecha (salen en la nota) y ninguno con fecha fuera de los meses.
  - Hay 6 filas sin año (aviso en pantalla). Años ofrecidos: sólo 2026.
  - La vista local previa, que leyó valores ya formateados, difería por un centavo en dos meses; con los valores exactos del Edge esa diferencia desaparece.
- Build: `node scripts/build-bundle.js` → 186 archivos. Cambian sólo los fragmentos `sutifinanzas-print-reports.js` (nuevo), `sutifinanzas-print-reports.jsx` (nuevo) y `sutifinanzas-admin.jsx`; los demás quedan idénticos. Sin cambio de versión hasta publicar.
- Tests:
  - `node scripts/test-sutifinanzas-print-reports.js` PASS, con datos sintéticos. Cubre:
    - Edge: columnas por encabezado (también tras insertar una columna), encabezados faltantes o repetidos, celdas inválidas, la secuencia exacta de peticiones a Google, 403 → `GOOGLE_ACCESS_DENIED`, acciones y permisos.
    - Modelo: agrupación, orden, Todos, Rechazado, 2027, notas, sin año, años ≥ 2026, centavos.
    - Excel leído de vuelta: celdas, formatos, configuración de página, área de impresión, pie, texto con forma de fórmula.
  - `node scripts/test-sutifinanzas.js` PASS (contrato de `LOAD` sin cambio). `node scripts/test-sutifinanzas-export.js` PASS. `node --check report.mjs` PASS.
  - Impresión con Excel 16 (COM): cada hoja de los tres archivos reales mide 1 página, carta, horizontal, sin «###». PDFs revisados a ojo.
  - Navegador (Chrome, página de prueba con la red simulada, fuera del repositorio):
    - Resúmenes correctos en los 4 estatus; aviso, notas y pie correctos.
    - Las dos descargas del navegador tienen las mismas celdas, formatos, configuración de página y pie que los archivos generados en Node (477 y 1,209 celdas). La única diferencia es la hora de «Generado el».
    - Teléfono sin desborde horizontal. Estados de error y carga como en el diseño.
- Security: mismos permisos y frontera de módulo que `LOAD`; cuerpo de petición limitado y sin llaves extra; la cuenta de servicio sigue siendo `sutifinanzas-reader` con `spreadsheets.readonly`. Se descarta una respuesta que llega tarde tras cambiar de sesión o de contexto. ExcelJS se carga del archivo propio con SRI.
- Legacy impact: ninguno. La hoja de Google no se modifica.
- Unexpected files changed: ninguno.
- Known limitations:
  - El reporte de Partida (36 renglones) cabe en una hoja con letra impresa de unos 7 pt.
  - Si el área captura un año nuevo en BP (p. ej. 2027), aparece solo en el selector.
- Evidence: los archivos de Excel y PDF con datos reales y las capturas quedan fuera del repositorio (`tmp/` ignorado y carpeta temporal). No se guardaron filas financieras en el repositorio.

## Publicación (autorizada por el propietario el 2026-12-14)

Con `scripts/release-sutifinanzas-print-reports.js` (evidencia: `docs/qa/evidence/sutifinanzas-print-reports/release.json`, sólo conteos, comprobaciones y huellas):

1. `preflight` PASS (sólo lectura): pruebas PASS; Edge en producción v21, `verify_jwt` true; `index.ts` igual a origin/main y `report.mjs` igual a la línea base (SHA bfee4485…650e). Copia del Edge guardada fuera del repositorio (`../sutifinanzas-print-reports-private`).
2. `edge-compile` PASS: compila sin activar; la versión viva sigue en 21.
3. `edge-deploy` PASS: v21 → v22, `verify_jwt` true, fuentes leídas de vuelta iguales a las locales, sin cambios de secretos.
4. `edge-verify` PASS (sólo lectura):
   - Anónimo → 401. Llaves extra → 400. Acción desconocida → 400.
   - `LOAD` → 200 con 1,562 registros (sin cambio).
   - `PRINT_REPORTS` → 200 con 1,562 filas (~147 KB, < 1 s), columnas G, H, O, AC, AQ, AR, BE, BP en el renglón 1.
   - Comprobaciones del modelo con datos exactos: las del «Invariant verdict».
5. Frontend: versión 2026121401 en los 4 lugares. `test-admin-access-impersonation-global-permissions.js` y `test-pages-deployment.js` PASS; `build-pages-site.js` PASS (34 archivos).
6. Push a main (fast-forward 800e426 → bec9e67). Pages run 49466426891 success, incluidas sus verificaciones de backend y de producción. sutiapp.com sirve `sutiapp-v2026121401`.
7. Verificación en vivo en sutiapp.com, sólo lectura (`scripts/test-sutifinanzas-print-reports-live.js`, evidencia `browser-live.json`): PASS.
   - Carga v2026121401. La cuenta de administración controlada abre Admin › SUTIFINANZAS y ve «Reportes para imprimir».
   - Filtros: Todos, Aprobado (elegido), Reembolso, Rechazado. Años: sólo 2026.
   - Aviso de gastos sin año y notas iguales a los datos del Edge.
   - Los resúmenes de las dos tarjetas en los 4 estatus coinciden con el modelo calculado sobre los datos del Edge.
   - La tabla dinámica y su «Exportar a Excel» siguen en su lugar.
   - «Descargar ambos en un solo Excel» baja `SUTIFINANZAS_Reportes_Aprobado_2026.xlsx` con las hojas «Por Secretaría» y «Por Partida», carta horizontal a una página de ancho; Total anual y los 14 meses de cada hoja iguales al modelo.
   - 390 px sin desborde horizontal. Peticiones al Edge: sólo `PRINT_REPORTS` y `LOAD`; 0 escrituras; 0 errores de página. El Excel descargado se guardó fuera del repositorio.

Recovery:
- Edge: `node scripts/release-sutifinanzas-print-reports.js edge-rollback --confirm-rollback` vuelve a desplegar la copia guardada (v21).
- Frontend: revertir el commit.
- No hay datos que restaurar.

## ARCHITECT REVIEW

Verdict: APPROVED.

`PRINT_REPORTS` es una lectura nueva del mismo libro, con la misma cuenta de sólo lectura y los mismos permisos que `LOAD`; `LOAD` no cambió y su prueba de contrato sigue en PASS. El reporte se calcula en el navegador cada vez y no se guarda. El Excel es un derivado que pide el usuario. El despliegue partió de la copia viva del Edge (v21) y no de main, para no perder la línea de montos vacíos; preflight lo comprobó por huella antes de desplegar.

Owner decision: autorizada («haz commit push y publícalo», 2026-12-14).

## Ajuste publicado — todas las filas en pantalla (2026-12-14, v2026121402)

- Pedido del propietario: que el director de finanzas vea en pantalla todas las secretarías y todas las partidas sin descargar; las descargas se quedan. Propuesta aceptada: «hazlo así»; publicación: «haz commit push y publícalo».
- Cambio (sólo `app/sutifinanzas-print-reports.jsx` y su fragmento del bundle):
  - Cada tabla lista todos sus renglones. Se quitó «+ N más en el Excel». El pie dice «N secretarías · ordenadas por clave».
  - Cada tabla se desplaza dentro de su propio espacio, de casi el alto de la pantalla. Los títulos se quedan arriba y el «Total anual» abajo; la clave y el nombre siguen fijos a la izquierda.
  - Los nombres se ven completos, en dos líneas cuando no caben, sin «…».
- Sin cambios: Edge, Excel, filtros, descargas, tabla dinámica.
- Pruebas: `test-sutifinanzas*.js`, `test-admin-access-impersonation-global-permissions.js` y `test-pages-deployment.js` PASS. Bundle: cambia sólo el fragmento `sutifinanzas-print-reports.jsx` (186 archivos).
- Local (Chrome 1440×900 y 390×844, datos del Edge de hoy):
  - 19 y 36 renglones; ningún nombre cortado.
  - Con la tabla desplazada a la mitad y 300 px a la derecha, títulos, total y clave quedan a ≤1 px del borde.
  - Sin desborde en 390 px.
- Publicación: main af9be7a (función) + ebb2f4f (versión); Pages run 49476022971 success; sutiapp.com sirve `sutiapp-v2026121402`.
- En vivo (`scripts/test-sutifinanzas-print-reports-live.js https://sutiapp.com/ 2026121402`, sólo lectura): PASS.
  - Todas las comprobaciones anteriores, más todas las filas (19 y 36), nombres completos, y títulos y total fijos.
  - 0 escrituras, 0 errores.
- Recovery: revertir af9be7a y ebb2f4f (o volver a v2026121401). No hay datos que restaurar.
