import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import { readLoanSource, evaluateLoans } from './loan-status.js';

// H-SAVINGS-SAVER-REMOVAL-001 · «Eliminar de Ahorro».
// The signed-in admin is checked in SQL first (savings.read, the person exists, which Folio(s) to
// check). Loans are then read live from HISTORIAL P V2 with the same reader the withdrawal check
// uses (loan-status.js is a byte-identical copy). With an active loan, or when the loans cannot be
// read, nothing is removed. Only then the service writer removes the person, re-checking it all.
const ACTIVE = new Set(['AL CORRIENTE', 'SALDO ATRASADO']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE = /^(SAVINGS_[A-Z_]+|LOAN_STATUS_DATA_INCONSISTENCY)$/;

export function handler(deps: { env: (name: string) => string | undefined; createClient: typeof createClient; readLoanSource: typeof readLoanSource }) {
  return async (req: Request) => {
    const origin = req.headers.get('origin') || '';
    const allowed = ['https://sutiapp.com', 'https://www.sutiapp.com', 'http://localhost:8080', 'http://127.0.0.1:8080'];
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Vary': 'Origin' };
    if (allowed.includes(origin)) Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' });
    const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers });
    if (origin && !allowed.includes(origin)) return reply(403, { error: 'ORIGIN_DENIED' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return reply(405, { error: 'METHOD_NOT_ALLOWED' });
    try {
      const url = deps.env('SUPABASE_URL')!;
      const user = deps.createClient(url, deps.env('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('authorization') || '' } }, auth: { persistSession: false } });
      const { data: auth, error: authError } = await user.auth.getUser();
      if (authError || !auth.user) return reply(401, { error: 'AUTH_REQUIRED' });
      let body: Record<string, unknown>;
      try { body = await req.json(); } catch { return reply(400, { error: 'SAVINGS_COMMAND_INVALID' }); }
      if (!body || typeof body !== 'object' || Object.keys(body).some(k => k !== 'participant_id') || typeof body.participant_id !== 'string' || !UUID.test(body.participant_id)) return reply(400, { error: 'SAVINGS_COMMAND_INVALID' });
      const { data: context, error } = await user.rpc('get_admin_savings_removal_context', { p_participant_id: body.participant_id });
      if (error) {
        const code = SAFE.test(error.message) ? error.message : 'SAVINGS_READ_DENIED';
        return reply(code === 'SAVINGS_READ_DENIED' ? 403 : 409, { error: code });
      }
      if (context?.actor !== auth.user.id || !Array.isArray(context.folios) || !context.folios.length) return reply(403, { error: 'SAVINGS_READ_DENIED' });
      const source = await deps.readLoanSource((name: string) => deps.env(name));
      const loans = (context.folios as string[]).flatMap(folio => evaluateLoans(source.rows, folio).map(loan => ({ folio, id: loan.id, fund: loan.fund, status: loan.status })));
      const active = loans.filter(loan => ACTIVE.has(loan.status));
      // Shown to the admin as in the withdrawal check: loan id, fund and status, nothing else.
      if (active.length) return reply(409, { error: 'SAVINGS_REMOVAL_ACTIVE_LOAN', loans: active.map(({ id, fund, status }) => ({ id, fund, status })) });
      const privileged = deps.createClient(url, deps.env('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
      const { data, error: removalError } = await privileged.rpc('service_savings_saver_removal', {
        p_actor: auth.user.id, p_session: context.session, p_effective_affiliate: context.effective_affiliate, p_participant_id: body.participant_id,
        p_observation: { source: source.source, observed_at: source.observed_at, scanned_rows: source.scanned_rows, folios: context.folios, loans },
      });
      if (removalError) throw Error(removalError.message);
      return reply(200, { data });
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : '';
      return reply(409, { error: SAFE.test(message) ? message : 'SAVINGS_LOAN_VERIFICATION_UNAVAILABLE' });
    }
  };
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve(handler({ env: (name: string) => Deno.env.get(name), createClient, readLoanSource }));
}
