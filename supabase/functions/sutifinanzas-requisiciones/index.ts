// H-SUTIFINANZAS-REQUISICIONES-001 · servidor del módulo de requisiciones.
// 1) Avisos: el cron de la base de datos llama con la clave del trabajador (la misma de request-push);
//    se envían los avisos que la base de datos ya decidió y, si el dueño la encendió, la copia al libro.
// 2) Archivos: con la sesión de la persona, la base de datos decide si puede subir o ver; sólo entonces
//    la clave de servicio (únicamente aquí, nunca en el navegador) firma un enlace de 5 minutos.
// Desplegar con --no-verify-jwt: el trabajador no trae sesión; cada ruta valida lo suyo.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.112.3';
import { syncSheet } from './sheet.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = 'sutifinanzas-requisiciones';
const PATH = /^sf-req\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/;
const KINDS = new Set(['quote', 'receipt', 'xml', 'attachment']);
const MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/xml', 'text/xml']);
const SAFE = /^SF_[A-Z_]+$/;

export function payloadFor(job: any) {
  const payload: Record<string, unknown> = { v: 1, event_id: job.event_id, request_id: job.request_id, subscription_id: job.subscription_id, kind: 'sutifinanzas',
    title: String(job.title || 'SUTIFINANZAS').slice(0, 100), body: String(job.body || 'Abre SutiApp para ver la requisición.').slice(0, 240) };
  if (UUID.test(job.concept_id || '')) payload.concept_id = job.concept_id;
  return payload;
}
export function validEndpoint(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash && value.length <= 2048 &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}
async function sameSecret(left: string, right: string) {
  const digest = (s: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [a, b] = await Promise.all([digest(left), digest(right)]);
  const x = new Uint8Array(a), y = new Uint8Array(b); let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return right.length >= 32 && diff === 0;
}
export async function dispatchPush(client: any, vapid: any, transport: typeof fetch) {
  const { data: jobs, error } = await client.rpc('claim_sutifinanzas_push_batch');
  if (error) throw new Error('CLAIM_FAILED');
  const counts = { claimed: (jobs || []).length, accepted: 0, deferred: 0 };
  for (let offset = 0; offset < (jobs || []).length; offset += 6) {
    await Promise.all(jobs.slice(offset, offset + 6).map(async (job: any) => {
      let status = 0;
      try {
        if (!validEndpoint(job.endpoint)) status = 400;
        else {
          const request = webpush.generateRequestDetails({ endpoint: job.endpoint, keys: job.keys }, JSON.stringify(payloadFor(job)), {
            TTL: 86400, urgency: 'normal', topic: String(job.event_id).replace(/-/g, ''), vapidDetails: vapid,
          });
          const response = await transport(request.endpoint, { method: 'POST', headers: request.headers, body: request.body, redirect: 'error', signal: AbortSignal.timeout(8000) });
          status = response.status;
          await response.body?.cancel();
        }
      } catch { status = 0; }
      const result = await client.rpc('finish_sutifinanzas_push', { p_id: job.id, p_lease_token: job.lease_token, p_http_status: status });
      if (result.error) throw new Error('RECEIPT_FAILED');
      if (result.data && status >= 200 && status < 300) counts.accepted++; else counts.deferred++;
    }));
  }
  return counts;
}

async function readBody(request: Request, limit: number) {
  const reader = request.body?.getReader(); let raw = '';
  if (reader) for (;;) { const part = await reader.read(); if (part.done) break; raw += new TextDecoder().decode(part.value); if (raw.length > limit) { await reader.cancel(); return null; } }
  try { const body = JSON.parse(raw); return body && typeof body === 'object' && !Array.isArray(body) ? body : null; } catch { return null; }
}
const only = (body: Record<string, unknown>, keys: string[]) => Object.keys(body).every((k) => keys.includes(k));

type Deps = { env: (name: string) => string | undefined; createClient: typeof createClient; transport?: typeof fetch; google?: typeof fetch };
export function handler(deps: Deps) {
  const transport = deps.transport || fetch, googleFetch = deps.google || fetch;
  const origins = (deps.env('ALLOWED_APP_ORIGINS') || '').split(',').map((v) => v.trim()).filter(Boolean);
  return async (request: Request) => {
    const origin = request.headers.get('origin') || '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'Origin' };
    if (origins.includes(origin)) Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '600' });
    const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers });
    if (origin && !origins.includes(origin)) return reply(403, { error: 'ORIGIN_DENIED' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { error: 'METHOD_NOT_ALLOWED' });
    const url = deps.env('SUPABASE_URL') || '';
    const service = () => deps.createClient(url, deps.env('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

    // ── Trabajador (cron): sin navegador, sin sesión; sólo con la clave del trabajador.
    if (request.headers.has('x-request-push-key')) {
      if (origin || !await sameSecret(request.headers.get('x-request-push-key') || '', deps.env('REQUEST_PUSH_WORKER_KEY') || '')) return reply(401, { error: 'UNAUTHORIZED' });
      const body = await readBody(request, 256);
      if (!body || !only(body, ['job']) || body.job !== 'push') return reply(400, { error: 'REQUEST_INVALID' });
      try {
        const client = service();
        const push = await dispatchPush(client, { subject: 'https://sutiapp.com', publicKey: deps.env('REQUEST_PUSH_VAPID_PUBLIC_KEY'), privateKey: deps.env('REQUEST_PUSH_VAPID_PRIVATE_KEY') }, transport);
        let sheet: unknown = null;
        try { sheet = await syncSheet(client, deps.env, googleFetch); } catch { sheet = { error: 'SHEET_SYNC_FAILED' }; }
        return reply(200, { push, sheet });
      } catch { return reply(503, { error: 'PUSH_DISPATCH_FAILED' }); }
    }

    // ── Persona con sesión: subir o ver un archivo de una requisición.
    const authorization = request.headers.get('authorization') || '';
    if (!authorization.startsWith('Bearer ')) return reply(401, { error: 'AUTH_REQUIRED' });
    const body = await readBody(request, 2048);
    if (!body) return reply(400, { error: 'REQUEST_INVALID' });
    let data: Record<string, unknown>, action: string;
    if (body.op === 'upload' && only(body, ['op', 'requisition_id', 'kind', 'name', 'mime', 'size'])) {
      const size = Number(body.size);
      if (!UUID.test(String(body.requisition_id || '')) || !KINDS.has(String(body.kind)) || !MIMES.has(String(body.mime || '').toLowerCase()) ||
        typeof body.name !== 'string' || !body.name.trim() || body.name.length > 240 || !Number.isInteger(size) || size < 1 || size > 20971520) return reply(400, { error: 'SF_FILE_INVALID' });
      action = 'FILE_PREPARE'; data = { requisition_id: body.requisition_id, kind: body.kind, name: body.name, mime: String(body.mime).toLowerCase(), size };
    } else if (body.op === 'view' && only(body, ['op', 'file_id', 'download'])) {
      if (!UUID.test(String(body.file_id || '')) || (body.download !== undefined && typeof body.download !== 'boolean')) return reply(400, { error: 'REQUEST_INVALID' });
      action = 'FILE_ACCESS'; data = { file_id: body.file_id };
    } else return reply(400, { error: 'REQUEST_INVALID' });
    try {
      const user = deps.createClient(url, deps.env('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
      const identity = await user.auth.getUser(authorization.slice(7));
      if (identity.error || !identity.data?.user) return reply(401, { error: 'AUTH_REQUIRED' });
      const decided = await user.rpc('sutifinanzas_command', { p_action: action, p_data: data });
      if (decided.error) {
        const code = SAFE.test(decided.error.message || '') ? decided.error.message : 'SF_UNAVAILABLE';
        return reply(/DENIED|FORBIDDEN|AUTH_REQUIRED|NOT_ACTIVE/.test(code) ? 403: /NOT_FOUND/.test(code) ? 404 : 409, { error: code });
      }
      const file = decided.data || {};
      if (file.bucket !== BUCKET || !PATH.test(String(file.path || ''))) return reply(409, { error: 'SF_UNAVAILABLE' });
      const storage = service().storage.from(BUCKET);
      if (action === 'FILE_PREPARE') {
        const signed = await storage.createSignedUploadUrl(file.path);
        if (signed.error || !signed.data?.token) return reply(409, { error: 'SF_UPLOAD_UNAVAILABLE' });
        return reply(200, { file_id: file.file_id, path: file.path, token: signed.data.token });
      }
      const signed = await storage.createSignedUrl(file.path, 300, body.download ? { download: String(file.name || 'archivo') } : undefined);
      if (signed.error || !signed.data?.signedUrl) return reply(409, { error: 'SF_FILE_UNAVAILABLE' });
      return reply(200, { url: signed.data.signedUrl, name: file.name, mime: file.mime, expires_in: 300 });
    } catch { return reply(409, { error: 'SF_UNAVAILABLE' }); }
  };
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve(handler({ env: (name: string) => Deno.env.get(name), createClient }));
}
