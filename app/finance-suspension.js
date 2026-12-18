/* H-FINANCE-SERVICE-SUSPENSION-001 · Suspensión temporal de los servicios de Finanzas.
   Supabase is the only authority: finance_suspension_private (notice, switch, exceptions) read
   through RPC, plus BEFORE INSERT triggers on program_requests and farma_private.requests.
   This file only (1) asks before opening a blocked service, (2) shows the notice and (3) renders
   the Admin › Finanzas · Solicitudes accordion. No persistent cache: in-memory, 60 s, per session.
   Ahorrar (savings) and Invertir (investment) are never blocked. */
(function () {
  'use strict';
  const h = React.createElement;
  const { useState, useEffect, useRef } = React;

  // ── Repository ─────────────────────────────────────────────────────────────
  const client = () => { const db = window.SutiSupabase && window.SutiSupabase.getClient(); if (!db) throw new Error('SUPABASE_NOT_CONFIGURED'); return db; };
  async function rpc(name, args) { const r = await client().rpc(name, args || {}); if (r.error) throw r.error; return r.data; }
  const text = (v) => typeof v === 'string';
  function validNotice(n) { return !!n && text(n.title) && text(n.message) && (n.resume_on == null || text(n.resume_on)) && text(n.closing) && text(n.signature) && (n.snow == null || typeof n.snow === 'boolean'); }
  function assertSelf(data) {
    if (!data || typeof data.suspended !== 'boolean' || (data.suspended && !validNotice(data.notice))) throw new Error('FINANCE_SUSPENSION_INVALID_RESPONSE');
    return data;
  }
  function assertAdmin(data) {
    const s = data && data.settings;
    if (!s || typeof s.active !== 'boolean' || typeof s.snow !== 'boolean' || !Number.isInteger(s.version) || !validNotice(s) || typeof data.can_write !== 'boolean' || !Array.isArray(data.exceptions)) throw new Error('FINANCE_SUSPENSION_INVALID_RESPONSE');
    return data;
  }
  const repository = Object.freeze({
    self: () => rpc('get_self_finance_suspension').then(assertSelf),
    admin: () => rpc('get_admin_finance_suspension').then(assertAdmin),
    setActive: (version, active) => rpc('set_admin_finance_suspension_active', { p_expected_version: version, p_active: active }).then(assertAdmin),
    setSnow: (version, snow) => rpc('set_admin_finance_suspension_snow', { p_expected_version: version, p_snow: snow }).then(assertAdmin),
    saveNotice: (version, v) => rpc('save_admin_finance_suspension_notice', { p_expected_version: version, p_title: v.title, p_message: v.message, p_resume_on: v.resume_on || null, p_closing: v.closing, p_signature: v.signature }).then(assertAdmin),
    search: (query) => rpc('search_admin_finance_suspension_affiliates', { p_query: query }).then((rows) => { if (!Array.isArray(rows)) throw new Error('FINANCE_SUSPENSION_INVALID_RESPONSE'); return rows; }),
    grant: (affiliateId) => rpc('grant_admin_finance_suspension_exception', { p_affiliate_id: affiliateId }).then(assertAdmin),
    revoke: (exceptionId) => rpc('revoke_admin_finance_suspension_exception', { p_exception_id: exceptionId }).then(assertAdmin),
  });

  // ── Affiliate state (session memory only) ──────────────────────────────────
  // Routes that open a Finanzas service. 'savings' (Ahorrar) and 'investment' (Invertir) stay open;
  // 'catitem' is only reachable from Finanzas through 'product', and from Convenios (stays open).
  const BLOCKED_ROUTES = Object.freeze(['loan', 'product', 'terreno', 'membership']);
  const FRESH_MS = 60000;
  const contextKey = () => (window.FinanceBlocksRepository && window.FinanceBlocksRepository.context
    ? window.FinanceBlocksRepository.context()
    : JSON.stringify([window.AffiliateAuth && window.AffiliateAuth.getState().session && window.AffiliateAuth.getState().session.user && window.AffiliateAuth.getState().session.user.id]));
  let cache = null, inflight = null, tapPending = false;
  function load() {
    const key = contextKey();
    if (inflight && inflight.key === key) return inflight.promise;
    const promise = repository.self().then((data) => {
      const result = { key, at: Date.now(), suspended: data.suspended, notice: data.suspended ? data.notice : null };
      if (key === contextKey()) cache = result;
      return result;
    }).finally(() => { if (inflight && inflight.promise === promise) inflight = null; });
    inflight = { key, promise };
    return promise;
  }
  const fresh = () => (cache && cache.key === contextKey() && Date.now() - cache.at < FRESH_MS ? cache : null);
  const prefetch = () => { load().catch(() => {}); }; // a failed read surfaces later, at the tap or at submission
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cache) { cache = null; prefetch(); } });

  // Opening a service: blocked → notice instead of the screen. If the check itself fails the
  // screen opens (navigation only); the submission check below and the database still refuse.
  function guard(proceed) {
    const known = fresh();
    if (known) { if (known.suspended) show(known.notice); else proceed(); return; }
    if (tapPending) return;
    tapPending = true;
    load().then((r) => { if (r.key !== contextKey()) return; if (r.suspended) show(r.notice); else proceed(); }, () => proceed())
      .finally(() => { tapPending = false; });
  }
  // Submitting: always asks the server; a failed check stops the submission (fail closed).
  async function assertOpen() {
    const r = await load();
    if (r.suspended) {
      show(r.notice);
      const error = new Error('FINANCE_REQUEST_BLOCKED'); error.code = 'FINANCE_REQUEST_BLOCKED'; throw error;
    }
  }

  // ── Notice (same visual language as the Inicio pop-up: .su-popup in text-size.css) ──
  let current = null, seq = 0;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(current));
  let standalone = null;
  function show(notice) {
    current = { notice, id: ++seq };
    if (!listeners.size) mountStandalone();
    emit();
  }
  function dismiss() { if (!current) return false; current = null; emit(); return true; }
  function mountStandalone() {
    if (standalone || !window.ReactDOM) return;
    const host = document.createElement('div');
    host.setAttribute('data-finance-suspension-host', '');
    host.style.cssText = 'position:fixed;inset:0;z-index:100000;pointer-events:none';
    document.body.appendChild(host);
    standalone = ReactDOM.createRoot(host);
    standalone.render(h(Layer, { standalone: true }));
  }

  const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function longDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return '';
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return WEEKDAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MONTHS[d.getUTCMonth()] + ' de ' + d.getUTCFullYear();
  }
  const still = () => !!(window.MOTION && (window.MOTION.reduced() || window.MOTION.frozen()));

  // ── Nevada del aviso (pedido del propietario, 2026-12-17) ──────────────────
  // Decorativa y no administrable (assets-registry EXEMPT 'finance-suspension.snow'). Sólo
  // transform/opacity y un escritor de transform por nodo: el contenedor cae, el copo se mece.
  // Es un ciclo ambiental, no una transición, así que sus tiempos no salen de MOTION. Va detrás
  // del texto; con movimiento reducido (sistema o QA) los copos quedan quietos.
  const SNOW_CSS = [
    '.su-fs-snow{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}',
    '.su-fs-fall{position:absolute;top:-24px;left:var(--x);opacity:0;animation:su-fs-fall var(--d) linear var(--delay) infinite;will-change:transform,opacity}',
    '.su-fs-flake{display:block;color:var(--c);animation:su-fs-sway var(--s) ease-in-out var(--delay) infinite alternate;will-change:transform}',
    '.su-fs-dot{display:block;border-radius:50%;background:var(--c)}',
    '@keyframes su-fs-fall{0%{transform:translate3d(0,0,0);opacity:0}12%{opacity:var(--o)}82%{opacity:var(--o)}100%{transform:translate3d(0,var(--fall,620px),0);opacity:0}}',
    '@keyframes su-fs-sway{from{transform:translate3d(calc(var(--w) * -1),0,0) rotate(0deg)}to{transform:translate3d(var(--w),0,0) rotate(var(--r))}}',
    '.su-fs-still .su-fs-fall{animation:none;opacity:var(--o);transform:translate3d(0,var(--y),0)}.su-fs-still .su-fs-flake{animation:none}',
    '@media (prefers-reduced-motion: reduce){.su-fs-fall{animation:none;opacity:var(--o);transform:translate3d(0,var(--y),0)}.su-fs-flake{animation:none}}',
  ].join('\n');
  function ensureSnowCss() {
    if (document.getElementById('su-fs-snow-css')) return;
    const style = document.createElement('style');
    style.id = 'su-fs-snow-css';
    style.textContent = SNOW_CSS;
    document.head.appendChild(style);
  }
  // Fixed, evenly spread flakes (seeded): the same pleasant pattern every time.
  const FLAKES = Array.from({ length: 18 }, (_, i) => {
    const rnd = (n) => { const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    const dot = i % 3 === 2;
    return {
      dot, size: dot ? 3 + rnd(1) * 2.5 : 10 + rnd(1) * 9,
      vars: {
        '--x': ((i + rnd(2)) / 18 * 94 + 1).toFixed(2) + '%',
        '--d': (9 + rnd(3) * 7).toFixed(2) + 's',
        '--delay': (-rnd(4) * 16).toFixed(2) + 's',
        '--s': (2.8 + rnd(5) * 2.4).toFixed(2) + 's',
        '--w': (5 + rnd(6) * 12).toFixed(1) + 'px',
        '--r': ((rnd(7) > 0.5 ? 1 : -1) * (35 + rnd(8) * 90)).toFixed(0) + 'deg',
        '--o': (dot ? 0.4 + rnd(9) * 0.25 : 0.45 + rnd(9) * 0.4).toFixed(2),
        '--c': rnd(10) < 0.3 ? '#C9566E' : '#9DB3D3',
        '--y': (20 + rnd(11) * 480).toFixed(0) + 'px',
      },
    };
  });
  function SnowflakeIcon({ size }) {
    const arm = 'M12 12V2.6M12 6.4 9.7 4.1M12 6.4l2.3-2.3M12 9.4l-1.6-1.6M12 9.4l1.6-1.6';
    return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false', style: { display: 'block' } },
      [0, 60, 120, 180, 240, 300].map((deg) => h('path', { key: deg, d: arm, transform: 'rotate(' + deg + ' 12 12)' })));
  }
  function Snowfall() {
    const ref = useRef(null);
    ensureSnowCss();
    React.useLayoutEffect(() => {
      const layer = ref.current, card = layer && layer.parentElement;
      if (card) layer.style.setProperty('--fall', (card.offsetHeight + 40) + 'px'); // one read, one write
    }, []);
    return h('div', { ref, className: 'su-fs-snow' + (still() ? ' su-fs-still' : ''), 'aria-hidden': 'true', 'data-finance-suspension-snow': FLAKES.length },
      FLAKES.map((f, i) => h('span', { key: i, className: 'su-fs-fall', style: f.vars },
        f.dot
          ? h('span', { className: 'su-fs-flake su-fs-dot', style: { width: f.size, height: f.size } })
          : h('span', { className: 'su-fs-flake' }, h(SnowflakeIcon, { size: f.size })))));
  }

  function NoticeCard({ notice, onClose, buttonRef }) {
    const I = window.Icon;
    const date = longDate(notice.resume_on);
    const para = { minHeight: 0 };
    return h('div', { className: 'su-popup', 'data-finance-suspension-card': '', style: { width: '100%', maxWidth: 340, background: 'var(--surface)', borderRadius: 26, overflow: 'hidden', boxShadow: '0 30px 70px -20px rgba(16,12,14,.6)', position: 'relative', textAlign: 'left' } },
      notice.snow === true && h(Snowfall), // «Copos de nieve» del panel (H-FINANCE-SERVICE-SUSPENSION-002)
      h('div', { className: 'su-pp-body', style: { position: 'relative', zIndex: 1, padding: '24px 22px 4px' } },
        h('div', { 'aria-hidden': 'true', style: { width: 52, height: 52, borderRadius: 16, background: 'var(--pp-grad)', boxShadow: 'var(--pp-glow)', display: 'grid', placeItems: 'center', color: '#fff', marginBottom: 16 } },
          I ? h(I, { name: 'clock', size: 26, stroke: 2.1 }) : null),
        h('h3', { id: 'finance-suspension-title', className: 'su-pp-title' }, notice.title),
        h('div', { id: 'finance-suspension-text' },
          h('p', { className: 'su-pp-text', style: Object.assign({ whiteSpace: 'pre-line' }, para) }, notice.message),
          date && h('p', { className: 'su-pp-text', style: para }, 'La atención se reanudará el ', h('strong', { style: { color: 'var(--ink)', fontWeight: 800 } }, date), '.'),
          notice.closing && h('p', { className: 'su-pp-text', style: para }, notice.closing),
          notice.signature && h('p', { className: 'su-pp-text', style: Object.assign({}, para, { color: 'var(--ink)', fontWeight: 800, marginTop: 16 }) }, notice.signature))),
      h('div', { className: 'su-pp-foot', style: { position: 'relative', zIndex: 1, paddingTop: 18 } },
        h('button', { type: 'button', className: 'su-pp-cta', onClick: onClose, 'data-finance-suspension-ok': '', ref: buttonRef }, 'Entendido')));
  }

  function Notice({ entry, onClosed, standaloneHost }) {
    const [open, setOpen] = useState(still());
    const okRef = useRef(null);
    useEffect(() => { if (okRef.current) okRef.current.focus({ preventScroll: true }); }, []);
    useEffect(() => { if (still()) return undefined; const t = setTimeout(() => setOpen(true), 30); return () => clearTimeout(t); }, []);
    const close = () => { if (still()) { onClosed(); return; } setOpen(false); setTimeout(onClosed, 220); };
    return h('div', {
      'data-finance-suspension-notice': 'open', onClick: close,
      style: { position: standaloneHost ? 'fixed' : 'absolute', inset: 0, zIndex: 95, pointerEvents: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 22,
        background: open ? 'rgba(16,12,14,.55)' : 'rgba(16,12,14,0)',
        backdropFilter: 'blur(' + (open ? 3 : 0) + 'px)', WebkitBackdropFilter: 'blur(' + (open ? 3 : 0) + 'px)',
        transition: still() ? 'none' : 'background .26s ease, backdrop-filter .26s ease, -webkit-backdrop-filter .26s ease' },
    },
      h('div', {
        role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'finance-suspension-title', 'aria-describedby': 'finance-suspension-text',
        onClick: (e) => e.stopPropagation(),
        onKeyDown: (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); } },
        style: { width: '100%', maxWidth: 340, maxHeight: '100%', overflowY: 'auto', borderRadius: 26,
          transform: open ? 'translateY(0) scale(1)' : 'translateY(24px) scale(.94)', opacity: open ? 1 : 0,
          transition: still() ? 'none' : 'transform .3s cubic-bezier(.34,1.56,.64,1), opacity .26s ease' },
      }, h(NoticeCard, { notice: entry.notice, onClose: close, buttonRef: okRef })));
  }

  function Layer({ standalone: standaloneHost }) {
    const [entry, setEntry] = useState(current);
    useEffect(() => { listeners.add(setEntry); setEntry(current); return () => { listeners.delete(setEntry); }; }, []);
    if (!entry) return null;
    return h(Notice, { key: entry.id, entry, standaloneHost, onClosed: () => { if (current && current.id === entry.id) dismiss(); } });
  }

  window.FinanceSuspension = Object.freeze({
    repository, blockedRoute: (name) => BLOCKED_ROUTES.indexOf(name) >= 0, guard, assertOpen, prefetch, show, dismiss, longDate,
  });
  window.FinanceSuspensionLayer = Layer;

  // ── Admin › Finanzas · Solicitudes · accordion ─────────────────────────────
  function errorLabel(error) {
    const code = String((error && (error.message || error.code)) || '');
    if (/VERSION_CHANGED/.test(code)) return 'Otra persona cambió esta configuración. Ya se muestra la información actual.';
    if (/DENIED|42501/.test(code)) return 'Tu cuenta no tiene permiso para hacer este cambio.';
    if (/NOTICE_INVALID/.test(code)) return 'Revisa el aviso: el título y el mensaje no pueden quedar vacíos.';
    if (/AFFILIATE_NOT_FOUND/.test(code)) return 'No se encontró a esa persona en Afiliados.';
    return 'No se pudo completar. Revisa tu conexión e inténtalo de nuevo.';
  }
  const panel = { background: 'var(--surface)', borderRadius: 14, padding: 14, marginBottom: 14, boxShadow: 'var(--neo-sm)' };
  const field = { display: 'block', width: '100%', boxSizing: 'border-box', padding: '10px 12px', border: '1px solid var(--hairline)', borderRadius: 10, background: 'var(--surface-2)', color: 'var(--ink)', font: 'inherit', marginTop: 5 };
  const button = { border: 0, borderRadius: 10, padding: '10px 14px', background: 'var(--guinda)', color: '#fff', font: 'inherit', fontWeight: 750, cursor: 'pointer' };
  const ghost = Object.assign({}, button, { background: 'var(--surface)', color: 'var(--guinda)', border: '1px solid var(--hairline)' });
  const note = { fontSize: 12, color: 'var(--ink-3)', lineHeight: 1.5, margin: '6px 0 0' };
  const subtitle = { fontSize: 15, margin: '22px 0 4px' };
  const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--hairline)', overflowWrap: 'anywhere' };
  const label = (caption, node) => h('label', { style: { display: 'block', fontSize: 13, fontWeight: 700, marginTop: 10 } }, caption, node);
  const draftOf = (s) => ({ title: s.title, message: s.message, resume_on: s.resume_on || '', closing: s.closing, signature: s.signature });
  const sameDraft = (a, b) => ['title', 'message', 'resume_on', 'closing', 'signature'].every((k) => String(a[k] || '') === String(b[k] || ''));

  function FinanceSuspensionAdmin({ app }) {
    const canRead = !!(app && app.admin && app.admin.has && app.admin.has('program_requests.read'));
    const [open, setOpen] = useState(false), [data, setData] = useState(null), [phase, setPhase] = useState('idle');
    const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
    const [confirm, setConfirm] = useState(null), [draft, setDraft] = useState(null);
    const [query, setQuery] = useState(''), [results, setResults] = useState(null);
    const mounted = useRef(true), sequence = useRef(0);
    useEffect(() => () => { mounted.current = false; sequence.current++; }, []);
    // keepDraft: the switches save on their own and must not discard unsaved notice text.
    function accept(result, keepDraft) { setData(result); setDraft((d) => (keepDraft && d ? d : draftOf(result.settings))); setConfirm(null); }
    async function load() {
      const token = ++sequence.current;
      setPhase('loading'); setError('');
      try { const result = await repository.admin(); if (mounted.current && token === sequence.current) { accept(result); setPhase('ready'); } }
      catch (failure) { if (mounted.current && token === sequence.current) { setPhase('error'); setError(errorLabel(failure)); } }
    }
    useEffect(() => { if (canRead) load(); }, [canRead]);
    async function run(action, message, keepDraft) {
      if (busy) return;
      setBusy(true); setError(''); setNotice('');
      try {
        const result = await action();
        if (!mounted.current) return;
        if (result && result.settings) accept(result, keepDraft);
        if (message) setNotice(message);
      } catch (failure) {
        if (!mounted.current) return;
        setError(errorLabel(failure));
        if (/VERSION_CHANGED/.test(String(failure && failure.message))) load();
      } finally { if (mounted.current) setBusy(false); }
    }
    if (!canRead) return null;
    const s = data && data.settings;
    const write = !!(data && data.can_write);
    const draftValid = !!draft && draft.title.trim().length > 0 && draft.message.trim().length > 0;
    const draftChanged = !!(draft && s) && !sameDraft(draft, draftOf(s));
    const set = (key) => (event) => { const value = event.target.value; setDraft((d) => Object.assign({}, d, { [key]: value })); };
    const search = async (event) => {
      event.preventDefault();
      const q = query.trim();
      if (q.length < 2 || busy) return;
      setBusy(true); setError(''); setNotice('');
      try { const rows = await repository.search(q); if (mounted.current) setResults(rows); }
      catch (failure) { if (mounted.current) setError(errorLabel(failure)); }
      finally { if (mounted.current) setBusy(false); }
    };
    const refreshResults = (rows, affiliateId, access) => rows && rows.map((r) => (r.affiliate_id === affiliateId ? Object.assign({}, r, { has_access: access }) : r));

    return h('section', { style: panel, 'data-finance-suspension-admin': s ? (s.active ? 'active' : 'inactive') : phase },
      h('button', { type: 'button', 'aria-expanded': open, onClick: () => { setOpen(!open); if (!open) { setNotice(''); load(); } }, style: { border: 0, padding: 0, background: 'transparent', color: 'var(--ink)', font: 'inherit', fontWeight: 850, cursor: 'pointer', textAlign: 'left' } },
        'Suspensión temporal de servicios ',
        s && s.active && h('span', { 'data-finance-suspension-badge': '', style: { display: 'inline-block', verticalAlign: 'middle', margin: '0 6px 2px 2px', padding: '2px 8px', borderRadius: 999, background: 'var(--guinda)', color: '#fff', fontSize: 11, fontWeight: 800, letterSpacing: '.03em' } }, 'ACTIVA'),
        open ? '▴' : '▾'),
      open && h('div', null,
        phase === 'loading' && !data && h('p', { role: 'status', style: note }, 'Consultando…'),
        error && h('div', { role: 'alert', style: { color: '#9A1737', fontSize: 13, marginTop: 8 } }, error, ' ', phase === 'error' && h('button', { type: 'button', style: ghost, onClick: load }, 'Reintentar')),
        notice && h('p', { role: 'status', style: { color: '#087A50', fontSize: 13, margin: '8px 0 0' } }, notice),
        s && h(React.Fragment, null,
          // 1 · Estado
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginTop: 12 } },
            h('span', { style: { fontWeight: 750, fontSize: 13 } }, 'Suspender los servicios de Finanzas'),
            h(window.Toggle, { on: confirm ? confirm.active : s.active, size: 'md', glow: false, role: 'switch', 'aria-checked': confirm ? confirm.active : s.active, 'aria-label': 'Suspender los servicios de Finanzas', disabled: busy || !write, 'data-finance-suspension-switch': '', onClick: () => setConfirm(confirm ? null : { active: !s.active }) })),
          h('p', { style: note }, s.active
            ? 'Suspendidos: al tocar Préstamo, Membresías o cualquier otro programa de Finanzas, los afiliados ven el aviso. Ahorrar e Invertir siguen funcionando.'
            : 'Funcionando normal: los afiliados pueden usar todos los servicios de Finanzas.'),
          confirm && h('div', { 'data-finance-suspension-confirm': confirm.active ? 'activate' : 'deactivate', style: { marginTop: 10, padding: 12, borderRadius: 12, background: 'var(--surface-2)', boxShadow: 'var(--neo-inset)' } },
            h('p', { style: { fontSize: 13, lineHeight: 1.5, margin: 0, fontWeight: 650 } }, confirm.active
              ? '¿Suspender ahora? Nadie podrá entrar a los programas de Finanzas ni enviar solicitudes; verán el aviso. Ahorrar e Invertir siguen funcionando, y las personas de la lista de abajo conservan el acceso.'
              : '¿Reanudar ahora? Todos podrán volver a usar los servicios de Finanzas.'),
            h('div', { style: { display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' } },
              h('button', { type: 'button', style: button, disabled: busy, onClick: () => run(() => repository.setActive(s.version, confirm.active), confirm.active ? 'Servicios suspendidos. Los afiliados ya ven el aviso.' : 'Servicios reanudados.', true) }, confirm.active ? 'Sí, suspender' : 'Sí, reanudar'),
              h('button', { type: 'button', style: ghost, disabled: busy, onClick: () => setConfirm(null) }, 'Cancelar'))),

          // 2 · Texto del aviso
          h('h3', { style: subtitle }, 'Texto del aviso'),
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginTop: 8 } },
            h('span', { style: { fontWeight: 750, fontSize: 13 } }, 'Copos de nieve en el aviso'),
            h(window.Toggle, { on: s.snow, size: 'md', glow: false, role: 'switch', 'aria-checked': s.snow, 'aria-label': 'Copos de nieve en el aviso', disabled: busy || !write, 'data-finance-suspension-snow-switch': '', onClick: () => run(() => repository.setSnow(s.version, !s.snow), s.snow ? 'Copos de nieve desactivados.' : 'Copos de nieve activados.', true) })),
          h('p', { style: note }, s.snow ? 'Activados: el aviso muestra copos de nieve cayendo.' : 'Desactivados: el aviso se muestra sin copos de nieve.'),
          h('form', { onSubmit: (event) => { event.preventDefault(); if (write && draftValid && draftChanged) run(() => repository.saveNotice(s.version, { title: draft.title.trim(), message: draft.message.trim(), resume_on: draft.resume_on || null, closing: draft.closing.trim(), signature: draft.signature.trim() }), 'Aviso guardado.'); } },
            label('Título', h('input', { value: draft.title, maxLength: 160, required: true, readOnly: !write, disabled: busy, onChange: set('title'), style: field, 'data-finance-suspension-field': 'title' })),
            label('Mensaje', h('textarea', { value: draft.message, maxLength: 1500, rows: 3, required: true, readOnly: !write, disabled: busy, onChange: set('message'), style: field, 'data-finance-suspension-field': 'message' })),
            label('Fecha de regreso', h('input', { type: 'date', value: draft.resume_on, readOnly: !write, disabled: busy, onChange: set('resume_on'), style: field, 'data-finance-suspension-field': 'resume_on' })),
            h('p', { style: note }, draft.resume_on ? 'Se mostrará: «La atención se reanudará el ' + longDate(draft.resume_on) + '.»' : 'Sin fecha, el aviso no muestra cuándo se reanuda la atención.'),
            label('Agradecimiento', h('input', { value: draft.closing, maxLength: 300, readOnly: !write, disabled: busy, onChange: set('closing'), style: field, 'data-finance-suspension-field': 'closing' })),
            label('Firma', h('input', { value: draft.signature, maxLength: 160, readOnly: !write, disabled: busy, onChange: set('signature'), style: field, 'data-finance-suspension-field': 'signature' })),
            write && h('button', { type: 'submit', style: Object.assign({}, button, { marginTop: 12 }), disabled: busy || !draftValid || !draftChanged }, 'Guardar texto')),

          // 3 · Excepciones
          h('h3', { style: subtitle }, 'Personas con acceso a todos los servicios'),
          h('p', { style: note }, 'Mientras los servicios estén suspendidos, solo estas personas pueden usarlos. Al quitarles el acceso vuelven a ver el aviso.'),
          h('div', { 'data-finance-suspension-exceptions': data.exceptions.length, style: { marginTop: 8 } },
            !data.exceptions.length && h('p', { style: Object.assign({}, note, { fontStyle: 'italic' }) }, 'Nadie tiene acceso especial.'),
            data.exceptions.map((e) => h('div', { key: e.id, style: row, 'data-finance-suspension-exception': e.affiliate_id },
              h('span', { style: { fontSize: 13 } }, h('strong', null, e.full_name), e.numero_control ? ' · Folio ' + e.numero_control : ''),
              write && h('button', { type: 'button', style: ghost, disabled: busy, onClick: () => run(() => repository.revoke(e.id).then((r) => { setResults((rows) => refreshResults(rows, e.affiliate_id, false)); return r; }), 'Acceso quitado a ' + e.full_name + '.') }, 'Quitar acceso')))),
          write && h('form', { onSubmit: search, style: { marginTop: 12 } },
            label('Agregar por nombre o folio', h('div', { style: { display: 'flex', gap: 8, alignItems: 'stretch' } },
              h('input', { value: query, maxLength: 120, disabled: busy, onChange: (event) => { setQuery(event.target.value); setResults(null); }, placeholder: 'Ej. 1234 o Pérez López', style: Object.assign({}, field, { flex: 1, minWidth: 0 }), 'data-finance-suspension-search': '' }),
              h('button', { type: 'submit', style: Object.assign({}, button, { marginTop: 5 }), disabled: busy || query.trim().length < 2 }, 'Buscar'))),
            results && (results.length
              ? h('div', { style: { marginTop: 8 }, 'data-finance-suspension-results': results.length }, results.map((r) => h('div', { key: r.affiliate_id, style: row },
                  h('span', { style: { fontSize: 13 } }, h('strong', null, r.full_name), r.numero_control ? ' · Folio ' + r.numero_control : ''),
                  r.has_access
                    ? h('span', { style: { fontSize: 12, fontWeight: 750, color: '#087A50' } }, 'Ya tiene acceso')
                    : h('button', { type: 'button', style: button, disabled: busy, onClick: () => run(() => repository.grant(r.affiliate_id).then((x) => { setResults((rows) => refreshResults(rows, r.affiliate_id, true)); return x; }), 'Acceso dado a ' + r.full_name + '.') }, 'Dar acceso'))))
              : h('p', { style: note }, 'No se encontró a nadie con ese nombre o folio.'))))));
  }
  window.FinanceSuspensionAdmin = FinanceSuspensionAdmin;
})();
