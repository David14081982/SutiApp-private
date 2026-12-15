'use strict';
// H-SAVINGS-SAVER-REMOVAL-001 · «Eliminar de Ahorro» with REAL data.
// Runs against a PRIVATE local PostgreSQL/WASM replica of production (read-only extraction,
// never in git): SAVER_REMOVAL_REPLICA=<replica.tar>. Production functions, triggers, keys and
// grants run unchanged; only the admin-permission boundary is a test stub (roles live in Auth).
// The evidence keeps counts, timings and verdicts only (no names, Folios or amounts per person).
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), crypto = require('crypto');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const PG = process.env.SUTIAPP_PGLITE_PATH || 'C:/Users/david/Downloads/SutiApp/.tmp/savings-loan-eligibility/node_modules/@electric-sql/pglite';
const { PGlite } = require(PG);
const { pgcrypto } = require(PG + '/dist/contrib/pgcrypto.cjs');
const { uuid_ossp } = require(PG + '/dist/contrib/uuid_ossp.cjs');
const { btree_gist } = require(PG + '/dist/contrib/btree_gist.cjs');
const TAR = process.env.SAVER_REMOVAL_REPLICA;
const MIGRATION = 'supabase/migrations/20261215000100_savings_saver_removal.sql';
const RECOVERY = 'supabase/recovery/20261215000100_savings_saver_removal.sql';
const EVIDENCE = process.env.SAVER_REMOVAL_EVIDENCE || path.join(root, 'docs/qa/evidence/savings-saver-removal/replica-results.json');
if (!TAR || !fs.existsSync(TAR)) throw Error('SAVER_REMOVAL_REPLICA (private replica) is required');
const ALL = 'savings.read,savings.reports,savings.write,savings.approve';
const body = f => read(f).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/^\s*begin;/i, '').replace(/commit;\s*$/i, '');
const sha = f => crypto.createHash('sha256').update(read(f).replace(/\r\n/g, '\n')).digest('hex');
const evidence = { hito: 'H-SAVINGS-SAVER-REMOVAL-001', started_at: new Date().toISOString(), data: 'PRIVATE_REPLICA_OF_PRODUCTION', sources: { [MIGRATION]: sha(MIGRATION), [RECOVERY]: sha(RECOVERY) }, replica: {}, subjects: [], checks: [], timings: {} };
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
  // Signs in the way PostgREST does: database role + JWT claims (+ the stubbed admin permissions).
  const as = async (role, uid = null, perms = '', session = null) => {
    await owner();
    await q(`select set_config('request.jwt.claims',$1,false), set_config('test.perms',$2,false)`, [JSON.stringify(uid ? { sub: uid, role, session_id: session } : { role }), perms]);
    await db.exec('set role ' + role);
  };
  const call = async (s, p = []) => { try { return { ok: await v(s, p) }; } catch (e) { return { error: e.message }; } };
  return { db, q, v, owner, as, call };
}

// Every table a removal can touch, plus the two it must change on purpose.
const TABLES = `select st.archive_key, st.target::text tbl from savings_removal_private.steps st order by st.position`;
async function tableHashes(r, extra = []) {
  await r.owner();
  const tables = (await r.q(TABLES)).map(t => t.tbl).concat(extra);
  const out = {};
  for (const t of tables) out[t] = await r.v(`select md5(coalesce(string_agg(x::text,'|' order by x::text),'')) || ':' || count(*) from (select to_jsonb(y) x from ${t} y) z`);
  return out;
}
async function rowsOf(r, tbl) { return (await r.q(`select to_jsonb(y)::text x from ${tbl} y`)).map(x => x.x); }

async function readers(r, admin) {
  await r.as('authenticated', admin, ALL);
  const people = await r.v(`select public.get_admin_savings_workspace_people('', 'todos', 0, 1)`);
  const summary = await r.v(`select public.get_admin_savings_workspace_summary()`);
  const grid = await r.v(`select public.get_admin_savings_jc_grid()`);
  const jcHist = await r.call(`select public.get_admin_reports_jc_savings(2026)`);
  const report = await r.call(`select public.get_admin_savings_jc_report()`);
  await r.owner();
  const refunds = await r.call(`select savings_refunds_private.reports_base(2026)`);
  return { total: people.total, balance: Number(summary.kpis.total), activos: summary.kpis.activos, grid, jcHist, report, refunds };
}
const norm = x => JSON.stringify(x, (k, val) => (k === 'generated_at' ? undefined : val));
// Compares without ever printing the data (personal data must not reach logs or evidence).
const digest = x => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
function same(a, b, label) { if (a !== b) throw Error(label + ' differs (' + digest(a) + ' vs ' + digest(b) + ')'); }
// The same rows regardless of order (the grid does not fix the order among some rows).
const asSet = g => norm({ ...g, people: (g.people || []).map(x => JSON.stringify(x)).sort(), withdrawals: (g.withdrawals || []).map(x => JSON.stringify(x)).sort() });

async function pickSubjects(r) {
  await r.owner();
  // A: created in the app (how the owner's test savers were made), with the most movements.
  const app = await r.v(`select p.id from public.savings_participants p where p.import_batch_id is null
     and exists(select 1 from public.savings_transactions t where t.participant_id=p.id)
     order by (select count(*) from public.savings_transactions t where t.participant_id=p.id) desc, p.id limit 1`);
  // B: from the original Google load, with certification, legacy evidence and Google withdrawals
  //    (the case that also shows up in the Reporte JC «Retiro» sheet), preferably beneficiaries.
  const imported = await r.v(`select p.id from public.savings_participants p where p.import_batch_id is not null
     and exists(select 1 from public.savings_balance_certifications c where c.participant_id=p.id)
     and exists(select 1 from public.savings_review_records rr where rr.source_sheet='Solicitud de retiro' and rr.source_folio=p.legacy_folio)
     order by exists(select 1 from public.savings_beneficiary_versions b where b.participant_id=p.id) desc,
      (select count(*) from public.savings_review_records rr where rr.source_folio=p.legacy_folio) desc, p.id limit 1`);
  // C: has a savings request with a document evidence context (archived by the removal).
  const withContext = await r.v(`select q.participant_id from public.savings_requests q join document_evidence_private.contexts c on c.id=q.id
     where q.participant_id not in ($1,$2) order by q.participant_id limit 1`, [app, imported]);
  return [['app_created', app], ['imported_with_google_withdrawals', imported], ['request_with_document_context', withContext]].filter(x => x[1]);
}

async function liveLoans(r, pid) {
  await r.owner();
  return { source: 'test', observed_at: new Date().toISOString(), scanned_rows: 0,
    folios: JSON.parse(await r.v(`select (select to_jsonb(array(select distinct f from unnest(array[p.legacy_folio,a.numero_control]) f where nullif(btrim(f),'') is not null order by f)))::text from public.savings_participants p left join public.affiliates a on a.id=p.affiliate_id where p.id=$1`, [pid])),
    loans: [] };
}
async function session(r, uid) {
  await r.owner();
  const sid = crypto.randomUUID();
  await r.q(`insert into auth.sessions(id,user_id,not_after) values($1,$2,now()+interval '1 hour')`, [sid, uid]);
  return sid;
}
async function service(r, actor, sid, pid, observation) {
  await r.as('service_role');
  return r.call(`select public.service_savings_saver_removal($1,$2,$3,$4,$5::jsonb)`, [actor, sid, null, pid, JSON.stringify(observation)]);
}

async function main() {
  const t0 = Date.now();
  const base = fs.readFileSync(TAR);
  let r = await open(base);
  evidence.timings.open_ms = Date.now() - t0;
  await r.owner();
  const admin = await r.v(`select actor_real_auth_user_id::text from public.savings_audit_events where actor_real_auth_user_id is not null order by created_at desc limit 1`);
  const guards = ['public.reject_savings_history_mutation()', 'public.savings_review_immutable()', 'public.savings_review_normalization_immutable()', 'savings_refunds_private.immutable()'];
  const md5Before = await r.q(`select f, md5(pg_get_functiondef(to_regprocedure(f))) h from unnest($1::text[]) f order by f`, [guards]);
  evidence.replica = { participants: Number(await r.v(`select count(*) from public.savings_participants`)), transactions: Number(await r.v(`select count(*) from public.savings_transactions`)),
    review_records: Number(await r.v(`select count(*) from public.savings_review_records`)), archive_rows: Number(await r.v(`select count(*) from public.savings_registration_removal_archive`)) };

  // Readers before the migration: the migration itself must not change any view.
  let t = Date.now();
  const before0 = await readers(r, admin);
  evidence.timings.readers_ms = Date.now() - t;
  await r.owner();
  t = Date.now();
  await r.db.exec(body(MIGRATION));
  evidence.timings.migration_ms = Date.now() - t;
  // Definitions as installed here: the release checks production gets exactly these.
  evidence.applied_md5 = Object.fromEntries((await r.q(`select f, md5(pg_get_functiondef(f::regprocedure)) m from unnest(array[
    'public.reject_savings_history_mutation()','public.savings_review_immutable()','public.savings_review_normalization_immutable()','savings_refunds_private.immutable()',
    'public.get_admin_savings_removal_context(uuid)','public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb)','savings_removal_private.remove(uuid,uuid,jsonb)','savings_removal_private.restore(uuid)']) f`)).map(x => [x.f, x.m]));

  await check('migration changes no view and no row', async () => {
    const after0 = await readers(r, admin);
    same(norm(after0.grid), norm(before0.grid), 'JC grid after migration');
    assert.equal(after0.total, before0.total); assert.equal(after0.balance, before0.balance);
    same(norm(after0.jcHist), norm(before0.jcHist), 'historical JC'); same(norm(after0.refunds), norm(before0.refunds), 'refund reports'); same(norm(after0.report), norm(before0.report), 'JC Excel data');
  });

  await check('history guards keep rejecting every change outside a removal', async () => {
    await r.owner();
    const tx = await r.v(`select id from public.savings_transactions limit 1`), rec = await r.v(`select id from public.savings_review_records limit 1`);
    const tries = [
      [`delete from public.savings_transactions where id='${tx}'`, 'SAVINGS_APPEND_ONLY_HISTORY'],
      [`update public.savings_transactions set amount=amount where id='${tx}'`, 'SAVINGS_APPEND_ONLY_HISTORY'],
      [`delete from public.savings_review_records where id='${rec}'`, 'SAVINGS_REVIEW_HISTORY_IMMUTABLE'],
      [`delete from public.savings_review_import_normalizations where record_id=(select record_id from public.savings_review_import_normalizations limit 1)`, 'SAVINGS_REVIEW_NORMALIZATION_HISTORY_IMMUTABLE'],
      [`delete from public.savings_registration_removal_archive`, 'SAVINGS_APPEND_ONLY_HISTORY'],
      // A marker naming another transaction, or set as a session value, does not open anything.
      [`select set_config('savings_removal.txid','1',true); delete from public.savings_transactions where id='${tx}'`, 'SAVINGS_APPEND_ONLY_HISTORY'],
      [`update public.savings_transactions set amount=amount where id='${tx}' and set_config('savings_removal.txid',txid_current()::text,true) is not null`, 'SAVINGS_APPEND_ONLY_HISTORY'],
    ];
    for (const [sql, code] of tries) {
      let err = null;
      try { await r.db.exec('begin;' + sql + ';commit;'); } catch (e) { err = e.message; await r.db.exec('rollback').catch(() => {}); }
      assert.match(err || 'NO ERROR', new RegExp(code), sql);
    }
  });

  await check('permissions: only Ahorro admins read the context; only the service writes', async () => {
    const pid = await r.v(`select id from public.savings_participants limit 1`);
    await r.as('authenticated', admin, '');
    assert.match((await r.call(`select public.get_admin_savings_removal_context($1)`, [pid])).error, /SAVINGS_READ_DENIED/);
    await r.as('authenticated', admin, 'savings.read');
    const ctx = (await r.call(`select public.get_admin_savings_removal_context($1)`, [pid])).ok;
    assert.equal(ctx.participant_id, pid); assert.equal(ctx.actor, admin); assert(Array.isArray(ctx.folios) && ctx.folios.length === 1);
    assert.match((await r.call(`select public.get_admin_savings_removal_context($1)`, [crypto.randomUUID()])).error, /SAVINGS_REMOVAL_NOT_FOUND/);
    assert.match((await r.call(`select public.service_savings_saver_removal($1,$2,null,$3,'{}'::jsonb)`, [admin, crypto.randomUUID(), pid])).error, /permission denied/);
    assert.match((await r.call(`select savings_removal_private.remove($1,$2,'{}'::jsonb)`, [pid, admin])).error, /permission denied/);
    assert.match((await r.call(`select savings_removal_private.restore($1)`, [pid])).error, /permission denied/);
    await r.as('anon');
    assert.match((await r.call(`select public.get_admin_savings_removal_context($1)`, [pid])).error, /permission denied/);
    // The service checks the signed-in session and the loan reading before touching anything.
    const sid = await session(r, admin), obs = await liveLoans(r, pid);
    await r.as('service_role', null, 'savings.read');
    assert.match((await service(r, admin, crypto.randomUUID(), pid, obs)).error, /SAVINGS_CONTEXT_CHANGED/);
    await r.q(`select set_config('test.perms','',false)`);
    assert.match((await service(r, admin, sid, pid, obs)).error, /SAVINGS_READ_DENIED|SAVINGS_CONTEXT_CHANGED/);
  });

  await check('loan rule: an active loan, a stale or foreign reading blocks without changing anything', async () => {
    const pid = await r.v(`select id from public.savings_participants order by id limit 1`);
    const sid = await session(r, admin), obs = await liveLoans(r, pid), h0 = await tableHashes(r);
    const run = async o => { await r.as('service_role'); await r.q(`select set_config('test.perms',$1,false)`, ['savings.read']); return r.call(`select public.service_savings_saver_removal($1,$2,null,$3,$4::jsonb)`, [admin, sid, pid, JSON.stringify(o)]); };
    for (const status of ['AL CORRIENTE', 'SALDO ATRASADO']) assert.match((await run({ ...obs, loans: [{ folio: obs.folios[0], id: 'L-1', fund: 'F', status }] })).error, /SAVINGS_REMOVAL_ACTIVE_LOAN/);
    assert.match((await run({ ...obs, observed_at: new Date(Date.now() - 10 * 60000).toISOString() })).error, /SAVINGS_LOAN_VERIFICATION_UNAVAILABLE/);
    assert.match((await run({ ...obs, folios: ['OTRO-FOLIO'] })).error, /SAVINGS_LOAN_VERIFICATION_UNAVAILABLE/);
    assert.match((await run({ ...obs, loans: [{ folio: 'OTRO-FOLIO', id: 'L-2', fund: 'F', status: 'LIQUIDADO' }] })).error, /SAVINGS_LOAN_VERIFICATION_UNAVAILABLE/);
    assert.match((await run({ ...obs, loans: [{ folio: obs.folios[0], id: 'L-3', fund: 'F', status: 'RARO' }] })).error, /SAVINGS_LOAN_VERIFICATION_UNAVAILABLE/);
    assert.match((await run({ ...obs, loans: null })).error, /SAVINGS_LOAN_VERIFICATION_UNAVAILABLE/);
    assert.deepEqual(await tableHashes(r), h0);
    // Paid-off loans never block.
    evidence.paid_loans_allowed = true;
  });

  const subjects = await pickSubjects(r);
  assert(subjects.length >= 2, 'SUBJECTS_MISSING');
  for (const [kind, pid] of subjects) {
    const subject = { kind };
    await check('removal · ' + kind, async () => {
      await r.owner();
      const folio = await r.v(`select legacy_folio from public.savings_participants where id=$1`, [pid]);
      const affiliateAuth = await r.v(`select a.auth_user_id::text from public.savings_participants p join public.affiliates a on a.id=p.affiliate_id where p.id=$1`, [pid]);
      // The replica copies Auth ids only (no e-mails). To act as this affiliate, give their copy-only
      // Auth row the confirmed e-mail Afiliados already holds for them (how production resolves them).
      let joinBefore = null;
      if (affiliateAuth) {
        await r.q(`update auth.users u set email=a.historical_email_normalized, email_confirmed_at=now() from public.affiliates a where a.auth_user_id=u.id and u.id=$1 and a.historical_email_normalized is not null`, [affiliateAuth]);
        await r.as('authenticated', affiliateAuth, '');
        joinBefore = await r.call(`select public.get_self_savings_join_context(null)`);
        await r.owner();
      }
      const balance =Number(await r.v(`select coalesce(total,0) from public.savings_participant_balance($1)`, [pid]));
      const extra = ['document_evidence_private.contexts', 'public.savings_registration_removal_archive'];
      const tables = (await r.q(TABLES)).map(t => t.tbl);
      const beforeRows = {}; for (const tb of tables.concat(extra)) beforeRows[tb] = new Set(await rowsOf(r, tb));
      const beforeHashes = await tableHashes(r, extra);
      const before = await readers(r, admin);
      // Removal exactly as the Edge function performs it.
      const sid = await session(r, admin), obs = { ...(await liveLoans(r, pid)), loans: [{ folio: folio, id: 'P-1', fund: 'F', status: 'LIQUIDADO' }] };
      await r.as('service_role'); await r.q(`select set_config('test.perms',$1,false)`, ['savings.read']);
      t = Date.now();
      const res = await r.call(`select public.service_savings_saver_removal($1,$2,null,$3,$4::jsonb)`, [admin, sid, pid, JSON.stringify(obs)]);
      subject.removal_ms = Date.now() - t;
      assert(res.ok, res.error); assert.equal(res.ok.removed, true); assert.equal(res.ok.participant_id, pid);
      assert.equal(Number(res.ok.balance).toFixed(2), balance.toFixed(2));
      await r.owner();
      // 1. Nothing of the person is left; 2. nothing else changed; 3. the archive holds exactly what left.
      const deleted = {}, perTable = {};
      for (const tb of tables) {
        const after = await rowsOf(r, tb);
        for (const x of after) assert(beforeRows[tb].has(x), 'ROW_CHANGED_OR_ADDED ' + tb);
        const afterSet = new Set(after);
        deleted[tb] = [...beforeRows[tb]].filter(x => !afterSet.has(x));
        if (deleted[tb].length) perTable[tb] = deleted[tb].length;
      }
      assert.equal(await r.v(`select count(*)::int from public.savings_participants where id=$1 or legacy_folio=$2`, [pid, folio]), 0);
      assert.equal(await r.v(`select count(*)::int from public.savings_review_records where source_folio=$1 or (source_data||coalesce(proposed_data,'{}'::jsonb))->>'A'=$1`, [folio]), 0);
      for (const tb of tables) {
        const hasP = await r.v(`select count(*)::int from information_schema.columns where table_schema||'.'||table_name=$1 and column_name='participant_id'`, [tb.includes('.') ? tb : 'public.' + tb]);
        if (hasP) assert.equal(await r.v(`select count(*)::int from ${tb} where participant_id=$1`, [pid]), 0, tb);
      }
      // Every deleted row is linked to the person: its own id graph, never a stranger's row.
      const ids = new Set([pid]);
      for (const tb of tables) for (const x of deleted[tb]) { const o = JSON.parse(x); if (o.id) ids.add(o.id); }
      for (const tb of tables) for (const x of deleted[tb]) {
        const o = JSON.parse(x);
        const linked = Object.entries(o).some(([k, val]) => k !== 'id' && typeof val === 'string' && ids.has(val))
          || ['source_folio', 'legacy_folio', 'numero_control'].some(k => o[k] === folio) || (tb === 'savings_participants' && o.id === pid);
        assert(linked, 'UNLINKED_ROW_DELETED ' + tb);
      }
      const archive = await r.q(`select * from public.savings_registration_removal_archive where id=$1`, [res.ok.archive_id]);
      assert.equal(archive.length, 1); assert.equal(archive[0].record_count, 1); assert.equal(archive[0].actor_real_auth_user_id, admin);
      const steps = await r.q(TABLES);
      let archived = 0;
      for (const s of steps) {
        // Same multiset as the deleted rows, compared as the database stores them (numeric scale kept).
        const snap = (await r.q(`select x::text t from public.savings_registration_removal_archive a, jsonb_array_elements(coalesce(a.snapshots->$2,'[]'::jsonb)) x where a.id=$1`, [res.ok.archive_id, s.archive_key])).map(x => x.t).sort();
        archived += snap.length;
        assert(JSON.stringify(snap) === JSON.stringify(deleted[s.tbl].slice().sort()), 'ARCHIVE_MISMATCH ' + s.archive_key);
      }
      assert.equal(archived, res.ok.rows);
      // Document contexts of the person's requests: archived by the existing trigger, nothing else.
      const ctxAfter = await rowsOf(r, 'document_evidence_private.contexts');
      const changedCtx = ctxAfter.filter(x => !beforeRows['document_evidence_private.contexts'].has(x)).map(x => JSON.parse(x));
      for (const c of changedCtx) { assert.equal(c.state, 'ARCHIVED'); assert(deleted['savings_requests'].some(x => JSON.parse(x).id === c.id)); }
      subject.document_contexts_archived = changedCtx.length;
      // Views: one person fewer, the balance drops exactly by theirs, everyone else identical.
      const after = await readers(r, admin);
      assert.equal(after.total, before.total - 1);
      assert.equal(Math.round((before.balance - after.balance) * 100), Math.round(balance * 100));
      const key = p => JSON.stringify(p);
      const others = g => (g.people || []).filter(p => String(p.folio) !== String(folio)).map(key);
      assert.equal(after.grid.people.length, before.grid.people.length - 1);
      same(JSON.stringify(after.grid.people.map(key)), JSON.stringify(others(before.grid)), 'JC grid people other than the subject');
      assert(!(after.grid.withdrawals || []).some(w => String(w.folio) === String(folio)), 'JC_WITHDRAWAL_STILL_LISTED');
      same(JSON.stringify((after.grid.withdrawals || []).map(key)), JSON.stringify((before.grid.withdrawals || []).filter(w => String(w.folio) !== String(folio)).map(key)), 'JC withdrawals of everybody else');
      for (const k of ['jcHist', 'refunds', 'report']) assert(!after[k].error || after[k].error === before[k].error, k + ': ' + after[k].error);
      subject.jc_withdrawals_removed = (before.grid.withdrawals || []).filter(w => String(w.folio) === String(folio)).length;
      // The person may join again from zero (no «opening review» left behind).
      if (affiliateAuth && joinBefore.ok && joinBefore.ok.reason !== 'IDENTITY_REVIEW') {
        await r.as('authenticated', affiliateAuth, '');
        const join = await r.call(`select public.get_self_savings_join_context(null)`);
        assert(join.ok, join.error); assert.notEqual(join.ok.reason, 'OPENING_REVIEW'); assert.notEqual(join.ok.reason, 'IDENTITY_REVIEW');
        subject.join_before = joinBefore.ok.can_join === true ? 'CAN_JOIN' : 'REASON:' + joinBefore.ok.reason;
        subject.join_again = join.ok.can_join === true ? 'CAN_JOIN' : 'REASON:' + join.ok.reason;
      } else subject.join_again = 'NOT_EVALUATED:' + (affiliateAuth ? 'IDENTITY_NOT_RESOLVABLE_IN_REPLICA' : 'NO_AUTH_ACCOUNT');
      // A second click finds nobody: controlled answer, nothing changes.
      const h1 = await tableHashes(r, extra);
      await r.as('service_role'); await r.q(`select set_config('test.perms',$1,false)`, ['savings.read']);
      assert.match((await r.call(`select public.service_savings_saver_removal($1,$2,null,$3,$4::jsonb)`, [admin, sid, pid, JSON.stringify(obs)])).error, /SAVINGS_REMOVAL_NOT_FOUND/);
      assert.deepEqual(await tableHashes(r, extra), h1);
      // Recovery puts back every row byte for byte, including the document contexts.
      await r.owner();
      t = Date.now();
      const restored = await r.v(`select savings_removal_private.restore($1)`, [res.ok.archive_id]);
      subject.restore_ms = Date.now() - t;
      assert.equal(restored.rows, res.ok.rows);
      const back = await tableHashes(r, extra);
      for (const tb of Object.keys(beforeHashes)) if (tb !== 'public.savings_registration_removal_archive') assert.equal(back[tb], beforeHashes[tb], 'RESTORE_MISMATCH ' + tb);
      const back2 = await readers(r, admin);
      same(asSet(back2.grid), asSet(before.grid), 'JC grid after recovery'); assert.equal(back2.total, before.total); assert.equal(back2.balance, before.balance);
      // Insert triggers are on again after a recovery (the guards still reject).
      await r.owner();
      let err = null; try { await r.db.exec(`begin; delete from public.savings_participants where id='${pid}'; commit;`); } catch (e) { err = e.message; await r.db.exec('rollback').catch(() => {}); }
      assert(err, 'GUARD_OFF_AFTER_RESTORE');
      assert.equal(await r.v(`select count(*)::int from pg_trigger where not tgisinternal and tgenabled='D' and tgrelid in (select target from savings_removal_private.steps union select 'document_evidence_private.contexts'::regclass)`), 0);
      subject.rows_removed = res.ok.rows; subject.tables_touched = Object.keys(perTable).length; subject.balance_sign = Math.sign(balance);
      evidence.subjects.push(subject);
    });
  }

  await check('every saver in production can be removed, and all come back byte for byte', async () => {
    await r.owner();
    const extra = ['document_evidence_private.contexts'];
    const h0 = await tableHashes(r, extra);
    const all = (await r.q(`select id from public.savings_participants order by id`)).map(x => x.id);
    const folios = (await r.q(`select legacy_folio f from public.savings_participants`)).map(x => x.f);
    const archives = [], failures = {};
    t = Date.now();
    for (const pid of all) {
      const res = await r.call(`select savings_removal_private.remove($1,$2,'{}'::jsonb)`, [pid, admin]);
      if (res.ok) archives.push(res.ok.archive_id); else failures[res.error.split(' ')[0]] = (failures[res.error.split(' ')[0]] || 0) + 1;
    }
    evidence.timings.remove_all_ms = Date.now() - t;
    assert.deepEqual(failures, {}, 'REMOVAL_FAILURES ' + JSON.stringify(failures));
    // Every per-person table is empty. The imported-sheet tables may keep rows of people who were
    // never savers (e.g. a Google request without an account); those belong to nobody removed.
    const sheetTables = /savings_(source_acceptances|source_observations|review_events|review_import_normalizations|review_records|beneficiary_import_rows|legacy_evidence|audit_events)$/;
    for (const s of await r.q(TABLES)) if (!sheetTables.test(s.tbl)) assert.equal(Number(await r.v(`select count(*) from ${s.tbl}`)), 0, 'LEFTOVER ' + s.tbl);
    // Only rows of the imported sheets that belong to no saver remain (e.g. never-savers' requests).
    assert.equal(Number(await r.v(`select count(*) from public.savings_review_records where source_folio=any($1) or (source_data||coalesce(proposed_data,'{}'::jsonb))->>'A'=any($1)`, [folios])), 0, 'SHEET_ROWS_OF_A_REMOVED_SAVER');
    assert.equal(Number(await r.v(`select count(*) from public.savings_beneficiary_import_rows where participant_id is not null or version_id is not null or numero_control=any($1)`, [folios])), 0, 'BENEFICIARY_ROWS_OF_A_REMOVED_SAVER');
    assert.equal(Number(await r.v(`select count(*) from public.savings_legacy_evidence where participant_id is not null or legacy_folio=any($1)`, [folios])), 0, 'LEGACY_EVIDENCE_OF_A_REMOVED_SAVER');
    // Program-level audit events (policy, imports, the 2026-09-21 removals) name no saver.
    assert.equal(Number(await r.v(`select count(*) from public.savings_audit_events where participant_id is not null`)), 0, 'AUDIT_OF_A_REMOVED_SAVER');
    evidence.leftover_program_audit_events = Number(await r.v(`select count(*) from public.savings_audit_events`));
    evidence.leftover_unowned_legacy_evidence = Number(await r.v(`select count(*) from public.savings_legacy_evidence`));
    evidence.leftover_unowned_beneficiary_rows = Number(await r.v(`select count(*) from public.savings_beneficiary_import_rows`));
    evidence.leftover_unowned_sheet_rows = Number(await r.v(`select count(*) from public.savings_review_records`));
    await r.as('authenticated', admin, ALL);
    const empty = await r.v(`select public.get_admin_savings_workspace_people('', 'todos', 0, 1)`);
    assert.equal(empty.total, 0);
    const emptyGrid = await r.call(`select public.get_admin_savings_jc_grid()`);
    assert(emptyGrid.ok, emptyGrid.error); assert.equal(emptyGrid.ok.people.length, 0);
    await r.owner();
    t = Date.now();
    for (const id of archives.reverse()) await r.v(`select savings_removal_private.restore($1)`, [id]);
    evidence.timings.restore_all_ms = Date.now() - t;
    const h1 = await tableHashes(r, extra);
    for (const tb of Object.keys(h0)) assert.equal(h1[tb], h0[tb], 'RESTORE_ALL_MISMATCH ' + tb);
    evidence.removed_and_restored = all.length;
  });

  await check('recovery of the release restores the four guards byte for byte', async () => {
    await r.owner();
    await r.db.exec(body(RECOVERY));
    const md5After = await r.q(`select f, md5(pg_get_functiondef(to_regprocedure(f))) h from unnest($1::text[]) f order by f`, [guards]);
    assert.deepEqual(md5After, md5Before);
    assert.equal(await r.v(`select to_regprocedure('public.service_savings_saver_removal(uuid,uuid,uuid,uuid,jsonb)') is null`), true);
    assert.equal(await r.v(`select to_regprocedure('public.get_admin_savings_removal_context(uuid)') is null`), true);
    assert.equal(await r.v(`select to_regprocedure('savings_removal_private.remove(uuid,uuid,jsonb)') is null`), true);
    assert.equal(await r.v(`select to_regprocedure('savings_removal_private.restore(uuid)') is not null`), true);
  });

  evidence.finished_at = new Date().toISOString(); evidence.status = 'PASS'; evidence.total_ms = Date.now() - t0;
  fs.mkdirSync(path.dirname(EVIDENCE), { recursive: true });
  fs.writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 1) + '\n');
  console.log(JSON.stringify({ status: 'PASS', subjects: evidence.subjects, total_ms: evidence.total_ms }));
  await r.db.close();
  process.exit(0);
}
main().catch(e => { console.error('FAIL', e.message); process.exit(1); });
