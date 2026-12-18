'use strict';
/* H-FINANCE-SERVICE-SUSPENSION-001 · real Chrome against a local build of the Pages site.
   Usage: node scripts/test-finance-service-suspension-browser.js <built-site-dir> [<screenshots-dir>]
   Signs in with the H005 test account. The seven suspension RPCs are answered by an in-memory fake
   (isolated QA: the migration may not be applied yet); every other read goes to Supabase as usual.
   Submission endpoints are aborted and counted: the run must not create any request.
   Screenshots go OUTSIDE the repository (they show the test account's real screens). */
const assert = require('assert').strict, fs = require('fs'), http = require('http'), net = require('net'), path = require('path');
const site = path.resolve(process.argv[2] || '');
const shots = process.argv[3] ? path.resolve(process.argv[3]) : null;
const root = path.resolve(__dirname, '..');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
function playwright() { for (const p of [process.env.SUTIAPP_PLAYWRIGHT_PATH, 'C:\\tmp\\sutiapp-playwright-audit\\node_modules\\playwright-core'].filter(Boolean)) { try { return require(p); } catch (_) { /* next */ } } throw new Error('Playwright Core unavailable'); }
function env() {
  const file = process.env.SUTIAPP_ENV_FILE || path.join(root, 'supabase.env'), out = {};
  for (const raw of fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) { const m = raw.match(/^([A-Z0-9_]+)=(.*)$/); if (m) out[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, ''); }
  return out;
}
function freePort() { return new Promise((resolve, reject) => { const s = net.createServer(); s.once('error', reject); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); }); }
function serve(port) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname, rel = pathname === '/' ? 'SutiApp.html' : decodeURIComponent(pathname.slice(1)), file = path.resolve(site, rel);
    if (!file.startsWith(site + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

// ── Fake authority for the seven new RPCs ───────────────────────────────────────
const fake = {
  settings: { active: false, title: 'SERVICIOS TEMPORALMENTE SUSPENDIDOS', message: 'Informamos que los servicios de SUTISSSTESON se encuentran temporalmente fuera de servicio.', resume_on: '2027-01-11', closing: 'Agradecemos su comprensión.', signature: 'Secretaría de Finanzas', snow: true, version: 1, updated_at: '2026-12-17T00:00:00Z' },
  exceptions: [], selfExempt: false, calls: [],
};
const people = [
  { affiliate_id: '00000000-0000-4000-8000-000000000001', full_name: 'PRUEBA PÉREZ LÓPEZ ANA', numero_control: '90001' },
  { affiliate_id: '00000000-0000-4000-8000-000000000002', full_name: 'PRUEBA PÉREZ RUIZ LUIS', numero_control: '90002' },
];
const adminState = () => ({ settings: { ...fake.settings }, can_write: true, exceptions: fake.exceptions.map((e) => ({ ...e })) });
function answer(name, body) {
  fake.calls.push(name);
  const s = fake.settings;
  switch (name) {
    case 'get_self_finance_suspension': return s.active && !fake.selfExempt ? { suspended: true, notice: { title: s.title, message: s.message, resume_on: s.resume_on, closing: s.closing, signature: s.signature, snow: s.snow } } : { suspended: false };
    case 'get_admin_finance_suspension': return adminState();
    case 'set_admin_finance_suspension_active':
      if (body.p_expected_version !== s.version) return { error: 'FINANCE_SUSPENSION_VERSION_CHANGED' };
      if (s.active !== body.p_active) { s.active = body.p_active; s.version++; }
      return adminState();
    case 'set_admin_finance_suspension_snow':
      if (body.p_expected_version !== s.version) return { error: 'FINANCE_SUSPENSION_VERSION_CHANGED' };
      if (s.snow !== body.p_snow) { s.snow = body.p_snow; s.version++; }
      return adminState();
    case 'save_admin_finance_suspension_notice':
      if (body.p_expected_version !== s.version) return { error: 'FINANCE_SUSPENSION_VERSION_CHANGED' };
      Object.assign(s, { title: body.p_title, message: body.p_message, resume_on: body.p_resume_on, closing: body.p_closing, signature: body.p_signature }); s.version++;
      return adminState();
    case 'search_admin_finance_suspension_affiliates': {
      const q = String(body.p_query || '').toLowerCase();
      return people.filter((p) => p.numero_control.startsWith(q) || p.full_name.toLowerCase().includes(q)).map((p) => ({ ...p, has_access: fake.exceptions.some((e) => e.affiliate_id === p.affiliate_id) }));
    }
    case 'grant_admin_finance_suspension_exception': {
      const p = people.find((x) => x.affiliate_id === body.p_affiliate_id);
      if (p && !fake.exceptions.some((e) => e.affiliate_id === p.affiliate_id)) fake.exceptions.unshift({ id: 'e-' + p.numero_control, affiliate_id: p.affiliate_id, full_name: p.full_name, numero_control: p.numero_control, granted_at: '2026-12-17T00:00:00Z' });
      return adminState();
    }
    case 'revoke_admin_finance_suspension_exception': fake.exceptions = fake.exceptions.filter((e) => e.id !== body.p_exception_id); return adminState();
    default: return undefined;
  }
}
const SUBMISSIONS = /\/rpc\/(create_[a-z_]*request[a-z_]*|create_program_request_with_documents|renta_car_submit|farma_command|submit_self_[a-z_]+)$/;

async function main() {
  assert(site && fs.existsSync(path.join(site, 'SutiApp.html')), 'built site directory required');
  const values = env(); ['H005_TEST_EMAIL', 'H005_TEST_PASSWORD'].forEach((k) => assert(values[k], k));
  const port = await freePort(), server = await serve(port), { chromium } = playwright();
  const result = { status: 'FAIL', checks: {}, aborted: [], pageErrors: [] };
  let browser;
  const check = (name, value) => { result.checks[name] = value; };
  try {
    browser = await chromium.launch({ headless: true, executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu', '--no-first-run'] });
    const context = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', (e) => result.pageErrors.push(e.message));
    await page.route('**/rest/v1/rpc/**', async (route) => {
      const url = route.request().url(), name = url.split('/rpc/')[1].split('?')[0];
      let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (_) { /* empty */ }
      if (SUBMISSIONS.test(url) && !(name === 'farma_command' && ['CONTACT', 'MINE', 'INVENTORY', 'QUEUE'].includes(body.p_action))) { result.aborted.push(name); return route.abort(); }
      const data = answer(name, body);
      if (data === undefined) return route.continue();
      if (data && data.error) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'P0001', message: data.error }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    await page.route('**/functions/v1/financial-legacy', async (route) => {
      let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (_) { /* empty */ }
      if (/Confirm$/.test(String(body.action || ''))) { result.aborted.push('financial-legacy:' + body.action); return route.abort(); }
      return route.continue();
    });
    const shot = async (name) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, name + '.png') }); } };
    const routes = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-app-route]:not([aria-hidden])')).map((n) => n.dataset.appRoute));
    const noticeOpen = () => page.locator('[data-finance-suspension-notice]').count();
    const closeHomePopup = async () => { const later = page.locator('.su-popup .su-pp-later'); if (await later.count()) await later.first().click().catch(() => {}); };
    const toFinanzas = async () => { await closeHomePopup(); await page.getByRole('button', { name: 'Finanzas', exact: true }).first().click(); await page.waitForSelector('[data-finance-summary-actions]'); await page.waitForTimeout(400); };
    const backToFinanzas = async () => { for (let i = 0; i < 3 && (await routes()).length; i++) { await page.evaluate(() => history.back()); await page.waitForTimeout(500); } assert.deepEqual(await routes(), []); };
    const refreshSelf = async () => { await page.evaluate(() => window.FinanceSuspension.prefetch()); await page.waitForTimeout(600); };
    const tapExpectNotice = async (locator, label) => {
      await locator.click(); await page.waitForSelector('[data-finance-suspension-notice]', { timeout: 8000 });
      assert.deepEqual(await routes(), [], label + ' must not open');
      check(label + '_blocked', true);
    };
    const closeNotice = async (how) => {
      if (how === 'escape') await page.keyboard.press('Escape');
      else if (how === 'backdrop') await page.mouse.click(10, 10);
      else await page.locator('[data-finance-suspension-ok]').click();
      await page.waitForFunction(() => !document.querySelector('[data-finance-suspension-notice]'), null, { timeout: 5000 });
    };

    await page.goto(`http://127.0.0.1:${port}/SutiApp.html`, { waitUntil: 'domcontentloaded' });
    await page.locator('input[type=email]').fill(values.H005_TEST_EMAIL);
    await page.locator('input[type=password]').fill(values.H005_TEST_PASSWORD);
    await page.locator('button[type=submit]').click();
    await page.waitForFunction(() => window.AffiliateAuth && window.AffiliateAuth.getState().phase === 'authenticated', null, { timeout: 40000 });
    await page.waitForTimeout(1500);

    // A · Off: every service opens as today.
    await toFinanzas();
    check('self_read_at_start', fake.calls.includes('get_self_finance_suspension'));
    await page.locator('[data-finance-summary-action=prestamo]').click(); await page.waitForTimeout(700);
    assert.deepEqual(await routes(), ['loan']); check('off_loan_opens', true);
    await backToFinanzas();

    // B · On: everything but Ahorrar and Invertir shows the notice.
    fake.settings.active = true; await refreshSelf();
    await tapExpectNotice(page.locator('[data-finance-summary-action=prestamo]'), 'loan');
    await page.waitForTimeout(450);
    const card = await page.locator('[data-finance-suspension-card]').innerText();
    for (const part of ['SERVICIOS TEMPORALMENTE SUSPENDIDOS', 'Informamos que los servicios de SUTISSSTESON se encuentran temporalmente fuera de servicio.', 'La atención se reanudará el lunes 11 de enero de 2027.', 'Agradecemos su comprensión.', 'Secretaría de Finanzas', 'Entendido']) assert(card.includes(part), 'notice text: ' + part);
    check('notice_text', true);
    check('notice_snow_on', (await page.locator('[data-finance-suspension-snow]').count()) === 1 && (await page.locator('[data-finance-suspension-snow]').evaluate((n) => getComputedStyle(n).pointerEvents)) === 'none');
    check('notice_focus_on_ok', await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-finance-suspension-ok')));
    await shot('01-aviso-prestamo');
    await closeNotice('ok'); check('close_ok', true);

    const membership = page.locator('[data-noreveal] > button[data-reveal-key]');
    if (await membership.count()) { await membership.first().scrollIntoViewIfNeeded(); await tapExpectNotice(membership.first(), 'membership'); await closeNotice('backdrop'); check('close_backdrop', true); }
    const items = page.locator('[data-finance-item]');
    check('finance_items_visible', await items.count());
    for (const id of await items.evaluateAll((n) => n.map((x) => x.dataset.financeItem))) {
      const item = page.locator(`[data-finance-item="${id}"]`);
      await item.scrollIntoViewIfNeeded(); await tapExpectNotice(item, 'item_' + id); await closeNotice('escape');
    }
    await page.locator('[data-finance-summary-actions]').scrollIntoViewIfNeeded();
    await page.locator('[data-finance-summary-action=ahorro]').click(); await page.waitForTimeout(800);
    assert.equal(await noticeOpen(), 0); assert.deepEqual(await routes(), ['savings']); check('ahorrar_opens', true);
    await shot('02-ahorrar-abre');
    await backToFinanzas();
    await page.locator('[data-finance-summary-action=inversion]').click(); await page.waitForTimeout(800);
    assert.equal(await noticeOpen(), 0); assert.deepEqual(await routes(), ['investment']); check('invertir_opens', true);
    await backToFinanzas();

    // Search and filter still work; a result shows the notice.
    const searchInput = page.locator('input[placeholder="Busca un beneficio o servicio…"]');
    await searchInput.fill('tours'); await page.waitForTimeout(400);
    const found = page.locator('[data-finance-item]');
    check('search_results', await found.count());
    if (await found.count()) { await tapExpectNotice(found.first(), 'search_result'); await shot('03-aviso-desde-busqueda'); await closeNotice('ok'); }
    await searchInput.fill('');
    const filterBtn = page.getByRole('button', { name: /filtr/i }).first();
    if (await filterBtn.count()) { await filterBtn.click(); await page.waitForTimeout(500); check('filter_sheet_opens', (await page.getByText('Filtrar por categoría').count()) > 0 && (await noticeOpen()) === 0); await page.keyboard.press('Escape'); await page.waitForTimeout(400); }

    // Submission guard (3A): an already-open form cannot send.
    const blocked = await page.evaluate(() => window.FinanceBlocksRepository.assertAllowed().then(() => 'allowed', (e) => e.code || e.message));
    assert.equal(blocked, 'FINANCE_REQUEST_BLOCKED'); assert.equal(await noticeOpen(), 1); check('submit_guard_blocks', true);
    await closeNotice('ok');
    const farma = await page.evaluate(() => window.FarmaRepository.submit({ item_id: 'x', phone: '0000000000', idempotency_key: crypto.randomUUID() }).then(() => 'sent', (e) => e.code || e.message));
    assert.equal(farma, 'FINANCE_REQUEST_BLOCKED'); check('farma_submit_blocked_before_network', !result.aborted.includes('farma_command'));
    await closeNotice('ok');

    // C · Exception: this person uses every service again.
    fake.selfExempt = true; await refreshSelf();
    await page.locator('[data-finance-summary-action=prestamo]').click(); await page.waitForTimeout(700);
    assert.equal(await noticeOpen(), 0); assert.deepEqual(await routes(), ['loan']); check('exception_loan_opens', true);
    await backToFinanzas();
    fake.selfExempt = false; await refreshSelf();
    await tapExpectNotice(page.locator('[data-finance-summary-action=prestamo]'), 'loan_after_exception_removed'); await closeNotice('ok');

    // D · Admin › Finanzas · Solicitudes.
    fake.settings.active = false;
    const adminBtn = page.getByRole('button', { name: 'Admin', exact: true });
    if (await adminBtn.count()) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await adminBtn.first().click();
      await page.waitForFunction(() => window.AdminRepository && window.AdminRepository.getState().phase === 'authorized', null, { timeout: 30000 });
      await page.waitForSelector('[data-admin-module=finanzas]', { timeout: 30000 });
      await page.locator('[data-admin-module=finanzas]').first().click();
      await page.waitForSelector('[data-finance-suspension-admin]', { timeout: 30000 });
      const accordion = page.locator('[data-finance-suspension-admin]');
      await accordion.getByRole('button', { name: /Suspensión temporal de servicios/ }).click();
      await page.waitForSelector('[data-finance-suspension-switch]');
      await accordion.scrollIntoViewIfNeeded();
      await shot('04-panel-cerrado-inactivo');
      await page.locator('[data-finance-suspension-switch]').click();
      await page.waitForSelector('[data-finance-suspension-confirm=activate]');
      await shot('05-panel-confirmar');
      await accordion.getByRole('button', { name: 'Sí, suspender' }).click();
      await page.waitForSelector('[data-finance-suspension-admin=active] [data-finance-suspension-badge]');
      assert.equal(fake.settings.active, true); check('admin_activate', true);
      await accordion.locator('[data-finance-suspension-field=title]').fill('SERVICIOS SUSPENDIDOS POR VACACIONES');
      await accordion.getByRole('button', { name: 'Guardar texto' }).click();
      await page.waitForFunction(() => /Aviso guardado/.test(document.querySelector('[data-finance-suspension-admin]').innerText));
      assert.equal(fake.settings.title, 'SERVICIOS SUSPENDIDOS POR VACACIONES'); check('admin_save_notice', true);
      await accordion.locator('[data-finance-suspension-field=message]').fill('Mensaje sin guardar');
      await page.locator('[data-finance-suspension-snow-switch]').click();
      await page.waitForFunction(() => /Copos de nieve desactivados/.test(document.querySelector('[data-finance-suspension-admin]').innerText));
      assert.equal(fake.settings.snow, false);
      assert.equal(await accordion.locator('[data-finance-suspension-field=message]').inputValue(), 'Mensaje sin guardar', 'snow switch keeps unsaved text');
      await accordion.locator('[data-finance-suspension-field=message]').fill(fake.settings.message);
      check('admin_snow_off_keeps_draft', true);
      await page.evaluate(() => window.FinanceSuspension.show({ title: 'Aviso', message: 'Sin nieve', resume_on: null, closing: '', signature: '', snow: false }));
      await page.waitForSelector('[data-finance-suspension-notice]');
      check('notice_snow_off', (await page.locator('[data-finance-suspension-snow]').count()) === 0);
      await closeNotice('ok');
      await page.locator('[data-finance-suspension-snow-switch]').click();
      await page.waitForFunction(() => /Copos de nieve activados/.test(document.querySelector('[data-finance-suspension-admin]').innerText));
      check('admin_snow_on', fake.settings.snow === true);
      await accordion.locator('[data-finance-suspension-search]').fill('pérez');
      await accordion.getByRole('button', { name: 'Buscar' }).click();
      await page.waitForSelector('[data-finance-suspension-results]');
      await accordion.getByRole('button', { name: 'Dar acceso' }).first().click();
      await page.waitForSelector('[data-finance-suspension-exception]');
      assert.equal(fake.exceptions.length, 1); check('admin_grant', true);
      await accordion.locator('[data-finance-suspension-search]').fill('90002');
      await accordion.getByRole('button', { name: 'Buscar' }).click();
      await page.waitForSelector('[data-finance-suspension-results="1"]');
      await accordion.getByRole('button', { name: 'Dar acceso' }).first().click();
      await page.waitForFunction(() => document.querySelectorAll('[data-finance-suspension-exception]').length === 2);
      await shot('06-panel-activo-excepciones');
      await accordion.getByRole('button', { name: 'Quitar acceso' }).first().click();
      await page.waitForFunction(() => document.querySelectorAll('[data-finance-suspension-exception]').length === 1);
      check('admin_revoke', fake.exceptions.length === 1);
      await page.locator('[data-finance-suspension-switch]').click();
      await accordion.getByRole('button', { name: 'Sí, reanudar' }).click();
      await page.waitForSelector('[data-finance-suspension-admin=inactive]');
      check('admin_deactivate', fake.settings.active === false);
    } else check('admin_not_available_for_test_account', true);

    assert.deepEqual(result.aborted, [], 'no submission endpoint may be called');
    assert.deepEqual(result.pageErrors, []);
    result.status = 'PASS';
  } finally {
    if (browser) await browser.close();
    server.close();
    result.rpcCalls = [...new Set(fake.calls)];
    console.log(JSON.stringify(result, null, 1));
  }
}
main().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
