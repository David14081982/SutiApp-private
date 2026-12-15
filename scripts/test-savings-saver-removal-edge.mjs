// H-SAVINGS-SAVER-REMOVAL-001 · offline test of the «Eliminar de Ahorro» Edge function.
// Runs the real index.ts (Node type stripping) with mocked Supabase clients and a mocked loan
// sheet. Nothing reaches the network, Google or the database.
// Usage: node scripts/test-savings-saver-removal-edge.mjs
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fn = path.join(root, 'supabase/functions/savings-saver-removal');
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('https://esm.sh/')) return { url: 'data:text/javascript,export const createClient=()=>{throw Error("NETWORK_CLIENT_USED")};', shortCircuit: true };
    return next(specifier, context);
  },
});
const { handler } = await import(pathToFileURL(path.join(fn, 'index.ts')).href);
const { evaluateLoans } = await import(pathToFileURL(path.join(fn, 'loan-status.js')).href);

const ACTOR = '11111111-1111-4111-8111-111111111111', SESSION = '22222222-2222-4222-8222-222222222222';
const AFFILIATE = '33333333-3333-4333-8333-333333333333', PARTICIPANT = '44444444-4444-4444-8444-444444444444';
const ORIGIN = 'https://sutiapp.com';
const row = (id, folio, fund, status) => { const r = ['2026-01-01', '', id, folio]; r[6] = fund; r[23] = status; return r; };

function setup({ user = { id: ACTOR }, context, contextError, rows = [], sourceError, serviceError, serviceData = { removed: true } } = {}) {
  const log = [];
  const ctx = context === undefined ? { actor: ACTOR, session: SESSION, effective_affiliate: AFFILIATE, participant_id: PARTICIPANT, folios: ['0123'] } : context;
  const env = { SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service' };
  const deps = {
    env: name => env[name],
    createClient: (url, key, options) => {
      log.push(['client', key, options?.global?.headers?.Authorization ?? null]);
      return {
        auth: { getUser: async () => (log.push(['getUser']), user ? { data: { user }, error: null } : { data: { user: null }, error: { message: 'no' } }) },
        rpc: async (name, args) => {
          log.push(['rpc', key, name, args]);
          if (name === 'get_admin_savings_removal_context') return contextError ? { data: null, error: { message: contextError } } : { data: ctx, error: null };
          if (name === 'service_savings_saver_removal') return serviceError ? { data: null, error: { message: serviceError } } : { data: serviceData, error: null };
          throw Error('UNEXPECTED_RPC');
        },
      };
    },
    readLoanSource: async getEnv => {
      log.push(['loans', typeof getEnv]);
      if (sourceError) throw Error(sourceError);
      return { rows, observed_at: '2026-12-15T12:00:00.000Z', source: 'WORKBOOK:SHEET', scanned_rows: rows.length };
    },
  };
  return { serve: handler(deps), log };
}
const post = (body, { origin = ORIGIN, raw } = {}) => new Request('https://example.invalid/functions/v1/savings-saver-removal', {
  method: 'POST', headers: { origin, authorization: 'Bearer user-token', 'content-type': 'application/json' }, body: raw ?? JSON.stringify(body),
});
const call = async (s, req) => { const res = await s.serve(req); const text = await res.text(); return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers }; };
const rpcs = log => log.filter(e => e[0] === 'rpc').map(e => e[2]);
const results = [];
const check = async (name, body) => { await body(); results.push(name); };

await check('loan reader is byte-identical to the withdrawal copy', () => {
  assert.equal(readFileSync(path.join(fn, 'loan-status.js'), 'utf8'), readFileSync(path.join(root, 'supabase/functions/savings-settlement/loan-status.js'), 'utf8'));
});
await check('CORS preflight from SutiApp', async () => {
  const s = setup(); const r = await call(s, new Request('https://x.invalid', { method: 'OPTIONS', headers: { origin: ORIGIN } }));
  assert.equal(r.status, 204); assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN); assert.equal(s.log.length, 0);
});
await check('foreign origin refused before anything', async () => {
  const s = setup(); const r = await call(s, post({ participant_id: PARTICIPANT }, { origin: 'https://evil.invalid' }));
  assert.deepEqual([r.status, r.body], [403, { error: 'ORIGIN_DENIED' }]); assert.equal(s.log.length, 0);
});
await check('only POST', async () => {
  const s = setup(); const r = await call(s, new Request('https://x.invalid', { method: 'GET', headers: { origin: ORIGIN } }));
  assert.equal(r.status, 405); assert.equal(s.log.length, 0);
});
await check('signed-out caller refused before any RPC or Google read', async () => {
  const s = setup({ user: null }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [401, { error: 'AUTH_REQUIRED' }]); assert.deepEqual(rpcs(s.log), []); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
for (const [label, req] of [
  ['extra field', post({ participant_id: PARTICIPANT, folio: '0123' })],
  ['not a UUID', post({ participant_id: 'abc' })],
  ['missing participant', post({})],
  ['array body', post([PARTICIPANT])],
  ['invalid JSON', post(null, { raw: '{' })],
]) {
  await check('invalid command refused: ' + label, async () => {
    const s = setup(); const r = await call(s, req);
    assert.deepEqual([r.status, r.body], [400, { error: 'SAVINGS_COMMAND_INVALID' }]); assert.deepEqual(rpcs(s.log), []);
  });
}
await check('no Ahorro permission → denied, no Google read', async () => {
  const s = setup({ contextError: 'SAVINGS_READ_DENIED' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [403, { error: 'SAVINGS_READ_DENIED' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('unknown SQL error is never echoed', async () => {
  const s = setup({ contextError: 'relation "x" does not exist' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [403, { error: 'SAVINGS_READ_DENIED' }]);
});
await check('already removed → not found, no Google read', async () => {
  const s = setup({ contextError: 'SAVINGS_REMOVAL_NOT_FOUND' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [409, { error: 'SAVINGS_REMOVAL_NOT_FOUND' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('context for a different actor → denied', async () => {
  const s = setup({ context: { actor: SESSION, session: SESSION, effective_affiliate: AFFILIATE, folios: ['0123'] } });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [403, { error: 'SAVINGS_READ_DENIED' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('context RPC runs as the signed-in user, with the caller token', async () => {
  const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'Liquidado')] }); await call(s, post({ participant_id: PARTICIPANT }));
  const first = s.log.find(e => e[0] === 'rpc');
  assert.deepEqual(first, ['rpc', 'anon', 'get_admin_savings_removal_context', { p_participant_id: PARTICIPANT }]);
  assert.deepEqual(s.log.find(e => e[0] === 'client'), ['client', 'anon', 'Bearer user-token']);
  assert.ok(s.log.findIndex(e => e[0] === 'rpc') < s.log.findIndex(e => e[0] === 'loans'), 'permission checked before Google');
});
for (const status of ['AL CORRIENTE', 'Saldo atrasado']) {
  await check('active loan blocks the removal: ' + status, async () => {
    const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'LIQUIDADO'), row('P-2', '0123', 'FONDO B', status), row('P-9', '9999', 'FONDO C', 'AL CORRIENTE')] });
    const r = await call(s, post({ participant_id: PARTICIPANT }));
    assert.equal(r.status, 409);
    assert.deepEqual(r.body, { error: 'SAVINGS_REMOVAL_ACTIVE_LOAN', loans: [{ id: 'P-2', fund: 'FONDO B', status: status.toUpperCase() }] });
    assert.ok(!rpcs(s.log).includes('service_savings_saver_removal')); assert.ok(!s.log.some(e => e[1] === 'service'), 'service client never created');
  });
}
await check('active loan under the second Folio also blocks', async () => {
  const s = setup({ context: { actor: ACTOR, session: SESSION, effective_affiliate: AFFILIATE, folios: ['0123', '123'] }, rows: [row('P-1', '0123', 'FONDO A', 'LIQUIDADO'), row('P-5', '123', 'FONDO A', 'AL CORRIENTE')] });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body.loans, [{ id: 'P-5', fund: 'FONDO A', status: 'AL CORRIENTE' }]); assert.ok(!rpcs(s.log).includes('service_savings_saver_removal'));
});
await check('Folio is never coerced (0123 is not 123)', async () => {
  const s = setup({ rows: [row('P-5', '123', 'FONDO A', 'AL CORRIENTE')] }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.equal(r.status, 200);
});
await check('no active loan → service removal with the exact observation', async () => {
  const rows = [row('P-1', '0123', 'FONDO A', 'Liquidado'), row('P-1', '0123', 'FONDO A', 'Liquidado'), row('P-3', '0123', 'FONDO B', 'PAGO DE MÁS'), row('P-9', '9999', 'FONDO C', 'AL CORRIENTE')];
  const s = setup({ rows, serviceData: { removed: true, folio: '0123' } }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [200, { data: { removed: true, folio: '0123' } }]);
  const service = s.log.find(e => e[0] === 'rpc' && e[2] === 'service_savings_saver_removal');
  assert.equal(service[1], 'service');
  assert.deepEqual(service[3], {
    p_actor: ACTOR, p_session: SESSION, p_effective_affiliate: AFFILIATE, p_participant_id: PARTICIPANT,
    p_observation: { source: 'WORKBOOK:SHEET', observed_at: '2026-12-15T12:00:00.000Z', scanned_rows: 4, folios: ['0123'],
      loans: [{ folio: '0123', id: 'P-1', fund: 'FONDO A', status: 'LIQUIDADO' }, { folio: '0123', id: 'P-3', fund: 'FONDO B', status: 'PAGO DE MAS' }] },
  });
  assert.deepEqual(service[3].p_observation.loans.map(({ folio, ...l }) => l), evaluateLoans(rows, '0123').map(({ rows: _, ...l }) => l));
});
await check('person without loans can be removed', async () => {
  const s = setup({ rows: [row('P-9', '9999', 'FONDO C', 'AL CORRIENTE')] }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.equal(r.status, 200); assert.deepEqual(s.log.find(e => e[2] === 'service_savings_saver_removal')[3].p_observation.loans, []);
});
await check('loan sheet unreachable → nothing removed', async () => {
  const s = setup({ sourceError: 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [409, { error: 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE' }]); assert.ok(!rpcs(s.log).includes('service_savings_saver_removal'));
});
await check('loan sheet failure detail is never echoed', async () => {
  const s = setup({ sourceError: 'fetch failed: secret-host' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body, { error: 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE' });
});
await check('inconsistent loan rows → nothing removed', async () => {
  const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'LIQUIDADO'), row('P-1', '0123', 'FONDO A', 'AL CORRIENTE')] });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body, { error: 'LOAN_STATUS_DATA_INCONSISTENCY' }); assert.ok(!rpcs(s.log).includes('service_savings_saver_removal'));
});
await check('unknown loan status → nothing removed', async () => {
  const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'EN REVISION')] }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body, { error: 'LOAN_STATUS_DATA_INCONSISTENCY' }); assert.ok(!rpcs(s.log).includes('service_savings_saver_removal'));
});
for (const [sqlError, expected] of [
  ['SAVINGS_REMOVAL_ACTIVE_LOAN', 'SAVINGS_REMOVAL_ACTIVE_LOAN'], ['SAVINGS_CONTEXT_CHANGED', 'SAVINGS_CONTEXT_CHANGED'],
  ['SAVINGS_REMOVAL_NOT_FOUND', 'SAVINGS_REMOVAL_NOT_FOUND'], ['duplicate key value violates unique constraint "x"', 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE'],
]) {
  await check('service error mapped safely: ' + expected, async () => {
    const s = setup({ serviceError: sqlError }); const r = await call(s, post({ participant_id: PARTICIPANT }));
    assert.deepEqual([r.status, r.body], [409, { error: expected }]);
  });
}

console.log(JSON.stringify({ test: 'H-SAVINGS-SAVER-REMOVAL-001 edge', status: 'PASS', checks: results.length, names: results }, null, 1));
