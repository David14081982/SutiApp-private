'use strict';
// H-LOAN-APPROVAL-SEALED-CRITERION-001 — financial-legacy release from the LIVE sources.
// The deployed function (v85, 2026-11-12) is not the repository copy: it was released from
// .tmp/loan-control-1412/candidate. This release starts from the live bytes, changes only
// financial-legacy/index.ts and adds financial-legacy/submitted-criterion.mjs.
//
// Modes (in order): baseline | tests | compile | deploy | verify | rollback --confirm-rollback
// Env: SUTIAPP_ENV_FILE (supabase.env), SUTIAPP_PG_DIR (pg + CA), SUTIAPP_RELEASE_AREA (private work area).
// Evidence never contains request ids, names or amounts (public repository).
const fs = require('fs'), path = require('path'), crypto = require('crypto'), assert = require('assert/strict'), cp = require('child_process');
const { query, env } = require('./voting-consultas-db.js');

const root = path.resolve(__dirname, '..');
const area = process.env.SUTIAPP_RELEASE_AREA || path.join(root, '.tmp/loan-approval-sealed-criterion');
const evidence = path.join(root, 'docs/qa/evidence/loan-approval-sealed-criterion');
const SLUG = 'financial-legacy', BASE_VERSION = 85;
const MODIFIED = ['financial-legacy/index.ts'], ADDED = ['financial-legacy/submitted-criterion.mjs'];
const e = env(), api = 'https://api.supabase.com/v1/projects/' + new URL(e.SUPABASE_URL).hostname.split('.')[0];
const sha = (v) => crypto.createHash('sha256').update(typeof v === 'string' || Buffer.isBuffer(v) ? v : JSON.stringify(v)).digest('hex');
const tag = (id) => sha('loan-approval-sealed-criterion:' + id).slice(0, 12);
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function proof(name, value) { fs.mkdirSync(evidence, { recursive: true }); fs.writeFileSync(path.join(evidence, name + '.json'), JSON.stringify(value, null, 2) + '\n'); console.log(JSON.stringify(value)); }
function priv(name, value) { fs.writeFileSync(path.join(area, name), JSON.stringify(value, null, 2)); }
const passed = (name) => { const f = path.join(evidence, name + '.json'); assert(fs.existsSync(f) && readJson(f).status === 'PASS', 'STEP_MISSING_' + name); return readJson(f); };

async function management(route, init = {}) {
  const r = await fetch(api + route, { ...init, headers: { Authorization: 'Bearer ' + e.SUPABASE_ACCESS_TOKEN, ...init.headers }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) { const text = (await r.text()).replace(/\s+/g, ' ').slice(0, 300); throw Error('MANAGEMENT_HTTP_' + r.status + ' ' + text); }
  return r;
}
function eszip(buf) {
  let p = 0; const take = (n) => { assert(n >= 0 && p + n <= buf.length, 'ESZIP_TRUNCATED'); const b = buf.subarray(p, p + n); p += n; return b; };
  const u32 = () => take(4).readUInt32BE(), str = () => take(u32()).toString('utf8');
  assert.equal(take(8).toString(), 'ESZIP2.3', 'ESZIP_FORMAT'); assert.equal(take(u32()).toString('hex'), '00000100', 'ESZIP_OPTIONS');
  const end = p + 4 + buf.readUInt32BE(p), entries = []; u32();
  while (p < end) { const name = str(), kind = take(1)[0]; if (kind === 0) entries.push({ name, offset: u32(), length: u32(), mapOffset: u32(), mapLength: u32(), kind: take(1)[0] }); else if (kind === 1) str(); else throw Error('ESZIP_KIND'); }
  assert.equal(p, end); assert.equal(u32(), 0); const sources = take(u32()), maps = take(u32()); assert.equal(p, buf.length);
  return entries.filter((x) => x.name.startsWith('source/')).map((x) => ({ name: x.name.slice('source/'.length),
    source: x.mapLength ? JSON.parse(maps.subarray(x.mapOffset, x.mapOffset + x.mapLength).toString()).sourcesContent?.[0] || sources.subarray(x.offset, x.offset + x.length).toString() : sources.subarray(x.offset, x.offset + x.length).toString() }));
}
const live = async () => eszip(Buffer.from(await (await management('/functions/' + SLUG + '/body')).arrayBuffer()));
const meta = async () => (await management('/functions/' + SLUG)).json();
const tree = (dir, names) => names.map((name) => ({ name, source: fs.readFileSync(path.join(area, dir, name), 'utf8') }));
const manifest = (files) => files.map((f) => ({ name: f.name, sha256: sha(f.source) })).sort((a, b) => a.name.localeCompare(b.name));
function assertSame(actual, expected, label) { assert.deepEqual(manifest(actual), manifest(expected), label); }

async function deployFiles(files, bundleOnly) {
  const form = new FormData();
  form.append('metadata', JSON.stringify({ name: SLUG, slug: SLUG, entrypoint_path: 'financial-legacy/index.ts', verify_jwt: true }));
  for (const f of files) form.append('file', new Blob([f.source]), f.name);
  return (await management('/functions/deploy?slug=' + SLUG + (bundleOnly ? '&bundleOnly=true' : ''), { method: 'POST', body: form })).json();
}

async function login() {
  const r = await fetch(e.SUPABASE_URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: e.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: e.H005_TEST_EMAIL, password: e.H005_TEST_PASSWORD }), signal: AbortSignal.timeout(30000) });
  assert(r.ok, 'CONTROLLED_LOGIN_FAILED'); const j = await r.json();
  return { apikey: e.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + j.access_token, 'Content-Type': 'application/json', Origin: 'https://sutiapp.com' };
}
async function review(headers, id) {
  const r = await fetch(e.SUPABASE_URL + '/functions/v1/' + SLUG, { method: 'POST', headers, body: JSON.stringify({ action: 'approvalReview', request_id: id }), signal: AbortSignal.timeout(90000) });
  const j = await r.json().catch(() => ({}));
  return { http: r.status, phase: j.data?.phase || null, code: j.data?.code || j.error || null };
}
const PENDING = `select r.id::text id from public.program_requests r where r.financial_processing_status is not null
  and r.financial_approval_snapshot is null and r.status in ('requires_financial_processing','in_review')
  and r.program_id in ('prestamo','caja','nomina') order by r.created_at, r.id`;
const STATE = `select (select count(*) from public.program_requests where financial_approval_snapshot is not null)::int approved,
  (select md5(string_agg(id::text||':'||status||':'||coalesce(financial_processing_status,'')||':'||updated_at::text, '|' order by id))
     from public.program_requests where financial_processing_status is not null and status in ('requires_financial_processing','in_review')) pending_digest,
  (select count(*) from public.program_request_admin_events)::int admin_events`;
async function reviewAll(ids) { const headers = await login(), rows = []; for (const id of ids) rows.push({ id, ...(await review(headers, id)) }); return rows; }
const summary = (rows) => rows.reduce((acc, r) => { const k = r.http + ':' + (r.phase || '-') + ':' + (r.code || '-'); acc[k] = (acc[k] || 0) + 1; return acc; }, {});

async function main() {
  const mode = process.argv[2];
  fs.mkdirSync(area, { recursive: true });
  if (mode === 'baseline') {
    const m = await meta(); assert.equal(m.version, BASE_VERSION, 'LIVE_VERSION_CHANGED'); assert.equal(m.status, 'ACTIVE'); assert.equal(m.verify_jwt, true);
    const files = await live(); const names = files.map((f) => f.name).sort();
    assertSame(files, tree('source', names), 'LIVE_DIFFERS_FROM_SOURCE');
    priv('edge-before.json', { version: m.version, names, manifest: manifest(files) });
    const ids = (await query(PENDING)).map((r) => r.id), state = (await query(STATE))[0], rows = await reviewAll(ids);
    assert.deepEqual((await query(STATE))[0], state, 'BASELINE_REVIEW_WROTE_DATA');
    priv('review-before.json', { state, rows });
    proof('baseline', { status: 'PASS', at: new Date().toISOString(), version: m.version, files: manifest(files), pending: ids.length,
      reviewOutcomes: summary(rows), rows: rows.map((r) => ({ request: tag(r.id), http: r.http, phase: r.phase, code: r.code })), businessWrites: 0 });
    return;
  }
  if (mode === 'tests') {
    passed('baseline');
    const candidateModule = path.join(area, 'candidate/financial-legacy/submitted-criterion.mjs');
    assert.equal(sha(fs.readFileSync(candidateModule, 'utf8')), sha(fs.readFileSync(path.join(root, 'supabase/functions/financial-legacy/submitted-criterion.mjs'), 'utf8')), 'MODULE_COPY_DIFFERS');
    const run = (kind) => { const r = cp.spawnSync(process.execPath, [path.join(root, 'scripts/test-loan-approval-sealed-criterion.mjs'), kind, candidateModule], { encoding: 'utf8', env: process.env }); assert.equal(r.status, 0, 'TEST_FAILED_' + kind + ' ' + r.stderr.slice(0, 400)); return JSON.parse(r.stdout.trim().split('\n').pop()); };
    const unit = run('unit'), cohort = run('cohort');
    assert.equal(unit.status, 'PASS'); assert.equal(cohort.status, 'PASS');
    proof('tests', { status: 'PASS', at: new Date().toISOString(), unit, cohort, businessWrites: 0 });
    return;
  }
  const before = () => readJson(path.join(area, 'edge-before.json'));
  const candidate = () => { const b = before(); return tree('candidate', [...b.names, ...ADDED]); };
  function checkCandidate(files) {
    const b = before(), source = tree('source', b.names), changed = [];
    for (const f of files) { const s = source.find((x) => x.name === f.name); if (!s) assert(ADDED.includes(f.name), 'UNEXPECTED_FILE_' + f.name); else if (s.source !== f.source) changed.push(f.name); }
    assert.deepEqual(changed.sort(), [...MODIFIED].sort(), 'UNEXPECTED_CHANGES');
  }
  if (mode === 'compile') {
    passed('tests'); const files = candidate(); checkCandidate(files);
    const m = await meta(); assert.equal(m.version, BASE_VERSION, 'LIVE_VERSION_CHANGED');
    await deployFiles(files, true);
    const after = await meta(); assert.equal(after.version, BASE_VERSION, 'COMPILE_CHANGED_LIVE_VERSION');
    assertSame(await live(), tree('source', before().names), 'COMPILE_CHANGED_LIVE_SOURCES');
    proof('compile', { status: 'PASS', at: new Date().toISOString(), liveVersionUnchanged: after.version, files: manifest(files), businessWrites: 0 });
    return;
  }
  if (mode === 'deploy') {
    passed('tests'); const compiled = passed('compile'); const files = candidate(); checkCandidate(files);
    assert.deepEqual(compiled.files, manifest(files), 'CANDIDATE_CHANGED_AFTER_COMPILE');
    const m = await meta(); assert.equal(m.version, BASE_VERSION, 'LIVE_VERSION_CHANGED');
    assertSame(await live(), tree('source', before().names), 'LIVE_CHANGED_SINCE_BASELINE');
    const result = await deployFiles(files, false);
    const after = await meta(); assert.equal(after.status, 'ACTIVE'); assert.equal(after.verify_jwt, true); assert(after.version > BASE_VERSION, 'VERSION_NOT_INCREASED');
    assertSame(await live(), files, 'READBACK_MISMATCH');
    proof('deploy', { status: 'PASS', at: new Date().toISOString(), fromVersion: BASE_VERSION, version: after.version, reportedVersion: result.version || null, files: manifest(files), readbackVerified: true, secretChanges: 0, businessWrites: 0 });
    return;
  }
  if (mode === 'verify') {
    const deployed = passed('deploy'); const m = await meta(); assert.equal(m.version, deployed.version, 'LIVE_VERSION_CHANGED');
    const prior = readJson(path.join(area, 'review-before.json')), state = (await query(STATE))[0];
    const rows = await reviewAll(prior.rows.map((r) => r.id));
    assert.deepEqual((await query(STATE))[0], state, 'VERIFY_REVIEW_WROTE_DATA');
    const transitions = {};
    for (const r of rows) {
      const p = prior.rows.find((x) => x.id === r.id), k = (p.phase || p.code) + ' -> ' + (r.phase || r.code);
      transitions[k] = (transitions[k] || 0) + 1;
      if (p.phase === 'READY') assert.equal(r.phase, 'READY', 'READY_REGRESSED');
      if (p.phase === 'NEW_REQUEST_REQUIRED') assert(r.phase === 'READY' || r.code === 'FINANCIAL_PROGRAM_NOT_ELIGIBLE', 'UNEXPECTED_' + r.code);
      if (p.phase !== 'READY' && p.phase !== 'NEW_REQUEST_REQUIRED') assert.deepEqual({ http: r.http, phase: r.phase, code: r.code }, { http: p.http, phase: p.phase, code: p.code }, 'OTHER_OUTCOME_CHANGED');
    }
    // Requests blocked earlier for another reason (e.g. incomplete profile) keep that outcome;
    // every former NEW_REQUEST_REQUIRED becomes READY unless the affiliate left the segment.
    const cohort = passed('tests').cohort.outcomes, wasNew = prior.rows.filter((r) => r.phase === 'NEW_REQUEST_REQUIRED').length;
    const notEligible = rows.filter((r) => r.code === 'FINANCIAL_PROGRAM_NOT_ELIGIBLE').length;
    assert(notEligible <= (cohort.FINANCIAL_PROGRAM_NOT_ELIGIBLE || 0), 'NOT_ELIGIBLE_COUNT');
    assert.equal(rows.filter((r) => r.phase === 'NEW_REQUEST_REQUIRED').length, 0, 'NEW_REQUEST_STILL_RETURNED');
    assert.equal(rows.filter((r) => r.phase === 'READY').length, prior.rows.filter((r) => r.phase === 'READY').length + wasNew - notEligible, 'READY_COUNT');
    proof('verify', { status: 'PASS', at: new Date().toISOString(), version: m.version, reviewed: rows.length, transitions,
      rows: rows.map((r) => ({ request: tag(r.id), http: r.http, phase: r.phase, code: r.code })), businessWrites: 0, approvalsWritten: 0 });
    return;
  }
  if (mode === 'rollback') {
    assert(process.argv.includes('--confirm-rollback'), 'ROLLBACK_CONFIRMATION_REQUIRED');
    const b = before(), files = tree('source', b.names);
    await deployFiles(files, false);
    const after = await meta(); assert.equal(after.status, 'ACTIVE');
    assertSame(await live(), files, 'ROLLBACK_READBACK_MISMATCH');
    proof('rollback', { status: 'PASS', at: new Date().toISOString(), version: after.version, restoredSourcesOf: b.version, files: manifest(files) });
    return;
  }
  throw Error('USAGE: baseline|tests|compile|deploy|verify|rollback --confirm-rollback');
}
main().catch((error) => { console.error(JSON.stringify({ status: 'FAIL', error: String(error.message || error).slice(0, 600) })); process.exitCode = 1; });
