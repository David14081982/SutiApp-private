// H-SUTIFINANZAS-REQUISICIONES-001 · prueba sin red de la Edge Function sutifinanzas-requisiciones.
// Ejecuta el index.ts real (Node quita los tipos) con Supabase, web-push y Google simulados.
// Nada sale a la red, a Google ni a la base de datos. Uso: node scripts/test-sutifinanzas-requisiciones-edge.mjs
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fn = path.join(root, 'supabase/functions/sutifinanzas-requisiciones');
const pushStub = 'export default {generateRequestDetails:(sub,payload,opts)=>({endpoint:sub.endpoint,headers:{TTL:String(opts.TTL)},body:payload})};';
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'npm:web-push@3.6.7') return { url: 'data:text/javascript,' + encodeURIComponent(pushStub), shortCircuit: true };
    if (specifier.startsWith('npm:@supabase/')) return { url: 'data:text/javascript,export const createClient=()=>{throw Error("NETWORK_CLIENT_USED")};', shortCircuit: true };
    return next(specifier, context);
  },
});
const { handler, payloadFor } = await import(pathToFileURL(path.join(fn, 'index.ts')).href);
const sheet = await import(pathToFileURL(path.join(fn, 'sheet.mjs')).href);

const KEY = 'k'.repeat(40), ORIGIN = 'https://sutiapp.com';
const REQ = '11111111-1111-4111-8111-111111111111', FILE = '22222222-2222-4222-8222-222222222222';
const EV = '33333333-3333-4333-8333-333333333333', SUB = '44444444-4444-4444-8444-444444444444', CON = '55555555-5555-4555-8555-555555555555';
const CON2 = '66666666-6666-4666-8666-666666666666';
const checks = [];
const check = async (name, body) => { await body(); checks.push(name); console.log('PASS ' + name); };

function setup({ rpc = {}, user = { id: 'u' }, storage = {}, sheetJobs = [], google } = {}) {
  const log = [];
  const env = { SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', REQUEST_PUSH_WORKER_KEY: KEY,
    ALLOWED_APP_ORIGINS: ORIGIN + ',http://localhost:8080', REQUEST_PUSH_VAPID_PUBLIC_KEY: 'pub', REQUEST_PUSH_VAPID_PRIVATE_KEY: 'priv',
    SUTIFINANZAS_GOOGLE_SERVICE_ACCOUNT_JSON: google ? google.account : undefined };
  const deps = {
    env: (name) => env[name],
    createClient: (url, key, options) => {
      log.push(['client', key, options?.global?.headers?.Authorization ?? null]);
      return {
        auth: { getUser: async () => user ? { data: { user }, error: null } : { data: { user: null }, error: { message: 'bad' } } },
        rpc: async (name, args) => {
          log.push(['rpc', key, name, args]);
          if (name === 'claim_sutifinanzas_sheet_batch') return { data: sheetJobs, error: null };
          if (name === 'finish_sutifinanzas_sheet' || name === 'finish_sutifinanzas_sheet_job') return { data: true, error: null };
          const r = rpc[name]; return typeof r === 'function' ? r(args) : r || { data: null, error: null };
        },
        storage: { from: (bucket) => ({
          createSignedUploadUrl: async (p) => (log.push(['upload-url', key, bucket, p]), storage.upload || { data: { token: 'tok', path: p, signedUrl: 'https://x/u' }, error: null }),
          createSignedUrl: async (p, ttl, opts) => (log.push(['view-url', key, bucket, p, ttl, opts]), storage.view || { data: { signedUrl: 'https://x/v?t=1' }, error: null }),
        }) },
      };
    },
    transport: async (url, init) => (log.push(['push', url, JSON.parse(init.body)]), { status: 201, body: { cancel: async () => {} } }),
    google: google ? google.fetch : async () => { throw Error('GOOGLE_USED'); },
  };
  return { serve: handler(deps), log };
}
const post = (body, headers = {}) => new Request('https://fn.invalid/', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const user = (body, extra = {}) => post(body, { authorization: 'Bearer jwt', origin: ORIGIN, ...extra });

await check('payload: kind sutifinanzas, title/body clipped, concept_id only when it is a UUID', async () => {
  const p = payloadFor({ event_id: EV, request_id: REQ, subscription_id: SUB, title: 'T'.repeat(300), body: 'B'.repeat(500), concept_id: CON });
  assert.deepEqual(Object.keys(p).sort(), ['body', 'concept_id', 'event_id', 'kind', 'request_id', 'subscription_id', 'title', 'v']);
  assert.equal(p.kind, 'sutifinanzas'); assert.equal(p.title.length, 100); assert.equal(p.body.length, 240);
  assert.equal(payloadFor({ event_id: EV, request_id: REQ, subscription_id: SUB, concept_id: 'x' }).concept_id, undefined);
});

await check('worker: wrong key or browser origin refused; right key sends the claimed pushes and receipts them', async () => {
  let t = setup();
  assert.equal((await t.serve(post({ job: 'push' }, { 'x-request-push-key': 'nope' }))).status, 401);
  assert.equal((await t.serve(post({ job: 'push' }, { 'x-request-push-key': KEY, origin: ORIGIN }))).status, 401);
  assert.equal((await t.serve(post({ job: 'other' }, { 'x-request-push-key': KEY }))).status, 400);
  t = setup({ rpc: {
    claim_sutifinanzas_push_batch: { data: [
      { id: 'd1', lease_token: 'l1', event_id: EV, request_id: REQ, concept_id: CON, subscription_id: SUB, endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: {}, title: 'Nueva requisición', body: 'REQ-2027-1' },
      { id: 'd2', lease_token: 'l2', event_id: EV, request_id: REQ, subscription_id: SUB, endpoint: 'https://evil.example/x', keys: {}, title: 'x', body: 'y' }], error: null },
    finish_sutifinanzas_push: { data: true, error: null } } });
  const r = await t.serve(post({ job: 'push' }, { 'x-request-push-key': KEY }));
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.deepEqual(out.push, { claimed: 2, accepted: 1, deferred: 1 });
  assert.deepEqual(out.sheet, { claimed: 0, done: 0, deferred: 0 });
  const sent = t.log.filter((l) => l[0] === 'push');
  assert.equal(sent.length, 1); assert.equal(sent[0][2].kind, 'sutifinanzas'); assert.equal(sent[0][2].concept_id, CON);
  const fin = t.log.filter((l) => l[2] === 'finish_sutifinanzas_push').map((l) => [l[3].p_id, l[3].p_http_status]);
  assert.deepEqual(fin.sort(), [['d1', 201], ['d2', 400]]);
  assert(t.log.filter((l) => l[0] === 'client').every((l) => l[1] === 'service'));
});

await check('files: session, origin and strict body required before the database is asked', async () => {
  const t = setup();
  assert.equal((await t.serve(post({ op: 'view', file_id: FILE }, { origin: ORIGIN }))).status, 401);
  assert.equal((await t.serve(user({ op: 'view', file_id: FILE }, { origin: 'https://evil.example' }))).status, 403);
  assert.equal((await t.serve(user({ op: 'view', file_id: FILE, path: 'x' }))).status, 400);
  assert.equal((await t.serve(user({ op: 'upload', requisition_id: REQ, kind: 'quote', name: 'a.exe', mime: 'application/x-msdownload', size: 10 }))).status, 400);
  assert.equal((await t.serve(user({ op: 'upload', requisition_id: REQ, kind: 'quote', name: 'a.pdf', mime: 'application/pdf', size: 20971521 }))).status, 400);
  assert.equal((await t.serve(user('{bad'))).status, 400);
  assert.equal(t.log.filter((l) => l[0] === 'rpc').length, 0);
  const options = await t.serve(new Request('https://fn.invalid/', { method: 'OPTIONS', headers: { origin: ORIGIN } }));
  assert.equal(options.status, 204); assert.equal(options.headers.get('access-control-allow-origin'), ORIGIN);
});

await check('upload: the database decides with the person session; only then the service key signs the upload', async () => {
  const path = 'sf-req/' + REQ + '/' + FILE;
  let t = setup({ rpc: { sutifinanzas_command: { data: null, error: { message: 'SF_FILE_DENIED' } } } });
  let r = await t.serve(user({ op: 'upload', requisition_id: REQ, kind: 'quote', name: 'cotizacion.pdf', mime: 'application/pdf', size: 1000 }));
  assert.equal(r.status, 403); assert.equal((await r.json()).error, 'SF_FILE_DENIED');
  assert.equal(t.log.filter((l) => l[0] === 'upload-url').length, 0);
  t = setup({ rpc: { sutifinanzas_command: (a) => (assert.equal(a.p_action, 'FILE_PREPARE'), { data: { file_id: FILE, bucket: 'sutifinanzas-requisiciones', path }, error: null }) } });
  r = await t.serve(user({ op: 'upload', requisition_id: REQ, kind: 'quote', name: 'cotizacion.pdf', mime: 'APPLICATION/PDF', size: 1000 }));
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { file_id: FILE, path, token: 'tok' });
  const rpcCall = t.log.find((l) => l[0] === 'rpc');
  assert.equal(rpcCall[1], 'anon'); assert.equal(rpcCall[3].p_data.mime, 'application/pdf');
  assert.deepEqual(t.log.find((l) => l[0] === 'upload-url'), ['upload-url', 'service', 'sutifinanzas-requisiciones', path]);
  assert.deepEqual(t.log.filter((l) => l[0] === 'client').map((l) => [l[1], l[2]]), [['anon', 'Bearer jwt'], ['service', null]]);
  // A database answer that points elsewhere is never signed.
  t = setup({ rpc: { sutifinanzas_command: { data: { file_id: FILE, bucket: 'other', path }, error: null } } });
  assert.equal((await t.serve(user({ op: 'upload', requisition_id: REQ, kind: 'quote', name: 'c.pdf', mime: 'application/pdf', size: 9 }))).status, 409);
  assert.equal(t.log.filter((l) => l[0] === 'upload-url').length, 0);
});

await check('view: signed link lives 300 s; unknown file is 404; invalid session is 401', async () => {
  const path = 'sf-req/' + REQ + '/' + FILE;
  let t = setup({ rpc: { sutifinanzas_command: { data: { bucket: 'sutifinanzas-requisiciones', path, name: 'factura.pdf', mime: 'application/pdf' }, error: null } } });
  let r = await t.serve(user({ op: 'view', file_id: FILE, download: true }));
  assert.equal(r.status, 200); const out = await r.json();
  assert.equal(out.expires_in, 300); assert.equal(out.name, 'factura.pdf');
  assert.deepEqual(t.log.find((l) => l[0] === 'view-url'), ['view-url', 'service', 'sutifinanzas-requisiciones', path, 300, { download: 'factura.pdf' }]);
  t = setup({ rpc: { sutifinanzas_command: { data: null, error: { message: 'SF_NOT_FOUND' } } } });
  assert.equal((await t.serve(user({ op: 'view', file_id: FILE }))).status, 404);
  t = setup({ user: null });
  assert.equal((await t.serve(user({ op: 'view', file_id: FILE }))).status, 401);
  t = setup({ rpc: { sutifinanzas_command: { data: null, error: { message: 'permission denied for function x' } } } });
  r = await t.serve(user({ op: 'view', file_id: FILE }));
  assert.equal((await r.json()).error, 'SF_UNAVAILABLE');
});

await check('sheet mapping: Requisición H/I = secretaría del gasto; Gasto F/G/H = quien captura; RAW dates as serials; lo programado, the valor final and the registered reembolso (form, recipient, date)', async () => {
  assert.equal(sheet.column(0), 'A'); assert.equal(sheet.column(25), 'Z'); assert.equal(sheet.column(56), 'BE'); assert.equal(sheet.column(67), 'BP');
  assert.equal(sheet.serial('1899-12-31'), 1); assert.equal(sheet.serial('2026-12-27T12:00:00'), 46383.5);
  const s = { id: REQ, folio: 'REQ-2027-5', folio_number: 5, folio_year: 2027, requester_name: 'Persona A', submitted_at: '2027-01-02T09:30:00',
    secretariat: { id: 7, clave: 70, name: 'Secretaría del gasto' }, requester_secretariat: { id: 3, clave: 30, name: 'Secretaría de quien captura' }, budget_item: { id: 2, clave: 20, name: 'Partida' } };
  const rc = sheet.requisitionCells(s);
  // Las columnas de clave llevan la clave capturada (la de la hoja), no el número interno.
  assert.equal(rc['CLAVE SECRETARIA EJECUTORA'], 70); assert.equal(rc['SECRETARIA EJECUTORA'], 'Secretaría del gasto'); assert.equal(rc['Nombre'], 'Persona A'); assert.equal(rc['CLAVE PRESUPUESTAL'], 20);
  const ec = sheet.expenseCells(s, { id: CON, status: 'approved', total: 116, classification: { expense_type: 'Papelería' } });
  assert.equal(ec['CAPTURÓ'], 'Persona A'); assert.equal(ec['Clave Secretaría'], 30); assert.equal(ec['Secretaría'], 'Secretaría de quien captura'); assert.equal(ec['Clave presupuestal'], 20);
  assert.equal(ec['Estatus'], 'Aprobado'); assert.equal(ec['AÑO'], 2027); assert.equal(ec['TIPO DE GASTOS'], 'Papelería'); assert.equal(ec['Gran total Comprobado'], 116);
  assert.equal(sheet.expenseCells(s, { id: CON, status: 'pending' })['Estatus'], '');
  // Etapa 5: lo programado y el reembolso registrado; sin reembolso, «Reembolso» sigue con la clasificación.
  assert.equal(rc['Gran total Proyectado'], ''); assert.equal(sheet.requisitionCells({ ...s, planned_total: 6000 })['Gran total Proyectado'], 6000);
  // Valor final (2026-12-29): vacío hasta la primera devolución o el fin del seguimiento.
  assert.equal(rc['Valor final'], ''); assert.equal(sheet.requisitionCells({ ...s, final_value: 4050 })['Valor final'], 4050);
  // La columna nueva va al final: si el encabezado existe se escribe ahí; si aún no existe, no se escribe nada.
  const own = [{ cells: sheet.requisitionCells({ ...s, final_value: 4050 }), appendable: true, match: ([id]) => id === REQ }];
  const pv = sheet.planSheet('Requisición', sheet.headerMap([['ID', 'REQUISICIÓN', 'Nombre', 'Gran total Proyectado', 'Otra', 'Valor final']], ['ID', 'REQUISICIÓN']), [['ID'], [REQ]], own);
  assert(pv.updates.some((u) => u.range === "'Requisición'!F2" && u.values[0][0] === 4050));
  const pn = sheet.planSheet('Requisición', sheet.headerMap([['ID', 'REQUISICIÓN', 'Nombre']], ['ID', 'REQUISICIÓN']), [['ID'], [REQ]], own);
  assert(!pn.updates.some((u) => u.values[0][0] === 4050) && pn.updates.length > 0);
  assert.equal(ec['Reembolso'], ''); assert.equal(ec['Destinatario'], ''); assert.equal(ec['Fecha de transferencia'], '');
  assert.equal(sheet.expenseCells(s, { id: CON, status: 'approved', classification: { refund: 'Efectivo' } })['Reembolso'], 'Efectivo');
  const er = sheet.expenseCells(s, { id: CON, status: 'approved', classification: { refund: 'Destinatario' }, settlement: { method: 'transferencia', recipient: 'Persona A', paid_on: '2026-12-27', amount: 100 } });
  assert.equal(er['Reembolso'], 'Transferencia'); assert.equal(er['Destinatario'], 'Persona A'); assert.equal(er['Fecha de transferencia'], 46383);
  assert.equal(sheet.expenseCells(s, { id: CON, status: 'approved', settlement: { method: 'cheque', recipient: 'Persona B', paid_on: '2026-12-28' } })['Reembolso'], 'Cheque');
});

// Peticiones a Google que insertan renglones nuevos (insertDimension + updateCells en una sola petición).
const insertBatches = (calls) => calls.filter((c) => c[0].endsWith(':batchUpdate') && c[2] && c[2].requests && c[2].requests.some((r) => r.insertDimension));

await check('sheet copy: a new row goes right below the LAST row with ID even with empty rows in between (2026-12-31: it landed in row 20); rows deleted first are discounted; text is never a formula', async () => {
  const header = { row: 0, map: new Map([['ID', 0]]), width: 3 };
  // Como el libro real: fila 1 encabezado, filas 2–748 de Glide con renglones vacíos en medio (la 20, la 23, la 500) y
  // dos renglones vacíos al final, que no cuentan.
  const keys = [['ID']];
  for (let r = 2; r <= 748; r++) keys.push([r === 20 || r === 23 || r === 500 ? '' : 'glide' + r]);
  keys.push(['']); keys.push(['']);
  assert.equal(sheet.appendIndex(header, keys), 748, 'index 748 = row 749, right below the last row with ID (748)');
  assert.equal(sheet.appendIndex(header, [['ID']]), 1, 'only the header: right below it');
  assert.equal(sheet.appendIndex({ ...header, row: 1 }, [['x'], ['ID']]), 2, 'a header in row 2');
  assert.equal(sheet.appendIndex(header, keys, [10, 3]), 746, 'two rows above are deleted first: the last one moves up two');
  assert.equal(sheet.appendIndex(header, keys, [747]), 747, 'the last row with ID is deleted first: the new one goes below the previous one');
  assert.deepEqual(sheet.rowData(['=HYPERLINK("x")', 46387.5, '', null, undefined, 0, true]).values,
    [{ userEnteredValue: { stringValue: '=HYPERLINK("x")' } }, { userEnteredValue: { numberValue: 46387.5 } }, {}, {}, {}, { userEnteredValue: { numberValue: 0 } }, { userEnteredValue: { boolValue: true } }]);
  const [ins, cells] = sheet.insertRows(22, 748, [['a', 1], ['b', 2]]);
  assert.deepEqual(ins, { insertDimension: { range: { sheetId: 22, dimension: 'ROWS', startIndex: 748, endIndex: 750 }, inheritFromBefore: true } });
  assert.deepEqual(cells.updateCells.start, { sheetId: 22, rowIndex: 748, columnIndex: 0 }); assert.equal(cells.updateCells.fields, 'userEnteredValue');
  assert.equal(cells.updateCells.rows.length, 2);
  assert.equal(sheet.insertRows(22, 0, [['a']])[0].insertDimension.inheritFromBefore, false, 'row 1 has nothing above to copy the format from');
});

await check('sheet copy: never touches Glide rows, updates only its own UUID rows, inserts new ones below the last row with ID (never Google «append»)', async () => {
  const reqHeader = ['PATROCI', 'REQUISICIÓN', 'Número de requisición', 'Imagen Perfil', 'Nombre'];
  const expHeader = ['🔒 Row ID Requisición', 'ID Producto', 'Fecha de registro', 'REQUISICIÓN', 'Imagen Perfil', 'CAPTURÓ', 'Clave Secretaría', 'Secretaría', 'x', 'Concepto', 'y', 'z', ' Precio Unitario', 'Subtotal', 'Gran total Comprobado', 'TIPO DE GASTOS', 'Impuestos ', 'Estatus'];
  const calls = [];
  const account = JSON.stringify({ type: 'service_account', client_email: 'a@b.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\n' + (await exportKey()) + '\n-----END PRIVATE KEY-----' });
  const fetchGoogle = async (url, init = {}) => {
    calls.push([url, init.method || 'GET', typeof init.body === 'string' ? JSON.parse(init.body) : null]);
    const json = (v) => ({ ok: true, status: 200, json: async () => v });
    if (url.startsWith('https://oauth2.googleapis.com/')) { assert(String(init.body).includes('grant_type')); return json({ access_token: 'gtoken' }); }
    const u = decodeURIComponent(url);
    if (u.includes("'Requisición'!1:10")) return json({ values: [reqHeader] });
    if (u.includes("'Gasto por secretaría'!1:10")) return json({ values: [[], expHeader] });
    if (u.includes(':batchGet') && u.includes("'Requisición'")) return json({ valueRanges: [{ values: [['PATROCI', '-Glide1', REQ.toUpperCase()]] }, { values: [['REQUISICIÓN', 'REQ-2027-5', 'REQ-2027-5']] }] });
    if (u.includes(':batchGet')) return json({ valueRanges: [{ values: [['', '🔒 Row ID Requisición', 'GlideRow', REQ]] }, { values: [['', 'ID Producto', CON, CON]] }] });
    if (u.includes('?fields=')) return json({ sheets: [{ properties: { sheetId: 11, title: 'Requisición' } }, { properties: { sheetId: 22, title: 'Gasto por secretaría' } }] });
    return json({});
  };
  const snapshot = { id: REQ, folio: 'REQ-2027-5', folio_number: 5, folio_year: 2027, requester_name: '=HYPERLINK("x")', submitted_at: '2027-01-02T09:30:00',
    secretariat: { id: 7, clave: 7, name: 'S7' }, requester_secretariat: { id: 3, clave: 3, name: 'S3' }, budget_item: { id: 2, clave: 2, name: 'P' },
    concepts: [{ id: CON, description: 'Hojas', status: 'approved', total: 116 }, { id: CON2, description: 'Tóner', status: 'pending', total: 50 }, { id: '77777777-7777-4777-8777-777777777777', status: 'removed', total: 9 }] };
  const t = setup({ sheetJobs: [{ requisition_id: REQ, lease_token: 'lt', snapshot }], google: { account, fetch: fetchGoogle } });
  const r = await t.serve(post({ job: 'push' }, { 'x-request-push-key': KEY }));
  assert.equal(r.status, 200); const result = await r.json(); assert.equal(t.log.find((l) => l[2] === "finish_sutifinanzas_sheet")[3].p_error, null); assert.deepEqual(result.sheet, { claimed: 1, done: 1, deferred: 0 });
  const batch = calls.find((c) => c[0].includes(':batchUpdate'));
  assert.equal(batch[2].valueInputOption, 'RAW');
  const ranges = batch[2].data.map((d) => d.range);
  // Requisición: Glide row 2 ('-Glide1') untouched; own row 3 (UUID in PATROCI) updated.
  assert(ranges.includes("'Requisición'!A3") && ranges.includes("'Requisición'!E3") && !ranges.some((x) => /'Requisición'!\w+2$/.test(x)));
  assert.equal(batch[2].data.find((d) => d.range === "'Requisición'!E3").values[0][0], '=HYPERLINK("x")');
  // Gasto: row 3 has Glide row id with the same concept id → untouched; row 4 is ours → updated.
  assert(ranges.includes("'Gasto por secretaría'!R4") && !ranges.some((x) => /secretaría'!\w+3$/.test(x)));
  assert.equal(batch[2].data.find((d) => d.range === "'Gasto por secretaría'!R4").values[0][0], 'Aprobado');
  assert(!calls.some((c) => c[0].includes(':append')), 'Google «append» is never used: it stops at the first empty row');
  const inserts = insertBatches(calls);
  assert.equal(inserts.length, 1);
  const [ins, cells] = inserts[0][2].requests;
  // Gasto: la última fila con ID es la 4 (índice 3) → el renglón nuevo se inserta justo debajo (índice 4 = fila 5).
  assert.deepEqual(ins, { insertDimension: { range: { sheetId: 22, dimension: 'ROWS', startIndex: 4, endIndex: 5 }, inheritFromBefore: true } });
  assert.equal(cells.updateCells.rows.length, 1, 'the pending concept is added; the removed one is never created');
  assert.deepEqual(cells.updateCells.start, { sheetId: 22, rowIndex: 4, columnIndex: 0 });
  const v = cells.updateCells.rows[0].values;
  assert.deepEqual(v[1], { userEnteredValue: { stringValue: CON2 } }); assert.deepEqual(v[17], {}); assert.deepEqual(v[4], {});
  const fin = t.log.find((l) => l[2] === 'finish_sutifinanzas_sheet');
  assert.deepEqual(fin[3], { p_requisition: REQ, p_lease_token: 'lt', p_ok: true, p_error: null });
});

await check('sheet copy: Google refusal is receipted as deferred and never stops the pushes', async () => {
  const t = setup({ sheetJobs: [{ requisition_id: REQ, lease_token: 'lt', snapshot: { id: REQ, folio: 'REQ-2027-5' } }], google: { account: '{"type":"x"}', fetch: async () => { throw Error('unused'); } } });
  const r = await t.serve(post({ job: 'push' }, { 'x-request-push-key': KEY }));
  assert.equal(r.status, 200); assert.deepEqual((await r.json()).sheet, { claimed: 1, done: 0, deferred: 1 });
  assert.equal(t.log.find((l) => l[2] === 'finish_sutifinanzas_sheet')[3].p_error, 'GOOGLE_NOT_CONFIGURED');
});

await check('list copy: Clave Secretarias / Claves Presupuestales follow add, edit and delete by clave and name; only those cells or that row', async () => {
  const header = { row: 0, map: new Map([['CLAVE SECRETARÍA', 1], ['SECRETARIAS', 0]]), width: 2 };
  const keys = [['CLAVE SECRETARÍA', 'SECRETARIAS'], ['1', 'Secretaría General'], ['12', 'Secretaría de Prensa']];
  assert.deepEqual(sheet.planCatalog(header, keys, { op: 'add', after: { clave: 32, name: 'Nueva' } }), { append: { clave: 32, name: 'Nueva' } });
  assert.deepEqual(sheet.planCatalog(header, keys, { op: 'add', after: { clave: 12, name: ' secretaría  de prensa ' } }), {}, 'a retried add is not appended twice');
  assert.deepEqual(sheet.planCatalog(header, keys, { op: 'edit', before: { clave: 12, name: 'Secretaría de Prensa' }, after: { clave: 12, name: 'Prensa' } }), { update: { index: 2, value: { clave: 12, name: 'Prensa' } } });
  assert.deepEqual(sheet.planCatalog(header, keys, { op: 'edit', before: { clave: 99, name: 'No está' }, after: { clave: 99, name: 'Ahora sí' } }), { append: { clave: 99, name: 'Ahora sí' } });
  assert.deepEqual(sheet.planCatalog(header, keys, { op: 'delete', before: { clave: 12, name: 'Secretaría de Prensa' } }), { remove: 2 });
  assert.deepEqual(sheet.planCatalog(header, keys, { op: 'delete', before: { clave: 13, name: 'Secretaría de Prensa' } }), {}, 'same name with another clave is not deleted');
  assert.throws(() => sheet.planCatalog(header, keys, { op: 'edit', before: null, after: { clave: 1, name: 'x' } }), /CATALOG_CHANGE_INVALID/);
  const calls = [];
  const account = JSON.stringify({ type: 'service_account', client_email: 'a@b.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\n' + (await exportKey()) + '\n-----END PRIVATE KEY-----' });
  const fetchGoogle = async (url, init = {}) => {
    calls.push([decodeURIComponent(url), init.method || 'GET', typeof init.body === 'string' ? JSON.parse(init.body) : null]);
    const json = (v) => ({ ok: true, status: 200, json: async () => v });
    if (url.startsWith('https://oauth2.googleapis.com/')) return json({ access_token: 'gtoken' });
    const u = decodeURIComponent(url);
    if (u.includes("'Clave Secretarias'!1:10")) return json({ values: [['SECRETARIAS ', 'CLAVE SECRETARÍA']] });
    if (u.includes("'Claves Presupuestales'!1:10")) return json({ values: [['Clave Presupuestal', 'PARTIDA PRESUPUESTAL (CONCEPTO DE GASTO)', 'Gasto Total', 'Efectivo', 'Tarjeta', 'Transferencia', '🔒 Row ID', 'Selección Choice']] });
    if (u.includes(':batchGet') && u.includes("'Clave Secretarias'")) return json({ valueRanges: [{ values: [['CLAVE SECRETARÍA', 1, 12]] }, { values: [['SECRETARIAS ', 'Secretaría General', 'Secretaría de Prensa']] }] });
    if (u.includes(':batchGet')) return json({ valueRanges: [{ values: [['Clave Presupuestal', 1, 18, 19]] }, { values: [['PARTIDA PRESUPUESTAL (CONCEPTO DE GASTO)', 'Fechas', 'Papelería y artículos de oficina', 'Impresiones']] }] });
    if (u.includes('?fields=')) return json({ sheets: [{ properties: { sheetId: 414088959, title: 'Clave Secretarias' } }, { properties: { sheetId: 1123273004, title: 'Claves Presupuestales' } }] });
    return json({});
  };
  const t = setup({ sheetJobs: [
    { kind: 'catalog', job_id: 5, lease_token: 'c1', payload: { list: 'secretariats', op: 'edit', before: { clave: 12, name: 'Secretaría de Prensa' }, after: { clave: 12, name: 'Secretaría de Prensa y Difusión' } } },
    { kind: 'catalog', job_id: 6, lease_token: 'c2', payload: { list: 'budget_items', op: 'delete', before: { clave: 18, name: 'Papelería y artículos de oficina' }, after: null } },
    { kind: 'catalog', job_id: 7, lease_token: 'c3', payload: { list: 'budget_items', op: 'add', before: null, after: { clave: 39, name: 'Nueva partida' } } },
    { kind: 'catalog', job_id: 8, lease_token: 'c4', payload: { list: 'otra', op: 'add', after: { clave: 1, name: 'x' } } }], google: { account, fetch: fetchGoogle } });
  const r = await t.serve(post({ job: 'push' }, { 'x-request-push-key': KEY }));
  assert.equal(r.status, 200); assert.deepEqual((await r.json()).sheet, { claimed: 4, done: 3, deferred: 1 });
  const update = calls.find((c) => c[0].includes('/values:batchUpdate'));
  assert.equal(update[2].valueInputOption, 'RAW');
  assert.deepEqual(update[2].data, [{ range: "'Clave Secretarias'!B3", values: [[12]] }, { range: "'Clave Secretarias'!A3", values: [['Secretaría de Prensa y Difusión']] }]);
  const del = calls.find((c) => c[0].endsWith(':batchUpdate') && c[2] && c[2].requests && c[2].requests.some((r) => r.deleteDimension));
  assert.deepEqual(del[2].requests, [{ deleteDimension: { range: { sheetId: 1123273004, dimension: 'ROWS', startIndex: 2, endIndex: 3 } } }]);
  assert(!calls.some((c) => c[0].includes(':append')));
  const adds = insertBatches(calls);assert.equal(adds.length, 1);
  // Claves Presupuestales: la última fila con clave es la 4 (índice 3) → la nueva va justo debajo (índice 4).
  assert.deepEqual(adds[0][2].requests[0], { insertDimension: { range: { sheetId: 1123273004, dimension: 'ROWS', startIndex: 4, endIndex: 5 }, inheritFromBefore: true } });
  assert.deepEqual(adds[0][2].requests[1].updateCells.rows, [{ values: [{ userEnteredValue: { numberValue: 39 } }, { userEnteredValue: { stringValue: 'Nueva partida' } }, {}, {}, {}, {}, {}, {}] }]);
  assert(!calls.some((c) => c[0].includes("'Requisición'") || c[0].includes("'Gasto por secretaría'")), 'list changes never touch the requisition sheets');
  const fins = t.log.filter((l) => l[2] === 'finish_sutifinanzas_sheet_job').map((l) => l[3]);
  assert.deepEqual(fins.map((f) => [f.p_job, f.p_ok, f.p_error]), [[5, true, null], [6, true, null], [7, true, null], [8, false, 'CATALOG_CHANGE_INVALID']]);
  assert(!t.log.some((l) => l[2] === 'finish_sutifinanzas_sheet'));
});

// Libro con el encabezado «ID» (antes «PATROCI»), filas de Glide y (si own) las filas propias de la requisición REQ.
function deletionBench({ own = true } = {}) {
  const calls = [];
  const reqHeader = ['ID', 'REQUISICIÓN', 'Número de requisición', 'Imagen Perfil', 'Nombre'];
  const expHeader = ['🔒 Row ID Requisición', 'ID Producto', 'Fecha de registro', 'REQUISICIÓN', 'Imagen Perfil', 'CAPTURÓ', 'Estatus', 'Gran total Comprobado'];
  const mine = (v, other) => own ? v : other;
  const fetchGoogle = async (url, init = {}) => {
    calls.push([decodeURIComponent(url), init.method || 'GET', typeof init.body === 'string' ? JSON.parse(init.body) : null]);
    const json = (v) => ({ ok: true, status: 200, json: async () => v });
    if (url.startsWith('https://oauth2.googleapis.com/')) return json({ access_token: 'gtoken' });
    const u = decodeURIComponent(url);
    if (u.includes("'Requisición'!1:10")) return json({ values: [reqHeader] });
    if (u.includes("'Gasto por secretaría'!1:10")) return json({ values: [expHeader] });
    // Requisición: fila 2 de Glide, fila 3 nuestra. Gasto: fila 2 Glide, filas 3 y 5 nuestras (CON, CON2), fila 4 de otra requisición.
    if (u.includes(':batchGet') && u.includes("'Requisición'")) return json({ valueRanges: [{ values: [['ID', 'GfZue-gKQCiFRNrYuaZoWA', mine(REQ, 'OtraFila')]] }, { values: [['REQUISICIÓN', 'REQ-2026-131', 'REQ-2027-5']] }] });
    if (u.includes(':batchGet')) return json({ valueRanges: [{ values: [['🔒 Row ID Requisición', 'GfZue-gKQCiFRNrYuaZoWA', mine(REQ, 'OtraFila'), '88888888-8888-4888-8888-888888888888', mine(REQ, 'OtraFila')]] },
      { values: [['ID Producto', 'x1', CON, '99999999-9999-4999-8999-999999999999', CON2]] }] });
    if (u.includes('?fields=')) return json({ sheets: [{ properties: { sheetId: 11, title: 'Requisición' } }, { properties: { sheetId: 22, title: 'Gasto por secretaría' } }] });
    return json({});
  };
  return { calls, fetchGoogle };
}
const base = { id: REQ, folio: 'REQ-2027-5', folio_number: 5, folio_year: 2027, requester_name: 'Persona A', submitted_at: '2027-01-02T09:30:00',
  secretariat: { id: 7, clave: 7, name: 'S7' }, requester_secretariat: { id: 3, clave: 3, name: 'S3' }, budget_item: { id: 2, clave: 2, name: 'P' } };
const rowDeletes = (calls) => calls.filter((c) => c[0].endsWith(':batchUpdate') && c[2] && c[2].requests && c[2].requests.some((r) => r.deleteDimension));
const cell = (c) => c.userEnteredValue && (c.userEnteredValue.stringValue ?? c.userEnteredValue.numberValue);
const cellWrites = (calls) => calls.filter((c) => c[0].includes('/values:batchUpdate'));

await check('sheet copy: the relation column is «ID» (formerly «PATROCI», which still works: test above); a new requisition writes its id there', async () => {
  const b = deletionBench();
  const snapshot = { ...base, id: '12121212-1212-4121-8121-121212121212', folio: 'REQ-2027-6', state: 'pending', concepts: [] };
  assert.deepEqual(await sheet.writeSnapshot(snapshot, 'gtoken', b.fetchGoogle), { updated: 0, appended: 1, removed: 0 });
  const adds = insertBatches(b.calls);assert.equal(adds.length, 1);
  // Requisición: la última fila con ID es la 3 (índice 2) → la nueva va justo debajo (índice 3 = fila 4).
  assert.deepEqual(adds[0][2].requests[0].insertDimension.range, { sheetId: 11, dimension: 'ROWS', startIndex: 3, endIndex: 4 });
  const v = adds[0][2].requests[1].updateCells.rows[0].values;
  assert.equal(cell(v[0]), snapshot.id);assert.equal(cell(v[1]), 'REQ-2027-6');
  assert.equal(rowDeletes(b.calls).length, 0, 'nothing is deleted');
});

await check('sheet copy: deleting a requisition deletes its row and the rows of ALL its products (whole rows, bottom to top); Glide rows and other requisitions untouched; no cell written', async () => {
  const b = deletionBench();
  const snapshot = { ...base, state: 'deleted', concepts: [{ id: CON, status: 'approved', total: 10 }] };
  assert.deepEqual(await sheet.writeSnapshot(snapshot, 'gtoken', b.fetchGoogle), { updated: 0, appended: 0, removed: 3 });
  const del = rowDeletes(b.calls);
  assert.equal(del.length, 1);
  assert.deepEqual(del[0][2].requests, [
    { deleteDimension: { range: { sheetId: 11, dimension: 'ROWS', startIndex: 2, endIndex: 3 } } },
    { deleteDimension: { range: { sheetId: 22, dimension: 'ROWS', startIndex: 4, endIndex: 5 } } },
    { deleteDimension: { range: { sheetId: 22, dimension: 'ROWS', startIndex: 2, endIndex: 3 } } }]);
  assert.equal(cellWrites(b.calls).length, 0);assert(!b.calls.some((c) => c[0].includes(':append')));assert.equal(insertBatches(b.calls).length, 0);
  // Ya borrada (reintento): no encuentra filas propias y no borra nada más.
  const again = deletionBench({ own: false });
  assert.deepEqual(await sheet.writeSnapshot(snapshot, 'gtoken', again.fetchGoogle), { updated: 0, appended: 0, removed: 0 });
  assert.equal(rowDeletes(again.calls).length, 0);
});

await check('sheet copy: a recovered requisition (its rows were deleted) is appended again with its products; removed products are not', async () => {
  const b = deletionBench({ own: false });
  const snapshot = { ...base, state: 'approved', concepts: [{ id: CON, status: 'approved', total: 10 }, { id: CON2, status: 'removed', total: 5 }] };
  assert.deepEqual(await sheet.writeSnapshot(snapshot, 'gtoken', b.fetchGoogle), { updated: 0, appended: 2, removed: 0 });
  const adds = insertBatches(b.calls);
  assert.equal(adds.length, 1, 'both sheets in one request to Google (all or nothing)');
  const r = adds[0][2].requests;
  // Requisición: última fila con ID = índice 2 → índice 3. Gasto: última = índice 4 → índice 5.
  assert.deepEqual(r.map((x) => x.insertDimension && x.insertDimension.range), [{ sheetId: 11, dimension: 'ROWS', startIndex: 3, endIndex: 4 }, undefined, { sheetId: 22, dimension: 'ROWS', startIndex: 5, endIndex: 6 }, undefined]);
  assert.equal(cell(r[1].updateCells.rows[0].values[0]), REQ);
  assert.deepEqual(r[3].updateCells.rows.map((x) => [cell(x.values[0]), cell(x.values[1]), cell(x.values[6])]), [[REQ, CON, 'Aprobado']]);
  assert.equal(rowDeletes(b.calls).length, 0);
});

await check('sheet copy: removing an authorized product deletes only that product row; the requisition and the other products are updated first', async () => {
  const b = deletionBench();
  const snapshot = { ...base, state: 'approved', concepts: [{ id: CON, status: 'approved', total: 10 }, { id: CON2, status: 'removed', total: 5 }] };
  assert.deepEqual(await sheet.writeSnapshot(snapshot, 'gtoken', b.fetchGoogle), { updated: 11, appended: 0, removed: 1 });
  const [upd] = cellWrites(b.calls);
  assert(upd[2].data.every((d) => /!\w+3$/.test(d.range)), 'only row 3 of each sheet (ours) is written');
  assert.equal(upd[2].data.find((d) => d.range === "'Gasto por secretaría'!G3").values[0][0], 'Aprobado');
  const [del] = rowDeletes(b.calls);
  assert.deepEqual(del[2].requests, [{ deleteDimension: { range: { sheetId: 22, dimension: 'ROWS', startIndex: 4, endIndex: 5 } } }]);
  assert(b.calls.indexOf(upd) < b.calls.indexOf(del), 'cells are written before any row is deleted');
});

async function exportKey() {
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign']);
  return Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
}

const out = path.join(root, 'docs/qa/evidence/sutifinanzas-requisiciones-20261227');
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, 'edge-tests.json'), JSON.stringify({ status: 'PASS', environment: 'offline · mocked Supabase, web-push and Google · no network', checks }, null, 2) + '\n');
console.log('ALL PASS (' + checks.length + ')');
