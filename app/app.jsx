/* app.jsx — SutiApp shell: router, TopBar, bottom nav, notifications, tweaks */
(function () {
  const { useState, useCallback, useEffect } = React;
  const I = window.Icon, D = () => window.DATA;
  // Porción del store financiero que consume esta pantalla. Estable por
  // identidad: `status` y `overview` no cambian al recotizar.
  const overviewSlice = (snapshot) => ({ status: snapshot.status, overview: snapshot.overview });

  // Equipos Móviles: el ítem `market` del catálogo de Finanzas abre el mismo
  // flujo de Suti Préstamo (Monto · Depósito · Documentos · Resumen) fijado a
  // un solo fondo. Es FIJO por decisión de producto: el fondo no se administra
  // desde el panel. La elegibilidad la sigue resolviendo el servidor; esto sólo
  // recorta a un fondo lo que el afiliado ya tiene autorizado.
  const EQUIPOS_MOVILES = { itemId: 'market', fund: 'Caja Chica', title: 'Equipos Móviles' };
  const equiposMovilesRoute = () => {
    const store = window.finCatStore;
    // El encabezado sigue la etiqueta administrable, pero SÓLO con el catálogo
    // cargado: sin él `findItem` devolvería la semilla ('Suti Market') y el
    // título quedaría equivocado.
    const loaded = !!(store && store.presentationState && store.presentationState().phase === 'loaded');
    const item = loaded && store.findItem ? store.findItem(EQUIPOS_MOVILES.itemId) : null;
    return {
      fund: EQUIPOS_MOVILES.fund,
      title: (item && item.label) || EQUIPOS_MOVILES.title,
      notes: 'Solicitud originada en el programa Equipos Móviles (fondo ' + EQUIPOS_MOVILES.fund + ').',
    };
  };

  const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
    "heroVariant": "aurora",
    "primary": "#910022",
    "showBalance": true,
    "showPromo": true,
    "qaMotion": "system",
    "qaSpatial": "420"
  }/*EDITMODE-END*/;

  // ---------- TOP BAR (gradient header + white sheet lip) ----------
  function frostBtn(icon, onClick, badge) {
    return React.createElement('button', { onClick, 'aria-label': icon === 'bell' ? 'Notificaciones' : icon, 'data-notifications-trigger': icon === 'bell' ? 'real-authority' : undefined, style: { position: 'relative', width: 44, height: 44, borderRadius: 15, background: 'rgba(255,255,255,.18)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', border: '1px solid rgba(255,255,255,.22)', display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#fff' } },
      React.createElement(I, { name: icon, size: 22, stroke: 2 }),
      badge > 0 && React.createElement('span', { 'data-notifications-unread': String(badge), style: { position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, padding: '0 4px', borderRadius: 999, background: '#fff', color: 'var(--guinda)', fontSize: 'var(--text-11, 11px)', fontWeight: 800, display: 'grid', placeItems: 'center', boxShadow: '0 2px 6px rgba(0,0,0,.2)' } }, badge));
  }

  // the white sheet lip with a subtle centered notch (fluid form)
  function sheetLip() {
    return React.createElement('div', { style: { position: 'relative', height: 26, background: 'var(--bg)', borderRadius: '28px 28px 0 0', marginTop: 18 } },
      React.createElement('div', { style: { position: 'absolute', top: 9, left: '50%', transform: 'translateX(-50%)', width: 40, height: 5, borderRadius: 999, background: 'var(--hairline-strong)' } }));
  }

  function TopBar({ app, variant }) {
    const u = app.user;
    const qs = window.useQuoteStore ? window.useQuoteStore() : null;
    // Selector: el TopBar sólo depende de status/overview. Una cotización
    // nueva no debe re-renderizar el encabezado ni sus drivers de scroll.
    const financial = window.useFinancialLegacy ? window.useFinancialLegacy(overviewSlice) : { status: 'error', overview: null };
    const savingsBalance = window.useSelfSavingsBalance ? window.useSelfSavingsBalance(variant === 'home') : { status: 'error', value: null, label: '—' };
    const [homeFinancialUser, setHomeFinancialUser] = React.useState(null);
    React.useEffect(() => {
      if (variant !== 'home' || !window.financialLegacyStore) return undefined;
      let active = true;
      setHomeFinancialUser(null);
      window.financialLegacyStore.ensureLoanSession().then(() => { if (active) setHomeFinancialUser(u.id); });
      return () => { active = false; };
    }, [variant, u.id]);
    const availableCredit = homeFinancialUser === u.id && financial.status === 'ready' && window.FinancialLegacyRepository &&
      typeof window.FinancialLegacyRepository.availableCreditTotal === 'function'
      ? window.FinancialLegacyRepository.availableCreditTotal(financial.overview) : null;
    const availableCreditReady = availableCredit !== null;
    const requestNotifications = window.useRequestNotifications();
    const unread = (qs ? qs.readyUnseen().length : 0) + requestNotifications.rows.filter(event => !event.seen_at).length;
    const titles = { financiera: 'SUTIFINANZAS', convenios: 'Convenios', historial: 'Mi Historial', credencial: 'Mi Credencial' };
    const subtitles = { financiera: 'Tu dinero, tu sindicato', convenios: 'Descuentos para afiliados', historial: 'Seguimiento de solicitudes', credencial: 'Identidad sindical digital' };

    // M2.2 · Collapsing header ligado al scroll (Motion System · B).
    // El header es sticky y se traslada hacia arriba; la fila superior se
    // contra-traslada para quedar fija, y el saludo/los chips se contraen.
    // Todo con transform/opacity: cero layout durante el scroll. Reversible
    // porque el progreso lo dicta la posición, no un breakpoint.
    const barRef = React.useRef(null);
    const riseRef = React.useRef(null);   // fila superior (marca + acciones)
    const fadeRef = React.useRef(null);   // saludo / subtítulo
    const chipsRef = React.useRef(null);  // chips de balance
    const sealRef = React.useRef(null);   // sello decorativo (parallax)
    const imageRef = React.useRef(null);  // foto administrable revelada al colapsar
    const collapsedHeader = window.useAsset('home.header.collapsed');
    const TRAVEL = variant === 'home' ? 92 : 34;
    if (window.useScrollDriver) window.useScrollDriver(barRef, (y) => {
      const M = window.MOTION;
      const p = M.progress(y, TRAVEL + 40);
      const up = -TRAVEL * p;
      if (barRef.current) barRef.current.style.transform = 'translate3d(0,' + up + 'px,0)';
      if (riseRef.current) riseRef.current.style.transform = 'translate3d(0,' + (-up) + 'px,0)';
      if (fadeRef.current) {
        fadeRef.current.style.opacity = String(1 - Math.min(1, p * 1.35));
        fadeRef.current.style.transform = 'translate3d(0,' + (-10 * p) + 'px,0) scale(' + (1 - 0.1 * p) + ')';
      }
      if (chipsRef.current) {
        chipsRef.current.style.opacity = String(1 - Math.min(1, p * 1.6));
        chipsRef.current.style.transform = 'translate3d(0,' + (-14 * p) + 'px,0) scale(' + (1 - 0.06 * p) + ')';
      }
      if (imageRef.current) {
        const reveal = Math.max(0, Math.min(1, (p - .35) / .65));
        imageRef.current.style.opacity = String(reveal);
        imageRef.current.style.transform = 'translate3d(0,' + (TRAVEL * .55 * p) + 'px,0) scale(' + (1.08 - .08 * p) + ')';
      }
      if (sealRef.current) sealRef.current.style.transform = 'translate3d(0,' + (14 * p) + 'px,0)';
    }, [variant]);
    const stick = { position: 'sticky', top: 0, zIndex: 6, willChange: 'transform' };

    if (variant === 'home') {
      return React.createElement('div', { ref: barRef, className: 'su-topbar', style: Object.assign({ background: 'var(--header-bg, var(--grad-guinda))', color: '#fff', padding: '4px 18px 0', position: 'relative', overflow: 'hidden' }, stick) },
        collapsedHeader&&collapsedHeader.kind==='image'
          ? React.createElement('img', { ref:imageRef,src:collapsedHeader.url,alt:'','aria-hidden':'true','data-home-header-resource':'home.header.collapsed',style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',objectPosition:'50% 32%',display:'block',pointerEvents:'none',opacity:0,transform:'translate3d(0,0,0) scale(1.08)',transformOrigin:'50% 32%',willChange:'transform, opacity',zIndex:0} })
          : React.createElement('div', { ref:imageRef,'aria-hidden':'true','data-home-header-resource':'home.header.collapsed','data-home-header-fallback':'icon',style:{position:'absolute',inset:0,display:'grid',placeItems:'center',pointerEvents:'none',opacity:0,transform:'translate3d(0,0,0) scale(1.08)',transformOrigin:'50% 32%',willChange:'transform, opacity',zIndex:0} },React.createElement(I,{name:(collapsedHeader&&collapsedHeader.icon)||'image',size:58})),
        React.createElement('div', { ref: sealRef, style: { position: 'absolute', right: 0, top: '50%', marginTop: -100, opacity: .14, zIndex:1 } }, React.createElement(window.SutiSeal, { size: 200 })),
        // controls row
        React.createElement('div', { ref: riseRef, className: variant === 'home' ? 'su-home-heading' : 'su-tab-heading', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', willChange: 'transform', zIndex:2 } },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 11 } },
            React.createElement('div', { style: { width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', boxShadow: '0 6px 16px -6px rgba(0,0,0,.4)' } }, React.createElement(window.SutiSeal, { size: 40 })),
            React.createElement('div', null,
              React.createElement('div', { style: { fontSize: 'var(--text-16, 16px)', fontWeight: 800, letterSpacing: '-.01em', lineHeight: 1.05 } }, 'SUTISSSTESON'),
              React.createElement('div', { style: { fontSize: 'var(--text-11-5, 11.5px)', opacity: .82, fontWeight: 600, marginTop: 2 } }, 'SutiApp · Súper app sindical'))),
          React.createElement('div', { style: { display: 'flex', gap: 10, alignItems: 'center' } },
            frostBtn('bell', () => app.push('notifs'), unread),
            React.createElement('button', { onClick: () => app.push('perfil'), 'aria-label': 'Mi Perfil', style: { border: '2px solid rgba(255,255,255,.45)', borderRadius: '50%', background: 'none', padding: 0, cursor: 'pointer', lineHeight: 0 } }, React.createElement(window.Avatar, { name: u.name, src: u.photoUrl || undefined, size: 44, tone: 'var(--guinda)', 'data-profile-photo-consumer': 'header' })))),
        // greeting + balance
        React.createElement('div', { style: { position: 'relative', marginTop: 18, zIndex:2 } },
          React.createElement('div', { ref: fadeRef, style: { willChange: 'transform, opacity', transformOrigin: '0 50%' } },
            React.createElement('div', { style: { fontSize: 'var(--text-14-5, 14.5px)', opacity: .85, fontWeight: 600 } }, saludoHome() + ','),
            React.createElement('div', { 'data-affiliate-field': 'topbar-name', style: { fontSize: 'var(--text-25, 25px)', fontWeight: 800, letterSpacing: '-.02em', marginTop: 1 } }, u.short)),
          React.createElement('div', { ref: chipsRef, 'data-home-financial-chips': 'complete', 'data-home-credit-state': availableCreditReady ? 'ready' : financial.status === 'error' ? 'error' : 'loading', 'data-home-savings-state': savingsBalance.status, style: { display: 'flex', gap: 11, marginTop: 16, willChange: 'transform, opacity', transformOrigin: '50% 0' } },
            balChip('Préstamo disponible', availableCreditReady ? window.money(availableCredit, { dec: Number.isInteger(availableCredit) ? 0 : 2 }) : '—', 'cash'),
            balChip('Mi ahorro', savingsBalance.label, 'piggy', { 'data-home-savings-balance': savingsBalance.value == null ? '' : String(savingsBalance.value), 'data-savings-balance-state': savingsBalance.status }))),
        // Inicio: en lugar de la franja curva va la barra de Requisiciones, montada sobre el borde del encabezado y
        // fija con él (orden del propietario, 2026-12-29); a quien no la ve le queda la franja de siempre.
        window.SutifinanzasHome ? React.createElement(window.SutifinanzasHome, { app, placement: 'lip', fallback: sheetLip() }) : sheetLip());
    }

    // other tabs: gradient header with title + bell + sheet lip
    return React.createElement('div', { ref: barRef, className: 'su-topbar', style: Object.assign({ background: 'var(--header-bg, var(--grad-guinda))', color: '#fff', padding: '6px 18px 0', position: 'relative', overflow: 'hidden' }, stick) },
      React.createElement('div', { ref: sealRef, style: { position: 'absolute', right: 0, top: '50%', marginTop: -90, opacity: .12 } }, React.createElement(window.SutiSeal, { size: 180 })),
      React.createElement('div', { ref: riseRef, className: variant === 'home' ? 'su-home-heading' : 'su-tab-heading', style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', position: 'relative', willChange: 'transform' } },
        React.createElement('div', null,
          React.createElement('h1', { style: { fontSize: 'var(--text-25, 25px)', fontWeight: 800, letterSpacing: '-.02em', margin: 0 } }, titles[variant]),
          React.createElement('div', { ref: fadeRef, style: { fontSize: 'var(--text-13, 13px)', opacity: .82, fontWeight: 600, marginTop: 3, willChange: 'transform, opacity', transformOrigin: '0 50%' } }, subtitles[variant])),
        frostBtn('bell', () => app.push('notifs'), unread)),
      sheetLip());
  }
  function balChip(label, val, icon, valueProps) {
    return React.createElement('div', { key: label, style: { flex: 1, minWidth: 0, background: 'rgba(255,255,255,.16)', border: '1px solid rgba(255,255,255,.2)', borderRadius: 18, padding: '12px 14px', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-12, 11.5px)', opacity: .9, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
        React.createElement(I, { name: icon, size: 14, stroke: 2, style: { flexShrink: 0 } }), label),
      React.createElement('div', Object.assign({ style: { fontSize: 'var(--text-21, 21px)', fontWeight: 800, marginTop: 4, fontVariantNumeric: 'tabular-nums', letterSpacing: '-.01em', whiteSpace: 'nowrap' } }, valueProps || {}), val));
  }
  function saludoHome() {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
  }
  window.TopBar = TopBar;

  // ---------- BOTTOM NAV ----------
  const TABS = [
    { id: 'home', label: 'Inicio', shortLabel: 'Inic', icon: 'home' },
    { id: 'financiera', label: 'Finanzas', shortLabel: 'Fina', icon: 'wallet' },
    { id: 'convenios', label: 'Convenios', shortLabel: 'Conv', icon: 'tag' },
    { id: 'historial', label: 'Historial', shortLabel: 'Hist', icon: 'receipt' },
    { id: 'credencial', label: 'Credencial', shortLabel: 'Cred', icon: 'idcard' },
    { id: 'admin', label: 'Admin', shortLabel: 'Admi', icon: 'shield' },
  ];
  // Indicador único que VIAJA entre pestañas (M3 · shell). El fondo guinda ya no
  // vive en cada botón: es un solo objeto medido tras el commit y desplazado con
  // transform. Los botones solo interpolan color.
  function BottomNav({ tab, setTab, adminOnly, showAdmin, textSize = 'normal' }) {
    const as = window.adminStore;
    const tabs = adminOnly
      ? TABS.filter((t) => t.id === 'admin' && showAdmin)
      : TABS.filter((t) => t.id === 'admin' ? showAdmin : (!as || !as.tabHidden(t.id)));
    const wrapRef = React.useRef(null);
    const boxes = React.useRef({});
    const indRef = React.useRef(null);
    const firstRef = React.useRef(true);
    const [compactLabels, setCompactLabels] = React.useState({});
    React.useLayoutEffect(() => {
      const nav = wrapRef.current;
      if (!nav || textSize === 'largest') return;
      const context = document.createElement('canvas').getContext('2d');
      let mounted = true;
      const measure = () => {
        if (!mounted || !context) return;
        const compact = {};
        tabs.forEach((t) => {
          const label = nav.querySelector('[data-app-tab="' + t.id + '"] > span');
          if (!label) return;
          const style = getComputedStyle(label);
          // Reserve active weight so selecting a tab cannot overflow its full name.
          context.font = '700 ' + style.fontSize + ' ' + style.fontFamily;
          const spacing = parseFloat(style.letterSpacing) || 0;
          const fullWidth = context.measureText(t.label).width + spacing * (t.label.length - 1);
          compact[t.id] = fullWidth > label.getBoundingClientRect().width - 1;
        });
        setCompactLabels((previous) => tabs.every((t) => previous[t.id] === compact[t.id]) ? previous : compact);
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(nav);
      if (document.fonts) {
        document.fonts.ready.then(measure);
        document.fonts.addEventListener('loadingdone', measure);
      }
      return () => {
        mounted = false;
        observer.disconnect();
        if (document.fonts) document.fonts.removeEventListener('loadingdone', measure);
      };
    }, [textSize, tabs.map((t) => t.id).join(',')]);
    React.useLayoutEffect(() => {
      const update = () => {
      const wrap = wrapRef.current, ind = indRef.current, box = boxes.current[tab];
      if (!wrap || !ind) return;
      if (!box) { ind.style.opacity = '0'; return; }
      const w = wrap.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (!b.width) return;
      const to = 'translate(' + Math.round(b.left - w.left) + 'px,' + Math.round(b.top - w.top) + 'px)';
      const from = ind.style.transform;
      ind.style.opacity = '1';
      ind.style.width = Math.round(b.width) + 'px';
      ind.style.height = Math.round(b.height) + 'px';
      ind.style.transform = to;
      const M = window.MOTION;
      if (firstRef.current || !from || !M || M.reduced() || M.frozen()) { firstRef.current = false; return; }
      M.animate(ind, [{ transform: from }, { transform: to }], { duration: M.dur.emphasized, easing: M.ease.emphasized, fill: 'none' });
      const icon = box.firstChild;
      if (icon) M.animate(icon, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: M.dur.emphasized, easing: M.ease.standard, fill: 'none' });
      };
      update();
      const observer = new ResizeObserver(update);
      if(wrapRef.current) observer.observe(wrapRef.current);
      return () => observer.disconnect();
    }, [tab, tabs.length]);
    return React.createElement('div', { ref: wrapRef, 'data-app-bottom-nav':'true', 'data-nav-text-size':textSize, style: { flexShrink: 0, position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', background: 'var(--surface)', padding: '10px 8px calc(10px + env(safe-area-inset-bottom))', borderRadius: '26px 26px 0 0', boxShadow: '0 -10px 30px -12px rgba(20,33,61,.18)' } },
      React.createElement('div', { ref: indRef, 'aria-hidden': 'true', style: { position: 'absolute', left: 0, top: 0, width: 46, height: 46, borderRadius: 16, background: 'var(--grad-guinda-soft)', boxShadow: 'var(--glow-guinda)', border: '3px solid var(--surface)', opacity: 0, pointerEvents: 'none', zIndex: 0, willChange: 'transform' } }),
      tabs.map((t) => {
        const active = tab === t.id;
        return React.createElement('button', { key: t.id, 'data-app-tab':t.id, 'aria-label':t.label, title:t.label, 'aria-current':active ? 'page' : undefined, onClick: () => setTab(t.id), style: { position: 'relative', zIndex: 1, flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0 } },
          React.createElement('div', { ref: (el) => { boxes.current[t.id] = el; }, style: {
            display: 'grid', placeItems: 'center', width: active ? 46 : 40, height: active ? 46 : 40,
            borderRadius: active ? 16 : 14,
            marginTop: active ? -22 : 0,
            color: active ? '#fff' : 'var(--ink-3)',
            transition: 'color .18s linear',
          } },
            React.createElement(window.Res, { resKey: 'nav.' + t.id, size: active ? 24 : 23, stroke: active ? 2.2 : 1.9 })),
          React.createElement('span', { style: { maxWidth: '100%', fontSize: 'var(--text-12, 10.5px)', fontWeight: active ? 700 : 500, color: active ? 'var(--guinda)' : 'var(--ink-3)', transition: 'color .2s', whiteSpace: 'nowrap' } }, textSize === 'largest' || compactLabels[t.id] ? t.shortLabel : t.label));
      }));
  }

  // ---------- NOTIFICATIONS ----------
  function NotifsScreen({ app }) {
    const qs = window.useQuoteStore ? window.useQuoteStore() : null;
    const events = window.useRequestNotifications();
    const quoteState = qs ? qs.state() : { phase: 'error' };
    // Avisos derivados exclusivamente de solicitudes de cotización reales.
    const quoteNotifs = (qs ? qs.mine() : []).filter((r) => r.estado === 'solicitada' || r.estado === 'cotizada').map((r) => (r.estado === 'cotizada'
      ? { id: 'q_' + r.id, icon: 'cash', tone: 'green', title: 'Tu cotización está lista', body: r.productoNombre + ' · ' + window.money((r.cotizacion || {}).monto || 0) + ' · ' + r.folio + '. Ya puedes simular tu financiamiento.', time: (r.cotizacion || {}).fechaHora || r.fechaHora, unread: !r.visto, go: async () => { try { await qs.markVisto(r.id); app.push('product', { id: r.productoId }); } catch (_) { app.toast('No se pudo marcar la notificación como vista'); } } }
      : { id: 'q_' + r.id, icon: 'clock', tone: 'amber', title: 'Cotización en proceso', body: r.productoNombre + ' · ' + r.folio + ' · ' + (r.empresaNombre || 'Área de Finanzas'), time: r.fechaHora, unread: false }));
    const eventNotifs = events.rows.map(event => ({
      id: 'event_' + event.id, icon: event.authorized ? 'checkCircle' : 'clock',
      tone: ['rejected','cancelled'].includes(event.status) ? 'amber' : event.authorized ? 'green' : 'blue',
      title: event.authorized ? 'Solicitud autorizada' : event.status === 'rejected' ? 'Solicitud rechazada' : event.status === 'cancelled' ? 'Solicitud cancelada' : 'Solicitud actualizada',
      body: 'Tu solicitud ' + event.folio + (event.authorized ? ' fue autorizada.' : event.status === 'rejected' ? ' fue rechazada.' : event.status === 'cancelled' ? ' fue cancelada.' : ' avanzó a ' + (event.stage || 'una nueva etapa') + '.'),
      time: new Date(event.created_at).toLocaleString('es-MX'), unread: !event.seen_at,
      go: async () => { try { await window.RequestEventNotifications.markSeen(event.id); app.push('tracking', { s: { sourceId: event.request_id } }); } catch (_) { app.toast('No se pudo marcar la notificación como vista'); } }
    }));
    const items = eventNotifs.concat(quoteNotifs);
    const statusCard = quoteState.phase === 'error' || events.phase === 'error'
      ? React.createElement('div', { 'data-notifications-state': 'error', style: { background: 'var(--surface)', borderRadius: 16, padding: 18, boxShadow: 'var(--neo-sm)', textAlign: 'center' } },
        React.createElement('div', { style: { fontSize: 'var(--text-14-5, 14.5px)', fontWeight: 800, color: 'var(--ink)' } }, 'No pudimos cargar tus notificaciones'),
        React.createElement('div', { style: { fontSize: 'var(--text-13, 13px)', color: 'var(--ink-2)', marginTop: 5 } }, 'Revisa tu conexión e inténtalo de nuevo.'),
        React.createElement('button', { onClick: () => { qs && qs.retry(); events.retry(); }, style: { marginTop: 12, border: 'none', borderRadius: 12, padding: '9px 14px', background: 'var(--guinda)', color: '#fff', fontWeight: 800, cursor: 'pointer' } }, 'Reintentar'))
      : quoteState.phase !== 'loaded' || events.phase !== 'loaded'
        ? React.createElement('div', { 'data-notifications-state': 'loading', style: { background: 'var(--surface)', borderRadius: 16, padding: 18, boxShadow: 'var(--neo-sm)', textAlign: 'center', fontSize: 'var(--text-13, 13px)', color: 'var(--ink-2)' } }, 'Cargando notificaciones…')
        : items.length === 0
          ? React.createElement('div', { 'data-notifications-state': 'empty', style: { background: 'var(--surface)', borderRadius: 16, padding: 18, boxShadow: 'var(--neo-sm)', textAlign: 'center', fontSize: 'var(--text-13, 13px)', color: 'var(--ink-2)' } }, 'No tienes notificaciones.')
          : null;
    return React.createElement('div', { style: { position: 'absolute', inset: 0, background: 'var(--bg)', display: 'flex', flexDirection: 'column' } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: 'var(--surface)', borderBottom: '1px solid var(--hairline)' } },
        React.createElement('button', { onClick: app.back, style: { width: 40, height: 40, borderRadius: 12, border: 'none', background: 'transparent', display: 'grid', placeItems: 'center', cursor: 'pointer', color: 'var(--ink)' } }, React.createElement(I, { name: 'arrowL', size: 22, stroke: 2 })),
        React.createElement('span', { style: { fontSize: 'var(--text-16-5, 16.5px)', fontWeight: 800 } }, 'Notificaciones')),
      React.createElement('div', { className: 'su-app-scroll su-route', style: { flex: 1, overflowY: 'auto', padding: 16 } },
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 11 } },
          React.createElement(window.RequestPushInvitation),
          statusCard || items.map((n) => {
            const tones = { guinda: ['var(--guinda-50)', 'var(--guinda)'], green: ['#E7F6ED', '#13794A'], amber: ['#FFF3DC', '#9A6B16'], blue: ['#E8F0FE', '#2456C7'], red: ['#FDEAEA', '#C0341D'] }[n.tone];
            return React.createElement('div', { key: n.id, onClick: n.go, role: n.go ? 'button' : undefined, tabIndex: n.go ? 0 : undefined, onKeyDown: event => { if (n.go && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); n.go(); } }, 'data-notification-id': n.id, 'data-notification-unread': n.unread ? 'true' : 'false', className: n.go ? 'su-press' : '', style: { display: 'flex', gap: 13, background: 'var(--surface)', borderRadius: 16, padding: 14, boxShadow: 'var(--neo-sm)', position: 'relative', cursor: n.go ? 'pointer' : 'default' } },
              React.createElement('div', { style: { width: 44, height: 44, borderRadius: 13, background: tones[0], color: tones[1], display: 'grid', placeItems: 'center', flexShrink: 0 } }, React.createElement(I, { name: n.icon, size: 23, stroke: 2 })),
              React.createElement('div', { style: { flex: 1 } },
                React.createElement('div', { style: { fontSize: 'var(--text-14-5, 14.5px)', fontWeight: 800, lineHeight: 1.25, color: 'var(--ink)' } }, n.title),
                React.createElement('div', { style: { fontSize: 'var(--text-13, 13px)', color: 'var(--ink-2)', fontWeight: 500, marginTop: 3, lineHeight: 1.4 } }, n.body),
                React.createElement('div', { style: { fontSize: 'var(--text-11-5, 11.5px)', color: 'var(--ink-3)', fontWeight: 600, marginTop: 6 } }, n.time)),
              n.unread && React.createElement('div', { style: { position: 'absolute', top: 14, right: 14, width: 9, height: 9, borderRadius: '50%', background: 'var(--guinda)' } }));
          }))),
    );
  }

  // ---------- PERFIL ----------
  function PerfilScreen({ app }) {
    const u = app.user;
    const photoInput = React.useRef(null);
    const photoLock = React.useRef(false);
    const [photoBusy, setPhotoBusy] = React.useState(false);
    const [photoError, setPhotoError] = React.useState('');
    const changePhoto = async event => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file || photoLock.current) return;
      const affiliateId = u.id;
      const context = () => window.PrivateResourceDemand && typeof window.PrivateResourceDemand.context === 'function' ? window.PrivateResourceDemand.context() : null;
      const epoch = context();
      const isCurrent = () => epoch != null && context() === epoch;
      photoLock.current = true;
      setPhotoBusy(true);
      setPhotoError('');
      try {
        const receipt = await window.AffiliateRepository.updateProfilePhoto(file);
        if (!isCurrent()) return;
        if (!receipt || receipt.saved !== true || receipt.affiliateId !== affiliateId) throw new Error('PROFILE_PHOTO_RECEIPT_MISMATCH');
        app.toast('Foto de perfil actualizada');
        try {
          const photo = await window.AffiliateRepository.getProfilePhoto(affiliateId);
          if (!isCurrent()) return;
          if (!photo || photo.affiliateId !== affiliateId) throw new Error('PROFILE_PHOTO_REFRESH_UNAVAILABLE');
          const refreshed = await window.AffiliateAuth.refreshContext();
          if (!isCurrent()) return;
          if (!refreshed || refreshed.phase !== 'authenticated' || !refreshed.affiliate || refreshed.affiliate.id !== affiliateId) throw new Error('PROFILE_PHOTO_REFRESH_UNAVAILABLE');
        } catch (_) {
          if (isCurrent()) setPhotoError('Tu foto se guardó, pero no pudimos mostrarla. Vuelve a cargar tu perfil para consultarla.');
        }
      } catch (error) {
        if (isCurrent()) setPhotoError(error && ['INVALID_PROFILE_PHOTO', 'PROFILE_PHOTO_SELF_ONLY', 'PROFILE_PHOTO_REGISTRATION_UNCONFIRMED'].includes(error.code)
          ? error.message : 'No pudimos actualizar tu foto. Revisa tu conexión e inténtalo de nuevo.');
      } finally { photoLock.current = false; setPhotoBusy(false); }
    };
    const rows = [
      { icon: 'idcard', label: 'Mi credencial digital', go: () => { app.back(); app.setTab('credencial'); } },
      { icon: 'upload', label: 'Mis documentos', go: () => { app.back(); app.push('documentos'); } },
      { icon: 'receipt', label: 'Mis solicitudes', go: () => { app.back(); app.setTab('historial'); } },
      { icon: 'headset', label: 'Ayuda y soporte', go: () => app.toast('Conectando con soporte…') },
      { icon: 'settings', label: 'Configuración', go: () => app.push('settings') },
    ];
    const facts = [
      ['Correo histórico', u.email], ['Teléfono', u.phone], ['Ciudad', u.city],
      ['Unidad', u.unit], ['Puesto', u.position], ['Categoría', u.category],
      ['Afiliación', u.affiliation], ['Estatus', u.status],
    ];
    return React.createElement('div', { 'data-affiliate-id': u.id, style: { position: 'absolute', inset: 0, background: 'var(--bg)', display: 'flex', flexDirection: 'column' } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: 'var(--surface)', borderBottom: '1px solid var(--hairline)' } },
        React.createElement('button', { 'data-h006': 'profile-back', onClick: app.back, style: { width: 40, height: 40, borderRadius: 12, border: 'none', background: 'transparent', display: 'grid', placeItems: 'center', cursor: 'pointer', color: 'var(--ink)' } }, React.createElement(I, { name: 'arrowL', size: 22, stroke: 2 })),
        React.createElement('span', { style: { fontSize: 'var(--text-16-5, 16.5px)', fontWeight: 800 } }, 'Mi Perfil')),
      React.createElement('div', { className: 'su-app-scroll su-route', style: { flex: 1, overflowY: 'auto', padding: 20 } },
        React.createElement('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' } },
          React.createElement('input', { ref: photoInput, type: 'file', accept: 'image/jpeg,image/png,image/webp', onChange: changePhoto, style: { display: 'none' }, 'data-profile-photo-input': true }),
          React.createElement('button', { type: 'button', disabled: photoBusy, 'aria-label': 'Cambiar foto de perfil', 'aria-busy': photoBusy, onClick: () => photoInput.current.click(), style: { position: 'relative', borderRadius: '50%', border: 0, padding: 0, background: 'transparent', cursor: photoBusy ? 'wait' : 'pointer' } },
            React.createElement(window.Avatar, { name: u.name, src: u.photoUrl || undefined, size: 84, 'data-profile-photo-consumer': 'profile' }),
            React.createElement('span', { 'aria-hidden': true, style: { position: 'absolute', right: -6, bottom: 1, width: 30, height: 30, borderRadius: '50%', border: '3px solid var(--bg)', background: 'var(--guinda)', color: '#fff', display: 'grid', placeItems: 'center' } }, React.createElement(I, { name: 'camera', size: 17, stroke: 2 }))),
          photoBusy && React.createElement('div', { role: 'status', style: { fontSize: 'var(--text-12, 12px)', marginTop: 8, color: 'var(--ink-2)' } }, 'Guardando foto…'),
          photoError && React.createElement('div', { role: 'alert', style: { fontSize: 'var(--text-12, 12px)', marginTop: 8, color: 'var(--guinda)' } }, photoError),
          React.createElement('div', { 'data-affiliate-field': 'profile-name', style: { fontSize: 'var(--text-21, 21px)', fontWeight: 800, marginTop: 12 } }, u.name),
          React.createElement('div', { style: { fontSize: 'var(--text-13-5, 13.5px)', color: 'var(--ink-3)', fontWeight: 600, marginTop: 2 } }, u.seccion),
          React.createElement('div', { 'data-affiliate-field': 'profile-control', style: { marginTop: 10 } }, React.createElement(window.Badge, { tone: 'green', icon: 'checkCircle' }, u.status + ' · ' + u.numeroControl))),
        React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 20 } },
          facts.map((f) => React.createElement('div', { key: f[0], style: { background: 'var(--surface)', borderRadius: 14, padding: 12, boxShadow: 'var(--neo-sm)', minWidth: 0 } },
            React.createElement('div', { style: { fontSize: 'var(--text-11, 11px)', color: 'var(--ink-3)', fontWeight: 700 } }, f[0]),
            React.createElement('div', { 'data-affiliate-field': f[0] === 'Correo histórico' ? 'profile-email' : undefined, style: { fontSize: 'var(--text-13, 13px)', color: 'var(--ink)', fontWeight: 700, marginTop: 4, overflowWrap: 'anywhere' } }, f[1])))),
        React.createElement('div', { style: { background: 'var(--surface)', borderRadius: 18, marginTop: 22, overflow: 'hidden', boxShadow: 'var(--neo-sm)' } },
          rows.map((r, i) => React.createElement('button', { key: r.label, onClick: r.go, style: { display: 'flex', alignItems: 'center', gap: 13, width: '100%', padding: '15px 16px', background: 'none', border: 'none', borderBottom: i < rows.length - 1 ? '1px solid var(--hairline)' : 'none', cursor: 'pointer', textAlign: 'left' } },
            React.createElement('div', { style: { width: 38, height: 38, borderRadius: 11, background: 'var(--guinda-50)', display: 'grid', placeItems: 'center', color: 'var(--guinda)' } }, React.createElement(I, { name: r.icon, size: 20, stroke: 2 })),
            React.createElement('span', { style: { flex: 1, fontSize: 'var(--text-15, 15px)', fontWeight: 700 } }, r.label),
            React.createElement(I, { name: 'chevR', size: 19, stroke: 2, style: { color: 'var(--ink-3)' } })))),
        React.createElement(window.Btn, { full: true, variant: 'outline', icon: 'logout', style: { marginTop: 18 }, onClick: app.logout }, 'Cerrar sesión')),
    );
  }

  function SettingsScreen({ app }) {
    return React.createElement('div', { 'data-text-size-settings': true, style: { position: 'absolute', inset: 0, background: 'var(--bg)', display: 'flex', flexDirection: 'column' } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--surface)', flexShrink: 0 } },
        React.createElement('button', { onClick: app.back, 'aria-label': 'Volver a Mi Perfil', style: { border: 0, background: 'transparent', color: 'var(--ink)', display: 'grid', placeItems: 'center' } }, React.createElement(I, { name: 'arrowL', size: 22 })),
        React.createElement('h1', { style: { fontSize: 'var(--text-20, 20px)', margin: 0 } }, 'Configuración')),
      React.createElement('div', { className: 'su-app-scroll', style: { flex: 1, minHeight: 0, overflowY: 'auto', padding: 20 } }, React.createElement(window.TextSizeSettings, { preference: app.textPreference })));
  }

  // ---------- TOAST ----------
  // Toast con presencia real (M3): entrada spring desde abajo, barra de vida del
  // auto-dismiss y salida hacia abajo. El mensaje se retiene mientras sale.
  function Toast({ msg }) {
    const [shown, setShown] = React.useState(null);
    const [open, setOpen] = React.useState(false);
    React.useEffect(() => {
      if (msg) {
        setShown(msg);
        const r = requestAnimationFrame(() => setOpen(true));
        return () => cancelAnimationFrame(r);
      }
      setOpen(false);
      const t = setTimeout(() => setShown(null), 200);
      return () => clearTimeout(t);
    }, [msg]);
    if (!shown) return null;
    const M = window.MOTION;
    const red = !!(M && M.reduced());
    return React.createElement('div', { style: { position: 'absolute', left: 20, right: 20, bottom: 92, zIndex: 80, display: 'flex', justifyContent: 'center', pointerEvents: 'none' } },
      React.createElement('div', { style: {
        position: 'relative', overflow: 'hidden', background: 'var(--ink)', color: '#fff', padding: '13px 18px 15px', borderRadius: 14, fontSize: 'var(--text-14, 14px)', fontWeight: 700,
        boxShadow: 'var(--shadow-lg)', display: 'flex', alignItems: 'center', gap: 9, maxWidth: '100%',
        opacity: open ? 1 : 0,
        transform: red ? 'none' : (open ? 'translateY(0) scale(1)' : 'translateY(16px) scale(.96)'),
        transition: red ? 'opacity 140ms linear' : 'transform 320ms cubic-bezier(.34,1.56,.64,1), opacity 160ms linear',
        willChange: 'transform',
      } },
        React.createElement(I, { name: 'checkCircle', size: 19, stroke: 2.2, style: { color: '#6fe0a0', flexShrink: 0 } }),
        React.createElement('span', null, shown),
        React.createElement('div', { 'aria-hidden': 'true', style: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, background: 'rgba(255,255,255,.28)', transformOrigin: 'left center', transform: 'scaleX(' + (open ? 0 : 1) + ')', transition: open ? 'transform 2600ms linear' : 'none' } })));
  }

  // ---------- ROOT APP ----------
  function ImpersonationBanner({ auth, onAdmin }) {
    const context=auth.impersonation;
    const affiliate=auth.affiliateView||{};
    const affiliateName=affiliate.name||affiliate.displayName||affiliate.fullName||'el afiliado';
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    if(!context)return null;
    const stop=async(returnToAdmin=false)=>{setBusy(true);setError('');try{await window.AdminRepository.stopImpersonation();if(returnToAdmin)onAdmin();}catch(_){setError('No se pudo cerrar la sesión. Reintenta salir de tomar control.');}finally{setBusy(false);}};
    return React.createElement('div',{'data-impersonation-active':'true',role:'status',style:{display:'flex',flexShrink:0,flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:10,padding:'8px 13px',background:'#FFF4D8',color:'#6B4700',borderBottom:'1px solid #E7C96B',fontSize: 'var(--text-12, 12px)',fontWeight:800,zIndex:60}},
      React.createElement('span',null,'Estás viendo SutiApp como ',affiliateName,' · Control ',affiliate.numeroControl),
      React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:6,alignItems:'center'}},
        React.createElement('button',{type:'button',onClick:()=>stop(true),disabled:busy,style:{border:'none',borderRadius:9,padding:'10px',minHeight:40,background:'var(--guinda)',color:'#fff',fontFamily:'inherit',fontSize: 'var(--text-11, 11px)',fontWeight:850,cursor:'pointer'}},'Volver al Admin'),
        React.createElement('button',{type:'button',onClick:()=>stop(),disabled:busy,style:{border:'none',borderRadius:9,padding:'10px',minHeight:40,background:'#6B4700',color:'#fff',fontFamily:'inherit',fontSize: 'var(--text-11, 11px)',fontWeight:850,cursor:'pointer'}},busy?'Cerrando…':'Salir de tomar control')),
      error&&React.createElement('span',{role:'alert',style:{width:'100%'}},error));
  }

  // ---- Versión nueva publicada (aviso del registro del worker en SutiApp.html) ----
  // La app nunca se recarga sola: la persona decide y vuelve a la misma pestaña.
  // La pestaña viaja en sessionStorage de un solo uso; es navegación, no un dato:
  // si falta o no es válida, la app arranca como siempre.
  const RESUME_TAB_KEY = 'suti.resumeTab';
  function takeResumeTab() {
    try {
      const id = window.sessionStorage.getItem(RESUME_TAB_KEY);
      window.sessionStorage.removeItem(RESUME_TAB_KEY);
      return TABS.some((t) => t.id === id) ? id : null;
    } catch (_) { return null; }
  }
  function UpdateBanner({ tab }) {
    const [ready, setReady] = useState(() => Boolean(window.__sutiUpdateReady));
    const [later, setLater] = useState(false);
    useEffect(() => {
      const onReady = () => setReady(true);
      window.addEventListener('sutiupdateready', onReady);
      if (window.__sutiUpdateReady) setReady(true);
      return () => window.removeEventListener('sutiupdateready', onReady);
    }, []);
    if (!ready || later) return null;
    const update = () => { try { window.sessionStorage.setItem(RESUME_TAB_KEY, tab); } catch (_) {} window.location.reload(); };
    const btn = { border: 'none', borderRadius: 9, padding: '10px', minHeight: 40, fontFamily: 'inherit', fontSize: 'var(--text-11, 11px)', fontWeight: 850, cursor: 'pointer' };
    return React.createElement('div', { 'data-app-update': 'ready', 'data-notext': '', role: 'status', style: { display: 'flex', flexShrink: 0, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '8px 13px', background: 'var(--guinda-50)', color: 'var(--guinda)', borderBottom: '1px solid var(--hairline)', fontSize: 'var(--text-12, 12px)', fontWeight: 800, zIndex: 60 } },
      React.createElement('span', null, 'Hay una versión nueva de SutiApp.'),
      React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' } },
        React.createElement('button', { type: 'button', onClick: () => setLater(true), style: Object.assign({}, btn, { background: 'transparent', color: 'var(--guinda)' }) }, 'Más tarde'),
        React.createElement('button', { type: 'button', onClick: update, style: Object.assign({}, btn, { background: 'var(--guinda)', color: '#fff' }) }, 'Actualizar')));
  }

  function App({ auth, initialTab }) {
    const [t, setTweak] = window.useTweaks(TWEAK_DEFAULTS);
    const textPreference = window.useTextSizePreference(auth.session.user.id);
    const institutional = window.useInstitutionalContent();
    const visual = window.useVisualContent();
    const editorial = window.useEditorialContent();
    const adminState = window.useAdminAuth();
    const support = adminState.assignment&&adminState.assignment.supportContext;
    const supportMatches = auth.impersonation ? Boolean(support&&support.sessionId===auth.impersonation.session_id&&support.affiliateId===(auth.affiliate&&auth.affiliate.id)) : !support;
    const admin = supportMatches?adminState:Object.assign({},adminState,{phase:'denied',assignment:null,has:()=>false});
    const adminAuthorized = admin.phase === 'authorized';
    if (window.useAdminStore) window.useAdminStore();   // re-render al cambiar accesos de pantalla
    const [tab, setTabState] = useState(() => { const resumeTab = takeResumeTab(); return initialTab || (/^#\/admin\/[a-z_]+$/.test(window.location.hash)?'admin':auth.affiliateView ? (!auth.impersonation && window.location.hash === '#/savings' ? 'financiera' : (resumeTab || 'home')) : 'admin'); });
    const [stack, setStack] = useState(() => !initialTab && !auth.impersonation && window.location.hash === '#/savings' && auth.affiliateView ? [{ name: 'savings', params: {} }] : []); // [{name, params}]
    const [toast, setToast] = useState(null);
    const [popupItems, setPopupItems] = useState(null);   // pop-ups administrables mostrándose
    const [outgoing, setOutgoing] = useState(null);       // ruta saliendo (capa de presencia · A)
    const outIdRef = React.useRef(0);
    const shownRef = React.useRef(new Set());             // pantallas ya mostradas esta sesión

    useEffect(() => {
      const el = document.documentElement;
      const p = t.primary;
      const mix = (pct, c) => `color-mix(in srgb, ${p} ${pct}%, ${c})`;
      el.style.setProperty('--guinda', p);
      el.style.setProperty('--grad-guinda', `linear-gradient(150deg, ${mix(60, '#ffffff')} 0%, ${p} 52%, ${mix(80, '#000000')} 100%)`);
      el.style.setProperty('--grad-guinda-soft', `linear-gradient(145deg, ${mix(80, '#ffffff')}, ${p})`);
      el.style.setProperty('--glow-guinda', `0 10px 26px -6px ${mix(55, 'transparent')}, 0 4px 10px -2px ${mix(42, 'transparent')}`);
      // header style
      const headers = {
        aurora: `linear-gradient(150deg, ${mix(58, '#ffffff')} 0%, ${p} 50%, ${mix(82, '#000000')} 100%)`,
        solid: `linear-gradient(180deg, ${mix(90, '#ffffff')}, ${p})`,
        coral: `linear-gradient(150deg, ${mix(45, '#ffffff')} 0%, ${p} 60%, ${mix(85, '#000000')} 100%)`,
      };
      el.style.setProperty('--header-bg', headers[t.heroVariant] || headers.aurora);
    }, [t.primary, t.heroVariant]);

    // ---- Capa de presencia de rutas (Motion System · A) ----
    // popOne() es el ÚNICO camino de salida de una ruta apilada: retiene la
    // pantalla saliente el tiempo de su animación y luego la desmonta. La API
    // pública (push/back/setTab) no cambia de firma ni de semántica.
    const navRef = React.useRef(null);
    const popOne = useCallback(() => {
      const st = (navRef.current && navRef.current.stack) || [];
      if (!st.length) return;
      const leaving = st[st.length - 1];
      setOutgoing({ name: leaving.name, params: leaving.params, depth: st.length, id: ++outIdRef.current });
      if (leaving.name === 'savings' && window.location.hash === '#/savings') history.replaceState(history.state, '', window.location.pathname + window.location.search);
      setStack((s) => s.slice(0, -1));
    }, []);
    // QA / DEV ONLY · override de movimiento y duración espacial (por defecto
    // 'system' / 480 = comportamiento real). Se retira borrando este efecto y
    // la sección «QA de movimiento» del panel de Tweaks.
    useEffect(() => {
      if (!window.MOTION) return;
      window.MOTION.qa.setReduced(t.qaMotion);
      window.MOTION.qa.setSpatial(Number(t.qaSpatial) || 420);
    }, [t.qaMotion, t.qaSpatial]);

    const pushRoute = useCallback((name, params = {}) => { setOutgoing(null); if (name === 'savings') history.replaceState(history.state, '', '#/savings'); setStack((s) => [...s, { name, params }]); }, []);
    // H-FINANCE-SERVICE-SUSPENSION-001: mientras Finanzas está suspendido, un servicio bloqueado
    // muestra el aviso en lugar de abrirse (Ahorrar e Invertir nunca se bloquean). La base de datos
    // rechaza además cualquier solicitud nueva; esto solo evita abrir la pantalla.
    const push = useCallback((name, params = {}) => {
      const suspension = window.FinanceSuspension;
      if (suspension && suspension.blockedRoute(name)) return suspension.guard(() => pushRoute(name, params));
      return pushRoute(name, params);
    }, [pushRoute]);
    const back = useCallback(() => popOne(), [popOne]);
    const commitTab = useCallback((id) => { setOutgoing(null); if (window.location.hash === '#/savings'||(id!=='admin'&&window.location.hash.startsWith('#/admin/'))) history.replaceState(history.state, '', window.location.pathname + window.location.search); if (window.MOTION) window.MOTION.shared.clear(); setStack([]); setTabState(id); }, []);
    const setTab = useCallback((id) => {
      if(id!=='admin')return commitTab(id);
      if(!adminAuthorized)return false;
      window.AdminRepository.refreshAccessContext().then((fresh)=>{
        if(fresh.phase==='authorized')commitTab('admin');
        else if(auth.affiliateView)commitTab('home');
        else auth.refreshContext();
      });
      return true;
    }, [adminAuthorized,auth.affiliateView,auth.refreshContext,commitTab]);
    const showToast = useCallback((msg) => { setToast(msg); setTimeout(() => setToast(null), 2600); }, []);
    const viewApp = useCallback(() => {
      if (!auth.affiliateView) return showToast('Esta cuenta tiene acceso administrativo. Selecciona un usuario en Tomar control para ver su app.');
      setPopupItems(null);
      commitTab('home');
    }, [auth.affiliateView, commitTab, showToast]);
  // Lectura anticipada del estado de suspensión de Finanzas: el primer toque ya no espera la red.
  useEffect(() => { if (auth.affiliateView && window.FinanceSuspension) window.FinanceSuspension.prefetch(); }, [auth.affiliateView && auth.affiliateView.id]);
  const openFinanceItem = useCallback((id) => { if (id === 'prestamo') return push('loan'); if (id === 'ahorro') return push('savings'); if (id === 'terrenos') return push('terreno'); if (id === EQUIPOS_MOVILES.itemId) return push('loan', equiposMovilesRoute()); push('product', { id }); }, [push]);

    useEffect(() => {
      const openRequest = () => {
        const match = /^#\/historial\?request=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(window.location.hash);
        if (!match || !auth.affiliateView) return;
        setTabState('historial'); setOutgoing(null); setStack([{ name: 'tracking', params: { s: { sourceId: match[1] } } }]);
        history.replaceState(history.state, '', window.location.pathname + window.location.search);
      };
      openRequest(); window.addEventListener('hashchange', openRequest);
      return () => window.removeEventListener('hashchange', openRequest);
    }, [auth.affiliateView && auth.affiliateView.id]);
    const logout = async () => { try { await window.RequestPush.clearDevice(); } catch (_) { /* Privacy gate closes before network; Auth logout remains available. */ } return auth.signOut(); };
    const app = { textPreference, push, back, setTab, viewApp, toast: showToast, openFinanceItem, logout, affiliate: auth.affiliate, user: auth.affiliateView, institutional, visual, editorial, admin };

    useEffect(()=>{
      if(adminAuthorized)return;
      if(tab!=='admin')return;
      setOutgoing(null);setStack([]);
      if(auth.affiliateView)setTabState('home');
      else if(auth.refreshContext)auth.refreshContext();
    },[adminAuthorized,tab,auth.affiliateView,auth.refreshContext]);

    useEffect(()=>{
      let disposed=false,inFlight=false;
      const refresh=()=>{
        if(disposed||inFlight)return;
        inFlight=true;
        window.AdminRepository.refreshAccessContext().finally(()=>{inFlight=false;});
      };
      const onVisibility=()=>{if(document.visibilityState==='visible')refresh();};
      window.addEventListener('focus',refresh);
      document.addEventListener('visibilitychange',onVisibility);
      // Cada 3 min además de foco/visibilidad/intento de entrar al Panel. La
      // revocación real la aplica el backend (RPC/RLS y cierre de sesión).
      const timer=window.setInterval(refresh,180000);
      return()=>{disposed=true;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',onVisibility);};
    },[auth.session&&auth.session.user&&auth.session.user.id]);

    // Una revalidación fallida no saca del Panel (no es una revocación), pero
    // tampoco se oculta: se avisa una vez por cada racha de fallos.
    useEffect(()=>{
      if(tab==='admin'&&adminAuthorized&&admin.refreshErrorCode)showToast('Sin conexión: no pudimos verificar tu acceso. Lo intentaremos de nuevo.');
    },[admin.refreshErrorCode,adminAuthorized,tab==='admin',showToast]);

    // ---- Botón Atrás del dispositivo (Android/PWA) ----
    // Modelo: se mantiene siempre una entrada "trampa" en el historial. Al presionar
    // Atrás se consume esa entrada; si hay a dónde retroceder dentro de la app
    // (pop-up → pantalla apilada → tab ≠ home) se retrocede y se re-arma la trampa.
    // Sólo en Inicio, con la pila vacía, se deja salir (cierra la app).
    navRef.current = { stack, tab, popupItems, adminAuthorized, defaultTab: auth.affiliateView ? 'home' : 'admin' };
    useEffect(() => {
      history.pushState({ sut: 1 }, '');
      const onPop = (event) => {
        const { stack, tab, popupItems, defaultTab } = navRef.current;
        if(/^#\/admin\/[a-z_]+$/.test(window.location.hash)&&!(event.state&&event.state.sut)&&navRef.current.adminAuthorized){setTabState('admin');return;}
        if (window.FinanceSuspension && window.FinanceSuspension.dismiss()) {
          history.pushState({ sut: 1 }, '');
        } else if (popupItems) {
          setPopupItems(null);
          history.pushState({ sut: 1 }, '');
        } else if (stack.length > 0) {
          popOne();
          history.pushState({ sut: 1 }, '');
        } else if (tab !== defaultTab) {
          setTabState(defaultTab);
          history.pushState({ sut: 1 }, '');
        } else {
          history.back(); // Pantalla principal: permitir salir de la app
        }
      };
      window.addEventListener('popstate', onPop);
      return () => window.removeEventListener('popstate', onPop);
    }, [popOne]);

    // ---- Pop-ups productivos H-007.2 (globales; sin segmentación inventada) ----
    const top0 = stack[stack.length - 1];
    const currentScreen = top0 ? top0.name : tab;
    useEffect(() => {
      if (!t.showPromo || tab === 'admin') return;
      // E·#2: el pop-up pertenece a la pantalla ENTRANTE. Mientras una ruta siga
      // saliendo no se programa ni se marca como mostrada; el efecto se repite al
      // terminar la salida. Sin transición saliente no añade latencia alguna.
      if (outgoing) return;
      if (currentScreen !== 'home' || visual.phase !== 'loaded') return;
      if (shownRef.current.has(currentScreen)) return;
      const list = visual.popups || [];
      if (!list.length) return;
      shownRef.current.add(currentScreen);
      const tm = setTimeout(() => setPopupItems(list), currentScreen === 'home' ? 1100 : 480);
      return () => clearTimeout(tm);
    }, [currentScreen, t.showPromo, outgoing && outgoing.id, visual.phase, visual.popups]);

    // tab screen (bloqueo de pantalla completa desde el panel)
    const gate = (id) => (window.adminStore ? window.adminStore.screenAllowed(id) : true);
    const tabAllowed = tab === 'admin' ? adminAuthorized : gate(tab);
    const tabScreen = {
      home: window.HomeScreen, financiera: window.FinancieraScreen, convenios: window.ConveniosScreen,
      historial: window.HistorialScreen, credencial: window.CredencialScreen, admin: window.AdminScreen,
    }[tab];

    // pushed screen
    const top = stack[stack.length - 1];
    const ROUTES = {
      loan: window.LoanScreen, product: window.ProductScreen, modulo: window.ModuloScreen,
      articulo: window.ArticuloScreen, convenio: window.ConvenioDetail, tracking: window.TrackingScreen,
      catitem: window.CatalogItemScreen,
      documentos: window.DocumentosScreen, membership: window.MembershipApplicationScreen, notifs: NotifsScreen, perfil: PerfilScreen, settings: SettingsScreen, terreno: window.TerrenoScreen,
      investment: window.InvestmentScreen, savings: window.SavingsScreen,
    };
    const PushedScreen = top ? ROUTES[top.name] : null;
    const pushAllowed = !top || gate(top.name) || (top.name === 'loan' && !!auth.impersonation);

    // Capas de ruta: la vigente y, mientras dure su salida, la que se va.
    // Cada capa conserva su key por profundidad, así que la que sale NO se
    // vuelve a montar: es el mismo DOM (mantiene scroll y estado interno).
    const inNode = React.useRef(null);
    const outNode = React.useRef(null);
    const layers = [];
    if (PushedScreen) layers.push({ key: 'r' + stack.length, depth: stack.length, Comp: PushedScreen, params: top.params, name: top.name, out: false });
    if (outgoing && outgoing.depth !== stack.length && ROUTES[outgoing.name]) {
      layers.push({ key: 'r' + outgoing.depth, depth: outgoing.depth, Comp: ROUTES[outgoing.name], params: outgoing.params, name: outgoing.name, out: true });
    }
    layers.sort((a, b) => a.depth - b.depth);

    // Entrada: si hay un shared element capturado, el héroe conduce el viaje y
    // se omite el rise genérico para que no compitan dos transforms.
    const sharedPending = !!(window.MOTION && window.MOTION.shared.pending());
    React.useLayoutEffect(() => {
      if (!window.MOTION || !inNode.current) return;
      window.MOTION.shared.claimIn(inNode.current);
    }, [stack.length, top && top.name]);

    // Salida: el héroe regresa a la geometría de origen; si no hay shared, la
    // capa se atenúa. Al terminar (o si otra navegación la reemplaza) se limpia.
    React.useLayoutEffect(() => {
      if (!outgoing) return;
      const M = window.MOTION;
      const node = outNode.current;
      // Sin animación posible (documento congelado, movimiento reducido o sin
      // Motion System) no hay nada que retener: se desmonta de inmediato. Así
      // una transición nunca puede quedar pendiente ni dejar una capa fantasma.
      if (!M || !node || M.frozen() || M.reduced()) { setOutgoing(null); return; }
      let ms = M.shared.claimOut(node);
      if (!ms) { M.animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: M.dur.normal, easing: M.ease.exit }); ms = M.dur.normal; }
      const id = outgoing.id;
      const tm = setTimeout(() => setOutgoing((o) => (o && o.id === id ? null : o)), ms + 60);
      return () => clearTimeout(tm);
    }, [outgoing && outgoing.id]);

    return React.createElement(React.Fragment, null,
      React.createElement('div', { 'data-text-size': tab === 'admin' ? undefined : textPreference.value, style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: 'var(--header-bg, var(--grad-guinda))', overflow: 'hidden', fontSize: 'var(--text-control, 16px)', paddingTop: 'env(safe-area-inset-top)' } },
      textPreference.error && tab !== 'admin' && React.createElement('div', { role: 'alert', className: 'su-text-preference-error' }, textPreference.error, React.createElement('button', { onClick: () => push('settings') }, 'Tamaño de texto')),
      React.createElement(ImpersonationBanner,{auth,onAdmin:()=>{setPopupItems(null);commitTab('admin');}}),
      React.createElement(UpdateBanner, { tab }),
      window.RequestPushLifecycle && React.createElement(window.RequestPushLifecycle),
      React.createElement('div', { style: { position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg)', overflow: 'hidden' } },
        // scrollable tab content
        React.createElement('div', { key: tab, className: 'su-app-scroll', 'data-app-tab-scroll':tab, style: { flex: 1, overflowY: 'auto', overflowX: 'hidden' } },
          tabAllowed || !window.ScreenLocked
            ? React.createElement(React.Fragment, null, React.createElement(tabScreen, { app, t }), tab !== 'admin' && tab !== 'home' && React.createElement(window.AppScreenLayout.Region, {screen:tab,app}))
            : React.createElement(window.ScreenLocked, { screen: tab })),
        // bottom nav
        React.createElement(BottomNav, { tab, setTab, textSize: textPreference.value, adminOnly: !auth.affiliateView, showAdmin: adminAuthorized }),
        // pushed full-screen routes (capa de presencia · entrada + salida)
        // E·#1: el contenedor captura eventos SOLO si hay una capa entrante viva.
        // Mientras únicamente queda la capa saliente (pointer-events:none), el
        // contenedor debe dejar pasar el toque al tab de fondo: retener no puede
        // costar 280-434 ms de latencia percibida.
        React.createElement('div', { style: { position: 'absolute', inset: 0, zIndex: 40, display: layers.length ? 'block' : 'none', pointerEvents: layers.some((l) => !l.out) ? 'auto' : 'none' } },
          layers.map((l) => React.createElement('div', {
            key: l.key,
            'data-app-route': l.name, 'aria-hidden': l.out ? 'true' : undefined,
            ref: (el) => { if (l.out) outNode.current = el; else inNode.current = el; },
            className: l.out || sharedPending ? undefined : 'su-route',
            style: { position: 'absolute', inset: 0, zIndex: l.depth, pointerEvents: l.out ? 'none' : 'auto', willChange: l.out ? 'opacity' : undefined },
          },
            (l.out ? true : pushAllowed) || !window.ScreenLocked
              ? React.createElement(React.Fragment, null, React.createElement(l.Comp, { app, params: l.params }), React.createElement(window.AppScreenLayout.RouteSlot,{screen:l.name,app,container:l.out?outNode:inNode}))
              : React.createElement(window.ScreenLocked, { screen: l.name, onBack: back })))),
        // toast
        React.createElement(Toast, { msg: toast }),
        // pop-ups administrables por pantalla (mismo diseño que el de inicio)
        popupItems && React.createElement(window.AdminPopup, { items: popupItems, app, onClose: () => setPopupItems(null) }),
        // aviso de servicios de Finanzas suspendidos (H-FINANCE-SERVICE-SUSPENSION-001)
        tab !== 'admin' && window.FinanceSuspensionLayer && React.createElement(window.FinanceSuspensionLayer, null),
      )),
      // Tweaks panel
      React.createElement(window.TweaksPanel, { title: 'Tweaks' },
        React.createElement(window.TweakSection, { label: 'Encabezado' }),
        React.createElement(window.TweakRadio, { label: 'Estilo de encabezado', value: t.heroVariant, options: [{ value: 'aurora', label: 'Aurora' }, { value: 'solid', label: 'Sólido' }, { value: 'coral', label: 'Coral' }], onChange: (v) => setTweak('heroVariant', v) }),
        React.createElement(window.TweakSection, { label: 'Marca' }),
        React.createElement(window.TweakColor, { label: 'Color institucional', value: t.primary, options: ['#910022', '#0F5C4C', '#1E3A8A', '#5B2A86', '#B3122E'], onChange: (v) => setTweak('primary', v) }),
        React.createElement(window.TweakSection, { label: 'Pop-ups' }),
        React.createElement(window.TweakToggle, { label: 'Mostrar pop-ups administrables', value: t.showPromo, onChange: (v) => setTweak('showPromo', v) }),
        React.createElement(window.TweakButton, { label: 'Ver pop-up productivo', onClick: () => { const l = visual.popups || []; if (l.length) setPopupItems(l); else showToast('No hay pop-up productivo activo'); } }),
        adminAuthorized && React.createElement(window.TweakButton, { label: 'Ir al Panel Administrativo', onClick: () => setTab('admin') }),
        React.createElement(window.TweakSection, { label: 'QA de movimiento (dev)' }),
        React.createElement(window.TweakRadio, { label: 'Movimiento', value: t.qaMotion, options: [{ value: 'system', label: 'Sistema' }, { value: 'on', label: 'Reducido' }, { value: 'off', label: 'Completo' }], onChange: (v) => setTweak('qaMotion', v) }),
        React.createElement(window.TweakRadio, { label: 'Transición espacial', value: t.qaSpatial, options: [{ value: '420', label: '420 ms' }, { value: '480', label: '480 ms' }], onChange: (v) => setTweak('qaSpatial', v) }),
        React.createElement(window.TweakButton, { label: 'Medir frames (5 s)', onClick: () => { showToast('Midiendo 5 s… desplaza o navega'); window.MOTION.qa.fps(5000).then((r) => { console.table ? console.table(r) : console.log(r); showToast(r.fpsMedio + ' fps · p95 ' + r.p95Ms + ' ms · ' + r.sobre33_3 + ' frames >33 ms'); }); } }),
      ),
    );
  }

  function Root() {
    const auth = window.useAffiliateAuth();
    const context = auth.impersonation;
    const contextKey = [auth.session && auth.session.user.id, auth.affiliateView && auth.affiliateView.id, context && context.session_id].join(':');
    const [identity, setIdentity] = useState({ key: contextKey, impersonating: !!context, initialTab: null });
    const [, tick] = useState(0);
    const expiresAt = context ? Date.parse(context.expires_at) : null;
    const expired = !!context && (!Number.isFinite(expiresAt) || expiresAt <= Date.now());
    // Backend certifies identity. A new context must never reuse the previous
    // affiliate's component state, route parameters, dialogs or outgoing layers.
    if (auth.phase === 'authenticated' && identity.key !== contextKey) {
      setIdentity({ key: contextKey, impersonating: !!context, initialTab: identity.impersonating && !context ? 'admin' : context ? 'home' : null });
    }
    useEffect(() => {
      if (!context) return;
      let pending = false;
      const refreshExpired = () => {
        if (Number.isFinite(expiresAt) && Date.now() < expiresAt) return;
        tick(value => value + 1);
        if (pending) return;
        pending = true;
        window.AffiliateAuth.refreshContext().catch(() => {}).finally(() => { pending = false; });
      };
      const timer = window.setTimeout(refreshExpired, Math.max(0, (expiresAt || 0) - Date.now()) + 1);
      window.addEventListener('focus', refreshExpired);
      document.addEventListener('visibilitychange', refreshExpired);
      return () => { window.clearTimeout(timer); window.removeEventListener('focus', refreshExpired); document.removeEventListener('visibilitychange', refreshExpired); };
    }, [contextKey, expiresAt]);
    // Expiry removes affiliate content immediately, including when offline.
    // Only an authoritative refresh can restore a valid context.
    if (auth.phase === 'authenticated' && expired) return React.createElement('div', { 'data-impersonation-expired': 'true', role: 'status', style: { padding: 24 } },
      React.createElement('p', null, 'La sesión de tomar control terminó. Verificando tu contexto…'),
      React.createElement('button', { onClick: () => window.AffiliateAuth.refreshContext().catch(() => {}), style: { padding: 12 } }, 'Reintentar'));
    return auth.phase === 'authenticated'
      ? auth.companyOnly ? React.createElement(window.CompanyPortalRoot, { key: contextKey, auth }) : React.createElement(App, { key: contextKey, auth, initialTab: identity.initialTab })
      : React.createElement(window.AffiliateLoginScreen, { auth });
  }

  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(Root));
})();
