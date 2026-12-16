# H-SUTIFINANZAS-PRINT-REPORTS-002 — Meses por «Fecha de transferencia/factura» (BK)

Fecha: 2026-12-15 · Rama: `feat/sutifinanzas-print-transfer-date` (desde origin/main 8f92d37) ·
Antecedente: [H-SUTIFINANZAS-PRINT-REPORTS-001](H-SUTIFINANZAS-PRINT-REPORTS-001.md).

> El repositorio es público: este documento y la evidencia guardan conteos, comprobaciones y hashes,
> nunca importes del sindicato.

## Orden y decisiones del propietario (2026-12-15)

- «Quiero que en vez de la columna AC "FECHA DEL GASTO" sea la columna "BK" "Fecha de
  transferencia/factura" para todos estos informes que realizaste». Si un gasto tiene estatus en BE
  («Aprobado u otro») y BK vacía, va en nota, «de la misma forma» que la nota de gastos sin fecha
  (incluidos en el Total anual, en ningún mes).
- «Vas a hacer en la forma como actualmente se contempla»: el agente resolvió sus propias preguntas
  conforme al comportamiento vigente:
  1. Fecha de BK fuera del año: igual que hoy. Columnas del primer al último mes con fecha (ventana
     enero del año anterior–diciembre del año); fuera de la ventana → nota «fuera de estos meses».
     Fechas mal capturadas se toman como están; las corrige el área en la hoja.
  2. Nota: misma forma que la vigente (sólo importe, sin lista de filas), en pantalla y en cada Excel.
  3. Rechazados y Reembolso: incluidos («Aprobado u otro»); la nota sigue el filtro de Estatus. En
     «Todos» entran también los gastos sin estatus, como hoy.
  4. Alcance: sólo los dos reportes para imprimir y sus tres descargas de Excel. Cifras superiores y
     tabla dinámica siguen con «FECHA DEL GASTO».
- Texto: «El encabezado deberá ser "Fecha de transferencia"» → el propietario eligió la **opción A**:
  la app escribe «fecha de transferencia»; la hoja no se toca (renombrar BK la haría idéntica a BO
  «Fecha de transferencia» y detendría el reporte). Retirada la línea extra propuesta
  («Meses según…»): el formato queda como hoy.

## AUDIT

- Fuente única: Google «Gasto por secretaría» (sólo lectura, cuenta `sutifinanzas-reader`). Sin copia,
  caché persistente ni fallback.
- Fila 1 leída (2026-12-15): `Fecha de transferencia/factura` aparece una sola vez (BK). BO se llama
  `Fecha de transferencia` (bloque de Reembolso) y no coincide con el encabezado exacto de BK.
- Formatos en BK para AÑO 2026: 923 con fecha día-primero y 299 como texto ISO
  (`2026-10-05T00:00:00.000Z`, desde octubre). El modelo anterior no leía el texto ISO: se agrega, y la
  fecha escrita es la fecha (la medianoche UTC no se corre al día anterior en Hermosillo).
- Contrato publicado: la app v2026121402–v2026121503 llama `PRINT_REPORTS` y exige `version:1` con el
  campo `date`. Cambiar esa acción en sitio rompería la app publicada durante la publicación.

## AUTHORITY

Sin cambio de autoridad: misma hoja, mismas reglas QUERY del propietario (año BP, estatus BE, grupos
G/H y AR/AQ, importe O). Sólo cambia de qué columna sale el mes. Cero escrituras en Google o Supabase.

## PLAN

- Edge `sutifinanzas`: acción nueva `PRINT_REPORTS_V2` (payload `version:2`, campo `transferDate`,
  columnas localizadas por encabezado exacto: G, H, O, **BK**, AQ, AR, BE, BP). `PRINT_REPORTS` (v1, AC)
  y `LOAD` quedan idénticos: la app publicada sigue funcionando durante la publicación y un rollback de
  la app no requiere tocar el Edge. Mismos permisos (`program_requests.read` + frontera del módulo).
- App: `sutifinanzas-print-reports.js` llama `PRINT_REPORTS_V2`, exige `version:2`, lee el mes de BK
  (serial, día-primero o ISO) y cambia el texto de las dos notas:
  «Nota: gastos sin fecha de transferencia (columna BK) por $X. Están incluidos en el Total anual, pero
  en ningún mes.» y «Nota: gastos con fecha de transferencia fuera de estos meses por $X. …».
- Sin cambios visuales fuera del texto de la nota (regla 15): mismas tarjetas, columnas, filtros y Excel.

## RISK

- Compatibilidad: v1 intacto (verificado en `edge-verify`); v2 difiere de v1 sólo en la columna del mes,
  fila por fila.
- Rollback: app → revertir el commit y republicar (sigue habiendo v1 en el Edge); Edge →
  `node scripts/release-sutifinanzas-print-transfer-date.js edge-rollback --confirm-rollback`
  (copia en `../sutifinanzas-print-transfer-date-private`, fuera de git).
- Si alguien renombra BK, el reporte se detiene con «no se encuentra la columna «Fecha de
  transferencia/factura»» en vez de leer BO.

## VERIFY (local, antes de publicar)

- Pruebas: `test-sutifinanzas-print-reports.js` (v1 AC sin cambio, v2 BK nunca BO, BK renombrada →
  error visible, permisos por acción, acciones heredadas `toString`/`__proto__` rechazadas, formatos de
  BK, nota por estatus incluido Rechazado), `test-sutifinanzas.js`, `test-sutifinanzas-export.js`,
  `test-pages-deployment.js`, `test-admin-access-impersonation-global-permissions.js`: PASS.
- Bundle: sólo cambian los bloques `sutifinanzas-print-reports.js` y `.jsx` (186 archivos).
- Vista previa con datos reales (fuera del repositorio): carga actual del Edge (v1) + BK leída hoy de la
  hoja, alineadas por número de fila: 1,567 filas, 0 diferencias de estatus y de año.
  AÑO 2026 sin fecha en BK: Todos 83 · Aprobado 79 · Reembolso 0 · Rechazado 4 (los 4 rechazados no
  tienen fecha). Total anual idéntico al de AC en los cuatro estatus; meses noviembre 2025 → diciembre
  2026 igual que con AC (15 gastos 2026 con BK en noviembre/diciembre 2025); nada fuera de la ventana.
- Navegador local (1440 y 390 px): los cuatro estatus en ambas tarjetas coinciden con el modelo
  (encabezados de mes, Total anual, cada mes, notas); el Excel combinado trae las mismas notas y meses;
  sólo se llama `PRINT_REPORTS_V2` (nunca `PRINT_REPORTS`); 0 errores; sin desbordamiento a 390 px.
- `preflight` del script de publicación PASS (sólo lectura): Edge en producción v22, `verify_jwt` true,
  igual a origin/main (SHA 48f0068a…94b2); copia guardada fuera del repositorio.

## Publicación (2026-12-15, orden del propietario «haz commit push y publícalo»)

1. `edge-compile` PASS: producción siguió en v22.
2. `edge-deploy` PASS: v22 → v23, `verify_jwt` true, fuentes leídas de vuelta iguales a las locales,
   sin cambios de secretos.
3. `edge-verify` PASS (datos reales): anónimo 401; llaves extra, acción desconocida y `toString` 400;
   `LOAD` 200 (1,567 registros); `PRINT_REPORTS` v1 200 con el contrato intacto (AC); `PRINT_REPORTS_V2`
   200 con BK, 1,567 filas, idéntico a v1 salvo la columna del mes fila por fila. AÑO 2026 sin fecha en
   BK: Todos 83 · Aprobado 79 · Reembolso 0 · Rechazado 4; en los cuatro estatus ambos reportes dan el
   mismo Total anual y meses + notas = Total anual. Las cifras coinciden con la vista previa local.
4. main 080afb5 (función) + f4427c1 (versión v2026121504 en los cuatro lugares).
5. Pages run 49717239932 success; sutiapp.com sirve `sutiapp-v2026121504`.
6. Verificación en vivo PASS (`browser-live-2026121504.json`): versión, filtros, aviso sin año,
   resúmenes de los cuatro estatus, notas, meses por BK, nota «sin fecha de transferencia (columna
   BK)», todas las filas, encabezado y total fijos, tabla dinámica intacta, Excel combinado igual al
   modelo, 390 px sin desbordamiento; sólo `PRINT_REPORTS_V2` y `LOAD`; 0 escrituras; 0 errores.

Rollback: app → revertir f4427c1 y 080afb5 y republicar (el Edge v23 sigue sirviendo v1); Edge →
`edge-rollback --confirm-rollback` (vuelve a v22).

```text
H-SUTIFINANZAS-PRINT-REPORTS-002 RESULT
Status: PASS — PUBLICADO 2026-12-15 (Edge v23; main 080afb5 + f4427c1; Pages v2026121504; en vivo PASS)
Files changed: supabase/functions/sutifinanzas/{report.mjs,index.ts}; app/sutifinanzas-print-reports.{js,jsx};
  app/bundle.js (generado); scripts/test-sutifinanzas-print-reports.js; scripts/test-sutifinanzas-print-reports-live.js;
  scripts/release-sutifinanzas-print-transfer-date.js (nuevo); docs (esta auditoría, bitácora, overrides + registry)
Source-of-truth verdict: PASS — Google sigue siendo la única fuente; sólo cambia la columna del mes
Invariant verdict: PASS — sin escrituras, sin caché, sin fallback; v1 intacto
Build: PASS — bundle regenerado, sólo los dos bloques del reporte
Tests: PASS
Security: PASS — misma autenticación, permiso y frontera; acciones desconocidas o heredadas → 400
Legacy impact: NONE — la hoja y sus fórmulas no se tocan
Unexpected files changed: none
Known limitations: fechas de BK mal capturadas se muestran como están (decisión del propietario: las corrige el área)
Evidence: docs/qa/evidence/sutifinanzas-print-reports/release-transfer-date.json
```
