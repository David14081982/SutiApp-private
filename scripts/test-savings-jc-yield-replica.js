'use strict';
// H-SAVINGS-JC-YIELD-001 · Columna «Rendimientos» del Reporte JC, with REAL data.
// Runs against a PRIVATE local PostgreSQL/WASM replica of production (read-only extraction,
// never in git): SUTIAPP_JC_YIELD_REPLICA=<replica.tar>. Production functions, triggers and keys
// run unchanged; only the admin-permission boundary is a test stub (roles live in Auth).
// The semester is credited with the real writers (period, withdrawal opening, preview, confirm)
// and a TEST rate: nothing here is a real yield. The evidence keeps counts, timings and verdicts
// only (no names, Folios or amounts).
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const { stripTypeScriptTypes } = require('node:module');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const PG = process.env.SUTIAPP_PGLITE_PATH || 'C:/Users/david/Downloads/SutiApp/.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite';
const { PGlite } = require(PG);
const { pgcrypto } = require(PG + '/dist/contrib/pgcrypto.cjs');
const { uuid_ossp } = require(PG + '/dist/contrib/uuid_ossp.cjs');
const { btree_gist } = require(PG + '/dist/contrib/btree_gist.cjs');
const ExcelJS = require('../app/vendor/exceljs-4.4.0/exceljs.min.js');
const TAR = process.env.SUTIAPP_JC_YIELD_REPLICA;
const MIGRATION = 'supabase/migrations/20261215000200_savings_jc_yield.sql';
const RECOVERY = 'supabase/recovery/20261215000200_savings_jc_yield.sql';
const EDGE = 'supabase/functions/savings-jc-report/index.ts';
const EVIDENCE = process.env.SUTIAPP_JC_YIELD_EVIDENCE || path.join(root, 'docs/qa/evidence/savings-jc-yield/replica-results.json');
if (!TAR || !fs.existsSync(TAR)) throw Error('SUTIAPP_JC_YIELD_REPLICA (private replica) is required');
const ALL = 'savings.read,savings.reports,savings.write,savings.approve';
const REPORT_MD5 = '1780db9e8e4d7347dad71bec132270cf';
const TEST_RATE = 4.5; // test value only
const sql = f => read(f).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex');
const evidence = { hito: 'H-SAVINGS-JC-YIELD-001', started_at: new Date().toISOString(), data: 'PRIVATE_REPLICA_OF_PRODUCTION',
  sources: { [MIGRATION]: sha(MIGRATION), [RECOVERY]: sha(RECOVERY), [EDGE]: sha(EDGE) }, checks: [], counts: {}, timings: {} };
async function check(name, f) { const t = Date.now(); await f(); evidence.checks.push({ name, ms: Date.now() - t }); console.log('PASS ' + name); }

async function open(buffer) {
  const db = new PGlite({ loadDataDir: new Blob([buffer]), extensions: { pgcrypto, uuid_ossp, btree_gist } });
  await db.waitReady;
  const q = async (s, p = []) => (await db.query(s, p)).rows;
  const v = async (s, p = []) => { const r = await q(s, p); return r[0] ? Object.values(r[0])[0] : undefined; };
  await db.exec(`create or replace function admin_support_private.has_admin_permission(p_subject uuid, required_permission text) returns boolean language sql stable set search_path='' as
    $$ select p_subject is not null and required_permission = any(string_to_array(coalesce(current_setting('test.perms',true),''),',')) $$;
    alter role service_role bypassrls;`);
  const owner = async () => { await db.exec('reset role'); await q(`select set_config('request.jwt.claims','',false), set_config('test.perms','',false)`); };
  const as = async (uid, perms) => {
    await owner();
    await q(`select set_config('request.jwt.claims',$1,false), set_config('test.perms',$2,false)`, [JSON.stringify({ sub: uid, role: 'authenticated' }), perms]);
    await db.exec('set role authenticated');
  };
  const call = async (s, p = []) => { try { return { ok: await v(s, p) }; } catch (e) { return { error: e.message }; } };
  return { db, q, v, owner, as, call };
}

// The Edge builder, as deployed (TypeScript stripped), in this realm (ExcelJS uses instanceof).
function builder(source) {
  const code = stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm, '').split('Deno.serve(')[0]);
  return new Function('ExcelJS', 'Deno', code + '\nreturn build;')(ExcelJS, { env: { get: () => '' } });
}
const buildNew = builder(read(EDGE));
const buildOld = builder(execFileSync('git', ['show', 'origin/main:' + EDGE], { cwd: root, encoding: 'utf8' }));
function importModule() { const win = { ExcelJS }; new Function('window', 'document', read('app/savings-jc-import.js'))(win, {}); return win.SavingsJcImport; }
const J = importModule();

const strip = r => {
  const out = { ...r }; delete out.yields; delete out.generated_at;
  out.people = (r.people || []).map(p => { const x = { ...p }; delete x.rendimientos; delete x.rend_periodos; return x; });
  return out;
};
const noTime = r => { const out = { ...r }; delete out.generated_at; return out; };
const digest = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
function same(a, b, label) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw Error(label + ' differs (' + digest(a) + ' vs ' + digest(b) + ')'); }
const cents = n => Math.round(Number(n) * 100);
// A saved formula keeps its result; ExcelJS drops a result of 0 when it reads the file back.
const plain = v => (v && typeof v === 'object' && 'formula' in v) ? (v.result ?? 0) : v;

async function workbook(build, data) { const { wb } = build(data); const buf = await wb.xlsx.writeBuffer(); const w = new ExcelJS.Workbook(); await w.xlsx.load(buf); return { w, buf }; }
function sheetValues(ws) { const rows = []; ws.eachRow({ includeEmpty: true }, row => { const r = []; row.eachCell({ includeEmpty: true }, c => r.push(plain(c.value) instanceof Date ? plain(c.value).toISOString() : plain(c.value))); rows.push(r); }); return rows; }

// Independent recomputation of the «Ahorro» sheet: every row and the total row add up to the cent.
function verifyAhorro(ws, data) {
  const head = ws.getRow(1).values.slice(1).map(String);
  const yields = data.yields || [], dates = data.dates;
  const firstDate = 7, firstYield = 7 + dates.length, cRet = firstYield + yields.length, cAj = cRet + 1;
  assert.deepEqual(head.slice(firstYield - 1, cRet - 1), yields.map(y => 'Rendimientos ' + y.label), 'YIELD_HEADERS');
  assert.equal(head[cRet - 1], 'Retiros'); assert.equal(head[cAj - 1], 'Ajustes');
  let pending = 0, closed = 0, rows = 0;
  const totals = new Array(cAj + 1).fill(0);
  for (let r = 2; r <= data.people.length + 1; r++) {
    const row = ws.getRow(r), val = c => plain(row.getCell(c).value);
    let sum = cents(val(6));
    for (let c = firstDate; c < firstYield; c++) sum += cents(val(c) || 0);
    for (let c = firstYield; c < cRet; c++) {
      const y = val(c);
      if (y === 'Pendiente') pending++; else { assert.equal(typeof y, 'number', 'YIELD_CELL_TYPE'); sum += cents(y); totals[c] += cents(y); closed++; }
    }
    sum += -cents(val(cRet)) + cents(val(cAj));
    assert.equal(sum, cents(val(5)), 'ROW_BALANCE');
    const f = row.getCell(5).value.formula;
    if (yields.length) assert(f.includes('+SUM(' + ws.getColumn(firstYield).letter + r + ':' + ws.getColumn(cRet - 1).letter + r + ')'), 'FORMULA_YIELD');
    rows++;
  }
  const tot = ws.getRow(data.people.length + 2);
  for (let c = firstYield; c < cRet; c++) assert.equal(cents(plain(tot.getCell(c).value)), totals[c], 'TOTAL_YIELD');
  return { rows, pending, closed };
}

async function main() {
  const t0 = Date.now();
  const r = await open(fs.readFileSync(TAR));
  evidence.timings.open_ms = Date.now() - t0;
  const admin = await r.v(`select actor_real_auth_user_id::text from public.savings_audit_events where actor_real_auth_user_id is not null order by created_at desc limit 1`);
  assert(admin, 'NO_ADMIN');
  const today = await r.v(`select ((now() at time zone 'America/Hermosillo')::date)::text`);
  const reports = async () => {
    await r.as(admin, ALL);
    let t = Date.now(); const report = await r.v('select public.get_admin_savings_jc_report()'); const ms = Date.now() - t;
    const grid = await r.v('select public.get_admin_savings_jc_grid()');
    const amount = await r.v('select public.get_admin_savings_jc_amount_report()');
    await r.owner();
    return { report, grid, amount, ms };
  };

  let before;
  await check('replica has the reviewed live report definition and no yield yet', async () => {
    await r.owner();
    assert.equal(await r.v(`select md5(pg_get_functiondef('savings_jc_private.report(uuid)'::regprocedure))`), REPORT_MD5);
    assert.equal(await r.v(`select count(*)::int from public.savings_transactions where transaction_type='YIELD_CREDIT'`), 0);
    assert.equal(await r.v(`select count(*)::int from public.savings_yield_periods`), 0);
    before = await reports();
    evidence.timings.report_before_ms = before.ms;
    evidence.counts.people = before.report.people.length;
    evidence.counts.dates = before.report.dates.length;
  });

  let oldExcel;
  await check('baseline Excel (deployed builder) builds from today\'s payload', async () => {
    oldExcel = await workbook(buildOld, before.amount);
  });

  const txCount = () => r.v(`select count(*)::int from public.savings_transactions`);
  await check('migration applies, keeps a backup and changes only the report definition', async () => {
    await r.owner();
    const tx = await txCount();
    const t = Date.now(); await r.db.exec(sql(MIGRATION)); evidence.timings.migration_ms = Date.now() - t;
    assert.equal(await r.v(`select md5 from savings_jc_private.yield_column_backup where signature='savings_jc_private.report(uuid)'`), REPORT_MD5);
    assert.notEqual(await r.v(`select md5(pg_get_functiondef('savings_jc_private.report(uuid)'::regprocedure))`), REPORT_MD5);
    assert.equal(await r.v(`select proacl::text from pg_proc where oid='savings_jc_private.report(uuid)'::regprocedure`), '{postgres=X/postgres}');
    assert.equal(await txCount(), tx, 'MOVEMENTS_CHANGED');
    // Not reachable by clients.
    await r.as(admin, ALL);
    assert.match((await r.call(`select count(*) from savings_jc_private.yield_column_backup`)).error || '', /permission denied/);
    await r.owner();
  });

  let pre;
  await check('before any credit: same report, grid and Excel data plus one «Pendiente» semester', async () => {
    pre = await reports();
    evidence.timings.report_after_ms = pre.ms;
    same(strip(pre.report), strip(before.report), 'report');
    same(strip(pre.grid), strip(before.grid), 'grid');
    same(strip(pre.amount), strip(before.amount), 'amount report');
    assert.deepEqual(pre.report.yields, [{ key: '2026-S2', label: 'jul–dic 2026' }]);
    assert(pre.report.people.every(p => p.rendimientos === 0 && JSON.stringify(p.rend_periodos) === '{}'), 'PENDING_EVERYWHERE');
    // The builder now in production keeps working against the new payload (migration can go first).
    const deployed = await workbook(buildOld, pre.amount);
    same(sheetValues(deployed.w.getWorksheet('Ahorro')), sheetValues(oldExcel.w.getWorksheet('Ahorro')), 'deployed builder Ahorro');
    // The new builder: same sheets plus the semester column, every row still adds up.
    const next = await workbook(buildNew, pre.amount);
    const v = verifyAhorro(next.w.getWorksheet('Ahorro'), pre.amount);
    assert.equal(v.pending, pre.report.people.length); assert.equal(v.closed, 0);
    same(sheetValues(next.w.getWorksheet('Retiro')), sheetValues(oldExcel.w.getWorksheet('Retiro')), 'Retiro sheet');
    same(sheetValues(next.w.getWorksheet('Monto a Ahorrar')), sheetValues(oldExcel.w.getWorksheet('Monto a Ahorrar')), 'Monto a Ahorrar sheet');
    // Ahorro without the new column is the previous sheet (formulas aside: they gain «+SUM(yield)»).
    const oldRows = sheetValues(oldExcel.w.getWorksheet('Ahorro')), newRows = sheetValues(next.w.getWorksheet('Ahorro'));
    const cut = 6 + pre.amount.dates.length;
    same(newRows.map(row => row.slice(0, cut).concat(row.slice(cut + 1))), oldRows, 'Ahorro without the yield column');
    // The new builder also accepts the previous payload (Edge can go first): identical Ahorro sheet.
    const back = await workbook(buildNew, before.amount);
    same(sheetValues(back.w.getWorksheet('Ahorro')), oldRows, 'new builder with previous payload');
    // A full Reporte JC Excel imported as is: the yield column is «Se toma del sistema», nothing changes.
    const file = await J.read(next.buf);
    const summary = J.compare(file, pre.grid, []);
    const yieldCol = summary.columns.find(c => /^Rendimientos /.test(c.column));
    assert.equal(yieldCol && yieldCol.reason, 'Se toma del sistema');
    assert.equal(summary.changes.length, 0, 'IMPORT_CHANGES');
  });

  let period;
  await check('the semester is credited with the real writers (test rate)', async () => {
    await r.owner();
    const credits = await r.v(`select count(*)::int from public.savings_transactions where transaction_type='YIELD_CREDIT'`);
    period = await r.v(`insert into public.savings_yield_periods(period_year,semester,starts_on,ends_on) values(2026,2,'2026-07-01','2026-12-31') returning id::text`);
    const avail = await r.v(`insert into public.savings_action_availability(action_code,scope_type,enabled,reason,effective_from,effective_to,configured_by_auth_user_id)
      values('WITHDRAW','GLOBAL',true,'Replica test of the JC yield column',now()-interval '1 hour',now()+interval '2 days',$1) returning id::text`, [admin]);
    await r.q(`insert into public.savings_withdrawal_openings(availability_id,yield_period_id,cutoff_on,percentage,opening_kind,reason,actor_real_auth_user_id,client_action_id)
      values($1,$2,$3::date,$4,'ORDINARY','Replica test of the JC yield column',$5,extensions.gen_random_uuid())`, [avail, period, today, TEST_RATE, admin]);
    await r.as(admin, ALL);
    const preview = await r.v(`select public.preview_savings_period_yield($1::uuid)`, [period]);
    assert.equal(preview.state, 'READY', 'PREVIEW_NOT_READY');
    const t = Date.now();
    const result = await r.v(`select public.admin_confirm_savings_period_yield($1::uuid,$2,'Replica test of the JC yield column',extensions.gen_random_uuid())`, [period, preview.fingerprint]);
    evidence.timings.confirm_ms = Date.now() - t;
    await r.owner();
    evidence.counts.credited_accounts = result.credited_accounts;
    evidence.counts.excluded_accounts = result.excluded_accounts;
    evidence.counts.review_pending = Number(result.review_pending);
    evidence.counts.yield_movements = await r.v(`select count(*)::int from public.savings_transactions where transaction_type='YIELD_CREDIT'`) - credits;
    assert(evidence.counts.yield_movements > 0, 'NO_YIELD_CREDITED');
  });

  await check('the previous definition refuses the report once yield is credited (why the column is needed)', async () => {
    await r.owner();
    const current = await r.v(`select pg_get_functiondef('savings_jc_private.report(uuid)'::regprocedure)`);
    const old = await r.v(`select definition from savings_jc_private.yield_column_backup`);
    await r.db.exec('begin'); await r.db.exec(old);
    const res = await r.call('select savings_jc_private.report(null)');
    await r.db.exec('rollback');
    assert.equal(res.error, 'SAVINGS_JC_UNSUPPORTED_MOVEMENT');
    assert.equal(await r.v(`select pg_get_functiondef('savings_jc_private.report(uuid)'::regprocedure)`), current);
  });

  let post;
  await check('after the credit: report reconciles, each semester cell matches the ledger', async () => {
    post = await reports();
    evidence.timings.report_credited_ms = post.ms;
    await r.owner();
    const ledger = new Map((await r.q(`select t.participant_id::text pid,sum(t.amount)::numeric amount from public.savings_transactions t
      where t.transaction_type='YIELD_CREDIT' and t.idempotency_key like 'PERIOD_YIELD:'||$1||':%' group by 1`, [period])).map(x => [x.pid, cents(x.amount)]));
    const closed = new Set((await r.q(`select participant_id::text pid from public.savings_yield_allocations where yield_period_id=$1::uuid and status in ('CREDITED','EXCLUDED')`, [period])).map(x => x.pid));
    let withYield = 0, zero = 0, pending = 0;
    for (const p of post.grid.people) {
      const has = Object.prototype.hasOwnProperty.call(p.rend_periodos, '2026-S2');
      assert.equal(has, closed.has(p.pid) || ledger.has(p.pid), 'CLOSED_STATE');
      assert.equal(cents(p.rendimientos), ledger.get(p.pid) || 0, 'TOTAL_YIELD');
      if (has) assert.equal(cents(p.rend_periodos['2026-S2']), ledger.get(p.pid) || 0, 'SEMESTER_YIELD');
      if (!has) pending++; else if (cents(p.rend_periodos['2026-S2']) > 0) withYield++; else zero++;
      assert.equal(cents(p.inicial) + Object.values(p.celdas).reduce((s, x) => s + cents(x), 0) + cents(p.rendimientos) - cents(p.retiros) + cents(p.ajustes), cents(p.saldo), 'IDENTITY');
    }
    Object.assign(evidence.counts, { cells_with_yield: withYield, cells_zero: zero, cells_pending: pending });
    assert(withYield > 0);
    // Everything else in the report is exactly as before the credit, except each saldo (+ its yield).
    const unYield = rep => ({ ...strip(rep), people: strip(rep).people.map(p => { const x = { ...p }; delete x.saldo; return x; }) });
    same(unYield(post.report), unYield(pre.report), 'report besides yield');
    const n = await workbook(buildNew, post.amount);
    const v = verifyAhorro(n.w.getWorksheet('Ahorro'), post.amount);
    assert.equal(v.pending, pending); assert.equal(v.closed, withYield + zero);
    // The builder now in production cannot reproduce the balance: it must be replaced before the credit.
    assert.throws(() => buildOld(post.amount), /SAVINGS_JC_RECONCILIATION_FAILED/);
    const notes = n.w.getWorksheet('Notas').getColumn(1).values.filter(Boolean).map(String);
    assert(notes.some(x => x.includes('+ Rendimientos −')), 'NOTES_FORMULA');
    assert(notes.some(x => x.includes('al 30 jun 2026')), 'NOTES_OPENING_YIELD');
    const file = await J.read((await n.w.xlsx.writeBuffer()));
    assert.equal(J.compare(file, post.grid, []).changes.length, 0, 'IMPORT_CHANGES_AFTER_CREDIT');
  });

  await check('grid writers still answer with the new keys (no write kept)', async () => {
    await r.owner();
    const pid = post.grid.people.find(p => cents(p.rendimientos) > 0).pid;
    const one = await r.v(`select savings_jc_private.person_result($1::uuid)`, [pid]);
    assert('rendimientos' in one.person && 'rend_periodos' in one.person);
    assert(cents(one.person.rendimientos) > 0);
  });

  await check('recovery restores the exact previous definition; re-applying works again', async () => {
    await r.owner();
    const tx = await txCount();
    await r.db.exec(sql(RECOVERY));
    assert.equal(await r.v(`select md5(pg_get_functiondef('savings_jc_private.report(uuid)'::regprocedure))`), REPORT_MD5);
    assert.equal(await r.v(`select to_regclass('savings_jc_private.yield_column_backup') is null`), true);
    assert.equal((await r.call('select savings_jc_private.report(null)')).error, 'SAVINGS_JC_UNSUPPORTED_MOVEMENT');
    await r.db.exec(sql(MIGRATION));
    const again = await reports();
    same(noTime(again.report), noTime(post.report), 're-applied report');
    assert.equal(await txCount(), tx, 'MOVEMENTS_CHANGED');
  });

  evidence.finished_at = new Date().toISOString();
  evidence.result = 'PASS';
  fs.mkdirSync(path.dirname(EVIDENCE), { recursive: true });
  fs.writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 1) + '\n');
  console.log(JSON.stringify({ counts: evidence.counts, timings: evidence.timings }));
  process.exit(0);
}
main().catch(e => { console.error('FAIL', e.message); process.exit(1); });
