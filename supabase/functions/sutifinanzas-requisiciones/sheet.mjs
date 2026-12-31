// H-SUTIFINANZAS-REQUISICIONES-001 · copia al libro (APAGADA hasta que el dueño la encienda).
// Supabase es la fuente única. Esta copia sólo escribe filas cuya llave creó SutiApp:
//   «Requisición»           → fila cuya columna «ID» (antes llamada «PATROCI»; es la de la relación) es el id
//                              (UUID) de la requisición.
//   «Gasto por secretaría»  → fila cuyo «🔒 Row ID Requisición» y «ID Producto» son los UUID de
//                              la requisición y del concepto.
// Glide nunca generó UUID en esas columnas, así que una fila de Glide jamás coincide: no se
// modifica, no se borra y no se agregan columnas. Una fila nueva se inserta justo debajo de la última fila que tiene
// ID, aunque haya renglones vacíos en medio (orden del dueño, 2026-12-31: con el «agregar al final» de Google, que se
// detiene en el primer renglón vacío, la primera requisición real cayó en la fila 20 de «Requisición» y no hasta abajo).
// Insertar el renglón y escribirlo es una sola operación de Google (todo o nada) y nunca escribe sobre un renglón que ya
// existía.
// Eliminar (orden del dueño, 2026-12-27): al eliminar una requisición se borran su fila de «Requisición» y las
// filas de TODOS sus productos en «Gasto por secretaría» (fila completa; columnas y encabezados no se tocan); si se
// recupera, vuelven a agregarse. Al quitar un concepto autorizado se borra la fila de ese producto.
// Listas (decisión del dueño, 2026-12-27: el libro se actualiza con cada cambio hecho en SutiApp):
//   «Clave Secretarias» / «Claves Presupuestales» → la fila con la misma clave y nombre se agrega,
//   se edita o se elimina según lo que hizo el Admin; sólo se tocan esas dos columnas (o la fila al eliminar).
// Rediseño · etapa 5 (plan aprobado 2026-12-28): en las filas de SutiApp también se llenan «Gran total Proyectado»
// (lo programado) y, en cada concepto con reembolso registrado por Finanzas, «Reembolso» (la forma: Transferencia,
// Efectivo o Cheque, como en Glide), «Destinatario» y «Fecha de transferencia». Sin reembolso registrado, «Reembolso»
// sigue con lo de la clasificación, como hoy.
// «Valor final» (decisión del dueño, 2026-12-29): lo que de verdad usó el proyecto, desde la primera devolución o al
// terminar el seguimiento. Va en una columna nueva de «Requisición», agregada a la derecha de la última que ya existe (no
// se mueve ninguna); mientras ese encabezado no exista en el libro, la celda simplemente no se escribe.
// Valores RAW: ningún texto se interpreta como fórmula; fechas como número de serie de Sheets.
export const WORKBOOK = '1-ijVLS90bCtFN6bFW5gEs1Geo2sKri88ER94dH42n60';
export const REQUISITIONS = 'Requisición';
export const EXPENSES = 'Gasto por secretaría';
export const CATALOGS = {
  secretariats: { sheet: 'Clave Secretarias', clave: 'CLAVE SECRETARÍA', name: 'SECRETARIAS' },
  budget_items: { sheet: 'Claves Presupuestales', clave: 'Clave Presupuestal', name: 'PARTIDA PRESUPUESTAL (CONCEPTO DE GASTO)' },
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Estatus (BE) como lo usa hoy el libro: vacío = pendiente.
const STATUS = { approved: 'Aprobado', rejected: 'Rechazado', pending: '', removed: 'Eliminado' };
const METHOD = { transferencia: 'Transferencia', efectivo: 'Efectivo', cheque: 'Cheque' };

export class SheetError extends Error {}

export function column(index) {
  let s = '', n = index + 1;
  while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; }
  return s;
}
const quote = (sheet) => "'" + sheet.replace(/'/g, "''") + "'";
// Fecha u hora local (Hermosillo, sin zona) → número de serie de Sheets.
export function serial(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(value || ''));
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - Date.UTC(1899, 11, 30);
  return Math.round(ms / 864) / 100000;
}
const blank = (v) => v === null || v === undefined ? '' : v;

export function requisitionCells(s) {
  return {
    'ID': s.id, 'PATROCI': s.id, 'REQUISICIÓN': s.folio, 'Número de requisición': s.folio_number, 'Nombre': blank(s.requester_name),
    'Fecha de captura/FECHA DE CAPTURA': blank(serial(s.submitted_at)), 'FECHA DE APLICACION O EJECUCIÓN': blank(serial(s.needed_on)),
    // H/I: secretaría a la que pertenece el gasto (puede ser distinta de la de quien captura).
    'CLAVE SECRETARIA EJECUTORA': blank(s.secretariat?.clave), 'SECRETARIA EJECUTORA': blank(s.secretariat?.name),
    'NOMBRE DEL PROYECTO': blank(s.name), 'JUSTIFICACION': blank(s.justification),
    'CLAVE PRESUPUESTAL': blank(s.budget_item?.clave), 'PARTIDA PRESUPUESTAL': blank(s.budget_item?.name),
    'IMPACTO/ALCANCE DEL PROYECTO': blank(s.beneficiaries), 'LOCALIDAD': blank(s.locality),
    'Gran total Proyectado': blank(s.planned_total), 'Valor final': blank(s.final_value),
  };
}
export function expenseCells(s, c) {
  const k = c.classification || {}, receipt = c.receipt || {}, paid = blank(serial(receipt.paid_on)), refund = c.settlement || null;
  return {
    '🔒 Row ID Requisición': s.id, 'ID Producto': c.id, 'Fecha de registro': blank(serial(s.submitted_at)), 'REQUISICIÓN': s.folio,
    // F/G/H: quien captura y su secretaría (igual que hoy en Glide).
    'CAPTURÓ': blank(s.requester_name), 'Clave Secretaría': blank(s.requester_secretariat?.clave), 'Secretaría': blank(s.requester_secretariat?.name),
    'Concepto': blank(c.description), 'Cantidad': blank(c.quantity), 'Unidad': blank(c.unit), 'Precio Unitario': blank(c.unit_price),
    'Subtotal': blank(c.subtotal), 'Impuestos': blank(c.vat),
    'Gran total Comprobado': c.status === 'removed' ? 0 : blank(c.accepted_total ?? c.total),
    'TIPO DE GASTOS': blank(k.expense_type), 'PROVEEDOR': blank(c.provider), 'Nombre del proveedor': blank(c.provider),
    'Nombre del proyecto': blank(s.name), 'Partida presupuestal': blank(s.budget_item?.name), 'Clave presupuestal': blank(s.budget_item?.clave),
    'Justificación': blank(s.justification), 'Impacto del proyecto': blank(s.beneficiaries), 'Localidad': blank(s.locality),
    'Fecha de aplicación o ejecución': blank(serial(s.needed_on)), 'Tipo de Presupuesto': blank(k.budget_type),
    'Estatus': STATUS[c.status] ?? '', 'Tipo de comprobate gasto': blank(k.receipt_type), 'Forma de pago': blank(k.payment_method),
    'Reembolso': refund ? blank(METHOD[refund.method]) : blank(k.refund), '# de comprobante/factura': blank(receipt.folio), 'Fecha de transferencia/factura': paid,
    'Destinatario': blank(refund && refund.recipient), 'Fecha de transferencia': refund ? blank(serial(refund.paid_on)) : '',
    'FECHA DEL GASTO': paid, 'Fecha del gasto': paid, 'AÑO': blank(s.folio_year),
  };
}

// Encabezados recortados → primera columna con ese texto. Busca la fila de encabezados en las 10 primeras.
export function headerMap(rows, required) {
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const map = new Map();
    (rows[r] || []).forEach((v, i) => { const h = String(v ?? '').trim(); if (h && !map.has(h)) map.set(h, i); });
    if (required.every((h) => map.has(h))) return { row: r, map, width: (rows[r] || []).length };
  }
  throw new SheetError('SHEET_HEADER_NOT_FOUND');
}

export function planSheet(sheet, header, keys, items) {
  // keys: valores de la(s) columna(s) llave por fila (índice 0 = fila 1 del libro).
  // item.remove: borrar TODAS las filas que coinciden (índices de mayor a menor, para no recorrer las demás).
  const updates = [], appends = [], removes = [];
  for (const item of items) {
    const rows = [];
    keys.forEach((k, i) => { if (i > header.row && item.match(k)) rows.push(i); });
    if (item.remove) { removes.push(...rows); continue; }
    const rowIndex = rows.length ? rows[0] : -1;
    if (rowIndex === -1) {
      if (!item.appendable) continue;
      const row = new Array(header.width).fill(null);
      for (const [h, v] of Object.entries(item.cells)) if (header.map.has(h)) row[header.map.get(h)] = v;
      appends.push(row);
    } else {
      for (const [h, v] of Object.entries(item.cells)) if (header.map.has(h))
        updates.push({ range: quote(sheet) + '!' + column(header.map.get(h)) + (rowIndex + 1), values: [[v]] });
    }
  }
  return { updates, appends, removes: [...new Set(removes)].sort((a, b) => b - a) };
}

// Dónde va una fila nueva: índice (0 = fila 1 del libro) del renglón justo debajo de la última fila con valor en la
// primera columna llave (el ID; en las listas, la clave), sin importar los renglones vacíos de en medio. `removed`: filas
// que se borran antes en el mismo paso (no cuentan como última y las de abajo suben un lugar por cada una).
export function appendIndex(header, keys, removed = []) {
  const gone = new Set(removed);
  let last = header.row;
  keys.forEach((k, i) => { if (i > header.row && !gone.has(i) && String(k[0] ?? '').trim() !== '') last = i; });
  return last + 1 - removed.filter((i) => i < last).length;
}
// Una fila para updateCells con el mismo efecto que valueInputOption=RAW: número → número; texto → texto (nunca
// fórmula); vacío o null → celda vacía.
export function rowData(row) {
  return { values: row.map((v) => typeof v === 'number' && Number.isFinite(v) ? { userEnteredValue: { numberValue: v } }
    : typeof v === 'boolean' ? { userEnteredValue: { boolValue: v } }
    : v === null || v === undefined || v === '' ? {} : { userEnteredValue: { stringValue: String(v) } }) };
}
// Inserta renglones nuevos en `index` (con el formato del renglón de arriba) y los escribe; van en la misma petición.
export function insertRows(sheetId, index, rows) {
  return [{ insertDimension: { range: { sheetId, dimension: 'ROWS', startIndex: index, endIndex: index + rows.length }, inheritFromBefore: index > 0 } },
    { updateCells: { start: { sheetId, rowIndex: index, columnIndex: 0 }, rows: rows.map(rowData), fields: 'userEnteredValue' } }];
}

export async function googleToken(env, fetcher) {
  const raw = env('SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON');
  if (!raw) throw new SheetError('GOOGLE_NOT_CONFIGURED');
  let assertion;
  try {
    const account = JSON.parse(raw);
    if (account.type !== 'service_account' || typeof account.private_key !== 'string' || typeof account.client_email !== 'string') throw Error();
    const encode = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    const text = (value) => encode(new TextEncoder().encode(JSON.stringify(value)));
    const now = Math.floor(Date.now() / 1000);
    const unsigned = text({ alg: 'RS256', typ: 'JWT' }) + '.' + text({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 900 });
    const der = Uint8Array.from(atob(account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '')), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    assertion = unsigned + '.' + encode(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))));
  } catch (_) { throw new SheetError('GOOGLE_NOT_CONFIGURED'); }
  const response = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ assertion, grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer' }), signal: AbortSignal.timeout(15000) });
  const token = await response.json().catch(() => ({}));
  if (!response.ok || !token.access_token) throw new SheetError('GOOGLE_AUTH_FAILED');
  return token.access_token;
}

async function google(fetcher, token, path, init = {}) {
  const response = await fetcher('https://sheets.googleapis.com/v4/spreadsheets/' + WORKBOOK + path, { ...init,
    headers: { Authorization: 'Bearer ' + token, ...(init.body ? { 'Content-Type': 'application/json' } : {}) }, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new SheetError(response.status === 403 ? 'GOOGLE_ACCESS_DENIED' : 'GOOGLE_UNAVAILABLE');
  return response.json();
}

// Encabezados + valores de las columnas llave (índice 0 = fila 1 del libro).
async function readKeys(fetcher, token, sheet, cols) {
  const head = await google(fetcher, token, '/values/' + encodeURIComponent(quote(sheet) + '!1:10') + '?valueRenderOption=FORMATTED_VALUE');
  const header = headerMap(head.values || [], cols);
  const ranges = cols.map((h) => 'ranges=' + encodeURIComponent(quote(sheet) + '!' + column(header.map.get(h)) + ':' + column(header.map.get(h)))).join('&');
  const data = await google(fetcher, token, '/values:batchGet?' + ranges + '&majorDimension=COLUMNS&valueRenderOption=UNFORMATTED_VALUE');
  const columns = (data.valueRanges || []).map((v) => (v.values || [])[0] || []);
  const length = Math.max(0, ...columns.map((c) => c.length));
  return { header, keys: Array.from({ length }, (_, i) => columns.map((c) => String(c[i] ?? '').trim())) };
}

// Columna llave de «Requisición»: «ID» (nombre actual del encabezado) o «PATROCI» (su nombre anterior).
async function readRequisitionKeys(fetcher, token) {
  try { return await readKeys(fetcher, token, REQUISITIONS, ['ID', 'REQUISICIÓN']); }
  catch (e) { if (e instanceof SheetError && e.message === 'SHEET_HEADER_NOT_FOUND') return readKeys(fetcher, token, REQUISITIONS, ['PATROCI', 'REQUISICIÓN']); throw e; }
}
async function sheetIds(fetcher, token) {
  const meta = await google(fetcher, token, '?fields=' + encodeURIComponent('sheets.properties(sheetId,title)'));
  return new Map((meta.sheets || []).filter((x) => x.properties).map((x) => [x.properties.title, x.properties.sheetId]));
}

// Escribe la foto de una requisición. Devuelve cuántas celdas actualizó, cuántas filas agregó y cuántas borró.
export async function writeSnapshot(snapshot, token, fetcher) {
  if (!snapshot || !UUID.test(snapshot.id || '') || !/^REQ-\d{4}-\d+$/.test(snapshot.folio || '')) return { updated: 0, appended: 0, removed: 0 };
  const own = (id) => UUID.test(id) && id.toLowerCase() === snapshot.id.toLowerCase();
  const gone = snapshot.state === 'deleted';
  const reqSheet = await readRequisitionKeys(fetcher, token);
  const expSheet = await readKeys(fetcher, token, EXPENSES, ['🔒 Row ID Requisición', 'ID Producto']);
  const reqPlan = planSheet(REQUISITIONS, reqSheet.header, reqSheet.keys, [{ cells: requisitionCells(snapshot), appendable: true, remove: gone,
    match: ([id]) => own(id) }]);
  const expPlan = planSheet(EXPENSES, expSheet.header, expSheet.keys, gone
    ? [{ remove: true, match: ([req]) => own(req) }]
    : (snapshot.concepts || []).filter((c) => UUID.test(c.id || '')).map((c) => ({
      cells: expenseCells(snapshot, c), appendable: true, remove: c.status === 'removed',
      match: ([req, id]) => own(req) && UUID.test(id) && id.toLowerCase() === c.id.toLowerCase() })));
  // Orden: primero se actualizan celdas (los índices leídos siguen valiendo), luego se borran filas de abajo hacia
  // arriba y al final se insertan las nuevas debajo de la última fila con ID.
  const updates = [...reqPlan.updates, ...expPlan.updates];
  if (updates.length) await google(fetcher, token, '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: updates }) });
  let ids = null;
  if (reqPlan.removes.length || expPlan.removes.length) {
    ids = await sheetIds(fetcher, token);
    const requests = [];
    for (const [sheet, plan] of [[REQUISITIONS, reqPlan], [EXPENSES, expPlan]]) if (plan.removes.length) {
      if (!ids.has(sheet)) throw new SheetError('SHEET_NOT_FOUND');
      for (const i of plan.removes) requests.push({ deleteDimension: { range: { sheetId: ids.get(sheet), dimension: 'ROWS', startIndex: i, endIndex: i + 1 } } });
    }
    await google(fetcher, token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests }) });
  }
  const adds = [[REQUISITIONS, reqPlan, reqSheet], [EXPENSES, expPlan, expSheet]].filter(([, plan]) => plan.appends.length);
  if (adds.length) {
    ids = ids || await sheetIds(fetcher, token);
    const requests = [];
    for (const [sheet, plan, data] of adds) {
      if (!ids.has(sheet)) throw new SheetError('SHEET_NOT_FOUND');
      requests.push(...insertRows(ids.get(sheet), appendIndex(data.header, data.keys, plan.removes), plan.appends));
    }
    await google(fetcher, token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests }) });
  }
  return { updated: updates.length, appended: reqPlan.appends.length + expPlan.appends.length, removed: reqPlan.removes.length + expPlan.removes.length };
}

// Un cambio de «Secretarías» o «Claves presupuestales». keys: [clave, nombre] por fila del libro.
const norm = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
export function planCatalog(header, keys, payload) {
  const valid = (x) => x && Number.isInteger(Number(x.clave)) && Number(x.clave) > 0 && norm(x.name) !== '';
  const find = (x) => keys.findIndex((k, i) => i > header.row && String(k[0]).trim() === String(Number(x.clave)) && norm(k[1]) === norm(x.name));
  const { op, before, after } = payload || {};
  if (op === 'add' && valid(after)) return find(after) === -1 ? { append: after } : {};
  if (op === 'edit' && valid(before) && valid(after)) {
    const i = find(before);
    if (i !== -1) return { update: { index: i, value: after } };
    return find(after) === -1 ? { append: after } : {};
  }
  if (op === 'delete' && valid(before)) { const i = find(before); return i === -1 ? {} : { remove: i }; }
  throw new SheetError('CATALOG_CHANGE_INVALID');
}
export async function writeCatalog(payload, token, fetcher) {
  const spec = CATALOGS[payload && payload.list];
  if (!spec) throw new SheetError('CATALOG_CHANGE_INVALID');
  const { header, keys } = await readKeys(fetcher, token, spec.sheet, [spec.clave, spec.name]);
  const plan = planCatalog(header, keys, payload);
  const cell = (h, index) => quote(spec.sheet) + '!' + column(header.map.get(h)) + (index + 1);
  if (plan.update) {
    await google(fetcher, token, '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: [
      { range: cell(spec.clave, plan.update.index), values: [[Number(plan.update.value.clave)]] },
      { range: cell(spec.name, plan.update.index), values: [[String(plan.update.value.name)]] }] }) });
  } else if (plan.append) {
    const row = new Array(header.width).fill(null);
    row[header.map.get(spec.clave)] = Number(plan.append.clave);row[header.map.get(spec.name)] = String(plan.append.name);
    // Igual que las requisiciones: debajo de la última fila que tiene clave, aunque haya renglones vacíos en medio.
    const ids = await sheetIds(fetcher, token);
    if (!ids.has(spec.sheet)) throw new SheetError('SHEET_NOT_FOUND');
    await google(fetcher, token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: insertRows(ids.get(spec.sheet), appendIndex(header, keys), [row]) }) });
  } else if (plan.remove !== undefined) {
    const meta = await google(fetcher, token, '?fields=' + encodeURIComponent('sheets.properties(sheetId,title)'));
    const found = (meta.sheets || []).find((x) => x.properties && x.properties.title === spec.sheet);
    if (!found) throw new SheetError('SHEET_NOT_FOUND');
    await google(fetcher, token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ deleteDimension: { range: {
      sheetId: found.properties.sheetId, dimension: 'ROWS', startIndex: plan.remove, endIndex: plan.remove + 1 } } }] }) });
  }
  return plan;
}

// Un lote del buzón: la base de datos no entrega nada mientras la copia esté apagada.
export async function syncSheet(client, env, fetcher) {
  const { data: jobs, error } = await client.rpc('claim_sutifinanzas_sheet_batch');
  if (error) throw new SheetError('SHEET_CLAIM_FAILED');
  const counts = { claimed: (jobs || []).length, done: 0, deferred: 0 };
  if (!counts.claimed) return counts;
  let token = '', failure = '';
  try { token = await googleToken(env, fetcher); } catch (e) { failure = e instanceof SheetError ? e.message : 'GOOGLE_UNAVAILABLE'; }
  for (const job of jobs) {
    let ok = false, reason = failure;
    const catalog = job.kind === 'catalog';
    if (!failure) try { if (catalog) await writeCatalog(job.payload, token, fetcher); else await writeSnapshot(job.snapshot, token, fetcher); ok = true; }
    catch (e) { reason = e instanceof SheetError ? e.message : 'SHEET_WRITE_FAILED'; }
    const finish = catalog
      ? await client.rpc('finish_sutifinanzas_sheet_job', { p_job: job.job_id, p_lease_token: job.lease_token, p_ok: ok, p_error: ok ? null : reason })
      : await client.rpc('finish_sutifinanzas_sheet', { p_requisition: job.requisition_id, p_lease_token: job.lease_token, p_ok: ok, p_error: ok ? null : reason });
    if (finish.error) throw new SheetError('SHEET_RECEIPT_FAILED');
    if (ok) counts.done++; else counts.deferred++;
  }
  return counts;
}
