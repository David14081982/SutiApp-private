import { createClient } from "https://esm.sh/@supabase/supabase-js@2.115.0";
import ExcelJS from "npm:exceljs@4.4.0";

// H-SAVINGS-JC-REPORT-001 · Reporte JC de Ahorro. User JWT only: the database validates
// savings.reports and reconciles every row with the ledger. No service role, no writes.
const origins = (Deno.env.get("ALLOWED_APP_ORIGINS") || "").split(",").map(s => s.trim()).filter(Boolean);
function headers(origin: string | null) {
  return { "Access-Control-Allow-Origin": origin && origins.includes(origin) ? origin : origins[0] || "",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Cache-Control": "no-store" };
}

// rendimientos / rend_periodos (H-SAVINGS-JC-YIELD-001): credited semester yield, total and per closed
// semester. A semester missing from rend_periodos is «Pendiente» for that person. Optional, so the
// builder still accepts the previous payload (no yield columns).
type Person = { folio: string; nombre: string; proceso: string | null; categoria: string | null; saldo: number;
  inicial: number; retiros: number; ajustes: number; celdas: Record<string, number>;
  rendimientos?: number; rend_periodos?: Record<string, number> };
type YieldColumn = { key: string; label: string };
type Withdrawal = { origen: string; folio: string; proceso: string | null; nombre: string; fecha: string;
  categoria: string | null; continua: string | null; monto: number | null; estado: string | null; aplica: string };
// H-SAVINGS-JC-INFORME-001: history of the owner's file «Para informe Ahorro» (columns C–M, values up to
// 01-07-2026, loaded once) and every «Ajuste» with its date. history null = not loaded: no sheet.
type InformeData = { history: { headers: Record<string, string>; source_name: string } | null;
  // included: withdrawals already counted in the file's L (origen, fecha, monto as in the report), resolved by the reader.
  rows: { folio: string; cells: Record<string, number>; included: { origen: string; fecha: string; monto: number }[] }[];
  ajustes: { folio: string; fecha: string; monto: number }[] };
type AmountHistory = { id: string; folio: string | null; fecha: string | null; actual: number | null;
  nuevo: number | null; realizado: string | null; origen: string };

const TIPO: Record<string, string> = { BASE: "Base", CONFIANZA: "Confianza", EVENTUALES: "Eventual",
  SUPLENTES_FIJOS: "Suplente fijo", SUPLENTES_VARIABLES: "Suplente variable", JUBILADOS_PENSIONADOS: "Jubilado/Pensionado" };
const APLICA: Record<string, string> = { INITIAL: "Ya incluido en saldo inicial", COLUMN: "Columna Retiros",
  PENDING: "No se descuenta (sin entregar)" };
const MONEY = '"$"#,##0.00;[Red]-"$"#,##0.00';
const ARIAL = "Arial";
const argb = (hex: string) => ({ argb: "FF" + hex });
const solid = (hex: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: argb(hex) });

class ReportError extends Error {}
function cents(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new ReportError("SAVINGS_JC_AMOUNT_INVALID");
  return Math.round(value * 100);
}
const iso = (v: unknown) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new ReportError("SAVINGS_JC_FILE_INVALID");
  return v;
};
const ddmmyyyy = (d: string) => d.slice(8, 10) + "-" + d.slice(5, 7) + "-" + d.slice(0, 4);
function col(n: number) { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

function build(data: { today: string; start_on?: string; generated_at: string; dates: string[]; yields?: YieldColumn[]; people: Person[]; withdrawals: Withdrawal[]; amount_history: AmountHistory[] },
  informe: InformeData | null = null) {
  const dates = data.dates.map(iso), today = iso(data.today);
  if (!dates.length || !Array.isArray(data.people) || !Array.isArray(data.withdrawals)) throw new ReportError("SAVINGS_JC_FILE_INVALID");
  if (data.yields != null && !Array.isArray(data.yields)) throw new ReportError("SAVINGS_JC_FILE_INVALID");
  const yields = (data.yields || []).map(y => {
    if (!y || typeof y.key !== "string" || !/^\d{4}-S[12]$/.test(y.key) || typeof y.label !== "string" || !y.label.trim())
      throw new ReportError("SAVINGS_JC_FILE_INVALID");
    return { key: y.key, label: y.label.trim() };
  });
  if (new Set(yields.map(y => y.key)).size !== yields.length) throw new ReportError("SAVINGS_JC_FILE_INVALID");
  const yieldKeys = new Set(yields.map(y => y.key));
  if (data.people.length > 20000 || data.withdrawals.length > 20000) throw new ReportError("SAVINGS_JC_ROW_LIMIT");
  const withdrawals = data.withdrawals.map(w => ({ ...w, fecha: iso(w.fecha), nombre: String(w.nombre || "").trim() }));
  const retirosPorFolio = new Map<string, number>();
  for (const w of withdrawals) {
    if (!APLICA[w.aplica] || typeof w.folio !== "string") throw new ReportError("SAVINGS_JC_FILE_INVALID");
    if (w.aplica === "COLUMN") retirosPorFolio.set(w.folio, (retirosPorFolio.get(w.folio) || 0) + cents(w.monto));
  }
  const collator = new Intl.Collator("es", { sensitivity: "base" });
  const people = data.people.map(p => ({ ...p, nombre: String(p.nombre || "").trim() }))
    .sort((a, b) => collator.compare(a.nombre, b.nombre) || a.folio.localeCompare(b.folio));
  const folios = new Set<string>();
  for (const p of people) {
    if (typeof p.folio !== "string" || folios.has(p.folio)) throw new ReportError("SAVINGS_JC_FILE_INVALID");
    folios.add(p.folio);
    const cells = dates.reduce((sum, d) => sum + cents(p.celdas?.[d] ?? 0), 0);
    if (Object.keys(p.celdas || {}).some(d => !dates.includes(d))) throw new ReportError("SAVINGS_JC_RECONCILIATION_FAILED");
    const retiros = retirosPorFolio.get(p.folio) || 0, periodos = p.rend_periodos ?? {};
    if (typeof periodos !== "object" || Array.isArray(periodos) || Object.keys(periodos).some(k => !yieldKeys.has(k)))
      throw new ReportError("SAVINGS_JC_RECONCILIATION_FAILED");
    const rend = cents(p.rendimientos ?? 0);
    // Every credited peso sits in a semester column; «Pendiente» semesters carry none.
    if (Object.values(periodos).reduce((sum, v) => sum + cents(v), 0) !== rend) throw new ReportError("SAVINGS_JC_RECONCILIATION_FAILED");
    // The Excel formula must reproduce the ledger balance exactly; otherwise no file is produced.
    if (retiros !== cents(p.retiros) || cents(p.inicial) + cells + rend - retiros + cents(p.ajustes) !== cents(p.saldo))
      throw new ReportError("SAVINGS_JC_RECONCILIATION_FAILED");
  }
  for (const folio of retirosPorFolio.keys()) if (!folios.has(folio)) throw new ReportError("SAVINGS_JC_RECONCILIATION_FAILED");

  const wb = new ExcelJS.Workbook();
  wb.creator = "SutiApp";
  wb.calcProperties.fullCalcOnLoad = true;

  // ---- Hoja Ahorro ----
  const ws = wb.addWorksheet("Ahorro", { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
  const head = ["Folio", "Nombre agremiado", "Proceso", "Tipo de empleado", "Saldo (HOY)", "Saldo inicial (julio 2026)",
    ...dates.map(ddmmyyyy), ...yields.map(y => "Rendimientos " + y.label), "Retiros", "Ajustes"];
  const firstDate = 7, lastDate = 6 + dates.length, firstYield = lastDate + 1, lastYield = lastDate + yields.length;
  const cRet = lastYield + 1, cAj = lastYield + 2;
  // «Pendiente» is text: SUM ignores it, so the balance formula stays exact before and after the credit.
  const yieldSum = (r: number) => yields.length ? `+SUM(${col(firstYield)}${r}:${col(lastYield)}${r})` : "";
  const nRet = withdrawals.length + 1;
  const thin = { style: "thin" as const, color: argb("D9D9D9") }, thick = { style: "medium" as const, color: argb("000000") };
  ws.addRow(head);
  head.forEach((_, i) => {
    const cell = ws.getCell(1, i + 1);
    cell.font = { name: ARIAL, bold: true, size: 10 };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.fill = solid(i === 4 ? "00FF00" : "F2F2F2");
    cell.border = { bottom: { style: "medium", color: argb("999999") }, ...(i === 5 ? { right: thick } : {}) };
  });
  ws.getRow(1).height = 32;
  yields.forEach((_, j) => ws.getCell(1, firstYield + j).note =
    "Rendimiento del semestre, abonado al cierre del semestre. «Pendiente»: todavía no se calcula para esta persona; no suma al saldo.");
  const totals = new Array(cAj + 1).fill(0);
  people.forEach((p, k) => {
    const r = k + 2, retiros = retirosPorFolio.get(p.folio) || 0, periodos = p.rend_periodos ?? {};
    const values: unknown[] = [p.folio, p.nombre, p.proceso || "", TIPO[p.categoria || ""] || "Sin dato",
      { formula: `F${r}+SUM(${col(firstDate)}${r}:${col(lastDate)}${r})${yieldSum(r)}-${col(cRet)}${r}+${col(cAj)}${r}`, result: cents(p.saldo) / 100 },
      cents(p.inicial) / 100, ...dates.map(d => cents(p.celdas?.[d] ?? 0) / 100),
      ...yields.map(y => y.key in periodos ? cents(periodos[y.key]) / 100 : "Pendiente"),
      { formula: `SUMPRODUCT((Retiro!$A$2:$A$${nRet}=$A${r})*(Retiro!$I$2:$I$${nRet}="${APLICA.COLUMN}")*Retiro!$G$2:$G$${nRet})`, result: retiros / 100 },
      cents(p.ajustes) / 100];
    const row = ws.getRow(r);
    values.forEach((v, i) => {
      const c = i + 1, cell = row.getCell(c);
      cell.value = v as ExcelJS.CellValue;
      cell.font = { name: ARIAL, size: 9, bold: c === 1 || c === 5, ...(c === cRet ? { color: argb("008000") } : {}) };
      cell.border = { bottom: thin, right: c === 6 ? thick : thin };
      if (typeof v === "string" && c >= firstYield && c <= lastYield) {
        cell.font = { name: ARIAL, size: 9, italic: true, color: argb("9A6813") };
        cell.alignment = { horizontal: "center" };
      } else if (c >= 5) { cell.numFmt = MONEY; cell.alignment = { horizontal: "right" }; }
      else if (c === 1 || c === 3) cell.alignment = { horizontal: "center" };
      if (c === 1) cell.numFmt = "@";
    });
    totals[5] += cents(p.saldo); totals[6] += cents(p.inicial);
    dates.forEach((d, j) => totals[firstDate + j] += cents(p.celdas?.[d] ?? 0));
    yields.forEach((y, j) => { if (y.key in periodos) totals[firstYield + j] += cents(periodos[y.key]); });
    totals[cRet] += retiros; totals[cAj] += cents(p.ajustes);
  });
  const last = people.length + 1, tr = ws.getRow(last + 1);
  tr.getCell(2).value = "TOTAL";
  for (let c = 1; c <= cAj; c++) {
    const cell = tr.getCell(c);
    if (c >= 5) { cell.value = { formula: `SUM(${col(c)}2:${col(c)}${last})`, result: totals[c] / 100 }; cell.numFmt = MONEY; }
    cell.font = { name: ARIAL, size: 9, bold: true };
    cell.border = { top: thick };
    cell.fill = solid("F2F2F2");
  }
  [8, 40, 9, 19, 14, 15, ...dates.map(() => 12), ...yields.map(() => 16), 13, 12].forEach((w, i) => ws.getColumn(i + 1).width = w);
  ws.autoFilter = `A1:${col(cAj)}${last}`;

  // ---- Hoja Retiro ----
  const wr = wb.addWorksheet("Retiro", { views: [{ state: "frozen", ySplit: 1 }] });
  const rh = ["Folio", "Proceso", "Nombre", "Fecha de retiro", "Categoria", "¿Continuará ahorrando?", "Monto a retirar", "Estado", "Se descuenta en"];
  wr.addRow(rh);
  rh.forEach((_, i) => {
    const cell = wr.getCell(1, i + 1);
    cell.font = { name: ARIAL, bold: true, size: 10, color: argb("FFFFFF") };
    cell.fill = solid("FF3B3B");
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  wr.getRow(1).height = 34;
  let montoTotal = 0;
  withdrawals.forEach((w, k) => {
    const r = k + 2, [y, m, d] = w.fecha.split("-").map(Number), row = wr.getRow(r);
    const monto = w.monto == null ? null : cents(w.monto);
    if (monto != null) montoTotal += monto;
    const values = [w.folio, w.proceso || "", w.nombre, new Date(Date.UTC(y, m - 1, d)), w.categoria || null,
      w.continua || null, monto == null ? null : monto / 100, w.estado || "", APLICA[w.aplica]];
    values.forEach((v, i) => {
      const cell = row.getCell(i + 1);
      cell.value = v as ExcelJS.CellValue;
      cell.font = { name: ARIAL, size: 9 };
      if (r % 2 === 1) cell.fill = solid("FDE7E7");
      cell.alignment = { horizontal: [3, 8, 9].includes(i + 1) ? "left" : "center" };
    });
    row.getCell(1).numFmt = "@";
    row.getCell(4).numFmt = "d/m/yyyy";
    row.getCell(7).numFmt = "#,##0.00";
    const cat = row.getCell(5), cont = row.getCell(6), sigue = String(w.continua || "").toUpperCase();
    if (w.categoria === "Completo") { cat.fill = solid("4A86E8"); cat.font = { name: ARIAL, size: 9, color: argb("FFFFFF") }; }
    else if (w.categoria === "Parcial") { cat.fill = solid("FF6D01"); cat.font = { name: ARIAL, size: 9, color: argb("FFFFFF") }; }
    if (sigue === "SI") { cont.fill = solid("F6B73C"); cont.font = { name: ARIAL, size: 9, bold: true }; }
    else if (sigue === "NO") { cont.fill = solid("FF0000"); cont.font = { name: ARIAL, size: 9, bold: true, color: argb("FFFFFF") }; }
  });
  const rt = wr.getRow(nRet + 1);
  rt.getCell(3).value = "TOTAL";
  rt.getCell(7).value = { formula: `SUM(G2:G${nRet})`, result: montoTotal / 100 };
  rt.getCell(7).numFmt = "#,##0.00";
  for (let c = 1; c <= rh.length; c++) { rt.getCell(c).font = { name: ARIAL, size: 9, bold: true }; rt.getCell(c).border = { top: thick }; }
  [9, 9, 42, 14, 12, 14, 15, 22, 30].forEach((w, i) => wr.getColumn(i + 1).width = w);
  wr.autoFilter = `A1:I${nRet}`;

  // ---- Notas ----
  const generated = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Hermosillo", day: "2-digit", month: "2-digit",
    year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(data.generated_at));
  const notes: [string, boolean][] = [
    ["Reporte JC de Ahorro", true],
    [`Fuente: Supabase (SutiApp). Generado el ${generated} (hora de Sonora).`, false],
    ["", false],
    ["Hoja Ahorro", true],
    [yields.length
      ? "Saldo (HOY) = Saldo inicial + suma de las fechas + Rendimientos − Retiros + Ajustes. Coincide al centavo con el saldo de cada ahorrador en SutiApp."
      : "Saldo (HOY) = Saldo inicial + suma de las fechas − Retiros + Ajustes. Coincide al centavo con el saldo de cada ahorrador en SutiApp.", false],
    ["Saldo inicial (julio 2026) = saldo justo antes del descuento del 05-07-2026, ya descontadas las entregas del cierre de junio.", false],
    ["   Cálculo: saldo de apertura certificado del 06-09-2026 − descuentos del 05-07 al 05-09 + retiros entregados entre el 05-07 y el 06-09.", false],
    ["   Ya incluye el rendimiento al 30 jun 2026 (hoja de Google); ese rendimiento no se vuelve a sumar.", false],
    ["   Ahorradores que entraron después del 06-09-2026 inician en $0.00.", false],
    ...(yields.length ? [
      [`Rendimientos (${yields.map(y => y.label).join(", ")}): una columna por semestre con el rendimiento abonado al cierre de ese semestre.`, false],
      ["   «Pendiente»: el semestre todavía no se calcula para esa persona (o está en revisión); no suma al saldo. $0.00: semestre cerrado sin rendimiento.", false],
    ] as [string, boolean][] : []),
    ["Fechas hasta el 05-09-2026: historial de descuentos guardado en Supabase.", false],
    ["Fechas desde el 15-09-2026: descuentos registrados en SutiApp, ya con las correcciones de la encargada.", false],
    [`Las fechas llegan hasta el último descuento vencido al ${ddmmyyyy(today)}; no se muestran fechas futuras.`, false],
    ["Proceso 1 y 3 descuentan los días 15 y 30; jubilados (JUB) el día 5. En las fechas que no le corresponden a una persona aparece $0.00.", false],
    ["Retiros = suma de la hoja Retiro marcados «Columna Retiros» (fórmula, en verde).", false],
    ["Ajustes = correcciones de saldo hechas por la encargada que no corresponden a una fecha de descuento.", false],
    ["Tipo de empleado viene de Afiliados; jubilado y pensionado son una sola categoría.", false],
    ["", false],
    ["Hoja Retiro", true],
    ["Incluye los retiros importados (feb–jul 2026) y los registrados en SutiApp.", false],
    [`«${APLICA.INITIAL}»: retiros anteriores al 05-07-2026; ya están restados en el saldo inicial y no se vuelven a restar.`, false],
    [`«${APLICA.COLUMN}»: retiros desde el 05-07-2026; se restan en la columna Retiros de la hoja Ahorro.`, false],
    [`«${APLICA.PENDING}»: retiro solicitado o aprobado que aún no se entrega; la fecha es la de la solicitud.`, false],
    ["Cuando el proceso registrado en el retiro no era 1, 3 o JUB, se muestra el proceso actual del ahorrador.", false],
  ];
  const wn = wb.addWorksheet("Notas");
  notes.forEach(([text, bold], i) => { const cell = wn.getCell(i + 1, 1); cell.value = text; cell.font = { name: ARIAL, size: bold ? 11 : 10, bold }; });
  wn.getColumn(1).width = 140;

  // Additive worksheet: the previous three sheets, calculations and styles stay intact.
  if (!Array.isArray(data.amount_history) || data.amount_history.length > 50000)
    throw new ReportError("SAVINGS_JC_AMOUNT_HISTORY_INVALID");
  const ids = new Set<string>(), covered = new Set<string>();
  const history = data.amount_history.map(h => {
    if (!h || typeof h.id !== "string" || !h.id || ids.has(h.id) ||
      (h.folio !== null && (typeof h.folio !== "string" || !h.folio)) ||
      typeof h.origen !== "string" || !h.origen || (h.realizado !== null && typeof h.realizado !== "string"))
      throw new ReportError("SAVINGS_JC_AMOUNT_HISTORY_INVALID");
    ids.add(h.id); if (h.folio !== null) covered.add(h.folio);
    if (h.fecha !== null) {
      iso(h.fecha);
      const date = new Date(h.fecha + "T00:00:00Z");
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== h.fecha)
        throw new ReportError("SAVINGS_JC_AMOUNT_HISTORY_INVALID");
    }
    if (h.actual !== null) cents(h.actual);
    if (h.nuevo !== null) cents(h.nuevo);
    return h;
  }).sort((a, b) => (a.folio ?? "zz").localeCompare(b.folio ?? "zz", "es", { numeric: true }) ||
    (a.folio ?? "zz").localeCompare(b.folio ?? "zz") || (a.fecha || "9999").localeCompare(b.fecha || "9999") || a.id.localeCompare(b.id));
  if (people.some(p => !covered.has(p.folio))) throw new ReportError("SAVINGS_JC_AMOUNT_HISTORY_INVALID");
  const wh = wb.addWorksheet("Monto a Ahorrar", { views: [{ state: "frozen", xSplit: 1, ySplit: 1 }] });
  wh.addRow(["Folio", "Fecha del cambio", "Monto Actual", "Nuevo Monto", "¿Cambio realizado?"]);
  wh.getRow(1).height = 36;
  wh.getRow(1).eachCell(cell => {
    cell.font = { name: ARIAL, bold: true, size: 10 };
    cell.fill = solid("FFD966");
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "medium", color: argb("BFBFBF") } };
  });
  wh.getCell("B1").note = "Historial completo: inicio del descuento en altas históricas, fecha registrada en cambios y fecha de vigencia en planes. Consulte la nota de cada fecha para conocer su origen. Un plan registrado de continuidad no implica un cambio de monto.";
  wh.getCell("C1").note = "Monto anterior al cambio de esta fila, no el saldo acumulado ni necesariamente el monto vigente hoy. Sin dato significa que el origen no registra un monto anterior; no se sustituye por cero.";
  wh.getCell("D1").note = "Aportación quincenal o mensual registrada para esta fecha. No demuestra que el descuento se haya pagado; los pagos registrados están en Ahorro.";
  wh.getCell("E1").note = "Cambios históricos: indicador original TRUE/FALSE/guion. Alta inicial: inicio registrado. Plan registrado: continuidad al incorporarse a SutiApp, no un cambio nuevo. Programado: vigencia futura. Sin registro: no hay historial disponible. No se suman estas tarifas.";
  history.forEach((h, i) => {
    const row = wh.addRow([h.folio ?? "Sin folio", h.fecha === null ? "Sin dato" : new Date(h.fecha + "T00:00:00Z"),
      h.actual === null ? "Sin dato" : cents(h.actual) / 100,
      h.nuevo === null ? "Sin dato" : cents(h.nuevo) / 100, h.realizado ?? "Sin dato"]);
    row.height = 21;
    row.eachCell(cell => {
      cell.font = { name: ARIAL, size: 10 };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      if (i % 2 === 1) cell.fill = solid("FFFBE6");
    });
    row.getCell(1).numFmt = "@";
    row.getCell(2).numFmt = "d/m/yyyy";
    row.getCell(2).note = h.origen;
    row.getCell(3).numFmt = MONEY;
    row.getCell(4).numFmt = MONEY;
  });
  [13, 24, 20, 20, 25].forEach((width, i) => wh.getColumn(i + 1).width = width);
  wh.autoFilter = `A1:E${history.length + 1}`;

  // Last sheet, additive: the four sheets above stay exactly as they were.
  if (informe?.history) informeSheet(wb, { today, startOn: iso(data.start_on), generated, dates, yields, people, withdrawals }, informe);
  return { wb, today };
}

// ---- Informe Ahorro (H-SAVINGS-JC-INFORME-001, owner decisions 2026-12-17) ----
// One row per saver of the Reporte JC (new savers appear on their own). A–M: Folio, name from SutiApp and the
// owner's file values (C–M, up to 01-07-2026); a saver missing from the file gets the system «Saldo inicial»
// in M, in gray. Then one block of five columns per period, forever: Ahorro, Retiros (note = each withdrawal
// with amount and date), Rendimiento («Pendiente» until credited), Subtotal = Ahorro + Rendimiento and
// Saldo = previous Saldo (M for the first block) + Ahorro + Rendimiento − Retiros + Ajustes of the period
// (note when there are any). Periods: start_on (05-07-2026) to 07-ene-2027, then 08-ene–07-jul and
// 08-jul–07-ene. A withdrawal already counted in the file's L («included») is not subtracted again.
// The last Saldo is red, with a note, when it differs from today's balance in SutiApp.
const INFORME_COLS = ["C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M"];
const ACCOUNTING = '_-\\$* #,##0.00_-;"-$"* #,##0.00_-;_-\\$* \\-??_-;_-@_-';
const MES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const pesos = (c: number) => (c < 0 ? "-$" : "$") + (Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Block number = year * 2 + (0 for 08-ene–07-jul, 1 for 08-jul–07-ene of the next year).
const cutoffBlock = (d: string) => { const y = Number(d.slice(0, 4)), md = d.slice(5); return md <= "01-07" ? (y - 1) * 2 + 1 : md <= "07-07" ? y * 2 : y * 2 + 1; };
const calendarBlock = (d: string) => Number(d.slice(0, 4)) * 2 + (Number(d.slice(5, 7)) >= 7 ? 1 : 0);

function informeSheet(wb: ExcelJS.Workbook, ctx: { today: string; startOn: string; generated: string; dates: string[];
  yields: YieldColumn[]; people: (Person & { nombre: string })[]; withdrawals: Withdrawal[] }, informe: InformeData) {
  const bad = () => new ReportError("SAVINGS_JC_INFORME_INVALID");
  const h = informe.history!;
  if (!h.headers || typeof h.headers !== "object" || Object.keys(h.headers).sort().join() !== INFORME_COLS.join() ||
    INFORME_COLS.some(k => typeof h.headers[k] !== "string" || !h.headers[k].trim()) || !Array.isArray(informe.rows) || !Array.isArray(informe.ajustes))
    throw bad();
  const peopleBy = new Map(ctx.people.map(p => [p.folio, p]));
  const historyBy = new Map<string, { cells: Record<string, number>; included: { origen: string; fecha: string; monto: number }[] }>();
  for (const r of informe.rows) {
    if (!r || typeof r.folio !== "string" || !/^\d{1,10}$/.test(r.folio) || historyBy.has(r.folio) || !r.cells || typeof r.cells !== "object" ||
      Object.keys(r.cells).some(k => !INFORME_COLS.includes(k)) || typeof r.cells.M !== "number" || !Array.isArray(r.included) ||
      r.included.some(x => !x || typeof x.origen !== "string" || typeof x.fecha !== "string" || typeof x.monto !== "number")) throw bad();
    Object.values(r.cells).forEach(cents);
    historyBy.set(r.folio, { cells: r.cells, included: r.included.map(x => ({ origen: x.origen, fecha: iso(x.fecha), monto: cents(x.monto) })) });
  }
  // Every «Ajuste» has its date; per saver they must add up to the Ajustes of the Reporte JC.
  const ajustesBy = new Map<string, { fecha: string; monto: number }[]>();
  for (const a of informe.ajustes) {
    if (!a || !peopleBy.has(a.folio)) throw bad();
    ajustesBy.set(a.folio, [...(ajustesBy.get(a.folio) || []), { fecha: iso(a.fecha), monto: cents(a.monto) }]);
  }
  for (const p of ctx.people)
    if ((ajustesBy.get(p.folio) || []).reduce((s, a) => s + a.monto, 0) !== cents(p.ajustes)) throw new ReportError("SAVINGS_JC_RECONCILIATION_FAILED");

  const first = calendarBlock(ctx.startOn), blockOf = (d: string) => Math.max(first, cutoffBlock(d));
  let lastBlock = blockOf(ctx.today);
  for (const p of ctx.people) for (const k of Object.keys(p.rend_periodos ?? {})) {
    const [y, s] = k.split("-S").map(Number); lastBlock = Math.max(lastBlock, y * 2 + s - 1);
  }
  const blocks = Array.from({ length: lastBlock - first + 1 }, (_, i) => {
    const b = first + i, year = Math.floor(b / 2), second = b % 2 === 1;
    const range = i === 0 ? (second ? "01 JUL A 07 ENE" : "01 ENE A 07 JUL") : (second ? "08 JUL A 07 ENE" : "08 ENE A 07 JUL");
    const from = i === 0 ? ctx.startOn : `${year}-${second ? "07" : "01"}-08`;
    const retRange = i === 0 ? `${from.slice(8, 10)} ${MES[Number(from.slice(5, 7)) - 1]} A ${second ? "07 ENE" : "07 JUL"}` : range;
    return { b, key: `${year}-S${second ? 2 : 1}`, from,
      heads: [`${year} AHORRO ${range}`, `${year} RETIROS ${retRange}`, `${year} RENDIMIENTO ${range}`, `${year} SUBTOTAL ${range}`,
        i === 0 ? `SALDO ${range}` : `${year} SALDO ${range}`] };
  });
  const byFolio = new Map<string, Withdrawal[]>();
  for (const w of ctx.withdrawals) if (w.aplica === "COLUMN") byFolio.set(w.folio, [...(byFolio.get(w.folio) || []), w]);

  const ws = wb.addWorksheet("Informe Ahorro", { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  const lastCol = 13 + blocks.length * 5, font = (extra: Partial<ExcelJS.Font> = {}) => ({ name: "Calibri", size: 11, ...extra });
  const thick = { style: "medium" as const, color: argb("000000") }, thin = { style: "thin" as const, color: argb("D9D9D9") };
  ws.mergeCells(1, 1, 1, lastCol);
  const legend = ws.getCell(1, 1);
  legend.value = `Informe Ahorro · Generado el ${ctx.generated} (hora de Sonora). Columnas C a M: archivo «${h.source_name}» (valores al 01-07-2026). ` +
    "En gris: saldo inicial del sistema (la persona no venía en el archivo). En rojo: el saldo final no coincide con el saldo de hoy en SutiApp (ver la nota de la celda). " +
    "Las notas (triángulo rojo en la esquina) detallan los retiros y los ajustes. Rendimiento «Pendiente»: todavía no se calcula; no suma.";
  legend.font = font({ size: 10 });
  legend.alignment = { vertical: "middle", wrapText: true };
  legend.fill = solid("FFF8E1");
  ws.getRow(1).height = 48;
  const heads = ["Folio", "Nombre agremiado", ...INFORME_COLS.map(k => h.headers[k].trim()), ...blocks.flatMap(b => b.heads)];
  heads.forEach((text, i) => {
    const cell = ws.getCell(2, i + 1);
    cell.value = text;
    cell.font = font({ bold: true });
    cell.fill = solid("F2F2F2");
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = { bottom: thick, ...(i >= 13 && (i - 13) % 5 === 0 ? { left: thick } : {}) };
  });
  ws.getRow(2).height = 61;
  const missing = [...historyBy.keys()].filter(f => !peopleBy.has(f));
  if (missing.length) ws.getCell(2, 1).note = `Folios del archivo que no están en Ahorro y no aparecen: ${missing.join(", ")}.`;
  ws.getCell(2, 13).note = `Saldo al 01-07-2026 del archivo «${h.source_name}». En gris: saldo inicial del sistema (la persona no venía en el archivo).`;
  blocks.forEach((_, j) => {
    const c = 14 + j * 5;
    ws.getCell(2, c + 1).note = "Retiros entregados en el periodo; se restan en el saldo. La nota de cada celda dice el importe y la fecha de cada retiro.";
    ws.getCell(2, c + 2).note = "Rendimiento del semestre, abonado al cierre. «Pendiente»: todavía no se calcula para esta persona; no suma.";
    ws.getCell(2, c + 3).note = "Ahorro del periodo + Rendimiento.";
    ws.getCell(2, c + 4).note = (j === 0 ? "Saldo (columna M)" : "Saldo del periodo anterior") + " + Ahorro + Rendimiento − Retiros + Ajustes del periodo. El último coincide con el saldo de hoy en SutiApp; si no, va en rojo.";
  });

  const totals = new Array(lastCol + 1).fill(0);
  ctx.people.forEach((p, k) => {
    const r = k + 3, row = ws.getRow(r), hist = historyBy.get(p.folio);
    row.getCell(1).value = p.folio; row.getCell(1).numFmt = "@"; row.getCell(1).alignment = { horizontal: "center" };
    row.getCell(2).value = p.nombre;
    INFORME_COLS.forEach((key, j) => {
      const cell = row.getCell(3 + j), v = hist?.cells[key];
      if (typeof v === "number") { cell.value = cents(v) / 100; totals[3 + j] += cents(v); }
      cell.numFmt = ACCOUNTING;
    });
    let prev = hist ? cents(hist.cells.M) : cents(p.inicial);
    if (!hist) {
      const m = row.getCell(13);
      m.value = prev / 100; totals[13] += prev;
      m.font = font({ italic: true, color: argb("7F7F7F") }); m.fill = solid("EDEDED");
    }
    const own = byFolio.get(p.folio) || [], ajustes = ajustesBy.get(p.folio) || [];
    // Each «included» item marks one withdrawal of this saver with the same origin, date and amount.
    const inL = new Set<Withdrawal>();
    for (const x of hist?.included || []) {
      const w = own.find(w => !inL.has(w) && w.origen === x.origen && w.fecha === x.fecha && typeof w.monto === "number" && cents(w.monto) === x.monto);
      if (w) inL.add(w);
    }
    blocks.forEach((blk, j) => {
      const c = 14 + j * 5, inBlock = (d: string) => blockOf(d) === blk.b;
      const ahorro = Object.entries(p.celdas || {}).reduce((s, [d, v]) => s + (inBlock(d) ? cents(v) : 0), 0);
      const mine = own.filter(w => inBlock(w.fecha));
      const counted = mine.filter(w => !inL.has(w)), included = mine.filter(w => inL.has(w));
      const retiros = counted.reduce((s, w) => s + cents(w.monto), 0);
      const periodos = p.rend_periodos ?? {}, rend = blk.key in periodos ? cents(periodos[blk.key]) : null;
      const aj = ajustes.filter(a => inBlock(a.fecha)).reduce((s, a) => s + a.monto, 0);
      const saldo = prev + ahorro + (rend ?? 0) - retiros + aj;
      const prevRef = j === 0 ? `M${r}` : `${col(c - 1)}${r}`, N = col(c), O = col(c + 1), P = col(c + 2);
      row.getCell(c).value = ahorro / 100;
      row.getCell(c + 1).value = retiros / 100;
      row.getCell(c + 2).value = rend == null ? "Pendiente" : rend / 100;
      row.getCell(c + 3).value = { formula: `${N}${r}+N(${P}${r})`, result: (ahorro + (rend ?? 0)) / 100 };
      row.getCell(c + 4).value = { formula: `${prevRef}+${N}${r}+N(${P}${r})-${O}${r}${aj ? (aj > 0 ? "+" : "-") + (Math.abs(aj) / 100).toFixed(2) : ""}`, result: saldo / 100 };
      [c, c + 1, c + 3, c + 4].forEach(x => row.getCell(x).numFmt = ACCOUNTING);
      if (rend == null) { row.getCell(c + 2).font = font({ italic: true, color: argb("9A6813") }); row.getCell(c + 2).alignment = { horizontal: "center" }; }
      else row.getCell(c + 2).numFmt = ACCOUNTING;
      const retNote = [
        ...counted.map(w => `Retiro ${w.categoria || "sin tipo"}: ${pesos(cents(w.monto))} — ${ddmmyyyy(w.fecha)}`),
        ...(counted.length > 1 ? [`Total restado: ${pesos(retiros)}`] : []),
        ...included.map(w => `Retiro del ${ddmmyyyy(w.fecha)} por ${pesos(cents(w.monto))} ya incluido en la columna L (no se resta otra vez).`)];
      if (retNote.length) row.getCell(c + 1).note = retNote.join("\n");
      const saldoNote: string[] = [];
      if (aj) saldoNote.push(`Incluye ajustes por ${aj > 0 ? "+" : ""}${pesos(aj)} (correcciones de saldo que no corresponden a una fecha de descuento).`);
      if (j === blocks.length - 1 && saldo !== cents(p.saldo)) {
        saldoNote.push(`No coincide con el saldo de hoy en SutiApp: ${pesos(cents(p.saldo))}.`);
        row.getCell(c + 4).fill = solid("FFC7CE"); row.getCell(c + 4).font = font({ bold: true, color: argb("9C0006") });
      }
      if (saldoNote.length) row.getCell(c + 4).note = saldoNote.join("\n");
      totals[c] += ahorro; totals[c + 1] += retiros; totals[c + 2] += rend ?? 0; totals[c + 3] += ahorro + (rend ?? 0); totals[c + 4] += saldo;
      prev = saldo;
    });
    for (let c = 1; c <= lastCol; c++) {
      const cell = row.getCell(c);
      if (!cell.font) cell.font = font();
      cell.border = { bottom: thin, ...(c >= 14 && (c - 14) % 5 === 0 ? { left: thick } : {}) };
    }
  });
  const lastRow = ctx.people.length + 2, tr = ws.getRow(lastRow + 1);
  tr.getCell(2).value = "TOTAL";
  for (let c = 1; c <= lastCol; c++) {
    const cell = tr.getCell(c);
    if (c >= 3) { cell.value = { formula: `SUM(${col(c)}3:${col(c)}${lastRow})`, result: totals[c] / 100 }; cell.numFmt = ACCOUNTING; }
    cell.font = font({ bold: true }); cell.fill = solid("F2F2F2"); cell.border = { top: thick };
  }
  [7, 40, 11.6, 11.3, 11.6, 12.6, 11.6, 12.6, 12.6, 11.6, 12.6, 15.7, 11.6, ...blocks.flatMap(() => [15, 15, 15, 15, 16])]
    .forEach((w, i) => ws.getColumn(i + 1).width = w);
  ws.autoFilter = `A2:${col(lastCol)}${lastRow}`;
}

Deno.serve(async req => {
  const origin = req.headers.get("origin");
  const json = (status: number, error: string) => new Response(JSON.stringify({ error }), {
    status, headers: { ...headers(origin), "Content-Type": "application/json" }
  });
  if (origin && !origins.includes(origin)) return json(403, "ORIGIN_DENIED");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
  if (req.method !== "POST") return json(405, "METHOD_NOT_ALLOWED");
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return json(401, "AUTH_REQUIRED");
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false }
  });
  try {
    const user = await client.auth.getUser();
    if (user.error || !user.data.user) return json(401, "AUTH_INVALID");
    const { data, error } = await client.rpc("get_admin_savings_jc_amount_report");
    if (error) {
      const safe = /^SAVINGS_(JC_[A-Z_]+|REPORT_DENIED)$/.test(error.message) ? error.message : "SAVINGS_JC_UNAVAILABLE";
      return json(error.code === "42501" ? 403 : safe === "SAVINGS_JC_UNAVAILABLE" ? 503 : 422, safe);
    }
    if (!data || !Array.isArray(data.people)) return json(503, "SAVINGS_JC_UNAVAILABLE");
    // «Informe Ahorro»: without the database function (not installed or rolled back, PGRST202) the Excel is
    // exactly the previous four sheets; any other failure stops the download like the main report does.
    const inf = await client.rpc("get_admin_savings_jc_informe");
    if (inf.error && inf.error.code !== "PGRST202") {
      const safe = /^SAVINGS_(JC_[A-Z_]+|REPORT_DENIED)$/.test(inf.error.message) ? inf.error.message : "SAVINGS_JC_UNAVAILABLE";
      return json(inf.error.code === "42501" ? 403 : safe === "SAVINGS_JC_UNAVAILABLE" ? 503 : 422, safe);
    }
    const { wb, today } = build(data, inf.error ? null : inf.data);
    const bytes = await wb.xlsx.writeBuffer();
    return new Response(new Uint8Array(bytes), { headers: { ...headers(origin),
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="Reporte_JC_Ahorro_${today}.xlsx"`,
      "X-Content-Type-Options": "nosniff"
    } });
  } catch (e) {
    if (e instanceof ReportError) return json(422, e.message);
    return json(503, "SAVINGS_JC_UNAVAILABLE");
  }
});
