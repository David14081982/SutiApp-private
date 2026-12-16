// H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 · offline test of the overdue-loan warning Edge (savings-jc-loans).
// Runs the real index.ts (Node type stripping) with mocked Supabase clients and a mocked loan sheet.
// Nothing reaches the network, Google or the database. The Edge only reads: it never writes or blocks.
// Usage: node scripts/test-savings-jc-loans-edge.mjs
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fn = path.join(root, 'supabase/functions/savings-jc-loans');
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('https://esm.sh/')) return { url: 'data:text/javascript,export const createClient=()=>{throw Error("NETWORK_CLIENT_USED")};', shortCircuit: true };
    return next(specifier, context);
  },
});
const { handler } = await import(pathToFileURL(path.join(fn, 'index.ts')).href);
const source = readFileSync(path.join(fn, 'index.ts'), 'utf8');

const ACTOR = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222';
const PARTICIPANT = '44444444-4444-4444-8444-444444444444', ORIGIN = 'https://sutiapp.com';
const row = (id, folio, fund, status) => { const r = ['2026-01-01', '', id, folio]; r[6] = fund; r[23] = status; return r; };

function setup({ user = { id: ACTOR }, context, contextError, rows = [], sourceError } = {}) {
  const log = [];
  const ctx = context === undefined ? { actor: ACTOR, participant_id: PARTICIPANT, folios: ['0123'] } : context;
  const env = { SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service' };
  const deps = {
    env: name => env[name],
    createClient: (url, key, options) => {
      log.push(['client', key, options?.global?.headers?.Authorization ?? null]);
      return {
        auth: { getUser: async () => (log.push(['getUser']), user ? { data: { user }, error: null } : { data: { user: null }, error: { message: 'no' } }) },
        rpc: async (name, args) => {
          log.push(['rpc', key, name, args]);
          if (name === 'get_admin_savings_jc_loan_context') return contextError ? { data: null, error: { message: contextError } } : { data: ctx, error: null };
          throw Error('UNEXPECTED_RPC');
        },
      };
    },
    readLoanSource: async getEnv => {
      log.push(['loans', typeof getEnv]);
      if (sourceError) throw Error(sourceError);
      return { rows, observed_at: '2026-12-16T12:00:00.000Z', source: 'WORKBOOK:SHEET', scanned_rows: rows.length };
    },
  };
  return { serve: handler(deps), log };
}
const post = (body, { origin = ORIGIN, raw } = {}) => new Request('https://example.invalid/functions/v1/savings-jc-loans', {
  method: 'POST', headers: { origin, authorization: 'Bearer user-token', 'content-type': 'application/json' }, body: raw ?? JSON.stringify(body),
});
const call = async (s, req) => { const res = await s.serve(req); const text = await res.text(); return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers }; };
const rpcs = log => log.filter(e => e[0] === 'rpc').map(e => e[2]);
const results = [];
const check = async (name, body) => { await body(); results.push(name); };

await check('loan reader is byte-identical to the withdrawal copy', () => {
  assert.equal(readFileSync(path.join(fn, 'loan-status.js'), 'utf8'), readFileSync(path.join(root, 'supabase/functions/savings-settlement/loan-status.js'), 'utf8'));
});
await check('read only: no service key, no writer RPC', () => {
  assert.ok(!/SERVICE_ROLE/.test(source)); assert.ok(!/\.rpc\('(?!get_admin_savings_jc_loan_context)/.test(source));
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
await check('without the edit permission → denied, no Google read', async () => {
  const s = setup({ contextError: 'SAVINGS_JC_EDIT_DENIED' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [403, { error: 'SAVINGS_JC_EDIT_DENIED' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('unknown SQL error is never echoed', async () => {
  const s = setup({ contextError: 'relation "x" does not exist' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [403, { error: 'SAVINGS_JC_EDIT_DENIED' }]);
});
await check('unknown person → 409, no Google read', async () => {
  const s = setup({ contextError: 'SAVINGS_JC_PARTICIPANT_INVALID' }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [409, { error: 'SAVINGS_JC_PARTICIPANT_INVALID' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('context for a different actor → denied', async () => {
  const s = setup({ context: { actor: OTHER, folios: ['0123'] } }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [403, { error: 'SAVINGS_JC_EDIT_DENIED' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('no Folio to look up → identity required, no Google read', async () => {
  const s = setup({ context: { actor: ACTOR, folios: [] } }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [409, { error: 'SAVINGS_EXACT_IDENTITY_REQUIRED' }]); assert.ok(!s.log.some(e => e[0] === 'loans'));
});
await check('context RPC runs as the signed-in user before the Google read', async () => {
  const s = setup(); await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(s.log.find(e => e[0] === 'rpc'), ['rpc', 'anon', 'get_admin_savings_jc_loan_context', { p_participant_id: PARTICIPANT }]);
  assert.deepEqual(s.log.find(e => e[0] === 'client'), ['client', 'anon', 'Bearer user-token']);
  assert.ok(!s.log.some(e => e[1] === 'service'), 'service client never created');
  assert.ok(s.log.findIndex(e => e[0] === 'rpc') < s.log.findIndex(e => e[0] === 'loans'));
});
await check('overdue loan → warning data, never an error', async () => {
  const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'LIQUIDADO'), row('P-2', '0123', 'FONDO B', 'Saldo atrasado'), row('P-9', '9999', 'FONDO C', 'SALDO ATRASADO')] });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [200, { data: { loans: [{ id: 'P-2', fund: 'FONDO B', status: 'SALDO ATRASADO' }], overdue: true, observed_at: '2026-12-16T12:00:00.000Z' } }]);
});
await check('loan up to date → listed, not overdue', async () => {
  const s = setup({ rows: [row('P-2', '0123', 'FONDO B', 'AL CORRIENTE')] }); const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body.data, { loans: [{ id: 'P-2', fund: 'FONDO B', status: 'AL CORRIENTE' }], overdue: false, observed_at: '2026-12-16T12:00:00.000Z' });
});
await check('overdue under the second Folio is found; Folio never coerced', async () => {
  const s = setup({ context: { actor: ACTOR, folios: ['0123', '777'] }, rows: [row('P-5', '123', 'FONDO A', 'SALDO ATRASADO'), row('P-6', '777', 'FONDO A', 'SALDO ATRASADO')] });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body.data.loans, [{ id: 'P-6', fund: 'FONDO A', status: 'SALDO ATRASADO' }]); assert.equal(r.body.data.overdue, true);
});
await check('only finished loans → nothing to warn', async () => {
  const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'Liquidado'), row('P-3', '0123', 'FONDO B', 'PAGO DE MÁS')] });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual(r.body.data.loans, []); assert.equal(r.body.data.overdue, false);
});
await check('loan sheet unreachable → safe code, detail never echoed', async () => {
  for (const sourceError of ['SAVINGS_LOAN_VERIFICATION_UNAVAILABLE', 'fetch failed: secret-host']) {
    const s = setup({ sourceError }); const r = await call(s, post({ participant_id: PARTICIPANT }));
    assert.deepEqual([r.status, r.body], [409, { error: 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE' }]);
  }
});
await check('inconsistent loan rows → safe code', async () => {
  const s = setup({ rows: [row('P-1', '0123', 'FONDO A', 'LIQUIDADO'), row('P-1', '0123', 'FONDO A', 'AL CORRIENTE')] });
  const r = await call(s, post({ participant_id: PARTICIPANT }));
  assert.deepEqual([r.status, r.body], [409, { error: 'LOAN_STATUS_DATA_INCONSISTENCY' }]);
});

console.log(JSON.stringify({ test: 'H-SAVINGS-JC-WITHDRAWAL-DELIVERY-001 loans edge', status: 'PASS', checks: results.length, names: results }, null, 1));
