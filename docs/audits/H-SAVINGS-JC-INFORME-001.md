# H-SAVINGS-JC-INFORME-001 — Hoja «Informe Ahorro» en el Excel del Reporte JC

Fecha: 2026-12-17 · Estado: **PUBLISHED**. Se preparó con la orden del propietario «sí, está bien,
prepáralo pero no publiques» y se publicó con «sí, ahora publica la hoja Informe Ahorro».
Quedaron en producción la migración `20261217000100` (aplicada y verificada), la carga del archivo
(214 filas) y la **Edge `savings-jc-report` v4** (antes v3). No hay cambio de frontend ni de versión del
bundle.

## Pedido

El botón «Descargar Excel» del Reporte JC (Admin › Ahorro) agrega una hoja **al final** (no la primera),
llamada «Informe Ahorro», con la forma del archivo del propietario «Para informe Ahorro» (valores al
01-07-2026).

## Decisiones del propietario (2026-12-17)

1. Filas: todos los ahorradores del Reporte JC, incluidos los que se agreguen después.
2. Columna A «Folio»; columna B «Nombre agremiado», tomado del sistema por folio.
3. Columnas C–M idénticas al archivo (títulos y valores de su folio); C–L son historia.
4. Quien no venía en el archivo: C–L vacías y en M su «Saldo inicial» del sistema, **en gris**, con una
   leyenda arriba.
5. «Modo infinito»: un bloque de cinco columnas por periodo, que aparece solo. Cortes: del 05-07-2026 al
   07-01-2027, después del 08-ene al 07-jul y del 08-jul al 07-ene, para siempre.
6. Títulos aprobados del primer bloque: «2026 AHORRO 01 JUL A 07 ENE», «2026 RETIROS 05 JUL A 07 ENE»,
   «2026 RENDIMIENTO 01 JUL A 07 ENE», «2026 SUBTOTAL 01 JUL A 07 ENE» y «SALDO 01 JUL A 07 ENE». Los
   siguientes, por ejemplo «2027 AHORRO 08 ENE A 07 JUL» … «2027 SALDO 08 ENE A 07 JUL».
7. «Retiros» va en la columna O, justo después del Ahorro. Se movió, no se duplicó. Cada celda lleva una
   nota con el importe, el tipo y la fecha de cada retiro.
8. **Sin notas en la columna L** («NO LO HAGAS»).
9. Subtotal = Ahorro + Rendimiento. Saldo = M (o el saldo del bloque anterior) + Ahorro + Rendimiento −
   Retiros + Ajustes del periodo; los ajustes se explican en una nota.
10. El último saldo debe ser el saldo de hoy. Si no coincide, va **en rojo** con la nota «No coincide con
    el saldo de hoy en SutiApp: $X».
11. Dos ahorradores tienen un retiro de julio que el archivo ya cuenta en su columna L. No se resta otra
    vez: su celda de Retiros muestra $0 con la nota «ya incluido en la columna L».

## Diseño

**Base de datos** (`supabase/migrations/20261217000100_savings_jc_informe.sql`, sólo agrega):

- `savings_jc_private.informe_history_set` (una fila) guarda los títulos C–M, el nombre y el sha256 del
  archivo, quién lo cargó y cuándo.
- `savings_jc_private.informe_history_rows` guarda una fila por folio: valores C–M (M obligatorio) y
  `included_refs`, que son los retiros del Reporte JC que el archivo ya cuenta en L.
- Las dos tablas tienen RLS forzado y ningún privilegio.
- `public.get_admin_savings_jc_informe()` es `security definer`, pide el permiso `savings.reports` (el
  mismo del Excel) y devuelve `{history, rows, ajustes}`:
  - `rows[].included` traduce cada `ref` guardado a `{origen, fecha, monto}`, porque el reporte público
    no trae `ref`;
  - `ajustes` trae cada movimiento que el reporte clasifica como «Ajuste» con su fecha, para ubicarlo
    en su periodo.
- No cambia ninguna función, tabla, fila, saldo ni permiso que ya exista.

**Edge `savings-jc-report`** (`index.ts`):

- `build(data, informe)` agrega la hoja sólo si hay historia cargada.
- Sin historia, o si la base todavía no tiene el lector (`PGRST202`), el Excel es el mismo de hoy, con
  cuatro hojas.
- Validaciones que detienen la descarga en vez de dar un archivo engañoso:
  - historia mal formada → `SAVINGS_JC_INFORME_INVALID` (422);
  - ajustes por fecha que no suman los «Ajustes» del reporte → `SAVINGS_JC_RECONCILIATION_FAILED`;
  - lector denegado → 403;
  - cualquier otra falla → 503.
- Cada retiro marcado como «incluido» se reconoce por origen, fecha e importe exactos, uno a uno.
- Las fórmulas de Subtotal, Saldo y la fila TOTAL guardan su resultado.

**Carga del archivo** (`scripts/release-savings-jc-informe.js load-history --confirm-load`):

- Lee la copia privada del archivo, que vive fuera del repositorio.
- Exige exactamente una hoja, los títulos «Folio» / «Nombre agremiado», C–M con texto, folios
  numéricos únicos y M en cada fila.
- Redondea los importes a centavos.
- Para cada folio de `--included` exige exactamente un retiro importado igual a su L.
- Los nombres, folios e importes nunca entran a git.

## Pruebas antes de publicar

| Prueba | Resultado |
|---|---|
| `scripts/test-savings-jc-informe-edge.js` (datos inventados, `build()` y el handler reales de la Edge) | PASS, 38 revisiones (`docs/qa/evidence/savings-jc-informe/edge-offline.json`) |
| Las cuatro hojas de siempre contra la Edge publicada (commit base `3b3e0a0`) | idénticas |
| `preflight` (sólo lectura en producción) | PASS |
| `rehearsal` (migración + carga + lectura como admin + Excel, todo en **una transacción revertida**) | PASS; conteos y md5 del ledger sin cambio; sin permiso → `SAVINGS_REPORT_DENIED` |

Resultado del ensayo con datos reales (sólo conteos; el detalle quedó en la carpeta privada):

- 399 ahorradores en la hoja.
- 214 folios en el archivo: 204 coinciden con Ahorro y 10 no existen en Ahorro. Esos 10 se listan en
  la nota del título «Folio».
- 195 ahorradores no venían en el archivo, así que su M va en gris.
- Hay un solo bloque, porque hoy es 17-12-2026.
- Los 2 retiros que el archivo ya cuenta en L no se restan.
- 394 saldos finales cuadran con SutiApp y **5 van en rojo**: su M del archivo no coincide con lo que
  el sistema tiene. Esa revisión de folios quedó en pausa por orden del propietario.

Observaciones:

- `scripts/test-savings-jc-amount-history.js` ya fallaba antes de este cambio, en el paso que compara
  contra `HEAD`, porque `HEAD` exige `amount_history` desde que existe la hoja «Monto a Ahorrar».
  No lo causa este hito. La comparación equivalente vive ahora en la prueba nueva.
- ExcelJS lee un resultado guardado `<v>0</v>` como «sin resultado». El archivo sí lo guarda; las
  revisiones lo leen como 0.
- No se copió el relleno amarillo de las celdas del archivo del propietario.

## Publicación (2026-12-17)

Todo pasó. Estos pasos quedaron en `docs/qa/evidence/savings-jc-informe/release.json`:

| Paso | Resultado |
|---|---|
| `preflight` | PASS: objetos libres y archivos iguales a los ensayados |
| `db-apply` | PASS: migración y fila en `schema_migrations`; conteos y md5 del ledger sin cambio |
| `load-history --confirm-load` | PASS: 214 filas, 2 con retiro ya incluido en L |
| `db-verify` | PASS: el admin lee la historia y un usuario sin permiso recibe `SAVINGS_REPORT_DENIED` |
| `edge-deploy` | PASS: v3 → **v4**, `verify_jwt`; antes se guardó el cuerpo de la v3 en la carpeta privada |
| `edge-verify` | PASS: el admin de prueba descargó el Excel de la Edge publicada en ~4 s, con las cinco hojas y «Informe Ahorro» al final; sus 4,982 celdas son idénticas a la hoja armada localmente con los mismos datos |

Resultado en vivo:

- 399 ahorradores.
- 394 saldos finales cuadran con SutiApp y 5 van en rojo.
- 2 retiros ya incluidos en L no se restan.

Antes de publicar, por orden del propietario, se canceló con la función oficial de Personas
(`admin_adjust_savings_balance`) un ajuste duplicado de un ahorrador. Ese ajuste se había corregido dos
veces, desde Personas y desde la cuadrícula. Por eso hay un movimiento más en el ledger entre el ensayo y
la publicación.

Pasos:

```text
node scripts/release-savings-jc-informe.js preflight     --file=<copia privada> --included=<folios>
node scripts/release-savings-jc-informe.js db-apply
node scripts/release-savings-jc-informe.js load-history  --file=<copia privada> --included=<folios> --confirm-load
node scripts/release-savings-jc-informe.js db-verify     --file=<copia privada>
node scripts/release-savings-jc-informe.js edge-deploy
node scripts/release-savings-jc-informe.js edge-verify   --file=<copia privada>
```

Primero va la base y después la Edge. La Edge nueva funciona sin el lector, y el lector sin la Edge
nueva no cambia nada. No hay cambio de frontend ni de versión del bundle.

## Rollback

- Edge: `edge-rollback --confirm-rollback --from=3b3e0a0` republica el `index.ts` anterior. Antes de
  desplegar, `edge-deploy` guarda el cuerpo vivo en la carpeta privada.
- Base: `db-recovery --confirm-recovery` borra el lector y las dos tablas
  (`supabase/recovery/20261217000100_savings_jc_informe.sql`) y quita la fila de `schema_migrations`.
  No toca ahorros, movimientos ni saldos.
- Con la Edge nueva y la base revertida, el Excel vuelve solo a las cuatro hojas (`PGRST202`).
